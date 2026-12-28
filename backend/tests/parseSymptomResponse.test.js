const test = require("node:test");
const assert = require("node:assert/strict");
const parseSymptomResponse = require("../utils/parseSymptomResponse");

const data = {
  conditions: ["Muscle strain"], urgency: "moderate",
  advice: ["Try gentle movement if comfortable."],
  nextSteps: ["Contact a clinician if symptoms worsen."],
  summary: "A clinician can assess the cause.",
};

test("parses plain and fenced JSON without displaying markup", () => {
  for (const content of [JSON.stringify(data), "\u0060\u0060\u0060json\n" + JSON.stringify(data) + "\n\u0060\u0060\u0060"]) {
    const parsed = parseSymptomResponse(content);
    assert.deepEqual(parsed, { ...data, urgency: "review" });
  }
});

test("rejects malformed responses and normalizes unknown urgency", () => {
  assert.equal(parseSymptomResponse("not JSON"), null);
  assert.equal(parseSymptomResponse('{"summary":"incomplete"}'), null);
  assert.equal(parseSymptomResponse(JSON.stringify({ ...data, urgency: "unexpected" })).urgency, "unknown");
});
