"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getTranslations } from "@/lib/i18n";

export type ThemeMode = "light" | "dark";
export type AppLanguage = "en" | "gu" | "hi";

interface AppPreferencesValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: ReturnType<typeof getTranslations>;
}

const AppPreferencesContext = createContext<AppPreferencesValue>({
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
  lang: "en",
  setLang: () => {},
  t: getTranslations("en"),
});

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", mode === "dark");
  root.classList.toggle("light", mode === "light");
}

function applyLangToDom(lang: AppLanguage) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang;
}

export function AppPreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [lang, setLangState] = useState<AppLanguage>("en");

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("careplus_theme") as ThemeMode | null;
      const initialTheme: ThemeMode = savedTheme === "dark" ? "dark" : "light";
      setThemeState(initialTheme);
      applyThemeToDom(initialTheme);

      const savedLang = localStorage.getItem("careplus_lang") as AppLanguage | null;
      if (savedLang === "en" || savedLang === "gu" || savedLang === "hi") {
        setLangState(savedLang);
        applyLangToDom(savedLang);
      }
    } catch {
      applyThemeToDom("light");
    }
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    applyThemeToDom(next);
    try {
      localStorage.setItem("careplus_theme", next);
    } catch {
      // ignore storage failure
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      applyThemeToDom(next);
      try {
        localStorage.setItem("careplus_theme", next);
      } catch {
        // ignore storage failure
      }
      return next;
    });
  }, []);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    applyLangToDom(next);
    try {
      localStorage.setItem("careplus_lang", next);
    } catch {
      // ignore storage failure
    }
  }, []);

  const t = getTranslations(lang);

  return (
    <AppPreferencesContext.Provider
      value={{ theme, setTheme, toggleTheme, lang, setLang, t }}
    >
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  return useContext(AppPreferencesContext);
}
