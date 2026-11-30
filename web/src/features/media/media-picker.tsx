import { t } from "@/i18n";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  FileText,
  FolderOpen,
  ImagePlus,
  Search,
  UploadCloud,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  useToast,
} from "@/components/ui";
import { api, type MediaFileDto } from "@/lib/api";
import { cn } from "@/lib/utils";

function extractMediaIds(value: unknown): number[] {
  if (!value) return [];
  if (typeof value === "number") return [value];
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "number") return item;
        if (typeof item === "object" && item !== null && "id" in item) {
          return Number((item as { id: number }).id);
        }
        return 0;
      })
      .filter((n) => n > 0);
  }
  if (typeof value === "object" && value !== null && "id" in value) {
    return [Number((value as { id: number }).id)];
  }
  return [];
}

export function MediaPicker({
  label,
  required,
  multiple,
  value,
  disabled,
  onChange,
}: {
  label?: string;
  required?: boolean;
  multiple: boolean;
  value: unknown;
  disabled?: boolean;
  onChange: (next: number | number[] | null) => void;
}) {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [dragActive, setDragActive] = useState(false);

  const selectedIds = extractMediaIds(value);

  const mediaQuery = useQuery({
    queryKey: ["media-files", "picker", search],
    queryFn: () =>
      api.listMediaFiles({
        q: search.trim() || undefined,
        pageSize: 60,
      }),
  });

  const allFiles = mediaQuery.data?.data ?? [];

  const uploadMut = useMutation({
    mutationFn: (files: File[]) => api.uploadMediaFiles(files, null),
    onSuccess: (uploaded) => {
      queryClient.invalidateQueries({ queryKey: ["media-files"] });
      const uploadedIds = uploaded.map((u) => u.id);
      if (multiple) {
        onChange([...selectedIds, ...uploadedIds]);
      } else if (uploadedIds[0]) {
        onChange(uploadedIds[0]);
      }
      setOpen(false);
      pushToast({ title: "Uploaded & attached media", tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Upload failed"), description: e.message, tone: "error" }),
  });

  const toggleSelect = (file: MediaFileDto) => {
    if (!multiple) {
      onChange(file.id);
      setOpen(false);
      return;
    }
    if (selectedIds.includes(file.id)) {
      onChange(selectedIds.filter((id) => id !== file.id));
    } else {
      onChange([...selectedIds, file.id]);
    }
  };

  const removeId = (id: number) => {
    const remaining = selectedIds.filter((x) => x !== id);
    onChange(multiple ? remaining : (remaining[0] ?? null));
  };

  const handleDropFiles = (fileList: FileList | null) => {
    if (disabled || !fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    uploadMut.mutate(multiple ? files : [files[0]]);
  };

  return (
    <div>
      {label !== undefined && (
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-[12px] font-bold text-[#32324d]">
            {label}
            {required && <span className="ml-0.5 text-[#d02b20]">*</span>}
          </label>

          {!disabled && (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#b7410e] hover:text-[#9a350a] cursor-pointer"
                >
                  <span>{t("Add asset")}</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={4}
                  className="z-50 w-48 rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg"
                >
                  <DropdownMenu.Item
                    onSelect={() => setOpen(true)}
                    className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>{t("From Media Library")}</span>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => inputRef.current?.click()}
                    className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#fdf2ed] hover:text-[#b7410e]"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>{t("From computer")}</span>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          )}
        </div>
      )}

      {/* Hidden direct file input */}
      <input
        ref={inputRef}
        type="file"
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          handleDropFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {selectedIds.length === 0 ? (
        <div
          role={disabled ? undefined : "button"}
          tabIndex={disabled ? -1 : 0}
          onClick={() => !disabled && setOpen(true)}
          onKeyDown={(e) => {
            if (!disabled && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              setOpen(true);
            }
          }}
          onDragOver={(e) => {
            if (disabled) return;
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            if (disabled) return;
            e.preventDefault();
            setDragActive(false);
            handleDropFiles(e.dataTransfer.files);
          }}
          className={cn(
            "flex min-h-[88px] w-full items-center gap-3.5 rounded-[4px] border bg-[#f6f6f9] px-4 py-4 transition-colors",
            dragActive
              ? "border-[#b7410e] bg-[#fdf2ed]/60"
              : "border-[#dcdce4] hover:border-[#c0c0cf]",
            disabled ? "cursor-default opacity-70" : "cursor-pointer",
          )}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] bg-[#dcdce4]/75 text-[#666687]">
            <ImagePlus className="h-5 w-5" />
          </div>
          <span className="text-[13px] font-medium text-[#666687]">
            {uploadMut.isPending ? "Uploading asset..." : "Drag & drop an asset here"}
          </span>
        </div>
      ) : (
        <div className="space-y-2 rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] p-3">
          <div className="flex flex-wrap gap-2.5">
            {selectedIds.map((id) => {
              const file = allFiles.find((f) => f.id === id);
              const thumb = file?.formats?.thumbnail?.url ?? file?.url;
              return (
                <div
                  key={id}
                  className="relative flex items-center gap-2.5 rounded-[4px] border border-[#dcdce4] bg-white p-2 pr-2.5 shadow-2xs"
                >
                  {file && file.mime.startsWith("image/") ? (
                    <img
                      src={thumb}
                      alt={file.name}
                      className="h-10 w-10 rounded-[4px] object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-[#fdf2ed] text-[#b7410e]">
                      <FileText className="h-5 w-5" />
                    </div>
                  )}
                  <div className="max-w-40 truncate text-xs">
                    <div className="truncate font-semibold text-[#32324d]">
                      {file?.name ?? `Asset #${id}`}
                    </div>
                    <div className="text-[11px] text-[#666687]">
                      {file?.ext ? file.ext.toUpperCase().replace(".", "") : `#${id}`}
                    </div>
                  </div>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => removeId(id)}
                      aria-label={t("Remove asset")}
                      className="ml-1 rounded p-0.5 text-[#8e8ea9] hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {!disabled && multiple && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="text-xs font-semibold text-[#b7410e] hover:underline cursor-pointer"
            >
              + Add more assets
            </button>
          )}
        </div>
      )}

      {/* Media Library Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={multiple ? "Select media assets" : "Select media asset"}
          className="max-w-2xl"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8e8ea9]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("Search media by filename, alt text, or caption...")}
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => inputRef.current?.click()}
                disabled={uploadMut.isPending}
                className="border-[#b7410e] bg-[#b7410e] hover:bg-[#9a350a]"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                {uploadMut.isPending ? "Uploading..." : "Upload new asset"}
              </Button>
            </div>

            {allFiles.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#666687]">
                No media uploaded yet. Click "Upload new asset" above.
              </p>
            ) : (
              <div className="grid max-h-80 grid-cols-3 gap-2.5 overflow-y-auto sm:grid-cols-4">
                {allFiles.map((file) => {
                  const active = selectedIds.includes(file.id);
                  const thumb = file.formats?.thumbnail?.url ?? file.url;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => toggleSelect(file)}
                      className={cn(
                        "overflow-hidden rounded-[4px] border text-left transition-colors cursor-pointer",
                        active
                          ? "border-[#b7410e] ring-2 ring-[#b7410e]/20"
                          : "border-[#eaeaef] hover:border-[#c0c0cf]",
                      )}
                    >
                      <div className="flex aspect-4/3 items-center justify-center bg-[#f6f6f9]">
                        {file.mime.startsWith("image/") ? (
                          <img
                            src={thumb}
                            alt={file.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <FileText className="h-6 w-6 text-[#8e8ea9]" />
                        )}
                      </div>
                      <div className="truncate p-2 text-[11px] font-medium text-[#32324d]">
                        {file.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {multiple && (
              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setOpen(false)}
                  className="border-[#b7410e] bg-[#b7410e] hover:bg-[#9a350a]"
                >
                  Finish ({selectedIds.length} selected)
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
