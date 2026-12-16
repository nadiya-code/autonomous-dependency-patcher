"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Inbox, Trash2 } from "lucide-react";
import { PageHeader, PageSkeleton, EmptyState, ErrorBox } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";

const STATUSES = ["new", "read", "shortlisted", "rejected", "archived"];
const TITLES = { application: "Job applications", contact: "Contact enquiries" };

export default function SubmissionsList() {
  const kind = useSearchParams().get("kind");
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch(`/admin/cms/submissions?kind=${encodeURIComponent(kind || "")}`).then((d) => setItems(d.items)).catch((e) => setError(e.message));
  }, [kind]);

  const setStatus = async (it, status) => {
    try {
      await apiFetch(`/admin/cms/submissions/${it.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      setItems((l) => l.map((x) => (x.id === it.id ? { ...x, status } : x)));
    } catch (e) {
      toast(e.message, "error");
    }
  };

  const remove = async (it) => {
    if (!window.confirm("Delete this message permanently?")) return;
    try {
      await apiFetch(`/admin/cms/submissions/${it.id}`, { method: "DELETE" });
      setItems((l) => l.filter((x) => x.id !== it.id));
    } catch (e) {
      toast(e.message, "error");
    }
  };

  if (error) return <ErrorBox message={error} />;
  if (!items) return <PageSkeleton />;

  return (
    <div>
      <Link href="/admin/cms" className="text-slate-400 hover:text-white text-sm">&larr; Content</Link>
      <PageHeader title={TITLES[kind] || "Inbox"} subtitle={`${items.length} messages. This contains personal data, handle it carefully.`} />
      {items.length === 0 ? (
        <EmptyState icon={Inbox} title="Nothing yet" />
      ) : (
        <div className="grid gap-3">
          {items.map((it) => {
            const d = it.data || {};
            return (
              <div key={it.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-white font-medium">{d.name}</p>
                    <a href={`mailto:${d.email}`} className="text-green-400 text-sm hover:underline">{d.email}</a>
                    {d.phone && <span className="text-slate-400 text-sm"> · {d.phone}</span>}
                    {it.jobTitle && <p className="text-xs text-slate-500 mt-1">Applied for: {it.jobTitle}</p>}
                    {d.subject && <p className="text-xs text-slate-500 mt-1">Subject: {d.subject}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <select value={it.status} onChange={(e) => setStatus(it, e.target.value)}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200">
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <button onClick={() => remove(it)} className="text-slate-400 hover:text-white" aria-label="Delete"><Trash2 size={15} /></button>
                  </div>
                </div>
                {(d.message || d.note) && <p className="text-sm text-slate-300 mt-3 whitespace-pre-wrap">{d.message || d.note}</p>}
                {(d.linkedin || d.portfolio) && (
                  <p className="text-sm mt-2 space-x-4">
                    {d.linkedin && <a href={d.linkedin} target="_blank" rel="noopener noreferrer" className="text-green-400 hover:underline">LinkedIn</a>}
                    {d.portfolio && <a href={d.portfolio} target="_blank" rel="noopener noreferrer" className="text-green-400 hover:underline">Portfolio or resume</a>}
                  </p>
                )}
                <p className="text-[11px] text-slate-600 mt-2">{new Date(it.createdAt).toLocaleString()}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
