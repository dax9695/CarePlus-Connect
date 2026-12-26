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
import { LanguageSelector } from "@/components/LanguageSelector";
import { RoleSwitcher } from "@/components/RoleSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";

interface SpecialtyInfo {
  name: string;
  desc: string;
  icon: typeof HeartPulse;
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
    wing: "OPD Block A · 2nd Floor (Rooms 201–208)",
    timings: "Mon – Sat · 9:00 AM to 6:00 PM (24×7 Emergency Cath Lab)",
    overview:
      "Comprehensive heart evaluation from routine blood pressure checks and preventive cardiac screening to advanced echocardiography and rhythm management.",
    conditions: [
      "Hypertension & Chest Pain",
      "Arrhythmias & Palpitations",
      "Coronary Artery Disease",
      "Preventive Heart Risk",
    ],
    services: [
      "12-Lead Digital ECG",
      "2D Echo & Color Doppler",
      "Treadmill Stress Test (TMT)",
      "Heart Checkup Packages",
    ],
    doctors: [
      "Dr. Sameer Dani (14 min avg)",
      "Dr. Kaushik Parikh (16 min avg)",
      "Dr. Meenakshi Shah (12 min avg)",
    ],
  },
  {
    name: "Neurology",
    desc: "Brain, spine, stroke recovery & headache specialist clinics.",
    icon: Brain,
    wing: "OPD Block A · 3rd Floor (Rooms 301–308)",
    timings: "Mon – Sat · 9:30 AM to 5:30 PM",
    overview:
      "Dedicated neurological care combining clinical evaluation, neuro-diagnostics, stroke rehabilitation, and long-term migraine and nerve care.",
    conditions: [
      "Migraine & Chronic Headaches",
      "Stroke Follow-up & Recovery",
      "Epilepsy & Seizure Care",
      "Vertigo & Nerve Pain",
    ],
    services: [
      "Neuro-Clinical Evaluation",
      "EEG & Nerve Conduction Review",
      "Memory & Balance Clinic",
      "Neuro-Rehabilitation Planning",
    ],
    doctors: [
      "Dr. Arvind Vyas (15 min avg)",
      "Dr. Neha Desai (14 min avg)",
      "Dr. Pranav Joshi (13 min avg)",
    ],
  },
  {
    name: "Gastroenterology",
    desc: "Digestive health, liver wellness & endoscopic diagnostics.",
    icon: Stethoscope,
    wing: "OPD Block A · 1st Floor (Rooms 104–108)",
    timings: "Mon – Sat · 9:00 AM to 5:00 PM",
    overview:
      "Evidence-based care for stomach, liver, gallbladder, and metabolic digestive conditions with clear dietary and lifestyle guidance.",
    conditions: [
      "Acidity, GERD & Ulcers",
      "Fatty Liver & Hepatitis",
      "IBS & Digestive Discomfort",
      "Gallbladder & Pancreas Care",
    ],
    services: [
      "Liver Profile & Ultrasound Review",
      "Diagnostic Endoscopy Counseling",
      "Personalized Nutrition Guidance",
      "Preventive Colon Screening",
    ],
    doctors: [
      "Dr. Rajesh Bhatt (11 min avg)",
      "Dr. Kinjal Mehta (12 min avg)",
      "Dr. Sanjay Trivedi (13 min avg)",
    ],
  },
  {
    name: "Orthopedics",
    desc: "Joint replacement, sports injury & spine rehabilitation.",
    icon: Bone,
    wing: "OPD Block A · 1st Floor (Rooms 110–114)",
    timings: "Mon – Sat · 9:00 AM to 6:00 PM",
    overview:
      "Restoring pain-free movement for knees, hips, shoulders, and spine through conservative therapy, physiotherapy, and minimally invasive care.",
    conditions: [
      "Knee & Joint Arthritis",
      "Back, Neck & Sciatica Pain",
      "Sports Ligament Injuries",
      "Bone Density & Osteoporosis",
    ],
    services: [
      "Dexa Bone Scan Screening",
      "X-Ray & MRI Review",
      "Joint Mobility Assessment",
      "Physiotherapy Follow-Up Plans",
    ],
    doctors: [
      "Dr. Vikram Patel (12 min avg)",
      "Dr. Hardik Solanki (10 min avg)",
      "Dr. Anjali Dave (11 min avg)",
    ],
  },
  {
    name: "Oncology",
    desc: "Dedicated Cancer Wing with compassionate multidisciplinary care.",
    icon: Ribbon,
    wing: "Zydus Cancer Hospital Wing (Floors 1–2 via AC Skybridge)",
    timings: "Mon – Sat · 9:00 AM to 5:30 PM",
    overview:
      "Whole-person cancer screening, diagnosis, medical and surgical oncology consultations, and calm day-care support connected via level skybridge.",
    conditions: [
      "Preventive Cancer Screening",
      "Second-Opinion Tumor Board",
      "Follow-up & Remission Care",
      "Supportive Pain & Nutrition Care",
    ],
    services: [
      "Dedicated Oncology OPD",
      "Day-Care Infusion Lounge",
      "Patient Counseling Desk",
      "Integrated Lab & Imaging Review",
    ],
    doctors: [
      "Dr. Devendra Pandya (18 min avg)",
      "Dr. Aditi Kulkarni (20 min avg)",
      "Dr. Rohan Choksi (17 min avg)",
    ],
  },
];

const SERVICES: ServiceInfo[] = [
  {
    title: "Live OPD Queue Visibility",
    desc: "Know your exact token position, patients ahead, and estimated call time — with optional alerts 15 minutes before your turn.",
    image: "/images/portal-patient.jpg",
    icon: Clock,
    overview:
      "No more crowded corridors or guessing when your name will be called. CarePlus Connect syncs directly with your doctor's live desk in real time.",
    highlights: [
      "Unique digital token generated instantly when booking",
      "Real-time wait-time estimate powered by live queue + ML model",
      "15-minute SMS / WhatsApp reminder opt-in inside your portal",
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
    desc: "Doctors review allergies, past visits, and lab results in one calm workspace and issue clear digital prescriptions.",
    image: "/images/portal-doctor.jpg",
    icon: FileText,
    overview:
      "Our dedicated Doctor Cockpit puts safe queue management, complete patient history, allergy alerts, and digital e-prescriptions in a single fast workspace.",
    highlights: [
      "Transaction-safe 'Call Next Patient' prevents duplicate calls",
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
    desc: "Understand every biomarker calmly in English, ગુજરાતી, or हिंदी with clear next steps and specialist questions.",
    image: "/images/portal-admin.jpg",
    icon: Languages,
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
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Minimal Enterprise Clinical Header */}
      <header
        className="sticky top-0 z-40 border-b border-line backdrop-blur-md"
        style={{ backgroundColor: "var(--header-bg)" }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-fg">
              <Activity className="h-4 w-4" strokeWidth={2.25} />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-ink sm:text-[15px]">
                CarePlus <span className="text-accent">Connect</span>
              </p>
              <p className="text-[11px] text-ink-muted">
                Zydus Hospitals · Ahmedabad
              </p>
            </div>
          </Link>

          <div className="hidden md:flex">
            <RoleSwitcher
              active="patient"
              patientHref="/login?role=patient"
              adminHref="/login?role=admin"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex">
              <LanguageSelector />
            </div>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Calm Split Hero Section */}
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12">
          <div className="animate-fade-up space-y-6 lg:col-span-6">
            <span className="pill-ok inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold">
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              24×7 Emergency &amp; Live OPD Queue
            </span>

            <h1 className="text-3xl font-bold leading-[1.15] tracking-tight text-ink sm:text-[44px]">
              Compassionate care, structured around your time.
            </h1>

            <p className="max-w-lg text-[15px] leading-relaxed text-ink-muted">
              Book OPD specialists online, monitor your live token position from home, and read plain-language lab summaries in English, ગુજરાતી, or हिंदी.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/book"
                className="btn-press inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover"
              >
                <CalendarCheck className="h-4 w-4" />
                Book Appointment
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login?role=patient"
                className="btn-press inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface px-5 py-3 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
              >
                Sign In to Portal
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-6 border-t border-line pt-6">
              <div>
                <p className="font-clinical-mono text-2xl font-semibold text-ink">
                  15+
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">Specialists</p>
              </div>
              <div>
                <p className="font-clinical-mono text-2xl font-semibold text-ink">
                  24×7
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">Emergency &amp; Lab</p>
              </div>
              <div>
                <p className="font-clinical-mono text-2xl font-semibold text-accent">
                  3 Lang
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">EN · ગુ · हि AI</p>
              </div>
            </div>
          </div>

          <div className="relative animate-fade-up lg:col-span-6">
            <div className="clinical-card overflow-hidden p-2">
              <img
                src="/images/hospital-hero.jpg"
                alt="Modern sunlit atrium of CarePlus Connect Hospital"
                decoding="async"
                className="h-72 w-full rounded-lg object-cover sm:h-[390px]"
              />
            </div>

            <div className="clinical-card mt-3 flex items-center justify-between gap-4 p-4 sm:absolute sm:-bottom-5 sm:left-6 sm:mt-0 sm:w-80">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-fg">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-ink">OPD Open Now</p>
                  <p className="text-[11px] text-ink-muted">
                    Real-time token sync active
                  </p>
                </div>
              </div>
              <span className="pill-ok rounded-full px-2.5 py-0.5 font-clinical-mono text-[11px] font-semibold">
                LIVE
              </span>
            </div>
          </div>
        </section>

        {/* Specialties Section */}
        <section id="specialties" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                Centers of Excellence
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
                Medical Specialties
              </h2>
            </div>
            <p className="max-w-md text-xs text-ink-muted sm:text-sm">
              Select a department to review conditions treated, diagnostic facilities, timings, and specialist physicians.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {SPECIALTIES.map((sp) => {
              const Icon = sp.icon;
              return (
                <button
                  type="button"
                  key={sp.name}
                  onClick={() => setActiveSpecialty(sp)}
                  className="clinical-card-interactive group flex flex-col justify-between p-6 text-left"
                >
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-fg transition-colors duration-150 group-hover:bg-accent group-hover:text-accent-fg">
                      <Icon className="h-5 w-5" strokeWidth={1.8} />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-ink">
                      {sp.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                      {sp.desc}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-accent">
                    Details
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Patient-Centered Features Showcase */}
        <section id="services" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                Outpatient Experience
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
                Built for calm, transparent visits
              </h2>
            </div>
            <p className="max-w-md text-xs text-ink-muted sm:text-sm">
              Inspect how each CarePlus workflow connects patients, doctors, and diagnostics.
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
                  className="clinical-card-interactive group flex flex-col overflow-hidden text-left"
                >
                  <div className="relative h-44 w-full overflow-hidden border-b border-line bg-subtle">
                    <img
                      src={svc.image}
                      alt={svc.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-fg">
                        <Icon className="h-4 w-4" strokeWidth={1.8} />
                      </div>
                      <h3 className="text-base font-semibold text-ink">
                        {svc.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                        {svc.desc}
                      </p>
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                      How it works
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3-Step Workflow */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="clinical-card p-6 sm:p-10">
            <div className="mb-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                Patient Journey
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
                How CarePlus Connect works
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {STEPS.map((st) => {
                const Icon = st.icon;
                return (
                  <div
                    key={st.num}
                    className="rounded-xl border border-line bg-subtle p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-clinical-mono text-xl font-semibold text-accent">
                        {st.num}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted">
                        <Icon className="h-4 w-4" strokeWidth={1.8} />
                      </div>
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-ink">
                      {st.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                      {st.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Restrained Emergency & Campus Helpline Banner */}
        <section id="contact" className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
          <div className="clinical-card flex flex-col items-start justify-between gap-6 border-l-4 border-l-accent p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="space-y-1.5">
              <span className="pill-err inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                24×7 Emergency Helpline
              </span>
              <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
                Need urgent care or campus directions?
              </h2>
              <p className="flex items-center gap-1.5 text-sm text-ink-muted">
                <MapPin className="h-4 w-4 shrink-0 text-accent" />
                S.G. Highway Main Campus &amp; Cancer Hospital Wing, Ahmedabad
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href="tel:+917966190201"
                className="btn-press inline-flex items-center gap-2 rounded-lg border border-line-strong bg-subtle px-5 py-2.5 font-clinical-mono text-sm font-semibold text-ink transition-colors duration-150 hover:bg-surface-hover"
              >
                <Phone className="h-4 w-4 text-accent" />
                +91 79 6619 0201
              </a>
              <Link
                href="/book"
                className="btn-press inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover"
              >
                Book OPD Visit
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-fg">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-ink">CarePlus Connect</p>
              <p className="text-xs text-ink-muted">
                © 2026 Zydus Hospitals, Ahmedabad
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-ink-muted">
            <Link
              href="/login?role=patient"
              className="transition-colors duration-150 hover:text-ink"
            >
              Patient Portal
            </Link>
            <Link
              href="/login?role=doctor"
              className="transition-colors duration-150 hover:text-ink"
            >
              Doctor Portal
            </Link>
            <Link
              href="/login?role=admin"
              className="transition-colors duration-150 hover:text-ink"
            >
              Admin &amp; DB View
            </Link>
          </div>
        </div>
      </footer>

      {/* Specialty Detail Modal */}
      {activeSpecialty && (
        <div
          onClick={() => setActiveSpecialty(null)}
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="clinical-card animate-scale-in max-h-[88vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-fg">
                  <activeSpecialty.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                    Department Overview
                  </p>
                  <h3 className="text-xl font-bold text-ink">
                    {activeSpecialty.name}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setActiveSpecialty(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-ink-muted">
              {activeSpecialty.overview}
            </p>

            <div className="mt-5 grid gap-3 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2.5 rounded-lg border border-line bg-subtle px-3.5 py-3 text-ink">
                <MapPin className="h-4 w-4 shrink-0 text-accent" />
                <span>{activeSpecialty.wing}</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-lg border border-line bg-subtle px-3.5 py-3 text-ink">
                <Clock className="h-4 w-4 shrink-0 text-accent" />
                <span>{activeSpecialty.timings}</span>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-subtle p-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-ink">
                  Conditions Treated
                </p>
                <ul className="space-y-2 text-xs text-ink-muted">
                  {activeSpecialty.conditions.map((c) => (
                    <li key={c} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-line bg-subtle p-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-ink">
                  Diagnostics &amp; Services
                </p>
                <ul className="space-y-2 text-xs text-ink-muted">
                  {activeSpecialty.services.map((s) => (
                    <li key={s} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-line bg-subtle p-4">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-ink">
                Specialist Doctors
              </p>
              <div className="flex flex-wrap gap-2">
                {activeSpecialty.doctors.map((d) => (
                  <span
                    key={d}
                    className="pill-info rounded-full px-3 py-1 text-xs font-medium"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-5">
              <button
                onClick={() => setActiveSpecialty(null)}
                className="btn-press rounded-lg border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
              >
                Close
              </button>
              <Link
                href={`/book?dept=${encodeURIComponent(activeSpecialty.name)}`}
                className="btn-press inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2 text-xs font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover"
              >
                <CalendarCheck className="h-4 w-4" />
                Book {activeSpecialty.name}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Service Detail Modal */}
      {activeService && (
        <div
          onClick={() => setActiveService(null)}
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="clinical-card animate-scale-in max-h-[88vh] w-full max-w-2xl overflow-hidden overflow-y-auto"
          >
            <div className="relative h-44 w-full border-b border-line bg-subtle">
              <img
                src={activeService.image}
                alt={activeService.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
              <button
                onClick={() => setActiveService(null)}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-lg bg-black/45 p-2 text-white backdrop-blur-sm transition-colors hover:bg-black/65"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="absolute bottom-4 left-6 right-6">
                <h3 className="text-xl font-bold text-white">
                  {activeService.title}
                </h3>
              </div>
            </div>

            <div className="space-y-5 p-6">
              <p className="text-sm leading-relaxed text-ink-muted">
                {activeService.overview}
              </p>

              <div className="rounded-xl border border-line bg-subtle p-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-ink">
                  What You Get
                </p>
                <ul className="space-y-2 text-sm text-ink-muted">
                  {activeService.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-line bg-subtle p-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-ink">
                  How It Works
                </p>
                <ol className="space-y-2.5 text-sm text-ink-muted">
                  {activeService.steps.map((s, i) => (
                    <li key={s} className="flex items-start gap-3">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent font-clinical-mono text-[11px] font-semibold text-accent-fg">
                        {i + 1}
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
                <button
                  onClick={() => setActiveService(null)}
                  className="btn-press rounded-lg border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle"
                >
                  Close
                </button>
                <Link
                  href={activeService.ctaHref}
                  className="btn-press inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2 text-xs font-semibold text-accent-fg transition-colors duration-150 hover:bg-accent-hover"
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
