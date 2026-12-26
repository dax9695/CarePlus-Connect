"use client";

import Link from "next/link";

interface RoleSwitcherProps {
  active: "patient" | "admin";
  patientHref?: string;
  adminHref?: string;
}

export function RoleSwitcher({
  active,
  patientHref = "/patient/dashboard",
  adminHref = "/admin/dashboard",
}: RoleSwitcherProps) {
  return (
    <div
      role="navigation"
      aria-label="Portal view switcher"
      className="inline-flex shrink-0 items-center rounded-lg border border-line bg-subtle p-0.5"
    >
      <Link
        href={patientHref}
        className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors duration-150 sm:px-3 ${
          active === "patient"
            ? "bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-line"
            : "text-ink-muted hover:text-ink"
        }`}
      >
        Patient View
      </Link>
      <Link
        href={adminHref}
        className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors duration-150 sm:px-3 ${
          active === "admin"
            ? "bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-line"
            : "text-ink-muted hover:text-ink"
        }`}
      >
        <span className="hidden sm:inline">Admin &amp; DB View</span>
        <span className="sm:hidden">Admin</span>
      </Link>
    </div>
  );
}
