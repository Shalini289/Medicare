const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const extractText = require("../utils/extractText");
const { analyzeWithAgents } = require("../agents/reportWorkflow");
const { parseReportReadings } = require("../utils/reportAnalysis");

const fileExtension = (buffer) => {
  if (buffer.subarray(0, 5).toString() === "%PDF-") return ".pdf";
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return ".png";
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return ".jpg";
  return null;
};

exports.analyzeReport = async (req, res) => {
  if (!req.file) return res.status(400).json({ msg: "Upload a report first." });
  const extension = fileExtension(req.file.buffer);
  if (!extension) return res.status(400).json({ msg: "Upload a valid PDF, PNG or JPEG file." });
  let directory;
  try {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), "medicare-report-"));
    const file = path.join(directory, `report${extension}`);
    await fs.writeFile(file, req.file.buffer, { mode: 0o600 });
    const extracted = await extractText(file);
    const text = extracted.text?.trim() || "";
    if (!text) return res.status(400).json({ msg: "No readable text found. Try a clearer report." });
    if (text.length > 60000) return res.status(400).json({ msg: "Report text is too long. Upload a shorter report." });
    const readings = parseReportReadings(text);
    let agentAnalysis = null;
    let aiStatus = "not requested";
    if (req.body.useAI === "true") {
      aiStatus = process.env.GROQ_API_KEY ? "unavailable" : "not configured";
      if (process.env.GROQ_API_KEY) {
        try {
          agentAnalysis = await analyzeWithAgents(readings);
          aiStatus = agentAnalysis ? "available" : "unavailable";
        } catch {
          // Keep local readings available if retrieval or model review fails.
        }
      }
    }
    return res.json({ readings, extractedText: text, ocrConfidence: extracted.confidence,
      agentAnalysis, aiStatus });
  } catch {
    return res.status(400).json({ msg: "Could not read this report. Try a clear PDF or image of up to 10 pages." });
  } finally {
    if (directory) await fs.rm(directory, { recursive: true, force: true }).catch(() => {});
  }
};
