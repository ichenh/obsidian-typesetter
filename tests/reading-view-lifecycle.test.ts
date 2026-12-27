import { describe, expect, it, vi } from "vitest";
import { ReadingViewRenderer } from "../src/reading-view/processor";
import { DEFAULT_SETTINGS } from "../src/settings";
import { TypographyEngine } from "../src/typography/engine";

vi.mock("../src/reading-view/dom-walker", () => ({
  collectSafeTextRuns: (root: { text: unknown }) => [[root.text]],
}));

// Model sections rendered before mounting in a preview pane or PDF export.
function section() {
  const token = {
    isConnected: false,
    parentNode: {},
    doc: { createTextNode: (text: string) => ({ text }) },
    dataset: {},
    hasClass: (name: string) => name === "typesetter-token",
    toggleClass: vi.fn(),
    createSpan: vi.fn(() => ({ dataset: {} })),
    replaceWith: vi.fn(),
  };
  const fragment = { append: vi.fn(), createSpan: () => token };
  const text = {
    parentElement: null, data: "a--b", replaceWith: vi.fn(),
    doc: { win: { createFragment: () => fragment } },
  };
  return { root: { text } as unknown as HTMLElement, token, text };
}

describe("Reading View section lifetime", () => {
  it("restores independently, including detached sections, and only once", () => {
    const renderer = new ReadingViewRenderer({
      engine: new TypographyEngine(),
      getSettings: () => ({ ...DEFAULT_SETTINGS, readingView: false }),
    });
    const first = section();
    const second = section();
    const dispose = renderer.process(first.root);
    const disposeOther = renderer.process(second.root);
    expect(first.token.toggleClass.mock.calls).toEqual([
      ["is-reading-enabled", false], ["is-pdf-enabled", true],
    ]);
    expect(first.token.createSpan.mock.calls).toEqual([
      [{ cls: "typesetter-source", text: "--" }],
      [{ cls: "typesetter-rendered", text: "–" }],
    ]);
    dispose?.();
    expect(first.token.replaceWith).toHaveBeenCalledExactlyOnceWith({ text: "--" });
    expect(second.token.replaceWith).not.toHaveBeenCalled();
    renderer.restoreAll();
    disposeOther?.();
    expect(first.token.replaceWith).toHaveBeenCalledOnce();
    expect(second.token.replaceWith).toHaveBeenCalledExactlyOnceWith({ text: "--" });
  });

  it("leaves text untouched if neither mode is enabled", () => {
    const renderer = new ReadingViewRenderer({
      engine: new TypographyEngine(),
      getSettings: () => ({ ...DEFAULT_SETTINGS, readingView: false, pdfExport: false }),
    });
    const { root, text } = section();
    expect(renderer.process(root)).toBeUndefined();
    expect(text.replaceWith).not.toHaveBeenCalled();
  });
});
