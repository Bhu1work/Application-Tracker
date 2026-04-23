import { useState } from "react";
import toast from "react-hot-toast";
import { postMatchScore } from "../api/client.js";
import PageShell from "../components/PageShell.jsx";
import VizPanel from "../components/VizPanel.jsx";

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
    <PageShell
      eyebrow="Matcher"
      title="Job match scorer"
      subtitle="Uses your profile from Settings and Ollama for a private 1–10 score with strengths and gaps."
    >
      <VizPanel title="Job description" subtitle="Paste the full posting text.">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={14}
          placeholder="Paste job description…"
          className="w-full border-0 bg-white px-4 py-3 font-mono text-[13px] leading-relaxed text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#4e79a7]/30"
        />
        <div className="border-t border-gray-100 px-4 py-3">
          <button
            type="button"
            disabled={loading}
            onClick={run}
            className="rounded-md bg-[#4e79a7] px-5 py-2 text-[13px] font-semibold text-white shadow-sm hover:bg-[#3d6288] disabled:opacity-50"
          >
            {loading ? "Scoring…" : "Score match"}
          </button>
        </div>
      </VizPanel>

      {result ? (
        <VizPanel title="Result" subtitle={`${result.recommendation ?? "Recommendation"}`}>
          <div className="px-4 py-5">
            <div className="flex flex-wrap items-end gap-3 border-b border-gray-100 pb-4">
              <div className="text-5xl font-semibold tabular-nums text-gray-900">{result.score}</div>
              <div className="pb-1 text-[13px] text-gray-500">out of 10</div>
            </div>
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[#59a14f]">Strengths</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-gray-700">
                  {(result.strengths || []).map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[#edc948]">Gaps</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-gray-700">
                  {(result.gaps || []).map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </VizPanel>
      ) : null}
    </PageShell>
  );
}
