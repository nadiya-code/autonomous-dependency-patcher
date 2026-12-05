"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import GoogleButton from "@/components/GoogleButton";

export default function AuthForm({ mode }) {
  const isRegister = mode === "register";
  const { login, register, loginWithGoogle } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const fail = (err) =>
    setError(err.message === "Failed to fetch" ? "Cannot reach the server. Is the backend running?" : err.message);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isRegister) await register(form.name, form.email, form.password);
      else await login(form.email, form.password);
      router.push("/dashboard");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = async (credential) => {
    setError("");
    setBusy(true);
    try {
      await loginWithGoogle(credential);
      router.push("/dashboard");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const input =
    "w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-green-500";

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[radial-gradient(50%_40%_at_50%_0%,rgba(34,197,94,0.15),transparent)]">
      <form onSubmit={onSubmit} className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-4">
        <Link href="/" className="flex items-center gap-2 justify-center mb-2">
          <ShieldCheck className="text-green-400" size={28} />
          <span className="text-white font-bold text-xl">DependencyGuard</span>
        </Link>
        <h1 className="text-white text-lg font-semibold text-center">
          {isRegister ? "Create your account" : "Welcome back"}
        </h1>

        {error && <p className="bg-red-500/10 text-red-400 text-sm rounded-lg px-3 py-2">{error}</p>}

        <GoogleButton onCredential={onGoogle} text={isRegister ? "signup_with" : "signin_with"} />

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="flex-1 h-px bg-slate-800" /> or with email <span className="flex-1 h-px bg-slate-800" />
        </div>

        {isRegister && (
          <input className={input} name="name" placeholder="Full name" value={form.name} onChange={onChange} required />
        )}
        <input className={input} type="email" name="email" placeholder="Email" value={form.email} onChange={onChange} required />

        <div className="relative">
          <input className={`${input} pr-10`} type={show ? "text" : "password"} name="password"
            placeholder="Password (min 8 characters)" value={form.password} onChange={onChange}
            minLength={8} maxLength={72} required autoComplete={isRegister ? "new-password" : "current-password"} />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        {!isRegister && (
          <div className="text-right -mt-1">
            <Link href="/forgot-password" className="text-xs text-green-400 hover:underline">Forgot password?</Link>
          </div>
        )}

        <button disabled={busy} className="w-full bg-green-500 hover:bg-green-400 disabled:opacity-60 text-slate-950 font-semibold rounded-lg py-2.5 transition">
          {busy ? "Please wait..." : isRegister ? "Register" : "Log in"}
        </button>

        <p className="text-slate-400 text-sm text-center">
          {isRegister ? "Already have an account?" : "New here?"}{" "}
          <Link href={isRegister ? "/login" : "/register"} className="text-green-400 hover:underline">
            {isRegister ? "Log in" : "Register"}
          </Link>
        </p>
      </form>
    </div>
  );
}
