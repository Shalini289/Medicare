const getLocalClock = (now, timeZone) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { date: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}` };
};

const dateKey = (date) => date ? new Date(date).toISOString().slice(0, 10) : "";
const minutes = (time) => {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time || "")) return null;
  const [hours, mins] = time.split(":").map(Number);
  return hours * 60 + mins;
};
const isInDateRange = (date, start, end) =>
  (!start || date >= dateKey(start)) && (!end || date <= dateKey(end));

const medicineSlot = (reminder, clock, timeZone) => {
  if (!reminder.active || reminder.frequency === "as-needed" ||
      !isInDateRange(clock.date, reminder.startDate, reminder.endDate)) return null;
  const start = minutes(reminder.time);
  const current = minutes(clock.time);
  if (start === null || current === null) return null;
  if (reminder.frequency === "once" && clock.date !== dateKey(reminder.startDate)) return null;
  if (reminder.frequency === "weekly" &&
      new Date(clock.date).getUTCDay() !== new Date(dateKey(reminder.startDate)).getUTCDay()) return null;
  const second = minutes(reminder.secondTime);
  const slots = reminder.frequency === "twice" && second !== null ? [start, second] : [start];
  if (!slots.includes(current)) return null;
  if (reminder.lastTakenAt) {
    const taken = getLocalClock(new Date(reminder.lastTakenAt), timeZone);
    if (taken.date === clock.date && minutes(taken.time) >= current) return null;
  }
  return `${clock.date}:${clock.time}`;
};

module.exports = { getLocalClock, isInDateRange, medicineSlot };
