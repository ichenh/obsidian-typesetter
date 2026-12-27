import { describe, expect, it, vi } from "vitest";
import type { App } from "obsidian";
import type TypesetterPlugin from "../src/main";
import { initLocale, t } from "../src/l10n/locale";
import { locale as ja } from "../src/l10n/locales/ja";
import { locale as zhTw } from "../src/l10n/locales/zh-TW";
import { DEFAULT_SETTINGS } from "../src/settings";
import { TypesetterSettingTab } from "../src/settings-tab";

const host = vi.hoisted(() => ({
  language: undefined as (() => string) | undefined,
  setAttribute: vi.fn(),
}));

vi.mock("obsidian", () => ({
  requireApiVersion: (version: string) => version === "1.8.7" && !!host.language,
  get getLanguage() { return host.language; },
  moment: { locale: () => "ja" },
  PluginSettingTab: class {
    containerEl = { empty: vi.fn(), addClass: vi.fn(), createEl: vi.fn() };
  },
  Setting: class {
    setName() { return this; }
    setDesc() { return this; }
    setHeading() { return this; }
    addToggle(build: (control: this) => void) { build(this); }
    addDropdown(build: (control: this) => void) { build(this); }
    toggleEl = { setAttribute: host.setAttribute };
    selectEl = { setAttribute: host.setAttribute };
    setValue() { return this; }
    addOptions() { return this; }
    onChange = vi.fn();
  },
}));

function createTab() {
  const updateSetting = vi.fn();
  const plugin = { settings: DEFAULT_SETTINGS, updateSetting } as unknown as TypesetterPlugin;
  return { tab: new TypesetterSettingTab({} as App, plugin), updateSetting };
}

describe("settings tab", () => {
  it("uses the app language, falling back to the date locale only on older hosts", () => {
    host.language = () => "zh-Hant-HK";
    initLocale();
    expect(t("enableTypographyName")).toBe(zhTw.enableTypographyName);
    host.language = undefined;
    initLocale();
    expect(t("enableTypographyName")).toBe(ja.enableTypographyName);
  });

  it("exposes every option once with matching accessible names in the fallback", () => {
    const { tab } = createTab();
    const controls = tab.getSettingDefinitions()
      .flatMap((section) => "type" in section && section.type === "group" ? section.items ?? [] : [])
      .flatMap((item) => "control" in item && item.control ? [item] : []);
    expect(controls.map((item) => item.control?.key).sort()).toEqual(
      Object.keys(DEFAULT_SETTINGS).filter((key) => key !== "schemaVersion").sort(),
    );
    host.setAttribute.mockClear();
    // Exercise the tab through the interface used by pre-1.13 hosts.
    const legacyTab: { display(): void } = tab;
    legacyTab.display();
    expect(host.setAttribute.mock.calls).toEqual(
      controls.map((item) => ["aria-label", item.name]),
    );
  });

  it("only writes known controls with valid values", async () => {
    const { tab, updateSetting } = createTab();
    expect(tab.getControlValue("schemaVersion")).toBeUndefined();
    expect(tab.getControlValue("enabled")).toBe(true);
    await tab.setControlValue("schemaVersion", true);
    await tab.setControlValue("constructor", false);
    await tab.setControlValue("enabled", "false");
    await tab.setControlValue("chinesePunctuationRegion", "en");
    await tab.setControlValue("enabled", false);
    await tab.setControlValue("chinesePunctuationRegion", "zh-HK");
    expect(updateSetting.mock.calls).toEqual([
      ["enabled", false],
      ["chinesePunctuationRegion", "zh-HK"],
    ]);
  });
});
