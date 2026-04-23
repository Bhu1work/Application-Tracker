const STATUSES = ["applied", "pending", "rejected", "assessment", "interview", "incomplete", "offer"];

export default function Filters({ filters, setFilters }) {
  return (
    <div className="flex flex-wrap gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
      <label className="flex flex-col text-xs text-slate-400">
        Status
        <select
          multiple
          value={filters.status ? filters.status.split(",").filter(Boolean) : []}
          onChange={(e) =>
            setFilters({
              ...filters,
              status: [...e.target.selectedOptions].map((o) => o.value).join(","),
            })
          }
          className="mt-1 min-h-[42px] rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-white"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col text-xs text-slate-400">
        Source
        <select
          value={filters.source || ""}
          onChange={(e) => setFilters({ ...filters, source: e.target.value })}
          className="mt-1 rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-white"
        >
          <option value="">Any</option>
          <option value="Indeed">Indeed</option>
          <option value="LinkedIn">LinkedIn</option>
          <option value="Workday">Workday</option>
          <option value="Greenhouse">Greenhouse</option>
          <option value="Direct">Direct</option>
          <option value="Lever">Lever</option>
        </select>
      </label>
      <label className="flex flex-col text-xs text-slate-400">
        Work type
        <select
          value={filters.work_type || ""}
          onChange={(e) => setFilters({ ...filters, work_type: e.target.value })}
          className="mt-1 rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-white"
        >
          <option value="">Any</option>
          <option value="Remote">Remote</option>
          <option value="Hybrid">Hybrid</option>
          <option value="Onsite">Onsite</option>
        </select>
      </label>
      <label className="flex flex-col text-xs text-slate-400">
        Role bucket
        <select
          value={filters.role_type || ""}
          onChange={(e) => setFilters({ ...filters, role_type: e.target.value })}
          className="mt-1 rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-white"
        >
          <option value="">Any</option>
          <option value="Engineer">Engineer</option>
          <option value="Scientist">Scientist</option>
          <option value="Analyst">Analyst</option>
          <option value="Architect">Architect</option>
          <option value="Other">Other</option>
        </select>
      </label>
      <label className="flex flex-col text-xs text-slate-400">
        Search
        <input
          type="text"
          value={filters.search || ""}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          placeholder="Company or role"
          className="mt-1 rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-white"
        />
      </label>
    </div>
  );
}
