"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createProviderAccount } from "@/services/adminService";
import { getCurrentUser } from "@/utils/auth";
import "@/styles/admin.css";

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
    setSaving(true);

    try {
      const result = await createProviderAccount(form);
      setMessage(`${result.user?.role || "Provider"} account created for ${result.user?.email || form.email}.`);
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
            <input name="name" value={form.name} onChange={update} autoComplete="name" required minLength={2} />
          </label>
          <label>Email
            <input name="email" type="email" value={form.email} onChange={update} autoComplete="email" placeholder="user23424@gmail.com" required />
          </label>
          <label>Password
            <input name="password" type="password" value={form.password} onChange={update} autoComplete="new-password" minLength={8} required />
            <small>At least 8 characters, with uppercase, lowercase, and a number.</small>
          </label>
          <label>Phone (optional)
            <input name="phone" type="tel" value={form.phone} onChange={update} autoComplete="tel" />
          </label>

          {form.role === "doctor" && <label>Specialization
            <input name="specialization" value={form.specialization} onChange={update} required />
          </label>}

          {form.role === "hospital" && <>
            <label>Hospital name
              <input name="hospitalName" value={form.hospitalName} onChange={update} required />
            </label>
            <label>City
              <input name="city" value={form.city} onChange={update} required />
            </label>
            <label>Emergency phone (optional)
              <input name="emergencyPhone" type="tel" value={form.emergencyPhone} onChange={update} />
            </label>
          </>}

          <button className="btn-primary" type="submit" disabled={saving}>
            {saving ? "Creating account..." : "Create account"}
          </button>
        </form>
      </section>
    </main>
  );
}
