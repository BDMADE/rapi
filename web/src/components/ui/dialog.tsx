import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { type ComponentPropsWithoutRef, forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export const DialogContent = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    title: string;
    description?: string;
    hideHeader?: boolean;
    overlayClassName?: string;
  }
>(({ className, children, title, description, hideHeader = false, overlayClassName, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay
      className={cn("fixed inset-0 z-40 bg-[#212134]/30 backdrop-blur-[0.5px]", overlayClassName)}
    />
    <DialogPrimitive.Content
      ref={ref}
      aria-describedby={description ? undefined : undefined}
      className={cn(
        "fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[4px] border border-[#eaeaef] bg-white p-5 shadow-[0_8px_32px_rgba(33,33,52,0.16)] focus:outline-none",
        className,
      )}
      {...props}
    >
      {hideHeader ? (
        <>
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          {description && (
            <DialogPrimitive.Description className="sr-only">
              {description}
            </DialogPrimitive.Description>
          )}
        </>
      ) : (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <DialogPrimitive.Title className="text-sm font-semibold text-[#32324d]">
              {title}
            </DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="mt-0.5 text-xs text-[#666687]">
                {description}
              </DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close className="rounded p-1 text-[#8e8ea9] hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer">
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>
        </div>
      )}
      {children}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
));
DialogContent.displayName = "DialogContent";
