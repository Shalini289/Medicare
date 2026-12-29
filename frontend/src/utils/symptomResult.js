const parseEmbeddedResult = (value) => {
  if (typeof value !== "string") return null;
  const first = value.indexOf("{");
  const last = value.lastIndexOf("}");
  if (first < 0 || last <= first) return null;
  try {
    const parsed = JSON.parse(value.slice(first, last + 1));
    return parsed && !Array.isArray(parsed) && Array.isArray(parsed.conditions) &&
      Array.isArray(parsed.advice) && Array.isArray(parsed.nextSteps) ? parsed : null;
  } catch {
    return null;
  }
};

export const normalizeSymptomResult = (value) => {
  const source = typeof value === "string" ? parseEmbeddedResult(value) : value;
  if (!source || typeof source !== "object") return null;
  const embedded = parseEmbeddedResult(source.summary);
  const data = embedded || source;
  const list = (items) => Array.isArray(items)
    ? items.filter((item) => typeof item === "string" && item.trim()).map((item) => item.trim()).slice(0, 12)
    : [];
  let urgency = String(data.urgency || "unknown").toLowerCase().trim();
  if (["moderate", "medium"].includes(urgency)) urgency = "review";
  if (!["high", "routine", "low", "not_applicable", "review", "unknown"].includes(urgency)) urgency = "unknown";
  const summary = typeof data.summary === "string" ? data.summary.trim() : "";
  return {
    conditions: list(data.conditions), advice: list(data.advice), nextSteps: list(data.nextSteps), urgency,
    summary: /\x60\x60\x60|^\s*[\[{]/.test(summary) ? "" : summary,
    ...(Array.isArray(data.sources) ? { sources: data.sources.filter((source) =>
      typeof source?.title === "string" && typeof source?.source === "string" &&
      /^https:\/\/(?:www\.)?medlineplus\.gov\//.test(source.source)) } : {}),
    ...(typeof data.aiStatus === "string" ? { aiStatus: data.aiStatus } : {}),
  };
};
