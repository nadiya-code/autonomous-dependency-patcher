"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PageHeader, PageSkeleton, ErrorBox } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";
import FieldInput, { toForm } from "@/components/cms/FieldInput";

const URLS = { site: "/", home: "/", about: "/about", services: "/services", blog: "/blog", careers: "/careers", contact: "/contact", clients: "/clients", testimonials: "/testimonials", faqs: "/faqs", privacy: "/privacy", terms: "/terms" };

export default function PageEditor() {
  const slug = useSearchParams().get("slug");
  const toast = useToast();
  const [def, setDef] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!slug) {
      setError("No page selected");
      return;
    }
    Promise.all([apiFetch("/admin/cms/schema"), apiFetch(`/admin/cms/pages/${encodeURIComponent(slug)}`)])
      .then(([s, p]) => {
        const d = s.pages[slug];
        if (!d) throw new Error("You cannot edit this page");
        setDef(d);
        setForm(toForm(d.fields, p.page));
      })
      .catch((e) => setError(e.message));
  }, [slug]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/admin/cms/pages/${encodeURIComponent(slug)}`, { method: "PUT", body: JSON.stringify({ data: form }) });
      toast("Saved. The live site is updated.");
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  if (error) return <ErrorBox message={error} />;
  if (!def || !form) return <PageSkeleton />;

  return (
    <div className="max-w-2xl">
      <Link href="/admin/cms" className="text-slate-400 hover:text-white text-sm">&larr; Content</Link>
      <PageHeader title={def.label} />
      <form onSubmit={save} className="space-y-5 bg-slate-900 border border-slate-800 rounded-xl p-6">
        {Object.entries(def.fields).map(([k, d]) => (
          <FieldInput key={k} def={d} value={form[k]} onChange={(v) => setForm({ ...form, [k]: v })} />
        ))}
        <div className="flex items-center gap-4">
          <button disabled={saving} className="bg-green-500 hover:bg-green-400 disabled:opacity-50 text-slate-950 font-semibold text-sm px-4 py-2 rounded-lg">
            {saving ? "Saving..." : "Save changes"}
          </button>
          {URLS[slug] && <a href={URLS[slug]} target="_blank" rel="noreferrer" className="text-sm text-green-400 hover:underline">View page</a>}
        </div>
      </form>
    </div>
  );
}
