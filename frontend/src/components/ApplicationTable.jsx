import { Brain, TextSearch, Eye, Pencil } from "lucide-react";
import StatusBadge from "./StatusBadge.jsx";

export default function ApplicationTable({ rows, loading, onView, onEditStatus }) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded bg-slate-800/60" />
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="min-w-full divide-y divide-slate-800 text-sm">
        <thead className="bg-slate-900/80 text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">Company</th>
            <th className="px-4 py-3">Role</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Applied</th>
            <th className="px-4 py-3">Updated</th>
            <th className="px-4 py-3">Source</th>
            <th className="px-4 py-3">Location / Type</th>
            <th className="px-4 py-3">Notes</th>
            <th className="px-4 py-3">Parse</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800 bg-slate-950/40">
          {rows.map((a) => (
            <tr key={a.id} className="hover:bg-slate-900/60">
              <td className="px-4 py-3 font-medium text-slate-100">{a.company_name}</td>
              <td className="max-w-[200px] truncate px-4 py-3 text-slate-300">{a.job_title}</td>
              <td className="px-4 py-3">
                <StatusBadge status={a.status} />
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-400">
                {a.application_date ? new Date(a.application_date).toLocaleDateString() : "—"}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-400">
                {a.status_date ? new Date(a.status_date).toLocaleDateString() : "—"}
              </td>
              <td className="px-4 py-3 text-slate-400">{a.source}</td>
              <td className="max-w-[140px] px-4 py-3 text-xs text-slate-400">
                {[a.location, a.work_type].filter(Boolean).join(" · ") || "—"}
              </td>
              <td className="max-w-[180px] truncate px-4 py-3 text-slate-500">{a.notes || "—"}</td>
              <td className="px-4 py-3">
                {a.llm_parsed ? (
                  <span title="AI parse" className="inline-flex text-purple-400">
                    <Brain className="h-4 w-4" />
                  </span>
                ) : (
                  <span title="Keyword parse" className="inline-flex text-slate-500">
                    <TextSearch className="h-4 w-4" />
                  </span>
                )}
              </td>
              <td className="whitespace-nowrap px-4 py-3">
                <button
                  type="button"
                  onClick={() => onView(a)}
                  className="mr-2 inline-flex rounded p-1 text-slate-400 hover:bg-slate-800"
                  title="View"
                >
                  <Eye className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onEditStatus(a)}
                  className="inline-flex rounded p-1 text-slate-400 hover:bg-slate-800"
                  title="Edit status"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 ? <div className="p-8 text-center text-slate-500">No applications match filters.</div> : null}
    </div>
  );
}
