import { useState } from "react";
import toast from "react-hot-toast";
import { postMatchScore } from "../api/client.js";

export default function JobMatcher() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const run = async () => {
    if (text.length < 30) {
      toast.error("Paste a longer job description");
      return;
    }
    setLoading(true);
    try {
      const r = await postMatchScore(text);
      setResult(r);
    } catch {
      toast.error("Match scoring failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Job match scorer</h1>
        <p className="text-slate-400">
          Uses your profile from Settings and Ollama for a private 1–10 score with strengths and gaps.
        </p>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={14}
        placeholder="Paste job description…"
        className="w-full rounded-xl border border-slate-700 bg-slate-950 p-4 font-mono text-sm text-slate-100"
      />
      <button
        type="button"
        disabled={loading}
        onClick={run}
        className="rounded-lg bg-emerald-700 px-6 py-2 font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
      >
        {loading ? "Scoring…" : "Score match"}
      </button>

      {result ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
          <div className="text-4xl font-bold text-white">{result.score}</div>
          <div className="text-sm text-slate-400">out of 10 · {result.recommendation}</div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="font-semibold text-emerald-300">Strengths</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
                {(result.strengths || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-amber-300">Gaps</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
                {(result.gaps || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
