const allowedUrgencies = new Set(["high", "routine", "low", "not_applicable", "review", "unknown"]);

const parseSymptomResponse = (content) => {
  if (typeof content !== "string") return null;
  const trimmed = content.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [trimmed, fenced?.[1]];
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first >= 0 && last > first) candidates.push(trimmed.slice(first, last + 1));

  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const data = JSON.parse(candidate);
      if (!data || Array.isArray(data) || typeof data !== "object" ||
          !Array.isArray(data.conditions) || !Array.isArray(data.advice) ||
          !Array.isArray(data.nextSteps)) continue;
      const list = (items) => items.filter((item) => typeof item === "string")
        .map((item) => item.trim()).filter(Boolean).slice(0, 12);
      let urgency = String(data.urgency || "unknown").toLowerCase().trim();
      if (urgency === "moderate" || urgency === "medium") urgency = "review";
      if (!allowedUrgencies.has(urgency)) urgency = "unknown";
      return {
        conditions: list(data.conditions),
        urgency,
        advice: list(data.advice),
        nextSteps: list(data.nextSteps),
        summary: typeof data.summary === "string" ? data.summary.trim() : "",
      };
    } catch {
      // Try the next representation, then let the caller use its safe fallback.
    }
  }
  return null;
};

module.exports = parseSymptomResponse;
