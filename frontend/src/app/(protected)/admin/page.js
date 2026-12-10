"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addAmbulance,
  addDoctor,
  addHospital,
  addMedicine,
  addStaff,
  createProviderAccount,
  deleteAmbulance,
  deleteDoctor,
  deleteMedicine,
  deleteStaff,
  deleteUserAdmin,
  getAmbulancesAdmin,
  getAppointmentsAdmin,
  getDashboardStats,
  getDoctorsAdmin,
  getHospitalsAdmin,
  getMedicinesAdmin,
  getOrdersAdmin,
  getStaffAdmin,
  getUsersAdmin,
  updateUserAdmin,
  updateAmbulance,
  updateAppointment,
  updateDoctor,
  updateHospital,
  updateMedicine,
  updateOrder,
  updateStaff,
} from "@/services/adminService";
import { getCurrentUser } from "@/utils/auth";

const emptyDoctorForm = {
  name: "",
  specialization: "",
  fees: "",
  experience: "",
};

const emptyUserForm = { name: "", email: "", phone: "" };

const emptyMedicineForm = {
  name: "",
  price: "",
  stock: "",
  reorderLevel: "10",
  category: "",
  supplier: "",
  barcode: "",
  batchNumber: "",
  expiryDate: "",
  description: "",
};

const emptyHospitalForm = {
  name: "",
  city: "",
  ICU: "",
  oxygen: "",
  general: "",
  occupiedICU: "",
  occupiedOxygen: "",
  occupiedGeneral: "",
};

const emptyStaffForm = {
  name: "",
  role: "",
  department: "",
  phone: "",
  shift: "",
  status: "active",
};

const emptyAmbulanceForm = {
  vehicleNumber: "",
  driverName: "",
  driverPhone: "",
  location: "",
  status: "available",
};

const emptyAccountForm = {
  name: "",
  email: "",
  password: "",
  role: "pharmacy",
  phone: "",
  emergencyPhone: "",
  hospitalName: "",
  city: "",
  specialization: "",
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

const hospitalBedPairs = [
  ["ICU", "ICU", "occupiedICU"],
  ["oxygen", "Oxygen", "occupiedOxygen"],
  ["general", "General", "occupiedGeneral"],
];

const hospitalNumberFields = new Set([
  "ICU",
  "oxygen",
  "general",
  "occupiedICU",
  "occupiedOxygen",
  "occupiedGeneral",
]);

const hospitalOccupiedLimits = {
  occupiedICU: "ICU",
  occupiedOxygen: "oxygen",
  occupiedGeneral: "general",
};

const validateHospitalBedForm = (form) => {
  for (const [totalKey, label, occupiedKey] of hospitalBedPairs) {
    const total = Number(form[totalKey] || 0);
    const occupied = Number(form[occupiedKey] || 0);

    if (total < 0 || occupied < 0) {
      return `${label} beds cannot be negative`;
    }

    if (occupied > total) {
      return `${label} occupied beds cannot be greater than total beds`;
    }
  }

  return "";
};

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
  const [staff, setStaff] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [editingIds, setEditingIds] = useState({});
  const [doctorForm, setDoctorForm] = useState(emptyDoctorForm);
  const [medicineForm, setMedicineForm] = useState(emptyMedicineForm);
  const [hospitalForm, setHospitalForm] = useState(emptyHospitalForm);
  const [staffForm, setStaffForm] = useState(emptyStaffForm);
  const [ambulanceForm, setAmbulanceForm] = useState(emptyAmbulanceForm);
  const [accountForm, setAccountForm] = useState(emptyAccountForm);
  const [userForm, setUserForm] = useState(emptyUserForm);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const tabs = useMemo(() => ([
    { id: "overview", label: "Analytics" },
    { id: "accounts", label: "Create account" },
    { id: "users", label: "Users" },
    { id: "hospitals", label: "Beds" },
    { id: "staff", label: "Staff" },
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
      ["staff", getStaffAdmin],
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
    setStaff(Array.isArray(data.staff) ? data.staff : []);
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

  const updateHospitalField = (field, value) => {
    setHospitalForm((current) => {
      const next = { ...current, [field]: value };

      hospitalBedPairs.forEach(([totalKey, , occupiedKey]) => {
        const total = Number(next[totalKey] || 0);
        const occupied = Number(next[occupiedKey] || 0);

        if (occupied > total) {
          next[occupiedKey] = String(total);
        }
      });

      return next;
    });
    setError("");
  };

  const saveDoctor = async () => {
    if (!doctorForm.name || !doctorForm.specialization) return setError("Fill required doctor fields");
    const doctorPayload = {
      name: doctorForm.name,
      specialization: doctorForm.specialization,
      fees: doctorForm.fees,
      experience: doctorForm.experience,
    };
    if (editingIds.doctor) await updateDoctor(editingIds.doctor, doctorPayload);
    else await addDoctor(doctorPayload);
    setDoctorForm(emptyDoctorForm);
    setEditing("doctor", null);
    showSaved("Doctor saved");
  };

  const saveMedicine = async () => {
    if (!medicineForm.name || !medicineForm.price) return setError("Fill required medicine fields");
    const medicinePayload = {
      name: medicineForm.name,
      price: medicineForm.price,
      stock: medicineForm.stock,
      reorderLevel: medicineForm.reorderLevel,
      category: medicineForm.category,
      supplier: medicineForm.supplier,
      barcode: medicineForm.barcode,
      batchNumber: medicineForm.batchNumber,
      expiryDate: medicineForm.expiryDate,
      description: medicineForm.description,
    };
    if (editingIds.medicine) await updateMedicine(editingIds.medicine, medicinePayload);
    else await addMedicine(medicinePayload);
    setMedicineForm(emptyMedicineForm);
    setEditing("medicine", null);
    showSaved("Medicine inventory saved");
  };

  const saveHospital = async () => {
    if (!hospitalForm.name || !hospitalForm.city) return setError("Fill required hospital fields");
    const bedError = validateHospitalBedForm(hospitalForm);
    if (bedError) return setError(bedError);

    const payload = {
      name: hospitalForm.name,
      city: hospitalForm.city,
      beds: {
        ICU: Number(hospitalForm.ICU || 0),
        oxygen: Number(hospitalForm.oxygen || 0),
        general: Number(hospitalForm.general || 0),
      },
      occupiedBeds: {
        ICU: Number(hospitalForm.occupiedICU || 0),
        oxygen: Number(hospitalForm.occupiedOxygen || 0),
        general: Number(hospitalForm.occupiedGeneral || 0),
      },
    };

    if (editingIds.hospital) await updateHospital(editingIds.hospital, payload);
    else await addHospital(payload);
    setHospitalForm(emptyHospitalForm);
    setEditing("hospital", null);
    showSaved("Bed data saved");
  };

  const saveStaff = async () => {
    if (!staffForm.name) return setError("Staff name is required");
    if (editingIds.staff) await updateStaff(editingIds.staff, staffForm);
    else await addStaff(staffForm);
    setStaffForm(emptyStaffForm);
    setEditing("staff", null);
    showSaved("Staff record saved");
  };

  const saveAmbulance = async () => {
    if (!ambulanceForm.vehicleNumber) return setError("Vehicle number is required");
    if (editingIds.ambulance) await updateAmbulance(editingIds.ambulance, ambulanceForm);
    else await addAmbulance(ambulanceForm);
    setAmbulanceForm(emptyAmbulanceForm);
    setEditing("ambulance", null);
    showSaved("Ambulance saved");
  };

  const saveAccount = async () => {
    if (!accountForm.name.trim() || !accountForm.email.trim() || !accountForm.password) {
      return setError("Name, email, and password are required");
    }
    if (accountForm.role === "doctor" && !accountForm.specialization.trim()) {
      return setError("Doctor specialization is required");
    }
    if (accountForm.role === "hospital" && (!accountForm.hospitalName.trim() || !accountForm.city.trim())) {
      return setError("Hospital name and city are required for hospital accounts");
    }

    setError("");
    try {
      const result = await createProviderAccount(accountForm);
      setAccountForm({ ...emptyAccountForm, role: accountForm.role });
      setMessage(`${result.user?.role || "User"} account created for ${result.user?.email || accountForm.email}`);
      setActiveTab("users");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Could not create account");
    }
  };

  const saveUser = async () => {
    if (!userForm.name.trim() || !userForm.email.trim()) {
      return setError("Name and email are required");
    }

    try {
      await updateUserAdmin(editingIds.user, userForm);
      setUserForm(emptyUserForm);
      setEditing("user", null);
      await showSaved("User account updated");
    } catch (err) {
      setError(err.message || "Could not update user account");
    }
  };

  const editHospital = (hospital) => {
    setHospitalForm({
      name: hospital.name || "",
      city: hospital.city || "",
      ICU: hospital.beds?.ICU || "",
      oxygen: hospital.beds?.oxygen || "",
      general: hospital.beds?.general || "",
      occupiedICU: hospital.occupiedBeds?.ICU || "",
      occupiedOxygen: hospital.occupiedBeds?.oxygen || "",
      occupiedGeneral: hospital.occupiedBeds?.general || "",
    });
    setEditing("hospital", hospital._id);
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
              <button className={activeTab === tab.id ? "active" : ""} onClick={() => setActiveTab(tab.id)}>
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
                <strong>{formatCurrency(stats.revenueBreakdown?.total)} total revenue</strong>
              </div>

              <div className="analytics-breakdown-grid">
                <div className="analytics-breakdown-card">
                  <h3>Revenue</h3>
                  <p><span>Orders</span><strong>{formatCurrency(stats.revenueBreakdown?.orders)}</strong></p>
                </div>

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
                      <span>{appointment.doctor?.name || "Doctor"} | {appointment.date} at {appointment.time}</span>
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

        {activeTab === "accounts" && (
          <section className="admin-section">
            <h2>Create an account</h2>
            <p>Create an admin, doctor, pathology, pharmacy, or hospital login. Passwords must be at least 8 characters and include uppercase, lowercase, and a number.</p>
            <div className="admin-form" data-enter-submit>
              <input
                aria-label="Full name"
                placeholder="Full name"
                autoComplete="name"
                value={accountForm.name}
                onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
              />
              <input
                aria-label="Email"
                placeholder="Email (Gmail with a digit)"
                type="email"
                autoComplete="email"
                value={accountForm.email}
                onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })}
              />
              <input
                aria-label="Temporary password"
                placeholder="Temporary password"
                type="password"
                autoComplete="new-password"
                value={accountForm.password}
                onChange={(e) => setAccountForm({ ...accountForm, password: e.target.value })}
              />
              <select
                aria-label="Account role"
                value={accountForm.role}
                onChange={(e) => setAccountForm({ ...accountForm, role: e.target.value })}
              >
                <option value="admin">Admin</option>
                <option value="doctor">Doctor</option>
                <option value="pathology">Pathology</option>
                <option value="pharmacy">Pharmacy</option>
                <option value="hospital">Hospital</option>
              </select>
              {accountForm.role === "doctor" && (
                <input
                  aria-label="Specialization"
                  placeholder="Doctor specialization"
                  value={accountForm.specialization}
                  onChange={(e) => setAccountForm({ ...accountForm, specialization: e.target.value })}
                />
              )}
              <input
                aria-label="Phone"
                placeholder="Phone (optional)"
                autoComplete="tel"
                value={accountForm.phone}
                onChange={(e) => setAccountForm({ ...accountForm, phone: e.target.value })}
              />
              {accountForm.role === "hospital" && (
                <>
                  <input
                    aria-label="Hospital name"
                    placeholder="Hospital name"
                    value={accountForm.hospitalName}
                    onChange={(e) => setAccountForm({ ...accountForm, hospitalName: e.target.value })}
                  />
                  <input
                    aria-label="City"
                    placeholder="City"
                    value={accountForm.city}
                    onChange={(e) => setAccountForm({ ...accountForm, city: e.target.value })}
                  />
                  <input
                    aria-label="Emergency phone"
                    placeholder="Emergency phone (optional)"
                    value={accountForm.emergencyPhone}
                    onChange={(e) => setAccountForm({ ...accountForm, emergencyPhone: e.target.value })}
                  />
                </>
              )}
              <button data-enter-submit-button onClick={saveAccount}>Create account</button>
            </div>
          </section>
        )}

        {activeTab === "users" && (
          <section className="admin-section">
            {editingIds.user && (
              <div className="admin-form" data-enter-submit>
                <input aria-label="Name" placeholder="Name" value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} />
                <input aria-label="Email" placeholder="Email" type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
                <input aria-label="Phone" placeholder="Phone" value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} />
                <button data-enter-submit-button onClick={saveUser}>Save account</button>
                <button type="button" onClick={() => { setUserForm(emptyUserForm); setEditing("user", null); }}>Cancel</button>
              </div>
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
            <h2>Bed management</h2>
            <div className="admin-form" data-enter-submit>
              {Object.keys(emptyHospitalForm).map((field) => {
                const isNumberField = hospitalNumberFields.has(field);
                const maxField = hospitalOccupiedLimits[field];

                return (
                  <input
                    key={field}
                    type={isNumberField ? "number" : "text"}
                    min={isNumberField ? "0" : undefined}
                    max={maxField ? Number(hospitalForm[maxField] || 0) : undefined}
                    placeholder={field}
                    value={hospitalForm[field]}
                    onChange={(e) => updateHospitalField(field, e.target.value)}
                  />
                );
              })}
              <button data-enter-submit-button onClick={saveHospital}>{editingIds.hospital ? "Update beds" : "Add hospital"}</button>
            </div>
            {hospitals.map((hospital) => {
              const total = Number(hospital.beds?.ICU || 0) + Number(hospital.beds?.oxygen || 0) + Number(hospital.beds?.general || 0);
              const occupied = Number(hospital.occupiedBeds?.ICU || 0) + Number(hospital.occupiedBeds?.oxygen || 0) + Number(hospital.occupiedBeds?.general || 0);
              return (
                <div key={hospital._id} className="admin-card">
                  <div>
                    <h3>{hospital.name}</h3>
                    <p>{hospital.city} | Total {total} | Occupied {occupied} | Available {Math.max(total - occupied, 0)}</p>
                  </div>
                  <button onClick={() => editHospital(hospital)}>Edit beds</button>
                </div>
              );
            })}
          </section>
        )}

        {activeTab === "staff" && (
          <section className="admin-section">
            <div className="admin-section-title">
              <h2>Staff management</h2>
              <span>{staff.length} member{staff.length === 1 ? "" : "s"}</span>
            </div>
            <div className="admin-form" data-enter-submit>
              {Object.keys(emptyStaffForm).map((field) => (
                <input key={field} placeholder={field} value={staffForm[field]} onChange={(e) => setStaffForm({ ...staffForm, [field]: e.target.value })} />
              ))}
              <button data-enter-submit-button onClick={saveStaff}>{editingIds.staff ? "Update staff" : "Add staff"}</button>
            </div>
            {staff.length === 0 && <p className="analytics-empty">No staff records found. Add a staff member above.</p>}
            {staff.map((member) => (
              <div key={member._id} className="admin-card admin-card--staff">
                <div>
                  <div className="staff-card-head">
                    <h3>{member.name || "Unnamed staff"}</h3>
                    <span className={`status-pill status-pill--${member.status || "active"}`}>
                      {(member.status || "active").replace(/-/g, " ")}
                    </span>
                  </div>
                  <div className="staff-detail-grid">
                    <p><span>Role</span><strong>{member.role || "Not assigned"}</strong></p>
                    <p><span>Department</span><strong>{member.department || "Not assigned"}</strong></p>
                    <p><span>Phone</span><strong>{member.phone || "Not set"}</strong></p>
                    <p><span>Shift</span><strong>{member.shift || "General"}</strong></p>
                    <p><span>Added</span><strong>{formatDateTime(member.createdAt)}</strong></p>
                  </div>
                </div>
                <div className="admin-card-actions">
                  <button onClick={() => { setStaffForm({ ...emptyStaffForm, ...member }); setEditing("staff", member._id); }}>Edit</button>
                  <button onClick={async () => { await deleteStaff(member._id); showSaved("Staff deleted"); }}>Delete</button>
                </div>
              </div>
            ))}
          </section>
        )}

        {activeTab === "medicines" && (
          <section className="admin-section">
            <h2>Pharmacy inventory</h2>
            <div className="admin-form" data-enter-submit>
              {Object.keys(emptyMedicineForm).map((field) => (
                <input key={field} placeholder={field} value={medicineForm[field]} onChange={(e) => setMedicineForm({ ...medicineForm, [field]: e.target.value })} />
              ))}
              <button data-enter-submit-button onClick={saveMedicine}>{editingIds.medicine ? "Update medicine" : "Add medicine"}</button>
            </div>
            {medicines.map((medicine) => (
              <div key={medicine._id} className="admin-card">
                <div>
                  <h3>{medicine.name}</h3>
                  <p>Rs {medicine.price || 0} | Stock {medicine.stock || 0} | Reorder {medicine.reorderLevel || 0} | {medicine.supplier || "No supplier"}</p>
                  <p>Barcode {medicine.barcode || "not set"} | Batch {medicine.batchNumber || "not set"} | Expiry {medicine.expiryDate ? new Date(medicine.expiryDate).toLocaleDateString() : "not set"}</p>
                </div>
                <div>
                  <button onClick={() => { setMedicineForm({ ...emptyMedicineForm, ...medicine }); setEditing("medicine", medicine._id); }}>Edit</button>
                  <button onClick={async () => { await deleteMedicine(medicine._id); showSaved("Medicine deleted"); }}>Delete</button>
                </div>
              </div>
            ))}
          </section>
        )}

        {activeTab === "ambulances" && (
          <section className="admin-section">
            <h2>Ambulance tracking</h2>
            <div className="admin-form" data-enter-submit>
              {Object.keys(emptyAmbulanceForm).map((field) => (
                <input key={field} placeholder={field} value={ambulanceForm[field]} onChange={(e) => setAmbulanceForm({ ...ambulanceForm, [field]: e.target.value })} />
              ))}
              <button data-enter-submit-button onClick={saveAmbulance}>{editingIds.ambulance ? "Update ambulance" : "Add ambulance"}</button>
            </div>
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
            <div className="admin-form" data-enter-submit>
              {Object.keys(emptyDoctorForm).map((field) => (
                <input key={field} placeholder={field} value={doctorForm[field]} onChange={(e) => setDoctorForm({ ...doctorForm, [field]: e.target.value })} />
              ))}
              <button data-enter-submit-button onClick={saveDoctor}>{editingIds.doctor ? "Update doctor" : "Add doctor"}</button>
            </div>
            {doctors.map((doctor) => (
              <div key={doctor._id} className="admin-card">
                <div><h3>{doctor.name}</h3><p>{doctor.specialization} | Rs {doctor.fees || 0} | {doctor.experience || 0} yrs</p></div>
                <div>
                  <button onClick={() => {
                    setDoctorForm({
                      name: doctor.name || "",
                      specialization: doctor.specialization || "",
                      fees: doctor.fees ?? "",
                      experience: doctor.experience ?? "",
                    });
                    setEditing("doctor", doctor._id);
                  }}>Edit</button>
                  <button onClick={async () => { await deleteDoctor(doctor._id); showSaved("Doctor deleted"); }}>Delete</button>
                </div>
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
                  <p>{appointment.date} at {appointment.time}</p>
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
