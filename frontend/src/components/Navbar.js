"use client";

import "../styles/navbar.css";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import NotificationBell from "./NotificationBell";
import { getCurrentUser, getToken } from "@/utils/auth";

const navItems = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Profile", href: "/profile" },
  { label: "Doctors", href: "/doctors" },
  { label: "Pharmacy", href: "/pharmacy" },
  { label: "Chat", href: "/chat" },
];

const navGroups = [
  {
    label: "Services",
    items: [
      { label: "Find by Location", href: "/find-care" },
      { label: "Lab Tests", href: "/lab-tests" },
      { label: "Hospital Beds", href: "/hospital" },
      { label: "Live Queue", href: "/appointment-queue" },
      { label: "Health EMI", href: "/health-emi" },
      { label: "Offline Clinic", href: "/offline-clinic", roles: ["doctor"] },
      { label: "Voice Assistant", href: "/voice-assistant" },
      { label: "Symptom Checker", href: "/symptoms" },
      { label: "Video Call", href: "/video-call" },
    ],
  },
  {
    label: "Health",
    items: [
      { label: "Health Summary", href: "/health" },
      { label: "Advanced Care", href: "/advanced-care" },
      { label: "Vitals", href: "/vitals" },
      { label: "Medical History", href: "/medical-id" },
      { label: "Emergency Contacts", href: "/emergency-contacts" },
      { label: "Blood Donors", href: "/blood-donors" },
      { label: "Care Plans", href: "/care-plans" },
      { label: "Vaccines", href: "/vaccinations" },
      { label: "Reminders", href: "/reminders" },
      { label: "Prescriptions", href: "/prescriptions" },
      { label: "Prescription Analyzer", href: "/prescription-analyzer" },
      { label: "Family", href: "/family" },
    ],
  },
  {
    label: "Workspaces",
    items: [
      { label: "Admin", href: "/admin", roles: ["admin"] },
      { label: "Doctor Portal", href: "/doctor", roles: ["doctor"] },
      { label: "Pathology Portal", href: "/pathology", roles: ["pathology"] },
      { label: "Hospital Portal", href: "/hospital-portal", roles: ["hospital"] },
    ],
  },
];

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [loggedIn, setLoggedIn] = useState(false);
  const [role, setRole] = useState("");
  const [open, setOpen] = useState(false);
  const [activeGroup, setActiveGroup] = useState(null);
  const navLinksRef = useRef(null);
  const dropdownRefs = useRef({});

  useEffect(() => {
    const syncAuthState = () => {
      const token = getToken();
      const user = getCurrentUser();

      setLoggedIn(Boolean(token));
      setRole(user?.role || "");
    };

    syncAuthState();
    window.addEventListener("authchange", syncAuthState);
    window.addEventListener("storage", syncAuthState);

    return () => {
      window.removeEventListener("authchange", syncAuthState);
      window.removeEventListener("storage", syncAuthState);
    };
  }, [pathname]);

  useEffect(() => {
    if (!open && !activeGroup) return undefined;

    const closeOnOutsidePointer = (event) => {
      if (activeGroup && !dropdownRefs.current[activeGroup]?.contains(event.target)) {
        setActiveGroup(null);
      }

      if (
        open &&
        !navLinksRef.current?.contains(event.target) &&
        !event.target.closest?.(".menu-toggle")
      ) {
        setOpen(false);
      }
    };

    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        setActiveGroup(null);
      }
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [activeGroup, open]);

  const goTo = (href) => {
    setOpen(false);
    setActiveGroup(null);
    router.push(href);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.dispatchEvent(new Event("authchange"));
    setLoggedIn(false);
    setRole("");
    setOpen(false);
    setActiveGroup(null);
    router.push("/login");
  };

  const restrictedNavigationByRole = {
    admin: [
      { label: "Admin Portal", href: "/admin" },
      { label: "Register provider", href: "/admin/register" },
      { label: "Profile", href: "/profile" },
      { label: "Security", href: "/security" },
    ],
    hospital: [
      { label: "Hospital Portal", href: "/hospital-portal" },
      { label: "Profile", href: "/profile" },
      { label: "Security", href: "/security" },
    ],
    pathology: [
      { label: "Pathology Portal", href: "/pathology" },
      { label: "Profile", href: "/profile" },
      { label: "Security", href: "/security" },
    ],
    pharmacy: [
      { label: "Pharmacy", href: "/pharmacy" },
      { label: "Profile", href: "/profile" },
      { label: "Security", href: "/security" },
    ],
    doctor: [
      { label: "Doctor Portal", href: "/doctor" },
      { label: "Appointment Queue", href: "/appointment-queue" },
      { label: "Offline Clinic", href: "/offline-clinic" },
      { label: "Chat", href: "/chat" },
      { label: "Video Call", href: "/video-call" },
      { label: "Notifications", href: "/notifications" },
      { label: "Profile", href: "/profile" },
      { label: "Security", href: "/security" },
    ],
  };
  const restrictedNavigation = restrictedNavigationByRole[role];

  const toggleGroup = (label) => {
    setActiveGroup((current) => current === label ? null : label);
  };

  const canAccessItem = (item) => {
    if (!item.roles) return true;
    return item.roles.includes(role);
  };

  const isActive = (href) => pathname === href || pathname.startsWith(`${href}/`);

  const visibleGroups = restrictedNavigation
    ? [{
        label: "Workspace",
        items: restrictedNavigation,
      }]
    : navGroups
        .map((group) => ({
          ...group,
          items: group.items.filter(canAccessItem),
        }))
        .filter((group) => group.items.length > 0);

  return (
    <nav className="navbar">
      <button className="logo" onClick={() => goTo(restrictedNavigation?.[0]?.href || "/")}>
        MediCare
      </button>

      <ul ref={navLinksRef} className={`nav-links ${open ? "is-open" : ""}`}>
        {!restrictedNavigation && navItems.map((item) => (
          <li key={item.href}>
            <button className={isActive(item.href) ? "is-active" : ""} onClick={() => goTo(item.href)}>
              {item.label}
            </button>
          </li>
        ))}

        {visibleGroups.map((group) => (
          <li
            className="nav-menu-group"
            key={group.label}
            ref={(element) => {
              if (element) dropdownRefs.current[group.label] = element;
              else delete dropdownRefs.current[group.label];
            }}
          >
            <button
              className={`nav-group-trigger ${group.items.some((item) => isActive(item.href)) ? "is-active" : ""}`}
              aria-expanded={activeGroup === group.label}
              onClick={() => toggleGroup(group.label)}
            >
              {group.label}
              <span aria-hidden="true">v</span>
            </button>

            <div className={`nav-submenu ${activeGroup === group.label ? "is-open" : ""}`}>
              {group.items.map((item) => (
                <button
                  className={isActive(item.href) ? "is-active" : ""}
                  key={item.href}
                  onClick={() => goTo(item.href)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <div className="nav-right">
        {loggedIn && <NotificationBell />}

        {loggedIn ? (
          <button className="btn-primary nav-auth" onClick={handleLogout}>
            Logout
          </button>
        ) : (
          <button className="btn-primary nav-auth" onClick={() => goTo("/login")}>
            Login
          </button>
        )}

        <button
          className="menu-toggle"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => {
            setOpen((value) => !value);
            setActiveGroup(null);
          }}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
    </nav>
  );
}
