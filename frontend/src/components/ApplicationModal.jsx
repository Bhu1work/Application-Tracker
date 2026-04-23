import { X } from "lucide-react";
import StatusBadge from "./StatusBadge.jsx";

export default function ApplicationModal({ app, open, onClose }) {
  if (!open || !app) return null;
  const hist = app.status_history || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-md border border-gray-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 bg-[#f8f9fb] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{app.company_name}</h2>
            <p className="text-[13px] text-gray-600">{app.job_title}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-gray-500 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 p-6">
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={app.status} />
            <span className="text-[11px] text-gray-400">Thread {app.thread_id}</span>
          </div>
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Snippet</h3>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded border border-gray-100 bg-gray-50 p-3 text-[12px] leading-relaxed text-gray-800">
              {app.raw_snippet}
            </pre>
          </div>
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Status history</h3>
            <ul className="mt-2 space-y-2 text-[13px]">
              {hist.length === 0 ? <li className="text-gray-500">No history.</li> : null}
              {hist.map((h) => (
                <li key={h.id} className="flex flex-col border-l-2 border-[#4e79a7] pl-3">
                  <span className="text-gray-800">
                    {(h.old_status || "—") + " → " + h.new_status}{" "}
                    <span className="text-gray-500">({h.change_source})</span>
                  </span>
                  <span className="text-[11px] text-gray-500">{new Date(h.changed_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
