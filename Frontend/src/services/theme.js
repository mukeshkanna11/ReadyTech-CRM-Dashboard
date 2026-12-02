/* =========================================================
   THEME — Tailwind `darkMode: "class"` on <html>, persisted.
   Preference: "light" | "dark" | "system" (localStorage "theme", which
   survives logout/login). "system" follows the OS and updates live.
========================================================= */
const KEY = "theme";
const PREFS = ["light", "dark", "system"];
const media = typeof window !== "undefined" && window.matchMedia
  ? window.matchMedia("(prefers-color-scheme: dark)")
  : null;

/** Saved preference (defaults to light, matching the previous behaviour). */
export const getTheme = () => {
  try {
    const v = localStorage.getItem(KEY);
    return PREFS.includes(v) ? v : "light";
  } catch {
    return "light";
  }
};

const resolve = (pref) => (pref === "system" ? (media?.matches ? "dark" : "light") : pref === "dark" ? "dark" : "light");

/** Theme actually on screen right now. */
export const getResolvedTheme = () =>
  document.documentElement.classList.contains("dark") ? "dark" : "light";

const paint = (resolved) => {
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.style.colorScheme = resolved;
  window.dispatchEvent(new CustomEvent("themechange", { detail: { theme: resolved, preference: getTheme() } }));
};

/* Live OS changes while "system" is selected */
media?.addEventListener?.("change", () => {
  if (getTheme() === "system") paint(resolve("system"));
});

/** Apply + persist a preference. Returns the resolved theme ("light" | "dark"). */
export const applyTheme = (theme) => {
  const pref = PREFS.includes(theme) ? theme : "light";
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    /* private mode — still applied for this session */
  }
  const resolved = resolve(pref);
  paint(resolved);
  return resolved;
};
