export function adminLayout(title: string, content: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — Deckhost Admin</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #0E0F18; color: #e0e0e0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; }
    a { color: #646cff; text-decoration: none; }
    a:hover { text-decoration: underline; }
    nav { background: #1a1b2e; padding: 12px 24px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #2a2b3e; }
    nav .brand { font-weight: 700; font-size: 18px; color: #fff; }
    nav .actions a { margin-left: 16px; font-size: 14px; }
    .container { max-width: 1000px; margin: 0 auto; padding: 32px 24px; }
    h1 { font-size: 24px; color: #fff; margin-bottom: 24px; }
    h2 { font-size: 18px; color: #fff; margin-bottom: 16px; margin-top: 32px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    th { text-align: left; padding: 10px 12px; border-bottom: 2px solid #2a2b3e; color: #888; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; }
    td { padding: 10px 12px; border-bottom: 1px solid #1a1b2e; font-size: 14px; }
    tr:hover td { background: #1a1b2e; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
    .badge-green { background: #065f46; color: #6ee7b7; }
    .badge-red { background: #7f1d1d; color: #fca5a5; }
    .badge-yellow { background: #78350f; color: #fcd34d; }
    .card { background: #1a1b2e; border-radius: 12px; padding: 24px; margin-bottom: 24px; }
    .stat { display: inline-block; margin-right: 32px; }
    .stat-value { font-size: 28px; font-weight: 700; color: #fff; }
    .stat-label { font-size: 12px; color: #888; text-transform: uppercase; }
    form.inline { display: flex; gap: 12px; align-items: end; flex-wrap: wrap; }
    label { display: block; font-size: 12px; color: #888; margin-bottom: 4px; }
    input, select { padding: 8px 12px; border-radius: 6px; border: 1px solid #333; background: #0E0F18; color: #fff; font-size: 14px; }
    input:focus { border-color: #646cff; outline: none; }
    button, .btn { padding: 8px 16px; border-radius: 6px; border: none; font-size: 14px; font-weight: 600; cursor: pointer; display: inline-block; }
    .btn-primary { background: #646cff; color: #fff; }
    .btn-primary:hover { background: #535bf2; }
    .btn-danger { background: #7f1d1d; color: #fca5a5; }
    .btn-danger:hover { background: #991b1b; }
    .btn-sm { padding: 4px 10px; font-size: 12px; }
    .muted { color: #666; }
    code { background: #12131f; padding: 2px 6px; border-radius: 4px; font-size: 13px; }
    .heatmap-bar { display: flex; align-items: center; margin-bottom: 6px; }
    .heatmap-label { width: 180px; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .heatmap-track { flex: 1; height: 24px; background: #12131f; border-radius: 4px; overflow: hidden; margin: 0 12px; }
    .heatmap-fill { height: 100%; background: #646cff; border-radius: 4px; min-width: 2px; }
    .heatmap-value { width: 80px; text-align: right; font-size: 13px; color: #888; }
    .session-row { cursor: pointer; }
    .session-row:hover td { background: #1e1f35; }
    .session-detail { display: none; }
    .session-detail.open { display: table-row; }
    .session-detail td { padding: 16px; background: #12131f; }
    .mini-table { width: 100%; margin: 0; }
    .mini-table td { padding: 4px 8px; border-bottom: 1px solid #1a1b2e; font-size: 13px; }
    .mini-table th { font-size: 11px; }
  </style>
</head>
<body>
  <nav>
    <a class="brand" href="/admin">Deckhost</a>
    <div class="actions">
      <a href="/admin">Dashboard</a>
      <a href="/admin/logout">Logout</a>
    </div>
  </nav>
  <div class="container">
    ${content}
  </div>
</body>
</html>`;
}

export function loginPage(error?: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Login — Deckhost Admin</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #0E0F18; color: #e0e0e0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .login-wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; }
    .card { background: #1a1b2e; border-radius: 12px; padding: 40px; max-width: 400px; width: 90%; }
    h1 { font-size: 24px; color: #fff; margin-bottom: 24px; }
    .error { color: #ef4444; font-size: 13px; margin-bottom: 12px; }
    input { width: 100%; padding: 12px 16px; border-radius: 8px; border: 1px solid #333; background: #0E0F18; color: #fff; font-size: 16px; margin-bottom: 16px; outline: none; }
    input:focus { border-color: #646cff; }
    button { width: 100%; padding: 12px; border-radius: 8px; border: none; background: #646cff; color: #fff; font-size: 16px; font-weight: 600; cursor: pointer; }
    button:hover { background: #535bf2; }
  </style>
</head>
<body>
  <div class="login-wrap">
    <div class="card">
      <h1>Deckhost Admin</h1>
      ${error ? `<p class="error">${error}</p>` : ""}
      <form method="POST" action="/admin/login">
        <input type="password" name="password" placeholder="Admin password" autofocus required>
        <button type="submit">Login</button>
      </form>
    </div>
  </div>
</body>
</html>`;
}

export function formatTime(ms: number): string {
  if (!ms || ms <= 0) return "0s";
  if (ms < 1000) return `${ms}ms`;
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleString("en-US", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export function truncateIp(ip: string): string {
  const parts = ip.split(".");
  if (parts.length === 4) return parts.slice(0, 3).join(".") + ".***";
  return ip.substring(0, Math.max(ip.length - 4, 0)) + "****";
}
