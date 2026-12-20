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

const CSRF_KEY = "edura_csrf";
export const csrfStore = {
  get: () => {
    try {
      return localStorage.getItem(CSRF_KEY) || "";
    } catch {
      return "";
    }
  },
  set: (value) => {
    try {
      if (value) localStorage.setItem(CSRF_KEY, value);
      else localStorage.removeItem(CSRF_KEY);
    } catch {}
  },
};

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

function readCookie(name) {
  try {
    const raw = document.cookie || "";
    for (const part of raw.split(";")) {
      const idx = part.indexOf("=");
      if (idx < 0) continue;
      if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
    }
  } catch {}
  return "";
}

/** HttpOnly session cookie + double-submit CSRF header; Bearer kept as fallback. */
async function req(path, { timeout = 12000, auth = false, body, headers, cacheTag = "", ...rest } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const token = auth ? tokenStore.get() : "";
  const csrf = readCookie("edura_csrf") || csrfStore.get();
  const method = (rest.method || "GET").toUpperCase();
  try {
    const etagKey = cacheTag ? `edura_etag_${cacheTag}` : "";
    let ifNoneMatch = "";
    if (etagKey) {
      try { ifNoneMatch = localStorage.getItem(etagKey) || ""; } catch {}
    }
    const res = await fetch(`${API_BASE}${path}`, {
      signal: controller.signal,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(csrf && !["GET", "HEAD"].includes(method) ? { "x-edura-csrf": csrf } : {}),
        ...(ifNoneMatch ? { "If-None-Match": ifNoneMatch } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...rest,
    });
    if (res.status === 304 && etagKey) {
      let cached = null;
      try { cached = JSON.parse(localStorage.getItem(`edura_etag_body_${cacheTag}`) || "null"); } catch {}
      if (cached) return cached;
    }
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
    if (etagKey && payload !== null) {
      const etag = res.headers.get("etag");
      if (etag) {
        try {
          localStorage.setItem(etagKey, etag);
          localStorage.setItem(`edura_etag_body_${cacheTag}`, JSON.stringify(payload));
        } catch {}
      }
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
  session: (role) => req("/api/auth/session", { method: "POST", body: { role }, timeout: 10000 }),
  me: () => req("/api/auth/me", { auth: true }),
  logout: () => req("/api/auth/logout", { method: "POST", auth: true }),
  bundle: () => req("/api/state/bundle", { auth: true, timeout: 12000, cacheTag: "bundle" }),
  studentExport: (id) => req(`/api/students/${encodeURIComponent(id)}/export`, { auth: true, timeout: 15000 }),
  pushPublicKey: () => req("/api/push/public-key", { timeout: 8000 }),
  pushStatus: () => req("/api/push/status", { auth: true, timeout: 8000 }),
  pushSubscribe: (subscription) => req("/api/push/subscribe", { method: "POST", body: { subscription }, auth: true, timeout: 10000 }),
  pushUnsubscribe: (endpoint) => req("/api/push/unsubscribe", { method: "POST", body: { endpoint }, auth: true, timeout: 10000 }),
  pushTest: () => req("/api/push/test", { method: "POST", body: {}, auth: true, timeout: 15000 }),
  supportTicket: (subject, message) => req("/api/support/ticket", { method: "POST", body: { subject, message }, auth: true, timeout: 25000 }),
  state: (table) => req(`/api/state/${table}`, { auth: true }),
  push: (table, row) => req(`/api/state/${table}`, { method: "POST", body: row, auth: true }),
  remove: (table, id) => req(`/api/state/${table}/${encodeURIComponent(id)}`, { method: "DELETE", auth: true }),
  scan: (qrCode, timeMins, mode) =>
    req("/api/attendance/scan", { method: "POST", body: { qrCode, timeMins, mode }, timeout: 9000 }),
  history: (days = 7) => req(`/api/attendance/history?days=${days}`),
  setMaintenance: (enabled) => req("/api/system/maintenance", { method: "POST", body: { enabled }, auth: true }),
  setSystemNotice: (notice) => req("/api/system/notice", { method: "POST", body: notice, auth: true, timeout: 12000 }),
  saveSettings: (body) => req("/api/system/settings", { method: "POST", body, auth: true }),
  telegramChatId: (chatId) => req("/api/system/settings", { method: "POST", body: { telegramChatId: chatId }, auth: true }),
  fetchUrl: (url) => req(`/api/fetch?url=${encodeURIComponent(url)}`, { timeout: 15000 }),
  gallery: () => req("/api/gallery", { timeout: 8000 }),
  agents: () => req("/api/ai/agents"),
  aiConfig: () => req("/api/ai/config", { auth: true }),
  saveAiConfig: (body) => req("/api/ai/config", { method: "POST", body, auth: true, timeout: 15000 }),
  aiTest: (agentId, agent) => req("/api/ai/test", { method: "POST", body: { agentId, agent }, timeout: 24000 }),
  aiModels: (agentId, agent) => req("/api/ai/models", { method: "POST", body: { agentId, agent }, timeout: 18000 }),
  aiChat: (payload) => req("/api/ai/chat", { method: "POST", body: payload, timeout: 32000 }),
  aiLog: (row) => req("/api/ai/log", { method: "POST", body: row }),
  telegramConnect: (token) => req("/api/telegram/connect", { method: "POST", body: { token }, timeout: 12000 }),
  telegramStatus: () => req("/api/telegram/status", { timeout: 8000 }),
  telegramSend: (chatId, text) => req("/api/telegram/send", { method: "POST", body: { chatId, text }, auth: true }),
  clearData: (groups, confirm) => req("/api/system/clear-data", { method: "POST", body: { groups, confirm }, auth: true, timeout: 20000 }),
  backups: () => req("/api/system/backups", { auth: true, timeout: 10000 }),
  createBackup: (note = "") => req("/api/system/backups", { method: "POST", body: { note }, auth: true, timeout: 30000 }),
  backupDetail: (id) => req(`/api/system/backups/${id}`, { auth: true, timeout: 20000 }),
  restoreBackup: (id, confirm) => req(`/api/system/backups/${id}/restore`, { method: "POST", body: { confirm }, auth: true, timeout: 60000 }),
  telegramOutbox: (limit = 12) => req(`/api/telegram/outbox?limit=${limit}`, { auth: true, timeout: 8000 }),
  telegramWebhook: (dataChatId) => req("/api/telegram/webhook", { method: "POST", body: { dataChatId }, auth: true, timeout: 15000 }),
  telegramPoll: () => req("/api/telegram/poll", { method: "POST", body: {}, auth: true, timeout: 15000 }),
  telegramLinkCode: () => req("/api/telegram/link-code", { method: "POST", body: {}, auth: true, timeout: 12000 }),
  telegramLinkStatus: () => req("/api/telegram/link-status", { auth: true, timeout: 8000 }),
  telegramUnlink: () => req("/api/telegram/unlink", { method: "POST", body: {}, auth: true }),
  telegramSetChannel: (channel) => req("/api/telegram/channel", { method: "POST", body: { channel }, auth: true }),
  accounts: () => req("/api/accounts", { auth: true }),
  importStudents: (text, createAccounts = true) => req("/api/students/import", { method: "POST", body: { text, createAccounts }, auth: true, timeout: 30000 }),
  createAccount: (body) => req("/api/accounts", { method: "POST", body, auth: true }),
  resetAccount: (id) => req(`/api/accounts/${encodeURIComponent(id)}/reset`, { method: "POST", body: {}, auth: true }),
  deleteAccount: (id) => req(`/api/accounts/${encodeURIComponent(id)}`, { method: "DELETE", auth: true }),
  provisionParents: () => req("/api/accounts/provision-parents", { method: "POST", body: {}, auth: true, timeout: 20000 }),
};

/** Direct browser → provider model list (used when the backend is unreachable). */
export async function directModels({ baseUrl, token, timeout = 15000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const root = (baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  try {
    const res = await fetch(`${root}/models`, {
      signal: controller.signal,
      headers: { accept: "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(data?.error?.message || `Provider menjawab HTTP ${res.status}`, { status: res.status });
    }
    const rows = Array.isArray(data.data) ? data.data : Array.isArray(data.models) ? data.models : [];
    const models = rows
      .map((m) => (typeof m === "string" ? { id: m } : { id: m.id || m.name || "", ownedBy: m.owned_by || m.ownedBy || "", contextLength: m.context_length || m.contextLength || null }))
      .filter((m) => m.id);
    return { models, count: models.length, detail: `${models.length} model tersedia` };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const timedOut = err?.name === "AbortError";
    throw new ApiError(timedOut ? "Provider tidak menjawab (timeout)" : "Tidak dapat menghubungi provider (CORS/jaringan)", { url: `${root}/models` });
  } finally {
    clearTimeout(timer);
  }
}

/** Direct browser → provider call (OpenAI-compatible /chat/completions only). */
export async function directChat({ baseUrl, model, token, messages, temperature = 0.3, timeout = 30000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const root = (baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  try {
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

/** Streams an OpenAI-compatible answer through the backend (SSE).
 *  onDelta(deltaText) is called for each chunk; resolves with the full text. */
export async function chatStream({ payload, onDelta, onMeta, timeout = 40000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const csrf = readCookie("edura_csrf") || csrfStore.get();
    const bearer = tokenStore.get();
    const res = await fetch(`${API_BASE}/api/ai/chat/stream`, {
      method: "POST",
      signal: controller.signal,
      credentials: "include",
      headers: {
        "content-type": "application/json",
        accept: "text/event-stream",
        ...(csrf ? { "x-edura-csrf": csrf } : {}),
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => "");
      throw new ApiError(text.slice(0, 200) || `Stream gagal (${res.status})`, { status: res.status });
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let full = "";
    let meta = null;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        let payloadLine = trimmed.slice(5).trim();
        if (!payloadLine) continue;
        let obj;
        try {
          obj = JSON.parse(payloadLine);
        } catch {
          continue;
        }
        if (obj.error) throw new ApiError(obj.error, { status: 502 });
        if (obj.meta) {
          meta = { ...(meta || {}), ...obj.meta };
          onMeta?.(obj.meta);
        }
        if (obj.delta) {
          full += obj.delta;
          onDelta?.(obj.delta);
        }
        if (obj.done) {
          return { text: obj.text || full, latencyMs: obj.latencyMs, agent: obj.agent, sources: meta?.sources || [] };
        }
      }
    }
    return { text: full, latencyMs: null, agent: null, sources: meta?.sources || [] };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(err?.name === "AbortError" ? "Stream timeout" : "Gagal membuka stream", {});
  } finally {
    clearTimeout(timer);
  }
}
