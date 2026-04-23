const colors = {
  applied: "bg-blue-900/80 text-blue-100 border-blue-700",
  pending: "bg-slate-700 text-slate-100 border-slate-600",
  rejected: "bg-red-950 text-red-100 border-red-800",
  assessment: "bg-purple-950 text-purple-100 border-purple-800",
  interview: "bg-emerald-950 text-emerald-100 border-emerald-800",
  incomplete: "bg-amber-950 text-amber-100 border-amber-800",
  offer: "bg-yellow-950 text-yellow-100 border-yellow-800",
};

export default function StatusBadge({ status }) {
  const s = (status || "pending").toLowerCase();
  const cls = colors[s] || colors.pending;
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${cls}`}>
      {s}
    </span>
  );
}
