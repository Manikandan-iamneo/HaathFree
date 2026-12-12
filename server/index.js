// HaathFree server: static pages, the voice-turn APIs and one live event
// stream that keeps the rider, customer and ops screens in step.
// Node built-ins only: no npm install, no API keys needed.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import * as P from './platform.js';
import { understandRider, understandCustomer, pickBest } from './understand.js';
import { riderTurn, customerTurn, customerQuick, offerReadout, messageReadout, resetSessions, CUSTOMER_KEYS } from './rider-policy.js';
import { upiConfig } from './upi.js';
import * as sarvam from './sarvam.js';
import * as gemini from './gemini.js';
import { attachLive } from './live.js';
import { startAdk, adkReady } from './adk.js';
import { acceptWebSocket } from './ws.js';

const PORT = Number(process.env.PORT || 3000);
const PUBLIC = join(process.cwd(), 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};
const PAGES = { '/': '/index.html', '/rider': '/rider.html', '/customer': '/customer.html', '/ops': '/ops.html', '/gemini': '/gemini.html' };
const RIDER = 'r1';

// ---------------------------------------------------------------- live events
const clients = new Set(); // { res, role }

function send(res, type, data) {
  res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
}

P.onEvent((ev) => {
  for (const c of clients) {
    const payload = { event: ev, snapshot: P.snapshot(c.role, RIDER) };
    if (c.role === 'rider') {
      if (ev.type === 'offer') payload.say = offerReadout(ev.riderId);
      if (ev.type === 'message' && ev.to === 'rider') payload.say = messageReadout(ev.riderId, ev.message);
    }
    send(c.res, 'update', payload);
  }
});

// ---------------------------------------------------------------- helpers
function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readBody(req, limit = 64 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw Object.assign(new Error('Body too large'), { status: 413 });
    chunks.push(c);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }); }
}

const role = (req) => {
  const r = new URL(req.url, 'http://x').searchParams.get('role');
  return ['rider', 'customer', 'ops'].includes(r) ? r : 'ops';
};

const candidates = (b) => {
  const list = Array.isArray(b.alternatives) && b.alternatives.length ? b.alternatives : [b.text];
  return list.filter((x) => typeof x === 'string').slice(0, 5);
};

// Off-script words that no template covers: with a Sarvam key, translate them
// before they are sent, so the other person reads their own language. Any
// failure (no key, slow network) falls back to sending the words as spoken.
async function translateFree(text, from, to) {
  if (!sarvam.enabled() || !text || !from || !to || from === to) return null;
  try {
    const t = await sarvam.translate(text, from, to, { timeoutMs: 4000 });
    return t.text ? { lang: to, text: t.text, provider: 'sarvam' } : null;
  } catch (e) {
    console.warn(`translation skipped: ${e.message}`);
    return null;
  }
}

function currentOrder(orderId) {
  const r = P.getRider(RIDER);
  const o = orderId ? P.getOrder(String(orderId)) : P.activeOrder(r);
  return o && o.riderId === RIDER ? o : null;
}

// ---------------------------------------------------------------- routes
const routes = {
  'GET /api/health': (req, res) => json(res, 200, { ok: true }),

  'GET /api/config': (req, res) => json(res, 200, {
    sarvam: sarvam.enabled(),
    gemini: { enabled: gemini.enabled(), model: gemini.model(), location: gemini.location(), engine: gemini.liveTarget().engine },
    upi: { demo: upiConfig().demo },
    note: sarvam.enabled() ? 'Sarvam translation is on.' : 'SARVAM_API_KEY not set: using built-in templates and the browser\'s speech. Everything still works.',
  }),

  'GET /api/state': (req, res) => json(res, 200, P.snapshot(role(req), RIDER)),

  'GET /api/events': (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    const client = { res, role: role(req) };
    send(res, 'hello', { snapshot: P.snapshot(client.role, RIDER) });
    clients.add(client);
    const ping = setInterval(() => res.write(': ping\n\n'), 20000);
    req.on('close', () => { clearInterval(ping); clients.delete(client); });
  },

  // The rider spoke (or typed / tapped an example).
  'POST /api/rider/turn': async (req, res) => {
    const b = await readBody(req);
    const r = P.getRider(RIDER);
    if (['hi', 'ta', 'en'].includes(b.lang) && b.lang !== r.lang) P.setRiderLang(r, b.lang);
    const u = pickBest(candidates(b), understandRider, r.lang);
    // "Tell the customer <words we have no template for>": translate the words first.
    const o = currentOrder();
    if (o && u.marker && u.freeText && (u.freeWanted || (!u.postIntents.length && u.slots.minutes == null))) {
      u.freeTranslation = await translateFree(u.freeText, u.lang, o.customerLang);
    }
    // Same language on both sides: the words need no translation to go as said.
    if (o) u.sameLang = u.lang === o.customerLang;
    const out = riderTurn(RIDER, u);
    json(res, 200, { ...out, snapshot: P.snapshot('rider', RIDER) });
  },

  'POST /api/rider/lang': async (req, res) => {
    const { lang } = await readBody(req);
    if (!['hi', 'ta', 'en'].includes(lang)) return json(res, 400, { error: 'lang must be hi, ta or en' });
    P.setRiderLang(P.getRider(RIDER), lang);
    json(res, 200, { ok: true });
  },

  // The customer spoke, typed or tapped a quick reply.
  'POST /api/customer/reply': async (req, res) => {
    const b = await readBody(req);
    const o = currentOrder(b.orderId);
    // After delivery the customer can still say thanks; nothing else goes to the rider.
    const thanksAfter = o && o.status === 'delivered' && b.intent === 'thanks';
    if (!o || (['offered', 'rejected', 'delivered'].includes(o.status) && !thanksAfter)) return json(res, 409, { error: 'No active delivery for this order.' });
    if (b.intent) {
      const msg = customerQuick(o, String(b.intent), b.vars || {}, typeof b.label === 'string' ? b.label : null);
      if (!msg) return json(res, 400, { error: 'unknown quick reply' });
      return json(res, 200, { sent: [msg] });
    }
    const lang = ['ta', 'kn', 'hi', 'en'].includes(b.lang) ? b.lang : o.customerLang;
    const u = pickBest(candidates(b), understandCustomer, lang);
    u.sameLang = u.lang === P.getRider(RIDER).lang;
    if ((u.freeWanted || !u.intents.some((k) => CUSTOMER_KEYS.has(k))) && u.text.trim() && !u.sameLang) {
      u.freeTranslation = await translateFree(u.text.trim().slice(0, 300), u.lang, P.getRider(RIDER).lang);
    }
    json(res, 200, { heard: u.text, intents: u.intents, sent: customerTurn(o, u) });
  },

  'POST /api/customer/lang': async (req, res) => {
    const b = await readBody(req);
    if (!['ta', 'kn', 'hi', 'en'].includes(b.lang)) return json(res, 400, { error: 'lang must be ta, kn, hi or en' });
    const o = currentOrder(b.orderId);
    if (o) P.setCustomerLang(o, b.lang);
    json(res, 200, { ok: true });
  },

  // Demo stand-in for the payment gateway's "UPI payment received" callback.
  'POST /api/customer/pay': async (req, res) => {
    const b = await readBody(req);
    const o = currentOrder(b.orderId);
    if (!o || o.payment.mode !== 'cod' || o.payment.paid) return json(res, 409, { error: 'Nothing to pay.' });
    P.markPaid(o, 'upi');
    P.sendToRider(o, 'paid_upi', { amount: o.payment.due }, 'system');
    json(res, 200, { ok: true });
  },

  'POST /api/alerts/resolve': async (req, res) => {
    const { id } = await readBody(req);
    json(res, 200, { alert: P.resolveAlert(id) || null });
  },

  'POST /api/reset': (req, res) => {
    resetSessions();
    P.reset();
    json(res, 200, { ok: true });
  },

  // ------------------------------------------------------------ Gemini Live mode
  // The rider's voice session is a WebSocket at /api/gemini/live (see the upgrade handler below).
  // What Gemini sees with every tool result.
  'GET /api/gemini/state': (req, res) => json(res, 200, gemini.stateOf(RIDER)),

  'POST /api/gemini/metric': async (req, res) => json(res, gemini.recordMetric(await readBody(req)) ? 200 : 400, { metrics: gemini.metrics() }),
  'GET /api/gemini/metrics': (req, res) => json(res, 200, { metrics: gemini.metrics() }),
  'POST /api/gemini/metrics/reset': (req, res) => { gemini.resetMetrics(); json(res, 200, { ok: true }); },

  // Optional: free-text translation with a Sarvam key (501 "key not set" without).
  'POST /api/translate': async (req, res) => {
    const { text, from, to } = await readBody(req);
    if (!text || !from || !to) return json(res, 400, { error: 'text, from and to are required' });
    json(res, 200, await sarvam.translate(text, from, to));
  },
};

async function serveStatic(req, res) {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  path = PAGES[path] || path;
  const file = normalize(join(PUBLIC, path));
  if (!file.startsWith(PUBLIC)) return json(res, 403, { error: 'forbidden' });
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  } catch {
    json(res, 404, { error: 'not found' });
  }
}

const server = createServer(async (req, res) => {
  const key = `${req.method} ${new URL(req.url, 'http://x').pathname}`;
  const route = routes[key];
  try {
    if (route) await route(req, res);
    else if (req.method === 'GET') await serveStatic(req, res);
    else json(res, 404, { error: 'not found' });
  } catch (err) {
    if (!err.status || err.status >= 500) console.error(key, err);
    if (!res.headersSent) json(res, err.status || 500, { error: err.message });
  }
});

// Gemini Live voice sessions (WebSocket). Everything else is plain HTTP.
server.on('upgrade', (req, socket, head) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path !== '/api/gemini/live' || !gemini.enabled()) {
    socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    return;
  }
  // Browsers send their page's origin: only this app's own pages may open a
  // voice session (scripts and tests send none).
  const origin = req.headers.origin;
  let sameSite = true;
  if (origin) { try { sameSite = new URL(origin).host === req.headers.host; } catch { sameSite = false; } }
  if (!sameSite) {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    return;
  }
  acceptWebSocket(req, socket, head, (conn) => attachLive(conn, RIDER));
});

server.listen(PORT, () => {
  console.log(`HaathFree running on http://localhost:${PORT}`);
  console.log('  Rider app:     /          Customer app: /customer          Ops dashboard: /ops');
  console.log(sarvam.enabled() ? '  Sarvam translation: on' : '  SARVAM_API_KEY not set: built-in templates + browser speech (no key needed).');
  console.log(gemini.enabled() ? `  Gemini Live mode: on at /gemini (Vertex AI ${gemini.location()}, ${gemini.model()}, engine ${gemini.engine()})` : '  GOOGLE_CLOUD_PROJECT not set: Gemini Live mode (/gemini) is off.');
  if (gemini.enabled() && gemini.engine() === 'adk') startAdk();
  console.log(upiConfig().demo ? '  UPI_VPA not set: cash QR uses a demo UPI ID that cannot receive money.' : '  Cash QR pays your UPI ID.');
});
