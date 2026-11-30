import { t } from "@/i18n";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useRef, useState, useEffect } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ConfirmDialog, Dialog, DialogContent, useToast } from "@/components/ui";
import {
  api,
  type ContentDocument,
  type ContentTypeSchema,
  type ReleaseDto,
  type ReleaseEntryDto,
} from "@/lib/api";
import { cn } from "@/lib/utils";

type GroupByMode = "content-type" | "locale" | "action";

function SolidCaretIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn("h-3.5 w-3.5 shrink-0", className)}
      aria-hidden="true"
    >
      <path d="M7 9.5L12 14.5L17 9.5H7Z" />
    </svg>
  );
}

function SolidGreenCheckCircle() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" fill="#2f6846" />
      <path
        d="M8 12.2L10.7 14.8L16.2 9.3"
        stroke="#ffffff"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Render the scheduled instant in the release's configured timezone (or the
// viewer's local timezone when none is configured).
function formatReleaseScheduleSubtitle(
  scheduledAt: string | null,
  timezone?: string | null,
): string {
  if (!scheduledAt) return "Not scheduled";
  const d = new Date(scheduledAt);
  if (Number.isNaN(d.getTime())) return scheduledAt;

  const zone = timezone && timezone !== "UTC" ? timezone : undefined;
  const weekdayAndDate = d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    ...(zone ? { timeZone: zone } : {}),
  });
  const time = d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    ...(zone ? { timeZone: zone } : {}),
  });
  const label = zone ?? "UTC";
  return `${weekdayAndDate} at ${time} (${label})`;
}

/** Convert a UTC ISO string into a datetime-local value in browser local time. */
function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

function extractDocTitle(
  doc: ContentDocument | undefined,
  fallbackId: string,
): string {
  if (!doc) return fallbackId;
  for (const key of [
    "name",
    "title",
    "headline",
    "subject",
    "label",
    "slug",
    "username",
    "email",
  ]) {
    const val = doc[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return fallbackId;
}

// ============================================================================
// Page 1: Releases List Page (`/releases` & `/settings/releases`)
// ============================================================================

export function ReleasesListPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const basePrefix = location.pathname.startsWith("/settings/releases")
    ? "/settings/releases"
    : "/releases";

  const releasesQuery = useQuery({
    queryKey: ["releases"],
    queryFn: api.listReleases,
  });

  const [tab, setTab] = useState<"pending" | "done">("pending");
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduledLocal, setScheduledLocal] = useState("");

  const createMut = useMutation({
    mutationFn: () => {
      const scheduledAt =
        scheduleEnabled && scheduledLocal
          ? new Date(scheduledLocal).toISOString()
          : null;
      return api.createRelease({
        name: name.trim(),
        scheduledAt,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      setCreateOpen(false);
      setName("");
      setScheduledLocal("");
      setScheduleEnabled(false);
      pushToast({ title: t("Release created"), tone: "success" });
      navigate(`${basePrefix}/${created.id}`);
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to create release"),
        description: e.message,
        tone: "error",
      }),
  });

  const allReleases = releasesQuery.data ?? [];
  const filteredReleases = useMemo(
    () =>
      allReleases.filter((r) =>
        tab === "done" ? r.status === "done" : r.status !== "done",
      ),
    [allReleases, tab],
  );

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between gap-4">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
            {t("Releases")}
          </h1>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={2.3} />
            <span>{t("New release")}</span>
          </button>
        </div>

        {/* Pending / Done Tabs */}
        <div className="mb-5 flex items-center gap-6 border-b border-[#eaeaef]">
          {(
            [
              { key: "pending", label: t("Pending") },
              { key: "done", label: t("Done") },
            ] as const
          ).map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "relative pb-3 text-[13px] font-bold transition-colors cursor-pointer",
                  active
                    ? "text-[#b7410e]"
                    : "text-[#666687] hover:text-[#32324d]",
                )}
              >
                {t.label}
                {active && (
                  <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Releases Table Card */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {releasesQuery.isLoading ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("Loading releases...")}
            </div>
          ) : filteredReleases.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-[14px] font-medium text-[#32324d]">
                No {tab} releases
              </p>
              <p className="mt-1 text-[13px] text-[#666687]">
                {t("Group multiple entries together to publish or unpublish them at once.")}
              </p>
              {tab === "pending" && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="mt-4 inline-flex h-9 items-center gap-2 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-4 text-xs font-semibold text-[#b7410e] hover:bg-[#fbe5da] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("Create new release")}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="px-6 py-4">{t("NAME")}</th>
                    <th className="px-6 py-4">{t("SCHEDULED")}</th>
                    <th className="w-[140px] px-6 py-4">{t("ENTRIES")}</th>
                    <th className="w-[140px] px-6 py-4">{t("STATUS")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                  {filteredReleases.map((rel) => {
                    const statusBadge =
                      rel.status === "done"
                        ? { label: t("DONE"), cls: "bg-[#e0f2fe] text-[#006096]" }
                        : rel.entryCount > 0
                          ? { label: t("READY"), cls: "bg-[#eafbe7] text-[#2f6846]" }
                          : { label: t("EMPTY"), cls: "bg-[#f6f6f9] text-[#666687]" };
                    return (
                      <tr
                        key={rel.id}
                        onClick={() => navigate(`${basePrefix}/${rel.id}`)}
                        className="cursor-pointer transition-colors hover:bg-[#fafafd]"
                      >
                        <td className="px-6 py-4 font-semibold text-[#32324d]">
                          {rel.name}
                        </td>
                        <td className="px-6 py-4 text-[#666687]">
                          {formatReleaseScheduleSubtitle(
                            rel.scheduledAt,
                            rel.timezone,
                          )}
                        </td>
                        <td className="px-6 py-4 text-[#32324d]">
                          {rel.entryCount}{" "}
                          {rel.entryCount === 1 ? "entry" : "entries"}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-[4px] px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.03em]",
                              statusBadge.cls,
                            )}
                          >
                            {statusBadge.label}
                          </span>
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

      {/* New Release Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent
          hideHeader
          title={t("New release")}
          overlayClassName="z-[60] bg-[#212134]/35"
          className="z-[70] max-w-[560px] overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.18)]"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim() || createMut.isPending) return;
              createMut.mutate();
            }}
          >
            <div className="flex items-center justify-between border-b border-[#eaeaef] bg-white px-6 py-4">
              <h3 className="text-[15px] font-bold text-[#32324d]">
                {t("New release")}
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] hover:bg-[#f6f6f9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 bg-white px-6 py-5">
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Name")}<span className="ml-0.5 text-[#d02b20]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("e.g. New restaurants")}
                  className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                />
              </div>

              <div>
                <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[#32324d]">
                  <input
                    type="checkbox"
                    checked={scheduleEnabled}
                    onChange={(e) => setScheduleEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#b7410e]"
                  />
                  <span>{t("Schedule release")}</span>
                </label>
              </div>

              {scheduleEnabled && (
                <div>
                  <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                    {t("Date & time")}
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledLocal}
                    onChange={(e) => setScheduledLocal(e.target.value)}
                    className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                disabled={!name.trim() || createMut.isPending}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white hover:bg-[#9a350a] disabled:opacity-50 cursor-pointer"
              >
                {createMut.isPending && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>{t("Continue")}</span>
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================================
// Page 2: Release Detail Page (Matches Screenshot 4 pixel-for-pixel!)
// ============================================================================

export function ReleaseDetailPage() {
  const { releaseId } = useParams<{ releaseId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const backToPath = location.pathname.startsWith("/settings/releases")
    ? "/settings/releases"
    : "/releases";

  const releasesQuery = useQuery({
    queryKey: ["releases"],
    queryFn: api.listReleases,
  });

  const schemasQuery = useQuery({
    queryKey: ["schemas-catalog"],
    queryFn: api.listSchemas,
  });

  const localesQuery = useQuery({
    queryKey: ["locales"],
    queryFn: api.listLocales,
  });

  const release: ReleaseDto | null = useMemo(
    () => (releasesQuery.data ?? []).find((r) => r.id === releaseId) ?? null,
    [releasesQuery.data, releaseId],
  );

  // Resolve entry titles across distinct (contentTypeUid, locale) pairs in this release
  const distinctUidLocalePairs = useMemo(() => {
    const set = new Set<string>();
    for (const ent of release?.entries ?? []) {
      set.add(`${ent.contentTypeUid}::${ent.locale}`);
    }
    return Array.from(set);
  }, [release?.entries]);

  const entryTitlesQuery = useQuery({
    queryKey: ["release-entry-titles", release?.id, distinctUidLocalePairs],
    queryFn: async () => {
      const map: Record<string, ContentDocument> = {};
      const schemas = schemasQuery.data?.contentTypes ?? [];
      await Promise.all(
        distinctUidLocalePairs.map(async (pair) => {
          const [uid, loc] = pair.split("::");
          const schema = schemas.find((s) => s.uid === uid);
          try {
            if (schema?.kind === "singleType") {
              const doc = await api.getSingleEntry(uid, loc);
              if (doc) map[`${uid}::${doc.documentId}::${loc}`] = doc;
            } else {
              const res = await api.listEntries(uid, {
                page: 1,
                pageSize: 100,
                locale: loc,
              });
              for (const doc of res.data ?? []) {
                map[`${uid}::${doc.documentId}::${loc}`] = doc;
              }
            }
          } catch {
            // fallback to documentId
          }
        }),
      );
      return map;
    },
    enabled: Boolean(release) && distinctUidLocalePairs.length > 0 && Boolean(schemasQuery.data),
  });

  const [groupBy, setGroupBy] = useState<GroupByMode>("content-type");
  const [groupDropdownOpen, setGroupDropdownOpen] = useState(false);
  const groupDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!groupDropdownOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (
        groupDropdownRef.current &&
        !groupDropdownRef.current.contains(e.target as Node)
      ) {
        setGroupDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [groupDropdownOpen]);

  // Add entry modal state
  const [addEntryOpen, setAddEntryOpen] = useState(false);
  const [addUid, setAddUid] = useState("");
  const [addLocale, setAddLocale] = useState("");
  const [addDocId, setAddDocId] = useState("");
  const [addAction, setAddAction] = useState<"publish" | "unpublish">("publish");

  // Edit release modal & delete confirmation
  const [editReleaseOpen, setEditReleaseOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editScheduleLocal, setEditScheduleLocal] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const contentTypes = useMemo(
    () =>
      (schemasQuery.data?.contentTypes ?? []).filter(
        (s) => s.kind === "collectionType" || s.kind === "singleType",
      ),
    [schemasQuery.data?.contentTypes],
  );

  const schemaByUid = useMemo(() => {
    const map = new Map<string, ContentTypeSchema>();
    for (const s of contentTypes) map.set(s.uid, s);
    return map;
  }, [contentTypes]);

  const localeNameByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of localesQuery.data ?? []) {
      map.set(l.code, l.name);
    }
    return map;
  }, [localesQuery.data]);

  // Default to a locale that actually exists on this instance.
  useEffect(() => {
    const locales = localesQuery.data ?? [];
    if (locales.length === 0 || locales.some((l) => l.code === addLocale)) return;
    setAddLocale(locales.find((l) => l.isDefault)?.code ?? locales[0].code);
  }, [localesQuery.data, addLocale]);

  const effectiveAddUid = addUid || contentTypes[0]?.uid || "";
  const candidateEntriesQuery = useQuery({
    queryKey: ["release-candidate-entries", effectiveAddUid, addLocale],
    queryFn: async () => {
      const schema = schemaByUid.get(effectiveAddUid);
      if (!schema) return [];
      if (schema.kind === "singleType") {
        const doc = await api.getSingleEntry(effectiveAddUid, addLocale);
        return doc ? [doc] : [];
      }
      const res = await api.listEntries(effectiveAddUid, {
        page: 1,
        pageSize: 50,
        locale: addLocale,
      });
      return res.data ?? [];
    },
    enabled: addEntryOpen && Boolean(effectiveAddUid),
  });

  const toggleEntryActionMut = useMutation({
    mutationFn: ({
      entry,
      nextAction,
    }: {
      entry: ReleaseEntryDto;
      nextAction: "publish" | "unpublish";
    }) =>
      api.addReleaseEntry(release!.id, {
        contentTypeUid: entry.contentTypeUid,
        documentId: entry.documentId,
        locale: entry.locale,
        action: nextAction,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["releases"] });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to update action"),
        description: e.message,
        tone: "error",
      }),
  });

  const addEntryMut = useMutation({
    mutationFn: () => {
      const docId =
        addDocId || candidateEntriesQuery.data?.[0]?.documentId || "";
      return api.addReleaseEntry(release!.id, {
        contentTypeUid: effectiveAddUid,
        documentId: docId,
        locale: addLocale,
        action: addAction,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      queryClient.invalidateQueries({ queryKey: ["release-entry-titles"] });
      setAddEntryOpen(false);
      pushToast({ title: t("Entry added to release"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to add entry"),
        description: e.message,
        tone: "error",
      }),
  });

  const removeEntryMut = useMutation({
    mutationFn: (entryId: number) =>
      api.removeReleaseEntry(release!.id, entryId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      pushToast({ title: t("Entry removed from release"), tone: "success" });
    },
  });

  const publishMut = useMutation({
    mutationFn: () => api.publishRelease(release!.id),
    onSuccess: (published) => {
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      queryClient.invalidateQueries({ queryKey: ["cm-entries"] });
      pushToast({
        title: t("Release published"),
        description: `Published "${published.name}".`,
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to publish release"),
        description: e.message,
        tone: "error",
      }),
  });

  const updateReleaseMut = useMutation({
    mutationFn: () =>
      api.updateRelease(release!.id, {
        name: editName.trim(),
        scheduledAt: editScheduleLocal
          ? new Date(editScheduleLocal).toISOString()
          : null,
        timezone: release?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      setEditReleaseOpen(false);
      pushToast({ title: t("Release updated"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Update failed"), description: e.message, tone: "error" }),
  });

  const deleteReleaseMut = useMutation({
    mutationFn: () => api.deleteRelease(release!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      pushToast({ title: t("Release deleted"), tone: "success" });
      navigate(backToPath, { replace: true });
    },
  });

  const groupedSections = useMemo(() => {
    const entries = release?.entries ?? [];
    const groups = new Map<string, { badgeLabel: string; rows: ReleaseEntryDto[] }>();

    for (const ent of entries) {
      let key = ent.contentTypeUid;
      let badgeLabel =
        schemaByUid.get(ent.contentTypeUid)?.displayName.toUpperCase() ??
        ent.contentTypeUid.toUpperCase();

      if (groupBy === "locale") {
        key = ent.locale;
        badgeLabel = (
          localeNameByCode.get(ent.locale) ?? ent.locale
        ).toUpperCase();
      } else if (groupBy === "action") {
        key = ent.action;
        badgeLabel =
          ent.action === "unpublish" ? "TO UNPUBLISH" : "TO PUBLISH";
      }

      const bucket = groups.get(key) ?? { badgeLabel, rows: [] };
      bucket.rows.push(ent);
      groups.set(key, bucket);
    }

    return Array.from(groups.entries()).map(([key, val]) => ({
      key,
      badgeLabel: val.badgeLabel,
      rows: val.rows,
    }));
  }, [release?.entries, groupBy, schemaByUid, localeNameByCode]);

  if (releasesQuery.isLoading) {
    return (
      <div className="min-h-screen bg-[#f6f6f9] px-10 py-14 text-center text-[13px] text-[#666687]">
        {t("Loading release...")}
      </div>
    );
  }

  if (!release) {
    return (
      <div className="min-h-screen bg-[#f6f6f9] px-10 py-14 text-center">
        <p className="text-[14px] font-medium text-[#32324d]">{t("Release not found")}</p>
        <Link
          to={backToPath}
          className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#b7410e] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t("Back to Releases")}</span>
        </Link>
      </div>
    );
  }

  const isDone = release.status === "done";
  const statusPill = isDone
    ? { label: t("DONE"), cls: "bg-[#e0f2fe] text-[#006096]" }
    : release.entries.length > 0
      ? { label: t("READY"), cls: "bg-[#eafbe7] text-[#2f6846]" }
      : { label: t("EMPTY"), cls: "bg-[#eaeaef] text-[#666687]" };

  const groupLabelMap: Record<GroupByMode, string> = {
    "content-type": "Group by Content-Types",
    locale: "Group by Locales",
    action: "Group by Actions",
  };

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-7 pb-16">
        {/* Back Link */}
        <Link
          to={backToPath}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#b7410e] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t("Back")}</span>
        </Link>

        {/* Top Header Row (Matches Screenshot 4 pixel-for-pixel!) */}
        <div className="mt-2.5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {release.name}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[14px] text-[#666687]">
              <span>
                {formatReleaseScheduleSubtitle(
                  release.scheduledAt,
                  release.timezone,
                )}
              </span>
              <span
                className={cn(
                  "inline-flex items-center rounded-[4px] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.04em]",
                  statusPill.cls,
                )}
              >
                {statusPill.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {!isDone && (
              <button
                type="button"
                onClick={() => setAddEntryOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-3.5 text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#fbe5da] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("Add entry")}</span>
              </button>
            )}

            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label={t("More release actions")}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 min-w-[160px] rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-[0_6px_24px_rgba(33,33,52,0.14)]"
                >
                  {!isDone && (
                    <DropdownMenu.Item
                      onSelect={() => {
                        setEditName(release.name);
                        setEditScheduleLocal(
                          release.scheduledAt
                            ? toLocalInputValue(release.scheduledAt)
                            : "",
                        );
                        setEditReleaseOpen(true);
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f6f6f9]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{t("Edit release")}</span>
                    </DropdownMenu.Item>
                  )}
                  <DropdownMenu.Item
                    onSelect={() => setDeleteConfirmOpen(true)}
                    className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#d02b20] outline-none hover:bg-[#fcecea]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t("Delete release")}</span>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            <button
              type="button"
              onClick={() => {
                releasesQuery.refetch();
                entryTitlesQuery.refetch();
              }}
              className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
            >
              {t("Refresh")}
            </button>

            <button
              type="button"
              disabled={isDone || release.entries.length === 0 || publishMut.isPending}
              onClick={() => publishMut.mutate()}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-[4px] bg-[#b7410e] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-50 cursor-pointer"
            >
              {publishMut.isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              <span>{t("Publish")}</span>
            </button>
          </div>
        </div>

        {/* Group By Selector */}
        <div className="mt-7 mb-6">
          <div ref={groupDropdownRef} className="relative inline-block">
            <button
              type="button"
              onClick={() => setGroupDropdownOpen((p) => !p)}
              className={cn(
                "inline-flex h-10 items-center gap-3 rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] transition-colors cursor-pointer",
                groupDropdownOpen
                  ? "border-[#b7410e] ring-1 ring-[#b7410e]"
                  : "border-[#dcdce4] hover:border-[#a5a5ba]",
              )}
            >
              <span>{groupLabelMap[groupBy]}</span>
              <SolidCaretIcon className="text-[#666687]" />
            </button>

            {groupDropdownOpen && (
              <div className="absolute left-0 z-40 mt-1 w-56 rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_6px_24px_rgba(33,33,52,0.12)]">
                {(["content-type", "locale", "action"] as const).map((mode) => {
                  const active = groupBy === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setGroupBy(mode);
                        setGroupDropdownOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between px-4 py-2 text-left text-[13px] transition-colors cursor-pointer",
                        active
                          ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                          : "text-[#32324d] hover:bg-[#f6f6f9]",
                      )}
                    >
                      <span>{groupLabelMap[mode]}</span>
                      {active && <Check className="h-3.5 w-3.5 text-[#b7410e]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Grouped Entry Sections (Matches Screenshot 4 pixel-for-pixel!) */}
        {groupedSections.length === 0 ? (
          <div className="rounded-[4px] border border-[#eaeaef] bg-white px-6 py-16 text-center shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <p className="text-[14px] font-medium text-[#32324d]">
              {t("This release is empty")}
            </p>
            <p className="mt-1 text-[13px] text-[#666687]">
              {t("Add entries from Content Manager or click “Add entry” above.")}
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedSections.map((group) => (
              <section key={group.key}>
                <div className="mb-2.5">
                  <span className="inline-flex items-center rounded-[4px] bg-[#eaeaef] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    {group.badgeLabel}
                  </span>
                </div>

                <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                          <th className="w-[24%] px-6 py-4">{t("NAME")}</th>
                          <th className="w-[18%] px-6 py-4">{t("LOCALE")}</th>
                          <th className="w-[18%] px-6 py-4">{t("CONTENT-TYPE")}</th>
                          <th className="w-[20%] px-6 py-4">{t("ACTION")}</th>
                          <th className="px-6 py-4">{t("STATUS")}</th>
                          <th className="w-[64px] px-5 py-4 text-right" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                        {group.rows.map((entry) => {
                          const docLookupKey = `${entry.contentTypeUid}::${entry.documentId}::${entry.locale}`;
                          const doc = entryTitlesQuery.data?.[docLookupKey];
                          const entryTitle = extractDocTitle(doc, entry.documentId);
                          const ctDisplay =
                            schemaByUid.get(entry.contentTypeUid)?.displayName ??
                            entry.contentTypeUid;
                          const localeDisplay =
                            localeNameByCode.get(entry.locale) ?? entry.locale;
                          const isPublish = entry.action !== "unpublish";

                          return (
                            <tr
                              key={entry.id}
                              className="transition-colors hover:bg-[#fafafd]"
                            >
                              <td className="px-6 py-4 font-normal text-[#32324d]">
                                {entryTitle}
                              </td>
                              <td className="px-6 py-4 text-[#32324d]">
                                {localeDisplay}
                              </td>
                              <td className="px-6 py-4 text-[#32324d]">
                                {ctDisplay}
                              </td>
                              <td className="px-6 py-4">
                                <div className="inline-flex items-center overflow-hidden rounded-[4px]">
                                  <button
                                    type="button"
                                    disabled={isDone || toggleEntryActionMut.isPending}
                                    onClick={() => {
                                      if (!isPublish) {
                                        toggleEntryActionMut.mutate({
                                          entry,
                                          nextAction: "publish",
                                        });
                                      }
                                    }}
                                    className={cn(
                                      "h-8 rounded-l-[4px] border px-3 text-xs transition-colors cursor-pointer disabled:cursor-not-allowed",
                                      isPublish
                                        ? "z-10 border-[#b7410e] bg-[#fdf2ed] font-semibold text-[#b7410e]"
                                        : "border-[#dcdce4] bg-white font-medium text-[#32324d] hover:bg-[#f6f6f9]",
                                    )}
                                  >
                                    {t("Publish")}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDone || toggleEntryActionMut.isPending}
                                    onClick={() => {
                                      if (isPublish) {
                                        toggleEntryActionMut.mutate({
                                          entry,
                                          nextAction: "unpublish",
                                        });
                                      }
                                    }}
                                    className={cn(
                                      "-ml-px h-8 rounded-r-[4px] border px-3 text-xs transition-colors cursor-pointer disabled:cursor-not-allowed",
                                      !isPublish
                                        ? "z-10 border-[#b7410e] bg-[#fdf2ed] font-semibold text-[#b7410e]"
                                        : "border-[#dcdce4] bg-white font-medium text-[#32324d] hover:bg-[#f6f6f9]",
                                    )}
                                  >
                                    {t("Unpublish")}
                                  </button>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <span className="inline-flex items-center gap-2 font-semibold text-[#2f6846]">
                                  <SolidGreenCheckCircle />
                                  <span>
                                    {isDone
                                      ? "Released"
                                      : isPublish
                                        ? "Ready to publish"
                                        : "Ready to unpublish"}
                                  </span>
                                  {!isDone && (
                                    <SolidCaretIcon className="text-[#666687]" />
                                  )}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-right">
                                <DropdownMenu.Root>
                                  <DropdownMenu.Trigger asChild>
                                    <button
                                      type="button"
                                      aria-label={`Actions for ${entryTitle}`}
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
                                    >
                                      <MoreHorizontal className="h-4 w-4" />
                                    </button>
                                  </DropdownMenu.Trigger>
                                  <DropdownMenu.Portal>
                                    <DropdownMenu.Content
                                      align="end"
                                      sideOffset={4}
                                      className="z-50 min-w-[168px] rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-[0_6px_24px_rgba(33,33,52,0.14)]"
                                    >
                                      <DropdownMenu.Item
                                        onSelect={() =>
                                          navigate(
                                            `/content-manager/${encodeURIComponent(entry.contentTypeUid)}/${encodeURIComponent(entry.documentId)}`,
                                          )
                                        }
                                        className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f6f6f9]"
                                      >
                                        <ExternalLink className="h-3.5 w-3.5" />
                                        <span>{t("Open in Content Manager")}</span>
                                      </DropdownMenu.Item>
                                      {!isDone && (
                                        <DropdownMenu.Item
                                          onSelect={() =>
                                            removeEntryMut.mutate(entry.id)
                                          }
                                          className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#d02b20] outline-none hover:bg-[#fcecea]"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                          <span>{t("Remove from release")}</span>
                                        </DropdownMenu.Item>
                                      )}
                                    </DropdownMenu.Content>
                                  </DropdownMenu.Portal>
                                </DropdownMenu.Root>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Add Entry to Release Modal */}
      <Dialog open={addEntryOpen} onOpenChange={setAddEntryOpen}>
        <DialogContent
          hideHeader
          title={t("Add entry to release")}
          overlayClassName="z-[60] bg-[#212134]/35"
          className="z-[70] max-w-[540px] overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.18)]"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addEntryMut.mutate();
            }}
          >
            <div className="flex items-center justify-between border-b border-[#eaeaef] bg-white px-6 py-4">
              <h3 className="text-[15px] font-bold text-[#32324d]">
                Add entry to {release.name}
              </h3>
              <button
                type="button"
                onClick={() => setAddEntryOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] hover:bg-[#f6f6f9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 bg-white px-6 py-5">
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Content-Type")}
                </label>
                <select
                  value={effectiveAddUid}
                  onChange={(e) => {
                    setAddUid(e.target.value);
                    setAddDocId("");
                  }}
                  className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                >
                  {contentTypes.map((ct) => (
                    <option key={ct.uid} value={ct.uid}>
                      {ct.displayName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                    {t("Locale")}
                  </label>
                  <select
                    value={addLocale}
                    onChange={(e) => {
                      setAddLocale(e.target.value);
                      setAddDocId("");
                    }}
                    className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                  >
                    {(localesQuery.data ?? []).map((loc) => (
                      <option key={loc.code} value={loc.code}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                    {t("Action")}
                  </label>
                  <select
                    value={addAction}
                    onChange={(e) =>
                      setAddAction(e.target.value as "publish" | "unpublish")
                    }
                    className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                  >
                    <option value="publish">{t("Publish")}</option>
                    <option value="unpublish">{t("Unpublish")}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Entry")}
                </label>
                <select
                  value={
                    addDocId || candidateEntriesQuery.data?.[0]?.documentId || ""
                  }
                  onChange={(e) => setAddDocId(e.target.value)}
                  className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                >
                  {(candidateEntriesQuery.data ?? []).length === 0 ? (
                    <option value="">{t("No entries in this locale")}</option>
                  ) : (
                    (candidateEntriesQuery.data ?? []).map((doc) => (
                      <option key={doc.documentId} value={doc.documentId}>
                        {extractDocTitle(doc, doc.documentId)}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setAddEntryOpen(false)}
                className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                disabled={
                  (candidateEntriesQuery.data ?? []).length === 0 ||
                  addEntryMut.isPending
                }
                className="inline-flex h-9 items-center justify-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white hover:bg-[#9a350a] disabled:opacity-50 cursor-pointer"
              >
                {addEntryMut.isPending && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>{t("Add to release")}</span>
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Release Modal */}
      <Dialog open={editReleaseOpen} onOpenChange={setEditReleaseOpen}>
        <DialogContent
          hideHeader
          title={t("Edit release")}
          overlayClassName="z-[60] bg-[#212134]/35"
          className="z-[70] max-w-[520px] overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.18)]"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editName.trim()) return;
              updateReleaseMut.mutate();
            }}
          >
            <div className="flex items-center justify-between border-b border-[#eaeaef] bg-white px-6 py-4">
              <h3 className="text-[15px] font-bold text-[#32324d]">
                {t("Edit release")}
              </h3>
              <button
                type="button"
                onClick={() => setEditReleaseOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] hover:bg-[#f6f6f9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 bg-white px-6 py-5">
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Name")}<span className="ml-0.5 text-[#d02b20]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                  {t("Schedule (leave blank for unscheduled)")}
                </label>
                <input
                  type="datetime-local"
                  value={editScheduleLocal}
                  onChange={(e) => setEditScheduleLocal(e.target.value)}
                  className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setEditReleaseOpen(false)}
                className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                disabled={!editName.trim() || updateReleaseMut.isPending}
                className="inline-flex h-9 items-center justify-center rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white hover:bg-[#9a350a] disabled:opacity-50 cursor-pointer"
              >
                {t("Save")}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={t("Confirmation")}
        description={`Are you sure you want to delete the "${release.name}" release?`}
        confirmLabel="Confirm"
        loading={deleteReleaseMut.isPending}
        onConfirm={() => deleteReleaseMut.mutate()}
      />
    </div>
  );
}
