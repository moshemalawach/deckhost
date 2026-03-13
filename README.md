# Deckhost

Self-hosted deck hosting with per-recipient analytics. A lightweight, open-source alternative to DocSend.

## Features

- Serve any static HTML presentation (Reveal.js, etc.)
- Per-recipient trackable links
- Optional password protection per link
- Link expiry and disable controls
- Analytics: slide-by-slide view times, session timeline, slide heatmap
- Dark-themed admin dashboard
- Zero external services — just Bun + SQLite

## Quick Start

```bash
bun install
cp decks.yaml.example decks.yaml
# Edit decks.yaml — set admin_password and point to your deck directories
bun run dev
```

Visit `http://localhost:3000/admin` to log in and create links.

## Configuration

```yaml
server:
  port: 3000
  admin_password: "your-strong-password"

decks:
  my-deck:
    title: "My Presentation"
    path: "/absolute/path/to/deck/directory"
    entry: "index.html"  # optional, defaults to index.html
```

Decks are referenced by absolute path — they are not copied or uploaded. Add as many decks as you need.

## Production

```bash
bun run start
```

Use a reverse proxy (nginx, Caddy) for TLS. Set `X-Forwarded-For` header for accurate IP tracking.

## License

MIT
