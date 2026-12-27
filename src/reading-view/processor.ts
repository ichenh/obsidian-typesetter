import type { TypographyEngine } from "../typography/engine";
import type { TypographyReplacement } from "../typography/rule";
import type { TypesetterSettings } from "../types";
import { shouldPrepareRenderedDom } from "../rendering-modes";
import { collectSafeTextRuns } from "./dom-walker";
import { planReadingRun } from "./glyph-runs";

export interface ReadingViewRendererOptions {
  engine: TypographyEngine;
  getSettings(): Readonly<TypesetterSettings>;
}

export function findInheritedLanguage(
  element: HTMLElement | null,
  boundary: HTMLElement,
): string | undefined {
  let current = element;
  while (current) {
    const language = current.getAttribute("lang");
    if (language !== null) return language.trim() || undefined;
    if (current === boundary) break;
    current = current.parentElement;
  }
  return undefined;
}

interface RenderedToken {
  token: HTMLElement;
  source: string;
}

interface ObsidianWindow extends Window {
  createFragment(): DocumentFragment;
}

function renderNode(
  node: Text,
  replacements: readonly TypographyReplacement[],
  settings: Readonly<TypesetterSettings>,
  tokens: RenderedToken[],
): void {
  if (!replacements.length) return;
  const fragment = (node.doc.win as ObsidianWindow).createFragment();
  let cursor = 0;
  for (const replacement of replacements) {
    if (replacement.from > cursor) fragment.append(node.data.slice(cursor, replacement.from));
    const source = node.data.slice(replacement.from, replacement.to);
    const token = fragment.createSpan({ cls: "typesetter-token" });
    token.toggleClass("is-reading-enabled", settings.readingView);
    token.toggleClass("is-pdf-enabled", settings.pdfExport);
    token.dataset.typographyRule = replacement.ruleId;
    token.createSpan({ cls: "typesetter-source", text: source });
    const rendered = token.createSpan({
      cls: "typesetter-rendered",
      text: replacement.replacement,
    });
    if (replacement.language) rendered.lang = replacement.language;
    if (replacement.glyphWidth) rendered.dataset.typographyWidth = replacement.glyphWidth;
    if (replacement.glyphAlign) rendered.dataset.typographyAlign = replacement.glyphAlign;
    tokens.push({ token, source });
    cursor = replacement.to;
  }
  if (cursor < node.data.length) fragment.append(node.data.slice(cursor));
  node.replaceWith(fragment);
}

export class ReadingViewRenderer {
  private readonly restorers = new Set<() => void>();

  constructor(private readonly options: ReadingViewRendererOptions) {}

  /** A section may be rendered off-screen and attached later, including during export. */
  process(root: HTMLElement): (() => void) | undefined {
    const settings = this.options.getSettings();
    if (!shouldPrepareRenderedDom(settings)) return;
    const tokens: RenderedToken[] = [];
    for (const run of collectSafeTextRuns(root)) {
      const segments = run.map((node) => ({
        text: node.data,
        language: findInheritedLanguage(node.parentElement, root),
      }));
      const plans = planReadingRun(segments, this.options.engine, settings);
      run.forEach((node, index) => renderNode(node, plans[index], settings, tokens));
    }
    if (!tokens.length) return;

    const restore = () => {
      this.restorers.delete(restore);
      for (const { token, source } of tokens) {
        if (token.parentNode && token.hasClass("typesetter-token")) {
          token.replaceWith(token.doc.createTextNode(source));
        }
      }
      tokens.length = 0;
    };
    this.restorers.add(restore);
    return restore;
  }

  restoreAll(): void {
    for (const restore of this.restorers) restore();
  }
}
