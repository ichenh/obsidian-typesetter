import type { TypesetterSettings } from "../types";
import type { TypographyEngine } from "../typography/engine";
import type { TypographyReplacement } from "../typography/rule";
import { findLikelyUrls } from "../typography/scanner";

export interface GlyphSegment {
  text: string;
  language?: string;
}

/** Return node-local styles from continuous prose, without joining conversion tokens. */
export function planGlyphStyles(
  segments: readonly GlyphSegment[],
  engine: TypographyEngine,
  settings: Readonly<TypesetterSettings>,
): TypographyReplacement[][] {
  const result = segments.map((): TypographyReplacement[] => []);
  let start = 0;
  while (start < segments.length) {
    const language = segments[start].language;
    let end = start + 1;
    while (end < segments.length && segments[end].language === language) end += 1;
    const text = segments.slice(start, end).map((segment) => segment.text).join("");
    const styles = engine.findReplacements(text, { settings, language }, "glyphs");
    let offset = 0;
    let styleIndex = 0;
    for (let index = start; index < end; index += 1) {
      const nextOffset = offset + segments[index].text.length;
      while (styleIndex < styles.length && styles[styleIndex].from < nextOffset) {
        const style = styles[styleIndex++];
        if (style.from >= offset && style.to <= nextOffset) {
          result[index].push({ ...style, from: style.from - offset, to: style.to - offset });
        }
      }
      offset = nextOffset;
    }
    start = end;
  }
  return result;
}

/** Only glyph context and URL protection cross formatting boundaries. */
export function planReadingRun(
  segments: readonly GlyphSegment[],
  engine: TypographyEngine,
  settings: Readonly<TypesetterSettings>,
): TypographyReplacement[][] {
  if (segments.length === 1) {
    const { text, language } = segments[0];
    return [engine.findReplacements(text, { settings, language })];
  }
  const urls = findLikelyUrls(segments.map(({ text }) => text).join(""));
  const styles = planGlyphStyles(segments, engine, settings);
  let offset = 0;
  let urlIndex = 0;
  return segments.map(({ text, language }, index) => {
    const substitutions = engine.findReplacements(text, { settings, language }, "substitutions");
    // Each list is sorted and disjoint. Corrections take precedence over styling.
    let substitutionIndex = 0;
    const glyphs = styles[index].filter((glyph) => {
      while (substitutionIndex < substitutions.length && substitutions[substitutionIndex].to <= glyph.from) substitutionIndex++;
      return substitutionIndex === substitutions.length || substitutions[substitutionIndex].from >= glyph.to;
    });
    const candidates = [...substitutions, ...glyphs].sort((a, b) => a.from - b.from);
    const safe = candidates.filter(({ from, to }) => {
      while (urlIndex < urls.length && urls[urlIndex].to <= offset + from) urlIndex++;
      return urlIndex === urls.length || urls[urlIndex].from >= offset + to;
    });
    offset += text.length;
    return safe;
  });
}
