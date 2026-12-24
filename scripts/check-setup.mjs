// Says what is ready and what is missing on this computer. Works before "npm install".
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";

const git = (...args) => {
  const run = spawnSync("git", args, { encoding: "utf8" });
  return run.status === 0 ? run.stdout.trim() : null;
};
let missing = 0;
const say = (ok, good, bad) => {
  if (!ok) missing++;
  console.log(ok ? `  OK       ${good}` : `  MISSING  ${bad}`);
};

console.log("\nChecking this computer...\n");

const major = Number(process.versions.node.split(".")[0]);
say(major >= 24, `Node ${process.versions.node}`, `Node 24 is needed, you have ${process.versions.node}. Install the LTS version from nodejs.org, then open a new terminal.`);

const hasGit = git("--version");
say(hasGit, hasGit, "Git is not installed. Install it from git-scm.com, then open a new terminal.");

if (hasGit) {
  const name = git("config", "user.name");
  const email = git("config", "user.email");
  say(name && email, `Git will save your work as ${name} <${email}>. Is this you? If not: npm run switch-user`, "Git doesn't know your name yet. Run: npm run switch-user");
  const remote = git("remote", "get-url", "origin");
  say(remote, `Your project on GitHub: ${remote?.replace(/\/\/[^@/]*@/, "//")}`, "This folder is not connected to GitHub. Get it with git clone (step 0, part 2), don't download the ZIP.");
}

say(existsSync("node_modules/express"), "Packages are installed", "Packages are not installed. Run: npm install");

try {
  mkdirSync("data", { recursive: true });
  writeFileSync("data/.try", "ok");
  rmSync("data/.try");
  say(true, "This folder can save files");
} catch {
  say(false, "", "This folder can't save files. Move the project to your Documents folder.");
}

const portFree = await new Promise((done) => {
  const test = createServer().once("error", () => done(false)).once("listening", () => test.close(() => done(true)));
  test.listen(3000);
});
console.log(portFree ? "  OK       Port 3000 is free" : "  NOTE     Port 3000 is busy. That's fine if your server is running.");

console.log(missing === 0 ? "\nAll set. Run: npm run dev\n" : `\n${missing} thing(s) to fix. Start with the first one, then run this again.\n`);
process.exitCode = missing === 0 ? 0 : 1;
