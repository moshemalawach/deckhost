import { Hono } from "hono";
import type { Database } from "bun:sqlite";
import { getLinkByToken, getSession, createSession, createEvent, updateEventDuration, updateSessionLastSeen, generateToken } from "../db";
import { parseDeviceType } from "./viewer";

export function trackingRoutes(db: Database): Hono {
  const app = new Hono();

  // Create a new session
  app.post("/t/:linkToken/session", async (c) => {
    const linkToken = c.req.param("linkToken");
    const link = getLinkByToken(db, linkToken);
    if (!link) return c.json({ error: "invalid link" }, 404);

    const body = await c.req.json<{ referrer?: string }>();
    const ua = c.req.header("user-agent") || "";
    const ip = c.req.header("x-forwarded-for")?.split(",")[0]?.trim()
      || c.req.header("x-real-ip")
      || "unknown";

    const sessionToken = generateToken("sess");
    createSession(db, {
      token: sessionToken,
      linkId: link.id,
      ip,
      userAgent: ua,
      referrer: body.referrer || "",
      deviceType: parseDeviceType(ua),
    });

    return c.json({ session_id: sessionToken });
  });

  // Record a slide event
  app.post("/t/:linkToken/event", async (c) => {
    const linkToken = c.req.param("linkToken");
    const link = getLinkByToken(db, linkToken);
    if (!link) return c.json({ error: "invalid link" }, 404);

    const body = await c.req.json<{
      session_id: string;
      slide_index: number;
      slide_title?: string;
      prev_duration_ms?: number;
      prev_event_id?: number;
    }>();

    // Validate session belongs to this link
    const session = getSession(db, body.session_id);
    if (!session || session.link_id !== link.id) {
      return c.json({ error: "invalid session" }, 403);
    }

    // Update duration of previous event if provided
    if (body.prev_event_id && body.prev_duration_ms) {
      updateEventDuration(db, body.prev_event_id, body.prev_duration_ms);
    }

    updateSessionLastSeen(db, session.id);

    const eventId = createEvent(db, {
      sessionId: session.id,
      slideIndex: body.slide_index,
      slideTitle: body.slide_title || null,
      enteredAt: Date.now(),
    });

    return c.json({ event_id: eventId });
  });

  return app;
}
