import { base64ToArrayBuffer, Platform } from "obsidian";

/**
 * File access outside of the vault on Android. Obsidian has no public API for it; its own Importer plugin uses the
 * same calls (checkPerms, requestPerms, choose, readdir, readFile). Everything undocumented is kept in this file.
 */
interface NativeFilesystem {
  checkPerms(): Promise<unknown>;
  requestPerms(): Promise<unknown>;
  choose(): Promise<{ path?: string; isRoot?: boolean } | null | undefined>;
  readdir(options: { path: string }): Promise<{ files: { name: string; type: string }[] }>;
  readFile(options: { path: string }): Promise<{ data: string }>;
  writeFile(options: { path: string; data: string; encoding: "utf8" }): Promise<unknown>;
}

export type ChooseError = "unavailable" | "root" | "locked";

export class ChooseFolderError extends Error {
  constructor(readonly reason: ChooseError) {
    super(reason);
  }
}

const WRITE_ATTEMPTS = 3;

function native(): NativeFilesystem | null {
  if (!Platform.isAndroidApp) return null;
  const capacitor = (window as unknown as { Capacitor?: { Plugins?: { Filesystem?: NativeFilesystem } } }).Capacitor;
  return capacitor?.Plugins?.Filesystem ?? null;
}

export function isSupported(): boolean {
  return native() !== null;
}

/** Asks for file access if needed and opens Android's folder picker. Null if the user cancelled. */
export async function chooseFolder(): Promise<string | null> {
  const fs = native();
  if (!fs) throw new ChooseFolderError("unavailable");
  try {
    await fs.checkPerms();
  } catch {
    await fs.requestPerms();
  }
  let choice;
  try {
    choice = await fs.choose();
  } catch (e) {
    if (e instanceof Error && /cancell?ed/i.test(e.message)) return null;
    throw e;
  }
  if (!choice?.path) return null;
  if (choice.isRoot) throw new ChooseFolderError("root");
  if (/\/Android\/(data|obb)(\/|$)/i.test(choice.path)) throw new ChooseFolderError("locked");
  return choice.path.replace(/\/+$/, "");
}

export class SharedFolder {
  constructor(private readonly path: string) {}

  /** Null if there is no such file. Throws if the folder itself cannot be read. */
  async read(name: string): Promise<string | null> {
    const fs = this.fs();
    const { files } = await fs.readdir({ path: this.path });
    if (!files.some((f) => f.name === name)) return null;
    const { data } = await fs.readFile({ path: `${this.path}/${name}` });
    return new TextDecoder().decode(base64ToArrayBuffer(data));
  }

  /** Writes and reads back: files in shared storage sometimes stay empty after the first write on Android. */
  async write(name: string, text: string): Promise<void> {
    const fs = this.fs();
    for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt++) {
      await fs.writeFile({ path: `${this.path}/${name}`, data: text, encoding: "utf8" });
      if ((await this.read(name)) === text) return;
    }
    throw new Error(`${name} could not be verified after writing`);
  }

  private fs(): NativeFilesystem {
    const fs = native();
    if (!fs) throw new ChooseFolderError("unavailable");
    return fs;
  }
}
