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
  Accessibility,
  AlertCircle,
  AlignLeft,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  AtSign,
  Bell,
  Bold,
  Book,
  Briefcase,
  Calendar,
  Car,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  Code2,
  Coffee,
  Cpu,
  Crop,
  Crown,
  Database,
  Eye,
  Feather,
  File as FileIcon,
  FileSpreadsheet,
  FileText,
  Folder,
  Frown,
  Globe,
  GripVertical,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  KeyRound,
  Layers,
  LayoutGrid,
  Link2,
  List as ListIcon,
  Lock,
  Mail,
  MapPin,
  Maximize2,
  MessageSquare,
  MoreHorizontal,
  MousePointer,
  Paperclip,
  Pencil,
  Phone,
  PieChart,
  Pin,
  Plane,
  Play,
  Plus,
  Puzzle,
  Quote,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  Send,
  Server,
  Settings,
  Shield,
  ShoppingCart,
  Sliders,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Star,
  Store,
  Sun,
  Tag,
  ThumbsDown,
  ThumbsUp,
  ToggleLeft,
  Train,
  Trash2,
  Tv,
  User,
  Volume2,
  VolumeX,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState , useRef} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Checkbox,
  ConfirmDialog,
  Dialog,
  DialogContent,
  Select,
  Switch,
  useToast,
} from "@/components/ui";
import { Tooltip } from "@/components/ui/tooltip";
import {
  api,
  type ContentKind,
  type ContentTypeSchema,
  type FieldDefinition,
  type FieldType,
  type RelationKind,
} from "@/lib/api";
import { cn } from "@/lib/utils";

// ============================================================================
// Constants & Helpers
// ============================================================================

const FOLDERS_STORAGE_KEY = "rapi_ctb_sidebar_folders";

const COMPONENT_ICON_GALLERY: { id: string; Icon: LucideIcon }[] = [
  { id: "sparkles", Icon: Sparkles },
  { id: "grid", Icon: LayoutGrid },
  { id: "store", Icon: Store },
  { id: "arrow-down", Icon: ArrowDown },
  { id: "arrow-left", Icon: ArrowLeft },
  { id: "arrow-right", Icon: ArrowRight },
  { id: "arrow-up", Icon: ArrowUp },
  { id: "paperclip", Icon: Paperclip },
  { id: "bell", Icon: Bell },
  { id: "bold", Icon: Bold },
  { id: "book", Icon: Book },
  { id: "briefcase", Icon: Briefcase },
  { id: "feather", Icon: Feather },
  { id: "list", Icon: ListIcon },
  { id: "cpu", Icon: Cpu },
  { id: "car", Icon: Car },
  { id: "tv", Icon: Tv },
  { id: "image", Icon: ImageIcon },
  { id: "globe", Icon: Globe },
  { id: "pie-chart", Icon: PieChart },
  { id: "check", Icon: Check },
  { id: "clock", Icon: Clock },
  { id: "cloud", Icon: Cloud },
  { id: "code", Icon: Code2 },
  { id: "settings", Icon: Settings },
  { id: "sliders", Icon: Sliders },
  { id: "crop", Icon: Crop },
  { id: "crown", Icon: Crown },
  { id: "coffee", Icon: Coffee },
  { id: "pointer", Icon: MousePointer },
  { id: "database", Icon: Database },
  { id: "message", Icon: MessageSquare },
  { id: "heart", Icon: Heart },
  { id: "smile", Icon: Smile },
  { id: "frown", Icon: Frown },
  { id: "mail", Icon: Mail },
  { id: "maximize", Icon: Maximize2 },
  { id: "eye", Icon: Eye },
  { id: "file", Icon: FileIcon },
  { id: "file-text", Icon: FileText },
  { id: "spreadsheet", Icon: FileSpreadsheet },
  { id: "send", Icon: Send },
  { id: "phone", Icon: Phone },
  { id: "pin", Icon: Pin },
  { id: "map-pin", Icon: MapPin },
  { id: "plane", Icon: Plane },
  { id: "play", Icon: Play },
  { id: "plus", Icon: Plus },
  { id: "tag", Icon: Tag },
  { id: "puzzle", Icon: Puzzle },
  { id: "help", Icon: HelpCircle },
  { id: "quote", Icon: Quote },
  { id: "refresh", Icon: RefreshCw },
  { id: "scissors", Icon: Scissors },
  { id: "search", Icon: Search },
  { id: "server", Icon: Server },
  { id: "shield", Icon: Shield },
  { id: "cart", Icon: ShoppingCart },
  { id: "layers", Icon: Layers },
  { id: "star", Icon: Star },
  { id: "sun", Icon: Sun },
  { id: "thumbs-down", Icon: ThumbsDown },
  { id: "thumbs-up", Icon: ThumbsUp },
  { id: "train", Icon: Train },
  { id: "user", Icon: User },
  { id: "volume", Icon: Volume2 },
  { id: "mute", Icon: VolumeX },
  { id: "accessibility", Icon: Accessibility },
];

type PaletteFieldChoice =
  | "text"
  | "boolean"
  | "blocks"
  | "json"
  | "number"
  | "email"
  | "date"
  | "password"
  | "media"
  | "enumeration"
  | "relation"
  | "richtext"
  | "uid"
  | "component"
  | "dynamiczone";

interface PaletteCardDef {
  choice: PaletteFieldChoice;
  title: string;
  description: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  renderGlyph: () => React.ReactNode;
  hideInComponent?: boolean;
}

const DEFAULT_FIELD_CARDS: PaletteCardDef[] = [
  {
    choice: "text",
    title: t("Text"),
    description: t("Small or long text like title or description"),
    badgeBg: "bg-[#eafbe7]",
    badgeBorder: "border-[#c6f0c2]",
    badgeText: "text-[#2f6846]",
    renderGlyph: () => <span className="text-[11px] font-bold">{t("Aa")}</span>,
  },
  {
    choice: "boolean",
    title: t("Boolean"),
    description: t("Yes or no, 1 or 0, true or false"),
    badgeBg: "bg-[#eafbe7]",
    badgeBorder: "border-[#c6f0c2]",
    badgeText: "text-[#2f6846]",
    renderGlyph: () => <ToggleLeft className="h-4 w-4" />,
  },
  {
    choice: "blocks",
    title: t("Rich text (Blocks)"),
    description: t("The new JSON-based rich text editor"),
    badgeBg: "bg-[#eaf5ff]",
    badgeBorder: "border-[#bae0ff]",
    badgeText: "text-[#0c75af]",
    renderGlyph: () => <AlignLeft className="h-3.5 w-3.5" />,
  },
  {
    choice: "json",
    title: t("JSON"),
    description: t("Data in JSON format"),
    badgeBg: "bg-[#eaf5ff]",
    badgeBorder: "border-[#bae0ff]",
    badgeText: "text-[#0c75af]",
    renderGlyph: () => <span className="font-mono text-[11px] font-bold">{"{ }"}</span>,
  },
  {
    choice: "number",
    title: t("Number"),
    description: t("Numbers (integer, float, decimal)"),
    badgeBg: "bg-[#fcecea]",
    badgeBorder: "border-[#f5c0b8]",
    badgeText: "text-[#d02b20]",
    renderGlyph: () => <span className="text-[10px] font-bold">123</span>,
  },
  {
    choice: "email",
    title: t("Email"),
    description: t("Email field with validations format"),
    badgeBg: "bg-[#fcecea]",
    badgeBorder: "border-[#f5c0b8]",
    badgeText: "text-[#d02b20]",
    renderGlyph: () => <AtSign className="h-3.5 w-3.5" />,
  },
  {
    choice: "date",
    title: t("Date"),
    description: t("A date picker with hours, minutes and seconds"),
    badgeBg: "bg-[#fdf4dc]",
    badgeBorder: "border-[#fae7b9]",
    badgeText: "text-[#be5d01]",
    renderGlyph: () => <Calendar className="h-3.5 w-3.5" />,
  },
  {
    choice: "password",
    title: t("Password"),
    description: t("Password field with encryption"),
    badgeBg: "bg-[#fdf4dc]",
    badgeBorder: "border-[#fae7b9]",
    badgeText: "text-[#be5d01]",
    renderGlyph: () => <Lock className="h-3.5 w-3.5" />,
  },
  {
    choice: "media",
    title: t("Media"),
    description: t("Files like images, videos, etc"),
    badgeBg: "bg-[#f6ecfc]",
    badgeBorder: "border-[#e0c1f4]",
    badgeText: "text-[#8312d1]",
    renderGlyph: () => <ImageIcon className="h-3.5 w-3.5" />,
  },
  {
    choice: "enumeration",
    title: t("Enumeration"),
    description: t("List of values, then pick one"),
    badgeBg: "bg-[#f6ecfc]",
    badgeBorder: "border-[#e0c1f4]",
    badgeText: "text-[#8312d1]",
    renderGlyph: () => <ListIcon className="h-3.5 w-3.5" />,
  },
  {
    choice: "relation",
    title: t("Relation"),
    description: t("Refers to a Collection Type"),
    badgeBg: "bg-[#fdf2ed]",
    badgeBorder: "border-[#f4cab6]",
    badgeText: "text-[#b7410e]",
    renderGlyph: () => <Link2 className="h-3.5 w-3.5" />,
  },
  {
    choice: "uid",
    title: t("UID"),
    description: t("Unique identifier"),
    badgeBg: "bg-[#eaf5ff]",
    badgeBorder: "border-[#bae0ff]",
    badgeText: "text-[#0c75af]",
    hideInComponent: true,
    renderGlyph: () => <KeyRound className="h-3.5 w-3.5" />,
  },
  {
    choice: "richtext",
    title: t("Rich text (Markdown)"),
    description: t("The classic rich text editor"),
    badgeBg: "bg-[#eaf5ff]",
    badgeBorder: "border-[#bae0ff]",
    badgeText: "text-[#0c75af]",
    renderGlyph: () => <FileText className="h-3.5 w-3.5" />,
  },
  {
    choice: "component",
    title: t("Component"),
    description: t("Group of fields that you can repeat or reuse"),
    badgeBg: "bg-[#f6f6f9]",
    badgeBorder: "border-[#dcdce4]",
    badgeText: "text-[#666687]",
    renderGlyph: () => <Wrench className="h-3.5 w-3.5" />,
  },
  {
    choice: "dynamiczone",
    title: t("Dynamic zone"),
    description: t("Dynamically pick component when editing content"),
    badgeBg: "bg-[#f6f6f9]",
    badgeBorder: "border-[#dcdce4]",
    badgeText: "text-[#666687]",
    hideInComponent: true,
    renderGlyph: () => <InfinityIcon className="h-3.5 w-3.5" />,
  },
];

function SchemaKindBadge({ kind }: { kind: ContentKind }) {
  if (kind === "collectionType") {
    return (
      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] bg-[#b7410e] text-[10px] font-bold tracking-tight text-white italic">
        {t("CT")}
      </span>
    );
  }
  if (kind === "singleType") {
    return (
      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] bg-[#0c75af] text-[10px] font-bold tracking-tight text-white italic">
        {t("ST")}
      </span>
    );
  }
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] text-[#666687]">
      <Wrench className="h-3.5 w-3.5" />
    </span>
  );
}

const RELATION_TYPES: { value: RelationKind; label: string }[] = [
  { value: "manyToOne", label: t("Many-to-One (belongs to)") },
  { value: "oneToMany", label: t("One-to-Many (has many)") },
  { value: "manyToMany", label: t("Many-to-Many") },
  { value: "oneToOne", label: t("One-to-One") },
  { value: "morphOne", label: t("Polymorphic (morphOne)") },
  { value: "morphMany", label: t("Polymorphic (morphMany)") },
];

function parseOptionalNumber(raw: string): number | undefined {
  const value = raw.trim();
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function pluralizeSlug(singular: string): string {
  if (!singular) return "";
  if (singular.endsWith("y") && !/[aeiou]y$/.test(singular)) {
    return `${singular.slice(0, -1)}ies`;
  }
  if (singular.endsWith("s") || singular.endsWith("x") || singular.endsWith("ch")) {
    return `${singular}es`;
  }
  return `${singular}s`;
}

function capitalize(str: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function humanizeFieldType(field: FieldDefinition): string {
  switch (field.fieldType) {
    case "string":
    case "text":
      return "Text";
    case "richtext":
      return "Rich text (Markdown)";
    case "blocks":
      return "Rich text (Blocks)";
    case "integer":
    case "biginteger":
    case "float":
    case "decimal":
      return "Number";
    case "boolean":
      return "Boolean";
    case "date":
    case "datetime":
    case "time":
      return "Date";
    case "email":
      return "Email";
    case "password":
      return "Password";
    case "enumeration":
      return "Enumeration";
    case "json":
      return "JSON";
    case "uid":
      return "UID";
    case "media":
      return "Media";
    case "relation":
      return field.relation?.targetUid
        ? `Relation with ${field.relation.targetUid.split(".").pop()}`
        : "Relation";
    case "component":
      return field.component?.repeatable ? "Component (repeatable)" : "Component";
    case "dynamiczone":
      return "Dynamic zone";
    case "custom":
      return "Custom field";
    default:
      return field.fieldType;
  }
}

function FieldTypeBadge({ fieldType }: { fieldType: FieldType }) {
  switch (fieldType) {
    case "string":
    case "text":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#c6f0c2] bg-[#eafbe7] text-[11px] font-bold text-[#2f6846]">
          {t("Aa")}
        </span>
      );
    case "boolean":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#c6f0c2] bg-[#eafbe7] text-[#2f6846]">
          <ToggleLeft className="h-3.5 w-3.5" />
        </span>
      );
    case "blocks":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#bae0ff] bg-[#eaf5ff] text-[#0c75af]">
          <AlignLeft className="h-3.5 w-3.5" />
        </span>
      );
    case "richtext":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#bae0ff] bg-[#eaf5ff] text-[#0c75af]">
          <FileText className="h-3.5 w-3.5" />
        </span>
      );
    case "json":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#bae0ff] bg-[#eaf5ff] font-mono text-[10px] font-bold text-[#0c75af]">
          {"{}"}
        </span>
      );
    case "uid":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#bae0ff] bg-[#eaf5ff] text-[#0c75af]">
          <KeyRound className="h-3.5 w-3.5" />
        </span>
      );
    case "integer":
    case "biginteger":
    case "float":
    case "decimal":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#f5c0b8] bg-[#fcecea] text-[10px] font-bold text-[#d02b20]">
          123
        </span>
      );
    case "email":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#f5c0b8] bg-[#fcecea] text-[#d02b20]">
          <AtSign className="h-3.5 w-3.5" />
        </span>
      );
    case "date":
    case "datetime":
    case "time":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#fae7b9] bg-[#fdf4dc] text-[#be5d01]">
          <Calendar className="h-3.5 w-3.5" />
        </span>
      );
    case "password":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#fae7b9] bg-[#fdf4dc] text-[#be5d01]">
          <Lock className="h-3.5 w-3.5" />
        </span>
      );
    case "media":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#e0c1f4] bg-[#f6ecfc] text-[#8312d1]">
          <ImageIcon className="h-3.5 w-3.5" />
        </span>
      );
    case "enumeration":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#e0c1f4] bg-[#f6ecfc] text-[#8312d1]">
          <ListIcon className="h-3.5 w-3.5" />
        </span>
      );
    case "relation":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] text-[#b7410e]">
          <Link2 className="h-3.5 w-3.5" />
        </span>
      );
    case "dynamiczone":
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] text-[#666687]">
          <InfinityIcon className="h-3.5 w-3.5" />
        </span>
      );
    default:
      return (
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] text-[#666687]">
          <Wrench className="h-3.5 w-3.5" />
        </span>
      );
  }
}

type PendingFieldDelete =
  | {
      kind: "schema-field";
      fieldIndex: number;
      fieldName: string;
      schemaDisplayName: string;
    }
  | {
      kind: "component-field";
      compUid: string;
      fieldIndex: number;
      fieldName: string;
      schemaDisplayName: string;
    }
  | {
      kind: "dz-component";
      dzFieldIndex: number;
      dzFieldName: string;
      compUid: string;
      compDisplayName: string;
      isLastComponent: boolean;
    };

function removeFieldAttributeFromSchema(
  schema: ContentTypeSchema,
  fieldIndex: number,
): ContentTypeSchema {
  const targetField = schema.fields[fieldIndex];
  if (!targetField) return schema;
  const deletedName = targetField.name;

  const remainingFields = schema.fields
    .filter((_, idx) => idx !== fieldIndex)
    .map((f) => {
      let nextField = f;
      if (f.validation?.targetField === deletedName) {
        nextField = {
          ...nextField,
          validation: { ...nextField.validation, targetField: undefined },
        };
      }
      if (f.validation?.conditions?.visible?.field === deletedName) {
        nextField = {
          ...nextField,
          validation: { ...nextField.validation, conditions: undefined },
        };
      }
      return nextField;
    });

  let nextOptions = schema.options;
  if (nextOptions && typeof nextOptions === "object" && "contentManagerView" in nextOptions) {
    const rawView = (nextOptions.contentManagerView ?? {}) as Record<string, unknown>;
    const nextView: Record<string, unknown> = { ...rawView };
    if (Array.isArray(rawView.displayedFields)) {
      nextView.displayedFields = rawView.displayedFields.filter((n) => n !== deletedName);
    }
    if (rawView.entryTitle === deletedName) {
      nextView.entryTitle =
        remainingFields.find((f) => f.fieldType === "string" || f.fieldType === "uid")?.name ??
        "id";
    }
    if (rawView.fieldLabels && typeof rawView.fieldLabels === "object") {
      const nextLabels = { ...(rawView.fieldLabels as Record<string, string>) };
      delete nextLabels[deletedName];
      nextView.fieldLabels = nextLabels;
    }
    nextOptions = {
      ...nextOptions,
      contentManagerView: nextView,
    };
  }

  return {
    ...schema,
    fields: remainingFields,
    options: nextOptions,
  };
}

// ============================================================================
// Sortable Field Row Component (supports inline Dynamic Zone & Component tree)
// ============================================================================

function SortableFieldRow({
  field,
  index,
  allComponents,
  expandedDzName,
  selectedDzCompByField,
  onToggleDzExpand,
  onSelectDzComponent,
  onRemoveDzComponent,
  onOpenAddComponentToDz,
  onAddFieldToComponent,
  onEditComponentField,
  onDeleteComponentField,
  onEditField,
  onDeleteField,
}: {
  field: FieldDefinition;
  index: number;
  allComponents: ContentTypeSchema[];
  expandedDzName: string | null;
  selectedDzCompByField: Record<string, string>;
  onToggleDzExpand: (fieldName: string) => void;
  onSelectDzComponent: (fieldName: string, compUid: string) => void;
  onRemoveDzComponent: (fieldIdx: number, compUid: string) => void;
  onOpenAddComponentToDz: (fieldIdx: number, field: FieldDefinition) => void;
  onAddFieldToComponent: (compUid: string) => void;
  onEditComponentField: (compUid: string, compFieldIdx: number, compField: FieldDefinition) => void;
  onDeleteComponentField: (compUid: string, compFieldIdx: number) => void;
  onEditField: () => void;
  onDeleteField: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: field.name,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isDz = field.fieldType === "dynamiczone";
  const isComp = field.fieldType === "component";
  const isExpandable = isDz || isComp;
  const isExpanded = expandedDzName === field.name;

  const dzComponentUids = field.component?.components ?? [];
  const activeDzCompUid =
    isDz && dzComponentUids.length > 0
      ? selectedDzCompByField[field.name] &&
        dzComponentUids.includes(selectedDzCompByField[field.name])
        ? selectedDzCompByField[field.name]
        : dzComponentUids[0]
      : isComp
        ? (field.component?.componentUid ?? null)
        : null;

  const activeNestedCompSchema = activeDzCompUid
    ? (allComponents.find((c) => c.uid === activeDzCompUid) ?? null)
    : null;

  return (
    <div ref={setNodeRef} style={style} className="bg-white">
      {/* Main Field Row */}
      <div className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#fafafd]">
        <div className="flex min-w-0 items-center gap-3.5">
          <button
            type="button"
            className="cursor-grab text-[#a5a5ba] hover:text-[#32324d]"
            aria-label={`Drag field ${field.name}`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" />
          </button>

          <FieldTypeBadge fieldType={field.fieldType} />

          <span className="truncate text-[13px] font-bold text-[#32324d]">{field.name}</span>
          <span className="truncate text-[13px] text-[#666687]">{humanizeFieldType(field)}</span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isExpandable && (
            <button
              type="button"
              onClick={() => onToggleDzExpand(field.name)}
              aria-label={isExpanded ? "Collapse nested fields" : "Expand nested fields"}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-[#666687] hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
            >
              <ChevronDown
                className={cn("h-4 w-4 transition-transform", !isExpanded && "-rotate-90")}
              />
            </button>
          )}

          <button
            type="button"
            onClick={onEditField}
            aria-label={`Edit ${field.name}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded text-[#666687] hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onDeleteField}
            aria-label={`Delete ${field.name}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded text-[#666687] hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Expanded Dynamic Zone / Component Inspector (matches Screenshots 1, 2, 3) */}
      {isExpandable && isExpanded && (
        <div className="border-t border-[#f0f0f5] bg-white px-8 pt-4 pb-5">
          {/* Dynamic Zone Horizontal Component Cards Strip */}
          {isDz && (
            <div className="mb-4 flex flex-wrap items-center gap-3 pl-8">
              {/* "+ Add a component" Card */}
              <button
                type="button"
                onClick={() => onOpenAddComponentToDz(index, field)}
                className="flex h-[84px] w-[136px] flex-col items-center justify-center gap-2 rounded-[4px] border border-[#eaeaef] bg-white px-3 text-center transition-colors hover:border-[#f4cab6] hover:bg-[#fafafd] cursor-pointer"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#fdf2ed] text-[#b7410e]">
                  <Plus className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <span className="text-[11px] font-semibold text-[#b7410e]">{t("Add a component")}</span>
              </button>

              {/* Assigned Component Tiles */}
              {dzComponentUids.map((compUid) => {
                const comp = allComponents.find((c) => c.uid === compUid);
                const isSelectedTile = activeDzCompUid === compUid;
                return (
                  <div
                    key={compUid}
                    onClick={() => onSelectDzComponent(field.name, compUid)}
                    className={cn(
                      "relative flex h-[84px] w-[136px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[4px] border px-3 text-center transition-colors",
                      isSelectedTile
                        ? "border-[#f4cab6] bg-[#fdf2ed]"
                        : "border-[#eaeaef] bg-[#f6f6f9] hover:border-[#dcdce4]",
                    )}
                  >
                    {isSelectedTile && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveDzComponent(index, compUid);
                        }}
                        aria-label={`Remove ${comp?.displayName ?? compUid} from dynamic zone`}
                        className="absolute top-1.5 right-1.5 rounded p-0.5 text-[#b7410e] hover:bg-[#f4cab6]/60 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}

                    <span
                      className={cn(
                        "flex h-7 w-7 items-center justify-center rounded-full",
                        isSelectedTile
                          ? "bg-[#f4cab6] text-[#b7410e]"
                          : "bg-[#dcdce4] text-[#4a4a6a]",
                      )}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </span>

                    <span
                      className={cn(
                        "max-w-full truncate text-[11px] font-semibold",
                        isSelectedTile ? "text-[#b7410e]" : "text-[#4a4a6a]",
                      )}
                    >
                      {comp?.displayName ?? compUid}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Nested Component Fields List with Curved Lavender Connector */}
          {activeNestedCompSchema && (
            <div className="relative pl-8">
              {/* Left Vertical Lavender Tree Line + Curved Branch */}
              <div className="pointer-events-none absolute top-0 bottom-7 left-3.5 w-px bg-[#f4cab6]" />

              <div className="divide-y divide-[#f0f0f5]">
                {activeNestedCompSchema.fields.map((cf, cfIdx) => (
                  <div
                    key={cf.name}
                    className="relative flex items-center justify-between gap-3 py-3 pr-2 pl-4"
                  >
                    {/* Curved connector arm */}
                    <span className="pointer-events-none absolute top-1/2 -left-4.5 h-3 w-4 -translate-y-full rounded-bl-lg border-b-[1.5px] border-l-[1.5px] border-[#f4cab6]" />

                    <div className="flex min-w-0 items-center gap-3">
                      <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#c0c0cf]" />
                      <FieldTypeBadge fieldType={cf.fieldType} />
                      <span className="truncate text-[13px] font-bold text-[#32324d]">
                        {cf.name}
                      </span>
                      <span className="truncate text-[13px] text-[#666687]">
                        {humanizeFieldType(cf)}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onEditComponentField(activeNestedCompSchema.uid, cfIdx, cf)
                        }
                        aria-label={`Edit component field ${cf.name}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded text-[#666687] hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onDeleteComponentField(activeNestedCompSchema.uid, cfIdx)
                        }
                        aria-label={`Delete component field ${cf.name}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded text-[#666687] hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* "+ Add another field to this component" Inline Link */}
              <div className="pt-2.5">
                <button
                  type="button"
                  onClick={() => onAddFieldToComponent(activeNestedCompSchema.uid)}
                  className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#b7410e] hover:text-[#9a350a] cursor-pointer"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f4cab6]/80 text-[#b7410e]">
                    <Plus className="h-3 w-3" strokeWidth={2.6} />
                  </span>
                  <span>{t("Add another field to this component")}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Main Content-Type Builder Page
// ============================================================================

export function ContentTypeBuilderPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const sensors = useSensors(useSensor(PointerSensor));

  const catalogQuery = useQuery({
    queryKey: ["schemas-catalog"],
    queryFn: api.listSchemas,
  });

  const allSchemas = useMemo(() => {
    if (!catalogQuery.data) return [];
    return [...catalogQuery.data.contentTypes, ...catalogQuery.data.components];
  }, [catalogQuery.data]);

  // Selected schema + local undo/redo draft history
  const [selectedUid, setSelectedUid] = useState<string | null>(() => searchParams.get("uid"));
  const [draft, setDraft] = useState<ContentTypeSchema | null>(null);
  const [undoStack, setUndoStack] = useState<ContentTypeSchema[]>([]);
  const [redoStack, setRedoStack] = useState<ContentTypeSchema[]>([]);

  // Also track modified nested components so editing a component inside a Dynamic Zone can be saved seamlessly!
  const [dirtyComponents, setDirtyComponents] = useState<Record<string, ContentTypeSchema>>({});

  // Sidebar Search & Expanded Categories
  const [sidebarSearch, setSidebarSearch] = useState("");
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    () => new Set(["shared"]),
  );
  const [customFolders, setCustomFolders] = useState<{
    collection: string[];
    single: string[];
  }>(() => {
    try {
      const saved = localStorage.getItem(FOLDERS_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return { collection: [], single: [] };
  });

  // Dynamic zone expansion & active component tile selection
  const [expandedDzName, setExpandedDzName] = useState<string | null>(null);
  const [selectedDzCompByField, setSelectedDzCompByField] = useState<Record<string, string>>({});

  // Sync URL `?uid=` or initial schema selection
  useEffect(() => {
    const paramUid = searchParams.get("uid");
    if (paramUid && allSchemas.some((s) => s.uid === paramUid) && paramUid !== selectedUid) {
      setSelectedUid(paramUid);
      return;
    }
    if (!selectedUid && allSchemas.length > 0) {
      // Prefer first singleType or collectionType
      const firstContent = catalogQuery.data?.contentTypes[0] ?? allSchemas[0];
      setSelectedUid(firstContent.uid);
    } else if (
      selectedUid &&
      allSchemas.length > 0 &&
      !allSchemas.some((s) => s.uid === selectedUid)
    ) {
      setSelectedUid(allSchemas[0]?.uid ?? null);
    }
  }, [allSchemas, catalogQuery.data, searchParams, selectedUid]);

  // Reset draft & undo/redo stacks ONLY when the user switches schemas.
  // A background catalog refetch must not destroy an unsaved draft.
  const schemasRef = useRef(allSchemas);
  schemasRef.current = allSchemas;
  useEffect(() => {
    const found = schemasRef.current.find((s) => s.uid === selectedUid) ?? null;
    setDraft(found ? structuredClone(found) : null);
    setUndoStack([]);
    setRedoStack([]);
    setDirtyComponents({});
    if (found) {
      const firstDz = found.fields.find(
        (f) => f.fieldType === "dynamiczone" || f.fieldType === "component",
      );
      setExpandedDzName(firstDz ? firstDz.name : null);
    }
  }, [selectedUid]);

  const originalSchema = useMemo(
    () => allSchemas.find((s) => s.uid === selectedUid) ?? null,
    [allSchemas, selectedUid],
  );

  const isMainDirty = useMemo(() => {
    if (!draft || !originalSchema) return false;
    return JSON.stringify(draft) !== JSON.stringify(originalSchema);
  }, [draft, originalSchema]);

  const hasDirtyComponents = Object.keys(dirtyComponents).length > 0;
  const isDirty = isMainDirty || hasDirtyComponents;

  const updateDraftWithHistory = (next: ContentTypeSchema) => {
    if (draft) {
      setUndoStack((prev) => [...prev, structuredClone(draft)]);
      setRedoStack([]);
    }
    setDraft(next);
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || !draft) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, structuredClone(draft)]);
    setDraft(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !draft) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, structuredClone(draft)]);
    setDraft(next);
  };

  const handleDiscardChanges = () => {
    if (!originalSchema) return;
    setDraft(structuredClone(originalSchema));
    setUndoStack([]);
    setRedoStack([]);
    setDirtyComponents({});
    pushToast({ title: t("Discarded unsaved schema changes"), tone: "default" });
  };

  const selectSchemaSafely = (uid: string) => {
    if (uid === selectedUid) return;
    if (isDirty && !window.confirm("Discard unsaved Content-Type Builder changes?")) {
      return;
    }
    setSelectedUid(uid);
    setSearchParams({ uid }, { replace: true });
  };

  // Effective component list merging saved components with any unsaved inline component edits
  const effectiveComponents = useMemo(() => {
    const base = catalogQuery.data?.components ?? [];
    return base.map((c) => dirtyComponents[c.uid] ?? c);
  }, [catalogQuery.data?.components, dirtyComponents]);

  const existingCategories = useMemo(() => {
    const cats = new Set<string>(["shared"]);
    for (const c of effectiveComponents) {
      if (c.category) cats.add(c.category.toLowerCase());
    }
    return Array.from(cats);
  }, [effectiveComponents]);

  // ==========================================================================
  // Save & Delete Schema Mutations
  // ==========================================================================

  const saveSchemaMut = useMutation({
    mutationFn: async () => {
      // Save any dirty nested components first so foreign component references validate cleanly
      for (const comp of Object.values(dirtyComponents)) {
        await api.updateSchema(comp.uid, comp);
      }
      if (draft && isMainDirty) {
        await api.updateSchema(draft.uid, draft);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schemas-catalog"] });
      if (selectedUid) {
        queryClient.invalidateQueries({ queryKey: ["schema-inspection", selectedUid] });
      }
      setUndoStack([]);
      setRedoStack([]);
      setDirtyComponents({});
      pushToast({
        title: t("Schema saved"),
        description: "SQLite tables & API endpoints updated live.",
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Failed to save schema"), description: e.message, tone: "error" }),
  });

  const deleteSchemaMut = useMutation({
    mutationFn: (uid: string) => api.deleteSchema(uid),
    onSuccess: () => {
      setSelectedUid(null);
      setEditSchemaOpen(false);
      queryClient.invalidateQueries({ queryKey: ["schemas-catalog"] });
      queryClient.invalidateQueries({ queryKey: ["system-overview"] });
      pushToast({ title: t("Deleted schema"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Cannot delete schema"), description: e.message, tone: "error" }),
  });

  // ==========================================================================
  // Modal 1: Create Collection-Type / Single-Type / Component (Screenshots 4 & 5)
  // ==========================================================================

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createKind, setCreateKind] = useState<ContentKind>("collectionType");
  const [createTab, setCreateTab] = useState<"basic" | "advanced">("basic");
  const [createDisplayName, setCreateDisplayName] = useState("");
  const [createSingular, setCreateSingular] = useState("");
  const [createPlural, setCreatePlural] = useState("");
  const [createCategory, setCreateCategory] = useState("");
  const [createFolder, setCreateFolder] = useState("");
  const [folderDropdownOpen, setFolderDropdownOpen] = useState(false);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [createIcon, setCreateIcon] = useState("layers");
  const [createDraftPub, setCreateDraftPub] = useState(true);
  const [createI18n, setCreateI18n] = useState(false);

  // Unsaved modal close confirmation popup state (Screenshot 5)
  const [discardCloseTarget, setDiscardCloseTarget] = useState<
    "create" | "edit" | "wizard" | null
  >(null);

  // Post-component-creation continuation (when creating a component from inside a field or DZ wizard)
  const [pendingAttachDzFieldIdx, setPendingAttachDzFieldIdx] = useState<number | null>(null);

  const openCreateModal = (kind: ContentKind, attachToDzIdx: number | null = null) => {
    setCreateKind(kind);
    setCreateTab("basic");
    setCreateDisplayName("");
    setCreateSingular("");
    setCreatePlural("");
    setCreateCategory("");
    setCreateFolder("");
    setCreateIcon("layers");
    setCreateDraftPub(true);
    setCreateI18n(false);
    setPendingAttachDzFieldIdx(attachToDzIdx);
    setCreateModalOpen(true);
  };

  const isCreateModalDirty =
    Boolean(createDisplayName.trim()) ||
    Boolean(createSingular.trim()) ||
    Boolean(createPlural.trim()) ||
    Boolean(createCategory.trim()) ||
    Boolean(createFolder.trim()) ||
    !createDraftPub ||
    createI18n;

  const requestCloseCreateModal = () => {
    if (isCreateModalDirty) {
      setDiscardCloseTarget("create");
    } else {
      setCreateModalOpen(false);
    }
  };

  const handleCreateDisplayName = (val: string) => {
    setCreateDisplayName(val);
    const sing = slugify(val);
    setCreateSingular(sing);
    setCreatePlural(createKind === "collectionType" ? pluralizeSlug(sing) : `${sing}-single`);
  };

  const createSchemaMut = useMutation({
    mutationFn: async () => {
      const sing = createSingular || slugify(createDisplayName) || "item";
      const cat = slugify(createCategory) || "shared";
      const uid =
        createKind === "component"
          ? `${cat}.${sing}`
          : `api::${sing}.${sing}`;

      return api.createSchema({
        uid,
        kind: createKind,
        category: createKind === "component" ? cat : undefined,
        singularName: sing,
        pluralName:
          createKind === "collectionType" ? createPlural || pluralizeSlug(sing) : `${sing}-single`,
        displayName: createDisplayName.trim(),
        description: "",
        icon: createIcon,
        draftAndPublish: createKind === "component" ? false : createDraftPub,
        i18nEnabled: createKind === "component" ? false : createI18n,
        options: createFolder.trim() ? { folder: createFolder.trim() } : undefined,
        fields: [],
      });
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["schemas-catalog"] });
      queryClient.invalidateQueries({ queryKey: ["system-overview"] });
      setCreateModalOpen(false);

      if (createFolder.trim() && createKind !== "component") {
        const key = createKind === "collectionType" ? "collection" : "single";
        const nextFolders = {
          ...customFolders,
          [key]: Array.from(new Set([...customFolders[key], createFolder.trim()])),
        };
        setCustomFolders(nextFolders);
        try {
          localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(nextFolders));
        } catch {
          // ignore
        }
      }

      if (created.category) {
        setExpandedCategories((prev) => new Set(prev).add(created.category!.toLowerCase()));
      }

      // If triggered from "Add a component" inside a Dynamic Zone, attach it to that DZ!
      if (pendingAttachDzFieldIdx !== null && draft) {
        const nextFields = structuredClone(draft.fields);
        const dz = nextFields[pendingAttachDzFieldIdx];
        if (dz && dz.fieldType === "dynamiczone") {
          const existing = dz.component?.components ?? [];
          dz.component = {
            ...dz.component,
            components: Array.from(new Set([...existing, created.uid])),
          };
          updateDraftWithHistory({ ...draft, fields: nextFields });
          setSelectedDzCompByField((prev) => ({ ...prev, [dz.name]: created.uid }));
        }
        setPendingAttachDzFieldIdx(null);
        // Immediately prompt to add the first field to the newly created component (Strapi v5 flow!)
        openFieldPaletteForTarget(created.uid, `${created.displayName} (${capitalize(created.category ?? "Shared")} - ${created.displayName})`);
        return;
      }

      setSelectedUid(created.uid);
      setSearchParams({ uid: created.uid }, { replace: true });
      pushToast({ title: `Created ${created.displayName}`, tone: "success" });

      // Automatically open field selector so user can immediately add fields ("Continue" flow)
      setTimeout(() => {
        openFieldPaletteForTarget(
          created.uid,
          created.kind === "component"
            ? `${created.displayName} (${capitalize(created.category ?? "Shared")} - ${created.displayName})`
            : created.displayName,
        );
      }, 80);
    },
    onError: (e: Error) =>
      pushToast({ title: t("Creation failed"), description: e.message, tone: "error" }),
  });

  // ==========================================================================
  // Modal 2: Edit Active Schema ("Edit" button in header) & Sidebar Folder Modal
  // ==========================================================================

  const [editSchemaOpen, setEditSchemaOpen] = useState(false);
  const [deleteSchemaConfirmOpen, setDeleteSchemaConfirmOpen] = useState(false);
  const [editSchemaTab, setEditSchemaTab] = useState<"basic" | "advanced">("basic");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editFolder, setEditFolder] = useState("");
  const [editFolderDropdownOpen, setEditFolderDropdownOpen] = useState(false);
  const [editKind, setEditKind] = useState<ContentKind>("collectionType");
  const [editDraftPub, setEditDraftPub] = useState(true);
  const [editI18n, setEditI18n] = useState(false);
  const [editInitialSnap, setEditInitialSnap] = useState("");

  const openEditSchemaModal = (initialTab: "basic" | "advanced" = "basic") => {
    if (!draft) return;
    const savedFolder =
      typeof draft.options?.folder === "string" ? draft.options.folder : "";
    setEditSchemaTab(initialTab);
    setEditDisplayName(draft.displayName);
    setEditFolder(savedFolder);
    setEditKind(draft.kind);
    setEditDraftPub(draft.draftAndPublish);
    setEditI18n(draft.i18nEnabled);
    setEditInitialSnap(
      JSON.stringify({
        displayName: draft.displayName,
        folder: savedFolder,
        kind: draft.kind,
        draftAndPublish: draft.draftAndPublish,
        i18nEnabled: draft.i18nEnabled,
      }),
    );
    setEditSchemaOpen(true);
  };

  const isEditModalDirty =
    editSchemaOpen &&
    JSON.stringify({
      displayName: editDisplayName,
      folder: editFolder,
      kind: editKind,
      draftAndPublish: editDraftPub,
      i18nEnabled: editI18n,
    }) !== editInitialSnap;

  const requestCloseEditModal = () => {
    if (isEditModalDirty) {
      setDiscardCloseTarget("edit");
    } else {
      setEditSchemaOpen(false);
    }
  };

  const commitEditSchemaModal = () => {
    if (!draft) return;
    if (editFolder.trim() && draft.kind !== "component") {
      const key = editKind === "singleType" ? "single" : "collection";
      const nextFolders = {
        ...customFolders,
        [key]: Array.from(new Set([...customFolders[key], editFolder.trim()])),
      };
      setCustomFolders(nextFolders);
      try {
        localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(nextFolders));
      } catch {
        // ignore
      }
    }
    updateDraftWithHistory({
      ...draft,
      displayName: editDisplayName.trim() || draft.displayName,
      kind: draft.kind === "component" ? "component" : editKind,
      draftAndPublish: draft.kind === "component" ? false : editDraftPub,
      i18nEnabled: draft.kind === "component" ? false : editI18n,
      options: {
        ...(draft.options ?? {}),
        ...(editFolder.trim() ? { folder: editFolder.trim() } : { folder: undefined }),
      },
    });
    setEditSchemaOpen(false);
  };

  const [folderModalKind, setFolderModalKind] = useState<"collection" | "single" | null>(null);
  const [newFolderName, setNewFolderName] = useState("");

  const handleAddSidebarFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderModalKind || !newFolderName.trim()) return;
    const next = {
      ...customFolders,
      [folderModalKind]: Array.from(
        new Set([...customFolders[folderModalKind], newFolderName.trim()]),
      ),
    };
    setCustomFolders(next);
    try {
      localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNewFolderName("");
    setFolderModalKind(null);
    pushToast({ title: t("Folder added"), tone: "success" });
  };

  // ==========================================================================
  // Modal 3: Strapi Multi-Step Field Wizard (Screenshots 6, 7, 8, 9, 10)
  // ==========================================================================

  // `fieldTargetUid` can be either `draft.uid` OR an inline component UID!
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<"palette" | "config" | "dz-pick">("palette");
  const [paletteTab, setPaletteTab] = useState<"default" | "custom">("default");
  const [configTab, setConfigTab] = useState<"basic" | "advanced">("basic");

  const [fieldTargetUid, setFieldTargetUid] = useState<string | null>(null);
  const [fieldTargetHeaderLabel, setFieldTargetHeaderLabel] = useState<string>("");
  const [editingFieldIdx, setEditingFieldIdx] = useState<number | null>(null);

  // Chosen high-level palette category & concrete FieldDefinition state
  const [chosenChoice, setChosenChoice] = useState<PaletteFieldChoice>("text");
  const [fName, setFName] = useState("");
  const [fSubType, setFSubType] = useState<FieldType>("string");
  const [fRequired, setFRequired] = useState(false);
  const [fUnique, setFUnique] = useState(false);
  const [fLocalized, setFLocalized] = useState(false);
  const [fPrivate, setFPrivate] = useState(false);
  const [fMinEnabled, setFMinEnabled] = useState(false);
  const [fMaxEnabled, setFMaxEnabled] = useState(false);
  const [fMinVal, setFMinVal] = useState("");
  const [fMaxVal, setFMaxVal] = useState("");
  const [fRegex, setFRegex] = useState("");
  const [fEnumRaw, setFEnumRaw] = useState("");
  const [fTargetField, setFTargetField] = useState("");
  const [fMediaMultiple, setFMediaMultiple] = useState(false);
  const [fRelKind, setFRelKind] = useState<RelationKind>("manyToOne");
  const [fRelTarget, setFRelTarget] = useState("");

  // Condition state (Screenshot 10: "Condition -> + Apply condition")
  const [conditionOpen, setConditionOpen] = useState(false);
  const [condDependsOn, setCondDependsOn] = useState("");
  const [condOperator, setCondOperator] = useState<"is" | "isNot">("is");
  const [condValue, setCondValue] = useState("true");

  // Component field step (1/2) state (Screenshot 8)
  const [compMode, setCompMode] = useState<"create" | "existing">("existing");
  const [newCompDisplayName, setNewCompDisplayName] = useState("");
  const [newCompCategory, setNewCompCategory] = useState("");
  const [newCompCategoryMenuOpen, setNewCompCategoryMenuOpen] = useState(false);
  const [newCompIcon, setNewCompIcon] = useState("layers");
  const [fCompUid, setFCompUid] = useState("");
  const [fCompRepeatable, setFCompRepeatable] = useState(false);

  // Dynamic zone components set
  const [fDzComponents, setFDzComponents] = useState<Set<string>>(new Set());

  const targetSchemaForWizard: ContentTypeSchema | null = useMemo(() => {
    if (!fieldTargetUid) return draft;
    if (draft && fieldTargetUid === draft.uid) return draft;
    return (
      dirtyComponents[fieldTargetUid] ??
      allSchemas.find((s) => s.uid === fieldTargetUid) ??
      draft
    );
  }, [fieldTargetUid, draft, dirtyComponents, allSchemas]);

  const openFieldPaletteForTarget = (targetUid: string, headerLabel: string) => {
    setFieldTargetUid(targetUid);
    setFieldTargetHeaderLabel(headerLabel);
    setEditingFieldIdx(null);
    setPaletteTab("default");
    setWizardStep("palette");
    setWizardOpen(true);
  };

  const selectPaletteCard = (choice: PaletteFieldChoice) => {
    setChosenChoice(choice);
    setConfigTab("basic");
    setFName("");
    setFRequired(false);
    setFUnique(false);
    setFLocalized(Boolean(targetSchemaForWizard?.i18nEnabled));
    setFPrivate(false);
    setFMinEnabled(false);
    setFMaxEnabled(false);
    setFMinVal("");
    setFMaxVal("");
    setFRegex("");
    setFEnumRaw("option_a\noption_b");
    setFTargetField(
      targetSchemaForWizard?.fields.find((f) => f.fieldType === "string")?.name ?? "",
    );
    setFMediaMultiple(false);
    setFRelKind("manyToOne");
    setFRelTarget(catalogQuery.data?.contentTypes[0]?.uid ?? "");
    setConditionOpen(false);
    setCondDependsOn("");
    setCondOperator("is");
    setCondValue("true");

    // Map high-level Strapi card choice to initial FieldType
    switch (choice) {
      case "text":
        setFSubType("string");
        break;
      case "boolean":
        setFSubType("boolean");
        break;
      case "blocks":
        setFSubType("blocks");
        break;
      case "json":
        setFSubType("json");
        break;
      case "number":
        setFSubType("integer");
        break;
      case "email":
        setFSubType("email");
        break;
      case "date":
        setFSubType("datetime");
        break;
      case "password":
        setFSubType("password");
        break;
      case "media":
        setFSubType("media");
        break;
      case "enumeration":
        setFSubType("enumeration");
        break;
      case "relation":
        setFSubType("relation");
        break;
      case "richtext":
        setFSubType("richtext");
        break;
      case "uid":
        setFSubType("uid");
        break;
      case "component":
        setFSubType("component");
        setCompMode(effectiveComponents.length > 0 ? "existing" : "create");
        setNewCompDisplayName("");
        setNewCompCategory("");
        setNewCompIcon("layers");
        setFCompUid(effectiveComponents[0]?.uid ?? "");
        setFCompRepeatable(false);
        break;
      case "dynamiczone":
        setFSubType("dynamiczone");
        setFDzComponents(new Set());
        break;
    }

    setWizardStep("config");
  };

  const openEditExistingField = (
    targetUid: string,
    headerLabel: string,
    idx: number,
    f: FieldDefinition,
  ) => {
    setFieldTargetUid(targetUid);
    setFieldTargetHeaderLabel(headerLabel);
    setEditingFieldIdx(idx);
    setConfigTab("basic");

    // Reverse-map FieldType -> PaletteFieldChoice
    const reverseChoice: PaletteFieldChoice =
      f.fieldType === "string" || f.fieldType === "text"
        ? "text"
        : f.fieldType === "integer" ||
            f.fieldType === "biginteger" ||
            f.fieldType === "float" ||
            f.fieldType === "decimal"
          ? "number"
          : f.fieldType === "date" || f.fieldType === "datetime" || f.fieldType === "time"
            ? "date"
            : f.fieldType === "custom"
              ? "json"
              : (f.fieldType as PaletteFieldChoice);

    setChosenChoice(reverseChoice);
    setFSubType(f.fieldType);
    setFName(f.name);
    setFRequired(Boolean(f.required));
    setFUnique(Boolean(f.unique));
    setFLocalized(Boolean(f.localized));
    setFPrivate(Boolean(f.private));

    const minV = f.validation?.minLength ?? f.validation?.min ?? f.component?.min;
    const maxV = f.validation?.maxLength ?? f.validation?.max ?? f.component?.max;
    setFMinEnabled(minV !== undefined);
    setFMaxEnabled(maxV !== undefined);
    setFMinVal(minV !== undefined ? String(minV) : "");
    setFMaxVal(maxV !== undefined ? String(maxV) : "");
    setFRegex(f.validation?.regex ?? "");
    setFEnumRaw((f.validation?.enumValues ?? []).join("\n"));
    setFTargetField(f.validation?.targetField ?? "");
    setFMediaMultiple(Boolean(f.validation?.multiple));
    setFRelKind(f.relation?.relationType ?? "manyToOne");
    setFRelTarget(f.relation?.targetUid ?? "");
    setCompMode("existing");
    setFCompUid(f.component?.componentUid ?? "");
    setFCompRepeatable(Boolean(f.component?.repeatable));
    setFDzComponents(new Set(f.component?.components ?? []));

    const visRule = f.validation?.conditions?.visible;
    if (visRule?.field) {
      setConditionOpen(true);
      setCondDependsOn(visRule.field);
      if (visRule.ne !== undefined) {
        setCondOperator("isNot");
        setCondValue(String(visRule.ne));
      } else {
        setCondOperator("is");
        setCondValue(String(visRule.eq ?? "true"));
      }
    } else {
      setConditionOpen(false);
      setCondDependsOn("");
    }

    setWizardStep("config");
    setWizardOpen(true);
  };

  // Open Dynamic Zone's "Add components to the zone" directly from inline "+ Add a component" tile
  const openAddComponentToDzInline = (fieldIdx: number, dzField: FieldDefinition) => {
    if (!draft) return;
    setFieldTargetUid(draft.uid);
    setFieldTargetHeaderLabel(draft.displayName);
    setEditingFieldIdx(fieldIdx);
    setChosenChoice("dynamiczone");
    setFSubType("dynamiczone");
    setFName(dzField.name);
    setFRequired(Boolean(dzField.required));
    setFDzComponents(new Set(dzField.component?.components ?? []));
    setWizardStep("dz-pick");
    setWizardOpen(true);
  };

  const applyFieldToTarget = async () => {
    if (!targetSchemaForWizard) return;

    // Handle "Create a new component" inside Component (1/2) step!
    let resolvedCompUid = fCompUid;
    if (fSubType === "component" && compMode === "create" && editingFieldIdx === null) {
      if (!newCompDisplayName.trim()) {
        pushToast({ title: t("Enter a component display name"), tone: "error" });
        return;
      }
      const sing = slugify(newCompDisplayName) || "block";
      const cat = slugify(newCompCategory) || "shared";
      const compUid = `${cat}.${sing}`;
      try {
        const createdComp = await api.createSchema({
          uid: compUid,
          kind: "component",
          category: cat,
          singularName: sing,
          pluralName: `${sing}-items`,
          displayName: newCompDisplayName.trim(),
          description: "",
          icon: newCompIcon,
          draftAndPublish: false,
          i18nEnabled: false,
          fields: [],
        });
        queryClient.invalidateQueries({ queryKey: ["schemas-catalog"] });
        resolvedCompUid = createdComp.uid;
        setFCompUid(createdComp.uid);
        setCompMode("existing");
        if (!fName.trim()) {
          setFName(sing.replace(/-/g, "_"));
          return; // Advance to Step 2/2 so user confirms attribute name & repeatability!
        }
      } catch (err) {
        pushToast({
          title: t("Component creation failed"),
          description: err instanceof Error ? err.message: t("Error"),
          tone: "error",
        });
        return;
      }
    }

    const trimmedName = fName.trim();
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(trimmedName)) {
      pushToast({
        title: t("Invalid attribute name"),
        description: t("No space is allowed — start with a letter and use letters, numbers, or _."),
        tone: "error",
      });
      return;
    }

    const isDup = targetSchemaForWizard.fields.some(
      (f, idx) => idx !== editingFieldIdx && f.name.toLowerCase() === trimmedName.toLowerCase(),
    );
    if (isDup) {
      pushToast({
        title: `Field "${trimmedName}" already exists`,
        tone: "error",
      });
      return;
    }

    // If adding a new Dynamic Zone on Step 1/2, transition to Step 2/2 ("Add components to the zone")
    if (fSubType === "dynamiczone" && wizardStep === "config" && editingFieldIdx === null) {
      setWizardStep("dz-pick");
      return;
    }

    const isStringLike =
      fSubType === "string" || fSubType === "text" || fSubType === "richtext" || fSubType === "uid";
    const isNumeric =
      fSubType === "integer" ||
      fSubType === "biginteger" ||
      fSubType === "float" ||
      fSubType === "decimal";

    const parsedCondVal =
      condValue === "true" ? true : condValue === "false" ? false : condValue;

    const builtField: FieldDefinition = {
      name: trimmedName,
      fieldType: fSubType,
      required: fRequired,
      unique: fUnique,
      localized: targetSchemaForWizard.i18nEnabled ? fLocalized : false,
      private: fPrivate,
      validation: {
        minLength: isStringLike && fMinEnabled && fMinVal ? parseOptionalNumber(fMinVal) : undefined,
        maxLength: isStringLike && fMaxEnabled && fMaxVal ? parseOptionalNumber(fMaxVal) : undefined,
        min: isNumeric && fMinEnabled && fMinVal ? parseOptionalNumber(fMinVal) : undefined,
        max: isNumeric && fMaxEnabled && fMaxVal ? parseOptionalNumber(fMaxVal) : undefined,
        regex: fRegex.trim() || undefined,
        enumValues:
          fSubType === "enumeration"
            ? fEnumRaw
                .split(/[\n,]/)
                .map((s) => s.trim())
                .filter(Boolean)
            : undefined,
        targetField: fSubType === "uid" && fTargetField ? fTargetField : undefined,
        multiple: fSubType === "media" ? fMediaMultiple : undefined,
        conditions:
          conditionOpen && condDependsOn
            ? {
                visible: {
                  field: condDependsOn,
                  ...(condOperator === "is"
                    ? { eq: parsedCondVal }
                    : { ne: parsedCondVal }),
                },
              }
            : undefined,
      },
      relation:
        fSubType === "relation"
          ? {
              relationType: fRelKind,
              targetUid:
                fRelKind === "morphOne" || fRelKind === "morphMany" ? undefined : fRelTarget,
            }
          : undefined,
      component:
        fSubType === "component"
          ? {
              componentUid: resolvedCompUid,
              repeatable: fCompRepeatable,
              min: fMinEnabled && fMinVal ? parseOptionalNumber(fMinVal) : undefined,
              max: fMaxEnabled && fMaxVal ? parseOptionalNumber(fMaxVal) : undefined,
            }
          : fSubType === "dynamiczone"
            ? {
                components: Array.from(fDzComponents),
                min: fMinEnabled && fMinVal ? parseOptionalNumber(fMinVal) : undefined,
                max: fMaxEnabled && fMaxVal ? parseOptionalNumber(fMaxVal) : undefined,
              }
            : undefined,
    };

    const nextFields = [...targetSchemaForWizard.fields];
    if (editingFieldIdx !== null) {
      nextFields[editingFieldIdx] = builtField;
    } else {
      nextFields.push(builtField);
    }

    if (draft && targetSchemaForWizard.uid === draft.uid) {
      updateDraftWithHistory({ ...draft, fields: nextFields });
      if (builtField.fieldType === "dynamiczone" || builtField.fieldType === "component") {
        setExpandedDzName(builtField.name);
      }
    } else {
      setDirtyComponents((prev) => ({
        ...prev,
        [targetSchemaForWizard.uid]: {
          ...targetSchemaForWizard,
          fields: nextFields,
        },
      }));
    }

    setWizardOpen(false);
  };

  // Field / attribute delete confirmation popup state & mutation
  const [pendingFieldDelete, setPendingFieldDelete] = useState<PendingFieldDelete | null>(null);

  const syncUpdatedSchemaIntoCatalog = (saved: ContentTypeSchema) => {
    queryClient.setQueryData<{
      contentTypes: ContentTypeSchema[];
      components: ContentTypeSchema[];
    }>(["schemas-catalog"], (old) => {
      if (!old) return old;
      if (saved.kind === "component") {
        return {
          ...old,
          components: old.components.map((c) => (c.uid === saved.uid ? saved : c)),
        };
      }
      return {
        ...old,
        contentTypes: old.contentTypes.map((ct) => (ct.uid === saved.uid ? saved : ct)),
      };
    });
  };

  const confirmDeleteFieldMut = useMutation({
    mutationFn: async (target: PendingFieldDelete) => {
      if (target.kind === "component-field") {
        const comp = effectiveComponents.find((c) => c.uid === target.compUid);
        if (!comp) throw new Error("Component schema not found");
        const updatedComp = removeFieldAttributeFromSchema(comp, target.fieldIndex);
        const savedComp = await api.updateSchema(updatedComp.uid, updatedComp);
        let savedParent: ContentTypeSchema | null = null;
        if (draft && isMainDirty) {
          savedParent = await api.updateSchema(draft.uid, draft);
        }
        return { kind: target.kind, savedSchema: savedComp, savedParent, label: target.fieldName };
      }

      if (!draft) throw new Error("No active content-type schema selected");

      // Persist any unsaved inline component schemas first so component references validate cleanly
      for (const dirtyComp of Object.values(dirtyComponents)) {
        const savedDirtyComp = await api.updateSchema(dirtyComp.uid, dirtyComp);
        syncUpdatedSchemaIntoCatalog(savedDirtyComp);
      }

      let updatedDraft: ContentTypeSchema;
      if (target.kind === "schema-field") {
        updatedDraft = removeFieldAttributeFromSchema(draft, target.fieldIndex);
      } else {
        // Removing a component from a Dynamic Zone
        if (target.isLastComponent) {
          updatedDraft = removeFieldAttributeFromSchema(draft, target.dzFieldIndex);
        } else {
          const nextFields = structuredClone(draft.fields);
          const dz = nextFields[target.dzFieldIndex];
          if (dz?.component?.components) {
            dz.component.components = dz.component.components.filter(
              (u) => u !== target.compUid,
            );
          }
          updatedDraft = { ...draft, fields: nextFields };
        }
      }

      const savedSchema = await api.updateSchema(updatedDraft.uid, updatedDraft);
      return {
        kind: target.kind,
        savedSchema,
        savedParent: null as ContentTypeSchema | null,
        label: target.kind === "dz-component" ? target.compDisplayName : target.fieldName,
      };
    },
    onSuccess: ({ kind, savedSchema, savedParent, label }) => {
      syncUpdatedSchemaIntoCatalog(savedSchema);
      if (savedParent) {
        syncUpdatedSchemaIntoCatalog(savedParent);
        setDraft(structuredClone(savedParent));
      }
      if (kind === "component-field") {
        setDirtyComponents((prev) => {
          if (!(savedSchema.uid in prev)) return prev;
          const next = { ...prev };
          delete next[savedSchema.uid];
          return next;
        });
      } else {
        setDraft(structuredClone(savedSchema));
        setDirtyComponents({});
        setUndoStack([]);
        setRedoStack([]);
      }
      setPendingFieldDelete(null);
      queryClient.invalidateQueries({ queryKey: ["schemas-catalog"] });
      if (selectedUid) {
        queryClient.invalidateQueries({ queryKey: ["schema-inspection", selectedUid] });
      }
      pushToast({
        title:
          kind === "dz-component"
            ? `Removed "${label}" component`
            : `Deleted "${label}" attribute`,
        tone: "success",
      });
    },
    onError: (e: Error) => {
      pushToast({
        title: t("Failed to delete field attribute"),
        description: e.message,
        tone: "error",
      });
    },
  });

  // Inline Dynamic Zone & Component field handlers (open delete confirmation popup)
  const handleRemoveDzComponent = (fieldIdx: number, compUid: string) => {
    if (!draft) return;
    const dz = draft.fields[fieldIdx];
    const assigned = dz?.component?.components ?? [];
    if (!dz || !assigned.includes(compUid)) return;
    const comp = effectiveComponents.find((c) => c.uid === compUid);
    setPendingFieldDelete({
      kind: "dz-component",
      dzFieldIndex: fieldIdx,
      dzFieldName: dz.name,
      compUid,
      compDisplayName: comp?.displayName ?? compUid,
      isLastComponent: assigned.length <= 1,
    });
  };

  const handleDeleteNestedComponentField = (compUid: string, cfIdx: number) => {
    const comp = effectiveComponents.find((c) => c.uid === compUid);
    const cf = comp?.fields[cfIdx];
    if (!comp || !cf) return;
    setPendingFieldDelete({
      kind: "component-field",
      compUid,
      fieldIndex: cfIdx,
      fieldName: cf.name,
      schemaDisplayName: comp.displayName,
    });
  };

  const handleDragEndMainFields = (ev: DragEndEvent) => {
    if (!draft) return;
    const { active, over } = ev;
    if (!over || active.id === over.id) return;
    const oldIdx = draft.fields.findIndex((f) => f.name === String(active.id));
    const newIdx = draft.fields.findIndex((f) => f.name === String(over.id));
    if (oldIdx !== -1 && newIdx !== -1) {
      updateDraftWithHistory({
        ...draft,
        fields: arrayMove(draft.fields, oldIdx, newIdx),
      });
    }
  };

  // ==========================================================================
  // Filtered Sidebar Lists
  // ==========================================================================

  const q = sidebarSearch.trim().toLowerCase();

  const allCollectionTypes = (catalogQuery.data?.contentTypes ?? []).filter(
    (s) => s.kind === "collectionType",
  );
  const allSingleTypes = (catalogQuery.data?.contentTypes ?? []).filter(
    (s) => s.kind === "singleType",
  );

  const filteredCollectionTypes = useMemo(
    () =>
      q
        ? allCollectionTypes.filter((s) => s.displayName.toLowerCase().includes(q))
        : allCollectionTypes,
    [allCollectionTypes, q],
  );

  const filteredSingleTypes = useMemo(
    () =>
      q
        ? allSingleTypes.filter((s) => s.displayName.toLowerCase().includes(q))
        : allSingleTypes,
    [allSingleTypes, q],
  );

  const componentsByCategory = useMemo(() => {
    const groups = new Map<string, ContentTypeSchema[]>();
    for (const comp of effectiveComponents) {
      if (q && !comp.displayName.toLowerCase().includes(q) && !(comp.category ?? "").toLowerCase().includes(q)) {
        continue;
      }
      const cat = (comp.category || "shared").toLowerCase();
      const arr = groups.get(cat) ?? [];
      arr.push(comp);
      groups.set(cat, arr);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [effectiveComponents, q]);

  const conditionCandidateFields = useMemo(
    () =>
      (targetSchemaForWizard?.fields ?? []).filter(
        (f) =>
          f.name !== fName &&
          (f.fieldType === "boolean" || f.fieldType === "enumeration"),
      ),
    [targetSchemaForWizard, fName],
  );

  const kindFooterNoun =
    draft?.kind === "singleType"
      ? "single type"
      : draft?.kind === "component"
        ? "component"
        : "collection type";

  return (
    <div className="flex min-h-screen bg-[#f6f6f9]">
      {/* =================================================================== */}
      {/* Left 232px Content-Type Builder Sub-Navigation Sidebar              */}
      {/* =================================================================== */}
      <aside className="sticky top-0 flex h-screen w-[232px] shrink-0 flex-col border-r border-[#eaeaef] bg-white select-none">
        {/* Title + Divider */}
        <div className="px-5 pt-5 pb-3.5">
          <h2 className="text-[18px] leading-6 font-bold tracking-[-0.01em] text-[#32324d]">
            {t("Content-Type Builder")}
          </h2>
          <div className="mt-4 h-px w-full bg-[#eaeaef]" />
        </div>

        {/* Save + "..." History Menu Row (matches Screenshot 1) */}
        <div className="flex items-center gap-2 px-4 pb-3">
          <button
            type="button"
            disabled={!isDirty || saveSchemaMut.isPending}
            onClick={() => saveSchemaMut.mutate()}
            className={cn(
              "flex h-8 flex-1 items-center justify-center rounded-[4px] border text-xs font-semibold transition-colors",
              isDirty
                ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
            )}
          >
            {saveSchemaMut.isPending ? "Saving..." : "Save"}
          </button>

          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label={t("Schema change history options")}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:border-[#c0c0cf] hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="start"
                sideOffset={6}
                className="z-50 w-52 rounded-[4px] border border-[#eaeaef] bg-white p-1.5 shadow-[0_4px_16px_rgba(33,33,52,0.12)]"
              >
                <DropdownMenu.Item
                  disabled={undoStack.length === 0}
                  onSelect={handleUndo}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-[#32324d] outline-none hover:bg-[#f6f6f9] data-[disabled]:pointer-events-none data-[disabled]:opacity-45"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#666687]" />
                  <span>{t("Undo last change")}</span>
                </DropdownMenu.Item>

                <DropdownMenu.Item
                  disabled={redoStack.length === 0}
                  onSelect={handleRedo}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-[#32324d] outline-none hover:bg-[#f6f6f9] data-[disabled]:pointer-events-none data-[disabled]:opacity-45"
                >
                  <RotateCw className="h-3.5 w-3.5 text-[#666687]" />
                  <span>{t("Redo last change")}</span>
                </DropdownMenu.Item>

                <div className="my-1 h-px bg-[#eaeaef]" />

                <DropdownMenu.Item
                  disabled={!isDirty}
                  onSelect={handleDiscardChanges}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs font-medium text-[#d02b20] outline-none hover:bg-[#fcecea] data-[disabled]:pointer-events-none data-[disabled]:opacity-45"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{t("Discard last changes")}</span>
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>

        {/* Sidebar Search Input */}
        <div className="px-4 pb-4">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#8e8ea9]" />
            <input
              type="text"
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              placeholder={t("Search")}
              aria-label={t("Search schemas")}
              className="h-8 w-full rounded-[4px] border border-[#dcdce4] bg-white pr-7 pl-8 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
            />
            {sidebarSearch && (
              <button
                type="button"
                onClick={() => setSidebarSearch("")}
                className="absolute right-2 text-[#8e8ea9] hover:text-[#32324d] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Sections: COLLECTION TYPES, SINGLE TYPES, COMPONENTS */}
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
          {/* 1. COLLECTION TYPES */}
          <div>
            <div className="mb-2 flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold tracking-[0.05em] text-[#666687] uppercase">
                  {t("Collection Types")}
                </span>
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-[4px] bg-[#eaeaef] px-1.5 text-[11px] font-semibold text-[#666687]">
                  {allCollectionTypes.length}
                </span>
              </div>

              {/* "+" Popover: New Collection-Type | New folder (Screenshot 2) */}
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    aria-label={t("Create collection type or folder")}
                    className="inline-flex h-6 w-6 items-center justify-center rounded text-[#666687] hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={4}
                    className="z-50 w-48 rounded-[4px] border border-[#eaeaef] bg-white p-1.5 shadow-[0_4px_16px_rgba(33,33,52,0.12)]"
                  >
                    <DropdownMenu.Item
                      onSelect={() => openCreateModal("collectionType")}
                      className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-[#32324d] outline-none hover:bg-[#f6f6f9]"
                    >
                      <FileIcon className="h-3.5 w-3.5 text-[#8e8ea9]" />
                      <span>{t("New Collection-Type")}</span>
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() => setFolderModalKind("collection")}
                      className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-[#32324d] outline-none hover:bg-[#f6f6f9]"
                    >
                      <Folder className="h-3.5 w-3.5 text-[#8e8ea9]" />
                      <span>{t("New folder")}</span>
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>

            {customFolders.collection.map((folder) => (
              <div
                key={`cf-${folder}`}
                className="flex items-center gap-2 px-3 py-1.5 text-[13px] text-[#666687]"
              >
                <Folder className="h-3.5 w-3.5 text-[#8e8ea9]" />
                <span className="truncate">{folder}</span>
              </div>
            ))}

            <ul className="space-y-0.5">
              {filteredCollectionTypes.map((ct) => {
                const active = ct.uid === selectedUid;
                return (
                  <li key={ct.uid}>
                    <button
                      type="button"
                      onClick={() => selectSchemaSafely(ct.uid)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-[4px] px-3 py-2 text-left text-[13px] transition-colors cursor-pointer",
                        active
                          ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                          : "font-normal text-[#32324d] hover:bg-[#f6f6f9]",
                      )}
                    >
                      <span
                        className={cn(
                          "h-1 w-1 shrink-0 rounded-full",
                          active ? "bg-[#b7410e]" : "bg-[#666687]",
                        )}
                      />
                      <span className="truncate">{ct.displayName}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* 2. SINGLE TYPES */}
          <div>
            <div className="mb-2 flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold tracking-[0.05em] text-[#666687] uppercase">
                  {t("Single Types")}
                </span>
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-[4px] bg-[#eaeaef] px-1.5 text-[11px] font-semibold text-[#666687]">
                  {allSingleTypes.length}
                </span>
              </div>

              {/* "+" Popover: New Single-Type | New folder (Screenshot 3) */}
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    aria-label={t("Create single type or folder")}
                    className="inline-flex h-6 w-6 items-center justify-center rounded text-[#666687] hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={4}
                    className="z-50 w-48 rounded-[4px] border border-[#eaeaef] bg-white p-1.5 shadow-[0_4px_16px_rgba(33,33,52,0.12)]"
                  >
                    <DropdownMenu.Item
                      onSelect={() => openCreateModal("singleType")}
                      className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-[#32324d] outline-none hover:bg-[#f6f6f9]"
                    >
                      <FileIcon className="h-3.5 w-3.5 text-[#8e8ea9]" />
                      <span>{t("New Single-Type")}</span>
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() => setFolderModalKind("single")}
                      className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-xs text-[#32324d] outline-none hover:bg-[#f6f6f9]"
                    >
                      <Folder className="h-3.5 w-3.5 text-[#8e8ea9]" />
                      <span>{t("New folder")}</span>
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>

            {customFolders.single.map((folder) => (
              <div
                key={`sf-${folder}`}
                className="flex items-center gap-2 px-3 py-1.5 text-[13px] text-[#666687]"
              >
                <Folder className="h-3.5 w-3.5 text-[#8e8ea9]" />
                <span className="truncate">{folder}</span>
              </div>
            ))}

            <ul className="space-y-0.5">
              {filteredSingleTypes.map((st) => {
                const active = st.uid === selectedUid;
                return (
                  <li key={st.uid}>
                    <button
                      type="button"
                      onClick={() => selectSchemaSafely(st.uid)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-[4px] px-3 py-2 text-left text-[13px] transition-colors cursor-pointer",
                        active
                          ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                          : "font-normal text-[#32324d] hover:bg-[#f6f6f9]",
                      )}
                    >
                      <span
                        className={cn(
                          "h-1 w-1 shrink-0 rounded-full",
                          active ? "bg-[#b7410e]" : "bg-[#666687]",
                        )}
                      />
                      <span className="truncate">{st.displayName}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* 3. COMPONENTS */}
          <div>
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[11px] font-bold tracking-[0.05em] text-[#666687] uppercase">
                {t("Components")}
              </span>

              <button
                type="button"
                onClick={() => openCreateModal("component")}
                aria-label={t("Create a component")}
                className="inline-flex h-6 w-6 items-center justify-center rounded text-[#666687] hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            </div>

            {componentsByCategory.length === 0 ? (
              <p className="px-3 py-1 text-xs text-[#8e8ea9]">{t("No components yet")}</p>
            ) : (
              <div className="space-y-1">
                {componentsByCategory.map(([cat, list]) => {
                  const isOpen = expandedCategories.has(cat) || Boolean(q);
                  return (
                    <div key={cat}>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCategories((prev) => {
                            const next = new Set(prev);
                            if (next.has(cat)) next.delete(cat);
                            else next.add(cat);
                            return next;
                          })
                        }
                        className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[13px] font-medium text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-[#8e8ea9]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-[#8e8ea9]" />
                        )}
                        <span className="truncate">{capitalize(cat)}</span>
                      </button>

                      {isOpen && (
                        <ul className="mt-0.5 space-y-0.5 pl-4">
                          {list.map((comp) => {
                            const active = comp.uid === selectedUid;
                            return (
                              <li key={comp.uid}>
                                <button
                                  type="button"
                                  onClick={() => selectSchemaSafely(comp.uid)}
                                  className={cn(
                                    "flex w-full items-center gap-2.5 rounded-[4px] px-3 py-1.5 text-left text-[13px] transition-colors cursor-pointer",
                                    active
                                      ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                                      : "font-normal text-[#32324d] hover:bg-[#f6f6f9]",
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "h-1 w-1 shrink-0 rounded-full",
                                      active ? "bg-[#b7410e]" : "bg-[#666687]",
                                    )}
                                  />
                                  <span className="truncate">{comp.displayName}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </nav>
      </aside>

      {/* =================================================================== */}
      {/* Right Main Content-Type Builder Canvas                              */}
      {/* =================================================================== */}
      <div className="min-w-0 flex-1 px-8 py-8 lg:px-12">
        <div className="mx-auto max-w-[1320px]">
          {!draft ? (
            <div className="flex flex-col items-center justify-center rounded-[4px] border border-[#eaeaef] bg-white px-6 py-20 text-center shadow-[0_1px_4px_rgba(33,33,52,0.06)]">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#fdf2ed] text-[#b7410e]">
                <Layers className="h-6 w-6" />
              </div>
              <h1 className="text-lg font-bold text-[#32324d]">{t("No content types defined yet")}</h1>
              <p className="mt-1 max-w-md text-[13px] text-[#666687]">
                {t("Create your first Collection-Type, Single-Type, or reusable Component to begin modeling your API.")}
              </p>
              <button
                type="button"
                onClick={() => openCreateModal("collectionType")}
                className="mt-5 inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white hover:bg-[#9a350a] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{t("Create new collection type")}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-7">
              {/* Top Header Row: Title (left) | Globe + Configure the view + Edit + Add another field (right) */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-[28px] leading-[1.22] font-bold tracking-[-0.02em] text-[#32324d]">
                    {draft.displayName}
                  </h1>
                  {draft.description && (
                    <p className="mt-1 text-[14px] text-[#666687]">{draft.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* i18n Globe Quick Toggle Button */}
                  {draft.kind !== "component" && (
                    <Tooltip
                      content={
                        draft.i18nEnabled
                          ? "Internationalization enabled"
                          : "Internationalization disabled (click Edit to enable)"
                      }
                    >
                      <button
                        type="button"
                        onClick={() => openEditSchemaModal("advanced")}
                        aria-label={t("Internationalization settings")}
                        className={cn(
                          "inline-flex h-9 w-9 items-center justify-center rounded-[4px] border bg-white transition-colors cursor-pointer",
                          draft.i18nEnabled
                            ? "border-[#f4cab6] text-[#b7410e]"
                            : "border-[#dcdce4] text-[#666687] hover:bg-[#f6f6f9]",
                        )}
                      >
                        <Globe className="h-4 w-4" />
                      </button>
                    </Tooltip>
                  )}

                  {/* Configure the view Button (navigates to Screenshots 11 & 12) */}
                  {draft.kind !== "component" && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/content-manager/${encodeURIComponent(draft.uid)}/configurations/edit`,
                        )
                      }
                      className="inline-flex h-9 items-center gap-2 rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-xs font-semibold text-[#32324d] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-colors hover:border-[#c0c0cf] hover:bg-[#f6f6f9] cursor-pointer"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#666687]" />
                      <span>{t("Configure the view")}</span>
                    </button>
                  )}

                  {/* Edit Schema Button */}
                  <button
                    type="button"
                    onClick={() => openEditSchemaModal("basic")}
                    className="inline-flex h-9 items-center gap-2 rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-xs font-semibold text-[#32324d] shadow-[0_1px_2px_rgba(33,33,52,0.04)] transition-colors hover:border-[#c0c0cf] hover:bg-[#f6f6f9] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#32324d]" />
                    <span>{t("Edit")}</span>
                  </button>

                  {/* "+ Add another field" Lavender Secondary Button */}
                  <button
                    type="button"
                    onClick={() =>
                      openFieldPaletteForTarget(
                        draft.uid,
                        draft.kind === "component"
                          ? `${draft.displayName} (${capitalize(draft.category ?? "Shared")} - ${draft.displayName})`
                          : draft.displayName,
                      )
                    }
                    className="inline-flex h-9 items-center gap-2 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-3.5 text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#fbe5da] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
                    <span>{t("Add another field")}</span>
                  </button>
                </div>
              </div>

              {/* Main Schema Field Table Card */}
              <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.06)]">
                {draft.fields.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <p className="text-[14px] font-semibold text-[#32324d]">
                      Add your first field to this {kindFooterNoun}
                    </p>
                    <p className="mt-1 text-xs text-[#666687]">
                      {t("Choose from Text, Rich text (Blocks), Media, Relations, Components, or Dynamic Zones.")}
                    </p>
                  </div>
                ) : (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEndMainFields}
                  >
                    <SortableContext
                      items={draft.fields.map((f) => f.name)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="divide-y divide-[#f0f0f5]">
                        {draft.fields.map((field, idx) => (
                          <SortableFieldRow
                            key={field.name}
                            field={field}
                            index={idx}
                            allComponents={effectiveComponents}
                            expandedDzName={expandedDzName}
                            selectedDzCompByField={selectedDzCompByField}
                            onToggleDzExpand={(name) =>
                              setExpandedDzName((cur) => (cur === name ? null : name))
                            }
                            onSelectDzComponent={(dzName, compUid) =>
                              setSelectedDzCompByField((prev) => ({
                                ...prev,
                                [dzName]: compUid,
                              }))
                            }
                            onRemoveDzComponent={handleRemoveDzComponent}
                            onOpenAddComponentToDz={openAddComponentToDzInline}
                            onAddFieldToComponent={(compUid) => {
                              const comp = effectiveComponents.find((c) => c.uid === compUid);
                              openFieldPaletteForTarget(
                                compUid,
                                comp
                                  ? `${comp.displayName} (${capitalize(comp.category ?? "Shared")} - ${comp.displayName})`
                                  : compUid,
                              );
                            }}
                            onEditComponentField={(compUid, cfIdx, cf) => {
                              const comp = effectiveComponents.find((c) => c.uid === compUid);
                              openEditExistingField(
                                compUid,
                                comp ? comp.displayName : compUid,
                                cfIdx,
                                cf,
                              );
                            }}
                            onDeleteComponentField={handleDeleteNestedComponentField}
                            onEditField={() =>
                              openEditExistingField(draft.uid, draft.displayName, idx, field)
                            }
                            onDeleteField={() => {
                              setPendingFieldDelete({
                                kind: "schema-field",
                                fieldIndex: idx,
                                fieldName: field.name,
                                schemaDisplayName: draft.displayName,
                              });
                            }}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                )}

                {/* Bottom Full-Width Lavender Bar: "+ Add another field to this <kind>" */}
                <button
                  type="button"
                  onClick={() =>
                    openFieldPaletteForTarget(
                      draft.uid,
                      draft.kind === "component"
                        ? `${draft.displayName} (${capitalize(draft.category ?? "Shared")} - ${draft.displayName})`
                        : draft.displayName,
                    )
                  }
                  className="flex w-full items-center gap-3 border-t border-[#fbe5da] bg-[#fdf2ed] px-5 py-3.5 text-left text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#e6e6ff] cursor-pointer"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f4cab6] text-[#b7410e]">
                    <Plus className="h-3 w-3" strokeWidth={2.6} />
                  </span>
                  <span>Add another field to this {kindFooterNoun}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODAL A: Create Collection-Type / Single-Type / Component           */}
      {/* (Matches Screenshots 1, 2, 4 & 5 pixel-for-pixel)                   */}
      {/* =================================================================== */}
      <Dialog
        open={createModalOpen}
        onOpenChange={(open) => {
          if (!open) requestCloseCreateModal();
        }}
      >
        <DialogContent
          hideHeader
          title={
            createKind === "component"
              ? "Create a component"
              : createKind === "singleType"
                ? "Create a single type"
                : "Create a collection type"
          }
          className="max-w-[760px] p-0 overflow-hidden"
        >
          {/* Custom Strapi Modal Header with CT / ST / Component Badge */}
          <div className="flex items-center justify-between border-b border-[#eaeaef] px-6 py-4">
            <div className="flex items-center gap-2.5">
              <SchemaKindBadge kind={createKind} />
              <span className="text-[14px] font-bold text-[#32324d]">
                {createKind === "component"
                  ? "Create a component"
                  : createKind === "singleType"
                    ? "Create a single type"
                    : "Create a collection type"}
              </span>
            </div>
            <button
              type="button"
              onClick={requestCloseCreateModal}
              aria-label={t("Close modal")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#eaeaef] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (createDisplayName.trim()) createSchemaMut.mutate();
            }}
          >
            <div className="px-8 py-7">
              {/* Configurations Header + BASIC SETTINGS / ADVANCED SETTINGS Tabs */}
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#eaeaef]">
                <div className="pb-3.5">
                  <h3 className="text-[18px] font-bold text-[#32324d]">{t("Configurations")}</h3>
                  <p className="mt-0.5 text-xs text-[#666687]">{t("A type for modeling data")}</p>
                </div>

                <div className="flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => setCreateTab("basic")}
                    className={cn(
                      "relative pb-3.5 text-[11px] font-bold tracking-[0.06em] uppercase cursor-pointer",
                      createTab === "basic"
                        ? "text-[#b7410e]"
                        : "text-[#666687] hover:text-[#32324d]",
                    )}
                  >
                    Basic settings
                    {createTab === "basic" && (
                      <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setCreateTab("advanced")}
                    className={cn(
                      "relative pb-3.5 text-[11px] font-bold tracking-[0.06em] uppercase cursor-pointer",
                      createTab === "advanced"
                        ? "text-[#b7410e]"
                        : "text-[#666687] hover:text-[#32324d]",
                    )}
                  >
                    Advanced settings
                    {createTab === "advanced" && (
                      <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
                    )}
                  </button>
                </div>
              </div>

              {createTab === "basic" ? (
                <div className="mt-6 space-y-5">
                  {createKind === "component" ? (
                    <>
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                            {t("Display name")}
                          </label>
                          <input
                            type="text"
                            required
                            autoFocus
                            value={createDisplayName}
                            onChange={(e) => handleCreateDisplayName(e.target.value)}
                            className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-2 focus:ring-[#b7410e]/20 focus:outline-none"
                          />
                        </div>

                        {createKind === "component" && (
                          <div className="relative">
                            <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                              {t("Select a category or enter a name to create a new one")}
                            </label>
                            <div className="relative">
                              <input
                                type="text"
                                value={createCategory}
                                onFocus={() => setCategoryMenuOpen(true)}
                                onBlur={() => setTimeout(() => setCategoryMenuOpen(false), 150)}
                                onChange={(e) => {
                                  setCreateCategory(e.target.value);
                                  setCategoryMenuOpen(true);
                                }}
                                placeholder={t("Select or enter a value")}
                                className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white pr-9 pl-3.5 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] focus:border-[#b7410e] focus:ring-2 focus:ring-[#b7410e] focus:outline-none"
                              />
                              <ChevronDown className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-[#666687]" />
                            </div>

                            {categoryMenuOpen && (
                              <div className="absolute right-0 left-0 z-50 mt-1 max-h-40 overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg">
                                {existingCategories.map((cat) => (
                                  <button
                                    key={cat}
                                    type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setCreateCategory(cat);
                                      setCategoryMenuOpen(false);
                                    }}
                                    className={cn(
                                      "flex w-full items-center rounded-[4px] px-3 py-2 text-left text-[13px] cursor-pointer",
                                      createCategory.toLowerCase() === cat
                                        ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                                        : "text-[#32324d] hover:bg-[#f6f6f9]",
                                    )}
                                  >
                                    {cat}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Icon Grid */}
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                          {t("Icon")}
                        </label>
                        <div className="grid max-h-40 grid-cols-12 gap-2 overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-[#f6f6f9]/80 p-3 sm:grid-cols-16">
                          {COMPONENT_ICON_GALLERY.map(({ id, Icon }) => {
                            const selected = createIcon === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setCreateIcon(id)}
                                className={cn(
                                  "flex h-7 w-7 items-center justify-center rounded-[4px] transition-colors cursor-pointer",
                                  selected
                                    ? "bg-[#212134] text-white"
                                    : "text-[#8e8ea9] hover:bg-[#eaeaef] hover:text-[#32324d]",
                                )}
                              >
                                <Icon className="h-4 w-4" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  ) : (
                    /* Exact 2x2 Grid matching Screenshot 1:
                       Row 1: Display name (left) | API ID (Singular) + helper (right)
                       Row 2: Select a folder or enter a value to create a new one (left) | API ID (Plural) (right) */
                    <div className="grid grid-cols-1 items-start gap-x-6 gap-y-5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                          {t("Display name")}
                        </label>
                        <input
                          type="text"
                          required
                          autoFocus
                          value={createDisplayName}
                          onChange={(e) => handleCreateDisplayName(e.target.value)}
                          className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-2 focus:ring-[#b7410e]/25 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                          {t("API ID (Singular)")}
                        </label>
                        <input
                          type="text"
                          required
                          value={createSingular}
                          onChange={(e) => setCreateSingular(slugify(e.target.value))}
                          className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-2 focus:ring-[#b7410e]/25 focus:outline-none"
                        />
                        <p className="mt-1.5 text-[12px] leading-snug text-[#666687]">
                          {t("The UID is used to generate the API routes and databases tables/collections")}
                        </p>
                      </div>

                      <div className="relative">
                        <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                          {t("Select a folder or enter a value to create a new one")}
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            value={createFolder}
                            onFocus={() => setFolderDropdownOpen(true)}
                            onBlur={() => setTimeout(() => setFolderDropdownOpen(false), 150)}
                            onChange={(e) => {
                              setCreateFolder(e.target.value);
                              setFolderDropdownOpen(true);
                            }}
                            placeholder={t("Select or enter a value")}
                            className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white pr-9 pl-3.5 text-[13px] text-[#32324d] placeholder:text-[#666687] focus:border-[#b7410e] focus:ring-2 focus:ring-[#b7410e] focus:outline-none"
                          />
                          <ChevronDown className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-[#666687]" />
                        </div>
                        {folderDropdownOpen &&
                          (createKind === "collectionType"
                            ? customFolders.collection
                            : customFolders.single
                          ).length > 0 && (
                            <div className="absolute right-0 left-0 z-50 mt-1 max-h-36 overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg">
                              {(createKind === "collectionType"
                                ? customFolders.collection
                                : customFolders.single
                              ).map((fld) => (
                                <button
                                  key={fld}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    setCreateFolder(fld);
                                    setFolderDropdownOpen(false);
                                  }}
                                  className="flex w-full items-center rounded-[4px] px-3 py-1.5 text-left text-[13px] text-[#32324d] hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                                >
                                  {fld}
                                </button>
                              ))}
                            </div>
                          )}
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                          {t("API ID (Plural)")}
                        </label>
                        <input
                          type="text"
                          required
                          value={createPlural}
                          onChange={(e) => setCreatePlural(slugify(e.target.value))}
                          className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-2 focus:ring-[#b7410e]/25 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Exact Side-by-Side Unboxed Checkboxes matching Screenshot 2 */
                <div className="mt-6 py-2">
                  {createKind === "component" ? (
                    <p className="py-4 text-xs text-[#666687]">
                      {t("Components automatically inherit Draft & Publish and localization behavior from the parent content-type.")}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
                      <div>
                        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#32324d]">
                          <Checkbox
                            checked={createDraftPub}
                            onCheckedChange={(v) => setCreateDraftPub(Boolean(v))}
                            className="h-[18px] w-[18px] rounded-[4px] border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                          />
                          <span>{t("Draft & publish")}</span>
                        </label>
                        <p className="mt-2 text-xs leading-relaxed text-[#666687]">
                          {t("Allows writing a draft version of an entry, before it is published")}
                        </p>
                      </div>

                      <div>
                        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#32324d]">
                          <Checkbox
                            checked={createI18n}
                            onCheckedChange={(v) => setCreateI18n(Boolean(v))}
                            className="h-[18px] w-[18px] rounded-[4px] border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                          />
                          <span>{t("Internationalization")}</span>
                        </label>
                        <p className="mt-2 text-xs leading-relaxed text-[#666687]">
                          {t("Allows translating an entry into different languages")}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer: Cancel (left) | Continue (right lavender button) */}
            <div className="flex items-center justify-between border-t border-[#eaeaef] bg-[#f6f6f9]/80 px-8 py-4">
              <button
                type="button"
                onClick={requestCloseCreateModal}
                className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
              >
                {t("Cancel")}
              </button>

              <button
                type="submit"
                disabled={createSchemaMut.isPending}
                className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-5 text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#fbe5da] disabled:opacity-50 cursor-pointer"
              >
                {createSchemaMut.isPending ? "Creating..." : "Continue"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* =================================================================== */}
      {/* MODAL B: Multi-Step Field Selector & Configuration Wizard           */}
      {/* (Matches Screenshot 4 & earlier screenshots pixel-for-pixel)        */}
      {/* =================================================================== */}
      <Dialog
        open={wizardOpen}
        onOpenChange={(open) => {
          if (!open) {
            if (wizardStep !== "palette" && Boolean(fName.trim()) && editingFieldIdx === null) {
              setDiscardCloseTarget("wizard");
            } else {
              setWizardOpen(false);
            }
          }
        }}
      >
        <DialogContent
          hideHeader
          title={fieldTargetHeaderLabel || "Select a field"}
          className="max-w-[780px] p-0 overflow-hidden"
        >
          {/* Custom Strapi Wizard Top Header with ST / CT / Component Badge */}
          <div className="flex items-center justify-between border-b border-[#eaeaef] px-6 py-4">
            <div className="flex items-center gap-2.5">
              {wizardStep !== "palette" && editingFieldIdx === null && (
                <button
                  type="button"
                  onClick={() =>
                    wizardStep === "dz-pick" ? setWizardStep("config") : setWizardStep("palette")
                  }
                  aria-label={t("Back to field types")}
                  className="mr-1 inline-flex h-7 w-7 items-center justify-center rounded text-[#b7410e] hover:bg-[#fdf2ed] cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}

              {wizardStep === "palette" ? (
                <SchemaKindBadge kind={targetSchemaForWizard?.kind ?? "collectionType"} />
              ) : (
                <FieldTypeBadge fieldType={fSubType} />
              )}

              <span className="text-[14px] font-bold text-[#32324d]">
                {fieldTargetHeaderLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                if (wizardStep !== "palette" && Boolean(fName.trim()) && editingFieldIdx === null) {
                  setDiscardCloseTarget("wizard");
                } else {
                  setWizardOpen(false);
                }
              }}
              aria-label={t("Close modal")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#eaeaef] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* STEP 1: Field Type Palette (Screenshot 4) */}
          {wizardStep === "palette" && (
            <div className="px-8 py-6">
              <div className="flex items-end justify-between border-b border-[#eaeaef]">
                <h3 className="pb-3.5 text-[18px] font-bold text-[#32324d]">
                  Select a field for your{" "}
                  {targetSchemaForWizard?.kind === "component"
                    ? "component"
                    : targetSchemaForWizard?.kind === "singleType"
                      ? "single type"
                      : "collection type"}
                </h3>

                <div className="flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => setPaletteTab("default")}
                    className={cn(
                      "relative pb-3.5 text-[11px] font-bold tracking-[0.06em] uppercase cursor-pointer",
                      paletteTab === "default"
                        ? "text-[#b7410e]"
                        : "text-[#666687] hover:text-[#32324d]",
                    )}
                  >
                    Default
                    {paletteTab === "default" && (
                      <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaletteTab("custom")}
                    className={cn(
                      "relative pb-3.5 text-[11px] font-bold tracking-[0.06em] uppercase cursor-pointer",
                      paletteTab === "custom"
                        ? "text-[#b7410e]"
                        : "text-[#666687] hover:text-[#32324d]",
                    )}
                  >
                    Custom
                    {paletteTab === "custom" && (
                      <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
                    )}
                  </button>
                </div>
              </div>

              {paletteTab === "default" ? (
                <div className="mt-5 max-h-[66vh] space-y-5 overflow-y-auto pr-1">
                  {/* Scalar & Reference Fields Grid */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {DEFAULT_FIELD_CARDS.filter(
                      (c) =>
                        c.choice !== "component" &&
                        c.choice !== "dynamiczone" &&
                        !(targetSchemaForWizard?.kind === "component" && c.hideInComponent),
                    ).map((card) => (
                      <button
                        key={card.choice}
                        type="button"
                        onClick={() => selectPaletteCard(card.choice)}
                        className="flex items-center gap-3.5 rounded-[4px] border border-[#eaeaef] bg-white px-4 py-3.5 text-left transition-all hover:border-[#f4cab6] hover:bg-[#fafafd] hover:shadow-[0_1px_4px_rgba(33,33,52,0.06)] cursor-pointer"
                      >
                        <span
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border",
                            card.badgeBg,
                            card.badgeBorder,
                            card.badgeText,
                          )}
                        >
                          {card.renderGlyph()}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-[#32324d]">{card.title}</div>
                          <div className="truncate text-xs text-[#666687]">{card.description}</div>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Subtle Horizontal Divider + Structural Fields (Component & Dynamic zone) matching Screenshot 4 */}
                  <div className="h-px bg-[#f0f0f5]" />

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {DEFAULT_FIELD_CARDS.filter(
                      (c) =>
                        (c.choice === "component" || c.choice === "dynamiczone") &&
                        !(targetSchemaForWizard?.kind === "component" && c.hideInComponent),
                    ).map((card) => (
                      <button
                        key={card.choice}
                        type="button"
                        onClick={() => selectPaletteCard(card.choice)}
                        className="flex items-center gap-3.5 rounded-[4px] border border-[#eaeaef] bg-white px-4 py-3.5 text-left transition-all hover:border-[#f4cab6] hover:bg-[#fafafd] hover:shadow-[0_1px_4px_rgba(33,33,52,0.06)] cursor-pointer"
                      >
                        <span
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border",
                            card.badgeBg,
                            card.badgeBorder,
                            card.badgeText,
                          )}
                        >
                          {card.renderGlyph()}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-[#32324d]">{card.title}</div>
                          <div className="truncate text-xs text-[#666687]">{card.description}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                /* CUSTOM Tab Empty State (Screenshot 7) */
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <svg
                    width="96"
                    height="80"
                    viewBox="0 0 88 72"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                    className="mb-4"
                  >
                    <rect x="8" y="25" width="22" height="3.5" rx="1.75" fill="#EAEAEF" />
                    <rect x="4" y="34" width="26" height="3.5" rx="1.75" fill="#DCDCE4" />
                    <rect x="13" y="43" width="18" height="3.5" rx="1.75" fill="#EAEAEF" />
                    <rect x="60" y="31" width="19" height="3.5" rx="1.75" fill="#EAEAEF" />
                    <rect x="62" y="40" width="14" height="3.5" rx="1.75" fill="#fdf2ed" />
                    <rect
                      x="26"
                      y="16"
                      width="30"
                      height="38"
                      rx="3"
                      fill="#fdf2ed"
                      stroke="#9795FF"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M34 12H54L62 20V50C62 51.6569 60.6569 53 59 53H34C32.3431 53 31 51.6569 31 50V15C31 13.3431 32.3431 12 34 12Z"
                      fill="#FFFFFF"
                      stroke="#d45c2a"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M54 12V18C54 19.1046 54.8954 20 56 20H62"
                      stroke="#d45c2a"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <rect x="37" y="26" width="19" height="2.2" rx="1.1" fill="#A5A4FF" />
                    <rect x="37" y="32" width="19" height="2.2" rx="1.1" fill="#C0BFFF" />
                    <rect x="37" y="38" width="15" height="2.2" rx="1.1" fill="#C0BFFF" />
                    <rect x="37" y="44" width="11" height="2.2" rx="1.1" fill="#f4cab6" />
                  </svg>

                  <h4 className="text-[14px] font-medium text-[#666687]">{t("Nothing in here yet.")}</h4>
                  <p className="mt-1.5 text-[13px] text-[#666687]">
                    {t("Find what you are looking for through a wide range of extensions.")}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setWizardOpen(false);
                      navigate("/marketplace");
                    }}
                    className="mt-5 inline-flex h-9 items-center gap-2 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-4 text-xs font-semibold text-[#b7410e] hover:bg-[#fbe5da] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t("Add custom fields")}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 2A: Field Configuration (Screenshots 8, 9, 10) */}
          {wizardStep === "config" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyFieldToTarget();
              }}
            >
              <div className="max-h-[68vh] overflow-y-auto px-7 py-6">
                {/* Header + BASIC SETTINGS / ADVANCED SETTINGS Tabs */}
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#eaeaef]">
                  <div className="pb-3">
                    <h3 className="text-[18px] font-bold text-[#32324d]">
                      {chosenChoice === "component"
                        ? "Add new component (1/2)"
                        : chosenChoice === "dynamiczone"
                          ? "Add new component (/2)"
                          : editingFieldIdx !== null
                            ? `Edit ${fName}`
                            : `Add new ${chosenChoice} field`}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#666687]">
                      {DEFAULT_FIELD_CARDS.find((c) => c.choice === chosenChoice)?.description ??
                        "Configure attribute settings"}
                    </p>
                  </div>

                  <div className="flex items-center gap-6">
                    <button
                      type="button"
                      onClick={() => setConfigTab("basic")}
                      className={cn(
                        "relative pb-3 text-[11px] font-bold tracking-[0.06em] uppercase cursor-pointer",
                        configTab === "basic"
                          ? "text-[#b7410e]"
                          : "text-[#666687] hover:text-[#32324d]",
                      )}
                    >
                      Basic settings
                      {configTab === "basic" && (
                        <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfigTab("advanced")}
                      className={cn(
                        "relative pb-3 text-[11px] font-bold tracking-[0.06em] uppercase cursor-pointer",
                        configTab === "advanced"
                          ? "text-[#b7410e]"
                          : "text-[#666687] hover:text-[#32324d]",
                      )}
                    >
                      Advanced settings
                      {configTab === "advanced" && (
                        <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
                      )}
                    </button>
                  </div>
                </div>

                {configTab === "basic" ? (
                  <div className="mt-5 space-y-5">
                    {/* Special Component (1/2) Wizard Layout (Screenshot 8) */}
                    {chosenChoice === "component" && editingFieldIdx === null ? (
                      <>
                        <div>
                          <div className="mb-2 text-xs font-bold text-[#32324d]">{t("Type")}</div>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {/* Radio Card 1: Create a new component */}
                            <button
                              type="button"
                              onClick={() => setCompMode("create")}
                              className={cn(
                                "flex items-start gap-3 rounded-[4px] border p-4 text-left transition-colors cursor-pointer",
                                compMode === "create"
                                  ? "border-[#f4cab6] bg-[#fdf2ed]"
                                  : "border-[#dcdce4] bg-white hover:bg-[#fafafd]",
                              )}
                            >
                              <span
                                className={cn(
                                  "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                                  compMode === "create"
                                    ? "border-[#b7410e] bg-white"
                                    : "border-[#c0c0cf] bg-white",
                                )}
                              >
                                {compMode === "create" && (
                                  <span className="h-2 w-2 rounded-full bg-[#b7410e]" />
                                )}
                              </span>
                              <div>
                                <div
                                  className={cn(
                                    "text-xs font-bold",
                                    compMode === "create" ? "text-[#b7410e]" : "text-[#32324d]",
                                  )}
                                >
                                  {t("Create a new component")}
                                </div>
                                <p className="mt-1 text-[11px] leading-relaxed text-[#666687]">
                                  A component is shared across types and components, it will be
                                  available and accessible everywhere.
                                </p>
                              </div>
                            </button>

                            {/* Radio Card 2: Use an existing component */}
                            <button
                              type="button"
                              onClick={() => setCompMode("existing")}
                              className={cn(
                                "flex items-start gap-3 rounded-[4px] border p-4 text-left transition-colors cursor-pointer",
                                compMode === "existing"
                                  ? "border-[#f4cab6] bg-[#fdf2ed]"
                                  : "border-[#dcdce4] bg-white hover:bg-[#fafafd]",
                              )}
                            >
                              <span
                                className={cn(
                                  "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                                  compMode === "existing"
                                    ? "border-[#b7410e] bg-white"
                                    : "border-[#c0c0cf] bg-white",
                                )}
                              >
                                {compMode === "existing" && (
                                  <span className="h-2 w-2 rounded-full bg-[#b7410e]" />
                                )}
                              </span>
                              <div>
                                <div
                                  className={cn(
                                    "text-xs font-bold",
                                    compMode === "existing" ? "text-[#b7410e]" : "text-[#32324d]",
                                  )}
                                >
                                  {t("Use an existing component")}
                                </div>
                                <p className="mt-1 text-[11px] leading-relaxed text-[#666687]">
                                  Reuse a component already created to keep your data consistent
                                  across content-types.
                                </p>
                              </div>
                            </button>
                          </div>
                        </div>

                        {compMode === "create" ? (
                          <>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                              <div>
                                <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                  {t("Display name")}
                                </label>
                                <input
                                  type="text"
                                  value={newCompDisplayName}
                                  onChange={(e) => setNewCompDisplayName(e.target.value)}
                                  className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                                />
                              </div>

                              <div className="relative">
                                <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                  {t("Select a category or enter a name to create a new one")}
                                </label>
                                <div className="relative">
                                  <input
                                    type="text"
                                    value={newCompCategory}
                                    onFocus={() => setNewCompCategoryMenuOpen(true)}
                                    onBlur={() =>
                                      setTimeout(() => setNewCompCategoryMenuOpen(false), 150)
                                    }
                                    onChange={(e) => {
                                      setNewCompCategory(e.target.value);
                                      setNewCompCategoryMenuOpen(true);
                                    }}
                                    placeholder={t("Select or enter a value")}
                                    className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white pr-9 pl-3.5 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] focus:border-[#b7410e] focus:ring-2 focus:ring-[#b7410e] focus:outline-none"
                                  />
                                  <ChevronDown className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-[#666687]" />
                                </div>
                                {newCompCategoryMenuOpen && (
                                  <div className="absolute right-0 left-0 z-50 mt-1 max-h-36 overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg">
                                    {existingCategories.map((cat) => (
                                      <button
                                        key={cat}
                                        type="button"
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          setNewCompCategory(cat);
                                          setNewCompCategoryMenuOpen(false);
                                        }}
                                        className="flex w-full items-center rounded-[4px] px-3 py-1.5 text-left text-[13px] text-[#32324d] hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                                      >
                                        {cat}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div>
                              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                {t("Icon")}
                              </label>
                              <div className="grid max-h-36 grid-cols-12 gap-2 overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-[#f6f6f9]/80 p-3 sm:grid-cols-16">
                                {COMPONENT_ICON_GALLERY.map(({ id, Icon }) => (
                                  <button
                                    key={id}
                                    type="button"
                                    onClick={() => setNewCompIcon(id)}
                                    className={cn(
                                      "flex h-7 w-7 items-center justify-center rounded-[4px] transition-colors cursor-pointer",
                                      newCompIcon === id
                                        ? "bg-[#212134] text-white"
                                        : "text-[#8e8ea9] hover:bg-[#eaeaef] hover:text-[#32324d]",
                                    )}
                                  >
                                    <Icon className="h-4 w-4" />
                                  </button>
                                ))}
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                {t("Name")}
                              </label>
                              <input
                                type="text"
                                required
                                value={fName}
                                onChange={(e) => setFName(e.target.value)}
                                className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                              />
                              <p className="mt-1 text-[11px] text-[#666687]">
                                {t("No space is allowed for the name of the attribute")}
                              </p>
                            </div>

                            <div>
                              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                {t("Select a component")}
                              </label>
                              <Select
                                value={fCompUid}
                                onValueChange={setFCompUid}
                                className="h-10"
                                options={effectiveComponents
                                  .filter((c) => c.uid !== targetSchemaForWizard?.uid)
                                  .map((c) => ({
                                    value: c.uid,
                                    label: `${c.displayName} (${c.uid})`,
                                  }))}
                              />
                            </div>

                            <label className="flex items-center justify-between rounded-[4px] border border-[#eaeaef] px-4 py-3 text-xs sm:col-span-2">
                              <div>
                                <div className="font-bold text-[#32324d]">{t("Repeatable component")}</div>
                                <div className="text-[#666687]">
                                  {t("Best for multiple instances (array of components)")}
                                </div>
                              </div>
                              <Switch checked={fCompRepeatable} onCheckedChange={setFCompRepeatable} />
                            </label>
                          </div>
                        )}
                      </>
                    ) : (
                      /* Standard & Dynamic Zone Basic Settings (Screenshot 9) */
                      <>
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                          <div>
                            <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                              {t("Name")}
                            </label>
                            <input
                              type="text"
                              required
                              autoFocus
                              value={fName}
                              onChange={(e) => setFName(e.target.value)}
                              className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                            />
                            <p className="mt-1.5 text-[12px] text-[#666687]">
                              {t("No space is allowed for the name of the attribute")}
                            </p>
                          </div>

                          {/* Sub-type selector for Text / Number / Date / Media */}
                          {chosenChoice === "text" && (
                            <div>
                              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                {t("Type")}
                              </label>
                              <div className="grid grid-cols-2 gap-2.5">
                                {(
                                  [
                                    { v: "string", label: t("Short text") },
                                    { v: "text", label: t("Long text") },
                                  ] as const
                                ).map((opt) => (
                                  <button
                                    key={opt.v}
                                    type="button"
                                    onClick={() => setFSubType(opt.v)}
                                    className={cn(
                                      "flex h-10 items-center gap-2 rounded-[4px] border px-3 text-xs font-semibold cursor-pointer",
                                      fSubType === opt.v
                                        ? "border-[#b7410e] bg-[#fdf2ed] text-[#b7410e]"
                                        : "border-[#dcdce4] bg-white text-[#32324d]",
                                    )}
                                  >
                                    <span>{opt.label}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {chosenChoice === "number" && (
                            <div>
                              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                {t("Number format")}
                              </label>
                              <Select
                                value={fSubType}
                                onValueChange={(v) => setFSubType(v as FieldType)}
                                className="h-10"
                                options={[
                                  { value: "integer", label: t("integer (ex: 10)") },
                                  { value: "biginteger", label: t("big integer (ex: 123456789)") },
                                  { value: "decimal", label: t("decimal (ex: 2.22)") },
                                  { value: "float", label: t("float (ex: 3.33333333)") },
                                ]}
                              />
                            </div>
                          )}

                          {chosenChoice === "date" && (
                            <div>
                              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                {t("Type")}
                              </label>
                              <Select
                                value={fSubType}
                                onValueChange={(v) => setFSubType(v as FieldType)}
                                className="h-10"
                                options={[
                                  { value: "date", label: t("date (ex: 01/01/2026)") },
                                  { value: "datetime", label: t("datetime (ex: 01/01/2026 00:00)") },
                                  { value: "time", label: t("time (ex: 00:00)") },
                                ]}
                              />
                            </div>
                          )}

                          {chosenChoice === "media" && (
                            <div>
                              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                {t("Type")}
                              </label>
                              <div className="grid grid-cols-2 gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => setFMediaMultiple(true)}
                                  className={cn(
                                    "flex h-10 items-center justify-center rounded-[4px] border px-3 text-xs font-semibold cursor-pointer",
                                    fMediaMultiple
                                      ? "border-[#b7410e] bg-[#fdf2ed] text-[#b7410e]"
                                      : "border-[#dcdce4] bg-white text-[#32324d]",
                                  )}
                                >
                                  {t("Multiple media")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setFMediaMultiple(false)}
                                  className={cn(
                                    "flex h-10 items-center justify-center rounded-[4px] border px-3 text-xs font-semibold cursor-pointer",
                                    !fMediaMultiple
                                      ? "border-[#b7410e] bg-[#fdf2ed] text-[#b7410e]"
                                      : "border-[#dcdce4] bg-white text-[#32324d]",
                                  )}
                                >
                                  {t("Single media")}
                                </button>
                              </div>
                            </div>
                          )}

                          {chosenChoice === "uid" && (
                            <div>
                              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                {t("Attached field")}
                              </label>
                              <Select
                                value={fTargetField || "__none__"}
                                onValueChange={(v) => setFTargetField(v === "__none__" ? "" : v)}
                                className="h-10"
                                options={[
                                  { value: "__none__", label: t("None") },
                                  ...(targetSchemaForWizard?.fields ?? [])
                                    .filter((f) => f.fieldType === "string")
                                    .map((f) => ({ value: f.name, label: f.name })),
                                ]}
                              />
                            </div>
                          )}
                        </div>

                        {chosenChoice === "enumeration" && (
                          <div>
                            <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                              {t("Values (one line per value)")}
                            </label>
                            <textarea
                              rows={4}
                              required
                              value={fEnumRaw}
                              onChange={(e) => setFEnumRaw(e.target.value)}
                              placeholder={"news\ntutorial\nfeatured"}
                              className="w-full rounded-[4px] border border-[#dcdce4] bg-white p-3 text-xs text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                            />
                          </div>
                        )}

                        {chosenChoice === "relation" && (
                          <div className="grid grid-cols-1 gap-4 rounded-[4px] border border-[#eaeaef] bg-[#fafafd] p-4 sm:grid-cols-2">
                            <div>
                              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                {t("Relation nature")}
                              </label>
                              <Select
                                value={fRelKind}
                                onValueChange={(v) => setFRelKind(v as RelationKind)}
                                className="h-10"
                                options={RELATION_TYPES}
                              />
                            </div>
                            {fRelKind !== "morphOne" && fRelKind !== "morphMany" && (
                              <div>
                                <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                  {t("Target collection-type")}
                                </label>
                                <Select
                                  value={fRelTarget}
                                  onValueChange={setFRelTarget}
                                  className="h-10"
                                  options={(catalogQuery.data?.contentTypes ?? []).map((ct) => ({
                                    value: ct.uid,
                                    label: `${ct.displayName} (${ct.uid})`,
                                  }))}
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {chosenChoice === "component" && editingFieldIdx !== null && (
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                                {t("Linked component")}
                              </label>
                              <Select
                                value={fCompUid}
                                onValueChange={setFCompUid}
                                className="h-10"
                                options={effectiveComponents.map((c) => ({
                                  value: c.uid,
                                  label: `${c.displayName} (${c.uid})`,
                                }))}
                              />
                            </div>
                            <label className="flex items-center justify-between rounded-[4px] border border-[#eaeaef] px-4 py-2 text-xs">
                              <span className="font-bold text-[#32324d]">{t("Repeatable")}</span>
                              <Switch
                                checked={fCompRepeatable}
                                onCheckedChange={setFCompRepeatable}
                              />
                            </label>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  /* ADVANCED SETTINGS Tab (Screenshot 10: Settings + Condition) */
                  <div className="mt-5 space-y-6">
                    <div>
                      <h4 className="mb-3 text-[15px] font-bold text-[#32324d]">{t("Settings")}</h4>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#32324d]">
                            <Checkbox
                              checked={fRequired}
                              onCheckedChange={(v) => setFRequired(Boolean(v))}
                              className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                            />
                            <span>{t("Required field")}</span>
                          </label>
                          <p className="mt-1 pl-6 text-[11px] text-[#666687]">
                            {t("You won't be able to create an entry if this field is empty")}
                          </p>
                        </div>

                        <div>
                          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#32324d]">
                            <Checkbox
                              checked={fMaxEnabled}
                              onCheckedChange={(v) => setFMaxEnabled(Boolean(v))}
                              className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                            />
                            <span>Maximum {chosenChoice === "text" ? "length" : "value"}</span>
                          </label>
                          {fMaxEnabled && (
                            <input
                              type="number"
                              min={1}
                              value={fMaxVal}
                              onChange={(e) => setFMaxVal(e.target.value)}
                              className="mt-2 ml-6 h-8 w-36 rounded-[4px] border border-[#dcdce4] px-2.5 text-xs text-[#32324d]"
                            />
                          )}
                        </div>

                        <div>
                          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#32324d]">
                            <Checkbox
                              checked={fMinEnabled}
                              onCheckedChange={(v) => setFMinEnabled(Boolean(v))}
                              className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                            />
                            <span>Minimum {chosenChoice === "text" ? "length" : "value"}</span>
                          </label>
                          {fMinEnabled && (
                            <input
                              type="number"
                              min={0}
                              value={fMinVal}
                              onChange={(e) => setFMinVal(e.target.value)}
                              className="mt-2 ml-6 h-8 w-36 rounded-[4px] border border-[#dcdce4] px-2.5 text-xs text-[#32324d]"
                            />
                          )}
                        </div>

                        {chosenChoice !== "dynamiczone" && chosenChoice !== "component" && (
                          <div>
                            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#32324d]">
                              <Checkbox
                                checked={fUnique}
                                onCheckedChange={(v) => setFUnique(Boolean(v))}
                                className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                              />
                              <span>{t("Unique field")}</span>
                            </label>
                          </div>
                        )}

                        {chosenChoice !== "dynamiczone" && chosenChoice !== "component" && (
                          <div>
                            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#32324d]">
                              <Checkbox
                                checked={fPrivate}
                                onCheckedChange={(v) => setFPrivate(Boolean(v))}
                                className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                              />
                              <span>{t("Private field")}</span>
                            </label>
                          </div>
                        )}

                        {targetSchemaForWizard?.i18nEnabled && (
                          <div>
                            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#32324d]">
                              <Checkbox
                                checked={fLocalized}
                                onCheckedChange={(v) => setFLocalized(Boolean(v))}
                                className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                              />
                              <span>{t("Enable localization for this field")}</span>
                            </label>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Condition Section (Screenshot 10) */}
                    <div>
                      <h4 className="text-[15px] font-bold text-[#32324d]">{t("Condition")}</h4>
                      <p className="mt-1 text-xs text-[#666687]">
                        Toggle field settings depending on the value of another boolean or
                        enumeration field.
                      </p>

                      {!conditionOpen ? (
                        <button
                          type="button"
                          disabled={conditionCandidateFields.length === 0}
                          onClick={() => {
                            setConditionOpen(true);
                            if (!condDependsOn && conditionCandidateFields[0]) {
                              setCondDependsOn(conditionCandidateFields[0].name);
                            }
                          }}
                          className={cn(
                            "mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-[4px] border text-xs font-semibold transition-colors",
                            conditionCandidateFields.length > 0
                              ? "border-[#dcdce4] bg-[#f6f6f9] text-[#32324d] hover:bg-[#eaeaef] cursor-pointer"
                              : "border-[#eaeaef] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
                          )}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{t("Apply condition")}</span>
                        </button>
                      ) : (
                        <div className="mt-3 grid grid-cols-1 gap-3 rounded-[4px] border border-[#eaeaef] bg-[#fafafd] p-3.5 sm:grid-cols-3">
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-[#32324d]">
                              {t("Depends on")}
                            </label>
                            <Select
                              value={condDependsOn}
                              onValueChange={setCondDependsOn}
                              options={conditionCandidateFields.map((cf) => ({
                                value: cf.name,
                                label: cf.name,
                              }))}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-[#32324d]">
                              {t("Operator")}
                            </label>
                            <Select
                              value={condOperator}
                              onValueChange={(v) => setCondOperator(v as "is" | "isNot")}
                              options={[
                                { value: "is", label: t("is") },
                                { value: "isNot", label: t("is not") },
                              ]}
                            />
                          </div>
                          <div className="flex items-end gap-2">
                            <div className="flex-1">
                              <label className="mb-1 block text-[11px] font-bold text-[#32324d]">
                                {t("Value")}
                              </label>
                              <input
                                type="text"
                                value={condValue}
                                onChange={(e) => setCondValue(e.target.value)}
                                className="h-8 w-full rounded-[4px] border border-[#dcdce4] bg-white px-2.5 text-xs text-[#32324d]"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => setConditionOpen(false)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#dcdce4] bg-white text-[#d02b20] hover:bg-[#fcecea] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Wizard Footer */}
              <div className="flex items-center justify-between border-t border-[#eaeaef] bg-[#f6f6f9]/80 px-8 py-4">
                <button
                  type="button"
                  onClick={() => {
                    if (Boolean(fName.trim()) && editingFieldIdx === null) {
                      setDiscardCloseTarget("wizard");
                    } else {
                      setWizardOpen(false);
                    }
                  }}
                  className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
                >
                  {t("Cancel")}
                </button>

                <button
                  type="submit"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-5 text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#fbe5da] cursor-pointer"
                >
                  {chosenChoice === "dynamiczone" && editingFieldIdx === null ? (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t("Add components to the zone")}</span>
                    </>
                  ) : chosenChoice === "component" &&
                    compMode === "create" &&
                    editingFieldIdx === null ? (
                    <span>{t("Configure the component")}</span>
                  ) : (
                    <span>{t("Finish")}</span>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* STEP 2B: Dynamic Zone Component Picker ("Add components to the zone") */}
          {wizardStep === "dz-pick" && (
            <div>
              <div className="px-7 py-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-[18px] font-bold text-[#32324d]">
                      Select components for &ldquo;{fName}&rdquo;
                    </h3>
                    <p className="mt-0.5 text-xs text-[#666687]">
                      {t("Pick existing components or create a new component to attach to this dynamic zone.")}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setWizardOpen(false);
                      openCreateModal("component", editingFieldIdx);
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-3 text-xs font-semibold text-[#b7410e] hover:bg-[#fbe5da] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t("Create new component")}</span>
                  </button>
                </div>

                {effectiveComponents.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[#666687]">
                    {t("No components exist yet. Click “+ Create new component” above.")}
                  </p>
                ) : (
                  <div className="mt-5 grid max-h-72 grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3">
                    {effectiveComponents.map((comp) => {
                      const checked = fDzComponents.has(comp.uid);
                      return (
                        <label
                          key={comp.uid}
                          className={cn(
                            "flex cursor-pointer items-center gap-3 rounded-[4px] border p-3 transition-colors",
                            checked
                              ? "border-[#b7410e] bg-[#fdf2ed]"
                              : "border-[#eaeaef] bg-white hover:bg-[#fafafd]",
                          )}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(val) => {
                              const next = new Set(fDzComponents);
                              if (val) next.add(comp.uid);
                              else next.delete(comp.uid);
                              setFDzComponents(next);
                            }}
                            className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[#32324d]">
                              {comp.displayName}
                            </div>
                            <div className="truncate font-mono text-[10px] text-[#666687]">
                              {comp.uid}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-[#eaeaef] bg-[#f6f6f9]/80 px-8 py-4">
                <button
                  type="button"
                  onClick={() => setWizardOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="button"
                  onClick={applyFieldToTarget}
                  className="inline-flex h-9 items-center justify-center rounded-[4px] bg-[#b7410e] px-5 text-xs font-semibold text-white hover:bg-[#9a350a] cursor-pointer"
                >
                  {t("Finish")}
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* =================================================================== */}
      {/* MODAL C: Edit Active Schema ("Edit" button in header)               */}
      {/* (Matches Screenshot 3 pixel-for-pixel!)                             */}
      {/* =================================================================== */}
      <Dialog
        open={editSchemaOpen}
        onOpenChange={(open) => {
          if (!open) requestCloseEditModal();
        }}
      >
        {draft && (
          <DialogContent
            hideHeader
            title={`Edit ${draft.displayName}`}
            className="max-w-[760px] p-0 overflow-hidden"
          >
            {/* Header with CT / ST / Component Badge */}
            <div className="flex items-center justify-between border-b border-[#eaeaef] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <SchemaKindBadge kind={draft.kind} />
                <span className="text-[14px] font-bold text-[#32324d]">
                  Edit {draft.displayName}
                </span>
              </div>
              <button
                type="button"
                onClick={requestCloseEditModal}
                aria-label={t("Close modal")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#eaeaef] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitEditSchemaModal();
              }}
            >
              <div className="px-8 py-7">
                {/* Configurations + BASIC SETTINGS / ADVANCED SETTINGS Tabs */}
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#eaeaef]">
                  <div className="pb-3.5">
                    <h3 className="text-[18px] font-bold text-[#32324d]">{t("Configurations")}</h3>
                    <p className="mt-0.5 text-xs text-[#666687]">{t("A type for modeling data")}</p>
                  </div>

                  <div className="flex items-center gap-6">
                    <button
                      type="button"
                      onClick={() => setEditSchemaTab("basic")}
                      className={cn(
                        "relative pb-3.5 text-[11px] font-bold tracking-[0.06em] uppercase cursor-pointer",
                        editSchemaTab === "basic"
                          ? "text-[#b7410e]"
                          : "text-[#666687] hover:text-[#32324d]",
                      )}
                    >
                      Basic settings
                      {editSchemaTab === "basic" && (
                        <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditSchemaTab("advanced")}
                      className={cn(
                        "relative pb-3.5 text-[11px] font-bold tracking-[0.06em] uppercase cursor-pointer",
                        editSchemaTab === "advanced"
                          ? "text-[#b7410e]"
                          : "text-[#666687] hover:text-[#32324d]",
                      )}
                    >
                      Advanced settings
                      {editSchemaTab === "advanced" && (
                        <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#b7410e]" />
                      )}
                    </button>
                  </div>
                </div>

                {editSchemaTab === "basic" ? (
                  <div className="mt-6 space-y-5">
                    {draft.kind === "component" ? (
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                            {t("Display name")}
                          </label>
                          <input
                            type="text"
                            required
                            value={editDisplayName}
                            onChange={(e) => setEditDisplayName(e.target.value)}
                            className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                            {t("Category")}
                          </label>
                          <input
                            type="text"
                            disabled
                            value={draft.category ?? "shared"}
                            className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-[#eaeaef] px-3.5 text-[13px] text-[#666687]"
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* 2x2 Grid matching Screenshot 3 */}
                        <div className="grid grid-cols-1 items-start gap-x-6 gap-y-5 sm:grid-cols-2">
                          <div>
                            <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                              {t("Display name")}
                            </label>
                            <input
                              type="text"
                              required
                              value={editDisplayName}
                              onChange={(e) => setEditDisplayName(e.target.value)}
                              className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-[13px] text-[#32324d] focus:border-[#b7410e] focus:ring-2 focus:ring-[#b7410e]/25 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                              {t("API ID (Singular)")}
                            </label>
                            <input
                              type="text"
                              disabled
                              value={draft.singularName}
                              className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-[#eaeaef] px-3.5 text-[13px] text-[#666687]"
                            />
                            <p className="mt-1.5 text-[12px] leading-snug text-[#666687]">
                              The UID is used to generate the API routes and databases
                              tables/collections
                            </p>
                          </div>

                          <div className="relative">
                            <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                              {t("Select a folder or enter a value to create a new one")}
                            </label>
                            <div className="relative">
                              <input
                                type="text"
                                value={editFolder}
                                onFocus={() => setEditFolderDropdownOpen(true)}
                                onBlur={() =>
                                  setTimeout(() => setEditFolderDropdownOpen(false), 150)
                                }
                                onChange={(e) => {
                                  setEditFolder(e.target.value);
                                  setEditFolderDropdownOpen(true);
                                }}
                                placeholder={t("Select or enter a value")}
                                className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white pr-9 pl-3.5 text-[13px] text-[#32324d] placeholder:text-[#666687] focus:border-[#b7410e] focus:ring-2 focus:ring-[#b7410e] focus:outline-none"
                              />
                              <ChevronDown className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-[#666687]" />
                            </div>
                            {editFolderDropdownOpen &&
                              (editKind === "singleType"
                                ? customFolders.single
                                : customFolders.collection
                              ).length > 0 && (
                                <div className="absolute right-0 left-0 z-50 mt-1 max-h-36 overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg">
                                  {(editKind === "singleType"
                                    ? customFolders.single
                                    : customFolders.collection
                                  ).map((fld) => (
                                    <button
                                      key={fld}
                                      type="button"
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        setEditFolder(fld);
                                        setEditFolderDropdownOpen(false);
                                      }}
                                      className="flex w-full items-center rounded-[4px] px-3 py-1.5 text-left text-[13px] text-[#32324d] hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                                    >
                                      {fld}
                                    </button>
                                  ))}
                                </div>
                              )}
                          </div>

                          <div>
                            <label className="mb-1.5 block text-xs font-bold text-[#32324d]">
                              {t("API ID (Plural)")}
                            </label>
                            <input
                              type="text"
                              disabled
                              value={draft.pluralName}
                              className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-[#eaeaef] px-3.5 text-[13px] text-[#666687]"
                            />
                            <p className="mt-1.5 text-[12px] text-[#666687]">{t("Pluralized API ID")}</p>
                          </div>
                        </div>

                        {/* Type Radio Cards (Collection Type vs Single Type) matching Screenshot 3 */}
                        <div>
                          <div className="mb-2 text-xs font-bold text-[#32324d]">{t("Type")}</div>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <button
                              type="button"
                              onClick={() => setEditKind("collectionType")}
                              className={cn(
                                "flex items-start gap-3 rounded-[4px] border p-4 text-left transition-colors cursor-pointer",
                                editKind === "collectionType"
                                  ? "border-[#f4cab6] bg-[#fdf2ed]"
                                  : "border-[#dcdce4] bg-white hover:bg-[#fafafd]",
                              )}
                            >
                              <span
                                className={cn(
                                  "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border bg-white",
                                  editKind === "collectionType"
                                    ? "border-[#b7410e]"
                                    : "border-[#c0c0cf]",
                                )}
                              >
                                {editKind === "collectionType" && (
                                  <span className="h-2 w-2 rounded-full bg-[#b7410e]" />
                                )}
                              </span>
                              <div>
                                <div
                                  className={cn(
                                    "text-[13px] font-bold",
                                    editKind === "collectionType"
                                      ? "text-[#b7410e]"
                                      : "text-[#32324d]",
                                  )}
                                >
                                  {t("Collection Type")}
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-[#666687]">
                                  Best for multiple instances like articles, products, comments,
                                  etc.
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditKind("singleType")}
                              className={cn(
                                "flex items-start gap-3 rounded-[4px] border p-4 text-left transition-colors cursor-pointer",
                                editKind === "singleType"
                                  ? "border-[#f4cab6] bg-[#fdf2ed]"
                                  : "border-[#dcdce4] bg-white hover:bg-[#fafafd]",
                              )}
                            >
                              <span
                                className={cn(
                                  "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border bg-white",
                                  editKind === "singleType"
                                    ? "border-[#b7410e]"
                                    : "border-[#c0c0cf]",
                                )}
                              >
                                {editKind === "singleType" && (
                                  <span className="h-2 w-2 rounded-full bg-[#b7410e]" />
                                )}
                              </span>
                              <div>
                                <div
                                  className={cn(
                                    "text-[13px] font-bold",
                                    editKind === "singleType"
                                      ? "text-[#b7410e]"
                                      : "text-[#32324d]",
                                  )}
                                >
                                  {t("Single Type")}
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-[#666687]">
                                  {t("Best for single instance like about us, homepage, etc.")}
                                </p>
                              </div>
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  /* Side-by-Side Checkboxes matching Screenshot 2 */
                  <div className="mt-6 py-2">
                    {draft.kind === "component" ? (
                      <p className="py-4 text-xs text-[#666687]">
                        {t("Component UID:")} <code className="font-mono">{draft.uid}</code>
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
                        <div>
                          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#32324d]">
                            <Checkbox
                              checked={editDraftPub}
                              onCheckedChange={(v) => setEditDraftPub(Boolean(v))}
                              className="h-[18px] w-[18px] rounded-[4px] border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                            />
                            <span>{t("Draft & publish")}</span>
                          </label>
                          <p className="mt-2 text-xs leading-relaxed text-[#666687]">
                            {t("Allows writing a draft version of an entry, before it is published")}
                          </p>
                        </div>

                        <div>
                          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-[#32324d]">
                            <Checkbox
                              checked={editI18n}
                              onCheckedChange={(v) => setEditI18n(Boolean(v))}
                              className="h-[18px] w-[18px] rounded-[4px] border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                            />
                            <span>{t("Internationalization")}</span>
                          </label>
                          <p className="mt-2 text-xs leading-relaxed text-[#666687]">
                            {t("Allows translating an entry into different languages")}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer: Cancel (left) | Solid Red Delete + Solid Blue Finish (right) matching Screenshot 3 */}
              <div className="flex items-center justify-between border-t border-[#eaeaef] bg-[#f6f6f9]/80 px-8 py-4">
                <button
                  type="button"
                  onClick={requestCloseEditModal}
                  className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
                >
                  {t("Cancel")}
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={deleteSchemaMut.isPending}
                    onClick={() => setDeleteSchemaConfirmOpen(true)}
                    className="inline-flex h-9 items-center justify-center rounded-[4px] bg-[#d02b20] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#b72b1a] disabled:opacity-50 cursor-pointer"
                  >
                    {t("Delete")}
                  </button>

                  <button
                    type="submit"
                    className="inline-flex h-9 items-center justify-center rounded-[4px] bg-[#b7410e] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] cursor-pointer"
                  >
                    {t("Finish")}
                  </button>
                </div>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>

      {/* =================================================================== */}
      {/* MODAL E: Stacked Unsaved-Changes "Confirmation" Popup               */}
      {/* (Matches Screenshot 5 pixel-for-pixel!)                             */}
      {/* =================================================================== */}
      <Dialog
        open={Boolean(discardCloseTarget)}
        onOpenChange={(open) => {
          if (!open) setDiscardCloseTarget(null);
        }}
      >
        <DialogContent
          hideHeader
          title={t("Confirmation")}
          overlayClassName="z-[60] bg-[#212134]/35"
          className="z-[70] max-w-[420px] p-0 overflow-hidden"
        >
          {/* Centered "Confirmation" Header */}
          <div className="border-b border-[#eaeaef] px-6 py-4 text-center">
            <h3 className="text-[16px] font-bold text-[#32324d]">{t("Confirmation")}</h3>
          </div>

          {/* Centered Red Warning Icon + Message */}
          <div className="flex flex-col items-center px-7 py-6 text-center">
            <div className="mb-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#d02b20] text-white">
              <AlertCircle className="h-4 w-4 fill-[#d02b20] text-white" />
            </div>
            <p className="text-[13px] leading-relaxed text-[#32324d]">
              You have unsaved changes. Are you sure you want to close? All your modifications will
              be lost.
            </p>
          </div>

          {/* Equal-Width Footer Buttons: Cancel | Red Confirm */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-[#eaeaef] bg-[#f6f6f9]/80 px-5 py-3.5">
            <button
              type="button"
              onClick={() => setDiscardCloseTarget(null)}
              className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
            >
              {t("Cancel")}
            </button>
            <button
              type="button"
              onClick={() => {
                const target = discardCloseTarget;
                setDiscardCloseTarget(null);
                if (target === "create") setCreateModalOpen(false);
                if (target === "edit") setEditSchemaOpen(false);
                if (target === "wizard") setWizardOpen(false);
              }}
              className="inline-flex h-9 items-center justify-center rounded-[4px] bg-[#ee5e52] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#d02b20] cursor-pointer"
            >
              {t("Confirm")}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Field / Attribute Confirmation Popup */}
      <ConfirmDialog
        open={Boolean(pendingFieldDelete)}
        onOpenChange={(open) => {
          if (!open && !confirmDeleteFieldMut.isPending) {
            setPendingFieldDelete(null);
          }
        }}
        title={
          pendingFieldDelete
            ? pendingFieldDelete.kind === "dz-component"
              ? `Remove ${pendingFieldDelete.compDisplayName}?`
              : `Delete ${pendingFieldDelete.fieldName}?`
            : "Delete field?"
        }
        description={
          pendingFieldDelete
            ? pendingFieldDelete.kind === "dz-component"
              ? pendingFieldDelete.isLastComponent
                ? `Are you sure you want to remove "${pendingFieldDelete.compDisplayName}"? Because it is the only component in "${pendingFieldDelete.dzFieldName}", the dynamic zone attribute will also be deleted.`
                : `Are you sure you want to remove "${pendingFieldDelete.compDisplayName}" from the "${pendingFieldDelete.dzFieldName}" dynamic zone?`
              : `Are you sure you want to delete the "${pendingFieldDelete.fieldName}" attribute from ${pendingFieldDelete.schemaDisplayName}?`
            : "Are you sure you want to delete the selected attribute?"
        }
        loading={confirmDeleteFieldMut.isPending}
        onConfirm={() => {
          if (!pendingFieldDelete) return;
          confirmDeleteFieldMut.mutate(pendingFieldDelete);
        }}
      />

      {/* Delete Schema Confirmation Popup */}
      <ConfirmDialog
        open={deleteSchemaConfirmOpen}
        onOpenChange={setDeleteSchemaConfirmOpen}
        title={draft ? `Delete ${draft.displayName}?` : "Delete 1 item?"}
        description={t("Are you sure you want to delete the selected item?")}
        loading={deleteSchemaMut.isPending}
        onConfirm={async () => {
          if (!draft) return;
          await deleteSchemaMut.mutateAsync(draft.uid);
          setDeleteSchemaConfirmOpen(false);
        }}
      />

      {/* =================================================================== */}
      {/* MODAL D: New Sidebar Folder                                         */}
      {/* =================================================================== */}
      <Dialog
        open={Boolean(folderModalKind)}
        onOpenChange={(o) => !o && setFolderModalKind(null)}
      >
        <DialogContent title={t("New folder")}>
          <form className="space-y-3.5" onSubmit={handleAddSidebarFolder}>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">{t("Folder name")}</label>
              <input
                type="text"
                required
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={t("e.g. Marketing")}
                className="h-9 w-full rounded-[4px] border border-[#dcdce4] px-3 text-xs text-[#32324d] focus:border-[#b7410e] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setFolderModalKind(null)}
                className="inline-flex h-8 items-center rounded-[4px] border border-[#dcdce4] bg-white px-3 text-xs font-semibold text-[#32324d] cursor-pointer"
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                className="inline-flex h-8 items-center rounded-[4px] bg-[#b7410e] px-3.5 text-xs font-semibold text-white hover:bg-[#9a350a] cursor-pointer"
              >
                {t("Create")}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
