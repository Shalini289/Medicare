const path = require("node:path");

const MODEL = "Xenova/all-MiniLM-L6-v2";
const CACHE = path.join(__dirname, "..", ".cache", "transformers");
let extractorPromise;

async function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = import("@huggingface/transformers").then(async ({ pipeline, env }) => {
      env.allowRemoteModels = false;
      return pipeline("feature-extraction", MODEL, { cache_dir: CACHE, dtype: "q8", device: "cpu" });
    }).catch((error) => {
      extractorPromise = undefined;
      throw error;
    });
  }
  return extractorPromise;
}

async function embed(text) {
  const extractor = await getExtractor();
  const result = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(result.data);
}

module.exports = { MODEL, CACHE, embed };
