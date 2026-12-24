// Deletes your practice data. The server makes a fresh database when it starts.
import { rmSync } from "node:fs";

const running = await fetch("http://localhost:3000/health").then(() => true, () => false);
if (running) {
  console.log("The server is still running. Stop it first (Ctrl + C in its terminal), then run this again.");
  process.exit(1);
}

try {
  for (const end of ["", "-journal", "-wal", "-shm"]) rmSync(`data/clinic.db${end}`, { force: true });
  console.log("Practice data deleted. Start the server again: npm run dev");
} catch {
  console.log("Could not delete the data. Stop the server first (Ctrl + C), then try again.");
  process.exitCode = 1;
}
