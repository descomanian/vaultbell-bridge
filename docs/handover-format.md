# Handover format (version 1)

Two UTF-8 text files with `\n` line breaks in a folder chosen by the user. Each file has exactly one writer, so there are no write conflicts.

The last line of both files is `end N`, with N = number of lines between header and `end`. A file without a matching `end` line is incomplete and must be ignored; readers keep their previous state.

## `vaultbell-tasks.txt`

Written by the plugin, read by the reminder app.

```
vaultbell-tasks 1
vault MyVault
exported 1798540000000
ack 12-1798530000000
@ Projects/Report.md
0 ---
2 reminder: 2026-11-20T18:30
4 ---
9 - [ ] Call the dentist (@2026-11-14 18:30)
end 8
```

| Line | Meaning |
|---|---|
| `vault` | Vault name, usable for `obsidian://open?vault=…` links |
| `exported` | Time of the export in epoch milliseconds |
| `ack` | Id of an entry in `vaultbell-done.txt` that has been handled, zero or more |
| `@ path` | Starts a note, path relative to the vault |
| `<number> <text>` | 0-based line number, one space, the unchanged line |

Handed over are open tasks (`[ ]`) that contain a date `YYYY-MM-DD`, outside of fenced code blocks. If the frontmatter has a wanted date property, its delimiters, that property and `title` are included.

## `vaultbell-done.txt`

Written by the reminder app, read by the plugin.

```
vaultbell-done 1
@ Projects/Report.md
12-1798530000000 9 - [ ] Call the dentist (@2026-11-14 18:30)
end 2
```

Each entry is an id without spaces, the 0-based line number and the line exactly as it was handed over. Each entry has its own `@ path` line or follows another entry of the same note.

## Checking off

1. The app adds an entry. It must not do this for repeating tasks.
2. The plugin looks for the line at the given number, otherwise for a unique line with the same text. Only then `[ ]` becomes `[x]`. Otherwise the note stays unchanged.
3. The plugin adds the id as `ack` in both cases.
4. The app removes acknowledged entries. The plugin then drops the `ack`.
