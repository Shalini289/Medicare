"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getCurrentUser } from "@/utils/auth";

const workspaceAccessByRole = {
  admin: { home: "/admin", paths: ["/admin", "/profile", "/security"] },
  hospital: { home: "/hospital-portal", paths: ["/hospital-portal"] },
  pathology: { home: "/pathology", paths: ["/pathology"] },
  pharmacy: { home: "/pharmacy", paths: ["/pharmacy"] },
  doctor: {
    home: "/doctor",
    paths: [
      "/doctor",
      "/appointment-queue",
      "/offline-clinic",
      "/chat",
      "/video-call",
      "/notifications",
      "/profile",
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
