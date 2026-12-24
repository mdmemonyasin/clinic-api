// The clinic API. You will write almost all your code in this file.
import express from "express";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const publicDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public");

export function createApp({ db }) {
  const app = express();
  app.use(express.json());
  app.use(express.static(publicDir)); // the booking desk page

  app.get("/health", (req, res) => {
    res.json({ ok: true, name: "your name here" });
  });

  // ---- Add your routes below this line ----

  // ---- Keep these last ----
  app.use((req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: `No route for ${req.method} ${req.path}` } });
  });

  app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ error: { code: "BAD_JSON", message: "The body is not correct JSON" } });
    }
    console.error(error);
    res.status(error.status ?? 500).json({ error: { code: "SERVER_ERROR", message: "Something went wrong" } });
  });

  return app;
}
