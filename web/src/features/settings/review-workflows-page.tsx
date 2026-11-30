import { t } from "@/i18n";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  GripVertical,
  Loader2,
  MoreHorizontal,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Checkbox, useToast } from "@/components/ui";
import { Tooltip } from "@/components/ui/tooltip";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

interface StageColorOption {
  label: string;
  hex: string;
}

const STAGE_COLOR_OPTIONS: StageColorOption[] = [
  { label: t("Blue"), hex: "#b7410e" },
  { label: t("Violet"), hex: "#d45c2a" },
  { label: t("Fuchsia"), hex: "#ac73e6" },
  { label: t("Pink"), hex: "#ec4899" },
  { label: t("Red"), hex: "#ee5e52" },
  { label: t("Orange"), hex: "#f29d41" },
  { label: t("Yellow"), hex: "#eab308" },
  { label: t("Green"), hex: "#5cb176" },
  { label: t("Teal"), hex: "#0d9488" },
  { label: t("Neutral"), hex: "#71717a" },
];

function resolveColorOption(hex: string): StageColorOption {
  const lower = (hex || "").toLowerCase();
  const exact = STAGE_COLOR_OPTIONS.find((c) => c.hex.toLowerCase() === lower);
  if (exact) return exact;
  if (lower === "#4f46e5") return STAGE_COLOR_OPTIONS[0];
  if (lower === "#d97706") return STAGE_COLOR_OPTIONS[5];
  if (lower === "#059669") return STAGE_COLOR_OPTIONS[7];
  return STAGE_COLOR_OPTIONS[0];
}

interface DraftStageItem {
  localId: string;
  persistedId: string | null;
  name: string;
  color: string;
  allowedRoleIds: string[];
}

function SolidCaretIcon({ direction }: { direction: "up" | "down" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-3.5 w-3.5 shrink-0"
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

function StageColorSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (hex: string) => void;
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

  const current = resolveColorOption(value);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-[4px] border bg-white px-4 text-left text-[13px] text-[#32324d] transition-colors cursor-pointer",
          open
            ? "border-[#b7410e] ring-1 ring-[#b7410e]"
            : "border-[#dcdce4] hover:border-[#a5a5ba]",
        )}
      >
        <span className="flex items-center gap-2.5">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: current.hex }}
          />
          <span>{current.label}</span>
        </span>
        <SolidCaretIcon direction="down" />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_6px_24px_rgba(33,33,52,0.12)]">
          {STAGE_COLOR_OPTIONS.map((opt) => {
            const active = opt.hex.toLowerCase() === current.hex.toLowerCase();
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  onChange(opt.hex);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between px-4 py-2 text-left text-[13px] transition-colors cursor-pointer",
                  active
                    ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                    : "text-[#32324d] hover:bg-[#f6f6f9]",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: opt.hex }}
                  />
                  <span>{opt.label}</span>
                </span>
                {active && <Check className="h-3.5 w-3.5 text-[#b7410e]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MultiCheckDropdown({
  placeholder,
  options,
  selectedValues,
  onToggleValue,
}: {
  placeholder: string;
  options: { value: string; label: string }[];
  selectedValues: string[];
  onToggleValue: (value: string) => void;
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

  const summaryLabel = useMemo(() => {
    if (selectedValues.length === 0) return placeholder;
    const names = options
      .filter((o) => selectedValues.includes(o.value))
      .map((o) => o.label);
    return names.length > 0 ? names.join(", ") : `${selectedValues.length} selected`;
  }, [options, placeholder, selectedValues]);

  return (
    <div ref={ref} className="relative flex-1">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-[4px] border bg-white px-4 text-left text-[13px] transition-colors cursor-pointer",
          open
            ? "border-[#b7410e] ring-1 ring-[#b7410e]"
            : "border-[#dcdce4] hover:border-[#a5a5ba]",
          selectedValues.length === 0 ? "text-[#666687]" : "text-[#32324d]",
        )}
      >
        <span className="truncate">{summaryLabel}</span>
        <SolidCaretIcon direction="down" />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-1 max-h-56 w-full overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_6px_24px_rgba(33,33,52,0.12)]">
          {options.length === 0 ? (
            <div className="px-4 py-2 text-[12px] text-[#666687]">
              {t("No options available")}
            </div>
          ) : (
            options.map((opt) => {
              const checked = selectedValues.includes(opt.value);
              return (
                <label
                  key={opt.value}
                  className="flex cursor-pointer items-center gap-2.5 px-4 py-2 text-[13px] text-[#32324d] hover:bg-[#f6f6f9]"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => onToggleValue(opt.value)}
                    className="border-[#c0c0cf] data-[state=checked]:border-[#b7410e] data-[state=checked]:bg-[#b7410e]"
                  />
                  <span className="truncate">{opt.label}</span>
                </label>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function RequiredStageSelect({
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

  const currentLabel =
    options.find((o) => o.value === value)?.label ?? "Any stage";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-[4px] border bg-white px-4 text-left text-[13px] text-[#32324d] transition-colors cursor-pointer",
          open
            ? "border-[#b7410e] ring-1 ring-[#b7410e]"
            : "border-[#dcdce4] hover:border-[#a5a5ba]",
        )}
      >
        <span className="truncate">{currentLabel}</span>
        <SolidCaretIcon direction="down" />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-1 max-h-56 w-full overflow-y-auto rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_6px_24px_rgba(33,33,52,0.12)]">
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between px-4 py-2 text-left text-[13px] transition-colors cursor-pointer",
                  active
                    ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                    : "text-[#32324d] hover:bg-[#f6f6f9]",
                )}
              >
                <span>{opt.label}</span>
                {active && <Check className="h-3.5 w-3.5 text-[#b7410e]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ReviewWorkflowsPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const configQuery = useQuery({
    queryKey: ["workflow-config"],
    queryFn: api.getWorkflowConfig,
  });

  const stagesQuery = useQuery({
    queryKey: ["workflow-stages"],
    queryFn: api.listWorkflowStages,
  });

  const schemasQuery = useQuery({
    queryKey: ["schemas-catalog"],
    queryFn: api.listSchemas,
  });

  const rolesQuery = useQuery({
    queryKey: ["admin-roles"],
    queryFn: api.listRoles,
  });

  const [workflowName, setWorkflowName] = useState("New workflow");
  const [associatedUids, setAssociatedUids] = useState<string[]>([]);
  const [requiredStageLocalId, setRequiredStageLocalId] = useState("");
  const [draftStages, setDraftStages] = useState<DraftStageItem[]>([]);
  const [expandedLocalId, setExpandedLocalId] = useState<string | null>(null);
  const [deletedStageIds, setDeletedStageIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (hydrated) return;
    if (!configQuery.data || !stagesQuery.data) return;

    const mapped: DraftStageItem[] = stagesQuery.data.map((st) => ({
      localId: st.id,
      persistedId: st.id,
      name: st.name,
      color: resolveColorOption(st.color).hex,
      allowedRoleIds: st.allowedRoleIds ?? [],
    }));

    setWorkflowName(configQuery.data.name || "New workflow");
    setAssociatedUids(configQuery.data.contentTypes ?? []);
    setRequiredStageLocalId(configQuery.data.requiredStageId ?? "");
    setDraftStages(mapped);
    setExpandedLocalId(mapped[0]?.localId ?? null);
    setDeletedStageIds([]);
    setHydrated(true);
  }, [configQuery.data, stagesQuery.data, hydrated]);

  const contentTypeOptions = useMemo(
    () =>
      (schemasQuery.data?.contentTypes ?? [])
        .filter((s) => s.kind === "collectionType" || s.kind === "singleType")
        .map((s) => ({
          value: s.uid,
          label: `${s.displayName} (${s.kind === "singleType" ? "Single Type" : "Collection Type"})`,
        })),
    [schemasQuery.data?.contentTypes],
  );

  const nonSuperRoleOptions = useMemo(
    () =>
      (rolesQuery.data ?? [])
        .filter((r) => r.id !== "role_super_admin")
        .map((r) => ({ value: r.id, label: r.name })),
    [rolesQuery.data],
  );

  const requiredStageOptions = useMemo(
    () => [
      { value: "", label: t("Any stage") },
      ...draftStages.map((s) => ({
        value: s.localId,
        label: s.name || "Untitled stage",
      })),
    ],
    [draftStages],
  );

  const handleAddStage = () => {
    const newId = `draft_stage_${Date.now()}`;
    const newStage: DraftStageItem = {
      localId: newId,
      persistedId: null,
      name: `Stage ${draftStages.length + 1}`,
      color: "#b7410e",
      allowedRoleIds: [],
    };
    setDraftStages((prev) => [...prev, newStage]);
    setExpandedLocalId(newId);
  };

  const handleDeleteStage = (stage: DraftStageItem) => {
    if (draftStages.length <= 1) {
      pushToast({
        title: t("A workflow must have at least one stage"),
        tone: "error",
      });
      return;
    }
    if (stage.persistedId) {
      setDeletedStageIds((prev) => [...prev, stage.persistedId!]);
    }
    setDraftStages((prev) => prev.filter((s) => s.localId !== stage.localId));
    if (requiredStageLocalId === stage.localId) {
      setRequiredStageLocalId("");
    }
    if (expandedLocalId === stage.localId) {
      setExpandedLocalId(null);
    }
  };

  const handleMoveStage = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= draftStages.length) return;
    setDraftStages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const handleCopyRolesToAllStages = (roleIds: string[]) => {
    setDraftStages((prev) =>
      prev.map((st) => ({ ...st, allowedRoleIds: [...roleIds] })),
    );
    pushToast({
      title: t("Roles copied to all stages"),
      tone: "success",
    });
  };

  const saveWorkflowMut = useMutation({
    mutationFn: async () => {
      if (!workflowName.trim()) {
        throw new Error("Workflow name is required.");
      }
      if (draftStages.some((s) => !s.name.trim())) {
        throw new Error("Every stage must have a name.");
      }

      // 1. Delete removed persisted stages
      for (const delId of deletedStageIds) {
        await api.deleteWorkflowStage(delId);
      }

      // 2. Create or update stages in exact visual order
      let resolvedRequiredStageId: string | null = null;
      const savedStages: DraftStageItem[] = [];

      for (let pos = 0; pos < draftStages.length; pos++) {
        const st = draftStages[pos];
        const isRequired = requiredStageLocalId === st.localId;
        if (st.persistedId) {
          const updated = await api.updateWorkflowStage(st.persistedId, {
            name: st.name.trim(),
            color: st.color,
            position: pos,
            allowedRoleIds: st.allowedRoleIds,
            requireForPublish: isRequired,
          });
          if (isRequired) resolvedRequiredStageId = updated.id;
          savedStages.push({
            localId: updated.id,
            persistedId: updated.id,
            name: updated.name,
            color: resolveColorOption(updated.color).hex,
            allowedRoleIds: updated.allowedRoleIds,
          });
        } else {
          const created = await api.createWorkflowStage({
            name: st.name.trim(),
            color: st.color,
            allowedRoleIds: st.allowedRoleIds,
            requireForPublish: isRequired,
          });
          await api.updateWorkflowStage(created.id, { position: pos });
          if (isRequired) resolvedRequiredStageId = created.id;
          savedStages.push({
            localId: created.id,
            persistedId: created.id,
            name: created.name,
            color: resolveColorOption(created.color).hex,
            allowedRoleIds: created.allowedRoleIds,
          });
        }
      }

      // 3. Persist workflow metadata
      const savedConfig = await api.updateWorkflowConfig({
        name: workflowName.trim(),
        contentTypes: associatedUids,
        requiredStageId: resolvedRequiredStageId,
      });

      return { savedConfig, savedStages };
    },
    onSuccess: ({ savedConfig, savedStages }) => {
      setDraftStages(savedStages);
      setRequiredStageLocalId(savedConfig.requiredStageId ?? "");
      setDeletedStageIds([]);
      queryClient.invalidateQueries({ queryKey: ["workflow-stages"] });
      queryClient.invalidateQueries({ queryKey: ["workflow-config"] });
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      pushToast({
        title: t("Saved"),
        description: `Workflow "${savedConfig.name}" saved.`,
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to save workflow"),
        description: e.message,
        tone: "error",
      }),
  });

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-16">
        {/* Top Header */}
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {workflowName.trim() || "Review Workflows"}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">
              {draftStages.length} {draftStages.length === 1 ? "stage" : "stages"}
            </p>
          </div>

          <button
            type="button"
            disabled={saveWorkflowMut.isPending}
            onClick={() => saveWorkflowMut.mutate()}
            className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
          >
            {saveWorkflowMut.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
            )}
            <span>{t("Save")}</span>
          </button>
        </div>

        {/* Top Workflow Metadata Card (Matches Screenshot 2) */}
        <section className="rounded-[4px] border border-[#eaeaef] bg-white px-7 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          <div className="grid grid-cols-1 gap-x-5 gap-y-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="wf-name"
                className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
              >
                {t("Workflow name")}<span className="ml-0.5 text-[#d02b20]">*</span>
              </label>
              <input
                id="wf-name"
                type="text"
                value={workflowName}
                onChange={(e) => setWorkflowName(e.target.value)}
                placeholder={t("New workflow")}
                className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                {t("Associated to")}<span className="ml-0.5 text-[#d02b20]">*</span>
              </label>
              <MultiCheckDropdown
                placeholder={t("Select")}
                options={contentTypeOptions}
                selectedValues={associatedUids}
                onToggleValue={(uid) =>
                  setAssociatedUids((prev) =>
                    prev.includes(uid)
                      ? prev.filter((u) => u !== uid)
                      : [...prev, uid],
                  )
                }
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                {t("Required stage for publishing")}
              </label>
              <RequiredStageSelect
                value={requiredStageLocalId}
                options={requiredStageOptions}
                onChange={setRequiredStageLocalId}
              />
              <p className="mt-1.5 text-[12px] text-[#666687]">
                {t("Prevents entries to be published if they are not at the required stage.")}
              </p>
            </div>
          </div>
        </section>

        {/* Connected Vertical Stage Accordion Cards (Matches Screenshot 2 pixel-for-pixel!) */}
        <div className="mt-6 flex flex-col items-stretch">
          {draftStages.map((stage, idx) => {
            const isExpanded = expandedLocalId === stage.localId;
            return (
              <div key={stage.localId} className="flex flex-col items-stretch">
                {idx > 0 && (
                  <div className="mx-auto h-5 w-1.5 bg-[#dcdce4]" aria-hidden="true" />
                )}

                <div
                  className={cn(
                    "rounded-[4px] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)] transition-colors",
                    isExpanded
                      ? "border border-[#b7410e]"
                      : "border border-[#eaeaef]",
                  )}
                >
                  {/* Stage Header */}
                  <div
                    className={cn(
                      "flex items-center justify-between gap-4 px-5 py-3.5",
                      isExpanded
                        ? "rounded-t-[3px] bg-[#fdf2ed]"
                        : "rounded-[4px] bg-white",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedLocalId((cur) =>
                          cur === stage.localId ? null : stage.localId,
                        )
                      }
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer focus:outline-none"
                    >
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
                      <span
                        className={cn(
                          "truncate text-[14px] font-semibold",
                          isExpanded ? "text-[#b7410e]" : "text-[#32324d]",
                        )}
                      >
                        {stage.name || "Untitled stage"}
                      </span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <DropdownMenu.Root>
                        <DropdownMenu.Trigger asChild>
                          <button
                            type="button"
                            aria-label={`Stage actions for ${stage.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-black/5 hover:text-[#32324d] cursor-pointer"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Portal>
                          <DropdownMenu.Content
                            align="end"
                            sideOffset={4}
                            className="z-50 min-w-[160px] rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-[0_6px_24px_rgba(33,33,52,0.14)]"
                          >
                            <DropdownMenu.Item
                              disabled={idx === 0}
                              onSelect={() => handleMoveStage(idx, -1)}
                              className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f6f6f9] data-[disabled]:opacity-40"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                              <span>{t("Move stage up")}</span>
                            </DropdownMenu.Item>
                            <DropdownMenu.Item
                              disabled={idx === draftStages.length - 1}
                              onSelect={() => handleMoveStage(idx, 1)}
                              className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f6f6f9] data-[disabled]:opacity-40"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                              <span>{t("Move stage down")}</span>
                            </DropdownMenu.Item>
                            <DropdownMenu.Item
                              disabled={draftStages.length <= 1}
                              onSelect={() => handleDeleteStage(stage)}
                              className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#d02b20] outline-none hover:bg-[#fcecea] data-[disabled]:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>{t("Delete stage")}</span>
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Portal>
                      </DropdownMenu.Root>

                      <span className="inline-flex h-7 w-6 items-center justify-center text-[#8e8ea9]">
                        <GripVertical className="h-4 w-4" />
                      </span>
                    </div>
                  </div>

                  {/* Expanded Stage Body */}
                  {isExpanded && (
                    <div className="space-y-4 rounded-b-[4px] bg-white px-6 py-5">
                      <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                            {t("Stage name")}<span className="ml-0.5 text-[#d02b20]">*</span>
                          </label>
                          <input
                            type="text"
                            value={stage.name}
                            onChange={(e) =>
                              setDraftStages((prev) =>
                                prev.map((s) =>
                                  s.localId === stage.localId
                                    ? { ...s, name: e.target.value }
                                    : s,
                                ),
                              )
                            }
                            className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                            {t("Color")}<span className="ml-0.5 text-[#d02b20]">*</span>
                          </label>
                          <StageColorSelect
                            value={stage.color}
                            onChange={(hex) =>
                              setDraftStages((prev) =>
                                prev.map((s) =>
                                  s.localId === stage.localId
                                    ? { ...s, color: hex }
                                    : s,
                                ),
                              )
                            }
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                            {t("Roles that can change this stage")}
                          </label>
                          <div className="flex items-center gap-2">
                            <MultiCheckDropdown
                              placeholder={t("Select one or multiple roles")}
                              options={nonSuperRoleOptions}
                              selectedValues={stage.allowedRoleIds}
                              onToggleValue={(rid) =>
                                setDraftStages((prev) =>
                                  prev.map((s) => {
                                    if (s.localId !== stage.localId) return s;
                                    const next = s.allowedRoleIds.includes(rid)
                                      ? s.allowedRoleIds.filter((x) => x !== rid)
                                      : [...s.allowedRoleIds, rid];
                                    return { ...s, allowedRoleIds: next };
                                  }),
                                )
                              }
                            />

                            <Tooltip content={t("Apply these roles to all stages")}>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyRolesToAllStages(stage.allowedRoleIds)
                                }
                                aria-label={t("Apply roles to all stages")}
                                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
                              >
                                <Copy className="h-4 w-4" />
                              </button>
                            </Tooltip>
                          </div>
                          <p className="mt-1.5 text-[12px] text-[#666687]">
                            {t("Super Admins can change all stages.")}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Bottom Connector + Centered (+ Add new stage) Pill Button */}
          {draftStages.length > 0 && (
            <div className="mx-auto h-5 w-1.5 bg-[#dcdce4]" aria-hidden="true" />
          )}

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleAddStage}
              className="inline-flex h-11 items-center gap-2.5 rounded-full border border-[#dcdce4] bg-white px-6 text-xs font-bold text-[#4a4a6a] shadow-[0_1px_4px_rgba(33,33,52,0.06)] transition-colors hover:border-[#b7410e] hover:text-[#b7410e] cursor-pointer"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#8e8ea9] text-white">
                <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
              </span>
              <span>{t("Add new stage")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
