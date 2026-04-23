import { useEffect, useState } from "react";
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
  getMetrics,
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
} from "../api/client.js";
import MetricCard from "../components/MetricCard.jsx";
import AIInsightCard from "../components/AIInsightCard.jsx";
import AlertsPanel from "../components/AlertsPanel.jsx";
import SyncStatus from "../components/SyncStatus.jsx";
import TimelineChart from "../components/Charts/TimelineChart.jsx";
import StatusDonut from "../components/Charts/StatusDonut.jsx";
import SourceBar from "../components/Charts/SourceBar.jsx";
import FunnelChart from "../components/Charts/FunnelChart.jsx";
import Heatmap from "../components/Charts/Heatmap.jsx";

const PIE_COL = ["#22c55e", "#38bdf8", "#a855f7", "#f472b6"];

export default function Dashboard() {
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

  const loadAll = async () => {
    setLoad(true);
    try {
      const [a, b, c, d, e, f, g, h, i, j, k, l] = await Promise.all([
        getMetrics(),
        getTimeline(30),
        getStatusBreakdown(),
        getSources(),
        getResponseRateWeekly(),
        getFunnel(),
        getHeatmap(400),
        getTimeToResponseHist(),
        getRolesBreakdown(),
        getDailyInsight(),
        getSyncStatus(),
        getApplications({ page: 1, page_size: 200 }),
      ]);
      setM(a);
      setTl(b);
      setSt(c);
      setSrc(d);
      setRr(e);
      setFunnel(f);
      setHm(g);
      setTt(h);
      setRoles(i);
      setInsight(j?.insight || "");
      setSync(k);
      setApps(l?.items || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoad(false);
    }
  };

  useEffect(() => {
    loadAll();
    const id = setInterval(loadAll, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-8 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-slate-400">Job search pipeline, trends, and AI nudges.</p>
      </div>

      <AIInsightCard insight={insight} loading={load} />
      <SyncStatus sync={sync} onRefresh={loadAll} />
      <AlertsPanel applications={apps} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard title="Total applications" value={m ? m.total_applications : "—"} />
        <MetricCard title="Rejection rate" value={m ? `${m.rejection_rate_pct}%` : "—"} />
        <MetricCard
          title="Response rate"
          value={m ? `${m.response_rate_pct}%` : "—"}
          subtitle="Any status beyond applied"
        />
        <MetricCard title="Active pipeline" value={m ? m.active_pipeline : "—"} subtitle="Assessment + interview" />
        <MetricCard title="This week" value={m ? m.applications_this_week : "—"} />
        <MetricCard title="Today" value={m ? m.applications_today : "—"} />
        <MetricCard
          title="Avg. days to response"
          value={m?.avg_days_to_response != null ? m.avg_days_to_response : "—"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
          <h2 className="mb-2 text-sm font-semibold text-slate-300">Applications over time (30d)</h2>
          <TimelineChart data={tl} />
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
          <h2 className="mb-2 text-sm font-semibold text-slate-300">Status breakdown</h2>
          <StatusDonut data={st} />
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
          <h2 className="mb-2 text-sm font-semibold text-slate-300">By source</h2>
          <SourceBar data={src} />
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
          <h2 className="mb-2 text-sm font-semibold text-slate-300">Response rate (by week)</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rr}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="week_start" tick={{ fill: "#94a3b8", fontSize: 9 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} domain={[0, 100]} />
                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155" }} />
                <Line type="monotone" dataKey="response_rate_pct" stroke="#a78bfa" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
          <h2 className="mb-2 text-sm font-semibold text-slate-300">Funnel</h2>
          <FunnelChart data={funnel} />
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
          <h2 className="mb-2 text-sm font-semibold text-slate-300">Time to first response</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={tt}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 9 }} />
                <YAxis allowDecimals={false} tick={{ fill: "#94a3b8", fontSize: 10 }} />
                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155" }} />
                <Line type="step" dataKey="count" stroke="#f472b6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
          <h2 className="mb-2 text-sm font-semibold text-slate-300">Role mix</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={roles}
                  dataKey="count"
                  nameKey="role"
                  innerRadius={40}
                  outerRadius={70}
                  label
                >
                  {roles.map((_, i) => (
                    <Cell key={i} fill={PIE_COL[i % PIE_COL.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155" }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-4">
        <h2 className="mb-4 text-sm font-semibold text-slate-300">Application heatmap</h2>
        <Heatmap data={hm} />
      </div>
    </div>
  );
}
