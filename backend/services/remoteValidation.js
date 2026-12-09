const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const { promisify } = require("util");

const exec = promisify(execFile);
const pending = new Map();

const SAFE_DIR = /^[A-Za-z0-9._\-\/ ]+$/;
const OK = new Set(["passed", "skipped", "unknown"]);

const STAGES = {
  10: "npm install",
  20: "npm test",
  30: "npm run build",
  40: "folder not found",
  96: "lockfile upload failed",
  97: "validation source could not be fetched",
  124: "timeout (7 min)",
};

exports.getPending = (id) => pending.get(id);

exports.completeRun = (entry, body) => {
  const code = Number(body.exitCode);
  const log = String(body.log || "").slice(-6000);

  if (code === 0) {
    entry.finish({
      ok: true,
      tests: OK.has(body.tests) ? body.tests : "unknown",
      build: OK.has(body.build) ? body.build : "unknown",
      log,
    });
  } else {
    entry.finish({
      ok: false,
      stage: STAGES[code] || `validation runner error (exit ${code})`,
      log,
    });
  }
};

exports.runRemote = async (hostDir, folder, timeoutMs) => {
  const url = (process.env.PUBLIC_API_URL || "").replace(/\/$/, "");
  const repo = (process.env.RUNNER_REPO || "").trim();
  const pat = process.env.RUNNER_PAT;

  // Check required environment variables
  if (!url || !repo || !pat) {
    return {
      ok: false,
      stage: "remote validation is not configured",
      log: "Set PUBLIC_API_URL, RUNNER_REPO and RUNNER_PAT.",
    };
  }

  // RUNNER_REPO must be owner/repository, not a full GitHub URL
  if (
    repo.startsWith("https://") ||
    repo.startsWith("http://") ||
    repo.split("/").length !== 2
  ) {
    return {
      ok: false,
      stage: "invalid RUNNER_REPO configuration",
      log: "Set RUNNER_REPO to owner/repository format, for example: nadiya-code/dependencyguard-runner",
    };
  }

  const dir = folder === "(root)" ? "." : folder;

  if (
    dir !== "." &&
    (!SAFE_DIR.test(dir) || dir.split("/").includes(".."))
  ) {
    return {
      ok: false,
      stage: "unsupported folder name",
      log: "",
    };
  }

  const runId = crypto.randomBytes(12).toString("hex");
  const token = crypto.randomBytes(32).toString("hex");

  const tgz = path.join(os.tmpdir(), `dg-run-${runId}.tgz`);

  try {
    await exec("tar", [
      "-czf",
      tgz,
      "--exclude=node_modules",
      "-C",
      hostDir,
      ".",
    ]);
  } catch (error) {
    return {
      ok: false,
      stage: "could not package validation source",
      log: String(error.message || error).slice(-6000),
    };
  }

  return new Promise((resolve) => {
    let timer;

    const entry = {
      token,
      tgz,
      hostDir,
      dir,
      fetched: false,
      done: false,
    };

    entry.finish = (result) => {
      if (entry.done) return;

      entry.done = true;

      clearTimeout(timer);
      pending.delete(runId);

      fs.rm(tgz, { force: true }).catch(() => {});

      resolve(result);
    };

    timer = setTimeout(
      () =>
        entry.finish({
          ok: false,
          stage: "timeout waiting for the validation runner",
          log: "",
        }),
      timeoutMs
    );

    pending.set(runId, entry);

    const workflowUrl =
      `https://api.github.com/repos/${repo}` +
      `/actions/workflows/validate.yml/dispatches`;

    console.log("Starting GitHub Actions validation.");
    console.log("Runner repository:", repo);
    console.log("Runner branch:", process.env.RUNNER_REF || "main");

    fetch(workflowUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pat}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ref: process.env.RUNNER_REF || "main",
        inputs: {
          run_id: runId,
          dir,
          token,
          api_url: url,
        },
      }),
    })
      .then(async (res) => {
        if (res.status !== 204) {
          const details = await res.text();

          console.error(
            "GitHub Actions dispatch failed:",
            res.status,
            details
          );

          entry.finish({
            ok: false,
            stage: `could not start the validation runner (GitHub ${res.status})`,
            log: details.slice(-6000),
          });

          return;
        }

        console.log("GitHub Actions workflow dispatched successfully.");
      })
      .catch((error) => {
        console.error("GitHub Actions dispatch error:", error);

        entry.finish({
          ok: false,
          stage: "could not reach GitHub to start validation",
          log: String(error.message || error).slice(-6000),
        });
      });
  });
};