"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getCurrentUser } from "@/utils/auth";

const workspaceByRole = {
  hospital: "/hospital-portal",
  pathology: "/pathology",
};

export default function HospitalWorkspaceGuard({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const enforceWorkspace = () => {
      const requiredWorkspace = workspaceByRole[getCurrentUser()?.role];

      if (requiredWorkspace && pathname !== requiredWorkspace) {
        setChecking(true);
        router.replace(requiredWorkspace);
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
