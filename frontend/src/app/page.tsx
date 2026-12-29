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
  Stethoscope,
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
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#CBE89B]" aria-hidden="true" />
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
              <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold sm:text-sm">
                <a
                  href="#specialties"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[40px] items-center justify-center truncate rounded-lg border border-line bg-subtle px-1.5 text-ink"
                >
                  {isEn ? "Specialties" : t.home.explore}
                </a>
                <a
                  href="#how-it-works"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[40px] items-center justify-center truncate rounded-lg border border-line bg-subtle px-1.5 text-ink"
                >
                  {isEn ? "Your visit" : t.home.stepsTag}
                </a>
                <a
                  href="#contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[40px] items-center justify-center truncate rounded-lg border border-line bg-subtle px-1.5 text-ink"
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
        {/* Full-Bleed Pale Mint Hero (#EAF3E7) */}
        <section className="relative bg-band pb-14 pt-7 sm:pb-24 sm:pt-14 lg:pb-28 lg:pt-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-7 sm:gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="space-y-4 sm:space-y-6 lg:col-span-6">
                <span className="inline-flex items-center gap-2 rounded-full border border-hero-border bg-surface/85 px-3 py-1.5 text-xs font-semibold text-accent">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-accent-hover" aria-hidden="true" />
                  <span>CarePlus Hospital, Ahmedabad</span>
                </span>

                <h1 className="font-display text-[36px] font-semibold leading-[1.04] tracking-tight text-hero-fg min-[380px]:text-[42px] sm:text-[58px] lg:text-[64px]">
                  <span className="block">{t.home.heroTitleStart}</span>
                  <span className="block italic text-hero-accent">
                    {t.home.heroTitleHighlight}
                  </span>
                </h1>

                <p className="max-w-md text-[15px] leading-relaxed text-hero-muted sm:text-[17px]">
                  {isEn
                    ? "Book an OPD visit, check your place in the queue, and find your lab results in one place."
                    : t.home.heroSubtitle}
                </p>

                <div className="flex flex-col items-stretch gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                  <Link
                    href="/book"
                    className={buttonClasses("primary", "lg", "w-full px-6 py-3.5 shadow-sm sm:w-auto")}
                  >
                    <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{isEn ? "Book an appointment" : t.home.bookAppointment}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                  <a
                    href="#how-it-works"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 px-2 text-sm font-semibold text-hero-fg transition-colors hover:text-hero-accent sm:w-auto sm:justify-start"
                  >
                    <span>{isEn ? "How it works" : t.home.howItWorks}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="relative lg:col-span-6">
                {/* Delicate architectural offset frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-3 -top-3 hidden h-48 w-64 rounded-tr-[116px] border-r border-t border-hero-border sm:block"
                />
                <div className="relative overflow-hidden rounded-3xl rounded-tr-[64px] border border-hero-border bg-surface shadow-[0_20px_48px_-24px_rgba(21,62,53,0.3)] sm:rounded-tr-[112px]">
                  <img
                    src="/images/portal-doctor.jpg"
                    alt="CarePlus Hospital doctor reviewing outpatient schedule on a tablet"
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    className="h-60 w-full object-cover object-top min-[420px]:h-72 sm:h-[380px] lg:h-[400px]"
                  />
                </div>

                {/* Floating Live OPD Queue Card */}
                <Link
                  href="/login?role=patient"
                  className="clinical-card group mt-3 flex items-center gap-3.5 rounded-2xl border-line bg-surface p-4 shadow-[0_14px_34px_-16px_rgba(21,62,53,0.28)] transition-transform duration-150 hover:-translate-y-0.5 sm:absolute sm:-bottom-6 sm:left-4 sm:mt-0 sm:w-[300px]"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-band text-accent">
                    <Clock className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink">
                      {isEn ? "Live OPD queue" : t.home.opdOpen}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {isEn ? "Check your token before you leave" : t.home.tokenSync}
                    </p>
                  </div>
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
                  className="group flex items-center justify-between gap-4 p-5 transition-colors duration-150 hover:bg-subtle/70 sm:p-6"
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
              <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-accent-hover">
                <span className="h-px w-6 bg-accent-hover" aria-hidden="true" />
                {isEn ? "Medical Specialties" : t.home.specialtiesTag}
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

          <div className="grid grid-cols-1 gap-3.5 min-[420px]:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {SPECIALTIES.map((sp) => {
              const Icon = sp.icon;
              const loc = t.specialties[sp.key];
              return (
                <button
                  key={sp.key}
                  type="button"
                  onClick={() => setActiveSpecialty(sp)}
                  className="clinical-card-interactive group flex min-h-[118px] flex-col justify-between rounded-2xl p-4 text-left sm:min-h-[146px] sm:p-6"
                >
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${sp.tileClass}`}
                  >
                    <Icon className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-2 sm:mt-8">
                    <span className="text-sm font-bold text-ink sm:text-[15px]">
                      {loc.name}
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Full-Bleed Deep Forest Band — Your Outpatient Visit */}
        <section id="how-it-works" className="bg-[#153E35] py-12 text-white dark:bg-[#10241E] sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#CBE89B]">
              {isEn ? "Your Outpatient Visit" : t.home.stepsTag}
            </p>
            <h2 className="font-display mt-2.5 text-[30px] font-semibold leading-[1.08] tracking-tight text-white sm:mt-3 sm:text-[48px]">
              {isEn ? "From booking to follow-up." : t.home.stepsTitle}
            </h2>

            <div className="mt-8 grid gap-8 sm:mt-12 md:grid-cols-3 md:gap-8">
              {stepsToRender.map((st) => (
                <div key={st.num} className="border-t border-white/25 pt-6">
                  <span className="badge-lime inline-flex items-center justify-center rounded-full px-3 py-1 font-clinical-mono text-xs font-semibold">
                    {st.num}
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-white">
                    {st.title}
                  </h3>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#D0E2DA]">
                    {st.desc}
                  </p>
                </div>
              ))}
            </div>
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
            <Link href="/login?role=patient" className="transition-colors hover:text-accent-hover">
              {isEn ? "Patient portal" : t.nav.patientPortal}
            </Link>
            <Link href="/login?role=doctor" className="transition-colors hover:text-accent-hover">
              {isEn ? "Doctor portal" : t.nav.doctorPortal}
            </Link>
            <Link href="/login?role=admin" className="transition-colors hover:text-accent-hover">
              {isEn ? "Admin & DB" : t.nav.adminPortal}
            </Link>
          </div>
        </div>
      </footer>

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
                  <p className="text-xs font-semibold uppercase tracking-wider text-accent-hover">
                    {t.home.deptOverview}
                  </p>
                  <h3 id="specialty-dialog-title" className="font-display text-2xl font-semibold text-ink">
                    {t.specialties[activeSpecialty.key].name}
                  </h3>
                </div>
              </div>
              <DialogCloseButton onClose={() => setActiveSpecialty(null)} />
            </div>

            <p className="mt-4 text-sm leading-relaxed text-ink-muted">
              {activeSpecialty.overview}
            </p>

            <div className="mt-5 grid gap-3 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2.5 rounded-xl border border-line bg-subtle px-3.5 py-3 text-ink">
                <MapPin className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{activeSpecialty.wing}</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl border border-line bg-subtle px-3.5 py-3 text-ink">
                <Clock className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{activeSpecialty.timings}</span>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-subtle p-4">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-ink">
                  {t.home.conditionsTreated}
                </p>
                <ul className="space-y-2 text-xs text-ink-muted">
                  {activeSpecialty.conditions.map((c) => (
                    <li key={c} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-line bg-subtle p-4">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-ink">
                  {t.home.diagnosticsServices}
                </p>
                <ul className="space-y-2 text-xs text-ink-muted">
                  {activeSpecialty.services.map((s) => (
                    <li key={s} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-line bg-subtle p-4">
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-ink">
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
