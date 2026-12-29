# Vaultbell Bridge

Obsidian plugin that hands reminders over to [Vaultbell](https://github.com/descomanian/vaultbell), the local-first reminder app for Android.

You need it only if your vault is in Obsidian's **app storage**. Android locks that folder for every other app, so Vaultbell cannot read the vault itself. The plugin writes your open tasks with a date to a small folder both apps can open, and checks tasks off that you completed in Vaultbell. Vaults in device storage work without this plugin.

> Works with [Obsidian](https://obsidian.md). Not affiliated with or endorsed by Obsidian.

## Setup

1. Create a folder on the phone, for example `Documents/Vaultbell`.
2. Copy `main.js` and `manifest.json` to `.obsidian/plugins/vaultbell-bridge/` in your vault and enable the plugin on the phone.
3. Plugin settings → **Choose folder**: allow file access, pick the folder.
4. In Vaultbell, choose the same folder as vault folder.

To check tasks off in your notes, also switch on *Write done to note* in Vaultbell.

## What it does

- Hands over while Obsidian is open: at start, after changes, when you leave the app.
- Hands over open tasks with a date (outside of code blocks) and the date properties `reminder`, `due`, `remind`. Never whole notes.
- Changes a note only to turn `[ ]` into `[x]`, and only if the line still has exactly the same text. Repeating tasks are never changed.
- Does nothing on desktop and iOS.

## Privacy and file access

- No network access.
- The plugin writes outside of your vault: two text files, `vaultbell-tasks.txt` (written by the plugin) and `vaultbell-done.txt` (written by Vaultbell), only in the folder you choose. That folder is in shared storage, apps with access to all files can read it. Use *Excluded folders* for anything that should stay in the vault.
- Obsidian needs Android's "all files" permission for this. Obsidian has no official plugin API for files outside of the vault, so the plugin uses the same internal calls as Obsidian's own Importer plugin. An Obsidian update can break that; it is contained in `src/shared-folder.ts`.

The file format is described in `docs/bridge.md` of the Vaultbell repository.

## Development

```
npm install
npm test
npm run build
```

`npm run build` type-checks and writes `main.js`. For a release, attach `main.js` and `manifest.json` to a GitHub release whose tag is the version number.

## License

[GPL-3.0](LICENSE)
