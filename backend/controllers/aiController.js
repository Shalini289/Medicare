const createGroqClient = require("../config/groq");

const fallbackConditions = [
  {
    keywords: ["fever", "cough", "throat", "cold", "runny", "बुखार", "खांसी", "खाँसी", "गला", "जुकाम"],
    condition: "Viral upper respiratory infection",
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
    condition: "Gastrointestinal irritation or infection",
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
  const normalized = text.toLowerCase();
  const hasHealthKeyword = healthKeywords.some((keyword) => normalized.includes(keyword));
  const hasNonHealthKeyword = nonHealthKeywords.some((keyword) => normalized.includes(keyword));

  if (hasHealthKeyword) return true;
  if (hasNonHealthKeyword) return false;

  return /\b(bp|b\.p\.|spo2|sugar|pulse|tablet|capsule|mg|ml|bpm|cbc|lft|rbc|wbc|hba1c)\b/i.test(text);
};

const buildFallback = (text, language = "en") => {
  const normalized = text.toLowerCase();
  const isHindi = language === "hi";
  const matches = fallbackConditions.filter((item) =>
    item.keywords.some((keyword) => normalized.includes(keyword))
  );

  const conditions = matches.length
    ? matches.map((item) => isHindi ? item.conditionHi : item.condition)
    : [isHindi ? "लक्षणों की सामान्य जांच की जरूरत हो सकती है" : "General symptom review recommended"];

  const urgent = /chest|breath|छाती|सीने|सांस|साँस/.test(normalized);
  return {
    conditions,
    urgency: urgent ? "high" : "routine",
    advice: matches.map((item) => isHindi ? item.careHi : item.care),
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

const parseAIResponse = (content, symptoms, language) => {
  try {
    return JSON.parse(content);
  } catch {
    const fallback = buildFallback(symptoms, language);
    return {
      ...fallback,
      summary: language === "hi" ? fallback.summary : content,
    };
  }
};

const symptomCheck = async (req, res) => {
  const symptoms = req.body.symptoms || req.body.text || "";
  const language = String(req.body.language || "en").toLowerCase().startsWith("hi") ? "hi" : "en";

  if (!symptoms.trim()) {
    return res.status(400).json({ msg: language === "hi" ? "लक्षण बताएं या लिखें।" : "Symptoms are required" });
  }

  if (!isHealthRelated(symptoms)) {
    return res.status(400).json({
      msg: language === "hi"
        ? "कृपया स्वास्थ्य, लक्षण, दवा या इलाज से जुड़ा सवाल पूछें।"
        : "Please ask only health, symptom, medicine, or care-related questions.",
    });
  }

  const groq = createGroqClient();

  if (!groq) {
    return res.json(buildFallback(symptoms, language));
  }

  try {
    const ai = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: language === "hi"
            ? "आप ग्रामीण लोगों के लिए स्वास्थ्य सहायक हैं। केवल स्वास्थ्य, लक्षण, दवा और इलाज से जुड़े सवालों का जवाब दें। जवाब केवल सरल हिंदी और देवनागरी में दें। छोटे वाक्य और आम बोलचाल के शब्द इस्तेमाल करें। पक्की बीमारी का नाम न बताएं और दवा या खुराक न लिखें। urgency का मान केवल high, routine, low या not_applicable रखें। अगर सवाल स्वास्थ्य से जुड़ा नहीं है, तो खाली conditions और advice arrays, urgency 'not_applicable', स्वास्थ्य से जुड़ा सवाल पूछने को कहने वाला nextSteps और केवल स्वास्थ्य सवालों में मदद कर पाने की बात कहने वाला summary लौटाएं। सिर्फ JSON लौटाएं। Keys: conditions array, urgency string, advice array, nextSteps array, summary string."
            : "You are a healthcare symptom checker. Answer only health, symptom, medicine, and care-related requests. If the request is unrelated to health, return valid JSON with empty conditions and advice arrays, urgency 'not_applicable', nextSteps containing one instruction to ask a health-related question, and summary saying you can only help with health-related questions. Return only valid JSON with keys: conditions array, urgency string, advice array, nextSteps array, summary string. Do not diagnose definitively.",
        },
        { role: "user", content: symptoms },
      ],
    });

    res.json(parseAIResponse(ai.choices[0].message.content, symptoms, language));
  } catch {
    res.json(buildFallback(symptoms, language));
  }
};

module.exports = { symptomCheck };
