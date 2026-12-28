"use client";

import { useEffect, useState } from "react";
import { getDoctors } from "@/services/doctorService";
import "../styles/statsBar.css";

export default function StatsBar() {
  const [doctorCount, setDoctorCount] = useState(null);

  useEffect(() => {
    let active = true;
    getDoctors()
      .then((doctors) => {
        if (active) setDoctorCount(Array.isArray(doctors) ? doctors.length : 0);
      })
      .catch(() => {
        if (active) setDoctorCount(0);
      });

    return () => { active = false; };
  }, []);

  return (
    <section className="stats-bar">
      <div className="stats-inner">
        <div className="stat-card">
          <h2>{doctorCount === null ? "—" : doctorCount}</h2>
          <p>Doctors listed</p>
        </div>
      </div>
    </section>
  );
}
