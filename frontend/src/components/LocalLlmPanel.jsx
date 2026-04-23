import { useMemo } from "react";
import { Check, ClipboardCopy, Cpu, RefreshCw } from "lucide-react";

/** @typedef {{ reachable: boolean, models: string[], detail?: string }} OllamaTags */

const FALLBACK_CHOICES = [
  "phi3",
  "llama3.2",
  "mistral",
  "llama3.1:8b",
];

const RAM_HINTS = [
  {
    tier: "Light PC / tight RAM",
    models: "phi3, tinyllama",
    note: "~4–8 GB typical; fastest syncs, OK for basic fields.",
  },
  {
    tier: "Balanced (recommended if you have RAM)",
    models: "llama3.2, mistral",
    note: "~8–12 GB; clearer summaries and JSON than phi3.",
  },
  {
    tier: "Heavy",
    models: "llama3.1:8b, larger tags",
    note: "Prefer 16 GB+; slower per-message, highest quality locally.",
  },
];

function tagBase(tag) {
  return (tag.split(":")[0] || "").trim().toLowerCase();
}

function modelLikelyInstalled(selected, pulled) {
  if (!selected || !pulled?.length) return null;
  if (pulled.includes(selected)) return true;
  const sb = tagBase(selected);
  return pulled.some((n) => tagBase(n) === sb);
}

export default function LocalLlmPanel({
  ai,
  settings,
  ollamaTags,
  refreshingTags,
  onRefreshTags,
  onToggleLlm,
  onModelChange,
}) {
  const current = settings?.ollama_model || "phi3";
  const pulled = ollamaTags?.models || [];

  const mergedOptions = useMemo(() => {
    const set = new Set([...FALLBACK_CHOICES, ...pulled]);
    set.add(current);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [pulled, current]);

  const installed = modelLikelyInstalled(current, pulled);

  const pullCmd = `docker exec -it ollama ollama pull ${current}`;

  const copyPull = async () => {
    try {
      await navigator.clipboard.writeText(pullCmd);
    } catch {
      /* noop */
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[13px] text-gray-600">
            Status:{" "}
            <span className={`font-semibold ${ai?.ollama_reachable ? "text-[#59a14f]" : "text-amber-800"}`}>
              {ollamaTags?.reachable ? "Ollama reachable" : "Cannot list models"}
            </span>
            {ai?.model ? (
              <>
                {" "}
                · <span className="font-mono text-[12px] text-gray-700">{ai.model}</span>
              </>
            ) : null}
          </p>
          {ollamaTags?.detail ? (
            <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-[12px] text-amber-950">{ollamaTags.detail}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onRefreshTags}
          disabled={refreshingTags}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-[13px] font-medium text-gray-800 shadow-sm hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 text-[#4e79a7] ${refreshingTags ? "animate-spin" : ""}`} />
          Refresh model list
        </button>
      </div>

      <div className="rounded-xl border border-gray-100 bg-[#fafbfc] p-4">
        <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wide text-gray-500">
          <Cpu className="h-4 w-4" />
          Pick a model that is actually pulled
        </div>
        <label className="mt-3 flex flex-col gap-2 text-[13px] font-medium text-gray-700">
          Active model
          <select
            value={current}
            onChange={onModelChange}
            className="w-full max-w-lg rounded-lg border border-gray-300 bg-white px-3 py-2.5 font-mono text-[13px] text-gray-900 shadow-sm"
          >
            {mergedOptions.map((name) => {
              const ok = modelLikelyInstalled(name, pulled);
              return (
                <option key={name} value={name}>
                  {name}
                  {ok === true ? " ✓ installed" : ok === false ? " (pull first)" : ""}
                </option>
              );
            })}
          </select>
        </label>
        {installed === false ? (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-950">
            This tag is not in your Ollama library — runs may fail until you pull it (see command below).
          </p>
        ) : installed === true ? (
          <p className="mt-3 flex items-center gap-2 text-[13px] text-[#276749]">
            <Check className="h-4 w-4 shrink-0" /> Matches a pulled image — good to use.
          </p>
        ) : null}

        <div className="mt-4 rounded-lg border border-gray-200 bg-white p-3 font-mono text-[12px] leading-relaxed text-gray-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-sans font-medium uppercase tracking-wide text-gray-500">Pull command</span>
            <button
              type="button"
              onClick={copyPull}
              className="inline-flex items-center gap-1 rounded border border-gray-200 bg-gray-50 px-2 py-1 text-[11px] font-sans font-medium text-gray-700 hover:bg-gray-100"
            >
              <ClipboardCopy className="h-3 w-3" /> Copy
            </button>
          </div>
          <code className="mt-2 block break-all">{pullCmd}</code>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full min-w-[280px] text-left text-[13px]">
          <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-3 py-2">Profile</th>
              <th className="px-3 py-2">Examples</th>
              <th className="px-3 py-2">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-gray-700">
            {RAM_HINTS.map((row) => (
              <tr key={row.models}>
                <td className="whitespace-nowrap px-3 py-2 text-gray-800">{row.tier}</td>
                <td className="px-3 py-2 font-mono text-[12px]">{row.models}</td>
                <td className="px-3 py-2 text-gray-600">{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-blue-100 bg-blue-50/80 px-4 py-3 text-[13px] leading-relaxed text-blue-950">
        <p className="font-semibold text-blue-900">LLM parsing during Gmail sync</p>
        <p className="mt-1">
          <span className="font-medium">On</span> — each matching email can call Ollama for structured fields (slower sync,
          often richer company/title/status). <span className="font-medium">Off</span> — keyword-only parsing (faster,
          predictable). Turn <span className="font-medium">Off</span> if sync feels too slow or the model hallucinates.
        </p>
        <button
          type="button"
          onClick={onToggleLlm}
          className="mt-3 rounded-lg border border-blue-200 bg-white px-4 py-2 text-[13px] font-medium text-blue-900 shadow-sm hover:bg-blue-100/80"
        >
          LLM parsing: {settings?.llm_enabled ? "On" : "Off"}
        </button>
      </div>
    </div>
  );
}
