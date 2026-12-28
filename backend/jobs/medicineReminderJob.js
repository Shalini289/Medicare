const cron = require("node-cron");
const MedicineLog = require("../models/MedicineLog");
const publishNotification = require("../utils/publishNotification");
const { getLocalClock, medicineSlot } = require("../utils/reminderSchedule");

const startMedicineReminder = (io) => {
  const timeZone = process.env.APP_TIME_ZONE || "Asia/Kolkata";
  return cron.schedule("* * * * *", async () => {
    try {
      const clock = getLocalClock(new Date(), timeZone);
      const reminders = await MedicineLog.find({ active: true, frequency: { $ne: "as-needed" } })
        .populate("user", "_id");
      for (const reminder of reminders) {
        try {
          const slot = medicineSlot(reminder, clock, timeZone);
          if (!slot || !reminder.user?._id) continue;
          const notification = await publishNotification(io, {
            user: reminder.user._id, title: "Medicine reminder",
            message: `It is time for your scheduled ${reminder.medicine} reminder.`,
            type: "reminder", href: "/reminders",
          }, `medicine:${reminder._id}:${slot}`);
          if (!notification) continue;
          await MedicineLog.updateOne({ _id: reminder._id }, { lastReminderSentAt: new Date() });
        } catch {
          console.error("Could not process a medicine reminder");
        }
      }
    } catch {
      console.error("Could not load medicine reminders");
    }
  });
};

module.exports = startMedicineReminder;
