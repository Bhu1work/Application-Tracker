const colors = {
  applied: "bg-blue-50 text-blue-800 border-blue-200",
  pending: "bg-gray-50 text-gray-700 border-gray-200",
  rejected: "bg-red-50 text-red-800 border-red-200",
  assessment: "bg-purple-50 text-purple-900 border-purple-200",
  interview: "bg-emerald-50 text-emerald-900 border-emerald-200",
  incomplete: "bg-amber-50 text-amber-900 border-amber-200",
  offer: "bg-yellow-50 text-yellow-900 border-yellow-200",
};

export default function StatusBadge({ status }) {
  const s = (status || "pending").toLowerCase();
  const cls = colors[s] || colors.pending;
  return (
    <span className={`inline-flex shrink-0 items-center rounded border px-2 py-0.5 text-[11px] font-semibold capitalize ${cls}`}>
      {s}
    </span>
  );
}
