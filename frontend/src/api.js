const BASE = import.meta.env.VITE_API_URL ?? "";

function formatError(data) {
  const detail = data?.detail;
  if (!detail) return null;
  if (typeof detail === "string") return detail;
  if (typeof detail.message === "string") {
    const errors = detail.errors ?? [];
    const formatted = errors.map((e) => `${e.field}: ${e.message}`).join("; ");
    return formatted ? `${detail.message} ${formatted}` : detail.message;
  }
  if (Array.isArray(detail)) {
    return detail
      .map((e) => {
        const field = (e.loc || []).slice(1).join(".");
        const msg = (e.msg || "").replace(/^Value error, /, "");
        return field ? `${field}: ${msg}` : msg;
      })
      .join("; ");
  }
  return null;
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch {
    throw new Error("Cannot reach the API. Is the backend running on port 8000?");
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(formatError(data) || `Request failed (${res.status})`);
  return data;
}

export const getConfig = () => request("/api/config");
export const assess = (payload) =>
  request("/api/assess", { method: "POST", body: JSON.stringify(payload) });
export const quickScore = (payload) =>
  request("/api/score", { method: "POST", body: JSON.stringify(payload) });
export const getInstitutions = () => request("/api/institutions");
export const getHistory = (institution) =>
  request(`/api/history?institution=${encodeURIComponent(institution)}`);
export const deleteRecord = (id) => request(`/api/history/${id}`, { method: "DELETE" });

export async function uploadAssessments(file) {
  let res;
  try {
    res = await fetch(`${BASE}/api/assessments/upload`, {
      method: "POST",
      headers: { "Content-Type": "text/csv" },
      body: file,
    });
  } catch {
    throw new Error("Cannot reach the API. Is the backend running on port 8000?");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(formatError(data) || `Request failed (${res.status})`);
  return data;
}
