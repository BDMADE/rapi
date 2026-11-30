import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  HelpCircle,
  Loader2,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Checkbox, ConfirmDialog, useToast } from "@/components/ui";
import {
  api,
  type ContentTypeSchema,
  type PermissionRule,
  type UserRoleDto,
} from "@/lib/api";
import { cn } from "@/lib/utils";

type HttpVerb = "GET" | "POST" | "PUT" | "DELETE";

interface BoundRouteAction {
  actionId: string;
  shortName: string;
  httpMethod: HttpVerb;
  routePath: string;
  targetUid?: string;
}

interface ControllerGroup {
  controllerName: string;
  actions: BoundRouteAction[];
}

interface PermissionAccordionSection {
  key: string;
  title: string;
  subtitle: string;
  controllers: ControllerGroup[];
}

function SolidCaretIcon({
  direction,
  className,
}: {
  direction: "up" | "down";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn("h-3.5 w-3.5 shrink-0", className)}
      aria-hidden="true"
    >
      {direction === "down" ? (
        <path d="M7 9.5L12 14.5L17 9.5H7Z" />
      ) : (
        <path d="M7 14.5L12 9.5L17 14.5H7Z" />
      )}
    </svg>
  );
}

function methodBadgeStyle(method: HttpVerb): string {
  switch (method) {
    case "GET":
      return "border-[#a5d5ff] bg-[#e6f4ff] text-[#006096]";
    case "POST":
      return "border-[#c6f0c2] bg-[#eafbe7] text-[#2f6846]";
    case "PUT":
      return "border-[#fae7b9] bg-[#fdf4dc] text-[#be5d01]";
    case "DELETE":
      return "border-[#f5c0b8] bg-[#fcecea] text-[#d02b20]";
  }
}

function buildUsersPermissionsSections(
  contentTypes: ContentTypeSchema[],
): PermissionAccordionSection[] {
  const sortedSchemas = [...contentTypes]
    .filter((ct) => ct.kind === "collectionType" || ct.kind === "singleType")
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  const appSections: PermissionAccordionSection[] = sortedSchemas.map((schema) => {
    const isSingle = schema.kind === "singleType";
    const baseEndpoint = `/api/${isSingle ? schema.singularName : schema.pluralName}`;

    const actions: BoundRouteAction[] = isSingle
      ? [
          {
            actionId: `${schema.uid}.delete`,
            shortName: "delete",
            httpMethod: "DELETE",
            routePath: baseEndpoint,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.find`,
            shortName: "find",
            httpMethod: "GET",
            routePath: baseEndpoint,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.update`,
            shortName: "update",
            httpMethod: "PUT",
            routePath: baseEndpoint,
            targetUid: schema.uid,
          },
        ]
      : [
          {
            actionId: `${schema.uid}.create`,
            shortName: "create",
            httpMethod: "POST",
            routePath: baseEndpoint,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.delete`,
            shortName: "delete",
            httpMethod: "DELETE",
            routePath: `${baseEndpoint}/:id`,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.find`,
            shortName: "find",
            httpMethod: "GET",
            routePath: baseEndpoint,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.findOne`,
            shortName: "findOne",
            httpMethod: "GET",
            routePath: `${baseEndpoint}/:id`,
            targetUid: schema.uid,
          },
          {
            actionId: `${schema.uid}.update`,
            shortName: "update",
            httpMethod: "PUT",
            routePath: `${baseEndpoint}/:id`,
            targetUid: schema.uid,
          },
        ];

    return {
      key: schema.uid,
      title: schema.displayName,
      subtitle: `Define all allowed actions for the api::${schema.singularName} plugin.`,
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
      title: t("Content types builder"),
      subtitle:
        "Define all allowed actions for the plugin::content-type-builder plugin.",
      controllers: [
        {
          controllerName: "COMPONENTS",
          actions: [
            {
              actionId: "plugin::content-type-builder.components.getComponent",
              shortName: "getComponent",
              httpMethod: "GET",
              routePath: "/api/content-type-builder/components/:uid",
            },
            {
              actionId: "plugin::content-type-builder.components.getComponents",
              shortName: "getComponents",
              httpMethod: "GET",
              routePath: "/api/content-type-builder/components",
            },
          ],
        },
        {
          controllerName: "CONTENT-TYPES",
          actions: [
            {
              actionId: "plugin::content-type-builder.content-types.getContentType",
              shortName: "getContentType",
              httpMethod: "GET",
              routePath: "/api/content-type-builder/content-types/:uid",
            },
            {
              actionId: "plugin::content-type-builder.read",
              shortName: "getContentTypes",
              httpMethod: "GET",
              routePath: "/api/content-type-builder/content-types",
            },
          ],
        },
      ],
    },
    {
      key: "plugin::email",
      title: t("Email"),
      subtitle: "Define all allowed actions for the plugin::email plugin.",
      controllers: [
        {
          controllerName: "EMAIL",
          actions: [
            {
              actionId: "plugin::email.email.send",
              shortName: "send",
              httpMethod: "POST",
              routePath: "/api/email",
            },
          ],
        },
      ],
    },
    {
      key: "plugin::i18n",
      title: "i18n",
      subtitle: "Define all allowed actions for the plugin::i18n plugin.",
      controllers: [
        {
          controllerName: "LOCALES",
          actions: [
            {
              actionId: "plugin::i18n.locale.read",
              shortName: "listLocales",
              httpMethod: "GET",
              routePath: "/api/i18n/locales",
            },
          ],
        },
      ],
    },
    {
      key: "plugin::upload",
      title: t("Media Library"),
      subtitle: "Define all allowed actions for the plugin::upload plugin.",
      controllers: [
        {
          controllerName: "CONTENT-API",
          actions: [
            {
              actionId: "plugin::upload.content-api.destroy",
              shortName: "destroy",
              httpMethod: "DELETE",
              routePath: "/api/upload/files/:id",
            },
            {
              actionId: "plugin::upload.read",
              shortName: "find",
              httpMethod: "GET",
              routePath: "/api/upload/files",
            },
            {
              actionId: "plugin::upload.content-api.findOne",
              shortName: "findOne",
              httpMethod: "GET",
              routePath: "/api/upload/files/:id",
            },
            {
              actionId: "plugin::upload.content-api.findPage",
              shortName: "findPage",
              httpMethod: "GET",
              routePath: "/api/upload/files",
            },
            {
              actionId: "plugin::upload.assets.create",
              shortName: "upload",
              httpMethod: "POST",
              routePath: "/api/upload",
            },
          ],
        },
        {
          controllerName: "FOLDER",
          actions: [
            {
              actionId: "plugin::upload.folder.find",
              shortName: "find",
              httpMethod: "GET",
              routePath: "/api/upload/folders",
            },
            {
              actionId: "plugin::upload.folder.findOne",
              shortName: "findOne",
              httpMethod: "GET",
              routePath: "/api/upload/folders/:id",
            },
          ],
        },
      ],
    },
    {
      key: "plugin::users-permissions",
      title: t("Users-permissions"),
      subtitle:
        "Define all allowed actions for the plugin::users-permissions plugin.",
      controllers: [
        {
          controllerName: "AUTH",
          actions: [
            {
              actionId: "plugin::users-permissions.auth.callback",
              shortName: "callback",
              httpMethod: "POST",
              routePath: "/api/auth/local",
            },
            {
              actionId: "plugin::users-permissions.auth.changePassword",
              shortName: "changePassword",
              httpMethod: "POST",
              routePath: "/api/auth/change-password",
            },
            {
              actionId: "plugin::users-permissions.auth.connect",
              shortName: "connect",
              httpMethod: "GET",
              routePath: "/api/connect/(.*)",
            },
            {
              actionId: "plugin::users-permissions.auth.emailConfirmation",
              shortName: "emailConfirmation",
              httpMethod: "GET",
              routePath: "/api/auth/email-confirmation",
            },
            {
              actionId: "plugin::users-permissions.auth.forgotPassword",
              shortName: "forgotPassword",
              httpMethod: "POST",
              routePath: "/api/auth/forgot-password",
            },
            {
              actionId: "plugin::users-permissions.auth.getSessions",
              shortName: "getSessions",
              httpMethod: "GET",
              routePath: "/api/auth/sessions",
            },
            {
              actionId: "plugin::users-permissions.auth.logout",
              shortName: "logout",
              httpMethod: "POST",
              routePath: "/api/auth/logout",
            },
            {
              actionId: "plugin::users-permissions.auth.refresh",
              shortName: "refresh",
              httpMethod: "POST",
              routePath: "/api/auth/refresh",
            },
            {
              actionId: "plugin::users-permissions.auth.register",
              shortName: "register",
              httpMethod: "POST",
              routePath: "/api/auth/local/register",
            },
            {
              actionId: "plugin::users-permissions.auth.resetPassword",
              shortName: "resetPassword",
              httpMethod: "POST",
              routePath: "/api/auth/reset-password",
            },
            {
              actionId: "plugin::users-permissions.auth.revokeSession",
              shortName: "revokeSession",
              httpMethod: "POST",
              routePath: "/api/auth/sessions/:sessionId/revoke",
            },
            {
              actionId: "plugin::users-permissions.auth.sendEmailConfirmation",
              shortName: "sendEmailConfirmation",
              httpMethod: "POST",
              routePath: "/api/auth/send-email-confirmation",
            },
          ],
        },
        {
          controllerName: "PERMISSIONS",
          actions: [
            {
              actionId: "plugin::users-permissions.permissions.getPermissions",
              shortName: "getPermissions",
              httpMethod: "GET",
              routePath: "/api/users-permissions/permissions",
            },
          ],
        },
        {
          controllerName: "ROLE",
          actions: [
            {
              actionId: "plugin::users-permissions.role.createRole",
              shortName: "createRole",
              httpMethod: "POST",
              routePath: "/api/users-permissions/roles",
            },
            {
              actionId: "plugin::users-permissions.role.deleteRole",
              shortName: "deleteRole",
              httpMethod: "DELETE",
              routePath: "/api/users-permissions/roles/:role",
            },
            {
              actionId: "plugin::users-permissions.role.find",
              shortName: "find",
              httpMethod: "GET",
              routePath: "/api/users-permissions/roles",
            },
            {
              actionId: "plugin::users-permissions.role.findOne",
              shortName: "findOne",
              httpMethod: "GET",
              routePath: "/api/users-permissions/roles/:id",
            },
            {
              actionId: "plugin::users-permissions.role.updateRole",
              shortName: "updateRole",
              httpMethod: "PUT",
              routePath: "/api/users-permissions/roles/:role",
            },
          ],
        },
        {
          controllerName: "USER",
          actions: [
            {
              actionId: "plugin::users-permissions.user.count",
              shortName: "count",
              httpMethod: "GET",
              routePath: "/api/users/count",
            },
            {
              actionId: "plugin::users-permissions.users.update",
              shortName: "create",
              httpMethod: "POST",
              routePath: "/api/users",
            },
            {
              actionId: "plugin::users-permissions.user.destroy",
              shortName: "destroy",
              httpMethod: "DELETE",
              routePath: "/api/users/:id",
            },
            {
              actionId: "plugin::users-permissions.users.read",
              shortName: "find",
              httpMethod: "GET",
              routePath: "/api/users",
            },
            {
              actionId: "plugin::users-permissions.user.findOne",
              shortName: "findOne",
              httpMethod: "GET",
              routePath: "/api/users/:id",
            },
            {
              actionId: "plugin::users-permissions.user.me",
              shortName: "me",
              httpMethod: "GET",
              routePath: "/api/users/me",
            },
            {
              actionId: "plugin::users-permissions.user.update",
              shortName: "update",
              httpMethod: "PUT",
              routePath: "/api/users/:id",
            },
          ],
        },
      ],
    },
  ];

  return [...appSections, ...pluginSections];
}

function formatRoleDescription(role: UserRoleDto): string {
  if (
    role.id === "urole_authenticated" &&
    role.description === "Default role given to authenticated end users."
  ) {
    return "Default role given to authenticated user.";
  }
  if (
    role.id === "urole_public" &&
    role.description === "Default role given to unauthenticated requests."
  ) {
    return "Default role given to unauthenticated user.";
  }
  return role.description;
}

// ============================================================================
// Page 1: Users & Permissions Roles List (`/settings/users-permissions/roles`)
// ============================================================================

export function UsersPermissionsRolesListPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const rolesQuery = useQuery({
    queryKey: ["user-roles"],
    queryFn: api.listUserRoles,
  });

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleToDelete, setRoleToDelete] = useState<UserRoleDto | null>(null);

  const deleteRoleMut = useMutation({
    mutationFn: (id: string) => api.deleteUserRole(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-roles"] });
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      setRoleToDelete(null);
      pushToast({ title: t("Role deleted"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Cannot delete role"),
        description: e.message,
        tone: "error",
      }),
  });

  const filteredRoles = useMemo(() => {
    const list = [...(rolesQuery.data ?? [])].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        formatRoleDescription(r).toLowerCase().includes(q),
    );
  }, [rolesQuery.data, searchQuery]);

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header (Matches Screenshot 1) */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {t("Roles")}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">{t("List of roles")}</p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <a
              href="https://docs.strapi.io/user-docs/users-roles-permissions/configuring-end-users-roles"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Users & Permissions roles documentation")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              onClick={() => navigate("/settings/users-permissions/roles/create")}
              className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.3} />
              <span>{t("Add new role")}</span>
            </button>
          </div>
        </div>

        {/* Search Toolbar */}
        <div className="mb-4 flex items-center">
          {!searchOpen ? (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t("Search roles")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          ) : (
            <div className="flex h-8 w-[260px] items-center rounded-[4px] border border-[#b7410e] bg-white px-2.5 ring-1 ring-[#b7410e]">
              <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-[#666687]" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("Search for a role...")}
                className="w-full bg-transparent text-xs text-[#32324d] placeholder:text-[#8e8ea9] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSearchOpen(false);
                }}
                aria-label={t("Clear search")}
                className="ml-1 text-[#666687] hover:text-[#32324d] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Roles Table Card (Matches Screenshot 1) */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {rolesQuery.isLoading ? (
            <div className="px-6 py-12 text-center text-[13px] text-[#666687]">
              {t("Loading roles...")}
            </div>
          ) : filteredRoles.length === 0 ? (
            <div className="px-6 py-12 text-center text-[13px] text-[#666687]">
              {t("No roles found.")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="w-[240px] px-6 py-4">{t("NAME")}</th>
                    <th className="px-6 py-4">{t("DESCRIPTION")}</th>
                    <th className="w-[180px] px-6 py-4">{t("USERS")}</th>
                    <th className="w-[100px] px-6 py-4 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                  {filteredRoles.map((role) => {
                    const isBuiltIn =
                      role.id === "urole_authenticated" || role.id === "urole_public";
                    return (
                      <tr
                        key={role.id}
                        onClick={() =>
                          navigate(`/settings/users-permissions/roles/${role.id}`)
                        }
                        className="cursor-pointer transition-colors hover:bg-[#fafafd]"
                      >
                        <td className="px-6 py-4 font-normal text-[#32324d]">
                          {role.name}
                        </td>
                        <td className="px-6 py-4 text-[#32324d]">
                          {formatRoleDescription(role)}
                        </td>
                        <td className="px-6 py-4 text-[#32324d]">
                          {role.userCount} {role.userCount <= 1 ? "user" : "users"}
                        </td>
                        <td
                          className="px-6 py-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  `/settings/users-permissions/roles/${role.id}`,
                                )
                              }
                              aria-label={`Edit ${role.name}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            {!isBuiltIn && (
                              <button
                                type="button"
                                onClick={() => setRoleToDelete(role)}
                                aria-label={`Delete ${role.name}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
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

      <ConfirmDialog
        open={Boolean(roleToDelete)}
        onOpenChange={(open) => !open && setRoleToDelete(null)}
        title={t("Confirmation")}
        description={`Are you sure you want to delete the "${roleToDelete?.name ?? ""}" role?`}
        confirmLabel="Confirm"
        loading={deleteRoleMut.isPending}
        onConfirm={() => {
          if (roleToDelete) deleteRoleMut.mutate(roleToDelete.id);
        }}
      />
    </div>
  );
}

// ============================================================================
// Page 2: Create / Edit Users & Permissions Role (Matches Screenshots 2–8)
// ============================================================================

export function UsersPermissionsRoleEditorPage() {
  const { roleId } = useParams<{ roleId: string }>();
  const isCreateMode = !roleId;
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const rolesQuery = useQuery({
    queryKey: ["user-roles"],
    queryFn: api.listUserRoles,
  });

  const schemasQuery = useQuery({
    queryKey: ["schemas-catalog"],
    queryFn: api.listSchemas,
  });

  const permsQuery = useQuery({
    queryKey: ["user-role-permissions", roleId],
    queryFn: () => api.getUserRolePermissions(roleId!),
    enabled: !isCreateMode && Boolean(roleId),
  });

  const existingRole = useMemo(
    () => (rolesQuery.data ?? []).find((r) => r.id === roleId) ?? null,
    [rolesQuery.data, roleId],
  );

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submittedAttempt, setSubmittedAttempt] = useState(false);

  const [selectedActionIds, setSelectedActionIds] = useState<Set<string>>(new Set());
  const [expandedSectionKey, setExpandedSectionKey] = useState<string | null>(null);
  const [inspectedAction, setInspectedAction] = useState<{
    controllerName: string;
    action: BoundRouteAction;
  } | null>(null);

  useEffect(() => {
    if (!isCreateMode && existingRole) {
      setName(existingRole.name);
      setDescription(formatRoleDescription(existingRole));
    }
  }, [isCreateMode, existingRole]);

  useEffect(() => {
    if (!isCreateMode && permsQuery.data) {
      setSelectedActionIds(new Set(permsQuery.data.map((p) => p.action)));
    }
  }, [isCreateMode, permsQuery.data]);

  const permissionSections = useMemo(
    () => buildUsersPermissionsSections(schemasQuery.data?.contentTypes ?? []),
    [schemasQuery.data?.contentTypes],
  );

  const actionMetaMap = useMemo(() => {
    const map = new Map<string, BoundRouteAction>();
    for (const sec of permissionSections) {
      for (const ctrl of sec.controllers) {
        for (const act of ctrl.actions) {
          map.set(act.actionId, act);
        }
      }
    }
    return map;
  }, [permissionSections]);

  const toggleSingleAction = (actionId: string, checked: boolean) => {
    setSelectedActionIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(actionId);
      else next.delete(actionId);
      return next;
    });
  };

  const toggleControllerSelectAll = (ctrl: ControllerGroup, checked: boolean) => {
    setSelectedActionIds((prev) => {
      const next = new Set(prev);
      for (const act of ctrl.actions) {
        if (checked) next.add(act.actionId);
        else next.delete(act.actionId);
      }
      return next;
    });
  };

  const buildPermissionPayload = (): PermissionRule[] =>
    Array.from(selectedActionIds).map((actionId) => ({
      action: actionId,
      targetUid: actionMetaMap.get(actionId)?.targetUid ?? null,
    }));

  const saveRoleMut = useMutation({
    mutationFn: async () => {
      const permissions = buildPermissionPayload();
      if (isCreateMode) {
        return api.createUserRole({
          name: name.trim(),
          description: description.trim(),
          permissions,
        });
      }
      return api.updateUserRole(roleId!, {
        name: name.trim(),
        description: description.trim(),
        permissions,
      });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["user-roles"] });
      queryClient.invalidateQueries({
        queryKey: ["user-role-permissions", saved.id],
      });
      queryClient.invalidateQueries({ queryKey: ["public-permissions"] });
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      pushToast({
        title: isCreateMode ? "Role created" : "Role updated",
        description: `Saved permissions for "${saved.name}".`,
        tone: "success",
      });
      if (isCreateMode) {
        navigate(`/settings/users-permissions/roles/${saved.id}`, {
          replace: true,
        });
      }
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to save role"),
        description: e.message,
        tone: "error",
      }),
  });

  const handleSave = () => {
    setSubmittedAttempt(true);
    if (!name.trim() || !description.trim()) {
      return;
    }
    saveRoleMut.mutate();
  };

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-6 pb-14">
        {/* Back Link + Header Bar (Matches Screenshots 2–8) */}
        <div className="sticky top-0 z-20 -mx-10 mb-6 border-b border-transparent bg-[#f6f6f9]/95 px-10 py-3 backdrop-blur-xs">
          <Link
            to="/settings/users-permissions/roles"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#b7410e] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t("Back")}</span>
          </Link>

          <div className="mt-2 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
                {isCreateMode ? "Create a role" : existingRole?.name ?? "Edit a role"}
              </h1>
              <p className="mt-1 text-[14px] text-[#666687]">
                {t("Define the rights given to the role")}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <a
                href="https://docs.strapi.io/user-docs/users-roles-permissions/configuring-end-users-roles"
                target="_blank"
                rel="noreferrer"
                aria-label={t("Users & Permissions roles documentation")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
              >
                <HelpCircle className="h-4 w-4" />
              </a>

              <button
                type="button"
                disabled={saveRoleMut.isPending}
                onClick={handleSave}
                className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
              >
                {saveRoleMut.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                )}
                <span>{t("Save")}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Single Unified White Outer Card (Matches Screenshot 2) */}
        <div className="rounded-[4px] border border-[#eaeaef] bg-white p-7 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {/* Section 1: Role details */}
          <section>
            <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">
              {t("Role details")}
            </h2>

            <div className="mt-2 grid grid-cols-1 items-start gap-x-5 gap-y-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="up-role-name"
                  className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                >
                  {t("Name")}<span className="ml-0.5 text-[#d02b20]">*</span>
                </label>
                <input
                  id="up-role-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={cn(
                    "h-10 w-full rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] transition-colors focus:outline-none",
                    submittedAttempt && !name.trim()
                      ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                      : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                  )}
                />
                {submittedAttempt && !name.trim() && (
                  <p className="mt-1 text-[11px] text-[#d02b20]">{t("Name is required")}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="up-role-description"
                  className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                >
                  {t("Description")}<span className="ml-0.5 text-[#d02b20]">*</span>
                </label>
                <textarea
                  id="up-role-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={cn(
                    "min-h-[84px] w-full rounded-[4px] border bg-white px-4 py-2.5 text-[13px] text-[#32324d] transition-colors focus:outline-none",
                    submittedAttempt && !description.trim()
                      ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                      : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                  )}
                />
                {submittedAttempt && !description.trim() && (
                  <p className="mt-1 text-[11px] text-[#d02b20]">
                    {t("Description is required")}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Section 2: Permissions + Advanced settings Split Panel (Matches Screenshots 2–8) */}
          <section className="mt-7 grid grid-cols-1 overflow-hidden rounded-[4px] border border-[#f0f0f5] lg:grid-cols-[minmax(0,1fr)_380px]">
            {/* Left Column: Permissions Accordion */}
            <div className="bg-white p-6">
              <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">
                {t("Permissions")}
              </h2>
              <p className="mt-0.5 text-[12px] text-[#666687]">
                {t("Only actions bound by a route are listed below.")}
              </p>

              <div className="mt-5 space-y-1">
                {permissionSections.map((section, idx) => {
                  const isExpanded = expandedSectionKey === section.key;
                  const zebraGray = idx % 2 === 0;

                  return (
                    <div
                      key={section.key}
                      className={cn(
                        "overflow-hidden rounded-[4px] transition-colors",
                        isExpanded
                          ? "border border-[#b7410e] bg-white"
                          : "border border-transparent hover:border-[#b7410e]",
                      )}
                    >
                      {/* Accordion Header: Left Title/Subtitle + Right Circular Caret */}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSectionKey((cur) =>
                            cur === section.key ? null : section.key,
                          )
                        }
                        className={cn(
                          "flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors cursor-pointer focus:outline-none",
                          isExpanded
                            ? "bg-[#fdf2ed]"
                            : zebraGray
                              ? "bg-[#f6f6f9]"
                              : "bg-white",
                        )}
                      >
                        <div className="min-w-0">
                          <div
                            className={cn(
                              "text-[14px] leading-5 font-semibold",
                              isExpanded ? "text-[#b7410e]" : "text-[#32324d]",
                            )}
                          >
                            {section.title}
                          </div>
                          <div
                            className={cn(
                              "mt-0.5 text-[12px] leading-4",
                              isExpanded ? "text-[#b7410e]" : "text-[#666687]",
                            )}
                          >
                            {section.subtitle}
                          </div>
                        </div>

                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                            isExpanded
                              ? "bg-[#f4cab6] text-[#b7410e]"
                              : "bg-[#dcdce4] text-[#32324d]",
                          )}
                        >
                          <SolidCaretIcon direction={isExpanded ? "up" : "down"} />
                        </span>
                      </button>

                      {/* Expanded Controller Body */}
                      {isExpanded && (
                        <div className="space-y-6 bg-white px-6 py-5">
                          {section.controllers.map((ctrl) => {
                            const allCtrlChecked =
                              ctrl.actions.length > 0 &&
                              ctrl.actions.every((a) =>
                                selectedActionIds.has(a.actionId),
                              );

                            return (
                              <div key={ctrl.controllerName}>
                                {/* Controller Sub-header + Hairline + Select all */}
                                <div className="flex items-center gap-4">
                                  <span className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#666687]">
                                    {ctrl.controllerName}
                                  </span>
                                  <div className="h-px flex-1 bg-[#f0f0f5]" />
                                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#32324d]">
                                    <Checkbox
                                      checked={allCtrlChecked}
                                      onCheckedChange={(v) =>
                                        toggleControllerSelectAll(ctrl, Boolean(v))
                                      }
                                      className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                                    />
                                    <span>{t("Select all")}</span>
                                  </label>
                                </div>

                                {/* 3-Column Action Checkboxes Grid (Matches Screenshots 3–8) */}
                                <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3.5 pl-1 sm:grid-cols-2 xl:grid-cols-3">
                                  {ctrl.actions.map((act) => {
                                    const checked = selectedActionIds.has(act.actionId);
                                    const isInspected =
                                      inspectedAction?.action.actionId === act.actionId;

                                    return (
                                      <div
                                        key={act.actionId}
                                        className="group flex items-center justify-between gap-2 pr-1"
                                      >
                                        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#32324d]">
                                          <Checkbox
                                            checked={checked}
                                            onCheckedChange={(v) =>
                                              toggleSingleAction(act.actionId, Boolean(v))
                                            }
                                            className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                                          />
                                          <span className="truncate">{act.shortName}</span>
                                        </label>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            setInspectedAction({
                                              controllerName:
                                                ctrl.controllerName.toLowerCase(),
                                              action: act,
                                            })
                                          }
                                          aria-label={`Display bound route for ${act.shortName}`}
                                          className={cn(
                                            "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] transition-opacity cursor-pointer",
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
            <div className="border-t border-[#eaeaef] bg-[#eaeaef] px-7 py-6 lg:border-t-0 lg:border-l">
              <h3 className="text-[16px] leading-6 font-semibold text-[#32324d]">
                {t("Advanced settings")}
              </h3>

              {!inspectedAction ? (
                <p className="mt-1.5 text-[12px] leading-relaxed text-[#666687]">
                  Select the application&apos;s actions or the plugin&apos;s actions and
                  click on the cog icon to display the bound route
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
          </section>
        </div>
      </div>
    </div>
  );
}
