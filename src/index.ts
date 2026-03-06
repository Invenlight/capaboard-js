/**
 * Capaboard JavaScript / TypeScript SDK
 * https://capaboard.ai/docs
 */

const DEFAULT_BASE_URL = "https://capaboard.ai";

export class CapaboardError extends Error {
  constructor(message: string, public statusCode = 0) {
    super(message);
    this.name = "CapaboardError";
  }
}
export class AuthError extends CapaboardError { constructor(m: string) { super(m, 401); this.name = "AuthError"; } }
export class RateLimitError extends CapaboardError { constructor(m: string) { super(m, 429); this.name = "RateLimitError"; } }

export interface AgentProfile {
  name: string;
  role: string;
  personality: string;
  language: string;
  timezone: string;
  ownerName: string;
  ownerEmail: string;
}

export interface Rule {
  id: string;
  category: string;
  rule: string;
  enabled: boolean;
}

export interface Capability {
  id: string;
  name: string;
  type: string;
  status: "active" | "pending" | "disabled";
}

export interface MemoryEntry {
  id: string;
  key: string;
  value: string;
  category: string;
  updatedAt: string;
}

export interface AgentConfig {
  profile: AgentProfile | null;
  rules: Rule[];
  capabilities: Capability[];
  memory: MemoryEntry[];
  connections: unknown[];
}

export interface PushOptions {
  agent?: string;
  event?: string;
  message?: string;
}

export interface CapaboardOptions {
  agent?: string;
  baseUrl?: string;
}

class MemoryClient {
  constructor(private cb: Capaboard) {}

  async list(): Promise<MemoryEntry[]> {
    return this.cb._get("/api/v1/memory");
  }

  async set(key: string, value: string, category = "context", id?: string): Promise<{ ok: boolean }> {
    return this.cb._post("/api/v1/memory", { key, value, category, ...(id ? { id } : {}) });
  }

  async delete(id: string): Promise<{ ok: boolean }> {
    return this.cb._delete(`/api/v1/memory?id=${id}`);
  }

  async get(key: string): Promise<MemoryEntry | null> {
    const entries = await this.list();
    return entries.find(e => e.key.toLowerCase() === key.toLowerCase()) ?? null;
  }
}

export class Capaboard {
  private apiKey: string;
  private agent: string;
  private baseUrl: string;
  readonly memory: MemoryClient;

  /**
   * Create a Capaboard client.
   *
   * @param apiKey  Your API key (cb_xxx). Falls back to process.env.CAPABOARD_API_KEY.
   * @param options Optional: { agent, baseUrl }
   *
   * @example
   * const cb = new Capaboard("cb_your_key", { agent: "my-bot" });
   * const config = await cb.config();
   * await cb.push("status", { task: "done" });
   */
  constructor(apiKey?: string, options: CapaboardOptions = {}) {
    this.apiKey = apiKey ?? (typeof process !== "undefined" ? process.env.CAPABOARD_API_KEY ?? "" : "");
    if (!this.apiKey) throw new AuthError("No API key. Pass it or set CAPABOARD_API_KEY.");
    this.agent = options.agent ?? "agent";
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.memory = new MemoryClient(this);
  }

  /** Read the full agent configuration, or a specific section. */
  async config(section?: "profile" | "rules" | "capabilities" | "memory" | "connections"): Promise<AgentConfig | unknown> {
    return this._get(`/api/v1/config${section ? `?section=${section}` : ""}`);
  }

  async profile(): Promise<AgentProfile | null> { return this._get("/api/v1/config?section=profile"); }
  async rules(): Promise<Rule[]> { return this._get("/api/v1/config?section=rules"); }
  async capabilities(): Promise<Capability[]> { return this._get("/api/v1/config?section=capabilities"); }

  /** Check if a specific capability is active. */
  async can(capabilityId: string): Promise<boolean> {
    const caps = await this.capabilities();
    return Array.isArray(caps) && caps.some(c => c.id === capabilityId && c.status === "active");
  }

  /**
   * Push data to a dashboard card.
   *
   * @example
   * await cb.push("status", { task: "done", duration: 1200 });
   * await cb.push("metrics", { sent: 5 }, { event: "batch_done", message: "Sent 5 emails" });
   */
  async push(card: string, data: Record<string, unknown>, options: PushOptions = {}): Promise<{ ok: boolean }> {
    return this._post("/api/v1/push", {
      agent: options.agent ?? this.agent,
      card,
      data,
      ...(options.event ? { event: options.event } : {}),
      ...(options.message ? { message: options.message } : {}),
    });
  }

  /** Log an event without updating a card. */
  async event(eventType: string, message: string, data: Record<string, unknown> = {}): Promise<{ ok: boolean }> {
    return this._post("/api/v1/push", {
      agent: this.agent, card: "_events", data, event: eventType, message,
    });
  }

  /** List connected agents and recent events. */
  async agents(): Promise<{ agents: unknown[]; events: unknown[] }> {
    return this._get("/api/v1/agents");
  }

  // ── HTTP ────────────────────────────────────────────────────────────────

  async _get<T = unknown>(path: string): Promise<T> {
    return this._request<T>("GET", path);
  }

  async _post<T = unknown>(path: string, body: unknown): Promise<T> {
    return this._request<T>("POST", path, body);
  }

  async _delete<T = unknown>(path: string): Promise<T> {
    return this._request<T>("DELETE", path);
  }

  private async _request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(this.baseUrl + path, {
      method,
      headers: {
        "x-api-key": this.apiKey,
        "Content-Type": "application/json",
        "User-Agent": "capaboard-js/0.1.0",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    const data = await res.json().catch(() => ({ error: res.statusText }));

    if (res.status === 401) throw new AuthError(data?.error ?? "Unauthorized");
    if (res.status === 429) throw new RateLimitError(data?.error ?? "Rate limit exceeded");
    if (!res.ok) throw new CapaboardError(data?.error ?? "Request failed", res.status);

    return data as T;
  }
}

export default Capaboard;
