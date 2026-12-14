"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { GitPullRequest, Loader2, CheckCircle2, Circle } from "lucide-react";
import { PageSkeleton, ErrorBox, severityBadge } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api";

const STEPS = [
  "Queued",
  "Downloading the repository",
  "Applying the patch",
  "Validating in the sandbox",
  "Fixing code with AI",
  "Creating the pull request",
];

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function ScanDetail() {
  const { id } = useParams();
  const toast = useToast();
  const [scan, setScan] = useState(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [now, setNow] = useState(Date.now());
  const lastStatus = useRef(null);

  useEffect(() => {
    apiFetch(`/scans/${id}`).then(setScan).catch((e) => setError(e.message));
  }, [id]);

  const job = scan?.patchJob;
  const running = job?.status === "running";

  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(async () => {
      try {
        const d = await apiFetch(`/scans/${id}/patch-status`);
        setScan((s) => ({ ...s, patchJob: d.patchJob, patch: d.patch }));
      } catch {
        /* network blip, try again on the next tick */
      }
    }, 3000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [running, id]);

  useEffect(() => {
    const s = job?.status;
    if (lastStatus.current === "running" && s === "done") toast("Pull request created");
    if (lastStatus.current === "running" && s === "failed") toast("Patch was not created", "error");
    lastStatus.current = s;
  }, [job?.status, toast]);

  const createPatch = async () => {
    setStarting(true);
    try {
      const d = await apiFetch(`/scans/${id}/patch`, { method: "POST" });
      setScan((s) => ({
        ...s,
        patchJob: { status: "running", step: d.job?.step || "Queued", startedAt: new Date().toISOString() },
      }));
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setStarting(false);
    }
  };

  if (error) return <ErrorBox message={error} />;
  if (!scan) return <PageSkeleton />;

  const steps = STEPS.filter((s) => s !== "Fixing code with AI" || job?.ai || job?.step === "Fixing code with AI");
  const currentIdx = Math.max(0, steps.indexOf(job?.step));
  const elapsed = running && job?.startedAt ? Math.max(0, Math.floor((now - new Date(job.startedAt).getTime()) / 1000)) : 0;

  return (
    <div>
      <Link href="/dashboard/scans" className="text-slate-400 hover:text-white text-sm">&larr; All scans</Link>
      <h1 className="text-2xl font-bold text-white mt-2">{scan.repoFullName}</h1>

      {scan.status === "failed" ? (
        <p className="text-red-400 mt-4">Scan failed: {scan.error}</p>
      ) : (
        <>
          <p className="text-slate-400 mb-2">{scan.packagesScanned} packages scanned from {scan.source} &middot; {scan.vulnCount} vulnerabilities</p>
          {scan.source && !scan.source.includes("package-lock.json") && (
            <p className="text-orange-400 text-sm mb-4">No package-lock.json found, so versions are approximate (taken from version ranges).</p>
          )}

          {scan.vulnCount > 0 && (
            <div className="my-4">
              {scan.patch?.prUrl ? (
                <p className="text-green-400">
                  Pull Request #{scan.patch.prNumber} created:{" "}
                  <a href={scan.patch.prUrl} target="_blank" rel="noreferrer" className="underline">{scan.patch.prUrl}</a>
                </p>
              ) : running ? (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 max-w-xl">
                  <div className="flex items-center justify-between">
                    <p className="text-white font-semibold">Creating your patch</p>
                    <span className="text-slate-400 text-sm tabular-nums">{fmt(elapsed)}</span>
                  </div>
                  <ul className="mt-4 space-y-2">
                    {steps.map((s, i) => (
                      <li key={s} className={`flex items-center gap-3 text-sm ${i <= currentIdx ? "text-slate-200" : "text-slate-600"}`}>
                        {i < currentIdx ? <CheckCircle2 size={16} className="text-green-400" />
                          : i === currentIdx ? <Loader2 size={16} className="text-yellow-400 animate-spin" />
                          : <Circle size={16} />}
                        {s}
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-slate-500 mt-4">
                    Validation can take a few minutes. You can leave this page, the patch keeps running and the result appears here.
                  </p>
                </div>
              ) : (
                <>
                  <button onClick={createPatch} disabled={starting}
                    className="flex items-center gap-2 bg-green-500 hover:bg-green-400 disabled:opacity-50 text-slate-950 font-semibold px-4 py-2 rounded-lg">
                    <GitPullRequest size={16} />
                    {starting ? "Starting..." : job?.status === "failed" ? "Try again" : "Create Patch PR"}
                  </button>
                  {job?.status === "failed" && (
                    <div className="mt-3">
                      <p className="text-red-400 text-sm">The last attempt failed. No PR was created.</p>
                      <pre className="text-red-400 mt-1 text-xs whitespace-pre-wrap">{job.error}</pre>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {scan.vulnCount === 0 ? (
            <p className="text-green-400 mt-4">No known vulnerabilities found.</p>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-800">
                    <th className="pb-2">Package</th><th className="pb-2">Installed</th><th className="pb-2">Severity</th>
                    <th className="pb-2">Fixed in</th><th className="pb-2">Type</th><th className="pb-2">Advisory</th>
                  </tr>
                </thead>
                <tbody>
                  {scan.vulnerabilities.map((v, i) => (
                    <tr key={i} className="border-b border-slate-800/60 text-slate-300 align-top">
                      <td className="py-3">{v.packageName}<p className="text-slate-500 text-xs">{v.folder}</p></td>
                      <td>{v.installedVersion}</td>
                      <td><span className={`px-2 py-1 rounded-full text-xs ${severityBadge[v.severity]}`}>{v.severity}</span></td>
                      <td>{v.fixedVersions.length ? v.fixedVersions.join(", ") : "-"}</td>
                      <td>{v.direct ? "Direct" : "Transitive"}</td>
                      <td>
                        <a href={`https://osv.dev/vulnerability/${v.vulnerabilityId}`} target="_blank" rel="noreferrer" className="text-green-400 hover:underline">{v.vulnerabilityId}</a>
                        <p className="text-slate-500 text-xs mt-1 max-w-xs">{v.summary}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

