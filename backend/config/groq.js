const Groq = require("groq-sdk");

const createGroqClient = () => {
  if (!process.env.GROQ_API_KEY) {
    return null;
  }

  return new Groq({
    apiKey: process.env.GROQ_API_KEY,
  });
};

module.exports = createGroqClient;
module.exports.model = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";
