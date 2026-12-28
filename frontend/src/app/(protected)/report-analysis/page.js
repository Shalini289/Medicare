"use client";

import { useState } from "react";
import Link from "next/link";
import { api } from "@/utils/api";
import "@/styles/reportAnalysis.css";

export default function ReportAnalysisPage() {
  const [file, setFile] = useState(null);
  const [useAI, setUseAI] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const analyze = async (event) => {
    event.preventDefault();
    if (!file) return setError("Choose a lab report first.");
    if (file.size > 8 * 1024 * 1024) return setError("Report must be 8 MB or smaller.");
    setLoading(true);
    setError("");
    setResult(null);
    const form = new FormData();
    form.append("file", file);
    form.append("useAI", String(useAI));
    try {
      setResult(await api("/api/report-analysis", "POST", form));
    } catch (err) {
      setError(err.message || "Could not analyze this report.");
    } finally {
      setLoading(false);
    }
  };

  return <main className="report-analysis-page">
    <header>
      <span className="report-analysis-tag">Health tools</span>
      <h1>Report Analysis</h1>
      <p>Review readings and reference ranges from a lab report in one place.</p>
    </header>
    <form className="report-analysis-panel" onSubmit={analyze}>
      <h2>Upload a lab report</h2>
      <p>Choose a clear PDF, PNG or JPEG, up to 8 MB and 10 PDF pages.</p>
      <label className="report-analysis-file">Report file
        <input type="file" accept=".pdf,.png,.jpg,.jpeg" required disabled={loading}
          onChange={(event) => { setFile(event.target.files?.[0] || null); setResult(null); setError(""); }} />
      </label>
      <label className="report-analysis-consent">
        <input type="checkbox" checked={useAI} disabled={loading}
          onChange={(event) => setUseAI(event.target.checked)} />
        Allow an AI explanation through Groq
      </label>
      <p className="report-analysis-note">If enabled, extracted text may be sent to Groq after common identifiers are removed. Other personal information may remain. The report is processed on the server and temporary files are deleted after analysis.</p>
      {error && <p className="report-analysis-error" role="alert">{error}</p>}
      <button type="submit" disabled={loading || !file}>{loading ? "Analyzing report…" : "Analyze report"}</button>
    </form>

    {result && <section className="report-analysis-panel" aria-live="polite">
      <h2>Report findings</h2>
      <p>Flags compare a value with the range printed on the report. Ranges can vary by laboratory and patient.</p>
      {result.readings?.length ? <div className="report-analysis-table">
        <table>
          <thead><tr><th>Test</th><th>Value</th><th>Printed range</th><th>Comparison</th></tr></thead>
          <tbody>{result.readings.map((reading, index) => <tr key={index}>
            <td>{reading.name}</td><td>{reading.value} {reading.unit}</td><td>{reading.reference}</td>
            <td><span className={`report-flag ${reading.flag}`}>{reading.flag}</span></td>
          </tr>)}</tbody>
        </table>
      </div> : <p>No values with clear printed numeric ranges were recognized. Review the extracted text below with your clinician.</p>}
      {result.explanation && <section>
        <h3>AI explanation</h3><p>{result.explanation.summary}</p>
        {result.explanation.questions?.length > 0 && <><h4>Questions for your clinician</h4>
          <ul>{result.explanation.questions.map((question, index) => <li key={index}>{question}</li>)}</ul></>}
      </section>}
      {["unavailable", "not configured"].includes(result.aiStatus) &&
        <p>AI explanation is {result.aiStatus}. The extracted findings are still available.</p>}
      {result.ocrConfidence != null && <p>OCR confidence {Math.round(result.ocrConfidence)}%. Check the extracted values against the original.</p>}
      <details><summary>View extracted text</summary><pre>{result.extractedText}</pre></details>
    </section>}
    <aside className="report-analysis-note">
      This tool can misread reports and cannot diagnose a condition. Review results with a qualified clinician.{" "}
      <Link href="/doctors">Find a doctor</Link>
    </aside>
  </main>;
}
