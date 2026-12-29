# Vaultbell Bridge

> [!IMPORTANT]
> **Still in development.** This plugin needs a matching version of the Vaultbell app, which is not released yet. A compatible app version will follow soon. You need Vaultbell 1.2.0 or newer, earlier versions do not work with this plugin.

**Reminders from Obsidian vaults in Android's app storage.**
An Obsidian plugin that hands your open tasks with a date over to [Vaultbell](https://github.com/descomanian/vaultbell), the local-first reminder app for Android.

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

> Works with [Obsidian](https://obsidian.md). Not affiliated with or endorsed by Obsidian.

> The logic is covered by automated tests, but has not been tested on real phones yet. Keep a backup of your vault and please [report problems](../../issues).

## Do I need this?

| Where is your vault on the phone? | What you need |
|---|---|
| Device storage, e.g. `Documents/MyVault` | Only Vaultbell. Choose the vault folder there. |
| Obsidian's **app storage** | Vaultbell **and** this plugin. |

Android locks the app storage of Obsidian for every other app, so Vaultbell cannot read such a vault itself. This plugin runs inside Obsidian and passes on just what is needed:

```
Obsidian (app storage)                 shared folder                     Vaultbell
open tasks with a date  ── plugin ──►  vaultbell-tasks.txt  ──────────►  reminders, alarms
[x] in the note         ◄── plugin ──  vaultbell-done.txt   ◄──────────  "Done"
```

## Requirements

- Obsidian for Android 1.13 or newer
- Vaultbell 1.2.0 or newer (not released yet, coming soon)
- Android's "all files" permission for Obsidian; the plugin asks for it when you choose the folder

On desktop and iOS the plugin does nothing except show its settings.

## Installation

1. Download `main.js` and `manifest.json` from the [latest release](../../releases).
2. Put both into `.obsidian/plugins/vaultbell-bridge/` in your vault. With Obsidian Sync you can do this on a computer, if syncing of community plugins is switched on.
3. On the phone: *Settings → Community plugins*, reload the list and enable **Vaultbell Bridge**.

## Setup

Keep this order. Vaultbell decides whether a folder is a vault or a handover folder at the moment you choose it.

1. Create an empty folder in shared storage, for example `Documents/Vaultbell`.
2. In the plugin settings tap **Choose folder**, allow file access and pick that folder.
3. In Vaultbell choose **the same folder** as vault folder. Vaultbell recognizes the handover.
4. Optional: switch on *Write done to note* in Vaultbell, so completed tasks are checked off in your notes.

Use a separate folder for each vault.

## Settings

| Setting | Meaning |
|---|---|
| Handover folder | Stored on this device only. |
| Hand over now | Writes immediately and shows the time of the last handover. Also available as the command *Hand over reminders now*. |
| Excluded folders | Tasks from these folders never leave the vault. |
| Property names | Date properties to hand over. Default: `reminder`, `due`, `remind`. |

## How it behaves

- **When:** at start, shortly after you change a note, when you leave or return to Obsidian. The plugin cannot run while Obsidian is closed. Alarms that are already set in Vaultbell ring anyway.
- **What is handed over:** open tasks that contain a date (`2026-11-14`) and are not in a code block, plus the date properties and the `title` of a note. Never whole notes. Which date formats become reminders is decided in Vaultbell.
- **What is changed in your notes:** only `[ ]` to `[x]`, and only if the line still has exactly the same text. Repeating tasks are never changed.

## Privacy

- No network access, no telemetry.
- **The plugin accesses files outside of your vault.** It reads and writes only `vaultbell-tasks.txt` and `vaultbell-done.txt` in the folder you choose, and lists that folder to find them.
- The handed-over lines are stored there as plain text. That folder is in shared storage, so apps with access to all files can read it. Use *Excluded folders* for anything private.
- Obsidian has no official plugin API for files outside of the vault. The plugin uses the same internal calls as Obsidian's own Importer plugin. An Obsidian update can break this.

## Troubleshooting

**Vaultbell does not recognize the folder.** Tap *Hand over* in the plugin first, then choose the folder in Vaultbell again.

**A task does not show up.** Open Obsidian so it can sync and hand over, then scan in Vaultbell. Check that the date format is switched on in Vaultbell's detection settings and that the folder is not excluded.

**A completed task is still open in the note.** Switch on *Write done to note* in Vaultbell and open Obsidian. If the line was edited in the meantime, or if the task repeats, the note stays unchanged on purpose.

**"This folder is already used by the vault …"** Choose a separate folder. If the other vault no longer uses it, delete the two `vaultbell-*.txt` files.

**Removing the plugin.** Uninstall it and delete the handover folder. Your notes are not affected.

## Development

```
npm install
npm test
npm run build
```

`npm run build` type-checks the sources and writes `main.js`.

- `src/core.ts`: file format and note handling, no Obsidian dependency
- `src/shared-folder.ts`: all undocumented file access
- [docs/handover-format.md](docs/handover-format.md): the format, if you want to use the handover from another app

Issues and small pull requests are welcome. Please add a test for changes to `core.ts`.

## License

[GPL-3.0](LICENSE)
