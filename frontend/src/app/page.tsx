"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Bone,
  Brain,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  HeartPulse,
  Languages,
  MapPin,
  Phone,
  Ribbon,
  Route,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

interface SpecialtyInfo {
  name: string;
  desc: string;
  icon: typeof HeartPulse;
  color: string;
  wing: string;
  timings: string;
  overview: string;
  conditions: string[];
  services: string[];
  doctors: string[];
}

interface ServiceInfo {
  title: string;
  desc: string;
  image: string;
  icon: typeof Clock;
  accent: string;
  overview: string;
  highlights: string[];
  steps: string[];
  ctaLabel: string;
  ctaHref: string;
}

const SPECIALTIES: SpecialtyInfo[] = [
  {
    name: "Cardiac Sciences",
    desc: "Preventive cardiology, 2D Echo, ECG & interventional heart care.",
    icon: HeartPulse,
    color: "from-rose-500 to-red-500",
    wing: "OPD Block A · 2nd Floor (Rooms 201–208)",
    timings: "Mon – Sat · 9:00 AM to 6:00 PM (24×7 Emergency Cath Lab)",
    overview:
      "Comprehensive heart evaluation from routine blood pressure checks and preventive cardiac screening to advanced echocardiography and rhythm management.",
    conditions: ["Hypertension & Chest Pain", "Arrhythmias & Palpitations", "Coronary Artery Disease", "Preventive Heart Risk"],
    services: ["12-Lead Digital ECG", "2D Echo & Color Doppler", "Treadmill Stress Test (TMT)", "Heart Checkup Packages"],
    doctors: ["Dr. Sameer Dani (14 min avg)", "Dr. Kaushik Parikh (16 min avg)", "Dr. Meenakshi Shah (12 min avg)"],
  },
  {
    name: "Neurology",
    desc: "Brain, spine, stroke recovery & headache specialist clinics.",
    icon: Brain,
    color: "from-sky-500 to-indigo-500",
    wing: "OPD Block A · 3rd Floor (Rooms 301–308)",
    timings: "Mon – Sat · 9:30 AM to 5:30 PM",
    overview:
      "Dedicated neurological care combining clinical evaluation, neuro-diagnostics, stroke rehabilitation, and long-term migraine and nerve care.",
    conditions: ["Migraine & Chronic Headaches", "Stroke Follow-up & Recovery", "Epilepsy & Seizure Care", "Vertigo & Nerve Pain"],
    services: ["Neuro-Clinical Evaluation", "EEG & Nerve Conduction Review", "Memory & Balance Clinic", "Neuro-Rehabilitation Planning"],
    doctors: ["Dr. Arvind Vyas (15 min avg)", "Dr. Neha Desai (14 min avg)", "Dr. Pranav Joshi (13 min avg)"],
  },
  {
    name: "Gastroenterology",
    desc: "Digestive health, liver wellness & endoscopic diagnostics.",
    icon: Stethoscope,
    color: "from-emerald-500 to-teal-500",
    wing: "OPD Block A · 1st Floor (Rooms 104–108)",
    timings: "Mon – Sat · 9:00 AM to 5:00 PM",
    overview:
      "Evidence-based care for stomach, liver, gallbladder, and metabolic digestive conditions with clear dietary and lifestyle guidance.",
    conditions: ["Acidity, GERD & Ulcers", "Fatty Liver & Hepatitis", "IBS & Digestive Discomfort", "Gallbladder & Pancreas Care"],
    services: ["Liver Profile & Ultrasound Review", "Diagnostic Endoscopy Counseling", "Personalized Nutrition Guidance", "Preventive Colon Screening"],
    doctors: ["Dr. Rajesh Bhatt (11 min avg)", "Dr. Kinjal Mehta (12 min avg)", "Dr. Sanjay Trivedi (13 min avg)"],
  },
  {
    name: "Orthopedics",
    desc: "Joint replacement, sports injury & spine rehabilitation.",
    icon: Bone,
    color: "from-amber-500 to-orange-500",
    wing: "OPD Block A · 1st Floor (Rooms 110–114)",
    timings: "Mon – Sat · 9:00 AM to 6:00 PM",
    overview:
      "Restoring pain-free movement for knees, hips, shoulders, and spine through conservative therapy, physiotherapy, and minimally invasive care.",
    conditions: ["Knee & Joint Arthritis", "Back, Neck & Sciatica Pain", "Sports Ligament Injuries", "Bone Density & Osteoporosis"],
    services: ["Dexa Bone Scan Screening", "X-Ray & MRI Review", "Joint Mobility Assessment", "Physiotherapy Follow-Up Plans"],
    doctors: ["Dr. Vikram Patel (12 min avg)", "Dr. Hardik Solanki (10 min avg)", "Dr. Anjali Dave (11 min avg)"],
  },
  {
    name: "Oncology",
    desc: "Dedicated Cancer Wing with compassionate multidisciplinary care.",
    icon: Ribbon,
    color: "from-violet-500 to-fuchsia-500",
    wing: "Zydus Cancer Hospital Wing (Floors 1–2 via AC Skybridge)",
    timings: "Mon – Sat · 9:00 AM to 5:30 PM",
    overview:
      "Whole-person cancer screening, diagnosis, medical and surgical oncology consultations, and calm day-care support connected via level skybridge.",
    conditions: ["Preventive Cancer Screening", "Second-Opinion Tumor Board", "Follow-up & Remission Care", "Supportive Pain & Nutrition Care"],
    services: ["Dedicated Oncology OPD", "Day-Care Infusion Lounge", "Patient Counseling Desk", "Integrated Lab & Imaging Review"],
    doctors: ["Dr. Devendra Pandya (18 min avg)", "Dr. Aditi Kulkarni (20 min avg)", "Dr. Rohan Choksi (17 min avg)"],
  },
];

const SERVICES: ServiceInfo[] = [
  {
    title: "Live OPD Queue Visibility",
    desc: "Know your exact token position, patients ahead, and estimated call time — plus get alerted 15 minutes before your turn.",
    image: "/images/portal-patient.jpg",
    icon: Clock,
    accent: "from-cyan-500 to-teal-500",
    overview:
      "No more crowded corridors or guessing when your name will be called. CarePlus Connect syncs directly with your doctor's live desk in real time.",
    highlights: [
      "Unique digital token generated instantly when booking",
      "Real-time wait-time estimate powered by live queue + ML model",
      "15-minute SMS / WhatsApp reminder opt-in right inside your portal",
      "Automatic updates if your doctor runs behind due to an emergency",
    ],
    steps: [
      "Book your preferred department, doctor, and time slot.",
      "Open 'Live OPD Queue' in your Patient Portal anytime.",
      "Save your +91 mobile number to get alerted before your turn.",
    ],
    ctaLabel: "Open Patient Portal",
    ctaHref: "/login?role=patient",
  },
  {
    title: "Digital Clinical Consultations",
    desc: "Doctors review allergies, past visits, and lab results in one place and issue clear digital prescriptions with zero paper loss.",
    image: "/images/portal-doctor.jpg",
    icon: FileText,
    accent: "from-sky-500 to-indigo-500",
    overview:
      "Our dedicated Doctor Cockpit puts safe queue management, complete patient history, allergy alerts, and digital e-prescriptions in a single fast workspace.",
    highlights: [
      "Transaction-safe 'CALL NEXT PATIENT' prevents duplicate calls",
      "Allergies, past visits, and current medications highlighted clearly",
      "Structured multi-medicine prescriptions saved permanently",
      "Instant patient notification the moment consultation completes",
    ],
    steps: [
      "Doctor logs in securely to the clinical workspace.",
      "Calls the next patient and reviews authorized medical history.",
      "Saves diagnosis & prescription — synced directly to the patient's History.",
    ],
    ctaLabel: "Open Doctor Portal",
    ctaHref: "/login?role=doctor",
  },
  {
    title: "Multilingual AI Lab Guides",
    desc: "Understand every biomarker calmly in English, ગુજરાતી, or हिंदी with personalized next steps and specialist questions.",
    image: "/images/portal-admin.jpg",
    icon: Languages,
    accent: "from-violet-500 to-fuchsia-500",
    overview:
      "Complex lab numbers shouldn't feel intimidating. When the hospital uploads a report PDF, Gemini AI converts every value into warm, clear language.",
    highlights: [
      "Private lookup using your own Report Code (e.g., ZYD-LAB-2401)",
      "Instant language switching: English, ગુજરાતી & हिंदी",
      "Color-coded Normal, Borderline & Attention Needed indicators",
      "Includes diet tips, next steps, warning signs & 4 doctor questions",
    ],
    steps: [
      "Hospital lab uploads your report PDF to the secure database.",
      "AI extracts biomarkers and writes a detailed plain-language guide.",
      "Enter your Report Code inside the Patient Portal to read it anytime.",
    ],
    ctaLabel: "View My Lab Reports",
    ctaHref: "/login?role=patient",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Book Your Slot Online",
    desc: "Choose your department, specialist, and preferred time in seconds to receive a unique OPD token.",
    icon: CalendarCheck,
  },
  {
    num: "02",
    title: "Track Live & Save Time",
    desc: "Arrive relaxed with real-time wait tracking, dynamic checkup routing, and wheelchair-friendly campus maps.",
    icon: Route,
  },
  {
    num: "03",
    title: "Consult & Access Records",
    desc: "Meet your doctor, receive digital prescriptions, and read simplified AI lab summaries right on your phone.",
    icon: Sparkles,
  },
];

export default function HomePage() {
  const [activeSpecialty, setActiveSpecialty] = useState<SpecialtyInfo | null>(null);
  const [activeService, setActiveService] = useState<ServiceInfo | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveSpecialty(null);
        setActiveService(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden">
      {/* Real-World Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0D1117]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="glow-teal flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-teal-400 to-violet-500 text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-extrabold leading-tight text-white">
                CarePlus{" "}
                <span className="animate-gradient-flow bg-gradient-to-r from-cyan-300 via-emerald-300 to-violet-400 bg-clip-text text-transparent">
                  Connect
                </span>
              </p>
              <p className="text-[10px] font-medium text-slate-400">
                Ahmedabad · S.G. Highway
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-300 md:flex">
            <a href="#specialties" className="transition hover:text-white">
              Specialties
            </a>
            <a href="#services" className="transition hover:text-white">
              Services
            </a>
            <a href="#how-it-works" className="transition hover:text-white">
              How It Works
            </a>
            <a href="#contact" className="transition hover:text-white">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link
              href="/login?role=patient"
              className="btn-press rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-white transition hover:border-cyan-400/50 hover:bg-white/10 sm:px-4 sm:text-sm"
            >
              Sign In
            </Link>
            <Link
              href="/book"
              className="btn-press glow-teal hidden rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-4 py-2 text-sm font-bold text-white transition hover:brightness-110 sm:inline-flex"
            >
              Book Visit
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* High-Contrast Split Hero Section */}
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12">
          <div className="animate-fade-up space-y-5 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              24×7 Emergency & Live OPD Queue
            </span>

            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              Compassionate Care,{" "}
              <span className="animate-gradient-flow bg-gradient-to-r from-cyan-300 via-emerald-300 to-violet-400 bg-clip-text text-transparent">
                Smarter Appointments
              </span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Book OPD specialists online, track your live token from home, and understand your lab reports effortlessly in English, ગુજરાતી, or हिंदी.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/book"
                className="btn-press glow-teal inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-teal-500 px-6 py-3.5 text-sm font-bold text-white transition hover:brightness-110"
              >
                <CalendarCheck className="h-4 w-4" />
                Book an Appointment
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#specialties"
                className="btn-press inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-bold text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                Explore Specialties
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
              <div>
                <p className="tabular-nums text-2xl font-extrabold text-white">15+</p>
                <p className="text-xs text-slate-400">Specialists</p>
              </div>
              <div>
                <p className="tabular-nums text-2xl font-extrabold text-cyan-300">24×7</p>
                <p className="text-xs text-slate-400">Emergency & Lab</p>
              </div>
              <div>
                <p className="tabular-nums text-2xl font-extrabold text-emerald-300">3 Lang</p>
                <p className="text-xs text-slate-400">EN · ગુ · हि AI</p>
              </div>
            </div>
          </div>

          <div className="relative animate-fade-up lg:col-span-6">
            <div className="card-3d overflow-hidden rounded-[2rem]">
              <img
                src="/images/hospital-hero.jpg"
                alt="Modern sunlit atrium of CarePlus Connect Hospital"
                decoding="async"
                className="h-72 w-full object-cover sm:h-[400px]"
              />
            </div>
            <div className="card-3d absolute -bottom-4 left-4 right-4 flex items-center justify-between gap-3 rounded-2xl p-4 sm:left-6 sm:right-auto sm:w-80">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-white">OPD Open Now</p>
                  <p className="text-[11px] text-slate-400">
                    Real-time token updates enabled
                  </p>
                </div>
              </div>
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
            </div>
          </div>
        </section>

        {/* Specialties Section (Opens Rich Department Detail Modal — NOT Login!) */}
        <section id="specialties" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                Centers of Excellence
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
                Our Medical Specialties
              </h2>
            </div>
            <p className="max-w-md text-xs text-slate-400 sm:text-sm">
              Click any department to explore conditions treated, diagnostics, timings, and specialist doctors.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {SPECIALTIES.map((sp) => {
              const Icon = sp.icon;
              return (
                <button
                  type="button"
                  key={sp.name}
                  onClick={() => setActiveSpecialty(sp)}
                  className="card-3d group flex flex-col justify-between rounded-2xl p-5 text-left"
                >
                  <div>
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${sp.color} text-white shadow-md transition-transform group-hover:scale-110`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-sm font-extrabold text-white">
                      {sp.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      {sp.desc}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 transition-transform group-hover:translate-x-1">
                    Learn more <ArrowRight className="h-3 w-3" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Patient-Centered Features Showcase (Clickable with Full Details Modal!) */}
        <section id="services" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="mb-8 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-violet-300">
              Built for Comfort & Clarity
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
              Seamless Outpatient Experience
            </h2>
            <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
              Tap any card to see how it works inside CarePlus Connect.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {SERVICES.map((svc) => {
              const Icon = svc.icon;
              return (
                <button
                  type="button"
                  key={svc.title}
                  onClick={() => setActiveService(svc)}
                  className="card-3d group flex flex-col overflow-hidden rounded-3xl text-left"
                >
                  <div className="relative h-48 w-full overflow-hidden">
                    <img
                      src={svc.image}
                      alt={svc.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div
                      className={`absolute bottom-3 left-4 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${svc.accent} text-white shadow-lg`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <h3 className="text-lg font-extrabold text-white">
                        {svc.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-400">
                        {svc.desc}
                      </p>
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300 transition-transform group-hover:translate-x-1">
                      See how it works <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3-Step How It Works */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="card-3d rounded-[2rem] p-6 sm:p-10">
            <div className="mb-8 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Simple 3-Step Visit
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
                How CarePlus Connect Works
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {STEPS.map((st) => {
                const Icon = st.icon;
                return (
                  <div
                    key={st.num}
                    className="rounded-2xl border border-white/10 bg-[#141920] p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="tabular-nums text-3xl font-extrabold text-cyan-300/70">
                        {st.num}
                      </span>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                        <Icon className="h-5 w-5" />
                      </div>
                    </div>
                    <h3 className="mt-4 text-base font-extrabold text-white">
                      {st.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                      {st.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Emergency & Location Banner */}
        <section id="contact" className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
          <div className="glow-crimson flex flex-col items-start justify-between gap-5 rounded-3xl bg-gradient-to-r from-rose-600 via-red-600 to-orange-500 p-6 text-white sm:flex-row sm:items-center sm:p-8">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-rose-100">
                24×7 Emergency Helpline
              </p>
              <h2 className="text-2xl font-extrabold">
                Need Urgent Care or Directions?
              </h2>
              <p className="flex items-center gap-1.5 text-sm text-rose-50">
                <MapPin className="h-4 w-4 shrink-0" />
                S.G. Highway Main Campus & Cancer Hospital Wing, Ahmedabad
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href="tel:+917966190201"
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-rose-700 shadow-md transition hover:bg-rose-50"
              >
                <Phone className="h-4 w-4" />
                +91 79 6619 0201
              </a>
              <Link
                href="/book"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/40 bg-white/15 px-5 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/25"
              >
                Book OPD Now
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Real-World Hospital Footer */}
      <footer className="border-t border-white/10 bg-[#0A0E17]/95">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-violet-500 text-white">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-white">CarePlus Connect</p>
              <p className="text-xs text-slate-400">
                © 2026 CarePlus Connect · Zydus Hospitals, Ahmedabad
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-slate-400">
            <Link href="/login?role=patient" className="transition hover:text-cyan-300">
              Patient Portal
            </Link>
            <Link href="/login?role=doctor" className="transition hover:text-sky-300">
              Doctor Portal
            </Link>
            <Link href="/login?role=admin" className="transition hover:text-violet-300">
              Staff Admin
            </Link>
          </div>
        </div>
      </footer>

      {/* SPECIALTY DETAIL MODAL */}
      {activeSpecialty && (
        <div
          onClick={() => setActiveSpecialty(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-3d animate-scale-in max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${activeSpecialty.color} text-white shadow-md`}
                >
                  <activeSpecialty.icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    Department Overview
                  </p>
                  <h3 className="text-2xl font-extrabold text-white">
                    {activeSpecialty.name}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setActiveSpecialty(null)}
                aria-label="Close modal"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              {activeSpecialty.overview}
            </p>

            <div className="mt-4 grid gap-2.5 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2 rounded-xl bg-[#141920] px-3.5 py-2.5 text-slate-200">
                <MapPin className="h-4 w-4 shrink-0 text-cyan-300" />
                <span>{activeSpecialty.wing}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[#141920] px-3.5 py-2.5 text-slate-200">
                <Clock className="h-4 w-4 shrink-0 text-emerald-300" />
                <span>{activeSpecialty.timings}</span>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#141920] p-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-amber-300">
                  Conditions Treated
                </p>
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {activeSpecialty.conditions.map((c) => (
                    <li key={c} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl bg-[#141920] p-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-300">
                  Diagnostics & Services
                </p>
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {activeSpecialty.services.map((s) => (
                    <li key={s} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-[#141920] p-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-sky-300">
                Specialist Doctors in {activeSpecialty.name}
              </p>
              <div className="flex flex-wrap gap-2">
                {activeSpecialty.doctors.map((d) => (
                  <span
                    key={d}
                    className="rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-200"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                onClick={() => setActiveSpecialty(null)}
                className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/5"
              >
                Close
              </button>
              <Link
                href={`/book?dept=${encodeURIComponent(activeSpecialty.name)}`}
                className="btn-press glow-teal inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-5 py-2.5 text-xs font-bold text-white hover:brightness-110"
              >
                <CalendarCheck className="h-4 w-4" />
                Book {activeSpecialty.name} Appointment
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* SERVICE / EXPERIENCE DETAIL MODAL */}
      {activeService && (
        <div
          onClick={() => setActiveService(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-3d animate-scale-in max-h-[88vh] w-full max-w-2xl overflow-hidden overflow-y-auto rounded-3xl"
          >
            <div className="relative h-48 w-full">
              <img
                src={activeService.image}
                alt={activeService.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
              <button
                onClick={() => setActiveService(null)}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-xl bg-black/50 p-2 text-white backdrop-blur-sm hover:bg-black/75"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="absolute bottom-4 left-6 right-6">
                <h3 className="text-2xl font-extrabold text-white">
                  {activeService.title}
                </h3>
              </div>
            </div>

            <div className="space-y-5 p-6 sm:p-7">
              <p className="text-sm leading-relaxed text-slate-300">
                {activeService.overview}
              </p>

              <div className="rounded-2xl bg-[#141920] p-4">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-emerald-300">
                  What You Get
                </p>
                <ul className="space-y-2 text-sm text-slate-200">
                  {activeService.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl bg-[#141920] p-4">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-cyan-300">
                  How It Works
                </p>
                <ol className="space-y-2 text-sm text-slate-200">
                  {activeService.steps.map((s, i) => (
                    <li key={s} className="flex items-start gap-3">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-[11px] font-bold text-white">
                        {i + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                <button
                  onClick={() => setActiveService(null)}
                  className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/5"
                >
                  Close
                </button>
                <Link
                  href={activeService.ctaHref}
                  className={`btn-press inline-flex items-center gap-2 rounded-xl bg-gradient-to-r ${activeService.accent} px-5 py-2.5 text-xs font-bold text-white hover:brightness-110`}
                >
                  {activeService.ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
