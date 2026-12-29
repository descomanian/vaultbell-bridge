import { getLanguage } from "obsidian";

const en = {
  androidOnly: "The handover runs in Obsidian for Android only. Settings on this page except the folder are synced with the plugin settings.",
  folder: "Handover folder",
  folderDesc: "A folder in shared storage, for example Documents/Vaultbell. Choose the same folder in Vaultbell.",
  folderNone: "Not chosen yet",
  choose: "Choose folder",
  state: "Hand over now",
  stateNever: "Nothing handed over yet",
  stateOk: "Last handover: {time}, notes with reminders: {count}",
  stateError: "Handover failed: {error}",
  run: "Hand over",
  exclude: "Excluded folders",
  excludeDesc: "One folder per line, relative to the vault. Tasks from these folders never leave the vault.",
  properties: "Property names",
  propertiesDesc: "Date properties to hand over, separated by commas. Use the same names as in Vaultbell.",
  privacy: "Privacy",
  privacyDesc:
    "Open tasks with a date and date properties are written to the handover folder as plain text. Apps with access to all files can read them there. Whole notes are never handed over.",
  command: "Hand over reminders now",
  noticeDone: "Vaultbell: tasks checked off: {count}",
  noticeSaved: "Vaultbell: handover complete",
  noticeNoFolder: "Vaultbell Bridge: choose a handover folder in the settings first.",
  errUnavailable: "File access is not available in this version of Obsidian.",
  errRoot: "Please choose a folder, not the whole storage.",
  errLocked: "Android locks this folder for other apps. Please choose one like Documents/Vaultbell.",
  errOtherVault: "This folder is already used by the vault “{vault}”. Please choose a separate folder.",
};

const de: typeof en = {
  androidOnly: "Die Übergabe läuft nur in Obsidian für Android. Alle Einstellungen hier außer dem Ordner werden mit den Plugin-Einstellungen synchronisiert.",
  folder: "Übergabeordner",
  folderDesc: "Ein Ordner im gemeinsamen Speicher, zum Beispiel Documents/Vaultbell. Wähle in Vaultbell denselben Ordner.",
  folderNone: "Noch nicht gewählt",
  choose: "Ordner wählen",
  state: "Jetzt übergeben",
  stateNever: "Noch nichts übergeben",
  stateOk: "Letzte Übergabe: {time}, Notizen mit Erinnerungen: {count}",
  stateError: "Übergabe fehlgeschlagen: {error}",
  run: "Übergeben",
  exclude: "Ausgeschlossene Ordner",
  excludeDesc: "Ein Ordner pro Zeile, relativ zum Vault. Aufgaben aus diesen Ordnern verlassen den Vault nie.",
  properties: "Property-Namen",
  propertiesDesc: "Datums-Properties, die übergeben werden, mit Komma getrennt. Nimm dieselben Namen wie in Vaultbell.",
  privacy: "Datenschutz",
  privacyDesc:
    "Offene Aufgaben mit Datum und Datums-Properties werden als Klartext in den Übergabeordner geschrieben. Apps mit Zugriff auf alle Dateien können sie dort lesen. Ganze Notizen werden nie übergeben.",
  command: "Erinnerungen jetzt übergeben",
  noticeDone: "Vaultbell: abgehakte Aufgaben: {count}",
  noticeSaved: "Vaultbell: Übergabe fertig",
  noticeNoFolder: "Vaultbell Bridge: Wähle zuerst in den Einstellungen einen Übergabeordner.",
  errUnavailable: "Dateizugriff ist in dieser Obsidian-Version nicht verfügbar.",
  errRoot: "Bitte wähle einen Ordner, nicht den ganzen Speicher.",
  errLocked: "Diesen Ordner sperrt Android für andere Apps. Nimm zum Beispiel Documents/Vaultbell.",
  errOtherVault: "Diesen Ordner nutzt schon der Vault „{vault}“. Bitte wähle einen eigenen Ordner.",
};

export function t(key: keyof typeof en, values: Record<string, string | number> = {}): string {
  const text = (getLanguage().startsWith("de") ? de : en)[key];
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""));
}
