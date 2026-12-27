import { MarkdownRenderChild, MarkdownView, Notice, Plugin } from "obsidian";
import { initLocale, t } from "./l10n/locale";
import { createTypographyLivePreviewExtension } from "./live-preview/extension";
import { ReadingViewRenderer } from "./reading-view/processor";
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  SETTINGS_SCHEMA_VERSION,
} from "./settings";
import { TypesetterSettingTab } from "./settings-tab";
import { TypographyEngine } from "./typography/engine";
import type {
  SettingKey,
  TypesetterSettings,
} from "./types";

export default class TypesetterPlugin extends Plugin {
  settings: TypesetterSettings = { ...DEFAULT_SETTINGS };
  private readonly engine = new TypographyEngine();
  private readonly readingRenderer = new ReadingViewRenderer({
    engine: this.engine,
    getSettings: () => this.settings,
  });
  private settingsWriteChain: Promise<void> = Promise.resolve();
  private settingsReadOnly = false;

  async onload(): Promise<void> {
    initLocale();
    await this.loadSettings();

    this.registerEditorExtension([
      createTypographyLivePreviewExtension({
        getSettings: () => this.settings,
      }),
    ]);
    this.registerMarkdownPostProcessor((element, context) => {
      const restore = this.readingRenderer.process(element);
      if (restore) {
        const child = new MarkdownRenderChild(element);
        child.register(restore);
        context.addChild(child);
      }
    });
    this.addSettingTab(new TypesetterSettingTab(this.app, this));

    this.addCommand({
      id: "toggle-rendering",
      name: t("cmdToggleRendering"),
      callback: () => void this.toggleSetting("enabled", t("labelRendering")),
    });
    this.addCommand({
      id: "toggle-source-mode-rendering",
      name: t("cmdToggleSourceMode"),
      callback: () => void this.toggleSetting("sourceMode", t("labelSourceMode")),
    });
    this.addCommand({
      id: "toggle-live-preview-rendering",
      name: t("cmdToggleLivePreview"),
      callback: () => void this.toggleSetting("livePreview", t("labelLivePreview")),
    });
    this.addCommand({
      id: "toggle-reading-view-rendering",
      name: t("cmdToggleReadingView"),
      callback: () => void this.toggleSetting("readingView", t("labelReadingView")),
    });
    this.addCommand({
      id: "toggle-pdf-export-rendering",
      name: t("cmdTogglePdfExport"),
      callback: () => void this.toggleSetting("pdfExport", t("labelPdfExport")),
    });
  }

  onunload(): void {
    this.readingRenderer.restoreAll();
  }

  private async loadSettings(): Promise<void> {
    let data: unknown;
    try {
      data = await this.loadData();
    } catch (error) {
      // A transient read error must not replace an existing file with defaults.
      this.settingsReadOnly = true;
      this.settings = { ...DEFAULT_SETTINGS, enabled: false };
      console.error("Typesetter could not load settings", error);
      new Notice(t("noticeLoadFailed"));
      return;
    }
    this.settings = normalizeSettings(data);
    const version = data && typeof data === "object" && "schemaVersion" in data
      ? data.schemaVersion : undefined;
    this.settingsReadOnly = typeof version === "number" && version > SETTINGS_SCHEMA_VERSION;
    if (this.settingsReadOnly) {
      new Notice(t("noticeNewerSettings"));
    } else if (version !== SETTINGS_SCHEMA_VERSION) {
      await this.saveSettings();
    }
  }

  async updateSetting<K extends SettingKey>(
    key: K,
    value: TypesetterSettings[K],
  ): Promise<void> {
    if (this.settings[key] === value) return;
    this.settings = { ...this.settings, [key]: value };
    this.refreshRendering();
    await this.saveSettings();
  }

  private async saveSettings(): Promise<void> {
    if (this.settingsReadOnly) return;
    const snapshot = { ...this.settings };
    this.settingsWriteChain = this.settingsWriteChain
      .then(() => this.saveData(snapshot))
      .catch((error: unknown) => {
        console.error("Typesetter could not save settings", error);
        new Notice(t("noticeSaveFailed"));
      });
    await this.settingsWriteChain;
  }

  private async toggleSetting(
    key: "enabled" | "sourceMode" | "livePreview" | "readingView" | "pdfExport",
    label: string,
  ): Promise<void> {
    const enabled = !this.settings[key];
    await this.updateSetting(key, enabled);
    if (this.settings[key] === enabled) {
      new Notice(t(enabled ? "noticeEnabled" : "noticeDisabled", label));
    }
  }

  private refreshRendering(): void {
    this.readingRenderer.restoreAll();
    this.app.workspace.updateOptions();
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (view instanceof MarkdownView) view.previewMode.rerender(true);
    }
  }
}
