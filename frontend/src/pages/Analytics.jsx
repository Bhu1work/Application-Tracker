import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  getMetricsReliable,
  getTimeline,
  getStatusBreakdown,
  getSources,
  getResponseRateWeekly,
  getFunnel,
  getHeatmap,
  getApplications,
  getDailyInsight,
  getSyncStatus,
  getTimeToResponseHist,
  getRolesBreakdown,
  getAuthStatus,
} from "../api/client.js";
import { Link } from "react-router-dom";
import MetricCard from "../components/MetricCard.jsx";
import AIInsightCard from "../components/AIInsightCard.jsx";
import AlertsPanel from "../components/AlertsPanel.jsx";
import SyncStatus from "../components/SyncStatus.jsx";
import TimelineChart from "../components/Charts/TimelineChart.jsx";
import StatusDonut from "../components/Charts/StatusDonut.jsx";
import SourceBar from "../components/Charts/SourceBar.jsx";
import FunnelChart from "../components/Charts/FunnelChart.jsx";
import Heatmap from "../components/Charts/Heatmap.jsx";
import VizPanel from "../components/VizPanel.jsx";
import { TABLEAU, TABLEAU_SERIES, chartAxisTick, chartGridStroke, chartTooltipStyle } from "../styles/tableauTheme.js";

/** Avoid one failing API wiping charts via Promise.allSettled. */
function settledValue(settled, index, fallback, label) {
  const r = settled[index];
  if (!r || r.status !== "fulfilled") {
    if (r?.reason && label) console.warn(`[Dashboard] ${label}`, r.reason);
    return fallback;
  }
  return r.value;
}

const CHART_ANIMATION = { isAnimationActive: false };

export default function Analytics() {
  const [m, setM] = useState(null);
  const [tl, setTl] = useState([]);
  const [st, setSt] = useState([]);
  const [src, setSrc] = useState([]);
  const [rr, setRr] = useState([]);
  const [funnel, setFunnel] = useState([]);
  const [hm, setHm] = useState([]);
  const [tt, setTt] = useState([]);
  const [roles, setRoles] = useState([]);
  const [insight, setInsight] = useState("");
  const [sync, setSync] = useState(null);
  const [apps, setApps] = useState([]);
  const [load, setLoad] = useState(true);
  const [insightLoading, setInsightLoading] = useState(false);
  const [metricsError, setMetricsError] = useState(null);
  const [auth, setAuth] = useState(null);
  const fastPollRef = useRef(null);

  const loadChartsBundle = useCallback(async (silent) => {
    const settled = await Promise.allSettled([
      getTimeline(30),
      getStatusBreakdown(),
      getSources(),
      getResponseRateWeekly(),
      getFunnel(),
      getHeatmap(120),
      getTimeToResponseHist(),
      getRolesBreakdown(),
      getSyncStatus(),
      getApplications({ page: 1, page_size: 48 }),
    ]);
    setTl(settledValue(settled, 0, [], "timeline"));
    setSt(settledValue(settled, 1, [], "status breakdown"));
    setSrc(settledValue(settled, 2, [], "sources"));
    setRr(settledValue(settled, 3, [], "response rate"));
    setFunnel(settledValue(settled, 4, [], "funnel"));
    setHm(settledValue(settled, 5, [], "heatmap"));
    setTt(settledValue(settled, 6, [], "time to response"));
    setRoles(settledValue(settled, 7, [], "roles"));
    const k = settledValue(settled, 8, null, "sync status");
    const appsRes = settledValue(settled, 9, null, "applications list");
    setSync(k);
    setApps(appsRes?.items || []);
    return k;
  }, []);

  /** Full refresh: metrics, all charts, apps, sync — not the LLM insight (that is separate). */
  const refreshChartsAndMetrics = useCallback(
    async (silent = false) => {
      let a = null;
      try {
        a = await getMetricsReliable();
        setM(a);
        setMetricsError(null);
      } catch (e) {
        const msg = e?.response?.status
          ? `HTTP ${e.response.status} on /api/metrics`
          : e?.message || "Could not load metrics";
        if (!silent) {
          setMetricsError(msg);
          setM(null);
        } else {
          console.warn("[Dashboard] metrics refresh failed (keeping previous KPIs)", e);
        }
      }
      const syncSt = await loadChartsBundle(silent);
      return { metrics: a, sync: syncSt };
    },
    [loadChartsBundle],
  );

  /** LLM insight: only on first paint, manual refresh, or long interval — never on 4s poll. */
  const refreshInsightOnly = useCallback(async () => {
    setInsightLoading(true);
    try {
      const j = await getDailyInsight();
      setInsight(j?.insight || "");
    } catch (e) {
      console.warn("[Dashboard] daily insight", e);
    } finally {
      setInsightLoading(false);
    }
  }, []);

  /** Light poll while waiting for first data or during sync — cheap API calls only. */
  const pollLight = useCallback(async (silent = true) => {
    let a = null;
    try {
      a = await getMetricsReliable();
      setM(a);
      setMetricsError(null);
    } catch (e) {
      if (!silent) {
        const msg = e?.response?.status
          ? `HTTP ${e.response.status} on /api/metrics`
          : e?.message || "Could not load metrics";
        setMetricsError(msg);
        setM(null);
      }
    }

    try {
      const [k, appsRes] = await Promise.all([
        getSyncStatus(),
        getApplications({ page: 1, page_size: 48 }),
      ]);
      setSync(k);
      setApps(appsRes?.items || []);
      return { metrics: a, sync: k };
    } catch (e) {
      console.warn("[Dashboard] light poll", e);
      return { metrics: a, sync: null };
    }
  }, []);

  /** Initial or user-triggered full load: KPIs + charts + optional AI insight. */
  const loadAll = useCallback(
    async (silent = false, includeInsight = false) => {
      if (!silent) setLoad(true);
      if (!silent) setMetricsError(null);

      try {
        await refreshChartsAndMetrics(silent);
        if (includeInsight) {
          await refreshInsightOnly();
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!silent) setLoad(false);
      }
    },
    [refreshChartsAndMetrics, refreshInsightOnly],
  );

  const recentApps = useMemo(() => (apps || []).slice(0, 8), [apps]);

  useEffect(() => {
    let fiveMinId;
    let fastId;

    const start = async () => {
      await loadAll(false, true);
      try {
        const authRes = await getAuthStatus();
        setAuth(authRes);
      } catch (e) {
        console.error(e);
      }

      let polls = 0;
      const MAX_FAST_POLLS = 42;

      fastId = setInterval(async () => {
        polls++;
        if (fastPollRef.current === false) {
          clearInterval(fastId);
          return;
        }

        const result = await pollLight(true);
        const metrics = result?.metrics;
        const syncSt = result?.sync;
        const syncing = Boolean(syncSt?.running);
        const hasData = metrics && metrics.total_applications > 0;

        if (hasData && !syncing) {
          clearInterval(fastId);
          return;
        }
        if (!syncing && !hasData && polls >= 36) {
          clearInterval(fastId);
          return;
        }
        if (polls >= MAX_FAST_POLLS) {
          clearInterval(fastId);
        }
      }, 4000);

      fastPollRef.current = true;
    };

    start();

    fiveMinId = setInterval(() => {
      refreshChartsAndMetrics(true);
    }, 5 * 60 * 1000);

    return () => {
      fastPollRef.current = false;
      clearInterval(fiveMinId);
      if (fastId) clearInterval(fastId);
    };
  }, [loadAll, pollLight, refreshChartsAndMetrics]);

  return (
    <div className="min-h-full bg-[#eceff3]">
      <div className="border-b border-gray-200 bg-white shadow-sm">
        <div className="mx-auto max-w-[1600px] px-6 py-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Job search analytics</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-gray-900">Charts & metrics</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-gray-600">
            Historical charts and KPIs from Postgres. For the narrative briefing view, open{" "}
            <Link to="/" className="font-semibold text-[#4e79a7] underline">
              Dashboard
            </Link>
            . Use <span className="font-medium text-gray-800">Refresh data</span> after a sync.
          </p>
          {sync?.running ? (
            <p className="mt-3 rounded border border-blue-200 bg-blue-50 px-3 py-2 text-[13px] text-blue-900">
              Syncing Gmail — KPIs and alerts update automatically (charts refresh every few minutes).
            </p>
          ) : null}
          {metricsError ? (
            <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-950">
              <p className="font-medium">Dashboard could not load KPIs from the server.</p>
              <p className="mt-1 text-red-900/90">{metricsError}</p>
              <p className="mt-2 text-red-900/80">
                Use the same URL you configured for OAuth (same host and port as this page). Try{" "}
                <code className="rounded bg-red-100 px-1">Ctrl+Shift+R</code> to bypass cache after a deploy.
              </p>
              <button
                type="button"
                onClick={() => loadAll(false, true)}
                className="mt-3 rounded-md bg-red-700 px-3 py-1.5 font-medium text-white hover:bg-red-800"
              >
                Retry loading metrics
              </button>
            </div>
          ) : null}
          {!load && !metricsError && auth && !auth.authenticated ? (
            <div className="mt-3 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-[13px] text-blue-950">
              <span className="font-medium">Connect Gmail</span> so threads can sync into the database — open{" "}
              <Link to="/settings" className="font-semibold text-[#4e79a7] underline">
                Settings
              </Link>{" "}
              → <span className="font-medium">Authenticate Gmail</span>, then run a sync.
            </div>
          ) : null}
          {!load && !metricsError && m && m.total_applications === 0 && auth?.authenticated ? (
            <p className="mt-3 text-[13px] text-gray-500">
              No applications in the database yet. Run a sync from Settings or wait for the scheduled import (matching
              sender/subject keywords).
            </p>
          ) : null}
        </div>
      </div>

      <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 md:px-6">
        <section aria-label="Key metrics">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Key metrics</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            <MetricCard title="Total applications" value={load && !m ? "…" : m ? m.total_applications : "—"} />
            <MetricCard title="Rejection rate" value={load && !m ? "…" : m ? `${m.rejection_rate_pct}%` : "—"} />
            <MetricCard
              title="Response rate"
              value={load && !m ? "…" : m ? `${m.response_rate_pct}%` : "—"}
              subtitle="Beyond “applied”"
            />
            <MetricCard title="Active pipeline" value={load && !m ? "…" : m ? m.active_pipeline : "—"} subtitle="Assessment + interview" />
            <MetricCard title="This week" value={load && !m ? "…" : m ? m.applications_this_week : "—"} />
            <MetricCard title="Today" value={load && !m ? "…" : m ? m.applications_today : "—"} />
            <MetricCard
              title="Avg. days to response"
              value={load && !m ? "…" : m?.avg_days_to_response != null ? m.avg_days_to_response : "—"}
            />
          </div>
        </section>

        <SyncStatus
          sync={sync}
          onRefresh={() => {
            loadAll(false, true);
          }}
        />

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <AIInsightCard
              insight={insight}
              loading={load}
              insightLoading={insightLoading}
              onRefreshInsight={refreshInsightOnly}
            />
          </div>
          <div className="lg:col-span-1">
            <AlertsPanel applications={apps} />
          </div>
        </div>

        {recentApps.length > 0 ? (
          <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
              <h2 className="text-[13px] font-semibold text-gray-900">Recently updated</h2>
              <Link to="/applications" className="text-[13px] font-medium text-[#4e79a7] hover:underline">
                View all applications →
              </Link>
            </div>
            <ul className="mt-3 divide-y divide-gray-100">
              {recentApps.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-gray-900">{a.company_name}</p>
                    <p className="truncate text-[12px] text-gray-500">{a.job_title || "—"}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium capitalize text-gray-700">
                    {a.status || "—"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-2">
          <VizPanel title="Applications over time" subtitle="Last 30 days (daily)">
            <div className="p-4">
              <TimelineChart data={tl} />
            </div>
          </VizPanel>
          <VizPanel title="Status breakdown" subtitle="Share of records by status">
            <div className="p-4">
              <StatusDonut data={st} />
            </div>
          </VizPanel>
          <VizPanel title="Applications by source" subtitle="Inferred from sender / body">
            <div className="p-4">
              <SourceBar data={src} />
            </div>
          </VizPanel>
          <VizPanel title="Response rate trend" subtitle="Weekly % with any employer response">
            <div className="h-64 w-full p-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rr}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} vertical={false} />
                  <XAxis dataKey="week_start" tick={chartAxisTick} tickLine={false} axisLine={{ stroke: chartGridStroke }} />
                  <YAxis tick={chartAxisTick} domain={[0, 100]} tickLine={false} axisLine={{ stroke: chartGridStroke }} />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Line
                    type="monotone"
                    dataKey="response_rate_pct"
                    stroke={TABLEAU.orange}
                    strokeWidth={2}
                    dot={false}
                    {...CHART_ANIMATION}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </VizPanel>
          <VizPanel title="Pipeline funnel" subtitle="Counts by stage">
            <div className="p-4">
              <FunnelChart data={funnel} />
            </div>
          </VizPanel>
          <VizPanel title="Time to first response" subtitle="Days from application to first meaningful reply">
            <div className="h-64 w-full p-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={tt}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} vertical={false} />
                  <XAxis dataKey="label" tick={chartAxisTick} tickLine={false} axisLine={{ stroke: chartGridStroke }} />
                  <YAxis allowDecimals={false} tick={chartAxisTick} tickLine={false} axisLine={{ stroke: chartGridStroke }} />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Line type="step" dataKey="count" stroke={TABLEAU.red} strokeWidth={2} {...CHART_ANIMATION} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </VizPanel>
          <VizPanel title="Role mix" subtitle="From job title keywords">
            <div className="h-64 w-full p-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={roles}
                    dataKey="count"
                    nameKey="role"
                    innerRadius={44}
                    outerRadius={72}
                    paddingAngle={1}
                    {...CHART_ANIMATION}
                  >
                    {roles.map((_, i) => (
                      <Cell key={i} fill={TABLEAU_SERIES[i % TABLEAU_SERIES.length]} stroke="#fff" strokeWidth={1} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </VizPanel>
        </div>

        <VizPanel title="Application activity heatmap" subtitle="Daily application volume (last ~120 days shown)">
          <div className="p-4">
            <Heatmap data={hm} />
          </div>
        </VizPanel>
      </div>
    </div>
  );
}
