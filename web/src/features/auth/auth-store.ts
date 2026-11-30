import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { AdminUserDto, PermissionRule } from "@/lib/api";

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: AdminUserDto | null;
  permissions: PermissionRule[];
  setSession: (payload: {
    token: string;
    refreshToken: string;
    user: AdminUserDto;
    permissions: PermissionRule[];
  }) => void;
  clearSession: () => void;
  can: (action: string) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      refreshToken: null,
      user: null,
      permissions: [],
      setSession: ({ token, refreshToken, user, permissions }) =>
        set({ token, refreshToken, user, permissions }),
      clearSession: () =>
        set({ token: null, refreshToken: null, user: null, permissions: [] }),
      can: (action: string) => {
        const { user, permissions } = get();
        if (!user) return false;
        if (user.isSuperAdmin) return true;
        return permissions.some((p) => p.action === "*" || p.action === action);
      },
    }),
    {
      name: "rapi_admin_session",
    },
  ),
);

// Refresh tokens rotate on use. Keep tabs in sync so a tab that did not
// perform the refresh never retries with the revoked token it held at load.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== "rapi_admin_session" || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as { state?: Partial<AuthState> };
      const state = parsed.state;
      if (state) {
        useAuthStore.setState((current) => ({
          token: state.token ?? current.token,
          refreshToken: state.refreshToken ?? current.refreshToken,
          user: state.user === undefined ? current.user : state.user,
          permissions: state.permissions ?? current.permissions,
        }));
      }
    } catch {
      // ignore malformed cross-tab payloads
    }
  });
}

/** Choose where the session is persisted. Unchecking "Remember me" keeps it
 * in sessionStorage so it is discarded when the browser tab closes. */
export function setRememberSession(remember: boolean) {
  useAuthStore.persist.setOptions({
    storage: createJSONStorage(() => (remember ? localStorage : sessionStorage)),
  });
}
