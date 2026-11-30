import { t } from "@/i18n";
import { RapiMark } from "@/components/rapi-logo";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  HelpCircle,
  Plus,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, Switch, useToast } from "@/components/ui";
import { Tooltip } from "@/components/ui/tooltip";
import { api } from "@/lib/api";
import { cn, formatUptime } from "@/lib/utils";

export const BRANDING_STORAGE_KEY = "rapi.branding.logos.v1";
export const BRANDING_UPDATED_EVENT = "rapi-branding-updated";

export interface SavedBrandingLogos {
  menuLogoDataUrl: string | null;
  menuLogoFileName: string;
  authLogoDataUrl: string | null;
  authLogoFileName: string;
}

const DEFAULT_BRANDING: SavedBrandingLogos = {
  menuLogoDataUrl: null,
  menuLogoFileName: "logo.png",
  authLogoDataUrl: null,
  authLogoFileName: "logo.png",
};

export function loadSavedBranding(): SavedBrandingLogos {
  try {
    const raw = localStorage.getItem(BRANDING_STORAGE_KEY);
    if (!raw) return DEFAULT_BRANDING;
    const parsed = JSON.parse(raw) as Partial<SavedBrandingLogos>;
    return {
      menuLogoDataUrl: parsed.menuLogoDataUrl ?? null,
      menuLogoFileName: parsed.menuLogoFileName || "logo.png",
      authLogoDataUrl: parsed.authLogoDataUrl ?? null,
      authLogoFileName: parsed.authLogoFileName || "logo.png",
    };
  } catch {
    return DEFAULT_BRANDING;
  }
}

function DefaultRapiLogoTile() {
  return (
    <RapiMark className="h-10 w-10" />
  );
}

function BookSupportIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5 text-[#b7410e]" aria-hidden="true">
      <path
        d="M6.5 3.5H17.5C18.3284 3.5 19 4.17157 19 5V19C19 19.8284 18.3284 20.5 17.5 20.5H6.5C5.39543 20.5 4.5 19.6046 4.5 18.5V5.5C4.5 4.39543 5.39543 3.5 6.5 3.5Z"
        fill="currentColor"
      />
      <path
        d="M6.5 17.25H17.5V19H6.75C6.05964 19 5.5 18.4404 5.5 17.75C5.5 17.4739 5.94772 17.25 6.5 17.25Z"
        fill="white"
      />
    </svg>
  );
}

function GithubSupportIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 text-[#b7410e]" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.475 2 2 6.588 2 12.253C2 16.786 4.862 20.627 8.838 21.983C9.338 22.078 9.52 21.762 9.52 21.489C9.52 21.246 9.512 20.601 9.507 19.747C6.726 20.365 6.139 18.372 6.139 18.372C5.685 17.189 5.029 16.874 5.029 16.874C4.122 16.238 5.098 16.251 5.098 16.251C6.101 16.323 6.629 17.308 6.629 17.308C7.521 18.874 8.969 18.422 9.54 18.159C9.631 17.496 9.889 17.043 10.175 16.786C7.955 16.527 5.62 15.648 5.62 11.717C5.62 10.597 6.01 9.682 6.649 8.964C6.546 8.705 6.203 7.661 6.747 6.248C6.747 6.248 7.586 5.973 9.497 7.299C10.295 7.072 11.15 6.958 12 6.954C12.85 6.958 13.705 7.072 14.505 7.299C16.414 5.973 17.251 6.248 17.251 6.248C17.797 7.661 17.454 8.705 17.351 8.964C17.992 9.682 18.38 10.597 18.38 11.717C18.38 15.658 16.041 16.524 13.813 16.778C14.172 17.096 14.492 17.724 14.492 18.685C14.492 20.062 14.48 21.172 14.48 21.489C14.48 21.764 14.66 22.083 15.168 21.982C19.14 20.623 22 16.784 22 12.253C22 6.588 17.523 2 12 2Z"
      />
    </svg>
  );
}

function DiscordSupportIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 text-[#b7410e]" aria-hidden="true">
      <path d="M19.73 5.33A17.2 17.2 0 0 0 15.5 4a12.1 12.1 0 0 0-.54 1.12 15.93 15.93 0 0 0-5.92 0A12.1 12.1 0 0 0 8.5 4a17.27 17.27 0 0 0-4.24 1.33C1.57 9.4.84 13.37 1.2 17.29a17.46 17.46 0 0 0 5.2 2.66c.42-.58.79-1.2 1.11-1.85a11.3 11.3 0 0 1-1.75-.85c.15-.11.29-.22.43-.34a12.38 12.38 0 0 0 10.62 0c.14.12.28.23.43.34-.56.34-1.15.62-1.76.85.32.65.69 1.27 1.11 1.85a17.4 17.4 0 0 0 5.21-2.66c.43-4.54-.73-8.47-3.07-11.96ZM8.68 14.88c-1.02 0-1.85-.94-1.85-2.1s.81-2.1 1.85-2.1c1.04 0 1.87.95 1.85 2.1 0 1.16-.82 2.1-1.85 2.1Zm6.64 0c-1.02 0-1.85-.94-1.85-2.1s.81-2.1 1.85-2.1c1.04 0 1.87.95 1.85 2.1 0 1.16-.81 2.1-1.85 2.1Z" />
    </svg>
  );
}

const SUPPORT_CARDS = [
  {
    title: t("Documentation"),
    description: t("Guides and API reference"),
    href: "https://docs.strapi.io",
    icon: BookSupportIcon,
  },
  {
    title: t("GitHub issues"),
    description: t("Report a bug"),
    href: "https://github.com/strapi/strapi/issues",
    icon: GithubSupportIcon,
  },
  {
    title: t("GitHub discussions"),
    description: t("Ask a question or propose an idea"),
    href: "https://github.com/strapi/strapi/discussions",
    icon: GithubSupportIcon,
  },
  {
    title: t("Discord"),
    description: t("Talk to the community in real time"),
    href: "https://discord.strapi.io",
    icon: DiscordSupportIcon,
  },
];

export function SettingsOverviewPage() {
  const { pushToast } = useToast();

  const overviewQuery = useQuery({
    queryKey: ["system-overview"],
    queryFn: api.getSystemOverview,
  });

  const [savedBranding, setSavedBranding] = useState<SavedBrandingLogos>(() =>
    loadSavedBranding(),
  );
  const [draftBranding, setDraftBranding] = useState<SavedBrandingLogos>(() =>
    loadSavedBranding(),
  );
  const [isScrolled, setIsScrolled] = useState(false);
  const [logoModalTarget, setLogoModalTarget] = useState<"menu" | "auth" | null>(null);
  const [isGeneratingSnapshot, setIsGeneratingSnapshot] = useState(false);
  const [snapshotJson, setSnapshotJson] = useState<string | null>(null);
  const [snapshotCopied, setSnapshotCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 44);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isDirty = JSON.stringify(draftBranding) !== JSON.stringify(savedBranding);

  const handleSaveBranding = () => {
    if (!isDirty) return;
    try {
      localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(draftBranding));
      setSavedBranding(draftBranding);
      window.dispatchEvent(new Event(BRANDING_UPDATED_EVENT));
      pushToast({
        title: t("Saved administration branding"),
        description: t("Navigation and authentication logos updated."),
        tone: "success",
      });
    } catch (err) {
      pushToast({
        title: t("Could not save logo"),
        description: err instanceof Error ? err.message: t("Storage quota exceeded"),
        tone: "error",
      });
    }
  };

  const handleSelectLogoFile = (file: File) => {
    if (!logoModalTarget) return;
    if (file.size > 100 * 1024) {
      pushToast({
        title: t("File exceeds 100KB limit"),
        description: t("Max dimension: 750×750, Max file size: 100KB."),
        tone: "error",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        if (img.width > 750 || img.height > 750) {
          pushToast({
            title: t("Image dimensions exceed 750×750"),
            description: `Uploaded image is ${img.width}×${img.height}px.`,
            tone: "error",
          });
          return;
        }
        setDraftBranding((prev) =>
          logoModalTarget === "menu"
            ? { ...prev, menuLogoDataUrl: dataUrl, menuLogoFileName: file.name }
            : { ...prev, authLogoDataUrl: dataUrl, authLogoFileName: file.name },
        );
        setLogoModalTarget(null);
      };
      img.onerror = () => {
        pushToast({ title: t("Invalid image file"), tone: "error" });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleResetLogo = (target: "menu" | "auth") => {
    setDraftBranding((prev) =>
      target === "menu"
        ? { ...prev, menuLogoDataUrl: null, menuLogoFileName: "logo.png" }
        : { ...prev, authLogoDataUrl: null, authLogoFileName: "logo.png" },
    );
    setLogoModalTarget(null);
  };

  const handleGenerateSnapshot = async () => {
    setIsGeneratingSnapshot(true);
    setSnapshotCopied(false);
    try {
      const [overview, schemas, locales] = await Promise.all([
        api.getSystemOverview().catch(() => null),
        api.listSchemas().catch(() => null),
        api.listLocales().catch(() => []),
      ]);

      const snapshot = {
        dumpVersion: 1,
        generatedAt: new Date().toISOString(),
        rapi: {
          version: overview?.version ?? "unknown",
          environment: import.meta.env.MODE || "production",
        },
        system: {
          runtime: overview
            ? {
                sqliteJournalMode: overview.sqliteJournalMode,
                cacheBackend: overview.cacheBackend,
                queueBackend: overview.queueBackend,
                uptime: formatUptime(overview.uptimeSeconds),
              }
            : undefined,
        },
        database: {
          client: "sqlite",
          journalMode: overview?.sqliteJournalMode ?? "wal",
        },
        locales: locales.map((l) => ({
          code: l.code,
          name: l.name,
          isDefault: l.isDefault,
        })),
        schemas: schemas
          ? {
              contentTypes: schemas.contentTypes.map((ct) => ({
                uid: ct.uid,
                kind: ct.kind,
                draftAndPublish: ct.draftAndPublish,
                i18nEnabled: ct.i18nEnabled,
                fields: ct.fields.map((f) => ({
                  name: f.name,
                  type: f.fieldType,
                  required: Boolean(f.required),
                  unique: Boolean(f.unique),
                })),
              })),
              components: schemas.components.map((c) => ({
                uid: c.uid,
                category: c.category,
                fields: c.fields.map((f) => ({
                  name: f.name,
                  type: c.kind === "component" ? f.fieldType : f.fieldType,
                })),
              })),
            }
          : undefined,
      };

      setSnapshotJson(JSON.stringify(snapshot, null, 2));
    } catch (err) {
      pushToast({
        title: t("Failed to generate snapshot"),
        description: err instanceof Error ? err.message: t("Unexpected error"),
        tone: "error",
      });
    } finally {
      setIsGeneratingSnapshot(false);
    }
  };

  const handleCopySnapshot = async () => {
    if (!snapshotJson) return;
    try {
      await navigator.clipboard.writeText(snapshotJson);
      setSnapshotCopied(true);
      pushToast({ title: t("Copied diagnostic snapshot to clipboard"), tone: "success" });
      setTimeout(() => setSnapshotCopied(false), 2000);
    } catch {
      pushToast({ title: t("Could not copy to clipboard"), tone: "error" });
    }
  };

  const handleDownloadSnapshot = () => {
    if (!snapshotJson) return;
    const blob = new Blob([snapshotJson], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `diagnostic-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    pushToast({ title: t("Diagnostic snapshot downloaded"), tone: "success" });
  };

  const liveRuntimeSummary = overviewQuery.data
    ? `RAPI Engine v${overviewQuery.data.version} · SQLite ${overviewQuery.data.sqliteJournalMode.toUpperCase()} · Cache: ${overviewQuery.data.cacheBackend} · Uptime: ${formatUptime(overviewQuery.data.uptimeSeconds)}`
    : "Administration panel global environment";

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      {/* Compact Sticky Header when Scrolled (Matches Screenshot 2 top bar) */}
      {isScrolled && (
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#eaeaef] bg-white px-10 py-3 shadow-[0_1px_2px_rgba(33,33,52,0.03)]">
          <div>
            <div className="text-[18px] leading-6 font-bold tracking-[-0.01em] text-[#32324d]">
              {t("Overview")}
            </div>
            <p className="text-[12px] leading-4 text-[#666687]">
              {t("Administration panel's global information")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Tooltip content={liveRuntimeSummary}>
              <a
                href="https://docs.strapi.io"
                target="_blank"
                rel="noreferrer"
                aria-label={t("Documentation help")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
              >
                <HelpCircle className="h-4 w-4" />
              </a>
            </Tooltip>

            <button
              type="button"
              disabled={!isDirty}
              onClick={handleSaveBranding}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-[4px] border px-3.5 text-xs font-semibold transition-colors",
                isDirty
                  ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                  : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
              )}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
              <span>{t("Save")}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Expanded Page Header (Matches Screenshot 1) */}
        <div className="mb-7 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {t("Overview")}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">
              {t("Administration panel's global information")}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Tooltip content={liveRuntimeSummary}>
              <a
                href="https://docs.strapi.io"
                target="_blank"
                rel="noreferrer"
                aria-label={t("Documentation help")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
              >
                <HelpCircle className="h-4 w-4" />
              </a>
            </Tooltip>

            <button
              type="button"
              disabled={!isDirty}
              onClick={handleSaveBranding}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-[4px] border px-3.5 text-xs font-semibold transition-colors",
                isDirty
                  ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                  : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
              )}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
              <span>{t("Save")}</span>
            </button>
          </div>
        </div>

        {/* Cards Stack */}
        <div className="space-y-6">
          {/* =============================================================== */}
          {/* Card 1: Details                                                 */}
          {/* =============================================================== */}
          <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">{t("Details")}</h2>

            <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                  {t("RAPI VERSION")}
                </div>
                <Tooltip content={liveRuntimeSummary}>
                  <div className="mt-1 inline-block text-[13px] text-[#32324d]">0.0.1</div>
                </Tooltip>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                  {t("RUST VERSION")}
                </div>
                <div className="mt-1 text-[13px] text-[#32324d]">1.96.0</div>
              </div>
            </div>
          </section>

          {/* =============================================================== */}
          {/* Card 2: Plan                                                    */}
          {/* =============================================================== */}
          <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">{t("Plan")}</h2>
            <div className="mt-4">
              <div className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                {t("CURRENT PLAN")}
              </div>
              <div className="mt-1 text-[13px] text-[#32324d]">{t("Community")}</div>
            </div>
          </section>

          {/* =============================================================== */}
          {/* Card 3: Customization (Menu logo & Auth logo)                   */}
          {/* =============================================================== */}
          <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">{t("Customization")}</h2>
            <p className="mt-0.5 text-[12px] text-[#666687]">
              Max dimension: 750×750, Max file size: 100KB
            </p>

            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Menu logo */}
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Menu logo")}
                </label>

                <div className="flex h-[168px] flex-col items-center justify-center rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] px-4">
                  {draftBranding.menuLogoDataUrl ? (
                    <img
                      src={draftBranding.menuLogoDataUrl}
                      alt={t("Menu logo preview")}
                      className="h-10 w-10 rounded-[8px] object-contain"
                    />
                  ) : (
                    <DefaultRapiLogoTile />
                  )}

                  <button
                    type="button"
                    onClick={() => setLogoModalTarget("menu")}
                    aria-label={t("Change menu logo")}
                    className="mt-2.5 inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-colors hover:border-[#b7410e] hover:text-[#b7410e] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </button>

                  <span className="mt-2 max-w-full truncate text-[11px] text-[#666687]">
                    {draftBranding.menuLogoFileName}
                  </span>
                </div>

                <p className="mt-1.5 text-[12px] text-[#666687]">
                  {t("Replace the logo in the main navigation")}
                </p>
              </div>

              {/* Auth logo */}
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Auth logo")}
                </label>

                <div className="flex h-[168px] flex-col items-center justify-center rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] px-4">
                  {draftBranding.authLogoDataUrl ? (
                    <img
                      src={draftBranding.authLogoDataUrl}
                      alt={t("Auth logo preview")}
                      className="h-10 w-10 rounded-[8px] object-contain"
                    />
                  ) : (
                    <DefaultRapiLogoTile />
                  )}

                  <button
                    type="button"
                    onClick={() => setLogoModalTarget("auth")}
                    aria-label={t("Change auth logo")}
                    className="mt-2.5 inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-colors hover:border-[#b7410e] hover:text-[#b7410e] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </button>

                  <span className="mt-2 max-w-full truncate text-[11px] text-[#666687]">
                    {draftBranding.authLogoFileName}
                  </span>
                </div>

                <p className="mt-1.5 text-[12px] text-[#666687]">
                  {t("Replace the logo in the authentication pages")}
                </p>
              </div>
            </div>
          </section>

          {/* =============================================================== */}
          {/* Card 4: Support & Diagnostic Snapshot (Matches Screenshot 2)    */}
          {/* =============================================================== */}
          <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">{t("Support")}</h2>
            <p className="mt-0.5 text-[12px] text-[#666687]">
              {t("Ask a question, report a bug, or contribute to the Strapi community.")}
            </p>

            <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-stretch">
              {/* Left 2x2 Community Cards Grid */}
              <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
                {SUPPORT_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <a
                      key={card.title}
                      href={card.href}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex flex-col justify-between rounded-[4px] border border-[#eaeaef] bg-white p-5 transition-colors hover:border-[#f4cab6] hover:bg-[#fafafd]"
                    >
                      <div className="flex items-start justify-between">
                        <Icon />
                        <ExternalLink className="h-3.5 w-3.5 text-[#8e8ea9] transition-colors group-hover:text-[#b7410e]" />
                      </div>

                      <div className="mt-3.5">
                        <div className="text-[14px] leading-5 font-bold text-[#32324d]">
                          {card.title}
                        </div>
                        <div className="mt-0.5 text-[12px] text-[#666687]">
                          {card.description}
                        </div>
                      </div>
                    </a>
                  );
                })}
              </div>

              {/* Vertical Divider */}
              <div className="hidden w-px bg-[#eaeaef] lg:block" />

              {/* Right Diagnostic Snapshot Column */}
              <div className="flex flex-col justify-center lg:w-[340px] lg:pl-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                  {t("DIAGNOSTIC SNAPSHOT")}
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-[#32324d]">
                  Reporting a bug? Generate a snapshot of your app&apos;s structure so the issue can
                  be reproduced.
                </p>
                <button
                  type="button"
                  disabled={isGeneratingSnapshot}
                  onClick={handleGenerateSnapshot}
                  className="mt-4 inline-flex h-9 w-fit items-center justify-center rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
                >
                  {isGeneratingSnapshot ? "Generating..." : "Generate snapshot"}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Diagnostic Snapshot Modal (Matches Screenshot pixel-for-pixel) */}
      <Dialog
        open={Boolean(snapshotJson)}
        onOpenChange={(open) => {
          if (!open) setSnapshotJson(null);
        }}
      >
        <DialogContent
          hideHeader
          title={t("Diagnostic snapshot")}
          overlayClassName="z-[60] bg-[#212134]/25"
          className="z-[70] max-w-[740px] overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.16)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#eaeaef] bg-white px-6 py-4">
            <h3 className="text-[15px] leading-6 font-bold text-[#32324d]">
              {t("Diagnostic snapshot")}
            </h3>
            <button
              type="button"
              onClick={() => setSnapshotJson(null)}
              aria-label={t("Close diagnostic snapshot modal")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="bg-white px-6 py-5">
            <p className="text-[13px] leading-relaxed text-[#32324d]">
              This snapshot describes how your project is built so a third party can reproduce the
              bug locally. It does not contain any of your app&apos;s content and no credentials.
            </p>

            <div className="mt-4 mb-1.5 text-[10px] font-bold uppercase tracking-[0.05em] text-[#32324d]">
              {t("PAYLOAD")}
            </div>

            <div className="max-h-[256px] overflow-auto rounded-[4px] bg-[#212134] px-5 py-4">
              <pre className="font-mono text-[12px] leading-[1.6] text-[#f6f6f9]">
                <code>{snapshotJson}</code>
              </pre>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-[#eaeaef] bg-[#f6f6f9]/80 px-6 py-3.5">
            <button
              type="button"
              onClick={() => setSnapshotJson(null)}
              className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
            >
              {t("Cancel")}
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopySnapshot}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-4 text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#fbe5da] cursor-pointer"
              >
                {snapshotCopied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{snapshotCopied ? "Copied" : "Copy"}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadSnapshot}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t("Download")}</span>
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Change Logo Dialog */}
      <Dialog
        open={Boolean(logoModalTarget)}
        onOpenChange={(open) => !open && setLogoModalTarget(null)}
      >
        <DialogContent
          title={logoModalTarget === "auth" ? "Change auth logo" : "Change menu logo"}
          className="max-w-[480px]"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleSelectLogoFile(file);
              e.currentTarget.value = "";
            }}
          />

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) handleSelectLogoFile(file);
            }}
            className="flex flex-col items-center justify-center rounded-[4px] border-2 border-dashed border-[#dcdce4] bg-[#f6f6f9] px-6 py-9 text-center"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#fdf2ed] text-[#b7410e]">
              <Upload className="h-5 w-5" />
            </div>
            <p className="text-[13px] font-semibold text-[#32324d]">
              {t("Drag & drop your logo here or browse files")}
            </p>
            <p className="mt-1 text-[11px] text-[#666687]">
              PNG, SVG, JPG, or WebP · Max 750×750px · Max 100KB
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex h-8 items-center rounded-[4px] bg-[#b7410e] px-3.5 text-xs font-semibold text-white hover:bg-[#9a350a] cursor-pointer"
            >
              {t("Browse files")}
            </button>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-[#eaeaef] pt-4">
            <button
              type="button"
              onClick={() => logoModalTarget && handleResetLogo(logoModalTarget)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#dcdce4] bg-white px-3 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#666687]" />
              <span>{t("Reset to default")}</span>
            </button>

            <button
              type="button"
              onClick={() => setLogoModalTarget(null)}
              className="inline-flex h-8 items-center rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
            >
              {t("Cancel")}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const MEDIA_SETTINGS_KEY = "rapi_media_library_settings";

interface MediaSettings {
  responsiveDimensions: boolean;
  sizeOptimization: boolean;
  autoOrientation: boolean;
}

function loadMediaSettings(): MediaSettings {
  try {
    const raw = localStorage.getItem(MEDIA_SETTINGS_KEY);
    if (raw) return { responsiveDimensions: true, sizeOptimization: true, autoOrientation: false, ...JSON.parse(raw) };
  } catch {
    // ignore unavailable/corrupt storage
  }
  return { responsiveDimensions: true, sizeOptimization: true, autoOrientation: false };
}

export function MediaLibrarySettingsPage() {
  const { pushToast } = useToast();
  const [initialSettings] = useState(loadMediaSettings);
  const [responsiveDimensions, setResponsiveDimensions] = useState(initialSettings.responsiveDimensions);
  const [sizeOptimization, setSizeOptimization] = useState(initialSettings.sizeOptimization);
  const [autoOrientation, setAutoOrientation] = useState(initialSettings.autoOrientation);

  const saveSettings = () => {
    const settings = { responsiveDimensions, sizeOptimization, autoOrientation };
    try {
      localStorage.setItem(MEDIA_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // settings remain in memory for this session
    }
    pushToast({ title: t("Media Library settings saved"), tone: "success" });
  };

  return (
    <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
      <div className="mb-7 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
            {t("Media Library")}
          </h1>
          <p className="mt-1 text-[14px] text-[#666687]">
            {t("Configure the settings for the Media Library")}
          </p>
        </div>

        <button
          type="button"
          onClick={saveSettings}
          className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#b7410e] px-3.5 text-xs font-semibold text-white hover:bg-[#9a350a] cursor-pointer"
        >
          <Check className="h-3.5 w-3.5" />
          <span>{t("Save")}</span>
        </button>
      </div>

      <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
        <h2 className="text-[16px] font-semibold text-[#32324d]">{t("Asset management")}</h2>

        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="flex items-start justify-between gap-4 rounded-[4px] border border-[#eaeaef] p-4">
            <div>
              <div className="text-[13px] font-bold text-[#32324d]">
                {t("Responsive friendly upload")}
              </div>
              <p className="mt-1 text-[12px] text-[#666687]">
                {t("Automatically generates multiple formats (large, medium, small, thumbnail) of an asset.")}
              </p>
            </div>
            <Switch
              checked={responsiveDimensions}
              onCheckedChange={setResponsiveDimensions}
            />
          </div>

          <div className="flex items-start justify-between gap-4 rounded-[4px] border border-[#eaeaef] p-4">
            <div>
              <div className="text-[13px] font-bold text-[#32324d]">{t("Size optimization")}</div>
              <p className="mt-1 text-[12px] text-[#666687]">
                {t("Enabling this option will reduce the image size and slightly reduce its quality.")}
              </p>
            </div>
            <Switch checked={sizeOptimization} onCheckedChange={setSizeOptimization} />
          </div>

          <div className="flex items-start justify-between gap-4 rounded-[4px] border border-[#eaeaef] p-4">
            <div>
              <div className="text-[13px] font-bold text-[#32324d]">{t("Auto orientation")}</div>
              <p className="mt-1 text-[12px] text-[#666687]">
                {t("Enabling this option will automatically rotate the image according to EXIF orientation tag.")}
              </p>
            </div>
            <Switch checked={autoOrientation} onCheckedChange={setAutoOrientation} />
          </div>
        </div>
      </section>
    </div>
  );
}

export function InstalledPluginsSettingsPage() {
  const plugins = [
    {
      name: "Content-Type Builder",
      description: t("Modelize the data structure of your API. Create new fields and relations in just a minute."),
    },
    {
      name: "Media Library",
      description: t("Upload and manage images, videos, audio, and documents with responsive derivatives."),
    },
    {
      name: "Internationalization (i18n)",
      description: t("Create, read, update, and publish localized content across multiple languages."),
    },
    {
      name: "Users & Permissions",
      description: t("Protect your API with a full authentication process based on JWT and role-based permissions."),
    },
    {
      name: "Email",
      description: t("Configure transactional email providers and test delivery directly from the admin panel."),
    },
  ];

  return (
    <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
      <div className="mb-7 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
            {t("Plugins")}
          </h1>
          <p className="mt-1 text-[14px] text-[#666687]">
            {t("List of the installed plugins in the project.")}
          </p>
        </div>

        <Link
          to="/marketplace"
          className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-3.5 text-xs font-semibold text-[#b7410e] hover:bg-[#fbe5da]"
        >
          <span>{t("Open Marketplace")}</span>
        </Link>
      </div>

      <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
            <tr>
              <th className="px-6 py-3.5">{t("Name")}</th>
              <th className="px-6 py-3.5">{t("Description")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f0f0f5]">
            {plugins.map((p) => (
              <tr key={p.name} className="hover:bg-[#fafafd]">
                <td className="px-6 py-4 font-bold text-[#32324d] whitespace-nowrap">{p.name}</td>
                <td className="px-6 py-4 text-[#666687]">{p.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
