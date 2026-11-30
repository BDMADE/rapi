import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Checkbox,
  ConfirmDialog,
  Dialog,
  DialogContent,
  useToast,
} from "@/components/ui";
import {
  CONTENT_PERM_COLUMNS,
  type ContentPermColumn,
  humanizeSubHeading,
  PLUGINS_ACCORDIONS,
  type RolePermissionAccordionDef,
  SETTINGS_ACCORDIONS,
} from "@/features/settings/admin-roles-page";
import {
  type ApiTokenDto,
  api,
  type ContentTypeSchema,
  type PermissionRule,
} from "@/lib/api";
import { cn } from "@/lib/utils";

interface DurationOption {
  value: string;
  label: string;
  ms: number | null;
}

const DURATION_OPTIONS: DurationOption[] = [
  { value: "7d", label: t("7 days"), ms: 7 * 86_400 * 1000 },
  { value: "30d", label: t("30 days"), ms: 30 * 86_400 * 1000 },
  { value: "90d", label: t("90 days"), ms: 90 * 86_400 * 1000 },
  { value: "unlimited", label: t("Unlimited"), ms: null },
];

function formatRelativeTime(isoString?: string | null): string {
  if (!isoString) return "";
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? "" : "s"} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? "" : "s"} ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths} month${diffMonths === 1 ? "" : "s"} ago`;
  const diffYears = Math.floor(diffMonths / 12);
  return `${diffYears} year${diffYears === 1 ? "" : "s"} ago`;
}

function resolveDurationLabel(lifespanMs: number | null): string {
  if (lifespanMs === null || lifespanMs === undefined) return "Unlimited";
  const match = DURATION_OPTIONS.find((opt) => opt.ms === lifespanMs);
  if (match) return match.label;
  const days = Math.round(lifespanMs / (86_400 * 1000));
  return `${days} days`;
}

function EmptyDocumentsIllustration() {
  return (
    <svg
      viewBox="0 0 160 96"
      fill="none"
      className="mx-auto h-[84px] w-[144px]"
      aria-hidden="true"
    >
      <rect x="22" y="26" width="26" height="5" rx="2.5" fill="#fbe5da" />
      <rect x="14" y="42" width="34" height="6" rx="3" fill="#fbe5da" />
      <rect x="30" y="58" width="20" height="5" rx="2.5" fill="#ebebf8" />

      <rect x="108" y="24" width="28" height="5" rx="2.5" fill="#fbe5da" />
      <rect x="112" y="38" width="22" height="5" rx="2.5" fill="#ebebf8" />
      <rect x="108" y="52" width="32" height="6" rx="3" fill="#fbe5da" />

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

function DurationSelect({
  value,
  disabled,
  error,
  options,
  onChange,
}: {
  value: string;
  disabled?: boolean;
  error?: boolean;
  options: { value: string; label: string }[];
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

  const selectedLabel = options.find((o) => o.value === value)?.label;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-[4px] border bg-white px-3.5 text-left text-[13px] transition-colors",
          disabled
            ? "border-[#dcdce4] bg-[#f6f6f9] text-[#666687] cursor-not-allowed"
            : open
              ? "border-[#b7410e] ring-1 ring-[#b7410e] text-[#32324d] cursor-pointer"
              : error
                ? "border-[#d02b20] text-[#32324d] cursor-pointer"
                : "border-[#dcdce4] text-[#32324d] hover:border-[#c0c0cf] cursor-pointer",
        )}
      >
        <span className={cn(!selectedLabel && "text-[#666687]")}>
          {selectedLabel ?? "Select"}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[#666687]" />
      </button>

      {open && !disabled && (
        <div className="absolute right-0 left-0 z-30 mt-1 overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_4px_16px_rgba(33,33,52,0.12)]">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center px-4 py-2.5 text-left text-[13px] transition-colors cursor-pointer",
                opt.value === value
                  ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                  : "text-[#32324d] hover:bg-[#f6f6f9]",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Page 1: Admin Tokens List Page (`/settings/admin-tokens`) — Screenshot 4
// ============================================================================

export function AdminTokensListPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [pendingDeleteToken, setPendingDeleteToken] = useState<ApiTokenDto | null>(null);

  const tokensQuery = useQuery({
    queryKey: ["tokens", "admin"],
    queryFn: () => api.listTokens("admin"),
  });

  const sortedTokens = useMemo(() => {
    const list = [...(tokensQuery.data ?? [])];
    list.sort((a, b) => {
      const cmp = a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [tokensQuery.data, sortDir]);

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.deleteToken("admin", id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tokens", "admin"] });
      setPendingDeleteToken(null);
      pushToast({ title: t("Admin Token deleted"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Delete failed"), description: e.message, tone: "error" }),
  });

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header (Matches Screenshot 4) */}
        <div className="mb-7 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {t("Admin Tokens")}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">
              {t("List of generated tokens to programmatically access the admin features")}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/settings/admin-tokens/create")}
            className="mt-1 inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={2.3} />
            <span>{t("Create new Admin Token")}</span>
          </button>
        </div>

        {/* Main Card: Empty State (Screenshot 4) or Populated Table */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {tokensQuery.isLoading ? (
            <div className="px-6 py-16 text-center text-[13px] text-[#666687]">
              {t("Loading admin tokens...")}
            </div>
          ) : sortedTokens.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <EmptyDocumentsIllustration />

              <p className="mt-4 text-[14px] font-medium text-[#666687]">
                {t("Create your first Admin Token")}
              </p>

              <button
                type="button"
                onClick={() => navigate("/settings/admin-tokens/create")}
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-4 text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#fbe5da] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
                <span>{t("Create new Admin Token")}</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="w-[220px] px-6 py-4">
                      <button
                        type="button"
                        onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                        className="inline-flex items-center gap-1.5 uppercase hover:text-[#32324d] cursor-pointer"
                      >
                        <span>{t("NAME")}</span>
                        <span className="text-[9px] leading-none text-[#666687]">
                          {sortDir === "asc" ? "▲" : "▼"}
                        </span>
                      </button>
                    </th>
                    <th className="px-6 py-4">{t("DESCRIPTION")}</th>
                    <th className="w-[180px] px-6 py-4">{t("CREATED AT")}</th>
                    <th className="w-[180px] px-6 py-4">{t("LAST USED")}</th>
                    <th className="w-[100px] px-6 py-4 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                  {sortedTokens.map((token) => (
                    <tr
                      key={token.id}
                      onClick={() => navigate(`/settings/admin-tokens/${token.id}`)}
                      className="cursor-pointer transition-colors hover:bg-[#fafafd]"
                    >
                      <td className="px-6 py-4 font-bold text-[#32324d] whitespace-nowrap">
                        {token.name}
                      </td>
                      <td className="max-w-[440px] truncate px-6 py-4 text-[#32324d]">
                        {token.description}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-[#32324d]">
                        {formatRelativeTime(token.createdAt)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-[#32324d]">
                        {formatRelativeTime(token.lastUsedAt)}
                      </td>
                      <td
                        className="px-6 py-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/settings/admin-tokens/${token.id}`)}
                            aria-label={`Edit ${token.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setPendingDeleteToken(token)}
                            aria-label={`Delete ${token.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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

      <ConfirmDialog
        open={Boolean(pendingDeleteToken)}
        onOpenChange={(open) => {
          if (!open && !deleteMut.isPending) setPendingDeleteToken(null);
        }}
        title={pendingDeleteToken ? `Delete ${pendingDeleteToken.name}?` : "Delete Admin Token?"}
        description={t("Are you sure you want to delete the selected Admin Token?")}
        loading={deleteMut.isPending}
        onConfirm={() => {
          if (!pendingDeleteToken) return;
          deleteMut.mutate(pendingDeleteToken.id);
        }}
      />
    </div>
  );
}

// ============================================================================
// Page 2: Create / Edit Admin Token Page (`/settings/admin-tokens/create` & `/:id`)
// Matches Screenshots 5, 6, 7, 8, 9, 10 pixel-for-pixel
// ============================================================================

interface InheritedConditionsModalTarget {
  parentBreadcrumb: string;
  targetBreadcrumb: string;
  checkedActionLabels: string[];
}

export function AdminTokenEditorPage() {
  const { tokenId } = useParams<{ tokenId?: string }>();
  const isCreateMode = !tokenId;
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const initialRevealedKey =
    (location.state as { accessKey?: string } | null)?.accessKey ?? null;

  const [isScrolled, setIsScrolled] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [durationKey, setDurationKey] = useState("");
  const [activeTab, setActiveTab] = useState<
    "collectionTypes" | "singleTypes" | "plugins" | "settings"
  >("collectionTypes");

  // 4-tab permissions state
  const [checkedContentCells, setCheckedContentCells] = useState<Set<string>>(new Set());
  const [fieldGrantsByCell, setFieldGrantsByCell] = useState<Record<string, string[]>>({});
  const [expandedSchemaUid, setExpandedSchemaUid] = useState<string | null>(null);
  const [checkedGeneralActions, setCheckedGeneralActions] = useState<Set<string>>(new Set());
  const [expandedAccordionKey, setExpandedAccordionKey] = useState<string | null>(null);

  // Read-only Inherited Conditions Modal (Screenshots 9 & 10)
  const [conditionsTarget, setConditionsTarget] =
    useState<InheritedConditionsModalTarget | null>(null);

  const [revealedKey, setRevealedKey] = useState<string | null>(initialRevealedKey);
  const [copiedKey, setCopiedKey] = useState(false);
  const [submittedAttempt, setSubmittedAttempt] = useState(false);
  const [regenerateConfirmOpen, setRegenerateConfirmOpen] = useState(false);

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

  const tokensQuery = useQuery({
    queryKey: ["tokens", "admin"],
    queryFn: () => api.listTokens("admin"),
    enabled: !isCreateMode,
  });

  const collectionTypes = useMemo<ContentTypeSchema[]>(
    () =>
      [...(schemasQuery.data?.contentTypes ?? [])]
        .filter((s) => s.kind === "collectionType")
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [schemasQuery.data?.contentTypes],
  );

  const singleTypes = useMemo<ContentTypeSchema[]>(
    () =>
      [...(schemasQuery.data?.contentTypes ?? [])]
        .filter((s) => s.kind === "singleType")
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [schemasQuery.data?.contentTypes],
  );

  const allContentSchemas = useMemo(
    () => [...collectionTypes, ...singleTypes],
    [collectionTypes, singleTypes],
  );

  const existingToken = useMemo(
    () => (tokensQuery.data ?? []).find((t) => t.id === tokenId) ?? null,
    [tokensQuery.data, tokenId],
  );

  // Hydrate existing Admin Token
  useEffect(() => {
    if (isCreateMode || !existingToken || !schemasQuery.data) return;
    setName(existingToken.name);
    setDescription(existingToken.description ?? "");
    const matchedDur = DURATION_OPTIONS.find((d) => d.ms === existingToken.lifespanMs);
    setDurationKey(matchedDur ? matchedDur.value : "unlimited");

    const nextCells = new Set<string>();
    const nextFields: Record<string, string[]> = {};
    const nextGeneral = new Set<string>();

    if (existingToken.tokenType === "full-access") {
      for (const schema of allContentSchemas) {
        const fNames = schema.fields.map((f) => f.name);
        for (const { col, supportsFields } of CONTENT_PERM_COLUMNS) {
          const ck = `${schema.uid}::${col}`;
          nextCells.add(ck);
          if (supportsFields) nextFields[ck] = fNames;
        }
      }
      for (const acc of [...PLUGINS_ACCORDIONS, ...SETTINGS_ACCORDIONS]) {
        for (const sec of acc.sections) {
          for (const act of sec.actions) nextGeneral.add(act.action);
        }
      }
    } else {
      for (const rule of existingToken.permissions) {
        const colMatch = CONTENT_PERM_COLUMNS.find((c) => c.action === rule.action);
        if (colMatch) {
          if (rule.targetUid) {
            const ck = `${rule.targetUid}::${colMatch.col}`;
            nextCells.add(ck);
            if (colMatch.supportsFields) {
              const schema = allContentSchemas.find((s) => s.uid === rule.targetUid);
              nextFields[ck] =
                rule.fields && rule.fields.length > 0
                  ? rule.fields
                  : (schema?.fields.map((f) => f.name) ?? []);
            }
          }
        } else {
          nextGeneral.add(rule.action);
        }
      }
    }

    setCheckedContentCells(nextCells);
    setFieldGrantsByCell(nextFields);
    setCheckedGeneralActions(nextGeneral);
  }, [isCreateMode, existingToken, schemasQuery.data, allContentSchemas]);

  const toggleSchemaCell = (schema: ContentTypeSchema, col: ContentPermColumn, checked: boolean) => {
    const ck = `${schema.uid}::${col}`;
    const colMeta = CONTENT_PERM_COLUMNS.find((c) => c.col === col);
    setCheckedContentCells((prev) => {
      const next = new Set(prev);
      if (checked) next.add(ck);
      else next.delete(ck);
      return next;
    });
    if (colMeta?.supportsFields) {
      setFieldGrantsByCell((prev) => ({
        ...prev,
        [ck]: checked ? schema.fields.map((f) => f.name) : [],
      }));
    }
  };

  const toggleWholeSchemaRow = (schema: ContentTypeSchema, checked: boolean) => {
    for (const { col } of CONTENT_PERM_COLUMNS) {
      toggleSchemaCell(schema, col, checked);
    }
  };

  const toggleWholeColumnForSchemas = (
    schemas: ContentTypeSchema[],
    col: ContentPermColumn,
    checked: boolean,
  ) => {
    for (const schema of schemas) {
      toggleSchemaCell(schema, col, checked);
    }
  };

  const toggleSingleFieldPerm = (
    schema: ContentTypeSchema,
    col: ContentPermColumn,
    fieldName: string,
    checked: boolean,
  ) => {
    const ck = `${schema.uid}::${col}`;
    const current = new Set(
      fieldGrantsByCell[ck] ??
        (checkedContentCells.has(ck) ? schema.fields.map((f) => f.name) : []),
    );
    if (checked) current.add(fieldName);
    else current.delete(fieldName);
    const arr = Array.from(current);
    setFieldGrantsByCell((prev) => ({ ...prev, [ck]: arr }));
    setCheckedContentCells((prev) => {
      const next = new Set(prev);
      if (arr.length > 0) next.add(ck);
      else next.delete(ck);
      return next;
    });
  };

  const buildPermissionsPayload = (): PermissionRule[] => {
    const rules: PermissionRule[] = [];
    const globalExplorerVerbs = new Set<string>();

    for (const ck of checkedContentCells) {
      const [uid, col] = ck.split("::") as [string, ContentPermColumn];
      const colMeta = CONTENT_PERM_COLUMNS.find((c) => c.col === col);
      if (!colMeta) continue;
      globalExplorerVerbs.add(colMeta.action);
      const fields = colMeta.supportsFields ? fieldGrantsByCell[ck] : undefined;
      rules.push({
        action: colMeta.action,
        targetUid: uid,
        fields: fields && fields.length > 0 ? fields : undefined,
      });
    }

    for (const baseAction of globalExplorerVerbs) {
      rules.push({ action: baseAction });
    }

    for (const act of checkedGeneralActions) {
      rules.push({ action: act });
    }

    return rules;
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const permissions = buildPermissionsPayload();
      if (isCreateMode) {
        const chosenDur =
          DURATION_OPTIONS.find((d) => d.value === durationKey) ??
          DURATION_OPTIONS[DURATION_OPTIONS.length - 1];
        return {
          mode: "create" as const,
          created: await api.createToken("admin", {
            name: name.trim(),
            description: description.trim(),
            type: "custom",
            lifespanMs: chosenDur.ms,
            permissions,
          }),
        };
      }

      return {
        mode: "update" as const,
        updated: await api.updateToken("admin", tokenId!, {
          name: name.trim(),
          description: description.trim(),
          type: "custom",
          permissions,
        }),
      };
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["tokens", "admin"] });
      if (res.mode === "create") {
        setRevealedKey(res.created.accessKey);
        pushToast({
          title: t("Admin Token created"),
          description: t("Make sure to copy your new token key now."),
          tone: "success",
        });
        navigate(`/settings/admin-tokens/${res.created.id}`, {
          replace: true,
          state: { accessKey: res.created.accessKey },
        });
      } else {
        pushToast({ title: t("Admin Token saved"), tone: "success" });
      }
    },
    onError: (e: Error) =>
      pushToast({ title: t("Could not save Admin Token"), description: e.message, tone: "error" }),
  });

  const regenerateMut = useMutation({
    mutationFn: () => api.regenerateToken("admin", tokenId!),
    onSuccess: (regenerated) => {
      queryClient.invalidateQueries({ queryKey: ["tokens", "admin"] });
      setRevealedKey(regenerated.accessKey);
      setRegenerateConfirmOpen(false);
      pushToast({
        title: t("Admin Token regenerated"),
        description: t("Copy the new secret key above — the previous key has been revoked."),
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Regenerate failed"), description: e.message, tone: "error" }),
  });

  const handleSave = () => {
    setSubmittedAttempt(true);
    if (!name.trim()) {
      pushToast({ title: t("Name is required"), tone: "error" });
      return;
    }
    if (isCreateMode && !durationKey) {
      pushToast({ title: t("Token duration is required"), tone: "error" });
      return;
    }
    saveMut.mutate();
  };

  const pageTitle = isCreateMode
    ? "Create Admin Token"
    : name.trim() || existingToken?.name || "Admin Token";

  const renderContentTypesMatrix = (schemas: ContentTypeSchema[], emptyLabel: string) => {
    if (schemas.length === 0) {
      return (
        <div className="px-8 py-14 text-center text-[13px] text-[#666687]">
          No {emptyLabel} found.
        </div>
      );
    }

    return (
      <div className="overflow-x-auto pb-2">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-[minmax(200px,1.2fr)_repeat(5,96px)_minmax(130px,1fr)] items-center border-b border-[#f0f0f5] bg-white px-6 py-4">
            <div />
            {CONTENT_PERM_COLUMNS.map(({ col, label }) => {
              const allChecked =
                schemas.length > 0 &&
                schemas.every((s) => checkedContentCells.has(`${s.uid}::${col}`));
              return (
                <div key={col} className="flex flex-col items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#666687]">
                    {label}
                  </span>
                  <Checkbox
                    checked={allChecked}
                    onCheckedChange={(v) =>
                      toggleWholeColumnForSchemas(schemas, col, Boolean(v))
                    }
                    className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                  />
                </div>
              );
            })}
            <div />
          </div>

          <div>
            {schemas.map((schema, idx) => {
              const isZebra = idx % 2 === 0;
              const isExpanded = expandedSchemaUid === schema.uid;
              const isRowAllChecked = CONTENT_PERM_COLUMNS.every(({ col }) =>
                checkedContentCells.has(`${schema.uid}::${col}`),
              );

              return (
                <div key={schema.uid}>
                  <div
                    className={cn(
                      "group grid grid-cols-[minmax(200px,1.2fr)_repeat(5,96px)_minmax(130px,1fr)] items-center px-6 py-3.5 transition-colors",
                      isExpanded
                        ? "bg-[#fdf2ed]"
                        : isZebra
                          ? "bg-[#f6f6f9] hover:bg-[#fdf2ed]"
                          : "bg-white hover:bg-[#fdf2ed]",
                    )}
                  >
                    <div className="flex items-center gap-3 pr-3">
                      <Checkbox
                        checked={isRowAllChecked}
                        onCheckedChange={(v) => toggleWholeSchemaRow(schema, Boolean(v))}
                        className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSchemaUid((cur) =>
                            cur === schema.uid ? null : schema.uid,
                          )
                        }
                        className={cn(
                          "inline-flex items-center gap-1.5 truncate text-[13px] transition-colors cursor-pointer",
                          isExpanded
                            ? "font-semibold text-[#b7410e]"
                            : "text-[#32324d] group-hover:font-semibold group-hover:text-[#b7410e]",
                        )}
                      >
                        <span className="truncate">{schema.displayName}</span>
                        <ChevronDown
                          className={cn(
                            "h-3.5 w-3.5 shrink-0 transition-opacity",
                            isExpanded
                              ? "rotate-180 text-[#b7410e] opacity-100"
                              : "text-[#b7410e] opacity-0 group-hover:opacity-100",
                          )}
                        />
                      </button>
                    </div>

                    {CONTENT_PERM_COLUMNS.map(({ col }) => {
                      const ck = `${schema.uid}::${col}`;
                      return (
                        <div key={col} className="flex items-center justify-center">
                          <Checkbox
                            checked={checkedContentCells.has(ck)}
                            onCheckedChange={(v) =>
                              toggleSchemaCell(schema, col, Boolean(v))
                            }
                            className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                          />
                        </div>
                      );
                    })}

                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          const enabledLabels = CONTENT_PERM_COLUMNS.filter(({ col }) =>
                            checkedContentCells.has(`${schema.uid}::${col}`),
                          ).map(({ label }) => label);
                          setConditionsTarget({
                            parentBreadcrumb:
                              schema.kind === "singleType" ? "Single types" : "Collection types",
                            targetBreadcrumb: schema.displayName,
                            checkedActionLabels: enabledLabels,
                          });
                        }}
                        className={cn(
                          "inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#dcdce4] bg-white px-3 text-xs font-semibold text-[#32324d] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-opacity hover:bg-[#f6f6f9] cursor-pointer",
                          isExpanded ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                        )}
                      >
                        <Settings className="h-3.5 w-3.5 text-[#32324d]" />
                        <span>{t("Settings")}</span>
                      </button>
                    </div>
                  </div>

                  {isExpanded && schema.fields.length > 0 && (
                    <div className="divide-y divide-[#f0f0f5] border-y border-[#fbe5da] bg-[#fafafd]">
                      {schema.fields.map((field) => (
                        <div
                          key={field.name}
                          className="grid grid-cols-[minmax(200px,1.2fr)_repeat(5,96px)_minmax(130px,1fr)] items-center px-6 py-2.5 text-[12px]"
                        >
                          <div className="truncate pl-9 font-medium text-[#4a4a6a]">
                            {field.name}
                          </div>

                          {CONTENT_PERM_COLUMNS.map(({ col, supportsFields }) => {
                            if (!supportsFields) return <div key={col} />;
                            const ck = `${schema.uid}::${col}`;
                            const grantedFields =
                              fieldGrantsByCell[ck] ??
                              (checkedContentCells.has(ck)
                                ? schema.fields.map((f) => f.name)
                                : []);
                            const fieldChecked = grantedFields.includes(field.name);

                            return (
                              <div key={col} className="flex items-center justify-center">
                                <Checkbox
                                  checked={fieldChecked}
                                  onCheckedChange={(v) =>
                                    toggleSingleFieldPerm(
                                      schema,
                                      col,
                                      field.name,
                                      Boolean(v),
                                    )
                                  }
                                  className="h-4 w-4 border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                                />
                              </div>
                            );
                          })}

                          <div />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderAccordionStack = (accordions: RolePermissionAccordionDef[]) => (
    <div className="space-y-1 p-6">
      {accordions.map((acc, idx) => {
        const isExpanded = expandedAccordionKey === acc.key;
        const zebraGray = idx % 2 === 0;

        return (
          <div
            key={acc.key}
            className={cn(
              "overflow-hidden rounded-[4px] transition-colors",
              isExpanded ? "border border-[#b7410e] bg-white" : "border border-transparent",
            )}
          >
            <button
              type="button"
              onClick={() =>
                setExpandedAccordionKey((cur) => (cur === acc.key ? null : acc.key))
              }
              className={cn(
                "flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors cursor-pointer focus:outline-none",
                isExpanded
                  ? "bg-[#fdf2ed]"
                  : zebraGray
                    ? "bg-[#f6f6f9] hover:bg-[#f0f0f5]"
                    : "bg-white hover:bg-[#fafafd]",
              )}
            >
              <div>
                <div
                  className={cn(
                    "text-[14px] leading-5 font-semibold",
                    isExpanded ? "text-[#b7410e]" : "text-[#32324d]",
                  )}
                >
                  {acc.title}
                </div>
                <div
                  className={cn(
                    "mt-0.5 text-[12px]",
                    isExpanded ? "text-[#b7410e]" : "text-[#666687]",
                  )}
                >
                  {acc.subtitle}
                </div>
              </div>

              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                  isExpanded
                    ? "bg-[#f4cab6] text-[#b7410e]"
                    : "bg-[#dcdce4] text-[#4a4a6a]",
                )}
              >
                {isExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" strokeWidth={2.5} />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.5} />
                )}
              </span>
            </button>

            {isExpanded && (
              <div className="space-y-6 bg-white px-6 py-5">
                {acc.sections.map((sec) => {
                  const allSecChecked =
                    sec.actions.length > 0 &&
                    sec.actions.every((a) => checkedGeneralActions.has(a.action));

                  return (
                    <div key={sec.heading}>
                      <div className="flex items-center gap-4">
                        <span className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#666687]">
                          {sec.heading}
                        </span>
                        <div className="h-px flex-1 bg-[#f0f0f5]" />
                        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#32324d]">
                          <Checkbox
                            checked={allSecChecked}
                            onCheckedChange={(v) => {
                              setCheckedGeneralActions((prev) => {
                                const next = new Set(prev);
                                for (const a of sec.actions) {
                                  if (v) next.add(a.action);
                                  else next.delete(a.action);
                                }
                                return next;
                              });
                            }}
                            className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                          />
                          <span>{t("Select all")}</span>
                        </label>
                      </div>

                      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="grid flex-1 grid-cols-1 gap-x-8 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-3">
                          {sec.actions.map((act) => (
                            <label
                              key={act.action}
                              className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#32324d]"
                            >
                              <Checkbox
                                checked={checkedGeneralActions.has(act.action)}
                                onCheckedChange={(v) => {
                                  setCheckedGeneralActions((prev) => {
                                    const next = new Set(prev);
                                    if (v) next.add(act.action);
                                    else next.delete(act.action);
                                    return next;
                                  });
                                }}
                                className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                              />
                              <span>{act.label}</span>
                            </label>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const checkedLabels = sec.actions
                              .filter((a) => checkedGeneralActions.has(a.action))
                              .map((a) => a.label);
                            const parentCrumb = acc.key.startsWith("plugin::")
                              ? acc.title.replace(/\s+/g, "-")
                              : acc.title;
                            setConditionsTarget({
                              parentBreadcrumb: parentCrumb,
                              targetBreadcrumb: humanizeSubHeading(sec.heading),
                              checkedActionLabels: checkedLabels,
                            });
                          }}
                          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[4px] border border-[#dcdce4] bg-white px-3 text-xs font-semibold text-[#32324d] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
                        >
                          <Settings className="h-3.5 w-3.5 text-[#32324d]" />
                          <span>{t("Settings")}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      {/* Compact Sticky Header on Scroll */}
      {isScrolled && (
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#eaeaef] bg-white px-10 py-3 shadow-[0_1px_2px_rgba(33,33,52,0.03)]">
          <div className="flex items-center gap-3">
            <Link
              to="/settings/admin-tokens"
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
            {!isCreateMode && (
              <button
                type="button"
                onClick={() => setRegenerateConfirmOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-3 text-xs font-semibold text-[#b7410e] hover:bg-[#fbe5da] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t("Regenerate")}</span>
              </button>
            )}

            <button
              type="button"
              disabled={saveMut.isPending}
              onClick={handleSave}
              className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#b7410e] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
              <span>{saveMut.isPending ? "Saving..." : "Save"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <div className="mx-auto max-w-[1200px] px-10 pt-6 pb-14">
        {/* Expanded Top Header (Matches Screenshots 5–8) */}
        <div className="mb-7">
          <Link
            to="/settings/admin-tokens"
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
              {!isCreateMode && (
                <button
                  type="button"
                  onClick={() => setRegenerateConfirmOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-3.5 text-xs font-semibold text-[#b7410e] hover:bg-[#fbe5da] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t("Regenerate")}</span>
                </button>
              )}

              <button
                type="button"
                disabled={saveMut.isPending}
                onClick={handleSave}
                className="inline-flex h-9 items-center gap-1.5 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
                <span>{saveMut.isPending ? "Saving..." : "Save"}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* One-time Revealed Secret Key Banner */}
          {revealedKey && (
            <div className="rounded-[4px] border border-[#fae7b9] bg-[#fdf4dc] px-6 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-[13px] font-semibold text-[#be5d01]">
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span>
                    {t("Make sure to copy this token, you won't be able to see it again!")}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(revealedKey);
                    setCopiedKey(true);
                    pushToast({ title: t("Token copied to clipboard"), tone: "success" });
                    setTimeout(() => setCopiedKey(false), 2000);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#dcdce4] bg-white px-3 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
                >
                  {copiedKey ? (
                    <Check className="h-3.5 w-3.5 text-[#2f6846]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#666687]" />
                  )}
                  <span>{copiedKey ? "Copied" : "Copy"}</span>
                </button>
              </div>

              <code className="mt-3 block overflow-x-auto rounded-[4px] border border-[#fae7b9] bg-white px-3.5 py-2.5 font-mono text-[12px] text-[#32324d]">
                {revealedKey}
              </code>
            </div>
          )}

          {/* =============================================================== */}
          {/* Card 1: Details (Name*, Description, Token duration* ONLY)      */}
          {/* =============================================================== */}
          <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">{t("Details")}</h2>

            <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
              {/* Name* */}
              <div>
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

              {/* Description */}
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Description")}
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="min-h-[84px] w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 py-2.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                />
              </div>

              {/* Token duration* */}
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Token duration")}<span className="text-[#d02b20]">*</span>
                </label>
                {isCreateMode ? (
                  <>
                    <DurationSelect
                      value={durationKey}
                      error={submittedAttempt && !durationKey}
                      options={DURATION_OPTIONS.map((d) => ({
                        value: d.value,
                        label: d.label,
                      }))}
                      onChange={setDurationKey}
                    />
                    {submittedAttempt && !durationKey && (
                      <p className="mt-1 text-[11px] text-[#d02b20]">
                        {t("Token duration is required")}
                      </p>
                    )}
                  </>
                ) : (
                  <DurationSelect
                    value={durationKey || "unlimited"}
                    disabled
                    options={DURATION_OPTIONS.map((d) => ({
                      value: d.value,
                      label: existingToken
                        ? resolveDurationLabel(existingToken.lifespanMs)
                        : d.label,
                    }))}
                    onChange={() => {}}
                  />
                )}
              </div>
            </div>
          </section>

          {/* =============================================================== */}
          {/* Card 2: 4-Tab Permissions Matrix Card (Screenshots 5, 6, 7, 8)  */}
          {/* =============================================================== */}
          <section className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <div className="grid grid-cols-2 divide-x divide-[#eaeaef] border-b border-[#eaeaef] sm:grid-cols-4">
              {(
                [
                  { id: "collectionTypes", label: t("Collection Types") },
                  { id: "singleTypes", label: t("Single Types") },
                  { id: "plugins", label: t("Plugins") },
                  { id: "settings", label: t("Settings") },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "py-3.5 text-center text-[13px] transition-colors cursor-pointer",
                      isActive
                        ? "border-t-2 border-t-[#b7410e] bg-white font-bold text-[#b7410e]"
                        : "border-t-2 border-t-transparent bg-[#f6f6f9] font-semibold text-[#666687] hover:text-[#32324d]",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === "collectionTypes" &&
              renderContentTypesMatrix(collectionTypes, "collection types")}
            {activeTab === "singleTypes" &&
              renderContentTypesMatrix(singleTypes, "single types")}
            {activeTab === "plugins" && renderAccordionStack(PLUGINS_ACCORDIONS)}
            {activeTab === "settings" && renderAccordionStack(SETTINGS_ACCORDIONS)}
          </section>
        </div>
      </div>

      {/* =================================================================== */}
      {/* Read-Only Inherited Conditions Modal (Matches Screenshots 9 & 10)   */}
      {/* =================================================================== */}
      <Dialog
        open={Boolean(conditionsTarget)}
        onOpenChange={(open) => !open && setConditionsTarget(null)}
      >
        <DialogContent
          hideHeader
          title={
            conditionsTarget
              ? `${conditionsTarget.parentBreadcrumb} / ${conditionsTarget.targetBreadcrumb}`
              : "Conditions"
          }
          overlayClassName="z-[60] bg-[#212134]/25"
          className="z-[70] max-w-[740px] overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.16)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#eaeaef] bg-white px-6 py-4">
            <div className="flex items-center gap-2.5 text-[13px]">
              <span className="text-[#666687]">{conditionsTarget?.parentBreadcrumb}</span>
              <span className="text-[#8e8ea9]">/</span>
              <span className="font-bold text-[#32324d]">
                {conditionsTarget?.targetBreadcrumb}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setConditionsTarget(null)}
              aria-label={t("Close conditions modal")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body (Matches Screenshot 9 when unchecked, Screenshot 10 when checked) */}
          <div className="space-y-4 bg-white px-8 py-7">
            <p className="text-[13px] text-[#666687]">
              {t("These conditions are inherited from your permissions and are read-only.")}
            </p>

            {(conditionsTarget?.checkedActionLabels ?? []).length === 0 ? (
              <p className="text-[13px] leading-relaxed text-[#32324d]">
                You first need to select actions (create, read, update, ...) before defining
                conditions on them.
              </p>
            ) : (
              <div className="space-y-2.5">
                {(conditionsTarget?.checkedActionLabels ?? []).map((lbl) => (
                  <div
                    key={lbl}
                    className="flex flex-wrap items-center gap-8 rounded-[4px] bg-[#f6f6f9] px-7 py-3.5"
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.05em]">
                      <span className="text-[#32324d]">{t("CAN")}</span>
                      <span className="max-w-[140px] truncate text-[#b7410e]">
                        {lbl.toUpperCase()}
                      </span>
                      <span className="text-[#32324d]">{t("WHEN")}</span>
                    </div>

                    <span className="text-[13px] text-[#666687]">{t("No conditions applied.")}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer: Single Left-Aligned "Close" Button (Matches Screenshots 9 & 10) */}
          <div className="flex items-center justify-start border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
            <button
              type="button"
              onClick={() => setConditionsTarget(null)}
              className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
            >
              {t("Close")}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Regenerate Confirmation Popup */}
      <ConfirmDialog
        open={regenerateConfirmOpen}
        onOpenChange={setRegenerateConfirmOpen}
        title={t("Regenerate Admin Token?")}
        description={t("Are you sure you want to regenerate this Admin Token? Integrations using the current secret key will lose access immediately.")}
        confirmLabel="Regenerate"
        loading={regenerateMut.isPending}
        onConfirm={() => regenerateMut.mutate()}
      />
    </div>
  );
}
