export interface InboxFile {
  filename: string;
  content: string;
  savedAt: string;
}

export class ApiClient {
  constructor(private serverUrl: string, private apiKey: string) {}

  private get headers(): HeadersInit {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
    };
  }

  async listInbox(): Promise<InboxFile[]> {
    const res = await fetch(`${this.serverUrl}/api/inbox`, {
      headers: this.headers,
    });
    if (!res.ok) throw new Error(`Inbox fetch failed: ${res.status} ${res.statusText}`);
    const data = await res.json();
    return data.files as InboxFile[];
  }

  async markSynced(filename: string): Promise<void> {
    const url = `${this.serverUrl}/api/inbox?filename=${encodeURIComponent(filename)}`;
    const res = await fetch(url, { method: "DELETE", headers: this.headers });
    if (!res.ok) throw new Error(`Delete failed: ${res.status} ${res.statusText}`);
  }
}
