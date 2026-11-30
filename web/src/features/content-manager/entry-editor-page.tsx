import { t } from "@/i18n";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Blocks,
  Check,
  Copy,
  Diff,
  ExternalLink,
  Eye,
  GitPullRequest,
  Globe,
  History,
  MoreHorizontal,
  RefreshCw,
  Rocket,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useUiStore } from "@/app/store";
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  Select,
  Switch,
  useToast,
} from "@/components/ui";
import { Tooltip } from "@/components/ui/tooltip";
import { useAuthStore } from "@/features/auth/auth-store";
import { BlocksEditor } from "@/features/content-manager/blocks-editor";
import { extractViewConfig } from "@/features/content-manager/configure-view-page";
import {
  ComponentFieldEditor,
  DynamicZoneEditor,
} from "@/features/content-manager/dynamic-zone-editor";
import { RelationPicker } from "@/features/content-manager/relation-picker";
import { MediaPicker } from "@/features/media/media-picker";
import {
  api,
  type ContentTypeSchema,
  type ContentVersionDto,
  type FieldDefinition,
} from "@/lib/api";
import { cn } from "@/lib/utils";

function isFieldVisible(field: FieldDefinition, values: Record<string, unknown>): boolean {
  const rule = field.validation?.conditions?.visible;
  if (!rule || !rule.field) return true;
  const current = values[rule.field];
  if (rule.eq !== undefined) return current === rule.eq;
  if (rule.ne !== undefined) return current !== rule.ne;
  return true;
}

function isFullWidthField(field: FieldDefinition): boolean {
  return (
    field.fieldType === "blocks" ||
    field.fieldType === "richtext" ||
    field.fieldType === "json" ||
    field.fieldType === "custom" ||
    field.fieldType === "component"
  );
}

function slugifyUid(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function resolveEntryHeading(
  isCreate: boolean,
  schema: ContentTypeSchema,
  values: Record<string, unknown>,
): string {
  if (isCreate) return "Create an entry";
  for (const key of ["title", "name", "headline", "subject", "label", "slug", "username", "email"]) {
    const val = values[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  for (const f of schema.fields) {
    if (f.fieldType === "string") {
      const val = values[f.name];
      if (typeof val === "string" && val.trim()) return val.trim();
    }
  }
  return schema.displayName;
}

function JsonFieldEditor({
  value,
  disabled,
  onChange,
}: {
  value: unknown;
  disabled?: boolean;
  onChange: (val: unknown) => void;
}) {
  const [text, setText] = useState(() =>
    value !== undefined && value !== null ? JSON.stringify(value, null, 2) : "{}",
  );
  const [parseError, setParseError] = useState<string | null>(null);

  useEffect(() => {
    setText(value !== undefined && value !== null ? JSON.stringify(value, null, 2) : "{}");
    setParseError(null);
  }, [value]);

  return (
    <div>
      <textarea
        rows={4}
        disabled={disabled}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          try {
            const parsed = JSON.parse(e.target.value);
            setParseError(null);
            onChange(parsed);
          } catch (err) {
            setParseError(err instanceof Error ? err.message: t("Invalid JSON"));
          }
        }}
        className="w-full rounded-[4px] border border-[#dcdce4] bg-[#212134] p-3 font-mono text-xs text-[#f6f6f9] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none disabled:opacity-70"
      />
      {parseError && <p className="mt-1 text-xs text-[#d02b20]">{parseError}</p>}
    </div>
  );
}

export function EntryEditorPage() {
  const { uid, documentId } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const activeLocale = useUiStore((s) => s.activeLocale);
  const setActiveLocale = useUiStore((s) => s.setActiveLocale);
  const authToken = useAuthStore((s) => s.token);

  const isCreate = documentId === "create";
  const isSingle = documentId === "single";

  const catalogQuery = useQuery({
    queryKey: ["schemas-catalog"],
    queryFn: api.listSchemas,
  });

  const schema = useMemo(
    () => catalogQuery.data?.contentTypes.find((s) => s.uid === uid),
    [catalogQuery.data, uid],
  );

  const componentsByUid = useMemo(() => {
    const map = new Map<string, ContentTypeSchema>();
    for (const c of catalogQuery.data?.components ?? []) {
      map.set(c.uid, c);
    }
    return map;
  }, [catalogQuery.data]);

  const contentTypesByUid = useMemo(() => {
    const map = new Map<string, ContentTypeSchema>();
    for (const ct of catalogQuery.data?.contentTypes ?? []) {
      map.set(ct.uid, ct);
    }
    return map;
  }, [catalogQuery.data]);

  const entryQuery = useQuery({
    queryKey: ["cm-entry", uid, documentId, activeLocale],
    queryFn: async () => {
      try {
        return isSingle
          ? await api.getSingleEntry(uid!, activeLocale)
          : await api.getEntry(uid!, documentId!, activeLocale);
      } catch {
        return null;
      }
    },
    enabled: Boolean(uid && !isCreate),
  });

  const resolvedDocId = isCreate
    ? null
    : (entryQuery.data?.documentId ?? (isSingle ? null : documentId ?? null));

  const versionsQuery = useQuery({
    queryKey: ["cm-versions", uid, resolvedDocId, activeLocale],
    queryFn: () => api.listEntryVersions(uid!, resolvedDocId!, activeLocale),
    enabled: Boolean(uid && resolvedDocId),
  });

  const localesQuery = useQuery({
    queryKey: ["locales"],
    queryFn: api.listLocales,
  });

  const docLocalesQuery = useQuery({
    queryKey: ["cm-doc-locales", uid, resolvedDocId],
    queryFn: () => api.listDocumentLocales(uid!, resolvedDocId!),
    enabled: Boolean(uid && resolvedDocId && schema?.i18nEnabled),
  });

  const workflowStagesQuery = useQuery({
    queryKey: ["workflow-stages"],
    queryFn: api.listWorkflowStages,
    enabled: Boolean(resolvedDocId),
  });

  const workflowEntryQuery = useQuery({
    queryKey: ["workflow-entry", resolvedDocId, activeLocale],
    queryFn: () => api.getWorkflowEntry(resolvedDocId!, activeLocale),
    enabled: Boolean(resolvedDocId),
  });

  const adminUsersQuery = useQuery({
    queryKey: ["admin-users"],
    queryFn: api.listAdminUsers,
    enabled: Boolean(resolvedDocId),
  });

  const releasesQuery = useQuery({
    queryKey: ["releases"],
    queryFn: api.listReleases,
    enabled: Boolean(resolvedDocId && schema?.draftAndPublish),
  });

  const [activeTab, setActiveTab] = useState<"draft" | "published">("draft");
  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [initialSnapshot, setInitialSnapshot] = useState<string>("{}");
  const [copiedId, setCopiedId] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTick, setPreviewTick] = useState(0);
  const [diffVersion, setDiffVersion] = useState<ContentVersionDto | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [releaseModalOpen, setReleaseModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [selectedReleaseId, setSelectedReleaseId] = useState("");
  const [fillSourceLocale, setFillSourceLocale] = useState("");

  useEffect(() => {
    setActiveTab("draft");
  }, [uid, documentId, activeLocale]);

  useEffect(() => {
    if (isCreate) {
      setFormValues({});
      setInitialSnapshot(JSON.stringify({}));
    } else if (entryQuery.data) {
      const next: Record<string, unknown> = {};
      for (const f of schema?.fields ?? []) {
        if (f.name in entryQuery.data) {
          next[f.name] = entryQuery.data[f.name];
        }
      }
      setFormValues(next);
      setInitialSnapshot(JSON.stringify(next));
    } else if (entryQuery.isSuccess && !entryQuery.data) {
      setFormValues({});
      setInitialSnapshot(JSON.stringify({}));
    }
  }, [isCreate, entryQuery.data, entryQuery.isSuccess, schema]);

  const isDirty = useMemo(
    () => JSON.stringify(formValues) !== initialSnapshot,
    [formValues, initialSnapshot],
  );

  // Latest published snapshot for PUBLISHED tab view
  const latestPublishedVersion = useMemo(
    () => (versionsQuery.data ?? []).find((v) => v.status === "published") ?? null,
    [versionsQuery.data],
  );

  // Subscribe to SSE `/api/preview/events` when Live Preview split pane is open
  useEffect(() => {
    if (!previewOpen || !authToken || !resolvedDocId) return;
    const es = new EventSource(api.getPreviewSseUrl(authToken));
    const onChanged = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as { uid?: string; documentId?: string };
        if (data.documentId === resolvedDocId) {
          setPreviewTick((t) => t + 1);
        }
      } catch {
        setPreviewTick((t) => t + 1);
      }
    };
    // EventSource cannot send Authorization headers and cannot be updated,
    // so a 401 reconnect needs a token refresh. A silent authenticated call
    // rotates the JWT through the normal request path and re-runs this effect.
    const onError = () => {
      void api.getMe().catch(() => undefined);
    };
    es.addEventListener("document.changed", onChanged);
    es.addEventListener("error", onError);
    return () => {
      es.removeEventListener("document.changed", onChanged);
      es.removeEventListener("error", onError);
      es.close();
    };
  }, [previewOpen, authToken, resolvedDocId]);

  useEffect(() => {
    if (!previewOpen || !uid || !resolvedDocId) return;
    let cancelled = false;
    api
      .resolvePreviewUrl(
        uid,
        resolvedDocId,
        activeLocale,
        schema?.draftAndPublish ? "draft" : "published",
      )
      .then((resolved) => {
        if (cancelled) return;
        const finalUrl =
          resolved.isBuiltin && authToken
            ? `${resolved.url}&token=${encodeURIComponent(authToken)}`
            : resolved.url;
        setPreviewUrl(finalUrl);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [previewOpen, uid, resolvedDocId, activeLocale, authToken, schema?.draftAndPublish]);

  const setField = (name: string, val: unknown) => {
    setFormValues((prev) => ({ ...prev, [name]: val }));
  };

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["cm-entries"] });
    queryClient.invalidateQueries({ queryKey: ["cm-entry"] });
    queryClient.invalidateQueries({ queryKey: ["cm-versions"] });
    queryClient.invalidateQueries({ queryKey: ["cm-doc-locales"] });
    queryClient.invalidateQueries({ queryKey: ["home-recent-entries"] });
    queryClient.invalidateQueries({ queryKey: ["system-overview"] });
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!uid || !schema) throw new Error("Schema missing");
      if (isSingle) {
        return api.upsertSingleEntry(uid, formValues, activeLocale);
      }
      if (isCreate) {
        return api.createEntry(uid, formValues, activeLocale);
      }
      return api.updateEntry(uid, documentId!, formValues, activeLocale);
    },
    onSuccess: (saved) => {
      invalidateAll();
      setInitialSnapshot(JSON.stringify(formValues));
      setPreviewTick((t) => t + 1);
      pushToast({ title: t("Saved"), tone: "success" });
      if (isCreate && saved.documentId) {
        navigate(
          `/content-manager/${encodeURIComponent(uid!)}/${encodeURIComponent(saved.documentId)}`,
          { replace: true },
        );
      }
    },
    onError: (e: Error) =>
      pushToast({ title: t("Save failed"), description: e.message, tone: "error" }),
  });

  // Save + Publish in a single step (works on Create or Dirty edits just like Strapi v5)
  const publishMut = useMutation({
    mutationFn: async () => {
      if (!uid || !schema) throw new Error("Schema missing");
      let targetDocId = resolvedDocId;
      if (isCreate) {
        const created = await api.createEntry(uid, formValues, activeLocale);
        targetDocId = created.documentId;
      } else if (isSingle) {
        const upserted = await api.upsertSingleEntry(uid, formValues, activeLocale);
        targetDocId = upserted.documentId;
      } else if (isDirty && documentId) {
        await api.updateEntry(uid, documentId, formValues, activeLocale);
      }
      if (!targetDocId) throw new Error("Document ID missing");
      const published = await api.publishEntry(uid, targetDocId, activeLocale);
      return { published, wasCreate: isCreate, targetDocId };
    },
    onSuccess: ({ wasCreate, targetDocId }) => {
      invalidateAll();
      setInitialSnapshot(JSON.stringify(formValues));
      pushToast({ title: t("Published entry"), tone: "success" });
      if (wasCreate && targetDocId) {
        navigate(
          `/content-manager/${encodeURIComponent(uid!)}/${encodeURIComponent(targetDocId)}`,
          { replace: true },
        );
      }
    },
    onError: (e: Error) =>
      pushToast({ title: t("Publish failed"), description: e.message, tone: "error" }),
  });

  const unpublishMut = useMutation({
    mutationFn: () => api.unpublishEntry(uid!, resolvedDocId!, activeLocale),
    onSuccess: () => {
      invalidateAll();
      setActiveTab("draft");
      pushToast({ title: t("Unpublished entry"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Unpublish failed"), description: e.message, tone: "error" }),
  });

  const deleteMut = useMutation({
    mutationFn: () => api.deleteEntry(uid!, resolvedDocId!),
    onSuccess: () => {
      invalidateAll();
      pushToast({ title: t("Entry deleted"), tone: "success" });
      navigate(`/content-manager/${encodeURIComponent(uid!)}`);
    },
    onError: (e: Error) =>
      pushToast({ title: t("Delete failed"), description: e.message, tone: "error" }),
  });

  const restoreMut = useMutation({
    mutationFn: (versionId: string) =>
      api.restoreEntryVersion(uid!, resolvedDocId!, versionId),
    onSuccess: () => {
      invalidateAll();
      setDiffVersion(null);
      setHistoryOpen(false);
      setPreviewTick((t) => t + 1);
      pushToast({ title: t("Snapshot restored to draft"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Restore failed"), description: e.message, tone: "error" }),
  });

  const fillLocaleMut = useMutation({
    mutationFn: (sourceLocale: string) =>
      api.fillFromLocale(uid!, resolvedDocId!, sourceLocale, activeLocale),
    onSuccess: () => {
      invalidateAll();
      pushToast({ title: `Filled '${activeLocale}' from ${fillSourceLocale}`, tone: "success" });
      setFillSourceLocale("");
    },
    onError: (e: Error) =>
      pushToast({ title: t("Fill locale failed"), description: e.message, tone: "error" }),
  });

  const workflowMut = useMutation({
    mutationFn: (payload: { stageId: string; assigneeId: string | null }) =>
      api.updateWorkflowEntry(resolvedDocId!, {
        locale: activeLocale,
        stageId: payload.stageId,
        assigneeId: payload.assigneeId,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflow-entry"] });
      pushToast({ title: t("Updated review workflow"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Workflow restricted"), description: e.message, tone: "error" }),
  });

  const addToReleaseMut = useMutation({
    mutationFn: (releaseId: string) =>
      api.addReleaseEntry(releaseId, {
        contentTypeUid: uid!,
        documentId: resolvedDocId!,
        locale: activeLocale,
        action: "publish",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["releases"] });
      setSelectedReleaseId("");
      setReleaseModalOpen(false);
      pushToast({ title: t("Added entry to release"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Release error"), description: e.message, tone: "error" }),
  });

  const handleTogglePreview = async () => {
    if (!uid || !resolvedDocId) return;
    if (previewOpen) {
      setPreviewOpen(false);
      return;
    }
    try {
      const resolved = await api.resolvePreviewUrl(
        uid,
        resolvedDocId,
        activeLocale,
        schema?.draftAndPublish ? "draft" : "published",
      );
      const finalUrl =
        resolved.isBuiltin && authToken
          ? `${resolved.url}&token=${encodeURIComponent(authToken)}`
          : resolved.url;
      if (resolved.openMode === "tab" && !resolved.isBuiltin) {
        window.open(finalUrl, "_blank", "noopener,noreferrer");
      } else {
        setPreviewUrl(finalUrl);
        setPreviewOpen(true);
      }
    } catch (e) {
      pushToast({
        title: t("Preview unavailable"),
        description: e instanceof Error ? e.message: t("Save document first"),
        tone: "error",
      });
    }
  };

  if (!schema) {
    return (
      <div className="space-y-4 py-4">
        <div className="h-8 w-52 animate-pulse rounded bg-[#eaeaef]" />
        <div className="h-80 animate-pulse rounded-[4px] border border-[#eaeaef] bg-white" />
      </div>
    );
  }

  const pubState = isCreate
    ? "draft"
    : (entryQuery.data?.publicationState ??
      (entryQuery.data?.publishedAt ? "published" : "draft"));
  const hasPublishedVersion =
    !isCreate && (pubState === "published" || pubState === "modified" || Boolean(entryQuery.data?.publishedAt));

  // Respect saved Content Manager "Configure the view" layout order & entryTitle
  const viewConfig = extractViewConfig(schema);
  const orderedSchemaFields = [
    ...viewConfig.displayedFields
      .map((name) => schema.fields.find((f) => f.name === name))
      .filter((f): f is FieldDefinition => Boolean(f)),
  ];

  // Separate standard fields (inside the main white card) from dynamic zones (rendered below the card like Strapi v5)
  const visibleFields = orderedSchemaFields.filter((f) => isFieldVisible(f, formValues));
  const cardFields = visibleFields.filter((f) => f.fieldType !== "dynamiczone");
  const dynamicZoneFields = visibleFields.filter((f) => f.fieldType === "dynamiczone");

  const isViewingPublishedTab = schema.draftAndPublish && activeTab === "published";
  const displayedValues = isViewingPublishedTab
    ? (latestPublishedVersion?.data ?? formValues)
    : formValues;

  // Button enablement matching Strapi v5 UX:
  // - Save is active when dirty (or creating once user interacts, or if single-type has not been saved yet)
  const canSave = !isViewingPublishedTab && (isDirty || (isSingle && !entryQuery.data)) && !saveMut.isPending;
  // - Publish is active when:
  //   - editing an unpublished draft (`!isCreate && pubState === "draft"`), OR
  //   - editing a modified entry (`pubState === "modified"`), OR
  //   - form has unsaved edits (`isDirty`)
  const canPublish =
    schema.draftAndPublish &&
    !isViewingPublishedTab &&
    (isDirty || (!isCreate && pubState !== "published")) &&
    !publishMut.isPending;

  const configuredTitleVal =
    !isCreate && viewConfig.entryTitle && viewConfig.entryTitle !== "id"
      ? formValues[viewConfig.entryTitle]
      : undefined;
  const headingTitle =
    typeof configuredTitleVal === "string" && configuredTitleVal.trim()
      ? configuredTitleVal.trim()
      : resolveEntryHeading(isCreate, schema, formValues);
  const discardChanges = () => {
    try {
      setFormValues(JSON.parse(initialSnapshot) as Record<string, unknown>);
      pushToast({ title: t("Discarded unsaved changes"), tone: "default" });
    } catch {
      // ignore
    }
  };

  return (
    <div>
      {/* Back Link */}
      <button
        type="button"
        onClick={() =>
          isSingle ? navigate(-1) : navigate(`/content-manager/${encodeURIComponent(schema.uid)}`)
        }
        className="mb-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#b7410e] transition-colors hover:text-[#9a350a] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.2} />
        <span>{t("Back")}</span>
      </button>

      {/* Top Title + Top-Right "..." Menu */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-[28px] leading-[1.22] font-bold tracking-[-0.02em] text-[#32324d]">
            {headingTitle}
          </h1>

          {/* Status Pill Row */}
          {schema.draftAndPublish && (
            <div className="mt-2.5 flex items-center gap-2">
              {pubState === "published" ? (
                <span className="inline-flex items-center rounded-[4px] border border-[#c6f0c2] bg-[#eafbe7] px-2.5 py-1 text-xs font-semibold text-[#2f6846]">
                  {t("Published")}
                </span>
              ) : pubState === "modified" ? (
                <span className="inline-flex items-center rounded-[4px] border border-[#f5c0b8] bg-[#fdf4dc] px-2.5 py-1 text-xs font-semibold text-[#be5d01]">
                  {t("Modified")}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-[4px] border border-[#bae0ff] bg-[#eaf5ff] px-2.5 py-1 text-xs font-semibold text-[#0c75af]">
                  {t("Draft")}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Square "..." Utility Menu */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label={t("More model options")}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-colors hover:border-[#c0c0cf] hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-50 w-52 rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg"
            >
              <DropdownMenu.Item
                onSelect={() =>
                  navigate(`/content-manager/${encodeURIComponent(schema.uid)}/configurations/edit`)
                }
                className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
              >
                <Blocks className="h-3.5 w-3.5" />
                <span>{t("Configure the view")}</span>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() =>
                  navigate(`/content-type-builder?uid=${encodeURIComponent(schema.uid)}`)
                }
                className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
              >
                <Blocks className="h-3.5 w-3.5" />
                <span>{t("Edit the model")}</span>
              </DropdownMenu.Item>

              {resolvedDocId && (
                <DropdownMenu.Item
                  onSelect={() => setHistoryOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                >
                  <History className="h-3.5 w-3.5" />
                  <span>Content History ({versionsQuery.data?.length ?? 0})</span>
                </DropdownMenu.Item>
              )}

              {resolvedDocId && entryQuery.data && (
                <DropdownMenu.Item
                  onSelect={handleTogglePreview}
                  className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{previewOpen ? "Close Live Preview" : "Open Live Preview"}</span>
                </DropdownMenu.Item>
              )}

              {resolvedDocId && !isSingle && (
                <>
                  <div className="my-1 h-px bg-[#eaeaef]" />
                  <DropdownMenu.Item
                    onSelect={() => setDeleteConfirmOpen(true)}
                    className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs font-medium text-[#d02b20] outline-none hover:bg-[#fcecea]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t("Delete entry")}</span>
                  </DropdownMenu.Item>
                </>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {/* DRAFT / PUBLISHED Underline Tabs */}
      {schema.draftAndPublish ? (
        <div className="mt-5 mb-6 flex items-center gap-7 border-b border-[#eaeaef]">
          <button
            type="button"
            onClick={() => setActiveTab("draft")}
            className={cn(
              "relative pb-3 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors cursor-pointer",
              activeTab === "draft" ? "text-[#b7410e]" : "text-[#666687] hover:text-[#32324d]",
            )}
          >
            Draft
            {activeTab === "draft" && (
              <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
            )}
          </button>

          <Tooltip
            content={
              hasPublishedVersion
                ? "Inspect published version"
                : "Publish this entry first to view the live published version"
            }
          >
            <button
              type="button"
              disabled={!hasPublishedVersion}
              onClick={() => hasPublishedVersion && setActiveTab("published")}
              className={cn(
                "relative pb-3 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors",
                !hasPublishedVersion
                  ? "cursor-not-allowed text-[#a5a5ba]"
                  : activeTab === "published"
                    ? "cursor-pointer text-[#b7410e]"
                    : "cursor-pointer text-[#666687] hover:text-[#32324d]",
              )}
            >
              Published
              {activeTab === "published" && (
                <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
              )}
            </button>
          </Tooltip>
        </div>
      ) : (
        <div className="mt-6" />
      )}

      {/* Main Two-Column Grid: Left Form + Dynamic Zones | Right ENTRY Sidebar */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Form Column */}
        <div
          className={cn(
            "space-y-6",
            previewOpen ? "lg:col-span-5" : "lg:col-span-9",
          )}
        >
          {isViewingPublishedTab && (
            <div className="flex items-center justify-between rounded-[4px] border border-[#c6f0c2] bg-[#eafbe7] px-4 py-2.5 text-xs text-[#2f6846]">
              <span>
                {t("Viewing read-only")} <strong>{t("Published")}</strong> version. Switch to the{" "}
                <strong>{t("Draft")}</strong> {t("tab to edit fields.")}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab("draft")}
                className="font-semibold underline cursor-pointer"
              >
                {t("Edit draft")}
              </button>
            </div>
          )}

          {/* Main White Form Card */}
          <div className="rounded-[4px] border border-[#eaeaef] bg-white p-7 shadow-[0_1px_4px_rgba(33,33,52,0.06)]">
            {cardFields.length === 0 && dynamicZoneFields.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-[#32324d]">
                  {t("This content type has no fields yet.")}
                </p>
                <Link
                  to="/content-type-builder"
                  className="mt-2 inline-block text-xs font-semibold text-[#b7410e] hover:underline"
                >
                  Add fields in Content-Type Builder →
                </Link>
              </div>
            ) : cardFields.length === 0 ? (
              <p className="text-xs text-[#666687]">
                {t("Configure dynamic zone blocks below.")}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-x-6 gap-y-6 md:grid-cols-2">
                {cardFields.map((field) => (
                  <div
                    key={field.name}
                    className={cn(isFullWidthField(field) ? "md:col-span-2" : "md:col-span-1")}
                  >
                    <FieldRenderer
                      field={field}
                      label={viewConfig.fieldLabels?.[field.name]}
                      value={displayedValues[field.name]}
                      allValues={displayedValues}
                      locale={activeLocale}
                      disabled={isViewingPublishedTab}
                      componentsByUid={componentsByUid}
                      contentTypesByUid={contentTypesByUid}
                      onChange={(val) => setField(field.name, val)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Dynamic Zone Sections (rendered directly below the white card, centered pill CTA) */}
          {dynamicZoneFields.map((dzField) => (
            <div key={dzField.name} className="space-y-2">
              {Array.isArray(displayedValues[dzField.name]) &&
                (displayedValues[dzField.name] as unknown[]).length > 0 && (
                  <div className="text-xs font-bold text-[#32324d]">{dzField.name}</div>
                )}
              <DynamicZoneEditor
                fieldName={dzField.name}
                allowedUids={dzField.component?.components ?? []}
                componentsByUid={componentsByUid}
                value={displayedValues[dzField.name]}
                disabled={isViewingPublishedTab}
                onChange={(val) => setField(dzField.name, val)}
              />
            </div>
          ))}
        </div>

        {/* Optional Split Live Preview Pane */}
        {previewOpen && previewUrl && (
          <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.06)] lg:col-span-4">
            <div className="flex items-center justify-between border-b border-[#eaeaef] px-4 py-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#32324d]">
                <Eye className="h-3.5 w-3.5 text-[#b7410e]" />
                <span>{t("Live Preview")}</span>
              </div>
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#b7410e] hover:underline"
              >
                {t("Open")}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="h-[540px] bg-[#f6f6f9]">
              <iframe
                key={`${previewUrl}-${previewTick}`}
                src={previewUrl}
                title={t("Live Document Preview")}
                className="h-full w-full border-0"
              />
            </div>
          </div>
        )}

        {/* Right Sidebar Column */}
        <div className="space-y-4 lg:col-span-3">
          {/* Primary ENTRY Card (matches screenshot pixel-for-pixel) */}
          <div className="rounded-[4px] border border-[#eaeaef] bg-white p-5 shadow-[0_1px_4px_rgba(33,33,52,0.06)]">
            <h2 className="mb-3.5 text-[11px] font-bold tracking-[0.06em] text-[#666687] uppercase">
              {t("Entry")}
            </h2>

            <div className="space-y-2.5">
              {/* Row 1: Publish Button + "..." More Actions Square Button */}
              {schema.draftAndPublish && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canPublish}
                    onClick={() => publishMut.mutate()}
                    className={cn(
                      "flex h-9 flex-1 items-center justify-center rounded-[4px] border px-3 text-xs font-semibold transition-colors",
                      canPublish
                        ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                        : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
                    )}
                  >
                    {publishMut.isPending ? "Publishing..." : "Publish"}
                  </button>

                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button
                        type="button"
                        aria-label={t("More entry actions")}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:border-[#c0c0cf] hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="end"
                        sideOffset={6}
                        className="z-50 w-52 rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg"
                      >
                        {hasPublishedVersion && (
                          <DropdownMenu.Item
                            onSelect={() => unpublishMut.mutate()}
                            className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                          >
                            <XCircle className="h-3.5 w-3.5 text-[#be5d01]" />
                            <span>{t("Unpublish")}</span>
                          </DropdownMenu.Item>
                        )}

                        {isDirty && (
                          <DropdownMenu.Item
                            onSelect={discardChanges}
                            className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>{t("Discard changes")}</span>
                          </DropdownMenu.Item>
                        )}

                        {resolvedDocId && (
                          <>
                            <DropdownMenu.Item
                              onSelect={() => setReleaseModalOpen(true)}
                              className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                            >
                              <Rocket className="h-3.5 w-3.5" />
                              <span>{t("Add to release")}</span>
                            </DropdownMenu.Item>

                            <DropdownMenu.Item
                              onSelect={() =>
                                navigate(
                                  `/content-manager/${encodeURIComponent(uid ?? "")}/${encodeURIComponent(resolvedDocId)}/history`,
                                )
                              }
                              className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                            >
                              <History className="h-3.5 w-3.5" />
                              <span>Content History ({versionsQuery.data?.length ?? 0})</span>
                            </DropdownMenu.Item>

                            <DropdownMenu.Item
                              onSelect={() => {
                                navigator.clipboard.writeText(resolvedDocId);
                                setCopiedId(true);
                                setTimeout(() => setCopiedId(false), 1500);
                                pushToast({ title: t("Copied Document ID"), tone: "default" });
                              }}
                              className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                            >
                              {copiedId ? (
                                <Check className="h-3.5 w-3.5 text-[#2f6846]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>{t("Copy Document ID")}</span>
                            </DropdownMenu.Item>
                          </>
                        )}

                        {!isCreate && !resolvedDocId && !isDirty && (
                          <div className="px-2.5 py-1.5 text-xs text-[#8e8ea9]">
                            {t("No additional actions")}
                          </div>
                        )}
                        {isCreate && !isDirty && (
                          <div className="px-2.5 py-1.5 text-xs text-[#8e8ea9]">
                            {t("Save entry for more options")}
                          </div>
                        )}
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </div>
              )}

              {/* Row 2: Full-Width Save Button */}
              <button
                type="button"
                disabled={!canSave}
                onClick={() => saveMut.mutate()}
                className={cn(
                  "flex h-9 w-full items-center justify-center rounded-[4px] border px-3 text-xs font-semibold transition-colors",
                  canSave
                    ? schema.draftAndPublish
                      ? "border-[#f4cab6] bg-[#fdf2ed] text-[#b7410e] hover:bg-[#fbe5da] cursor-pointer"
                      : "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                    : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
                )}
              >
                {saveMut.isPending ? "Saving..." : "Save"}
              </button>
            </div>
          </div>

          {/* Internationalization Card (shown when i18n is enabled on this schema) */}
          {schema.i18nEnabled && (localesQuery.data?.length ?? 0) > 0 && (
            <div className="rounded-[4px] border border-[#eaeaef] bg-white p-5 shadow-[0_1px_4px_rgba(33,33,52,0.06)]">
              <div className="mb-3 flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-[#8e8ea9]" />
                <h2 className="text-[11px] font-bold tracking-[0.06em] text-[#666687] uppercase">
                  {t("Internationalization")}
                </h2>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#666687]">
                    {t("Locales")}
                  </label>
                  <Select
                    value={activeLocale}
                    onValueChange={setActiveLocale}
                    options={(localesQuery.data ?? []).map((loc) => ({
                      value: loc.code,
                      label: `${loc.name}`,
                    }))}
                  />
                </div>

                {resolvedDocId &&
                  (docLocalesQuery.data ?? []).some((d) => d.locale !== activeLocale) && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <div className="flex-1">
                        <Select
                          value={fillSourceLocale}
                          onValueChange={setFillSourceLocale}
                          options={[
                            { value: "", label: t("Fill from another locale...") },
                            ...(docLocalesQuery.data ?? [])
                              .filter((d) => d.locale !== activeLocale)
                              .map((d) => ({ value: d.locale, label: `Copy from ${d.locale}` })),
                          ]}
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={!fillSourceLocale || fillLocaleMut.isPending}
                        onClick={() => fillLocaleMut.mutate(fillSourceLocale)}
                      >
                        {t("Fill")}
                      </Button>
                    </div>
                  )}
              </div>
            </div>
          )}

          {/* Review Workflow Card (shown on saved entries when workflow stages exist) */}
          {resolvedDocId && (workflowStagesQuery.data?.length ?? 0) > 0 && (
            <div className="rounded-[4px] border border-[#eaeaef] bg-white p-5 shadow-[0_1px_4px_rgba(33,33,52,0.06)]">
              <div className="mb-3 flex items-center gap-1.5">
                <GitPullRequest className="h-3.5 w-3.5 text-[#8e8ea9]" />
                <h2 className="text-[11px] font-bold tracking-[0.06em] text-[#666687] uppercase">
                  {t("Review workflow")}
                </h2>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#666687]">
                    {t("Stage")}
                  </label>
                  <Select
                    value={workflowEntryQuery.data?.stageId ?? ""}
                    onValueChange={(stageId) =>
                      workflowMut.mutate({
                        stageId,
                        assigneeId: workflowEntryQuery.data?.assigneeId ?? null,
                      })
                    }
                    options={(workflowStagesQuery.data ?? []).map((s) => ({
                      value: s.id,
                      label: s.requireForPublish ? `${s.name} (Publish Gate)` : s.name,
                    }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#666687]">
                    {t("Assignee")}
                  </label>
                  <Select
                    value={workflowEntryQuery.data?.assigneeId ?? "__none__"}
                    onValueChange={(val) => {
                      const stageId =
                        workflowEntryQuery.data?.stageId ??
                        workflowStagesQuery.data?.[0]?.id;
                      if (!stageId) return;
                      workflowMut.mutate({
                        stageId,
                        assigneeId: val === "__none__" ? null : val,
                      });
                    }}
                    options={[
                      { value: "__none__", label: t("Unassigned") },
                      ...(adminUsersQuery.data ?? []).map((u) => ({
                        value: u.id,
                        label: `${u.firstname || u.email} (${u.email})`,
                      })),
                    ]}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add to Release Dialog */}
      <Dialog open={releaseModalOpen} onOpenChange={setReleaseModalOpen}>
        <DialogContent title={t("Add entry to a release")}>
          <div className="space-y-3 text-xs">
            {(releasesQuery.data ?? []).filter((r) => r.status !== "done").length === 0 ? (
              <p className="text-[#666687]">
                No pending releases available.{" "}
                <Link to="/settings/releases" className="font-semibold text-[#b7410e] underline">
                  {t("Create a release")}
                </Link>
              </p>
            ) : (
              <>
                <Select
                  value={selectedReleaseId}
                  onValueChange={setSelectedReleaseId}
                  options={[
                    { value: "", label: t("Select pending release...") },
                    ...(releasesQuery.data ?? [])
                      .filter((r) => r.status !== "done")
                      .map((r) => ({ value: r.id, label: r.name })),
                  ]}
                />
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setReleaseModalOpen(false)}
                  >
                    {t("Cancel")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!selectedReleaseId || addToReleaseMut.isPending}
                    onClick={() => addToReleaseMut.mutate(selectedReleaseId)}
                    className="border-[#b7410e] bg-[#b7410e] hover:bg-[#9a350a]"
                  >
                    {t("Add to release")}
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Content History Dialog */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent title={`Content History (${versionsQuery.data?.length ?? 0})`} className="max-w-lg">
          <div className="max-h-80 divide-y divide-[#eaeaef] overflow-y-auto rounded-[4px] border border-[#eaeaef] text-xs">
            {(versionsQuery.data ?? []).length === 0 ? (
              <p className="p-6 text-center text-[#666687]">{t("No snapshots recorded yet.")}</p>
            ) : (
              (versionsQuery.data ?? []).map((ver) => (
                <div
                  key={ver.id}
                  className="flex items-center justify-between gap-2 px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#32324d]">v{ver.version}</span>
                      <Badge tone={ver.status === "published" ? "emerald" : "neutral"}>
                        {ver.status}
                      </Badge>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#666687]">
                      {new Date(ver.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      title={t("Inspect diff against current form")}
                      onClick={() => {
                        setHistoryOpen(false);
                        setDiffVersion(ver);
                      }}
                    >
                      <Diff className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      title={t("Restore this snapshot")}
                      disabled={restoreMut.isPending}
                      onClick={() => restoreMut.mutate(ver.id)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Entry Confirmation Popup */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={t("Delete 1 item?")}
        description={t("Are you sure you want to delete this entry?")}
        loading={deleteMut.isPending}
        onConfirm={async () => {
          await deleteMut.mutateAsync();
          setDeleteConfirmOpen(false);
        }}
      />

      {/* Snapshot Diff Dialog */}
      <Dialog open={Boolean(diffVersion)} onOpenChange={(o) => !o && setDiffVersion(null)}>
        <DialogContent
          title={diffVersion ? `Snapshot Diff · v${diffVersion.version} vs Current` : "Diff"}
          className="max-w-2xl"
        >
          {diffVersion && (
            <div className="space-y-3 text-xs">
              <div className="max-h-96 divide-y divide-[#eaeaef] overflow-y-auto rounded-[4px] border border-[#eaeaef]">
                {schema.fields
                  .filter((f) => f.fieldType !== "relation" && f.fieldType !== "media")
                  .map((f) => {
                    const snapStr = JSON.stringify(diffVersion.data?.[f.name] ?? null);
                    const curStr = JSON.stringify(formValues[f.name] ?? null);
                    const changed = snapStr !== curStr;
                    return (
                      <div key={f.name} className="space-y-1 p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-[#32324d]">{f.name}</span>
                          <Badge tone={changed ? "amber" : "neutral"}>
                            {changed ? "changed" : "unchanged"}
                          </Badge>
                        </div>
                        {changed && (
                          <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                            <div className="rounded border border-amber-200 bg-amber-50 p-2 text-amber-950 break-all">
                              <div className="mb-0.5 text-[10px] font-semibold uppercase text-amber-700">
                                Snapshot v{diffVersion.version}
                              </div>
                              {snapStr}
                            </div>
                            <div className="rounded border border-emerald-200 bg-emerald-50 p-2 text-emerald-950 break-all">
                              <div className="mb-0.5 text-[10px] font-semibold uppercase text-emerald-700">
                                {t("Current Editor")}
                              </div>
                              {curStr}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="secondary" onClick={() => setDiffVersion(null)}>
                  {t("Close")}
                </Button>
                <Button
                  size="sm"
                  disabled={restoreMut.isPending}
                  onClick={() => restoreMut.mutate(diffVersion.id)}
                  className="border-[#b7410e] bg-[#b7410e] hover:bg-[#9a350a]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore v{diffVersion.version}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function buildHelperHint(field: FieldDefinition): string | null {
  const parts: string[] = [];
  if (field.validation?.maxLength !== undefined) {
    parts.push(`max. ${field.validation.maxLength} characters`);
  }
  if (field.validation?.minLength !== undefined) {
    parts.push(`min. ${field.validation.minLength} characters`);
  }
  if (field.validation?.max !== undefined) {
    parts.push(`max. ${field.validation.max}`);
  }
  if (field.validation?.min !== undefined) {
    parts.push(`min. ${field.validation.min}`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

const INPUT_BASE_CLASS =
  "h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none disabled:cursor-default disabled:bg-[#f6f6f9] disabled:opacity-75";

function FieldRenderer({
  field,
  label,
  value,
  allValues,
  locale,
  disabled,
  componentsByUid,
  contentTypesByUid,
  onChange,
}: {
  field: FieldDefinition;
  label?: string;
  value: unknown;
  allValues: Record<string, unknown>;
  locale: string;
  disabled?: boolean;
  componentsByUid: Map<string, ContentTypeSchema>;
  contentTypesByUid: Map<string, ContentTypeSchema>;
  onChange: (val: unknown) => void;
}) {
  const helperHint = buildHelperHint(field);

  const labelEl = (
    <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
      {label ?? field.name}
      {field.required && <span className="ml-0.5 text-[#d02b20]">*</span>}
    </label>
  );

  switch (field.fieldType) {
    case "media":
      return (
        <MediaPicker
          label={field.name}
          required={field.required}
          multiple={Boolean(field.validation?.multiple)}
          value={value}
          disabled={disabled}
          onChange={onChange}
        />
      );

    case "boolean":
      return (
        <div>
          {labelEl}
          <div className="flex h-10 items-center justify-between rounded-[4px] border border-[#dcdce4] bg-white px-3.5">
            <span className="text-[13px] text-[#666687]">{value ? "True" : "False"}</span>
            <Switch checked={Boolean(value)} onCheckedChange={onChange} disabled={disabled} />
          </div>
        </div>
      );

    case "text":
    case "richtext":
      return (
        <div>
          {labelEl}
          <textarea
            rows={field.fieldType === "richtext" ? 6 : 4}
            disabled={disabled}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            maxLength={field.validation?.maxLength}
            className="w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-[#32324d] placeholder:text-[#8e8ea9] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none disabled:cursor-default disabled:bg-[#f6f6f9] disabled:opacity-75"
          />
          {helperHint && <p className="mt-1.5 text-[12px] text-[#666687]">{helperHint}</p>}
        </div>
      );

    case "blocks":
      return (
        <div>
          {labelEl}
          <BlocksEditor value={value} onChange={onChange} disabled={disabled} />
        </div>
      );

    case "enumeration":
      return (
        <div>
          {labelEl}
          <Select
            value={typeof value === "string" ? value : ""}
            onValueChange={onChange}
            disabled={disabled}
            placeholder={t("Choose here")}
            className="h-10 rounded-[4px] border-[#dcdce4] px-3.5 text-[13px]"
            options={(field.validation?.enumValues ?? []).map((ev) => ({
              value: ev,
              label: ev,
            }))}
          />
        </div>
      );

    case "uid": {
      const regenerateSlug = () => {
        if (disabled) return;
        const targetKey = field.validation?.targetField;
        const rawSource =
          (targetKey ? allValues[targetKey] : undefined) ??
          allValues.title ??
          allValues.name ??
          value;
        if (typeof rawSource === "string" && rawSource.trim()) {
          onChange(slugifyUid(rawSource));
        }
      };

      return (
        <div>
          {labelEl}
          <div className="relative flex items-center">
            <input
              type="text"
              disabled={disabled}
              value={typeof value === "string" ? value : ""}
              onChange={(e) => onChange(e.target.value)}
              className={cn(INPUT_BASE_CLASS, "pr-9")}
            />
            {!disabled && (
              <Tooltip content={t("Regenerate UID")}>
                <button
                  type="button"
                  onClick={regenerateSlug}
                  aria-label={t("Regenerate slug")}
                  className="absolute right-2.5 inline-flex h-6 w-6 items-center justify-center rounded text-[#8e8ea9] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
            )}
          </div>
          {helperHint && <p className="mt-1.5 text-[12px] text-[#666687]">{helperHint}</p>}
        </div>
      );
    }

    case "integer":
    case "biginteger":
    case "float":
    case "decimal":
      return (
        <div>
          {labelEl}
          <input
            type="number"
            disabled={disabled}
            step={field.fieldType === "float" || field.fieldType === "decimal" ? "any" : "1"}
            value={value === undefined || value === null ? "" : String(value)}
            onChange={(e) => {
              const raw = e.target.value;
              onChange(raw === "" ? null : Number(raw));
            }}
            className={INPUT_BASE_CLASS}
          />
          {helperHint && <p className="mt-1.5 text-[12px] text-[#666687]">{helperHint}</p>}
        </div>
      );

    case "date":
    case "datetime":
    case "time":
      return (
        <div>
          {labelEl}
          <input
            type={
              field.fieldType === "date"
                ? "date"
                : field.fieldType === "time"
                  ? "time"
                  : "datetime-local"
            }
            disabled={disabled}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            className={INPUT_BASE_CLASS}
          />
        </div>
      );

    case "json":
    case "custom":
      return (
        <div>
          {labelEl}
          <JsonFieldEditor value={value} disabled={disabled} onChange={onChange} />
        </div>
      );

    case "component":
      return (
        <div>
          {labelEl}
          <ComponentFieldEditor
            componentSchema={
              field.component?.componentUid
                ? componentsByUid.get(field.component.componentUid)
                : undefined
            }
            repeatable={Boolean(field.component?.repeatable)}
            value={value}
            disabled={disabled}
            onChange={onChange}
          />
        </div>
      );

    case "relation":
      return (
        <div>
          {labelEl}
          {field.relation?.targetUid ? (
            <RelationPicker
              targetUid={field.relation.targetUid}
              targetSchema={contentTypesByUid.get(field.relation.targetUid)}
              relationKind={field.relation.relationType}
              locale={locale}
              value={value}
              disabled={disabled}
              onChange={onChange}
            />
          ) : (
            <p className="text-xs text-[#666687]">{t("Polymorphic relation configured.")}</p>
          )}
        </div>
      );

    default:
      return (
        <div>
          {labelEl}
          <input
            type={
              field.fieldType === "password"
                ? "password"
                : field.fieldType === "email"
                  ? "email"
                  : "text"
            }
            disabled={disabled}
            maxLength={field.validation?.maxLength}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            className={INPUT_BASE_CLASS}
          />
          {helperHint && <p className="mt-1.5 text-[12px] text-[#666687]">{helperHint}</p>}
        </div>
      );
  }
}
