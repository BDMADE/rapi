import { t } from "@/i18n";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  useToast,
} from "@/components/ui";
import { api, type ContentDocument, type ContentTypeSchema, type RelationKind } from "@/lib/api";
import { cn } from "@/lib/utils";

function extractIds(value: unknown): string[] {
  if (!value) return [];
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return item;
        if (typeof item === "object" && item !== null && "documentId" in item) {
          return String((item as { documentId: string }).documentId);
        }
        return "";
      })
      .filter(Boolean);
  }
  if (typeof value === "object" && value !== null) {
    const obj = value as Record<string, unknown>;
    if (Array.isArray(obj.set)) {
      return extractIds(obj.set);
    }
    if (typeof obj.documentId === "string") {
      return [obj.documentId];
    }
  }
  return [];
}

function summarizeDoc(doc: ContentDocument): string {
  for (const key of ["title", "name", "username", "label", "slug", "email"]) {
    if (typeof doc[key] === "string" && (doc[key] as string).trim()) {
      return doc[key] as string;
    }
  }
  return doc.documentId;
}

export function RelationPicker({
  targetUid,
  targetSchema,
  relationKind,
  locale,
  value,
  disabled,
  onChange,
}: {
  targetUid: string;
  targetSchema: ContentTypeSchema | undefined;
  relationKind: RelationKind;
  locale: string;
  value: unknown;
  disabled?: boolean;
  onChange: (next: { set: { documentId: string }[] }) => void;
}) {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const selectedIds = extractIds(value);
  const isSingle =
    relationKind === "oneToOne" || relationKind === "manyToOne" || relationKind === "morphOne";

  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState("");

  const entriesQuery = useQuery({
    queryKey: ["relation-options", targetUid, locale],
    queryFn: () => api.listEntries(targetUid, { pageSize: 100, locale }),
    enabled: Boolean(targetUid),
  });

  const options = entriesQuery.data?.data ?? [];

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (d) =>
        summarizeDoc(d).toLowerCase().includes(q) ||
        d.documentId.toLowerCase().includes(q),
    );
  }, [options, search]);

  const primaryTextField =
    targetSchema?.fields.find((f) => f.fieldType === "string" || f.fieldType === "email")?.name ??
    "title";

  const quickCreateMut = useMutation({
    mutationFn: () => api.createEntry(targetUid, { [primaryTextField]: quickTitle.trim() }, locale),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["relation-options", targetUid, locale] });
      const nextIds = isSingle
        ? [created.documentId]
        : [...selectedIds.filter((id) => id !== created.documentId), created.documentId];
      onChange({ set: nextIds.map((documentId) => ({ documentId })) });
      setQuickTitle("");
      setQuickOpen(false);
      pushToast({ title: "Related entry created & linked", tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Quick create failed"), description: e.message, tone: "error" }),
  });

  const toggleRelation = (docId: string) => {
    if (!docId || disabled) return;
    if (selectedIds.includes(docId)) {
      const nextIds = selectedIds.filter((x) => x !== docId);
      onChange({ set: nextIds.map((documentId) => ({ documentId })) });
      return;
    }
    const nextIds = isSingle ? [docId] : [...selectedIds, docId];
    onChange({ set: nextIds.map((documentId) => ({ documentId })) });
    if (isSingle) setMenuOpen(false);
  };

  const removeRelation = (docId: string) => {
    if (disabled) return;
    const nextIds = selectedIds.filter((x) => x !== docId);
    onChange({ set: nextIds.map((documentId) => ({ documentId })) });
  };

  const singleSelectedDoc = isSingle && selectedIds[0]
    ? options.find((o) => o.documentId === selectedIds[0])
    : undefined;

  return (
    <div className="space-y-2">
      <DropdownMenu.Root open={disabled ? false : menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            disabled={disabled}
            className={cn(
              "flex h-10 w-full items-center justify-between gap-2 rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-left text-[13px] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none",
              disabled ? "cursor-default bg-[#f6f6f9] opacity-70" : "hover:border-[#c0c0cf] cursor-pointer",
            )}
          >
            {isSingle && selectedIds[0] ? (
              <span className="truncate font-medium text-[#32324d]">
                {singleSelectedDoc ? summarizeDoc(singleSelectedDoc) : selectedIds[0]}
              </span>
            ) : (
              <span className="truncate text-[#8e8ea9]">{t("Add or create a relation")}</span>
            )}
            <div className="flex shrink-0 items-center gap-1">
              {isSingle && selectedIds[0] && !disabled && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeRelation(selectedIds[0]);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      removeRelation(selectedIds[0]);
                    }
                  }}
                  className="rounded p-0.5 text-[#8e8ea9] hover:text-[#d02b20]"
                >
                  <X className="h-3.5 w-3.5" />
                </span>
              )}
              <ChevronDown className="h-4 w-4 text-[#666687]" />
            </div>
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="start"
            sideOffset={4}
            className="z-50 w-[var(--radix-dropdown-menu-trigger-width)] min-w-60 rounded-[4px] border border-[#eaeaef] bg-white p-1.5 shadow-lg"
          >
            <div className="relative mb-1.5">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8e8ea9]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={t("Search relations...")}
                className="h-7 w-full rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] pr-2 pl-7 text-xs text-[#32324d] placeholder:text-[#8e8ea9] focus:border-[#b7410e] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="max-h-48 overflow-y-auto">
              {filteredOptions.length === 0 ? (
                <p className="px-2.5 py-3 text-center text-xs text-[#8e8ea9]">
                  {t("No entries found")}
                </p>
              ) : (
                filteredOptions.map((doc) => {
                  const checked = selectedIds.includes(doc.documentId);
                  return (
                    <DropdownMenu.Item
                      key={doc.documentId}
                      onSelect={(e) => {
                        if (!isSingle) e.preventDefault();
                        toggleRelation(doc.documentId);
                      }}
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2.5 py-1.5 text-xs outline-none",
                        checked
                          ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                          : "text-[#32324d] hover:bg-[#f6f6f9]",
                      )}
                    >
                      <span className="truncate">{summarizeDoc(doc)}</span>
                      {checked && <Check className="h-3.5 w-3.5 shrink-0 text-[#b7410e]" />}
                    </DropdownMenu.Item>
                  );
                })
              )}
            </div>

            {targetSchema && (
              <div className="mt-1.5 border-t border-[#eaeaef] pt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (search.trim()) setQuickTitle(search.trim());
                    setQuickOpen(true);
                  }}
                  className="flex w-full items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-xs font-semibold text-[#b7410e] hover:bg-[#fdf2ed] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create a relation ({targetSchema.displayName})</span>
                </button>
              </div>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      {/* Selected multi-relation pills */}
      {!isSingle && selectedIds.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedIds.map((id) => {
            const match = options.find((o) => o.documentId === id);
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-2.5 py-1 text-xs font-medium text-[#b7410e]"
              >
                <span className="truncate max-w-48">{match ? summarizeDoc(match) : id}</span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => removeRelation(id)}
                    className="hover:text-[#d02b20] cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}

      {/* Quick-Create Related Entry Modal */}
      {targetSchema && (
        <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
          <DialogContent title={`Create ${targetSchema.displayName}`}>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#32324d]">
                  {primaryTextField}
                </label>
                <Input
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder={`Enter ${primaryTextField}...`}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setQuickOpen(false)}>
                  {t("Cancel")}
                </Button>
                <Button
                  type="button"
                  disabled={!quickTitle.trim() || quickCreateMut.isPending}
                  onClick={() => quickCreateMut.mutate()}
                  className="border-[#b7410e] bg-[#b7410e] hover:bg-[#9a350a]"
                >
                  {t("Create & link")}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
