import { isExcludedElement } from "./exclusions";

const BLOCK_SELECTOR = "p,div,section,article,blockquote,ol,ul,li,dl,dt,dd,table,thead,tbody,tfoot,tr,td,th,caption,h1,h2,h3,h4,h5,h6,figure,figcaption,details,summary,aside,footer";
const INLINE_SELECTOR = "span,strong,em,b,i,u,s,del,mark,a,small,sub,sup";

/** Inline formatting may split a quote. Never enter a technical subtree or cross a block. */
export function collectSafeTextRuns(root: HTMLElement): Text[][] {
  if ((!root.matches(INLINE_SELECTOR) && !root.matches(BLOCK_SELECTOR)) ||
      isExcludedElement(root, true)) return [];
  const runs: Text[][] = [];
  let run: Text[] = [];
  const flush = () => {
    if (run.length) runs.push(run);
    run = [];
  };

  let current: Node | null = root.firstChild;
  while (current) {
    if (current.nodeType === 3) {
      run.push(current as Text);
    } else if (current.nodeType === 1) {
      const element = current as Element;
      const inline = element.matches(INLINE_SELECTOR);
      const safe = (inline || element.matches(BLOCK_SELECTOR)) && !isExcludedElement(element);
      if (!inline || !safe) flush();
      if (safe && element.firstChild) {
        current = element.firstChild;
        continue;
      }
    } else {
      flush();
    }

    while (current !== root && !current.nextSibling) {
      current = current.parentNode;
      if (!current || current === root) break;
      if (!(current as Element).matches(INLINE_SELECTOR)) flush();
    }
    if (!current || current === root) break;
    current = current.nextSibling;
  }
  flush();
  return runs;
}
