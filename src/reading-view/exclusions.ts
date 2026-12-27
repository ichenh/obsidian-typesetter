const EXCLUDED_SELECTOR = [
  "pre",
  "code",
  "script",
  "style",
  "svg",
  "math",
  "mjx-container",
  "button",
  "select",
  "template",
  "iframe",
  "canvas",
  "audio",
  "video",
  "object",
  "noscript",
  "textarea",
  "kbd",
  "samp",
  ".math",
  ".math-block",
  ".math-inline",
  ".MathJax",
  ".katex",
  ".mermaid",
  ".cm-editor",
  ".html-block",
  ".frontmatter",
  ".frontmatter-container",
  ".metadata-container",
  ".metadata-content",
  ".metadata-properties",
  ".metadata-property",
  ".metadata-property-key",
  ".metadata-property-value",
  ".metadata-input",
  ".property",
  ".tag",
  ".internal-embed",
  ".markdown-embed",
  ".footnote-link",
  "[class*='block-language-']",
  "[data-property-key]",
  ".typesetter-token",
  "[class*='language-tikz']",
  "[contenteditable]:not([contenteditable='false'])",
].join(",");

/** Ancestors are checked once on entry. The walker prunes each excluded subtree. */
export function isExcludedElement(element: Element, includeAncestors = false): boolean {
  if (includeAncestors ? element.closest(EXCLUDED_SELECTOR) : element.matches(EXCLUDED_SELECTOR)) return true;
  const link = includeAncestors ? element.closest("a") : element.matches("a") ? element : null;
  if (!link) return false;
  const visible = link.textContent.trim();
  if (/^(?:[a-z][a-z\d+.-]*:\/\/|www\.|mailto:)[^\s]+$/iu.test(visible)) return true;
  if (visible === link.getAttribute("href")) return true;
  const target = link.getAttribute("data-href");
  if (!target) return false;
  // Obsidian can omit a folder, extension or heading from an unaliased link.
  const basename = target.split("#", 1)[0].split("/").pop() ?? "";
  return visible === target || visible === basename || visible === basename.replace(/\.md$/iu, "");
}
