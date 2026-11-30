import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bold,
  Code,
  Globe,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Strikethrough,
  Underline,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useUiStore } from "@/app/store";
import { ConfirmDialog, useToast } from "@/components/ui";
import {
  type AdminUserDto,
  api,
  type ContentTypeSchema,
  type ContentVersionDto,
  type FieldDefinition,
  type MediaFileDto,
} from "@/lib/api";
import { cn } from "@/lib/utils";

// Matches Screenshot 3 format: "04/09/2024, 02:11 PM"
function formatVersionTimestamp(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  let hours = d.getHours();
  const ampm = hours >= 12 ? "PM" : "AM";
  hours %= 12;
  if (hours === 0) hours = 12;
  const hh = String(hours).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy}, ${hh}:${min} ${ampm}`;
}

function formatRelativeAgo(isoString: string): string {
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} ${mins === 1 ? "minute" : "minutes"} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ${hrs === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} ${days === 1 ? "day" : "days"} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} ${months === 1 ? "month" : "months"} ago`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? "year" : "years"} ago`;
}

function humanizeFieldLabel(name: string): string {
  if (!name) return "";
  const spaced = name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function extractEntryTitle(
  data: Record<string, unknown>,
  schema?: ContentTypeSchema,
): string {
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
    const val = data[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  if (schema) {
    for (const f of schema.fields) {
      const val = data[f.name];
      if (typeof val === "string" && val.trim()) return val.trim();
    }
  }
  return schema?.displayName ?? "Entry";
}

function blocksToPlainPreview(val: unknown): string {
  if (typeof val === "string") return val;
  if (!Array.isArray(val)) {
    return val !== null && val !== undefined ? JSON.stringify(val, null, 2) : "";
  }
  const lines: string[] = [];
  for (const block of val) {
    if (block && typeof block === "object" && "children" in block) {
      const children = (block as { children?: unknown[] }).children ?? [];
      const text = children
        .map((c) =>
          c && typeof c === "object" && "text" in c
            ? String((c as { text?: unknown }).text ?? "")
            : "",
        )
        .join("");
      if (text.trim()) lines.push(text);
    }
  }
  return lines.join("\n\n");
}

function ReadOnlySnapshotField({
  field,
  rawValue,
  schemaI18n,
  mediaById,
}: {
  field: FieldDefinition;
  rawValue: unknown;
  schemaI18n: boolean;
  mediaById: Map<number, MediaFileDto>;
}) {
  const showGlobe = Boolean(field.localized || schemaI18n);
  const labelText = humanizeFieldLabel(field.name);

  if (field.fieldType === "blocks" || field.fieldType === "richtext") {
    const textPreview = blocksToPlainPreview(rawValue);
    return (
      <div className="md:col-span-2">
        <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-[#32324d]">
          <span>
            {labelText}
            {field.required && <span className="text-[#d02b20]">*</span>}
          </span>
          {showGlobe && <Globe className="h-3.5 w-3.5 text-[#666687]" />}
        </div>

        <div className="overflow-hidden rounded-[4px] border border-[#dcdce4] bg-white">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#dcdce4] bg-[#eaeaef] px-4 py-2.5 text-[#8e8ea9]">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#666687]">
              <span>≡ Text</span>
              <span className="text-[10px]">▾</span>
            </span>
            <Bold className="h-3.5 w-3.5" />
            <Italic className="h-3.5 w-3.5" />
            <Underline className="h-3.5 w-3.5" />
            <Strikethrough className="h-3.5 w-3.5" />
            <Code className="h-3.5 w-3.5" />
            <Link2 className="h-3.5 w-3.5" />
            <List className="h-3.5 w-3.5" />
            <ListOrdered className="h-3.5 w-3.5" />
          </div>
          <div className="min-h-[140px] whitespace-pre-wrap bg-white px-4 py-3.5 text-[13px] leading-6 text-[#666687]">
            {textPreview || "-"}
          </div>
        </div>
      </div>
    );
  }

  if (field.fieldType === "media") {
    const mediaIds: number[] = Array.isArray(rawValue)
      ? rawValue
          .map((item) =>
            typeof item === "number"
              ? item
              : item && typeof item === "object" && "id" in item
                ? Number((item as { id?: unknown }).id)
                : Number.NaN,
          )
          .filter((n) => !Number.isNaN(n))
      : typeof rawValue === "number"
        ? [rawValue]
        : rawValue && typeof rawValue === "object" && "id" in rawValue
          ? [Number((rawValue as { id?: unknown }).id)]
          : [];

    const resolvedMedia = mediaIds
      .map((id) => mediaById.get(id))
      .find(Boolean);

    return (
      <div>
        <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-[#32324d]">
          <span>
            {labelText}
            {field.required && <span className="text-[#d02b20]">*</span>}
          </span>
          {showGlobe && <Globe className="h-3.5 w-3.5 text-[#666687]" />}
        </div>

        {resolvedMedia ? (
          <div className="overflow-hidden rounded-[4px] border border-[#dcdce4] bg-[#eaeaef]">
            <div className="relative flex h-[156px] w-full items-center justify-center overflow-hidden bg-white p-2">
              {resolvedMedia.mime.startsWith("image/") ? (
                <img
                  src={resolvedMedia.url}
                  alt={resolvedMedia.alternativeText ?? resolvedMedia.name}
                  className="h-full w-full rounded-[2px] object-cover"
                />
              ) : (
                <span className="font-mono text-xs text-[#666687]">
                  {resolvedMedia.ext.toUpperCase()}
                </span>
              )}
              <span className="absolute bottom-3 left-1/2 inline-flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-[4px] border border-[#eaeaef] bg-white text-[#666687] shadow-xs">
                <Link2 className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="border-t border-[#dcdce4] bg-[#eaeaef] px-3 py-2 text-center text-[12px] text-[#666687]">
              {resolvedMedia.name}
            </div>
          </div>
        ) : (
          <div className="flex h-[104px] items-center justify-center rounded-[4px] border border-[#dcdce4] bg-[#eaeaef] px-4 text-[12px] text-[#666687]">
            {t("No media attached")}
          </div>
        )}
      </div>
    );
  }

  if (field.fieldType === "relation") {
    const items: { label: string; published: boolean }[] = Array.isArray(rawValue)
      ? rawValue.map((item) => {
          if (typeof item === "string" || typeof item === "number") {
            return { label: String(item), published: true };
          }
          if (item && typeof item === "object") {
            const obj = item as Record<string, unknown>;
            const lbl =
              (typeof obj.name === "string" && obj.name) ||
              (typeof obj.title === "string" && obj.title) ||
              (typeof obj.documentId === "string" && obj.documentId) ||
              "Related entry";
            return {
              label: lbl,
              published: obj.publishedAt !== null && obj.publishedAt !== undefined,
            };
          }
          return { label: t("Related entry"), published: true };
        })
      : rawValue && typeof rawValue === "object"
        ? [
            {
              label:
                String(
                  (rawValue as Record<string, unknown>).name ??
                    (rawValue as Record<string, unknown>).title ??
                    (rawValue as Record<string, unknown>).documentId ??
                    "Related entry",
                ),
              published: true,
            },
          ]
        : [];

    return (
      <div>
        <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-[#32324d]">
          <span>
            {labelText} ({items.length})
            {field.required && <span className="text-[#d02b20]">*</span>}
          </span>
          {showGlobe && <Globe className="h-3.5 w-3.5 text-[#666687]" />}
        </div>

        {items.length === 0 ? (
          <div className="flex h-10 items-center rounded-[4px] border border-[#dcdce4] bg-[#eaeaef] px-4 text-[13px] text-[#666687]">
            {t("No relations")}
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((rel, i) => (
              <div
                key={`${rel.label}-${i}`}
                className="flex h-11 items-center justify-between rounded-[4px] border border-[#dcdce4] bg-[#eaeaef]/80 px-4"
              >
                <span className="truncate text-[13px] font-medium text-[#b7410e]">
                  {rel.label}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center rounded-[4px] px-2.5 py-0.5 text-[11px] font-bold",
                    rel.published
                      ? "border border-[#c6f0c2] bg-[#eafbe7] text-[#2f6846]"
                      : "border border-[#b8e1ff] bg-[#e0f2fe] text-[#006096]",
                  )}
                >
                  {rel.published ? "Published" : "Draft"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const displayScalar =
    rawValue === null || rawValue === undefined || rawValue === ""
      ? ""
      : typeof rawValue === "object"
        ? JSON.stringify(rawValue)
        : String(rawValue);

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-[#32324d]">
        <span>
          {labelText}
          {field.required && <span className="text-[#d02b20]">*</span>}
        </span>
        {showGlobe && <Globe className="h-3.5 w-3.5 text-[#666687]" />}
      </div>
      <input
        type="text"
        disabled
        readOnly
        value={displayScalar}
        placeholder="-"
        className="h-10 w-full cursor-not-allowed rounded-[4px] border border-[#dcdce4] bg-[#eaeaef] px-4 text-[13px] text-[#666687]"
      />
    </div>
  );
}

export function ContentHistoryPage({
  settingsMode = false,
}: {
  settingsMode?: boolean;
}) {
  const params = useParams<{ uid: string; documentId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const { activeLocale } = useUiStore();

  const schemasQuery = useQuery({
    queryKey: ["schemas-catalog"],
    queryFn: api.listSchemas,
  });

  const localesQuery = useQuery({
    queryKey: ["locales"],
    queryFn: api.listLocales,
  });

  const usersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: api.listAdminUsers,
  });

  const mediaQuery = useQuery({
    queryKey: ["media-library-lookup"],
    queryFn: () => api.listMediaFiles({ page: 1, pageSize: 100 }),
  });

  const contentTypes = useMemo(
    () =>
      (schemasQuery.data?.contentTypes ?? []).filter(
        (s) => s.kind === "collectionType" || s.kind === "singleType",
      ),
    [schemasQuery.data?.contentTypes],
  );

  // When accessed via `/settings/content-history`, let user pick Content-Type + Entry + Locale
  const [pickedUid, setPickedUid] = useState("");
  const [pickedDocId, setPickedDocId] = useState("");
  const [pickedLocale, setPickedLocale] = useState(activeLocale || "en");

  const effectiveUid = settingsMode
    ? pickedUid || contentTypes[0]?.uid || ""
    : params.uid || "";

  const schema = useMemo(
    () => contentTypes.find((c) => c.uid === effectiveUid),
    [contentTypes, effectiveUid],
  );

  const entriesListQuery = useQuery({
    queryKey: ["cm-history-entries", effectiveUid, pickedLocale],
    queryFn: async () => {
      if (!schema) return [];
      if (schema.kind === "singleType") {
        const single = await api.getSingleEntry(effectiveUid, pickedLocale);
        return single ? [single] : [];
      }
      const res = await api.listEntries(effectiveUid, {
        page: 1,
        pageSize: 50,
        locale: pickedLocale,
      });
      return res.data ?? [];
    },
    enabled: settingsMode && Boolean(effectiveUid) && Boolean(schema),
  });

  const effectiveDocId = settingsMode
    ? pickedDocId || entriesListQuery.data?.[0]?.documentId || ""
    : params.documentId || "";

  const effectiveLocale = settingsMode ? pickedLocale : activeLocale || "en";

  const versionsQuery = useQuery({
    queryKey: ["entry-versions", effectiveUid, effectiveDocId, effectiveLocale],
    queryFn: () =>
      api.listEntryVersions(effectiveUid, effectiveDocId, effectiveLocale),
    enabled: Boolean(effectiveUid) && Boolean(effectiveDocId),
  });

  const versions = versionsQuery.data ?? [];
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);

  // A document picked in one locale may not exist in another.
  useEffect(() => {
    setPickedDocId("");
    setSelectedVersionId(null);
  }, [pickedLocale, activeLocale, effectiveUid]);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);

  useEffect(() => {
    if (versions.length === 0) {
      setSelectedVersionId(null);
      return;
    }
    if (!selectedVersionId || !versions.some((v) => v.id === selectedVersionId)) {
      setSelectedVersionId(versions[0].id);
    }
  }, [versions, selectedVersionId]);

  const selectedVersion: ContentVersionDto | null = useMemo(
    () =>
      versions.find((v) => v.id === selectedVersionId) ?? versions[0] ?? null,
    [versions, selectedVersionId],
  );

  const isCurrentVersion =
    Boolean(selectedVersion) && versions[0]?.id === selectedVersion?.id;

  const usersByEmailOrId = useMemo(() => {
    const map = new Map<string, AdminUserDto>();
    for (const u of usersQuery.data ?? []) {
      map.set(u.id, u);
      map.set(u.email.toLowerCase(), u);
    }
    return map;
  }, [usersQuery.data]);

  const mediaById = useMemo(() => {
    const map = new Map<number, MediaFileDto>();
    for (const m of mediaQuery.data?.data ?? []) {
      map.set(m.id, m);
    }
    return map;
  }, [mediaQuery.data?.data]);

  const resolveAuthorName = (actor: string | null): string => {
    if (!actor) return "Admin";
    const found = usersByEmailOrId.get(actor) ?? usersByEmailOrId.get(actor.toLowerCase());
    if (found) {
      const full = `${found.firstname} ${found.lastname}`.trim();
      if (full) return full;
    }
    return actor;
  };

  const localeDisplayName = useMemo(() => {
    const found = (localesQuery.data ?? []).find(
      (l) => l.code === effectiveLocale,
    );
    return found ? found.name : `${effectiveLocale} (${effectiveLocale})`;
  }, [localesQuery.data, effectiveLocale]);

  const restoreMut = useMutation({
    mutationFn: () =>
      api.restoreEntryVersion(
        effectiveUid,
        effectiveDocId,
        selectedVersion!.id,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["entry-versions", effectiveUid, effectiveDocId],
      });
      queryClient.invalidateQueries({ queryKey: ["cm-entry"] });
      queryClient.invalidateQueries({ queryKey: ["cm-entries"] });
      setRestoreConfirmOpen(false);
      pushToast({
        title: t("Version restored"),
        description: t("The entry draft has been restored from this version."),
        tone: "success",
      });
      if (!settingsMode) {
        navigate(
          `/content-manager/${encodeURIComponent(effectiveUid)}/${encodeURIComponent(effectiveDocId)}`,
        );
      }
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to restore version"),
        description: e.message,
        tone: "error",
      }),
  });

  const entryTitle = selectedVersion
    ? extractEntryTitle(selectedVersion.data ?? {}, schema)
    : schema?.displayName ?? "Content History";

  return (
    <div className="flex min-h-screen bg-[#f6f6f9]">
      {/* Left Main Snapshot Column (Matches Screenshot 3 pixel-for-pixel!) */}
      <div className="min-w-0 flex-1 px-10 pt-7 pb-14">
        <div className="mx-auto max-w-[960px]">
          {!settingsMode ? (
            <Link
              to={`/content-manager/${encodeURIComponent(effectiveUid)}/${encodeURIComponent(effectiveDocId)}`}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#b7410e] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t("Back")}</span>
            </Link>
          ) : (
            /* Selector Toolbar when browsing Content History from Settings */
            <div className="mb-6 grid grid-cols-1 gap-3 rounded-[4px] border border-[#eaeaef] bg-white p-4 shadow-[0_1px_3px_rgba(33,33,52,0.04)] sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                  {t("Content-Type")}
                </label>
                <select
                  value={effectiveUid}
                  onChange={(e) => {
                    setPickedUid(e.target.value);
                    setPickedDocId("");
                  }}
                  className="h-9 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                >
                  {contentTypes.map((ct) => (
                    <option key={ct.uid} value={ct.uid}>
                      {ct.displayName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                  {t("Entry")}
                </label>
                <select
                  value={effectiveDocId}
                  onChange={(e) => setPickedDocId(e.target.value)}
                  className="h-9 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                >
                  {(entriesListQuery.data ?? []).length === 0 ? (
                    <option value="">{t("No entries available")}</option>
                  ) : (
                    (entriesListQuery.data ?? []).map((ent) => (
                      <option key={ent.documentId} value={ent.documentId}>
                        {extractEntryTitle(ent, schema)} ({ent.documentId.slice(0, 8)})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                  {t("Locale")}
                </label>
                <select
                  value={pickedLocale}
                  onChange={(e) => setPickedLocale(e.target.value)}
                  className="h-9 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                >
                  {(localesQuery.data ?? []).map((loc) => (
                    <option key={loc.code} value={loc.code}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Timestamp Title + Subtitle + Restore Button */}
          <div className="mt-3 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
                {selectedVersion
                  ? formatVersionTimestamp(selectedVersion.createdAt)
                  : "Content History"}
              </h1>
              <p className="mt-1 text-[14px] text-[#666687]">
                {selectedVersion && schema
                  ? `${entryTitle} (${schema.singularName}), in ${localeDisplayName}`
                  : "Select an entry with saved versions to inspect its snapshots"}
              </p>
            </div>

            <button
              type="button"
              disabled={!selectedVersion || isCurrentVersion || restoreMut.isPending}
              onClick={() => setRestoreConfirmOpen(true)}
              className={cn(
                "inline-flex h-9 items-center justify-center gap-2 rounded-[4px] border px-4 text-xs font-semibold transition-colors",
                selectedVersion && !isCurrentVersion && !restoreMut.isPending
                  ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                  : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
              )}
            >
              {restoreMut.isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              <span>{t("Restore")}</span>
            </button>
          </div>

          {/* Read-only Entry Snapshot Card */}
          <div className="mt-6 rounded-[4px] border border-[#eaeaef] bg-white p-7 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            {versionsQuery.isLoading ? (
              <div className="py-16 text-center text-[13px] text-[#666687]">
                {t("Loading version snapshot...")}
              </div>
            ) : !selectedVersion || !schema ? (
              <div className="py-16 text-center text-[13px] text-[#666687]">
                No version snapshots recorded yet. Save or publish an entry in{" "}
                <Link
                  to="/content-manager"
                  className="font-semibold text-[#b7410e] hover:underline"
                >
                  {t("Content Manager")}
                </Link>{" "}
                to capture versions automatically.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-x-5 gap-y-5 md:grid-cols-2">
                {schema.fields.map((field) => (
                  <ReadOnlySnapshotField
                    key={field.name}
                    field={field}
                    rawValue={selectedVersion.data?.[field.name]}
                    schemaI18n={schema.i18nEnabled}
                    mediaById={mediaById}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Fixed Versions Sidebar (Matches Screenshot 3 pixel-for-pixel!) */}
      <aside className="sticky top-0 flex h-screen w-[320px] shrink-0 flex-col border-l border-[#eaeaef] bg-white">
        <div className="border-b border-[#eaeaef] px-5 py-4">
          <h2 className="text-[15px] leading-6 font-bold text-[#32324d]">
            {t("Versions")}
          </h2>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {versions.length === 0 ? (
            <p className="py-8 text-center text-[12px] text-[#666687]">
              {t("No versions recorded.")}
            </p>
          ) : (
            versions.map((ver, idx) => {
              const active = ver.id === selectedVersion?.id;
              const isPublished = ver.status === "published";
              return (
                <button
                  key={ver.id}
                  type="button"
                  onClick={() => setSelectedVersionId(ver.id)}
                  className={cn(
                    "block w-full rounded-[4px] border p-4 text-left transition-all cursor-pointer",
                    active
                      ? "border-[#b7410e] bg-white ring-1 ring-[#b7410e]"
                      : "border-[#eaeaef] bg-white hover:border-[#c0c0cf]",
                  )}
                >
                  <div className="text-[13px] font-bold text-[#32324d]">
                    {formatVersionTimestamp(ver.createdAt)}
                  </div>

                  <div className="mt-1 text-[12px] text-[#666687]">
                    <span>
                      {formatRelativeAgo(ver.createdAt)} by{" "}
                      {resolveAuthorName(ver.createdBy)}
                    </span>
                    {idx === 0 && (
                      <span className="font-medium text-[#b7410e]"> (current)</span>
                    )}
                  </div>

                  <div className="mt-2.5">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-[4px] px-2.5 py-0.5 text-[11px] font-bold",
                        isPublished
                          ? "bg-[#eafbe7] text-[#2f6846]"
                          : "bg-[#e0f2fe] text-[#006096]",
                      )}
                    >
                      {isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      <ConfirmDialog
        open={restoreConfirmOpen}
        onOpenChange={setRestoreConfirmOpen}
        title={t("Confirmation")}
        description={t("Restoring this version will replace the current draft content of your entry. Are you sure you want to continue?")}
        confirmLabel="Restore"
        loading={restoreMut.isPending}
        onConfirm={() => restoreMut.mutate()}
      />
    </div>
  );
}
