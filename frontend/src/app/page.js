"use client";

import "../styles/home.css";

import Hero from "../components/Hero";
import StatsBar from "../components/StatsBar";
import Services from "../components/Services";
import Doctors from "../components/Doctors";
import HowItWorks from "../components/HowItWorks";
import BookingBanner from "../components/BookingBanner";
import CareShortcuts from "../components/CareShortcuts";

export default function Home() {
  return (
    <div className="home">

      {/* HERO */}
      <Hero />

      {/* STATS */}
      <div className="section">
        <StatsBar />
      </div>

      <div className="section section-light">
        <CareShortcuts />
      </div>

      {/* SERVICES */}
      <div className="section">
        <Services />
      </div>

      {/* HOW IT WORKS */}
      <div className="section">
        <HowItWorks />
      </div>

      {/* DOCTORS */}
      <div className="section section-light">
        <Doctors />
      </div>

      {/* CTA */}
      <div className="section section-banner">
        <BookingBanner />
      </div>

    </div>
  );
}
