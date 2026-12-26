"use client";

import Link from "next/link";
import { useAppPreferences } from "./AppPreferences";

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
  const { t } = useAppPreferences();

  return (
    <div
      role="navigation"
      aria-label="Portal view switcher"
      className="inline-flex shrink-0 items-center rounded-lg border border-line-strong bg-subtle p-0.5"
    >
      <Link
        href={patientHref}
        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors duration-150 sm:px-3 ${
          active === "patient"
            ? "bg-accent text-accent-fg shadow-sm"
            : "text-ink-muted hover:text-ink"
        }`}
      >
        {t.nav.patientView}
      </Link>
      <Link
        href={adminHref}
        className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors duration-150 sm:px-3 ${
          active === "admin"
            ? "bg-accent text-accent-fg shadow-sm"
            : "text-ink-muted hover:text-ink"
        }`}
      >
        <span className="hidden sm:inline">{t.nav.adminDbView}</span>
        <span className="sm:hidden">{t.nav.adminShort}</span>
      </Link>
    </div>
  );
}
