"use client";

import { useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { API, getToken, mediaUrl } from "@/lib/api";

const base =
  "w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-green-500";

export const toForm = (fields, data = {}) =>
  Object.fromEntries(
    Object.entries(fields).map(([k, d]) => [k, d.type === "lines" ? (data[k] || []).join("\n") : data[k] ?? ""])
  );

export default function FieldInput({ def, value, onChange }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const upload = async (file) => {
    setErr("");
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setErr("Image must be 1.5 MB or smaller");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${API}/admin/cms/media`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": file.type },
        body: file,
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.message || "Upload failed");
      onChange(d.value);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const v = value ?? "";
  let input;
  if (def.type === "text") {
    input = <textarea className={base} rows={def.max > 3000 ? 14 : 6} value={v} onChange={(e) => onChange(e.target.value)} />;
  } else if (def.type === "lines") {
    input = <textarea className={base} rows={5} value={v} onChange={(e) => onChange(e.target.value)} />;
  } else if (def.type === "select") {
    input = (
      <select className={base} value={v} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select...</option>
        {def.options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  } else if (def.type === "number") {
    input = <input className={base} type="number" min={def.min} max={def.max} value={v} onChange={(e) => onChange(e.target.value)} />;
  } else if (def.type === "image") {
    const src = mediaUrl(v);
    input = (
      <div className="space-y-2">
        {src && (
          <div className="flex items-start gap-3">
            <img src={src} alt="" className="h-20 rounded-lg border border-slate-700 object-cover" />
            <button type="button" onClick={() => onChange("")} className="text-slate-400 hover:text-white" aria-label="Remove image"><X size={16} /></button>
          </div>
        )}
        <div className="flex gap-2">
          <input className={base} placeholder="Paste an https image link, or upload" value={v.startsWith("media:") ? "" : v} onChange={(e) => onChange(e.target.value)} />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={busy}
            className="flex items-center gap-2 text-sm text-slate-300 hover:text-white border border-slate-700 rounded-lg px-3 shrink-0 disabled:opacity-50">
            <Upload size={14} /> {busy ? "Uploading..." : "Upload"}
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        </div>
        {err && <p className="text-xs text-red-400">{err}</p>}
      </div>
    );
  } else {
    input = <input className={base} type="text" value={v} onChange={(e) => onChange(e.target.value)} placeholder={def.type === "youtube" ? "https://www.youtube.com/watch?v=..." : def.type === "url" ? "https://" : ""} />;
  }

  return (
    <div>
      <label className="text-sm text-slate-300">
        {def.label}{def.required && <span className="text-red-400"> *</span>}
      </label>
      <div className="mt-1">{input}</div>
      {def.max && (def.type === "text" || def.type === "string") && (
        <p className="text-[11px] text-slate-600 mt-1">{String(v).length}/{def.max}</p>
      )}
    </div>
  );
}
