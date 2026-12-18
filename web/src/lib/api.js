// Backend API on Coolify (Express + Turso libSQL)
export const API_BASE = "http://cjmaysjtxjsdsgwxwmozj2o8.43.134.91.79.sslip.io";

async function req(path, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export const api = {
  health: () => req("/health"),
  getState: (table) => req(`/api/state/${table}`),
  scan: (qrCode, timeMins) =>
    req("/api/attendance/scan", { method: "POST", body: JSON.stringify({ qrCode, timeMins }) }),
  push: (table, payload) =>
    req(`/api/${table}`, { method: "POST", body: JSON.stringify(payload) }),
};
