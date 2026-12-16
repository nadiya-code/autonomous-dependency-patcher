"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader, PageSkeleton, ErrorBox } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";

export default function AccessManager() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/admin/cms/access").then(setData).catch((e) => setError(e.message));
  }, []);

  const toggle = async (admin, key) => {
    const has = admin.permissions.includes(key);
    const next = has ? admin.permissions.filter((p) => p !== key) : [...admin.permissions, key];
    try {
      await apiFetch(`/admin/cms/access/${admin.id}`, { method: "PUT", body: JSON.stringify({ permissions: next }) });
      setData((d) => ({ ...d, admins: d.admins.map((a) => (a.id === admin.id ? { ...a, permissions: next } : a)) }));
      toast("Access updated");
    } catch (e) {
      toast(e.message, "error");
    }
  };

  if (error) return <ErrorBox message={error} />;
  if (!data) return <PageSkeleton />;

  return (
    <div className="max-w-3xl">
      <Link href="/admin/cms" className="text-slate-400 hover:text-white text-sm">&larr; Content</Link>
      <PageHeader title="Who can edit what" subtitle="The owner can do everything. Admins only get what you tick here." />
      {data.admins.length === 0 ? (
        <p className="text-slate-500">There are no other admins yet. Make someone an admin on the Users page first.</p>
      ) : (
        <div className="grid gap-3">
          {data.admins.map((a) => (
            <div key={a.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <p className="text-white font-medium">{a.name}</p>
              <p className="text-xs text-slate-500">{a.email}</p>
              <div className="mt-3 space-y-2">
                {data.perms.map((p) => (
                  <label key={p.key} className="flex items-center gap-2 text-sm text-slate-300">
                    <input type="checkbox" className="accent-green-500" checked={a.permissions.includes(p.key)} onChange={() => toggle(a, p.key)} />
                    {p.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
