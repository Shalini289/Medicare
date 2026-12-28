// Conservative keyword prompts. These cannot rule out an emergency.
const emergencyTerms = [
  "chest pain", "severe chest", "can't breathe", "cannot breathe",
  "difficulty breathing", "severe breathlessness", "unconscious", "passed out",
  "stroke", "severe bleeding", "suicid", "heart attack",
  "सीने में दर्द", "छाती में दर्द", "सांस नहीं", "साँस नहीं",
  "सांस लेने में परेशानी", "साँस लेने में परेशानी",
  "सांस लेने में गंभीर", "साँस लेने में गंभीर", "बेहोश", "बहुत खून",
  "लकवा", "आत्महत्या", "छातीत दुख", "श्वास घेता येत नाही",
];

export const hasEmergencyTerms = (text = "") =>
  emergencyTerms.some((term) => String(text).toLowerCase().includes(term));

export const getLocalGuidance = (text, language = "hi") => {
  const urgent = hasEmergencyTerms(text);
  const hindi = language === "hi";
  if (urgent) {
    return {
      urgency: "high",
      conditions: [],
      summary: hindi ? "आपके सवाल में गंभीर लक्षणों के शब्द मिले हैं। यदि ये लक्षण अभी हैं, तुरंत आपातकालीन सहायता लें।"
        : "Your question mentions possible emergency symptoms. If these are happening now, seek emergency help immediately.",
      advice: [hindi ? "खुद गाड़ी न चलाएं। पास के व्यक्ति से मदद मांगें।"
        : "Do not drive yourself. Ask someone nearby for help."],
      nextSteps: [hindi ? "भारत में 112 पर कॉल करें।" : "In India, call 112."],
    };
  }
  return {
    urgency: "unknown",
    conditions: [],
    summary: hindi ? "यह कम इंटरनेट मोड की सामान्य जानकारी है। इससे बीमारी की पहचान नहीं हो सकती।"
      : "This is basic low-bandwidth information. It cannot identify a medical condition.",
    advice: [hindi ? "लक्षण कब शुरू हुए और कितने गंभीर हैं, इस पर ध्यान दें।"
      : "Note when symptoms started and how severe they are."],
    nextSteps: [
      hindi ? "लक्षण बढ़ें, बने रहें या चिंता हो तो डॉक्टर से संपर्क करें।"
        : "Contact a clinician if symptoms worsen, persist or concern you.",
      hindi ? "सीने में दर्द, गंभीर सांस की परेशानी या बेहोशी हो तो तुरंत आपातकालीन मदद लें।"
        : "Seek emergency help for chest pain, severe breathing difficulty or unconsciousness.",
    ],
  };
};
