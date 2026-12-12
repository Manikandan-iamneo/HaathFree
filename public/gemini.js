// HaathFree rider app, Gemini Live mode. Tap once and talk naturally: Gemini
// Live (Vertex AI, native audio) hears the rider, acts through the app's tools
// and answers in the rider's language. This page only streams the microphone
// to the server and plays Gemini's voice; the server holds the Gemini session
// and runs the tools (server/live.js). The page also times every reply and
// every interruption, optionally with simulated road noise in the microphone.
import { icon } from './icons.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const NATIVE = { hi: 'हिंदी', ta: 'தமிழ்', en: 'English' };
const LANG_EN = { hi: 'Hindi', ta: 'Tamil', kn: 'Kannada', en: 'English' };
const NOISE = { off: 0, wind: 0.6, storm: 1.4 };
const NOISE_LABEL = { off: 'No noise', wind: 'Wind', storm: 'Storm' };
const STATUS = { offered: 'New order on offer', accepted: 'Heading to the store', at_pickup: 'At the store', picked_up: 'On the way to the customer', at_drop: 'At the customer', delivered: 'Delivered' };
const TOOL_LABEL = {
  go_online: 'Went online', go_offline: 'Went offline', accept_order: 'Accepted the order', reject_order: 'Skipped the order', reached: 'Marked arrived', picked_up: 'Marked picked up',
  notify_customer: 'Updated the customer', message_customer: 'Messaged the customer', verify_otp: 'Checked the OTP', show_payment_qr: 'Showed the UPI QR', confirm_cash_collected: 'Cash collected',
  mark_delivered: 'Marked delivered', order_details: 'Read the order', call_customer: 'Called the customer', earnings: 'Read earnings', send_sos: 'Sent SOS', undo_last_action: 'Undid the last action',
};

const BTN = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';
const MIC = {
  base: 'flex size-20 items-center justify-center rounded-full transition-transform active:scale-95',
  idle: 'bg-primary text-primary-foreground', connecting: 'bg-primary text-primary-foreground opacity-80', thinking: 'bg-primary text-primary-foreground',
  listening: 'animate-mic bg-destructive text-destructive-foreground', speaking: 'bg-accent text-accent-foreground',
};
const PILL = (on) => `flex-1 rounded-full py-1.5 text-sm font-medium transition-colors ${on ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`;

$('#app').innerHTML = `
<div class="relative flex min-h-[760px] flex-col gap-3 bg-background p-4 text-foreground">
  <header class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
    <div class="flex min-w-0 items-center gap-2.5">
      <div class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary font-display text-lg font-bold text-primary-foreground" id="avatar">R</div>
      <div class="min-w-0">
        <p class="truncate font-display text-base font-semibold leading-tight" id="who">Ravi</p>
        <p class="flex items-center gap-1 text-xs text-muted-foreground">${icon('Bike', 'size-3')}<span id="duty">Offline</span></p>
      </div>
    </div>
    <span class="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-primary">Gemini Live</span>
  </header>
  <div class="flex gap-1 rounded-full bg-secondary p-1" role="group" aria-label="Rider language" id="langs">
    ${['ta', 'hi', 'en'].map((l) => `<button type="button" data-lang="${l}" lang="${l}" class="${PILL(false)}">${NATIVE[l]}</button>`).join('')}
  </div>
  <p class="flex items-start gap-1.5 rounded-lg bg-secondary/60 px-3 py-2 text-[11px] leading-snug text-muted-foreground" role="status">${icon('Info', 'mt-0.5 size-3 shrink-0')}<span id="notice">Tap the mic once, then talk as you would to a friend: "duty start", "this order ok", "tell the customer I'm in a blue shirt". Use earphones so you can interrupt.</span></p>
  <section class="rounded-2xl bg-card p-4" id="task" aria-live="polite"></section>
  <section class="flex flex-col items-center gap-2 py-1">
    <button type="button" id="mic" class="${MIC.base} ${MIC.idle}" aria-label="Start voice mode">${icon('Mic', 'size-8')}</button>
    <p class="text-sm font-semibold" id="status">Tap to start</p>
    <p class="text-[11px] text-muted-foreground" id="model"></p>
  </section>
  <form class="flex gap-2" id="typebox">
    <input id="typed" autocomplete="off" placeholder="Or type what the rider says" class="flex h-9 w-full rounded-md border border-input px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm bg-secondary">
    <button type="submit" class="${BTN} bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 w-9" aria-label="Send">${icon('Send', 'size-4')}</button>
  </form>
  <section>
    <p class="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Road-noise test</p>
    <div class="flex gap-1 rounded-full bg-secondary p-1" role="group" aria-label="Simulated road noise" id="noise">
      ${Object.keys(NOISE).map((k) => `<button type="button" data-noise="${k}" class="${PILL(k === 'off')}">${NOISE_LABEL[k]}</button>`).join('')}
    </div>
  </section>
  <section class="min-h-0 flex-1">
    <p class="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Conversation</p>
    <ul class="max-h-64 space-y-2 overflow-y-auto pr-1" id="convo" aria-live="polite"></ul>
  </section>
  <section class="grid grid-cols-3 gap-2 rounded-2xl bg-card p-3 text-center">
    <p class="col-span-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground" id="latLabel">Latency, median</p>
    <div><p class="font-display text-xl font-bold text-primary" id="mReply">–</p><p class="text-[11px] text-muted-foreground">Reply</p></div>
    <div><p class="font-display text-xl font-bold text-primary" id="mBarge">–</p><p class="text-[11px] text-muted-foreground">Interrupt</p></div>
    <div><p class="font-display text-xl font-bold text-primary" id="mTool">–</p><p class="text-[11px] text-muted-foreground">Action</p></div>
    <p class="col-span-3 text-left text-[11px] text-muted-foreground" id="latAll"></p>
  </section>
  <p class="flex flex-wrap gap-3 text-xs">
    <a class="text-sm font-medium text-primary underline" href="/customer" target="_blank" rel="noopener">Customer screen</a>
    <a class="text-sm font-medium text-primary underline" href="/ops" target="_blank" rel="noopener">Ops dashboard</a>
    <a class="text-sm font-medium text-primary underline" href="/rider">Rules mode</a>
  </p>
</div>`;

const state = {
  lang: 'ta', snap: null, noise: 'off',
  ws: null, ready: false, want: false, lastError: '',
  mic: null, out: null, sources: new Set(), nextAt: 0, outRate: 24000,
  // voice timing (performance.now() ms)
  floor: 0.01, talking: false, talkStart: 0, lastVoice: 0, awaitingReply: false, replyFrom: 0, bargeAt: 0,
  riderLi: null, geminiLi: null, busy: false,
};

// ------------------------------------------------------------------ helpers
async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
  return data;
}

function b64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const send = (msg) => { if (state.ws?.readyState === WebSocket.OPEN) state.ws.send(JSON.stringify(msg)); };
const playing = () => state.sources.size > 0;

function setMode(mode, text) {
  const mic = $('#mic');
  mic.className = `${MIC.base} ${MIC[mode] || MIC.idle}`;
  mic.innerHTML = mode === 'speaking' ? icon('Volume2', 'size-8') : icon('Mic', 'size-8');
  mic.setAttribute('aria-label', state.want ? 'Stop voice mode' : 'Start voice mode');
  $('#status').textContent = text || { idle: 'Tap to start', connecting: 'Connecting to Gemini…', listening: 'Listening: just talk', speaking: 'Speaking · talk to interrupt', thinking: 'Working on it…' }[mode];
}
const refreshMode = () => { if (state.want && state.ready) setMode(state.busy ? 'thinking' : playing() ? 'speaking' : 'listening'); };

function notice(text) { $('#notice').textContent = text; }

// ------------------------------------------------------------------ conversation view
function line(kind, text) {
  const li = document.createElement('li');
  li.className = kind === 'rider'
    ? 'ml-8 rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground'
    : kind === 'tool'
      ? 'mr-8 rounded-2xl border border-primary/40 bg-primary/10 px-3 py-2 text-sm'
      : kind === 'note'
        ? 'mr-8 rounded-2xl border border-accent/40 bg-accent/10 px-3 py-2 text-sm'
        : 'mr-8 rounded-2xl rounded-bl-sm bg-secondary px-3 py-2 text-sm';
  li.textContent = text;
  $('#convo').prepend(li);
  while ($('#convo').children.length > 60) $('#convo').lastElementChild.remove();
  return li;
}

function riderSays(text) {
  if (!state.riderLi) state.riderLi = line('rider', '');
  state.riderLi.textContent += text;
}
function geminiSays(text) {
  if (!state.geminiLi) state.geminiLi = line('gemini', '');
  state.geminiLi.textContent += text;
}

// ------------------------------------------------------------------ order card
function renderTask() {
  const s = state.snap;
  if (!s) return;
  const r = s.rider;
  $('#who').textContent = r.name.en;
  $('#avatar').textContent = r.name.en[0];
  $('#duty').textContent = r.online ? `Online · today ₹${r.today?.total || 0}, ${r.today?.count || 0} orders` : 'Offline';
  const o = s.order;
  if (!o) {
    $('#task').innerHTML = `<p class="text-xs font-semibold uppercase tracking-wider text-primary">${r.online ? 'Waiting for an order' : 'Off duty'}</p>
      <p class="mt-1 text-sm text-muted-foreground">${r.online ? 'New orders are read out as they come.' : 'Say "duty start" in any language.'}</p>`;
    return;
  }
  const items = o.items.reduce((n, i) => n + i.qty, 0);
  const pay = o.payment.mode === 'cod' ? (o.payment.paid ? `Cash ₹${o.payment.due} collected` : `Collect ₹${o.payment.due} cash`) : 'Prepaid';
  $('#task').innerHTML = `
    <p class="text-xs font-semibold uppercase tracking-wider text-primary">${esc(STATUS[o.status] || o.status)}</p>
    <p class="mt-1 font-display text-lg font-semibold">${esc(o.store.name.en)} → ${esc(o.customer.name.en)}</p>
    <p class="mt-1 text-sm text-muted-foreground">${o.pickupKm} km + ${o.dropKm} km · ${items} items · ₹${o.payout} payout</p>
    <div class="mt-2 flex flex-wrap gap-1.5 text-xs">
      <span class="rounded-full bg-secondary px-2.5 py-1">${icon('Wallet', 'mr-1 inline size-3')}${esc(pay)}</span>
      <span class="rounded-full bg-secondary px-2.5 py-1">${icon('Languages', 'mr-1 inline size-3')}Customer reads ${esc(LANG_EN[o.customerLang])}</span>
      ${o.otpRequired && !o.otpVerified ? `<span class="rounded-full bg-secondary px-2.5 py-1">OTP needed${o.demoOtp ? ` (demo: ${esc(o.demoOtp)})` : ''}</span>` : ''}
    </div>`;
}

function renderLangs() {
  for (const b of document.querySelectorAll('#langs button')) b.className = PILL(b.dataset.lang === state.lang);
  document.documentElement.lang = state.lang;
}
function renderNoise() {
  for (const b of document.querySelectorAll('#noise button')) b.className = PILL(b.dataset.noise === state.noise);
}

function renderMetrics(m = {}) {
  const get = (kind) => m[`${kind}:${state.noise}`];
  const fmt = (x) => (x ? `${x.p50} ms` : '–');
  $('#mReply').textContent = fmt(get('reply'));
  $('#mBarge').textContent = fmt(get('bargein'));
  $('#mTool').textContent = fmt(get('tool'));
  $('#latLabel').textContent = `Latency, median · ${NOISE_LABEL[state.noise]}`;
  const parts = Object.entries(m).map(([k, v]) => { const [kind, noise] = k.split(':'); return `${kind} ${NOISE_LABEL[noise]}: p50 ${v.p50} / p90 ${v.p90} ms (n=${v.count})`; });
  $('#latAll').textContent = parts.join(' · ');
}
async function refreshMetrics() {
  try { renderMetrics((await (await fetch('/api/gemini/metrics')).json()).metrics); } catch { /* not critical */ }
}
async function metric(kind, ms) {
  try { renderMetrics((await post('/api/gemini/metric', { kind, ms: Math.round(ms), noise: state.noise })).metrics); } catch { /* not critical */ }
}

// ------------------------------------------------------------------ audio out (24 kHz PCM from Gemini)
function playChunk(data, mimeType) {
  const rate = Number(/rate=(\d+)/.exec(mimeType || '')?.[1]) || state.outRate;
  const ctx = state.out;
  const bin = atob(data);
  const n = bin.length >> 1;
  const buf = ctx.createBuffer(1, n, rate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) {
    let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    if (v >= 0x8000) v -= 0x10000;
    ch[i] = v / 32768;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  const at = Math.max(ctx.currentTime + 0.03, state.nextAt);
  src.start(at);
  state.nextAt = at + buf.duration;
  state.sources.add(src);
  src.onended = () => { state.sources.delete(src); if (!playing()) { state.bargeAt = 0; refreshMode(); } };
  refreshMode();
}

function stopPlayback() {
  for (const s of state.sources) { try { s.stop(); } catch { /* already stopped */ } }
  state.sources.clear();
  state.nextAt = 0;
}

// ------------------------------------------------------------------ audio in (mic → 16 kHz PCM)
async function startMic() {
  if (state.mic) return;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  let ctx;
  try { ctx = new AudioContext({ sampleRate: 16000 }); } catch { ctx = new AudioContext(); }
  await ctx.audioWorklet.addModule('pcm-capture.js');
  const src = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, 'pcm-capture', { numberOfInputs: 1, numberOfOutputs: 0, processorOptions: { chunk: Math.round(ctx.sampleRate / 20) } });
  node.port.onmessage = (e) => onChunk(e.data, ctx.sampleRate);
  node.port.postMessage({ noise: NOISE[state.noise] });
  src.connect(node);
  await ctx.resume();
  state.mic = { ctx, stream, node, src };
}

function stopMic() {
  if (!state.mic) return;
  state.mic.stream.getTracks().forEach((t) => t.stop());
  state.mic.ctx.close();
  state.mic = null;
}

// Loudness of each 50 ms chunk tells when the rider talks: used to time the
// reply (rider stops → answer starts) and the interruption (rider starts over
// the answer → the answer stops). The noise floor adapts to the surroundings.
function onChunk({ pcm, rms }, rate) {
  const t = performance.now();
  state.floor = rms < state.floor ? state.floor * 0.8 + rms * 0.2 : state.floor * 0.998 + rms * 0.002;
  const loud = rms > Math.max(0.02, state.floor * 3);
  if (loud) {
    if (!state.talking) { state.talking = true; state.talkStart = t; }
    state.lastVoice = t;
    if (playing() && !state.bargeAt && t - state.talkStart >= 100) state.bargeAt = state.talkStart;
  } else if (state.talking && t - state.lastVoice > 250) {
    state.talking = false;
    if (state.lastVoice - state.talkStart > 250) { state.awaitingReply = true; state.replyFrom = state.lastVoice; }
  }
  if (state.ready) send({ realtimeInput: { audio: { data: b64(pcm), mimeType: `audio/pcm;rate=${rate}` } } });
}

// ------------------------------------------------------------------ voice session (via the server)
function connect() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/gemini/live`);
  state.ws = ws;
  state.ready = false;
  state.lastError = '';
  ws.onopen = () => ws.send(JSON.stringify({ haathfree: { noise: state.noise } }));
  ws.onmessage = (e) => onMessage(e, ws);
  ws.onclose = (e) => onClose(e, ws);
}

function onClose(e, ws) {
  if (ws !== state.ws) return;
  state.ws = null;
  state.ready = false;
  if (state.want) fail(new Error(state.lastError || e.reason || `The voice session closed (code ${e.code}).`));
}

function fail(err) {
  stop();
  notice(`Gemini Live stopped: ${err.message}`);
  line('note', err.message);
}

const TOOL_DETAIL = (t) => (t.name === 'message_customer' ? `: “${t.args.text_for_customer || ''}”`
  : t.name === 'notify_customer' ? `: ${t.args.update}${t.args.minutes ? ` (${t.args.minutes} min)` : ''}`
    : t.name === 'verify_otp' ? ` ${t.args.digits}`
      : t.name === 'confirm_cash_collected' ? ` ₹${t.args.amount}` : '');

function bargeIn() {
  if (state.bargeAt) metric('bargein', performance.now() - state.bargeAt);
  state.bargeAt = 0;
  if (!playing()) return;
  stopPlayback();
  if (state.geminiLi) state.geminiLi.textContent += ' …';
  refreshMode();
}

async function onMessage(e, ws) {
  if (ws !== state.ws) return;
  let m;
  try { m = JSON.parse(typeof e.data === 'string' ? e.data : await e.data.text()); } catch { return; }

  const app = m.haathfree;
  if (app) {
    if (app.tool) {
      const t = app.tool;
      line('tool', `${t.ok ? '✓' : '✗'} ${TOOL_LABEL[t.name] || t.name}${TOOL_DETAIL(t)}${t.ok ? '' : ` · ${t.result}`}`);
      refreshMetrics();
    }
    if (app.event) line('note', app.event);
    if (app.error) state.lastError = app.error;
    return;
  }

  if (m.setupComplete) {
    state.ready = true;
    setMode('listening');
    return;
  }

  const sc = m.serverContent;
  if (!sc) return;
  if (sc.inputTranscription?.text) {
    riderSays(sc.inputTranscription.text);
    // The rider talks over an answer Gemini has already finished generating:
    // no "interrupted" comes, so stop the playback here. Only once Gemini's
    // transcript confirms real words, so wind alone never cuts the answer off.
    if (playing() && state.bargeAt) bargeIn();
  }
  if (sc.outputTranscription?.text) geminiSays(sc.outputTranscription.text);
  for (const part of sc.modelTurn?.parts || []) {
    if (part.inlineData?.data) {
      if (state.awaitingReply) { state.awaitingReply = false; metric('reply', performance.now() - state.replyFrom); }
      playChunk(part.inlineData.data, part.inlineData.mimeType);
    }
  }
  if (sc.interrupted) bargeIn();
  if (sc.turnComplete) {
    state.riderLi = null;
    state.geminiLi = null;
  }
}

async function start() {
  state.want = true;
  state.retries = 0;
  setMode('connecting');
  try {
    state.out ||= new AudioContext({ sampleRate: 24000 });
    await state.out.resume();
    await startMic();
    connect();
  } catch (err) {
    fail(err);
  }
}

function stop() {
  state.want = false;
  state.awaitingReply = false;
  if (state.ws) {
    send({ realtimeInput: { audioStreamEnd: true } });
    try { state.ws.close(1000); } catch { /* closed */ }
  }
  state.ws = null;
  state.ready = false;
  stopMic();
  stopPlayback();
  setMode('idle');
}

async function restart() {
  if (!state.want) return;
  stop();
  await start();
}

// ------------------------------------------------------------------ live order card
const es = new EventSource('/api/events?role=rider');
es.addEventListener('hello', (e) => {
  const { snapshot } = JSON.parse(e.data);
  state.snap = snapshot;
  state.lang = snapshot.rider.lang === 'kn' ? 'en' : snapshot.rider.lang;
  renderLangs();
  renderTask();
});
es.addEventListener('update', (e) => {
  const { event, snapshot } = JSON.parse(e.data);
  const prevLang = state.snap?.rider.lang;
  state.snap = snapshot;
  renderTask();
  if (snapshot.rider.lang !== prevLang) { state.lang = snapshot.rider.lang; renderLangs(); }
  if (event?.type === 'reset') line('note', 'Demo reset.');
});

// ------------------------------------------------------------------ controls
$('#mic').onclick = () => (state.want ? stop() : start());

$('#typebox').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('#typed').value.trim();
  if (!text) return;
  $('#typed').value = '';
  if (!state.want) { await start(); await new Promise((r) => { const t = setInterval(() => { if (state.ready || !state.want) { clearInterval(t); r(); } }, 100); }); }
  if (!state.ready) return;
  state.riderLi = null;
  line('rider', text);
  state.awaitingReply = false;
  send({ text });
};

$('#langs').onclick = async (e) => {
  const b = e.target.closest('button[data-lang]');
  if (!b || b.dataset.lang === state.lang) return;
  state.lang = b.dataset.lang;
  renderLangs();
  try { await post('/api/rider/lang', { lang: state.lang }); } catch { /* keep local */ }
  await restart(); // the new language goes into a fresh session
};

$('#noise').onclick = async (e) => {
  const b = e.target.closest('button[data-noise]');
  if (!b) return;
  state.noise = b.dataset.noise;
  renderNoise();
  state.mic?.node.port.postMessage({ noise: NOISE[state.noise] });
  send({ haathfree: { noise: state.noise } });
  refreshMetrics();
};

fetch('/api/config').then((r) => r.json()).then((c) => {
  if (!c.gemini?.enabled) {
    notice('Gemini Live is off on this server (no Google Cloud project set). The rules mode at /rider works without it.');
    $('#mic').disabled = true;
  }
  $('#model').textContent = c.gemini?.model ? `${c.gemini.model} · Vertex AI ${c.gemini.location}${c.gemini.engine === 'adk' ? ' · ADK agent' : ''}` : '';
}).catch(() => {});
fetch('/api/gemini/metrics').then((r) => r.json()).then((d) => renderMetrics(d.metrics)).catch(() => {});
renderNoise();
