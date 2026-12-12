// One rider voice session: browser ⇄ this server ⇄ Gemini Live (Vertex AI).
// The browser sends microphone audio (and, optionally, typed text); this
// server adds the session setup, runs every tool call through the delivery
// state machine, tells Gemini about new orders and customer messages, and
// passes Gemini's audio and transcripts back to the browser.
//
// Messages to the browser are Gemini's own (setupComplete, serverContent, …)
// plus { haathfree: { tool | event | error } } for the app's own notes.
import * as P from './platform.js';
import * as G from './gemini.js';

const LANG = { hi: 'Hindi', ta: 'Tamil', kn: 'Kannada', en: 'English' };
const MAX_SESSIONS = 2;
const MAX_MINUTES = 15;
let active = 0;

function describeOffer(o) {
  const v = P.varsOf(o);
  const items = o.items.reduce((n, i) => n + i.qty, 0);
  const pay = o.payment.mode === 'cod' ? `cash on delivery ₹${o.payment.due}` : 'prepaid';
  return `[platform] New order offered: pick up at ${v.store.en} (${o.pickupKm} km), deliver to ${v.customer.en} in ${v.area.en} (${o.dropKm} km more), ${items} items, payout ₹${o.payout}, ${pay}. The customer reads ${LANG[o.customerLang]}. Tell the rider and ask: accept or skip?`;
}

export function attachLive(conn, riderId) {
  const toBrowser = (x) => conn.open && conn.send(typeof x === 'string' ? x : JSON.stringify(x));
  if (active >= MAX_SESSIONS) {
    toBrowser({ haathfree: { error: 'Another voice session is running. Stop it, or try again in a minute.' } });
    conn.close(1013, 'busy');
    return;
  }
  active += 1;

  const s = { up: null, ready: false, everReady: false, queue: [], handle: null, plain: false, retries: 0, heard: '', noise: 'off', ended: false, greeted: false, engine: G.engine() };
  const toGemini = (x) => { if (s.up?.readyState === WebSocket.OPEN) s.up.send(JSON.stringify(x)); };

  // A note from the app, spoken to the rider by Gemini.
  const tell = (text, short) => {
    if (!s.ready) { s.queue.push([text, short]); return; }
    toGemini({ clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true } });
    if (short) toBrowser({ haathfree: { event: short } });
  };

  const off = P.onEvent((ev) => {
    if (ev.riderId && ev.riderId !== riderId) return;
    if (ev.type === 'offer') {
      const o = P.activeOrder(P.getRider(riderId));
      if (o?.status === 'offered') tell(describeOffer(o), `New order: ${P.varsOf(o).store.en} → ${P.varsOf(o).customer.en}`);
    }
    if (ev.type === 'message' && ev.to === 'rider') {
      const m = ev.message;
      if (m.from === 'customer') {
        if (m.key === 'free') tell(`[customer, in ${LANG[m.free.lang] || m.free.lang}] "${m.free.text}". Relay it to the rider.`, `Customer: “${m.free.text}”`);
        else tell(`[customer] ${m.text.en}. Relay it to the rider.`, `Customer: ${m.text.en}`);
      } else {
        tell(`[platform] ${m.text.en}`, m.text.en);
      }
    }
  });

  function finish(error) {
    if (s.ended) return;
    s.ended = true;
    active -= 1;
    off();
    clearTimeout(limit);
    if (error) toBrowser({ haathfree: { error } });
    const up = s.up;
    s.up = null;
    try { up?.close(1000); } catch { /* already closed */ }
    if (conn.open) conn.close(error ? 1011 : 1000, error ? 'gemini error' : '');
  }
  const limit = setTimeout(() => finish(`Voice sessions last up to ${MAX_MINUTES} minutes here. Tap the mic to start again.`), MAX_MINUTES * 60 * 1000);

  async function runTools(calls) {
    const responses = [];
    for (const fc of calls) {
      const t0 = performance.now();
      let r;
      try { r = G.runTool(riderId, fc.name, fc.args || {}, s.heard); } catch (e) { r = { ok: false, result: e.message }; }
      const ms = performance.now() - t0;
      G.recordMetric({ kind: 'tool', ms, noise: s.noise });
      toBrowser({ haathfree: { tool: { name: fc.name, args: fc.args || {}, ok: r.ok, result: r.result, ms: Math.round(ms) } } });
      responses.push({ id: fc.id, name: fc.name, response: r });
    }
    toGemini({ toolResponse: { functionResponses: responses } });
  }

  function fromGemini(raw) {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (m.setupComplete) {
      if (!s.everReady) console.log(`  voice session started (engine ${s.up?.engine || s.engine})`);
      s.ready = true;
      s.everReady = true;
      s.retries = 0;
      toBrowser(raw);
      for (const [text, short] of s.queue.splice(0)) tell(text, short);
      if (!s.greeted) {
        s.greeted = true;
        tell('[platform] Voice mode just started. Greet the rider in one short sentence and say what they can do next, based on the current state. Do not call any tool.');
      }
      return;
    }
    if (m.toolCall?.functionCalls?.length) { runTools(m.toolCall.functionCalls); return; }
    if (m.sessionResumptionUpdate?.resumable && m.sessionResumptionUpdate.newHandle) s.handle = m.sessionResumptionUpdate.newHandle;
    if (m.goAway) { reconnect(); return; }
    const sc = m.serverContent;
    if (sc?.inputTranscription?.text) s.heard = `${s.heard}${sc.inputTranscription.text}`.slice(-300);
    if (sc?.turnComplete) s.heard = '';
    toBrowser(raw);
  }

  async function connectUpstream() {
    let ws;
    try { ws = await G.openLive(s.engine); } catch (e) { finish(`Could not reach Gemini: ${e.message}`); return; }
    if (s.ended) { try { ws.close(1000); } catch { /* closed */ } return; }
    s.up = ws;
    s.ready = false;
    ws.onopen = () => ws.send(JSON.stringify(G.setupFor(riderId, { plain: s.plain, handle: s.handle })));
    ws.onmessage = async (e) => {
      if (ws !== s.up) return;
      fromGemini(typeof e.data === 'string' ? e.data : e.data instanceof Blob ? await e.data.text() : Buffer.from(e.data).toString('utf8'));
    };
    ws.onerror = () => { /* onclose follows */ };
    ws.onclose = (e) => {
      if (ws !== s.up || s.ended) return;
      const wasReady = s.ready;
      s.ready = false;
      // A model that refuses the speech-language setting fails the setup (1007): retry without it.
      if (!wasReady && e.code === 1007 && !s.plain) { s.plain = true; connectUpstream(); return; }
      // The ADK agent could not start the session: use Gemini Live directly.
      if (!wasReady && ws.engine === 'adk') {
        console.log(`  voice session: ADK agent failed (${e.code} ${e.reason || ''}), using Gemini Live directly`);
        s.engine = 'direct';
        connectUpstream();
        return;
      }
      if (s.retries < 2 && s.everReady) { s.retries += 1; connectUpstream(); return; }
      finish(`Gemini closed the session (${e.code}${e.reason ? `: ${e.reason}` : ''}).`);
    };
  }

  // Gemini asks us to move to a new connection: resume the same conversation.
  function reconnect() {
    const old = s.up;
    s.up = null;
    s.ready = false;
    try { old?.close(1000); } catch { /* closed */ }
    connectUpstream();
  }

  conn.onmessage = (text) => {
    let m;
    try { m = JSON.parse(text); } catch { return; }
    if (m.haathfree?.noise && ['off', 'wind', 'storm'].includes(m.haathfree.noise)) { s.noise = m.haathfree.noise; return; }
    if (!s.ready) return;
    const ri = m.realtimeInput;
    if (ri?.audio?.data && typeof ri.audio.data === 'string' && /^audio\/pcm/.test(ri.audio.mimeType || '')) toGemini({ realtimeInput: { audio: { data: ri.audio.data, mimeType: ri.audio.mimeType } } });
    else if (ri?.audioStreamEnd) toGemini({ realtimeInput: { audioStreamEnd: true } });
    else if (typeof m.text === 'string' && m.text.trim()) {
      // Typed instead of spoken (or a test script): the same as saying it.
      s.heard = m.text.trim().slice(0, 300);
      toGemini({ clientContent: { turns: [{ role: 'user', parts: [{ text: s.heard }] }], turnComplete: true } });
    }
  };
  conn.onclose = () => finish();

  connectUpstream();
}
