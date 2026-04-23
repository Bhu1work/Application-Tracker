import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  getSettings,
  patchSettings,
  triggerSync,
  getSyncStatus,
  getAiStatus,
  getOllamaModels,
  postAiModel,
  authGoogleUrl,
} from "../api/client.js";
import PageShell from "../components/PageShell.jsx";
import LocalLlmPanel from "../components/LocalLlmPanel.jsx";

const section =
  "rounded-md border border-gray-200 bg-white p-6 shadow-sm";

export default function Settings() {
  const [s, setS] = useState(null);
  const [sync, setSync] = useState(null);
  const [ai, setAi] = useState(null);
  const [domains, setDomains] = useState("");
  const [keywords, setKeywords] = useState("");
  const [profile, setProfile] = useState("");
  const [loading, setLoading] = useState(true);
  const [ollamaTags, setOllamaTags] = useState(null);
  const [refreshingTags, setRefreshingTags] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b, c, tags] = await Promise.all([
        getSettings(),
        getSyncStatus(),
        getAiStatus(),
        getOllamaModels().catch(() => ({ reachable: false, models: [], detail: "Could not reach Ollama" })),
      ]);
      setS(a);
      setSync(b);
      setAi(c);
      setOllamaTags(tags);
      setDomains((a.sender_domains || []).join("\n"));
      setKeywords((a.subject_keywords || []).join("\n"));
      setProfile(a.user_profile_summary || "");
    } catch {
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshOllamaTags = useCallback(async () => {
    setRefreshingTags(true);
    try {
      const tags = await getOllamaModels();
      setOllamaTags(tags);
    } catch {
      toast.error("Could not list Ollama models");
    } finally {
      setRefreshingTags(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const intervalMs = sync?.running ? 10_000 : 60_000;
    const id = setInterval(() => load(), intervalMs);
    return () => clearInterval(id);
  }, [sync?.running, load]);

  const saveKeywords = async () => {
    try {
      await patchSettings({
        sender_domains: domains.split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
        subject_keywords: keywords.split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
        user_profile_summary: profile,
      });
      toast.success("Saved keyword lists & profile");
      load();
    } catch {
      toast.error("Save failed");
    }
  };

  const saveInterval = async (hours) => {
    try {
      await patchSettings({ sync_interval_hours: hours });
      toast.success(`Sync interval: ${hours}h`);
      load();
    } catch {
      toast.error("Could not update interval");
    }
  };

  const toggleLlm = async () => {
    try {
      await patchSettings({ llm_enabled: !s.llm_enabled });
      toast.success("LLM setting updated");
      load();
    } catch {
      toast.error("Failed");
    }
  };

  const saveModel = async (ev) => {
    const model = ev.target.value;
    try {
      await postAiModel(model);
      await patchSettings({ ollama_model: model });
      toast.success("Model updated — ensure it is pulled in Ollama");
      load();
    } catch {
      toast.error("Failed to set model");
    }
  };

  const manualSync = async () => {
    try {
      await triggerSync(false);
      toast.success("Sync started");
      load();
    } catch {
      toast.error("Could not start sync");
    }
  };

  const fullSync = async () => {
    try {
      await triggerSync(true);
      toast.success("Full sync started");
      load();
    } catch {
      toast.error("Could not start full sync");
    }
  };

  if (loading && !s) {
    return (
      <div className="min-h-full bg-[#eceff3] px-6 py-12 text-[13px] text-gray-600">
        Loading settings…
      </div>
    );
  }

  return (
    <PageShell
      eyebrow="Administration"
      title="Settings"
      subtitle="Gmail connection, sync cadence, Ollama, profile for matching, and export."
    >
      <section className={section}>
        <h2 className="text-lg font-semibold text-gray-900">Gmail</h2>
        <p className="mt-1 text-[13px] text-gray-600">
          Connected:{" "}
          {s?.gmail_connected ? (
            <span className="font-medium text-[#59a14f]">{s.gmail_email}</span>
          ) : (
            <span className="text-gray-500">No</span>
          )}
        </p>
        <a
          href={authGoogleUrl()}
          className="mt-4 inline-flex rounded-md bg-[#4e79a7] px-4 py-2 text-[13px] font-semibold text-white shadow-sm hover:bg-[#3d6288]"
        >
          Authenticate Gmail
        </a>
      </section>

      <section className={section}>
        <h2 className="text-lg font-semibold text-gray-900">Sync</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {[1, 2, 6, 24].map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => saveInterval(h)}
              className={`rounded-md border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                s?.sync_interval_hours === h
                  ? "border-[#4e79a7] bg-[#4e79a7] text-white shadow-sm"
                  : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              {h === 24 ? "Daily" : `${h}h`}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={manualSync}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-[13px] font-medium text-gray-800 shadow-sm hover:bg-gray-50"
          >
            Sync now
          </button>
          <button
            type="button"
            onClick={fullSync}
            className="rounded-md border border-gray-300 bg-gray-50 px-4 py-2 text-[13px] font-medium text-gray-800 hover:bg-gray-100"
          >
            Full historical sync
          </button>
        </div>
        <p className="mt-3 text-[13px] text-gray-600">
          Last sync: {s?.last_sync_at ? new Date(s.last_sync_at).toLocaleString() : "—"} · Next:{" "}
          {s?.next_sync_at ? new Date(s.next_sync_at).toLocaleString() : "—"}
        </p>
        <p className="mt-2 text-[13px] text-gray-600">Emails scanned (lifetime): {s?.total_emails_scanned ?? 0}</p>
        {sync?.running ? <p className="mt-2 text-[13px] font-medium text-amber-700">{sync.progress_message}</p> : null}
      </section>

      <section className={section}>
        <h2 className="text-lg font-semibold text-gray-900">Local LLM (Ollama)</h2>
        <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-gray-600">
          Parsing, daily insight, and the job matcher call this Ollama instance (
          <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[12px]">OLLAMA_BASE_URL</code> in Docker).
          Choose a model you have actually pulled — the dropdown merges{" "}
          <span className="font-medium text-gray-800">installed tags</span> with common defaults.
        </p>
        <div className="mt-6">
          <LocalLlmPanel
            ai={ai}
            settings={s}
            ollamaTags={ollamaTags}
            refreshingTags={refreshingTags}
            onRefreshTags={refreshOllamaTags}
            onToggleLlm={toggleLlm}
            onModelChange={saveModel}
          />
        </div>
      </section>

      <section className={section}>
        <h2 className="text-lg font-semibold text-gray-900">Matching profile</h2>
        <p className="mt-1 text-[13px] text-gray-600">Used by the job matcher page.</p>
        <textarea
          value={profile}
          onChange={(e) => setProfile(e.target.value)}
          rows={6}
          className="mt-3 w-full rounded-md border border-gray-300 bg-white p-3 text-[13px] text-gray-900 shadow-sm"
          placeholder="Summarize your background, skills, and goals…"
        />
      </section>

      <section className={section}>
        <h2 className="text-lg font-semibold text-gray-900">Detection keywords</h2>
        <p className="mt-1 text-[13px] text-gray-600">One sender domain or email fragment per line.</p>
        <textarea
          value={domains}
          onChange={(e) => setDomains(e.target.value)}
          rows={6}
          className="mt-3 w-full rounded-md border border-gray-300 bg-gray-50 p-3 font-mono text-[12px] text-gray-900 shadow-inner"
        />
        <p className="mt-4 text-[13px] text-gray-600">Subject keywords (one per line)</p>
        <textarea
          value={keywords}
          onChange={(e) => setKeywords(e.target.value)}
          rows={6}
          className="mt-3 w-full rounded-md border border-gray-300 bg-gray-50 p-3 font-mono text-[12px] text-gray-900 shadow-inner"
        />
        <button
          type="button"
          onClick={saveKeywords}
          className="mt-4 rounded-md bg-[#4e79a7] px-4 py-2 text-[13px] font-semibold text-white shadow-sm hover:bg-[#3d6288]"
        >
          Save lists & profile
        </button>
      </section>

      <section className={section}>
        <h2 className="text-lg font-semibold text-gray-900">Export</h2>
        <a
          href="/api/settings/export.csv"
          className="mt-3 inline-flex rounded-md border border-gray-300 bg-white px-4 py-2 text-[13px] font-medium text-gray-800 shadow-sm hover:bg-gray-50"
        >
          Download CSV
        </a>
      </section>
    </PageShell>
  );
}
