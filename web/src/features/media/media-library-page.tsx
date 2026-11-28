import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Crop,
  Download,
  FileAudio,
  FileText,
  FileUp,
  FileVideo,
  Folder,
  FolderPlus,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  List as ListIcon,
  ListFilter,
  MoreHorizontal,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  Input,
  Select,
  useToast,
} from "@/components/ui";
import { api, type MediaFileDto, type MediaFolderDto } from "@/lib/api";
import { cn } from "@/lib/utils";

type MediaTypeFilter = "folder" | "picture" | "audio" | "video" | "document";
type SortKind = "updatedAt:desc" | "createdAt:desc" | "createdAt:asc" | "name:asc" | "name:desc";
type DatePreset =
  | "1d"
  | "3d"
  | "1w"
  | "1m"
  | "3m"
  | "6m"
  | "1y"
  | "custom";

const BANNER_DISMISSED_KEY = "rapi_media_revamped_banner_dismissed";

const SORT_OPTIONS: { value: SortKind; label: string }[] = [
  { value: "updatedAt:desc", label: "Most recent updates" },
  { value: "createdAt:desc", label: "Most recent uploads" },
  { value: "createdAt:asc", label: "Oldest uploads" },
  { value: "name:asc", label: "Alphabetical order (A to Z)" },
  { value: "name:desc", label: "Reverse alphabetical order (Z to A)" },
];

const DATE_PRESETS: { value: Exclude<DatePreset, "custom">; label: string; days: number }[] = [
  { value: "1d", label: "1 day ago", days: 1 },
  { value: "3d", label: "3 days ago", days: 3 },
  { value: "1w", label: "1 week ago", days: 7 },
  { value: "1m", label: "1 month ago", days: 30 },
  { value: "3m", label: "3 months ago", days: 90 },
  { value: "6m", label: "6 months ago", days: 180 },
  { value: "1y", label: "1 year ago", days: 365 },
];

function stripExt(filename: string, ext?: string): string {
  if (!filename) return "untitled";
  if (ext && filename.toLowerCase().endsWith(ext.toLowerCase())) {
    const base = filename.slice(0, filename.length - ext.length);
    return base || filename;
  }
  const dotIdx = filename.lastIndexOf(".");
  return dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
}

function formatHumanDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatFileSize(sizeKb?: number): string {
  if (sizeKb === undefined || sizeKb === null) return "-";
  if (sizeKb >= 1024) {
    return `${(sizeKb / 1024).toFixed(1)}MB`;
  }
  return `${Number(sizeKb.toFixed(1))}KB`;
}

function classifyFileKind(mime: string): Exclude<MediaTypeFilter, "folder"> {
  if (mime.startsWith("image/")) return "picture";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  return "document";
}

function matchesDateFilter(
  iso: string,
  preset: DatePreset | null,
  customStart: string,
  customEnd: string,
): boolean {
  if (!preset) return true;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return true;

  if (preset === "custom") {
    if (customStart) {
      const startTs = Date.parse(`${customStart}T00:00:00`);
      if (!Number.isNaN(startTs) && ts < startTs) return false;
    }
    if (customEnd) {
      const endTs = Date.parse(`${customEnd}T23:59:59`);
      if (!Number.isNaN(endTs) && ts > endTs) return false;
    }
    return true;
  }

  const found = DATE_PRESETS.find((p) => p.value === preset);
  if (!found) return true;
  const cutoff = Date.now() - found.days * 86_400_000;
  return ts >= cutoff;
}

function AssetTypeIcon({ mime, className }: { mime: string; className?: string }) {
  const kind = classifyFileKind(mime);
  if (kind === "picture") return <ImageIcon className={cn("h-4 w-4 text-[#8e8ea9]", className)} />;
  if (kind === "audio") return <FileAudio className={cn("h-4 w-4 text-[#8e8ea9]", className)} />;
  if (kind === "video") return <FileVideo className={cn("h-4 w-4 text-[#8e8ea9]", className)} />;
  return <FileText className={cn("h-4 w-4 text-[#8e8ea9]", className)} />;
}

function EmptyMediaIllustration({
  hasFilters,
  onAddAssets,
  onClearFilters,
}: {
  hasFilters: boolean;
  onAddAssets: () => void;
  onClearFilters: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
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
        <rect x="62" y="40" width="14" height="3.5" rx="1.75" fill="#F0F0FF" />
        <rect
          x="26"
          y="16"
          width="30"
          height="38"
          rx="3"
          fill="#F0F0FF"
          stroke="#9795FF"
          strokeWidth="1.4"
        />
        <path
          d="M34 12H54L62 20V50C62 51.6569 60.6569 53 59 53H34C32.3431 53 31 51.6569 31 50V15C31 13.3431 32.3431 12 34 12Z"
          fill="#FFFFFF"
          stroke="#7B79FF"
          strokeWidth="1.5"
        />
        <path
          d="M54 12V18C54 19.1046 54.8954 20 56 20H62"
          stroke="#7B79FF"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="37" y="26" width="19" height="2.2" rx="1.1" fill="#A5A4FF" />
        <rect x="37" y="32" width="19" height="2.2" rx="1.1" fill="#C0BFFF" />
        <rect x="37" y="38" width="15" height="2.2" rx="1.1" fill="#C0BFFF" />
        <rect x="37" y="44" width="11" height="2.2" rx="1.1" fill="#D9D8FF" />
      </svg>

      <h3 className="text-[15px] font-bold text-[#32324d]">
        {hasFilters ? "No matching assets" : "No assets yet"}
      </h3>
      <p className="mt-1 text-[13px] text-[#666687]">
        {hasFilters
          ? "No folders or files match your current search or filters."
          : "Get started by uploading assets or creating a folder."}
      </p>

      {hasFilters ? (
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-5 inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
        >
          Clear filters
        </button>
      ) : (
        <button
          type="button"
          onClick={onAddAssets}
          className="mt-5 inline-flex h-9 items-center justify-center rounded-[4px] bg-[#4945ff] px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#271fe0] cursor-pointer"
        >
          Add assets
        </button>
      )}
    </div>
  );
}

function FolderTreeNodes({
  folders,
  parentId,
  depth,
  activeFolderId,
  expandedIds,
  onToggleExpand,
  onSelectFolder,
}: {
  folders: MediaFolderDto[];
  parentId: number | null;
  depth: number;
  activeFolderId: number | null;
  expandedIds: Set<number>;
  onToggleExpand: (id: number) => void;
  onSelectFolder: (id: number) => void;
}) {
  const children = folders.filter((f) => (f.parentId ?? null) === parentId);
  if (children.length === 0) return null;

  return (
    <ul className="space-y-0.5">
      {children.map((folder) => {
        const hasSub = folders.some((f) => f.parentId === folder.id);
        const isExpanded = expandedIds.has(folder.id);
        const isActive = activeFolderId === folder.id;

        return (
          <li key={folder.id}>
            <div
              style={{ paddingLeft: `${8 + depth * 14}px` }}
              className={cn(
                "flex items-center gap-1.5 rounded-[4px] py-1.5 pr-2.5 text-[13px] transition-colors",
                isActive
                  ? "bg-[#f0f0ff] font-semibold text-[#4945ff]"
                  : "font-normal text-[#32324d] hover:bg-[#f6f6f9]",
              )}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (hasSub) onToggleExpand(folder.id);
                  else onSelectFolder(folder.id);
                }}
                aria-label={isExpanded ? "Collapse folder" : "Expand folder"}
                className="flex h-4 w-4 shrink-0 items-center justify-center text-[#8e8ea9] hover:text-[#32324d] cursor-pointer"
              >
                {isExpanded && hasSub ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight
                    className={cn("h-3.5 w-3.5", isActive && "text-[#4945ff]")}
                  />
                )}
              </button>
              <button
                type="button"
                onClick={() => onSelectFolder(folder.id)}
                className="flex-1 truncate text-left cursor-pointer"
              >
                {folder.name}
              </button>
            </div>

            {hasSub && isExpanded && (
              <FolderTreeNodes
                folders={folders}
                parentId={folder.id}
                depth={depth + 1}
                activeFolderId={activeFolderId}
                expandedIds={expandedIds}
                onToggleExpand={onToggleExpand}
                onSelectFolder={onSelectFolder}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function MediaLibraryPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const filterContainerRef = useRef<HTMLDivElement | null>(null);

  // Banner state
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BANNER_DISMISSED_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);

  // Folder & view state
  const [activeFolderId, setActiveFolderId] = useState<number | null>(null);
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<number>>(new Set());
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [sortBy, setSortBy] = useState<SortKind>("updatedAt:desc");
  const [search, setSearch] = useState("");
  const [draggingCanvas, setDraggingCanvas] = useState(false);

  // Cascading Filter Popover State
  const [filterOpen, setFilterOpen] = useState(false);
  const [activeFilterSubmenu, setActiveFilterSubmenu] = useState<
    "type" | "created" | "modified" | null
  >("type");
  const [typeFilters, setTypeFilters] = useState<Set<MediaTypeFilter>>(new Set());
  const [createdPreset, setCreatedPreset] = useState<DatePreset | null>(null);
  const [createdCustomStart, setCreatedCustomStart] = useState("");
  const [createdCustomEnd, setCreatedCustomEnd] = useState("");
  const [showCustomRangePicker, setShowCustomRangePicker] = useState(false);
  const [modifiedPreset, setModifiedPreset] = useState<Exclude<DatePreset, "custom"> | null>(null);

  // Multi-selection state (both folders and files!)
  const [selectedFolderIds, setSelectedFolderIds] = useState<Set<number>>(new Set());
  const [selectedFileIds, setSelectedFileIds] = useState<Set<number>>(new Set());

  // Modals: Create Folder, Rename Folder, Upload from URL, Move Selected, Asset Inspector, Crop
  const [folderCreateOpen, setFolderCreateOpen] = useState(false);
  const [folderName, setFolderName] = useState("");

  const [renameFolderTarget, setRenameFolderTarget] = useState<MediaFolderDto | null>(null);
  const [renameFolderValue, setRenameFolderValue] = useState("");

  const [urlUploadOpen, setUrlUploadOpen] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [urlUploading, setUrlUploading] = useState(false);

  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [moveDestinationFolder, setMoveDestinationFolder] = useState<string>("root");

  const [selectedAsset, setSelectedAsset] = useState<MediaFileDto | null>(null);
  const [editName, setEditName] = useState("");
  const [editAlt, setEditAlt] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editFolder, setEditFolder] = useState<string>("root");
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [cropOpen, setCropOpen] = useState(false);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [cropW, setCropW] = useState(200);
  const [cropH, setCropH] = useState(200);
  const [resizeW, setResizeW] = useState("");
  const [resizeH, setResizeH] = useState("");

  // Close cascading filter popover on outside click
  useEffect(() => {
    if (!filterOpen) return;
    const onMouseDown = (ev: MouseEvent) => {
      if (filterContainerRef.current && !filterContainerRef.current.contains(ev.target as Node)) {
        setFilterOpen(false);
        setShowCustomRangePicker(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [filterOpen]);

  // Reset selections when navigating folders
  useEffect(() => {
    setSelectedFolderIds(new Set());
    setSelectedFileIds(new Set());
  }, [activeFolderId]);

  const foldersQuery = useQuery({
    queryKey: ["media-folders"],
    queryFn: api.listMediaFolders,
  });

  const filesQuery = useQuery({
    queryKey: ["media-files", activeFolderId, search],
    queryFn: () =>
      api.listMediaFiles({
        folderId: search.trim() ? undefined : (activeFolderId ?? "root"),
        q: search.trim() || undefined,
        page: 1,
        pageSize: 200,
      }),
  });

  const allFolders = foldersQuery.data ?? [];
  const rawFiles = filesQuery.data?.data ?? [];
  const currentFolder = allFolders.find((f) => f.id === activeFolderId) ?? null;

  // Filtered & sorted folders + files
  const visibleFolders = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = allFolders.filter((f) =>
      q ? f.name.toLowerCase().includes(q) : (f.parentId ?? null) === activeFolderId,
    );

    if (typeFilters.size > 0 && !typeFilters.has("folder")) {
      return [];
    }

    list = list.filter(
      (f) =>
        matchesDateFilter(f.createdAt, createdPreset, createdCustomStart, createdCustomEnd) &&
        matchesDateFilter(f.updatedAt, modifiedPreset, "", ""),
    );

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case "name:asc":
          return a.name.localeCompare(b.name);
        case "name:desc":
          return b.name.localeCompare(a.name);
        case "createdAt:asc":
          return Date.parse(a.createdAt) - Date.parse(b.createdAt);
        case "createdAt:desc":
          return Date.parse(b.createdAt) - Date.parse(a.createdAt);
        default:
          return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      }
    });
    return sorted;
  }, [
    allFolders,
    activeFolderId,
    search,
    typeFilters,
    createdPreset,
    createdCustomStart,
    createdCustomEnd,
    modifiedPreset,
    sortBy,
  ]);

  const visibleFiles = useMemo(() => {
    const nonFolderTypeFilters = Array.from(typeFilters).filter((t) => t !== "folder");
    const onlyFolderSelected = typeFilters.size === 1 && typeFilters.has("folder");
    if (onlyFolderSelected) return [];

    const list = rawFiles.filter((file) => {
      if (nonFolderTypeFilters.length > 0) {
        const kind = classifyFileKind(file.mime);
        if (!typeFilters.has(kind)) return false;
      }
      if (!matchesDateFilter(file.createdAt, createdPreset, createdCustomStart, createdCustomEnd)) {
        return false;
      }
      if (!matchesDateFilter(file.updatedAt, modifiedPreset, "", "")) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case "name:asc":
          return a.name.localeCompare(b.name);
        case "name:desc":
          return b.name.localeCompare(a.name);
        case "createdAt:asc":
          return Date.parse(a.createdAt) - Date.parse(b.createdAt);
        case "createdAt:desc":
          return Date.parse(b.createdAt) - Date.parse(a.createdAt);
        default:
          return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      }
    });
    return sorted;
  }, [
    rawFiles,
    typeFilters,
    createdPreset,
    createdCustomStart,
    createdCustomEnd,
    modifiedPreset,
    sortBy,
  ]);

  // Note: In Strapi Media Library, header "(11 items)" shows total assets/items in this view
  const displayCount = visibleFiles.length > 0 ? visibleFiles.length : visibleFolders.length;

  const hasActiveFilters =
    Boolean(search.trim()) ||
    typeFilters.size > 0 ||
    createdPreset !== null ||
    modifiedPreset !== null;

  const activeFilterBadgeCount =
    typeFilters.size + (createdPreset ? 1 : 0) + (modifiedPreset ? 1 : 0);

  const clearAllFilters = () => {
    setSearch("");
    setTypeFilters(new Set());
    setCreatedPreset(null);
    setCreatedCustomStart("");
    setCreatedCustomEnd("");
    setModifiedPreset(null);
  };

  const invalidateMedia = () => {
    queryClient.invalidateQueries({ queryKey: ["media-files"] });
    queryClient.invalidateQueries({ queryKey: ["media-folders"] });
    queryClient.invalidateQueries({ queryKey: ["system-overview"] });
  };

  // Folder mutations
  const createFolderMut = useMutation({
    mutationFn: () => api.createMediaFolder(folderName.trim(), activeFolderId),
    onSuccess: () => {
      invalidateMedia();
      if (activeFolderId !== null) {
        setExpandedFolderIds((prev) => new Set(prev).add(activeFolderId));
      }
      setFolderCreateOpen(false);
      setFolderName("");
      pushToast({ title: "Folder created", tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: "Folder error", description: e.message, tone: "error" }),
  });

  const renameFolderMut = useMutation({
    mutationFn: () => api.renameMediaFolder(renameFolderTarget!.id, renameFolderValue.trim()),
    onSuccess: () => {
      invalidateMedia();
      setRenameFolderTarget(null);
      setRenameFolderValue("");
      pushToast({ title: "Folder renamed", tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: "Rename failed", description: e.message, tone: "error" }),
  });

  const deleteFolderMut = useMutation({
    mutationFn: (id: number) => api.deleteMediaFolder(id),
    onSuccess: () => {
      invalidateMedia();
      pushToast({ title: "Folder deleted", tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: "Cannot delete folder", description: e.message, tone: "error" }),
  });

  // Upload mutation
  const uploadMut = useMutation({
    mutationFn: (files: File[]) => api.uploadMediaFiles(files, activeFolderId),
    onSuccess: (uploaded) => {
      invalidateMedia();
      pushToast({
        title: `Uploaded ${uploaded.length} asset${uploaded.length === 1 ? "" : "s"}`,
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({ title: "Upload failed", description: e.message, tone: "error" }),
  });

  // Upload from URL handler
  const handleUploadFromUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlInput.trim();
    if (!raw) return;

    setUrlUploading(true);
    try {
      const urls = raw
        .split(/\r?\n/)
        .map((u) => u.trim())
        .filter(Boolean);

      const fetchedFiles: File[] = [];
      for (const targetUrl of urls) {
        const res = await fetch(targetUrl);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} fetching ${targetUrl}`);
        }
        const blob = await res.blob();
        const parsedUrl = new URL(targetUrl);
        const rawFilename =
          parsedUrl.pathname.split("/").filter(Boolean).pop() ||
          `remote-asset-${Date.now()}.bin`;
        const file = new File([blob], rawFilename, {
          type: blob.type || "application/octet-stream",
        });
        fetchedFiles.push(file);
      }

      if (fetchedFiles.length > 0) {
        await api.uploadMediaFiles(fetchedFiles, activeFolderId);
        invalidateMedia();
        setUrlUploadOpen(false);
        setUrlInput("");
        pushToast({
          title: `Uploaded ${fetchedFiles.length} asset${fetchedFiles.length === 1 ? "" : "s"} from URL`,
          tone: "success",
        });
      }
    } catch (err) {
      pushToast({
        title: "URL upload failed",
        description:
          err instanceof Error
            ? err.message
            : "Ensure the remote URL allows browser CORS access.",
        tone: "error",
      });
    } finally {
      setUrlUploading(false);
    }
  };

  // Asset Edit & Crop mutations
  const openAssetInspector = (file: MediaFileDto) => {
    setSelectedAsset(file);
    setEditName(file.name);
    setEditAlt(file.alternativeText ?? "");
    setEditCaption(file.caption ?? "");
    setEditFolder(file.folderId ? String(file.folderId) : "root");
  };

  const openCropDialog = (file: MediaFileDto) => {
    setCropX(0);
    setCropY(0);
    setCropW(file.width ?? 200);
    setCropH(file.height ?? 200);
    setResizeW("");
    setResizeH("");
    setCropOpen(true);
  };

  const updateMetaMut = useMutation({
    mutationFn: () =>
      api.updateMediaFile(selectedAsset!.id, {
        name: editName,
        alternativeText: editAlt,
        caption: editCaption,
        folderId: editFolder === "root" ? undefined : Number(editFolder),
        moveToRoot: editFolder === "root",
      }),
    onSuccess: (updated) => {
      setSelectedAsset(updated);
      invalidateMedia();
      pushToast({ title: "Asset details saved", tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: "Update failed", description: e.message, tone: "error" }),
  });

  const cropMut = useMutation({
    mutationFn: () =>
      api.cropMediaFile(selectedAsset!.id, {
        x: cropX,
        y: cropY,
        width: cropW,
        height: cropH,
        resizeWidth: resizeW ? Number(resizeW) : undefined,
        resizeHeight: resizeH ? Number(resizeH) : undefined,
      }),
    onSuccess: (cropped) => {
      setSelectedAsset(cropped);
      setCropOpen(false);
      invalidateMedia();
      pushToast({ title: "Image cropped & thumbnail regenerated", tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: "Crop failed", description: e.message, tone: "error" }),
  });

  const deleteSingleFileMut = useMutation({
    mutationFn: ({ id, force }: { id: number; force: boolean }) =>
      api.deleteMediaFile(id, force),
    onSuccess: () => {
      setSelectedAsset(null);
      invalidateMedia();
      pushToast({ title: "Asset deleted", tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: "Delete failed", description: e.message, tone: "error" }),
  });

  // Bulk Move & Bulk Delete mutations
  const bulkMoveMut = useMutation({
    mutationFn: async () => {
      const targetIsRoot = moveDestinationFolder === "root";
      const targetId = targetIsRoot ? undefined : Number(moveDestinationFolder);
      await Promise.all(
        Array.from(selectedFileIds).map((fileId) =>
          api.updateMediaFile(fileId, {
            folderId: targetId,
            moveToRoot: targetIsRoot,
          }),
        ),
      );
    },
    onSuccess: () => {
      const movedCount = selectedFileIds.size;
      setSelectedFileIds(new Set());
      setSelectedFolderIds(new Set());
      setMoveModalOpen(false);
      invalidateMedia();
      pushToast({
        title: `Moved ${movedCount} asset${movedCount === 1 ? "" : "s"}`,
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({ title: "Move failed", description: e.message, tone: "error" }),
  });

  const bulkDeleteMut = useMutation({
    mutationFn: async () => {
      await Promise.all([
        ...Array.from(selectedFileIds).map((id) => api.deleteMediaFile(id, true)),
        ...Array.from(selectedFolderIds).map((id) => api.deleteMediaFolder(id)),
      ]);
    },
    onSuccess: () => {
      setSelectedFileIds(new Set());
      setSelectedFolderIds(new Set());
      invalidateMedia();
      pushToast({ title: "Selected items deleted", tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: "Bulk delete error", description: e.message, tone: "error" }),
  });

  // Selection helpers
  const totalSelectableCount = visibleFolders.length + visibleFiles.length;
  const totalSelectedCount = selectedFolderIds.size + selectedFileIds.size;
  const isAllSelected =
    totalSelectableCount > 0 && totalSelectedCount === totalSelectableCount;
  const isPartiallySelected = totalSelectedCount > 0 && !isAllSelected;

  const selectAllVisible = () => {
    setSelectedFolderIds(new Set(visibleFolders.map((f) => f.id)));
    setSelectedFileIds(new Set(visibleFiles.map((f) => f.id)));
  };

  const clearSelection = () => {
    setSelectedFolderIds(new Set());
    setSelectedFileIds(new Set());
  };

  const toggleMasterSelect = () => {
    if (isAllSelected || isPartiallySelected) {
      clearSelection();
    } else {
      selectAllVisible();
    }
  };

  const toggleFolderSelect = (id: number) => {
    setSelectedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleFileSelect = (id: number) => {
    setSelectedFileIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleTypeCheckbox = (t: MediaTypeFilter) => {
    setTypeFilters((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  };

  const dismissBanner = () => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(BANNER_DISMISSED_KEY, "true");
    } catch {
      // ignore
    }
  };

  const toggleTreeExpand = (folderId: number) => {
    setExpandedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  const activeSortLabel =
    SORT_OPTIONS.find((s) => s.value === sortBy)?.label ?? "Most recent updates";

  return (
    <div
      className="flex min-h-screen flex-col bg-[#f6f6f9]"
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingCanvas(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDraggingCanvas(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingCanvas(false);
        const dropped = Array.from(e.dataTransfer.files ?? []);
        if (dropped.length > 0) uploadMut.mutate(dropped);
      }}
    >
      {/* Hidden multi-file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []);
          if (list.length > 0) uploadMut.mutate(list);
          e.target.value = "";
        }}
      />

      {/* Top Revamped Media Library Announcement Strip */}
      {!bannerDismissed && (
        <div className="relative flex min-h-[48px] items-center justify-center gap-3.5 bg-gradient-to-r from-[#4945ff] via-[#6147ff] to-[#7b4bff] px-12 py-2 text-white">
          <p className="text-center text-[13px]">
            <strong className="font-bold">Introducing the new Media Library</strong>{" "}
            <span className="text-white/95">You&apos;re now using the revamped version.</span>
          </p>
          <button
            type="button"
            onClick={() => setInfoDialogOpen(true)}
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-[4px] bg-white px-3.5 text-xs font-semibold text-[#32324d] shadow-xs transition-colors hover:bg-[#f6f6f9] cursor-pointer"
          >
            Read blog post
          </button>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss announcement"
            className="absolute right-3.5 inline-flex h-7 w-7 items-center justify-center rounded-[4px] bg-white text-[#666687] shadow-xs transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.3} />
          </button>
        </div>
      )}

      {/* Main Split Workspace: Left 232px Folder Sidebar + Right Media Canvas */}
      <div className="flex flex-1">
        {/* Left Media Library Sub-Navigation Sidebar */}
        <aside className="sticky top-0 flex min-h-[calc(100vh-48px)] w-[232px] shrink-0 flex-col border-r border-[#eaeaef] bg-white select-none">
          <div className="px-5 pt-5 pb-4">
            <h2 className="text-[18px] leading-6 font-bold tracking-[-0.01em] text-[#32324d]">
              Media library
            </h2>
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-6">
            {/* Home (Root) Item */}
            <div>
              <button
                type="button"
                onClick={() => setActiveFolderId(null)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-[4px] px-3 py-2 text-[13px] transition-colors cursor-pointer",
                  activeFolderId === null
                    ? "bg-[#f0f0ff] font-semibold text-[#4945ff]"
                    : "font-medium text-[#32324d] hover:bg-[#f6f6f9]",
                )}
              >
                <Home
                  className={cn(
                    "h-4 w-4 shrink-0",
                    activeFolderId === null ? "text-[#4945ff]" : "text-[#32324d]",
                  )}
                />
                <span>Home</span>
              </button>
            </div>

            {/* FOLDERS Tree */}
            <div>
              <div className="mb-1.5 flex items-center gap-2 px-3">
                <Folder className="h-3.5 w-3.5 text-[#8e8ea9]" />
                <span className="text-[11px] font-bold tracking-[0.05em] text-[#666687] uppercase">
                  Folders
                </span>
              </div>

              {allFolders.length === 0 ? (
                <p className="px-3 py-1 text-xs text-[#8e8ea9]">No folders yet</p>
              ) : (
                <FolderTreeNodes
                  folders={allFolders}
                  parentId={null}
                  depth={0}
                  activeFolderId={activeFolderId}
                  expandedIds={expandedFolderIds}
                  onToggleExpand={toggleTreeExpand}
                  onSelectFolder={(id) => setActiveFolderId(id)}
                />
              )}
            </div>
          </nav>
        </aside>

        {/* Right Main Media Canvas */}
        <div
          className={cn(
            "relative min-w-0 flex-1 px-8 pt-6 pb-24 lg:px-10",
            draggingCanvas && "ring-2 ring-inset ring-[#4945ff] bg-[#f0f0ff]/35",
          )}
        >
          <div className="mx-auto max-w-[1440px]">
            {/* Header Row: "<Folder> (<N> items)" + "New v" Button */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <h1 className="text-[20px] leading-7 font-bold tracking-[-0.01em] text-[#32324d]">
                  {currentFolder ? currentFolder.name : "Home"}{" "}
                  <span className="font-semibold text-[#32324d]">
                    ({displayCount} {displayCount === 1 ? "item" : "items"})
                  </span>
                </h1>
                {uploadMut.isPending && (
                  <span className="ml-2 rounded-full bg-[#f0f0ff] px-2.5 py-0.5 text-xs font-semibold text-[#4945ff]">
                    Uploading...
                  </span>
                )}
              </div>

              {/* Primary "New v" Dropdown Button */}
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#4945ff] px-4 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(33,33,52,0.08)] transition-colors hover:bg-[#271fe0] cursor-pointer"
                  >
                    <span>New</span>
                    <ChevronDown className="h-3.5 w-3.5" strokeWidth={2.4} />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={6}
                    className="z-50 w-52 rounded-[4px] border border-[#eaeaef] bg-white p-1.5 shadow-[0_4px_16px_rgba(33,33,52,0.1)]"
                  >
                    <DropdownMenu.Item
                      onSelect={() => setFolderCreateOpen(true)}
                      className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-[13px] text-[#32324d] outline-none hover:bg-[#f6f6f9]"
                    >
                      <FolderPlus className="h-4 w-4 text-[#8e8ea9]" />
                      <span>New folder</span>
                    </DropdownMenu.Item>

                    <DropdownMenu.Item
                      onSelect={() => fileInputRef.current?.click()}
                      className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-[13px] text-[#32324d] outline-none hover:bg-[#f6f6f9]"
                    >
                      <FileUp className="h-4 w-4 text-[#8e8ea9]" />
                      <span>File upload</span>
                    </DropdownMenu.Item>

                    <DropdownMenu.Item
                      onSelect={() => setUrlUploadOpen(true)}
                      className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-3 py-2 text-[13px] text-[#32324d] outline-none hover:bg-[#f6f6f9]"
                    >
                      <Link2 className="h-4 w-4 text-[#8e8ea9]" />
                      <span>File upload from URL</span>
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>

            {/* Toolbar Row: Filter + Search (left) | Sort + Table/Grid View Toggle (right) */}
            <div className="mt-5 mb-5 flex flex-wrap items-center justify-between gap-3">
              {/* Left: Cascading Filter Popover + Search Input */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div ref={filterContainerRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setFilterOpen((o) => !o)}
                    className={cn(
                      "inline-flex h-8 items-center gap-2 rounded-[4px] border bg-white px-3 text-xs font-semibold transition-colors cursor-pointer",
                      activeFilterBadgeCount > 0 || filterOpen
                        ? "border-[#4945ff] text-[#4945ff]"
                        : "border-[#dcdce4] text-[#32324d] hover:border-[#c0c0cf] hover:bg-[#f6f6f9]",
                    )}
                  >
                    <ListFilter className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Filter</span>
                    {activeFilterBadgeCount > 0 && (
                      <span className="rounded-full bg-[#4945ff] px-1.5 text-[10px] text-white">
                        {activeFilterBadgeCount}
                      </span>
                    )}
                  </button>

                  {/* Cascading Two-Pane Strapi Filter Menu */}
                  {filterOpen && (
                    <div className="absolute top-full left-0 z-40 mt-1.5 flex items-start gap-1.5">
                      {/* Primary Category Column */}
                      <div className="w-44 rounded-[4px] border border-[#eaeaef] bg-white p-1.5 shadow-[0_4px_16px_rgba(33,33,52,0.1)]">
                        {(
                          [
                            { id: "type", label: "Type" },
                            { id: "created", label: "Creation date" },
                            { id: "modified", label: "Last modified" },
                          ] as const
                        ).map((cat) => {
                          const isCurrent = activeFilterSubmenu === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onMouseEnter={() => {
                                setActiveFilterSubmenu(cat.id);
                                if (cat.id !== "created") setShowCustomRangePicker(false);
                              }}
                              onClick={() => setActiveFilterSubmenu(cat.id)}
                              className={cn(
                                "flex w-full items-center justify-between rounded-[4px] px-3 py-2 text-left text-[13px] transition-colors cursor-pointer",
                                isCurrent
                                  ? "bg-[#f0f0ff] font-medium text-[#32324d]"
                                  : "text-[#32324d] hover:bg-[#f6f6f9]",
                              )}
                            >
                              <span>{cat.label}</span>
                              <ChevronRight className="h-3.5 w-3.5 text-[#8e8ea9]" />
                            </button>
                          );
                        })}
                      </div>

                      {/* Secondary Cascaded Submenu */}
                      {activeFilterSubmenu === "type" && (
                        <div className="w-44 rounded-[4px] border border-[#eaeaef] bg-white p-2 shadow-[0_4px_16px_rgba(33,33,52,0.1)]">
                          {(
                            [
                              { id: "folder", label: "Folder" },
                              { id: "picture", label: "Picture" },
                              { id: "audio", label: "Audio" },
                              { id: "video", label: "Video" },
                              { id: "document", label: "Document" },
                            ] as const
                          ).map((item) => {
                            const checked = typeFilters.has(item.id);
                            return (
                              <label
                                key={item.id}
                                htmlFor={`media-type-${item.id}`}
                                className="flex cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-[13px] text-[#32324d] hover:bg-[#f6f6f9]"
                              >
                                <Checkbox
                                  id={`media-type-${item.id}`}
                                  checked={checked}
                                  onCheckedChange={() => toggleTypeCheckbox(item.id)}
                                  className="h-4 w-4 rounded-[4px] border-[#c0c0cf] data-[state=checked]:border-[#4945ff] data-[state=checked]:bg-[#4945ff]"
                                />
                                <span>{item.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {activeFilterSubmenu === "created" && (
                        <div className="w-48 rounded-[4px] border border-[#eaeaef] bg-white p-1.5 shadow-[0_4px_16px_rgba(33,33,52,0.1)]">
                          {DATE_PRESETS.map((p) => {
                            const active = createdPreset === p.value;
                            return (
                              <button
                                key={p.value}
                                type="button"
                                onClick={() => {
                                  setCreatedPreset(active ? null : p.value);
                                  setShowCustomRangePicker(false);
                                }}
                                className={cn(
                                  "flex w-full items-center justify-between rounded-[4px] px-3 py-2 text-left text-[13px] transition-colors cursor-pointer",
                                  active
                                    ? "bg-[#f0f0ff] font-semibold text-[#4945ff]"
                                    : "text-[#32324d] hover:bg-[#f6f6f9]",
                                )}
                              >
                                <span>{p.label}</span>
                                {active && <Check className="h-3.5 w-3.5 text-[#4945ff]" />}
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => setShowCustomRangePicker((s) => !s)}
                            className={cn(
                              "flex w-full items-center justify-between rounded-[4px] px-3 py-2 text-left text-[13px] transition-colors cursor-pointer",
                              createdPreset === "custom" || showCustomRangePicker
                                ? "bg-[#f0f0ff] font-medium text-[#4945ff]"
                                : "text-[#32324d] hover:bg-[#f6f6f9]",
                            )}
                          >
                            <span>Select date range</span>
                            <ChevronRight className="h-3.5 w-3.5 text-[#8e8ea9]" />
                          </button>

                          {showCustomRangePicker && (
                            <div className="mt-1 space-y-2 border-t border-[#eaeaef] p-2">
                              <div>
                                <label className="mb-0.5 block text-[10px] font-semibold text-[#666687] uppercase">
                                  From
                                </label>
                                <input
                                  type="date"
                                  value={createdCustomStart}
                                  onChange={(e) => {
                                    setCreatedCustomStart(e.target.value);
                                    setCreatedPreset("custom");
                                  }}
                                  className="h-7 w-full rounded border border-[#dcdce4] px-2 text-xs text-[#32324d]"
                                />
                              </div>
                              <div>
                                <label className="mb-0.5 block text-[10px] font-semibold text-[#666687] uppercase">
                                  To
                                </label>
                                <input
                                  type="date"
                                  value={createdCustomEnd}
                                  onChange={(e) => {
                                    setCreatedCustomEnd(e.target.value);
                                    setCreatedPreset("custom");
                                  }}
                                  className="h-7 w-full rounded border border-[#dcdce4] px-2 text-xs text-[#32324d]"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {activeFilterSubmenu === "modified" && (
                        <div className="w-44 rounded-[4px] border border-[#eaeaef] bg-white p-1.5 shadow-[0_4px_16px_rgba(33,33,52,0.1)]">
                          {DATE_PRESETS.map((p) => {
                            const active = modifiedPreset === p.value;
                            return (
                              <button
                                key={p.value}
                                type="button"
                                onClick={() => setModifiedPreset(active ? null : p.value)}
                                className={cn(
                                  "flex w-full items-center justify-between rounded-[4px] px-3 py-2 text-left text-[13px] transition-colors cursor-pointer",
                                  active
                                    ? "bg-[#f0f0ff] font-semibold text-[#4945ff]"
                                    : "text-[#32324d] hover:bg-[#f6f6f9]",
                                )}
                              >
                                <span>{p.label}</span>
                                {active && <Check className="h-3.5 w-3.5 text-[#4945ff]" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Inline Search Input */}
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8e8ea9]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search"
                    aria-label="Search media"
                    className="h-8 w-52 rounded-[4px] border border-[#dcdce4] bg-white pr-7 pl-8 text-xs text-[#32324d] placeholder:text-[#8e8ea9] transition-colors focus:border-[#4945ff] focus:ring-1 focus:ring-[#4945ff] focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Clear search"
                      className="absolute right-2 text-[#8e8ea9] hover:text-[#32324d] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Active filter clear chip */}
                {activeFilterBadgeCount > 0 && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="inline-flex h-8 items-center gap-1 rounded-[4px] bg-[#f0f0ff] px-2.5 text-xs font-medium text-[#4945ff] hover:bg-[#e0e0ff] cursor-pointer"
                  >
                    <span>Reset filters</span>
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {/* Right: Sort Dropdown + Table view / Grid view Segmented Control */}
              <div className="flex flex-wrap items-center gap-4">
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 text-xs text-[#32324d] hover:text-[#4945ff] cursor-pointer"
                    >
                      <span className="font-semibold">Sort: {activeSortLabel}</span>
                      <ChevronDown className="h-3.5 w-3.5 text-[#666687]" />
                    </button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content
                      align="end"
                      sideOffset={6}
                      className="z-50 w-60 rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg"
                    >
                      {SORT_OPTIONS.map((opt) => (
                        <DropdownMenu.Item
                          key={opt.value}
                          onSelect={() => setSortBy(opt.value)}
                          className={cn(
                            "flex cursor-pointer items-center justify-between rounded-[4px] px-3 py-1.5 text-xs outline-none",
                            sortBy === opt.value
                              ? "bg-[#f0f0ff] font-semibold text-[#4945ff]"
                              : "text-[#32324d] hover:bg-[#f6f6f9]",
                          )}
                        >
                          <span>{opt.label}</span>
                          {sortBy === opt.value && (
                            <Check className="h-3.5 w-3.5 text-[#4945ff]" />
                          )}
                        </DropdownMenu.Item>
                      ))}
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>

                {/* Table view / Grid view Segmented Pill */}
                <div className="inline-flex items-center rounded-[4px] border border-[#eaeaef] bg-[#f0f0f5]/80 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    className={cn(
                      "inline-flex h-7 items-center gap-1.5 rounded-[4px] px-2.5 text-xs font-medium transition-all cursor-pointer",
                      viewMode === "table"
                        ? "bg-white font-semibold text-[#4945ff] shadow-[0_1px_2px_rgba(33,33,52,0.08)]"
                        : "text-[#666687] hover:text-[#32324d]",
                    )}
                  >
                    <ListIcon className="h-3.5 w-3.5" />
                    <span>Table view</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    className={cn(
                      "inline-flex h-7 items-center gap-1.5 rounded-[4px] px-2.5 text-xs font-medium transition-all cursor-pointer",
                      viewMode === "grid"
                        ? "bg-white font-semibold text-[#4945ff] shadow-[0_1px_2px_rgba(33,33,52,0.08)]"
                        : "text-[#666687] hover:text-[#32324d]",
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span>Grid view</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Content Area: Empty State | Grid View | Table View */}
            {filesQuery.isLoading ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="h-44 animate-pulse rounded-[6px] border border-[#eaeaef] bg-white"
                  />
                ))}
              </div>
            ) : visibleFolders.length === 0 && visibleFiles.length === 0 ? (
              <EmptyMediaIllustration
                hasFilters={hasActiveFilters}
                onAddAssets={() => fileInputRef.current?.click()}
                onClearFilters={clearAllFilters}
              />
            ) : viewMode === "grid" ? (
              <div className="space-y-5">
                {/* Folder Cards Row (matches Screenshot 6: `[✓] 📁 demo ...`) */}
                {visibleFolders.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                    {visibleFolders.map((folder) => {
                      const isSelected = selectedFolderIds.has(folder.id);
                      return (
                        <div
                          key={`folder-${folder.id}`}
                          onClick={() => setActiveFolderId(folder.id)}
                          className={cn(
                            "group flex h-12 cursor-pointer items-center justify-between gap-2 rounded-[4px] border px-3 transition-colors",
                            isSelected
                              ? "border-[#4945ff] bg-[#f0f0ff]"
                              : "border-[#eaeaef] bg-white shadow-[0_1px_3px_rgba(33,33,52,0.05)] hover:border-[#c0c0cf]",
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={() => toggleFolderSelect(folder.id)}
                                aria-label={`Select folder ${folder.name}`}
                                className="h-[18px] w-[18px] rounded-[4px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#4945ff] data-[state=checked]:bg-[#4945ff]"
                              />
                            </div>
                            <Folder className="h-4 w-4 shrink-0 fill-[#666687] text-[#666687]" />
                            <span className="truncate text-[13px] font-medium text-[#32324d]">
                              {folder.name}
                            </span>
                          </div>

                          <div onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu.Root>
                              <DropdownMenu.Trigger asChild>
                                <button
                                  type="button"
                                  aria-label={`Actions for folder ${folder.name}`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded text-[#8e8ea9] hover:bg-white/80 hover:text-[#32324d] cursor-pointer"
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </button>
                              </DropdownMenu.Trigger>
                              <DropdownMenu.Portal>
                                <DropdownMenu.Content
                                  align="end"
                                  sideOffset={4}
                                  className="z-50 w-40 rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg"
                                >
                                  <DropdownMenu.Item
                                    onSelect={() => setActiveFolderId(folder.id)}
                                    className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f0f0ff] hover:text-[#4945ff]"
                                  >
                                    <Folder className="h-3.5 w-3.5" />
                                    <span>Open folder</span>
                                  </DropdownMenu.Item>
                                  <DropdownMenu.Item
                                    onSelect={() => {
                                      setRenameFolderTarget(folder);
                                      setRenameFolderValue(folder.name);
                                    }}
                                    className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f0f0ff] hover:text-[#4945ff]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    <span>Rename</span>
                                  </DropdownMenu.Item>
                                  <DropdownMenu.Item
                                    onSelect={() => {
                                      if (window.confirm(`Delete folder "${folder.name}"?`)) {
                                        deleteFolderMut.mutate(folder.id);
                                      }
                                    }}
                                    className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs font-medium text-[#d02b20] outline-none hover:bg-[#fcecea]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Delete</span>
                                  </DropdownMenu.Item>
                                </DropdownMenu.Content>
                              </DropdownMenu.Portal>
                            </DropdownMenu.Root>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 6-Column Asset Grid Cards (matches Screenshot 1 & 6) */}
                {visibleFiles.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                    {visibleFiles.map((file) => {
                      const isImg = file.mime.startsWith("image/");
                      const thumbUrl = file.formats?.thumbnail?.url ?? file.url;
                      const isSelected = selectedFileIds.has(file.id);
                      const cleanTitle = stripExt(file.name, file.ext);

                      return (
                        <div
                          key={`file-${file.id}`}
                          onClick={() => openAssetInspector(file)}
                          className={cn(
                            "group overflow-hidden rounded-[6px] border bg-white transition-all cursor-pointer",
                            isSelected
                              ? "border-[#4945ff] ring-2 ring-[#4945ff]/20"
                              : "border-[#eaeaef] shadow-[0_1px_4px_rgba(33,33,52,0.06)] hover:border-[#c0c0cf]",
                          )}
                        >
                          {/* Preview Thumbnail Area with Top-Left Checkbox Overlay */}
                          <div
                            className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-[#f0f0f5]"
                            style={
                              isImg
                                ? {
                                    backgroundImage:
                                      "repeating-conic-gradient(#f6f6f9 0% 25%, #ffffff 0% 50%)",
                                    backgroundSize: "16px 16px",
                                  }
                                : undefined
                            }
                          >
                            {isImg ? (
                              <img
                                src={thumbUrl}
                                alt={file.alternativeText ?? file.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex flex-col items-center gap-1.5 text-[#8e8ea9]">
                                <AssetTypeIcon mime={file.mime} className="h-8 w-8" />
                                <span className="font-mono text-[10px] font-semibold uppercase">
                                  {file.ext.replace(".", "")}
                                </span>
                              </div>
                            )}

                            {/* Top-Left White Rounded Checkbox */}
                            <div
                              className="absolute top-2.5 left-2.5 z-10"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={() => toggleFileSelect(file.id)}
                                aria-label={`Select ${file.name}`}
                                className="h-[18px] w-[18px] rounded-[4px] border-[#dcdce4] bg-white shadow-xs data-[state=checked]:border-[#4945ff] data-[state=checked]:bg-[#4945ff]"
                              />
                            </div>
                          </div>

                          {/* Card Footer: Type Icon + Truncated Name + "..." Menu */}
                          <div className="flex items-center justify-between gap-2 border-t border-[#f0f0f5] bg-white px-3 py-2.5">
                            <div className="flex min-w-0 items-center gap-2">
                              <AssetTypeIcon mime={file.mime} className="h-4 w-4 shrink-0" />
                              <span className="truncate text-[13px] font-medium text-[#32324d]">
                                {cleanTitle}
                              </span>
                            </div>

                            <div onClick={(e) => e.stopPropagation()}>
                              <AssetRowDropdown
                                file={file}
                                onEdit={() => openAssetInspector(file)}
                                onCopyLink={() => {
                                  navigator.clipboard.writeText(window.location.origin + file.url);
                                  pushToast({ title: "Copied asset link", tone: "default" });
                                }}
                                onMove={() => {
                                  setSelectedFileIds(new Set([file.id]));
                                  setSelectedFolderIds(new Set());
                                  setMoveDestinationFolder(
                                    file.folderId ? String(file.folderId) : "root",
                                  );
                                  setMoveModalOpen(true);
                                }}
                                onDelete={() => {
                                  if (window.confirm(`Delete "${file.name}"?`)) {
                                    deleteSingleFileMut.mutate({ id: file.id, force: true });
                                  }
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Table View (matches Screenshot 7 pixel-for-pixel) */
              <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.06)]">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#eaeaef] bg-white">
                        <th className="w-12 py-3.5 pr-2 pl-5">
                          <button
                            type="button"
                            onClick={toggleMasterSelect}
                            aria-label="Select all items"
                            className={cn(
                              "flex h-[18px] w-[18px] items-center justify-center rounded-[4px] border transition-colors cursor-pointer",
                              isAllSelected || isPartiallySelected
                                ? "border-[#4945ff] bg-[#4945ff] text-white"
                                : "border-[#c0c0cf] bg-white",
                            )}
                          >
                            {isAllSelected ? (
                              <Check className="h-3 w-3" strokeWidth={2.8} />
                            ) : isPartiallySelected ? (
                              <span className="h-[2px] w-2.5 rounded-full bg-white" />
                            ) : null}
                          </button>
                        </th>
                        <th className="px-3 py-3.5 text-[11px] font-bold tracking-[0.05em] text-[#666687] uppercase">
                          Name
                        </th>
                        <th className="w-48 px-4 py-3.5 text-[11px] font-bold tracking-[0.05em] text-[#666687] uppercase">
                          Creation date
                        </th>
                        <th className="w-48 px-4 py-3.5 text-[11px] font-bold tracking-[0.05em] text-[#666687] uppercase">
                          Last modified
                        </th>
                        <th className="w-28 px-4 py-3.5 text-[11px] font-bold tracking-[0.05em] text-[#666687] uppercase">
                          Size
                        </th>
                        <th className="w-14 py-3.5 pr-5 pl-2 text-right">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#eaeaef]">
                      {/* Folder Rows First */}
                      {visibleFolders.map((folder) => {
                        const isSelected = selectedFolderIds.has(folder.id);
                        return (
                          <tr
                            key={`tbl-folder-${folder.id}`}
                            onClick={() => setActiveFolderId(folder.id)}
                            className={cn(
                              "cursor-pointer transition-colors",
                              isSelected ? "bg-[#f0f0ff]/75" : "hover:bg-[#fafafd]",
                            )}
                          >
                            <td
                              className="py-3.5 pr-2 pl-5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={() => toggleFolderSelect(folder.id)}
                                aria-label={`Select folder ${folder.name}`}
                                className="h-[18px] w-[18px] rounded-[4px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#4945ff] data-[state=checked]:bg-[#4945ff]"
                              />
                            </td>
                            <td className="px-3 py-3.5">
                              <div className="flex items-center gap-3">
                                <Folder className="h-4 w-4 shrink-0 fill-[#666687] text-[#666687]" />
                                <span className="truncate text-[13px] font-medium text-[#32324d]">
                                  {folder.name}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-[13px] text-[#666687]">
                              {formatHumanDate(folder.createdAt)}
                            </td>
                            <td className="px-4 py-3.5 text-[13px] text-[#666687]">
                              {formatHumanDate(folder.updatedAt)}
                            </td>
                            <td className="px-4 py-3.5 text-[13px] text-[#666687]">-</td>
                            <td
                              className="py-3.5 pr-5 pl-2 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <DropdownMenu.Root>
                                <DropdownMenu.Trigger asChild>
                                  <button
                                    type="button"
                                    aria-label={`Actions for folder ${folder.name}`}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded text-[#8e8ea9] hover:bg-[#f0f0ff] hover:text-[#4945ff] cursor-pointer"
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </button>
                                </DropdownMenu.Trigger>
                                <DropdownMenu.Portal>
                                  <DropdownMenu.Content
                                    align="end"
                                    sideOffset={4}
                                    className="z-50 w-40 rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg"
                                  >
                                    <DropdownMenu.Item
                                      onSelect={() => setActiveFolderId(folder.id)}
                                      className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f0f0ff] hover:text-[#4945ff]"
                                    >
                                      <Folder className="h-3.5 w-3.5" />
                                      <span>Open</span>
                                    </DropdownMenu.Item>
                                    <DropdownMenu.Item
                                      onSelect={() => {
                                        setRenameFolderTarget(folder);
                                        setRenameFolderValue(folder.name);
                                      }}
                                      className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f0f0ff] hover:text-[#4945ff]"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                      <span>Rename</span>
                                    </DropdownMenu.Item>
                                    <DropdownMenu.Item
                                      onSelect={() => {
                                        if (window.confirm(`Delete folder "${folder.name}"?`)) {
                                          deleteFolderMut.mutate(folder.id);
                                        }
                                      }}
                                      className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs font-medium text-[#d02b20] outline-none hover:bg-[#fcecea]"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      <span>Delete</span>
                                    </DropdownMenu.Item>
                                  </DropdownMenu.Content>
                                </DropdownMenu.Portal>
                              </DropdownMenu.Root>
                            </td>
                          </tr>
                        );
                      })}

                      {/* Asset File Rows */}
                      {visibleFiles.map((file) => {
                        const isSelected = selectedFileIds.has(file.id);
                        const cleanTitle = stripExt(file.name, file.ext);

                        return (
                          <tr
                            key={`tbl-file-${file.id}`}
                            onClick={() => openAssetInspector(file)}
                            className={cn(
                              "cursor-pointer transition-colors",
                              isSelected ? "bg-[#f0f0ff]/75" : "hover:bg-[#fafafd]",
                            )}
                          >
                            <td
                              className="py-3.5 pr-2 pl-5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={() => toggleFileSelect(file.id)}
                                aria-label={`Select ${file.name}`}
                                className="h-[18px] w-[18px] rounded-[4px] border-[#c0c0cf] bg-white data-[state=checked]:border-[#4945ff] data-[state=checked]:bg-[#4945ff]"
                              />
                            </td>
                            <td className="px-3 py-3.5">
                              <div className="flex items-center gap-3">
                                <AssetTypeIcon mime={file.mime} className="h-4 w-4 shrink-0" />
                                <span className="truncate text-[13px] font-medium text-[#32324d]">
                                  {cleanTitle}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-[13px] text-[#666687]">
                              {formatHumanDate(file.createdAt)}
                            </td>
                            <td className="px-4 py-3.5 text-[13px] text-[#666687]">
                              {formatHumanDate(file.updatedAt)}
                            </td>
                            <td className="tabular px-4 py-3.5 text-[13px] text-[#666687]">
                              {formatFileSize(file.size)}
                            </td>
                            <td
                              className="py-3.5 pr-5 pl-2 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <AssetRowDropdown
                                file={file}
                                onEdit={() => openAssetInspector(file)}
                                onCopyLink={() => {
                                  navigator.clipboard.writeText(window.location.origin + file.url);
                                  pushToast({ title: "Copied asset link", tone: "default" });
                                }}
                                onMove={() => {
                                  setSelectedFileIds(new Set([file.id]));
                                  setSelectedFolderIds(new Set());
                                  setMoveDestinationFolder(
                                    file.folderId ? String(file.folderId) : "root",
                                  );
                                  setMoveModalOpen(true);
                                }}
                                onDelete={() => {
                                  if (window.confirm(`Delete "${file.name}"?`)) {
                                    deleteSingleFileMut.mutate({ id: file.id, force: true });
                                  }
                                }}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Floating Bottom Bulk-Action Bar (matches Screenshot 6 & 7) */}
          {totalSelectedCount > 0 && (
            <div className="fixed bottom-6 left-[calc(288px+50%-144px)] z-40 -translate-x-1/2">
              <div className="flex items-center gap-3 rounded-[6px] border border-[#eaeaef] bg-white px-4 py-2.5 shadow-[0_6px_24px_rgba(33,33,52,0.12)]">
                <span className="text-xs font-semibold text-[#32324d]">
                  {totalSelectedCount} {totalSelectedCount === 1 ? "item" : "items"} selected
                </span>

                <button
                  type="button"
                  onClick={isAllSelected ? clearSelection : selectAllVisible}
                  className="text-xs font-semibold text-[#4945ff] hover:text-[#271fe0] hover:underline cursor-pointer"
                >
                  {isAllSelected ? "Deselect all" : "Select all"}
                </button>

                <div className="flex items-center gap-1.5 pl-1">
                  {/* Move selected files button (→) */}
                  <button
                    type="button"
                    disabled={selectedFileIds.size === 0}
                    onClick={() => {
                      setMoveDestinationFolder(activeFolderId ? String(activeFolderId) : "root");
                      setMoveModalOpen(true);
                    }}
                    title="Move to folder"
                    aria-label="Move selected items"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#32324d] transition-colors hover:bg-[#f6f6f9] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>

                  {/* Delete selected items button (pink-tinted trash square) */}
                  <button
                    type="button"
                    disabled={bulkDeleteMut.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Delete ${totalSelectedCount} selected ${totalSelectedCount === 1 ? "item" : "items"} permanently?`,
                        )
                      ) {
                        bulkDeleteMut.mutate();
                      }
                    }}
                    title="Delete selected"
                    aria-label="Delete selected items"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#f5c0b8] bg-[#fcecea] text-[#d02b20] transition-colors hover:bg-[#f9d7d3] disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="h-4 w-px bg-[#eaeaef]" />

                <button
                  type="button"
                  onClick={clearSelection}
                  aria-label="Clear selection"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-[#666687] hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* Modals & Dialogs                                                      */}
      {/* ===================================================================== */}

      {/* Read Blog Post / Revamped Media Library Info Modal */}
      <Dialog open={infoDialogOpen} onOpenChange={setInfoDialogOpen}>
        <DialogContent
          title="Revamped Media Library"
          description="What's new in the RAPI Media Library experience"
        >
          <div className="space-y-2.5 text-xs leading-relaxed text-[#666687]">
            <p>
              Navigate nested folders directly from the left tree sidebar, filter assets by media
              type or creation/modification dates, switch seamlessly between Grid and Table views,
              and batch-manage assets from the floating selection bar.
            </p>
            <div className="flex justify-end pt-2">
              <Button
                type="button"
                size="sm"
                onClick={() => setInfoDialogOpen(false)}
                className="border-[#4945ff] bg-[#4945ff] hover:bg-[#271fe0]"
              >
                Got it
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Folder Modal */}
      <Dialog open={folderCreateOpen} onOpenChange={setFolderCreateOpen}>
        <DialogContent title="Add new folder">
          <form
            className="space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (folderName.trim()) createFolderMut.mutate();
            }}
          >
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">Name</label>
              <Input
                required
                autoFocus
                placeholder="e.g. demo"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                className="h-9"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={() => setFolderCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!folderName.trim() || createFolderMut.isPending}
                className="border-[#4945ff] bg-[#4945ff] hover:bg-[#271fe0]"
              >
                Create
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename Folder Modal */}
      <Dialog
        open={Boolean(renameFolderTarget)}
        onOpenChange={(o) => !o && setRenameFolderTarget(null)}
      >
        <DialogContent title="Rename folder">
          <form
            className="space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (renameFolderValue.trim()) renameFolderMut.mutate();
            }}
          >
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">Folder name</label>
              <Input
                required
                autoFocus
                value={renameFolderValue}
                onChange={(e) => setRenameFolderValue(e.target.value)}
                className="h-9"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRenameFolderTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!renameFolderValue.trim() || renameFolderMut.isPending}
                className="border-[#4945ff] bg-[#4945ff] hover:bg-[#271fe0]"
              >
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* File Upload from URL Modal */}
      <Dialog open={urlUploadOpen} onOpenChange={setUrlUploadOpen}>
        <DialogContent
          title="File upload from URL"
          description="Enter one URL per line to fetch and upload directly into the current folder."
        >
          <form className="space-y-3.5" onSubmit={handleUploadFromUrl}>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">URL</label>
              <textarea
                rows={4}
                required
                placeholder="https://images.example.com/banner.png"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="w-full rounded-[4px] border border-[#dcdce4] bg-white px-3 py-2 text-xs text-[#32324d] placeholder:text-[#8e8ea9] focus:border-[#4945ff] focus:ring-1 focus:ring-[#4945ff] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={() => setUrlUploadOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!urlInput.trim() || urlUploading}
                className="border-[#4945ff] bg-[#4945ff] hover:bg-[#271fe0]"
              >
                {urlUploading ? "Uploading..." : "Upload"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Move Elements to Folder Modal */}
      <Dialog open={moveModalOpen} onOpenChange={setMoveModalOpen}>
        <DialogContent title="Move elements to">
          <div className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#32324d]">Location</label>
              <Select
                value={moveDestinationFolder}
                onValueChange={setMoveDestinationFolder}
                options={[
                  { value: "root", label: "Home (Media Library Root)" },
                  ...allFolders.map((f) => ({ value: String(f.id), label: f.name })),
                ]}
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={() => setMoveModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={bulkMoveMut.isPending}
                onClick={() => bulkMoveMut.mutate()}
                className="border-[#4945ff] bg-[#4945ff] hover:bg-[#271fe0]"
              >
                {bulkMoveMut.isPending ? "Moving..." : "Move"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Asset Details / Edit Modal */}
      <Dialog
        open={Boolean(selectedAsset)}
        onOpenChange={(o) => {
          if (!o) setSelectedAsset(null);
        }}
      >
        {selectedAsset && (
          <DialogContent
            title="Details"
            description={`${selectedAsset.mime} · ${formatFileSize(selectedAsset.size)}`}
            className="max-w-2xl"
          >
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="space-y-3">
                <div
                  className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-[4px] border border-[#eaeaef] bg-[#f6f6f9]"
                  style={
                    selectedAsset.mime.startsWith("image/")
                      ? {
                          backgroundImage:
                            "repeating-conic-gradient(#f0f0f5 0% 25%, #ffffff 0% 50%)",
                          backgroundSize: "16px 16px",
                        }
                      : undefined
                  }
                >
                  {selectedAsset.mime.startsWith("image/") ? (
                    <img
                      src={selectedAsset.url}
                      alt={selectedAsset.alternativeText ?? selectedAsset.name}
                      className="max-h-52 object-contain"
                    />
                  ) : (
                    <AssetTypeIcon mime={selectedAsset.mime} className="h-12 w-12" />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {selectedAsset.width && selectedAsset.height && (
                    <Badge tone="mono">
                      {selectedAsset.width}×{selectedAsset.height}
                    </Badge>
                  )}
                  <Badge tone="neutral">{formatHumanDate(selectedAsset.createdAt)}</Badge>
                  <Badge tone={selectedAsset.usageCount > 0 ? "indigo" : "neutral"}>
                    {selectedAsset.usageCount} ref{selectedAsset.usageCount === 1 ? "" : "s"}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      navigator.clipboard.writeText(window.location.origin + selectedAsset.url);
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 1500);
                    }}
                  >
                    {copiedUrl ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Copy link
                  </Button>

                  <Button type="button" size="sm" variant="secondary" asChild>
                    <a href={selectedAsset.url} download={selectedAsset.name}>
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                  </Button>

                  {selectedAsset.mime.startsWith("image/") && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => openCropDialog(selectedAsset)}
                    >
                      <Crop className="h-3.5 w-3.5" />
                      Crop
                    </Button>
                  )}
                </div>
              </div>

              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  updateMetaMut.mutate();
                }}
              >
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#32324d]">File name</label>
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#32324d]">
                    Alternative text
                  </label>
                  <Input value={editAlt} onChange={(e) => setEditAlt(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#32324d]">Caption</label>
                  <Input value={editCaption} onChange={(e) => setEditCaption(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#32324d]">Location</label>
                  <Select
                    value={editFolder}
                    onValueChange={setEditFolder}
                    options={[
                      { value: "root", label: "Home" },
                      ...allFolders.map((f) => ({ value: String(f.id), label: f.name })),
                    ]}
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    disabled={deleteSingleFileMut.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          selectedAsset.usageCount > 0
                            ? `This asset is referenced in ${selectedAsset.usageCount} entry(s). Delete anyway?`
                            : `Delete "${selectedAsset.name}" permanently?`,
                        )
                      ) {
                        deleteSingleFileMut.mutate({ id: selectedAsset.id, force: true });
                      }
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={updateMetaMut.isPending}
                    className="border-[#4945ff] bg-[#4945ff] hover:bg-[#271fe0]"
                  >
                    Finish
                  </Button>
                </div>
              </form>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Crop & Resize Dialog */}
      <Dialog open={cropOpen} onOpenChange={setCropOpen}>
        <DialogContent
          title="Crop & resize image"
          description="Crops the asset via the Rust image engine and regenerates responsive thumbnails."
        >
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              cropMut.mutate();
            }}
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#32324d]">Origin X (px)</label>
                <Input
                  type="number"
                  min={0}
                  value={cropX}
                  onChange={(e) => setCropX(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#32324d]">Origin Y (px)</label>
                <Input
                  type="number"
                  min={0}
                  value={cropY}
                  onChange={(e) => setCropY(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#32324d]">
                  Crop width (px)
                </label>
                <Input
                  type="number"
                  min={1}
                  value={cropW}
                  onChange={(e) => setCropW(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#32324d]">
                  Crop height (px)
                </label>
                <Input
                  type="number"
                  min={1}
                  value={cropH}
                  onChange={(e) => setCropH(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-[#eaeaef] pt-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#666687]">
                  Resize width (optional)
                </label>
                <Input
                  type="number"
                  min={1}
                  placeholder="Keep cropped"
                  value={resizeW}
                  onChange={(e) => setResizeW(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#666687]">
                  Resize height (optional)
                </label>
                <Input
                  type="number"
                  min={1}
                  placeholder="Keep cropped"
                  value={resizeH}
                  onChange={(e) => setResizeH(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setCropOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={cropMut.isPending}
                className="border-[#4945ff] bg-[#4945ff] hover:bg-[#271fe0]"
              >
                Apply crop
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AssetRowDropdown({
  file,
  onEdit,
  onCopyLink,
  onMove,
  onDelete,
}: {
  file: MediaFileDto;
  onEdit: () => void;
  onCopyLink: () => void;
  onMove: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`Actions for ${file.name}`}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-[#8e8ea9] hover:bg-[#f0f0ff] hover:text-[#4945ff] cursor-pointer"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-50 w-44 rounded-[4px] border border-[#eaeaef] bg-white p-1 shadow-lg"
        >
          <DropdownMenu.Item
            onSelect={onEdit}
            className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f0f0ff] hover:text-[#4945ff]"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Details / Edit</span>
          </DropdownMenu.Item>

          <DropdownMenu.Item
            onSelect={onCopyLink}
            className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f0f0ff] hover:text-[#4945ff]"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy link</span>
          </DropdownMenu.Item>

          <DropdownMenu.Item
            asChild
            className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f0f0ff] hover:text-[#4945ff]"
          >
            <a href={file.url} download={file.name}>
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </a>
          </DropdownMenu.Item>

          <DropdownMenu.Item
            onSelect={onMove}
            className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs text-[#32324d] outline-none hover:bg-[#f0f0ff] hover:text-[#4945ff]"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>Move to...</span>
          </DropdownMenu.Item>

          <div className="my-1 h-px bg-[#eaeaef]" />

          <DropdownMenu.Item
            onSelect={onDelete}
            className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-xs font-medium text-[#d02b20] outline-none hover:bg-[#fcecea]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
