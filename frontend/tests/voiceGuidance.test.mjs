import test from "node:test";
import assert from "node:assert/strict";
import { getLocalGuidance, hasEmergencyTerms } from "../src/utils/voiceGuidance.js";

test("possible emergency terms return urgent guidance in either language", () => {
  for (const question of ["सीने में दर्द है", "I cannot breathe", "severe bleeding"]) {
    assert.equal(hasEmergencyTerms(question), true);
    for (const language of ["hi", "en"]) {
      const guidance = getLocalGuidance(question, language);
      assert.equal(guidance.urgency, "high");
      assert.ok(guidance.nextSteps.length);
    }
  }
});

test("basic guidance avoids assigning a diagnosis or urgency for ordinary symptoms", () => {
  const guidance = getLocalGuidance("मुझे बुखार है", "hi");
  assert.equal(guidance.urgency, "unknown");
  assert.deepEqual(guidance.conditions, []);
  assert.equal(hasEmergencyTerms("I have a cough"), false);
});
