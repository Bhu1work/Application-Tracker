import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  getSettings,
  patchSettings,
  triggerSync,
  getSyncStatus,
  getAiStatus,
  postAiModel,
  authGoogleUrl,
} from "../api/client.js";

export default function Settings() {
  const [s, setS] = useState(null);
  const [sync, setSync] = useState(null);
  const [ai, setAi] = useState(null);
  const [domains, setDomains] = useState("");
  const [keywords, setKeywords] = useState("");
  const [profile, setProfile] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [a, b, c] = await Promise.all([getSettings(), getSyncStatus(), getAiStatus()]);
      setS(a);
      setSync(b);
      setAi(c);
      setDomains((a.sender_domains || []).join("\n"));
      setKeywords((a.subject_keywords || []).join("\n"));
      setProfile(a.user_profile_summary || "");
    } catch {
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, []);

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
    return <div className="p-8 text-slate-500">Loading settings…</div>;
  }

  return (
    <div className="space-y-8 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-slate-400">Gmail, sync cadence, Ollama, and export.</p>
      </div>

      <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-white">Gmail</h2>
        <p className="mt-1 text-sm text-slate-400">
          Connected: {s?.gmail_connected ? <span className="text-emerald-400">{s.gmail_email}</span> : "No"}
        </p>
        <a
          href={authGoogleUrl()}
          className="mt-4 inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
        >
          Authenticate Gmail
        </a>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-white">Sync</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {[1, 2, 6, 24].map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => saveInterval(h)}
              className={`rounded-lg border px-3 py-1 text-sm ${
                s?.sync_interval_hours === h ? "border-blue-500 bg-blue-950/40 text-blue-200" : "border-slate-700 text-slate-300"
              }`}
            >
              {h === 24 ? "Daily" : `${h}h`}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={manualSync} className="rounded-lg bg-slate-700 px-4 py-2 text-sm text-white">
            Sync now
          </button>
          <button type="button" onClick={fullSync} className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-slate-200">
            Full historical sync
          </button>
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Last sync: {s?.last_sync_at ? new Date(s.last_sync_at).toLocaleString() : "—"} · Next:{" "}
          {s?.next_sync_at ? new Date(s.next_sync_at).toLocaleString() : "—"}
        </p>
        <p className="mt-2 text-sm text-slate-500">Emails scanned (lifetime): {s?.total_emails_scanned ?? 0}</p>
        {sync?.running ? <p className="mt-2 text-amber-400">{sync.progress_message}</p> : null}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-white">Ollama</h2>
        <p className="mt-2 text-sm text-slate-400">
          Reachable: {ai?.ollama_reachable ? "yes" : "no"} · Active model: {ai?.model}
        </p>
        <label className="mt-4 flex flex-col gap-2 text-sm text-slate-300">
          Model
          <select
            value={s?.ollama_model || "phi3"}
            onChange={saveModel}
            className="rounded border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          >
            <option value="phi3">phi3 (recommended)</option>
            <option value="mistral">mistral</option>
            <option value="llama3.2">llama3.2</option>
            <option value="llama3.1:8b">llama3.1:8b</option>
          </select>
        </label>
        <button type="button" onClick={toggleLlm} className="mt-4 rounded-lg border border-slate-600 px-4 py-2 text-sm">
          LLM parsing: {s?.llm_enabled ? "On" : "Off"}
        </button>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-white">Matching profile</h2>
        <p className="mt-1 text-sm text-slate-400">Used by the job matcher page.</p>
        <textarea
          value={profile}
          onChange={(e) => setProfile(e.target.value)}
          rows={6}
          className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-white"
          placeholder="Summarize your background, skills, and goals…"
        />
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-white">Detection keywords</h2>
        <p className="mt-1 text-sm text-slate-400">One sender domain or email fragment per line.</p>
        <textarea
          value={domains}
          onChange={(e) => setDomains(e.target.value)}
          rows={6}
          className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-white"
        />
        <p className="mt-4 text-sm text-slate-400">Subject keywords (one per line)</p>
        <textarea
          value={keywords}
          onChange={(e) => setKeywords(e.target.value)}
          rows={6}
          className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-white"
        />
        <button type="button" onClick={saveKeywords} className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm text-white">
          Save lists & profile
        </button>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-white">Export</h2>
        <a
          href="/api/settings/export.csv"
          className="mt-3 inline-flex rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
        >
          Download CSV
        </a>
      </section>
    </div>
  );
}
