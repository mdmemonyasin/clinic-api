// Starts the server. You don't need to change this file.
import { createApp } from "./app.js";
import { openDb } from "./db.js";

const port = Number(process.env.PORT ?? 3000);

let db;
try {
  db = openDb("data/clinic.db");
} catch (error) {
  console.error(`\n${error.message}`);
  if (/constraint failed|after it ran/.test(error.message)) {
    console.error("To run it on fresh practice data: stop the server, run: npm run db:reset, and start again.\n");
  } else {
    console.error("Correct that file, then stop the server and start it again.\n");
  }
  process.exit(1);
}

const server = createApp({ db }).listen(port, () => {
  console.log(`\nClinic is running. Open http://localhost:${port}\n`);
});
server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`\nPort ${port} is busy. The server may already be running in another terminal. Close that one first.\n`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
