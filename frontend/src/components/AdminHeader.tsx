"use client";

import Link from "next/link";
import { useAppPreferences } from "./AppPreferences";
import { CarePlusLogo } from "./CarePlusLogo";
import { LanguageSelector } from "./LanguageSelector";
import { RoleSwitcher } from "./RoleSwitcher";
import { ThemeToggle } from "./ThemeToggle";

interface AdminHeaderProps {
  apiOnline: boolean;
  totalRecords?: number;
}

export function AdminHeader({ apiOnline, totalRecords }: AdminHeaderProps) {
  const { t } = useAppPreferences();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface shadow-[0_1px_3px_rgba(15,42,54,0.06)]">
      <div className="h-[3px] w-full bg-accent" />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/admin" className="flex shrink-0 items-center gap-2.5">
          <CarePlusLogo size="md" variant="brand" />
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-tight text-ink sm:text-[15px]">
              CarePlus <span className="text-accent">Connect</span>
            </p>
            <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  apiOnline ? "bg-[#2A6049] dark:bg-[#68D391]" : "bg-[#9B2C2C] dark:bg-[#FC8181]"
                }`}
              />
              <span className="tabular-nums">
                {apiOnline ? t.brand.dbLive : t.brand.offline}
                {typeof totalRecords === "number"
                  ? ` · ${totalRecords.toLocaleString()}`
                  : ""}
              </span>
            </div>
          </div>
        </Link>

        <div className="hidden md:flex">
          <RoleSwitcher active="admin" patientHref="/" adminHref="/admin" />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex sm:hidden">
            <LanguageSelector compact />
          </div>
          <div className="hidden sm:flex">
            <LanguageSelector />
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
