"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";

const OPTIONS = [["off", "Off"], ["daily", "Daily"], ["weekly", "Weekly"]];

export default function AutoScanSection() {
  const toast = useToast();
  const [cfg, setCfg] = useState(null);
  const [repos, setRepos] = useState(null);
  const [freq, setFreq] = useState("off");
  const [sel, setSel] = useState(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([apiFetch("/auto-scan"), apiFetch("/github/repos").catch(() => null)]).then(([c, r]) => {
      setCfg(c);
      setFreq(c.frequency);
      setSel(new Set(c.repos.map((x) => x.fullName)));
      setRepos(r ? r.repos : null);
    }).catch(() => setCfg({ failed: true }));
  }, []);

  const toggle = (name) => {
    const next = new Set(sel);
    if (next.has(name)) next.delete(name);
    else if (next.size >= cfg.max) {
      toast(`You can schedule up to ${cfg.max} repositories`, "error");
      return;
    } else next.add(name);
    setSel(next);
  };

  const save = async () => {
    setSaving(true);
    try {
      await apiFetch("/auto-scan", { method: "PUT", body: JSON.stringify({ frequency: freq, repos: [...sel] }) });
      toast("Scheduled scans saved");
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const last = (name) => {
    const r = cfg?.repos?.find((x) => x.fullName === name);
    return r?.lastRunAt ? `last scanned ${new Date(r.lastRunAt).toLocaleString()}` : "not scanned yet";
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-6">
      <div className="flex items-center gap-2 text-white font-semibold">
        <Clock size={18} className="text-green-400" /> Scheduled scans
      </div>
      <p className="text-slate-500 text-sm mt-1">
        Scan chosen repositories automatically and flag new vulnerabilities. Scheduled scans never open pull requests.
      </p>
      <div className="mt-5">
        {!cfg ? (
          <p className="text-slate-500 text-sm">Loading...</p>
        ) : cfg.failed ? (
          <p className="text-red-400 text-sm">Could not load scheduled scan settings.</p>
        ) : repos === null ? (
          <p className="text-slate-400 text-sm">Connect GitHub on the Repositories page to schedule scans.</p>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-2">
              {OPTIONS.map(([v, l]) => (
                <button key={v} onClick={() => setFreq(v)}
                  className={`px-4 py-1.5 rounded-lg text-sm ${freq === v ? "bg-green-500 text-slate-950 font-medium" : "bg-slate-800 text-slate-300 hover:bg-slate-700"}`}>
                  {l}
                </button>
              ))}
            </div>
            {freq !== "off" && (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                <p className="text-xs text-slate-500">Choose up to {cfg.max} repositories ({sel.size} selected)</p>
                {repos.map((r) => (
                  <label key={r.id} className="flex items-center gap-3 text-sm text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={sel.has(r.fullName)} onChange={() => toggle(r.fullName)} className="accent-green-500" />
                    <span>{r.fullName}</span>
                    {sel.has(r.fullName) && <span className="text-xs text-slate-500">{last(r.fullName)}</span>}
                  </label>
                ))}
              </div>
            )}
            <button onClick={save} disabled={saving}
              className="bg-green-500 hover:bg-green-400 disabled:opacity-50 text-slate-950 font-semibold text-sm px-4 py-2 rounded-lg">
              {saving ? "Saving..." : "Save schedule"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
