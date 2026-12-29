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
  Menu,
  Phone,
  Ribbon,
  Route,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { useAppPreferences } from "@/components/AppPreferences";
import { CarePlusLogo } from "@/components/CarePlusLogo";
import { LanguageSelector } from "@/components/LanguageSelector";
import { RoleSwitcher } from "@/components/RoleSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";

type SpecialtyKey = "cardiac" | "neuro" | "gastro" | "ortho" | "onco";
type ServiceKey = "queue" | "consult" | "labs";

interface SpecialtyInfo {
  key: SpecialtyKey;
  name: string;
  desc: string;
  icon: typeof HeartPulse;
  tileClass: string;
  wing: string;
  timings: string;
  overview: string;
  conditions: string[];
  services: string[];
  doctors: string[];
}

interface ServiceInfo {
  key: ServiceKey;
  title: string;
  tag: string;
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
    key: "cardiac",
    name: "Cardiac Sciences",
    desc: "Preventive cardiology, 2D Echo, ECG & interventional heart care.",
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
    desc: "Brain, spine, stroke recovery & headache specialist clinics.",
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
    desc: "Digestive health, liver wellness & endoscopic diagnostics.",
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
    desc: "Joint replacement, sports injury & spine rehabilitation.",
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
    desc: "Dedicated Cancer Wing with compassionate multidisciplinary care.",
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

const SERVICES: ServiceInfo[] = [
  {
    key: "queue",
    title: "Live OPD Queue Visibility",
    tag: "Patient App",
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
    key: "consult",
    title: "Digital Clinical Consultations",
    tag: "Doctor Cockpit",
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
    key: "labs",
    title: "Multilingual AI Lab Guides",
    tag: "EN · ગુ · हि",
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
  const { t } = useAppPreferences();
  const [activeSpecialty, setActiveSpecialty] = useState<SpecialtyInfo | null>(null);
  const [activeService, setActiveService] = useState<ServiceInfo | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveSpecialty(null);
        setActiveService(null);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Crisp Solid Enterprise Header */}
      <header className="sticky top-0 z-40 border-b border-line bg-surface shadow-[0_1px_3px_rgba(15,42,54,0.06)]">
        <div className="h-[3px] w-full bg-accent" />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <CarePlusLogo size="md" variant="brand" className="shadow-sm" />
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-ink sm:text-[15px]">
                CarePlus <span className="text-accent">Connect</span>
              </p>
              <p className="text-[11px] font-medium text-ink-muted">
                {t.brand.location}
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
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle mobile menu"
              aria-expanded={mobileMenuOpen}
              className="btn-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Quick Controls Drawer */}
        {mobileMenuOpen && (
          <div className="animate-fade-in border-t border-line bg-surface px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-muted">{t.nav.portal}</span>
                <RoleSwitcher
                  active="patient"
                  patientHref="/login?role=patient"
                  adminHref="/login?role=admin"
                />
              </div>
              <div className="flex items-center justify-between gap-2 sm:hidden">
                <span className="text-xs font-semibold text-ink-muted">{t.nav.language}</span>
                <LanguageSelector />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/book"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn-press inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2.5 text-xs font-semibold text-accent-fg"
                >
                  <CalendarCheck className="h-3.5 w-3.5" />
                  {t.nav.bookVisit}
                </Link>
                <Link
                  href="/login?role=patient"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn-press inline-flex items-center justify-center rounded-lg border border-line-strong bg-subtle px-3 py-2.5 text-xs font-semibold text-ink"
                >
                  {t.nav.signIn}
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Editorial Deep Petrol Hero Section */}
        <section className="mx-auto max-w-6xl px-3.5 pb-8 pt-4 sm:px-6 sm:pb-10 sm:pt-10">
          <div className="hero-panel hero-grid animate-fade-up relative overflow-hidden rounded-2xl p-5 sm:p-10 lg:p-12">
            <div className="relative z-10 grid items-center gap-7 lg:grid-cols-12 lg:gap-10">
              <div className="space-y-5 sm:space-y-6 lg:col-span-6">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#68D3B8]/55 bg-[#68D3B8]/20 px-3 py-1 text-[11px] font-semibold text-[#C8FAF0] sm:text-xs">
                  <span className="h-2 w-2 rounded-full bg-[#68D3B8]" />
                  {t.home.badge}
                </span>

                <h1 className="text-[28px] font-bold leading-[1.16] text-white sm:text-[42px]">
                  {t.home.heroTitleStart}{" "}
                  <span className="text-[#7FE5C9]">
                    {t.home.heroTitleHighlight}
                  </span>
                </h1>

                <p className="max-w-lg text-sm leading-relaxed text-[#DCE9ED] sm:text-[15px]">
                  {t.home.heroSubtitle}
                </p>

                <div className="flex flex-col items-stretch gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                  <Link
                    href="/book"
                    className="btn-press inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#68D3B8] px-5 py-3 text-sm font-bold text-[#0A292B] shadow-sm transition-colors duration-150 hover:bg-[#82E2CA] sm:w-auto"
                  >
                    <CalendarCheck className="h-4 w-4" />
                    {t.home.bookAppointment}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login?role=patient"
                    className="btn-press inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/35 bg-white/15 px-5 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-white/25 sm:w-auto"
                  >
                    {t.home.signInPortal}
                  </Link>
                </div>

                <div className="grid grid-cols-3 gap-3 border-t border-white/20 pt-5 sm:gap-4 sm:pt-6">
                  <div>
                    <p className="font-clinical-mono text-xl font-semibold text-white sm:text-2xl">
                      15+
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#C8DDE4] sm:text-xs">{t.home.statSpecialists}</p>
                  </div>
                  <div>
                    <p className="font-clinical-mono text-xl font-semibold text-white sm:text-2xl">
                      24×7
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#C8DDE4] sm:text-xs">{t.home.statEmergency}</p>
                  </div>
                  <div>
                    <p className="font-clinical-mono text-xl font-semibold text-[#7FE5C9] sm:text-2xl">
                      3 Lang
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#C8DDE4] sm:text-xs">{t.home.statLanguages}</p>
                  </div>
                </div>
              </div>

              <div className="relative lg:col-span-6">
                <div className="overflow-hidden rounded-xl border border-white/25 bg-white/10 p-1.5 shadow-xl">
                  <img
                    src="/images/hospital-hero.jpg"
                    alt="Modern sunlit atrium of CarePlus Connect Hospital"
                    decoding="async"
                    className="h-52 w-full rounded-lg object-cover sm:h-[360px]"
                  />
                </div>

                <div className="clinical-card mt-3 flex items-center justify-between gap-3 border-line-strong p-3.5 sm:absolute sm:-bottom-4 sm:left-5 sm:mt-0 sm:w-80 sm:gap-4 sm:p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-status-ok text-status-ok-fg border border-status-ok-line">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-ink">{t.home.opdOpen}</p>
                      <p className="text-[11px] text-ink-muted">
                        {t.home.tokenSync}
                      </p>
                    </div>
                  </div>
                  <span className="pill-ok rounded-full px-2.5 py-0.5 font-clinical-mono text-[11px] font-semibold">
                    {t.brand.live}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Specialties Section (Color-coded Apple Health inspired icon tiles) */}
        <section id="specialties" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
          <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-accent">
                {t.home.specialtiesTag}
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
                {t.home.specialtiesTitle}
              </h2>
            </div>
            <p className="max-w-md text-xs text-ink-muted sm:text-sm">
              {t.home.specialtiesSubtitle}
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {SPECIALTIES.map((sp) => {
              const Icon = sp.icon;
              const loc = t.specialties[sp.key];
              return (
                <button
                  type="button"
                  key={sp.name}
                  onClick={() => setActiveSpecialty(sp)}
                  className="clinical-card-interactive group flex flex-col justify-between p-5 text-left"
                >
                  <div>
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${sp.tileClass}`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={2} />
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-ink">
                      {loc.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                      {loc.desc}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-accent">
                    {t.home.explore}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Alternating Tinted Band for Services */}
        <section id="services" className="border-y border-line bg-band py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-accent">
                  {t.home.servicesTag}
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
                  {t.home.servicesTitle}
                </h2>
              </div>
              <p className="max-w-md text-xs text-ink-muted sm:text-sm">
                {t.home.servicesSubtitle}
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {SERVICES.map((svc) => {
                const Icon = svc.icon;
                const loc = t.services[svc.key];
                return (
                  <article
                    key={svc.title}
                    className="clinical-card flex flex-col overflow-hidden text-left"
                  >
                    <div className="relative h-44 w-full overflow-hidden border-b border-line bg-subtle">
                      <img
                        src={svc.image}
                        alt={loc.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-3 top-3 rounded-full border border-line bg-surface/95 px-2.5 py-0.5 text-[11px] font-bold text-accent shadow-sm">
                        {loc.tag}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-status-info-line bg-status-info text-status-info-fg">
                          <Icon className="h-4 w-4" strokeWidth={2} />
                        </div>
                        <h3 className="text-base font-bold text-ink">
                          {loc.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                          {loc.desc}
                        </p>
                      </div>
                      <div className="mt-5 border-t border-line pt-4">
                        <button
                          type="button"
                          onClick={() => setActiveService(svc)}
                          className="btn-press group inline-flex items-center gap-1.5 text-xs font-bold text-accent transition-colors duration-150 hover:text-accent-hover"
                        >
                          {t.home.howItWorks}
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works — Deep Petrol Editorial Anchor */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="hero-panel rounded-2xl p-6 sm:p-10">
            <div className="mb-8">
              <p className="text-xs font-bold uppercase tracking-wider text-[#78DEC5]">
                {t.home.stepsTag}
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-[28px]">
                {t.home.stepsTitle}
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {t.steps.map((st, idx) => {
                const Icon = STEPS[idx].icon;
                return (
                  <div
                    key={st.num}
                    className="rounded-xl border border-white/15 bg-white/[0.07] p-6 backdrop-blur-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-clinical-mono text-2xl font-semibold text-[#78DEC5]">
                        {st.num}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white">
                        <Icon className="h-4 w-4" strokeWidth={1.9} />
                      </div>
                    </div>
                    <h3 className="mt-4 text-base font-bold text-white">
                      {st.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#C2D5DC]">
                      {st.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Urgent Care Helpline — Warm Terracotta Clinical Accent */}
        <section id="contact" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-status-err-line bg-status-err p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
            <div className="space-y-1.5">
              <span className="inline-flex rounded-full bg-[#922323] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white dark:bg-[#B83B3B]">
                {t.home.emergencyTag}
              </span>
              <h2 className="text-xl font-bold tracking-tight text-status-err-fg sm:text-2xl">
                {t.home.emergencyTitle}
              </h2>
              <p className="flex items-center gap-1.5 text-sm text-ink">
                <MapPin className="h-4 w-4 shrink-0 text-status-err-fg" />
                {t.home.emergencyAddress}
              </p>
            </div>
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-3">
              <a
                href="tel:+917900001000"
                className="btn-press inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#922323] px-5 py-3 font-clinical-mono text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#771B1B] sm:w-auto sm:py-2.5"
              >
                <Phone className="h-4 w-4" />
                +91 79 0000 1000
              </a>
              <Link
                href="/book"
                className="btn-press inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#922323] bg-surface px-5 py-3 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-[#922323]/10 hover:text-[#771B1B] dark:border-[#B83B3B] dark:hover:bg-[#B83B3B]/20 dark:hover:text-white sm:w-auto sm:py-2.5"
              >
                {t.home.bookOpdVisit}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Solid Footer */}
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <CarePlusLogo size="md" variant="brand" />
            <div>
              <p className="text-sm font-bold text-ink">CarePlus Connect</p>
              <p className="text-xs text-ink-muted">
                {t.brand.rights}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-ink-muted">
            <Link href="/login?role=patient" className="transition-colors hover:text-accent">
              {t.nav.patientPortal}
            </Link>
            <Link href="/login?role=doctor" className="transition-colors hover:text-accent">
              {t.nav.doctorPortal}
            </Link>
            <Link href="/login?role=admin" className="transition-colors hover:text-accent">
              {t.nav.adminDbView}
            </Link>
          </div>
        </div>
      </footer>

      {/* Specialty Detail Modal (Bottom sheet on mobile) */}
      {activeSpecialty && (
        <div
          onClick={() => setActiveSpecialty(null)}
          className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="clinical-card animate-scale-in max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-b-none rounded-t-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${activeSpecialty.tileClass}`}
                >
                  <activeSpecialty.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-accent">
                    {t.home.deptOverview}
                  </p>
                  <h3 className="text-xl font-bold text-ink">
                    {t.specialties[activeSpecialty.key].name}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setActiveSpecialty(null)}
                aria-label="Close modal"
                className="rounded-lg border border-line bg-subtle p-1.5 text-ink-muted transition-colors hover:text-ink"
              >
                <X className="h-4 w-4" />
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
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-ink">
                  {t.home.conditionsTreated}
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
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-ink">
                  {t.home.diagnosticsServices}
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
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-ink">
                {t.home.specialistDoctors}
              </p>
              <div className="flex flex-wrap gap-2">
                {activeSpecialty.doctors.map((d) => (
                  <span key={d} className="pill-info rounded-full px-3 py-1 text-xs font-semibold">
                    {d}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-5">
              <button
                onClick={() => setActiveSpecialty(null)}
                className="btn-press rounded-lg border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-subtle"
              >
                {t.home.close}
              </button>
              <Link
                href={`/book?dept=${encodeURIComponent(activeSpecialty.name)}`}
                className="btn-press inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2 text-xs font-semibold text-accent-fg hover:bg-accent-hover"
              >
                <CalendarCheck className="h-4 w-4" />
                {t.home.bookAppointment}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Service Detail Modal (Bottom sheet on mobile) */}
      {activeService && (
        <div
          onClick={() => setActiveService(null)}
          className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="clinical-card animate-scale-in max-h-[90dvh] w-full max-w-2xl overflow-hidden overflow-y-auto rounded-b-none rounded-t-2xl pb-[env(safe-area-inset-bottom)] sm:rounded-xl sm:pb-0"
          >
            <div className="relative h-44 w-full border-b border-line bg-subtle">
              <img
                src={activeService.image}
                alt={activeService.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
              <button
                onClick={() => setActiveService(null)}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-lg bg-black/45 p-2 text-white backdrop-blur-sm hover:bg-black/65"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="absolute bottom-4 left-6 right-6">
                <h3 className="text-xl font-bold text-white">
                  {t.services[activeService.key].title}
                </h3>
              </div>
            </div>

            <div className="space-y-5 p-6">
              <p className="text-sm leading-relaxed text-ink-muted">
                {activeService.overview}
              </p>

              <div className="rounded-xl border border-line bg-subtle p-4">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-ink">
                  {t.home.whatYouGet}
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
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-ink">
                  {t.home.howItWorksHeading}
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
                  className="btn-press rounded-lg border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-subtle"
                >
                  {t.home.close}
                </button>
                <Link
                  href={activeService.ctaHref}
                  className="btn-press inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2 text-xs font-semibold text-accent-fg hover:bg-accent-hover"
                >
                  {t.services[activeService.key].cta}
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
