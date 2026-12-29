// Run explicitly during setup. Runtime retrieval never downloads models.
const { MODEL, CACHE } = require("../rag/embeddings");

async function download() {
  const { pipeline } = await import("@huggingface/transformers");
  await pipeline("feature-extraction", MODEL, { cache_dir: CACHE, dtype: "q8", device: "cpu" });
  console.log("Report embedding model is ready.");
}

download().catch((error) => {
  console.error("Could not download the report embedding model:", error.message);
  process.exitCode = 1;
});
