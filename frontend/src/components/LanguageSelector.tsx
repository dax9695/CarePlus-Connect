"use client";

import { useId } from "react";
import { useAppPreferences, type AppLanguage } from "./AppPreferences";

const OPTIONS: Array<{ code: AppLanguage; label: string; short: string }> = [
  { code: "en", label: "EN", short: "EN" },
  { code: "gu", label: "ગુજરાતી", short: "ગુ" },
  { code: "hi", label: "हिंदी", short: "हि" },
];

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useAppPreferences();
  const groupId = useId();

  return (
    <fieldset
      aria-label="Language selector"
      className="inline-flex h-9 shrink-0 items-center rounded-lg border border-line-strong bg-subtle p-0.5"
    >
      <legend className="sr-only">Language selector</legend>
      {OPTIONS.map((opt) => {
        const active = lang === opt.code;
        const inputId = `${groupId}-${opt.code}`;
        return (
          <label
            key={opt.code}
            htmlFor={inputId}
            className={`btn-press inline-flex h-full min-w-[34px] cursor-pointer items-center justify-center rounded-md px-2.5 text-xs font-semibold leading-none transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-accent ${
              active
                ? "bg-accent text-accent-fg shadow-sm"
                : "text-ink-muted hover:bg-surface-hover hover:text-ink"
            }`}
          >
            <input
              id={inputId}
              type="radio"
              name={groupId}
              value={opt.code}
              checked={active}
              onChange={() => setLang(opt.code)}
              className="sr-only"
            />
            {compact ? opt.short : opt.label}
          </label>
        );
      })}
    </fieldset>
  );
}
