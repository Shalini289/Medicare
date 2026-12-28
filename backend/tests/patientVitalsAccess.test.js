const test = require("node:test");
const assert = require("node:assert/strict");
const Doctor = require("../models/Doctor");
const DoctorPatient = require("../models/DoctorPatient");
const Appointment = require("../models/Appointment");
const Vital = require("../models/Vital");
const { getPatientVitals } = require("../controllers/vitalController");

const doctorId = "111111111111111111111111";
const patientId = "222222222222222222222222";
const userId = "333333333333333333333333";
const query = (value) => ({ select: () => ({ lean: async () => value }) });
const response = () => ({
  code: 200, body: null,
  status(code) { this.code = code; return this; },
  json(body) { this.body = body; return this; },
});

test("unrelated doctors cannot read patient vitals", async (t) => {
  t.mock.method(Doctor, "findOne", () => ({ select: async () => ({ _id: doctorId }) }));
  t.mock.method(Appointment, "find", () => query([]));
  t.mock.method(DoctorPatient, "find", () => query([]));
  const vitalRead = t.mock.method(Vital, "find", () => { throw new Error("Unexpected vital read"); });
  const res = response();
  await getPatientVitals({ user: { id: userId, role: "doctor" }, params: { patientId } }, res);
  assert.equal(res.code, 403);
  assert.equal(vitalRead.mock.callCount(), 0);
});

test("a linked doctor receives only the requested patient's readings", async (t) => {
  t.mock.method(Doctor, "findOne", () => ({ select: async () => ({ _id: doctorId }) }));
  t.mock.method(Appointment, "find", () => query([
    { doctor: doctorId, patient: patientId, status: "booked", approvalStatus: "approved" },
  ]));
  t.mock.method(DoctorPatient, "find", () => query([]));
  const vitalRead = t.mock.method(Vital, "find", () => ({
    sort: () => ({ limit: async () => [{ user: patientId, pulse: 72 }] }),
  }));
  const res = response();
  await getPatientVitals({ user: { id: userId, role: "doctor" }, params: { patientId } }, res);
  assert.equal(res.code, 200);
  assert.equal(res.body.records.length, 1);
  assert.deepEqual(vitalRead.mock.calls[0].arguments, [{ user: patientId }]);
});
