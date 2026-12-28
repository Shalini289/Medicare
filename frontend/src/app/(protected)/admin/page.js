"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addAmbulance,
  deleteAmbulance,
  deleteDoctor,
  deleteMedicine,
  deleteUserAdmin,
  getAmbulancesAdmin,
  getAppointmentsAdmin,
  getDashboardStats,
  getDoctorsAdmin,
  getHospitalsAdmin,
  getMedicinesAdmin,
  getOrdersAdmin,
  getUsersAdmin,
  updateUserAdmin,
  updateAmbulance,
  updateAppointment,
  updateOrder,
} from "@/services/adminService";
import { getCurrentUser } from "@/utils/auth";
import { digitsOnlyPhone, phoneError } from "@/utils/phoneValidation";

const emptyUserForm = { name: "", email: "", phone: "" };

const emptyAmbulanceForm = {
  vehicleNumber: "",
  driverName: "",
  driverPhone: "",
  location: "",
  status: "available",
};

const formatCurrency = (value) =>
  `Rs ${Number(value || 0).toLocaleString("en-IN")}`;

const formatDateTime = (value) => {
  if (!value) return "Not available";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const toStatusRows = (items = {}) =>
  Object.entries(items).map(([label, value]) => ({
    label: label.replace(/-/g, " "),
    value,
  }));

export default function AdminDashboard() {
  const router = useRouter();
  const dashboardRequestId = useRef(0);
  const [activeTab, setActiveTab] = useState("overview");
  const [accessStatus, setAccessStatus] = useState("checking");
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [orders, setOrders] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [editingIds, setEditingIds] = useState({});
  const [ambulanceForm, setAmbulanceForm] = useState(emptyAmbulanceForm);
  const [userForm, setUserForm] = useState(emptyUserForm);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const tabs = useMemo(() => ([
    { id: "overview", label: "Analytics" },
    { id: "register", label: "Register provider", href: "/admin/register" },
    { id: "users", label: "Users" },
    { id: "hospitals", label: "Hospitals" },
    { id: "medicines", label: "Pharmacy" },
    { id: "ambulances", label: "Ambulances" },
    { id: "doctors", label: "Doctors" },
    { id: "appointments", label: "Appointments" },
    { id: "orders", label: "Orders" },
  ]), []);

  const loadDashboard = useCallback(async () => {
    const requestId = ++dashboardRequestId.current;
    setError("");

    const requests = [
      ["stats", getDashboardStats],
      ["users", getUsersAdmin],
      ["doctors", getDoctorsAdmin],
      ["orders", getOrdersAdmin],
      ["appointments", getAppointmentsAdmin],
      ["medicines", getMedicinesAdmin],
      ["hospitals", getHospitalsAdmin],
      ["ambulances", getAmbulancesAdmin],
    ];

    const results = await Promise.allSettled(requests.map(([, request]) => request()));
    const data = {};
    const failures = [];

    results.forEach((result, index) => {
      const key = requests[index][0];

      if (result.status === "fulfilled") {
        data[key] = result.value;
      } else {
        failures.push(`${key}: ${result.reason?.message || "API Error"}`);
      }
    });

    if (requestId !== dashboardRequestId.current) return;

    if (data.stats && typeof data.stats === "object") {
      setStats(data.stats);
    }
    setUsers(Array.isArray(data.users) ? data.users : []);
    setDoctors(Array.isArray(data.doctors) ? data.doctors : []);
    setOrders(Array.isArray(data.orders) ? data.orders : []);
    setAppointments(Array.isArray(data.appointments) ? data.appointments : []);
    setMedicines(Array.isArray(data.medicines) ? data.medicines : []);
    setHospitals(Array.isArray(data.hospitals) ? data.hospitals : []);
    setAmbulances(Array.isArray(data.ambulances) ? data.ambulances : []);

    if (failures.length) {
      setError(`Some admin data could not load. ${failures.join(" | ")}`);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      const currentUser = getCurrentUser();

      if (currentUser?.role !== "admin") {
        setAccessStatus("denied");
        router.replace("/dashboard");
        return;
      }

      setAccessStatus("allowed");
      loadDashboard();
    });
  }, [loadDashboard, router]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") loadDashboard();
    };

    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => document.removeEventListener("visibilitychange", refreshWhenVisible);
  }, [loadDashboard]);

  const setEditing = (key, id) => {
    setEditingIds((current) => ({ ...current, [key]: id }));
  };

  const showSaved = async (text = "Saved") => {
    setMessage(text);
    await loadDashboard();
  };

  const saveAmbulance = async () => {
    if (!ambulanceForm.vehicleNumber.trim() || !ambulanceForm.driverName.trim() || !ambulanceForm.driverPhone.trim()) {
      return setError("Vehicle number, driver name, and driver phone are required.");
    }
    const driverPhoneError = phoneError(ambulanceForm.driverPhone, "Driver phone", { required: true });
    if (driverPhoneError) return setError(driverPhoneError);
    try {
      if (editingIds.ambulance) await updateAmbulance(editingIds.ambulance, ambulanceForm);
      else await addAmbulance(ambulanceForm);
      setAmbulanceForm(emptyAmbulanceForm);
      setEditing("ambulance", null);
      await showSaved("Ambulance saved");
    } catch (err) {
      setError(err.message || "Could not save ambulance");
    }
  };

  const saveUser = async () => {
    if (!userForm.name.trim() || !userForm.email.trim()) {
      return setError("Name and email are required");
    }
    if (!/^[a-zA-Z\s.'-]{2,80}$/.test(userForm.name.trim())) return setError("Enter a valid name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userForm.email.trim())) return setError("Enter a valid email address.");
    const userPhoneError = phoneError(userForm.phone, "Phone");
    if (userPhoneError) return setError(userPhoneError);

    try {
      await updateUserAdmin(editingIds.user, userForm);
      setUserForm(emptyUserForm);
      setEditing("user", null);
      await showSaved("User account updated");
    } catch (err) {
      setError(err.message || "Could not update user account");
    }
  };

  const statCards = [
    ["Users", stats.totalUsers || 0],
    ["Doctors", stats.totalDoctors || 0],
    ["Appointments", stats.totalAppointments || 0],
    ["Orders", stats.totalOrders || 0],
    ["Available beds", stats.availableBeds || 0],
    ["Ambulances ready", stats.ambulancesAvailable || 0],
    ["Low stock meds", stats.lowStockMedicines || 0],
  ];

  const analyticsLists = {
    appointments: Array.isArray(stats.recentAppointments) ? stats.recentAppointments : [],
    orders: Array.isArray(stats.recentOrders) ? stats.recentOrders : [],
    hospitals: Array.isArray(stats.hospitalBedSummary) ? stats.hospitalBedSummary : [],
    lowStock: Array.isArray(stats.lowStockItems) ? stats.lowStockItems : [],
  };

  if (accessStatus !== "allowed") {
    return (
      <div className="admin-access-gate">
        <div>
          <h1>Admin access only</h1>
          <p>{accessStatus === "denied" ? "Redirecting to your dashboard..." : "Checking permissions..."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <aside className="admin-sidebar">
        <h2>MediCare Admin</h2>
        <ul>
          {tabs.map((tab) => (
            <li key={tab.id}>
              <button className={tab.href ? "" : activeTab === tab.id ? "active" : ""} onClick={() => tab.href ? router.push(tab.href) : setActiveTab(tab.id)}>
                {tab.label}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <main className="admin-main">
        <div className="admin-heading">
          <div>
            <h1>Admin Operations</h1>
            <p>Manage users, healthcare providers, hospital services, pharmacy, and platform analytics.</p>
          </div>
          <button className="btn-primary" onClick={loadDashboard}>Refresh</button>
        </div>

        {error && <p className="admin-message error">{error}</p>}
        {message && <p className="admin-message success">{message}</p>}

        {activeTab === "overview" && (
          <>
            <div className="stats-grid">
              {statCards.map(([label, value]) => (
                <div className="stat-card" key={label}><h3>{label}</h3><p>{value}</p></div>
              ))}
            </div>

            <section className="analytics-panel">
              <div className="analytics-panel__head">
                <div>
                  <h2>Live database analytics</h2>
                  <p>These values are loaded from MongoDB through the admin stats API.</p>
                </div>
              </div>

              <div className="analytics-breakdown-grid">
                <div className="analytics-breakdown-card">
                  <h3>Appointments</h3>
                  {toStatusRows(stats.statusBreakdowns?.appointments).map((item) => (
                    <p key={item.label}><span>{item.label}</span><strong>{item.value}</strong></p>
                  ))}
                </div>

                <div className="analytics-breakdown-card">
                  <h3>Orders</h3>
                  {toStatusRows(stats.statusBreakdowns?.orders).map((item) => (
                    <p key={item.label}><span>{item.label}</span><strong>{item.value}</strong></p>
                  ))}
                </div>

              </div>
            </section>

            <div className="analytics-grid">
              <section className="analytics-panel">
                <h2>Recent appointments</h2>
                {analyticsLists.appointments.length === 0 && <p className="analytics-empty">No appointment records found.</p>}
                {analyticsLists.appointments.map((appointment) => (
                  <div className="analytics-row" key={appointment._id}>
                    <div>
                      <strong>{appointment.patient?.name || appointment.user?.name || appointment.guest?.name || "Patient name unavailable"}</strong>
                      <span>{appointment.doctor?.name || "Doctor"} | {appointment.date}{appointment.time ? ` at ${appointment.time}` : " · awaiting doctor to assign a time"}</span>
                    </div>
                    <em>{appointment.status}</em>
                  </div>
                ))}
              </section>

              <section className="analytics-panel">
                <h2>Recent orders</h2>
                {analyticsLists.orders.length === 0 && <p className="analytics-empty">No order records found.</p>}
                {analyticsLists.orders.map((order) => (
                  <div className="analytics-row" key={order._id}>
                    <div>
                      <strong>{order.user?.name || "Customer"}</strong>
                      <span>{formatDateTime(order.createdAt)}</span>
                    </div>
                    <em>{formatCurrency(order.total)} | {order.status}</em>
                  </div>
                ))}
              </section>

              <section className="analytics-panel">
                <h2>Hospital beds</h2>
                {analyticsLists.hospitals.length === 0 && <p className="analytics-empty">No hospital records found.</p>}
                {analyticsLists.hospitals.map((hospital) => (
                  <div className="analytics-row" key={hospital._id}>
                    <div>
                      <strong>{hospital.name}</strong>
                      <span>{hospital.city || "City not set"} | Total {hospital.total} | Occupied {hospital.occupied}</span>
                    </div>
                    <em>{hospital.available} available</em>
                  </div>
                ))}
              </section>

              <section className="analytics-panel">
                <h2>Low stock medicines</h2>
                {analyticsLists.lowStock.length === 0 && <p className="analytics-empty">No low stock medicines.</p>}
                {analyticsLists.lowStock.map((medicine) => (
                  <div className="analytics-row" key={medicine._id}>
                    <div>
                      <strong>{medicine.name}</strong>
                      <span>{medicine.category || "Uncategorized"} | Reorder at {medicine.reorderLevel || 0}</span>
                    </div>
                    <em>{medicine.stock || 0} left</em>
                  </div>
                ))}
              </section>

            </div>
          </>
        )}

        {activeTab === "users" && (
          <section className="admin-section">
            {editingIds.user && (
              <form className="admin-form" onSubmit={(event) => { event.preventDefault(); saveUser(); }}>
                <input aria-label="Name" placeholder="Name" value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} required minLength={2} maxLength={80} pattern="[A-Za-z][A-Za-z .'-]*" />
                <input aria-label="Email" placeholder="Email" type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} required />
                <input aria-label="Phone" placeholder="Phone" type="tel" inputMode="numeric" maxLength={10} value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: digitsOnlyPhone(e.target.value) })} pattern="[0-9]{10}" title="Enter exactly 10 digits, or leave blank." />
                <button type="submit">Save account</button>
                <button type="button" onClick={() => { setUserForm(emptyUserForm); setEditing("user", null); }}>Cancel</button>
              </form>
            )}
            <div className="admin-section-title">
              <h2>User accounts</h2>
              <span>{users.length} record{users.length === 1 ? "" : "s"}</span>
            </div>
            {users.length === 0 && <p className="analytics-empty">No users found.</p>}
            {users.map((user) => (
              <div key={user._id} className="admin-card">
                <div>
                  <h3>{user.name || "Unnamed user"}</h3>
                  <p>{user.email || "No email"} | {user.phone || "No phone"} | {user.role || "user"}</p>
                  <p>Joined {formatDateTime(user.createdAt)}</p>
                </div>
                <div className="admin-card-actions">
                  <button onClick={() => {
                    setUserForm({ name: user.name || "", email: user.email || "", phone: user.phone || "" });
                    setEditing("user", user._id);
                    setError("");
                  }}>Edit</button>
                  <button onClick={async () => { await deleteUserAdmin(user._id); showSaved("User deleted"); }}>Delete</button>
                </div>
              </div>
            ))}
          </section>
        )}

        {activeTab === "hospitals" && (
          <section className="admin-section">
            <h2>Hospital bed overview</h2>
            {hospitals.map((hospital) => {
              const total = Number(hospital.beds?.ICU || 0) + Number(hospital.beds?.oxygen || 0) + Number(hospital.beds?.general || 0);
              const occupied = Number(hospital.occupiedBeds?.ICU || 0) + Number(hospital.occupiedBeds?.oxygen || 0) + Number(hospital.occupiedBeds?.general || 0);
              return (
                <div key={hospital._id} className="admin-card">
                  <div>
                    <h3>{hospital.name}</h3>
                    <p>{hospital.city} | Total {total} | Occupied {occupied} | Available {Math.max(total - occupied, 0)}</p>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {activeTab === "medicines" && (
          <section className="admin-section">
            <h2>Pharmacy inventory</h2>
            {medicines.map((medicine) => (
              <div key={medicine._id} className="admin-card">
                <div>
                  <h3>{medicine.name}</h3>
                  <p>Rs {medicine.price || 0} | Stock {medicine.stock || 0} | Reorder {medicine.reorderLevel || 0} | {medicine.supplier || "No supplier"}</p>
                  <p>Barcode {medicine.barcode || "not set"} | Batch {medicine.batchNumber || "not set"} | Expiry {medicine.expiryDate ? new Date(medicine.expiryDate).toLocaleDateString() : "not set"}</p>
                </div>
                <div>
                  <button onClick={async () => { await deleteMedicine(medicine._id); showSaved("Medicine deleted"); }}>Delete</button>
                </div>
              </div>
            ))}
          </section>
        )}

        {activeTab === "ambulances" && (
          <section className="admin-section">
            <h2>Ambulance tracking</h2>
            <form className="admin-form" onSubmit={(event) => { event.preventDefault(); saveAmbulance(); }}>
              {Object.keys(emptyAmbulanceForm).map((field) => (
                field === "status" ? (
                  <select key={field} aria-label="Status" value={ambulanceForm.status} onChange={(event) => setAmbulanceForm({ ...ambulanceForm, status: event.target.value })} required>
                    <option value="available">Available</option>
                    <option value="dispatched">Dispatched</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="offline">Offline</option>
                  </select>
                ) : (
                  <input key={field} placeholder={field} value={ambulanceForm[field]} onChange={(e) => setAmbulanceForm({ ...ambulanceForm, [field]: field === "driverPhone" ? digitsOnlyPhone(e.target.value) : e.target.value })} required={["vehicleNumber", "driverName", "driverPhone"].includes(field)} type={field === "driverPhone" ? "tel" : "text"} inputMode={field === "driverPhone" ? "numeric" : undefined} maxLength={field === "driverPhone" ? 10 : undefined} pattern={field === "driverPhone" ? "[0-9]{10}" : undefined} title={field === "driverPhone" ? "Enter exactly 10 digits." : undefined} />
                )
              ))}
              <button type="submit">{editingIds.ambulance ? "Update ambulance" : "Add ambulance"}</button>
            </form>
            {ambulances.map((ambulance) => (
              <div key={ambulance._id} className="admin-card">
                <div><h3>{ambulance.vehicleNumber}</h3><p>{ambulance.driverName} | {ambulance.location || "Location unknown"} | {ambulance.status}</p></div>
                <div>
                  <button onClick={() => { setAmbulanceForm({ ...emptyAmbulanceForm, ...ambulance }); setEditing("ambulance", ambulance._id); }}>Edit</button>
                  <button onClick={async () => { await deleteAmbulance(ambulance._id); showSaved("Ambulance deleted"); }}>Delete</button>
                </div>
              </div>
            ))}
          </section>
        )}

        {activeTab === "doctors" && (
          <section className="admin-section">
            <h2>Doctor management</h2>
            {doctors.map((doctor) => (
              <div key={doctor._id} className="admin-card">
                <div><h3>{doctor.name}</h3><p>{doctor.specialization} | Rs {doctor.fees || 0} | {doctor.experience || 0} yrs</p></div>
                <button onClick={async () => { await deleteDoctor(doctor._id); showSaved("Doctor deleted"); }}>Delete</button>
              </div>
            ))}
          </section>
        )}

        {activeTab === "appointments" && (
          <section className="admin-section">
            <h2>Appointment tracking</h2>
            {appointments.map((appointment) => (
              <div key={appointment._id} className="admin-card">
                <div>
                  <h3>{appointment.doctor?.name || "Doctor"}</h3>
                  <p>Patient: {appointment.patient?.name || appointment.user?.name || appointment.guest?.name || "Patient name unavailable"}</p>
                  <p>{appointment.date}{appointment.time ? ` at ${appointment.time}` : " · awaiting doctor to assign a time"}</p>
                </div>
                <select value={appointment.status} onChange={async (e) => { await updateAppointment(appointment._id, { status: e.target.value }); loadDashboard(); }}>
                  <option value="booked">Booked</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            ))}
          </section>
        )}

        {activeTab === "orders" && (
          <section className="admin-section">
            <h2>Order tracking</h2>
            {orders.map((order) => (
              <div key={order._id} className="admin-card">
                <div>
                  <h3>{order.user?.name || "Customer"}</h3>
                  <p>{order.user?.email || "No customer email"}{order.user?.phone ? ` | ${order.user.phone}` : ""}</p>
                  <p>Order {order._id?.slice(-8).toUpperCase()} | {formatDateTime(order.createdAt)}</p>
                  <p>Items: {order.items?.length ? order.items.map((item) => `${item.medicine?.name || "Unavailable item"} × ${item.quantity || 0}`).join(", ") : "No item details"}</p>
                  <p>Total: {formatCurrency(order.total)}{order.paymentId ? ` | Payment: ${order.paymentId}` : ""}</p>
                </div>
                <select value={order.status} onChange={async (e) => { await updateOrder(order._id, { status: e.target.value }); loadDashboard(); }}>
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="delivered">Delivered</option>
                </select>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
