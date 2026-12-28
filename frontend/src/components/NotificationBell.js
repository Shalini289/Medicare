"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FaBell, FaTimes } from "react-icons/fa";
import { io } from "socket.io-client";
import { getApiUrl } from "@/utils/runtimeConfig";
import { getToken } from "@/utils/auth";
import { api } from "@/utils/api";

const destinations = {
  reminder: "/reminders", care_plan: "/care-plans", chat: "/chat",
};
const allowedLinks = new Set(["/reminders", "/care-plans", "/chat", "/dashboard", "/orders"]);
const mergeNotification = (items, item) =>
  [item, ...items.filter((entry) => entry._id !== item._id)].slice(0, 100);

export default function NotificationBell() {
  const router = useRouter();
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [deletingIds, setDeletingIds] = useState([]);
  const bellRef = useRef(null);
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    if (!getToken()) return;
    const request = ++generation.current;
    try {
      const data = await api("/api/notifications");
      if (request === generation.current) {
        setNotifications(Array.isArray(data) ? data : []);
        setError("");
      }
    } catch {
      if (request === generation.current) setError("Notifications could not be loaded.");
    }
  }, []);

  useEffect(() => {
    const apiUrl = getApiUrl();
    if (!apiUrl) return;
    const socket = io(apiUrl, { auth: { token: getToken() } });
    const syncSession = () => {
      generation.current += 1;
      setNotifications([]);
      setError("");
      socket.auth = { token: getToken() };
      socket.disconnect().connect();
      refresh();
    };
    socket.on("connect", refresh);
    socket.on("notification", (item) => {
      if (!item?._id) return;
      generation.current += 1;
      setNotifications((current) => mergeNotification(current, item));
    });
    window.addEventListener("authchange", syncSession);
    window.addEventListener("storage", syncSession);
    refresh();
    const timer = window.setInterval(refresh, 60000);
    return () => {
      generation.current += 1;
      window.clearInterval(timer);
      window.removeEventListener("authchange", syncSession);
      window.removeEventListener("storage", syncSession);
      socket.disconnect();
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => { if (!bellRef.current?.contains(event.target)) setOpen(false); };
    const closeOnEscape = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const openNotification = async (item) => {
    const href = allowedLinks.has(item.href) ? item.href : destinations[item.type];
    try {
      if (!item.read) {
        await api(`/api/notifications/${item._id}/read`, "PUT");
        setNotifications((current) => current.map((entry) => entry._id === item._id ? { ...entry, read: true } : entry));
      }
      if (href) { setOpen(false); router.push(href); }
    } catch {
      setError("Could not mark this notification as read.");
    }
  };

  const clearAll = async () => {
    try {
      await api("/api/notifications", "DELETE");
      generation.current += 1;
      setNotifications([]);
      setError("");
    } catch {
      setError("Could not clear notifications.");
    }
  };

  const deleteNotification = async (id) => {
    setDeletingIds((current) => [...current, id]);
    setError("");
    try {
      await api(`/api/notifications/${encodeURIComponent(id)}`, "DELETE");
      generation.current += 1;
      setNotifications((current) => current.filter((item) => item._id !== id));
    } catch (err) {
      if (err.status === 404) {
        generation.current += 1;
        setNotifications((current) => current.filter((item) => item._id !== id));
      } else {
        setError("Could not delete this notification. Please try again.");
      }
    } finally {
      setDeletingIds((current) => current.filter((entry) => entry !== id));
    }
  };
  const unread = notifications.filter((item) => !item.read).length;

  return <div className="notif-bell" ref={bellRef}>
    <button className="bell-icon" aria-label={`Notifications, ${unread} unread`}
      aria-expanded={open} onClick={() => { setOpen(!open); if (!open) refresh(); }}>
      <FaBell aria-hidden="true" />{unread > 0 && <span className="badge">{unread}</span>}
    </button>
    {open && <div className="notif-dropdown">
      <div className="notif-header"><h4>Notifications</h4>
        {notifications.length > 0 && <button onClick={clearAll}>Clear all</button>}
      </div>
      {error && <p role="alert">{error}</p>}
      {notifications.length === 0 && !error && <p className="empty">No notifications</p>}
      <div className="notif-dropdown-list">
        {notifications.map((item) => <div className="notif-row" key={item._id}>
          <button type="button" className={`notif-entry ${item.read ? "is-read" : ""}`}
            onClick={() => openNotification(item)}>
            <strong>{item.title || "Notification"}</strong>
            <span>{item.message}</span>
            <small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</small>
          </button>
          <button type="button" className="notif-remove" disabled={deletingIds.includes(item._id)}
            aria-label={`Delete ${item.title || "notification"}`} title="Delete notification"
            onClick={() => deleteNotification(item._id)}>
            <FaTimes aria-hidden="true" />
          </button>
        </div>)}
      </div>
    </div>}
  </div>;
}
