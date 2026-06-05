import { App, Plugin, PluginSettingTab, Setting } from "obsidian";

export interface WikiInboxSettings {
  serverUrl: string;
  apiKey: string;
  defaultFolder: string;
}

export const DEFAULT_SETTINGS: WikiInboxSettings = {
  serverUrl: "",
  apiKey: "",
  defaultFolder: "raw/phone-inbox",
};

export class WikiInboxSettingsTab extends PluginSettingTab {
  constructor(app: App, private plugin: Plugin & { settings: WikiInboxSettings; saveSettings(): Promise<void> }) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Wiki Inbox" });

    new Setting(containerEl)
      .setName("Server URL")
      .setDesc("Your deployed wiki-inbox-mcp Vercel URL (e.g. https://wiki-inbox-mcp.vercel.app)")
      .addText((text) =>
        text
          .setPlaceholder("https://wiki-inbox-mcp.vercel.app")
          .setValue(this.plugin.settings.serverUrl)
          .onChange(async (value) => {
            this.plugin.settings.serverUrl = value.trim().replace(/\/$/, "");
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("API key")
      .setDesc("The MCP_API_KEY you set on the server.")
      .addText((text) => {
        text
          .setPlaceholder("sk-wiki-...")
          .setValue(this.plugin.settings.apiKey)
          .onChange(async (value) => {
            this.plugin.settings.apiKey = value.trim();
            await this.plugin.saveSettings();
          });
        text.inputEl.type = "password";
      });

    new Setting(containerEl)
      .setName("Default destination folder")
      .setDesc("Vault-relative folder where items land unless you change it in the sync modal.")
      .addText((text) =>
        text
          .setPlaceholder("raw/phone-inbox")
          .setValue(this.plugin.settings.defaultFolder)
          .onChange(async (value) => {
            this.plugin.settings.defaultFolder = value.trim().replace(/^\/|\/$/g, "");
            await this.plugin.saveSettings();
          })
      );
  }
}
