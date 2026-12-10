"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/Footer";
import FormEnterKey from "@/components/FormEnterKey";
import Navbar from "@/components/Navbar";
import RoleWorkspaceGuard from "@/components/RoleWorkspaceGuard";

export default function AppShell({ children }) {
  const pathname = usePathname();
  const isPasswordSetup = pathname?.startsWith("/set-password/");

  if (isPasswordSetup) {
    return <>{children}</>;
  }

  return (
    <>
      <FormEnterKey />
      <RoleWorkspaceGuard>
        <Navbar />
        <main className="main-content">{children}</main>
        <Footer />
      </RoleWorkspaceGuard>
    </>
  );
}
