// Replaces your src and migrations folders with solved code from your coach.
// Your own work is kept in a branch first.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { join, resolve, sep } from "node:path";

const git = (...args) => spawnSync("git", args, { encoding: "utf8" });
const stop = (text) => {
  console.log(`\n${text}\n`);
  process.exit(1);
};

const given = process.argv[2];
if (!given) stop("Tell me where the solved code is. Example: npm run start-from-here ../solved-step-3");
const from = resolve(process.env.INIT_CWD ?? ".", given); // the folder you typed the command in
if (!existsSync("migrations") || !existsSync("package.json")) stop("Run this inside your project folder.");
if (!existsSync(join(from, "src", "app.js")) || !existsSync(join(from, "migrations"))) stop(`I can't find src/app.js and migrations in "${from}". Unzip the file first and check the path.`);
if (`${realpathSync(from)}${sep}`.startsWith(`${realpathSync(".")}${sep}`)) stop("That is a folder inside your own project. Unzip the solved code next to your project, not in it.");

const status = git("status", "--porcelain");
if (status.status !== 0) stop("This folder is not a Git project.");
if (status.stdout.trim()) stop('You have work that is not saved in Git yet. Save it first:\n  git add .\n  git commit -m "My work so far"\nThen run this again.');

const step = existsSync(join(from, "STEP")) ? readFileSync(join(from, "STEP"), "utf8").trim() : "solved-code";
let branch = `my-work/before-${step}`;
for (let n = 2; git("rev-parse", "--verify", "--quiet", `refs/heads/${branch}`).status === 0; n++) branch = `my-work/before-${step}-${n}`;
if (git("branch", branch).status !== 0) stop("Could not keep a copy of your work, so nothing was changed. Ask your coach.");

for (const folder of ["src", "migrations"]) {
  rmSync(folder, { recursive: true, force: true });
  cpSync(join(from, folder), folder, { recursive: true });
}

console.log(`
Done. You now have the solved code.
Your own work is safe in the branch "${branch}".

Next:
  npm run db:reset
  npm run dev
  git add .
  git commit -m "Start from solved code (${step})"
  git push
`);
