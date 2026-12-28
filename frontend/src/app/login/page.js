"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { login } from "@/services/authService";
import { getCurrentUser } from "@/utils/auth";
import "../../styles/login.css";

export default function LoginPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("registered") === "1") {
      setNotice("Admin account created. Your login details were emailed to you.");
    }
  }, []);

  const goAfterLogin = () => {
    const user = getCurrentUser();
    if (user?.role === "doctor") {
      router.push("/doctor");
      return;
    }

    if (user?.role === "pharmacy") {
      router.push("/pharmacy");
      return;
    }

    if (user?.role === "pathology") {
      router.push("/pathology");
      return;
    }

    if (user?.role === "hospital") {
      router.push("/hospital-portal");
      return;
    }

    if (user?.role === "admin") {
      router.push("/admin");
      return;
    }

    router.push("/dashboard");
  };

  const handleLogin = async (event) => {
    event?.preventDefault();
    if (!form.email || !form.password) {
      return alert("Please fill all fields");
    }

    try {
      setLoading(true);

      const res = await login(form);

      goAfterLogin();

    } catch (err) {
      setError(err.message || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">

      <div className="login-card">

        <h2>Welcome Back</h2>

        <p>Login to continue managing your healthcare</p>

        {notice && <p className="auth-message" role="status">{notice}</p>}
        {error && <p className="auth-error">{error}</p>}

        <form className="login-form" onSubmit={handleLogin}>
          <input
            type="email"
            placeholder="Enter email"
            value={form.email}
            autoComplete="username"
            required
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          />

          <input
            type="password"
            placeholder="Enter password"
            value={form.password}
            autoComplete="current-password"
            required
            onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
          />

          <button
            className="login-btn"
            type="submit"
            disabled={loading}
          >
            {loading ? "Logging in..." : "Login"}
          </button>

        </form>

        <div className="login-footer">
          Need an admin account? <Link href="/register">Register here</Link>
        </div>

      </div>

    </div>
  );
}
