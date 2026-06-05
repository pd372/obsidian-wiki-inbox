import { App, Modal, Notice, TFolder, normalizePath } from "obsidian";
import { ApiClient, InboxFile } from "./api-client";

interface PendingItem {
  file: InboxFile;
  destFolder: string;
  accepted: boolean;
}

export class InboxModal extends Modal {
  private items: PendingItem[] = [];
  private client: ApiClient;
  private defaultFolder: string;

  constructor(app: App, client: ApiClient, defaultFolder: string) {
    super(app);
    this.client = client;
    this.defaultFolder = defaultFolder;
  }

  async onOpen(): Promise<void> {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "Wiki Inbox" });
    contentEl.createEl("p", { text: "Loading…", cls: "wiki-inbox-loading" });

    let files: InboxFile[];
    try {
      files = await this.client.listInbox();
    } catch (err) {
      contentEl.empty();
      contentEl.createEl("h2", { text: "Wiki Inbox" });
      contentEl.createEl("p", {
        text: `Failed to fetch inbox: ${err instanceof Error ? err.message : String(err)}`,
        cls: "wiki-inbox-error",
      });
      return;
    }

    contentEl.empty();
    contentEl.createEl("h2", { text: "Wiki Inbox" });

    if (files.length === 0) {
      contentEl.createEl("p", { text: "No pending items in the inbox." });
      return;
    }

    this.items = files.map((f) => ({ file: f, destFolder: this.defaultFolder, accepted: false }));

    this.renderItems(contentEl);
  }

  private getFolderOptions(): string[] {
    const folders: string[] = [];
    this.app.vault.getAllLoadedFiles().forEach((f) => {
      if (f instanceof TFolder && f.path !== "/") {
        folders.push(f.path);
      }
    });
    folders.sort();
    return [this.defaultFolder, ...folders.filter((f) => f !== this.defaultFolder)];
  }

  private renderItems(containerEl: HTMLElement): void {
    const folderOptions = this.getFolderOptions();

    // Accept All button
    const topBar = containerEl.createDiv({ cls: "wiki-inbox-topbar" });
    const acceptAllBtn = topBar.createEl("button", { text: "Accept All", cls: "mod-cta" });
    acceptAllBtn.addEventListener("click", () => this.acceptAll());

    const list = containerEl.createDiv({ cls: "wiki-inbox-list" });

    this.items.forEach((item, idx) => {
      const card = list.createDiv({ cls: "wiki-inbox-card" });

      // Header row
      const header = card.createDiv({ cls: "wiki-inbox-card-header" });
      header.createEl("strong", { text: item.file.filename });
      header.createEl("span", {
        text: new Date(item.file.savedAt).toLocaleDateString(),
        cls: "wiki-inbox-date",
      });

      // Content preview (first 5 non-frontmatter lines)
      const preview = this.extractPreview(item.file.content);
      card.createEl("pre", { text: preview, cls: "wiki-inbox-preview" });

      // Destination folder selector
      const folderRow = card.createDiv({ cls: "wiki-inbox-folder-row" });
      folderRow.createEl("label", { text: "Save to: " });
      const select = folderRow.createEl("select");
      folderOptions.forEach((opt) => {
        const option = select.createEl("option", { text: opt, value: opt });
        if (opt === item.destFolder) option.selected = true;
      });
      // Allow typing a custom path
      const customInput = folderRow.createEl("input", {
        type: "text",
        placeholder: "or type a custom path…",
        cls: "wiki-inbox-custom-folder",
      });
      select.addEventListener("change", () => {
        item.destFolder = select.value;
        customInput.value = "";
      });
      customInput.addEventListener("input", () => {
        if (customInput.value.trim()) item.destFolder = customInput.value.trim();
      });

      // Accept button
      const acceptBtn = card.createEl("button", { text: "Accept", cls: "mod-cta wiki-inbox-accept-btn" });
      acceptBtn.addEventListener("click", async () => {
        acceptBtn.disabled = true;
        acceptBtn.textContent = "Saving…";
        await this.acceptItem(idx);
        card.addClass("wiki-inbox-done");
        acceptBtn.textContent = "Saved";
      });
    });
  }

  private extractPreview(content: string): string {
    const lines = content.split("\n");
    // Skip frontmatter block (--- ... ---)
    let start = 0;
    if (lines[0]?.trim() === "---") {
      const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
      start = end > 0 ? end + 1 : 0;
    }
    return lines
      .slice(start)
      .filter((l) => l.trim())
      .slice(0, 5)
      .join("\n");
  }

  private async acceptItem(idx: number): Promise<void> {
    const item = this.items[idx];
    const destPath = normalizePath(`${item.destFolder}/${item.file.filename}`);

    // Ensure folder exists
    const folder = this.app.vault.getAbstractFileByPath(item.destFolder);
    if (!folder) {
      await this.app.vault.createFolder(item.destFolder);
    }

    // Write the file
    const existing = this.app.vault.getAbstractFileByPath(destPath);
    if (existing) {
      new Notice(`File already exists: ${destPath}`);
    } else {
      await this.app.vault.create(destPath, item.file.content);
    }

    // Mark synced on the server
    try {
      await this.client.markSynced(item.file.filename);
    } catch {
      new Notice(`Saved locally but failed to mark ${item.file.filename} as synced on server.`);
    }

    item.accepted = true;
    new Notice(`Saved: ${destPath}`);
  }

  private async acceptAll(): Promise<void> {
    for (let i = 0; i < this.items.length; i++) {
      if (!this.items[i].accepted) {
        await this.acceptItem(i);
      }
    }
    this.close();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
