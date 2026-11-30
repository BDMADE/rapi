import en from "./en";
import de from "./de";
import nl from "./nl";
import fr from "./fr";
import es from "./es";
import bn from "./bn";
import ar from "./ar";
import ur from "./ur";
import hi from "./hi";
import ru from "./ru";

export type Locale =
  | "en"
  | "fr"
  | "de"
  | "es"
  | "bn"
  | "ar"
  | "ur"
  | "hi"
  | "ru"
  | "nl";

export interface LanguageOption {
  code: Locale;
  label: string;
  nativeLabel: string;
  rtl?: boolean;
}

/** The languages offered in profile settings. Labels stay untranslated on purpose. */
export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "fr", label: "French", nativeLabel: "Français" },
  { code: "de", label: "German", nativeLabel: "Deutsch" },
  { code: "es", label: "Spanish", nativeLabel: "Español" },
  { code: "bn", label: "Bengali", nativeLabel: "বাংলা" },
  { code: "ar", label: "Arabic", nativeLabel: "العربية", rtl: true },
  { code: "ur", label: "Urdu", nativeLabel: "اردو", rtl: true },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "ru", label: "Russian", nativeLabel: "Русский" },
  { code: "nl", label: "Dutch", nativeLabel: "Nederlands" },
];

export const dictionaries: Record<Locale, Record<string, string>> = {
  en,
  de,
  nl,
  fr,
  es,
  bn,
  ar,
  ur,
  hi,
  ru,
};

export function isLocale(value?: string | null): value is Locale {
  return Boolean(
    value &&
      Object.prototype.hasOwnProperty.call(dictionaries, value) &&
      value in dictionaries,
  );
}

export function isRtlLocale(locale: Locale): boolean {
  return locale === "ar" || locale === "ur";
}
