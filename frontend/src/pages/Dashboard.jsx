import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  CalendarDays,
  ChevronRight,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  getAuthStatus,
  getBriefing,
  getDailyInsight,
  getMetricsReliable,
  getSyncStatus,
} from "../api/client.js";
import SyncStatus from "../components/SyncStatus.jsx";
import AIInsightCard from "../components/AIInsightCard.jsx";

function isoDateLocal(d) {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function defaultRange() {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 6);
  return { from: isoDateLocal(from), to: isoDateLocal(to) };
}

function fmtShort(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
}

/** Mini column chart for apps per day (Claude-style density). */
function BriefingBars({ points }) {
  const max = Math.max(1, ...points.map((p) => p.count || 0));
  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex h-28 min-w-max items-end gap-[3px]">
        {points.map((p) => {
          const pct = Math.max(6, ((p.count || 0) / max) * 100);
          return (
            <div key={p.date} className="flex w-[7px] flex-col items-center gap-1" title={`${p.date}: ${p.count}`}>
              <div className="w-full rounded-sm bg-[#375a94]" style={{ height: `${pct}%`, minHeight: "4px" }} />
              <span className="rotate-[-45deg] origin-left text-[9px] leading-none text-gray-400">{p.date.slice(5)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RoleChips({ roles }) {
  if (!roles?.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {roles.map((r) => (
        <span
          key={r.role}
          className="rounded-full border border-gray-200 bg-white px-3 py-1 text-[12px] font-medium text-gray-700 shadow-sm"
        >
          <span className="text-gray-900">{r.role}</span>
          <span className="ml-1 tabular-nums text-gray-500">{r.count}</span>
        </span>
      ))}
    </div>
  );
}

function DocSection({ eyebrow, title, children }) {
  return (
    <section className="border-b border-gray-100 pb-10 last:border-0 last:pb-0">
      {(eyebrow || title) && (
        <header className="mb-4">
          {eyebrow ? (
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400">{eyebrow}</p>
          ) : null}
          {title ? <h2 className={`text-lg font-semibold tracking-tight text-gray-900 ${eyebrow ? "mt-1" : ""}`}>{title}</h2> : null}
        </header>
      )}
      {children}
    </section>
  );
}

function BriefingRowCard({ row, variant }) {
  const pillCls =
    variant === "rejected"
      ? "bg-rose-50 text-rose-900 ring-1 ring-rose-100"
      : variant === "pending"
        ? "bg-amber-50 text-amber-950 ring-1 ring-amber-100"
        : variant === "pipeline"
          ? "bg-violet-50 text-violet-950 ring-1 ring-violet-100"
          : variant === "incomplete"
            ? "bg-orange-50 text-orange-950 ring-1 ring-orange-100"
            : "bg-slate-50 text-slate-900 ring-1 ring-slate-100";

  const headline = [row.company_name || "Company unknown", row.job_title || "Untitled role"].filter(Boolean).join(" — ");

  const metaParts = [];
  if (row.application_date) metaParts.push(fmtShort(row.application_date));
  if (row.status_date && row.status === "rejected") metaParts.push(`${fmtShort(row.status_date)} · declined`);
  if (row.source) metaParts.push(row.source);

  return (
    <article className={`rounded-xl bg-white px-4 py-3 shadow-sm ring-1 ring-black/[0.04]`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${pillCls}`}>{row.status}</span>
          <h3 className="mt-2 text-[14px] font-semibold leading-snug text-gray-900">{headline}</h3>
          <p className="mt-1 text-[12px] text-gray-500">{metaParts.join(" · ") || "—"}</p>
          {row.location ? <p className="mt-0.5 text-[12px] text-gray-500">{row.location}</p> : null}
          {row.subtitle ? (
            <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-gray-700">{row.subtitle}</p>
          ) : null}
          {row.same_day_rejection ? (
            <p className="mt-2 text-[12px] leading-relaxed text-rose-800">
              Same-day rejection vs application date — typical of ATS auto-screen or instant decline paths.
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default function Dashboard() {
  const [range, setRange] = useState(defaultRange);
  const [briefing, setBriefing] = useState(null);
  const [briefingErr, setBriefingErr] = useState(null);
  const [m, setM] = useState(null);
  const [sync, setSync] = useState(null);
  const [auth, setAuth] = useState(null);
  const [load, setLoad] = useState(true);
  const [briefingLoading, setBriefingLoading] = useState(true);
  const [metricsError, setMetricsError] = useState(null);
  const [insight, setInsight] = useState("");
  const [insightLoading, setInsightLoading] = useState(false);
  const fastPollRef = useRef(null);

  const loadBriefingPart = useCallback(async () => {
    setBriefingLoading(true);
    setBriefingErr(null);
    try {
      const b = await getBriefing(range.from, range.to);
      setBriefing(b);
    } catch (e) {
      setBriefing(null);
      setBriefingErr(e?.message || "Could not load briefing");
    } finally {
      setBriefingLoading(false);
    }
  }, [range.from, range.to]);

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
      const k = await getSyncStatus();
      setSync(k);
      return { metrics: a, sync: k };
    } catch {
      return { metrics: a, sync: null };
    }
  }, []);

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

  const refreshMetricsSyncInsight = useCallback(async () => {
    setLoad(true);
    setMetricsError(null);
    try {
      try {
        const a = await getMetricsReliable();
        setM(a);
        setMetricsError(null);
      } catch (e) {
        const msg = e?.response?.status
          ? `HTTP ${e.response.status} on /api/metrics`
          : e?.message || "Could not load metrics";
        setMetricsError(msg);
        setM(null);
      }
      await refreshInsightOnly();
      const k = await getSyncStatus();
      setSync(k);
    } finally {
      setLoad(false);
    }
  }, [refreshInsightOnly]);

  const handleFullRefresh = useCallback(async () => {
    setLoad(true);
    setMetricsError(null);
    try {
      try {
        const a = await getMetricsReliable();
        setM(a);
        setMetricsError(null);
      } catch (e) {
        const msg = e?.response?.status
          ? `HTTP ${e.response.status} on /api/metrics`
          : e?.message || "Could not load metrics";
        setMetricsError(msg);
        setM(null);
      }
      await loadBriefingPart();
      await refreshInsightOnly();
      const k = await getSyncStatus();
      setSync(k);
    } finally {
      setLoad(false);
    }
  }, [loadBriefingPart, refreshInsightOnly]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await refreshMetricsSyncInsight();
      try {
        const authRes = await getAuthStatus();
        if (!cancelled) setAuth(authRes);
      } catch (e) {
        console.error(e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    loadBriefingPart();
  }, [loadBriefingPart]);

  useEffect(() => {
    let fastId;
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
      if (polls >= MAX_FAST_POLLS) clearInterval(fastId);
    }, 4000);

    fastPollRef.current = true;
    return () => {
      fastPollRef.current = false;
      if (fastId) clearInterval(fastId);
    };
  }, [pollLight]);

  const stats = briefing?.stats;
  const statGrid = useMemo(
    () =>
      stats
        ? [
            { label: "Total applications tracked", value: stats.total_applications },
            { label: "Confirmed rejections", value: stats.confirmed_rejections },
            { label: "Pending / under review", value: stats.pending_review },
            { label: "Assessment & interviews", value: stats.pipeline_active },
            { label: "Offers", value: stats.offers },
            { label: "Incomplete applications", value: stats.incomplete },
            {
              label: "Applications per day (avg)",
              value:
                stats.span_days > 0
                  ? `${stats.applications_per_day_avg} (range ${stats.applications_per_day_min}–${stats.applications_per_day_max})`
                  : "—",
            },
            { label: "Unique companies", value: stats.unique_companies },
          ]
        : [],
    [stats],
  );

  return (
    <div className="min-h-full bg-[#f4f5f7]">
      <div className="border-b border-gray-200/80 bg-white/90 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-wrap items-start justify-between gap-4 px-4 py-6 md:px-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gray-400">Briefing</p>
            <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-gray-900">Job search dashboard</h1>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-gray-600">
              A readable, Claude-style overview for the dates you choose — powered by your synced Gmail threads and
              parsed fields (notes/snippets appear when available).
            </p>
          </div>
          <Link
            to="/analytics"
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-[13px] font-medium text-gray-800 shadow-sm hover:bg-gray-50"
          >
            <BarChart3 className="h-4 w-4 text-[#375a94]" />
            Charts & metrics
            <ChevronRight className="h-4 w-4 text-gray-400" />
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 md:px-6">
        <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm md:flex md:flex-wrap md:items-end md:justify-between md:gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <CalendarDays className="hidden h-5 w-5 text-gray-400 sm:block" />
            <label className="text-[12px] font-medium text-gray-600">
              From
              <input
                type="date"
                value={range.from}
                onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
                className="ml-2 rounded-lg border border-gray-200 px-2 py-1.5 text-[13px] text-gray-900 shadow-inner"
              />
            </label>
            <label className="text-[12px] font-medium text-gray-600">
              To
              <input
                type="date"
                value={range.to}
                onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
                className="ml-2 rounded-lg border border-gray-200 px-2 py-1.5 text-[13px] text-gray-900 shadow-inner"
              />
            </label>
            <button
              type="button"
              onClick={() => loadBriefingPart()}
              disabled={briefingLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-[13px] font-medium text-gray-800 hover:bg-gray-100 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 text-[#375a94] ${briefingLoading ? "animate-spin" : ""}`} />
              Reload window
            </button>
          </div>
          <p className="mt-3 text-[13px] text-gray-500 md:mt-0">
            {briefingLoading ? "Updating…" : briefing ? <span className="font-medium text-gray-700">{briefing.range_label}</span> : null}
          </p>
        </div>

        <SyncStatus sync={sync} onRefresh={() => handleFullRefresh()} />

        {sync?.running ? (
          <p className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-[13px] text-blue-950">
            Sync in progress — reload the window after it finishes so this briefing matches your inbox.
          </p>
        ) : null}

        {metricsError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-950">
            <p className="font-medium">Could not load summary metrics.</p>
            <p className="mt-1">{metricsError}</p>
            <button type="button" className="mt-3 rounded-lg bg-red-800 px-3 py-1.5 text-white hover:bg-red-900" onClick={() => handleFullRefresh()}>
              Retry
            </button>
          </div>
        ) : null}

        {!load && !metricsError && auth && !auth.authenticated ? (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-[13px] text-blue-950">
            Connect Gmail under{" "}
            <Link className="font-semibold underline" to="/settings">
              Settings
            </Link>{" "}
            so applications can sync into this briefing.
          </div>
        ) : null}

        {!load && !metricsError && m && m.total_applications === 0 && auth?.authenticated ? (
          <p className="text-[13px] text-gray-600">
            No applications in the database yet — run a sync from Settings or widen detection keywords.
          </p>
        ) : null}

        {briefingErr ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950">{briefingErr}</div>
        ) : null}

        <article className="rounded-2xl border border-gray-200/90 bg-white px-5 py-8 shadow-sm md:px-10 md:py-10">
          <DocSection eyebrow="" title={briefing ? `Overall stats — ${briefing.range_label}` : "Overall stats"}>
            {briefingLoading && !stats ? (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-gray-100" />
                ))}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {statGrid.map((s) => (
                  <div key={s.label} className="rounded-xl border border-gray-100 bg-[#fafbfc] px-4 py-3">
                    <p className="text-[12px] font-medium text-gray-500">{s.label}</p>
                    <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-gray-900">{s.value}</p>
                  </div>
                ))}
              </div>
            )}
          </DocSection>

          <DocSection eyebrow="Role mix" title="Applications by inferred role bucket">
            <RoleChips roles={briefing?.roles} />
            {!briefing?.roles?.length && !briefingLoading ? (
              <p className="text-[13px] text-gray-500">No roles in this window yet.</p>
            ) : null}
          </DocSection>

          <DocSection eyebrow="Applications by day" title="Volume inside the selected window">
            {briefing?.applications_by_day?.length ? (
              <BriefingBars points={briefing.applications_by_day} />
            ) : (
              <p className="text-[13px] text-gray-500">{briefingLoading ? "Loading chart…" : "No dated applications in range."}</p>
            )}
          </DocSection>

          <DocSection eyebrow="Notable rejections" title={`Confirmed declines (${briefing?.rejected?.length ?? 0} shown)`}>
            <div className="space-y-3">
              {(briefing?.rejected || []).map((row) => (
                <BriefingRowCard key={row.id} row={row} variant="rejected" />
              ))}
              {!briefing?.rejected?.length && !briefingLoading ? (
                <p className="text-[13px] text-gray-500">No rejections recorded in this window.</p>
              ) : null}
            </div>
          </DocSection>

          <DocSection eyebrow="Noteworthy pending" title="Awaiting employer movement">
            <div className="space-y-3">
              {(briefing?.pending || []).map((row) => (
                <BriefingRowCard key={row.id} row={row} variant="pending" />
              ))}
              {!briefing?.pending?.length && !briefingLoading ? (
                <p className="text-[13px] text-gray-500">Nothing in pending/applied for this window.</p>
              ) : null}
            </div>
          </DocSection>

          <DocSection eyebrow="Active process" title="Assessment, interview, or offer stage">
            <div className="space-y-3">
              {(briefing?.pipeline || []).map((row) => (
                <BriefingRowCard key={row.id} row={row} variant="pipeline" />
              ))}
              {!briefing?.pipeline?.length && !briefingLoading ? (
                <p className="text-[13px] text-gray-500">No active pipeline rows in this window.</p>
              ) : null}
            </div>
          </DocSection>

          <DocSection eyebrow="Incomplete / action needed" title="Finish portals or abandon stale drafts">
            <div className="space-y-3">
              {(briefing?.incomplete || []).map((row) => (
                <BriefingRowCard key={row.id} row={row} variant="incomplete" />
              ))}
              {!briefing?.incomplete?.length && !briefingLoading ? (
                <p className="text-[13px] text-gray-500">No incomplete statuses in this window.</p>
              ) : null}
            </div>
          </DocSection>

          <DocSection eyebrow="Interesting / notable" title="Senior titles or flagged roles">
            <div className="space-y-3">
              {(briefing?.notable || []).map((row) => (
                <BriefingRowCard key={row.id} row={row} variant="notable" />
              ))}
              {!briefing?.notable?.length && !briefingLoading ? (
                <p className="text-[13px] text-gray-500">No notable heuristics matched — titles like Director/Principal/Head trigger this list.</p>
              ) : null}
            </div>
          </DocSection>

          <DocSection eyebrow="Key insights" title="Signals from your data (no cloud LLM required)">
            <ul className="list-disc space-y-3 pl-5 text-[14px] leading-relaxed text-gray-800">
              {(briefing?.insight_bullets || []).map((t, i) => (
                <li key={i}>{t}</li>
              ))}
              {!briefing?.insight_bullets?.length && !briefingLoading ? (
                <li className="text-gray-500">Pin more applications into this date range or widen keywords to populate insights.</li>
              ) : null}
            </ul>
          </DocSection>
        </article>

        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-3">
            <Sparkles className="h-4 w-4 text-[#375a94]" />
            <span className="text-[13px] font-semibold text-gray-900">Extended AI narrative</span>
            <span className="text-[11px] font-medium uppercase tracking-wider text-gray-400">Ollama</span>
          </div>
          <div className="p-4">
            <AIInsightCard
              insight={insight}
              loading={load}
              insightLoading={insightLoading}
              onRefreshInsight={refreshInsightOnly}
            />
          </div>
        </div>

        <p className="pb-10 text-center text-[12px] text-gray-500">
          Full table view with filters:{" "}
          <Link className="font-medium text-[#375a94] underline" to="/applications">
            Applications
          </Link>
        </p>
      </div>
    </div>
  );
}
