const { containsHealthTerm } = require("../utils/symptomPrompt");
const { emergencyGuidance } = require("../utils/symptomEmergency");
const { runCareWorkflow } = require("../agents/careWorkflow");

const fallbackConditions = [
  {
    keywords: ["fever", "cough", "throat", "cold", "runny", "बुखार", "खांसी", "खाँसी", "गला", "जुकाम"],
    condition: "Possible respiratory infection",
    care: "Rest, fluids, temperature monitoring, and medical advice if symptoms worsen.",
    conditionHi: "सर्दी-जुकाम या वायरल संक्रमण जैसे लक्षण",
    careHi: "आराम करें, पानी पीते रहें और तापमान पर ध्यान दें। लक्षण बढ़ें तो डॉक्टर से बात करें।",
  },
  {
    keywords: ["headache", "migraine", "light", "nausea", "सिरदर्द", "सिर दर्द", "मतली", "जी मिचलाना"],
    condition: "Headache or migraine pattern",
    care: "Hydrate, rest in a quiet room, and seek care for sudden severe pain.",
    conditionHi: "सिरदर्द या माइग्रेन जैसे लक्षण",
    careHi: "पानी पिएं और शांत जगह पर आराम करें। अचानक बहुत तेज दर्द हो तो तुरंत चिकित्सा सहायता लें।",
  },
  {
    keywords: ["chest", "breath", "breathing", "छाती", "सीने", "सांस", "साँस"],
    condition: "Chest or breathing concern",
    care: "This can be urgent. Seek medical care promptly, especially with breathlessness.",
    conditionHi: "सीने या सांस से जुड़ी चिंता",
    careHi: "यह गंभीर हो सकता है। सीने में दर्द या सांस लेने में परेशानी हो तो तुरंत चिकित्सा सहायता लें।",
  },
  {
    keywords: ["stomach", "vomit", "diarrhea", "nausea", "abdominal", "पेट", "उल्टी", "दस्त", "मतली"],
    condition: "Possible gastrointestinal irritation or infection",
    care: "Hydration is important. Seek care for blood, severe pain, or dehydration.",
    conditionHi: "पेट या पाचन से जुड़ी परेशानी",
    careHi: "पानी पीते रहें। खून आए, तेज दर्द हो या शरीर में पानी की कमी लगे तो डॉक्टर से मिलें।",
  },
];

const healthKeywords = [
  "ache",
  "allergy",
  "anxiety",
  "appetite",
  "asthma",
  "back",
  "bleeding",
  "blood",
  "body",
  "breath",
  "breathing",
  "breathless",
  "breathlessness",
  "swollen",
  "dizziness",
  "fainted",
  "fainting",
  "numbness",
  "seizure",
  "vomiting",
  "injuries",
  "medications",
  "prescription",
  "anxious",
  "depression",
  "depressed",
  "suicidal",
  "period",
  "infection",
  "burn",
  "chest",
  "cold",
  "constipation",
  "cough",
  "cramp",
  "diabetes",
  "diarrhea",
  "dizzy",
  "doctor",
  "dose",
  "ear",
  "eye",
  "fatigue",
  "fever",
  "flu",
  "head",
  "headache",
  "heart",
  "infection",
  "injury",
  "itch",
  "medicine",
  "medication",
  "migraine",
  "nausea",
  "pain",
  "pregnancy",
  "rash",
  "sick",
  "skin",
  "sleep",
  "sore",
  "stomach",
  "swelling",
  "symptom",
  "temperature",
  "throat",
  "tired",
  "urine",
  "vomit",
  "weak",
  "बुखार",
  "खांसी",
  "खाँसी",
  "दर्द",
  "सिरदर्द",
  "सांस",
  "साँस",
  "गला",
  "पेट",
  "उल्टी",
  "दस्त",
  "चक्कर",
  "कमजोरी",
  "थकान",
  "सूजन",
  "जलन",
  "खून",
  "दवा",
  "गोली",
  "डॉक्टर",
  "बीपी",
  "शुगर",
  "अस्पताल",
  "हॉस्पिटल",
  "अपॉइंटमेंट",
  "इलाज",
  "पर्ची",
  "जुकाम",
  "सिर दर्द",
  "मतली",
  "जी मिचलाना",
  "छाती",
  "एलर्जी",
  "घाव",
  "इन्फेक्शन",
  "संक्रमण",
  "बेहोश",
  "दौरा",
  "घबराहट",
  "खुजली",
  "सूजन",
  "चक्कर",
  "ताप",
  "तापमान",
  "fever hai",
  "bukhar",
  "khansi",
  "dard",
  "sir dard",
  "saans",
  "pet dard",
  "ulti",
  "dast",
  "chakkar",
  "kamzori",
  "dawai",
  "goli",
];

const nonHealthKeywords = [
  "code",
  "cricket",
  "finance",
  "game",
  "homework",
  "javascript",
  "movie",
  "politics",
  "python",
  "recipe",
  "salary",
  "stock",
  "travel",
  "weather",
];

const isHealthRelated = (text = "") => {
  if (containsHealthTerm(text, healthKeywords)) return true;

  return /\b(bp|b\.p\.|spo2|sugar|pulse|tablet|capsule|mg|ml|bpm|cbc|lft|rbc|wbc|hba1c)\b/i.test(text);
};

const buildFallback = (text, language = "en") => {
  const normalized = text.toLowerCase();
  const isHindi = language === "hi";
  const matches = fallbackConditions.filter((item) =>
    containsHealthTerm(text, item.keywords)
  );

  const conditions = matches.length
    ? matches.map((item) => isHindi ? item.conditionHi : item.condition)
    : [];

  const urgent = /chest|breath|छाती|सीने|सांस|साँस/.test(normalized);
  return {
    conditions,
    urgency: urgent ? "high" : "unknown",
    advice: [
      ...(urgent ? [isHindi ? "यदि सीने में दर्द या सांस लेने में परेशानी है, तो तुरंत आपातकालीन चिकित्सा सहायता लें।" : "If you have chest pain or difficulty breathing, seek emergency medical help now."] : []),
      ...matches.map((item) => isHindi ? item.careHi : item.care),
    ],
    nextSteps: isHindi ? [
      "तापमान, दर्द और लक्षणों में बदलाव पर ध्यान दें।",
      "लक्षण बने रहें, गंभीर हों या असामान्य लगें तो डॉक्टर से बात करें।",
      "सीने में दर्द, बहुत सांस फूलना, बेहोशी या उलझन होने पर तुरंत आपातकालीन चिकित्सा लें।",
    ] : [
      "Track temperature, pain level, and symptom changes.",
      "Consult a doctor for persistent, severe, or unusual symptoms.",
      "Seek emergency care for chest pain, severe breathlessness, fainting, or confusion.",
    ],
    summary: isHindi ? "यह सामान्य जानकारी है, डॉक्टर की जांच का विकल्प नहीं।" : "This is general information, not a substitute for a doctor's assessment.",
  };
};

const symptomCheck = async (req, res) => {
  const input = req.body?.symptoms ?? req.body?.text ?? "";
  const symptoms = typeof input === "string" ? input.trim() : "";
  const language = String(req.body?.language || "en").toLowerCase().startsWith("hi") ? "hi" : "en";

  if (!symptoms.trim()) {
    return res.status(400).json({ msg: language === "hi" ? "लक्षण बताएं या लिखें।" : "Symptoms are required" });
  }

  if (symptoms.length > 4000) {
    return res.status(400).json({ msg: language === "hi" ? "कृपया सवाल छोटा करें।" : "Please keep your question under 4,001 characters." });
  }

  const emergency = emergencyGuidance(symptoms, language);
  if (emergency) return res.json(emergency);

  if (!isHealthRelated(symptoms)) {
    return res.status(400).json({
      msg: language === "hi"
        ? "कृपया स्वास्थ्य, लक्षण, दवा या इलाज से जुड़ा सवाल पूछें।"
        : "Please ask only health, symptom, medicine, or care-related questions.",
    });
  }

  if (req.body?.useAI === true) {
    try {
      const analysis = await runCareWorkflow("symptom", symptoms, language);
      if (analysis) return res.json({
        conditions: [], urgency: "unknown", advice: [],
        summary: analysis.notes.map((note) => note.text).join(" "),
        nextSteps: language === "hi"
          ? ["लक्षण कब शुरू हुए और कैसे बदले, डॉक्टर को बताएं।", "गंभीर या बढ़ते लक्षणों पर चिकित्सा सहायता लें।"]
          : ["Tell a clinician when symptoms began and how they have changed.", "Seek medical care for severe or worsening symptoms."],
        sources: analysis.sources, aiStatus: "available"
      });
    } catch { /* Fall back to local guidance without sending raw text. */ }
    return res.json({ ...buildFallback(symptoms, language), aiStatus: "unavailable" });
  }
  return res.json(buildFallback(symptoms, language));
};

module.exports = { symptomCheck };
