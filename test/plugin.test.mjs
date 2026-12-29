import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { TFile } from "./obsidian-stub.mjs";

globalThis.window = globalThis;
globalThis.document = { visibilityState: "visible" };
window.setInterval = () => 0;
const { default: Bridge } = await import("./.build/main.mjs");

const DIR = "/storage/emulated/0/Documents/Vaultbell";
const TASKS = `${DIR}/vaultbell-tasks.txt`;
const DONE = `${DIR}/vaultbell-done.txt`;
let shared, notes, local, emptyWrites, picked;

window.Capacitor = {
  Plugins: {
    Filesystem: {
      checkPerms: async () => {},
      requestPerms: async () => {},
      choose: async () => picked,
      readdir: async ({ path }) => ({ files: [...shared.keys()].map((p) => ({ name: p.slice(path.length + 1), type: "file" })) }),
      readFile: async ({ path }) => ({ data: Buffer.from(shared.get(path)).toString("base64") }),
      writeFile: async ({ path, data }) => void shared.set(path, emptyWrites-- > 0 ? "" : data),
    },
  },
};

function app(name = "Test") {
  const file = (path) => new TFile(path, notes.get(path).length);
  // The bundle has its own TFile class, but only `rename` checks it.
  return {
    loadLocalStorage: (key) => local.get(key) ?? null,
    saveLocalStorage: (key, value) => void local.set(key, value),
    workspace: { onLayoutReady: (callback) => callback() },
    metadataCache: { on: () => ({}), getFileCache: () => null },
    vault: {
      on: () => ({}),
      getName: () => name,
      getMarkdownFiles: () => [...notes.keys()].map(file),
      getFileByPath: (path) => (notes.has(path) ? file(path) : null),
      cachedRead: async (f) => notes.get(f.path),
      read: async (f) => notes.get(f.path),
      process: async (f, change) => {
        notes.set(f.path, change(notes.get(f.path)));
        return notes.get(f.path);
      },
    },
  };
}

async function start(name) {
  const plugin = new Bridge(app(name), { excludeFolders: ["Privat"] });
  await plugin.onload();
  return plugin;
}

const done = (id, line, raw) => `vaultbell-done 1\n@ a.md\n${id} ${line} ${raw}\nend 2\n`;

beforeEach(() => {
  globalThis.notices = [];
  shared = new Map();
  local = new Map();
  emptyWrites = 0;
  picked = { path: `${DIR}/`, isRoot: false };
  notes = new Map([
    ["a.md", "x\n- [ ] Ä 🦷 (@2026-11-14)\n"],
    ["Privat/b.md", "- [ ] geheim (@2026-11-14)"],
  ]);
});

test("chooses a folder and hands over, without excluded folders", async () => {
  const plugin = await start();
  await plugin.pickFolder();
  assert.match(shared.get(TASKS), /^vaultbell-tasks 1\nvault Test\nexported \d+\n@ a\.md\n1 - \[ \] Ä 🦷 \(@2026-11-14\)\nend 4\n$/);
  assert.equal(plugin.lastError, null);
});

test("rejects root, locked folders and folders of another vault", async () => {
  const plugin = await start();
  picked = { path: "/storage/emulated/0", isRoot: true };
  await plugin.pickFolder();
  picked = { path: "/storage/emulated/0/Android/data/x" };
  await plugin.pickFolder();
  picked = { path: DIR };
  shared.set(TASKS, "vaultbell-tasks 1\nvault Andere\nexported 1\nend 2\n");
  await plugin.pickFolder();
  assert.equal(plugin.device.folder, null);
  assert.equal(notices.length, 3);
});

test("writes again if Android leaves the file empty", async () => {
  const plugin = await start();
  emptyWrites = 1;
  await plugin.pickFolder();
  assert.match(shared.get(TASKS), /end 4\n$/);
  emptyWrites = 9;
  await plugin.syncNow();
  assert.notEqual(plugin.lastError, null);
});

test("full round trip: check off, confirm, forget, and never check off twice", async () => {
  const plugin = await start();
  await plugin.pickFolder();
  shared.set(DONE, done("1-5", 1, "- [ ] Ä 🦷 (@2026-11-14)"));
  await plugin.syncNow();
  assert.equal(notes.get("a.md"), "x\n- [x] Ä 🦷 (@2026-11-14)\n");
  assert.match(shared.get(TASKS), /exported \d+\nack 1-5\nend 3\n$/);

  // Reopened in Obsidian while Vaultbell has not read the confirmation yet, even after a restart.
  notes.set("a.md", "x\n- [ ] Ä 🦷 (@2026-11-14)\n");
  const restarted = await start();
  await restarted.syncNow();
  assert.match(notes.get("a.md"), /- \[ \]/);

  shared.set(DONE, "vaultbell-done 1\nend 0\n");
  await restarted.syncNow();
  assert.doesNotMatch(shared.get(TASKS), /ack/);
});

test("half-written done file changes nothing", async () => {
  const plugin = await start();
  await plugin.pickFolder();
  shared.set(DONE, done("1-5", 1, "- [ ] Ä 🦷 (@2026-11-14)").slice(0, -4));
  await plugin.syncNow();
  assert.match(notes.get("a.md"), /- \[ \]/);
  assert.doesNotMatch(shared.get(TASKS), /ack/);
});
