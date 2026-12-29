const test = require("node:test");
const assert = require("node:assert/strict");
const { createReportWorkflow, canonicalFindings, validateDraft } = require("../agents/reportWorkflow");

const readings = [{ name: "Hb", value: 11, unit: "g/dL", flag: "below" }];
const sources = [{ id: "hemoglobin", topic: "hemoglobin", text: "Hemoglobin carries oxygen." }];
const draft = {
  items: [{ testId: "hemoglobin", explanation: "This result is below the printed range.", sourceIds: ["hemoglobin"] }],
  questions: ["What does this result mean in my situation?"]
};

test("canonical findings exclude unknown names, raw values and conflicting results", () => {
  assert.deepEqual(canonicalFindings(readings), [{ testId: "hemoglobin", flag: "below" }]);
  assert.deepEqual(canonicalFindings([...readings, { name: "hemoglobin", flag: "above" },
    { name: "Private identifier", flag: "within" }]), []);
});

test("draft validation rejects invented sources and numeric claims", () => {
  const findings = canonicalFindings(readings);
  assert.equal(validateDraft(draft, findings, sources), true);
  assert.equal(validateDraft({ ...draft, items: [{ ...draft.items[0], sourceIds: ["unknown"] }] }, findings, sources), false);
  assert.equal(validateDraft({ ...draft, items: [{ ...draft.items[0], explanation: "Your result is 10." }] }, findings, sources), false);
  assert.equal(validateDraft({ ...draft, questions: ["Should I stop taking medication?"] }, findings, sources), false);
});

test("graph retrieves, explains and requires reviewer approval", async () => {
  const calls = [];
  const workflow = createReportWorkflow({
    retrieve: async (input) => { calls.push(input); return sources; },
    invoke: async (_, payload) => { calls.push(payload); return payload.draft ? { approved: true } : draft; }
  });
  const result = await workflow.invoke({ readings });
  assert.deepEqual(result.approved, draft);
  assert.deepEqual(calls[0], [{ name: "hemoglobin" }]);
  assert.equal(JSON.stringify(calls).includes('"value"'), false);
});

test("graph withholds a rejected draft", async () => {
  const workflow = createReportWorkflow({
    retrieve: async () => sources,
    invoke: async (_, payload) => payload.draft ? { approved: false } : draft
  });
  assert.equal((await workflow.invoke({ readings })).approved, null);
});
