/** Shared Tableau-style page frame: white title band + gray canvas. */
export default function PageShell({ eyebrow, title, subtitle, children }) {
  return (
    <div className="min-h-full bg-[#eceff3]">
      <div className="border-b border-gray-200 bg-white shadow-sm">
        <div className="mx-auto max-w-[1600px] px-6 py-5">
          {eyebrow ? (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{eyebrow}</p>
          ) : null}
          <h1 className={`text-2xl font-semibold tracking-tight text-gray-900 ${eyebrow ? "mt-1" : ""}`}>{title}</h1>
          {subtitle ? <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-gray-600">{subtitle}</p> : null}
        </div>
      </div>
      <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 md:px-6">{children}</div>
    </div>
  );
}
