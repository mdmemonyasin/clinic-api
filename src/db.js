// Opens the database and runs any new migration files. You don't need to change this file.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");

export function openDb(path) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("CREATE TABLE IF NOT EXISTS migrations_done (file TEXT PRIMARY KEY, sql TEXT NOT NULL)");

  const done = new Map(db.prepare("SELECT file, sql FROM migrations_done").all().map((row) => [row.file, row.sql]));
  const files = readdirSync(migrationsDir).filter((file) => file.endsWith(".sql")).sort();

  for (const file of files) {
    const sql = readFileSync(join(migrationsDir, file), "utf8").replaceAll("\r\n", "\n");
    if (done.has(file)) {
      if (done.get(file) === sql) continue;
      db.close();
      throw new Error(`Migration ${file} was changed after it ran, so the change does nothing yet.`);
    }
    if (sql.replace(/--.*/g, "").trim() === "") {
      db.close();
      throw new Error(`Migration ${file} is empty. Write it and save it first.`);
    }
    try {
      db.exec("BEGIN");
      db.exec(sql);
      db.prepare("INSERT INTO migrations_done (file, sql) VALUES (?, ?)").run(file, sql);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      db.close();
      throw new Error(`Migration ${file} failed: ${error.message}`, { cause: error });
    }
  }
  return db;
}
