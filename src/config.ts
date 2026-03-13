import { readFileSync } from "fs";
import yaml from "js-yaml";

export interface DeckConfig {
  title: string;
  path: string;
  entry: string;
}

export interface Config {
  server: {
    port: number;
    admin_password: string;
  };
  decks: Record<string, DeckConfig>;
}

export function loadConfig(path: string): Config {
  const raw = readFileSync(path, "utf-8");
  const doc = yaml.load(raw) as any;

  if (!doc?.server?.admin_password) {
    throw new Error("Config: server.admin_password is required");
  }

  const decks: Record<string, DeckConfig> = {};
  for (const [slug, deck] of Object.entries(doc.decks || {})) {
    const d = deck as any;
    decks[slug] = {
      title: d.title || slug,
      path: d.path,
      entry: d.entry || "index.html",
    };
  }

  return {
    server: {
      port: doc.server.port || 3000,
      admin_password: doc.server.admin_password,
    },
    decks,
  };
}
