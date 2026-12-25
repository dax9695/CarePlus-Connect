"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Building2,
  ShieldCheck,
  Stethoscope,
  User,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

const PORTALS = [
  {
    href: "/login?role=patient",
    title: "Patient Portal",
    desc: "Book OPD appointments, get your token, track live queue wait time, read AI-simplified lab reports (EN/ગુ/हि), and view prescriptions.",
    gradient: "from-cyan-500 to-teal-500",
    glow: "hover:border-cyan-400/60",
    icon: User,
    route: "/patient/dashboard",
    image: "/images/portal-patient.jpg",
    imageAlt: "Patient checking appointment inside modern Zydus lounge",
  },
  {
    href: "/login?role=doctor",
    title: "Doctor Portal",
    desc: "Manage today's OPD queue, call next patient safely, view authorized clinical histories, record diagnoses, and issue prescriptions.",
    gradient: "from-rose-500 to-sky-500",
    glow: "hover:border-sky-400/60",
    icon: Stethoscope,
    route: "/doctor/dashboard",
    image: "/images/portal-doctor.jpg",
    imageAlt: "Specialist doctor reviewing patient tablet in sunlit clinic",
  },
  {
    href: "/login?role=admin",
    title: "Admin Portal",
    desc: "Manage patients, doctors, departments, user roles, analytics, Gemini PDF lab uploads, bulk CSV imports, and security audit logs.",
    gradient: "from-violet-500 to-fuchsia-500",
    glow: "hover:border-violet-400/60",
    icon: ShieldCheck,
    route: "/admin/dashboard",
    image: "/images/portal-admin.jpg",
    imageAlt: "Modern hospital operations command center with analytics displays",
  },
];

export default function PortalGatewayPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden">
      {/* Aurora Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="animate-aurora-a absolute -left-24 -top-20 h-96 w-96 rounded-full bg-cyan-500/20 blur-[110px]" />
        <div className="animate-aurora-b absolute -right-24 top-10 h-[28rem] w-[28rem] rounded-full bg-violet-500/20 blur-[120px]" />
        <div className="animate-aurora-c absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-rose-500/18 blur-[110px]" />
      </div>

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0D1117]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="glow-violet flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-violet-500 text-white">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-extrabold text-white">
                CarePlus{" "}
                <span className="animate-gradient-flow bg-gradient-to-r from-cyan-300 via-emerald-300 to-violet-400 bg-clip-text text-transparent">
                  Connect
                </span>
              </p>
              <p className="flex items-center gap-1 text-[11px] text-slate-400">
                <Building2 className="h-3 w-3" />
                Zydus Hospitals, Ahmedabad
              </p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        {/* Photorealistic Hospital Hero Banner */}
        <section className="card-3d animate-fade-up relative overflow-hidden rounded-[2rem]">
          <img
            src="/images/hospital-hero.jpg"
            alt="Modern sunlit atrium of Zydus Hospitals Ahmedabad"
            className="h-64 w-full object-cover sm:h-96"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/60 to-slate-950/25" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-teal-200 backdrop-blur-md sm:text-xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              S.G. Highway Main Campus · Live OPD
            </span>
            <h1 className="mt-2.5 max-w-3xl text-2xl font-extrabold leading-tight tracking-tight text-white sm:mt-3 sm:text-5xl">
              Smart Hospital Care,{" "}
              <span className="bg-gradient-to-r from-cyan-300 via-emerald-300 to-amber-300 bg-clip-text text-transparent">
                Zero Confusion
              </span>
            </h1>
            <p className="mt-2 max-w-2xl text-xs text-slate-200 sm:mt-2.5 sm:text-base">
              Three independent, role-protected portals powered by one relational database with live OPD queues and AI-explained lab reports.
            </p>
          </div>
        </section>

        {/* 3 Photo-Rich Portal Cards */}
        <section className="grid gap-6 md:grid-cols-3">
          {PORTALS.map((p, idx) => {
            const Icon = p.icon;
            return (
              <Link
                key={p.title}
                href={p.href}
                style={{ animationDelay: `${idx * 90}ms` }}
                className={`card-3d animate-fade-up group flex flex-col overflow-hidden rounded-3xl ${p.glow}`}
              >
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={p.image}
                    alt={p.imageAlt}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                  <div
                    className={`absolute bottom-3 left-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${p.gradient} text-white shadow-lg`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <h2 className="text-xl font-extrabold text-white">
                      {p.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {p.desc}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs font-bold">
                    <span className="font-mono text-slate-400">{p.route}</span>
                    <span className="inline-flex items-center gap-1 text-cyan-300 transition-transform group-hover:translate-x-1">
                      Open Login <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      </main>
    </div>
  );
}
