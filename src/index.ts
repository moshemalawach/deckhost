import { Hono } from "hono";
import { join } from "path";
import { mkdirSync } from "fs";
import { loadConfig } from "./config";
import { openDb } from "./db";
import { viewerRoutes } from "./routes/viewer";
import { trackingRoutes } from "./routes/tracking";
import { adminRoutes } from "./routes/admin";

// Load config
const configPath = join(import.meta.dir, "../decks.yaml");
const config = loadConfig(configPath);

// Ensure data dir exists and open DB
mkdirSync(join(import.meta.dir, "../data"), { recursive: true });
const db = openDb(join(import.meta.dir, "../data/deckhost.db"));

// Create app
const app = new Hono();

// Mount routes
app.route("/", viewerRoutes(config, db));
app.route("/", trackingRoutes(db));
app.route("/", adminRoutes(config, db));

// Root redirect
app.get("/", (c) => c.redirect("/admin"));

console.log(`Deckhost running on http://localhost:${config.server.port}`);

export default {
  port: config.server.port,
  fetch: app.fetch,
};
