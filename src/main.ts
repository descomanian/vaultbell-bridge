import { debounce, Notice, Plugin, TFile } from "obsidian";
import {
  applyDone,
  collectLines,
  decodeDone,
  DONE_FILE,
  type DoneEntry,
  encodeNotes,
  encodeTasks,
  isExcluded,
  type NoteLines,
  TASKS_FILE,
  vaultOf,
} from "./core";
import { t } from "./i18n";
import { BridgeSettingTab } from "./settings";
import { chooseFolder, ChooseFolderError, isSupported, SharedFolder } from "./shared-folder";

/** Saved with the plugin and therefore the same on every synced device. */
interface BridgeSettings {
  excludeFolders: string[];
  propertyNames: string[];
}

/** Belongs to this device and vault only, never synced. */
interface DeviceState {
  folder: string | null;
  /** Handled entries Vaultbell still lists. Remembered so a task you reopen is not checked off again. */
  acks: string[];
  lastExport: number;
}

const DEFAULT_SETTINGS: BridgeSettings = { excludeFolders: [], propertyNames: ["reminder", "due", "remind"] };
const STATE_KEY = "vaultbell-bridge";
const EXPORT_DELAY = 1500;
const CHECK_INTERVAL = 60_000;
/** Vaultbell does not read larger notes either. */
const MAX_NOTE_BYTES = 4 * 1024 * 1024;

export default class VaultbellBridge extends Plugin {
  settings: BridgeSettings = DEFAULT_SETTINGS;
  device: DeviceState = { folder: null, acks: [], lastExport: 0 };
  lastError: string | null = null;

  private readonly notes = new Map<string, NoteLines>();
  private indexed = false;
  private written: string | null = null;
  private queue: Promise<void> = Promise.resolve();
  private readonly syncSoon = debounce(() => void this.sync(), EXPORT_DELAY, true);

  get noteCount(): number {
    return this.notes.size;
  }

  async onload(): Promise<void> {
    await this.loadSettings();
    this.device = { ...this.device, ...(this.app.loadLocalStorage(STATE_KEY) as Partial<DeviceState> | null) };
    this.addSettingTab(new BridgeSettingTab(this.app, this));
    if (!isSupported()) return;

    this.addCommand({ id: "hand-over", name: t("command"), callback: () => void this.syncNow() });
    this.app.workspace.onLayoutReady(() => this.start());
  }

  private start(): void {
    const { metadataCache, vault } = this.app;
    this.registerEvent(
      metadataCache.on("changed", (file, data) => {
        this.updateNote(file.path, data);
        this.syncSoon();
      }),
    );
    this.registerEvent(
      vault.on("delete", (file) => {
        if (this.notes.delete(file.path)) this.syncSoon();
      }),
    );
    this.registerEvent(
      vault.on("rename", (file, oldPath) => {
        const lines = this.notes.get(oldPath);
        this.notes.delete(oldPath);
        if (lines && !isExcluded(file.path, this.settings.excludeFolders)) this.notes.set(file.path, lines);
        // A note moved out of an excluded folder was never read.
        else if (file instanceof TFile && file.extension === "md") void this.readNote(file).then(() => this.syncSoon());
        this.syncSoon();
      }),
    );
    // Leaving Obsidian: hand over right away, Android may stop the app. Coming back: check tasks off.
    this.registerDomEvent(document, "visibilitychange", () => void this.sync());
    this.registerInterval(
      window.setInterval(() => {
        if (document.visibilityState === "visible") void this.sync();
      }, CHECK_INTERVAL),
    );
    void this.sync();
  }

  /** Settings that decide which lines are handed over: read all notes again. */
  async updateSettings(change: Partial<BridgeSettings>): Promise<void> {
    this.settings = { ...this.settings, ...change };
    await this.saveData(this.settings);
    this.reindexSoon();
  }

  /** Changed by sync on another device. */
  async onExternalSettingsChange(): Promise<void> {
    await this.loadSettings();
    this.reindexSoon();
  }

  private async loadSettings(): Promise<void> {
    this.settings = { ...DEFAULT_SETTINGS, ...((await this.loadData()) as Partial<BridgeSettings> | null) };
  }

  private reindexSoon(): void {
    this.indexed = false;
    if (isSupported()) this.syncSoon();
  }

  async pickFolder(): Promise<void> {
    try {
      const path = await chooseFolder();
      if (path === null) return;
      const existing = await new SharedFolder(path).read(TASKS_FILE);
      const other = existing === null ? null : vaultOf(existing);
      if (other !== null && other !== this.app.vault.getName()) {
        new Notice(t("errOtherVault", { vault: other }));
        return;
      }
      if (path !== this.device.folder) this.saveDevice({ folder: path, acks: [] });
      await this.syncNow();
    } catch (e) {
      new Notice(this.describe(e));
    }
  }

  /** On request: always writes, and says how it went. */
  async syncNow(): Promise<void> {
    if (this.device.folder === null) {
      new Notice(t("noticeNoFolder"));
      return;
    }
    this.written = null;
    await this.sync();
    new Notice(this.lastError === null ? t("noticeSaved") : t("stateError", { error: this.lastError }));
  }

  /** One run at a time; a run always sees the latest state. */
  private sync(): Promise<void> {
    this.queue = this.queue.then(async () => {
      if (this.device.folder === null) return;
      try {
        const folder = new SharedFolder(this.device.folder);
        while (!this.indexed) await this.indexVault();
        await this.importDone(folder);
        await this.exportTasks(folder);
        this.lastError = null;
      } catch (e) {
        this.lastError = this.describe(e);
        console.error("Vaultbell Bridge", e);
      }
    });
    return this.queue;
  }

  private async indexVault(): Promise<void> {
    // Set first: a settings change while reading starts another pass before anything is written.
    this.indexed = true;
    this.notes.clear();
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (this.mayHaveReminders(file)) await this.readNote(file);
    }
  }

  /** Saves reading notes that have neither open tasks nor properties. Unsure (not in the cache yet) means read. */
  private mayHaveReminders(file: TFile): boolean {
    const cache = this.app.metadataCache.getFileCache(file);
    if (!cache) return true;
    return cache.frontmatter !== undefined || (cache.listItems?.some((item) => item.task === " ") ?? false);
  }

  private async readNote(file: TFile): Promise<void> {
    if (file.stat.size > MAX_NOTE_BYTES) return;
    try {
      this.updateNote(file.path, await this.app.vault.cachedRead(file));
    } catch (e) {
      console.warn("Vaultbell Bridge: cannot read", file.path, e);
    }
  }

  private updateNote(path: string, content: string): void {
    const lines = isExcluded(path, this.settings.excludeFolders)
      ? new Map<number, string>()
      : collectLines(content, this.settings.propertyNames);
    if (lines.size > 0) this.notes.set(path, lines);
    else this.notes.delete(path);
  }

  /** Checks off what was completed in Vaultbell. */
  private async importDone(folder: SharedFolder): Promise<void> {
    const text = await folder.read(DONE_FILE);
    const entries = text === null ? [] : decodeDone(text);
    // Being written right now: next time.
    if (entries === null) return;

    const known = new Set(this.device.acks);
    const byPath = new Map<string, DoneEntry[]>();
    for (const entry of entries) {
      if (!known.has(entry.id)) byPath.set(entry.path, [...(byPath.get(entry.path) ?? []), entry]);
    }
    const failed = new Set<string>();
    let changed = 0;
    for (const [path, open] of byPath) {
      try {
        changed += await this.checkOff(path, open);
      } catch (e) {
        // Not confirmed, so it is tried again with the next run.
        open.forEach((entry) => failed.add(entry.id));
        console.error("Vaultbell Bridge: cannot edit", path, e);
      }
    }
    const acks = entries.map((e) => e.id).filter((id) => !failed.has(id));
    if (acks.join() !== this.device.acks.join()) this.saveDevice({ acks });
    if (changed > 0) new Notice(t("noticeDone", { count: changed }));
  }

  private async checkOff(path: string, entries: DoneEntry[]): Promise<number> {
    const file = this.app.vault.getFileByPath(path);
    // Deleted, renamed or excluded since the handover: nothing to do, the next export settles it.
    if (!file || file.extension !== "md" || isExcluded(path, this.settings.excludeFolders)) return 0;
    if (applyDone(await this.app.vault.read(file), entries).changed === 0) return 0;
    let changed = 0;
    const content = await this.app.vault.process(file, (current) => {
      const result = applyDone(current, entries);
      changed = result.changed;
      return result.content;
    });
    this.updateNote(path, content);
    return changed;
  }

  private async exportTasks(folder: SharedFolder): Promise<void> {
    const notes = encodeNotes(this.notes);
    const fingerprint = JSON.stringify([this.device.acks, notes]);
    if (fingerprint === this.written) return;
    const now = Date.now();
    await folder.write(TASKS_FILE, encodeTasks(this.app.vault.getName(), now, this.device.acks, notes));
    this.written = fingerprint;
    this.saveDevice({ lastExport: now });
  }

  private saveDevice(change: Partial<DeviceState>): void {
    this.device = { ...this.device, ...change };
    this.app.saveLocalStorage(STATE_KEY, this.device);
  }

  private describe(e: unknown): string {
    if (e instanceof ChooseFolderError) {
      return t(e.reason === "root" ? "errRoot" : e.reason === "locked" ? "errLocked" : "errUnavailable");
    }
    return e instanceof Error ? e.message : String(e);
  }
}
