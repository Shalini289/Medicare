"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { resetPassword } from "@/services/authService";
import "@/styles/passwordSetup.css";

export default function SetPasswordPage() {
  const { token } = useParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [complete, setComplete] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Use at least 8 characters, including an uppercase letter, a lowercase letter, and a number.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    try {
      setSaving(true);
      await resetPassword(token, { password });
      setComplete(true);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.message || "This password setup link is invalid or expired. Ask your doctor to send a new one.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="password-setup-page">
      <section className="password-setup-card">
        <div className="password-setup-mark" aria-hidden="true">+</div>
        <p className="password-setup-eyebrow">MediCare account</p>
        <h1>{complete ? "Password created" : "Create your password"}</h1>

        {complete ? (
          <p className="password-setup-success" role="status">
            Your account is ready. You can now log in with your email and password.
          </p>
        ) : (
          <>
            <p className="password-setup-description">
              Choose a password to finish setting up your account.
            </p>
            {error && <p className="password-setup-error" role="alert">{error}</p>}
            <form onSubmit={submit} className="password-setup-form">
              <label>
                Password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              <label>
                Confirm password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </label>
              <p className="password-setup-hint">At least 8 characters, with uppercase, lowercase, and a number.</p>
              <button type="submit" disabled={saving}>
                {saving ? "Creating password…" : "Create password"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
