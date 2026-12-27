import type { TypographyRule } from "../rule";

const RANGE_RE = /\b(\d{1,4})-(\d{1,4})\b/gu;

function hasAmbiguousContext(text: string, start: number, first: string, last: string): boolean {
  // Keep the context bounded and on this line. Check whole Unicode letters,
  // including supplementary ideographs adjacent to the ASCII digits.
  const before = text.slice(Math.max(0, start - 16), start);
  const end = start + first.length + 1 + last.length;
  const after = text.slice(end, end + 16);
  // An explicit page reference can use abbreviated endpoints, e.g. pp. 123-5.
  if (Number(first) >= Number(last) && !/\b(?:pp\.|pages)[ \t]+$/iu.test(before)) return true;
  // Look past grouping parentheses only for operators, not for adjacent letters.
  const left = before.replace(/[ \t(（]+$/u, "");
  const right = after.replace(/^[ \t)）]+/u, "");
  return /[.\p{Letter}\p{Number}+-]$/u.test(before) ||
    /^(?:[\p{Letter}\p{Number}-]|\.\p{Number})/u.test(after) ||
    /(?:[=−×÷/^]|[\p{Letter}\p{Number})][ \t]*[+*-])$/u.test(left) ||
    /^(?:[=−×÷/^+]|[*-][ \t]*\d)/u.test(right);
}

export const numericalRangeRule: TypographyRule = {
  id: "numerical-range",
  name: "Numerical ranges",
  enabledByDefault: true,
  priority: 80,
  isEnabled: ({ settings }) => settings.numericalRanges,
  apply(text) {
    const replacements = [];
    for (const match of text.matchAll(RANGE_RE)) {
      const [, first, last] = match;
      if (hasAmbiguousContext(text, match.index, first, last)) continue;
      const hyphen = match.index + first.length;
      replacements.push({
        from: hyphen,
        to: hyphen + 1,
        replacement: "–",
        ruleId: this.id,
      });
    }
    return replacements;
  },
};
