import { t } from "@/i18n";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

interface SettingsNavItem {
  label: string;
  to: string;
  aliases?: string[];
  matchPrefix?: boolean;
}

interface SettingsNavSection {
  title: string;
  items: SettingsNavItem[];
}

const SETTINGS_SECTIONS: SettingsNavSection[] = [
  {
    title: t("GLOBAL SETTINGS"),
    items: [
      {
        label: t("Overview"),
        to: "/settings/application-infos",
        aliases: ["/settings", "/settings/general"],
      },
      { label: t("API Tokens"), to: "/settings/api-tokens", matchPrefix: true },
      { label: t("Content History"), to: "/settings/content-history" },
      { label: t("Releases"), to: "/settings/releases", matchPrefix: true },
      { label: t("Internationalization"), to: "/settings/i18n" },
      { label: t("Media Library"), to: "/settings/media-library" },
      { label: t("Plugins"), to: "/settings/plugins" },
      { label: t("Review Workflows"), to: "/settings/workflows", matchPrefix: true },
      { label: t("Single Sign-On"), to: "/settings/sso" },
      { label: t("Transfer Tokens"), to: "/settings/transfer-tokens", matchPrefix: true },
      { label: t("Webhooks"), to: "/settings/webhooks", matchPrefix: true },
    ],
  },
  {
    title: t("ADMINISTRATION PANEL"),
    items: [
      {
        label: t("Roles"),
        to: "/settings/roles",
        aliases: ["/roles", "/admin/roles"],
        matchPrefix: true,
      },
      {
        label: t("Users"),
        to: "/settings/users",
        aliases: ["/users", "/admin/users"],
        matchPrefix: true,
      },
      { label: t("Admin Tokens"), to: "/settings/admin-tokens", matchPrefix: true },
      { label: t("Audit Logs"), to: "/settings/audit-logs" },
    ],
  },
  {
    title: t("EMAIL PLUGIN"),
    items: [{ label: t("Configuration"), to: "/settings/email" }],
  },
  {
    title: "USERS & PERMISSIONS PLUGIN",
    items: [
      { label: t("Roles"), to: "/settings/users-permissions/roles", matchPrefix: true },
      { label: t("Providers"), to: "/settings/users-permissions/providers" },
      { label: t("Email templates"), to: "/settings/users-permissions/email-templates" },
      { label: t("Advanced settings"), to: "/settings/users-permissions/advanced-settings" },
    ],
  },
];

export function SettingsLayout() {
  const location = useLocation();

  const isSelfPaddedRoute =
    location.pathname === "/settings" ||
    location.pathname === "/settings/application-infos" ||
    location.pathname === "/settings/general" ||
    location.pathname === "/settings/i18n" ||
    location.pathname === "/settings/media-library" ||
    location.pathname === "/settings/plugins" ||
    location.pathname.startsWith("/settings/api-tokens") ||
    location.pathname.startsWith("/settings/transfer-tokens") ||
    location.pathname.startsWith("/settings/admin-tokens") ||
    location.pathname.startsWith("/settings/webhooks") ||
    location.pathname.startsWith("/settings/roles") ||
    location.pathname.startsWith("/settings/users") ||
    location.pathname.startsWith("/settings/audit-logs") ||
    location.pathname.startsWith("/settings/email") ||
    location.pathname.startsWith("/settings/content-history") ||
    location.pathname.startsWith("/settings/releases") ||
    location.pathname.startsWith("/settings/workflows") ||
    location.pathname.startsWith("/settings/sso") ||
    location.pathname.startsWith("/settings/users-permissions/roles") ||
    location.pathname.startsWith("/settings/users-permissions/providers") ||
    location.pathname.startsWith("/settings/users-permissions/email-templates") ||
    location.pathname.startsWith("/settings/users-permissions/advanced-settings");

  return (
    <div className="flex min-h-screen bg-[#f6f6f9]">
      {/* Left 232px Strapi Settings Sub-Navigation Sidebar */}
      <aside className="sticky top-0 flex h-screen w-[232px] shrink-0 flex-col border-r border-[#eaeaef] bg-white select-none">
        <div className="px-5 pt-5 pb-3.5">
          <h2 className="text-[18px] leading-6 font-bold tracking-[-0.01em] text-[#32324d]">
            {t("Settings")}
          </h2>
          <div className="mt-4 h-px w-full bg-[#eaeaef]" />
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 pt-1 pb-8">
          {SETTINGS_SECTIONS.map((group) => (
            <div key={group.title}>
              <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-[0.05em] text-[#666687]">
                {group.title}
              </div>

              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const aliasMatched = item.aliases?.includes(location.pathname) ?? false;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={!item.matchPrefix}
                      className={({ isActive }) => {
                        const active = isActive || aliasMatched;
                        return cn(
                          "flex items-center justify-between gap-2 rounded-[4px] px-3 py-2 text-[13px] leading-5 transition-colors",
                          active
                            ? "bg-[#fdf2ed] font-semibold text-[#b7410e]"
                            : "font-normal text-[#32324d] hover:bg-[#f6f6f9]",
                        );
                      }}
                    >
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Right Settings Canvas */}
      <div className="min-w-0 flex-1">
        {isSelfPaddedRoute ? (
          <Outlet />
        ) : (
          <div className="mx-auto max-w-[1200px] px-10 py-8">
            <Outlet />
          </div>
        )}
      </div>
    </div>
  );
}
