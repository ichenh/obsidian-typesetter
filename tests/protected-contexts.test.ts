import { describe, expect, it } from "vitest";
import {
  hasProtectedSyntaxAncestor,
  isUnsafeRawMarkdownRange,
} from "../src/live-preview/markdown-safety";

describe("Live Preview safety", () => {
  it.each([
    "Frontmatter",
    "YAMLValue",
    "MetadataProperty",
    "Properties",
    "InlineCode",
    "FencedCode",
    "CodeBlock",
    "Math",
    "MathBlock",
    "LaTeX",
    "TikzCode",
    "HTMLTag",
    "URL",
    "LinkDestination",
    "WikiLinkTarget",
    "Embed",
    "Hashtag",
    "BlockID",
    "BlockReference",
    "HorizontalRule",
  ])("protects syntax ancestor %s", (name) => {
    expect(hasProtectedSyntaxAncestor(["Document", name])).toBe(true);
  });

  it("allows ordinary paragraph and link-label syntax ancestors", () => {
    expect(hasProtectedSyntaxAncestor(["Document", "Paragraph"])).toBe(false);
    expect(hasProtectedSyntaxAncestor(["Document", "Link"])).toBe(false);
  });

  it.each([
    ["https://example.com/a--b", 21, 23],
    ["[label](https://example.com/a--b)", 29, 31],
    ["[[thermal--energy|alias]]", 9, 11],
    ["#tag--name", 4, 6],
    ["^block--id", 6, 8],
    ["---", 0, 3],
    ["----", 0, 4],
    ["    code--text", 8, 10],
  ])("rejects protected raw Markdown in %s", (text, from, to) => {
    expect(isUnsafeRawMarkdownRange(text, from, to)).toBe(true);
  });

  it("allows a visible Markdown link label", () => {
    const text = "[important--result](https://example.com/a--b)";
    expect(isUnsafeRawMarkdownRange(text, 10, 12)).toBe(false);
  });

  it("allows a visible wikilink alias", () => {
    const text = "[[thermal-energy|thermal energy--and heat]]";
    expect(isUnsafeRawMarkdownRange(text, 31, 33)).toBe(false);
  });

  it.each([
    ["<span>a--b<span>c--d</span>e--f</span> g--h", [true, true, true, false]],
    ["<SPAN>x--y</span> a--b <span>c--d</span>", [true, false, true]],
    ["<span>a<span/>b--c</span> d--e", [true, false]],
    ["![a [nested] b--c](image.png) [d--e](note.md)", [true, false]],
    ["![a \\] b--c](image.png) [[note|d--e]]", [true, false]],
    ["![a \\[ b--c](image.png) d--e ![f--g](icon.png)", [true, false, true]],
    ["![[image|a--b]] [[c--d|e--f]]", [true, true, false]],
  ] as const)("distinguishes protected spans from adjacent prose in %s", (text, expected) => {
    const actual = Array.from(text.matchAll(/--/gu), ({ index }) =>
      isUnsafeRawMarkdownRange(text, index, index + 2));
    expect(actual).toEqual(expected);
  });

  it.each([
    "Prefix\nsecond `a--b`",
    "Prefix\nsecond $a--b$",
    "``code ` a--b``",
    "%% private--note %%",
    "![a--b](image.png)",
    "![[image|a--b]]",
    "[label](relative(sub)--file.md)",
    "[label][ref--id]",
    "[ref]: relative--file.md",
    "a (#tag--name)",
    "| :---- | ---: |",
    "> ----",
    "- ----",
    "  \tcode--sample",
    "Escape \\--",
    "<!-- a--b -->",
    "<script>run--now</script>",
    "<span title='x > a--b'>",
  ])("keeps structural and technical tokens literal in %s", (text) => {
    const from = text.indexOf("--");
    expect(isUnsafeRawMarkdownRange(text, from, from + 2)).toBe(true);
  });

  it.each([
    "[label](relative(sub).md) A--B",
    "[^footnote]: A--B",
    "Prefix\nsecond `code` A--B",
    "``one` two`` A--B",
    "| A--B | prose |",
    "<span>word</span> A--B",
    "[[filename|A--B]]",
  ])("retains ordinary prose in %s", (text) => {
    const from = text.indexOf("--");
    expect(isUnsafeRawMarkdownRange(text, from, from + 2)).toBe(false);
  });

  it.each([
    ["Inline code: `a->b`.", 15, 17],
    ["Inline math: $x->y$.", 15, 17],
    ["A URL: https://example.com/a->b", 28, 30],
  ])("rejects arrow shorthand in protected inline content", (text, from, to) => {
    expect(isUnsafeRawMarkdownRange(text, from, to)).toBe(true);
  });

  it("protects a frontmatter delimiter and content", () => {
    const text = "---\ntitle: test--note\n---\n\nBody--text";
    expect(isUnsafeRawMarkdownRange(text, 15, 17)).toBe(true);
    expect(isUnsafeRawMarkdownRange(text, 32, 34)).toBe(false);
  });
});
