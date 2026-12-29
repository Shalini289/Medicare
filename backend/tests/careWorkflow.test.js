const test = require("node:test");
const assert = require("node:assert/strict");
const { matchTopics } = require("../rag/careRetriever");
const { createCareWorkflow, validNotes } = require("../agents/careWorkflow");
const { emergencyGuidance } = require("../utils/symptomEmergency");

test("topics are canonical and separated by domain", () => {
  assert.deepEqual(matchTopics("Tab Paracetamol 500 mg", "prescription"), ["acetaminophen"]);
  assert.deepEqual(matchTopics("बुखार और सिरदर्द", "symptom"), ["headache", "fever"]);
  assert.deepEqual(matchTopics("fever", "prescription"), []);
});

test("emergency guidance runs without AI", () => {
  assert.equal(emergencyGuidance("I cannot breathe").urgency, "high");
  assert.equal(emergencyGuidance("सीने में दर्द", "hi").urgency, "high");
  assert.equal(emergencyGuidance("I am suicidal").urgency, "high");
  assert.equal(emergencyGuidance("mild headache"), null);
});

test("workflow rejects unsupported sources and dosing", async () => {
  const sources = [{ id: "acetaminophen", text: "Educational note" }];
  const draft = { notes: [{ topic: "acetaminophen", text: "Ask a pharmacist about duplicate ingredients.", sourceIds: ["acetaminophen"] }] };
  assert.equal(validNotes(draft, ["acetaminophen"], sources), true);
  assert.equal(validNotes({ notes: [{ ...draft.notes[0], text: "Take 500 mg." }] }, ["acetaminophen"], sources), false);
  assert.equal(validNotes({ notes: [{ ...draft.notes[0], sourceIds: ["unknown"] }] }, ["acetaminophen"], sources), false);
  const workflow = createCareWorkflow({ retrieveSources: async () => sources,
    invoke: async (_, payload) => payload.draft ? { approved: false } : draft });
  assert.equal((await workflow.invoke({ domain: "prescription", topics: ["acetaminophen"], language: "en" })).approved, null);
});

test("workflow passes only canonical topics to model and accepts reviewed notes", async () => {
  const sources = [{ id: "fever", text: "Educational note" }];
  const draft = { notes: [{ topic: "fever", text: "Tell your clinician when the fever began.", sourceIds: ["fever"] }] };
  const calls = [];
  const workflow = createCareWorkflow({ retrieveSources: async () => sources,
    invoke: async (_, payload) => { calls.push(payload); return payload.draft ? { approved: true } : draft; } });
  const result = await workflow.invoke({ domain: "symptom", topics: ["fever"], language: "en" });
  assert.deepEqual(result.approved, draft);
  assert.equal(calls.length, 2);
});
