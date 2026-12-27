import { findLikelyUrls } from "../typography/scanner";

const PROTECTED_NODE_PARTS = [
  "frontmatter",
  "yaml",
  "metadata",
  "properties",
  "property",
  "code",
  "math",
  "equation",
  "latex",
  "tikz",
  "html",
  "svg",
  "script",
  "style",
  "comment",
  "url",
  "autolink",
  "linkdestination",
  "linkmark",
  "linkurl",
  "wikilinktarget",
  "internallinktarget",
  "embed",
  "hashtag",
  "blockid",
  "blockreference",
  "horizontalrule",
  "thematicbreak",
];

function normalizeNodeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z]/gu, "");
}

export function isProtectedSyntaxNodeName(name: string): boolean {
  const normalized = normalizeNodeName(name);
  return PROTECTED_NODE_PARTS.some((part) => normalized.includes(part));
}

export function hasProtectedSyntaxAncestor(names: readonly string[]): boolean {
  return names.some(isProtectedSyntaxNodeName);
}

export function hasListSyntaxAncestor(names: readonly string[]): boolean {
  return names.some((name) =>
    // StreamLanguage joins simultaneous styles (for example list-2 + strong)
    // with underscores. Check each style without merging away its boundaries.
    name.split(/[\s_]+/u).some((part) =>
      /^(?:bulletlist|orderedlist|listitem|list\d*|hypermdlistline\d*)$/u.test(
        part.toLowerCase().replace(/[^a-z0-9]/gu, ""),
      ),
    ),
  );
}

function isEscaped(text: string, offset: number): boolean {
  let slashCount = 0;
  for (let index = offset - 1; index >= 0 && text[index] === "\\"; index -= 1) {
    slashCount += 1;
  }
  return slashCount % 2 === 1;
}

function protectImageLabels(line: string, blocked: Uint8Array): void {
  if (!line.includes("![")) return;
  let start = 0;
  let depth = 0;
  for (const { index } of line.matchAll(/[[\]]/gu)) {
    if (isEscaped(line, index)) continue;
    if (depth === 0) {
      if (line[index] !== "[" || line[index - 1] !== "!" || isEscaped(line, index - 1)) continue;
      start = index - 1;
      depth = 1;
    } else {
      depth += line[index] === "[" ? 1 : -1;
      if (!depth) blocked.fill(1, start, index + 1);
    }
  }
  if (depth) blocked.fill(1, start);
}

function protectInlineHtml(line: string, blocked: Uint8Array): void {
  // A quoted '>' belongs to the attribute. Equal tag names may nest.
  const tags = new Map<string, { from: number; depth: number }>();
  const pattern = /<!--.*?(?:-->|$)|<\/?([a-z][\w:.-]*)(?:\s(?:"[^"]*"|'[^']*'|[^'"<>])*)?\/?>/giu;
  for (const match of line.matchAll(pattern)) {
    const name = match[1]?.toLowerCase();
    const to = match.index + match[0].length;
    let from = match.index;
    if (name) {
      const open = tags.get(name);
      if (match[0].startsWith("</")) {
        if (open) {
          // Each close extends the protected span without refilling the prefix.
          from = open.from;
          open.from = to;
          open.depth -= 1;
          if (!open.depth) tags.delete(name);
        }
      } else if (!match[0].endsWith("/>")) {
        if (open) open.depth += 1;
        else tags.set(name, { from, depth: 1 });
      }
    }
    blocked.fill(1, from, to);
  }
}

// Stream parsers can expose just a style, with no Markdown node type.
// Build one mask per candidate line instead of scanning it for each punctuation mark.
export function createMarkdownLineGuard(line: string) {
  if (
    /^(?:[ \t]*>)*[ \t]*(?:(?:[-+*]|\d+[.)])[ \t]+)?-{2,}\s*$/u.test(line) ||
    (line.includes("|") && /^[\s|:-]+$/u.test(line)) ||
    /^ {0,3}\[(?!\^)[^\]]+\]:/u.test(line)
  ) {
    return () => true;
  }
  const indented = /^(?: {4}| {0,3}\t)/u.test(line);
  const blocked = new Uint8Array(line.length);
  for (const { from, to } of findLikelyUrls(line)) blocked.fill(1, from, to);

  // Code spans close with an equal-length run. Backslashes inside are literal.
  const openers = new Map<string, number>();
  for (const match of line.matchAll(/`+|\$+|%%/gu)) {
    const token = match[0];
    const from = openers.get(token);
    if ((from === undefined || token[0] !== "`") && isEscaped(line, match.index)) continue;
    if (from === undefined) openers.set(token, match.index);
    else {
      blocked.fill(1, from, match.index + token.length);
      openers.delete(token);
    }
  }

  protectImageLabels(line, blocked);
  for (const match of line.matchAll(/\[\[[^\]]*(?:\]\]|$)|\]\[[^\]]*\]|[#^][^\s[\](){}]+/gu)) {
    const alias = match[0].startsWith("[[") ? match[0].indexOf("|") : -1;
    blocked.fill(1, match.index, match.index + (alias < 0 ? match[0].length : alias));
  }

  // Relative destinations can contain nested parentheses or escaped closers.
  let depth = 0;
  let destinationStart = 0;
  for (const match of line.matchAll(/\]\(|[()]/gu)) {
    if (isEscaped(line, match.index)) continue;
    if (match[0] === "](" && depth === 0) {
      destinationStart = match.index;
      depth = 1;
    } else if (depth > 0) {
      depth += match[0] === ")" ? -1 : 1;
      if (!depth) blocked.fill(1, destinationStart, match.index + 1);
    }
  }
  if (depth) blocked.fill(1, destinationStart);

  protectInlineHtml(line, blocked);

  return (from: number, to: number, isListText = false): boolean => {
    if ((indented && !isListText) || isEscaped(line, from)) return true;
    for (let index = from; index < to; index++) if (blocked[index]) return true;
    return false;
  };
}

export function isUnsafeRawMarkdownRange(
  text: string,
  from: number,
  to: number,
  isListText = false,
): boolean {
  if (from < 0 || to > text.length || from >= to) return true;
  const lineFrom = text.lastIndexOf("\n", from - 1) + 1;
  const nextBreak = text.indexOf("\n", from);
  const lineTo = nextBreak === -1 ? text.length : nextBreak;
  if (to > lineTo) return true;
  if (/^---\r?\n/u.test(text)) {
    const close = /\n---\r?(?=\n|$)/u.exec(text);
    if (!close || from <= close.index + 3) return true;
  }
  return createMarkdownLineGuard(text.slice(lineFrom, lineTo))(from - lineFrom, to - lineFrom, isListText);
}
