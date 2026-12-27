import { describe, expect, it } from "vitest";
import { collectSafeTextRuns } from "../src/reading-view/dom-walker";

// A small DOM test double checks traversal boundaries, not browser layout.
class TestNode {
  parentElement: ElementNode | null = null;
  get parentNode() { return this.parentElement; }
  nextSibling: TestNode | null = null;
}
class TextNode extends TestNode {
  readonly nodeType = 3;
  constructor(readonly data: string) { super(); }
}
class ElementNode extends TestNode {
  readonly nodeType = 1;
  constructor(readonly tag: string, readonly children: Array<ElementNode | TextNode>, readonly attributes: Record<string, string> = {}) {
    super();
    children.forEach((child, index) => {
      child.parentElement = this;
      child.nextSibling = children[index + 1] ?? null;
    });
  }
  get firstChild() { return this.children[0] ?? null; }
  get textContent(): string {
    return this.children.map((child) => child instanceof TextNode ? child.data : child.textContent).join("");
  }
  getAttribute(name: string): string | null { return this.attributes[name] ?? null; }
  classList = { contains: (name: string) => (this.attributes.class ?? "").split(" ").includes(name) };
  matches(selector: string): boolean {
    return selector.split(",").some((part) => part === this.tag ||
      (part.startsWith(".") && this.classList.contains(part.slice(1))));
  }
  closest(selector: string): ElementNode | null {
    return this.matches(selector) ? this : this.parentElement?.closest(selector) ?? null;
  }
}
function element(tag: string, children: Array<string | ElementNode>, attributes?: Record<string, string>): ElementNode {
  return new ElementNode(tag, children.map((child) => typeof child === "string" ? new TextNode(child) : child), attributes);
}
function runs(root: ElementNode): string[][] {
  return collectSafeTextRuns(root as unknown as HTMLElement).map((run) => run.map((node) => node.data));
}

describe("Reading View prose boundaries", () => {
  it("joins text around inline formatting in one paragraph", () => {
    expect(runs(element("div", [element("p", ["“欢迎", element("strong", ["光临"]), "”"])]))).toEqual([["“欢迎", "光临", "”"]]);
  });
  it.each(["code", "svg", "br", "img"])("does not cross %s content, including empty nodes", (tag) => {
    expect(runs(element("p", ["“中文", element(tag, []), "”"]))).toEqual([["“中文"], ["”"]]);
  });
  it("does not use protected text or combine different paragraphs", () => {
    expect(runs(element("div", [
      element("p", ["“中文", element("code", ["hidden"]), "”"]),
      element("p", ["next paragraph"]),
    ]))).toEqual([["“中文"], ["”"], ["next paragraph"]]);
  });
  it.each(["math", "button", "select", "iframe", "custom-widget"])("prunes nested %s text", (tag) => {
    const technical = element(tag, [element("span", ["hidden--value"])]);
    expect(runs(element("div", ["left", technical, "right"]))).toEqual([["left"], ["right"]]);
    expect(runs(technical)).toEqual([]);
  });
  it("separates trailing inline text from an inner block and ignores technical ancestors", () => {
    const inside = element("p", ["inner"]);
    expect(runs(element("div", ["start", inside, "end"]))).toEqual([["start"], ["inner"], ["end"]]);
    element("div", [inside], { class: "internal-embed" });
    expect(runs(inside)).toEqual([]);
  });
  it("protects an abbreviated wiki target while allowing its prose alias", () => {
    const attrs = { "data-href": "folder/file--name.md#heading" };
    expect(runs(element("p", [element("a", ["file--name"], attrs),
      element("a", ["read--this"], attrs)]))).toEqual([["read--this"]]);
  });
  it("excludes an entire URL link even when formatting splits its label", () => {
    expect(runs(element("p", ["before", element("a", ["https://example.com/", element("strong", ["a--b"])], {
      href: "https://example.com/a--b",
    }), "after"]))).toEqual([["before"], ["after"]]);
  });
});
