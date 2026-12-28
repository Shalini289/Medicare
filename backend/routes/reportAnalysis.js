const express = require("express");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const { protect } = require("../middleware/authMiddleware");
const { analyzeReport } = require("../controllers/reportAnalysisController");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
const limit = rateLimit({ windowMs: 15 * 60 * 1000, max: 10,
  message: { msg: "Too many report uploads. Please try again later." } });

router.post("/", protect, limit, upload.single("file"), analyzeReport);
router.use((err, req, res, next) => {
  if (!err) return next();
  return res.status(400).json({ msg: err.code === "LIMIT_FILE_SIZE"
    ? "Report must be 8 MB or smaller." : "Report upload failed." });
});

module.exports = router;
