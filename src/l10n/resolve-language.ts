export type SupportedLocale = "en" | "zh" | "zh-TW" | "ja" | "ko";

export function resolveLanguage(code: string): SupportedLocale {
  const [base, variant] = code.trim().toLowerCase().split(/[-_]/u, 2);
  if (base === "zh") {
    // Match the script first when present (e.g. zh-Hans-HK).
    return variant === "hant" || variant === "tw" || variant === "hk" || variant === "mo"
      ? "zh-TW"
      : "zh";
  }
  if (base === "ja" || base === "ko") return base;
  return "en";
}
