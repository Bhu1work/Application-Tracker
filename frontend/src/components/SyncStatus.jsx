import { RefreshCw } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function SyncStatus({ sync, onRefresh }) {
  const running = sync?.running;
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-md border border-gray-200 bg-white px-4 py-3 text-[13px] shadow-sm">
      <button
        type="button"
        onClick={() => onRefresh()}
        disabled={running}
        className="inline-flex items-center gap-2 rounded border border-gray-300 bg-white px-3 py-1.5 font-medium text-gray-800 shadow-sm hover:bg-gray-50 disabled:opacity-50"
      >
        <RefreshCw className={`h-4 w-4 text-[#4e79a7] ${running ? "animate-spin" : ""}`} />
        {running ? "Sync in progress…" : "Refresh data"}
      </button>
      {sync?.progress_message ? <span className="text-gray-600">{sync.progress_message}</span> : null}
      {sync?.last_sync_completed ? (
        <span className="text-gray-500">
          Last sync{" "}
          <span className="font-medium text-gray-800">
            {formatDistanceToNow(new Date(sync.last_sync_completed), { addSuffix: true })}
          </span>
        </span>
      ) : (
        <span className="text-gray-500">No sync completed yet</span>
      )}
      {sync?.next_scheduled_sync ? (
        <span className="text-gray-500">
          Next run:{" "}
          <span className="font-medium text-gray-800">{new Date(sync.next_scheduled_sync).toLocaleString()}</span>
        </span>
      ) : null}
      {sync?.error ? <span className="text-red-600">Error: {sync.error}</span> : null}
    </div>
  );
}
