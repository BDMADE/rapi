import { t } from "@/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, HelpCircle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui";
import { type AdminSsoProviderDto, api } from "@/lib/api";
import { cn } from "@/lib/utils";

function SsoProviderCard({
  providerData,
  title,
  description,
}: {
  providerData: AdminSsoProviderDto;
  title: string;
  description: string;
}) {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [enabled, setEnabled] = useState(providerData.enabled);
  const [clientId, setClientId] = useState(providerData.clientId);
  const [clientSecret, setClientSecret] = useState("");
  const [copiedCb, setCopiedCb] = useState(false);

  useEffect(() => {
    setEnabled(providerData.enabled);
    setClientId(providerData.clientId);
    setClientSecret("");
  }, [providerData.enabled, providerData.clientId, providerData.provider]);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:8080";
  const callbackUrl = `${origin}/api/admin/connect/${providerData.provider}/callback`;

  const saveMut = useMutation({
    mutationFn: () =>
      api.updateAdminSsoProvider(providerData.provider, {
        enabled,
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim() || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-sso-providers"] });
      queryClient.invalidateQueries({ queryKey: ["public-sso-providers"] });
      setClientSecret("");
      pushToast({
        title: t("Saved"),
        description: `${title} SSO settings updated.`,
        tone: "success",
      });
    },
    onError: (e: Error) =>
      pushToast({
        title: `Failed to save ${title} SSO`,
        description: e.message,
        tone: "error",
      }),
  });

  return (
    <section className="rounded-[4px] border border-[#eaeaef] bg-white px-8 py-6 shadow-[0_1px_4px_rgba(33,33,52,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[16px] leading-6 font-semibold text-[#32324d]">{title}</h2>
          <p className="mt-0.5 text-[12px] text-[#666687]">{description}</p>
        </div>

        <button
          type="button"
          disabled={saveMut.isPending}
          onClick={() => saveMut.mutate()}
          className="inline-flex h-9 items-center gap-2 rounded-[4px] bg-[#b7410e] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9a350a] disabled:opacity-60 cursor-pointer"
        >
          {saveMut.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
          )}
          <span>{t("Save")}</span>
        </button>
      </div>

      <div className="mt-5 space-y-4">
        {/* Enable toggle */}
        <div className="max-w-[240px]">
          <span className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
            Enable {title}
          </span>
          <div className="grid grid-cols-2 rounded-[4px] border border-[#dcdce4] bg-[#f6f6f9] p-1">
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
        </div>

        <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
              {t("Client ID")}
            </label>
            <input
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder={t("Enter OAuth Client ID")}
              className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
              {t("Client Secret")}
            </label>
            <input
              type="password"
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              placeholder={
                providerData.hasClientSecret
                  ? "•••••••• (saved — leave blank to keep)"
                  : "Enter OAuth Client Secret"
              }
              className="h-10 w-full rounded-[4px] border border-[#dcdce4] bg-white px-4 text-[13px] text-[#32324d] placeholder:text-[#8e8ea9] focus:border-[#b7410e] focus:ring-1 focus:ring-[#b7410e] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[12px] font-bold text-[#32324d]">
            Authorized Redirect URI (add this to your {title} OAuth app)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              disabled
              value={callbackUrl}
              className="h-10 flex-1 cursor-not-allowed rounded-[4px] border border-[#dcdce4] bg-[#eaeaef] px-4 font-mono text-[12px] text-[#666687]"
            />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(callbackUrl);
                setCopiedCb(true);
                setTimeout(() => setCopiedCb(false), 1500);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-[4px] border border-[#dcdce4] bg-white px-3.5 text-xs font-semibold text-[#32324d] hover:bg-[#f6f6f9] cursor-pointer"
            >
              {copiedCb ? <Check className="h-3.5 w-3.5 text-[#2f6846]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedCb ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SsoSettingsPage() {
  const providersQuery = useQuery({
    queryKey: ["admin-sso-providers"],
    queryFn: api.listAdminSsoProviders,
  });

  const googleProvider: AdminSsoProviderDto = providersQuery.data?.find(
    (p) => p.provider === "google",
  ) ?? {
    provider: "google",
    enabled: false,
    clientId: "",
    hasClientSecret: false,
    updatedAt: null,
  };

  const githubProvider: AdminSsoProviderDto = providersQuery.data?.find(
    (p) => p.provider === "github",
  ) ?? {
    provider: "github",
    enabled: false,
    clientId: "",
    hasClientSecret: false,
    updatedAt: null,
  };

  return (
    <div className="min-h-screen bg-[#f6f6f9]">
      <div className="mx-auto max-w-[1200px] px-10 pt-8 pb-14">
        <div className="mb-7 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-[#32324d]">
              {t("Single Sign-On")}
            </h1>
            <p className="mt-1 text-[14px] text-[#666687]">
              {t("Configure Google and GitHub OAuth2 authentication for admin panel users")}
            </p>
          </div>

          <a
            href="https://docs.strapi.io/user-docs/settings/single-sign-on"
            target="_blank"
            rel="noreferrer"
            aria-label={t("Single Sign-On documentation")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#dcdce4] bg-white text-[#666687] transition-colors hover:bg-[#f6f6f9] hover:text-[#32324d]"
          >
            <HelpCircle className="h-4 w-4" />
          </a>
        </div>

        <div className="space-y-6">
          <SsoProviderCard
            providerData={googleProvider}
            title={t("Google")}
            description={t("Allow administrators whose email matches an existing account to sign in with Google.")}
          />

          <SsoProviderCard
            providerData={githubProvider}
            title={t("GitHub")}
            description={t("Allow administrators whose verified GitHub email matches an existing account to sign in with GitHub.")}
          />
        </div>
      </div>
    </div>
  );
}
