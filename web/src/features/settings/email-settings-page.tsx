import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, HelpCircle, Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/ui";
import { type UpdateEmailSettingsPayload, api } from "@/lib/api";
import { cn } from "@/lib/utils";

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMAIL_PROVIDER_OPTIONS: { value: string; label: string }[] = [
  { value: "sendmail", label: t("sendmail") },
  { value: "nodemailer", label: t("nodemailer") },
];

function SolidEnvelopeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={cn("h-3.5 w-3.5 shrink-0", className)}
      aria-hidden="true"
    >
      <rect x="2" y="4.5" width="20" height="15" rx="2" fill="currentColor" />
      <path
        d="M3.5 6.5L12 12.75L20.5 6.5"
        stroke="#eaeaef"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SolidSelectCaret({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn("h-4 w-4 shrink-0", className)}
      aria-hidden="true"
    >
      <path d="M7 9.5L12 14.5L17 9.5H7Z" />
    </svg>
  );
}

function ProviderSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  const currentLabel =
    EMAIL_PROVIDER_OPTIONS.find((opt) => opt.value === value)?.label ?? value;

  return (
    <div ref={containerRef} className="relative">
      <button
        id="email-provider-select"
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-[4px] border bg-white px-4 text-left text-[13px] text-[#32324d] transition-colors cursor-pointer",
          open
            ? "border-[#b7410e] ring-1 ring-[#b7410e]"
            : "border-[#dcdce4] hover:border-[#a5a5ba]",
        )}
      >
        <span className="truncate">{currentLabel}</span>
        <SolidSelectCaret className="text-[#666687]" />
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-1 w-full rounded-[4px] border border-[#eaeaef] bg-white py-1.5 shadow-[0_6px_24px_rgba(33,33,52,0.12)]">
          {EMAIL_PROVIDER_OPTIONS.map((opt) => {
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

export function EmailSettingsPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ["email-settings"],
    queryFn: api.getEmailSettings,
  });

  // Editable Configuration state
  const [senderName, setSenderName] = useState("Strapi");
  const [senderEmail, setSenderEmail] = useState("no-reply@strapi.io");
  const [replyToEmail, setReplyToEmail] = useState("");
  const [provider, setProvider] = useState("sendmail");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUsername, setSmtpUsername] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [clearSavedPassword, setClearSavedPassword] = useState(false);

  // Test Email Delivery state
  const [recipientEmail, setRecipientEmail] = useState("");

  useEffect(() => {
    const s = statusQuery.data;
    if (!s) return;
    setSenderName(s.defaultSenderName ?? "Strapi");
    setSenderEmail(s.defaultSenderEmail ?? "no-reply@strapi.io");
    setReplyToEmail(s.defaultReplyTo ?? "");
    setProvider(s.provider === "nodemailer" || s.provider === "smtp" ? "nodemailer" : "sendmail");
    setSmtpHost(s.smtpHost ?? "");
    setSmtpPort(String(s.smtpPort || 587));
    setSmtpUsername(s.smtpUsername ?? "");
    setSmtpPassword("");
    setClearSavedPassword(false);
  }, [statusQuery.data]);

  const isDirty = useMemo(() => {
    const s = statusQuery.data;
    if (!s) return false;
    const baseProvider =
      s.provider === "nodemailer" || s.provider === "smtp" ? "nodemailer" : "sendmail";
    return (
      senderName !== (s.defaultSenderName ?? "") ||
      senderEmail !== (s.defaultSenderEmail ?? "") ||
      replyToEmail !== (s.defaultReplyTo ?? "") ||
      provider !== baseProvider ||
      smtpHost !== (s.smtpHost ?? "") ||
      smtpPort !== String(s.smtpPort || 587) ||
      smtpUsername !== (s.smtpUsername ?? "") ||
      smtpPassword.length > 0 ||
      clearSavedPassword
    );
  }, [
    statusQuery.data,
    senderName,
    senderEmail,
    replyToEmail,
    provider,
    smtpHost,
    smtpPort,
    smtpUsername,
    smtpPassword,
    clearSavedPassword,
  ]);

  const parsedPort = Number(smtpPort);
  const isPortValid =
    Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535;
  const isSenderEmailValid = SIMPLE_EMAIL_REGEX.test(senderEmail.trim());
  const isSmtpValid = provider !== "nodemailer" || (smtpHost.trim().length > 0 && isPortValid);
  const canSaveConfig = isDirty && isSenderEmailValid && isSmtpValid;

  const saveConfigMut = useMutation({
    mutationFn: () => {
      const payload: UpdateEmailSettingsPayload = {
        defaultSenderName: senderName.trim(),
        defaultSenderEmail: senderEmail.trim(),
        defaultReplyTo: replyToEmail.trim(),
        provider,
        smtpHost: smtpHost.trim() || null,
        smtpPort: isPortValid ? parsedPort : 587,
        smtpUsername: smtpUsername.trim() || null,
      };
      if (smtpPassword.length > 0) {
        payload.smtpPassword = smtpPassword;
      } else if (clearSavedPassword) {
        payload.smtpPassword = "";
      }
      return api.updateEmailSettings(payload);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["email-settings"], updated);
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      setSmtpPassword("");
      setClearSavedPassword(false);
      pushToast({
        title: t("Saved"),
        description: t("Email plugin configuration updated."),
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to save configuration"),
        description: e.message,
        tone: "error",
      }),
  });

  const trimmedRecipient = recipientEmail.trim();
  const canSendTest = SIMPLE_EMAIL_REGEX.test(trimmedRecipient);

  const sendTestMut = useMutation({
    mutationFn: () => api.sendTestEmail(trimmedRecipient),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["email-outbox"] });
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      pushToast({
        title: t("Success"),
        description: `Email sent to ${trimmedRecipient}`,
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to send test email"),
        description: e.message,
        tone: "error",
      }),
  });

  const handleSaveConfigSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSaveConfig || saveConfigMut.isPending) return;
    saveConfigMut.mutate();
  };

  const handleSendTestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSendTest || sendTestMut.isPending) return;
    sendTestMut.mutate();
  };

  const hasSavedPassword = Boolean(statusQuery.data?.hasSmtpPassword) && !clearSavedPassword;

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header */}
        <div className="mb-7 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {t("Configuration")}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">
              {t("Test the settings for the Email plugin")}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <a
              href="https://docs.strapi.io/dev-docs/plugins/email"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Email plugin documentation")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              disabled={!canSaveConfig || saveConfigMut.isPending}
              onClick={() => saveConfigMut.mutate()}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-[4px] border px-4 text-xs font-semibold transition-colors",
                canSaveConfig && !saveConfigMut.isPending
                  ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                  : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
              )}
            >
              {saveConfigMut.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
              )}
              <span>{t("Save")}</span>
            </button>
          </div>
        </div>

        <div className="space-y-6">
          {/* Card 1: Editable Configuration persisted in SQLite */}
          <form
            onSubmit={handleSaveConfigSubmit}
            className="rounded-[4px] border border-[#eaeaef] bg-white px-8 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]"
          >
            <div>
              <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">
                {t("Configuration")}
              </h2>
              <p className="mt-0.5 text-[12px] leading-5 text-[#32324d]">
                Configure your email plugin settings below or checkout this{" "}
                <a
                  href="https://docs.strapi.io/dev-docs/plugins/email"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#b7410e] underline hover:text-[#9a350a]"
                >
                  {t("Link")}
                </a>{" "}
                for the documentation.
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="email-default-sender-name"
                  className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                >
                  {t("Default sender name")}
                </label>
                <input
                  id="email-default-sender-name"
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder={t("ex: Strapi")}
                  className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="email-default-sender-email"
                  className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                >
                  {t("Default sender email")}<span className="ml-0.5 text-[#d02b20]">*</span>
                </label>
                <input
                  id="email-default-sender-email"
                  type="email"
                  required
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder={t("no-reply@strapi.io")}
                  className={cn(
                    "h-10 w-full rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:outline-none",
                    senderEmail.trim().length > 0 && !isSenderEmailValid
                      ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                      : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                  )}
                />
                {senderEmail.trim().length > 0 && !isSenderEmailValid && (
                  <p className="mt-1 text-[11px] text-[#d02b20]">
                    {t("Please enter a valid email address")}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="email-default-response-email"
                  className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                >
                  {t("Default response email")}
                </label>
                <input
                  id="email-default-response-email"
                  type="text"
                  value={replyToEmail}
                  onChange={(e) => setReplyToEmail(e.target.value)}
                  placeholder="ex: Strapi <example@strapi.io>"
                  className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="email-provider-select"
                  className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                >
                  {t("Email provider")}
                </label>
                <ProviderSelect value={provider} onChange={setProvider} />
              </div>
            </div>

            {/* Conditional SMTP Relay fields when `nodemailer` provider is selected */}
            {provider === "nodemailer" && (
              <div className="mt-5 border-t border-[#f0f0f5] pt-5">
                <div className="grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-2">
                  <div>
                    <label
                      htmlFor="email-smtp-host"
                      className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                    >
                      {t("SMTP host")}<span className="ml-0.5 text-[#d02b20]">*</span>
                    </label>
                    <input
                      id="email-smtp-host"
                      type="text"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder={t("ex: smtp.example.com")}
                      className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="email-smtp-port"
                      className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                    >
                      {t("SMTP port")}<span className="ml-0.5 text-[#d02b20]">*</span>
                    </label>
                    <input
                      id="email-smtp-port"
                      type="number"
                      min={1}
                      max={65535}
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(e.target.value)}
                      placeholder="587"
                      className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="email-smtp-username"
                      className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                    >
                      {t("SMTP username")}
                    </label>
                    <input
                      id="email-smtp-username"
                      type="text"
                      value={smtpUsername}
                      onChange={(e) => setSmtpUsername(e.target.value)}
                      placeholder={t("ex: user@example.com")}
                      className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="email-smtp-password"
                        className="block text-[12px] font-bold text-[#32324d]"
                      >
                        {t("SMTP password")}
                      </label>
                      {hasSavedPassword && (
                        <button
                          type="button"
                          onClick={() => {
                            setSmtpPassword("");
                            setClearSavedPassword(true);
                          }}
                          className="text-[11px] font-medium text-[#b7410e] hover:underline cursor-pointer"
                        >
                          {t("Clear saved password")}
                        </button>
                      )}
                    </div>
                    <input
                      id="email-smtp-password"
                      type="password"
                      value={smtpPassword}
                      onChange={(e) => {
                        setSmtpPassword(e.target.value);
                        if (e.target.value.length > 0) setClearSavedPassword(false);
                      }}
                      placeholder={
                        hasSavedPassword
                          ? "•••••••• (saved — leave blank to keep)"
                          : "Enter SMTP password"
                      }
                      className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </form>

          {/* Card 2: Test email delivery */}
          <section className="rounded-[4px] border border-[#eaeaef] bg-white px-8 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
            <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">
              {t("Test email delivery")}
            </h2>

            <form onSubmit={handleSendTestSubmit} className="mt-4">
              <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="email-test-recipient"
                    className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                  >
                    {t("Recipient email")}
                  </label>
                  <input
                    id="email-test-recipient"
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder={t("ex: developer@example.com")}
                    className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4">
                <button
                  type="submit"
                  disabled={!canSendTest || sendTestMut.isPending}
                  className={cn(
                    "inline-flex h-9 items-center gap-2 rounded-[4px] border px-4 text-xs font-semibold transition-colors",
                    canSendTest && !sendTestMut.isPending
                      ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                      : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
                  )}
                >
                  {sendTestMut.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <SolidEnvelopeIcon
                      className={
                        canSendTest ? "text-white [&_path]:stroke-[#b7410e]" : "text-[#666687]"
                      }
                    />
                  )}
                  <span>{t("Send test email")}</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
