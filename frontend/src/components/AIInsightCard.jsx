import { Sparkles } from "lucide-react";

export default function AIInsightCard({ insight, loading }) {
  return (
    <div className="rounded-xl border border-emerald-900/50 bg-emerald-950/20 p-4">
      <div className="mb-2 flex items-center gap-2 text-emerald-300">
        <Sparkles className="h-5 w-5" />
        <span className="text-sm font-semibold uppercase tracking-wide">Daily AI insight</span>
      </div>
      {loading ? (
        <div className="h-16 animate-pulse rounded bg-slate-800/80" />
      ) : (
        <p className="leading-relaxed text-slate-200">{insight}</p>
      )}
    </div>
  );
}
