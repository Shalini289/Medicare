"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, cleanApiErrorMessage } from "@/utils/api";
import { getToken } from "@/utils/auth";
import { normalizeSymptomResult } from "@/utils/symptomResult";
import "@/styles/symptoms.css";

const commonSymptoms = [
  "Fever", "Cough", "Headache", "Nausea", "Chest pain",
  "Fatigue", "Sore throat", "Shortness of breath", "Back pain",
];

const urgencyLabels = {
  high: "Urgent care", review: "Medical review", routine: "Routine guidance",
  low: "General guidance", unknown: "Assessment needed", not_applicable: "Outside scope",
};

export default function SymptomPage() {
  const [input, setInput] = useState("");
  const [duration, setDuration] = useState("");
  const [severity, setSeverity] = useState("moderate");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [saveLocally, setSaveLocally] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loginRequired, setLoginRequired] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("symptomHistory");
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed)) setHistory(parsed.slice(0, 5));
    } catch {
      // Storage may be unavailable or contain an invalid value.
    }
  }, []);

  const composedSymptoms = useMemo(() => [
    input.trim(),
    duration.trim() ? `Duration: ${duration.trim()}` : "",
    `Severity: ${severity}`,
  ].filter(Boolean).join("\n"), [duration, input, severity]);

  const addSymptom = (symptom) => {
    setInput((current) => {
      const parts = current.split(",").map((item) => item.trim().toLowerCase());
      return parts.includes(symptom.toLowerCase()) ? current : current ? `${current}, ${symptom}` : symptom;
    });
  };

  const saveHistory = (entry) => {
    if (!saveLocally) return;
    const next = [entry, ...history].slice(0, 5);
    setHistory(next);
    try { localStorage.setItem("symptomHistory", JSON.stringify(next)); } catch { /* Storage is optional. */ }
  };

  const clearHistory = () => {
    try { localStorage.removeItem("symptomHistory"); } catch { /* Storage may be unavailable. */ }
    setHistory([]);
    setSaveLocally(false);
  };

  const checkSymptoms = async (event) => {
    event.preventDefault();
    if (!input.trim()) return setError("Describe at least one symptom first.");
    const token = getToken();
    if (!token) {
      setResult(null);
      setLoginRequired(true);
      setError("Log in to use the symptom checker.");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    setLoginRequired(false);
    try {
      const response = await api("/api/ai/symptoms", "POST", { symptoms: composedSymptoms, useAI }, token);
      const guidance = normalizeSymptomResult(response);
      if (!guidance) throw new Error("The guidance response could not be read. Please try again.");
      setResult(guidance);
      saveHistory({ id: Date.now(), symptoms: input, duration, severity, result: guidance });
    } catch (err) {
      const needsLogin = err.status === 401;
      setLoginRequired(needsLogin);
      setError(needsLogin ? "Log in again to use the symptom checker."
        : cleanApiErrorMessage(err.message) || "Could not check symptoms. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="symptom-checker">
      <header className="symptom-heading">
        <span>Health tools</span>
        <h1>AI Symptom Checker</h1>
        <p>Describe what you are feeling to get general care guidance.</p>
      </header>

      <form className="symptom-form" onSubmit={checkSymptoms}>
        <section>
          <h2>Common symptoms</h2>
          <p>Select any that apply, or describe your symptoms below.</p>
          <div className="symptom-options">
            {commonSymptoms.map((symptom) => (
              <button type="button" key={symptom} onClick={() => addSymptom(symptom)}>{symptom}</button>
            ))}
          </div>
        </section>
        <label className="symptom-field">Your symptoms
          <textarea value={input} maxLength={2000} required
            placeholder="For example, lower back pain that started yesterday"
            onChange={(event) => setInput(event.target.value)} />
        </label>
        <div className="symptom-fields">
          <label className="symptom-field">Duration
            <input value={duration} maxLength={80} placeholder="e.g. 2 days"
              onChange={(event) => setDuration(event.target.value)} />
          </label>
          <label className="symptom-field">Severity
            <select value={severity} onChange={(event) => setSeverity(event.target.value)}>
              <option value="mild">Mild</option>
              <option value="moderate">Moderate</option>
              <option value="severe">Severe</option>
            </select>
          </label>
        </div>
        <label className="symptom-save">
          <input type="checkbox" checked={saveLocally} onChange={(event) => setSaveLocally(event.target.checked)} />
          Save this check on this device
        </label>
        <label className="symptom-save">
          <input type="checkbox" checked={useAI} onChange={(event) => setUseAI(event.target.checked)} />
          Allow AI explanations through Groq
        </label>
        <p className="symptom-privacy">Your description is sent to the server. If you opt in, recognized symptom categories may be sent to Groq for source-based education.</p>
        <button className="symptom-submit" type="submit" disabled={loading}>
          {loading ? "Checking symptoms…" : "Check symptoms"}
        </button>
      </form>

      {error && <div className="symptom-message" role="alert">
        <p>{error}</p>{loginRequired && <Link href="/login">Log in</Link>}
      </div>}

      <div aria-live="polite" aria-busy={loading}>
        {result && <section className="symptom-guidance">
          <div className="symptom-guidance-heading">
            <h2>Care guidance</h2>
            <span className={`symptom-badge ${result.urgency}`}>{urgencyLabels[result.urgency]}</span>
          </div>
          {result.summary && <p className="symptom-summary">{result.summary}</p>}
          {result.urgency === "high" && <p className="symptom-urgent">
            Seek urgent medical help. If this is an emergency, contact local emergency services now.
          </p>}
          <GuidanceList title="Possible explanations" items={result.conditions} />
          <GuidanceList title="General advice" items={result.advice} />
          <GuidanceList title="Next steps" items={result.nextSteps} />
          {result.sources?.length > 0 && <section className="symptom-guidance-section">
            <h3>Sources</h3>
            <ul>{result.sources.map((source) => <li key={source.id}>
              <a href={source.source} target="_blank" rel="noreferrer">{source.title}</a>
            </li>)}</ul>
          </section>}
          {result.aiStatus === "unavailable" && <p>Source-based AI guidance was unavailable. Local guidance is shown.</p>}
        </section>}
      </div>

      <p className="symptom-disclaimer">This tool provides general information. A qualified clinician can assess your symptoms and recommend care. If you think you have an emergency, seek immediate help.</p>

      {history.length > 0 && <section className="symptom-recent">
        <div className="symptom-guidance-heading">
          <h2>Saved on this device</h2>
          <button type="button" onClick={clearHistory}>Clear history</button>
        </div>
        {history.map((entry, index) => {
          const savedResult = normalizeSymptomResult(entry.result);
          if (!savedResult) return null;
          return <button className="symptom-history-item" type="button" key={entry.id || index}
            onClick={() => { setResult(savedResult); setError(""); }}>
            <strong>{entry.symptoms || "Previous check"}</strong>
            <span>{[entry.severity, entry.duration].filter(Boolean).join(" · ")}</span>
          </button>;
        })}
      </section>}
    </main>
  );
}

function GuidanceList({ title, items }) {
  if (!items?.length) return null;
  return <section className="symptom-guidance-section">
    <h3>{title}</h3>
    <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
  </section>;
}
