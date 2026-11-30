import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HelpCircle, Loader2, Pencil, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, useToast } from "@/components/ui";
import { type AuthProviderConfigDto, api } from "@/lib/api";
import { cn } from "@/lib/utils";

const REDIRECT_URL_REGEX = /^https?:\/\/\S+$/;

function capitalizeProvider(key: string): string {
  if (!key) return "";
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function hasJwksField(key: string): boolean {
  return key === "auth0" || key === "cognito";
}

function hasSubdomainField(key: string): boolean {
  return (
    key === "auth0" ||
    key === "cas" ||
    key === "cognito" ||
    key === "keycloak"
  );
}

function subdomainPlaceholder(key: string): string {
  switch (key) {
    case "auth0":
      return "my-tenant.eu";
    case "cas":
      return "my.subdomain.com/cas";
    case "cognito":
      return "my.subdomain.com";
    case "keycloak":
      return "localhost:8080/auth/realms/master";
    default:
      return "TEXT";
  }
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

export function UsersPermissionsProvidersPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const providersQuery = useQuery({
    queryKey: ["up-providers"],
    queryFn: api.listAuthProviders,
  });

  const [editingProvider, setEditingProvider] =
    useState<AuthProviderConfigDto | null>(null);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);

  // Modal form draft state
  const [enabled, setEnabled] = useState(false);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [jwksUrl, setJwksUrl] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [callbackUrl, setCallbackUrl] = useState("");
  const [submittedAttempt, setSubmittedAttempt] = useState(false);

  useEffect(() => {
    if (!editingProvider) return;
    setEnabled(editingProvider.enabled);
    setClientId(editingProvider.clientId);
    setClientSecret(editingProvider.clientSecret);
    setJwksUrl(editingProvider.jwksUrl);
    setSubdomain(editingProvider.subdomain);
    setCallbackUrl(editingProvider.callbackUrl);
    setSubmittedAttempt(false);
    setDiscardConfirmOpen(false);
  }, [editingProvider]);

  const isDirty = useMemo(() => {
    if (!editingProvider) return false;
    return (
      enabled !== editingProvider.enabled ||
      clientId !== editingProvider.clientId ||
      clientSecret !== editingProvider.clientSecret ||
      jwksUrl !== editingProvider.jwksUrl ||
      subdomain !== editingProvider.subdomain ||
      callbackUrl !== editingProvider.callbackUrl
    );
  }, [
    editingProvider,
    enabled,
    clientId,
    clientSecret,
    jwksUrl,
    subdomain,
    callbackUrl,
  ]);

  const isEmailProvider = editingProvider?.key === "email";
  const showSubdomain = editingProvider ? hasSubdomainField(editingProvider.key) : false;
  const showJwks = editingProvider ? hasJwksField(editingProvider.key) : false;

  // Field-level errors (Matches Screenshots 4 & 5!)
  const clientIdError =
    submittedAttempt && enabled && !isEmailProvider && !clientId.trim()
      ? "This value is required."
      : null;
  const clientSecretError =
    submittedAttempt && enabled && !isEmailProvider && !clientSecret.trim()
      ? "This value is required."
      : null;
  const subdomainError =
    submittedAttempt && enabled && showSubdomain && !subdomain.trim()
      ? "This value is required."
      : null;
  const callbackUrlError =
    submittedAttempt &&
    enabled &&
    !isEmailProvider &&
    !REDIRECT_URL_REGEX.test(callbackUrl.trim())
      ? "The value does not match the regex."
      : null;

  const saveProviderMut = useMutation({
    mutationFn: () =>
      api.updateAuthProvider(editingProvider!.key, {
        enabled,
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim(),
        jwksUrl: jwksUrl.trim(),
        subdomain: subdomain.trim(),
        callbackUrl: callbackUrl.trim(),
      }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["up-providers"] });
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
      setEditingProvider(null);
      setDiscardConfirmOpen(false);
      pushToast({
        title: t("Saved"),
        description: `Provider "${saved.key}" updated.`,
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({
        title: t("Failed to save provider"),
        description: e.message,
        tone: "error",
      }),
  });

  const handleAttemptCloseModal = () => {
    if (saveProviderMut.isPending) return;
    if (isDirty) {
      setDiscardConfirmOpen(true);
    } else {
      setEditingProvider(null);
    }
  };

  const handleConfirmDiscard = () => {
    setDiscardConfirmOpen(false);
    setEditingProvider(null);
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedAttempt(true);
    if (
      enabled &&
      !isEmailProvider &&
      (!clientId.trim() ||
        !clientSecret.trim() ||
        (showSubdomain && !subdomain.trim()) ||
        !REDIRECT_URL_REGEX.test(callbackUrl.trim()))
    ) {
      return;
    }
    saveProviderMut.mutate();
  };

  const serverOrigin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:1337";

  const providers = providersQuery.data ?? [];

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      {/* Sticky Top Header (Matches Screenshots 1 & 2) */}
      <div className="sticky top-0 z-20 border-b border-[#eaeaef]/80 bg-[#f6f6f9]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-10 py-6">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
            {t("Providers")}
          </h1>

          <a
            href="https://docs.strapi.io/user-docs/users-roles-permissions/configuring-users-permissions-plugin-settings#configuring-providers"
            target="_blank"
            rel="noreferrer"
            aria-label={t("Providers documentation")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
          >
            <HelpCircle className="h-4 w-4" />
          </a>
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] px-10 pt-2 pb-14">
        {/* Providers Table Card (Matches Screenshots 1 & 2) */}
        <div className="overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
          {providersQuery.isLoading ? (
            <div className="px-6 py-14 text-center text-[13px] text-[#666687]">
              {t("Loading providers...")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eaeaef] text-[11px] font-bold uppercase tracking-[0.04em] text-[#666687]">
                    <th className="w-[50%] px-6 py-4">{t("NAME")}</th>
                    <th className="px-6 py-4">{t("STATUS")}</th>
                    <th className="w-[88px] px-6 py-4 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f0f5] text-[13px]">
                  {providers.map((prov) => (
                    <tr
                      key={prov.key}
                      onClick={() => setEditingProvider(prov)}
                      className="cursor-pointer transition-colors hover:bg-[#fafafd]"
                    >
                      <td className="px-6 py-4 font-normal text-[#32324d]">
                        {prov.key}
                      </td>
                      <td className="px-6 py-4">
                        {prov.enabled ? (
                          <span className="font-medium text-[#328048]">{t("Enabled")}</span>
                        ) : (
                          <span className="font-medium text-[#d02b20]">{t("Disabled")}</span>
                        )}
                      </td>
                      <td
                        className="px-6 py-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setEditingProvider(prov)}
                          aria-label={`Edit ${prov.key}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-[#666687] transition-colors hover:bg-[#fdf2ed] hover:text-[#b7410e] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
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

      {/* =================================================================== */}
      {/* Edit Provider Modal (Matches Screenshots 3, 4, 5)                   */}
      {/* =================================================================== */}
      <Dialog
        open={Boolean(editingProvider)}
        onOpenChange={(open) => {
          if (!open) handleAttemptCloseModal();
        }}
      >
        <DialogContent
          hideHeader
          title={t("Edit Provider")}
          overlayClassName="z-[60] bg-[#212134]/35"
          className="z-[70] max-w-[660px] overflow-hidden rounded-[4px] border border-[#eaeaef] bg-white p-0 shadow-[0_8px_32px_rgba(33,33,52,0.18)]"
        >
          {editingProvider && (
            <form onSubmit={handleSaveSubmit}>
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-[#eaeaef] bg-white px-6 py-4">
                <div className="flex items-center text-[14px] leading-5">
                  <span className="font-normal text-[#32324d]">{t("Edit Provider")}</span>
                  <span className="mx-2 text-[#666687]">/</span>
                  <span className="font-bold text-[#32324d]">
                    {capitalizeProvider(editingProvider.key)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleAttemptCloseModal}
                  aria-label={t("Close modal")}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="max-h-[72vh] space-y-4 overflow-y-auto bg-white px-7 py-6">
                {/* Enable Segmented FALSE / TRUE Toggle */}
                <div>
                  <span className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
                    {t("Enable")}
                  </span>
                  <div className="inline-grid w-[280px] grid-cols-2 rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] p-1">
                    <button
                      type="button"
                      onClick={() => setEnabled(false)}
                      className={cn(
                        "h-8 rounded-[3px] text-[11px] font-bold uppercase tracking-[0.04em] transition-all cursor-pointer",
                        !enabled
                          ? "border border-[#dcdce4] bg-white text-[#d02b20] shadow-[0_1px_2px_rgba(33,33,52,0.06)]"
                          : "border border-transparent text-[#666687] hover:text-[#32324d]",
                      )}
                    >
                      {t("FALSE")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnabled(true)}
                      className={cn(
                        "h-8 rounded-[3px] text-[11px] font-bold uppercase tracking-[0.04em] transition-all cursor-pointer",
                        enabled
                          ? "border border-[#dcdce4] bg-white text-[#b7410e] shadow-[0_1px_2px_rgba(33,33,52,0.06)]"
                          : "border border-transparent text-[#666687] hover:text-[#32324d]",
                      )}
                    >
                      {t("TRUE")}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[12px] text-[#666687]">
                    {t("If disabled, users won't be able to use this provider.")}
                  </p>
                </div>

                {/* Non-email OAuth Provider Configuration Fields */}
                {!isEmailProvider && (
                  <>
                    {/* Client ID */}
                    <div>
                      <label
                        htmlFor="prov-client-id"
                        className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                      >
                        {t("Client ID")}
                      </label>
                      <input
                        id="prov-client-id"
                        type="text"
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        placeholder={t("TEXT")}
                        className={cn(
                          "h-10 w-full rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:outline-none",
                          clientIdError
                            ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                            : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                        )}
                      />
                      {clientIdError && (
                        <p className="mt-1 text-[11px] text-[#d02b20]">
                          {clientIdError}
                        </p>
                      )}
                    </div>

                    {/* Client Secret */}
                    <div>
                      <label
                        htmlFor="prov-client-secret"
                        className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                      >
                        {t("Client Secret")}
                      </label>
                      <input
                        id="prov-client-secret"
                        type="text"
                        value={clientSecret}
                        onChange={(e) => setClientSecret(e.target.value)}
                        placeholder={t("TEXT")}
                        className={cn(
                          "h-10 w-full rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:outline-none",
                          clientSecretError
                            ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                            : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                        )}
                      />
                      {clientSecretError && (
                        <p className="mt-1 text-[11px] text-[#d02b20]">
                          {clientSecretError}
                        </p>
                      )}
                    </div>

                    {/* JWKS URL (auth0, cognito) */}
                    {showJwks && (
                      <div>
                        <label
                          htmlFor="prov-jwks-url"
                          className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                        >
                          {t("JWKS URL")}
                        </label>
                        <input
                          id="prov-jwks-url"
                          type="text"
                          value={jwksUrl}
                          onChange={(e) => setJwksUrl(e.target.value)}
                          placeholder={t("TEXT")}
                          className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Host URI (Subdomain) */}
                    {showSubdomain && (
                      <div>
                        <label
                          htmlFor="prov-subdomain"
                          className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                        >
                          {t("Host URI (Subdomain)")}
                        </label>
                        <input
                          id="prov-subdomain"
                          type="text"
                          value={subdomain}
                          onChange={(e) => setSubdomain(e.target.value)}
                          placeholder={subdomainPlaceholder(editingProvider.key)}
                          className={cn(
                            "h-10 w-full rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:outline-none",
                            subdomainError
                              ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                              : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                          )}
                        />
                        {subdomainError && (
                          <p className="mt-1 text-[11px] text-[#d02b20]">
                            {subdomainError}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Front-end Redirect URL */}
                    <div>
                      <label
                        htmlFor="prov-callback-url"
                        className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                      >
                        {t("The redirect URL to your front-end app")}
                      </label>
                      <input
                        id="prov-callback-url"
                        type="text"
                        value={callbackUrl}
                        onChange={(e) => setCallbackUrl(e.target.value)}
                        placeholder={`http://localhost:3000/connect/${editingProvider.key}/redirect`}
                        className={cn(
                          "h-10 w-full rounded-[4px] border bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#666687] transition-colors focus:outline-none",
                          callbackUrlError
                            ? "border-[#d02b20] focus:border-[#d02b20] focus:ring-1 focus:ring-[#d02b20]"
                            : "border-[#dcdce4] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e]",
                        )}
                      />
                      {callbackUrlError && (
                        <p className="mt-1 text-[11px] text-[#d02b20]">
                          {callbackUrlError}
                        </p>
                      )}
                    </div>

                    {/* Read-only OAuth App Callback URL */}
                    <div>
                      <label
                        htmlFor="prov-server-callback"
                        className="mb-1.5 block text-[12px] font-bold text-[#32324d]"
                      >
                        The redirect URL to add in your {editingProvider.key} application
                        configurations
                      </label>
                      <input
                        id="prov-server-callback"
                        type="text"
                        disabled
                        readOnly
                        value={`${serverOrigin}/api/connect/${editingProvider.key}/callback`}
                        className="h-10 w-full cursor-not-allowed rounded-[4px] border border-[#dcdce4] bg-[#eaeaef] px-4 text-[13px] text-[#666687]"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-between border-t border-[#eaeaef] bg-[#f6f6f9]/85 px-6 py-3.5">
                <button
                  type="button"
                  onClick={handleAttemptCloseModal}
                  className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
                >
                  {t("Cancel")}
                </button>

                <button
                  type="submit"
                  disabled={saveProviderMut.isPending}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
                >
                  {saveProviderMut.isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>{t("Save")}</span>
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* =================================================================== */}
      {/* Unsaved Changes Confirmation Dialog (Matches Screenshot 4!)         */}
      {/* =================================================================== */}
      <Dialog
        open={discardConfirmOpen}
        onOpenChange={(open) => !open && setDiscardConfirmOpen(false)}
      >
        <DialogContent
          hideHeader
          title={t("Confirmation")}
          overlayClassName="z-[80] bg-[#212134]/40"
          className="z-[90] max-w-[420px] rounded-[4px] border border-[#eaeaef] bg-white p-6 shadow-[0_12px_40px_rgba(33,33,52,0.28)]"
        >
          <div>
            <h3 className="text-center text-[18px] leading-6 font-bold text-[#32324d]">
              {t("Confirmation")}
            </h3>

            <div className="mt-5">
              <RedAlertCircleIcon />
            </div>

            <p className="mt-3 text-center text-[13px] leading-5 text-[#32324d]">
              You have unsaved changes. Are you sure you want to close? All your
              modifications will be lost.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDiscardConfirmOpen(false)}
                className="inline-flex h-9 w-full items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white px-4 text-xs font-semibold text-[#32324d] transition-colors hover:bg-[#f6f6f9] cursor-pointer"
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                onClick={handleConfirmDiscard}
                className="inline-flex h-9 w-full items-center justify-center rounded-[4px] bg-[#d02b20] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#b72b1a] cursor-pointer"
              >
                {t("Confirm")}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
