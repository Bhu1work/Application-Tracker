export default function Heatmap({ data }) {
  const points = data || [];
  const max = Math.max(1, ...points.map((p) => p.count));
  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-max flex-wrap gap-0.5">
        {points.slice(-120).map((p) => {
          const intensity = p.count / max;
          const bg =
            intensity === 0
              ? "bg-slate-900"
              : intensity < 0.25
                ? "bg-emerald-900/40"
                : intensity < 0.5
                  ? "bg-emerald-700/60"
                  : intensity < 0.75
                    ? "bg-emerald-600"
                    : "bg-emerald-400";
          return (
            <div
              key={p.date}
              title={`${p.date}: ${p.count}`}
              className={`h-3 w-3 rounded-sm ${bg}`}
            />
          );
        })}
      </div>
      <div className="mt-2 text-xs text-slate-500">Last ~120 days with applications (darker = more)</div>
    </div>
  );
}
