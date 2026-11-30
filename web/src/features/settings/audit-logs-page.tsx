import { t } from "@/i18n";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui";
import { type AdminUserDto, type AuditLogDto, api } from "@/lib/api";
import { cn } from "@/lib/utils";

const ACTION_LABEL_MAP: Record<string, string> = {
  "entry.create": "Create entry",
  "entry.update": "Update entry",
  "entry.delete": "Delete entry",
  "entry.bulk_delete": "Delete entry",
  "entry.publish": "Publish entry",
  "entry.bulk_publish": "Publish entry",
  "entry.unpublish": "Unpublish entry",
  "entry.fill_locale": "Update entry",
  "entry.mutate": "Update entry",
  "media.upload": "Create media",
  "media.update": "Update media",
  "media.crop": "Update media",
  "media.delete": "Delete media",
  "media.folder": "Update media folder",
  "media.mutate": "Update media",
  "schema.create": "Create content-type",
  "schema.update": "Update content-type",
  "schema.delete": "Delete content-type",
  "schema.mutate": "Update content-type",
  "auth.login": "Admin login",
  "auth.logout": "Admin logout",
  "auth.register_first_admin": "Register admin",
  "admin_user.post": "Create user",
  "admin_user.put": "Update user",
  "admin_user.delete": "Delete user",
  "admin_role.post": "Create role",
  "admin_role.put": "Update role",
  "admin_role.delete": "Delete role",
  "token.post": "Create token",
  "token.put": "Update token",
  "token.delete": "Delete token",
  "i18n.locale.mutate": "Update locale",
  "release.publish": "Publish release",
  "release.create_or_entry": "Create release",
  "release.update": "Update release",
  "release.delete": "Delete release",
  "workflow.mutate": "Update review workflow",
  "preview.config": "Update preview",
  "email.settings.update": "Update email settings",
  "email.template.update": "Update email template",
  "email.test": "Send test email",
};

const FILTERABLE_ACTIONS: { value: string; label: string }[] = [
  { value: "", label: t("All actions") },
  { value: "entry.create", label: t("Create entry") },
  { value: "entry.update", label: t("Update entry") },
  { value: "entry.publish", label: t("Publish entry") },
  { value: "entry.unpublish", label: t("Unpublish entry") },
  { value: "entry.delete", label: t("Delete entry") },
  { value: "media.upload", label: t("Create media") },
  { value: "media.update", label: t("Update media") },
  { value: "media.delete", label: t("Delete media") },
  { value: "schema.create", label: t("Create content-type") },
  { value: "schema.update", label: t("Update content-type") },
  { value: "schema.delete", label: t("Delete content-type") },
  { value: "admin_user.post", label: t("Create user") },
  { value: "admin_user.put", label: t("Update user") },
  { value: "admin_role.post", label: t("Create role") },
  { value: "admin_role.put", label: t("Update role") },
  { value: "auth.login", label: t("Admin login") },
];

export function humanizeAuditAction(action: string): string {
  if (ACTION_LABEL_MAP[action]) return ACTION_LABEL_MAP[action];
  const cleaned = action.replace(/[._]/g, " ").trim();
  if (!cleaned) return "Activity";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

// Matches Screenshot format: "May 14, 2025, 12:16:13"
function formatAuditDate(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const datePart = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${datePart}, ${hh}:${mm}:${ss}`;
}

function SolidEyeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn("h-4 w-4", className)}
      aria-hidden="true"
    >
      <path d="M12 5C6.5 5 2.1 8.4 1 12c1.1 3.6 5.5 7 11 7s9.9-3.4 11-7c-1.1-3.6-5.5-7-11-7Zm0 11.2a4.2 4.2 0 1 1 0-8.4 4.2 4.2 0 0 1 0 8.4Zm0-6.4a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4Z" />
    </svg>
  );
}

function MiniFilterSelect({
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

  const currentLabel = options.find((o) => o.value === value)?.label ?? "Select";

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
        <div className="absolute left-0 z-50 mt-1 max-h-56 min-w-[216px] overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_6px_24px_rgba(33,33,52,0.14)]">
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

export function AuditLogsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  // Filters state
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const [filterField, setFilterField] = useState<"action" | "user">("action");
  const [draftAction, setDraftAction] = useState("entry.update");
  const [draftUserEmail, setDraftUserEmail] = useState("");

  const [appliedAction, setAppliedAction] = useState("");
  const [appliedActorEmail, setAppliedActorEmail] = useState("");
  const filterPopoverRef = useRef<HTMLDivElement | null>(null);

  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);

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

  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: api.listAdminUsers,
  });

  const logsQuery = useQuery({
    queryKey: ["audit-logs", appliedAction, appliedActorEmail, page, pageSize],
    queryFn: () =>
      api.listAuditLogs({
        action: appliedAction || undefined,
        actorId: appliedActorEmail || undefined,
        page,
        pageSize,
      }),
  });

  const usersByEmail = useMemo(() => {
    const map = new Map<string, AdminUserDto>();
    for (const u of usersQuery.data ?? []) {
      map.set(u.email.toLowerCase(), u);
    }
    return map;
  }, [usersQuery.data]);

  const resolveActorDisplayName = (log: AuditLogDto): string => {
    if (!log.actorId) return "-";
    const matched = usersByEmail.get(log.actorId.toLowerCase());
    if (matched) {
      const full = `${matched.firstname} ${matched.lastname}`.trim();
      if (full) return full;
    }
    return log.actorId;
  };

  const sortedRows = useMemo(() => {
    const list = [...(logsQuery.data?.data ?? [])];
    list.sort((a, b) => {
      const ta = Date.parse(a.createdAt);
      const tb = Date.parse(b.createdAt);
      return sortDir === "desc" ? tb - ta : ta - tb;
    });
    return list;
  }, [logsQuery.data?.data, sortDir]);

  const pagination = logsQuery.data?.meta.pagination;

  const userOptions = useMemo(() => {
    const opts = [{ value: "", label: t("All users") }];
    for (const u of usersQuery.data ?? []) {
      const full = `${u.firstname} ${u.lastname}`.trim() || u.email;
      opts.push({ value: u.email, label: full });
    }
    return opts;
  }, [usersQuery.data]);

  const handleApplyFilter = () => {
    if (filterField === "action") {
      setAppliedAction(draftAction);
    } else {
      setAppliedActorEmail(draftUserEmail);
    }
    setPage(1);
    setFilterPopoverOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header (Matches Screenshot pixel-for-pixel) */}
        <div className="mb-6">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
            {t("Audit Logs")}
          </h1>
          <p className="mt-1 text-[14px] text-[#666687]">
            {t("Logs of all the activities that happened in your environment")}
          </p>
        </div>

        {/* Toolbar: Filters Button + Active Filter Chips */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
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
              <div className="absolute left-0 z-40 mt-1.5 w-[240px] space-y-2.5 rounded-[4px] border border-[#eaeaef] bg-white p-3.5 shadow-[0_6px_24px_rgba(33,33,52,0.14)]">
                <MiniFilterSelect
                  value={filterField}
                  options={[
                    { value: "action", label: t("Action") },
                    { value: "user", label: t("User") },
                  ]}
                  onChange={(v) => setFilterField(v as "action" | "user")}
                />

                {filterField === "action" ? (
                  <MiniFilterSelect
                    value={draftAction}
                    options={FILTERABLE_ACTIONS}
                    onChange={setDraftAction}
                  />
                ) : (
                  <MiniFilterSelect
                    value={draftUserEmail}
                    options={userOptions}
                    onChange={setDraftUserEmail}
                  />
                )}

                <button
                  type="button"
                  onClick={handleApplyFilter}
                  className="flex h-8 w-full items-center justify-center rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] text-xs font-semibold text-[#b7410e] hover:bg-[#fbe5da] cursor-pointer"
                >
                  + Add filter
                </button>
              </div>
            )}
          </div>

          {appliedAction && (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-2.5 text-xs font-medium text-[#b7410e]">
              <span>Action is {humanizeAuditAction(appliedAction)}</span>
              <button
                type="button"
                onClick={() => {
                  setAppliedAction("");
                  setPage(1);
                }}
                className="hover:text-[#32324d] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {appliedActorEmail && (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-2.5 text-xs font-medium text-[#b7410e]">
              <span>
                User is{" "}
                {usersByEmail.get(appliedActorEmail.toLowerCase())
                  ? `${usersByEmail.get(appliedActorEmail.toLowerCase())!.firstname} ${usersByEmail.get(appliedActorEmail.toLowerCase())!.lastname}`.trim()
                  : appliedActorEmail}
              </span>
              <button
                type="button"
                onClick={() => {
                  setAppliedActorEmail("");
                  setPage(1);
                }}
                className="hover:text-[#32324d] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>

        {/* Audit Logs Table Card (Matches Screenshot pixel-for-pixel) */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {logsQuery.isLoading ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("Loading audit logs...")}
            </div>
          ) : sortedRows.length === 0 ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("No audit logs found.")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="w-[240px] px-6 py-4">{t("ACTION")}</th>
                    <th className="w-[280px] px-6 py-4">
                      <button
                        type="button"
                        onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                        className="inline-flex items-center gap-1.5 uppercase hover:text-[#32324d] cursor-pointer"
                      >
                        <span>{t("DATE")}</span>
                        <span className="text-[9px] leading-none text-[#8e8ea9]">
                          {sortDir === "desc" ? "▼" : "▲"}
                        </span>
                      </button>
                    </th>
                    <th className="px-6 py-4">{t("USER")}</th>
                    <th className="w-[84px] px-6 py-4 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                  {sortedRows.map((log) => (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className="cursor-pointer transition-colors hover:bg-[#fafafd]"
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-[#32324d]">
                        {humanizeAuditAction(log.action)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-[#32324d]">
                        {formatAuditDate(log.createdAt)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-[#32324d]">
                        {resolveActorDisplayName(log)}
                      </td>
                      <td
                        className="px-6 py-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          aria-label={`Inspect ${humanizeAuditAction(log.action)} log details`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                        >
                          <SolidEyeIcon />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination Footer */}
        {pagination && pagination.total > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#666687]">
            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                aria-label={t("Entries per page")}
                className="h-8 rounded-[4px] border border-[#dcdce4] bg-white px-2.5 text-xs font-medium text-[#32324d] focus:border-[#b7410e] focus:outline-none"
              >
                {[10, 20, 50, 100].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
              <span>{t("Entries per page")}</span>
            </div>

            {pagination.pageCount > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#32324d] hover:bg-[#f6f6f9] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 font-medium text-[#32324d]">
                  Page {pagination.page} of {pagination.pageCount}
                </span>
                <button
                  type="button"
                  disabled={page >= pagination.pageCount}
                  onClick={() => setPage((p) => Math.min(pagination.pageCount, p + 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#32324d] hover:bg-[#f6f6f9] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* Strapi Audit Log Details Modal (Eye Icon Action)                    */}
      {/* =================================================================== */}
      <Dialog
        open={Boolean(selectedLog)}
        onOpenChange={(open) => !open && setSelectedLog(null)}
      >
        <DialogContent
          hideHeader
          title={t("Action log details")}
          overlayClassName="z-[60] bg-[#212134]/25"
          className="z-[70] max-w-[740px] overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.16)]"
        >
          {selectedLog && (
            <>
              <div className="flex items-center justify-between border-b border-[#eaeaef] bg-white px-6 py-4">
                <h3 className="text-[15px] leading-6 font-bold text-[#32324d]">
                  {humanizeAuditAction(selectedLog.action)} log details
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  aria-label={t("Close log details")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-5 bg-white px-6 py-5">
                <div className="grid grid-cols-1 gap-4 rounded-[4px] bg-[#f6f6f9] px-5 py-4 sm:grid-cols-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#666687]">
                      {t("ACTION")}
                    </div>
                    <div className="mt-1 text-[13px] font-medium text-[#32324d]">
                      {humanizeAuditAction(selectedLog.action)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#666687]">
                      {t("DATE")}
                    </div>
                    <div className="mt-1 text-[13px] font-medium text-[#32324d]">
                      {formatAuditDate(selectedLog.createdAt)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#666687]">
                      {t("USER")}
                    </div>
                    <div className="mt-1 text-[13px] font-medium text-[#32324d]">
                      {resolveActorDisplayName(selectedLog)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#666687]">
                      {t("USER EMAIL / TARGET")}
                    </div>
                    <div className="mt-1 truncate text-[13px] font-medium text-[#32324d]">
                      {selectedLog.actorId ??
                        ([selectedLog.targetUid, selectedLog.targetId]
                          .filter(Boolean)
                          .join(" · ") ||
                          "-")}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.05em] text-[#32324d]">
                    {t("PAYLOAD")}
                  </div>
                  <div className="max-h-[260px] overflow-auto rounded-[4px] bg-[#212134] px-5 py-4">
                    <pre className="font-mono text-[12px] leading-[1.6] text-[#f6f6f9]">
                      <code>{JSON.stringify(selectedLog.payload, null, 2)}</code>
                    </pre>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-start border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
                >
                  {t("Close")}
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
