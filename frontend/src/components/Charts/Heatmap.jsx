export default function Heatmap({ data }) {
  const points = data || [];
  const max = Math.max(1, ...points.map((p) => p.count));
  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-max flex-wrap gap-px">
        {points.slice(-120).map((p) => {
          const intensity = p.count / max;
          const bg =
            intensity === 0
              ? "bg-gray-100"
              : intensity < 0.25
                ? "bg-[#c7e9f5]"
                : intensity < 0.5
                  ? "bg-[#7fbcdb]"
                  : intensity < 0.75
                    ? "bg-[#4e79a7]"
                    : "bg-[#2c5282]";
          return (
            <div
              key={p.date}
              title={`${p.date}: ${p.count}`}
              className={`h-3 w-3 rounded-sm ${bg}`}
            />
          );
        })}
      </div>
      <div className="mt-3 text-[11px] text-gray-500">
        Last ~120 application days · darker blue = higher volume (Tableau-style sequential)
      </div>
    </div>
  );
}
