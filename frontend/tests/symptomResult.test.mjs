import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSymptomResult } from "../src/utils/symptomResult.js";

test("recovers JSON embedded in a legacy summary", () => {
  const data = { conditions: ["Muscle strain"], urgency: "moderate",
    advice: ["Rest"], nextSteps: ["Contact a clinician"], summary: "General guidance" };
  const legacy = { conditions: ["General symptom review recommended"], urgency: "routine",
    summary: "\u0060\u0060\u0060json\n" + JSON.stringify(data) + "\n\u0060\u0060\u0060" };
  assert.deepEqual(normalizeSymptomResult(legacy), { ...data, urgency: "review" });
});

test("hides unparseable code blocks and handles missing arrays", () => {
  const parsed = normalizeSymptomResult({ summary: "\u0060\u0060\u0060json broken", advice: [null, "Advice"] });
  assert.equal(parsed.summary, "");
  assert.deepEqual(parsed.advice, ["Advice"]);
  assert.deepEqual(parsed.conditions, []);
  assert.equal(parsed.urgency, "unknown");
});
