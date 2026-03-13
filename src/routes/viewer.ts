import { Hono } from "hono";
import { readFileSync, existsSync } from "fs";
import { join, resolve, extname } from "path";
import { getCookie, setCookie } from "hono/cookie";
import type { Database } from "bun:sqlite";
import type { Config } from "../config";
import { getLinkByToken } from "../db";

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html", ".css": "text/css", ".js": "application/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".gif": "image/gif", ".ico": "image/x-icon", ".woff": "font/woff",
  ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
  ".mp4": "video/mp4", ".webm": "video/webm", ".pdf": "application/pdf",
};

function getMime(filepath: string): string {
  return MIME_TYPES[extname(filepath).toLowerCase()] || "application/octet-stream";
}

function loadTemplate(name: string): string {
  return readFileSync(join(import.meta.dir, `../templates/${name}`), "utf-8");
}

// Read tracker.js once at import time
const TRACKER_SCRIPT = readFileSync(join(import.meta.dir, "../../tracker.js"), "utf-8");

function isLinkValid(link: any): boolean {
  if (link.disabled) return false;
  if (link.expires_at && link.expires_at < Date.now()) return false;
  return true;
}

export function parseDeviceType(ua: string): string {
  if (/mobile|android|iphone|ipad/i.test(ua)) {
    return /ipad|tablet/i.test(ua) ? "tablet" : "mobile";
  }
  return "desktop";
}

export function viewerRoutes(config: Config, db: Database): Hono {
  const app = new Hono();

  // Serve static assets for a deck
  app.get("/d/:deckSlug/:linkToken/assets/*", (c) => {
    const deckSlug = c.req.param("deckSlug");
    const linkToken = c.req.param("linkToken");
    const deck = config.decks[deckSlug];
    if (!deck) return c.notFound();

    const link = getLinkByToken(db, linkToken);
    if (!link || !isLinkValid(link)) return c.notFound();

    // Extract the path after /assets/
    const url = new URL(c.req.url);
    const prefix = `/d/${deckSlug}/${linkToken}/assets/`;
    const relativePath = decodeURIComponent(url.pathname.slice(prefix.length));

    // Path traversal protection
    const deckRoot = resolve(deck.path);
    const filePath = resolve(join(deck.path, relativePath));
    if (!filePath.startsWith(deckRoot + "/") && filePath !== deckRoot) {
      return c.text("Forbidden", 403);
    }

    if (!existsSync(filePath)) return c.notFound();

    const file = Bun.file(filePath);
    return new Response(file, {
      headers: {
        "Content-Type": getMime(filePath),
        "Cache-Control": "public, max-age=3600",
      },
    });
  });

  // Password auth submission
  app.post("/d/:deckSlug/:linkToken/auth", async (c) => {
    const deckSlug = c.req.param("deckSlug");
    const linkToken = c.req.param("linkToken");
    const link = getLinkByToken(db, linkToken);
    const deck = config.decks[deckSlug];

    if (!link || !deck || !isLinkValid(link)) {
      return c.html(loadTemplate("gone.html"), 410);
    }

    const body = await c.req.parseBody();
    const password = body["password"] as string;

    if (!link.password || await Bun.password.verify(password, link.password)) {
      setCookie(c, `dk_${linkToken}`, "1", {
        httpOnly: true,
        sameSite: "Lax",
        maxAge: 86400,
        path: `/d/${deckSlug}/${linkToken}`,
      });
      return c.redirect(`/d/${deckSlug}/${linkToken}`);
    }

    // Wrong password
    let html = loadTemplate("password.html");
    html = html.replace("{{DECK_TITLE}}", deck.title);
    html = html.replace("{{AUTH_URL}}", `/d/${deckSlug}/${linkToken}/auth`);
    html = html.replace("{{ERROR}}", '<p class="error">Incorrect password. Please try again.</p>');
    return c.html(html, 401);
  });

  // Main deck viewer
  app.get("/d/:deckSlug/:linkToken", (c) => {
    const deckSlug = c.req.param("deckSlug");
    const linkToken = c.req.param("linkToken");
    const deck = config.decks[deckSlug];
    if (!deck) return c.notFound();

    const link = getLinkByToken(db, linkToken);
    if (!link || !isLinkValid(link)) {
      return c.html(loadTemplate("gone.html"), 410);
    }

    // Check password gate
    if (link.password) {
      const authCookie = getCookie(c, `dk_${linkToken}`);
      if (authCookie !== "1") {
        let html = loadTemplate("password.html");
        html = html.replace("{{DECK_TITLE}}", deck.title);
        html = html.replace("{{AUTH_URL}}", `/d/${deckSlug}/${linkToken}/auth`);
        html = html.replace("{{ERROR}}", "");
        return c.html(html);
      }
    }

    // Read and serve the deck HTML with rewritten asset paths and injected tracker
    const entryPath = join(deck.path, deck.entry);
    let html = readFileSync(entryPath, "utf-8");

    // Rewrite relative asset paths to go through our proxy
    // Matches href, src, data-background-image, and other data-* URL attributes
    const assetBase = `/d/${deckSlug}/${linkToken}/assets`;
    html = html.replace(/((?:href|src|data-background-image|data-background-video|data-src))="(?!https?:\/\/|\/\/|data:|#|\/)([^"]+)"/g, (_match, attr, path) => {
      return `${attr}="${assetBase}/${path}"`;
    });

    // Inject tracker before </body>
    const trackerHtml = `<script>window.__DECKHOST_TOKEN="${linkToken}";window.__DECKHOST_TRACK_URL="/t/${linkToken}";</script>\n<script>${TRACKER_SCRIPT}</script>`;
    html = html.replace("</body>", `${trackerHtml}\n</body>`);

    return c.html(html);
  });

  return app;
}
