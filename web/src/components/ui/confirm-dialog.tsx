import { t } from "@/i18n";
import { AlertCircle } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  cancelLabel?: string;
  confirmLabel?: string;
  /**
   * "soft-danger" matches Strapi v5 Media Library & Content Manager delete modal:
   *   - light pink button (`#fcecea` bg, `#f5c0b8` border, `#d02b20` bold text)
   *   - clean centered text with no warning icon
   * "solid-danger" matches Strapi v5 Unsaved-Changes modal:
   *   - solid coral-red button (`#ee5e52`) + red `!` warning icon above message
   */
  variant?: "soft-danger" | "solid-danger";
  loading?: boolean;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  cancelLabel = "Cancel",
  confirmLabel = "Confirm",
  variant = "soft-danger",
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideHeader
        title={title}
        overlayClassName="z-[60] bg-[#212134]/25"
        className="z-[70] max-w-[416px] overflow-hidden rounded-[4px] border border-[#eaeaef] p-0 shadow-[0_8px_32px_rgba(33,33,52,0.16)]"
      >
        {/* Centered Header */}
        <div className="border-b border-[#eaeaef] bg-white px-6 py-4 text-center">
          <h3 className="text-[16px] leading-6 font-bold tracking-[-0.01em] text-[#32324d]">
            {title}
          </h3>
        </div>

        {/* Centered Body */}
        <div className="flex flex-col items-center justify-center bg-white px-7 py-8 text-center">
          {variant === "solid-danger" && (
            <div className="mb-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#d02b20] text-white">
              <AlertCircle className="h-4 w-4 fill-[#d02b20] text-white" />
            </div>
          )}
          <p className="text-[13px] leading-relaxed text-[#32324d]">{description}</p>
        </div>

        {/* Equal-Width 2-Column Footer */}
        <div
          className={cn(
            "grid grid-cols-2 gap-2.5 border-t border-[#eaeaef] px-4 py-3.5",
            variant === "solid-danger" ? "bg-[#f6f6f9]/80" : "bg-white",
          )}
        >
          <button
            type="button"
            disabled={loading}
            onClick={() => onOpenChange(false)}
            className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={cn(
              "inline-flex h-9 items-center justify-center rounded-[4px] px-4 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer",
              variant === "solid-danger"
                ? "bg-[#ee5e52] text-white hover:bg-[#d02b20]"
                : "border border-[#f5c0b8] bg-[#fcecea] text-[#d02b20] hover:border-[#ee5e52] hover:bg-[#f9d7d3]",
            )}
          >
            {loading ? t("Deleting...") : confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
