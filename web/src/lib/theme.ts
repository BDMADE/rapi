const STORAGE_KEY = "rapi_interface_mode";

function readPreference(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function applyInterfaceMode(mode?: string | null) {
  const resolved = mode || readPreference() || "light";
  if (mode) {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // storage may be blocked; keep in-memory preference only
    }
  }

  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches;

  const isDark = resolved === "dark" || (resolved === "system" && prefersDark);
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
}
