import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HelpCircle, LogOut } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, useToast } from "@/components/ui";
import { useAuthStore } from "@/features/auth/auth-store";
import { type AdminSessionDto, api } from "@/lib/api";

function parseDeviceLabel(ua: string | null): string {
  if (!ua) return "Browser session";
  const lower = ua.toLowerCase();

  let browser = "Browser";
  if (lower.includes("edg/")) browser = "Edge";
  else if (lower.includes("chrome/") && !lower.includes("chromium")) browser = "Chrome";
  else if (lower.includes("firefox/")) browser = "Firefox";
  else if (lower.includes("safari/") && !lower.includes("chrome/")) browser = "Safari";
  else if (lower.includes("curl/")) browser = "curl";

  let os = "Unknown OS";
  if (lower.includes("mac os") || lower.includes("macintosh")) os = "macOS";
  else if (lower.includes("windows")) os = "Windows";
  else if (lower.includes("linux")) os = "Linux";
  else if (lower.includes("iphone") || lower.includes("ipad")) os = "iOS";
  else if (lower.includes("android")) os = "Android";

  return `${browser} on ${os}`;
}

function formatRelativeTime(isoString: string): string {
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return isoString;
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} ${mins === 1 ? "minute" : "minutes"} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ${hrs === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

function RedAlertCircleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="mx-auto h-6 w-6 shrink-0"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" fill="#d02b20" />
      <rect x="11" y="7" width="2" height="6.5" rx="1" fill="#ffffff" />
      <circle cx="12" cy="16.5" r="1.2" fill="#ffffff" />
    </svg>
  );
}

type ConfirmAction =
  | { kind: "single"; session: AdminSessionDto }
  | { kind: "others" }
  | { kind: "all" }
  | null;

export function ActiveDevicesPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const { refreshToken, clearSession } = useAuthStore();

  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const sessionsQuery = useQuery({
    queryKey: ["my-sessions"],
    queryFn: () => api.listMySessions(refreshToken),
  });

  const revokeSingleMut = useMutation({
    mutationFn: (session: AdminSessionDto) => api.revokeMySession(session.id),
    onSuccess: (_res, session) => {
      queryClient.invalidateQueries({ queryKey: ["my-sessions"] });
      setConfirmAction(null);
      if (session.isCurrent) {
        clearSession();
        navigate("/login", { replace: true });
      } else {
        pushToast({ title: t("Session ended"), tone: "success" });
      }
    },
    onError: (e: Error) =>
      pushToast({ title: t("Failed to end session"), description: e.message, tone: "error" }),
  });

  const revokeOthersMut = useMutation({
    mutationFn: () => api.revokeOtherSessions(refreshToken ?? ""),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-sessions"] });
      setConfirmAction(null);
      pushToast({ title: t("Logged out of other devices"), tone: "success" });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Action failed"), description: e.message, tone: "error" }),
  });

  const revokeAllMut = useMutation({
    mutationFn: () => api.revokeAllSessions(),
    onSuccess: () => {
      setConfirmAction(null);
      clearSession();
      navigate("/login", { replace: true });
    },
    onError: (e: Error) =>
      pushToast({ title: t("Action failed"), description: e.message, tone: "error" }),
  });

  const sessions = sessionsQuery.data ?? [];
  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  const isPending =
    revokeSingleMut.isPending || revokeOthersMut.isPending || revokeAllMut.isPending;

  const handleConfirm = () => {
    if (!confirmAction) return;
    if (confirmAction.kind === "single") {
      revokeSingleMut.mutate(confirmAction.session);
    } else if (confirmAction.kind === "others") {
      revokeOthersMut.mutate();
    } else {
      revokeAllMut.mutate();
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header */}
        <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {t("Active Devices")}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">
              {t("These are the devices and sessions currently signed in to your account.")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href="https://docs.strapi.io/user-docs/settings/managing-users"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Active devices documentation")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              disabled={otherSessionsCount === 0}
              onClick={() => setConfirmAction({ kind: "others" })}
              className="inline-flex h-9 items-center gap-2 rounded-[4px] border border-[#f4cab6] bg-[#fdf2ed] px-3.5 text-xs font-semibold text-[#b7410e] transition-colors hover:bg-[#fbe5da] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t("Log out of other devices")}</span>
            </button>

            <button
              type="button"
              disabled={sessions.length === 0}
              onClick={() => setConfirmAction({ kind: "all" })}
              className="inline-flex h-9 items-center gap-2 rounded-[4px] border border-[#f5c0b8] bg-[#fcecea] px-3.5 text-xs font-semibold text-[#d02b20] transition-colors hover:bg-[#f9d7d3] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t("Log out of all devices")}</span>
            </button>
          </div>
        </div>

        {/* Active Devices Table Card */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {sessionsQuery.isLoading ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("Loading active devices...")}
            </div>
          ) : sessions.length === 0 ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("No active sessions found.")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="w-[38%] px-6 py-4">{t("DEVICE")}</th>
                    <th className="w-[22%] px-6 py-4">{t("SIGNED IN")}</th>
                    <th className="w-[22%] px-6 py-4">{t("LAST USED")}</th>
                    <th className="px-6 py-4 text-right">{t("ACTIONS")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px] text-[#32324d]">
                  {sessions.map((session) => (
                    <tr key={session.id} className="transition-colors hover:bg-[#fafafd]">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5">
                          <span className="font-normal text-[#32324d]">
                            {parseDeviceLabel(session.userAgent)}
                          </span>
                          {session.isCurrent && (
                            <span className="inline-flex items-center rounded-[4px] bg-[#eaeaef] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                              {t("THIS DEVICE")}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-[#32324d]">
                        {formatRelativeTime(session.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-[#32324d]">
                        {formatRelativeTime(session.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ kind: "single", session })}
                          aria-label={t("End this session")}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fcecea] hover:text-[#d02b20] cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal (Matches Screenshot 4) */}
      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => !open && !isPending && setConfirmAction(null)}
      >
        <DialogContent
          hideHeader
          title={t("Confirmation")}
          overlayClassName="z-[60] bg-[#212134]/35"
          className="z-[70] max-w-[420px] rounded-[4px] border border-[#eaeaef] bg-white p-6 shadow-[0_12px_40px_rgba(33,33,52,0.28)]"
        >
          <div>
            <h3 className="text-center text-[18px] leading-6 font-bold text-[#32324d]">
              {t("Confirmation")}
            </h3>

            <div className="mt-5">
              <RedAlertCircleIcon />
            </div>

            <p className="mt-3 text-center text-[13px] leading-5 text-[#32324d]">
              {confirmAction?.kind === "others"
                ? "Are you sure you want to log out of all other devices? Those devices will need to log in again."
                : confirmAction?.kind === "all"
                  ? "Are you sure you want to log out of all devices including this one? You will need to log in again."
                  : "Are you sure you want to end this session? The device will need to log in again."}
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setConfirmAction(null)}
                className="inline-flex h-9 w-full items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirm}
                className="inline-flex h-9 w-full items-center justify-center rounded-[4px] border border-[#f5c0b8] bg-[#fcecea] px-4 text-xs font-semibold text-[#d02b20] transition-colors hover:bg-[#f9d7d3] cursor-pointer"
              >
                {isPending ? "Ending..." : "Confirm"}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
