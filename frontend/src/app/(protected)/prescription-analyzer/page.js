"use client";
import "@/styles/reports.css";

import { useMemo, useState } from "react";
import {
  FaBell,
  FaExclamationTriangle,
  FaFileMedical,
  FaPills,
  FaShieldAlt,
  FaUpload,
} from "react-icons/fa";
import { analyzePrescription, reviewPrescription } from "@/services/prescriptionService";
import { createMedicineReminder } from "@/services/reminderService";
import { explainHindiDirection, translatePrescription } from "@/utils/prescriptionLanguage";
import "@/styles/prescriptionAnalyzer.css";

const emptyAnalysis = {
  summary: "",
  medicines: [],
  safetyWarnings: [],
  possibleInteractions: [],
  adherenceTips: [],
  nextSteps: [],
  disclaimer: "",
};

const lookupLabels = {
  "name found": "Name found in RxNorm",
  "not found": "No matching name in RxNorm. Check the spelling or ask your pharmacist.",
  "lookup unavailable": "RxNorm unavailable. Try again later.",
  "lookup not enabled": "External lookup not enabled",
  unverified: "Name needs manual review",
};

export default function PrescriptionAnalyzerPage() {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showExtractedText, setShowExtractedText] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [allowLookup, setAllowLookup] = useState(false);
  const [checkProfile, setCheckProfile] = useState(false);
  const [language, setLanguage] = useState("en");
  const [edited, setEdited] = useState(false);
  const [notice, setNotice] = useState("");
  const [reviewing, setReviewing] = useState(false);

  const analysis = result?.analysis || emptyAnalysis;
  const hasResult = Boolean(result);
  const t = (text) => translatePrescription(text, language);

  const medicineCount = useMemo(
    () => analysis.medicines?.length || 0,
    [analysis.medicines]
  );

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!file) {
      setError("Upload a prescription image or PDF first.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const data = await analyzePrescription(file, { useAI, allowLookup, checkProfile, language });
      setResult(data);
      setEdited(false);
      setNotice("");
    } catch (err) {
      setError(err.message || "Could not analyze prescription");
    } finally {
      setLoading(false);
    }
  };

  const editMedicine = (index, field, value) => {
    setResult((current) => ({ ...current, analysis: { ...current.analysis, agentAnalysis: null,
      medicines: current.analysis.medicines.map((item, i) => i === index ? { ...item, [field]: value, lookup: null, confidence: "Needs confirmation" } : item),
    } }));
    setEdited(true);
    setNotice("");
  };

  const changeMedicines = (removeIndex = null) => {
    setResult((current) => ({ ...current, analysis: { ...current.analysis, agentAnalysis: null,
      medicines: removeIndex === null
        ? [...current.analysis.medicines, { name: "", dosage: "", frequency: "", duration: "", instructions: "", purpose: "" }]
        : current.analysis.medicines.filter((_, index) => index !== removeIndex),
    } }));
    setEdited(true);
    setNotice("");
  };

  const review = async () => {
    setReviewing(true);
    setNotice("");
    try {
      const checked = await reviewPrescription({ medicines: analysis.medicines, allowLookup, checkProfile, language: result.language });
      setResult((current) => ({ ...current, analysis: { ...current.analysis,
        medicines: checked.medicines, safetyWarnings: checked.safetyWarnings,
        safetyCheckNote: checked.safetyCheckNote, profileChecked: checked.profileChecked,
        profileCheckStatus: checked.profileCheckStatus,
      } }));
      setEdited(false);
      setNotice("Edited medicines checked. Confirm all details with your pharmacist.");
    } catch (err) { setNotice(err.message || "Could not check medicines."); }
    finally { setReviewing(false); }
  };

  const addReminder = async (medicine, time) => {
    try {
      await createMedicineReminder({ medicine: medicine.name, dosage: medicine.dosage,
        frequency: "daily", time, notes: "Created after confirming prescription instructions." });
      setNotice("Reminder created. Manage it on the Reminders page.");
      return true;
    } catch (err) { setNotice(err.message || "Could not create reminder."); return false; }
  };

  return (
    <main className="rx-analyzer-page">
      <section className="rx-analyzer-hero">
        <div>
          <span className="eyebrow">{t("AI prescription support")}</span>
          <h1>{t("AI Prescription Analyzer")}</h1>
          <p>
            {t("Upload a prescription to extract medicines, understand dose instructions, check safety points, and prepare reminder-friendly medication details.")}
          </p>
        </div>

        <div className="rx-analyzer-summary">
          <span><strong>{medicineCount}</strong> {t("Medicines found")}</span>
          <span><strong>{analysis.safetyWarnings?.length || 0}</strong> {t("Safety notes")}</span>
          <span><strong>{analysis.possibleInteractions?.length || 0}</strong> {t("Review points")}</span>
        </div>
      </section>

      <section className="rx-analyzer-layout">
        <form className="rx-upload-panel" onSubmit={handleSubmit}>
          <FaUpload aria-hidden="true" />
          <h2>{t("Upload prescription")}</h2>
          <p>{t("Use a clear PDF, PNG, JPG, or JPEG. Handwritten prescriptions work best when the photo is bright and uncropped.")}</p>

          <label className="rx-file-picker">
            <span>{file?.name || t("Choose prescription file")}</span>
            <input
              accept=".pdf,image/png,image/jpeg,image/jpg"
              type="file"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
            />
          </label>

          <label className="rx-option">{t("Explanation language")}
            <select value={language} onChange={(event) => {
              setLanguage(event.target.value);
              setResult(null);
              setEdited(false);
              setNotice("");
            }}>
              <option value="en">English</option><option value="hi">हिंदी</option>
            </select>
          </label>
          <label className="rx-check"><input type="checkbox" checked={useAI} onChange={(event) => setUseAI(event.target.checked)} /> {language === "hi" ? "पहचानी गई दवाओं के नाम Groq को भेजकर स्रोत आधारित जानकारी पाने की अनुमति दें।" : "Allow recognized medicine names to be sent to Groq for source-based education."}</label>
          <label className="rx-check"><input type="checkbox" checked={allowLookup} onChange={(event) => setAllowLookup(event.target.checked)} /> {t("Allow external RxNorm and FDA lookups for medicine names. If comparing Medical ID, its medicine names may also be sent.")}</label>
          <label className="rx-check"><input type="checkbox" checked={checkProfile} onChange={(event) => setCheckProfile(event.target.checked)} /> {t("Compare with my Medical ID allergies and medicines.")}</label>

          {error && <p className="form-error">{t(error)}</p>}

          <button className="rx-primary-action" disabled={loading} type="submit">
            {t(loading ? "Analyzing..." : "Analyze prescription")}
          </button>

          <small>
            {t("This does not replace a doctor or pharmacist review. Use it to understand and organize prescription information.")}
          </small>
        </form>

        <div className="rx-result-panel">
          {!hasResult ? (
            <div className="rx-empty-state">
              <FaFileMedical aria-hidden="true" />
              <h2>{t("Prescription analysis will appear here")}</h2>
              <p>{t("After upload, MediCare will show medicines, dose explanations, warnings, and next steps in a clean format.")}</p>
            </div>
          ) : (
            <>
              <section className="rx-section">
                <h2>{t("Clinical summary")}</h2>
                <p>{result.language === "hi" ? analysis.hindiSummary || "पर्चे में दी गई दवाओं की जानकारी नीचे है। नाम, मात्रा और समय डॉक्टर या फार्मासिस्ट से जाँचें।" : analysis.summary}</p>
                {analysis.aiUnavailable && <p>{t("AI is unavailable. Showing local extraction and guidance.")}</p>}
                {result.ocrConfidence != null && <p>{result.language === "hi" ? `लिखावट पहचान का भरोसा ${Math.round(result.ocrConfidence)}% · हर मात्रा की पुष्टि करें।` : `OCR confidence ${Math.round(result.ocrConfidence)}% · Text recognition only. Verify every dose.`}</p>}
                <p>{result.language === "hi" ? "नाम मिलाने से सभी एलर्जी या दवाओं के आपसी असर का पता नहीं चलता। फार्मासिस्ट से पुष्टि करें।" : analysis.safetyCheckNote}</p>
                {result && (analysis.profileCheckStatus === "compared" || (!analysis.profileCheckStatus && analysis.profileChecked)) && <p>{t("Medical ID compared with limited name matching.")}</p>}
                {analysis.profileCheckStatus === "not found" && <p>{t("No Medical ID was found for this signed-in account. Open")} <a href="/medical-id">{result.language === "hi" ? "मेडिकल आईडी" : "Medical ID"}</a> {t("to check the saved profile.")}</p>}
                {analysis.profileCheckStatus === "not requested" && <p>{t("Medical ID comparison was not requested for this analysis.")}</p>}
              </section>

              {analysis.agentAnalysis && <section className="rx-section">
                <h2>{language === "hi" ? "स्रोत आधारित जानकारी" : "Source-based medicine education"}</h2>
                {analysis.agentAnalysis.notes.map((note) => <div key={note.topic}>
                  <p>{note.text}</p>
                  {note.sourceIds.map((id) => {
                    const source = analysis.agentAnalysis.sources.find((item) => item.id === id);
                    return source ? <a key={id} href={source.source} target="_blank" rel="noreferrer">{source.title} </a> : null;
                  })}
                </div>)}
              </section>}
              {analysis.agentStatus === "unavailable" && !edited && <p>
                {language === "hi" ? "स्रोत आधारित जानकारी उपलब्ध नहीं है। डॉक्टर से पुष्टि करें।" : "Source-based AI education was unavailable. Confirm the prescription with your pharmacist."}
              </p>}

              <section className="rx-section">
                <div className="rx-section-head">
                  <h2>{t("Medicines")}</h2>
                  <FaPills aria-hidden="true" />
                </div>

                <div className="rx-medicine-grid">
                  {analysis.medicines?.map((medicine, index) => (
                    <article className="rx-medicine-card" key={index}>
                      {[["name", "Medicine name"], ["dosage", "Dose / strength"], ["frequency", "Frequency"], ["duration", "Duration"], ["instructions", "Instructions"], ["purpose", "Purpose"]].map(([field, label]) => (
                        <label className="rx-option" key={field}>{t(label)}
                          <input value={medicine[field] || ""} onChange={(event) => editMedicine(index, field, event.target.value)} />
                          {language === "hi" && field !== "name" && explainHindiDirection(medicine[field]) && <small>{explainHindiDirection(medicine[field])}</small>}
                          {language === "hi" && ["frequency", "duration", "instructions", "purpose"].includes(field) && !explainHindiDirection(medicine[field]) && medicine.hindi?.[field] && <small>{medicine.hindi[field]}</small>}
                        </label>
                      ))}
                      <p className="rx-confidence">{t(lookupLabels[medicine.lookup?.status] || "Not checked")}</p>
                      {result.language === "hi" && medicine.hindi && <small>हिंदी में समझें · {[medicine.hindi.frequency, medicine.hindi.duration, medicine.hindi.instructions, medicine.hindi.purpose].filter(Boolean).join(" · ") || "निर्देश डॉक्टर से जाँचें।"}</small>}
                      {medicine.lookup?.matches?.length > 0 && <small>{result.language === "hi" ? "RxNorm में मिले नाम" : "RxNorm suggestions"}: {medicine.lookup.matches.map((item) => item.name).join("; ")}</small>}
                      {!edited && <ReminderControl medicine={medicine} onAdd={addReminder} t={t} />}
                      <button type="button" className="rx-text-toggle" onClick={() => changeMedicines(index)}>{t("Remove medicine")}</button>
                      {medicine.reminderTimes?.length > 0 && (
                        <div className="rx-reminder-row">
                          <FaBell aria-hidden="true" />
                          {medicine.reminderTimes.join(", ")}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
                <button type="button" className="rx-text-toggle" disabled={analysis.medicines.length >= 20} onClick={() => changeMedicines()}>{t("Add medicine")}</button>
                {edited && <button className="rx-text-toggle" type="button" disabled={reviewing} onClick={review}>{t(reviewing ? "Checking..." : "Recheck edited medicines")}</button>}
                {notice && <p role="status">{t(notice)}</p>}
                {allowLookup && <small>{result.language === "hi" ? "स्रोत NLM, RxNorm। नाम मिलने से पर्चे की पुष्टि नहीं होती।" : "Source: National Library of Medicine (NLM), RxNorm. NLM does not endorse this product. Name matches do not verify the prescription."}</small>}
                {analysis.labelReviews?.length > 0 && <small>{result.language === "hi" ? "FDA लेबल जाँचे गए" : "FDA label sections checked for"} {analysis.labelReviews.map((item) => item.ingredient).join(", ")}. {result.language === "hi" ? "आपसी असर की पूरी जाँच नहीं हुई है।" : "This is not a complete interaction check."}</small>}
              </section>

              <section className="rx-alert-grid">
                <InfoList
                  icon={FaExclamationTriangle}
                  items={result.language === "hi" ? analysis.hindiGuidance?.safetyWarnings || ["दवा की मात्रा और एलर्जी डॉक्टर या फार्मासिस्ट से जाँचें।"] : analysis.safetyWarnings}
                  title={t("Safety warnings")} t={t}
                />
                <InfoList
                  icon={FaShieldAlt}
                  items={result.language === "hi" ? analysis.hindiGuidance?.possibleInteractions || ["दवाओं के आपसी असर की जाँच फार्मासिस्ट से करवाएँ।"] : analysis.possibleInteractions}
                  title={t("Interaction review")} t={t}
                />
              </section>

              <section className="rx-alert-grid">
                <InfoList items={result.language === "hi" ? ["निर्देश पक्का होने के बाद ही अलार्म लगाएँ।"] : analysis.adherenceTips} title={t("Adherence tips")} t={t} />
                <InfoList items={result.language === "hi" ? ["अस्पष्ट लिखावट डॉक्टर से जाँचें। गंभीर परेशानी होने पर तुरंत चिकित्सा सहायता लें।"] : analysis.nextSteps} title={t("Next steps")} t={t} />
              </section>

              {analysis.disclaimer && <p className="rx-disclaimer">{result.language === "hi" ? "यह जानकारी पर्चा समझने के लिए है। डॉक्टर या फार्मासिस्ट से पूछे बिना दवा शुरू, बंद या बदलें नहीं।" : analysis.disclaimer}</p>}

              <button
                className="rx-text-toggle"
                onClick={() => setShowExtractedText((value) => !value)}
                type="button"
              >
                {t(showExtractedText ? "Hide extracted text" : "Show extracted text")}
              </button>

              {showExtractedText && (
                <pre className="rx-extracted-text">{result.extractedText}</pre>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}

function ReminderControl({ medicine, onAdd, t }) {
  const [time, setTime] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [added, setAdded] = useState(false);
  return <div className="rx-reminder-control">
    <label className="rx-option">{t("Reminder time")} <input type="time" value={time} onChange={(event) => setTime(event.target.value)} /></label>
    <label className="rx-check"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> {t("I confirmed this medicine, dose and daily schedule with my prescriber or pharmacist.")}</label>
    <button type="button" className="rx-text-toggle" disabled={!time || !confirmed || added} onClick={async () => {
      if (await onAdd(medicine, time)) setAdded(true);
    }}>{t(added ? "Reminder requested" : "Add daily reminder")}</button>
  </div>;
}

function InfoList({ icon: Icon, items = [], title, t }) {
  const visibleItems = items.length > 0 ? items : [t("No specific item was detected. Confirm details with your care provider.")];

  return (
    <section className="rx-info-list">
      <div className="rx-section-head">
        <h2>{title}</h2>
        {Icon && <Icon aria-hidden="true" />}
      </div>
      <ul>
        {visibleItems.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </section>
  );
}
