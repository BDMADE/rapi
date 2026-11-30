import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Checkbox, ConfirmDialog, useToast } from "@/components/ui";
import {
  type ApiTokenDto,
  api,
  type ContentTypeSchema,
  type TokenType,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export type TokenScopeVariant = "api" | "transfer" | "admin";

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

const TOKEN_TYPE_OPTIONS: { value: TokenType; label: string }[] = [
  { value: "read-only", label: t("Read-only") },
  { value: "full-access", label: t("Full access") },
  { value: "custom", label: t("Custom") },
];

interface BoundRouteAction {
  actionId: string;
  shortName: string;
  isReadAction: boolean;
  httpMethod: "GET" | "POST" | "PUT" | "DELETE";
  routePath: string;
  targetUid?: string;
}

interface PermissionControllerBlock {
  controllerName: string;
  actions: BoundRouteAction[];
}

interface PermissionAccordionSection {
  key: string;
  title: string;
  controllers: PermissionControllerBlock[];
}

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

function buildPermissionSections(contentTypes: ContentTypeSchema[]): PermissionAccordionSection[] {
  const sortedSchemas = [...contentTypes]
    .filter((s) => s.kind === "collectionType" || s.kind === "singleType")
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  const contentSections: PermissionAccordionSection[] = sortedSchemas.map((schema) => {
    const isSingle = schema.kind === "singleType";
    const baseEndpoint = isSingle
      ? `/api/${schema.singularName}`
      : `/api/${schema.pluralName}`;

    const actions: BoundRouteAction[] = isSingle
      ? [
          {
            actionId: `${schema.uid}.find`,
            shortName: "find",
            isReadAction: true,
            httpMethod: "GET",
            routePath: baseEndpoint,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.update`,
            shortName: "update",
            isReadAction: false,
            httpMethod: "PUT",
            routePath: baseEndpoint,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.delete`,
            shortName: "delete",
            isReadAction: false,
            httpMethod: "DELETE",
            routePath: baseEndpoint,
            targetUid: schema.uid,
          },
        ]
      : [
          {
            actionId: `${schema.uid}.find`,
            shortName: "find",
            isReadAction: true,
            httpMethod: "GET",
            routePath: baseEndpoint,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.findOne`,
            shortName: "findOne",
            isReadAction: true,
            httpMethod: "GET",
            routePath: `${baseEndpoint}/:id`,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.create`,
            shortName: "create",
            isReadAction: false,
            httpMethod: "POST",
            routePath: baseEndpoint,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.update`,
            shortName: "update",
            isReadAction: false,
            httpMethod: "PUT",
            routePath: `${baseEndpoint}/:id`,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.delete`,
            shortName: "delete",
            isReadAction: false,
            httpMethod: "DELETE",
            routePath: `${baseEndpoint}/:id`,
            targetUid: schema.uid,
          },
        ];

    return {
      key: schema.uid,
      title: schema.displayName,
      controllers: [
        {
          controllerName: schema.singularName.toUpperCase(),
          actions,
        },
      ],
    };
  });

  const pluginSections: PermissionAccordionSection[] = [
    {
      key: "plugin::content-type-builder",
      title: t("Content-type-builder"),
      controllers: [
        {
          controllerName: "COMPONENTS",
          actions: [
            {
              actionId: "plugin::content-type-builder.components.getComponents",
              shortName: "getComponents",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/content-type-builder/components",
            },
            {
              actionId: "plugin::content-type-builder.components.getComponent",
              shortName: "getComponent",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/content-type-builder/components/:uid",
            },
          ],
        },
        {
          controllerName: "CONTENT-TYPES",
          actions: [
            {
              actionId: "plugin::content-type-builder.read",
              shortName: "getContentTypes",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/content-type-builder/content-types",
            },
            {
              actionId: "plugin::content-type-builder.content-types.getContentType",
              shortName: "getContentType",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/content-type-builder/content-types/:uid",
            },
          ],
        },
      ],
    },
    {
      key: "plugin::email",
      title: t("Email"),
      controllers: [
        {
          controllerName: "EMAIL",
          actions: [
            {
              actionId: "plugin::email.email.send",
              shortName: "send",
              isReadAction: false,
              httpMethod: "POST",
              routePath: "/api/email",
            },
          ],
        },
      ],
    },
    {
      key: "plugin::upload",
      title: t("Upload"),
      controllers: [
        {
          controllerName: "CONTENT-API",
          actions: [
            {
              actionId: "plugin::upload.read",
              shortName: "find",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/upload/files",
            },
            {
              actionId: "plugin::upload.content-api.findOne",
              shortName: "findOne",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/upload/files/:id",
            },
            {
              actionId: "plugin::upload.assets.create",
              shortName: "upload",
              isReadAction: false,
              httpMethod: "POST",
              routePath: "/api/upload",
            },
            {
              actionId: "plugin::upload.content-api.destroy",
              shortName: "destroy",
              isReadAction: false,
              httpMethod: "DELETE",
              routePath: "/api/upload/files/:id",
            },
          ],
        },
      ],
    },
    {
      key: "plugin::i18n",
      title: "I18n",
      controllers: [
        {
          controllerName: "LOCALES",
          actions: [
            {
              actionId: "plugin::i18n.locale.read",
              shortName: "listLocales",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/i18n/locales",
            },
          ],
        },
      ],
    },
    {
      key: "plugin::users-permissions",
      title: t("Users-permissions"),
      controllers: [
        {
          controllerName: "AUTH",
          actions: [
            {
              actionId: "plugin::users-permissions.auth.callback",
              shortName: "callback",
              isReadAction: false,
              httpMethod: "POST",
              routePath: "/api/auth/local",
            },
            {
              actionId: "plugin::users-permissions.auth.register",
              shortName: "register",
              isReadAction: false,
              httpMethod: "POST",
              routePath: "/api/auth/local/register",
            },
            {
              actionId: "plugin::users-permissions.auth.forgotPassword",
              shortName: "forgotPassword",
              isReadAction: false,
              httpMethod: "POST",
              routePath: "/api/auth/forgot-password",
            },
            {
              actionId: "plugin::users-permissions.auth.resetPassword",
              shortName: "resetPassword",
              isReadAction: false,
              httpMethod: "POST",
              routePath: "/api/auth/reset-password",
            },
          ],
        },
        {
          controllerName: "PERMISSIONS",
          actions: [
            {
              actionId: "plugin::users-permissions.permissions.getPermissions",
              shortName: "getPermissions",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/users-permissions/permissions",
            },
          ],
        },
        {
          controllerName: "ROLE",
          actions: [
            {
              actionId: "plugin::users-permissions.role.find",
              shortName: "find",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/users-permissions/roles",
            },
            {
              actionId: "plugin::users-permissions.role.findOne",
              shortName: "findOne",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/users-permissions/roles/:id",
            },
          ],
        },
        {
          controllerName: "USER",
          actions: [
            {
              actionId: "plugin::users-permissions.user.find",
              shortName: "find",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/users",
            },
            {
              actionId: "plugin::users-permissions.user.me",
              shortName: "me",
              isReadAction: true,
              httpMethod: "GET",
              routePath: "/api/users/me",
            },
            {
              actionId: "plugin::users-permissions.user.create",
              shortName: "create",
              isReadAction: false,
              httpMethod: "POST",
              routePath: "/api/users",
            },
            {
              actionId: "plugin::users-permissions.user.destroy",
              shortName: "destroy",
              isReadAction: false,
              httpMethod: "DELETE",
              routePath: "/api/users/:id",
            },
          ],
        },
      ],
    },
  ];

  return [...contentSections, ...pluginSections];
}

function getScopeMeta(scope: TokenScopeVariant) {
  if (scope === "transfer") {
    return {
      backendKind: "admin" as const,
      basePath: "/settings/transfer-tokens",
      pluralTitle: "Transfer Tokens",
      singularTitle: "Transfer Token",
      subtitle: "List of generated transfer tokens",
    };
  }
  if (scope === "admin") {
    return {
      backendKind: "admin" as const,
      basePath: "/settings/admin-tokens",
      pluralTitle: "Admin Tokens",
      singularTitle: "Admin Token",
      subtitle: "List of generated tokens to consume the administration API",
    };
  }
  return {
    backendKind: "api" as const,
    basePath: "/settings/api-tokens",
    pluralTitle: "API Tokens",
    singularTitle: "API Token",
    subtitle: "List of generated tokens to consume the API",
  };
}

// ============================================================================
// Strapi Custom Popover Select (Matches Screenshot 2 dropdown menu)
// ============================================================================

function StrapiTokenSelect({
  value,
  placeholder,
  disabled,
  error,
  options,
  onChange,
}: {
  value: string;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  options: { value: string; label: string }[];
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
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
          {selectedLabel ?? placeholder ?? "Select"}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[#666687]" />
      </button>

      {open && !disabled && (
        <div className="absolute right-0 left-0 z-30 mt-1 overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_4px_16px_rgba(33,33,52,0.12)]">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center px-4 py-2.5 text-left text-[13px] transition-colors cursor-pointer",
                  isSelected
                    ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                    : "text-[#32324d] hover:bg-[#f6f6f9]",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Page 1: API Tokens List Page (Matches Screenshot 1 pixel-for-pixel)
// ============================================================================

export function TokensPage({
  defaultKind = "api",
  scopeVariant,
}: {
  defaultKind?: "api" | "admin";
  scopeVariant?: TokenScopeVariant;
}) {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const resolvedScope: TokenScopeVariant =
    scopeVariant ?? (defaultKind === "admin" ? "admin" : "api");
  const meta = getScopeMeta(resolvedScope);

  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [pendingDeleteToken, setPendingDeleteToken] = useState<ApiTokenDto | null>(null);

  const tokensQuery = useQuery({
    queryKey: ["tokens", meta.backendKind],
    queryFn: () => api.listTokens(meta.backendKind),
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
    mutationFn: (id: string) => api.deleteToken(meta.backendKind, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tokens", meta.backendKind] });
      setPendingDeleteToken(null);
      pushToast({ title: `${meta.singularTitle} deleted`, tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Delete failed"), description: e.message, tone: "error" }),
  });

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header */}
        <div className="mb-7 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {meta.pluralTitle}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">{meta.subtitle}</p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <a
              href="https://docs.strapi.io/user-docs/settings/API-tokens"
              target="_blank"
              rel="noreferrer"
              aria-label={t("API tokens documentation")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              onClick={() => navigate(`${meta.basePath}/create`)}
              className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.3} />
              <span>Create new {meta.singularTitle}</span>
            </button>
          </div>
        </div>

        {/* Tokens Table Card */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {tokensQuery.isLoading ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              Loading {meta.pluralTitle.toLowerCase()}...
            </div>
          ) : sortedTokens.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-[14px] font-semibold text-[#32324d]">
                No {meta.pluralTitle.toLowerCase()} yet
              </p>
              <p className="mt-1 text-[13px] text-[#666687]">
                Click &ldquo;Create new {meta.singularTitle}&rdquo; above to generate your first
                scoped token.
              </p>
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
                      onClick={() => navigate(`${meta.basePath}/${token.id}`)}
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
                            onClick={() => navigate(`${meta.basePath}/${token.id}`)}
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

      {/* Delete Token Confirmation Popup */}
      <ConfirmDialog
        open={Boolean(pendingDeleteToken)}
        onOpenChange={(open) => {
          if (!open && !deleteMut.isPending) setPendingDeleteToken(null);
        }}
        title={pendingDeleteToken ? `Delete ${pendingDeleteToken.name}?` : "Delete 1 item?"}
        description={t("Are you sure you want to delete the selected item?")}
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
// Page 2: Create / Edit API Token Page (Matches Screenshots 2 & 3)
// ============================================================================

export function TokenEditorPage({
  scopeVariant = "api",
}: {
  scopeVariant?: TokenScopeVariant;
}) {
  const { tokenId } = useParams<{ tokenId?: string }>();
  const isCreateMode = !tokenId;
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const meta = getScopeMeta(scopeVariant);

  const initialRevealedKey =
    (location.state as { accessKey?: string } | null)?.accessKey ?? null;

  const [isScrolled, setIsScrolled] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [durationKey, setDurationKey] = useState<string>("");
  const [tokenType, setTokenType] = useState<TokenType>("custom");
  const [selectedActions, setSelectedActions] = useState<Set<string>>(new Set());
  const [expandedSectionKey, setExpandedSectionKey] = useState<string | null>(null);
  const [inspectedAction, setInspectedAction] = useState<{
    controllerName: string;
    action: BoundRouteAction;
  } | null>(null);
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
    queryKey: ["tokens", meta.backendKind],
    queryFn: () => api.listTokens(meta.backendKind),
    enabled: !isCreateMode,
  });

  const existingToken = useMemo(
    () => (tokensQuery.data ?? []).find((t) => t.id === tokenId) ?? null,
    [tokensQuery.data, tokenId],
  );

  // Hydrate form when editing an existing token
  useEffect(() => {
    if (!isCreateMode && existingToken) {
      setName(existingToken.name);
      setDescription(existingToken.description ?? "");
      setTokenType(existingToken.tokenType);
      const matchedDur = DURATION_OPTIONS.find((d) => d.ms === existingToken.lifespanMs);
      setDurationKey(matchedDur ? matchedDur.value : "unlimited");
      setSelectedActions(new Set(existingToken.permissions.map((p) => p.action)));
    }
  }, [isCreateMode, existingToken]);

  const permissionSections = useMemo(
    () => buildPermissionSections(schemasQuery.data?.contentTypes ?? []),
    [schemasQuery.data?.contentTypes],
  );

  const allSectionActions = useMemo(
    () =>
      permissionSections.flatMap((sec) =>
        sec.controllers.flatMap((ctrl) => ctrl.actions),
      ),
    [permissionSections],
  );

  const isActionChecked = (action: BoundRouteAction): boolean => {
    if (tokenType === "full-access") return true;
    if (tokenType === "read-only") return action.isReadAction;
    return selectedActions.has(action.actionId);
  };

  const toggleSingleAction = (actionId: string, checked: boolean) => {
    if (tokenType !== "custom") return;
    setSelectedActions((prev) => {
      const next = new Set(prev);
      if (checked) next.add(actionId);
      else next.delete(actionId);
      return next;
    });
  };

  const toggleControllerSelectAll = (ctrl: PermissionControllerBlock, checked: boolean) => {
    if (tokenType !== "custom") return;
    setSelectedActions((prev) => {
      const next = new Set(prev);
      for (const act of ctrl.actions) {
        if (checked) next.add(act.actionId);
        else next.delete(act.actionId);
      }
      return next;
    });
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const trimmedName = name.trim();
      const permissionsPayload =
        tokenType === "custom"
          ? Array.from(selectedActions).map((actionId) => {
              const found = allSectionActions.find((a) => a.actionId === actionId);
              return {
                action: actionId,
                targetUid: found?.targetUid ?? null,
              };
            })
          : [];

      if (isCreateMode) {
        const chosenDur =
          DURATION_OPTIONS.find((d) => d.value === durationKey) ??
          DURATION_OPTIONS[DURATION_OPTIONS.length - 1];
        return {
          mode: "create" as const,
          created: await api.createToken(meta.backendKind, {
            name: trimmedName,
            description: description.trim(),
            type: tokenType,
            lifespanMs: chosenDur.ms,
            permissions: permissionsPayload,
          }),
        };
      }

      return {
        mode: "update" as const,
        updated: await api.updateToken(meta.backendKind, tokenId!, {
          name: trimmedName,
          description: description.trim(),
          type: tokenType,
          permissions: permissionsPayload,
        }),
      };
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["tokens", meta.backendKind] });
      if (res.mode === "create") {
        setRevealedKey(res.created.accessKey);
        pushToast({
          title: `${meta.singularTitle} created`,
          description: t("Make sure to copy your new token key now."),
          tone: "success",
        });
        navigate(`${meta.basePath}/${res.created.id}`, {
          replace: true,
          state: { accessKey: res.created.accessKey },
        });
      } else {
        pushToast({ title: `${meta.singularTitle} updated`, tone: "success" });
      }
    },
    onError: (e: Error) =>
      pushToast({ title: t("Failed to save token"), description: e.message, tone: "error" }),
  });

  const regenerateMut = useMutation({
    mutationFn: () => api.regenerateToken(meta.backendKind, tokenId!),
    onSuccess: (regenerated) => {
      queryClient.invalidateQueries({ queryKey: ["tokens", meta.backendKind] });
      setRevealedKey(regenerated.accessKey);
      setRegenerateConfirmOpen(false);
      pushToast({
        title: t("Token regenerated"),
        description: t("Copy the new secret key above — the previous key has been revoked."),
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Regenerate failed"), description: e.message, tone: "error" }),
  });

  const handleSaveClick = () => {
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
    ? `Create ${meta.singularTitle}`
    : name.trim() || existingToken?.name || meta.singularTitle;

  const methodBadgeStyle = (method: BoundRouteAction["httpMethod"]) => {
    switch (method) {
      case "GET":
        return "bg-[#eaf5ff] text-[#0c75af] border-[#bae0ff]";
      case "POST":
        return "bg-[#eafbe7] text-[#2f6846] border-[#c6f0c2]";
      case "PUT":
        return "bg-[#fdf4dc] text-[#be5d01] border-[#fae7b9]";
      case "DELETE":
        return "bg-[#fcecea] text-[#d02b20] border-[#f5c0b8]";
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      {/* Compact Sticky Header when Scrolled (Matches Screenshot 3 top bar) */}
      {isScrolled && (
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#eaeaef] bg-white px-10 py-3 shadow-[0_1px_2px_rgba(33,33,52,0.03)]">
          <div className="flex items-center gap-3">
            <Link
              to={meta.basePath}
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

            <a
              href="https://docs.strapi.io/user-docs/settings/API-tokens"
              target="_blank"
              rel="noreferrer"
              aria-label={t("API tokens documentation")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              disabled={saveMut.isPending}
              onClick={handleSaveClick}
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
        {/* Expanded Top Header (Matches Screenshot 2) */}
        <div className="mb-7">
          <Link
            to={meta.basePath}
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

              <a
                href="https://docs.strapi.io/user-docs/settings/API-tokens"
                target="_blank"
                rel="noreferrer"
                aria-label={t("API tokens documentation")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
              >
                <HelpCircle className="h-4 w-4" />
              </a>

              <button
                type="button"
                disabled={saveMut.isPending}
                onClick={handleSaveClick}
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
          {/* Card 1: Details                                                 */}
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
                    <StrapiTokenSelect
                      value={durationKey}
                      placeholder={t("Select")}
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
                  <StrapiTokenSelect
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

              {/* Token type* */}
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Token type")}<span className="text-[#d02b20]">*</span>
                </label>
                <StrapiTokenSelect
                  value={tokenType}
                  options={TOKEN_TYPE_OPTIONS}
                  onChange={(next) => setTokenType(next as TokenType)}
                />
              </div>
            </div>
          </section>

          {/* =============================================================== */}
          {/* Card 2: Permissions + Advanced settings Split Card              */}
          {/* =============================================================== */}
          <section className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px]">
              {/* Left Column: Permissions Accordion */}
              <div className="bg-white px-7 py-6">
                <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">
                  {t("Permissions")}
                </h2>
                <p className="mt-0.5 text-[12px] text-[#666687]">
                  {t("Only actions bound by a route are listed below.")}
                </p>

                <div className="mt-5 space-y-0.5">
                  {permissionSections.map((section, idx) => {
                    const isExpanded = expandedSectionKey === section.key;
                    const zebraGray = idx % 2 === 0;

                    return (
                      <div
                        key={section.key}
                        className={cn(
                          "overflow-hidden rounded-[4px] transition-colors",
                          isExpanded ? "border border-[#b7410e] bg-white" : "border border-transparent",
                        )}
                      >
                        {/* Accordion Trigger Header */}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSectionKey((cur) =>
                              cur === section.key ? null : section.key,
                            )
                          }
                          className={cn(
                            "flex w-full items-center gap-3.5 px-5 py-4 text-left transition-colors cursor-pointer focus:outline-none",
                            isExpanded
                              ? "bg-[#fdf2ed]"
                              : zebraGray
                                ? "bg-[#f6f6f9] hover:bg-[#f0f0f5]"
                                : "bg-white hover:bg-[#fafafd]",
                          )}
                        >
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

                          <span
                            className={cn(
                              "text-[14px] leading-5",
                              isExpanded
                                ? "font-bold text-[#b7410e]"
                                : "font-semibold text-[#32324d]",
                            )}
                          >
                            {section.title}
                          </span>
                        </button>

                        {/* Expanded Controller Actions Body */}
                        {isExpanded && (
                          <div className="space-y-6 bg-white px-6 py-5">
                            {section.controllers.map((ctrl) => {
                              const allCtrlChecked =
                                ctrl.actions.length > 0 &&
                                ctrl.actions.every((a) => isActionChecked(a));

                              return (
                                <div key={ctrl.controllerName}>
                                  {/* Controller Sub-header with middle hairline + Select all */}
                                  <div className="flex items-center gap-4">
                                    <span className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#666687]">
                                      {ctrl.controllerName}
                                    </span>
                                    <div className="h-px flex-1 bg-[#f0f0f5]" />
                                    <label
                                      className={cn(
                                        "flex items-center gap-2 text-[13px] text-[#32324d]",
                                        tokenType === "custom"
                                          ? "cursor-pointer"
                                          : "opacity-65 cursor-not-allowed",
                                      )}
                                    >
                                      <Checkbox
                                        checked={allCtrlChecked}
                                        disabled={tokenType !== "custom"}
                                        onCheckedChange={(v) =>
                                          toggleControllerSelectAll(ctrl, Boolean(v))
                                        }
                                        className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                                      />
                                      <span>{t("Select all")}</span>
                                    </label>
                                  </div>

                                  {/* 2-Column Action Checkboxes Grid */}
                                  <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3.5 pl-1 sm:grid-cols-2">
                                    {ctrl.actions.map((act) => {
                                      const checked = isActionChecked(act);
                                      const isInspected =
                                        inspectedAction?.action.actionId === act.actionId;

                                      return (
                                        <div
                                          key={act.actionId}
                                          className="group flex items-center justify-between gap-2 pr-2"
                                        >
                                          <label
                                            className={cn(
                                              "flex items-center gap-2.5 text-[13px] text-[#32324d]",
                                              tokenType === "custom"
                                                ? "cursor-pointer"
                                                : "opacity-75 cursor-not-allowed",
                                            )}
                                          >
                                            <Checkbox
                                              checked={checked}
                                              disabled={tokenType !== "custom"}
                                              onCheckedChange={(v) =>
                                                toggleSingleAction(act.actionId, Boolean(v))
                                              }
                                              className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                                            />
                                            <span>{act.shortName}</span>
                                          </label>

                                          <button
                                            type="button"
                                            onClick={() =>
                                              setInspectedAction({
                                                controllerName: ctrl.controllerName.toLowerCase(),
                                                action: act,
                                              })
                                            }
                                            aria-label={`Show bound route for ${act.shortName}`}
                                            className={cn(
                                              "inline-flex h-6 w-6 items-center justify-center rounded-[4px] transition-opacity cursor-pointer",
                                              isInspected
                                                ? "bg-[#fdf2ed] text-[#b7410e] opacity-100"
                                                : "text-[#666687] opacity-0 group-hover:opacity-100 hover:bg-[#f6f6f9] hover:text-[#32324d]",
                                            )}
                                          >
                                            <Settings className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      );
                                    })}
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
              </div>

              {/* Right Column: Advanced settings / Bound Route Panel */}
              <div className="border-t border-[#eaeaef] bg-[#ededf2] px-7 py-6 lg:border-t-0 lg:border-l">
                <h3 className="text-[16px] leading-6 font-semibold text-[#32324d]">
                  {t("Advanced settings")}
                </h3>

                {!inspectedAction ? (
                  <p className="mt-1.5 text-[12px] leading-relaxed text-[#666687]">
                    Select the application&apos;s actions or the plugin&apos;s actions and click on
                    the cog icon to display the bound route
                  </p>
                ) : (
                  <div className="mt-4">
                    <div className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                      Bound route to {inspectedAction.controllerName}.
                      {inspectedAction.action.shortName}
                    </div>

                    <div className="mt-2.5 flex items-center overflow-hidden rounded-[4px] border border-[#dcdce4] bg-white">
                      <span
                        className={cn(
                          "border-r px-3 py-2 text-[11px] font-bold uppercase tracking-wider",
                          methodBadgeStyle(inspectedAction.action.httpMethod),
                        )}
                      >
                        {inspectedAction.action.httpMethod}
                      </span>
                      <code className="truncate px-3 py-2 font-mono text-[12px] text-[#32324d]">
                        {inspectedAction.action.routePath}
                      </code>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Regenerate Confirmation Popup */}
      <ConfirmDialog
        open={regenerateConfirmOpen}
        onOpenChange={setRegenerateConfirmOpen}
        title={t("Regenerate token?")}
        description={t("Are you sure you want to regenerate this token? Applications using the current secret key will lose access immediately.")}
        confirmLabel="Regenerate"
        loading={regenerateMut.isPending}
        onConfirm={() => regenerateMut.mutate()}
      />
    </div>
  );
}
