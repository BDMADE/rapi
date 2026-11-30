import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Loader2,
  Minus,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Checkbox, ConfirmDialog, Switch, useToast } from "@/components/ui";
import {
  api,
  type ContentTypeSchema,
  type WebhookDeliveryDto,
  type WebhookDto,
} from "@/lib/api";
import { cn } from "@/lib/utils";

const GRANULAR_WEBHOOK_STORAGE_KEY = "rapi.webhooks.granularEvents.v1";

const COMMON_HTTP_HEADERS = [
  "Accept",
  "Accept-Charset",
  "Accept-Encoding",
  "Accept-Language",
  "Authorization",
  "Cache-Control",
  "Content-Type",
  "Origin",
  "Referer",
  "User-Agent",
  "X-Api-Key",
  "X-Forwarded-Host",
  "X-Rapi-Signature",
  "X-Requested-With",
  "X-Webhook-Secret",
];

type EntryEventVerb = "create" | "update" | "delete" | "publish" | "unpublish";
type MediaEventVerb = "create" | "update" | "delete";

const ENTRY_VERBS: { verb: EntryEventVerb; label: string }[] = [
  { verb: "create", label: t("CREATE") },
  { verb: "update", label: t("UPDATE") },
  { verb: "delete", label: "DELETE" },
  { verb: "publish", label: t("PUBLISH") },
  { verb: "unpublish", label: t("UNPUBLISH") },
];

const MEDIA_VERBS: MediaEventVerb[] = ["create", "update", "delete"];

interface HeaderDraftRow {
  id: string;
  key: string;
  value: string;
}

function loadGranularWebhookSelections(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(GRANULAR_WEBHOOK_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string[]>;
  } catch {
    return {};
  }
}

function saveGranularWebhookSelection(webhookId: string, cellKeys: string[]) {
  try {
    const all = loadGranularWebhookSelections();
    all[webhookId] = cellKeys;
    localStorage.setItem(GRANULAR_WEBHOOK_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }
}

function removeGranularWebhookSelection(webhookId: string) {
  try {
    const all = loadGranularWebhookSelections();
    if (webhookId in all) {
      delete all[webhookId];
      localStorage.setItem(GRANULAR_WEBHOOK_STORAGE_KEY, JSON.stringify(all));
    }
  } catch {
    // ignore
  }
}

// ============================================================================
// Strapi Empty-State Stacked Documents Illustration (Matches Screenshot 1)
// ============================================================================

function EmptyDocumentsIllustration() {
  return (
    <svg
      viewBox="0 0 160 96"
      fill="none"
      className="mx-auto h-[84px] w-[144px]"
      aria-hidden="true"
    >
      {/* Decorative Lavender Motion Pills */}
      <rect x="22" y="26" width="26" height="5" rx="2.5" fill="#fbe5da" />
      <rect x="14" y="42" width="34" height="6" rx="3" fill="#fbe5da" />
      <rect x="30" y="58" width="20" height="5" rx="2.5" fill="#ebebf8" />

      <rect x="108" y="24" width="28" height="5" rx="2.5" fill="#fbe5da" />
      <rect x="112" y="38" width="22" height="5" rx="2.5" fill="#ebebf8" />
      <rect x="108" y="52" width="32" height="6" rx="3" fill="#fbe5da" />

      {/* Back Tilted Document Card */}
      <g transform="rotate(-7 68 48)">
        <rect
          x="46"
          y="18"
          width="42"
          height="54"
          rx="3"
          fill="#fdf2ed"
          stroke="#9794ff"
          strokeWidth="1.5"
        />
        <line x1="54" y1="30" x2="78" y2="30" stroke="#b4b2ff" strokeWidth="2" strokeLinecap="round" />
        <line x1="54" y1="38" x2="80" y2="38" stroke="#b4b2ff" strokeWidth="2" strokeLinecap="round" />
        <line x1="54" y1="46" x2="74" y2="46" stroke="#b4b2ff" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Front Crisp Document Card with Folded Corner */}
      <path
        d="M64 16H94L104 26V68C104 69.6569 102.657 71 101 71H64C62.3431 71 61 69.6569 61 68V19C61 17.3431 62.3431 16 64 16Z"
        fill="white"
        stroke="#8b88ff"
        strokeWidth="1.6"
      />
      <path
        d="M94 16V24C94 25.1046 94.8954 26 96 26H104"
        stroke="#8b88ff"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <line x1="69" y1="31" x2="95" y2="31" stroke="#a5a3ff" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="69" y1="39" x2="95" y2="39" stroke="#a5a3ff" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="69" y1="47" x2="95" y2="47" stroke="#a5a3ff" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="69" y1="55" x2="87" y2="55" stroke="#a5a3ff" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="69" y1="62" x2="82" y2="62" stroke="#c6c5ff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ============================================================================
// Header Key Combobox (Supports selecting common HTTP header OR typing custom)
// ============================================================================

function HeaderKeyCombobox({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return COMMON_HTTP_HEADERS;
    return COMMON_HTTP_HEADERS.filter((h) => h.toLowerCase().includes(q));
  }, [value]);

  return (
    <div ref={containerRef} className="relative">
      <div
        className={cn(
          "flex h-10 w-full items-center rounded-[4px] border bg-white pr-2.5 pl-3.5 transition-colors",
          open ? "border-[#b7410e] ring-1 ring-[#b7410e]" : "border-[#dcdce4]",
        )}
      >
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            if (!open) setOpen(true);
          }}
          className="w-full bg-transparent text-[13px] text-[#32324d] focus:outline-none"
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((o) => !o)}
          aria-label={t("Toggle header suggestions")}
          className="ml-1 inline-flex h-6 w-6 shrink-0 items-center justify-center text-[#666687] hover:text-[#32324d] cursor-pointer"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      {open && filtered.length > 0 && (
        <div className="absolute right-0 left-0 z-30 mt-1 max-h-52 overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white py-1 shadow-[0_4px_16px_rgba(33,33,52,0.12)]">
          {filtered.map((headerName) => (
            <button
              key={headerName}
              type="button"
              onClick={() => {
                onChange(headerName);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center px-3.5 py-2 text-left text-[13px] transition-colors cursor-pointer",
                headerName.toLowerCase() === value.trim().toLowerCase()
                  ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                  : "text-[#32324d] hover:bg-[#fdf2ed]",
              )}
            >
              {headerName}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Page 1: Webhooks List Page (`/settings/webhooks`) — Matches Screenshot 1
// ============================================================================

export function WebhooksPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const webhooksQuery = useQuery({
    queryKey: ["webhooks"],
    queryFn: api.listWebhooks,
  });

  const webhooks = webhooksQuery.data ?? [];
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [pendingDeleteWebhook, setPendingDeleteWebhook] = useState<WebhookDto | null>(null);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);

  const toggleEnabledMut = useMutation({
    mutationFn: ({ id, isEnabled }: { id: string; isEnabled: boolean }) =>
      api.updateWebhook(id, { isEnabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["webhooks"] });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Could not update webhook status"), description: e.message, tone: "error" }),
  });

  const deleteMut = useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) {
        await api.deleteWebhook(id);
        removeGranularWebhookSelection(id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["webhooks"] });
      queryClient.invalidateQueries({ queryKey: ["system-overview"] });
      setPendingDeleteWebhook(null);
      setBulkDeleteConfirmOpen(false);
      setSelectedIds(new Set());
      pushToast({ title: t("Webhook deleted"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Delete failed"), description: e.message, tone: "error" }),
  });

  const allSelected = webhooks.length > 0 && webhooks.every((w) => selectedIds.has(w.id));

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header */}
        <div className="mb-7 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {t("Webhooks")}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">{t("Get POST changes notifications")}</p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <a
              href="https://docs.strapi.io/user-docs/settings/webhooks"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Webhooks documentation")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              onClick={() => navigate("/settings/webhooks/create")}
              className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.3} />
              <span>{t("Create new webhook")}</span>
            </button>
          </div>
        </div>

        {/* Bulk Action Bar when rows are selected */}
        {selectedIds.size > 0 && (
          <div className="mb-4 flex items-center gap-3">
            <span className="text-[13px] text-[#666687]">
              {selectedIds.size} {selectedIds.size === 1 ? "webhook" : "webhooks"} selected
            </span>
            <button
              type="button"
              onClick={() => setBulkDeleteConfirmOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#f5c0b8] bg-[#fcecea] px-3 text-xs font-bold text-[#d02b20] hover:bg-[#f9d7d3] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t("Delete")}</span>
            </button>
          </div>
        )}

        {/* Main Card: Empty State (Screenshot 1) or Webhooks Table */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {webhooksQuery.isLoading ? (
            <div className="px-6 py-16 text-center text-[13px] text-[#666687]">
              {t("Loading webhooks...")}
            </div>
          ) : webhooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <EmptyDocumentsIllustration />

              <p className="mt-4 text-[14px] font-medium text-[#666687]">{t("No webhooks found")}</p>

              <button
                type="button"
                onClick={() => navigate("/settings/webhooks/create")}
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-4 text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#fbe5da] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
                <span>{t("Create new webhook")}</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="w-[52px] px-5 py-4">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={(v) => {
                          if (v) setSelectedIds(new Set(webhooks.map((w) => w.id)));
                          else setSelectedIds(new Set());
                        }}
                        className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                      />
                    </th>
                    <th className="w-[260px] px-4 py-4">{t("NAME")}</th>
                    <th className="px-4 py-4">{t("URL")}</th>
                    <th className="w-[150px] px-4 py-4">{t("ENABLED")}</th>
                    <th className="w-[110px] px-6 py-4 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                  {webhooks.map((w) => {
                    const checked = selectedIds.has(w.id);
                    return (
                      <tr
                        key={w.id}
                        onClick={() => navigate(`/settings/webhooks/${w.id}`)}
                        className="cursor-pointer transition-colors hover:bg-[#fafafd]"
                      >
                        <td
                          className="px-5 py-4"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(v) => {
                              setSelectedIds((prev) => {
                                const next = new Set(prev);
                                if (v) next.add(w.id);
                                else next.delete(w.id);
                                return next;
                              });
                            }}
                            className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                          />
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#32324d] whitespace-nowrap">
                          {w.name}
                        </td>
                        <td className="max-w-[440px] truncate px-4 py-4 text-[#32324d]">
                          {w.url}
                        </td>
                        <td
                          className="px-4 py-4"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Switch
                            checked={w.isEnabled}
                            onCheckedChange={(next) =>
                              toggleEnabledMut.mutate({ id: w.id, isEnabled: next })
                            }
                          />
                        </td>
                        <td
                          className="px-6 py-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => navigate(`/settings/webhooks/${w.id}`)}
                              aria-label={`Edit ${w.name}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setPendingDeleteWebhook(w)}
                              aria-label={`Delete ${w.name}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Single Webhook Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingDeleteWebhook)}
        onOpenChange={(open) => {
          if (!open && !deleteMut.isPending) setPendingDeleteWebhook(null);
        }}
        title={pendingDeleteWebhook ? `Delete ${pendingDeleteWebhook.name}?` : "Delete webhook?"}
        description={t("Are you sure you want to delete the selected webhook?")}
        loading={deleteMut.isPending}
        onConfirm={() => {
          if (!pendingDeleteWebhook) return;
          deleteMut.mutate([pendingDeleteWebhook.id]);
        }}
      />

      {/* Bulk Webhook Delete Confirmation */}
      <ConfirmDialog
        open={bulkDeleteConfirmOpen}
        onOpenChange={(open) => {
          if (!open && !deleteMut.isPending) setBulkDeleteConfirmOpen(false);
        }}
        title={`Delete ${selectedIds.size} ${selectedIds.size === 1 ? "item" : "items"}?`}
        description={t("Are you sure you want to delete the selected webhooks?")}
        loading={deleteMut.isPending}
        onConfirm={() => deleteMut.mutate(Array.from(selectedIds))}
      />
    </div>
  );
}

// ============================================================================
// Page 2: Create / Edit Webhook Page (`/settings/webhooks/create` & `/:id`)
// Matches Screenshot 2 pixel-for-pixel
// ============================================================================

export function WebhookEditorPage() {
  const { webhookId } = useParams<{ webhookId?: string }>();
  const isCreateMode = !webhookId;
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [isScrolled, setIsScrolled] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [headerRows, setHeaderRows] = useState<HeaderDraftRow[]>([
    { id: "hdr-0", key: "", value: "" },
  ]);
  // Granular cell keys:
  //   Content-type cells: `ct:${schema.uid}:${verb}`
  //   Media cells:        `media:${verb}`
  const [checkedCells, setCheckedCells] = useState<Set<string>>(new Set());
  const [initialSnapshot, setInitialSnapshot] = useState<string>("");
  const [submittedAttempt, setSubmittedAttempt] = useState(false);
  const [lastTriggerResult, setLastTriggerResult] = useState<WebhookDeliveryDto | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 44);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const schemasQuery = useQuery({
    queryKey: ["schemas-catalog"],
    queryFn: api.listSchemas,
  });

  const webhooksQuery = useQuery({
    queryKey: ["webhooks"],
    queryFn: api.listWebhooks,
    enabled: !isCreateMode,
  });

  // Order content types just like Screenshot 2: Collection Types first, then Single Types
  const orderedSchemas = useMemo<ContentTypeSchema[]>(() => {
    const list = schemasQuery.data?.contentTypes ?? [];
    const collections = list.filter((s) => s.kind === "collectionType");
    const singles = list.filter((s) => s.kind === "singleType");
    return [...collections, ...singles];
  }, [schemasQuery.data?.contentTypes]);

  const existingWebhook = useMemo(
    () => (webhooksQuery.data ?? []).find((w) => w.id === webhookId) ?? null,
    [webhooksQuery.data, webhookId],
  );

  // Initialize initial snapshot in create mode once schemas load
  useEffect(() => {
    if (isCreateMode && !initialSnapshot) {
      setInitialSnapshot(
        JSON.stringify({
          name: "",
          url: "",
          headers: [{ key: "", value: "" }],
          cells: [],
        }),
      );
    }
  }, [isCreateMode, initialSnapshot]);

  // Hydrate form when editing an existing webhook
  useEffect(() => {
    if (isCreateMode || !existingWebhook || orderedSchemas.length === 0) return;

    const entries = Object.entries(existingWebhook.headers ?? {});
    const hydratedHeaders: HeaderDraftRow[] =
      entries.length > 0
        ? entries.map(([k, v], idx) => ({ id: `hdr-${idx}`, key: k, value: v }))
        : [{ id: "hdr-0", key: "", value: "" }];

    // Restore granular per-content-type cells if saved locally, otherwise expand backend events
    const savedGranular = loadGranularWebhookSelections()[existingWebhook.id];
    const nextCells = new Set<string>();

    if (savedGranular && savedGranular.length > 0) {
      for (const cell of savedGranular) nextCells.add(cell);
    } else {
      for (const ev of existingWebhook.events) {
        if (ev === "*") {
          for (const s of orderedSchemas) {
            for (const { verb } of ENTRY_VERBS) {
              if ((verb === "publish" || verb === "unpublish") && !s.draftAndPublish) continue;
              nextCells.add(`ct:${s.uid}:${verb}`);
            }
          }
          for (const mv of MEDIA_VERBS) nextCells.add(`media:${mv}`);
        } else if (ev.startsWith("entry.")) {
          const verb = ev.slice("entry.".length) as EntryEventVerb;
          for (const s of orderedSchemas) {
            if ((verb === "publish" || verb === "unpublish") && !s.draftAndPublish) continue;
            nextCells.add(`ct:${s.uid}:${verb}`);
          }
        } else if (ev.startsWith("media.")) {
          const mv = ev.slice("media.".length) as MediaEventVerb;
          nextCells.add(`media:${mv}`);
        }
      }
    }

    setName(existingWebhook.name);
    setUrl(existingWebhook.url);
    setHeaderRows(hydratedHeaders);
    setCheckedCells(nextCells);
    setInitialSnapshot(
      JSON.stringify({
        name: existingWebhook.name,
        url: existingWebhook.url,
        headers: hydratedHeaders.map((h) => ({ key: h.key, value: h.value })),
        cells: Array.from(nextCells).sort(),
      }),
    );
  }, [isCreateMode, existingWebhook, orderedSchemas]);

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        name,
        url,
        headers: headerRows.map((h) => ({ key: h.key, value: h.value })),
        cells: Array.from(checkedCells).sort(),
      }),
    [name, url, headerRows, checkedCells],
  );

  const isDirty = Boolean(initialSnapshot) && currentSnapshot !== initialSnapshot;

  // Helpers for `Events` hierarchical matrix
  const getValidCellsForVerb = (verb: EntryEventVerb): string[] =>
    orderedSchemas
      .filter((s) => (verb === "publish" || verb === "unpublish" ? s.draftAndPublish : true))
      .map((s) => `ct:${s.uid}:${verb}`);

  const allEntryCellKeys = useMemo(
    () => ENTRY_VERBS.flatMap(({ verb }) => getValidCellsForVerb(verb)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orderedSchemas],
  );

  const allMediaCellKeys = useMemo(
    () => MEDIA_VERBS.map((mv) => `media:${mv}`),
    [],
  );

  const toggleCellSet = (keys: string[], shouldCheck: boolean) => {
    setCheckedCells((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (shouldCheck) next.add(k);
        else next.delete(k);
      }
      return next;
    });
  };

  // Convert granular UI cells -> valid backend `SUPPORTED_WEBHOOK_EVENTS` array
  const buildBackendEventsPayload = (): string[] => {
    const out = new Set<string>();
    for (const key of checkedCells) {
      if (key.startsWith("ct:")) {
        const parts = key.split(":");
        const verb = parts[parts.length - 1];
        out.add(`entry.${verb}`);
      } else if (key === "media:create") {
        out.add("media.create");
      } else if (key === "media:delete") {
        out.add("media.delete");
      } else if (key === "media:update") {
        // Backend `SUPPORTED_WEBHOOK_EVENTS` supports `media.create` / `media.delete`
        out.add("media.create");
      }
    }
    return Array.from(out);
  };

  const buildHeadersRecord = (): Record<string, string> => {
    const record: Record<string, string> = {};
    for (const row of headerRows) {
      const k = row.key.trim();
      if (k) {
        record[k] = row.value;
      }
    }
    return record;
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const payloadEvents = buildBackendEventsPayload();
      const payloadHeaders = buildHeadersRecord();
      const granularArray = Array.from(checkedCells).sort();

      if (isCreateMode) {
        const created = await api.createWebhook({
          name: name.trim(),
          url: url.trim(),
          headers: payloadHeaders,
          events: payloadEvents,
          isEnabled: true,
        });
        saveGranularWebhookSelection(created.id, granularArray);
        return { mode: "create" as const, webhook: created };
      }

      const updated = await api.updateWebhook(webhookId!, {
        name: name.trim(),
        url: url.trim(),
        headers: payloadHeaders,
        events: payloadEvents,
      });
      saveGranularWebhookSelection(updated.id, granularArray);
      return { mode: "update" as const, webhook: updated };
    },
    onSuccess: ({ mode, webhook }) => {
      queryClient.invalidateQueries({ queryKey: ["webhooks"] });
      queryClient.invalidateQueries({ queryKey: ["system-overview"] });
      setInitialSnapshot(currentSnapshot);
      pushToast({
        title: mode === "create" ? "Webhook created" : "Webhook saved",
        tone: "success",
      });
      if (mode === "create") {
        navigate(`/settings/webhooks/${webhook.id}`, { replace: true });
      }
    },
    onError: (e: Error) =>
      pushToast({ title: t("Could not save webhook"), description: e.message, tone: "error" }),
  });

  const triggerMut = useMutation({
    mutationFn: () => api.triggerWebhook(webhookId!),
    onSuccess: (delivery) => {
      setLastTriggerResult(delivery);
      pushToast({
        title: delivery.success
          ? `Trigger succeeded (HTTP ${delivery.statusCode ?? 200})`
          : `Trigger failed (${delivery.statusCode ? `HTTP ${delivery.statusCode}` : "Unreachable"})`,
        tone: delivery.success ? "success" : "error",
      });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Trigger failed"), description: e.message, tone: "error" }),
  });

  const handleSave = () => {
    setSubmittedAttempt(true);
    if (!name.trim()) {
      pushToast({ title: t("Webhook name is required"), tone: "error" });
      return;
    }
    if (!url.trim()) {
      pushToast({ title: t("Webhook URL is required"), tone: "error" });
      return;
    }
    if (checkedCells.size === 0) {
      pushToast({ title: t("Select at least one event"), tone: "error" });
      return;
    }
    saveMut.mutate();
  };

  const canTrigger = !isCreateMode && !isDirty && !triggerMut.isPending;
  const canSave = isDirty && !saveMut.isPending;
  const pageTitle = isCreateMode
    ? "Create a webhook"
    : name.trim() || existingWebhook?.name || "Edit webhook";

  const isAllEntryChecked =
    allEntryCellKeys.length > 0 && allEntryCellKeys.every((k) => checkedCells.has(k));
  const isAllMediaChecked =
    allMediaCellKeys.length > 0 && allMediaCellKeys.every((k) => checkedCells.has(k));

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      {/* Sticky Compact Header on Scroll */}
      {isScrolled && (
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#eaeaef] bg-white px-10 py-3 shadow-[0_1px_2px_rgba(33,33,52,0.03)]">
          <div className="flex items-center gap-3">
            <Link
              to="/settings/webhooks"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b7410e] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t("Back")}</span>
            </Link>
            <span className="text-[18px] leading-6 font-bold tracking-[-0.01em] text-[#32324d]">
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://docs.strapi.io/user-docs/settings/webhooks"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Webhooks documentation")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              disabled={!canTrigger}
              onClick={() => canTrigger && triggerMut.mutate()}
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-[4px] border px-3.5 text-xs font-semibold transition-colors",
                canTrigger
                  ? "border-[#f4cab6] bg-[#fdf2ed] text-[#b7410e] hover:bg-[#fbe5da] cursor-pointer"
                  : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
              )}
            >
              {triggerMut.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play
                  className={cn(
                    "h-3 w-3",
                    canTrigger ? "fill-[#b7410e] text-[#b7410e]" : "fill-[#4a4a6a] text-[#4a4a6a]",
                  )}
                />
              )}
              <span>{t("Trigger")}</span>
            </button>

            <button
              type="button"
              disabled={!canSave}
              onClick={handleSave}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-[4px] border px-3.5 text-xs font-semibold transition-colors",
                canSave
                  ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                  : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
              )}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
              <span>{saveMut.isPending ? "Saving..." : "Save"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <div className="mx-auto max-w-[1200px] px-10 pt-6 pb-14">
        {/* Expanded Top Header (Matches Screenshot 2) */}
        <div className="mb-7">
          <Link
            to="/settings/webhooks"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b7410e] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t("Back")}</span>
          </Link>

          <div className="mt-2 flex items-center justify-between gap-4">
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {pageTitle}
            </h1>

            <div className="flex items-center gap-2">
              <a
                href="https://docs.strapi.io/user-docs/settings/webhooks"
                target="_blank"
                rel="noreferrer"
                aria-label={t("Webhooks documentation")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
              >
                <HelpCircle className="h-4 w-4" />
              </a>

              <button
                type="button"
                disabled={!canTrigger}
                onClick={() => canTrigger && triggerMut.mutate()}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-[4px] border px-3.5 text-xs font-semibold transition-colors",
                  canTrigger
                    ? "border-[#f4cab6] bg-[#fdf2ed] text-[#b7410e] hover:bg-[#fbe5da] cursor-pointer"
                    : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
                )}
              >
                {triggerMut.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play
                    className={cn(
                      "h-3 w-3",
                      canTrigger
                        ? "fill-[#b7410e] text-[#b7410e]"
                        : "fill-[#4a4a6a] text-[#4a4a6a]",
                    )}
                  />
                )}
                <span>{t("Trigger")}</span>
              </button>

              <button
                type="button"
                disabled={!canSave}
                onClick={handleSave}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-[4px] border px-4 text-xs font-semibold transition-colors",
                  canSave
                    ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                    : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
                )}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
                <span>{saveMut.isPending ? "Saving..." : "Save"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Trigger Result Card (when Trigger is clicked) */}
        {lastTriggerResult && (
          <div className="mb-6 flex items-center justify-between rounded-[4px] border border-[#eaeaef] bg-white px-6 py-4 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <div className="flex items-center gap-3 text-[13px]">
              {lastTriggerResult.success ? (
                <CheckCircle2 className="h-5 w-5 text-[#2f6846]" />
              ) : (
                <XCircle className="h-5 w-5 text-[#d02b20]" />
              )}
              <span className="font-bold text-[#32324d]">
                {lastTriggerResult.success ? "Success" : "Error"}
              </span>
              <span className="rounded-[4px] bg-[#f6f6f9] px-2 py-0.5 font-mono text-[12px] text-[#32324d]">
                HTTP {lastTriggerResult.statusCode ?? "ERR"}
              </span>
              {lastTriggerResult.durationMs !== null && (
                <span className="text-[12px] text-[#666687]">
                  {lastTriggerResult.durationMs}ms
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLastTriggerResult(null)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] hover:bg-[#f6f6f9] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* ================================================================= */}
        {/* Main Form Card (Matches Screenshot 2 pixel-for-pixel)             */}
        {/* ================================================================= */}
        <section className="space-y-6 rounded-[4px] border border-[#eaeaef] bg-white px-8 py-7 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {/* Name* (Half-width on desktop, matching Screenshot 2) */}
          <div className="max-w-[560px]">
            <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
              {t("Name")}<span className="text-[#d02b20]">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={cn(
                "h-10 w-full rounded-[4px] border bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none",
                submittedAttempt && !name.trim() ? "border-[#d02b20]" : "border-[#dcdce4]",
              )}
            />
            {submittedAttempt && !name.trim() && (
              <p className="mt-1 text-[11px] text-[#d02b20]">{t("Name is required")}</p>
            )}
          </div>

          {/* Url* (Full-width, matching Screenshot 2) */}
          <div>
            <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
              {t("Url")}<span className="text-[#d02b20]">*</span>
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className={cn(
                "h-10 w-full rounded-[4px] border bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none",
                submittedAttempt && !url.trim() ? "border-[#d02b20]" : "border-[#dcdce4]",
              )}
            />
            {submittedAttempt && !url.trim() && (
              <p className="mt-1 text-[11px] text-[#d02b20]">{t("Url is required")}</p>
            )}
          </div>

          {/* Headers Panel (`#f6f6f9` box with Key combobox + Value + `-` + `+ Create new header`) */}
          <div>
            <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">{t("Headers")}</label>

            <div className="rounded-[4px] bg-[#f6f6f9] p-6">
              <div className="space-y-3.5">
                {headerRows.map((row, idx) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
                  >
                    <div>
                      {idx === 0 && (
                        <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                          {t("Key")}
                        </label>
                      )}
                      <HeaderKeyCombobox
                        value={row.key}
                        onChange={(nextKey) =>
                          setHeaderRows((prev) =>
                            prev.map((r) => (r.id === row.id ? { ...r, key: nextKey } : r)),
                          )
                        }
                      />
                    </div>

                    <div>
                      {idx === 0 && (
                        <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                          {t("Value")}
                        </label>
                      )}
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={row.value}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setHeaderRows((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, value: nextVal } : r)),
                            );
                          }}
                          className="h-10 flex-1 rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                        />

                        <button
                          type="button"
                          onClick={() => {
                            setHeaderRows((prev) => {
                              if (prev.length <= 1) {
                                return [{ id: "hdr-0", key: "", value: "" }];
                              }
                              return prev.filter((r) => r.id !== row.id);
                            });
                          }}
                          aria-label={t("Remove header")}
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setHeaderRows((prev) => [
                    ...prev,
                    { id: `hdr-${Date.now()}-${prev.length}`, key: "", value: "" },
                  ])
                }
                className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#b7410e] hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
                <span>{t("Create new header")}</span>
              </button>
            </div>
          </div>

          {/* Events Matrix (`Entry` + Dynamic Content Types + `Media`, matching Screenshot 2) */}
          <div>
            <label className="mb-2 block text-[12px] font-bold text-[#32324d]">{t("Events")}</label>

            <div className="overflow-x-auto">
              <div className="min-w-[680px]">
                {/* Matrix Header Row */}
                <div className="grid grid-cols-[minmax(200px,1.5fr)_repeat(5,minmax(84px,1fr))] items-center py-2.5 text-center text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                  <div />
                  {ENTRY_VERBS.map((col) => (
                    <div key={col.verb}>{col.label}</div>
                  ))}
                </div>

                {/* Parent Row 1: Entry */}
                <div className="grid grid-cols-[minmax(200px,1.5fr)_repeat(5,minmax(84px,1fr))] items-center rounded-[2px] bg-[#f6f6f9] py-3">
                  <label className="flex cursor-pointer items-center gap-2.5 px-4 text-[13px] text-[#32324d]">
                    <Checkbox
                      checked={isAllEntryChecked}
                      onCheckedChange={(v) => toggleCellSet(allEntryCellKeys, Boolean(v))}
                      className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                    />
                    <span>{t("Entry")}</span>
                  </label>

                  {ENTRY_VERBS.map(({ verb }) => {
                    const colKeys = getValidCellsForVerb(verb);
                    const allColChecked =
                      colKeys.length > 0 && colKeys.every((k) => checkedCells.has(k));

                    return (
                      <div key={verb} className="flex items-center justify-center">
                        <Checkbox
                          checked={allColChecked}
                          disabled={colKeys.length === 0}
                          onCheckedChange={(v) => toggleCellSet(colKeys, Boolean(v))}
                          className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Indented Child Content-Type Rows under Entry */}
                {orderedSchemas.map((schema, idx) => {
                  const rowZebra = idx % 2 === 1;
                  const rowValidKeys = ENTRY_VERBS.filter(({ verb }) =>
                    verb === "publish" || verb === "unpublish" ? schema.draftAndPublish : true,
                  ).map(({ verb }) => `ct:${schema.uid}:${verb}`);
                  const isRowAllChecked =
                    rowValidKeys.length > 0 && rowValidKeys.every((k) => checkedCells.has(k));

                  return (
                    <div
                      key={schema.uid}
                      className={cn(
                        "grid grid-cols-[minmax(200px,1.5fr)_repeat(5,minmax(84px,1fr))] items-center rounded-[2px] py-3",
                        rowZebra ? "bg-[#f6f6f9]" : "bg-white",
                      )}
                    >
                      <label className="flex cursor-pointer items-center gap-2.5 pr-4 pl-8 text-[13px] text-[#32324d]">
                        <Checkbox
                          checked={isRowAllChecked}
                          onCheckedChange={(v) => toggleCellSet(rowValidKeys, Boolean(v))}
                          className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                        />
                        <span className="truncate">{schema.displayName}</span>
                      </label>

                      {ENTRY_VERBS.map(({ verb }) => {
                        const isUnsupportedPub =
                          (verb === "publish" || verb === "unpublish") && !schema.draftAndPublish;
                        const cellKey = `ct:${schema.uid}:${verb}`;

                        if (isUnsupportedPub) {
                          return (
                            <div key={verb} className="flex items-center justify-center">
                              <span
                                aria-hidden="true"
                                className="inline-block h-[18px] w-[18px] rounded-[4px] border border-[#c0c0cf] bg-[#dcdce4] cursor-not-allowed"
                              />
                            </div>
                          );
                        }

                        return (
                          <div key={verb} className="flex items-center justify-center">
                            <Checkbox
                              checked={checkedCells.has(cellKey)}
                              onCheckedChange={(v) => toggleCellSet([cellKey], Boolean(v))}
                              className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                            />
                          </div>
                        );
                      })}
                    </div>
                  );
                })}

                {/* Parent Row 2: Media (CREATE, UPDATE, DELETE only — Matches Screenshot 2) */}
                <div className="mt-1 grid grid-cols-[minmax(200px,1.5fr)_repeat(5,minmax(84px,1fr))] items-center rounded-[2px] bg-white py-3">
                  <label className="flex cursor-pointer items-center gap-2.5 px-4 text-[13px] text-[#32324d]">
                    <Checkbox
                      checked={isAllMediaChecked}
                      onCheckedChange={(v) => toggleCellSet(allMediaCellKeys, Boolean(v))}
                      className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                    />
                    <span>{t("Media")}</span>
                  </label>

                  {MEDIA_VERBS.map((mv) => {
                    const key = `media:${mv}`;
                    return (
                      <div key={mv} className="flex items-center justify-center">
                        <Checkbox
                          checked={checkedCells.has(key)}
                          onCheckedChange={(v) => toggleCellSet([key], Boolean(v))}
                          className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                        />
                      </div>
                    );
                  })}

                  {/* Empty cells under PUBLISH and UNPUBLISH for Media */}
                  <div />
                  <div />
                </div>
              </div>
            </div>

            {submittedAttempt && checkedCells.size === 0 && (
              <p className="mt-2 text-[11px] text-[#d02b20]">
                {t("Please select at least one webhook event")}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
