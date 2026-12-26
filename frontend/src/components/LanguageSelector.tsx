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
      className="inline-flex shrink-0 items-center rounded-lg border border-line bg-subtle p-0.5"
    >
      {OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLang(opt.code)}
            aria-pressed={active}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors duration-150 sm:px-2.5 ${
              active
                ? "bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-line"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {compact ? opt.short : opt.label}
          </button>
        );
      })}
    </div>
  );
}
