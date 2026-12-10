"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/utils/auth";

const workspaceFooterLinks = {
  admin: {
    heading: "Admin",
    items: [["Admin Portal", "/admin"], ["Profile", "/profile"], ["Security", "/security"]],
  },
  doctor: {
    heading: "Doctor",
    items: [
      ["Doctor Portal", "/doctor"], ["Appointment Queue", "/appointment-queue"],
      ["Offline Clinic", "/offline-clinic"], ["Chat", "/chat"],
      ["Video Call", "/video-call"], ["Notifications", "/notifications"],
      ["Profile", "/profile"], ["Security", "/security"],
    ],
  },
  hospital: {
    heading: "Hospital",
    items: [["Hospital Portal", "/hospital-portal"], ["Profile", "/profile"], ["Security", "/security"]],
  },
  pathology: {
    heading: "Pathology",
    items: [["Pathology Portal", "/pathology"], ["Profile", "/profile"], ["Security", "/security"]],
  },
  pharmacy: {
    heading: "Pharmacy",
    items: [["Pharmacy", "/pharmacy"], ["Profile", "/profile"], ["Security", "/security"]],
  },
};

export default function Footer() {
  const [role, setRole] = useState(null);

  useEffect(() => {
    const syncRole = () => setRole(getCurrentUser()?.role || "");
    syncRole();
    window.addEventListener("authchange", syncRole);
    window.addEventListener("storage", syncRole);
    return () => {
      window.removeEventListener("authchange", syncRole);
      window.removeEventListener("storage", syncRole);
    };
  }, []);

  const workspaceLinks = workspaceFooterLinks[role];

  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-brand">
          <h2>MediCare</h2>
          <p>Your trusted healthcare companion</p>
        </div>

        {role !== null && (
          <div className="footer-links">
            {workspaceLinks ? (
              <div>
                <h4>{workspaceLinks.heading}</h4>
                {workspaceLinks.items.map(([label, href]) => (
                  <Link href={href} key={href}>{label}</Link>
                ))}
              </div>
            ) : (
              <>
                <div>
                  <h4>Services</h4>
                  <Link href="/doctors">Doctors</Link>
                  <Link href="/pharmacy">Pharmacy</Link>
                  <Link href="/lab-tests">Lab Tests</Link>
                </div>

                <div>
                  <h4>Account</h4>
                  <Link href="/profile">Profile</Link>
                  <Link href="/orders">Orders</Link>
                  <Link href="/family">Family</Link>
                </div>

                <div>
                  <h4>Support</h4>
                  <Link href="/chat">Chat</Link>
                  <Link href="/notifications">Notifications</Link>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="footer-bottom">
        2026 MediCare. All rights reserved.
      </div>
    </footer>
  );
}
