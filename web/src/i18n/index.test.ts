import { describe, expect, it } from "vitest";
import { getInterfaceLanguage, setInterfaceLanguage, t } from "./index";
import { dictionaries, isRtlLocale } from "./locales";

describe("local i18n layer", () => {
  it("ships a dictionary for every offered language", () => {
    expect(Object.keys(dictionaries)).toEqual([
      "en", "de", "nl", "fr", "es", "bn", "ar", "ur", "hi", "ru",
    ]);
  });

  it("translates from the selected local dictionary", () => {
    setInterfaceLanguage("de");
    expect(getInterfaceLanguage()).toBe("de");
    expect(t("Save")).toBe("Speichern");

    setInterfaceLanguage("nl");
    expect(t("Save")).toBe("Opslaan");

    setInterfaceLanguage("ru");
    expect(t("Save")).toBe("Сохранить");
  });

  it("falls back to English for unknown languages and missing keys", () => {
    setInterfaceLanguage("zz");
    expect(getInterfaceLanguage()).toBe("en");
    expect(t("Save")).toBe("Save");
    expect(t("A key that does not exist")).toBe("A key that does not exist");
  });

  it("marks Arabic and Urdu as right-to-left", () => {
    expect(isRtlLocale("ar")).toBe(true);
    expect(isRtlLocale("ur")).toBe(true);
    expect(isRtlLocale("de")).toBe(false);
  });
});
