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
      className="inline-flex h-9 shrink-0 items-center rounded-lg border border-line-strong bg-subtle p-0.5"
    >
      {OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLang(opt.code)}
            aria-pressed={active}
            className={`btn-press inline-flex h-full min-w-[34px] items-center justify-center rounded-md px-2.5 text-xs font-semibold leading-none transition-colors duration-150 ${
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
