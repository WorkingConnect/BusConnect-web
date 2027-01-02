/** The three languages BusConnect ships in. `en` is the default (un-prefixed
 * fallback and the source dictionary every other locale falls back to). */
export const locales = ["en", "si", "ta"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export const localeNames: Record<Locale, string> = {
  en: "English",
  si: "සිංහල",
  ta: "தமிழ்",
};

/** Short label for the compact header switcher. */
export const localeShort: Record<Locale, string> = {
  en: "EN",
  si: "සිං",
  ta: "த",
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/**
 * Strips a leading locale segment (e.g. "/en/login" -> "/login"), if
 * present — passenger routes carry one, workspace/admin/operator routes
 * (already rewritten by proxy.ts before x-effective-path is set) never do.
 * Used wherever code needs to match a passenger route by its un-prefixed
 * shape regardless of which locale is active.
 */
export function stripLocalePrefix(path: string): string {
  const seg = path.split("/")[1] ?? "";
  return isLocale(seg) ? path.slice(seg.length + 1) || "/" : path;
}
