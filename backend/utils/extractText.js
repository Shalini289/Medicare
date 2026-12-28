const fs = require("fs");
const { PDFParse } = require("pdf-parse");
const Tesseract = require("tesseract.js");
const sharp = require("sharp");

const hasReadableText = (text = "") => /[\p{L}]{3}/u.test(text);

const recognizeImage = async (image) => {
  const prepared = await sharp(image, { limitInputPixels: 40000000 })
    .rotate().resize({ width: 2000, height: 2500, fit: "inside", withoutEnlargement: true })
    .greyscale().normalize().sharpen().png().toBuffer();
  const result = await Tesseract.recognize(prepared, "eng");
  return { text: result.data.text.trim(), confidence: result.data.confidence };
};

const extractText = async (filePath) => {
  if (filePath.toLowerCase().endsWith(".pdf")) {
    const parser = new PDFParse({ data: fs.readFileSync(filePath) });

    try {
      const data = await parser.getText({ pageJoiner: "" });
      if (data.pages.length > 10) throw new Error("Upload a prescription with at most 10 pages.");
      const pages = [];
      const confidences = [];
      for (const page of data.pages) {
        let text = page.text.trim();
        if (!hasReadableText(text) || text.replace(/\s/g, "").length < 60) {
          const screenshots = await parser.getScreenshot({
            partial: [page.num], scale: 2, imageBuffer: true, imageDataUrl: false,
          });
          const image = screenshots.pages[0]?.data;
          if (image) {
            const recognized = await recognizeImage(Buffer.from(image));
            text = recognized.text;
            if (Number.isFinite(recognized.confidence)) confidences.push(recognized.confidence);
          }
        }
        if (hasReadableText(text)) pages.push(text);
      }
      return { text: pages.join("\n\n"), confidence: confidences.length ? Math.min(...confidences) : null };
    } finally {
      await parser.destroy();
    }
  } else {
    return recognizeImage(filePath);
  }
};

module.exports = extractText;
