import { Database } from "bun:sqlite";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS links (
  id          INTEGER PRIMARY KEY,
  deck_slug   TEXT NOT NULL,
  token       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  password    TEXT,
  expires_at  INTEGER,
  disabled    INTEGER DEFAULT 0,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id          INTEGER PRIMARY KEY,
  token       TEXT NOT NULL UNIQUE,
  link_id     INTEGER NOT NULL REFERENCES links(id),
  started_at  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL,
  ip          TEXT,
  user_agent  TEXT,
  referrer    TEXT,
  device_type TEXT
);

CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY,
  session_id  INTEGER NOT NULL REFERENCES sessions(id),
  slide_index INTEGER NOT NULL,
  slide_title TEXT,
  entered_at  INTEGER NOT NULL,
  duration_ms INTEGER
);

CREATE INDEX IF NOT EXISTS idx_links_token ON links(token);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
CREATE INDEX IF NOT EXISTS idx_sessions_link ON sessions(link_id);
CREATE INDEX IF NOT EXISTS idx_events_session ON events(session_id);
`;

export function initDb(db: Database): void {
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
}

export function openDb(path: string): Database {
  const db = new Database(path, { create: true });
  initDb(db);
  return db;
}

// --- Links ---

interface CreateLinkParams {
  deckSlug: string;
  token: string;
  name: string;
  password: string | null;
  expiresAt: number | null;
}

export function createLink(db: Database, p: CreateLinkParams): number {
  const stmt = db.prepare(
    "INSERT INTO links (deck_slug, token, name, password, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const result = stmt.run(p.deckSlug, p.token, p.name, p.password, p.expiresAt, Date.now());
  return Number(result.lastInsertRowid);
}

export function getLink(db: Database, id: number): any {
  return db.prepare("SELECT * FROM links WHERE id = ?").get(id);
}

export function getLinkByToken(db: Database, token: string): any {
  return db.prepare("SELECT * FROM links WHERE token = ?").get(token);
}

export function listLinks(db: Database, deckSlug: string): any[] {
  return db.prepare("SELECT * FROM links WHERE deck_slug = ? ORDER BY created_at DESC").all(deckSlug);
}

export function disableLink(db: Database, id: number, disabled: boolean): void {
  db.prepare("UPDATE links SET disabled = ? WHERE id = ?").run(disabled ? 1 : 0, id);
}

export function updateLink(db: Database, id: number, updates: { password?: string | null; expiresAt?: number | null; disabled?: boolean }): void {
  if (updates.password !== undefined) {
    db.prepare("UPDATE links SET password = ? WHERE id = ?").run(updates.password, id);
  }
  if (updates.expiresAt !== undefined) {
    db.prepare("UPDATE links SET expires_at = ? WHERE id = ?").run(updates.expiresAt, id);
  }
  if (updates.disabled !== undefined) {
    db.prepare("UPDATE links SET disabled = ? WHERE id = ?").run(updates.disabled ? 1 : 0, id);
  }
}

export function deleteLink(db: Database, id: number): void {
  db.prepare("DELETE FROM events WHERE session_id IN (SELECT id FROM sessions WHERE link_id = ?)").run(id);
  db.prepare("DELETE FROM sessions WHERE link_id = ?").run(id);
  db.prepare("DELETE FROM links WHERE id = ?").run(id);
}

// --- Sessions ---

interface CreateSessionParams {
  token: string;
  linkId: number;
  ip: string;
  userAgent: string;
  referrer: string;
  deviceType: string;
}

export function createSession(db: Database, p: CreateSessionParams): number {
  const now = Date.now();
  const stmt = db.prepare(
    "INSERT INTO sessions (token, link_id, started_at, last_seen, ip, user_agent, referrer, device_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );
  const result = stmt.run(p.token, p.linkId, now, now, p.ip, p.userAgent, p.referrer, p.deviceType);
  return Number(result.lastInsertRowid);
}

export function getSession(db: Database, token: string): any {
  return db.prepare("SELECT * FROM sessions WHERE token = ?").get(token);
}

export function updateSessionLastSeen(db: Database, id: number): void {
  db.prepare("UPDATE sessions SET last_seen = ? WHERE id = ?").run(Date.now(), id);
}

export function getLinkSessions(db: Database, linkId: number): any[] {
  return db.prepare("SELECT * FROM sessions WHERE link_id = ? ORDER BY started_at DESC").all(linkId);
}

// --- Events ---

interface CreateEventParams {
  sessionId: number;
  slideIndex: number;
  slideTitle: string | null;
  enteredAt: number;
}

export function createEvent(db: Database, p: CreateEventParams): number {
  const stmt = db.prepare(
    "INSERT INTO events (session_id, slide_index, slide_title, entered_at) VALUES (?, ?, ?, ?)"
  );
  const result = stmt.run(p.sessionId, p.slideIndex, p.slideTitle, p.enteredAt);
  return Number(result.lastInsertRowid);
}

export function updateEventDuration(db: Database, id: number, durationMs: number): void {
  db.prepare("UPDATE events SET duration_ms = ? WHERE id = ?").run(durationMs, id);
}

export function getSessionEvents(db: Database, sessionId: number): any[] {
  return db.prepare("SELECT * FROM events WHERE session_id = ? ORDER BY entered_at ASC").all(sessionId);
}

// --- Analytics Queries ---

export function getDeckStats(db: Database, deckSlug: string): { totalSessions: number; totalLinks: number; lastViewed: number | null } {
  const links = listLinks(db, deckSlug);
  if (links.length === 0) return { totalSessions: 0, totalLinks: 0, lastViewed: null };
  const linkIds = links.map((l: any) => l.id);
  const placeholders = linkIds.map(() => "?").join(",");
  const row = db.prepare(`SELECT COUNT(*) as cnt, MAX(started_at) as last FROM sessions WHERE link_id IN (${placeholders})`).get(...linkIds) as any;
  return { totalSessions: row.cnt, totalLinks: links.length, lastViewed: row.last };
}

export function getLinkStats(db: Database, linkId: number): { totalSessions: number; totalTime: number; lastViewed: number | null } {
  const sessRow = db.prepare("SELECT COUNT(*) as cnt, MAX(started_at) as last FROM sessions WHERE link_id = ?").get(linkId) as any;
  const timeRow = db.prepare("SELECT COALESCE(SUM(e.duration_ms), 0) as total FROM events e JOIN sessions s ON e.session_id = s.id WHERE s.link_id = ?").get(linkId) as any;
  return { totalSessions: sessRow.cnt, totalTime: timeRow.total, lastViewed: sessRow.last };
}

export function getSlideHeatmap(db: Database, linkId: number): { slideIndex: number; slideTitle: string | null; totalDuration: number; viewCount: number }[] {
  return db.prepare(`
    SELECT e.slide_index as slideIndex, e.slide_title as slideTitle,
           COALESCE(SUM(e.duration_ms), 0) as totalDuration, COUNT(*) as viewCount
    FROM events e JOIN sessions s ON e.session_id = s.id
    WHERE s.link_id = ?
    GROUP BY e.slide_index
    ORDER BY e.slide_index
  `).all(linkId) as any[];
}

// --- Token Generation ---

export function generateToken(prefix: string): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = prefix + "_";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  for (const b of bytes) {
    result += chars[b % chars.length];
  }
  return result;
}
