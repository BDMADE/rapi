import {
  dictionaries,
  isLocale,
  isRtlLocale,
  type Locale,
} from "./locales";

function initialLocale(): Locale {
  // zustand persists the session under this key. Reading it here (before any
  // component module evaluates) keeps module-level UI strings in the right
  // language on first paint, without a flash of English.
  try {
    const raw = localStorage.getItem("rapi_admin_session");
    if (raw) {
      const parsed = JSON.parse(raw) as {
        state?: { user?: { interfaceLanguage?: string } };
      };
      const language = parsed.state?.user?.interfaceLanguage;
      if (isLocale(language)) return language;
    }
  } catch {
    // corrupted or unavailable storage — fall back to English
  }
  return "en";
}

let currentLocale: Locale = initialLocale();

function syncDocumentLocale(locale: Locale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.documentElement.dir = isRtlLocale(locale) ? "rtl" : "ltr";
}

// Apply the locale immediately, including on public auth pages where AppLayout
// never mounts. The inline script in index.html does the same before React.
syncDocumentLocale(currentLocale);

/** Languages that use right-to-left scripts. */
export function isRtl(locale: Locale = currentLocale): boolean {
  return isRtlLocale(locale);
}

/**
 * Switch the interface language. The dictionary is bundled at build time —
 * no network calls, no database lookups, no translation plugin at runtime.
 */
export function setInterfaceLanguage(language?: string | null): Locale {
  currentLocale = isLocale(language) ? language : "en";

  syncDocumentLocale(currentLocale);

  return currentLocale;
}

export function getInterfaceLanguage(): Locale {
  return currentLocale;
}

/** Translate a UI string. Missing keys fall back to the original English text. */
export function t(key: string): string {
  return dictionaries[currentLocale]?.[key] ?? key;
}
