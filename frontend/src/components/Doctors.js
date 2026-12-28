"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getDoctors } from "@/services/doctorService";
import "../styles/doctors.css";

export default function Doctors() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getDoctors()
      .then((items) => {
        if (active) setDoctors(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (active) setDoctors([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  return (
    <section className="section section--alt">
      <div className="section-header">
        <div className="section-tag">Our specialists</div>
        <h2>Meet our doctors</h2>
        <p>Browse doctors and their listed specialties.</p>
      </div>

      {loading ? <p className="empty-state">Loading doctors...</p> : doctors.length === 0 ? (
        <p className="empty-state">No doctors are listed yet.</p>
      ) : <div className="doctors-grid">
        {doctors.map((d) => (
          <Link key={d._id} href="/doctors" className="doctor-card">
            <div className="doctor-avatar">
              {d.name.charAt(0)}
            </div>

            <h3>{d.name}</h3>
            <p className="spec">{d.specialization}</p>
            <p className="hospital">{d.hospital}</p>

            {Number(d.rating) > 0 && <div className="rating">Rating {d.rating}</div>}

            <span className={`avail ${d.availableToday ? "today" : "tmw"}`}>
              {d.availableToday ? "Available Today" : "Available Tomorrow"}
            </span>

            <span className="book-btn">View doctor</span>
          </Link>
        ))}
      </div>}

      <div className="doctors-cta">
        <Link href="/doctors" className="btn-ghost btn-large">
          View all doctors
        </Link>
      </div>
    </section>
  );
}
