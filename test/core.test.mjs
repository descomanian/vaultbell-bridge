import assert from "node:assert/strict";
import { test } from "node:test";
import { applyDone, collectLines, decodeDone, encodeNotes, encodeTasks, isExcluded, vaultOf } from "./.build/core.mjs";

const NAMES = ["reminder", "due"];
const numbers = (content) => [...collectLines(content, NAMES).keys()];

test("collects open tasks with a date, not in code blocks", () => {
  const note = ["# T", "- [ ] a (@2026-11-14)", "- [x] b (@2026-11-14)", "- [ ] no date", "```", "- [ ] c (@2026-11-14)", "```", "> 1. [ ] d 📅 2026-11-14"];
  assert.deepEqual(numbers(note.join("\r\n")), [1, 7]);
});

test("collects date properties with title, nothing else", () => {
  const note = "---\ntitle: X\nsecret: 2026-01-01\ndue:\n  - 2026-11-27\n  - 2026-12-04\ntags:\n  - a\n---\n- [ ] t (@2026-11-14)";
  assert.deepEqual(numbers(note), [0, 1, 3, 4, 5, 8, 9]);
  assert.deepEqual(numbers("---\ntitle: X\ndue:\n---\ntext"), []);
  assert.deepEqual(numbers("---\ndue: 2026-11-27\nno end"), []);
});

test("writes a complete file", () => {
  const text = encodeTasks("V", 5, ["1-2"], encodeNotes(new Map([["b.md", new Map([[3, "- [ ] x"]])], ["a.md", new Map()]])));
  assert.equal(text, "vaultbell-tasks 1\nvault V\nexported 5\nack 1-2\n@ b.md\n3 - [ ] x\nend 5\n");
  assert.equal(vaultOf(text), "V");
  assert.equal(vaultOf(text.slice(0, -3)), null);
});

test("reads the done file, rejects half of it", () => {
  const text = "vaultbell-done 1\n@ A b.md\n1-2 4   - [ ] x  \nend 2\n";
  assert.deepEqual(decodeDone(text), [{ id: "1-2", path: "A b.md", line: 4, raw: "  - [ ] x  " }]);
  for (let i = 0; i < text.length - 1; i++) assert.equal(decodeDone(text.slice(0, i)), null);
});

const entry = (line, raw) => ({ id: "1", path: "a.md", line, raw });

test("checks off exactly one line and keeps line breaks", () => {
  assert.deepEqual(applyDone("a\r\n- [ ] x\n- [ ] x\r", [entry(2, "- [ ] x")]), { content: "a\r\n- [ ] x\n- [x] x\r", changed: 1 });
});

test("finds a moved line only if it is unique", () => {
  assert.equal(applyDone("new\n- [ ] x", [entry(0, "- [ ] x")]).content, "new\n- [x] x");
  assert.equal(applyDone("new\n- [ ] x\n- [ ] x", [entry(0, "- [ ] x")]).changed, 0);
});

test("leaves changed, done and repeating tasks alone", () => {
  assert.equal(applyDone("- [ ] x!", [entry(0, "- [ ] x")]).changed, 0);
  assert.equal(applyDone("- [x] x", [entry(0, "- [ ] x")]).changed, 0);
  for (const raw of ["- [ ] x 🔁 every day", "- [ ] x | weekly", "- [ ] x [repeat:: every day]"]) {
    assert.equal(applyDone(raw, [entry(0, raw)]).changed, 0);
  }
});

test("excludes folders", () => {
  assert.ok(isExcluded("Privat/a.md", ["/Privat/"]));
  assert.ok(!isExcluded("Privates/a.md", ["Privat", ""]));
});
