"use client";

import { useState } from "react";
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

  const [loading, setLoading] = useState(false);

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

  const handleLogin = async () => {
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

        {error && <p className="auth-error">{error}</p>}

        <div className="login-form" data-enter-submit>
          <input
            type="email"
            placeholder="Enter email"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
          />

          <input
            type="password"
            placeholder="Enter password"
            value={form.password}
            onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
          />

          <button
            className="login-btn"
            data-enter-submit-button
            onClick={handleLogin}
            disabled={loading}
          >
            {loading ? "Logging in..." : "Login"}
          </button>

        </div>

      </div>

    </div>
  );
}
