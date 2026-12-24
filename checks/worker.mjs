// Starts one copy of the project for one check. Used by harness.mjs.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parentPort, workerData } from "node:worker_threads";

// A syntax error doesn't say where it is, so ask Node to read each file.
function findTypo() {
  const src = join(workerData.project, "src");
  for (const file of readdirSync(src, { recursive: true }).filter((name) => name.endsWith(".js"))) {
    const run = spawnSync(process.execPath, ["--check", join(src, file)], { encoding: "utf8" });
    const line = run.stderr?.match(/:(\d+)\r?\n/)?.[1];
    if (run.status !== 0 && line) return `src/${file}, line ${line}`;
  }
  return "";
}

const at = (file) => import(pathToFileURL(join(workerData.project, "src", file)).href);
try {
  const [app, dbFile] = [await at("app.js"), await at("db.js")];
  if (typeof app.createApp !== "function") throw new Error("src/app.js must export createApp. Did you delete the word export?");
  const db = dbFile.openDb(workerData.database);
  const server = app.createApp({ db }).listen(0, "127.0.0.1", () => parentPort.postMessage({ port: server.address().port }));
} catch (error) {
  setInterval(() => {}, 1000); // stay until the harness has read the message
  parentPort.postMessage({ broken: `${error.name}: ${error.message}`, where: error instanceof SyntaxError ? findTypo() : "" });
}
