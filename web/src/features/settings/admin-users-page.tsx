import { getInterfaceLanguage, setInterfaceLanguage as setActiveInterfaceLanguage, t } from "@/i18n";
import { LANGUAGE_OPTIONS } from "@/i18n/locales";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  ListFilter,
  Mail,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Checkbox,
  ConfirmDialog,
  Dialog,
  DialogContent,
  Switch,
  useToast,
} from "@/components/ui";
import { useAuthStore } from "@/features/auth/auth-store";
import { type AdminRoleDto, type AdminUserDto, api } from "@/lib/api";
import { applyInterfaceMode } from "@/lib/theme";
import { cn } from "@/lib/utils";

type UserFilterField = "firstname" | "lastname" | "email" | "username" | "isActive";
type UserFilterOperator = "is" | "isNot" | "isNull" | "isNotNull" | "contains";

interface ActiveUserFilter {
  id: string;
  field: UserFilterField;
  operator: UserFilterOperator;
  value: string;
}

const FILTER_FIELDS: { value: UserFilterField; label: string }[] = [
  { value: "firstname", label: t("Firstname") },
  { value: "lastname", label: t("Lastname") },
  { value: "email", label: t("Email") },
  { value: "username", label: t("Username") },
  { value: "isActive", label: t("Active") },
];

const FILTER_OPERATORS: { value: UserFilterOperator | ""; label: string }[] = [
  { value: "", label: t("Select filter") },
  { value: "is", label: t("is") },
  { value: "isNot", label: t("is not") },
  { value: "isNull", label: t("is null") },
  { value: "isNotNull", label: t("is not null") },
  { value: "contains", label: t("contains") },
];

function generateTemporaryPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$";
  let out = "Rapi!";
  for (let i = 0; i < 12; i += 1) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

// ============================================================================
// Custom Strapi Popover Dropdown (Matches Screenshot 3 filter selects)
// ============================================================================

function MiniStrapiSelect({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  const currentLabel = options.find((o) => o.value === value)?.label ?? "Select filter";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-9 w-full items-center justify-between rounded-[4px] border bg-white px-3 text-left text-[13px] text-[#32324d] transition-colors cursor-pointer",
          open ? "border-[#b7410e] ring-1 ring-[#b7410e]" : "border-[#dcdce4]",
        )}
      >
        <span className="truncate">{currentLabel}</span>
        <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-[#666687]" />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-1 min-w-[208px] overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_6px_24px_rgba(33,33,52,0.14)]">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center px-3.5 py-2 text-left text-[13px] transition-colors cursor-pointer",
                opt.value === value
                  ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                  : "text-[#32324d] hover:bg-[#fdf2ed]",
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
// Multi-Select Roles Popover (`User's roles*` — Matches Screenshot 2)
// ============================================================================

function MultiRoleSelect({
  roles,
  selectedRoleIds,
  disabled,
  error,
  onChange,
}: {
  roles: AdminRoleDto[];
  selectedRoleIds: string[];
  disabled?: boolean;
  error?: boolean;
  onChange: (nextIds: string[]) => void;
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

  const sortedRoles = useMemo(
    () => [...roles].sort((a, b) => a.name.localeCompare(b.name)),
    [roles],
  );

  const selectedNames = sortedRoles
    .filter((r) => selectedRoleIds.includes(r.id))
    .map((r) => r.name);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={cn(
          "flex min-h-10 w-full items-center justify-between gap-2 rounded-[4px] border bg-white px-3.5 py-1.5 text-left text-[13px] transition-colors",
          disabled
            ? "border-[#dcdce4] bg-[#f6f6f9] text-[#666687] cursor-not-allowed"
            : open
              ? "border-[#b7410e] ring-1 ring-[#b7410e] text-[#32324d] cursor-pointer"
              : error
                ? "border-[#d02b20] text-[#32324d] cursor-pointer"
                : "border-[#dcdce4] text-[#32324d] hover:border-[#c0c0cf] cursor-pointer",
        )}
      >
        {selectedNames.length === 0 ? (
          <span className="text-[#666687]">{t("Select")}</span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedNames.map((rName) => (
              <span
                key={rName}
                className="inline-flex items-center rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-2 py-0.5 text-[12px] font-semibold text-[#b7410e]"
              >
                {rName}
              </span>
            ))}
          </div>
        )}
        <ChevronDown className="h-4 w-4 shrink-0 text-[#666687]" />
      </button>

      {open && !disabled && (
        <div className="absolute right-0 left-0 z-[90] mt-1 max-h-56 overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white py-2 shadow-[0_6px_24px_rgba(33,33,52,0.14)]">
          {sortedRoles.map((role) => {
            const checked = selectedRoleIds.includes(role.id);
            return (
              <label
                key={role.id}
                className="flex cursor-pointer items-center gap-2.5 px-4 py-2 text-[13px] text-[#32324d] hover:bg-[#fdf2ed]"
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(v) => {
                    const set = new Set(selectedRoleIds);
                    if (v) set.add(role.id);
                    else set.delete(role.id);
                    onChange(Array.from(set));
                  }}
                  className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                />
                <span>{role.name}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Page 1: Users List Page (`/settings/users`) — Matches Screenshots 1, 2, 3
// ============================================================================

export function AdminUsersListPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);

  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: api.listAdminUsers,
  });

  const rolesQuery = useQuery({
    queryKey: ["admin-roles"],
    queryFn: api.listRoles,
  });

  // Search, sort, filters, and selection state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Filter popover state (Screenshot 3)
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const [draftFilterField, setDraftFilterField] = useState<UserFilterField>("firstname");
  const [draftFilterOp, setDraftFilterOp] = useState<UserFilterOperator>("is");
  const [draftFilterVal, setDraftFilterVal] = useState("");
  const [activeFilters, setActiveFilters] = useState<ActiveUserFilter[]>([]);
  const filterPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterPopoverOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(e.target as Node)) {
        setFilterPopoverOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [filterPopoverOpen]);

  // Invite new user modal state (Screenshot 2)
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invFirst, setInvFirst] = useState("");
  const [invLast, setInvLast] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invRoleIds, setInvRoleIds] = useState<string[]>([]);
  const [invSubmitted, setInvSubmitted] = useState(false);
  const [invitedCredentials, setInvitedCredentials] = useState<{
    email: string;
    tempPassword: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Delete confirmation popup
  const [pendingDeleteUser, setPendingDeleteUser] = useState<AdminUserDto | null>(null);

  const openInviteModal = () => {
    setInvFirst("");
    setInvLast("");
    setInvEmail("");
    setInvRoleIds([]);
    setInvSubmitted(false);
    setInvitedCredentials(null);
    setCopiedCreds(false);
    setInviteOpen(true);
  };

  const inviteUserMut = useMutation({
    mutationFn: async () => {
      const tempPassword = generateTemporaryPassword();
      const created = await api.createAdminUser({
        firstname: invFirst.trim(),
        lastname: invLast.trim(),
        email: invEmail.trim(),
        password: tempPassword,
        roleIds: invRoleIds,
      });
      return { created, tempPassword };
    },
    onSuccess: ({ created, tempPassword }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
      queryClient.invalidateQueries({ queryKey: ["system-overview"] });
      setInvitedCredentials({ email: created.email, tempPassword });
      pushToast({ title: `Invited ${created.firstname}`, tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Could not invite user"), description: e.message, tone: "error" }),
  });

  const deleteUserMut = useMutation({
    mutationFn: (id: string) => api.deleteAdminUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
      queryClient.invalidateQueries({ queryKey: ["system-overview"] });
      setPendingDeleteUser(null);
      pushToast({ title: t("User deleted"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Cannot delete user"), description: e.message, tone: "error" }),
  });

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInvSubmitted(true);
    if (!invFirst.trim() || !invEmail.trim() || invRoleIds.length === 0) {
      return;
    }
    inviteUserMut.mutate();
  };

  const activeSuperAdminCount = useMemo(
    () => (usersQuery.data ?? []).filter((u) => u.isSuperAdmin && u.isActive).length,
    [usersQuery.data],
  );

  const filteredAndSortedUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = [...(usersQuery.data ?? [])];

    if (q) {
      list = list.filter(
        (u) =>
          (u.firstname ?? "").toLowerCase().includes(q) ||
          (u.lastname ?? "").toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.username ?? "").toLowerCase().includes(q) ||
          u.roles.some((r) => r.name.toLowerCase().includes(q)),
      );
    }

    for (const f of activeFilters) {
      list = list.filter((u) => {
        const rawVal =
          f.field === "isActive"
            ? String(u.isActive)
            : String(u[f.field] ?? "");
        const target = f.value.trim().toLowerCase();
        const actual = rawVal.toLowerCase();

        switch (f.operator) {
          case "is":
            return actual === target;
          case "isNot":
            return actual !== target;
          case "isNull":
            return actual.length === 0;
          case "isNotNull":
            return actual.length > 0;
          case "contains":
            return actual.includes(target);
          default:
            return true;
        }
      });
    }

    list.sort((a, b) => {
      const cmp = a.firstname.localeCompare(b.firstname, undefined, { sensitivity: "base" });
      return sortDir === "asc" ? cmp : -cmp;
    });

    return list;
  }, [usersQuery.data, searchQuery, activeFilters, sortDir]);

  const allSelected =
    filteredAndSortedUsers.length > 0 &&
    filteredAndSortedUsers.every((u) => selectedIds.has(u.id));

  const addFilterFromPopover = () => {
    if (!draftFilterOp) return;
    const needsVal = draftFilterOp !== "isNull" && draftFilterOp !== "isNotNull";
    if (needsVal && !draftFilterVal.trim()) return;
    setActiveFilters((prev) => [
      ...prev,
      {
        id: `flt-${Date.now()}`,
        field: draftFilterField,
        operator: draftFilterOp,
        value: draftFilterVal.trim(),
      },
    ]);
    setDraftFilterVal("");
    setFilterPopoverOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header (Matches Screenshot 1) */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {t("Users")}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">
              {t("All the users who have access to the Strapi admin panel")}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <a
              href="https://docs.strapi.io/user-docs/users-roles-permissions/managing-administrators"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Users documentation")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              onClick={openInviteModal}
              className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>{t("Invite new user")}</span>
            </button>
          </div>
        </div>

        {/* Toolbar: Search + Filters Popover (Matches Screenshots 1 & 3) */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {!searchOpen ? (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t("Search users")}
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
                placeholder={t("Search users...")}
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

          {/* Filters Button + Popover */}
          <div ref={filterPopoverRef} className="relative">
            <button
              type="button"
              onClick={() => setFilterPopoverOpen((o) => !o)}
              className="inline-flex h-9 items-center gap-2 rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-xs font-semibold text-[#32324d] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
            >
              <ListFilter className="h-3.5 w-3.5 text-[#32324d]" />
              <span>{t("Filters")}</span>
            </button>

            {filterPopoverOpen && (
              <div className="absolute left-0 z-40 mt-1.5 w-[224px] space-y-2.5 rounded-[4px] border border-[#eaeaef] bg-white p-3.5 shadow-[0_6px_24px_rgba(33,33,52,0.14)]">
                <MiniStrapiSelect
                  value={draftFilterField}
                  options={FILTER_FIELDS}
                  onChange={(next) => {
                    const f = next as UserFilterField;
                    setDraftFilterField(f);
                    if (f === "isActive") setDraftFilterVal("true");
                  }}
                />

                <MiniStrapiSelect
                  value={draftFilterOp}
                  options={FILTER_OPERATORS}
                  onChange={(next) => {
                    if (next) setDraftFilterOp(next as UserFilterOperator);
                  }}
                />

                {draftFilterOp !== "isNull" && draftFilterOp !== "isNotNull" && (
                  draftFilterField === "isActive" ? (
                    <MiniStrapiSelect
                      value={draftFilterVal || "true"}
                      options={[
                        { value: "true", label: "true" },
                        { value: "false", label: "false" },
                      ]}
                      onChange={setDraftFilterVal}
                    />
                  ) : (
                    <input
                      type="text"
                      value={draftFilterVal}
                      onChange={(e) => setDraftFilterVal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addFilterFromPopover();
                        }
                      }}
                      className="h-9 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                    />
                  )
                )}

                <button
                  type="button"
                  onClick={addFilterFromPopover}
                  className="flex h-8 w-full items-center justify-center rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] text-xs font-semibold text-[#b7410e] hover:bg-[#fbe5da] cursor-pointer"
                >
                  + Add filter
                </button>
              </div>
            )}
          </div>

          {/* Active Filter Pills */}
          {activeFilters.map((flt) => {
            const fieldLabel =
              FILTER_FIELDS.find((f) => f.value === flt.field)?.label ?? flt.field;
            const opLabel =
              FILTER_OPERATORS.find((o) => o.value === flt.operator)?.label ?? flt.operator;
            return (
              <span
                key={flt.id}
                className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-2.5 text-xs font-medium text-[#b7410e]"
              >
                <span>
                  {fieldLabel} {opLabel} {flt.value}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setActiveFilters((prev) => prev.filter((x) => x.id !== flt.id))
                  }
                  className="hover:text-[#32324d] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>

        {/* Users Table Card (Matches Screenshot 1) */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {usersQuery.isLoading ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("Loading users...")}
            </div>
          ) : filteredAndSortedUsers.length === 0 ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("No users found.")}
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
                          if (v) {
                            setSelectedIds(new Set(filteredAndSortedUsers.map((u) => u.id)));
                          } else {
                            setSelectedIds(new Set());
                          }
                        }}
                        className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                      />
                    </th>
                    <th className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                        className="inline-flex items-center gap-1.5 uppercase hover:text-[#32324d] cursor-pointer"
                      >
                        <span>{t("FIRSTNAME")}</span>
                        <span className="text-[9px] leading-none text-[#666687]">
                          {sortDir === "desc" ? "▼" : "▲"}
                        </span>
                      </button>
                    </th>
                    <th className="px-4 py-4">{t("LASTNAME")}</th>
                    <th className="px-4 py-4">{t("EMAIL")}</th>
                    <th className="px-4 py-4">{t("ROLES")}</th>
                    <th className="px-4 py-4">{t("USERNAME")}</th>
                    <th className="px-4 py-4">{t("USER STATUS")}</th>
                    <th className="w-[100px] px-5 py-4 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                  {filteredAndSortedUsers.map((u) => {
                    const checked = selectedIds.has(u.id);
                    const isSelf = currentUser?.id === u.id;
                    const isLastSuper = u.isSuperAdmin && u.isActive && activeSuperAdminCount <= 1;
                    const canDelete = !isSelf && !isLastSuper;

                    return (
                      <tr
                        key={u.id}
                        onClick={() => navigate(`/settings/users/${u.id}`)}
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
                                if (v) next.add(u.id);
                                else next.delete(u.id);
                                return next;
                              });
                            }}
                            className="h-[18px] w-[18px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                          />
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-[#32324d]">
                          {u.firstname}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-[#32324d]">
                          {u.lastname || "-"}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-[#32324d]">
                          {u.email}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-[#32324d]">
                          {u.roles.map((r) => r.name).join(", ") || "-"}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-[#32324d]">
                          {u.username || "-"}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          {u.isActive ? (
                            <span className="inline-flex items-center rounded-[4px] bg-[#eafbe7] px-2.5 py-1 text-[12px] font-semibold text-[#2f6846]">
                              {t("Active")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-[4px] bg-[#fcecea] px-2.5 py-1 text-[12px] font-semibold text-[#d02b20]">
                              {t("Inactive")}
                            </span>
                          )}
                        </td>
                        <td
                          className="px-5 py-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => navigate(`/settings/users/${u.id}`)}
                              aria-label={`Edit ${u.firstname}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteUser(u)}
                                aria-label={`Delete ${u.firstname}`}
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

      {/* =================================================================== */}
      {/* Invite New User Modal (Matches Screenshot 2 pixel-for-pixel)        */}
      {/* =================================================================== */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent
          hideHeader
          title={t("Invite new user")}
          overlayClassName="z-[60] bg-[#212134]/25"
          className="z-[70] max-w-[740px] overflow-visible rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.16)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between rounded-t-[4px] border-b border-[#eaeaef] bg-white px-6 py-4">
            <h3 className="text-[15px] leading-6 font-bold text-[#32324d]">{t("Invite new user")}</h3>
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              aria-label={t("Close invite modal")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!invitedCredentials ? (
            <form onSubmit={handleInviteSubmit}>
              {/* Body */}
              <div className="space-y-6 bg-white px-8 py-7">
                {/* Section 1: User details */}
                <div>
                  <h4 className="text-[18px] leading-6 font-bold text-[#32324d]">{t("User details")}</h4>

                  <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                        {t("First name")}<span className="text-[#d02b20]">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder={t("e.g. Kai")}
                        value={invFirst}
                        onChange={(e) => setInvFirst(e.target.value)}
                        className={cn(
                          "h-10 w-full rounded-[4px] border bg-white px-3.5 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none",
                          invSubmitted && !invFirst.trim()
                            ? "border-[#d02b20]"
                            : "border-[#dcdce4]",
                        )}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                        {t("Last name")}
                      </label>
                      <input
                        type="text"
                        placeholder={t("e.g. Doe")}
                        value={invLast}
                        onChange={(e) => setInvLast(e.target.value)}
                        className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                        {t("Email")}<span className="text-[#d02b20]">*</span>
                      </label>
                      <input
                        type="email"
                        placeholder={t("e.g. kai@doe.com")}
                        value={invEmail}
                        onChange={(e) => setInvEmail(e.target.value)}
                        className={cn(
                          "h-10 w-full rounded-[4px] border bg-white px-3.5 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none",
                          invSubmitted && !invEmail.trim()
                            ? "border-[#d02b20]"
                            : "border-[#dcdce4]",
                        )}
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Roles */}
                <div>
                  <h4 className="text-[18px] leading-6 font-bold text-[#32324d]">{t("Roles")}</h4>

                  <div className="mt-3 max-w-[336px]">
                    <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                      {t("User's roles")}<span className="text-[#d02b20]">*</span>
                    </label>
                    <MultiRoleSelect
                      roles={rolesQuery.data ?? []}
                      selectedRoleIds={invRoleIds}
                      error={invSubmitted && invRoleIds.length === 0}
                      onChange={setInvRoleIds}
                    />
                    <p className="mt-1.5 text-[12px] text-[#666687]">
                      {t("A user can have one or several roles")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between rounded-b-[4px] border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
                >
                  {t("Cancel")}
                </button>

                <button
                  type="submit"
                  disabled={inviteUserMut.isPending}
                  className="inline-flex h-9 items-center justify-center rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
                >
                  {inviteUserMut.isPending ? "Inviting..." : "Invite user"}
                </button>
              </div>
            </form>
          ) : (
            /* Step 2: Share Initial Login Credentials */
            <div>
              <div className="space-y-4 bg-white px-8 py-7">
                <div className="flex items-center gap-2.5 text-[15px] font-bold text-[#32324d]">
                  <KeyRound className="h-4 w-4 text-[#b7410e]" />
                  <span>{t("User account created")}</span>
                </div>
                <p className="text-[13px] text-[#666687]">
                  Share this temporary sign-in password with{" "}
                  <span className="font-semibold text-[#32324d]">
                    {invitedCredentials.email}
                  </span>
                  . They can change their password anytime from Profile settings.
                </p>

                <div className="flex items-center justify-between gap-3 rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] px-4 py-3">
                  <code className="font-mono text-[13px] font-semibold text-[#32324d]">
                    {invitedCredentials.tempPassword}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(invitedCredentials.tempPassword);
                      setCopiedCreds(true);
                      pushToast({ title: t("Copied temporary password"), tone: "success" });
                      setTimeout(() => setCopiedCreds(false), 2000);
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#dcdce4] bg-white px-3 text-xs font-semibold text-[#32324d] hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                  >
                    {copiedCreds ? (
                      <Check className="h-3.5 w-3.5 text-[#2f6846]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedCreds ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end rounded-b-[4px] border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-[4px] bg-[#b7410e] px-5 text-xs font-semibold text-white hover:bg-[#9a350a] cursor-pointer"
                >
                  {t("Finish")}
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete User Confirmation Popup */}
      <ConfirmDialog
        open={Boolean(pendingDeleteUser)}
        onOpenChange={(open) => {
          if (!open && !deleteUserMut.isPending) setPendingDeleteUser(null);
        }}
        title={
          pendingDeleteUser
            ? `Delete ${pendingDeleteUser.firstname} ${pendingDeleteUser.lastname}?`
            : "Delete user?"
        }
        description={t("Are you sure you want to delete this administrator?")}
        loading={deleteUserMut.isPending}
        onConfirm={() => {
          if (!pendingDeleteUser) return;
          deleteUserMut.mutate(pendingDeleteUser.id);
        }}
      />
    </div>
  );
}

// ============================================================================
// Page 2: Edit User / Profile Page (`/settings/users/:userId` & `/account`)
// ============================================================================

export function AdminUserEditorPage({
  isProfileMode = false,
}: {
  isProfileMode?: boolean;
}) {
  const { userId } = useParams<{ userId?: string }>();
  const currentUser = useAuthStore((s) => s.user);
  const targetUserId = isProfileMode ? currentUser?.id : userId;

  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: api.listAdminUsers,
    enabled: !isProfileMode,
  });

  const meQuery = useQuery({
    queryKey: ["auth-me"],
    queryFn: api.getMe,
    enabled: isProfileMode,
  });

  const rolesQuery = useQuery({
    queryKey: ["admin-roles"],
    queryFn: api.listRoles,
    enabled: !isProfileMode,
  });

  const targetUser = useMemo(
    () =>
      isProfileMode
        ? (meQuery.data?.user ?? currentUser ?? null)
        : ((usersQuery.data ?? []).find((u) => u.id === targetUserId) ?? null),
    [isProfileMode, meQuery.data, currentUser, usersQuery.data, targetUserId],
  );

  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [interfaceLanguage, setInterfaceLanguage] = useState("en");
  const [interfaceMode, setInterfaceMode] = useState("light");

  useEffect(() => {
    if (!targetUser) return;
    setFirstname(targetUser.firstname);
    setLastname(targetUser.lastname ?? "");
    setEmail(targetUser.email ?? "");
    setUsername(targetUser.username ?? "");
    setIsActive(targetUser.isActive);
    setRoleIds(targetUser.roles.map((r) => r.id));
    setInterfaceLanguage(targetUser.interfaceLanguage ?? "en");
    setInterfaceMode(targetUser.interfaceMode ?? "light");
  }, [targetUser]);

  const updateMut = useMutation({
    mutationFn: () =>
      isProfileMode
        ? api.updateMe({
            firstname: firstname.trim(),
            lastname: lastname.trim(),
            email: email.trim(),
            username: username.trim(),
            currentPassword: currentPassword.trim() ? currentPassword : undefined,
            password: newPassword.trim() ? newPassword : undefined,
            interfaceLanguage,
            interfaceMode,
          })
        : api.updateAdminUser(targetUserId!, {
            firstname: firstname.trim(),
            lastname: lastname.trim(),
            isActive,
            roleIds,
            password: newPassword.trim() ? newPassword : undefined,
          }),
    onSuccess: (updatedUser) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
      queryClient.invalidateQueries({ queryKey: ["auth-me"] });
      if (isProfileMode && updatedUser) {
        const languageChanged =
          getInterfaceLanguage() !== updatedUser.interfaceLanguage;
        useAuthStore.setState({ user: updatedUser });
        applyInterfaceMode(updatedUser.interfaceMode);
        if (languageChanged) {
          // Module-level copy (nav items, widget definitions, etc.) resolves at
          // import time, so a reload guarantees the entire shell is translated.
          setActiveInterfaceLanguage(updatedUser.interfaceLanguage);
          window.location.reload();
        }
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      pushToast({ title: t("Saved profile"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Could not save user"), description: e.message, tone: "error" }),
  });

  const handleSave = () => {
    if (!firstname.trim()) {
      pushToast({ title: t("First name is required"), tone: "error" });
      return;
    }
    if (!isProfileMode && roleIds.length === 0) {
      pushToast({ title: t("Select at least one role"), tone: "error" });
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      pushToast({ title: t("Passwords do not match"), tone: "error" });
      return;
    }
    updateMut.mutate();
  };

  const fullName = targetUser
    ? `${targetUser.firstname} ${targetUser.lastname}`.trim()
    : "Profile";

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-6 pb-14">
        <div className="mb-7">
          {!isProfileMode && (
            <Link
              to="/settings/users"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b7410e] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t("Back")}</span>
            </Link>
          )}

          <div className={cn("flex items-center justify-between gap-4", !isProfileMode && "mt-2")}>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {isProfileMode ? fullName : `Edit ${fullName}`}
            </h1>

            <div className="flex items-center gap-2">
              {isProfileMode && (
                <button
                  type="button"
                  title={t("Profile documentation")}
                  onClick={() =>
                    pushToast({
                      title: t("Profile settings"),
                      description: t("Update your personal details, password, and interface preferences."),
                      tone: "default",
                    })
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
                >
                  <HelpCircle className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                disabled={updateMut.isPending || !targetUser}
                onClick={handleSave}
                className="inline-flex h-9 items-center gap-1.5 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
                <span>{updateMut.isPending ? "Saving..." : "Save"}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Profile / Details Card */}
          <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">
              {isProfileMode ? "Profile" : "Details"}
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("First name")}<span className="text-[#d02b20]">*</span>
                </label>
                <input
                  type="text"
                  value={firstname}
                  onChange={(e) => setFirstname(e.target.value)}
                  className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Last name")}
                </label>
                <input
                  type="text"
                  value={lastname}
                  onChange={(e) => setLastname(e.target.value)}
                  className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Email")}<span className="text-[#d02b20]">*</span>
                </label>
                <input
                  type="email"
                  disabled={!isProfileMode}
                  value={isProfileMode ? email : (targetUser?.email ?? "")}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cn(
                    "h-10 w-full rounded-[4px] border border-[#dcdce4] px-3.5 text-[13px]",
                    isProfileMode
                      ? "bg-white text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                      : "bg-[#f6f6f9] text-[#666687] cursor-not-allowed",
                  )}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Username")}
                </label>
                <input
                  type="text"
                  disabled={!isProfileMode}
                  value={isProfileMode ? username : (targetUser?.username ?? "")}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={isProfileMode ? "" : "-"}
                  className={cn(
                    "h-10 w-full rounded-[4px] border border-[#dcdce4] px-3.5 text-[13px]",
                    isProfileMode
                      ? "bg-white text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                      : "bg-[#f6f6f9] text-[#666687] cursor-not-allowed",
                  )}
                />
              </div>

              {!isProfileMode && (
                <div className="flex items-center justify-between rounded-[4px] border border-[#eaeaef] px-4 py-3">
                  <div>
                    <div className="text-[13px] font-bold text-[#32324d]">{t("Active")}</div>
                    <p className="text-[11px] text-[#666687]">
                      {t("Allow this administrator to sign in to the admin panel")}
                    </p>
                  </div>
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                </div>
              )}
            </div>
          </section>

          {/* Change Password Card */}
          <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">
              {t("Change password")}
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
              {isProfileMode && (
                <>
                  <div>
                    <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                      {t("Current Password")}
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrentPassword ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white pr-10 pl-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword((v) => !v)}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-[#666687] hover:text-[#32324d] cursor-pointer"
                        aria-label={t("Toggle current password visibility")}
                      >
                        {showCurrentPassword ? (
                          <Eye className="h-4 w-4" />
                        ) : (
                          <EyeOff className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="hidden sm:block" />
                </>
              )}

              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Password")}
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={isProfileMode ? "" : "Min 8 characters"}
                    className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white pr-10 pl-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#666687] hover:text-[#32324d] cursor-pointer"
                    aria-label={t("Toggle password visibility")}
                  >
                    {showNewPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Confirm Password")}
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white pr-10 pl-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#666687] hover:text-[#32324d] cursor-pointer"
                    aria-label={t("Toggle confirm password visibility")}
                  >
                    {showConfirmPassword ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Experience Card */}
          {isProfileMode && (
            <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
              <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">{t("Experience")}</h2>
              <p className="mt-1 text-[13px] text-[#666687]">
                Preference changes will apply only to you. More information is available{" "}
                <a
                  href="https://docs.strapi.io"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#b7410e] underline hover:text-[#9a350a]"
                >
                  {t("here")}
                </a>
                .
              </p>

              <div className="mt-5 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                    {t("Interface language")}
                  </label>
                  <div className="relative">
                    <select
                      value={interfaceLanguage}
                      onChange={(e) => setInterfaceLanguage(e.target.value)}
                      className="h-10 w-full appearance-none rounded-[4px] border border-[#dcdce4] bg-white pr-9 pl-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none cursor-pointer"
                    >
                      {LANGUAGE_OPTIONS.map((option) => (
                        <option key={option.code} value={option.code}>
                          {option.nativeLabel}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#666687]" />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#666687]">
                    {t("This will only display your own interface in the chosen language.")}
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                    {t("Interface mode")}
                  </label>
                  <div className="relative">
                    <select
                      value={interfaceMode}
                      onChange={(e) => setInterfaceMode(e.target.value)}
                      className="h-10 w-full appearance-none rounded-[4px] border border-[#dcdce4] bg-white pr-9 pl-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none cursor-pointer"
                    >
                      <option value="light">{t("Light mode")}</option>
                      <option value="dark">{t("Dark mode")}</option>
                      <option value="system">{t("System")}</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#666687]" />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#666687]">
                    {t("Displays your interface in the chosen mode.")}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Guided Tour Card */}
          {isProfileMode && (
            <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
              <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">{t("Guided tour")}</h2>
              <p className="mt-1 text-[13px] text-[#666687]">
                {t("You can reset the guided tour at any time.")}
              </p>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem("rapi_guided_tour_dismissed");
                    localStorage.removeItem("rapi_home_guided_tour_closed");
                    pushToast({ title: t("Guided tour has been reset"), tone: "success" });
                  }}
                  className="inline-flex h-9 items-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[12px] font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
                >
                  {t("Reset guided tour")}
                </button>
              </div>
            </section>
          )}

          {/* Roles Card */}
          {!isProfileMode && (
            <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
              <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">{t("Roles")}</h2>

              <div className="mt-4 max-w-[380px]">
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("User's roles")}<span className="text-[#d02b20]">*</span>
                </label>
                <MultiRoleSelect
                  roles={rolesQuery.data ?? []}
                  selectedRoleIds={roleIds}
                  onChange={setRoleIds}
                />
                <p className="mt-1.5 text-[12px] text-[#666687]">
                  {t("A user can have one or several roles")}
                </p>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
