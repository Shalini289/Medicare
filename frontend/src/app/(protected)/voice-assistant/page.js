"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FaCalendarCheck,
  FaHospital,
  FaMicrophone,
  FaMicrophoneSlash,
  FaPrescriptionBottleAlt,
  FaVolumeUp,
} from "react-icons/fa";
import { checkSymptoms } from "@/services/aiService";
import { cleanApiErrorMessage } from "@/utils/api";
import "@/styles/voiceAssistant.css";

const language = { label: "हिंदी", speech: "hi-IN" };

const quickActions = [
  {
    label: "डॉक्टर बुक करें",
    href: "/doctors",
    icon: FaCalendarCheck,
    phrases: ["doctor", "appointment", "book", "consult", "डॉक्टर", "अपॉइंटमेंट", "मुलाकात", "बुक"],
  },
  {
    label: "अस्पताल खोजें",
    href: "/find-care",
    icon: FaHospital,
    phrases: ["hospital", "near me", "location", "bed", "अस्पताल", "हॉस्पिटल", "नज़दीक", "पास में"],
  },
  {
    label: "दवा की पर्ची पढ़ें",
    href: "/prescription-analyzer",
    icon: FaPrescriptionBottleAlt,
    phrases: ["prescription", "medicine", "tablet", "dose", "पर्ची", "दवा", "गोली"],
  },
];

const getSpeechRecognition = () => {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
};

const buildSpokenSummary = (result) => {
  const urgencyLabels = { high: "जल्दी चिकित्सा सहायता लें", routine: "सामान्य सलाह", low: "कम ज़रूरी", not_applicable: "स्वास्थ्य से जुड़ा सवाल पूछें" };
  const parts = [
    result?.summary,
    result?.urgency ? `ज़रूरत: ${urgencyLabels[result.urgency] || result.urgency}.` : "",
    result?.advice?.length ? `सलाह: ${result.advice.slice(0, 2).join(" ")}` : "",
    result?.nextSteps?.length ? `अगला कदम: ${result.nextSteps[0]}` : "",
  ];

  return parts.filter(Boolean).join(" ");
};

export default function VoiceAssistantPage() {
  const router = useRouter();
  const recognitionRef = useRef(null);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const suggestedAction = useMemo(() => {
    const normalized = text.toLowerCase();
    return quickActions.find((action) =>
      action.phrases.some((phrase) => normalized.includes(phrase))
    );
  }, [text]);

  const startListening = () => {
    const SpeechRecognition = getSpeechRecognition();

    if (!SpeechRecognition) {
      setError("इस ब्राउज़र में आवाज़ पहचानने की सुविधा उपलब्ध नहीं है। आप अपना सवाल लिख सकते हैं।");
      return;
    }

    setError("");
    const recognition = new SpeechRecognition();
    recognition.lang = language.speech;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognitionRef.current = recognition;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((item) => item[0].transcript)
        .join(" ")
        .trim();

      setText(transcript);
    };

    recognition.onerror = () => {
      setError("आवाज़ साफ़ नहीं सुनाई दी। फिर कोशिश करें या अपना सवाल लिखें।");
      setListening(false);
    };

    recognition.onend = () => setListening(false);
    recognition.start();
    setListening(true);
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const speak = (message) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      setError("इस ब्राउज़र में आवाज़ में जवाब सुनाने की सुविधा उपलब्ध नहीं है।");
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = language.speech;
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  };

  const analyzeVoiceRequest = async () => {
    if (!text.trim()) {
      setError("पहले स्वास्थ्य से जुड़ा सवाल बोलें या लिखें।");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await checkSymptoms(text, "hi");
      const nextResult = {
        conditions: response?.conditions || [],
        urgency: response?.urgency || "routine",
        advice: response?.advice || [],
        nextSteps: response?.nextSteps || [],
        summary: response?.summary || "",
      };

      setResult(nextResult);
      speak(buildSpokenSummary(nextResult));
    } catch (err) {
      const message = cleanApiErrorMessage(err.message);
      setError(err.status === 401
        ? "कृपया पहले लॉग इन करें।"
        : /[\u0900-\u097F]/.test(message)
          ? message
          : "अभी जवाब नहीं मिल सका। इंटरनेट जांचें और फिर कोशिश करें।");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="voice-assistant-page" lang="hi">
      <section className="voice-hero">
        <div>
          <span className="eyebrow">ग्रामीण क्षेत्रों के लिए</span>
          <h1>आवाज़ से स्वास्थ्य सहायता</h1>
          <p>
            अपनी भाषा में लक्षण बताएं या लिखें। आसान स्वास्थ्य सलाह पाएं और डॉक्टर, अस्पताल या दवा की पर्ची से जुड़ी मदद जल्दी खोजें।
          </p>
        </div>

        <div className={`voice-status-card ${listening ? "is-listening" : ""}`}>
          {listening ? <FaMicrophone aria-hidden="true" /> : <FaMicrophoneSlash aria-hidden="true" />}
          <strong>{listening ? "सुन रहे हैं" : "तैयार"}</strong>
          <span>{language.label} में सहायता</span>
        </div>
      </section>

      <section className="voice-layout">
        <div className="voice-control-panel">
          <div className="voice-button-row">
            <button onClick={listening ? stopListening : startListening} type="button">
              {listening ? <FaMicrophoneSlash aria-hidden="true" /> : <FaMicrophone aria-hidden="true" />}
              {listening ? "सुनना बंद करें" : "बोलकर बताएं"}
            </button>
            <button onClick={() => speak(text || "कृपया स्वास्थ्य से जुड़ा सवाल बोलें या लिखें।")} type="button">
              <FaVolumeUp aria-hidden="true" />
              लिखे जवाब को सुनें
            </button>
          </div>

          <label>
            अपना सवाल बोलें या लिखें
            <textarea
              onChange={(event) => setText(event.target.value)}
              placeholder="उदाहरण: मुझे दो दिन से बुखार और खांसी है"
              value={text}
            />
          </label>

          {error && <p className="form-error">{error}</p>}

          <button className="voice-primary-action" disabled={loading} onClick={analyzeVoiceRequest} type="button">
            {loading ? "जवाब तैयार हो रहा है..." : "स्वास्थ्य सलाह पाएं"}
          </button>

          {suggestedAction && (
            <button className="voice-suggested-action" onClick={() => router.push(suggestedAction.href)} type="button">
              {suggestedAction.label} खोलें
            </button>
          )}
        </div>

        <div className="voice-result-panel">
          {!result ? (
            <div className="voice-empty-state">
              <FaMicrophone aria-hidden="true" />
              <h2>बोलकर पूछें</h2>
              <p>लक्षण, दवा, डॉक्टर से मिलने, अस्पताल खोजने या पर्ची के बारे में आसान शब्दों में पूछें।</p>
            </div>
          ) : (
            <>
              <section className={`voice-guidance-card urgency-${result.urgency}`}>
                <div>
                  <span>कितनी जल्दी मदद लें</span>
                  <strong>{({ high: "तुरंत", routine: "सामान्य", low: "कम", not_applicable: "लागू नहीं" })[result.urgency] || result.urgency}</strong>
                </div>
                <p>{result.summary || "आपके सवाल के आधार पर स्वास्थ्य सलाह।"}</p>
              </section>

              <section className="voice-info-grid">
                <InfoList items={result.conditions} title="संभावित देखभाल" />
                <InfoList items={result.advice} title="सलाह" />
                <InfoList items={result.nextSteps} title="आगे क्या करें" />
              </section>
            </>
          )}

          <section className="voice-quick-actions">
            <h2>जल्दी करें</h2>
            <div>
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button key={action.href} onClick={() => router.push(action.href)} type="button">
                    <Icon aria-hidden="true" />
                    {action.label}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}

function InfoList({ items = [], title }) {
  const visibleItems = items.length ? items : ["कोई खास जानकारी नहीं मिली। लक्षण बने रहें या गंभीर हों तो डॉक्टर से सलाह लें।"];

  return (
    <article className="voice-info-list">
      <h2>{title}</h2>
      <ul>
        {visibleItems.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </article>
  );
}
