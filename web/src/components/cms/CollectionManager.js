"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader, PageSkeleton, EmptyState, ErrorBox } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";
import FieldInput, { toForm } from "@/components/cms/FieldInput";

const ghost = "text-xs text-slate-300 hover:text-white border border-slate-700 rounded-lg px-3 py-1";

export default function CollectionManager() {
  const type = useSearchParams().get("type");
  const toast = useToast();
  const [def, setDef] = useState(null);
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!type) {
      setError("No section selected");
      return;
    }
    try {
      const [s, l] = await Promise.all([apiFetch("/admin/cms/schema"), apiFetch(`/admin/cms/entries/${encodeURIComponent(type)}`)]);
      if (!s.types[type]) throw new Error("You cannot edit this section");
      setDef(s.types[type]);
      setItems(l.items);
    } catch (e) {
      setError(e.message);
    }
  }, [type]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => setEditing({ id: null, form: toForm(def.fields, {}), published: false, order: 0 });
  const openEdit = (it) => setEditing({ id: it.id, form: toForm(def.fields, it.data), published: it.published, order: it.order });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = JSON.stringify({ data: editing.form, published: editing.published, order: Number(editing.order) || 0 });
      if (editing.id) await apiFetch(`/admin/cms/entries/${type}/${editing.id}`, { method: "PUT", body });
      else await apiFetch(`/admin/cms/entries/${type}`, { method: "POST", body });
      toast("Saved");
      setEditing(null);
      await load();
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (it) => {
    try {
      await apiFetch(`/admin/cms/entries/${type}/${it.id}`, { method: "PUT", body: JSON.stringify({ published: !it.published }) });
      setItems((list) => list.map((x) => (x.id === it.id ? { ...x, published: !it.published } : x)));
      toast(it.published ? "Unpublished" : "Published");
    } catch (err) {
      toast(err.message, "error");
    }
  };

  const remove = async (it) => {
    if (!window.confirm("Delete this item permanently?")) return;
    try {
      await apiFetch(`/admin/cms/entries/${type}/${it.id}`, { method: "DELETE" });
      setItems((list) => list.filter((x) => x.id !== it.id));
      toast("Deleted");
    } catch (err) {
      toast(err.message, "error");
    }
  };

  if (error) return <ErrorBox message={error} />;
  if (!def || !items) return <PageSkeleton />;

  if (editing) {
    return (
      <div className="max-w-2xl">
        <button onClick={() => setEditing(null)} className="text-slate-400 hover:text-white text-sm">&larr; Back to list</button>
        <PageHeader title={`${editing.id ? "Edit" : "Add"}: ${def.label}`} />
        <form onSubmit={save} className="space-y-5 bg-slate-900 border border-slate-800 rounded-xl p-6">
          {Object.entries(def.fields).map(([k, d]) => (
            <FieldInput key={k} def={d} value={editing.form[k]} onChange={(v) => setEditing({ ...editing, form: { ...editing.form, [k]: v } })} />
          ))}
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" className="accent-green-500" checked={editing.published} onChange={(e) => setEditing({ ...editing, published: e.target.checked })} />
              Published (visible on the website)
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-300">
              Order
              <input type="number" min={-1000} max={1000} value={editing.order} onChange={(e) => setEditing({ ...editing, order: e.target.value })}
                className="w-20 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-white" />
            </label>
          </div>
          <button disabled={saving} className="bg-green-500 hover:bg-green-400 disabled:opacity-50 text-slate-950 font-semibold text-sm px-4 py-2 rounded-lg">
            {saving ? "Saving..." : "Save"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div>
      <Link href="/admin/cms" className="text-slate-400 hover:text-white text-sm">&larr; Content</Link>
      <div className="flex items-center justify-between gap-4">
        <PageHeader title={def.label} subtitle={`${items.length} items. Lower order numbers show first.`} />
        <button onClick={openNew} className="flex items-center gap-2 bg-green-500 hover:bg-green-400 text-slate-950 font-semibold text-sm px-4 py-2 rounded-lg shrink-0">
          <Plus size={16} /> Add new
        </button>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={Plus} title="Nothing here yet" text="Click Add new to create the first item." />
      ) : (
        <div className="grid gap-3">
          {items.map((it) => (
            <div key={it.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-white font-medium truncate">{it.data[def.titleField] || "(untitled)"}</p>
                <p className="text-xs text-slate-500 mt-1">
                  <span className={it.published ? "text-green-400" : "text-yellow-400"}>{it.published ? "published" : "draft"}</span>
                  {" · order "}{it.order}{" · updated "}{new Date(it.updatedAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button onClick={() => togglePublish(it)} className={ghost}>{it.published ? "Unpublish" : "Publish"}</button>
                <button onClick={() => openEdit(it)} className={ghost} aria-label="Edit"><Pencil size={13} /></button>
                <button onClick={() => remove(it)} className={ghost} aria-label="Delete"><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
