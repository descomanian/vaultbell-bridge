/**
 * Handover format and note handling. Pure functions without Obsidian, tested in test/core.test.mjs.
 * The rules mirror Vaultbell's parser (core-parser), the format is described in docs/bridge.md of the Vaultbell repo.
 */

export const TASKS_FILE = "vaultbell-tasks.txt";
export const DONE_FILE = "vaultbell-done.txt";

const TASKS_HEADER = "vaultbell-tasks 1";
const DONE_HEADER = "vaultbell-done 1";

const LINE_BREAK = /\r\n|\n|\r/;
const FENCE = /^(```+|~~~+)/;
const ISO_DATE = /\d{4}-\d{2}-\d{2}/;
const OPEN_TASK = /^([\s>]*(?:[-*+]|\d+[.)])\s+)\[ \]/;
const PROPERTY = /^([^\s#\-'"][^:]*?)\s*:(?:\s|$)/;
const LIST_ITEM = /^\s*-\s+/;

/** Handed-over lines of one note: 0-based line number to raw text. */
export type NoteLines = Map<number, string>;

export interface DoneEntry {
  id: string;
  path: string;
  line: number;
  raw: string;
}

/** Open tasks with a date outside of code blocks, plus the date properties of the note. */
export function collectLines(content: string, propertyNames: string[]): NoteLines {
  const lines = content.split(LINE_BREAK);
  const result: NoteLines = new Map();
  const end = frontmatterEnd(lines);
  if (end > 0) collectProperties(lines, end, propertyNames, result);

  let fence: string | null = null;
  for (let i = end + 1; i < lines.length; i++) {
    const marker = FENCE.exec(lines[i].trimStart())?.[0];
    if (marker) {
      if (fence === null) fence = marker.slice(0, 3);
      else if (marker.startsWith(fence)) fence = null;
    } else if (fence === null && OPEN_TASK.test(lines[i]) && ISO_DATE.test(lines[i])) {
      result.set(i, lines[i]);
    }
  }
  return result;
}

/** Index of the closing line, or -1 without (closed) frontmatter. */
function frontmatterEnd(lines: string[]): number {
  if (lines[0].trim() !== "---") return -1;
  return lines.findIndex((line, i) => i > 0 && (line.trim() === "---" || line.trim() === "..."));
}

function collectProperties(lines: string[], end: number, names: string[], result: NoteLines): void {
  const wanted = new Set(names.map((n) => n.trim().toLowerCase()).filter((n) => n.length > 0));
  const picked: NoteLines = new Map();
  let title: number | null = null;
  let hasDate = false;
  let inWanted = false;
  for (let i = 1; i < end; i++) {
    const line = lines[i];
    if (line.trim() === "") continue;
    const key = PROPERTY.exec(line)?.[1].trim().toLowerCase();
    if (key !== undefined) {
      inWanted = wanted.has(key);
      if (key === "title" && title === null) title = i;
    } else if (!LIST_ITEM.test(line)) {
      inWanted = false;
    }
    if (inWanted) {
      picked.set(i, line);
      hasDate ||= ISO_DATE.test(line);
    }
  }
  if (!hasDate) return;
  if (title !== null) picked.set(title, lines[title]);
  picked.set(0, lines[0]);
  picked.set(end, lines[end]);
  [...picked].sort((a, b) => a[0] - b[0]).forEach(([n, text]) => result.set(n, text));
}

/** Everything of the tasks file that depends on the vault; the time is added by {@link encodeTasks}. */
export function encodeNotes(notes: Map<string, NoteLines>): string[] {
  const out: string[] = [];
  for (const path of [...notes.keys()].sort()) {
    const lines = notes.get(path);
    if (!lines || lines.size === 0) continue;
    out.push(`@ ${path}`);
    for (const [n, text] of lines) out.push(`${n} ${text}`);
  }
  return out;
}

export function encodeTasks(vault: string, exportedAt: number, acks: string[], notes: string[]): string {
  const body = [`vault ${vault}`, `exported ${exportedAt}`, ...acks.map((id) => `ack ${id}`), ...notes];
  return [TASKS_HEADER, ...body, `end ${body.length}`, ""].join("\n");
}

/** Vault name of an existing tasks file, or null. */
export function vaultOf(text: string): string | null {
  const line = body(text, TASKS_HEADER)?.find((l) => l.startsWith("vault "));
  return line === undefined ? null : line.slice("vault ".length);
}

/** Null if the file is incomplete, e.g. because Vaultbell is writing it right now. */
export function decodeDone(text: string): DoneEntry[] | null {
  const lines = body(text, DONE_HEADER);
  if (lines === null) return null;
  const result: DoneEntry[] = [];
  let path = "";
  for (const line of lines) {
    if (line.startsWith("@ ")) {
      path = line.slice(2);
      continue;
    }
    const match = /^(\S+) (\d+) (.*)$/.exec(line);
    if (!match) return null;
    result.push({ id: match[1], path, line: Number(match[2]), raw: match[3] });
  }
  return result;
}

function body(text: string, header: string): string[] | null {
  const lines = (text.endsWith("\n") ? text.slice(0, -1) : text).split("\n");
  const complete = lines.length >= 2 && lines[0] === header && lines[lines.length - 1] === `end ${lines.length - 2}`;
  return complete ? lines.slice(1, -1) : null;
}

/** Any repeat marker: checking such a task off as plain text would end the series. */
export function isRepeating(line: string): boolean {
  return (
    line.includes("🔁") ||
    /[[(]\s*(?:repeat|recurrence|recurring)::/i.test(line) ||
    /\|\s*(?:daily|weekly|monthly|weekdays|yearly|every\s)/i.test(line)
  );
}

/**
 * Checks tasks off. A line is only changed if its text is exactly the handed-over one: at the same line number,
 * or elsewhere if the note got longer or shorter and the text is unique. Line breaks stay as they are.
 */
export function applyDone(content: string, entries: DoneEntry[]): { content: string; changed: number } {
  // Odd elements are the line breaks.
  const parts = content.split(/(\r\n|\n|\r)/);
  let changed = 0;
  for (const entry of entries) {
    const raw = entry.raw.trimEnd();
    if (!OPEN_TASK.test(raw) || isRepeating(raw)) continue;
    let index = entry.line * 2;
    if (parts[index]?.trimEnd() !== raw) {
      const matches: number[] = [];
      for (let i = 0; i < parts.length; i += 2) if (parts[i].trimEnd() === raw) matches.push(i);
      if (matches.length !== 1) continue;
      index = matches[0];
    }
    parts[index] = parts[index].replace(OPEN_TASK, "$1[x]");
    changed++;
  }
  return { content: parts.join(""), changed };
}

export function isExcluded(path: string, folders: string[]): boolean {
  return folders.some((folder) => {
    const clean = folder.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
    return clean !== "" && path.startsWith(`${clean}/`);
  });
}
