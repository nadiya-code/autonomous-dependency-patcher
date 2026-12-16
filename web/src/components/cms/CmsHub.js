"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Layers, Inbox, KeyRound } from "lucide-react";
import { PageHeader, PageSkeleton, EmptyState, ErrorBox } from "@/components/ui";
import { apiFetch } from "@/lib/api";

const tile = "block bg-slate-900 border border-slate-800 hover:border-green-500/40 rounded-xl p-4 transition text-sm text-slate-200";

export default function CmsHub() {
  const [s, setS] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/admin/cms/schema").then(setS).catch((e) => setError(e.message));
  }, []);

  if (error) return <ErrorBox message={error} />;
  if (!s) return <PageSkeleton />;

  const pages = Object.entries(s.pages);
  const types = Object.entries(s.types);
  const inbox = Object.entries(s.submissions);

  if (!pages.length && !types.length && !inbox.length && !s.isOwner) {
    return (
      <div>
        <PageHeader title="Website content" />
        <EmptyState icon={FileText} title="No content permissions yet" text="Ask the owner to give you access to website content, careers or enquiries." />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Website content" subtitle="Edit the public website. Saved changes appear on the live site straight away." />
      {pages.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-white font-semibold mb-3"><FileText size={16} className="text-green-400" /> Pages</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map(([slug, p]) => <Link key={slug} href={`/admin/cms/edit-page?slug=${slug}`} className={tile}>{p.label}</Link>)}
          </div>
        </section>
      )}
      {types.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-white font-semibold mb-3"><Layers size={16} className="text-green-400" /> Collections</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {types.map(([type, t]) => <Link key={type} href={`/admin/cms/collection?type=${type}`} className={tile}>{t.label}</Link>)}
          </div>
        </section>
      )}
      {inbox.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-white font-semibold mb-3"><Inbox size={16} className="text-green-400" /> Inbox</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {inbox.map(([kind, label]) => <Link key={kind} href={`/admin/cms/submissions?kind=${kind}`} className={tile}>{label}</Link>)}
          </div>
        </section>
      )}
      {s.isOwner && (
        <section>
          <h2 className="flex items-center gap-2 text-white font-semibold mb-3"><KeyRound size={16} className="text-green-400" /> Access</h2>
          <Link href="/admin/cms/access" className={`${tile} sm:max-w-xs`}>Who can edit what</Link>
        </section>
      )}
    </div>
  );
}
