import { syntaxTree } from "@codemirror/language";
import type { Range, SelectionRange } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  type ViewUpdate,
  EditorView,
} from "@codemirror/view";
import type { TypographyEngine } from "../typography/engine";
import type { TypesetterSettings } from "../types";
import { createPlainTextRangeGuard } from "./safe-range";
import { TypographyWidget } from "./widget";

export function shouldRebuildTypographyDecorations(
  update: Pick<ViewUpdate, "docChanged" | "viewportChanged" | "selectionSet" | "startState" | "state">,
): boolean {
  return update.docChanged || update.viewportChanged ||
    syntaxTree(update.startState) !== syntaxTree(update.state);
}

// Selection ranges from EditorState are sorted. Only visit the chunks touched
// by the selection, and leave editable glyph marks in place.
export function revealSelection(
  decorations: DecorationSet,
  ranges: readonly SelectionRange[],
): DecorationSet {
  if (!ranges.length || !decorations.size) return decorations;
  return decorations.update({
    filterFrom: ranges[0].from,
    filterTo: ranges[ranges.length - 1].to,
    filter: (from, to, value) => {
      const spec: unknown = value.spec;
      return !(typeof spec === "object" && spec !== null && "widget" in spec) ||
        !intersectsSelection(from, to, ranges);
    },
  });
}

export function intersectsSelection(
  from: number,
  to: number,
  ranges: readonly SelectionRange[],
): boolean {
  return ranges.some((range) =>
    range.empty
      ? range.head >= from && range.head < to
      : range.from < to && from < range.to,
  );
}

function expandedVisibleRanges(view: EditorView): Array<{ from: number; to: number }> {
  const ranges: Array<{ from: number; to: number }> = [];
  for (const visible of view.visibleRanges) {
    const from = view.state.doc.lineAt(visible.from).from;
    const to = view.state.doc.lineAt(visible.to).to;
    const previous = ranges[ranges.length - 1];
    if (previous && from <= previous.to) {
      previous.to = Math.max(previous.to, to);
    } else {
      ranges.push({ from, to });
    }
  }
  return ranges;
}

export function buildTypographyDecorations(
  view: EditorView,
  engine: TypographyEngine,
  settings: Readonly<TypesetterSettings>,
): DecorationSet {
  const decorations: Array<Range<Decoration>> = [];
  const isSafe = createPlainTextRangeGuard(view.state);
  for (const range of expandedVisibleRanges(view)) {
    const text = view.state.doc.sliceString(range.from, range.to);
    for (const replacement of engine.findReplacements(text, { settings })) {
      const from = range.from + replacement.from;
      const to = range.from + replacement.to;
      if (!isSafe(from, to)) continue;
      const source = view.state.sliceDoc(from, to);
      if (source === replacement.replacement) {
        const attributes: Record<string, string> = {
          "data-typography-rule": replacement.ruleId,
        };
        if (replacement.language) attributes.lang = replacement.language;
        if (replacement.glyphWidth) attributes["data-typography-width"] = replacement.glyphWidth;
        if (replacement.glyphAlign) attributes["data-typography-align"] = replacement.glyphAlign;
        decorations.push(
          Decoration.mark({
            class: "typesetter-glyph",
            attributes,
          }).range(from, to),
        );
        continue;
      }
      decorations.push(
        Decoration.replace({
          widget: new TypographyWidget(
            from,
            to,
            replacement.replacement,
            source,
            replacement.ruleId,
            replacement.language,
          ),
          inclusive: false,
        }).range(from, to),
      );
    }
  }
  const all = Decoration.set(decorations, true);
  return settings.revealAtCursor ? revealSelection(all, view.state.selection.ranges) : all;
}
