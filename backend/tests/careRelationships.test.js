const test = require("node:test");
const assert = require("node:assert/strict");
const { selectCareRelationships } = require("../utils/careRelationships");

test("pending, rejected and cancelled requests do not authorize chat", () => {
  const appointments = [
    { doctor: "d1", user: "p1", status: "booked", approvalStatus: "pending" },
    { doctor: "d2", user: "p1", status: "booked", approvalStatus: "rejected" },
    { doctor: "d3", user: "p1", status: "cancelled", approvalStatus: "approved" },
  ];
  const links = ["d1", "d2", "d3", "orphan"].map((doctor) => ({ doctor, patient: "p1" }));
  assert.deepEqual(selectCareRelationships(appointments, links), []);
});

test("confirmed appointments and explicitly registered links authorize chat", () => {
  const pairs = selectCareRelationships([
    { doctor: "d1", patient: "p1", status: "booked", approvalStatus: "approved" },
    { doctor: "d2", user: "p1", status: "completed", approvalStatus: "approved" },
  ], [{ doctor: "d3", patient: "p1", source: "registered" }]);
  assert.deepEqual(pairs.map(({ doctor }) => doctor).sort(), ["d1", "d2", "d3"]);
});
