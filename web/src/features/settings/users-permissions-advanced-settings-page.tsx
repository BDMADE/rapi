import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, HelpCircle, Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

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

function StrapiBooleanToggle({
  label,
  value,
  onChange,
  onClear,
  helperText,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  onClear: () => void;
  helperText: string;
}) {
  return (
    <div className="max-w-[260px]">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[12px] font-bold text-[#32324d]">{label}</span>
        <button
          type="button"
          onClick={onClear}
          className="text-[12px] font-normal text-[#b7410e] hover:underline cursor-pointer"
        >
          {t("Clear")}
        </button>
      </div>

      <div className="grid w-full grid-cols-2 rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] p-1">
        <button
          type="button"
          onClick={() => onChange(false)}
          className={cn(
            "h-8 rounded-[3px] text-[11px] font-bold uppercase tracking-[0.04em] transition-all cursor-pointer",
            !value
              ? "border border-[#dcdce4] bg-white text-[#d02b20] shadow-[0_1px_2px_rgba(33,33,52,0.06)]"
              : "border border-transparent text-[#666687] hover:text-[#32324d]",
          )}
        >
          {t("FALSE")}
        </button>
        <button
          type="button"
          onClick={() => onChange(true)}
          className={cn(
            "h-8 rounded-[3px] text-[11px] font-bold uppercase tracking-[0.04em] transition-all cursor-pointer",
            value
              ? "border border-[#dcdce4] bg-white text-[#b7410e] shadow-[0_1px_2px_rgba(33,33,52,0.06)]"
              : "border border-transparent text-[#666687] hover:text-[#32324d]",
          )}
        >
          {t("TRUE")}
        </button>
      </div>

      <p className="mt-1.5 text-[12px] leading-4 text-[#666687]">{helperText}</p>
    </div>
  );
}

function DefaultRoleSelect({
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
    options.find((opt) => opt.value === value)?.label ?? "Authenticated";

  return (
    <div ref={ref} className="relative max-w-[540px]">
      <button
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

export function UsersPermissionsAdvancedSettingsPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ["up-advanced-settings"],
    queryFn: api.getUpAdvancedSettings,
  });

  const rolesQuery = useQuery({
    queryKey: ["user-roles"],
    queryFn: api.listUserRoles,
  });

  const [defaultRoleId, setDefaultRoleId] = useState("urole_authenticated");
  const [uniqueEmail, setUniqueEmail] = useState(true);
  const [allowRegister, setAllowRegister] = useState(true);
  const [resetPasswordUrl, setResetPasswordUrl] = useState("");
  const [emailConfirmation, setEmailConfirmation] = useState(false);
  const [redirectionUrl, setRedirectionUrl] = useState("");

  useEffect(() => {
    const s = settingsQuery.data;
    if (!s) return;
    setDefaultRoleId(s.defaultRoleId || "urole_authenticated");
    setUniqueEmail(s.uniqueEmail);
    setAllowRegister(s.allowRegister);
    setResetPasswordUrl(s.emailResetPassword);
    setEmailConfirmation(s.emailConfirmation);
    setRedirectionUrl(s.emailConfirmationRedirection);
  }, [settingsQuery.data]);

  const roleOptions = useMemo(() => {
    const list = rolesQuery.data ?? [];
    if (list.length === 0) {
      return [{ value: "urole_authenticated", label: t("Authenticated") }];
    }
    return list.map((r) => ({ value: r.id, label: r.name }));
  }, [rolesQuery.data]);

  const isDirty = useMemo(() => {
    const s = settingsQuery.data;
    if (!s) return false;
    return (
      defaultRoleId !== s.defaultRoleId ||
      uniqueEmail !== s.uniqueEmail ||
      allowRegister !== s.allowRegister ||
      resetPasswordUrl !== s.emailResetPassword ||
      emailConfirmation !== s.emailConfirmation ||
      redirectionUrl !== s.emailConfirmationRedirection
    );
  }, [
    settingsQuery.data,
    defaultRoleId,
    uniqueEmail,
    allowRegister,
    resetPasswordUrl,
    emailConfirmation,
    redirectionUrl,
  ]);

  const saveMut = useMutation({
    mutationFn: () =>
      api.updateUpAdvancedSettings({
        defaultRoleId,
        uniqueEmail,
        allowRegister,
        emailResetPassword: resetPasswordUrl.trim(),
        emailConfirmation,
        emailConfirmationRedirection: redirectionUrl.trim(),
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(["up-advanced-settings"], saved);
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      pushToast({
        title: t("Saved"),
        description: t("Advanced settings updated."),
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to save settings"),
        description: e.message,
        tone: "error",
      }),
  });

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        {/* Top Header (Matches Screenshot 1) */}
        <div className="mb-7 flex items-center justify-between gap-4">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
            {t("Advanced settings")}
          </h1>

          <div className="flex items-center gap-2">
            <a
              href="https://docs.strapi.io/user-docs/users-roles-permissions/configuring-users-permissions-plugin-settings#configuring-advanced-settings"
              target="_blank"
              rel="noreferrer"
              aria-label={t("Advanced settings documentation")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
            >
              <HelpCircle className="h-4 w-4" />
            </a>

            <button
              type="button"
              disabled={!isDirty || saveMut.isPending}
              onClick={() => saveMut.mutate()}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-[4px] border px-4 text-xs font-semibold transition-colors",
                isDirty && !saveMut.isPending
                  ? "border-[#b7410e] bg-[#b7410e] text-white hover:bg-[#9a350a] cursor-pointer"
                  : "border-[#dcdce4] bg-[#eaeaef] text-[#666687] cursor-not-allowed",
              )}
            >
              {saveMut.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
              )}
              <span>{t("Save")}</span>
            </button>
          </div>
        </div>

        {/* Settings Card (Matches Screenshot 1 pixel-for-pixel) */}
        <section className="rounded-[4px] border border-[#eaeaef] bg-white px-8 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">
            {t("Settings")}
          </h2>

          <div className="mt-5 space-y-6">
            {/* 1. Default role for authenticated users */}
            <div>
              <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                {t("Default role for authenticated users")}
              </label>
              <DefaultRoleSelect
                value={defaultRoleId}
                options={roleOptions}
                onChange={setDefaultRoleId}
              />
              <p className="mt-1.5 text-[12px] text-[#666687]">
                {t("It will attach the new authenticated user to the selected role.")}
              </p>
            </div>

            {/* 2. One account per email address */}
            <StrapiBooleanToggle
              label={t("One account per email address")}
              value={uniqueEmail}
              onChange={setUniqueEmail}
              onClear={() => setUniqueEmail(false)}
              helperText="Disallow the user to create multiple accounts using the same email address with different authentication providers."
            />

            {/* 3. Enable sign-ups */}
            <StrapiBooleanToggle
              label={t("Enable sign-ups")}
              value={allowRegister}
              onChange={setAllowRegister}
              onClear={() => setAllowRegister(false)}
              helperText="When disabled (OFF), the registration process is forbidden. No one can subscribe anymore no matter the used provider."
            />

            {/* 4. Reset password page */}
            <div>
              <label
                htmlFor="up-adv-reset-url"
                className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
              >
                {t("Reset password page")}
              </label>
              <input
                id="up-adv-reset-url"
                type="text"
                value={resetPasswordUrl}
                onChange={(e) => setResetPasswordUrl(e.target.value)}
                placeholder={t("ex: https://yourfrontend.com/reset-password")}
                className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
              />
              <p className="mt-1.5 text-[12px] text-[#666687]">
                {t("URL of your application's reset password page")}
              </p>
            </div>

            {/* 5. Enable email confirmation */}
            <StrapiBooleanToggle
              label={t("Enable email confirmation")}
              value={emailConfirmation}
              onChange={setEmailConfirmation}
              onClear={() => setEmailConfirmation(false)}
              helperText="When enabled (ON), new registered users receive a confirmation email."
            />

            {/* 6. Redirection url */}
            <div>
              <label
                htmlFor="up-adv-redirect-url"
                className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
              >
                {t("Redirection url")}
              </label>
              <input
                id="up-adv-redirect-url"
                type="text"
                disabled={!emailConfirmation}
                value={redirectionUrl}
                onChange={(e) => setRedirectionUrl(e.target.value)}
                placeholder={t("ex: https://yourfrontend.com/email-confirmation-redirection")}
                className={cn(
                  "h-10 w-full rounded-[4px] border px-4 text-[13px] transition-colors focus:outline-none",
                  !emailConfirmation
                    ? "cursor-not-allowed border-[#dcdce4] bg-[#eaeaef] text-[#666687] placeholder:text-[#666687]"
                    : "border-[#dcdce4] bg-white text-[#32324d] placeholder:text-[#666687] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                )}
              />
              <p className="mt-1.5 text-[12px] text-[#666687]">
                {t("After you confirmed your email, choose where you will be redirected.")}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
