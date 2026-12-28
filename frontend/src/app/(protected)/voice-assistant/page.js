"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FaCalendarCheck, FaExclamationTriangle, FaHospital, FaLocationArrow,
  FaMicrophone, FaPause, FaPrescriptionBottleAlt, FaStop, FaVolumeUp,
} from "react-icons/fa";
import { checkSymptoms } from "@/services/aiService";
import { getToken } from "@/utils/auth";
import { getLocalGuidance, hasEmergencyTerms } from "@/utils/voiceGuidance";

const copy = {
  hi: {
    eyebrow: "ग्रामीण क्षेत्रों के लिए", title: "स्वास्थ्य सहायक",
    intro: "अपनी परेशानी बोलें या लिखें। सरल भाषा में स्वास्थ्य मार्गदर्शन पाएं।",
    language: "जवाब की भाषा", speechLanguage: "बोलने की भाषा",
    start: "बोलना शुरू करें", stop: "सुनना बंद करें", listening: "सुन रहे हैं…",
    or: "या लिखें", question: "अपनी परेशानी बताएं",
    placeholder: "उदाहरण: मुझे दो दिन से बुखार और खांसी है",
    submit: "मार्गदर्शन पाएं", loading: "जवाब तैयार हो रहा है…",
    examples: "उदाहरण सवाल", quick: "त्वरित विकल्प",
    doctor: "डॉक्टर से मिलें", hospital: "अस्पताल खोजें", prescription: "दवा की पर्ची पढ़ें",
    result: "आपका मार्गदर्शन", urgency: "मदद की ज़रूरत", conditions: "लक्षणों की जानकारी",
    advice: "सामान्य सलाह", steps: "अगला कदम", read: "जवाब सुनें", stopAudio: "आवाज़ बंद करें",
    emergency: "आपातकालीन मदद", emergencyText: "सीने में तेज दर्द, सांस लेने में गंभीर परेशानी या बेहोशी हो तो तुरंत आपातकालीन सहायता लें। भारत में 112 पर कॉल करें।",
    call: "112 पर कॉल करें", notice: "यह सामान्य जानकारी है। जांच और इलाज के लिए योग्य डॉक्टर से संपर्क करें।",
    privacy: "गोपनीयता और इंटरनेट", low: "कम इंटरनेट मोड",
    lowInfo: "इस मोड में जवाब इसी डिवाइस पर सामान्य नियमों से बनता है। बोलकर लिखने के लिए ब्राउज़र ऑनलाइन सेवा इस्तेमाल कर सकता है।",
    privacyInfo: "मार्गदर्शन भेजने पर आपका सवाल सर्वर और उपलब्ध AI सेवा को भेजा जा सकता है। सवाल इस पेज पर स्थायी रूप से सेव नहीं किए जाते।",
    speechInfo: "बोलने की भाषा ब्राउज़र पर निर्भर है। आवाज़ ऑनलाइन सेवा को भेजी जा सकती है। जवाब हिंदी या अंग्रेज़ी में मिलते हैं।",
    clear: "सवाल और जवाब मिटाएं", nearby: "पास के अस्पताल नक्शे पर देखें",
    locationInfo: "स्थान साझा करने पर नक्शा सेवा को आपकी लोकेशन भेजी जाएगी।",
    locationError: "स्थान नहीं मिल सका। अस्पताल सूची में अपना शहर चुनें।",
    noSpeech: "इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। आप सवाल लिख सकते हैं।",
    micError: "माइक्रोफ़ोन इस्तेमाल नहीं हो सका। अनुमति जांचें या सवाल लिखें।",
    audioError: "इस ब्राउज़र में आवाज़ सुनाने की सुविधा उपलब्ध नहीं है।",
    empty: "पहले अपनी परेशानी बोलें या लिखें।", login: "ऑनलाइन मार्गदर्शन के लिए लॉग इन करें या कम इंटरनेट मोड चुनें।",
    error: "जवाब नहीं मिल सका। इंटरनेट जांचें या कम इंटरनेट मोड चुनें।",
    exampleTexts: ["मुझे दो दिन से बुखार है", "मुझे सिरदर्द है", "मुझे खांसी हो रही है", "मुझे कमजोरी लग रही है"],
    exampleLabels: ["बुखार", "सिरदर्द", "खांसी", "कमजोरी"],
    urgencyLabels: { high: "तुरंत चिकित्सा सहायता लें", routine: "सामान्य देखभाल", low: "कम", unknown: "जांच ज़रूरी", not_applicable: "लागू नहीं" },
  },
  en: {
    eyebrow: "For rural communities", title: "Health assistant",
    intro: "Speak or write about your symptoms. Get guidance in simple language.",
    language: "Response language", speechLanguage: "Spoken language",
    start: "Start speaking", stop: "Stop listening", listening: "Listening…",
    or: "Or type", question: "Describe your symptoms",
    placeholder: "For example: I have had a fever and cough for two days",
    submit: "Get guidance", loading: "Preparing your response…",
    examples: "Example questions", quick: "Quick actions",
    doctor: "Find a doctor", hospital: "Find a hospital", prescription: "Read a prescription",
    result: "Your guidance", urgency: "Care urgency", conditions: "Symptom information",
    advice: "General advice", steps: "Next steps", read: "Read response aloud", stopAudio: "Stop audio",
    emergency: "Emergency help", emergencyText: "For severe chest pain, serious breathing difficulty or unconsciousness, seek emergency help immediately. In India, call 112.",
    call: "Call 112", notice: "This is general information. Contact a qualified clinician for assessment and treatment.",
    privacy: "Privacy and connection", low: "Low-bandwidth mode",
    lowInfo: "This mode uses basic rules on your device. Browser speech recognition may still use an online service.",
    privacyInfo: "Submitting guidance may send your question to the server and its AI provider. This page does not permanently save your questions.",
    speechInfo: "Spoken language support depends on your browser, which may send audio to an online service. Responses are available in Hindi or English.",
    clear: "Clear question and response", nearby: "View nearby hospitals on a map",
    locationInfo: "Sharing your location sends it to the map service.",
    locationError: "Location unavailable. Search for a hospital by city instead.",
    noSpeech: "Speech recognition is unavailable in this browser. You can type instead.",
    micError: "Microphone unavailable. Check permissions or type your question.",
    audioError: "Read-aloud is unavailable in this browser.",
    empty: "Speak or type your symptoms first.", login: "Log in for online guidance or select low-bandwidth mode.",
    error: "Could not get a response. Check your connection or select low-bandwidth mode.",
    exampleTexts: ["I have had a fever for two days", "I have a headache", "I have a cough", "I feel weak"],
    exampleLabels: ["Fever", "Headache", "Cough", "Weakness"],
    urgencyLabels: { high: "Seek urgent medical help", routine: "Routine care", low: "Low", unknown: "Assessment needed", not_applicable: "Not applicable" },
  },
};

const speechLocales = [
  ["hi-IN", "हिंदी"], ["en-IN", "English"], ["mr-IN", "मराठी"],
  ["bn-IN", "বাংলা"], ["ta-IN", "தமிழ்"], ["te-IN", "తెలుగు"],
];

export default function VoiceAssistantPage() {
  const [language, setLanguage] = useState("hi");
  const [speechLocale, setSpeechLocale] = useState("hi-IN");
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lowData, setLowData] = useState(false);
  const [mapUrl, setMapUrl] = useState("");
  const [locating, setLocating] = useState(false);
  const recognitionRef = useRef(null);
  const requestRef = useRef(0);
  const locationRef = useRef(0);
  const t = copy[language];

  useEffect(() => () => {
    requestRef.current += 1;
    locationRef.current += 1;
    if (recognitionRef.current) {
      recognitionRef.current.onend = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.onresult = null;
      recognitionRef.current.abort();
    }
    window.speechSynthesis?.cancel();
  }, []);

  const stopAudio = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const discardRecognition = () => {
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
      recognitionRef.current = null;
    }
    setListening(false);
  };

  const startListening = () => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return setError(t.noSpeech);
    stopAudio();
    setError("");
    const recognition = new Recognition();
    const prefix = text.trim();
    recognition.lang = speechLocale;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognitionRef.current = recognition;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results, (item) => item[0].transcript).join(" ").trim();
      requestRef.current += 1;
      setLoading(false);
      setText([prefix, transcript].filter(Boolean).join(" "));
      setResult(null);
    };
    recognition.onerror = () => {
      setError(t.micError);
      setListening(false);
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      setListening(false);
    };
    try {
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setError(t.micError);
      setListening(false);
    }
  };

  const speakResult = () => {
    if (speaking) return stopAudio();
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return setError(t.audioError);
    stopListening();
    const message = [result?.summary, t.urgencyLabels[result?.urgency],
      ...(result?.conditions || []), ...(result?.advice || []), ...(result?.nextSteps || [])]
      .filter(Boolean).join(" ");
    const utterance = new window.SpeechSynthesisUtterance(message);
    utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
    utterance.rate = 0.9;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = (event) => {
      setSpeaking(false);
      if (!["canceled", "interrupted"].includes(event.error)) setError(t.audioError);
    };
    window.speechSynthesis.cancel();
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const clear = () => {
    requestRef.current += 1;
    locationRef.current += 1;
    discardRecognition();
    stopAudio();
    setText("");
    setResult(null);
    setError("");
    setLoading(false);
    setMapUrl("");
    setLocating(false);
  };

  const changeLanguage = (value) => {
    requestRef.current += 1;
    discardRecognition();
    stopAudio();
    setResult(null);
    setError("");
    setLoading(false);
    setLanguage(value);
    setSpeechLocale(value === "hi" ? "hi-IN" : "en-IN");
  };

  const analyze = async () => {
    if (!text.trim()) return setError(t.empty);
    stopListening();
    stopAudio();
    setError("");
    setResult(null);
    if (hasEmergencyTerms(text) || lowData) {
      setResult(getLocalGuidance(text, language));
      return;
    }
    if (!getToken()) return setError(t.login);
    const request = ++requestRef.current;
    setLoading(true);
    try {
      const response = await checkSymptoms(text.trim(), language);
      if (request === requestRef.current) setResult(response);
    } catch (err) {
      if (request === requestRef.current) setError(err.status === 401 ? t.login : t.error);
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  };

  const findNearby = () => {
    setMapUrl("");
    if (!navigator.geolocation) return setError(t.locationError);
    setLocating(true);
    const request = ++locationRef.current;
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request !== locationRef.current) return;
      const query = encodeURIComponent(`hospital near ${coords.latitude},${coords.longitude}`);
      setMapUrl(`https://www.google.com/maps/search/?api=1&query=${query}`);
      setLocating(false);
    }, () => {
      if (request !== locationRef.current) return;
      setLocating(false);
      setError(t.locationError);
    }, { timeout: 10000, maximumAge: 60000 });
  };

  const actions = [
    ["/doctors", t.doctor, FaCalendarCheck],
    ["/hospital", t.hospital, FaHospital],
    ["/prescription-analyzer", t.prescription, FaPrescriptionBottleAlt],
  ];

  return (
    <main className="voice-assistant-page" lang={language}>
      <header className="voice-hero">
        <div>
          <span className="voice-eyebrow">{t.eyebrow}</span>
          <h1>{t.title}</h1>
          <p>{t.intro}</p>
        </div>
        <label className="voice-language">{t.language}
          <select value={language} onChange={(event) => changeLanguage(event.target.value)}>
            <option value="hi">हिंदी</option><option value="en">English</option>
          </select>
        </label>
      </header>

      <section className="voice-emergency" aria-label={t.emergency}>
        <FaExclamationTriangle aria-hidden="true" />
        <div><strong>{t.emergency}</strong><p>{t.emergencyText}</p></div>
        <a href="tel:112">{t.call}</a>
      </section>

      <div className="voice-layout">
        <section className="voice-control-panel">
          <label className="voice-speech-language">{t.speechLanguage}
            <select value={speechLocale} disabled={listening}
              onChange={(event) => setSpeechLocale(event.target.value)}>
              {speechLocales.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <p className="voice-helper">{t.speechInfo}</p>
          <div className="voice-mic-area">
            <button className={`voice-mic ${listening ? "is-listening" : ""}`} type="button"
              onClick={listening ? stopListening : startListening} aria-label={listening ? t.stop : t.start}>
              {listening ? <FaStop aria-hidden="true" /> : <FaMicrophone aria-hidden="true" />}
            </button>
            <strong role="status">{listening ? t.listening : t.start}</strong>
            {listening && <div className="voice-wave" aria-hidden="true"><i /><i /><i /><i /><i /></div>}
            <button className="voice-text-button" type="button" onClick={listening ? stopListening : startListening}>
              {listening ? <FaPause aria-hidden="true" /> : <FaMicrophone aria-hidden="true" />}
              {listening ? t.stop : t.start}
            </button>
          </div>
          <div className="voice-divider">{t.or}</div>
          <label className="voice-question">{t.question}
            <textarea value={text} maxLength={2000} placeholder={t.placeholder}
              onChange={(event) => {
                requestRef.current += 1;
                setLoading(false);
                setText(event.target.value);
                setResult(null);
              }} />
          </label>
          <label className="voice-mode"><input type="checkbox" checked={lowData}
            onChange={(event) => setLowData(event.target.checked)} /> {t.low}</label>
          <p className="voice-helper">{lowData ? t.lowInfo : t.privacyInfo}</p>
          <button className="voice-primary-action" type="button" disabled={loading || listening}
            onClick={analyze}>{loading ? t.loading : t.submit}</button>
          {error && <p className="voice-error" role="alert">{error}</p>}
          <div className="voice-examples">
            <h2>{t.examples}</h2>
            <div>{t.exampleLabels.map((label, index) =>
              <button type="button" key={label} onClick={() => {
                requestRef.current += 1;
                discardRecognition(); setLoading(false); setText(t.exampleTexts[index]); setResult(null); setError("");
              }}>{label}</button>)}</div>
          </div>
          <details className="voice-privacy">
            <summary>{t.privacy}</summary>
            <p>{t.lowInfo}</p><p>{t.privacyInfo}</p>
            <button type="button" className="voice-text-button" onClick={clear}>{t.clear}</button>
          </details>
        </section>

        <div className="voice-side">
          {result && <section className="voice-result-panel" aria-live="polite">
            <div className="voice-result-heading">
              <h2>{t.result}</h2>
              <button type="button" className="voice-text-button" onClick={speakResult}>
                {speaking ? <FaStop aria-hidden="true" /> : <FaVolumeUp aria-hidden="true" />}
                {speaking ? t.stopAudio : t.read}
              </button>
            </div>
            <div className={`voice-urgency ${result.urgency === "high" ? "is-high" : ""}`}>
              <span>{t.urgency}</span><strong>{t.urgencyLabels[result.urgency] || (language === "hi" ? "जांच ज़रूरी" : "Assessment needed")}</strong>
              {result.summary && <p>{result.summary}</p>}
            </div>
            {result.urgency === "high" && <p className="voice-error">{t.emergencyText} <a href="tel:112">{t.call}</a></p>}
            <InfoList title={t.conditions} items={result.conditions} />
            <InfoList title={t.advice} items={result.advice} />
            <InfoList title={t.steps} items={result.nextSteps} />
          </section>}
          <section className="voice-quick-actions">
            <h2>{t.quick}</h2>
            <div className="voice-action-grid">{actions.map(([href, label, Icon]) =>
              <Link href={href} key={href} prefetch={false}><Icon aria-hidden="true" />{label}</Link>)}</div>
            <p>{t.locationInfo}</p>
            <button type="button" className="voice-text-button" onClick={findNearby} disabled={locating}>
              <FaLocationArrow aria-hidden="true" />{t.nearby}
            </button>
            {mapUrl && <a className="voice-map-link" href={mapUrl} target="_blank" rel="noreferrer">{t.nearby} ↗</a>}
          </section>
          <p className="voice-notice">{t.notice}</p>
        </div>
      </div>
    </main>
  );
}

function InfoList({ title, items }) {
  if (!Array.isArray(items) || !items.length) return null;
  return <section className="voice-info-list"><h3>{title}</h3>
    <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
  </section>;
}
