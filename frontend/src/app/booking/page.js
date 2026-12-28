"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { bookAppointment, getDoctorDateAvailability } from "@/services/appointmentService";
import { getDoctors } from "@/services/doctorService";
import { getCurrentUser } from "@/utils/auth";
import { digitsOnlyPhone, phoneError as getPhoneError } from "@/utils/phoneValidation";

const toDateInputValue = (value = new Date()) => {
  const dateValue = new Date(value);
  const year = dateValue.getFullYear();
  const month = String(dateValue.getMonth() + 1).padStart(2, "0");
  const day = String(dateValue.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export default function Booking() {
  const params = useSearchParams();
  const doctorFromUrl = params.get("id");
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [date, setDate] = useState("");
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [guest, setGuest] = useState({ name: "", email: "", phone: "" });
  const [diseaseSummary, setDiseaseSummary] = useState("");
  const [doctorUnavailable, setDoctorUnavailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const today = toDateInputValue();

  useEffect(() => {
    setUser(getCurrentUser());
    setAuthReady(true);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      getDoctors()
        .then((items) => {
          const list = Array.isArray(items) ? items : [];
          const initialDoctor = list.some((item) => item._id === doctorFromUrl)
            ? doctorFromUrl
            : list[0]?._id || "";

          setDoctors(list);
          setSelectedDoctorId(initialDoctor);
        })
        .catch(() => {
          setDoctors([]);
          setError("Doctors could not be loaded right now.");
        })
        .finally(() => setLoadingDoctors(false));
    });
  }, [doctorFromUrl]);

  useEffect(() => {
    if (!selectedDoctorId || !date) {
      setDoctorUnavailable(false);
      return;
    }

    getDoctorDateAvailability(selectedDoctorId, date)
      .then((result) => {
        setDoctorUnavailable(Boolean(result?.unavailableDate));
      })
      .catch(() => {
        setDoctorUnavailable(false);
      });
  }, [date, selectedDoctorId]);

  const handle = async () => {
    setError("");
    setMessage("");

    if (!authReady) {
      setError("Checking your account. Please try again in a moment.");
      return;
    }

    if (!selectedDoctorId) {
      setError("Please select a doctor.");
      return;
    }

    if (!date) {
      setError("Please choose a preferred appointment date.");
      return;
    }

    if (date < today) {
      setError("Please choose today or a future date.");
      return;
    }

    if (!user && (!guest.name.trim() || !guest.email.trim() || !guest.phone.trim() || !diseaseSummary.trim())) {
      setError("Please complete your name, Gmail, phone, and disease summary.");
      return;
    }
    if (!user) {
      const phoneValidationError = getPhoneError(guest.phone, "Phone", { required: true });
      if (phoneValidationError) {
        setError(phoneValidationError);
        return;
      }
    }
    try {
      setLoading(true);

      await bookAppointment({
        doctor: selectedDoctorId,
        date,
        guest,
        diseaseSummary,
      });

      setMessage("Appointment request sent. The doctor will assign and confirm your appointment time.");
    } catch (err) {
      setError(err.message || "Booking failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="booking-page">
      <div className="booking-card glass">
        <h2>Book Appointment</h2>
        <p className="sub">Choose a doctor and preferred date. The doctor will assign your appointment time.</p>

        {error && <p className="booking-alert error">{error}</p>}
        {message && <p className="booking-alert success">{message}</p>}

        {!authReady && <p className="field-hint">Checking your account...</p>}

        {authReady && !user && <>
          <div className="field"><label>Your name</label><input required value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} /></div>
          <div className="field"><label>Gmail address</label><input required type="email" placeholder="user23424@gmail.com" value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} /><small>Use Gmail with at least one digit before @gmail.com.</small></div>
          <div className="field">
            <label htmlFor="guest-phone">Phone</label>
            <input id="guest-phone" required type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} pattern="[0-9]{10}" value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: digitsOnlyPhone(e.target.value) })} aria-describedby="guest-phone-hint" title="Enter exactly 10 digits." />
            <small id="guest-phone-hint" className={guest.phone && getPhoneError(guest.phone, "Phone", { required: true }) ? "booking-phone-error" : "field-hint"}>
              {guest.phone && getPhoneError(guest.phone, "Phone", { required: true }) || "Enter exactly 10 digits."}
            </small>
          </div>
          <div className="field"><label>Summary of disease or symptoms</label><textarea required rows={4} value={diseaseSummary} onChange={(e) => setDiseaseSummary(e.target.value)} /></div>
        </>}

        <div className="field">
          <label>Doctor</label>
          <select
            value={selectedDoctorId}
            required
            onChange={(e) => {
              setSelectedDoctorId(e.target.value);
              setError("");
              setMessage("");
            }}
            disabled={loadingDoctors}
          >
            <option value="">{loadingDoctors ? "Loading doctors..." : "Choose doctor"}</option>
            {doctors.map((doctor) => (
              <option key={doctor._id} value={doctor._id}>
                {doctor.name} - {doctor.specialization}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Date</label>
          <input
            type="date"
            value={date}
            min={today}
            required
            onChange={(e) => {
              const nextDate = e.target.value;
              setDate(nextDate);
              setDoctorUnavailable(false);
              setError(nextDate && nextDate < today ? "Please choose today or a future date." : "");
              setMessage("");
            }}
          />
        </div>

        {doctorUnavailable && <p className="booking-alert error">This doctor is unavailable on the selected date.</p>}
        <p className="field-hint">Your selected date is a request. The doctor will send you a confirmed time.</p>

        <button
          className="btn-primary"
          onClick={handle}
          disabled={!authReady || loading || !selectedDoctorId || !date || date < today || doctorUnavailable}
        >
          {loading ? "Sending request..." : "Send Appointment Request"}
        </button>
      </div>
    </div>
  );
}
