const PUBLIC = ['/login', '/login/', '/login.js', '/style.css', '/assets/fonts/noto-nastaliq-urdu-regular.woff2', '/assets/fonts/noto-nastaliq-urdu-bold.woff2'];
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const SEC = {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'; style-src 'self'; font-src 'self'; img-src 'self' data: blob:; frame-ancestors 'none'"
};
const out = (body, status = 200, h = {}) => new Response(body, { status, headers: { ...SEC, ...h } });
const json = (o, status, h = {}) => out(JSON.stringify(o), status, { 'Content-Type': 'application/json', ...h });
const go = to => out(null, 302, { Location: to });
const cookie = (v, age) => `__Host-s=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
let ready = false;
async function init(db) {
  if (ready) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, expires INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS attempts(ip TEXT NOT NULL, at INTEGER NOT NULL)')
  ]);
  ready = true;
}
async function verify(pass, stored) {
  const [salt, want] = stored.trim().split(':');
  const key = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
  const bytes = new Uint8Array(salt.match(/../g).map(x => parseInt(x, 16)));
  const got = hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes, iterations: 100000 }, key, 256));
  let diff = got.length ^ want.length;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname, post = req.method === 'POST';
    try {
      if (!env.DB || !env.ADMIN_USER || !env.ADMIN_HASH)
        return out('ویب سائٹ کی ترتیب مکمل نہیں۔ منتظم سے رابطہ کریں۔', 503, { 'Content-Type': 'text/plain; charset=utf-8' });
      if (post && req.headers.get('Origin') !== url.origin) return json({ error: 'forbidden' }, 403);
      await init(env.DB);
      const now = Date.now();
      const raw = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)__Host-s=([a-f0-9]{64})/)?.[1];
      const token = raw && await sha(raw + env.ADMIN_HASH);
      const authed = !!token && !!await env.DB.prepare('SELECT 1 FROM sessions WHERE token=? AND expires>?').bind(token, now).first();

      if (path === '/api/login' && post) {
        const ip = req.headers.get('CF-Connecting-IP') || 'local', since = now - 900000;
        await env.DB.prepare('DELETE FROM attempts WHERE at<=?').bind(since).run();
        const slot = await env.DB.prepare('INSERT INTO attempts(ip,at) SELECT ?1,?2 WHERE (SELECT COUNT(*) FROM attempts WHERE ip=?1 AND at>?3)<5').bind(ip, now, since).run();
        if (!slot.meta.changes) return json({ error: 'limit' }, 429);
        const b = await req.json().catch(() => ({}));
        const passOk = await verify(String(b.password || '').slice(0, 200), env.ADMIN_HASH);
        if (!passOk || b.user !== env.ADMIN_USER) return json({ error: 'bad' }, 401);
        const value = hex(crypto.getRandomValues(new Uint8Array(32)));
        await env.DB.batch([
          env.DB.prepare('DELETE FROM attempts WHERE ip=?').bind(ip),
          env.DB.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
          env.DB.prepare('INSERT INTO sessions(token,expires) VALUES(?,?)').bind(await sha(value + env.ADMIN_HASH), now + 43200000)
        ]);
        return json({ ok: true }, 200, { 'Set-Cookie': cookie(value, 43200) });
      }
      if (path === '/api/logout' && post) {
        if (token) await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(token).run();
        return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
      }
      if (path === '/api/me') return json({ ok: authed }, authed ? 200 : 401);
      if (path === '/logout') return go('/login');
      if (PUBLIC.includes(path)) {
        if (path === '/login' && authed) return go('/');
      } else if (!authed) return go(raw ? '/login?expired=1' : '/login');
      else if (!['/', '/app.js', '/assets/receipt.png'].includes(path)) return go('/');

      // The public login URL is /login, while the actual static file is login.html.
      // Map it explicitly so logout always lands on a real page (never a 404).
      const assetPath = (path === '/login' || path === '/login/') ? '/login.html' : path;
      const res = await env.ASSETS.fetch(new Request(url.origin + assetPath));
      const h = new Headers(res.headers);
      for (const k in SEC) h.set(k, SEC[k]);
      h.delete('ETag');
      return new Response(res.body, { status: res.status, headers: h });
    } catch (e) {
      console.error(e);
      return path.startsWith('/api/') ? json({ error: 'db' }, 500)
        : out('ڈیٹابیس سے رابطہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔', 500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
  }
};
