"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bone,
  Brain,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  HeartPulse,
  MapPin,
  Menu,
  Phone,
  Ribbon,
  ShieldCheck,
  Stethoscope,
  User,
  X,
} from "lucide-react";
import { useAppPreferences } from "@/components/AppPreferences";
import { CarePlusLogo } from "@/components/CarePlusLogo";
import { LanguageSelector } from "@/components/LanguageSelector";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  Button,
  buttonClasses,
  Dialog,
  DialogCloseButton,
  StatusBadge,
} from "@/components/ui";

type SpecialtyKey = "cardiac" | "neuro" | "gastro" | "ortho" | "onco";

interface SpecialtyInfo {
  key: SpecialtyKey;
  name: string;
  icon: typeof HeartPulse;
  tileClass: string;
  wing: string;
  timings: string;
  overview: string;
  conditions: string[];
  services: string[];
  doctors: string[];
}

const SPECIALTIES: SpecialtyInfo[] = [
  {
    key: "cardiac",
    name: "Cardiac Sciences",
    icon: HeartPulse,
    tileClass: "tile-cardiac",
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
    key: "neuro",
    name: "Neurology",
    icon: Brain,
    tileClass: "tile-neuro",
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
    key: "gastro",
    name: "Gastroenterology",
    icon: Stethoscope,
    tileClass: "tile-gastro",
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
    key: "ortho",
    name: "Orthopedics",
    icon: Bone,
    tileClass: "tile-ortho",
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
    key: "onco",
    name: "Oncology",
    icon: Ribbon,
    tileClass: "tile-onco",
    wing: "CarePlus Oncology Wing (Floors 1–2 via AC Skybridge)",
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

const JOURNEY_STEPS = [
  {
    num: "01",
    title: "Choose your slot",
    desc: "Pick a department, specialist, and time. You'll receive an OPD token after booking.",
  },
  {
    num: "02",
    title: "Know when to arrive",
    desc: "Follow your live token position and estimated wait time from the patient portal.",
  },
  {
    num: "03",
    title: "Keep your records close",
    desc: "Find prescriptions and plain-language lab summaries in English, Gujarati, or Hindi.",
  },
];

export default function HomePage() {
  const { lang, t } = useAppPreferences();
  const [activeSpecialty, setActiveSpecialty] = useState<SpecialtyInfo | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isEn = lang === "en";

  const quickActions = [
    {
      href: "/book",
      icon: Calendar,
      title: isEn ? "Book an OPD visit" : t.home.bookAppointment,
      desc: isEn
        ? "Find a specialist and choose a slot"
        : t.home.specialtiesSubtitle,
    },
    {
      href: "/login?role=patient",
      icon: Clock,
      title: isEn ? "Track my queue" : t.services.queue.title,
      desc: isEn
        ? "Sign in to check your token and wait time"
        : t.home.tokenSync,
    },
    {
      href: "/login?role=patient",
      icon: FileText,
      title: isEn ? "View lab reports" : t.services.labs.title,
      desc: isEn
        ? "Sign in to read your results"
        : t.home.statLanguages,
    },
  ];

  const stepsToRender = isEn ? JOURNEY_STEPS : t.steps;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Top Emergency Utility Strip — Exact Deep Forest Bar */}
      <div className="bg-[#153E35] text-white dark:bg-[#0B1411]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 text-[11px] font-medium sm:px-6 sm:text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <span className="live-dot h-2 w-2 shrink-0 rounded-full bg-[#CBE89B]" aria-hidden="true" />
            <span className="truncate">{isEn ? "24/7 emergency care" : t.home.badge}</span>
          </div>
          <a
            href="tel:+917900001000"
            className="inline-flex shrink-0 items-center gap-1.5 font-clinical-mono text-white/95 transition-opacity hover:opacity-80"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>+91 79 0000 1000</span>
          </a>
        </div>
      </div>

      {/* Clean Minimal Editorial Header */}
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2.5 px-3.5 py-3 sm:gap-4 sm:px-6 sm:py-3.5">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <CarePlusLogo size="md" variant="brand" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[14px] font-bold tracking-tight text-ink sm:text-[15px]">
                CarePlus <span className="text-accent-hover">Connect</span>
              </p>
              <p className="truncate text-[11px] font-medium text-ink-muted sm:text-xs">
                {t.brand.location}
              </p>
            </div>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-semibold text-ink lg:flex"
          >
            <a href="#specialties" className="transition-colors hover:text-accent-hover">
              {isEn ? "Specialties" : t.home.specialtiesTitle}
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-accent-hover">
              {isEn ? "Your visit" : t.home.stepsTag}
            </a>
            <a href="#about" className="transition-colors hover:text-accent-hover">
              {lang === "gu" ? "અમારા વિશે" : lang === "hi" ? "हमारे बारे में" : "About us"}
            </a>
            <a href="#contact" className="transition-colors hover:text-accent-hover">
              {isEn ? "Contact" : t.home.emergencyTag}
            </a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <LanguageSelector compact />
              <ThemeToggle />
            </div>

            <Link
              href="/login?role=patient"
              className="hidden items-center gap-1 text-sm font-semibold text-ink transition-colors hover:text-accent-hover md:inline-flex"
            >
              <span>{isEn ? "Patient portal" : t.nav.patientPortal}</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              href="/book"
              className={buttonClasses("primary", "md", "hidden sm:inline-flex")}
            >
              <span>{isEn ? "Book a visit" : t.nav.bookVisit}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="btn-secondary h-10 min-h-0 w-10 p-0 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="animate-fade-in border-t border-line bg-surface px-4 py-4 lg:hidden">
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2 text-center text-xs font-semibold sm:text-sm">
                <a
                  href="#specialties"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[40px] items-center justify-center truncate rounded-lg border border-line bg-subtle px-2 text-ink"
                >
                  {isEn ? "Specialties" : t.home.explore}
                </a>
                <a
                  href="#how-it-works"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[40px] items-center justify-center truncate rounded-lg border border-line bg-subtle px-2 text-ink"
                >
                  {isEn ? "Your visit" : t.home.stepsTag}
                </a>
                <a
                  href="#about"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[40px] items-center justify-center truncate rounded-lg border border-line bg-subtle px-2 text-ink"
                >
                  {lang === "gu" ? "અમારા વિશે" : lang === "hi" ? "हमारे बारे में" : "About us"}
                </a>
                <a
                  href="#contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[40px] items-center justify-center truncate rounded-lg border border-line bg-subtle px-2 text-ink"
                >
                  {isEn ? "Contact" : "Contact"}
                </a>
              </div>
              <div className="flex items-center justify-between gap-2 sm:hidden">
                <LanguageSelector compact />
                <ThemeToggle />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/book"
                  onClick={() => setMobileMenuOpen(false)}
                  className={buttonClasses("primary", "sm")}
                >
                  {isEn ? "Book a visit" : t.nav.bookVisit}
                </Link>
                <Link
                  href="/login?role=patient"
                  onClick={() => setMobileMenuOpen(false)}
                  className={buttonClasses("secondary", "sm")}
                >
                  {isEn ? "Patient portal" : t.nav.patientPortal}
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Full-Bleed Sunlit Pale Mint Hero */}
        <section className="hero-canvas hero-grid relative overflow-x-clip pb-14 pt-7 sm:pb-24 sm:pt-14 lg:pb-28 lg:pt-16">
          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-8 sm:gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="animate-fade-up space-y-5 sm:space-y-6 lg:col-span-6">
                <span className="inline-flex items-center gap-2 rounded-full border border-hero-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-accent shadow-sm">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-accent-hover" aria-hidden="true" />
                  <span>CarePlus Hospital, Ahmedabad</span>
                </span>

                <h1 className="font-display text-[38px] font-semibold leading-[1.03] tracking-[-0.025em] text-hero-fg min-[380px]:text-[44px] sm:text-[60px] lg:text-[68px]">
                  <span className="block">{t.home.heroTitleStart}</span>
                  <span className="block italic text-hero-accent">
                    {t.home.heroTitleHighlight}
                  </span>
                </h1>

                <p className="max-w-md text-[15px] leading-[1.6] text-hero-muted sm:text-[17px]">
                  {isEn
                    ? "Book an OPD visit, check your place in the queue, and find your lab results in one place."
                    : t.home.heroSubtitle}
                </p>

                <div className="flex flex-col items-stretch gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
                  <Link
                    href="/book"
                    className={buttonClasses("primary", "lg", "w-full px-6 py-3.5 sm:w-auto")}
                  >
                    <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{isEn ? "Book an appointment" : t.home.bookAppointment}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSignInOpen(true)}
                    className="btn-secondary min-h-[48px] w-full border-hero-border bg-surface px-6 py-3 text-sm font-semibold text-hero-fg shadow-sm hover:-translate-y-px hover:border-accent hover:bg-subtle sm:w-auto"
                  >
                    <User className="h-4 w-4 shrink-0 text-accent-hover" aria-hidden="true" />
                    <span>{t.nav.signIn}</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  </button>
                </div>

                <a
                  href="#how-it-works"
                  className="group inline-flex min-h-[36px] items-center gap-1.5 text-sm font-semibold text-hero-fg/85 transition-colors hover:text-hero-accent"
                >
                  <span>{isEn ? "How it works" : t.home.howItWorks}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                </a>
              </div>

              <div className="animate-fade-up stagger-1 relative lg:col-span-6">
                {/* Soft sunlit mint ambient glow behind clinician frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-6 rounded-full opacity-80"
                  style={{
                    background:
                      "radial-gradient(circle, rgba(203,232,155,0.28) 0%, rgba(41,98,81,0.08) 45%, transparent 72%)",
                  }}
                />
                {/* Architectural double offset line frames */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-3 -top-3 hidden h-52 w-64 rounded-tr-[120px] border-r border-t border-accent-hover/35 sm:block"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-3 -left-3 hidden h-28 w-36 rounded-bl-[44px] border-b border-l border-accent-hover/25 sm:block"
                />
                <div className="relative overflow-hidden rounded-3xl rounded-tr-[68px] border border-hero-border bg-surface shadow-[0_26px_60px_-24px_rgba(21,62,53,0.34)] sm:rounded-tr-[116px]">
                  <img
                    src="/images/portal-doctor.jpg"
                    alt="CarePlus Hospital doctor reviewing outpatient schedule on a tablet"
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    className="h-64 w-full object-cover object-top min-[420px]:h-72 sm:h-[400px] lg:h-[420px]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#153E35]/18 to-transparent"
                  />
                </div>

                {/* Floating Frosted Live OPD Queue Card */}
                <Link
                  href="/login?role=patient"
                  className="clinical-card group mt-3 flex items-center justify-between gap-3.5 rounded-2xl border-line-strong bg-surface p-4 shadow-[0_20px_44px_-18px_rgba(18,48,38,0.34)] transition-all duration-200 hover:-translate-y-1 hover:border-accent sm:absolute sm:-bottom-6 sm:left-4 sm:mt-0 sm:w-[320px]"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-band text-accent">
                      <Clock className="h-5 w-5" aria-hidden="true" />
                      <span
                        aria-hidden="true"
                        className="live-dot absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-[#2A8A62]"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink">
                        {isEn ? "Live OPD queue" : t.home.opdOpen}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {isEn ? "Check your token before you leave" : t.home.tokenSync}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Overlapping 3-Column Quick Actions Card */}
        <section
          aria-label="Quick patient actions"
          className="relative z-10 mx-auto -mt-8 max-w-6xl px-4 sm:-mt-12 sm:px-6"
        >
          <div className="clinical-card grid divide-y divide-line overflow-hidden rounded-2xl bg-surface shadow-[0_14px_34px_-22px_rgba(21,62,53,0.22)] md:grid-cols-3 md:divide-x md:divide-y-0">
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  href={item.href}
                  className="group flex items-center justify-between gap-4 p-5 transition-colors duration-150 hover:bg-subtle sm:p-6"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-band text-accent">
                      <Icon className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink">{item.title}</p>
                      <p className="mt-0.5 text-xs leading-snug text-ink-muted">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-ink-muted transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-accent-fg">
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Medical Specialties — Clean 3-Column Editorial Grid */}
        <section id="specialties" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
          <div className="mb-8 flex flex-col justify-between gap-3 md:mb-10 md:flex-row md:items-end">
            <div>
              <p className="flex items-center gap-3 text-xs font-semibold tracking-wide text-accent-hover">
                <span className="h-px w-6 bg-accent-hover" aria-hidden="true" />
                {isEn ? "Medical specialties" : t.home.specialtiesTag}
              </p>
              <h2 className="font-display mt-2.5 text-[30px] font-semibold leading-[1.1] tracking-tight text-ink sm:mt-3 sm:text-[46px]">
                {isEn ? "Find the right care." : t.home.specialtiesTitle}
              </h2>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-ink-muted">
              {isEn
                ? "Explore our specialist departments to find the right team for your visit."
                : t.home.specialtiesSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {SPECIALTIES.map((sp) => {
              const Icon = sp.icon;
              const loc = t.specialties[sp.key];
              return (
                <button
                  key={sp.key}
                  type="button"
                  onClick={() => setActiveSpecialty(sp)}
                  className="clinical-card-interactive group flex min-h-[140px] flex-col justify-between rounded-2xl p-5 text-left sm:min-h-[172px] sm:p-6"
                >
                  <div>
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${sp.tileClass}`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                    </div>
                    <p className="mt-4 hidden text-sm leading-relaxed text-ink-muted sm:block">
                      {loc.desc}
                    </p>
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-2 sm:mt-6">
                    <span className="text-base font-bold tracking-tight text-ink">
                      {loc.name}
                    </span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-ink-muted transition-all duration-150 group-hover:border-accent group-hover:bg-accent group-hover:text-accent-fg">
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              );
            })}

            {/* Balanced 6th Editorial Card (Completes symmetrical 3x2 grid) */}
            <Link
              href="/book"
              className="group flex min-h-[140px] flex-col justify-between rounded-2xl border border-hero-border bg-band p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-accent hover:shadow-[0_18px_34px_-18px_rgba(18,48,38,0.24)] sm:min-h-[172px] sm:p-6"
            >
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-fg shadow-sm">
                  <CalendarCheck className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                </div>
                <p className="mt-4 hidden text-sm leading-relaxed text-hero-muted sm:block">
                  {isEn
                    ? "Not sure which department fits? Pick a convenient slot and our desk will guide you."
                    : t.home.specialtiesSubtitle}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between gap-2 sm:mt-6">
                <span className="text-base font-bold tracking-tight text-hero-fg">
                  {isEn ? "Book a general OPD visit" : t.home.bookOpdVisit}
                </span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg transition-transform duration-150 group-hover:translate-x-0.5">
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          </div>
        </section>

        {/* Full-Bleed Deep Forest Band — Your Outpatient Visit */}
        <section id="how-it-works" className="forest-canvas hero-grid overflow-hidden py-14 text-white sm:py-24">
          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <p className="flex items-center gap-3 text-xs font-semibold tracking-wide text-[#CBE89B]">
                  <span className="h-px w-6 bg-[#CBE89B]" aria-hidden="true" />
                  {isEn ? "Your outpatient visit" : t.home.stepsTag}
                </p>
                <h2 className="font-display mt-3 text-[32px] font-semibold leading-[1.06] tracking-[-0.02em] text-white sm:text-[48px]">
                  {isEn ? "From booking to follow-up." : t.home.stepsTitle}
                </h2>
              </div>
              <Link
                href="/book"
                className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-full bg-[#CBE89B] px-6 py-2.5 text-sm font-bold text-[#153E35] shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#D8F0AF]"
              >
                <span>{isEn ? "Book a visit" : t.nav.bookVisit}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid gap-5 sm:mt-14 md:grid-cols-3 md:gap-6">
              {stepsToRender.map((st, idx) => {
                const StepIcon = idx === 0 ? Calendar : idx === 1 ? Clock : FileText;
                return (
                  <div
                    key={st.num}
                    className="group rounded-2xl border border-white/12 bg-white/[0.045] p-6 backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CBE89B]/45 hover:bg-white/[0.08] sm:p-7"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge-lime inline-flex items-center justify-center rounded-full px-3 py-1 font-clinical-mono text-xs font-semibold">
                        {st.num}
                      </span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/[0.07] text-[#CBE89B] transition-transform duration-200 group-hover:scale-105">
                        <StepIcon className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-bold tracking-tight text-white">
                      {st.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#D0E2DA]">
                      {st.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* About Us Section */}
        <section id="about" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="clinical-card grid items-center gap-8 overflow-hidden rounded-3xl p-6 sm:p-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-5 lg:col-span-6">
              <p className="flex items-center gap-3 text-xs font-semibold tracking-wide text-accent-hover">
                <span className="h-px w-6 bg-accent-hover" aria-hidden="true" />
                {lang === "gu" ? "અમારા વિશે" : lang === "hi" ? "हमारे बारे में" : "About us"}
              </p>

              <h2 className="font-display text-[28px] font-bold leading-[1.12] tracking-tight text-ink sm:text-[38px]">
                {lang === "gu"
                  ? "તમારા સમય અને આરામનું સન્માન કરતી સારવાર."
                  : lang === "hi"
                  ? "आपके समय और सुविधा का सम्मान करने वाली देखभाल."
                  : "Healthcare designed around calm, clear visits."}
              </h2>

              <p className="text-[15px] leading-relaxed text-ink-muted">
                {lang === "gu"
                  ? "CarePlus Hospital, અમદાવાદમાં અમે માનીએ છીએ કે હોસ્પિટલની મુલાકાત તણાવપૂર્ણ ન હોવી જોઈએ. CarePlus Connect દર્દીઓ, ડૉક્ટરો અને ટેસ્ટ રૂમને એક જ સરળ પ્લેટફોર્મ પર જોડે છે."
                  : lang === "hi"
                  ? "CarePlus Hospital, अहमदाबाद में हमारा मानना है कि अस्पताल आना तनावपूर्ण नहीं होना चाहिए। CarePlus Connect मरीज़ों, डॉक्टरों और टेस्ट रूम को एक आसान प्लेटफ़ॉर्म पर जोड़ता है।"
                  : "At CarePlus Hospital, Ahmedabad, we believe a hospital visit should feel clear and predictable — not crowded or confusing. CarePlus Connect brings patients, doctors, and diagnostic rooms together on one calm platform."}
              </p>

              <p className="text-[15px] leading-relaxed text-ink-muted">
                {lang === "gu"
                  ? "ઓનલાઇન એપોઇન્ટમેન્ટ બુકિંગ અને લાઇવ ટોકન ટ્રેકિંગથી લઈને ગુજરાતી, હિન્દી અને અંગ્રેજીમાં સરળ લેબ રિપોર્ટ માર્ગદર્શિકા સુધી — દરેક પગલું સરળ બનાવ્યું છે."
                  : lang === "hi"
                  ? "ऑनलाइन अपॉइंटमेंट बुकिंग और लाइव टोकन ट्रैकिंग से लेकर हिंदी, गुजराती और अंग्रेज़ी में आसान लैब रिपोर्ट गाइड तक — हर कदम सरल बनाया गया है।"
                  : "From online slot booking and live queue visibility to test-room routing and plain-language lab report guides in English, Gujarati, and Hindi, every detail is built to reduce waiting and confusion."}
              </p>

              <div className="grid gap-3 pt-1 sm:grid-cols-3">
                {[
                  {
                    title: lang === "gu" ? "લાઇવ OPD" : lang === "hi" ? "लाइव OPD" : "Live OPD sync",
                    desc: lang === "gu" ? "દર 30 સેકન્ડે અપડેટ" : lang === "hi" ? "हर 30 सेकंड में अपडेट" : "Updated every 30s",
                  },
                  {
                    title: lang === "gu" ? "3 ભાષાઓ" : lang === "hi" ? "3 भाषाएँ" : "3 languages",
                    desc: "EN · ગુજરાતી · हिंदी",
                  },
                  {
                    title: lang === "gu" ? "સુરક્ષિત પોર્ટલ" : lang === "hi" ? "सुरक्षित पोर्टल" : "Role-based access",
                    desc: lang === "gu" ? "દર્દી · ડૉક્ટર · એડમિન" : lang === "hi" ? "मरीज़ · डॉक्टर · एडमिन" : "Patient · Doctor · Admin",
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-xl border border-line bg-subtle p-3.5"
                  >
                    <p className="text-sm font-bold text-ink">{item.title}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">{item.desc}</p>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <Link
                  href="/book"
                  className={buttonClasses("primary", "md")}
                >
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  <span>{isEn ? "Book a visit" : t.nav.bookVisit}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-line bg-subtle shadow-[0_18px_40px_-20px_rgba(18,48,38,0.25)]">
                <img
                  src="/images/hospital-hero.jpg"
                  alt="CarePlus Hospital sunlit lobby and outpatient atrium in Ahmedabad"
                  loading="lazy"
                  decoding="async"
                  className="h-64 w-full object-cover sm:h-[360px] lg:h-[400px]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Quiet Editorial Trust & At-a-Glance Strip */}
        <section aria-label="CarePlus highlights" className="border-b border-line bg-surface">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-y divide-line md:grid-cols-4 md:divide-y-0">
            {[
              {
                num: "15+",
                label: t.home.statSpecialists,
                sub: isEn ? "Across 5 departments" : t.home.specialtiesTag,
              },
              {
                num: "24×7",
                label: isEn ? "Emergency care" : t.home.statEmergency,
                sub: isEn ? "Dedicated desk & helpline" : t.home.emergencyTag,
              },
              {
                num: "3",
                label: isEn ? "Supported languages" : t.home.statLanguages,
                sub: "English · ગુજરાતી · हिंदी",
              },
              {
                num: "Live",
                label: isEn ? "OPD queue updates" : t.home.opdOpen,
                sub: isEn ? "Synced every 30 seconds" : t.home.tokenSync,
              },
            ].map((item) => (
              <div key={item.num} className="px-5 py-7 text-center sm:px-6 sm:py-9">
                <p className="font-display text-[32px] font-semibold leading-none tracking-tight text-accent sm:text-[38px]">
                  {item.num}
                </p>
                <p className="mt-2 text-xs font-bold text-ink sm:text-sm">
                  {item.label}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {item.sub}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Minimal Editorial Footer */}
      <footer id="contact" className="border-t border-line bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <CarePlusLogo size="md" variant="brand" />
              <div className="leading-tight">
                <p className="text-sm font-bold text-ink">
                  CarePlus <span className="text-accent-hover">Connect</span>
                </p>
                <p className="text-xs text-ink-muted">{t.brand.location}</p>
              </div>
            </div>
            <p className="text-xs text-ink-muted">
              {t.home.emergencyAddress}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-ink sm:text-sm">
            <a
              href="tel:+917900001000"
              className="inline-flex items-center gap-1.5 font-clinical-mono text-ink transition-colors hover:text-accent-hover"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              +91 79 0000 1000
            </a>
          </div>
        </div>
      </footer>

      {/* Accessible Portal Sign-In Chooser Dialog */}
      <Dialog
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        titleId="signin-portal-dialog-title"
        maxWidthClass="max-w-lg"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-accent-hover">
              {t.nav.portal}
            </p>
            <h3
              id="signin-portal-dialog-title"
              className="font-display mt-1 text-2xl font-semibold text-ink"
            >
              {isEn ? "Choose your portal" : t.nav.signIn}
            </h3>
            <p className="mt-1 text-sm text-ink-muted">
              {isEn
                ? "Select your role to sign in securely to CarePlus Connect."
                : t.auth.patientSub}
            </p>
          </div>
          <DialogCloseButton onClose={() => setSignInOpen(false)} />
        </div>

        <div className="mt-6 space-y-3">
          {[
            {
              href: "/login?role=patient",
              icon: User,
              tile: "tile-gastro",
              title: isEn ? "Patient Portal" : t.nav.patientPortal,
              desc: isEn
                ? "Book visits, track your live queue & read lab guides."
                : t.auth.patientSub,
            },
            {
              href: "/login?role=doctor",
              icon: Stethoscope,
              tile: "tile-neuro",
              title: isEn ? "Doctor Portal" : t.nav.doctorPortal,
              desc: isEn
                ? "Manage today's OPD queue, charts & digital prescriptions."
                : t.auth.doctorSub,
            },
            {
              href: "/login?role=admin",
              icon: ShieldCheck,
              tile: "tile-ortho",
              title: isEn ? "Admin & DB Console" : t.nav.adminPortal,
              desc: isEn
                ? "Hospital staff, departments, analytics & lab PDF tools."
                : t.auth.adminSub,
            },
          ].map((portal) => {
            const PIcon = portal.icon;
            return (
              <Link
                key={portal.href}
                href={portal.href}
                onClick={() => setSignInOpen(false)}
                className="clinical-card-interactive group flex items-center justify-between gap-4 rounded-2xl p-4"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${portal.tile}`}
                  >
                    <PIcon className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink">{portal.title}</p>
                    <p className="mt-0.5 text-xs leading-snug text-ink-muted">
                      {portal.desc}
                    </p>
                  </div>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-ink-muted transition-all duration-150 group-hover:border-accent group-hover:bg-accent group-hover:text-accent-fg">
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </Dialog>

      {/* Accessible Specialty Detail Dialog */}
      <Dialog
        open={Boolean(activeSpecialty)}
        onClose={() => setActiveSpecialty(null)}
        titleId="specialty-dialog-title"
      >
        {activeSpecialty && (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${activeSpecialty.tileClass}`}
                >
                  <activeSpecialty.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold tracking-wide text-accent-hover">
                    {t.home.deptOverview}
                  </p>
                  <h3 id="specialty-dialog-title" className="font-display text-2xl font-bold text-ink">
                    {t.specialties[activeSpecialty.key].name}
                  </h3>
                </div>
              </div>
              <DialogCloseButton onClose={() => setActiveSpecialty(null)} />
            </div>

            <p className="mt-4 text-[15px] leading-relaxed text-ink">
              {activeSpecialty.overview}
            </p>

            <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="flex items-center gap-2.5 rounded-xl border border-line bg-subtle px-3.5 py-3 font-medium text-ink">
                <MapPin className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{activeSpecialty.wing}</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl border border-line bg-subtle px-3.5 py-3 font-medium text-ink">
                <Clock className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{activeSpecialty.timings}</span>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-subtle p-4">
                <p className="mb-3 text-xs font-bold tracking-wide text-ink">
                  {t.home.conditionsTreated}
                </p>
                <ul className="space-y-2.5 text-sm text-ink-muted">
                  {activeSpecialty.conditions.map((c) => (
                    <li key={c} className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-line bg-subtle p-4">
                <p className="mb-3 text-xs font-bold tracking-wide text-ink">
                  {t.home.diagnosticsServices}
                </p>
                <ul className="space-y-2.5 text-sm text-ink-muted">
                  {activeSpecialty.services.map((s) => (
                    <li key={s} className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-line bg-subtle p-4">
              <p className="mb-3 text-xs font-bold tracking-wide text-ink">
                {t.home.specialistDoctors}
              </p>
              <div className="flex flex-wrap gap-2">
                {activeSpecialty.doctors.map((d) => (
                  <StatusBadge key={d} tone="info" label={d} showIcon={false} />
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-5">
              <Button variant="secondary" size="sm" onClick={() => setActiveSpecialty(null)}>
                {t.home.close}
              </Button>
              <Link
                href={`/book?dept=${encodeURIComponent(activeSpecialty.name)}`}
                className={buttonClasses("primary", "sm")}
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                {isEn ? "Book a visit" : t.home.bookAppointment}
              </Link>
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}
