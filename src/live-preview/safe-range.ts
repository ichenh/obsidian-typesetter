import { language, syntaxTree, syntaxTreeAvailable } from "@codemirror/language";
import type { EditorState, Line } from "@codemirror/state";
import {
  createMarkdownLineGuard,
  hasListSyntaxAncestor,
  hasProtectedSyntaxAncestor,
} from "./markdown-safety";

interface SyntaxNodeLike {
  name: string;
  parent: SyntaxNodeLike | null;
}

function ancestorNames(node: SyntaxNodeLike): string[] {
  const names: string[] = [];
  let current: SyntaxNodeLike | null = node;
  while (current) {
    names.push(current.name);
    current = current.parent;
  }
  return names;
}

export function createPlainTextRangeGuard(state: EditorState) {
  const tree = syntaxTree(state);
  const parser = state.facet(language);
  let line: Line | undefined;
  let unsafe: ReturnType<typeof createMarkdownLineGuard> | undefined;
  return (from: number, to: number): boolean => {
    if (from < 0 || to > state.doc.length || from >= to) return false;
    if (parser && !syntaxTreeAvailable(state, to)) return false;
    if (!line || from < line.from || from > line.to) {
      line = state.doc.lineAt(from);
      unsafe = undefined;
    }
    if (to > line.to) return false;

    // Lezer resolves the character to the left of a negatively biased offset.
    // Check inside longer shorthands too, e.g. when a stream style splits "----".
    const start = ancestorNames(tree.resolveInner(from, 1));
    const end = ancestorNames(tree.resolveInner(to, -1));
    if (hasProtectedSyntaxAncestor(start) || hasProtectedSyntaxAncestor(end)) return false;
    for (let offset = from + 1; offset < to - 1; offset++) {
      if (hasProtectedSyntaxAncestor(ancestorNames(tree.resolveInner(offset, 1)))) return false;
    }
    unsafe ??= createMarkdownLineGuard(line.text);
    return !unsafe(from - line.from, to - line.from, hasListSyntaxAncestor(start) && hasListSyntaxAncestor(end));
  };
}

export function isSafePlainTextRange(state: EditorState, from: number, to: number): boolean {
  return createPlainTextRangeGuard(state)(from, to);
}
