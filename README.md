# Deckhost

Self-hosted deck hosting with per-recipient analytics. A lightweight, open-source alternative to DocSend.

Send your pitch deck, track who views it, which slides they spend time on, and when they come back.

## Features

- **Any static HTML deck** — Reveal.js, Slidev, plain HTML, anything
- **Trackable links** — unique URL per recipient (e.g. `/d/my-deck/lnk_a3xK9m`)
- **Password protection** — optional per-link passwords
- **Link controls** — disable or set expiry on any link
- **Slide analytics** — time spent per slide, slide heatmap, session timeline
- **Admin dashboard** — create links, view analytics, manage everything from your phone
- **No external services** — just Bun + SQLite, runs on a single $5 VM

## Quick Start

```bash
git clone https://github.com/youruser/deckhost.git
cd deckhost
bun install
cp decks.yaml.example decks.yaml
```

Edit `decks.yaml`:

```yaml
server:
  port: 3000
  admin_password: "pick-a-strong-password"

decks:
  my-deck:
    title: "My Pitch Deck"
    path: "/path/to/your/deck"
    entry: "index.html"
```

Start it:

```bash
bun run dev
```

Go to `http://localhost:3000/admin`, log in, create a link, and send it.

## How It Works

1. **Configure** — point `decks.yaml` at your deck directories (any static HTML)
2. **Create links** — in the admin UI, create a named link per recipient
3. **Share** — send them `https://yourdomain.com/d/deck-name/lnk_token`
4. **Track** — see who opened it, which slides they viewed, and for how long

Deckhost serves your deck HTML with an injected tracking snippet that hooks into Reveal.js slide events (or falls back to page load tracking for non-Reveal decks). Analytics are stored locally in SQLite.

## Analytics

Per-link analytics include:

- **Session timeline** — each visit with timestamp, device, IP, duration
- **Slide heatmap** — bar chart showing time spent per slide across all sessions
- **Per-session detail** — expandable view of the exact slide-by-slide journey
- **Accurate timing** — pauses when the tab is hidden, uses `sendBeacon` on close

## Configuration

```yaml
server:
  port: 3000                    # Server port
  admin_password: "secret"      # Protects the /admin dashboard

decks:
  my-deck:
    title: "My Presentation"    # Display name in admin
    path: "/absolute/path"      # Directory containing the deck
    entry: "index.html"         # Entry file (default: index.html)

  another-deck:
    title: "Product Demo"
    path: "/path/to/demo"
```

Decks are referenced by absolute path on disk — they're not copied or uploaded. Add as many as you need. Config is read at startup (restart to pick up changes).

## Production Deployment

```bash
bun run start
```

Put it behind a reverse proxy for TLS. Example with [Caddy](https://caddyserver.com):

```
decks.example.com {
    reverse_proxy localhost:3000
}
```

Caddy handles TLS automatically. Set `X-Forwarded-For` / `X-Real-IP` headers in your proxy for accurate IP tracking.

### Systemd

```ini
[Unit]
Description=Deckhost
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/deckhost
ExecStart=/root/.bun/bin/bun run src/index.ts
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

## Tech Stack

- **Runtime**: [Bun](https://bun.sh)
- **Framework**: [Hono](https://hono.dev)
- **Database**: SQLite (via `bun:sqlite`)
- **Config**: YAML
- **Templates**: Server-rendered HTML (no build step)

## License

MIT
