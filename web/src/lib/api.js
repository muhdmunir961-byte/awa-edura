// Backend API (Express + Turso libSQL, deployed on Coolify).
// Every call has a timeout, a typed error and an optional auth token.

export const API_BASE = (import.meta.env.VITE_API_BASE || "https://sdncb09-api.awatech.my.id").replace(/\/+$/, "");
const TOKEN_KEY = "edura_token";

export class ApiError extends Error {
  constructor(message, { status = 0, payload = null, url = "" } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
    this.url = url;
  }
  get isOffline() {
    return this.status === 0;
  }
  get isAuth() {
    return this.status === 401 || this.status === 403;
  }
}

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY) || "";
    } catch {
      return "";
    }
  },
  set: (token) => {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {}
  },
};

async function req(path, { timeout = 12000, auth = false, body, headers, ...rest } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const token = auth ? tokenStore.get() : "";
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...rest,
    });
    const text = await res.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    if (!res.ok) {
      throw new ApiError(payload?.error || `Permintaan gagal (${res.status})`, {
        status: res.status,
        payload,
        url: path,
      });
    }
    return payload;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const timedOut = err?.name === "AbortError";
    throw new ApiError(timedOut ? "Server tidak menjawab (timeout)" : "Tidak dapat menghubungi server", { url: path });
  } finally {
    clearTimeout(timer);
  }
}

/** Resolves to { ok, data, error } instead of throwing — for non-blocking UI. */
export async function settle(promise) {
  try {
    return { ok: true, data: await promise, error: null };
  } catch (error) {
    return { ok: false, data: null, error };
  }
}

export const api = {
  health: () => req("/health", { timeout: 6000 }),
  status: () => req("/api/system/status", { timeout: 6000 }),
  roles: () => req("/api/auth/roles"),
  login: (body) => req("/api/auth/login", { method: "POST", body, timeout: 10000 }),
  me: () => req("/api/auth/me", { auth: true }),
  bundle: () => req("/api/state/bundle", { timeout: 12000 }),
  state: (table) => req(`/api/state/${table}`),
  push: (table, row) => req(`/api/state/${table}`, { method: "POST", body: row }),
  remove: (table, id) => req(`/api/state/${table}/${encodeURIComponent(id)}`, { method: "DELETE" }),
  scan: (qrCode, timeMins, mode) =>
    req("/api/attendance/scan", { method: "POST", body: { qrCode, timeMins, mode }, timeout: 9000 }),
  history: (days = 7) => req(`/api/attendance/history?days=${days}`),
  setMaintenance: (enabled) => req("/api/system/maintenance", { method: "POST", body: { enabled }, auth: true }),
  saveSettings: (body) => req("/api/system/settings", { method: "POST", body, auth: true }),
  fetchUrl: (url) => req(`/api/fetch?url=${encodeURIComponent(url)}`, { timeout: 15000 }),
  agents: () => req("/api/ai/agents"),
  aiTest: (agentId, agent) => req("/api/ai/test", { method: "POST", body: { agentId, agent }, timeout: 20000 }),
  aiChat: (payload) => req("/api/ai/chat", { method: "POST", body: payload, timeout: 32000 }),
  aiLog: (row) => req("/api/ai/log", { method: "POST", body: row }),
  telegramConnect: (token) => req("/api/telegram/connect", { method: "POST", body: { token }, timeout: 12000 }),
  telegramStatus: () => req("/api/telegram/status", { timeout: 8000 }),
  telegramSend: (chatId, text) => req("/api/telegram/send", { method: "POST", body: { chatId, text } }),
};

/** Direct browser → provider call, used when the server has no key configured. */
export async function directChat({ baseUrl, model, token, protocol = "openai", messages, temperature = 0.3, timeout = 30000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const root = (baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  try {
    if (protocol === "anthropic") {
      const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
      const rest = messages.filter((m) => m.role !== "system");
      const res = await fetch(`${root}/messages`, {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json", "x-api-key": token, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model,
          max_tokens: 900,
          temperature,
          system,
          messages: rest.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new ApiError(data?.error?.message || `Provider ${res.status}`, { status: res.status });
      return { text: (data.content || []).map((c) => c.text || "").join("").trim(), usage: data.usage || null };
    }
    const res = await fetch(`${root}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ model, temperature, messages, max_tokens: 900 }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data?.error?.message || `Provider ${res.status}`, { status: res.status });
    return { text: data.choices?.[0]?.message?.content?.trim() || "", usage: data.usage || null };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(err?.name === "AbortError" ? "Provider timeout" : "Gagal menghubungi provider (CORS/token?)", {});
  } finally {
    clearTimeout(timer);
  }
}
