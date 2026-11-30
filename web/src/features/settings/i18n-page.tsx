import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  HelpCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ConfirmDialog, Dialog, DialogContent, useToast } from "@/components/ui";
import { api, type LocaleDto } from "@/lib/api";
import { cn } from "@/lib/utils";

interface IsoLocaleOption {
  code: string;
  label: string;
}

// Comprehensive Strapi v5 ISO / BCP-47 locale catalog (alphabetical, matching Screenshot 2)
const STRAPI_ISO_LOCALES: IsoLocaleOption[] = [
  { code: "ab", label: t("Abkhazian (Abkhazia)") },
  { code: "ady", label: t("Adyghe (West Circassian)") },
  { code: "af", label: t("Afrikaans (af)") },
  { code: "af-NA", label: t("Afrikaans (Namibia) (af-NA)") },
  { code: "af-ZA", label: t("Afrikaans (South Africa) (af-ZA)") },
  { code: "agq", label: t("Aghem (agq)") },
  { code: "agq-CM", label: t("Aghem (Cameroon) (agq-CM)") },
  { code: "ak", label: t("Akan (ak)") },
  { code: "ak-GH", label: t("Akan (Ghana) (ak-GH)") },
  { code: "sq", label: t("Albanian (sq)") },
  { code: "sq-AL", label: t("Albanian (Albania) (sq-AL)") },
  { code: "am", label: t("Amharic (am)") },
  { code: "ar", label: t("Arabic (ar)") },
  { code: "ar-AE", label: t("Arabic (United Arab Emirates) (ar-AE)") },
  { code: "ar-EG", label: t("Arabic (Egypt) (ar-EG)") },
  { code: "ar-SA", label: t("Arabic (Saudi Arabia) (ar-SA)") },
  { code: "hy", label: t("Armenian (hy)") },
  { code: "as", label: t("Assamese (as)") },
  { code: "az", label: t("Azerbaijani (az)") },
  { code: "eu", label: t("Basque (eu)") },
  { code: "be", label: t("Belarusian (be)") },
  { code: "bn", label: t("Bengali (bn)") },
  { code: "bn-BD", label: t("Bengali (Bangladesh) (bn-BD)") },
  { code: "bn-IN", label: t("Bengali (India) (bn-IN)") },
  { code: "bs", label: t("Bosnian (bs)") },
  { code: "bg", label: t("Bulgarian (bg)") },
  { code: "my", label: t("Burmese (my)") },
  { code: "ca", label: t("Catalan (ca)") },
  { code: "zh", label: t("Chinese (zh)") },
  { code: "zh-Hans", label: t("Chinese (Simplified) (zh-Hans)") },
  { code: "zh-Hant", label: t("Chinese (Traditional) (zh-Hant)") },
  { code: "zh-CN", label: t("Chinese (China) (zh-CN)") },
  { code: "zh-HK", label: t("Chinese (Hong Kong) (zh-HK)") },
  { code: "zh-TW", label: t("Chinese (Taiwan) (zh-TW)") },
  { code: "hr", label: t("Croatian (hr)") },
  { code: "cs", label: t("Czech (cs)") },
  { code: "da", label: t("Danish (da)") },
  { code: "nl", label: t("Dutch (nl)") },
  { code: "nl-BE", label: t("Dutch (Belgium) (nl-BE)") },
  { code: "nl-NL", label: t("Dutch (Netherlands) (nl-NL)") },
  { code: "en", label: t("English (en)") },
  { code: "en-AU", label: t("English (Australia) (en-AU)") },
  { code: "en-CA", label: t("English (Canada) (en-CA)") },
  { code: "en-GB", label: t("English (United Kingdom) (en-GB)") },
  { code: "en-IN", label: t("English (India) (en-IN)") },
  { code: "en-US", label: t("English (United States) (en-US)") },
  { code: "et", label: t("Estonian (et)") },
  { code: "fil", label: t("Filipino (fil)") },
  { code: "fi", label: t("Finnish (fi)") },
  { code: "fr", label: t("French (fr)") },
  { code: "fr-BE", label: t("French (Belgium) (fr-BE)") },
  { code: "fr-CA", label: t("French (Canada) (fr-CA)") },
  { code: "fr-CH", label: t("French (Switzerland) (fr-CH)") },
  { code: "fr-FR", label: t("French (France) (fr-FR)") },
  { code: "gl", label: t("Galician (gl)") },
  { code: "ka", label: t("Georgian (ka)") },
  { code: "de", label: t("German (de)") },
  { code: "de-AT", label: t("German (Austria) (de-AT)") },
  { code: "de-CH", label: t("German (Switzerland) (de-CH)") },
  { code: "de-DE", label: t("German (Germany) (de-DE)") },
  { code: "el", label: t("Greek (el)") },
  { code: "gu", label: t("Gujarati (gu)") },
  { code: "ha", label: t("Hausa (ha)") },
  { code: "he", label: t("Hebrew (he)") },
  { code: "hi", label: t("Hindi (hi)") },
  { code: "hi-IN", label: t("Hindi (India) (hi-IN)") },
  { code: "hu", label: t("Hungarian (hu)") },
  { code: "is", label: t("Icelandic (is)") },
  { code: "ig", label: t("Igbo (ig)") },
  { code: "id", label: t("Indonesian (id)") },
  { code: "ga", label: t("Irish (ga)") },
  { code: "it", label: t("Italian (it)") },
  { code: "it-CH", label: t("Italian (Switzerland) (it-CH)") },
  { code: "it-IT", label: t("Italian (Italy) (it-IT)") },
  { code: "ja", label: t("Japanese (ja)") },
  { code: "kn", label: t("Kannada (kn)") },
  { code: "kk", label: t("Kazakh (kk)") },
  { code: "km", label: t("Khmer (km)") },
  { code: "ko", label: t("Korean (ko)") },
  { code: "ku", label: t("Kurdish (ku)") },
  { code: "ky", label: t("Kyrgyz (ky)") },
  { code: "lo", label: t("Lao (lo)") },
  { code: "lv", label: t("Latvian (lv)") },
  { code: "lt", label: t("Lithuanian (lt)") },
  { code: "lb", label: t("Luxembourgish (lb)") },
  { code: "mk", label: t("Macedonian (mk)") },
  { code: "ms", label: t("Malay (ms)") },
  { code: "ml", label: t("Malayalam (ml)") },
  { code: "mt", label: t("Maltese (mt)") },
  { code: "mr", label: t("Marathi (mr)") },
  { code: "mn", label: t("Mongolian (mn)") },
  { code: "ne", label: t("Nepali (ne)") },
  { code: "nb", label: t("Norwegian Bokmål (nb)") },
  { code: "nn", label: t("Norwegian Nynorsk (nn)") },
  { code: "ps", label: t("Pashto (ps)") },
  { code: "fa", label: t("Persian (fa)") },
  { code: "pl", label: t("Polish (pl)") },
  { code: "pt", label: t("Portuguese (pt)") },
  { code: "pt-BR", label: t("Portuguese (Brazil) (pt-BR)") },
  { code: "pt-PT", label: t("Portuguese (Portugal) (pt-PT)") },
  { code: "pa", label: t("Punjabi (pa)") },
  { code: "ro", label: t("Romanian (ro)") },
  { code: "ru", label: t("Russian (ru)") },
  { code: "sr", label: t("Serbian (sr)") },
  { code: "si", label: t("Sinhala (si)") },
  { code: "sk", label: t("Slovak (sk)") },
  { code: "sl", label: t("Slovenian (sl)") },
  { code: "so", label: t("Somali (so)") },
  { code: "es", label: t("Spanish (es)") },
  { code: "es-419", label: t("Spanish (Latin America) (es-419)") },
  { code: "es-AR", label: t("Spanish (Argentina) (es-AR)") },
  { code: "es-ES", label: t("Spanish (Spain) (es-ES)") },
  { code: "es-MX", label: t("Spanish (Mexico) (es-MX)") },
  { code: "sw", label: t("Swahili (sw)") },
  { code: "sv", label: t("Swedish (sv)") },
  { code: "ta", label: t("Tamil (ta)") },
  { code: "te", label: t("Telugu (te)") },
  { code: "th", label: t("Thai (th)") },
  { code: "tr", label: t("Turkish (tr)") },
  { code: "uk", label: t("Ukrainian (uk)") },
  { code: "ur", label: t("Urdu (ur)") },
  { code: "uz", label: t("Uzbek (uz)") },
  { code: "vi", label: t("Vietnamese (vi)") },
  { code: "cy", label: t("Welsh (cy)") },
  { code: "yo", label: t("Yoruba (yo)") },
  { code: "zu", label: t("Zulu (zu)") },
];

function LocaleCombobox({
  value,
  disabled,
  error,
  options,
  disabledLabel,
  onSelect,
}: {
  value: string;
  disabled?: boolean;
  error?: boolean;
  options: IsoLocaleOption[];
  disabledLabel?: string;
  onSelect: (opt: IsoLocaleOption) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const selectedOption = options.find((o) => o.code === value);
  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || o.code.toLowerCase().includes(q),
    );
  }, [options, query]);

  if (disabled) {
    return (
      <div className="flex h-10 w-full items-center justify-between rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] px-3.5 text-[13px] text-[#666687] cursor-not-allowed">
        <span className="truncate">{disabledLabel ?? value}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[#8e8ea9]" />
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <div
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next) {
              setTimeout(() => inputRef.current?.focus(), 0);
            }
            return next;
          });
        }}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-[4px] bg-white px-3.5 text-[13px] transition-colors cursor-pointer",
          open
            ? "border-2 border-[#b7410e] px-[13px]"
            : error
              ? "border border-[#d02b20]"
              : "border border-[#dcdce4] hover:border-[#c0c0cf]",
        )}
      >
        {open ? (
          <input
            ref={inputRef}
            type="text"
            value={query}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={selectedOption ? selectedOption.label: t("Select")}
            className="w-full bg-transparent text-[13px] text-[#32324d] placeholder:text-[#666687] focus:outline-none"
          />
        ) : (
          <span className={cn("truncate", selectedOption ? "text-[#32324d]" : "text-[#666687]")}>
            {selectedOption ? selectedOption.label: t("Select")}
          </span>
        )}
        <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-[#666687]" />
      </div>

      {open && (
        <div className="absolute right-0 left-0 z-[80] mt-1 max-h-[280px] overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_6px_24px_rgba(33,33,52,0.14)]">
          {filteredOptions.length === 0 ? (
            <div className="px-4 py-3 text-[12px] text-[#666687]">{t("No matching locales")}</div>
          ) : (
            filteredOptions.map((opt) => {
              const isSelected = opt.code === value;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    onSelect(opt);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center px-4 py-2.5 text-left text-[13px] transition-colors cursor-pointer",
                    isSelected
                      ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                      : "text-[#32324d] hover:bg-[#fdf2ed]",
                  )}
                >
                  {opt.label}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export function LocalesPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const localesQuery = useQuery({
    queryKey: ["locales"],
    queryFn: api.listLocales,
  });

  const locales = localesQuery.data ?? [];

  // Modal state (`Add new locale` vs `Edit a locale`)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLocale, setEditingLocale] = useState<LocaleDto | null>(null);
  const [activeTab, setActiveTab] = useState<"basic" | "advanced">("basic");
  const [selectedCode, setSelectedCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [submittedAttempt, setSubmittedAttempt] = useState(false);

  // Delete confirmation popup state
  const [pendingDeleteLocale, setPendingDeleteLocale] = useState<LocaleDto | null>(null);

  const availableCreateOptions = useMemo(() => {
    const existingCodes = new Set(locales.map((l) => l.code.toLowerCase()));
    return STRAPI_ISO_LOCALES.filter((opt) => !existingCodes.has(opt.code.toLowerCase()));
  }, [locales]);

  const openAddLocaleModal = () => {
    setEditingLocale(null);
    setActiveTab("basic");
    setSelectedCode("");
    setDisplayName("");
    setIsDefault(false);
    setSubmittedAttempt(false);
    setModalOpen(true);
  };

  const openEditLocaleModal = (locale: LocaleDto) => {
    setEditingLocale(locale);
    setActiveTab("basic");
    setSelectedCode(locale.code);
    setDisplayName(locale.name);
    setIsDefault(locale.isDefault);
    setSubmittedAttempt(false);
    setModalOpen(true);
  };

  const saveLocaleMut = useMutation({
    mutationFn: async () => {
      if (editingLocale) {
        return api.updateLocale(editingLocale.id, {
          name: displayName.trim(),
          isDefault,
        });
      }
      return api.createLocale({
        code: selectedCode.trim(),
        name: displayName.trim().slice(0, 80),
        isDefault,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["locales"] });
      queryClient.invalidateQueries({ queryKey: ["system-overview"] });
      setModalOpen(false);
      pushToast({
        title: editingLocale ? "Locale updated" : "Locale added",
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({
        title: editingLocale ? "Failed to update locale" : "Failed to add locale",
        description: e.message,
        tone: "error",
      }),
  });

  const deleteLocaleMut = useMutation({
    mutationFn: (id: number) => api.deleteLocale(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["locales"] });
      queryClient.invalidateQueries({ queryKey: ["system-overview"] });
      setPendingDeleteLocale(null);
      pushToast({ title: t("Locale deleted"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Cannot delete locale"),
        description: e.message,
        tone: "error",
      }),
  });

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedAttempt(true);
    if (!editingLocale && !selectedCode.trim()) {
      setActiveTab("basic");
      pushToast({ title: t("Please select a locale"), tone: "error" });
      return;
    }
    if (!displayName.trim()) {
      setActiveTab("basic");
      pushToast({ title: t("Locale display name is required"), tone: "error" });
      return;
    }
    saveLocaleMut.mutate();
  };

  const isLockedDefault = Boolean(editingLocale?.isDefault);

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header (Matches Screenshot 1) */}
        <div className="mb-7 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {t("Internationalization")}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">
              {t("Configure the settings for the Internationalization plugin")}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <a
              href="https://docs.strapi.io/user-docs/settings/internationalization"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Internationalization documentation")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              onClick={openAddLocaleModal}
              className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.3} />
              <span>{t("Add new locale")}</span>
            </button>
          </div>
        </div>

        {/* Locales Table Card (Matches Screenshot 1) */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {localesQuery.isLoading ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("Loading locales...")}
            </div>
          ) : locales.length === 0 ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("No locales configured.")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="w-[100px] px-6 py-4">{t("ID")}</th>
                    <th className="px-6 py-4">{t("DISPLAY NAME")}</th>
                    <th className="w-[360px] px-6 py-4">{t("DEFAULT LOCALE")}</th>
                    <th className="w-[110px] px-6 py-4 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                  {locales.map((loc) => (
                    <tr
                      key={loc.id}
                      onClick={() => openEditLocaleModal(loc)}
                      className="cursor-pointer transition-colors hover:bg-[#fafafd]"
                    >
                      <td className="px-6 py-4 text-[#32324d] whitespace-nowrap">{loc.id}</td>
                      <td className="px-6 py-4 text-[#32324d]">{loc.name}</td>
                      <td className="px-6 py-4 text-[#32324d]">
                        {loc.isDefault ? "Default" : ""}
                      </td>
                      <td
                        className="px-6 py-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditLocaleModal(loc)}
                            aria-label={`Edit ${loc.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          {!loc.isDefault && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteLocale(loc)}
                              aria-label={`Delete ${loc.name}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* Add / Edit Locale Modal (Matches Screenshots 2 & 3 pixel-for-pixel) */}
      {/* =================================================================== */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          hideHeader
          title={editingLocale ? "Edit a locale" : "Add new locale"}
          overlayClassName="z-[60] bg-[#212134]/25"
          className="z-[70] max-w-[740px] overflow-visible rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.16)]"
        >
          <form onSubmit={handleSaveSubmit}>
            {/* Header */}
            <div className="flex items-center justify-between rounded-t-[4px] border-b border-[#eaeaef] bg-white px-6 py-4">
              <h3 className="text-[15px] leading-6 font-bold text-[#32324d]">
                {editingLocale ? "Edit a locale" : "Add new locale"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label={t("Close locale modal")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="min-h-[264px] bg-white px-8 pt-7 pb-8">
              {/* Configuration + Tabs Row */}
              <div className="flex items-end justify-between border-b border-[#eaeaef]">
                <h4 className="pb-3 text-[18px] leading-6 font-bold text-[#32324d]">
                  {t("Configuration")}
                </h4>

                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => setActiveTab("basic")}
                    className={cn(
                      "-mb-px border-b-2 px-4 pb-3 text-[11px] font-bold uppercase tracking-[0.05em] transition-colors cursor-pointer",
                      activeTab === "basic"
                        ? "border-[#b7410e] text-[#b7410e]"
                        : "border-transparent text-[#666687] hover:text-[#32324d]",
                    )}
                  >
                    {t("BASIC SETTINGS")}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("advanced")}
                    className={cn(
                      "-mb-px border-b-2 px-4 pb-3 text-[11px] font-bold uppercase tracking-[0.05em] transition-colors cursor-pointer",
                      activeTab === "advanced"
                        ? "border-[#b7410e] text-[#b7410e]"
                        : "border-transparent text-[#666687] hover:text-[#32324d]",
                    )}
                  >
                    {t("ADVANCED SETTINGS")}
                  </button>
                </div>
              </div>

              {activeTab === "basic" ? (
                /* BASIC SETTINGS Tab (Matches Screenshot 2) */
                <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                  {/* Locales* */}
                  <div>
                    <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                      {t("Locales")}<span className="text-[#d02b20]">*</span>
                    </label>
                    <LocaleCombobox
                      value={selectedCode}
                      disabled={Boolean(editingLocale)}
                      disabledLabel={
                        editingLocale
                          ? (STRAPI_ISO_LOCALES.find(
                              (o) => o.code.toLowerCase() === editingLocale.code.toLowerCase(),
                            )?.label ?? `${editingLocale.name} (${editingLocale.code})`)
                          : undefined
                      }
                      error={submittedAttempt && !selectedCode}
                      options={availableCreateOptions}
                      onSelect={(opt) => {
                        setSelectedCode(opt.code);
                        setDisplayName(opt.label.slice(0, 80));
                      }}
                    />
                    {submittedAttempt && !editingLocale && !selectedCode && (
                      <p className="mt-1 text-[11px] text-[#d02b20]">{t("Please select a locale")}</p>
                    )}
                  </div>

                  {/* Locale display name* */}
                  <div>
                    <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                      {t("Locale display name")}<span className="text-[#d02b20]">*</span>
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className={cn(
                        "h-10 w-full rounded-[4px] border bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none",
                        submittedAttempt && !displayName.trim()
                          ? "border-[#d02b20]"
                          : "border-[#dcdce4]",
                      )}
                    />
                    <p className="mt-1.5 text-[12px] leading-[1.45] text-[#666687]">
                      {t("Locale will be displayed under that name in the administration panel")}
                    </p>
                  </div>
                </div>
              ) : (
                /* ADVANCED SETTINGS Tab (Matches Screenshot 3) */
                <div className="mt-6 max-w-[310px]">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-[12px] font-bold text-[#32324d]">
                      {t("Set as default locale")}
                    </label>
                    <button
                      type="button"
                      disabled={isLockedDefault}
                      onClick={() => {
                        if (!isLockedDefault) setIsDefault(false);
                      }}
                      className={cn(
                        "text-[12px] font-medium",
                        isLockedDefault
                          ? "text-[#a5a5ba] cursor-not-allowed"
                          : "text-[#b7410e] hover:underline cursor-pointer",
                      )}
                    >
                      {t("Clear")}
                    </button>
                  </div>

                  {/* Segmented FALSE / TRUE Toggle */}
                  <div className="grid h-10 grid-cols-2 rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] p-1">
                    <button
                      type="button"
                      disabled={isLockedDefault}
                      onClick={() => !isLockedDefault && setIsDefault(false)}
                      className={cn(
                        "flex items-center justify-center rounded-[4px] text-[12px] uppercase tracking-[0.03em] transition-all",
                        !isDefault
                          ? "border border-[#dcdce4] bg-white font-bold text-[#d02b20] shadow-[0_1px_2px_rgba(33,33,52,0.05)]"
                          : isLockedDefault
                            ? "font-semibold text-[#a5a5ba] cursor-not-allowed"
                            : "font-semibold text-[#666687] hover:text-[#32324d] cursor-pointer",
                      )}
                    >
                      {t("FALSE")}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsDefault(true)}
                      className={cn(
                        "flex items-center justify-center rounded-[4px] text-[12px] uppercase tracking-[0.03em] transition-all cursor-pointer",
                        isDefault
                          ? "border border-[#dcdce4] bg-white font-bold text-[#b7410e] shadow-[0_1px_2px_rgba(33,33,52,0.05)]"
                          : "font-semibold text-[#666687] hover:text-[#32324d]",
                      )}
                    >
                      {t("TRUE")}
                    </button>
                  </div>

                  <p className="mt-1.5 text-[12px] leading-[1.45] text-[#666687]">
                    {t("One default locale is required, change it by selecting another one")}
                  </p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between rounded-b-[4px] border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
              >
                {t("Cancel")}
              </button>

              <button
                type="submit"
                disabled={saveLocaleMut.isPending}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
                <span>{saveLocaleMut.isPending ? "Saving..." : "Save"}</span>
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Locale Confirmation Popup */}
      <ConfirmDialog
        open={Boolean(pendingDeleteLocale)}
        onOpenChange={(open) => {
          if (!open && !deleteLocaleMut.isPending) setPendingDeleteLocale(null);
        }}
        title={pendingDeleteLocale ? `Delete ${pendingDeleteLocale.name}?` : "Delete locale?"}
        description={t("Are you sure you want to delete this locale? Deleting a locale will permanently delete all associated localized entries.")}
        loading={deleteLocaleMut.isPending}
        onConfirm={() => {
          if (!pendingDeleteLocale) return;
          deleteLocaleMut.mutate(pendingDeleteLocale.id);
        }}
      />
    </div>
  );
}
