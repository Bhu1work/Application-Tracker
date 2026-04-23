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
    <div className="grid gap-4">
      <div className="flex flex-col overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-gray-200 bg-[#f8f9fb] px-4 py-2.5">
          <AlertTriangle className="h-4 w-4 text-[#f28e2b]" />
          <span className="text-[13px] font-semibold text-gray-800">Needs attention</span>
        </div>
        <ul className="space-y-0 divide-y divide-gray-100 p-3 text-[13px]">
          {actionNeeded.length === 0 ? (
            <li className="py-2 text-gray-500">Nothing flagged.</li>
          ) : (
            actionNeeded.slice(0, 8).map((a) => (
              <li key={a.id} className="flex justify-between gap-2 py-2">
                <span className="truncate font-medium text-gray-800">{a.company_name}</span>
                <StatusBadge status={a.status} />
              </li>
            ))
          )}
        </ul>
      </div>
      <div className="flex flex-col overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-200 bg-[#f8f9fb] px-4 py-2.5">
          <span className="text-[13px] font-semibold text-gray-800">Momentum (24h)</span>
        </div>
        <ul className="space-y-0 divide-y divide-gray-100 p-3 text-[13px]">
          {hot.length === 0 ? (
            <li className="py-2 text-gray-500">No recent moves.</li>
          ) : (
            hot.slice(0, 8).map((a) => (
              <li key={a.id} className="flex justify-between gap-2 py-2">
                <span className="truncate font-medium text-gray-800">{a.company_name}</span>
                <StatusBadge status={a.status} />
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
