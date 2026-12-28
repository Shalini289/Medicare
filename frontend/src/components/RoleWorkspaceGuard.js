"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getCurrentUser } from "@/utils/auth";

const workspaceAccessByRole = {
  admin: { home: "/admin", paths: ["/admin", "/profile", "/security"] },
  hospital: { home: "/hospital-portal", paths: ["/hospital-portal", "/profile", "/security"] },
  pathology: { home: "/pathology", paths: ["/pathology", "/profile", "/security"] },
  pharmacy: { home: "/pharmacy", paths: ["/pharmacy", "/profile", "/security"] },
  doctor: {
    home: "/doctor",
    paths: [
      "/doctor",
      "/chat",
      "/video-call",
      "/profile",
      "/security",
    ],
  },
  user: {
    home: "/dashboard",
    paths: [
      "/dashboard", "/profile", "/doctors", "/booking", "/pharmacy", "/chat",
      "/find-care", "/lab-tests", "/hospital",
      "/voice-assistant", "/symptoms", "/video-call",
      "/vitals", "/medical-id",
      "/emergency-contacts", "/blood-donors", "/care-plans",
      "/vaccinations", "/reminders", "/prescriptions",
      "/prescription-analyzer", "/report-analysis", "/orders",
      "/security",
    ],
  },
};

export default function RoleWorkspaceGuard({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const enforceWorkspace = () => {
      const access = workspaceAccessByRole[getCurrentUser()?.role];
      const canAccessPath = access?.paths.some(
        (path) => pathname === path || pathname.startsWith(`${path}/`)
      );

      if (access && !canAccessPath) {
        setChecking(true);
        router.replace(access.home);
        return;
      }

      setChecking(false);
    };

    enforceWorkspace();
    window.addEventListener("authchange", enforceWorkspace);
    window.addEventListener("storage", enforceWorkspace);

    return () => {
      window.removeEventListener("authchange", enforceWorkspace);
      window.removeEventListener("storage", enforceWorkspace);
    };
  }, [pathname, router]);

  if (checking) {
    return (
      <div className="auth-gate" role="status" aria-live="polite">
        <div className="auth-gate__card">
          <div className="auth-gate__spinner">
            <div className="auth-gate__spinner-ring" />
          </div>
          <p className="auth-gate__msg">Checking your workspace...</p>
        </div>
      </div>
    );
  }

  return children;
}
