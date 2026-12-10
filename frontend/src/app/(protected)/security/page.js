"use client";

import { useState } from "react";
import { FaKey, FaLock, FaShieldAlt } from "react-icons/fa";
import { changePassword } from "@/services/authService";
import "@/styles/security.css";

const passwordChecks = [
  { label: "8+ characters", test: (value) => value.length >= 8 },
  { label: "Uppercase letter", test: (value) => /[A-Z]/.test(value) },
  { label: "Lowercase letter", test: (value) => /[a-z]/.test(value) },
  { label: "Number", test: (value) => /[0-9]/.test(value) },
];

export default function SecurityPage() {
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const updatePasswordField = (field, value) => {
    setPasswordForm((current) => ({ ...current, [field]: value }));
  };

  const submitPassword = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    const invalidRule = passwordChecks.find((rule) => !rule.test(passwordForm.newPassword));

    if (invalidRule) {
      setError("New password must meet all password requirements.");
      return;
    }

    try {
      setPasswordSaving(true);
      const res = await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setMessage(res.msg || "Password changed successfully.");
    } catch (err) {
      setError(err.message || "Could not change password");
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <main className="security-page">
      <section className="security-hero">
        <div>
          <span className="eyebrow">Account protection</span>
          <h1>Security Settings</h1>
          <p>Manage your password and keep patient records encrypted at rest.</p>
        </div>
      </section>

      {error && <p className="security-alert error">{error}</p>}
      {message && <p className="security-alert success">{message}</p>}

      <section className="security-status">
        <article>
          <FaShieldAlt aria-hidden="true" />
          <span>Password sign-in</span>
          <strong>Enabled</strong>
        </article>
        <article>
          <FaLock aria-hidden="true" />
          <span>Patient records</span>
          <strong>Encrypted</strong>
        </article>
        <article>
          <FaKey aria-hidden="true" />
          <span>Password policy</span>
          <strong>Strong</strong>
        </article>
      </section>

      <section className="security-grid">
        <form className="security-card security-form" onSubmit={submitPassword}>
          <div className="security-card__title">
            <FaKey aria-hidden="true" />
            <h2>Change password</h2>
          </div>
          <p>Use a new password that is not shared with another account.</p>

          <label>
            Current password
            <input
              type="password"
              value={passwordForm.currentPassword}
              onChange={(event) => updatePasswordField("currentPassword", event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          <label>
            New password
            <input
              type="password"
              value={passwordForm.newPassword}
              onChange={(event) => updatePasswordField("newPassword", event.target.value)}
              autoComplete="new-password"
              required
            />
          </label>

          <label>
            Confirm new password
            <input
              type="password"
              value={passwordForm.confirmPassword}
              onChange={(event) => updatePasswordField("confirmPassword", event.target.value)}
              autoComplete="new-password"
              required
            />
          </label>

          <ul className="security-rules">
            {passwordChecks.map((rule) => (
              <li className={rule.test(passwordForm.newPassword) ? "met" : ""} key={rule.label}>
                {rule.label}
              </li>
            ))}
          </ul>

          <button className="btn-primary" type="submit" disabled={passwordSaving}>
            {passwordSaving ? "Changing..." : "Change password"}
          </button>
        </form>

        <article className="security-card">
          <div className="security-card__title">
            <FaLock aria-hidden="true" />
            <h2>Encrypted patient records</h2>
          </div>
          <p>Sensitive medical profile fields are encrypted before storage and decrypted only through authenticated API responses.</p>
          <ul>
            <li>Allergies, conditions, medications</li>
            <li>Medical history notes and attachments</li>
            <li>Emergency contacts and medical notes</li>
          </ul>
        </article>
      </section>
    </main>
  );
}
