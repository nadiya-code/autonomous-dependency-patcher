import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export default function AuthShell({ title, children }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[radial-gradient(50%_40%_at_50%_0%,rgba(34,197,94,0.15),transparent)]">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-4">
        <Link href="/" className="flex items-center gap-2 justify-center mb-2">
          <ShieldCheck className="text-green-400" size={28} />
          <span className="text-white font-bold text-xl">DependencyGuard</span>
        </Link>
        <h1 className="text-white text-lg font-semibold text-center">{title}</h1>
        {children}
      </div>
    </div>
  );
}
