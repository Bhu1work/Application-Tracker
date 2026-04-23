export default function MetricCard({ title, value, subtitle }) {
  return (
    <div className="relative overflow-hidden rounded-md border border-gray-200 bg-white px-5 py-4 shadow-sm">
      <div className="absolute bottom-0 left-0 top-0 w-1 bg-[#4e79a7]" aria-hidden />
      <div className="pl-2">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{title}</div>
        <div className="mt-1 tabular-nums text-[28px] font-semibold leading-none tracking-tight text-gray-900">
          {value}
        </div>
        {subtitle ? <div className="mt-2 text-[11px] leading-snug text-gray-500">{subtitle}</div> : null}
      </div>
    </div>
  );
}
