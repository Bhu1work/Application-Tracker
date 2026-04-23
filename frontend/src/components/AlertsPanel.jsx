import { AlertTriangle } from "lucide-react";
import { differenceInHours, parseISO } from "date-fns";
import StatusBadge from "./StatusBadge.jsx";

export default function AlertsPanel({ applications }) {
  const rows = applications || [];
  const actionNeeded = rows.filter((a) =>
    ["incomplete", "pending"].includes(a.status?.toLowerCase()),
  );
  const hot = rows.filter((a) => {
    if (!["assessment", "interview"].includes(a.status?.toLowerCase())) return false;
    if (!a.status_date) return false;
    try {
      const d = typeof a.status_date === "string" ? parseISO(a.status_date) : new Date(a.status_date);
      return differenceInHours(new Date(), d) <= 24;
    } catch {
      return false;
    }
  });

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-xl border border-amber-900/40 bg-amber-950/10 p-4">
        <div className="mb-2 flex items-center gap-2 font-semibold text-amber-200">
          <AlertTriangle className="h-5 w-5" />
          Needs attention
        </div>
        <ul className="space-y-2 text-sm">
          {actionNeeded.length === 0 ? (
            <li className="text-slate-500">Nothing flagged right now.</li>
          ) : (
            actionNeeded.slice(0, 8).map((a) => (
              <li key={a.id} className="flex justify-between gap-2 border-b border-slate-800 pb-2">
                <span className="truncate text-slate-200">{a.company_name}</span>
                <StatusBadge status={a.status} />
              </li>
            ))
          )}
        </ul>
      </div>
      <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/10 p-4">
        <div className="mb-2 font-semibold text-emerald-200">Momentum (last 24h)</div>
        <ul className="space-y-2 text-sm">
          {hot.length === 0 ? (
            <li className="text-slate-500">No recent interview / assessment moves.</li>
          ) : (
            hot.slice(0, 8).map((a) => (
              <li key={a.id} className="flex justify-between gap-2 border-b border-slate-800 pb-2">
                <span className="truncate text-slate-200">{a.company_name}</span>
                <StatusBadge status={a.status} />
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
