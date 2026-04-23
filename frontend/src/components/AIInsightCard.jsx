import { RefreshCw, Sparkles } from "lucide-react";

export default function AIInsightCard({ insight, loading, insightLoading, onRefreshInsight }) {
  const busy = loading || insightLoading;

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-gradient-to-r from-[#f8f9fb] to-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#4e79a7]" strokeWidth={2} />
          <span className="text-[13px] font-semibold text-gray-800">Today&apos;s insight</span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-gray-400">Local LLM</span>
        </div>
        {onRefreshInsight ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onRefreshInsight()}
            className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[12px] font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#4e79a7] ${insightLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        ) : null}
      </div>
      <div className="p-4">
        {busy ? (
          <div className="space-y-2">
            <div className="h-3 animate-pulse rounded bg-gray-100" />
            <div className="h-3 w-[92%] animate-pulse rounded bg-gray-100" />
            <div className="h-3 w-4/5 animate-pulse rounded bg-gray-100" />
          </div>
        ) : insight ? (
          <p className="text-[13px] leading-relaxed text-gray-700">{insight}</p>
        ) : (
          <p className="text-[13px] text-gray-500">
            No insight yet. Connect Gmail, sync applications, then use <span className="font-medium">Refresh</span> to
            generate a summary (runs on your Ollama model; it is not polled every few seconds to keep the UI fast).
          </p>
        )}
      </div>
    </div>
  );
}
