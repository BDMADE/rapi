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
import { GripVertical, Layers, Plus, Trash2 } from "lucide-react";
import { useRef } from "react";
import { Badge, Select, Switch } from "@/components/ui";
import type { ContentTypeSchema, FieldDefinition } from "@/lib/api";

function makeKey() {
  return Math.random().toString(36).slice(2, 10);
}

/** Keeps stable React keys per array index across edits without leaking internal keys into saved JSON. */
function useStableBlockKeys(length: number) {
  const keysRef = useRef<string[]>([]);
  while (keysRef.current.length < length) {
    keysRef.current.push(makeKey());
  }
  if (keysRef.current.length > length) {
    keysRef.current.length = length;
  }
  return keysRef;
}

function SortableBlockItem({
  sortId,
  item,
  schema,
  disabled,
  onUpdate,
  onRemove,
}: {
  sortId: string;
  item: Record<string, unknown>;
  schema: ContentTypeSchema | undefined;
  disabled?: boolean;
  onUpdate: (next: Record<string, unknown>) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: sortId,
    disabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="space-y-3 rounded-[4px] border border-[#eaeaef] bg-white p-4 shadow-[0_1px_4px_rgba(33,33,52,0.06)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#f0f0f5] pb-2.5">
        <div className="flex items-center gap-2">
          {!disabled && (
            <button
              type="button"
              className="cursor-grab text-[#8e8ea9] hover:text-[#32324d]"
              {...attributes}
              {...listeners}
            >
              <GripVertical className="h-4 w-4" />
            </button>
          )}
          <span className="text-xs font-bold text-[#32324d]">
            {schema?.displayName ??
              (typeof item.__component === "string" ? item.__component : "Component")}
          </span>
          {typeof item.__component === "string" && (
            <Badge tone="mono">{item.__component}</Badge>
          )}
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={t("Remove component block")}
            className="rounded p-1 text-[#8e8ea9] hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {schema && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {schema.fields.map((f) => (
            <ComponentScalarInput
              key={f.name}
              field={f}
              value={item[f.name]}
              disabled={disabled}
              onChange={(val) => onUpdate({ ...item, [f.name]: val })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ComponentScalarInput({
  field,
  value,
  disabled,
  onChange,
}: {
  field: FieldDefinition;
  value: unknown;
  disabled?: boolean;
  onChange: (val: unknown) => void;
}) {
  if (field.fieldType === "boolean") {
    return (
      <label className="flex items-center justify-between rounded-[4px] border border-[#dcdce4] bg-white px-3 py-2 text-xs">
        <span className="font-semibold text-[#32324d]">{field.name}</span>
        <Switch checked={Boolean(value)} onCheckedChange={onChange} disabled={disabled} />
      </label>
    );
  }
  if (field.fieldType === "enumeration") {
    return (
      <div>
        <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">{field.name}</label>
        <Select
          value={typeof value === "string" ? value : ""}
          onValueChange={onChange}
          disabled={disabled}
          options={(field.validation?.enumValues ?? []).map((ev) => ({ value: ev, label: ev }))}
        />
      </div>
    );
  }
  const isNumber =
    field.fieldType === "integer" ||
    field.fieldType === "biginteger" ||
    field.fieldType === "float" ||
    field.fieldType === "decimal";

  return (
    <div>
      <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
        {field.name}
        {field.required && <span className="text-[#d02b20]"> *</span>}
      </label>
      <input
        type={isNumber ? "number" : "text"}
        disabled={disabled}
        value={value === undefined || value === null ? "" : String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          onChange(isNumber ? (raw === "" ? null : Number(raw)) : raw);
        }}
        className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none disabled:bg-[#f6f6f9]"
      />
    </div>
  );
}

export function DynamicZoneEditor({
  fieldName,
  allowedUids,
  componentsByUid,
  value,
  disabled,
  onChange,
}: {
  fieldName?: string;
  allowedUids: string[];
  componentsByUid: Map<string, ContentTypeSchema>;
  value: unknown;
  disabled?: boolean;
  onChange: (blocks: Record<string, unknown>[]) => void;
}) {
  const sensors = useSensors(useSensor(PointerSensor));
  const items: Record<string, unknown>[] = Array.isArray(value)
    ? value.map((v) => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {}))
    : [];
  const keysRef = useStableBlockKeys(items.length);

  const handleDragEnd = (event: DragEndEvent) => {
    if (disabled) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = keysRef.current.indexOf(String(active.id));
    const newIndex = keysRef.current.indexOf(String(over.id));
    if (oldIndex !== -1 && newIndex !== -1) {
      keysRef.current = arrayMove(keysRef.current, oldIndex, newIndex);
      onChange(arrayMove(items, oldIndex, newIndex));
    }
  };

  const addBlock = (compUid: string) => {
    if (disabled) return;
    keysRef.current.push(makeKey());
    onChange([...items, { __component: compUid }]);
  };

  const removeBlock = (idx: number) => {
    if (disabled) return;
    keysRef.current.splice(idx, 1);
    onChange(items.filter((_, i) => i !== idx));
  };

  const targetLabel = fieldName ?? "blocks";

  return (
    <div className="space-y-5">
      {items.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={keysRef.current} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {items.map((item, idx) => (
                <SortableBlockItem
                  key={keysRef.current[idx]}
                  sortId={keysRef.current[idx]}
                  item={item}
                  disabled={disabled}
                  schema={
                    typeof item.__component === "string"
                      ? componentsByUid.get(item.__component)
                      : undefined
                  }
                  onUpdate={(updated) => {
                    const copy = [...items];
                    copy[idx] = updated;
                    onChange(copy);
                  }}
                  onRemove={() => removeBlock(idx)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Centered Strapi pill button: "+ Add a component to <field>" */}
      {!disabled && (
        <div className="flex justify-center pt-1">
          {allowedUids.length === 1 ? (
            <button
              type="button"
              onClick={() => addBlock(allowedUids[0])}
              className="inline-flex h-11 items-center gap-2.5 rounded-full border border-[#dcdce4] bg-white px-5 text-xs font-semibold text-[#666687] shadow-[0_1px_4px_rgba(33,33,52,0.06)] transition-colors hover:border-[#c0c0cf] hover:bg-[#fafafd] hover:text-[#32324d] cursor-pointer"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#8e8ea9] text-white">
                <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
              </span>
              <span>Add a component to {targetLabel}</span>
            </button>
          ) : (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  className="inline-flex h-11 items-center gap-2.5 rounded-full border border-[#dcdce4] bg-white px-5 text-xs font-semibold text-[#666687] shadow-[0_1px_4px_rgba(33,33,52,0.06)] transition-colors hover:border-[#c0c0cf] hover:bg-[#fafafd] hover:text-[#32324d] cursor-pointer"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#8e8ea9] text-white">
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
                  </span>
                  <span>Add a component to {targetLabel}</span>
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="center"
                  sideOffset={8}
                  className="z-50 min-w-60 rounded-[4px] border border-[#eaeaef] bg-white p-2 shadow-lg"
                >
                  <div className="px-2 pb-1.5 text-[11px] font-bold tracking-[0.05em] text-[#666687] uppercase">
                    {t("Pick one component")}
                  </div>
                  {allowedUids.length === 0 ? (
                    <p className="px-2.5 py-3 text-xs text-[#8e8ea9]">
                      {t("No components assigned to this dynamic zone yet.")}
                    </p>
                  ) : (
                    allowedUids.map((uid) => {
                      const comp = componentsByUid.get(uid);
                      return (
                        <DropdownMenu.Item
                          key={uid}
                          onSelect={() => addBlock(uid)}
                          className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-xs font-medium text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                        >
                          <span className="flex h-6 w-6 items-center justify-center rounded bg-[#fdf2ed] text-[#b7410e]">
                            <Layers className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-semibold">
                              {comp?.displayName ?? uid}
                            </div>
                            <div className="truncate font-mono text-[10px] text-[#8e8ea9]">
                              {uid}
                            </div>
                          </div>
                        </DropdownMenu.Item>
                      );
                    })
                  )}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          )}
        </div>
      )}
    </div>
  );
}

export function ComponentFieldEditor({
  componentSchema,
  repeatable,
  value,
  disabled,
  onChange,
}: {
  componentSchema: ContentTypeSchema | undefined;
  repeatable: boolean;
  value: unknown;
  disabled?: boolean;
  onChange: (next: unknown) => void;
}) {
  const sensors = useSensors(useSensor(PointerSensor));
  const items: Record<string, unknown>[] = Array.isArray(value)
    ? value.map((v) => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {}))
    : [];
  const keysRef = useStableBlockKeys(items.length);

  if (!componentSchema) {
    return <p className="text-xs text-[#8e8ea9]">{t("Component schema unavailable.")}</p>;
  }

  if (!repeatable) {
    const obj = (typeof value === "object" && value !== null ? value : {}) as Record<
      string,
      unknown
    >;
    return (
      <div className="grid grid-cols-1 gap-3.5 rounded-[4px] border border-[#dcdce4] bg-[#fafafd] p-4 sm:grid-cols-2">
        {componentSchema.fields.map((f) => (
          <ComponentScalarInput
            key={f.name}
            field={f}
            value={obj[f.name]}
            disabled={disabled}
            onChange={(val) => onChange({ ...obj, [f.name]: val })}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-[4px] border border-[#dcdce4] bg-[#fafafd] p-4">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={(ev) => {
          if (disabled || !ev.over || ev.active.id === ev.over.id) return;
          const oldIdx = keysRef.current.indexOf(String(ev.active.id));
          const newIdx = keysRef.current.indexOf(String(ev.over.id));
          if (oldIdx !== -1 && newIdx !== -1) {
            keysRef.current = arrayMove(keysRef.current, oldIdx, newIdx);
            onChange(arrayMove(items, oldIdx, newIdx));
          }
        }}
      >
        <SortableContext items={keysRef.current} strategy={verticalListSortingStrategy}>
          <div className="space-y-2.5">
            {items.map((item, idx) => (
              <SortableBlockItem
                key={keysRef.current[idx]}
                sortId={keysRef.current[idx]}
                item={item}
                disabled={disabled}
                schema={componentSchema}
                onUpdate={(updated) => {
                  const copy = [...items];
                  copy[idx] = updated;
                  onChange(copy);
                }}
                onRemove={() => {
                  keysRef.current.splice(idx, 1);
                  onChange(items.filter((_, i) => i !== idx));
                }}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {!disabled && (
        <button
          type="button"
          onClick={() => {
            keysRef.current.push(makeKey());
            onChange([...items, {}]);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#dcdce4] bg-white px-3 text-xs font-semibold text-[#b7410e] hover:bg-[#fdf2ed] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add an entry to {componentSchema.displayName}</span>
        </button>
      )}
    </div>
  );
}
