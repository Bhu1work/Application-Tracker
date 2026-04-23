import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  timeout: 120000,
});

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** KPI endpoint must stay fast and independent of LLM; retry transient nginx/backend blips. */
export async function getBriefing(dateFrom, dateTo) {
  const params = {};
  if (dateFrom) params.date_from = dateFrom;
  if (dateTo) params.date_to = dateTo;
  const { data } = await api.get("/metrics/briefing", { params });
  return data;
}

export async function getMetricsReliable(retries = 4) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const { data } = await api.get("/metrics", { timeout: 25000 });
      return data;
    } catch (e) {
      lastErr = e;
      if (i < retries - 1) await delay(300 * 2 ** i);
    }
  }
  throw lastErr;
}

export async function getMetrics() {
  const { data } = await api.get("/metrics");
  return data;
}

export async function getTimeline(days = 30) {
  const { data } = await api.get("/metrics/timeline", { params: { days } });
  return data;
}

export async function getStatusBreakdown() {
  const { data } = await api.get("/metrics/status");
  return data;
}

export async function getCompanies(limit = 8) {
  const { data } = await api.get("/metrics/companies", { params: { limit } });
  return data;
}

export async function getSources() {
  const { data } = await api.get("/metrics/sources");
  return data;
}

export async function getResponseRateWeekly() {
  const { data } = await api.get("/metrics/response-rate");
  return data;
}

export async function getRolesBreakdown() {
  const { data } = await api.get("/metrics/roles");
  return data;
}

export async function getTimeToResponseHist() {
  const { data } = await api.get("/metrics/time-to-response");
  return data;
}

export async function getFunnel() {
  const { data } = await api.get("/metrics/funnel");
  return data;
}

export async function getHeatmap(days = 365) {
  const { data } = await api.get("/metrics/heatmap", { params: { days } });
  return data;
}

export async function getApplications(params = {}) {
  const { data } = await api.get("/applications", { params });
  return data;
}

export async function getApplication(id) {
  const { data } = await api.get(`/applications/${id}`);
  return data;
}

export async function patchApplication(id, body) {
  const { data } = await api.patch(`/applications/${id}`, body);
  return data;
}

export async function triggerSync(full = false) {
  const { data } = await api.post("/sync/trigger", null, { params: { full } });
  return data;
}

export async function getSyncStatus() {
  const { data } = await api.get("/sync/status");
  return data;
}

export async function getSyncLogs(limit = 30) {
  const { data } = await api.get("/sync/logs", { params: { limit } });
  return data;
}

export async function getSettings() {
  const { data } = await api.get("/settings");
  return data;
}

export async function patchSettings(body) {
  const { data } = await api.patch("/settings", body);
  return data;
}

export async function getDailyInsight() {
  const { data } = await api.get("/ai/daily-insight");
  return data;
}

export async function getAiStatus() {
  const { data } = await api.get("/ai/status");
  return data;
}

/** Tags pulled in Ollama (`ollama list`) — drives Settings model dropdown. */
export async function getOllamaModels() {
  const { data } = await api.get("/ai/ollama-models");
  return data;
}

export async function postMatchScore(jobDescription) {
  const { data } = await api.post("/ai/match-score", { job_description: jobDescription });
  return data;
}

export async function postAiModel(model) {
  const { data } = await api.post("/ai/model", { model });
  return data;
}

export async function getAuthStatus() {
  const { data } = await api.get("/auth/status");
  return data;
}

export function authGoogleUrl() {
  return "/api/auth/google";
}
