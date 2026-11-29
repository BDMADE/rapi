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
  { code: "ab", label: "Abkhazian (Abkhazia)" },
  { code: "ady", label: "Adyghe (West Circassian)" },
  { code: "af", label: "Afrikaans (af)" },
  { code: "af-NA", label: "Afrikaans (Namibia) (af-NA)" },
  { code: "af-ZA", label: "Afrikaans (South Africa) (af-ZA)" },
  { code: "agq", label: "Aghem (agq)" },
  { code: "agq-CM", label: "Aghem (Cameroon) (agq-CM)" },
  { code: "ak", label: "Akan (ak)" },
  { code: "ak-GH", label: "Akan (Ghana) (ak-GH)" },
  { code: "sq", label: "Albanian (sq)" },
  { code: "sq-AL", label: "Albanian (Albania) (sq-AL)" },
  { code: "am", label: "Amharic (am)" },
  { code: "ar", label: "Arabic (ar)" },
  { code: "ar-AE", label: "Arabic (United Arab Emirates) (ar-AE)" },
  { code: "ar-EG", label: "Arabic (Egypt) (ar-EG)" },
  { code: "ar-SA", label: "Arabic (Saudi Arabia) (ar-SA)" },
  { code: "hy", label: "Armenian (hy)" },
  { code: "as", label: "Assamese (as)" },
  { code: "az", label: "Azerbaijani (az)" },
  { code: "eu", label: "Basque (eu)" },
  { code: "be", label: "Belarusian (be)" },
  { code: "bn", label: "Bengali (bn)" },
  { code: "bn-BD", label: "Bengali (Bangladesh) (bn-BD)" },
  { code: "bn-IN", label: "Bengali (India) (bn-IN)" },
  { code: "bs", label: "Bosnian (bs)" },
  { code: "bg", label: "Bulgarian (bg)" },
  { code: "my", label: "Burmese (my)" },
  { code: "ca", label: "Catalan (ca)" },
  { code: "zh", label: "Chinese (zh)" },
  { code: "zh-Hans", label: "Chinese (Simplified) (zh-Hans)" },
  { code: "zh-Hant", label: "Chinese (Traditional) (zh-Hant)" },
  { code: "zh-CN", label: "Chinese (China) (zh-CN)" },
  { code: "zh-HK", label: "Chinese (Hong Kong) (zh-HK)" },
  { code: "zh-TW", label: "Chinese (Taiwan) (zh-TW)" },
  { code: "hr", label: "Croatian (hr)" },
  { code: "cs", label: "Czech (cs)" },
  { code: "da", label: "Danish (da)" },
  { code: "nl", label: "Dutch (nl)" },
  { code: "nl-BE", label: "Dutch (Belgium) (nl-BE)" },
  { code: "nl-NL", label: "Dutch (Netherlands) (nl-NL)" },
  { code: "en", label: "English (en)" },
  { code: "en-AU", label: "English (Australia) (en-AU)" },
  { code: "en-CA", label: "English (Canada) (en-CA)" },
  { code: "en-GB", label: "English (United Kingdom) (en-GB)" },
  { code: "en-IN", label: "English (India) (en-IN)" },
  { code: "en-US", label: "English (United States) (en-US)" },
  { code: "et", label: "Estonian (et)" },
  { code: "fil", label: "Filipino (fil)" },
  { code: "fi", label: "Finnish (fi)" },
  { code: "fr", label: "French (fr)" },
  { code: "fr-BE", label: "French (Belgium) (fr-BE)" },
  { code: "fr-CA", label: "French (Canada) (fr-CA)" },
  { code: "fr-CH", label: "French (Switzerland) (fr-CH)" },
  { code: "fr-FR", label: "French (France) (fr-FR)" },
  { code: "gl", label: "Galician (gl)" },
  { code: "ka", label: "Georgian (ka)" },
  { code: "de", label: "German (de)" },
  { code: "de-AT", label: "German (Austria) (de-AT)" },
  { code: "de-CH", label: "German (Switzerland) (de-CH)" },
  { code: "de-DE", label: "German (Germany) (de-DE)" },
  { code: "el", label: "Greek (el)" },
  { code: "gu", label: "Gujarati (gu)" },
  { code: "ha", label: "Hausa (ha)" },
  { code: "he", label: "Hebrew (he)" },
  { code: "hi", label: "Hindi (hi)" },
  { code: "hi-IN", label: "Hindi (India) (hi-IN)" },
  { code: "hu", label: "Hungarian (hu)" },
  { code: "is", label: "Icelandic (is)" },
  { code: "ig", label: "Igbo (ig)" },
  { code: "id", label: "Indonesian (id)" },
  { code: "ga", label: "Irish (ga)" },
  { code: "it", label: "Italian (it)" },
  { code: "it-CH", label: "Italian (Switzerland) (it-CH)" },
  { code: "it-IT", label: "Italian (Italy) (it-IT)" },
  { code: "ja", label: "Japanese (ja)" },
  { code: "kn", label: "Kannada (kn)" },
  { code: "kk", label: "Kazakh (kk)" },
  { code: "km", label: "Khmer (km)" },
  { code: "ko", label: "Korean (ko)" },
  { code: "ku", label: "Kurdish (ku)" },
  { code: "ky", label: "Kyrgyz (ky)" },
  { code: "lo", label: "Lao (lo)" },
  { code: "lv", label: "Latvian (lv)" },
  { code: "lt", label: "Lithuanian (lt)" },
  { code: "lb", label: "Luxembourgish (lb)" },
  { code: "mk", label: "Macedonian (mk)" },
  { code: "ms", label: "Malay (ms)" },
  { code: "ml", label: "Malayalam (ml)" },
  { code: "mt", label: "Maltese (mt)" },
  { code: "mr", label: "Marathi (mr)" },
  { code: "mn", label: "Mongolian (mn)" },
  { code: "ne", label: "Nepali (ne)" },
  { code: "nb", label: "Norwegian Bokmål (nb)" },
  { code: "nn", label: "Norwegian Nynorsk (nn)" },
  { code: "ps", label: "Pashto (ps)" },
  { code: "fa", label: "Persian (fa)" },
  { code: "pl", label: "Polish (pl)" },
  { code: "pt", label: "Portuguese (pt)" },
  { code: "pt-BR", label: "Portuguese (Brazil) (pt-BR)" },
  { code: "pt-PT", label: "Portuguese (Portugal) (pt-PT)" },
  { code: "pa", label: "Punjabi (pa)" },
  { code: "ro", label: "Romanian (ro)" },
  { code: "ru", label: "Russian (ru)" },
  { code: "sr", label: "Serbian (sr)" },
  { code: "si", label: "Sinhala (si)" },
  { code: "sk", label: "Slovak (sk)" },
  { code: "sl", label: "Slovenian (sl)" },
  { code: "so", label: "Somali (so)" },
  { code: "es", label: "Spanish (es)" },
  { code: "es-419", label: "Spanish (Latin America) (es-419)" },
  { code: "es-AR", label: "Spanish (Argentina) (es-AR)" },
  { code: "es-ES", label: "Spanish (Spain) (es-ES)" },
  { code: "es-MX", label: "Spanish (Mexico) (es-MX)" },
  { code: "sw", label: "Swahili (sw)" },
  { code: "sv", label: "Swedish (sv)" },
  { code: "ta", label: "Tamil (ta)" },
  { code: "te", label: "Telugu (te)" },
  { code: "th", label: "Thai (th)" },
  { code: "tr", label: "Turkish (tr)" },
  { code: "uk", label: "Ukrainian (uk)" },
  { code: "ur", label: "Urdu (ur)" },
  { code: "uz", label: "Uzbek (uz)" },
  { code: "vi", label: "Vietnamese (vi)" },
  { code: "cy", label: "Welsh (cy)" },
  { code: "yo", label: "Yoruba (yo)" },
  { code: "zu", label: "Zulu (zu)" },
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
            placeholder={selectedOption ? selectedOption.label : "Select"}
            className="w-full bg-transparent text-[13px] text-[#32324d] placeholder:text-[#666687] focus:outline-none"
          />
        ) : (
          <span className={cn("truncate", selectedOption ? "text-[#32324d]" : "text-[#666687]")}>
            {selectedOption ? selectedOption.label : "Select"}
          </span>
        )}
        <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-[#666687]" />
      </div>

      {open && (
        <div className="absolute right-0 left-0 z-[80] mt-1 max-h-[280px] overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_6px_24px_rgba(33,33,52,0.14)]">
          {filteredOptions.length === 0 ? (
            <div className="px-4 py-3 text-[12px] text-[#666687]">No matching locales</div>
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
      pushToast({ title: "Locale deleted", tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({
        title: "Cannot delete locale",
        description: e.message,
        tone: "error",
      }),
  });

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedAttempt(true);
    if (!editingLocale && !selectedCode.trim()) {
      setActiveTab("basic");
      pushToast({ title: "Please select a locale", tone: "error" });
      return;
    }
    if (!displayName.trim()) {
      setActiveTab("basic");
      pushToast({ title: "Locale display name is required", tone: "error" });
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
              Internationalization
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">
              Configure the settings for the Internationalization plugin
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <a
              href="https://docs.strapi.io/user-docs/settings/internationalization"
              target="_blank"
              rel="noreferrer"
              aria-label="Internationalization documentation"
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
              <span>Add new locale</span>
            </button>
          </div>
        </div>

        {/* Locales Table Card (Matches Screenshot 1) */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {localesQuery.isLoading ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              Loading locales...
            </div>
          ) : locales.length === 0 ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              No locales configured.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="w-[100px] px-6 py-4">ID</th>
                    <th className="px-6 py-4">DISPLAY NAME</th>
                    <th className="w-[360px] px-6 py-4">DEFAULT LOCALE</th>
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
                aria-label="Close locale modal"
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
                  Configuration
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
                    BASIC SETTINGS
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
                    ADVANCED SETTINGS
                  </button>
                </div>
              </div>

              {activeTab === "basic" ? (
                /* BASIC SETTINGS Tab (Matches Screenshot 2) */
                <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
                  {/* Locales* */}
                  <div>
                    <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                      Locales<span className="text-[#d02b20]">*</span>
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
                      <p className="mt-1 text-[11px] text-[#d02b20]">Please select a locale</p>
                    )}
                  </div>

                  {/* Locale display name* */}
                  <div>
                    <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                      Locale display name<span className="text-[#d02b20]">*</span>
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
                      Locale will be displayed under that name in the administration panel
                    </p>
                  </div>
                </div>
              ) : (
                /* ADVANCED SETTINGS Tab (Matches Screenshot 3) */
                <div className="mt-6 max-w-[310px]">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-[12px] font-bold text-[#32324d]">
                      Set as default locale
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
                      Clear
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
                      FALSE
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
                      TRUE
                    </button>
                  </div>

                  <p className="mt-1.5 text-[12px] leading-[1.45] text-[#666687]">
                    One default locale is required, change it by selecting another one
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
                Cancel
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
        description="Are you sure you want to delete this locale? Deleting a locale will permanently delete all associated localized entries."
        loading={deleteLocaleMut.isPending}
        onConfirm={() => {
          if (!pendingDeleteLocale) return;
          deleteLocaleMut.mutate(pendingDeleteLocale.id);
        }}
      />
    </div>
  );
}
