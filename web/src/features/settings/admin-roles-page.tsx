import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Checkbox,
  ConfirmDialog,
  Dialog,
  DialogContent,
  useToast,
} from "@/components/ui";
import { Tooltip } from "@/components/ui/tooltip";
import {
  type AdminRoleDto,
  api,
  type ContentTypeSchema,
  type PermissionRule,
} from "@/lib/api";
import { cn } from "@/lib/utils";

// ============================================================================
// Helpers & Permission Catalog Definitions (Matches Screenshots 1–15)
// ============================================================================

function formatCreatedRoleDefaultDescription(): string {
  const now = new Date();
  const month = now.toLocaleString("en-US", { month: "long" });
  const day = now.getDate();
  const year = now.getFullYear();
  const mod10 = day % 10;
  const mod100 = day % 100;
  const suffix =
    mod10 === 1 && mod100 !== 11
      ? "st"
      : mod10 === 2 && mod100 !== 12
        ? "nd"
        : mod10 === 3 && mod100 !== 13
          ? "rd"
          : "th";
  return `Created ${month} ${day}${suffix}, ${year}`;
}

function defaultRoleDescription(role: AdminRoleDto): string {
  if (role.description?.trim()) return role.description;
  if (role.id === "role_author" || role.code.includes("author")) {
    return "Authors can manage the content they have created.";
  }
  if (role.id === "role_editor" || role.code.includes("editor")) {
    return "Editors can manage and publish contents including those of other users.";
  }
  if (role.id === "role_super_admin" || role.code.includes("super")) {
    return "Super Admins can access and manage all features and settings.";
  }
  return "";
}

function isBuiltInSystemRole(roleId: string): boolean {
  return (
    roleId === "role_super_admin" ||
    roleId === "role_editor" ||
    roleId === "role_author"
  );
}

export type ContentPermColumn = "create" | "read" | "update" | "delete" | "publish";

export const CONTENT_PERM_COLUMNS: {
  col: ContentPermColumn;
  label: string;
  action: string;
  supportsFields: boolean;
}[] = [
  {
    col: "create",
    label: t("CREATE"),
    action: "plugin::content-manager.explorer.create",
    supportsFields: true,
  },
  {
    col: "read",
    label: t("READ"),
    action: "plugin::content-manager.explorer.read",
    supportsFields: true,
  },
  {
    col: "update",
    label: t("UPDATE"),
    action: "plugin::content-manager.explorer.update",
    supportsFields: true,
  },
  {
    col: "delete",
    label: "DELETE",
    action: "plugin::content-manager.explorer.delete",
    supportsFields: false,
  },
  {
    col: "publish",
    label: t("PUBLISH"),
    action: "plugin::content-manager.explorer.publish",
    supportsFields: false,
  },
];

interface SubSectionActionItem {
  action: string;
  label: string;
}

interface AccordionSubSection {
  heading: string;
  actions: SubSectionActionItem[];
}

export interface RolePermissionAccordionDef {
  key: string;
  title: string;
  subtitle: string;
  sections: AccordionSubSection[];
}

// Matches Screenshots 4, 5, 6, 7 pixel-for-pixel
export const PLUGINS_ACCORDIONS: RolePermissionAccordionDef[] = [
  {
    key: "plugin::content-manager",
    title: t("Content manager"),
    subtitle: "Permissions settings for the content-manager plugin",
    sections: [
      {
        heading: "SINGLE TYPES",
        actions: [
          {
            action: "plugin::content-manager.single-types.configure-view",
            label: t("Configure view"),
          },
        ],
      },
      {
        heading: "COLLECTION TYPES",
        actions: [
          {
            action: "plugin::content-manager.collection-types.configure-view",
            label: t("Configure view"),
          },
        ],
      },
      {
        heading: "COMPONENTS",
        actions: [
          {
            action: "plugin::content-manager.components.configure-layout",
            label: t("Configure Layout"),
          },
        ],
      },
    ],
  },
  {
    key: "plugin::content-type-builder",
    title: t("Content type builder"),
    subtitle: "Permissions settings for the content-type-builder plugin",
    sections: [
      {
        heading: "GENERAL",
        actions: [{ action: "plugin::content-type-builder.read", label: t("Read") }],
      },
    ],
  },
  {
    key: "plugin::upload",
    title: t("Media Library"),
    subtitle: "Permissions settings for the upload plugin",
    sections: [
      {
        heading: "GENERAL",
        actions: [
          { action: "plugin::upload.read", label: t("Access the Media Library") },
          { action: "plugin::upload.configure-view", label: t("Configure view") },
        ],
      },
      {
        heading: "ASSETS",
        actions: [
          { action: "plugin::upload.assets.create", label: t("Create (upload)") },
          {
            action: "plugin::upload.assets.update",
            label: t("Update (crop, details, replace) + delete"),
          },
          { action: "plugin::upload.assets.download", label: t("Download") },
          { action: "plugin::upload.assets.copy-link", label: t("Copy link") },
        ],
      },
    ],
  },
  {
    key: "plugin::users-permissions",
    title: t("Users permissions"),
    subtitle: "Permissions settings for the users-permissions plugin",
    sections: [
      {
        heading: "ROLES",
        actions: [
          { action: "plugin::users-permissions.roles.create", label: t("Create") },
          { action: "plugin::users-permissions.roles.read", label: t("Read") },
          { action: "plugin::users-permissions.roles.update", label: t("Update") },
          { action: "plugin::users-permissions.roles.delete", label: t("Delete") },
        ],
      },
      {
        heading: "PROVIDERS",
        actions: [
          { action: "plugin::users-permissions.providers.read", label: t("Read") },
          { action: "plugin::users-permissions.providers.update", label: t("Edit") },
        ],
      },
      {
        heading: "EMAILTEMPLATES",
        actions: [
          { action: "plugin::users-permissions.email-templates.read", label: t("Read") },
          { action: "plugin::users-permissions.email-templates.update", label: t("Edit") },
        ],
      },
      {
        heading: "ADVANCEDSETTINGS",
        actions: [
          { action: "plugin::users-permissions.advanced-settings.read", label: t("Read") },
          { action: "plugin::users-permissions.advanced-settings.update", label: t("Edit") },
        ],
      },
    ],
  },
];

// Matches Screenshots 8, 9, 10, 11, 12, 13, 14, 15 pixel-for-pixel
export const SETTINGS_ACCORDIONS: RolePermissionAccordionDef[] = [
  {
    key: "settings::email",
    title: t("Email"),
    subtitle: "Permissions settings for the email settings",
    sections: [
      {
        heading: "GENERAL",
        actions: [
          {
            action: "plugin::email.settings.read",
            label: t("Access the Email Settings page"),
          },
        ],
      },
    ],
  },
  {
    key: "settings::media-library",
    title: t("Media library"),
    subtitle: "Permissions settings for the media library settings",
    sections: [
      {
        heading: "GENERAL",
        actions: [
          {
            action: "plugin::upload.settings.read",
            label: t("Access the Media Library settings page"),
          },
        ],
      },
    ],
  },
  {
    key: "settings::i18n",
    title: t("Internationalization"),
    subtitle: "Permissions settings for the internationalization settings",
    sections: [
      {
        heading: "LOCALES",
        actions: [
          { action: "plugin::i18n.locale.create", label: t("Create") },
          { action: "plugin::i18n.locale.read", label: t("Read") },
          { action: "plugin::i18n.locale.update", label: t("Update") },
          { action: "plugin::i18n.locale.delete", label: t("Delete") },
        ],
      },
    ],
  },
  {
    key: "settings::marketplace",
    title: t("Plugins and marketplace"),
    subtitle: "Permissions settings for the plugins and marketplace settings",
    sections: [
      {
        heading: "MARKETPLACE",
        actions: [
          { action: "admin::marketplace.read", label: t("Access the marketplace") },
        ],
      },
    ],
  },
  {
    key: "settings::webhooks",
    title: t("Webhooks"),
    subtitle: "Permissions settings for the webhooks settings",
    sections: [
      {
        heading: "GENERAL",
        actions: [
          { action: "admin::webhooks.create", label: t("Create") },
          { action: "admin::webhooks.read", label: t("Read") },
          { action: "admin::webhooks.update", label: t("Update") },
          { action: "admin::webhooks.delete", label: t("Delete") },
        ],
      },
    ],
  },
  {
    key: "settings::users-roles",
    title: t("Users and roles"),
    subtitle: "Permissions settings for the users and roles settings",
    sections: [
      {
        heading: "USERS",
        actions: [
          { action: "admin::users.create", label: t("Create (invite)") },
          { action: "admin::users.read", label: t("Read") },
          { action: "admin::users.update", label: t("Update") },
          { action: "admin::users.delete", label: t("Delete") },
        ],
      },
      {
        heading: "ROLES",
        actions: [
          { action: "admin::roles.create", label: t("Create") },
          { action: "admin::roles.read", label: t("Read") },
          { action: "admin::roles.update", label: t("Update") },
          { action: "admin::roles.delete", label: t("Delete") },
        ],
      },
    ],
  },
  {
    key: "settings::api-tokens",
    title: t("Api tokens"),
    subtitle: "Permissions settings for the api tokens settings",
    sections: [
      {
        heading: "API TOKENS",
        actions: [
          {
            action: "admin::api-tokens.access",
            label: t("Access the API tokens settings page"),
          },
        ],
      },
      {
        heading: "GENERAL",
        actions: [
          { action: "admin::api-tokens.create", label: t("Create (generate)") },
          { action: "admin::api-tokens.read", label: t("Read") },
          { action: "admin::api-tokens.update", label: t("Update") },
          { action: "admin::api-tokens.regenerate", label: t("Regenerate") },
          { action: "admin::api-tokens.delete", label: t("Delete (revoke)") },
        ],
      },
    ],
  },
  {
    key: "settings::admin-tokens",
    title: t("Admin tokens"),
    subtitle: "Permissions settings for the admin tokens settings",
    sections: [
      {
        heading: "ADMIN TOKENS",
        actions: [
          {
            action: "admin::transfer.tokens.access",
            label: t("Access the Admin tokens settings page"),
          },
        ],
      },
      {
        heading: "GENERAL",
        actions: [
          { action: "admin::transfer.tokens.create", label: t("Create (generate)") },
          { action: "admin::transfer.tokens.read", label: t("Read") },
          { action: "admin::transfer.tokens.update", label: t("Update") },
          { action: "admin::transfer.tokens.regenerate", label: t("Regenerate") },
          { action: "admin::transfer.tokens.delete", label: t("Delete (revoke)") },
        ],
      },
    ],
  },
  {
    key: "settings::project",
    title: t("Project"),
    subtitle: "Permissions settings for the project settings",
    sections: [
      {
        heading: "PROJECT SETTINGS",
        actions: [
          { action: "admin::project-settings.read", label: t("Read project settings") },
          { action: "admin::project-settings.update", label: t("Update project settings") },
        ],
      },
    ],
  },
  {
    key: "settings::debug-support",
    title: t("Debug and support"),
    subtitle: "Permissions settings for the debug and support settings",
    sections: [
      {
        heading: "DIAGNOSTIC",
        actions: [
          {
            action: "admin::project-settings.diagnostic",
            label: t("Generate diagnostic snapshot"),
          },
        ],
      },
    ],
  },
];

interface ConditionsModalTarget {
  parentBreadcrumb: string;
  targetBreadcrumb: string;
  actions: {
    key: string;
    label: string;
  }[];
}

const BUILTIN_ROLE_CONDITIONS = [
  { id: "admin::is-creator", label: t("Is creator") },
  { id: "admin::has-same-role-as-creator", label: t("Has same role as creator") },
] as const;

export function humanizeSubHeading(raw: string): string {
  const upper = raw.trim().toUpperCase();
  if (upper === "EMAILTEMPLATES") return "Email templates";
  if (upper === "ADVANCEDSETTINGS") return "Advanced settings";
  if (upper === "API TOKENS") return "API tokens";
  const lower = raw.trim().toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function ConditionTreeSelect({
  selectedIds,
  disabled,
  onChange,
}: {
  selectedIds: string[];
  disabled?: boolean;
  onChange: (nextIds: string[]) => void;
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

  const allConditionIds = BUILTIN_ROLE_CONDITIONS.map((c) => c.id);
  const isAllSelected = allConditionIds.every((id) => selectedIds.includes(id));

  const summaryText = BUILTIN_ROLE_CONDITIONS.filter((c) => selectedIds.includes(c.id))
    .map((c) => c.label)
    .join(", ");

  const toggleSingle = (condId: string, checked: boolean) => {
    const set = new Set(selectedIds);
    if (checked) set.add(condId);
    else set.delete(condId);
    onChange(Array.from(set));
  };

  const toggleAllDefault = (checked: boolean) => {
    onChange(checked ? [...allConditionIds] : []);
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-[360px]">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-[4px] border bg-white px-3.5 text-left text-[13px] text-[#32324d] transition-colors",
          disabled
            ? "border-[#dcdce4] bg-[#f6f6f9] text-[#8e8ea9] cursor-not-allowed"
            : open
              ? "border-[#b7410e] ring-1 ring-[#b7410e] cursor-pointer"
              : "border-[#dcdce4] hover:border-[#c0c0cf] cursor-pointer",
        )}
      >
        <span className="truncate">{summaryText}</span>
        <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-[#666687]" />
      </button>

      {open && !disabled && (
        <div className="absolute right-0 left-0 z-[90] mt-1 rounded-[4px] border border-[#eaeaef] bg-white px-4 py-3.5 shadow-[0_6px_24px_rgba(33,33,52,0.14)]">
          {/* Parent "Default" Checkbox Row */}
          <label className="flex cursor-pointer items-center gap-2.5 py-1 text-[13px] text-[#32324d]">
            <Checkbox
              checked={isAllSelected}
              onCheckedChange={(v) => toggleAllDefault(Boolean(v))}
              className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
            />
            <span>{t("Default")}</span>
          </label>

          {/* Indented Child Condition Checkboxes */}
          <div className="mt-2 space-y-2.5 pl-3.5">
            {BUILTIN_ROLE_CONDITIONS.map((cond) => {
              const checked = selectedIds.includes(cond.id);
              return (
                <label
                  key={cond.id}
                  className="flex cursor-pointer items-center gap-2.5 py-0.5 text-[13px] text-[#32324d]"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(v) => toggleSingle(cond.id, Boolean(v))}
                    className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                  />
                  <span>{cond.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Page 1: Roles List Page (`/settings/roles`) — Matches Screenshot 1
// ============================================================================

export function AdminRolesListPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [pendingDeleteRole, setPendingDeleteRole] = useState<AdminRoleDto | null>(null);

  const rolesQuery = useQuery({
    queryKey: ["admin-roles"],
    queryFn: api.listRoles,
  });

  const filteredRoles = useMemo(() => {
    const list = [...(rolesQuery.data ?? [])].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        defaultRoleDescription(r).toLowerCase().includes(q),
    );
  }, [rolesQuery.data, searchQuery]);

  const deleteRoleMut = useMutation({
    mutationFn: (id: string) => api.deleteRole(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
      setPendingDeleteRole(null);
      pushToast({ title: t("Role deleted"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Cannot delete role"), description: e.message, tone: "error" }),
  });

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {t("Roles")}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">{t("List of roles")}</p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <a
              href="https://docs.strapi.io/user-docs/users-roles-permissions/configuring-administrator-roles"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Administrator roles documentation")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              onClick={() => navigate("/settings/roles/create")}
              className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.3} />
              <span>{t("Add new role")}</span>
            </button>
          </div>
        </div>

        {/* Search Button / Expandable Input Row */}
        <div className="mb-4 flex items-center">
          {!searchOpen ? (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t("Search roles")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex h-9 w-64 items-center gap-2 rounded-[4px] border border-[#b7410e] bg-white px-3 ring-1 ring-[#b7410e]">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#666687]" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("Search roles...")}
                className="w-full bg-transparent text-xs text-[#32324d] placeholder:text-[#8e8ea9] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSearchOpen(false);
                }}
                className="text-[#666687] hover:text-[#32324d] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Roles Table Card with Bottom Lavender "+ Add new role" Footer */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {rolesQuery.isLoading ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("Loading roles...")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="w-[210px] px-6 py-4">{t("NAME")}</th>
                    <th className="px-6 py-4">{t("DESCRIPTION")}</th>
                    <th className="w-[180px] px-6 py-4">{t("USERS")}</th>
                    <th className="w-[140px] px-6 py-4 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                  {filteredRoles.map((role) => {
                    const systemRole = isBuiltInSystemRole(role.id);
                    return (
                      <tr
                        key={role.id}
                        onClick={() => navigate(`/settings/roles/${role.id}`)}
                        className="cursor-pointer transition-colors hover:bg-[#fafafd]"
                      >
                        <td className="px-6 py-4 text-[#32324d] whitespace-nowrap">
                          {role.name}
                        </td>
                        <td className="px-6 py-4 text-[#32324d]">
                          {defaultRoleDescription(role)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-[#32324d]">
                          {role.userCount} {role.userCount <= 1 ? "user" : "users"}
                        </td>
                        <td
                          className="px-6 py-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Tooltip content={t("Duplicate role")}>
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(
                                    `/settings/roles/create?duplicate=${encodeURIComponent(role.id)}`,
                                  )
                                }
                                aria-label={`Duplicate ${role.name}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>

                            <Tooltip content={t("Edit role")}>
                              <button
                                type="button"
                                onClick={() => navigate(`/settings/roles/${role.id}`)}
                                aria-label={`Edit ${role.name}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>

                            <Tooltip
                              content={
                                systemRole
                                  ? "Default system roles cannot be deleted"
                                  : "Delete role"
                              }
                            >
                              <button
                                type="button"
                                disabled={systemRole}
                                onClick={() => !systemRole && setPendingDeleteRole(role)}
                                aria-label={`Delete ${role.name}`}
                                className={cn(
                                  "inline-flex h-7 w-7 items-center justify-center rounded-[4px] transition-colors",
                                  systemRole
                                    ? "text-[#8e8ea9] opacity-65 cursor-not-allowed"
                                    : "text-[#666687] hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer",
                                )}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Full-Width Bottom Lavender "+ Add new role" Bar (Matches Screenshot 1) */}
          <button
            type="button"
            onClick={() => navigate("/settings/roles/create")}
            className="flex w-full items-center gap-3 border-t border-[#fbe5da] bg-[#fdf2ed] px-6 py-4 text-left text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#e6e6ff] cursor-pointer"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f4cab6] text-[#b7410e]">
              <Plus className="h-3 w-3" strokeWidth={2.6} />
            </span>
            <span>{t("Add new role")}</span>
          </button>
        </div>
      </div>

      {/* Delete Custom Role Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingDeleteRole)}
        onOpenChange={(open) => {
          if (!open && !deleteRoleMut.isPending) setPendingDeleteRole(null);
        }}
        title={pendingDeleteRole ? `Delete ${pendingDeleteRole.name}?` : "Delete role?"}
        description={t("Are you sure you want to delete this role?")}
        loading={deleteRoleMut.isPending}
        onConfirm={() => {
          if (!pendingDeleteRole) return;
          deleteRoleMut.mutate(pendingDeleteRole.id);
        }}
      />
    </div>
  );
}

// ============================================================================
// Page 2: Create / Edit Role Page (`/settings/roles/create` & `/:roleId`)
// Matches Screenshots 2–15 pixel-for-pixel
// ============================================================================

export function AdminRoleEditorPage() {
  const { roleId } = useParams<{ roleId?: string }>();
  const [searchParams] = useSearchParams();
  const duplicateSourceId = searchParams.get("duplicate");
  const isCreateMode = !roleId;
  const isSuperAdminEdit = roleId === "role_super_admin";

  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [isScrolled, setIsScrolled] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "collectionTypes" | "singleTypes" | "plugins" | "settings"
  >("collectionTypes");

  const [name, setName] = useState("");
  const [description, setDescription] = useState(() =>
    isCreateMode ? formatCreatedRoleDefaultDescription() : "",
  );

  // Content-type permissions:
  //   Key `${schemaUid}::${col}` -> enabled
  //   Field map `${schemaUid}::${col}` -> {t("Set")}<fieldName> (when empty/absent, applies to all fields)
  const [checkedContentCells, setCheckedContentCells] = useState<Set<string>>(new Set());
  const [fieldGrantsByCell, setFieldGrantsByCell] = useState<Record<string, string[]>>({});
  const [expandedSchemaUid, setExpandedSchemaUid] = useState<string | null>(null);

  // Plugin & Settings action checkboxes (`action` string)
  const [checkedGeneralActions, setCheckedGeneralActions] = useState<Set<string>>(new Set());
  const [expandedAccordionKey, setExpandedAccordionKey] = useState<string | null>(null);

  // Conditions modal (`⚙ Settings` button on any row/section)
  const [conditionsModalTarget, setConditionsModalTarget] =
    useState<ConditionsModalTarget | null>(null);
  const [conditionsByActionKey, setConditionsByActionKey] = useState<Record<string, string[]>>(
    {},
  );
  const [draftModalConditions, setDraftModalConditions] = useState<Record<string, string[]>>({});

  const openConditionsModal = (target: ConditionsModalTarget) => {
    const nextDraft: Record<string, string[]> = {};
    for (const act of target.actions) {
      nextDraft[act.key] = [...(conditionsByActionKey[act.key] ?? [])];
    }
    setDraftModalConditions(nextDraft);
    setConditionsModalTarget(target);
  };

  // Snapshot for `Reset` button
  const [initialStateJson, setInitialStateJson] = useState<string>("");
  const [submittedAttempt, setSubmittedAttempt] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 44);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const rolesQuery = useQuery({
    queryKey: ["admin-roles"],
    queryFn: api.listRoles,
  });

  const schemasQuery = useQuery({
    queryKey: ["schemas-catalog"],
    queryFn: api.listSchemas,
  });

  const effectiveSourceRoleId = roleId ?? duplicateSourceId;
  const sourcePermsQuery = useQuery({
    queryKey: ["role-permissions", effectiveSourceRoleId],
    queryFn: () => api.getRolePermissions(effectiveSourceRoleId!),
    enabled: Boolean(effectiveSourceRoleId) && !isSuperAdminEdit,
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

  const existingRole = useMemo(
    () => (rolesQuery.data ?? []).find((r) => r.id === roleId) ?? null,
    [rolesQuery.data, roleId],
  );

  // Hydrate initial state (Create, Duplicate, Edit, or Super Admin)
  useEffect(() => {
    if (!schemasQuery.data) return;

    if (isCreateMode && !duplicateSourceId) {
      const defDesc = formatCreatedRoleDefaultDescription();
      setName("");
      setDescription(defDesc);
      setCheckedContentCells(new Set());
      setFieldGrantsByCell({});
      setCheckedGeneralActions(new Set());
      setInitialStateJson(
        JSON.stringify({
          name: "",
          description: defDesc,
          contentCells: [],
          fieldGrants: {},
          generalActions: [],
        }),
      );
      return;
    }

    if (isSuperAdminEdit && existingRole) {
      const allCells = new Set<string>();
      const allFields: Record<string, string[]> = {};
      for (const schema of allContentSchemas) {
        const fNames = schema.fields.map((f) => f.name);
        for (const { col, supportsFields } of CONTENT_PERM_COLUMNS) {
          const ck = `${schema.uid}::${col}`;
          allCells.add(ck);
          if (supportsFields) allFields[ck] = fNames;
        }
      }
      const allActions = new Set<string>();
      for (const acc of [...PLUGINS_ACCORDIONS, ...SETTINGS_ACCORDIONS]) {
        for (const sec of acc.sections) {
          for (const act of sec.actions) allActions.add(act.action);
        }
      }
      const desc = defaultRoleDescription(existingRole);
      setName(existingRole.name);
      setDescription(desc);
      setCheckedContentCells(allCells);
      setFieldGrantsByCell(allFields);
      setCheckedGeneralActions(allActions);
      setInitialStateJson(
        JSON.stringify({
          name: existingRole.name,
          description: desc,
          contentCells: Array.from(allCells).sort(),
          fieldGrants: allFields,
          generalActions: Array.from(allActions).sort(),
        }),
      );
      return;
    }

    if (!sourcePermsQuery.data) return;
    if (!isCreateMode && !existingRole) return;

    const rules = sourcePermsQuery.data;
    const nextCells = new Set<string>();
    const nextFields: Record<string, string[]> = {};
    const nextGeneral = new Set<string>();

    for (const rule of rules) {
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
        } else {
          // Global explorer rule grants across all content types
          for (const schema of allContentSchemas) {
            const ck = `${schema.uid}::${colMatch.col}`;
            nextCells.add(ck);
            if (colMatch.supportsFields) {
              nextFields[ck] = schema.fields.map((f) => f.name);
            }
          }
        }
      } else {
        nextGeneral.add(rule.action);
      }
    }

    const hydratedName = isCreateMode ? "" : existingRole!.name;
    const hydratedDesc = isCreateMode
      ? formatCreatedRoleDefaultDescription()
      : defaultRoleDescription(existingRole!);

    setName(hydratedName);
    setDescription(hydratedDesc);
    setCheckedContentCells(nextCells);
    setFieldGrantsByCell(nextFields);
    setCheckedGeneralActions(nextGeneral);
    setInitialStateJson(
      JSON.stringify({
        name: hydratedName,
        description: hydratedDesc,
        contentCells: Array.from(nextCells).sort(),
        fieldGrants: nextFields,
        generalActions: Array.from(nextGeneral).sort(),
      }),
    );
  }, [
    isCreateMode,
    duplicateSourceId,
    isSuperAdminEdit,
    existingRole,
    schemasQuery.data,
    sourcePermsQuery.data,
    allContentSchemas,
  ]);

  const handleReset = () => {
    if (!initialStateJson) return;
    try {
      const parsed = JSON.parse(initialStateJson) as {
        name: string;
        description: string;
        contentCells: string[];
        fieldGrants: Record<string, string[]>;
        generalActions: string[];
      };
      setName(parsed.name);
      setDescription(parsed.description);
      setCheckedContentCells(new Set(parsed.contentCells));
      setFieldGrantsByCell(parsed.fieldGrants);
      setCheckedGeneralActions(new Set(parsed.generalActions));
      pushToast({ title: t("Reset unsaved changes"), tone: "default" });
    } catch {
      // ignore
    }
  };

  // Toggle helpers for Collection Types & Single Types
  const toggleSchemaCell = (schema: ContentTypeSchema, col: ContentPermColumn, checked: boolean) => {
    if (isSuperAdminEdit) return;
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
    if (isSuperAdminEdit) return;
    for (const { col } of CONTENT_PERM_COLUMNS) {
      toggleSchemaCell(schema, col, checked);
    }
  };

  const toggleWholeColumnForSchemas = (
    schemas: ContentTypeSchema[],
    col: ContentPermColumn,
    checked: boolean,
  ) => {
    if (isSuperAdminEdit) return;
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
    if (isSuperAdminEdit) return;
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

  // Build flat `PermissionRule[]` payload for `api.updateRolePermissions`
  const buildPermissionRulesPayload = (): PermissionRule[] => {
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

    // Also include base explorer action rules so backend RBAC checks without target_uid succeed
    for (const baseAction of globalExplorerVerbs) {
      rules.push({ action: baseAction });
    }

    for (const act of checkedGeneralActions) {
      rules.push({ action: act });
    }

    return rules;
  };

  const saveRoleMut = useMutation({
    mutationFn: async () => {
      const rules = buildPermissionRulesPayload();
      if (isCreateMode) {
        const created = await api.createRole({
          name: name.trim(),
          description: description.trim(),
        });
        await api.updateRolePermissions(created.id, rules);
        return { mode: "create" as const, role: created };
      }

      const updated = await api.updateRole(roleId!, {
        name: name.trim(),
        description: description.trim(),
      });
      await api.updateRolePermissions(roleId!, rules);
      return { mode: "update" as const, role: updated };
    },
    onSuccess: ({ mode, role }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
      queryClient.invalidateQueries({ queryKey: ["role-permissions", role.id] });
      pushToast({
        title: mode === "create" ? "Role created" : "Role saved",
        tone: "success",
      });
      if (mode === "create") {
        navigate(`/settings/roles/${role.id}`, { replace: true });
      }
    },
    onError: (e: Error) =>
      pushToast({ title: t("Could not save role"), description: e.message, tone: "error" }),
  });

  const handleSave = () => {
    if (isSuperAdminEdit) return;
    setSubmittedAttempt(true);
    if (!name.trim()) {
      pushToast({ title: t("Role name is required"), tone: "error" });
      return;
    }
    saveRoleMut.mutate();
  };

  const pageTitle = isCreateMode
    ? "Create a role"
    : existingRole?.name || name.trim() || "Edit a role";
  const userCount = isCreateMode ? 0 : (existingRole?.userCount ?? 0);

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
          {/* Column Headers + Global Column Checkboxes (Matches Screenshots 2 & 3) */}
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
                    disabled={isSuperAdminEdit}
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

          {/* Schema Rows */}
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
                    {/* Left Schema Checkbox + Expandable Label */}
                    <div className="flex items-center gap-3 pr-3">
                      <Checkbox
                        checked={isRowAllChecked}
                        disabled={isSuperAdminEdit}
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

                    {/* 5 Action Checkboxes */}
                    {CONTENT_PERM_COLUMNS.map(({ col }) => {
                      const ck = `${schema.uid}::${col}`;
                      return (
                        <div key={col} className="flex items-center justify-center">
                          <Checkbox
                            checked={checkedContentCells.has(ck)}
                            disabled={isSuperAdminEdit}
                            onCheckedChange={(v) =>
                              toggleSchemaCell(schema, col, Boolean(v))
                            }
                            className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                          />
                        </div>
                      );
                    })}

                    {/* Right Hover "⚙ Settings" Button (Matches Screenshot 3) */}
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          const allSchemaActions = CONTENT_PERM_COLUMNS.map(({ col, label }) => ({
                            key: `${schema.uid}::${col}`,
                            label,
                            enabled: checkedContentCells.has(`${schema.uid}::${col}`),
                          }));
                          const enabledOnly = allSchemaActions.filter((a) => a.enabled);
                          openConditionsModal({
                            parentBreadcrumb:
                              schema.kind === "singleType" ? "Single types" : "Collection types",
                            targetBreadcrumb: schema.displayName,
                            actions: enabledOnly.map(({ key, label }) => ({ key, label })),
                          });
                        }}
                        className={cn(
                          "inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#dcdce4] bg-white px-3 text-xs font-semibold text-[#32324d] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-opacity hover:bg-[#f6f6f9] cursor-pointer",
                          isExpanded
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100",
                        )}
                      >
                        <Settings className="h-3.5 w-3.5 text-[#32324d]" />
                        <span>{t("Settings")}</span>
                      </button>
                    </div>
                  </div>

                  {/* Expanded Field-Level Permissions Sub-Rows */}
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
                            if (!supportsFields) {
                              return <div key={col} />;
                            }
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
                                  disabled={isSuperAdminEdit}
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
            {/* Accordion Header with Title + Subtitle on Left & Circular Chevron on Right */}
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

            {/* Expanded Sub-Sections Body (Matches Screenshots 4–15) */}
            {isExpanded && (
              <div className="space-y-6 bg-white px-6 py-5">
                {acc.sections.map((sec) => {
                  const allSecChecked =
                    sec.actions.length > 0 &&
                    sec.actions.every((a) => checkedGeneralActions.has(a.action));

                  return (
                    <div key={sec.heading}>
                      {/* Sub-section Heading + Hairline + Select all */}
                      <div className="flex items-center gap-4">
                        <span className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#666687]">
                          {sec.heading}
                        </span>
                        <div className="h-px flex-1 bg-[#f0f0f5]" />
                        <label
                          className={cn(
                            "flex items-center gap-2 text-[13px] text-[#32324d]",
                            isSuperAdminEdit ? "opacity-70 cursor-not-allowed" : "cursor-pointer",
                          )}
                        >
                          <Checkbox
                            checked={allSecChecked}
                            disabled={isSuperAdminEdit}
                            onCheckedChange={(v) => {
                              if (isSuperAdminEdit) return;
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

                      {/* 3-Column Checkboxes Grid + Right "⚙ Settings" Button */}
                      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="grid flex-1 grid-cols-1 gap-x-8 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-3">
                          {sec.actions.map((act) => (
                            <label
                              key={act.action}
                              className={cn(
                                "flex items-center gap-2.5 text-[13px] text-[#32324d]",
                                isSuperAdminEdit
                                  ? "opacity-75 cursor-not-allowed"
                                  : "cursor-pointer",
                              )}
                            >
                              <Checkbox
                                checked={checkedGeneralActions.has(act.action)}
                                disabled={isSuperAdminEdit}
                                onCheckedChange={(v) => {
                                  if (isSuperAdminEdit) return;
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
                            const checkedInSec = sec.actions.filter((a) =>
                              checkedGeneralActions.has(a.action),
                            );
                            const parentCrumb = acc.key.startsWith("plugin::")
                              ? acc.title.replace(/\s+/g, "-")
                              : acc.title;
                            openConditionsModal({
                              parentBreadcrumb: parentCrumb,
                              targetBreadcrumb: humanizeSubHeading(sec.heading),
                              actions: checkedInSec.map((a) => ({
                                key: a.action,
                                label: a.label,
                              })),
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
      {/* Compact Sticky Header when Scrolled (Matches Screenshots 4 & 6–15) */}
      {isScrolled && (
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#eaeaef] bg-white px-10 py-2.5 shadow-[0_1px_2px_rgba(33,33,52,0.03)]">
          <div className="flex items-center gap-3.5">
            <Link
              to="/settings/roles"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b7410e] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t("Back")}</span>
            </Link>

            <div>
              <div className="text-[18px] leading-6 font-bold tracking-[-0.01em] text-[#32324d]">
                {pageTitle}
              </div>
              <div className="text-[11px] leading-4 text-[#666687]">
                {t("Define the rights given to the role")}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://docs.strapi.io/user-docs/users-roles-permissions/configuring-administrator-roles"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Administrator roles documentation")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              disabled={isSuperAdminEdit}
              onClick={handleReset}
              className="inline-flex h-8 items-center justify-center rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-3.5 text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#fbe5da] disabled:opacity-50 cursor-pointer"
            >
              {t("Reset")}
            </button>

            <button
              type="button"
              disabled={isSuperAdminEdit || saveRoleMut.isPending}
              onClick={handleSave}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[4px] bg-[#b7410e] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
              <span>{saveRoleMut.isPending ? "Saving..." : "Save"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <div className="mx-auto max-w-[1200px] px-10 pt-6 pb-14">
        {/* Expanded Top Header (Matches Screenshots 2 & 3) */}
        <div className="mb-7">
          <Link
            to="/settings/roles"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b7410e] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t("Back")}</span>
          </Link>

          <div className="mt-2 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
                {pageTitle}
              </h1>
              <p className="mt-1 text-[14px] text-[#666687]">
                {t("Define the rights given to the role")}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <a
                href="https://docs.strapi.io/user-docs/users-roles-permissions/configuring-administrator-roles"
                target="_blank"
                rel="noreferrer"
                aria-label={t("Administrator roles documentation")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
              >
                <HelpCircle className="h-4 w-4" />
              </a>

              <button
                type="button"
                disabled={isSuperAdminEdit}
                onClick={handleReset}
                className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-4 text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#fbe5da] disabled:opacity-50 cursor-pointer"
              >
                {t("Reset")}
              </button>

              <button
                type="button"
                disabled={isSuperAdminEdit || saveRoleMut.isPending}
                onClick={handleSave}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-50 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
                <span>{saveRoleMut.isPending ? "Saving..." : "Save"}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* =============================================================== */}
          {/* Card 1: Details                                                 */}
          {/* =============================================================== */}
          <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">{t("Details")}</h2>
                <p className="text-[12px] text-[#666687]">{t("Name and description of the role")}</p>
              </div>

              <div className="inline-flex h-9 items-center rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-3.5 text-xs font-semibold text-[#b7410e]">
                {userCount} {userCount === 1 ? "user" : "users"} with this role
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Name* */}
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Name")}<span className="text-[#d02b20]">*</span>
                </label>
                <input
                  type="text"
                  disabled={isSuperAdminEdit}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={cn(
                    "h-10 w-full rounded-[4px] border px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none",
                    isSuperAdminEdit ? "bg-[#f6f6f9] text-[#666687]" : "bg-white",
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
                  disabled={isSuperAdminEdit}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={cn(
                    "min-h-[88px] w-full rounded-[4px] border border-[#dcdce4] px-3.5 py-2.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none",
                    isSuperAdminEdit ? "bg-[#f6f6f9] text-[#666687]" : "bg-white",
                  )}
                />
              </div>
            </div>
          </section>

          {/* =============================================================== */}
          {/* Card 2: 4-Tab Permissions Matrix Card                           */}
          {/* =============================================================== */}
          <section className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            {/* 4 Full-Width Equal Tabs */}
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

            {/* Active Tab Body */}
            {activeTab === "collectionTypes" &&
              renderContentTypesMatrix(collectionTypes, "collection types")}
            {activeTab === "singleTypes" &&
              renderContentTypesMatrix(singleTypes, "single types")}
            {activeTab === "plugins" && renderAccordionStack(PLUGINS_ACCORDIONS)}
            {activeTab === "settings" && renderAccordionStack(SETTINGS_ACCORDIONS)}
          </section>
        </div>
      </div>

      {/* Strapi Conditions Modal (`⚙ Settings` button — Matches Screenshot pixel-for-pixel) */}
      <Dialog
        open={Boolean(conditionsModalTarget)}
        onOpenChange={(open) => !open && setConditionsModalTarget(null)}
      >
        <DialogContent
          hideHeader
          title={
            conditionsModalTarget
              ? `${conditionsModalTarget.parentBreadcrumb} / ${conditionsModalTarget.targetBreadcrumb}`
              : "Conditions"
          }
          overlayClassName="z-[60] bg-[#212134]/25"
          className="z-[70] max-w-[740px] overflow-visible rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.16)]"
        >
          {/* Breadcrumb Header + Square X Close Button */}
          <div className="flex items-center justify-between rounded-t-[4px] border-b border-[#eaeaef] bg-white px-6 py-4">
            <div className="flex items-center gap-2.5 text-[13px]">
              <span className="text-[#666687]">
                {conditionsModalTarget?.parentBreadcrumb}
              </span>
              <span className="text-[#8e8ea9]">/</span>
              <span className="font-bold text-[#32324d]">
                {conditionsModalTarget?.targetBreadcrumb}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setConditionsModalTarget(null)}
              aria-label={t("Close conditions modal")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body: Empty Notice if 0 actions checked, otherwise `CAN <ACTION> WHEN` Rows */}
          <div className="space-y-3 bg-white px-8 py-7">
            {(conditionsModalTarget?.actions ?? []).length === 0 ? (
              <p className="py-1 text-[13px] leading-relaxed text-[#32324d]">
                You first need to select actions (create, read, update, ...) before defining
                conditions on them.
              </p>
            ) : (
              (conditionsModalTarget?.actions ?? []).map((act) => (
                <div
                  key={act.key}
                  className="flex flex-col gap-3 rounded-[4px] bg-[#f6f6f9] px-7 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.05em]">
                    <span className="text-[#32324d]">{t("CAN")}</span>
                    <span className="text-[#b7410e]">{act.label.toUpperCase()}</span>
                    <span className="text-[#32324d]">{t("WHEN")}</span>
                  </div>

                  <ConditionTreeSelect
                    disabled={isSuperAdminEdit}
                    selectedIds={draftModalConditions[act.key] ?? []}
                    onChange={(nextIds) =>
                      setDraftModalConditions((prev) => ({
                        ...prev,
                        [act.key]: nextIds,
                      }))
                    }
                  />
                </div>
              ))
            )}
          </div>

          {/* Footer: Cancel on Left, Solid Cobalt Apply on Right */}
          <div className="flex items-center justify-between rounded-b-[4px] border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
            <button
              type="button"
              onClick={() => setConditionsModalTarget(null)}
              className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
            >
              {t("Cancel")}
            </button>

            <button
              type="button"
              disabled={isSuperAdminEdit}
              onClick={() => {
                setConditionsByActionKey((prev) => ({
                  ...prev,
                  ...draftModalConditions,
                }));
                setConditionsModalTarget(null);
              }}
              className="inline-flex h-9 items-center justify-center rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-50 cursor-pointer"
            >
              {t("Apply")}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
