const { Document } = require("@langchain/core/documents");
const { embed } = require("./embeddings");
const knowledge = require("./careKnowledge");
const { containsHealthTerm } = require("../utils/symptomPrompt");

function matchTopics(text, domain) {
  return knowledge.filter((entry) => entry.domain === domain && entry.aliases.length &&
    containsHealthTerm(String(text || ""), entry.aliases)).map((entry) => entry.id);
}

function createCareRetriever() {
  let indexPromise;
  async function getIndex() {
    if (!indexPromise) indexPromise = Promise.all(knowledge.map(async (entry) => ({
      document: new Document({ pageContent: entry.text, metadata: {
        id: entry.id, domain: entry.domain, title: entry.title, source: entry.source
      } }),
      vector: await embed(entry.title + ". " + entry.text)
    }))).catch((error) => { indexPromise = undefined; throw error; });
    return indexPromise;
  }
  return async function retrieve(domain, topics) {
    if (!topics.length) return [];
    const index = await getIndex();
    const general = domain === "prescription" ? "medication-review" : "emergency";
    const allowed = new Set([...topics, general]);
    const query = knowledge.filter((entry) => topics.includes(entry.id)).map((entry) => entry.title).join(". ");
    const vector = await embed(query);
    return index.filter(({ document }) => document.metadata.domain === domain && allowed.has(document.metadata.id))
      .map((entry) => ({ ...entry, score: entry.vector.reduce((sum, value, i) => sum + value * vector[i], 0) }))
      .sort((a, b) => b.score - a.score)
      .map(({ document }) => ({ ...document.metadata, text: document.pageContent }));
  };
}

module.exports = { matchTopics, retrieve: createCareRetriever() };
