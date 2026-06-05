import { Notice, Plugin } from "obsidian";
import { WikiInboxSettings, WikiInboxSettingsTab, DEFAULT_SETTINGS } from "./settings";
import { ApiClient } from "./api-client";
import { InboxModal } from "./inbox-modal";

export default class WikiInboxPlugin extends Plugin {
  settings!: WikiInboxSettings;
  private ribbonEl: HTMLElement | null = null;
  private pendingCount = 0;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.ribbonEl = this.addRibbonIcon("inbox", "Wiki Inbox", () => {
      this.openInbox();
    });

    this.addCommand({
      id: "open-inbox",
      name: "Open inbox",
      callback: () => this.openInbox(),
    });

    this.addCommand({
      id: "refresh-badge",
      name: "Refresh inbox badge",
      callback: () => this.refreshBadge(),
    });

    this.addSettingTab(new WikiInboxSettingsTab(this.app, this));

    // Check badge count after vault is ready
    this.app.workspace.onLayoutReady(() => {
      this.refreshBadge();
    });
  }

  private getClient(): ApiClient | null {
    const { serverUrl, apiKey } = this.settings;
    if (!serverUrl || !apiKey) {
      new Notice("Wiki Inbox: configure Server URL and API Key in settings first.");
      return null;
    }
    return new ApiClient(serverUrl, apiKey);
  }

  private async openInbox(): Promise<void> {
    const client = this.getClient();
    if (!client) return;
    new InboxModal(this.app, client, this.settings.defaultFolder).open();
    // Reset badge after opening
    this.updateBadge(0);
  }

  async refreshBadge(): Promise<void> {
    const client = this.getClient();
    if (!client) return;
    try {
      const files = await client.listInbox();
      this.updateBadge(files.length);
    } catch {
      // Silently ignore on background refresh
    }
  }

  private updateBadge(count: number): void {
    this.pendingCount = count;
    if (!this.ribbonEl) return;
    const existing = this.ribbonEl.querySelector(".wiki-inbox-badge");
    if (count > 0) {
      if (existing) {
        existing.textContent = String(count);
      } else {
        const badge = this.ribbonEl.createEl("span", {
          text: String(count),
          cls: "wiki-inbox-badge",
        });
        this.ribbonEl.appendChild(badge);
      }
      this.ribbonEl.setAttribute("aria-label", `Wiki Inbox (${count} pending)`);
    } else {
      existing?.remove();
      this.ribbonEl.setAttribute("aria-label", "Wiki Inbox");
    }
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}
