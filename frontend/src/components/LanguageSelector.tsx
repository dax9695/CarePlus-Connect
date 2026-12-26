"use client";

import { useAppPreferences, type AppLanguage } from "./AppPreferences";

const OPTIONS: Array<{ code: AppLanguage; label: string; short: string }> = [
  { code: "en", label: "EN", short: "EN" },
  { code: "gu", label: "ગુજરાતી", short: "ગુ" },
  { code: "hi", label: "हिंदी", short: "हि" },
];

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useAppPreferences();

  return (
    <div
      role="group"
      aria-label="Language selector"
      className="inline-flex shrink-0 items-center rounded-lg border border-line-strong bg-subtle p-0.5"
    >
      {OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLang(opt.code)}
            aria-pressed={active}
            className={`btn-press rounded-md px-2 py-1 text-[11px] font-semibold leading-none transition-colors duration-150 sm:px-2.5 sm:py-1.5 ${
              active
                ? "bg-accent text-accent-fg shadow-sm"
                : "text-ink-muted hover:bg-surface-hover hover:text-ink"
            }`}
          >
            {compact ? opt.short : opt.label}
          </button>
        );
      })}
    </div>
  );
}
