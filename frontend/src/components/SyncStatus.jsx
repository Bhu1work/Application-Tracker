import { RefreshCw } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function SyncStatus({ sync, onRefresh }) {
  const running = sync?.running;
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm">
      <button
        type="button"
        onClick={() => onRefresh()}
        disabled={running}
        className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-1.5 font-medium text-white hover:bg-blue-600 disabled:opacity-50"
      >
        <RefreshCw className={`h-4 w-4 ${running ? "animate-spin" : ""}`} />
        {running ? "Sync in progress…" : "Refresh status"}
      </button>
      {sync?.progress_message ? <span className="text-slate-300">{sync.progress_message}</span> : null}
      {sync?.last_sync_completed ? (
        <span className="text-slate-500">
          Last sync{" "}
          <span className="text-slate-300">{formatDistanceToNow(new Date(sync.last_sync_completed), { addSuffix: true })}</span>
        </span>
      ) : (
        <span className="text-slate-500">No sync completed yet</span>
      )}
      {sync?.next_scheduled_sync ? (
        <span className="text-slate-500">
          Next scheduled:{" "}
          <span className="text-slate-300">{new Date(sync.next_scheduled_sync).toLocaleString()}</span>
        </span>
      ) : null}
      {sync?.error ? <span className="text-red-400">Error: {sync.error}</span> : null}
    </div>
  );
}
