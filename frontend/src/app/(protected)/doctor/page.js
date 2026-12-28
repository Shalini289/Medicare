"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FaCalendarAlt, FaFilePrescription, FaMicrophone, FaSave, FaTrash, FaUserInjured } from "react-icons/fa";
import { getMyDoctorProfile } from "@/services/doctorService";
import { getPatientMedicalProfile } from "@/services/medicalProfileService";
import { getCurrentUser } from "@/utils/auth";
import { digitsOnlyPhone } from "@/utils/phoneValidation";
import {
  createDoctorNote,
  registerDoctorPatient,
  approveGuestAppointment,
  createDoctorPrescription,
  getDoctorDiagnosisSuggestions,
  getDoctorPortalDashboard,
  getDoctorPatientVitals,
  scheduleDoctorAppointment,
  updateDoctorAppointmentStatus,
  updateDoctorAvailability,
} from "@/services/doctorPortalService";
import "@/styles/doctorPortal.css";

const createMedicineLine = () => ({
  lineId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  name: "",
  dosage: "",
  frequency: "",
  duration: "",
  instructions: "",
});

const blankSchedule = {
  patientId: "",
  date: new Date().toISOString().slice(0, 10),
  time: "10:00",
};

const blankPrescription = {
  patientId: "",
  diagnosis: "",
  validUntil: "",
  followUpDate: "",
  patientInstructions: "",
  digitalSignature: "",
  notes: "",
  medicines: [createMedicineLine()],
};

const blankNote = {
  patientId: "",
  title: "",
  transcript: "",
  summary: "",
  plan: "",
};

const blankPatientRegistration = {
  name: "",
  email: "",
  phone: "",
  password: "",
};

const getToday = () => new Date().toISOString().slice(0, 10);

const defaultAvailability = [
  { day: "Monday", startTime: "09:00", endTime: "13:00", mode: "both" },
  { day: "Wednesday", startTime: "14:00", endTime: "18:00", mode: "video" },
];

const SpeechRecognition =
  typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);

export default function DoctorPortalPage() {
  const router = useRouter();
  const [doctorId, setDoctorId] = useState("");
  const [accessStatus, setAccessStatus] = useState("checking");
  const [dashboard, setDashboard] = useState(null);
  const [scheduleForm, setScheduleForm] = useState(blankSchedule);
  const [prescriptionForm, setPrescriptionForm] = useState(blankPrescription);
  const [noteForm, setNoteForm] = useState(blankNote);
  const [patientForm, setPatientForm] = useState(blankPatientRegistration);
  const [setupUrl, setSetupUrl] = useState("");
  const [aiInput, setAiInput] = useState("");
  const [aiResult, setAiResult] = useState(null);
  const [availability, setAvailability] = useState(defaultAvailability);
  const [availableToday, setAvailableToday] = useState(true);
  const [unavailableDates, setUnavailableDates] = useState([]);
  const [unavailableDateInput, setUnavailableDateInput] = useState("");
  const [appointmentTimeDrafts, setAppointmentTimeDrafts] = useState({});
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const patientRegistrationFormRef = useRef(null);

  const patients = useMemo(() => dashboard?.patients || [], [dashboard]);
  const appointments = useMemo(() => dashboard?.appointments || [], [dashboard]);
  const doctor = dashboard?.doctor;
  const unregisteredPatients = useMemo(() => {
    const patientsByEmail = new Map();
    const registeredEmails = new Set(patients.map((patient) => patient.email?.trim().toLowerCase()).filter(Boolean));

    appointments.forEach((appointment) => {
      const guest = appointment.guest;
      if (appointment.user || appointment.status !== "booked" || appointment.approvalStatus !== "pending" || !guest?.email) return;

      const email = guest.email.trim().toLowerCase();
      if (registeredEmails.has(email)) return;
      const existing = patientsByEmail.get(email);
      if (existing) {
        existing.appointmentCount += 1;
        return;
      }

      patientsByEmail.set(email, {
        email,
        name: guest.name || "Unregistered patient",
        phone: guest.phone || "",
        appointmentCount: 1,
        appointmentDate: appointment.time
          ? `${appointment.date} at ${appointment.time}`
          : `${appointment.date} · time awaiting doctor confirmation`,
      });
    });

    return [...patientsByEmail.values()];
  }, [appointments, patients]);

  const copyPatientToRegistrationForm = (patient) => {
    setPatientForm({
      name: patient.name === "Unregistered patient" ? "" : patient.name,
      email: patient.email,
      phone: patient.phone,
      password: "",
    });
    setStatus(`Patient details copied to the registration form for ${patient.email}.`);
    patientRegistrationFormRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const confirmAppointmentTime = async (appointment) => {
    const time = appointmentTimeDrafts[appointment._id] || appointment.time;
    if (!time) {
      setError("Choose a time before confirming this appointment.");
      return;
    }

    setError("");
    setStatus("");
    setSetupUrl("");
    try {
      const result = await approveGuestAppointment(doctorId, appointment._id, time);
      setSetupUrl(result.setupUrl || "");
      setStatus(result.createdPatient
        ? result.emailSent
          ? `Appointment confirmed. Password setup instructions were emailed to ${result.patient.email}.`
          : "Appointment confirmed. The setup email could not be delivered; use the setup link below."
        : `Appointment confirmed for ${result.patient.name}.`);
      await loadDashboard(doctorId);
    } catch (requestError) {
      setError(requestError.message || "Could not confirm appointment time.");
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      const user = getCurrentUser();

      if (user?.role !== "doctor") {
        setAccessStatus("denied");
        router.replace("/dashboard");
        return;
      }

      setAccessStatus("allowed");
    });
  }, [router]);

  const loadDashboard = useCallback(async (id) => {
    if (!id) return;

    setLoading(true);
    setError("");

    try {
      const data = await getDoctorPortalDashboard(id);
      setDashboard(data);
      setAvailability(data.doctor?.availabilitySchedule?.length ? data.doctor.availabilitySchedule : defaultAvailability);
      setAvailableToday(Boolean(data.doctor?.availableToday));
      setUnavailableDates(data.doctor?.unavailableDates || []);
      const firstPatient = data.patients?.[0]?._id || "";
      setScheduleForm((current) => ({ ...current, patientId: current.patientId || firstPatient }));
      setPrescriptionForm((current) => ({ ...current, patientId: current.patientId || firstPatient }));
      setNoteForm((current) => ({ ...current, patientId: current.patientId || firstPatient }));
    } catch (err) {
      setError(err.message || "Could not load doctor portal");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (accessStatus !== "allowed") return;

    queueMicrotask(() => {
      getMyDoctorProfile()
        .then((ownDoctor) => {
          if (!ownDoctor?._id) {
            throw new Error("Doctor profile not found for this account");
          }

          setDoctorId(ownDoctor._id);
          return loadDashboard(ownDoctor._id);
        })
        .catch((err) => {
          setError(err.message || "Could not load doctor portal");
          setLoading(false);
        });
    });
  }, [accessStatus, loadDashboard]);

  const patientOptions = patients.length ? patients : [{ _id: "", name: "No patients yet" }];

  const registerPatient = async (event) => {
    event.preventDefault();
    setError("");
    setStatus("");
    setSetupUrl("");

    try {
      const result = await registerDoctorPatient(patientForm);
      const patientId = result.patient._id;
      setPatientForm(blankPatientRegistration);
      setScheduleForm((current) => ({ ...current, patientId }));
      setPrescriptionForm((current) => ({ ...current, patientId }));
      setNoteForm((current) => ({ ...current, patientId }));
      setSetupUrl("");
      setStatus(result.msg || (result.created
        ? `Patient account created and password emailed to ${result.patient.email}.`
        : "Existing patient added to your patient list; their password was not changed."));
      await loadDashboard(doctorId);
    } catch (err) {
      setError(err.message || "Could not register patient");
    }
  };

  const changeMedicine = (index, field, value) => {
    setPrescriptionForm((current) => ({
      ...current,
      medicines: current.medicines.map((medicine, itemIndex) =>
        itemIndex === index ? { ...medicine, [field]: value } : medicine
      ),
    }));
  };

  const addMedicine = () => {
    setPrescriptionForm((current) => ({
      ...current,
      medicines: [...current.medicines, createMedicineLine()],
    }));
  };

  const removeMedicine = (index) => {
    setPrescriptionForm((current) => ({
      ...current,
      medicines: current.medicines.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const savePrescription = async (event) => {
    event.preventDefault();
    setError("");
    setStatus("");

    try {
      await createDoctorPrescription(doctorId, {
        ...prescriptionForm,
        doctorName: doctor?.name,
        digitalSignature: prescriptionForm.digitalSignature || doctor?.name,
      });
      setStatus("Digital prescription created for patient.");
      setPrescriptionForm((current) => ({
        ...blankPrescription,
        patientId: current.patientId,
        medicines: [createMedicineLine()],
      }));
      await loadDashboard(doctorId);
    } catch (err) {
      setError(err.message || "Could not create prescription");
    }
  };

  const saveAppointment = async (event) => {
    event.preventDefault();
    setError("");
    setStatus("");

    try {
      await scheduleDoctorAppointment(doctorId, scheduleForm);
      setStatus("Appointment scheduled.");
      await loadDashboard(doctorId);
    } catch (err) {
      setError(err.message || "Could not schedule appointment");
    }
  };

  const saveNote = async (event) => {
    event.preventDefault();
    setError("");
    setStatus("");

    try {
      await createDoctorNote(doctorId, {
        ...noteForm,
        type: "voice-note",
        diagnosisSuggestions: aiResult?.suggestions || [],
      });
      setStatus("Medical note saved.");
      setNoteForm((current) => ({ ...blankNote, patientId: current.patientId }));
      await loadDashboard(doctorId);
    } catch (err) {
      setError(err.message || "Could not save note");
    }
  };

  const askAI = async () => {
    if (!aiInput.trim()) return;
    setError("");
    setStatus("");

    try {
      const result = await getDoctorDiagnosisSuggestions(doctorId, { symptoms: aiInput });
      setAiResult(result);
      setNoteForm((current) => ({
        ...current,
        summary: current.summary || aiInput.slice(0, 180),
        plan: result.carePlan?.join("\n") || current.plan,
      }));
    } catch (err) {
      setError(err.message || "Could not get AI suggestions");
    }
  };

  const startVoiceNote = () => {
    if (!SpeechRecognition) {
      setError("Voice-to-text is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognitionRef.current = recognition;

    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(" ");

      setNoteForm((current) => ({ ...current, transcript: text }));
    };

    recognition.onend = () => setListening(false);
    recognition.start();
    setListening(true);
  };

  const stopVoiceNote = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const changeAvailability = (index, field, value) => {
    setAvailability((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  };

  const addAvailabilityRow = () => {
    setAvailability((current) => [...current, { day: "Friday", startTime: "09:00", endTime: "12:00", mode: "both" }]);
  };

  const addUnavailableDate = () => {
    if (!unavailableDateInput) return;
    setUnavailableDates((current) => [...new Set([...current, unavailableDateInput])].sort());
    setUnavailableDateInput("");
  };

  const saveAvailability = async () => {
    setError("");
    setStatus("");

    const invalidSlot = availability.find((slot) =>
      !slot.day.trim() || !slot.startTime || !slot.endTime || slot.startTime >= slot.endTime
    );
    if (invalidSlot) {
      setError("Each availability slot needs a day and a valid start time before its end time.");
      return;
    }

    try {
      await updateDoctorAvailability(doctorId, {
        availableToday,
        availability: availability.map((item) => `${item.day} ${item.startTime}-${item.endTime}`).join(", "),
        availabilitySchedule: availability,
        unavailableDates,
      });
      setStatus("Availability updated.");
      await loadDashboard(doctorId);
    } catch (err) {
      setError(err.message || "Could not update availability");
    }
  };

  if (accessStatus !== "allowed") {
    return (
      <main className="doctor-portal-page">
        <p className="doctor-alert">
          {accessStatus === "denied" ? "Doctor access only. Redirecting..." : "Checking doctor access..."}
        </p>
      </main>
    );
  }

  return (
    <main className="doctor-portal-page">
      <section className="doctor-portal-hero">
        <div>
          <span className="eyebrow">Doctor features</span>
          <h1>Doctor Portal</h1>
          <p>Manage patients, visits, prescriptions, schedules, AI suggestions, and availability from one clinical workspace.</p>
        </div>

        <div className="doctor-profile-chip">
          <strong>{doctor?.name || "Doctor"}</strong>
          <span>{doctor?.specialization || "Your portal"}</span>
        </div>

      </section>

      {error && <p className="doctor-alert error">{error}</p>}
      {status && <p className="doctor-alert success">{status}</p>}
      {loading && <p className="doctor-alert">Loading doctor portal...</p>}

      <section className="doctor-stat-grid">
        <div><strong>{dashboard?.stats?.todayAppointments || 0}</strong><span>Today</span></div>
        <div><strong>{dashboard?.stats?.appointments || 0}</strong><span>Appointments</span></div>
        <div><strong>{dashboard?.stats?.patients || 0}</strong><span>Patients</span></div>
        <div><strong>{dashboard?.stats?.completed || 0}</strong><span>Completed</span></div>
      </section>

      <section className="doctor-section">
        <div className="section-title">
          <FaUserInjured aria-hidden="true" />
          <h2>Patients</h2>
        </div>

        <form ref={patientRegistrationFormRef} className="doctor-form-grid" onSubmit={registerPatient}>
          <label>
            Patient name
            <input
              value={patientForm.name}
              onChange={(event) => setPatientForm((current) => ({ ...current, name: event.target.value }))}
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
            />
          </label>
          <label>
            Patient email
            <input
              type="email"
              value={patientForm.email}
              onChange={(event) => setPatientForm((current) => ({ ...current, email: event.target.value }))}
              autoComplete="email"
              required
            />
          </label>
          <label>
            Phone (optional)
            <input
              type="tel"
              value={patientForm.phone}
              onChange={(event) => setPatientForm((current) => ({ ...current, phone: digitsOnlyPhone(event.target.value) }))}
              autoComplete="tel"
              inputMode="numeric"
              maxLength={10}
              pattern="[0-9]{10}"
              title="Enter exactly 10 digits, or leave blank."
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={patientForm.password}
              onChange={(event) => setPatientForm((current) => ({ ...current, password: event.target.value }))}
              autoComplete="new-password"
              required
              minLength={8}
              pattern="(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9]).{8,}"
              title="Use at least 8 characters, including an uppercase letter, a lowercase letter, and a number."
              aria-describedby="patient-password-hint"
            />
            <small id="patient-password-hint">At least 8 characters, with uppercase, lowercase, and a number. This password will be emailed to the patient.</small>
          </label>
          <button className="btn-primary" type="submit" disabled={!doctorId}>Register patient</button>
        </form>
        {setupUrl && <p className="doctor-alert">Patient password setup link: <a href={setupUrl} target="_blank" rel="noreferrer">Open setup link</a></p>}

        <div className="patient-list-columns">
          <section>
            <h3>Registered patients</h3>
            <div className="patient-grid">
              {patients.length === 0 ? <p className="empty-state">No registered patients yet.</p> : patients.map((patient) => (
                <article className="patient-card" key={patient._id}>
                  <h4>{patient.name}</h4>
                  <p>{patient.email || patient.phone || "No contact saved"}</p>
                  <dl>
                    <div><dt>Appointments</dt><dd>{patient.appointmentCount}</dd></div>
                    <div><dt>Prescriptions</dt><dd>{patient.prescriptions}</dd></div>
                    <div><dt>Notes</dt><dd>{patient.notes}</dd></div>
                  </dl>
                  <p>{patient.conditions?.length ? `Conditions: ${patient.conditions.join(", ")}` : "No conditions recorded"}</p>
                  <p>{patient.allergies?.length ? `Allergies: ${patient.allergies.join(", ")}` : "No allergies recorded"}</p>
                  <PatientMedicalId patientId={patient._id} />
                  <PatientVitals patientId={patient._id} />
                </article>
              ))}
            </div>
          </section>

          <section>
            <h3>Unregistered patients</h3>
            <div className="patient-grid">
              {unregisteredPatients.length === 0 ? <p className="empty-state">No unregistered patients.</p> : unregisteredPatients.map((patient) => (
                <article className="patient-card" key={patient.email}>
                  <h4>{patient.name}</h4>
                  <p>{patient.email}{patient.phone ? ` | ${patient.phone}` : ""}</p>
                  <p>{patient.appointmentCount} appointment{patient.appointmentCount === 1 ? "" : "s"}</p>
                  <p>Appointment: {patient.appointmentDate}</p>
                  <button
                    className="btn-secondary"
                    type="button"
                    onClick={() => copyPatientToRegistrationForm(patient)}
                    aria-label={`Copy ${patient.name} details to the patient registration form`}
                  >
                    Copy details to registration form
                  </button>
                </article>
              ))}
            </div>
          </section>
        </div>
      </section>

      <section className="doctor-two-col">
        <form className="doctor-section" onSubmit={saveAppointment}>
          <div className="section-title">
            <FaCalendarAlt aria-hidden="true" />
            <h2>Appointment scheduling</h2>
          </div>

          <label>
            Patient
            <select
              required
              value={scheduleForm.patientId}
              onChange={(event) => setScheduleForm((current) => ({ ...current, patientId: event.target.value }))}
            >
              {patientOptions.map((patient) => (
                <option key={patient._id || "none"} value={patient._id}>{patient.name}</option>
              ))}
            </select>
          </label>

          <div className="doctor-form-grid">
            <label>
              Date
              <input
                type="date"
                required
                min={getToday()}
                value={scheduleForm.date}
                onChange={(event) => setScheduleForm((current) => ({ ...current, date: event.target.value }))}
              />
            </label>
            <label>
              Time
              <input
                type="time"
                required
                value={scheduleForm.time}
                onChange={(event) => setScheduleForm((current) => ({ ...current, time: event.target.value }))}
              />
            </label>
          </div>

          <button className="btn-primary" type="submit" disabled={!scheduleForm.patientId}>Schedule appointment</button>
        </form>

        <div className="doctor-section">
          <div className="section-title">
            <FaCalendarAlt aria-hidden="true" />
            <h2>Appointments</h2>
          </div>

          <div className="appointment-list">
            {[...appointments]
              .sort((first, second) => Number(second.approvalStatus === "pending") - Number(first.approvalStatus === "pending"))
              .slice(0, 6)
              .map((item) => (
              <article key={item._id}>
                <div className="appointment-details">
                  <strong>{item.patient?.name || item.user?.name || item.guest?.name || "Patient"}</strong>
                  <span>{item.date}{item.time ? ` at ${item.time}` : " · time awaiting doctor confirmation"}</span>
                  {item.guest && <span>{item.guest.email} · {item.guest.phone}</span>}
                  {item.diseaseSummary && <span>Summary: {item.diseaseSummary}</span>}
                </div>
                {item.approvalStatus === "pending" && item.status === "booked" ? (
                  <div className="doctor-appointment-confirm appointment-actions">
                    <label>
                      Assign appointment time
                      <input
                        type="time"
                        required
                        value={appointmentTimeDrafts[item._id] || item.time || ""}
                        onChange={(event) => setAppointmentTimeDrafts((current) => ({ ...current, [item._id]: event.target.value }))}
                      />
                    </label>
                    <button type="button" className="btn-primary" onClick={() => confirmAppointmentTime(item)}>
                      Confirm and notify patient
                    </button>
                  </div>
                ) : <select
                  className="appointment-actions"
                  value={item.status}
                  onChange={(event) => updateDoctorAppointmentStatus(doctorId, item._id, event.target.value).then(() => loadDashboard(doctorId))}
                >
                  <option value="booked">Booked</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="doctor-two-col">
        <form className="doctor-section" onSubmit={savePrescription}>
          <div className="section-title">
            <FaFilePrescription aria-hidden="true" />
            <h2>E-prescription generator</h2>
          </div>

          <label>
            Patient
            <select
              required
              value={prescriptionForm.patientId}
              onChange={(event) => setPrescriptionForm((current) => ({ ...current, patientId: event.target.value }))}
            >
              {patientOptions.map((patient) => (
                <option key={patient._id || "none"} value={patient._id}>{patient.name}</option>
              ))}
            </select>
          </label>

          <label>
            Diagnosis
            <input
              value={prescriptionForm.diagnosis}
              required
              minLength={2}
              onChange={(event) => setPrescriptionForm((current) => ({ ...current, diagnosis: event.target.value }))}
              placeholder="Diagnosis"
            />
          </label>

          <div className="medicine-stack">
            {prescriptionForm.medicines.map((medicine, index) => (
              <div className="medicine-row" key={medicine.lineId || index}>
                <label>
                  Medicine
                  <input value={medicine.name} onChange={(event) => changeMedicine(index, "name", event.target.value)} placeholder="Medicine name" required minLength={2} />
                </label>
                <label>
                  Dose
                  <input value={medicine.dosage} onChange={(event) => changeMedicine(index, "dosage", event.target.value)} placeholder="500mg" required />
                </label>
                <label>
                  Frequency
                  <input value={medicine.frequency} onChange={(event) => changeMedicine(index, "frequency", event.target.value)} placeholder="Daily" required />
                </label>
                <label>
                  Duration
                  <input value={medicine.duration} onChange={(event) => changeMedicine(index, "duration", event.target.value)} placeholder="5 days" required />
                </label>
                <label className="medicine-instructions">
                  Instructions
                  <input value={medicine.instructions} onChange={(event) => changeMedicine(index, "instructions", event.target.value)} placeholder="After meals" />
                </label>
                <button
                  className="medicine-remove"
                  type="button"
                  onClick={() => removeMedicine(index)}
                  disabled={prescriptionForm.medicines.length === 1}
                  title={prescriptionForm.medicines.length === 1 ? "At least one medicine is required" : "Remove medicine"}
                >
                  <FaTrash aria-hidden="true" />
                  Remove
                </button>
              </div>
            ))}
          </div>

          <button type="button" className="btn-secondary" onClick={addMedicine}>Add medicine</button>

          <label>
            Patient instructions
            <textarea
              rows="3"
              value={prescriptionForm.patientInstructions}
              onChange={(event) => setPrescriptionForm((current) => ({ ...current, patientInstructions: event.target.value }))}
              placeholder="Instructions for patient"
            />
          </label>

          <button className="btn-primary" type="submit" disabled={!prescriptionForm.patientId}>Create digital prescription</button>
        </form>

        <form className="doctor-section" onSubmit={saveNote}>
          <div className="section-title">
            <FaMicrophone aria-hidden="true" />
            <h2>Voice-to-text medical notes</h2>
          </div>

          <label>
            Patient
            <select
              required
              value={noteForm.patientId}
              onChange={(event) => setNoteForm((current) => ({ ...current, patientId: event.target.value }))}
            >
              {patientOptions.map((patient) => (
                <option key={patient._id || "none"} value={patient._id}>{patient.name}</option>
              ))}
            </select>
          </label>

          <input
            value={noteForm.title}
            required
            minLength={2}
            onChange={(event) => setNoteForm((current) => ({ ...current, title: event.target.value }))}
            placeholder="Note title"
          />

          <div className="voice-actions">
            <button type="button" className="btn-secondary" onClick={listening ? stopVoiceNote : startVoiceNote}>
              {listening ? "Stop dictation" : "Start dictation"}
            </button>
            <span>{SpeechRecognition ? "Browser speech recognition ready" : "Speech API unavailable"}</span>
          </div>

          <textarea
            rows="6"
            value={noteForm.transcript}
            required
            minLength={3}
            onChange={(event) => setNoteForm((current) => ({ ...current, transcript: event.target.value }))}
            placeholder="Dictated or typed clinical notes"
          />

          <textarea
            rows="3"
            value={noteForm.plan}
            onChange={(event) => setNoteForm((current) => ({ ...current, plan: event.target.value }))}
            placeholder="Care plan"
          />

          <button className="btn-primary" type="submit" disabled={!noteForm.patientId}>
            <FaSave aria-hidden="true" /> Save medical note
          </button>
        </form>
      </section>

      <section className="doctor-two-col">
        <div className="doctor-section">
          <h2>AI-assisted diagnosis suggestions</h2>
          <textarea
            rows="5"
            value={aiInput}
            onChange={(event) => setAiInput(event.target.value)}
            placeholder="Enter symptoms, exam findings, vitals, or dictated note"
          />
          <button className="btn-primary" onClick={askAI}>Generate suggestions</button>

          {aiResult && (
            <div className="ai-result">
              <strong>Urgency: {aiResult.urgency}</strong>
              <h3>Suggestions</h3>
              <ul>{aiResult.suggestions?.map((item) => <li key={item}>{item}</li>)}</ul>
              <h3>Care plan prompts</h3>
              <ul>{aiResult.carePlan?.map((item) => <li key={item}>{item}</li>)}</ul>
              <p>{aiResult.disclaimer}</p>
            </div>
          )}
        </div>

        <div className="doctor-section" data-enter-submit>
          <h2>Doctor availability management</h2>
          <label className="doctor-toggle">
            <input
              type="checkbox"
              checked={availableToday}
              onChange={(event) => setAvailableToday(event.target.checked)}
            />
            Available today
          </label>

          <div className="availability-stack">
            {availability.map((item, index) => (
              <div className="availability-row" key={index}>
                <input value={item.day} onChange={(event) => changeAvailability(index, "day", event.target.value)} placeholder="Day" required />
                <input type="time" value={item.startTime} onChange={(event) => changeAvailability(index, "startTime", event.target.value)} required />
                <input type="time" value={item.endTime} onChange={(event) => changeAvailability(index, "endTime", event.target.value)} required />
                <select value={item.mode} onChange={(event) => changeAvailability(index, "mode", event.target.value)}>
                  <option value="both">Clinic + video</option>
                  <option value="clinic">Clinic</option>
                  <option value="video">Video</option>
                </select>
              </div>
            ))}
          </div>

          <button className="btn-secondary" onClick={addAvailabilityRow}>Add slot</button>

          <div className="unavailable-date-controls">
            <label>
              Mark a date unavailable
              <input
                type="date"
                min={getToday()}
                value={unavailableDateInput}
                onChange={(event) => setUnavailableDateInput(event.target.value)}
              />
            </label>
            <button className="btn-secondary" type="button" onClick={addUnavailableDate} disabled={!unavailableDateInput}>Add unavailable date</button>
          </div>

          {unavailableDates.length > 0 && (
            <ul className="unavailable-date-list">
              {unavailableDates.map((date) => (
                <li key={date}>
                  <span>{new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span>
                  <button className="btn-secondary" type="button" onClick={() => setUnavailableDates((current) => current.filter((item) => item !== date))}>Remove</button>
                </li>
              ))}
            </ul>
          )}

          <button className="btn-primary" data-enter-submit-button onClick={saveAvailability}>Save availability</button>
        </div>
      </section>
    </main>
  );
}

function PatientVitals({ patientId }) {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const toggle = async () => {
    if (open) {
      setOpen(false);
      setRecords([]);
      return;
    }
    setOpen(true);
    setLoading(true);
    setError("");
    try {
      const data = await getDoctorPatientVitals(patientId);
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      setError(err.message || "Could not load patient vitals.");
    } finally {
      setLoading(false);
    }
  };

  const value = (reading, key, unit) =>
    reading[key] == null ? "—" : `${reading[key]} ${unit}`;

  return <div className="patient-vitals">
    <button type="button" className="btn-secondary" onClick={toggle} disabled={loading} aria-expanded={open}>
      {open ? "Hide vitals" : "View patient vitals"}
    </button>
    {open && <div className="patient-vitals-details">
      {loading && <p role="status">Loading vitals...</p>}
      {error && <p role="alert" className="form-error">{error}</p>}
      {!loading && !error && records.length === 0 && <p>No vitals recorded by this patient.</p>}
      {!loading && !error && records.map((reading) => <article key={reading._id} className="patient-vital-record">
        <strong>{reading.recordedAt ? new Date(reading.recordedAt).toLocaleString() : "Date unavailable"}</strong>
        <dl>
          <div><dt>Blood pressure</dt><dd>{reading.systolic == null && reading.diastolic == null
            ? "—" : `${reading.systolic ?? "—"}/${reading.diastolic ?? "—"} mmHg`}</dd></div>
          <div><dt>Pulse</dt><dd>{value(reading, "pulse", "bpm")}</dd></div>
          <div><dt>Oxygen</dt><dd>{value(reading, "oxygen", "%")}</dd></div>
          <div><dt>Temperature</dt><dd>{value(reading, "temperature", "°F")}</dd></div>
          <div><dt>Blood sugar</dt><dd>{value(reading, "bloodSugar", "mg/dL")}</dd></div>
          <div><dt>Weight</dt><dd>{value(reading, "weight", "kg")}</dd></div>
          {reading.notes && <div><dt>Notes</dt><dd>{reading.notes}</dd></div>}
        </dl>
      </article>)}
    </div>}
  </div>;
}

function PatientMedicalId({ patientId }) {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const toggle = async () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (loaded || loading) return;
    setLoading(true);
    setError("");
    try {
      const result = await getPatientMedicalProfile(patientId);
      setProfile(result.profile);
      setLoaded(true);
    } catch (err) {
      setError(err.message || "Could not load Medical ID");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="patient-medical-id">
      <button type="button" className="btn-secondary" onClick={toggle} aria-expanded={open}>
        {open ? "Hide Medical ID" : "View Medical ID"}
      </button>
      {open && <div className="patient-medical-details">
        {loading && <p>Loading Medical ID...</p>}
        {error && <p className="form-error">{error}</p>}
        {loaded && !profile && <p>No Medical ID has been saved by this patient.</p>}
        {profile && <>
          <h4>Medical ID</h4>
          <dl>
            <div><dt>Blood group</dt><dd>{profile.bloodGroup || "Not provided"}</dd></div>
            <div><dt>Allergies</dt><dd>{profile.allergies?.join(", ") || "Not provided"}</dd></div>
            <div><dt>Conditions</dt><dd>{profile.conditions?.join(", ") || "Not provided"}</dd></div>
            <div><dt>Current medicines</dt><dd>{profile.currentMedications?.join(", ") || "Not provided"}</dd></div>
            <div><dt>Primary doctor</dt><dd>{profile.primaryDoctor || "Not provided"}</dd></div>
            <div><dt>Organ donor</dt><dd>{profile.organDonor ? "Yes" : "Not indicated"}</dd></div>
            <div><dt>Notes</dt><dd>{profile.notes || "Not provided"}</dd></div>
          </dl>
          <h4>Medical history</h4>
          {profile.medicalHistory?.length ? profile.medicalHistory.map((entry) => (
            <p key={entry._id}>{[entry.title || entry.type, entry.date ? new Date(entry.date).toLocaleDateString("en-IN") : "", entry.doctorName, entry.facility, entry.notes, entry.attachments?.join(", ")].filter(Boolean).join(" · ")}</p>
          )) : <p>No history provided.</p>}
          <h4>Emergency contacts</h4>
          {profile.emergencyContacts?.length ? profile.emergencyContacts.map((contact, index) => (
            <p key={index}>{[contact.name, contact.relation, contact.phone].filter(Boolean).join(" · ")}</p>
          )) : <p>No emergency contacts provided.</p>}
        </>}
      </div>}
    </div>
  );
}
