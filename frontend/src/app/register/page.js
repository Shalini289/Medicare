"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { registerAdmin } from "@/services/authService";
import { digitsOnlyPhone } from "@/utils/phoneValidation";
import "../../styles/login.css";

const emptyForm = { name: "", email: "", phone: "", password: "" };

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await registerAdmin(form);
      router.replace("/login?registered=1");
    } catch (registerError) {
      setError(registerError.message || "Could not register admin account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-card register-card">
        <h2>Register admin</h2>
        <p>Create an administrator account for MediCare.</p>

        {error && <p className="auth-error" role="alert">{error}</p>}

        <form className="login-form" onSubmit={submit}>
          <label>
            Account type
            <input value="Admin" readOnly aria-label="Account type: Admin" />
          </label>
          <label>
            Full name
            <input
              name="name"
              value={form.name}
              onChange={update}
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
              pattern="[A-Za-z][A-Za-z .'-]*"
              title="Enter a valid full name."
            />
          </label>
          <label>
            Gmail address
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={update}
              autoComplete="email"
              placeholder="user23424@gmail.com"
              required
            />
          </label>
          <label>
            Phone (optional)
            <input
              name="phone"
              type="tel"
              value={form.phone}
              onChange={(event) => setForm((current) => ({ ...current, phone: digitsOnlyPhone(event.target.value) }))}
              autoComplete="tel"
              inputMode="numeric"
              maxLength={10}
              pattern="[0-9]{10}"
              title="Enter exactly 10 digits, or leave this field empty."
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={update}
              autoComplete="new-password"
              required
              minLength={8}
              pattern="(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9]).{8,}"
              title="Use at least 8 characters, including uppercase, lowercase, and a number."
              aria-describedby="register-password-hint"
            />
            <small id="register-password-hint">At least 8 characters, including uppercase, lowercase, and a number.</small>
          </label>

          <button className="login-btn" type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Register admin"}
          </button>
        </form>

        <div className="login-footer">
          Already registered? <Link href="/login">Login</Link>
        </div>
      </section>
    </main>
  );
}
