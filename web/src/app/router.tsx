import { t } from "@/i18n";
import { Compass } from "lucide-react";
import { createBrowserRouter, Link, Navigate } from "react-router-dom";
import { AppLayout } from "@/app/layout";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
} from "@/features/auth/auth-pages";
import { OnboardingPage } from "@/features/auth/onboarding-page";
import { ConfigureViewPage } from "@/features/content-manager/configure-view-page";
import { ContentHistoryPage } from "@/features/content-manager/content-history-page";
import { ContentManagerLayout } from "@/features/content-manager/content-manager-layout";
import { ContentManagerPage } from "@/features/content-manager/content-manager-page";
import { EntryEditorPage } from "@/features/content-manager/entry-editor-page";
import { ContentTypeBuilderPage } from "@/features/content-type-builder/builder-page";
import { OverviewPage } from "@/features/dashboard/overview-page";
import { MarketplacePage } from "@/features/marketplace/marketplace-page";
import { MediaLibraryPage } from "@/features/media/media-library-page";
import { ModulePlaceholderPage } from "@/features/placeholders/workspace-views";
import { ActiveDevicesPage } from "@/features/settings/active-devices-page";
import {
  AdminRoleEditorPage,
  AdminRolesListPage,
} from "@/features/settings/admin-roles-page";
import {
  AdminTokenEditorPage,
  AdminTokensListPage,
} from "@/features/settings/admin-tokens-page";
import {
  AdminUserEditorPage,
  AdminUsersListPage,
} from "@/features/settings/admin-users-page";
import { AuditLogsPage } from "@/features/settings/audit-logs-page";
import { EmailSettingsPage } from "@/features/settings/email-settings-page";
import { PreviewSettingsPage } from "@/features/settings/governance-pages";
import { LocalesPage } from "@/features/settings/i18n-page";
import { DataTransferPage } from "@/features/settings/integrations-pages";
import {
  InstalledPluginsSettingsPage,
  MediaLibrarySettingsPage,
  SettingsOverviewPage,
} from "@/features/settings/overview-settings-page";
import { ReviewWorkflowsPage } from "@/features/settings/review-workflows-page";
import { SettingsLayout } from "@/features/settings/settings-layout";
import { SsoSettingsPage } from "@/features/settings/sso-settings-page";
import { TokenEditorPage, TokensPage } from "@/features/settings/tokens-page";
import { UsersPermissionsAdvancedSettingsPage } from "@/features/settings/users-permissions-advanced-settings-page";
import { UsersPermissionsEmailTemplatesPage } from "@/features/settings/users-permissions-email-templates-page";
import { UsersPermissionsProvidersPage } from "@/features/settings/users-permissions-providers-page";
import {
  UsersPermissionsRoleEditorPage,
  UsersPermissionsRolesListPage,
} from "@/features/settings/users-permissions-roles-page";
import { WebhookEditorPage, WebhooksPage } from "@/features/settings/webhooks-page";
import { ReleaseDetailPage, ReleasesListPage } from "@/features/releases/releases-page";

export const router = createBrowserRouter([
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/forgot-password",
    element: <ForgotPasswordPage />,
  },
  {
    path: "/reset-password",
    element: <ResetPasswordPage />,
  },
  {
    path: "/onboarding",
    element: <OnboardingPage />,
  },
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <OverviewPage /> },
      {
        path: "content-manager",
        element: <ContentManagerLayout />,
        children: [
          {
            index: true,
            element: <ContentManagerPage />,
          },
          {
            path: ":uid",
            element: <ContentManagerPage />,
          },
          {
            path: ":uid/configurations/edit",
            element: <ConfigureViewPage />,
          },
          {
            path: ":uid/:documentId",
            element: <EntryEditorPage />,
          },
          {
            path: ":uid/:documentId/history",
            element: <ContentHistoryPage />,
          },
        ],
      },
      {
        path: "releases",
        element: <ReleasesListPage />,
      },
      {
        path: "releases/:releaseId",
        element: <ReleaseDetailPage />,
      },
      {
        path: "content-type-builder",
        element: <ContentTypeBuilderPage />,
      },
      {
        path: "media-library",
        element: <MediaLibraryPage />,
      },
      {
        path: "marketplace",
        element: <MarketplacePage />,
      },
      {
        path: "users",
        element: <Navigate to="/settings/users" replace />,
      },
      {
        path: "roles",
        element: <Navigate to="/settings/roles" replace />,
      },
      {
        path: "admin/users",
        element: <Navigate to="/settings/users" replace />,
      },
      {
        path: "admin/roles",
        element: <Navigate to="/settings/roles" replace />,
      },
      {
        path: "account",
        element: <AdminUserEditorPage isProfileMode />,
      },
      {
        path: "account/active-devices",
        element: <ActiveDevicesPage />,
      },
      {
        path: "settings",
        element: <SettingsLayout />,
        children: [
          {
            index: true,
            element: <Navigate to="/settings/application-infos" replace />,
          },
          {
            path: "application-infos",
            element: <SettingsOverviewPage />,
          },
          {
            path: "general",
            element: <SettingsOverviewPage />,
          },
          {
            path: "api-tokens",
            element: <TokensPage scopeVariant="api" />,
          },
          {
            path: "api-tokens/create",
            element: <TokenEditorPage scopeVariant="api" />,
          },
          {
            path: "api-tokens/:tokenId",
            element: <TokenEditorPage scopeVariant="api" />,
          },
          {
            path: "transfer-tokens",
            element: <TokensPage scopeVariant="transfer" />,
          },
          {
            path: "transfer-tokens/create",
            element: <TokenEditorPage scopeVariant="transfer" />,
          },
          {
            path: "transfer-tokens/:tokenId",
            element: <TokenEditorPage scopeVariant="transfer" />,
          },
          {
            path: "admin-tokens",
            element: <AdminTokensListPage />,
          },
          {
            path: "admin-tokens/create",
            element: <AdminTokenEditorPage />,
          },
          {
            path: "admin-tokens/:tokenId",
            element: <AdminTokenEditorPage />,
          },
          {
            path: "media-library",
            element: <MediaLibrarySettingsPage />,
          },
          {
            path: "plugins",
            element: <InstalledPluginsSettingsPage />,
          },
          {
            path: "roles",
            element: <AdminRolesListPage />,
          },
          {
            path: "roles/create",
            element: <AdminRoleEditorPage />,
          },
          {
            path: "roles/:roleId",
            element: <AdminRoleEditorPage />,
          },
          {
            path: "users",
            element: <AdminUsersListPage />,
          },
          {
            path: "users/:userId",
            element: <AdminUserEditorPage />,
          },
          {
            path: "users-permissions/roles",
            element: <UsersPermissionsRolesListPage />,
          },
          {
            path: "users-permissions/roles/create",
            element: <UsersPermissionsRoleEditorPage />,
          },
          {
            path: "users-permissions/roles/:roleId",
            element: <UsersPermissionsRoleEditorPage />,
          },
          {
            path: "users-permissions/providers",
            element: <UsersPermissionsProvidersPage />,
          },
          {
            path: "users-permissions/email-templates",
            element: <UsersPermissionsEmailTemplatesPage />,
          },
          {
            path: "users-permissions/advanced-settings",
            element: <UsersPermissionsAdvancedSettingsPage />,
          },
          {
            path: "users-permissions/:section",
            element: <ModulePlaceholderPage moduleKey="settings" />,
          },
          {
            path: "i18n",
            element: <LocalesPage />,
          },
          {
            path: "content-history",
            element: <ContentHistoryPage settingsMode />,
          },
          {
            path: "preview",
            element: <PreviewSettingsPage />,
          },
          {
            path: "releases",
            element: <ReleasesListPage />,
          },
          {
            path: "releases/:releaseId",
            element: <ReleaseDetailPage />,
          },
          {
            path: "workflows",
            element: <ReviewWorkflowsPage />,
          },
          {
            path: "sso",
            element: <SsoSettingsPage />,
          },
          {
            path: "audit-logs",
            element: <AuditLogsPage />,
          },
          {
            path: "webhooks",
            element: <WebhooksPage />,
          },
          {
            path: "webhooks/create",
            element: <WebhookEditorPage />,
          },
          {
            path: "webhooks/:webhookId",
            element: <WebhookEditorPage />,
          },
          {
            path: "email",
            element: <EmailSettingsPage />,
          },
          {
            path: "data-transfer",
            element: <DataTransferPage />,
          },
          {
            path: ":section",
            element: <ModulePlaceholderPage moduleKey="settings" />,
          },
        ],
      },
      {
        path: "*",
        element: (
          <EmptyState
            icon={Compass}
            title={t("View not found")}
            description={t("The requested admin route does not exist in this workspace.")}
            action={
              <Button size="sm" asChild>
                <Link to="/">{t("Return to home")}</Link>
              </Button>
            }
          />
        ),
      },
    ],
  },
]);
