import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getApplications, getApplication, patchApplication } from "../api/client.js";
import Filters from "../components/Filters.jsx";
import ApplicationTable from "../components/ApplicationTable.jsx";
import ApplicationModal from "../components/ApplicationModal.jsx";
import PageShell from "../components/PageShell.jsx";

const STATUSES = ["applied", "pending", "rejected", "assessment", "interview", "incomplete", "offer"];

function useDebounced(value, delay) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return v;
}

export default function Applications() {
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [modalApp, setModalApp] = useState(null);
  const [detail, setDetail] = useState(null);
  const [edit, setEdit] = useState(null);

  const debouncedSearch = useDebounced((filters.search || "").trim(), 350);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        page_size: 25,
        status: filters.status,
        source: filters.source,
        work_type: filters.work_type,
        role_type: filters.role_type,
      };
      const q = debouncedSearch.trim();
      if (q) params.search = q;
      if (!params.status) delete params.status;
      const res = await getApplications(params);
      setData(res);
    } catch (e) {
      toast.error("Failed to load applications");
    } finally {
      setLoading(false);
    }
  }, [page, filters.status, filters.source, filters.work_type, filters.role_type, debouncedSearch]);

  useEffect(() => {
    load();
  }, [load]);

  const openView = async (a) => {
    try {
      const d = await getApplication(a.id);
      setDetail(d);
      setModalApp(d);
    } catch {
      toast.error("Could not load detail");
    }
  };

  const saveStatus = async () => {
    if (!edit) return;
    try {
      await patchApplication(edit.id, { status: edit.status });
      toast.success("Updated");
      setEdit(null);
      load();
    } catch {
      toast.error("Update failed");
    }
  };

  const clearFilters = () => {
    setPage(1);
    setFilters({});
  };

  return (
    <PageShell
      eyebrow="Applications"
      title="All roles"
      subtitle="Filter by status, source, and role. Search waits briefly after you stop typing so the list stays responsive."
    >
      <Filters filters={filters} setFilters={(f) => { setPage(1); setFilters(f); }} onClear={clearFilters} />
      <ApplicationTable
        rows={data.items}
        loading={loading}
        onView={openView}
        onEditStatus={(a) => setEdit({ id: a.id, status: a.status })}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-gray-200 bg-white px-4 py-3 text-[13px] text-gray-600 shadow-sm">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="rounded border border-gray-300 bg-white px-3 py-1.5 font-medium hover:bg-gray-50 disabled:opacity-40"
        >
          Previous
        </button>
        <span className="tabular-nums">
          Page {page} · {data.total} total
        </span>
        <button
          type="button"
          disabled={page * 25 >= data.total}
          onClick={() => setPage((p) => p + 1)}
          className="rounded border border-gray-300 bg-white px-3 py-1.5 font-medium hover:bg-gray-50 disabled:opacity-40"
        >
          Next
        </button>
      </div>

      <ApplicationModal app={detail} open={!!modalApp} onClose={() => { setModalApp(null); setDetail(null); }} />

      {edit ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-sm rounded-md border border-gray-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-gray-900">Update status</h2>
            <select
              value={edit.status}
              onChange={(e) => setEdit({ ...edit, status: e.target.value })}
              className="mt-4 w-full rounded border border-gray-300 bg-white px-3 py-2 text-[13px] text-gray-900 shadow-sm"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="rounded px-3 py-1.5 text-gray-600 hover:bg-gray-50" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="rounded bg-[#4e79a7] px-3 py-1.5 font-medium text-white hover:bg-[#3d6288]"
                onClick={saveStatus}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </PageShell>
  );
}
