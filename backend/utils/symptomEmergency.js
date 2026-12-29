// Conservative examples only. This cannot detect every emergency or reliably
// interpret negation. Never use a non-match to rule out urgent illness.
const { containsHealthTerm } = require("./symptomPrompt");
const terms = [
  "chest pain", "chest pressure", "cannot breathe", "can not breathe", "can't breathe",
  "difficulty breathing", "trouble breathing", "shortness of breath", "severe breathlessness",
  "unconscious", "passed out", "fainted", "stroke", "slurred speech", "sudden weakness",
  "severe bleeding", "suicidal", "kill myself", "सीने में दर्द", "छाती में दर्द", "सांस लेने में परेशानी",
  "साँस लेने में परेशानी", "बेहोश", "सांस नहीं", "साँस नहीं", "saans nahi"
];
function emergencyGuidance(text, language = "en") {
  if (containsHealthTerm(text, ["suicidal", "kill myself", "आत्महत्या"])) {
    return language === "hi" ? {
      conditions: [], urgency: "high", summary: "आपको अभी सहायता मिलनी चाहिए।",
      advice: ["यदि आप खुद को नुकसान पहुँचाने के खतरे में हैं तो तुरंत स्थानीय आपातकालीन सेवा से संपर्क करें।"],
      nextSteps: ["किसी भरोसेमंद व्यक्ति से अभी बात करें और अकेले न रहें।"]
    } : {
      conditions: [], urgency: "high", summary: "You deserve support right now.",
      advice: ["If you may hurt yourself, contact local emergency services now."],
      nextSteps: ["Reach out to a trusted person and stay with someone if possible."]
    };
  }
  if (!containsHealthTerm(text, terms)) return null;
  return language === "hi" ? {
    conditions: [], urgency: "high",
    summary: "आपके बताए लक्षणों में आपात स्थिति के संकेत हो सकते हैं।",
    advice: ["यदि सीने में दर्द, सांस लेने में परेशानी, बेहोशी या अचानक कमजोरी है तो तुरंत स्थानीय आपातकालीन चिकित्सा सहायता लें।"],
    nextSteps: ["ऑनलाइन जवाब का इंतजार न करें।"]
  } : {
    conditions: [], urgency: "high",
    summary: "Your description may include a warning sign that needs urgent attention.",
    advice: ["If you have chest pain, difficulty breathing, fainting or sudden weakness, contact local emergency services now."],
    nextSteps: ["Do not wait for an online explanation if you may be having an emergency."]
  };
}
module.exports = { emergencyGuidance };
