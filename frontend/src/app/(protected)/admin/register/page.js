"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createProviderAccount } from "@/services/adminService";
import { getCurrentUser } from "@/utils/auth";
import { digitsOnlyPhone, phoneError } from "@/utils/phoneValidation";
import "@/styles/admin.css";

const doctorSpecializations = [
  "Cardiology",
  "Dermatology",
  "Dentistry",
  "Endocrinology",
  "ENT",
  "Gastroenterology",
  "General Physician",
  "Gynecology",
  "Neurology",
  "Oncology",
  "Ophthalmology",
  "Orthopedics",
  "Pediatrics",
  "Psychiatry",
  "Pulmonology",
  "Urology",
];

const emptyForm = {
  name: "",
  email: "",
  password: "",
  role: "pharmacy",
  phone: "",
  emergencyPhone: "",
  hospitalName: "",
  city: "",
  specialization: "",
};

export default function AdminProviderRegistrationPage() {
  const router = useRouter();
  const [access, setAccess] = useState("checking");
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const user = getCurrentUser();
    if (user?.role !== "admin") {
      setAccess("denied");
      router.replace("/dashboard");
      return;
    }
    setAccess("allowed");
  }, [router]);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const phoneValidationError = phoneError(form.phone, "Phone") ||
      (form.role === "hospital" ? phoneError(form.emergencyPhone, "Emergency phone") : "");
    if (phoneValidationError) {
      setError(phoneValidationError);
      return;
    }

    setSaving(true);

    try {
      const result = await createProviderAccount(form);
      setMessage(result.msg || `Account created and login password emailed to ${result.user?.email || form.email}.`);
      setForm({ ...emptyForm, role: form.role });
    } catch (submitError) {
      setError(submitError.message || "Could not create account.");
    } finally {
      setSaving(false);
    }
  };

  if (access !== "allowed") {
    return <div className="admin-access-gate"><div><h1>Admin access only</h1><p>{access === "denied" ? "Redirecting to your dashboard..." : "Checking permissions..."}</p></div></div>;
  }

  return (
    <main className="admin-main admin-registration-page">
      <div className="admin-heading">
        <div>
          <h1>Register an account</h1>
          <p>Create an admin, doctor, pharmacy, pathology, or hospital account.</p>
        </div>
        <button className="btn-secondary" type="button" onClick={() => router.push("/admin")}>Back to admin</button>
      </div>

      {error && <p className="admin-message error">{error}</p>}
      {message && <p className="admin-message success">{message}</p>}

      <section className="admin-section">
        <form className="admin-form" onSubmit={submit}>
          <label>Account type
            <select name="role" value={form.role} onChange={update}>
              <option value="admin">Admin</option>
              <option value="doctor">Doctor</option>
              <option value="pharmacy">Pharmacy</option>
              <option value="pathology">Pathology</option>
              <option value="hospital">Hospital</option>
            </select>
          </label>
          <label>Full name
            <input name="name" value={form.name} onChange={update} autoComplete="name" required minLength={2} maxLength={80} pattern="[A-Za-z][A-Za-z .'-]*" title="Enter a valid name using letters, spaces, apostrophes, periods, or hyphens." />
          </label>
          <label>Email
            <input name="email" type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value.trim() }))} autoComplete="email" placeholder="user23424@gmail.com" required />
          </label>
          <label>Password
            <input name="password" type="password" value={form.password} onChange={update} autoComplete="new-password" required minLength={8} pattern="(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9]).{8,}" title="Use at least 8 characters, including an uppercase letter, a lowercase letter, and a number." aria-describedby="provider-password-hint" />
            <small id="provider-password-hint">At least 8 characters, with uppercase, lowercase, and a number. This password will be emailed to the account holder.</small>
          </label>
          <label>Phone (optional)
            <input name="phone" type="tel" value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: digitsOnlyPhone(event.target.value) }))} autoComplete="tel" inputMode="numeric" maxLength={10} pattern="[0-9]{10}" title="Enter exactly 10 digits, or leave this field empty." aria-describedby="provider-phone-hint" />
            <small id="provider-phone-hint">Enter exactly 10 digits, or leave blank.</small>
          </label>

          {form.role === "doctor" && <label>Specialization
            <select name="specialization" value={form.specialization} onChange={update} required>
              <option value="">Choose a specialization</option>
              {doctorSpecializations.map((specialization) => <option key={specialization} value={specialization}>{specialization}</option>)}
            </select>
          </label>}

          {form.role === "hospital" && <>
            <label>Hospital name
              <input name="hospitalName" value={form.hospitalName} onChange={update} required minLength={2} maxLength={120} />
            </label>
            <label>City
              <input name="city" value={form.city} onChange={update} required minLength={2} maxLength={80} />
            </label>
            <label>Emergency phone (optional)
              <input name="emergencyPhone" type="tel" value={form.emergencyPhone} onChange={(event) => setForm((current) => ({ ...current, emergencyPhone: digitsOnlyPhone(event.target.value) }))} inputMode="numeric" maxLength={10} pattern="[0-9]{10}" title="Enter exactly 10 digits, or leave this field empty." aria-describedby="provider-emergency-phone-hint" />
              <small id="provider-emergency-phone-hint">Enter exactly 10 digits, or leave blank.</small>
            </label>
          </>}

          <button className="btn-primary" type="submit" disabled={saving}>
            {saving ? "Creating account and sending email..." : "Create account"}
          </button>
        </form>
      </section>
    </main>
  );
}
