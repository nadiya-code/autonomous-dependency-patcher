"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { apiFetch } from "@/lib/api";

const input =
  "w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-green-500";

export default function ResetForm() {
  const token = useSearchParams().get("token") || "";
  const router = useRouter();
  const [pw, setPw] = useState({ next: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (pw.next !== pw.confirm) {
      setError("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password: pw.next }) });
      setDone(true);
      setTimeout(() => router.push("/login"), 2500);
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "Cannot reach the server. Is the backend running?" : err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <AuthShell title="Reset password">
        <p className="bg-red-500/10 text-red-400 text-sm rounded-lg px-3 py-2">This reset link is missing its token.</p>
        <p className="text-center text-sm"><Link href="/forgot-password" className="text-green-400 hover:underline">Request a new link</Link></p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Set a new password">
      {done ? (
        <p className="bg-green-500/10 text-green-400 text-sm rounded-lg px-3 py-2">Password updated. Redirecting to log in...</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <p className="bg-red-500/10 text-red-400 text-sm rounded-lg px-3 py-2">{error}</p>}
          <input className={input} type="password" placeholder="New password (min 8 characters)" autoComplete="new-password"
            value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required minLength={8} maxLength={72} />
          <input className={input} type="password" placeholder="Confirm new password" autoComplete="new-password"
            value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required minLength={8} maxLength={72} />
          <button disabled={busy} className="w-full bg-green-500 hover:bg-green-400 disabled:opacity-60 text-slate-950 font-semibold rounded-lg py-2.5">
            {busy ? "Updating..." : "Update password"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
