// Compare only values and ranges printed together in the report.
// Unrecognized lines are left for manual review.
const parseReportReadings = (text = "") => {
  const readings = [];
  const pattern = /^\s*([\p{L}][\p{L}\d ()/.,+%-]{1,70}?)\s*[:|]?\s+(\d+(?:\.\d+)?)\s+([^\s]+)\s+(?:\(?\s*(?:ref(?:erence)?(?:\s+range)?\s*:?\s*)?)(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)/iu;
  for (const line of String(text).split(/\r?\n/)) {
    const match = line.match(pattern);
    if (!match) continue;
    const [, name, raw, unit, lower, upper] = match;
    const value = Number(raw), min = Number(lower), max = Number(upper);
    if (min > max || !Number.isFinite(value) || !/[\p{L}%]/u.test(unit)) continue;
    readings.push({ name: name.trim(), value, unit, reference: `${lower}–${upper}`,
      flag: value < min ? "below" : value > max ? "above" : "within" });
    if (readings.length >= 100) break;
  }
  return readings;
};

const redactCommonIdentifiers = (text) => String(text)
  .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[redacted]")
  .replace(/\b\d{10,}\b/g, "[redacted]")
  .split(/\r?\n/)
  .filter((line) => !/^\s*(patient(?: name)?|name|address|phone|email|dob|date of birth|hospital|doctor|patient id|registration (?:no|number))\s*[:\-]/i.test(line))
  .join("\n");

module.exports = { parseReportReadings, redactCommonIdentifiers };
