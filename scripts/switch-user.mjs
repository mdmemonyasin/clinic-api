// For shared computers: makes Git save this project's work under YOUR name,
// and makes this computer forget the last GitHub login.
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

const git = (args, input) => spawnSync("git", args, { encoding: "utf8", input });

if (git(["rev-parse", "--git-dir"]).status !== 0) {
  console.log("Run this inside your project folder (the one you cloned).");
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const lines = rl[Symbol.asyncIterator]();
const ask = async (question) => {
  process.stdout.write(question);
  const { value } = await lines.next();
  return (value ?? "").trim();
};

console.log("\nThis changes who your work is saved as in THIS project only.\n");
const name = await ask("Your name: ");
const email = await ask("The email on your GitHub account: ");
if (!name || !/^\S+@\S+$/.test(email)) {
  console.log("\nName and email are both needed. Nothing was changed.");
  process.exit(1);
}
git(["config", "--local", "user.name", name]);
git(["config", "--local", "user.email", email]);
console.log(`\nSaved: ${name} <${email}>`);

const forget = await ask("Forget the GitHub login saved on this computer? Say yes on a shared computer. (yes/no): ");
rl.close();
if (/^y/i.test(forget)) {
  git(["credential", "reject"], "protocol=https\nhost=github.com\n\n");
  // On a Mac the login may come from the GitHub CLI. It keeps its own.
  if (spawnSync("gh", ["auth", "status", "--hostname", "github.com"]).status === 0) spawnSync("gh", ["auth", "logout", "--hostname", "github.com"], { stdio: "inherit" });
  console.log("Asked Git to forget the login. The next push will ask you to sign in.");
  console.log("Now also sign out of github.com in the browser if it shows someone else.\n");
} else {
  console.log("Kept the saved login.\n");
}
