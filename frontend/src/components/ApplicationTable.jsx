import { Brain, TextSearch, Eye, Pencil } from "lucide-react";
import StatusBadge from "./StatusBadge.jsx";

export default function ApplicationTable({ rows, loading, onView, onEditStatus }) {
  if (loading) {
    return (
      <div className="space-y-2 rounded-md border border-gray-200 bg-white p-4 shadow-sm">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded bg-gray-100" />
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-[13px]">
          <thead className="bg-[#f8f9fb] text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">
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
          <tbody className="divide-y divide-gray-100 bg-white">
            {rows.map((a) => (
              <tr key={a.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{a.company_name}</td>
                <td className="max-w-[200px] truncate px-4 py-3 text-gray-700">{a.job_title}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={a.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                  {a.application_date ? new Date(a.application_date).toLocaleDateString() : "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                  {a.status_date ? new Date(a.status_date).toLocaleDateString() : "—"}
                </td>
                <td className="px-4 py-3 text-gray-600">{a.source}</td>
                <td className="max-w-[140px] px-4 py-3 text-[12px] text-gray-600">
                  {[a.location, a.work_type].filter(Boolean).join(" · ") || "—"}
                </td>
                <td className="max-w-[180px] truncate px-4 py-3 text-gray-500">{a.notes || "—"}</td>
                <td className="px-4 py-3">
                  {a.llm_parsed ? (
                    <span title="AI parse" className="inline-flex text-[#4e79a7]">
                      <Brain className="h-4 w-4" />
                    </span>
                  ) : (
                    <span title="Keyword parse" className="inline-flex text-gray-400">
                      <TextSearch className="h-4 w-4" />
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onView(a)}
                    className="mr-2 inline-flex rounded p-1 text-gray-500 hover:bg-gray-100"
                    title="View"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditStatus(a)}
                    className="inline-flex rounded p-1 text-gray-500 hover:bg-gray-100"
                    title="Edit status"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 ? (
        <div className="border-t border-gray-100 p-8 text-center text-[13px] text-gray-500">No rows match filters.</div>
      ) : null}
    </div>
  );
}
