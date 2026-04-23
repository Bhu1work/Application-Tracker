import { X } from "lucide-react";
import StatusBadge from "./StatusBadge.jsx";

export default function ApplicationModal({ app, open, onClose }) {
  if (!open || !app) return null;
  const hist = app.status_history || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-950 p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white">{app.company_name}</h2>
            <p className="text-slate-400">{app.job_title}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <StatusBadge status={app.status} />
          <span className="text-xs text-slate-500">Thread {app.thread_id}</span>
        </div>
        <div className="mt-4">
          <h3 className="text-sm font-medium text-slate-300">Email snippet</h3>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded border border-slate-800 bg-slate-900 p-3 text-xs text-slate-300">
            {app.raw_snippet}
          </pre>
        </div>
        <div className="mt-6">
          <h3 className="text-sm font-medium text-slate-300">Status history</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {hist.length === 0 ? <li className="text-slate-500">No history yet.</li> : null}
            {hist.map((h) => (
              <li key={h.id} className="flex flex-col border-l-2 border-slate-700 pl-3">
                <span className="text-slate-200">
                  {(h.old_status || "—") + " → " + h.new_status}{" "}
                  <span className="text-slate-500">({h.change_source})</span>
                </span>
                <span className="text-xs text-slate-500">{new Date(h.changed_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
