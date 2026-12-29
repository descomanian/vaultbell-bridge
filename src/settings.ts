import { type App, debounce, PluginSettingTab, Setting } from "obsidian";
import { t } from "./i18n";
import type VaultbellBridge from "./main";
import { isSupported } from "./shared-folder";

const TYPING_DELAY = 800;

export class BridgeSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: VaultbellBridge,
  ) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl, plugin } = this;
    containerEl.empty();
    if (isSupported()) this.displayHandover();
    else new Setting(containerEl).setDesc(t("androidOnly"));

    const saveExcluded = debounce((text: string) => void plugin.updateSettings({ excludeFolders: split(text, "\n") }), TYPING_DELAY, true);
    new Setting(containerEl)
      .setName(t("exclude"))
      .setDesc(t("excludeDesc"))
      .addTextArea((area) => area.setValue(plugin.settings.excludeFolders.join("\n")).onChange(saveExcluded));

    const saveNames = debounce((text: string) => void plugin.updateSettings({ propertyNames: split(text, ",") }), TYPING_DELAY, true);
    new Setting(containerEl)
      .setName(t("properties"))
      .setDesc(t("propertiesDesc"))
      .addText((input) => input.setValue(plugin.settings.propertyNames.join(", ")).onChange(saveNames));

    new Setting(containerEl).setName(t("privacy")).setDesc(t("privacyDesc"));
  }

  private displayHandover(): void {
    const { containerEl, plugin } = this;
    new Setting(containerEl)
      .setName(t("folder"))
      .setDesc(t("folderDesc"))
      .addButton((button) =>
        button
          .setButtonText(t("choose"))
          .setCta()
          .onClick(async () => {
            await plugin.pickFolder();
            this.display();
          }),
      )
      .descEl.createDiv({ text: plugin.device.folder ?? t("folderNone") });

    new Setting(containerEl)
      .setName(t("state"))
      .setDesc(this.stateText())
      .addButton((button) =>
        button
          .setButtonText(t("run"))
          .setDisabled(plugin.device.folder === null)
          .onClick(async () => {
            await plugin.syncNow();
            this.display();
          }),
      );
  }

  private stateText(): string {
    const { lastError, device, noteCount } = this.plugin;
    if (lastError !== null) return t("stateError", { error: lastError });
    if (device.lastExport === 0) return t("stateNever");
    return t("stateOk", { time: new Date(device.lastExport).toLocaleString(), count: noteCount });
  }
}

function split(text: string, separator: string): string[] {
  return text
    .split(separator)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}
