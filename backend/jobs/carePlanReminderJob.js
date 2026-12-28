const cron = require("node-cron");
const CarePlan = require("../models/CarePlan");
const publishNotification = require("../utils/publishNotification");
const { getLocalClock, isInDateRange } = require("../utils/reminderSchedule");

const startCarePlanReminders = (io) => {
  const timeZone = process.env.APP_TIME_ZONE || "Asia/Kolkata";
  return cron.schedule("* * * * *", async () => {
    try {
      const clock = getLocalClock(new Date(), timeZone);
      const plans = await CarePlan.find({ status: "active", "tasks.reminderTime": clock.time });
      for (const plan of plans) {
        if (!isInDateRange(clock.date, plan.startDate, plan.endDate)) continue;
        for (const task of plan.tasks) {
          if (task.completed || task.reminderTime !== clock.time) continue;
          await publishNotification(io, {
            user: plan.user, title: "Care plan reminder",
            message: `${plan.title}: ${task.title}`, type: "care_plan", href: "/care-plans",
          }, `care:${plan._id}:${task._id}:${clock.date}`).catch(() => {
            console.error("Could not publish a care plan reminder");
          });
        }
      }
    } catch {
      console.error("Could not load care plan reminders");
    }
  });
};

module.exports = startCarePlanReminders;
