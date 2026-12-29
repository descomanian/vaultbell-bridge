// Only what the plugin touches. Shared state lives on globalThis so tests can reach it.
export const Platform = { isAndroidApp: true };
export const getLanguage = () => "de";
export const base64ToArrayBuffer = (text) => Uint8Array.from(Buffer.from(text, "base64")).buffer;
export class Notice {
  constructor(text) {
    globalThis.notices.push(text);
  }
}
export class TFile {
  constructor(path, size) {
    this.path = path;
    this.extension = path.split(".").pop();
    this.stat = { size };
  }
}
export class Plugin {
  constructor(app, data) {
    this.app = app;
    this.data = data;
  }
  async loadData() {
    return this.data ?? null;
  }
  async saveData(data) {
    this.data = data;
  }
  addSettingTab() {}
  addCommand() {}
  registerEvent() {}
  registerInterval() {}
  registerDomEvent(_, __, callback) {
    this.visibility = callback;
  }
}
export class PluginSettingTab {}
export class Setting {}
export const debounce = (callback) => callback;
