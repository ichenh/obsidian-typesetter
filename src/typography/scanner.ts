export type ScriptCategory = "latin" | "cjk" | "digit" | "other";

const LATIN_RE = /\p{Script=Latin}/u;
const CJK_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const DIGIT_RE = /\p{Number}/u;
const LINE_BREAK_RE = /[\r\n\u2028\u2029]/u;
const SKIPPABLE_RE =
  /[\s"'“”‘’＂＇()[\]{}（）［］｛｝<>《》〈〉「」『』｢｣【】〔〕〖〗〘〙〚〛]/u;

export function isLatinCharacter(character: string): boolean {
  return LATIN_RE.test(character);
}

export function isCjkCharacter(character: string): boolean {
  return CJK_RE.test(character);
}

export function isDigit(character: string): boolean {
  return DIGIT_RE.test(character);
}

export function scriptCategory(character: string): ScriptCategory {
  if (isLatinCharacter(character)) return "latin";
  if (isCjkCharacter(character)) return "cjk";
  if (isDigit(character)) return "digit";
  return "other";
}

export function findMeaningfulCharacter(
  text: string,
  offset: number,
  direction: -1 | 1,
  maxDistance = 16,
): { character: string; offset: number } | null {
  let index = offset;
  let inspected = 0;
  while (index >= 0 && index < text.length && inspected < maxDistance) {
    // A backwards step can land on the low surrogate of a CJK character.
    if (direction === -1 && (text.codePointAt(index - 1) ?? 0) > 0xffff) index -= 1;
    const character = String.fromCodePoint(text.codePointAt(index) ?? 0);
    if (LINE_BREAK_RE.test(character)) return null;
    if (!SKIPPABLE_RE.test(character)) return { character, offset: index };
    index += direction === 1 ? character.length : -1;
    inspected += 1;
  }
  return null;
}

export function hasCjkNearbyBefore(
  text: string,
  offset: number,
  maxDistance = 24,
): boolean {
  const start = Math.max(0, offset - maxDistance);
  const lines = text.slice(start, offset).split(LINE_BREAK_RE);
  return CJK_RE.test(lines[lines.length - 1]);
}

// Group 1 starts a URL. The other branch matches an entire bare domain or
// email address. Start variable-length matches only at token boundaries to
// avoid retrying a long scheme or address at each successive letter.
const URL_START_RE = /((?<![a-z\d+.-])[a-z\d+.-]+:\/\/|\/\/|www\.|mailto:)|(?<![a-z\d._%+-])(?:[a-z\d._%+-]+@)?(?:[a-z\d-]+\.)+[a-z]{2,}\b/giu;

function urlEnd(text: string, start: number): number {
  let depth = 0;
  let end = start;
  while (end < text.length) {
    const character = text[end];
    if (/[\s<>"]/u.test(character)) break;
    if (character === "(") depth += 1;
    if (character === ")") {
      if (depth === 0) break;
      depth -= 1;
    }
    end += 1;
  }
  return end;
}

export function findLikelyUrls(text: string): Array<{ from: number; to: number }> {
  const ranges = [];
  let to = 0;
  for (const match of text.matchAll(URL_START_RE)) {
    if (match.index < to) continue;
    const end = match.index + match[0].length;
    to = match[1] || /[/?#:]/u.test(text[end] ?? "") ? urlEnd(text, end) : end;
    ranges.push({ from: match.index, to });
  }
  return ranges;
}
