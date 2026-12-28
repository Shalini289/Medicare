const test = require("node:test");
const assert = require("node:assert/strict");
const { getLocalClock, medicineSlot, isInDateRange } = require("../utils/reminderSchedule");

const zone = "Asia/Kolkata";
const reminder = {
  active: true, frequency: "daily", time: "09:00",
  startDate: "2026-01-05T00:00:00Z",
};

test("uses the configured timezone and respects date ranges", () => {
  const clock = getLocalClock(new Date("2026-01-06T03:30:00Z"), zone);
  assert.deepEqual(clock, { date: "2026-01-06", time: "09:00" });
  assert.equal(medicineSlot(reminder, clock, zone), "2026-01-06:09:00");
  assert.equal(isInDateRange("2026-01-04", reminder.startDate), false);
});

test("respects paused, weekly, as-needed and second-dose schedules", () => {
  const clock = { date: "2026-01-06", time: "21:00" };
  assert.equal(medicineSlot({ ...reminder, active: false }, clock, zone), null);
  assert.equal(medicineSlot({ ...reminder, frequency: "weekly" }, clock, zone), null);
  assert.equal(medicineSlot({ ...reminder, frequency: "as-needed" }, clock, zone), null);
  assert.equal(medicineSlot({ ...reminder, frequency: "twice", secondTime: "21:00",
    lastTakenAt: "2026-01-06T03:35:00Z" }, clock, zone), "2026-01-06:21:00");
});
