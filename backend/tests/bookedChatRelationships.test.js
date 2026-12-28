const test = require("node:test");
const assert = require("node:assert/strict");
const { selectBookedChatRelationships } = require("../utils/bookedChatRelationships");

const appointments = [
  { doctor: "d1", user: "p1", status: "booked", approvalStatus: "pending" },
  { doctor: "d2", patient: "p1", status: "booked", approvalStatus: "approved" },
  { doctor: "d3", user: "p1", status: "completed", approvalStatus: "approved" },
  { doctor: "d4", user: "p1", status: "cancelled", approvalStatus: "approved" },
  { doctor: "d5", user: "p1", status: "booked", approvalStatus: "rejected" },
  { doctor: "d6", user: "p2", status: "booked", approvalStatus: "approved" },
  { doctor: "d2", user: "p1", status: "booked", approvalStatus: "approved" },
];

test("a patient receives only their own eligible booked doctors", () => {
  const pairs = selectBookedChatRelationships(appointments, { patient: "p1" });
  assert.deepEqual(pairs.map((pair) => pair.doctor).sort(), ["d1", "d2", "d3"]);
  assert.ok(pairs.every((pair) => pair.patient === "p1"));
});

test("a doctor receives only their own booked patients", () => {
  assert.deepEqual(selectBookedChatRelationships(appointments, { doctor: "d6" }),
    [{ doctor: "d6", patient: "p2" }]);
  assert.deepEqual(selectBookedChatRelationships(appointments, { doctor: "d6", patient: "p1" }), []);
});
