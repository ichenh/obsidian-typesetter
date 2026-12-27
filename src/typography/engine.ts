import { findLikelyUrls } from "./scanner";
import type { TypographyContext } from "./context";
import type { TypographyReplacement, TypographyRule } from "./rule";
import { arrowRules } from "./rules/arrows";
import { cjkPunctuationStyleRule } from "./rules/cjk-punctuation-style";
import { ellipsisRule } from "./rules/ellipsis";
import { emDashRule } from "./rules/em-dash";
import { enDashRule } from "./rules/en-dash";
import {
  commaCorrectionRule,
  periodCorrectionRule,
} from "./rules/english-punctuation";
import { numericalRangeRule } from "./rules/ranges";
import { regionalPunctuationRules } from "./rules/regional-punctuation";

export const DEFAULT_TYPOGRAPHY_RULES: readonly TypographyRule[] = [
  ...arrowRules,
  emDashRule,
  enDashRule,
  ellipsisRule,
  numericalRangeRule,
  periodCorrectionRule,
  commaCorrectionRule,
  ...regionalPunctuationRules,
  cjkPunctuationStyleRule,
];

interface RankedReplacement {
  replacement: TypographyReplacement;
  priority: number;
  ruleOrder: number;
}

export class TypographyEngine {
  constructor(
    private readonly rules: readonly TypographyRule[] = DEFAULT_TYPOGRAPHY_RULES,
  ) {}

  findReplacements(
    text: string,
    context: TypographyContext,
    mode: "all" | "glyphs" | "substitutions" = "all",
  ): TypographyReplacement[] {
    const candidates: RankedReplacement[] = [];
    this.rules.forEach((rule, ruleOrder) => {
      if (mode === "glyphs" && rule.kind !== "glyph") return;
      if (mode === "substitutions" && rule.kind === "glyph") return;
      if (!rule.isEnabled(context)) return;
      for (const replacement of rule.apply(text, context)) {
        if (
          !Number.isInteger(replacement.from) ||
          !Number.isInteger(replacement.to) ||
          replacement.from < 0 ||
          replacement.to > text.length ||
          replacement.from >= replacement.to ||
          (rule.kind === "glyph" && replacement.replacement !== text.slice(replacement.from, replacement.to))
        ) {
          continue;
        }
        candidates.push({ replacement, priority: rule.priority, ruleOrder });
      }
    });

    if (candidates.length === 0) return [];
    candidates.sort((left, right) =>
      right.priority - left.priority ||
      (right.replacement.to - right.replacement.from) -
        (left.replacement.to - left.replacement.from) ||
      left.ruleOrder - right.ruleOrder ||
      left.replacement.from - right.replacement.from,
    );

    // Both URL protection and conflict resolution use UTF-16 source offsets.
    // Check only the candidate span, even on lines with thousands of tokens.
    const occupied = new Uint8Array(text.length);
    for (const { from, to } of findLikelyUrls(text)) {
      occupied.fill(1, from, to);
    }
    const accepted: TypographyReplacement[] = [];
    for (const { replacement } of candidates) {
      const { from, to } = replacement;
      if (occupied.subarray(from, to).includes(1)) continue;
      occupied.fill(1, from, to);
      accepted.push(replacement);
    }
    return accepted.sort((left, right) => left.from - right.from || left.to - right.to);
  }

  render(text: string, context: TypographyContext): string {
    const replacements = this.findReplacements(text, context);
    if (replacements.length === 0) return text;
    const parts: string[] = [];
    let cursor = 0;
    for (const { from, to, replacement } of replacements) {
      parts.push(text.slice(cursor, from), replacement);
      cursor = to;
    }
    parts.push(text.slice(cursor));
    return parts.join("");
  }
}
