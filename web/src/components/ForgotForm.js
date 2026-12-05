"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import { apiFetch } from "@/lib/api";

const input =
  "w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-green-500";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const d = await apiFetch("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
      setDone(d.message);
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "Cannot reach the server. Is the backend running?" : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Forgot your password?">
      {done ? (
        <p className="bg-green-500/10 text-green-400 text-sm rounded-lg px-3 py-2">{done} The link is valid for 30 minutes.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-slate-400 text-sm">Enter your email and we will send you a link to set a new password.</p>
          {error && <p className="bg-red-500/10 text-red-400 text-sm rounded-lg px-3 py-2">{error}</p>}
          <input className={input} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <button disabled={busy} className="w-full bg-green-500 hover:bg-green-400 disabled:opacity-60 text-slate-950 font-semibold rounded-lg py-2.5">
            {busy ? "Sending..." : "Send reset link"}
          </button>
        </form>
      )}
      <p className="text-center text-sm"><Link href="/login" className="text-green-400 hover:underline">Back to log in</Link></p>
    </AuthShell>
  );
}
