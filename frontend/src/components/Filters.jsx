const STATUSES = ["applied", "pending", "rejected", "assessment", "interview", "incomplete", "offer"];

export default function Filters({ filters, setFilters, onClear }) {
  const input =
    "mt-1 rounded border border-gray-300 bg-white px-2 py-2 text-[13px] text-gray-900 shadow-sm focus:border-[#4e79a7] focus:outline-none focus:ring-1 focus:ring-[#4e79a7]";
  const hasFilters = Boolean(
    filters.status || filters.source || filters.work_type || filters.role_type || (filters.search && filters.search.trim()),
  );
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-gray-200 bg-white p-4 shadow-sm">
      <label className="flex flex-col text-[11px] font-semibold uppercase tracking-wide text-gray-500">
        <span className="flex items-center gap-1">
          Status
          <span className="font-normal normal-case text-[10px] text-gray-400">(Ctrl/Cmd + click for multiple)</span>
        </span>
        <select
          multiple
          value={filters.status ? filters.status.split(",").filter(Boolean) : []}
          onChange={(e) =>
            setFilters({
              ...filters,
              status: [...e.target.selectedOptions].map((o) => o.value).join(","),
            })
          }
          className={`${input} min-h-[42px]`}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col text-[11px] font-semibold uppercase tracking-wide text-gray-500">
        Source
        <select value={filters.source || ""} onChange={(e) => setFilters({ ...filters, source: e.target.value })} className={input}>
          <option value="">Any</option>
          <option value="Indeed">Indeed</option>
          <option value="LinkedIn">LinkedIn</option>
          <option value="Workday">Workday</option>
          <option value="Greenhouse">Greenhouse</option>
          <option value="Direct">Direct</option>
          <option value="Lever">Lever</option>
        </select>
      </label>
      <label className="flex flex-col text-[11px] font-semibold uppercase tracking-wide text-gray-500">
        Work type
        <select value={filters.work_type || ""} onChange={(e) => setFilters({ ...filters, work_type: e.target.value })} className={input}>
          <option value="">Any</option>
          <option value="Remote">Remote</option>
          <option value="Hybrid">Hybrid</option>
          <option value="Onsite">Onsite</option>
        </select>
      </label>
      <label className="flex flex-col text-[11px] font-semibold uppercase tracking-wide text-gray-500">
        Role bucket
        <select value={filters.role_type || ""} onChange={(e) => setFilters({ ...filters, role_type: e.target.value })} className={input}>
          <option value="">Any</option>
          <option value="Engineer">Engineer</option>
          <option value="Scientist">Scientist</option>
          <option value="Analyst">Analyst</option>
          <option value="Architect">Architect</option>
          <option value="Other">Other</option>
        </select>
      </label>
      <label className="flex min-w-[200px] flex-1 flex-col text-[11px] font-semibold uppercase tracking-wide text-gray-500">
        Search
        <input
          type="search"
          value={filters.search || ""}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          placeholder="Company or role"
          className={input}
          autoComplete="off"
        />
      </label>
      {onClear ? (
        <button
          type="button"
          disabled={!hasFilters}
          onClick={onClear}
          className="rounded-md border border-gray-300 bg-white px-3 py-2 text-[13px] font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Clear filters
        </button>
      ) : null}
    </div>
  );
}
