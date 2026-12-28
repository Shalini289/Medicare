const test = require("node:test");
const assert = require("node:assert/strict");
const { buildSymptomPrompt, containsHealthTerm } = require("../utils/symptomPrompt");

test("matches health words without matching parts of unrelated words", () => {
  assert.equal(containsHealthTerm("I want to learn Python", ["ear", "pain"]), false);
  assert.equal(containsHealthTerm("My ear hurts", ["ear", "pain"]), true);
  assert.equal(containsHealthTerm("मुझे सिर दर्द है", ["दर्द"]), true);
  assert.equal(containsHealthTerm("bukhar hai", ["bukhar"]), true);
});

test("prompts specify language, uncertainty, emergency advice and JSON", () => {
  const english = buildSymptomPrompt("en");
  const hindi = buildSymptomPrompt("hi");
  assert.match(english, /plain English/);
  assert.match(hindi, /Hindi in Devanagari/);
  for (const prompt of [english, hindi]) {
    assert.match(prompt, /emergency help/);
    assert.match(prompt, /without Markdown/);
    assert.match(prompt, /not_applicable/);
    assert.match(prompt, /Do not prescribe/);
  }
});
