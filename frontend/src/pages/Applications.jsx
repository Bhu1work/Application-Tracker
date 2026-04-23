import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getApplications, getApplication, patchApplication } from "../api/client.js";
import Filters from "../components/Filters.jsx";
import ApplicationTable from "../components/ApplicationTable.jsx";
import ApplicationModal from "../components/ApplicationModal.jsx";

const STATUSES = ["applied", "pending", "rejected", "assessment", "interview", "incomplete", "offer"];

export default function Applications() {
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [modalApp, setModalApp] = useState(null);
  const [detail, setDetail] = useState(null);
  const [edit, setEdit] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 25, ...filters };
      if (!params.status) delete params.status;
      const res = await getApplications(params);
      setData(res);
    } catch (e) {
      toast.error("Failed to load applications");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page, JSON.stringify(filters)]);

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

  return (
    <div className="space-y-6 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Applications</h1>
        <p className="text-slate-400">Filterable list with AI vs keyword parsing badges.</p>
      </div>
      <Filters filters={filters} setFilters={(f) => { setPage(1); setFilters(f); }} />
      <ApplicationTable
        rows={data.items}
        loading={loading}
        onView={openView}
        onEditStatus={(a) => setEdit({ id: a.id, status: a.status })}
      />
      <div className="flex items-center justify-between text-sm text-slate-400">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="rounded border border-slate-700 px-3 py-1 hover:bg-slate-800 disabled:opacity-40"
        >
          Previous
        </button>
        <span>
          Page {page} · {data.total} total
        </span>
        <button
          type="button"
          disabled={page * 25 >= data.total}
          onClick={() => setPage((p) => p + 1)}
          className="rounded border border-slate-700 px-3 py-1 hover:bg-slate-800 disabled:opacity-40"
        >
          Next
        </button>
      </div>

      <ApplicationModal app={detail} open={!!modalApp} onClose={() => { setModalApp(null); setDetail(null); }} />

      {edit ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-950 p-6">
            <h2 className="text-lg font-semibold text-white">Update status</h2>
            <select
              value={edit.status}
              onChange={(e) => setEdit({ ...edit, status: e.target.value })}
              className="mt-4 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="rounded px-3 py-1 text-slate-400" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button type="button" className="rounded bg-blue-600 px-3 py-1 text-white" onClick={saveStatus}>
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
