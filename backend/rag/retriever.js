const { Document } = require("@langchain/core/documents");
const { RecursiveCharacterTextSplitter } = require("@langchain/textsplitters");
const knowledge = require("./knowledge");
const { embed } = require("./embeddings");

let indexPromise;

// A small in-process vector index for public knowledge only.
const cosine = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const normalizeName = (name) => String(name).toLowerCase().replace(/[^a-z0-9 ]/g, " ").trim().replace(/\s+/g, " ");

function matchKnowledge(name) {
  const normalized = normalizeName(name);
  return knowledge.find((entry) => entry.id === normalized || entry.aliases.includes(normalized));
}

async function buildIndex() {
  const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 800, chunkOverlap: 80 });
  const documents = await splitter.splitDocuments(knowledge.map((entry) => new Document({
    pageContent: entry.text,
    metadata: { id: entry.id, topic: entry.topic || entry.id, title: entry.title, source: entry.source }
  })));
  const index = [];
  for (const document of documents) index.push({ document, vector: await embed(document.pageContent) });
  return index;
}

async function retrieveKnowledge(readings) {
  if (!indexPromise) indexPromise = buildIndex().catch((error) => {
    indexPromise = undefined;
    throw error;
  });
  const index = await indexPromise;
  const results = new Map();
  for (const reading of readings) {
    const match = matchKnowledge(reading.name);
    if (!match) continue;
    // Embed a canonical public title, never raw report text.
    const vector = await embed(match.title + " interpretation and reference range");
    const ranked = index.filter(({ document }) =>
      [match.id, "general"].includes(document.metadata.topic))
      .map(({ document, vector: candidate }) => ({ document, score: cosine(vector, candidate) }))
      .sort((a, b) => b.score - a.score).slice(0, 2);
    // Ensure the test-specific note is available even when general notes rank higher.
    const specific = index.find(({ document }) => document.metadata.id === match.id);
    for (const entry of [specific, ...ranked]) {
      if (!entry) continue;
      const { document } = entry;
      results.set(document.metadata.id, { ...document.metadata, text: document.pageContent });
    }
  }
  return [...results.values()];
}

module.exports = { retrieveKnowledge, matchKnowledge };
