// npm run check 3   -> checks step 3 and every step before it
import { existsSync } from "node:fs";
import { runChecks } from "./harness.mjs";
import { checks } from "./visible.mjs";

const last = Math.max(...checks.map((check) => check.step));
const step = Number(process.argv[2]);
if (process.argv[2] === undefined || !Number.isInteger(step) || step < 0 || step > last) {
  console.log(`\nWhich step? Example: npm run check 2   (0 to ${last})\n`);
  process.exit(1);
}
if (!existsSync("node_modules/express")) {
  console.log("\nPackages are not installed. Run: npm install\n");
  process.exit(1);
}

const results = await runChecks(process.cwd(), checks.filter((check) => check.step <= step));
const failed = results.filter((result) => !result.ok);

console.log("");
for (const now of [...new Set(results.map((result) => result.step))]) {
  const group = results.filter((result) => result.step === now);
  if (now < step && group.every((result) => result.ok)) {
    console.log(`Step ${now}: still works`);
    continue;
  }
  console.log(`Step ${now}`);
  for (const result of group) console.log(`  ${result.ok ? "PASS " : "TO DO"}  ${result.text}`);
}

if (failed.length === 0) {
  console.log(`\nStep ${step} works on your computer. We will also try it with other data.\nNow save it and send it:`);
  console.log(`  git add .\n  git commit -m "Step ${step} works"\n  git push\n`);
} else {
  const first = failed[0];
  if (/^Your server (can't start|crashed)/.test(first.why)) {
    console.log(`\nNothing can be checked yet.\n  ${first.why}`);
    console.log("  Look in the terminal of your server too, and at the page \"When it breaks\".\n");
    process.exit(1);
  }
  console.log(`\nFix this first: ${first.text}`);
  if (first.step < step) console.log("This belongs to an earlier step. Finish that one first (or a later change broke it).");
  console.log(`  ${first.why}`);
  console.log(`  Read again: ${first.read}`);
  if (first.said?.length) console.log(`  Your server said: ${first.said[0].split("\n")[0].slice(0, 300)}`);
  console.log("");
}
process.exit(failed.length === 0 ? 0 : 1);
