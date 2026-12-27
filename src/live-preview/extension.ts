import { language } from "@codemirror/language";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { editorLivePreviewField } from "obsidian";
import { shouldRenderEditorMode } from "../rendering-modes";
import { TypographyEngine } from "../typography/engine";
import type { TypesetterSettings } from "../types";
import { buildTypographyDecorations, revealSelection, shouldRebuildTypographyDecorations } from "./decorations";

export interface TypographyExtensionOptions {
  getSettings(): Readonly<TypesetterSettings>;
}

function isLivePreview(view: EditorView): boolean {
  return view.state.field(editorLivePreviewField, false) ?? false;
}

export function createTypographyLivePreviewExtension(
  options: TypographyExtensionOptions,
) {
  const engine = new TypographyEngine();
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet = Decoration.none;
      private all: DecorationSet = Decoration.none;
      // updateSetting replaces the entire snapshot, including for new rules.
      private settings = options.getSettings();
      private livePreview: boolean;

      constructor(view: EditorView) {
        this.livePreview = isLivePreview(view);
        this.rebuild(view);
      }

      update(update: ViewUpdate): void {
        const settings = options.getSettings();
        const livePreview = isLivePreview(update.view);
        if (
          settings !== this.settings ||
          livePreview !== this.livePreview ||
          shouldRebuildTypographyDecorations(update)
        ) {
          this.settings = settings;
          this.livePreview = livePreview;
          this.rebuild(update.view);
        } else if (update.selectionSet && settings.revealAtCursor) {
          this.decorations = revealSelection(this.all, update.state.selection.ranges);
        }
      }

      private rebuild(view: EditorView): void {
        // Without a grammar the current viewport may start inside a fenced
        // block or frontmatter. Wait for the host's syntax tree.
        this.all = shouldRenderEditorMode(this.settings, this.livePreview) && view.state.facet(language)
          ? buildTypographyDecorations(view, engine, { ...this.settings, revealAtCursor: false })
          : Decoration.none;
        this.decorations = this.settings.revealAtCursor
          ? revealSelection(this.all, view.state.selection.ranges)
          : this.all;
      }
    },
    {
      decorations: (plugin) => plugin.decorations,
      provide: (plugin) =>
        EditorView.atomicRanges.of((view) => {
          // Atomic ranges skip the source on left-arrow movement and backspace.
          if (options.getSettings().revealAtCursor) return Decoration.none;
          return view.plugin(plugin)?.decorations ?? Decoration.none;
        }),
    },
  );
}
