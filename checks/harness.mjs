// Runs checks against a clinic project. Each check gets a fresh, empty database.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Worker } from "node:worker_threads";

const LIMIT_MS = 5000;

/** Thrown by a check when the project does something different from the instructions. */
export class NotYet extends Error {}

export const show = (value) => (value === undefined ? "nothing" : JSON.stringify(value));

const noRoute = (res) => res.status === 404 && Boolean(res.body?.error?.message?.startsWith?.("No route"));

export function expectStatus(res, status, action) {
  if (res.status === status) return;
  const reason = noRoute(res) ? " (there is no such route yet)" : "";
  throw new NotYet(`${action}: expected ${status}, got ${res.status}${reason}. Answer: ${show(res.body)}`);
}
export function expectError(res, status, code, action) {
  if (noRoute(res)) throw new NotYet(`${action}: there is no such route yet. Answer: ${show(res.body)}`);
  expectStatus(res, status, action);
  if (res.body?.error?.code !== code) throw new NotYet(`${action}: expected error.code "${code}", got ${show(res.body)}`);
}
export function expectField(res, field, action) {
  expectError(res, 400, "INVALID", action);
  if (res.body.error.field !== field) throw new NotYet(`${action}: expected error.field "${field}", got ${show(res.body)}`);
}
export function expectList(res, action) {
  expectStatus(res, 200, action);
  if (!Array.isArray(res.body)) throw new NotYet(`${action}: expected a list, got ${show(res.body)}`);
}

const SLOW = "No answer after 5 seconds. Does every route send a response? Is there a loop that never ends?";

async function runOne(check, project) {
  const dir = mkdtempSync(join(tmpdir(), "clinic-check-"));
  const database = join(dir, "test.db");
  // A worker is a fresh start for the project, and we can stop it even in an endless loop.
  const worker = new Worker(new URL("./worker.mjs", import.meta.url), { workerData: { project, database }, stdout: true, stderr: true });
  let said = "";
  let db;
  let timer;
  worker.stderr.on("data", (text) => { said += text; });
  worker.stdout.resume();
  const lines = () => said.split("\n").filter((line) => line.trim() && !/Warning|--trace-warnings/.test(line));
  try {
    const crashed = new Promise((_, no) => {
      worker.once("error", (error) => no(new NotYet(`Your server crashed: ${error?.message ?? error}${error?.code === "EADDRINUSE" ? ". Remove app.listen from app.js: server.js already does that" : ""}`)));
      worker.once("exit", () => no(new NotYet("Your code stopped the server. Is there a process.exit in it?")));
    });
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new NotYet(SLOW)), LIMIT_MS); });
    const start = new Promise((ready) => worker.once("message", ready));
    const work = async () => {
      const { port, broken, where } = await start;
      if (broken) throw new NotYet(`Your server can't start. ${broken}${where ? ` (look at ${where})` : ""}`);
      db = new DatabaseSync(database);
      const api = async (method, path, body) => {
        const res = await fetch(`http://127.0.0.1:${port}${path}`, {
          method,
          headers: body === undefined ? {} : { "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(LIMIT_MS)
        });
        const text = await res.text();
        let json;
        try { json = JSON.parse(text); } catch { json = text.slice(0, 200); }
        return { status: res.status, body: json };
      };
      await check.run({ api, db });
    };
    const working = work();
    working.catch(() => {}); // when "late" or "crashed" wins, this one is left alone
    await Promise.race([working, late, crashed]);
    return { ok: true };
  } catch (error) {
    await new Promise((done) => setTimeout(done, 20)); // let the last error lines arrive
    const why = error.name === "TimeoutError" ? SLOW : error instanceof NotYet ? error.message : `${error.name}: ${error.message}`;
    return { ok: false, why, said: lines() };
  } finally {
    clearTimeout(timer);
    try { db?.close(); } catch { /* already closed */ }
    await worker.terminate();
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows may still hold the file */ }
  }
}

/** Checks may share an id: the criterion passes only when all of them pass. */
export async function runChecks(projectDir, checks) {
  const results = new Map();
  for (const check of checks) {
    const now = await runOne(check, projectDir);
    const before = results.get(check.id);
    if (!before) results.set(check.id, { id: check.id, step: check.step, points: check.points ?? 0, text: check.text, read: check.read, ...now });
    else if (before.ok && !now.ok) Object.assign(before, now, { read: check.read ?? before.read });
  }
  return [...results.values()];
}
