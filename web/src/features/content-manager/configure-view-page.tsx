import { t } from "@/i18n";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronDown,
  Globe,
  GripVertical,
  LayoutGrid,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useUiStore } from "@/app/store";
import { Dialog, DialogContent, Input, useToast } from "@/components/ui";
import { Tooltip } from "@/components/ui/tooltip";
import { api, type ContentTypeSchema, type FieldDefinition } from "@/lib/api";
import { cn } from "@/lib/utils";

export type RelationOpenBehavior = "modal" | "page" | "tab";

export interface ContentManagerViewConfig {
  entryTitle: string;
  relationOpenBehavior: RelationOpenBehavior;
  displayedFields: string[];
  fieldLabels?: Record<string, string>;
}

export function extractViewConfig(schema: ContentTypeSchema): ContentManagerViewConfig {
  const raw = (schema.options?.contentManagerView ?? {}) as Partial<ContentManagerViewConfig>;
  const allFieldNames = schema.fields.map((f) => f.name);
  const firstTextField =
    schema.fields.find((f) => f.fieldType === "string" || f.fieldType === "uid")?.name ?? "id";

  const validDisplayed = Array.isArray(raw.displayedFields)
    ? raw.displayedFields.filter((n) => allFieldNames.includes(n))
    : null;

  return {
    entryTitle: raw.entryTitle || firstTextField,
    relationOpenBehavior: raw.relationOpenBehavior || "modal",
    // Keep the saved order, but append fields added to the schema since the
    // layout was saved so they are not silently hidden in the editor.
    displayedFields:
      validDisplayed && validDisplayed.length > 0
        ? [...validDisplayed, ...allFieldNames.filter((n) => !validDisplayed.includes(n))]
        : allFieldNames,
    fieldLabels: raw.fieldLabels ?? {},
  };
}

function isFullWidthLayoutField(field: FieldDefinition): boolean {
  return (
    field.fieldType === "dynamiczone" ||
    field.fieldType === "blocks" ||
    field.fieldType === "richtext" ||
    field.fieldType === "json" ||
    field.fieldType === "component"
  );
}

function SortableLayoutFieldBlock({
  field,
  customLabel,
  componentsByUid,
  onEditLabel,
  onRemove,
}: {
  field: FieldDefinition;
  customLabel?: string;
  componentsByUid: Map<string, ContentTypeSchema>;
  onEditLabel: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: field.name,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const fullWidth = isFullWidthLayoutField(field);
  const dzComponentUids = field.component?.components ?? [];

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9]",
        fullWidth ? "md:col-span-2" : "md:col-span-1",
      )}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            className="cursor-grab text-[#8e8ea9] hover:text-[#32324d]"
            aria-label={`Drag ${field.name}`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
          <span className="truncate text-[13px] font-semibold text-[#32324d]">
            {customLabel || field.name}
          </span>
          {customLabel && customLabel !== field.name && (
            <span className="font-mono text-[11px] text-[#8e8ea9]">({field.name})</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onEditLabel}
            aria-label={`Edit ${field.name} label`}
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[#666687] hover:bg-[#eaeaef] hover:text-[#32324d] cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Hide ${field.name} from view`}
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[#666687] hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Dynamic Zone Component Tiles Preview (matches Screenshots 11 & 12) */}
      {field.fieldType === "dynamiczone" && dzComponentUids.length > 0 && (
        <div className="border-t border-[#eaeaef] px-3.5 py-3">
          <div className="flex flex-wrap gap-2.5">
            {dzComponentUids.map((compUid) => {
              const comp = componentsByUid.get(compUid);
              return (
                <div
                  key={compUid}
                  className="flex h-[74px] w-[124px] flex-col items-center justify-center gap-1.5 rounded-[4px] border border-[#dcdce4] bg-white px-2 text-center"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#dcdce4]/80 text-[#4a4a6a]">
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </div>
                  <span className="max-w-full truncate text-[11px] font-semibold text-[#666687]">
                    {comp?.displayName ?? compUid}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function ConfigureViewPage() {
  const { uid } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const activeLocale = useUiStore((s) => s.activeLocale);
  const setActiveLocale = useUiStore((s) => s.setActiveLocale);
  const sensors = useSensors(useSensor(PointerSensor));

  const catalogQuery = useQuery({
    queryKey: ["schemas-catalog"],
    queryFn: api.listSchemas,
  });

  const localesQuery = useQuery({
    queryKey: ["locales"],
    queryFn: api.listLocales,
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

  const [entryTitle, setEntryTitle] = useState("id");
  const [relationOpenBehavior, setRelationOpenBehavior] = useState<RelationOpenBehavior>("modal");
  const [displayedFields, setDisplayedFields] = useState<string[]>([]);
  const [fieldLabels, setFieldLabels] = useState<Record<string, string>>({});
  const [initialJson, setInitialJson] = useState("");

  // Field label edit modal
  const [editingFieldName, setEditingFieldName] = useState<string | null>(null);
  const [editingLabelValue, setEditingLabelValue] = useState("");

  useEffect(() => {
    if (!schema) return;
    const cfg = extractViewConfig(schema);
    setEntryTitle(cfg.entryTitle);
    setRelationOpenBehavior(cfg.relationOpenBehavior);
    setDisplayedFields(cfg.displayedFields);
    setFieldLabels(cfg.fieldLabels ?? {});
    setInitialJson(JSON.stringify(cfg));
  }, [schema]);

  const currentConfig: ContentManagerViewConfig = useMemo(
    () => ({
      entryTitle,
      relationOpenBehavior,
      displayedFields,
      fieldLabels,
    }),
    [entryTitle, relationOpenBehavior, displayedFields, fieldLabels],
  );

  const isDirty = initialJson !== "" && JSON.stringify(currentConfig) !== initialJson;

  const saveMut = useMutation({
    mutationFn: async () => {
      if (!schema) throw new Error("Schema missing");
      const updatedSchema: ContentTypeSchema = {
        ...schema,
        options: {
          ...(schema.options ?? {}),
          contentManagerView: currentConfig,
        },
      };
      return api.updateSchema(schema.uid, updatedSchema);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schemas-catalog"] });
      setInitialJson(JSON.stringify(currentConfig));
      pushToast({ title: t("Saved view configuration"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Save failed"), description: e.message, tone: "error" }),
  });

  if (!schema) {
    return (
      <div className="space-y-4 py-4">
        <div className="h-8 w-64 animate-pulse rounded bg-[#eaeaef]" />
        <div className="h-80 animate-pulse rounded-[4px] border border-[#eaeaef] bg-white" />
      </div>
    );
  }

  const entryTitleCandidates = [
    "id",
    ...schema.fields
      .filter(
        (f) =>
          f.fieldType === "string" ||
          f.fieldType === "uid" ||
          f.fieldType === "email" ||
          f.fieldType === "integer",
      )
      .map((f) => f.name),
    "createdAt",
  ];
  const uniqueEntryTitleOptions = Array.from(new Set(entryTitleCandidates));

  const fieldsByName = new Map(schema.fields.map((f) => [f.name, f]));
  const orderedFieldDefs = displayedFields
    .map((name) => fieldsByName.get(name))
    .filter((f): f is FieldDefinition => Boolean(f));

  const hiddenFields = schema.fields.filter((f) => !displayedFields.includes(f.name));

  const handleDragEnd = (ev: DragEndEvent) => {
    const { active, over } = ev;
    if (!over || active.id === over.id) return;
    const oldIdx = displayedFields.indexOf(String(active.id));
    const newIdx = displayedFields.indexOf(String(over.id));
    if (oldIdx !== -1 && newIdx !== -1) {
      setDisplayedFields(arrayMove(displayedFields, oldIdx, newIdx));
    }
  };

  const configuredLocales = localesQuery.data ?? [
    { id: 1, code: "en", name: "English (en)", isDefault: true },
  ];

  const relationBehaviorLabels: Record<RelationOpenBehavior, string> = {
    modal: "Modal (default)",
    page: "Navigate to page",
    tab: "Open in new tab",
  };

  return (
    <div className="space-y-6">
      {/* Back Link */}
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#b7410e] transition-colors hover:text-[#9a350a] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2.2} />
        <span>{t("Back")}</span>
      </button>

      {/* Top Header + Locale Globe + Save Button */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[1.22] font-bold tracking-[-0.02em] text-[#32324d]">
            Configure the view — {schema.displayName}
          </h1>
          <p className="mt-1.5 text-[14px] text-[#666687]">
            {t("Customize how the edit view will look like.")}
          </p>
        </div>

        <div className="flex items-center gap-2 pt-1">
          {/* Locale Globe Square Button */}
          <DropdownMenu.Root>
            <Tooltip content={`Locale: ${activeLocale}`}>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label={t("Select locale")}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-colors hover:border-[#c0c0cf] hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
                >
                  <Globe className="h-4 w-4" />
                </button>
              </DropdownMenu.Trigger>
            </Tooltip>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                className="z-50 min-w-44 rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg"
              >
                {configuredLocales.map((loc) => (
                  <DropdownMenu.Item
                    key={loc.code}
                    onSelect={() => setActiveLocale(loc.code)}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-[4px] px-2.5 py-1.5 text-xs outline-none",
                      loc.code === activeLocale
                        ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                        : "text-[#32324d] hover:bg-[#f6f6f9]",
                    )}
                  >
                    <span>{loc.name}</span>
                    <span className="font-mono text-[11px]">{loc.code}</span>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          {/* Save Button (disabled gray when clean, solid #b7410e when dirty) */}
          <button
            type="button"
            disabled={!isDirty || saveMut.isPending}
            onClick={() => saveMut.mutate()}
            className={cn(
              "inline-flex h-9 items-center justify-center rounded-[4px] border px-4 text-xs font-semibold transition-colors",
              isDirty
                ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
            )}
          >
            {saveMut.isPending ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {/* Main White Card */}
      <div className="rounded-[4px] border border-[#eaeaef] bg-white p-7 shadow-[0_1px_4px_rgba(33,33,52,0.06)]">
        {/* Section 1: Settings */}
        <div>
          <h2 className="text-[16px] font-bold text-[#32324d]">{t("Settings")}</h2>

          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Entry title dropdown */}
            <div>
              <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                {t("Entry title")}
              </label>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    className="flex h-10 w-full items-center justify-between rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] transition-colors hover:border-[#c0c0cf] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none cursor-pointer"
                  >
                    <span>{entryTitle || "Choose here"}</span>
                    <ChevronDown className="h-4 w-4 text-[#666687]" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={4}
                    className="z-50 w-[var(--radix-dropdown-menu-trigger-width)] rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-lg"
                  >
                    <div className="px-3.5 py-2 text-[13px] text-[#8e8ea9]">{t("Choose here")}</div>
                    {uniqueEntryTitleOptions.map((opt) => (
                      <DropdownMenu.Item
                        key={opt}
                        onSelect={() => setEntryTitle(opt)}
                        className={cn(
                          "flex cursor-pointer items-center px-3.5 py-2 text-[13px] outline-none",
                          entryTitle === opt
                            ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                            : "text-[#32324d] hover:bg-[#f6f6f9]",
                        )}
                      >
                        {opt}
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
              <p className="mt-1.5 text-[12px] text-[#666687]">
                {t("Set the displayed field of your entry")}
              </p>
            </div>

            {/* Relation open behavior dropdown */}
            <div>
              <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                {t("Relation open behavior")}
              </label>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    className="flex h-10 w-full items-center justify-between rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] transition-colors hover:border-[#c0c0cf] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none cursor-pointer"
                  >
                    <span>{relationBehaviorLabels[relationOpenBehavior]}</span>
                    <ChevronDown className="h-4 w-4 text-[#666687]" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={4}
                    className="z-50 w-[var(--radix-dropdown-menu-trigger-width)] rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-lg"
                  >
                    <div className="px-3.5 py-2 text-[13px] text-[#8e8ea9]">{t("Choose here")}</div>
                    {(
                      [
                        { value: "modal", label: t("Modal (default)") },
                        { value: "page", label: t("Navigate to page") },
                        { value: "tab", label: t("Open in new tab") },
                      ] as const
                    ).map((opt) => (
                      <DropdownMenu.Item
                        key={opt.value}
                        onSelect={() => setRelationOpenBehavior(opt.value)}
                        className={cn(
                          "flex cursor-pointer items-center px-3.5 py-2 text-[13px] outline-none",
                          relationOpenBehavior === opt.value
                            ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                            : "text-[#32324d] hover:bg-[#f6f6f9]",
                        )}
                      >
                        {opt.label}
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
              <p className="mt-1.5 text-[12px] text-[#666687]">
                {t("Choose how relation entries open when clicked")}
              </p>
            </div>
          </div>
        </div>

        <div className="my-7 h-px bg-[#eaeaef]" />

        {/* Section 2: View -> Displayed Fields */}
        <div>
          <h2 className="text-[16px] font-bold text-[#32324d]">{t("View")}</h2>

          <div className="mt-4">
            <div className="text-[12px] font-bold text-[#32324d]">{t("Displayed Fields")}</div>
            <p className="mt-0.5 text-[12px] text-[#666687]">
              {t("Drag & drop the fields to build the layout")}
            </p>
          </div>

          {/* Dashed Layout Drop Container (matches Screenshots 11 & 12) */}
          <div className="mt-4 space-y-3 rounded-[4px] border border-dashed border-[#c0c0cf] bg-white p-4">
            {orderedFieldDefs.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#8e8ea9]">
                {t("No fields currently displayed. Click “+ Insert another field” below.")}
              </p>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={orderedFieldDefs.map((f) => f.name)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {orderedFieldDefs.map((field) => (
                      <SortableLayoutFieldBlock
                        key={field.name}
                        field={field}
                        customLabel={fieldLabels[field.name]}
                        componentsByUid={componentsByUid}
                        onEditLabel={() => {
                          setEditingFieldName(field.name);
                          setEditingLabelValue(fieldLabels[field.name] ?? field.name);
                        }}
                        onRemove={() =>
                          setDisplayedFields((prev) => prev.filter((n) => n !== field.name))
                        }
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}

            {/* Full-width "+ Insert another field" bar */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  disabled={hiddenFields.length === 0}
                  className={cn(
                    "flex h-9 w-full items-center justify-center gap-1.5 rounded-[4px] border text-xs font-semibold transition-colors",
                    hiddenFields.length > 0
                      ? "border-[#dcdce4] bg-white text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
                      : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
                  )}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("Insert another field")}</span>
                </button>
              </DropdownMenu.Trigger>
              {hiddenFields.length > 0 && (
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="center"
                    sideOffset={4}
                    className="z-50 w-64 rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg"
                  >
                    {hiddenFields.map((hf) => (
                      <DropdownMenu.Item
                        key={hf.name}
                        onSelect={() => setDisplayedFields((prev) => [...prev, hf.name])}
                        className="flex cursor-pointer items-center justify-between rounded-[4px] px-3 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                      >
                        <span className="font-medium">{hf.name}</span>
                        <span className="font-mono text-[10px] text-[#8e8ea9]">{hf.fieldType}</span>
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              )}
            </DropdownMenu.Root>
          </div>
        </div>
      </div>

      {/* Edit Field Display Label Modal */}
      <Dialog
        open={Boolean(editingFieldName)}
        onOpenChange={(o) => !o && setEditingFieldName(null)}
      >
        <DialogContent title={`Edit "${editingFieldName}" display label`}>
          <form
            className="space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!editingFieldName) return;
              setFieldLabels((prev) => ({
                ...prev,
                [editingFieldName]: editingLabelValue.trim() || editingFieldName,
              }));
              setEditingFieldName(null);
            }}
          >
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">{t("Label")}</label>
              <Input
                value={editingLabelValue}
                onChange={(e) => setEditingLabelValue(e.target.value)}
                placeholder={editingFieldName ?? ""}
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingFieldName(null)}
                className="inline-flex h-8 items-center rounded-[4px] border border-[#dcdce4] bg-white px-3 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                className="inline-flex h-8 items-center rounded-[4px] bg-[#b7410e] px-3.5 text-xs font-semibold text-white hover:bg-[#9a350a] cursor-pointer"
              >
                {t("Apply")}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
