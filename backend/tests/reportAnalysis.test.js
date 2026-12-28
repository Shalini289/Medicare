const test = require("node:test");
const assert = require("node:assert/strict");
const { parseReportReadings, redactCommonIdentifiers } = require("../utils/reportAnalysis");

test("compares only readings with a printed numeric range and unit", () => {
  const readings = parseReportReadings([
    "Hemoglobin 11.2 g/dL 12.0 - 16.0",
    "Glucose 105 mg/dL 70 - 100",
    "Platelets 250 10^3/uL 150 - 400",
    "Unclear result 5",
    "Invalid 4 mg/dL 9 - 2",
  ].join("\n"));
  assert.deepEqual(readings.map((r) => r.flag), ["below", "above", "within"]);
  assert.equal(readings[0].name, "Hemoglobin");
});

test("removes common labeled identifiers before optional AI processing", () => {
  const text = redactCommonIdentifiers("Patient Name: Example\nEmail: test@example.com\nGlucose 105 mg/dL 70 - 100");
  assert.ok(!text.includes("Example"));
  assert.ok(!text.includes("test@example.com"));
  assert.ok(text.includes("Glucose"));
});
