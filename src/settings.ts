import type { ChinesePunctuationRegion, TypesetterSettings } from "./types";

export const SETTINGS_SCHEMA_VERSION = 9;

export const DEFAULT_SETTINGS: TypesetterSettings = {
  schemaVersion: SETTINGS_SCHEMA_VERSION,
  enabled: true,
  sourceMode: false,
  livePreview: true,
  readingView: true,
  pdfExport: true,
  revealAtCursor: true,
  emDash: true,
  enDash: true,
  numericalRanges: true,
  rightArrow: true,
  leftArrow: true,
  bidirectionalArrow: true,
  longRightArrow: true,
  longLeftArrow: true,
  longBidirectionalArrow: true,
  rightDoubleArrow: false,
  leftDoubleArrow: false,
  bidirectionalDoubleArrow: false,
  longRightDoubleArrow: false,
  longLeftDoubleArrow: false,
  longBidirectionalDoubleArrow: false,
  ellipsis: true,
  chineseEllipsis: true,
  chinesePunctuationRegion: "zh-Hans",
  cjkPunctuationStyle: false,
  cjkCurlyQuoteStyle: false,
  simplifiedChinesePunctuation: true,
  traditionalChinesePunctuation: true,
  japanesePunctuation: true,
  koreanPunctuation: true,
  periodCorrection: false,
  commaCorrection: false,
  colonCorrection: false,
  semicolonCorrection: false,
  questionMarkCorrection: false,
  exclamationMarkCorrection: false,
};

export function isChinesePunctuationRegion(value: unknown): value is ChinesePunctuationRegion {
  return value === "zh-Hans" || value === "zh-Hant" || value === "zh-HK";
}

export function normalizeSettings(input: unknown): TypesetterSettings {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ...DEFAULT_SETTINGS };
  const source = input as Record<string, unknown>;
  const read = (key: string) =>
    Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined;
  const normalized = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS) as Array<
    keyof TypesetterSettings
  >) {
    if (key === "schemaVersion" || key === "chinesePunctuationRegion") continue;
    const value = read(key);
    if (typeof value === "boolean") normalized[key] = value;
  }
  const legacyEnDash = read("explicitEnDash");
  if (typeof read("enDash") !== "boolean" && typeof legacyEnDash === "boolean") {
    normalized.enDash = legacyEnDash;
  }
  const region = read("chinesePunctuationRegion");
  if (isChinesePunctuationRegion(region)) {
    normalized.chinesePunctuationRegion = region;
  }
  const version = read("schemaVersion");
  const sourceSchemaVersion =
    typeof version === "number" && Number.isSafeInteger(version) ? version : 0;
  if (sourceSchemaVersion < 7) {
    normalized.cjkPunctuationStyle = false;
    normalized.cjkCurlyQuoteStyle = false;
    normalized.periodCorrection = false;
    normalized.commaCorrection = false;
    normalized.colonCorrection = false;
    normalized.semicolonCorrection = false;
    normalized.questionMarkCorrection = false;
    normalized.exclamationMarkCorrection = false;
  } else if (sourceSchemaVersion < 8) {
    normalized.cjkCurlyQuoteStyle = normalized.cjkPunctuationStyle;
  }
  normalized.schemaVersion = SETTINGS_SCHEMA_VERSION;
  return normalized;
}
