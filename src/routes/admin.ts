import { Hono } from "hono";
import type { Database } from "bun:sqlite";
import type { Config } from "../config";
import { adminAuth, setAdminCookie, clearAdminCookie } from "../middleware/auth";
import { listLinks, createLink, getLinkByToken, disableLink, deleteLink, getDeckStats, getLinkStats, getLinkSessions, getSessionEvents, getSlideHeatmap, generateToken } from "../db";
import { adminLayout, loginPage, formatTime, formatDate, truncateIp } from "../templates/layout";

export function adminRoutes(config: Config, db: Database): Hono {
  const app = new Hono();

  // Apply auth middleware
  app.use("*", adminAuth(config.server.admin_password));

  // --- Login ---
  app.get("/admin/login", (c) => c.html(loginPage()));

  app.post("/admin/login", async (c) => {
    const body = await c.req.parseBody();
    const password = body["password"] as string;
    if (password === config.server.admin_password) {
      setAdminCookie(c, config.server.admin_password);
      return c.redirect("/admin");
    }
    return c.html(loginPage("Incorrect password"), 401);
  });

  app.get("/admin/logout", (c) => {
    clearAdminCookie(c);
    return c.redirect("/admin/login");
  });

  // --- Dashboard ---
  app.get("/admin", (c) => {
    const deckSlugs = Object.keys(config.decks);
    let rows = "";
    for (const slug of deckSlugs) {
      const deck = config.decks[slug];
      const stats = getDeckStats(db, slug);
      rows += `<tr>
        <td><a href="/admin/deck/${slug}">${deck.title}</a></td>
        <td>${stats.totalLinks}</td>
        <td>${stats.totalSessions}</td>
        <td>${stats.lastViewed ? formatDate(stats.lastViewed) : '<span class="muted">Never</span>'}</td>
      </tr>`;
    }

    return c.html(adminLayout("Dashboard", `
      <h1>Dashboard</h1>
      <table>
        <thead><tr><th>Deck</th><th>Links</th><th>Views</th><th>Last Viewed</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4" class="muted">No decks configured</td></tr>'}</tbody>
      </table>
    `));
  });

  // --- Deck Detail ---
  app.get("/admin/deck/:deckSlug", (c) => {
    const deckSlug = c.req.param("deckSlug");
    const deck = config.decks[deckSlug];
    if (!deck) return c.notFound();

    const links = listLinks(db, deckSlug);
    let rows = "";
    for (const link of links) {
      const stats = getLinkStats(db, link.id);
      const status = link.disabled
        ? '<span class="badge badge-red">Disabled</span>'
        : (link.expires_at && link.expires_at < Date.now())
          ? '<span class="badge badge-yellow">Expired</span>'
          : '<span class="badge badge-green">Active</span>';

      const viewerUrl = `/d/${deckSlug}/${link.token}`;
      rows += `<tr>
        <td><a href="/admin/link/${link.token}">${link.name}</a></td>
        <td><code>${link.token}</code> <button class="btn btn-sm btn-primary" onclick="navigator.clipboard.writeText(location.origin+'${viewerUrl}');this.textContent='Copied!';setTimeout(()=>this.textContent='Copy',1500)">Copy</button></td>
        <td>${link.password ? "Yes" : "No"}</td>
        <td>${stats.totalSessions}</td>
        <td>${stats.lastViewed ? formatDate(stats.lastViewed) : '<span class="muted">—</span>'}</td>
        <td>${status}</td>
        <td>
          <form method="POST" action="/admin/deck/${deckSlug}/links/${link.id}" style="display:inline;">
            <input type="hidden" name="disabled" value="${link.disabled ? "0" : "1"}">
            <button class="btn btn-sm ${link.disabled ? "btn-primary" : "btn-danger"}">${link.disabled ? "Enable" : "Disable"}</button>
          </form>
          <form method="POST" action="/admin/deck/${deckSlug}/links/${link.id}/delete" style="display:inline; margin-left: 4px;"
                onsubmit="return confirm('Delete link ${link.name}? This removes all analytics data.')">
            <button class="btn btn-sm btn-danger">Delete</button>
          </form>
        </td>
      </tr>`;
    }

    return c.html(adminLayout(deck.title, `
      <h1>${deck.title}</h1>
      <p class="muted" style="margin-bottom: 24px;">Viewer URL: <code>/d/${deckSlug}/&lt;token&gt;</code></p>

      <h2>Create Link</h2>
      <div class="card">
        <form method="POST" action="/admin/deck/${deckSlug}/links" class="inline">
          <div><label>Name (e.g. investor name)</label><input type="text" name="name" required placeholder="Sequoia"></div>
          <div><label>Password (optional)</label><input type="password" name="password" placeholder="Leave blank for none"></div>
          <div><label>Expires</label><input type="date" name="expires_at"></div>
          <div style="padding-top: 18px;"><button class="btn btn-primary" type="submit">Create Link</button></div>
        </form>
      </div>

      <h2>Links</h2>
      <table>
        <thead><tr><th>Name</th><th>Token</th><th>Password</th><th>Views</th><th>Last Viewed</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="7" class="muted">No links yet</td></tr>'}</tbody>
      </table>
    `));
  });

  // --- Create Link ---
  app.post("/admin/deck/:deckSlug/links", async (c) => {
    const deckSlug = c.req.param("deckSlug");
    if (!config.decks[deckSlug]) return c.notFound();

    const body = await c.req.parseBody();
    const name = body["name"] as string;
    const password = body["password"] as string;
    const expiresStr = body["expires_at"] as string;

    const hashedPw = password ? await Bun.password.hash(password) : null;
    const expiresAt = expiresStr ? new Date(expiresStr).getTime() : null;

    createLink(db, {
      deckSlug,
      token: generateToken("lnk"),
      name,
      password: hashedPw,
      expiresAt,
    });

    return c.redirect(`/admin/deck/${deckSlug}`);
  });

  // --- Update Link ---
  app.post("/admin/deck/:deckSlug/links/:id", async (c) => {
    const id = parseInt(c.req.param("id"));
    const body = await c.req.parseBody();

    if (body["disabled"] !== undefined) {
      disableLink(db, id, body["disabled"] === "1");
    }

    return c.redirect(`/admin/deck/${c.req.param("deckSlug")}`);
  });

  // --- Delete Link ---
  app.post("/admin/deck/:deckSlug/links/:id/delete", (c) => {
    const id = parseInt(c.req.param("id"));
    deleteLink(db, id);
    return c.redirect(`/admin/deck/${c.req.param("deckSlug")}`);
  });

  // --- Link Analytics ---
  app.get("/admin/link/:linkToken", (c) => {
    const linkToken = c.req.param("linkToken");
    const link = getLinkByToken(db, linkToken);
    if (!link) return c.notFound();

    const deck = config.decks[link.deck_slug];
    const stats = getLinkStats(db, link.id);
    const sessions = getLinkSessions(db, link.id);
    const heatmap = getSlideHeatmap(db, link.id);
    const maxDuration = Math.max(...heatmap.map((h: any) => h.totalDuration), 1);

    let content = `
      <h1>Analytics: ${link.name}</h1>
      <p class="muted" style="margin-bottom: 4px;">Deck: ${deck?.title || link.deck_slug}</p>
      <p class="muted" style="margin-bottom: 24px;">URL: <code>/d/${link.deck_slug}/${link.token}</code> <button class="btn btn-sm btn-primary" onclick="navigator.clipboard.writeText(location.origin+'/d/${link.deck_slug}/${link.token}');this.textContent='Copied!';setTimeout(()=>this.textContent='Copy Link',1500)">Copy Link</button></p>

      <div class="card">
        <div class="stat"><div class="stat-value">${stats.totalSessions}</div><div class="stat-label">Sessions</div></div>
        <div class="stat"><div class="stat-value">${formatTime(stats.totalTime)}</div><div class="stat-label">Total Time</div></div>
        <div class="stat"><div class="stat-value">${stats.lastViewed ? formatDate(stats.lastViewed) : "—"}</div><div class="stat-label">Last Viewed</div></div>
      </div>`;

    // Slide heatmap
    if (heatmap.length > 0) {
      content += `<h2>Slide Heatmap</h2><div class="card">`;
      for (const h of heatmap) {
        const pct = Math.round(((h as any).totalDuration / maxDuration) * 100);
        const label = (h as any).slideTitle || `Slide ${(h as any).slideIndex + 1}`;
        content += `<div class="heatmap-bar">
          <div class="heatmap-label" title="${label}">${label}</div>
          <div class="heatmap-track"><div class="heatmap-fill" style="width: ${pct}%;"></div></div>
          <div class="heatmap-value">${formatTime((h as any).totalDuration)} (${(h as any).viewCount}x)</div>
        </div>`;
      }
      content += `</div>`;
    }

    // Session timeline
    content += `<h2>Sessions</h2><table>
      <thead><tr><th>Date</th><th>IP</th><th>Device</th><th>Duration</th><th>Slides</th></tr></thead><tbody>`;

    for (const sess of sessions) {
      const events = getSessionEvents(db, sess.id);
      const totalMs = events.reduce((sum: number, e: any) => sum + (e.duration_ms || 0), 0);
      const slideCount = new Set(events.map((e: any) => e.slide_index)).size;

      content += `<tr class="session-row" onclick="this.nextElementSibling.classList.toggle('open')">
        <td>${formatDate(sess.started_at)}</td>
        <td>${truncateIp(sess.ip || "unknown")}</td>
        <td>${sess.device_type}</td>
        <td>${formatTime(totalMs)}</td>
        <td>${slideCount} slides</td>
      </tr>
      <tr class="session-detail">
        <td colspan="5">
          <table class="mini-table">
            <tr><th>Slide</th><th>Title</th><th>Duration</th></tr>
            ${events.map((e: any) => `<tr><td>${e.slide_index + 1}</td><td>${e.slide_title || "—"}</td><td>${e.duration_ms ? formatTime(e.duration_ms) : "—"}</td></tr>`).join("")}
          </table>
          <p class="muted" style="margin-top: 8px; font-size: 12px;">UA: ${sess.user_agent?.substring(0, 80) || "—"} &bull; Referrer: ${sess.referrer || "direct"}</p>
        </td>
      </tr>`;
    }

    content += `</tbody></table>`;

    return c.html(adminLayout(`Analytics: ${link.name}`, content));
  });

  return app;
}
