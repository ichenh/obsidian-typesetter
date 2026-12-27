import { beforeEach, describe, expect, it, vi } from "vitest";
import TypesetterPlugin from "../src/main";
import { DEFAULT_SETTINGS, SETTINGS_SCHEMA_VERSION } from "../src/settings";

const host = vi.hoisted(() => ({
  loadData: vi.fn<() => Promise<unknown>>(),
  saveData: vi.fn<() => Promise<void>>(),
  refresh: vi.fn(),
  notice: vi.fn(),
}));

vi.mock("obsidian", () => ({
  requireApiVersion: () => false,
  moment: { locale: () => "en" },
  Notice: class { constructor(message: string) { host.notice(message); } },
  PluginSettingTab: class {},
  Plugin: class {
    app = { workspace: { updateOptions: host.refresh, getLeavesOfType: () => [] } };
    loadData = host.loadData;
    saveData = host.saveData;
    registerEditorExtension = vi.fn();
    registerMarkdownPostProcessor = vi.fn();
    addSettingTab = vi.fn();
    addCommand = vi.fn();
  },
}));

async function load() {
  const plugin = new TypesetterPlugin({} as TypesetterPlugin["app"], {} as TypesetterPlugin["manifest"]);
  await plugin.onload();
  return plugin;
}

describe("plugin settings persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    host.loadData.mockResolvedValue(DEFAULT_SETTINGS);
    host.saveData.mockResolvedValue(undefined);
  });

  it("does not replace unreadable data with defaults or enable rendering unexpectedly", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      host.loadData.mockRejectedValueOnce(new Error("cannot read"));
      const plugin = await load();
      expect(plugin.settings.enabled).toBe(false);
      await plugin.updateSetting("enabled", true);
      expect(host.notice).toHaveBeenCalledOnce();
      expect(host.saveData).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });

  it("never overwrites a newer schema, even on subsequent edits", async () => {
    host.loadData.mockResolvedValue({ schemaVersion: SETTINGS_SCHEMA_VERSION + 1, future: true });
    const plugin = await load();
    await plugin.updateSetting("enabled", false);
    expect(host.notice).toHaveBeenCalledOnce();
    expect(host.saveData).not.toHaveBeenCalled();
    expect(host.refresh).toHaveBeenCalledOnce();
    expect(plugin.settings.enabled).toBe(false);
  });

  it("applies changes immediately, serializes snapshots and recovers after a failed write", async () => {
    const plugin = await load();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      let failWrite!: (error: Error) => void;
      host.saveData.mockReturnValueOnce(new Promise<void>((_, reject) => { failWrite = reject; }));
      const first = plugin.updateSetting("enabled", false);
      const second = plugin.updateSetting("sourceMode", true);
      expect(host.refresh).toHaveBeenCalledTimes(2);
      await Promise.resolve();
      expect(host.saveData).toHaveBeenCalledExactlyOnceWith({ ...DEFAULT_SETTINGS, enabled: false });
      failWrite(new Error("storage unavailable"));
      await Promise.all([first, second]);
      expect(host.notice).toHaveBeenCalledOnce();
      expect(log).toHaveBeenCalledOnce();
      expect(host.saveData).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, enabled: false, sourceMode: true });
      await plugin.updateSetting("sourceMode", true);
      expect(host.saveData).toHaveBeenCalledTimes(2);
    } finally {
      log.mockRestore();
    }
  });
});
