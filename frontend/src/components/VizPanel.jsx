/**
 * White “sheet” with gray header bar — matches Tableau workbook viz layout.
 */
export default function VizPanel({ title, subtitle, children, className = "", bodyClassName = "" }) {
  return (
    <div
      className={`flex flex-col overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm ${className}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-gray-200 bg-[#f8f9fb] px-4 py-2.5">
        <div>
          <h3 className="text-[13px] font-semibold leading-tight text-gray-800">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-[11px] text-gray-500">{subtitle}</p> : null}
        </div>
      </div>
      <div className={`flex-1 ${bodyClassName}`}>{children}</div>
    </div>
  );
}
