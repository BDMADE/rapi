const STORAGE_KEY = "rapi_interface_mode";

export function applyInterfaceMode(mode?: string | null) {
  const resolved = mode || localStorage.getItem(STORAGE_KEY) || "light";
  if (mode) {
    localStorage.setItem(STORAGE_KEY, mode);
  }

  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches;

  const isDark = resolved === "dark" || (resolved === "system" && prefersDark);
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
}
