// Windy-roadside latency benchmark for Gemini Live mode.
//
// Streams a "microphone" to the server's voice socket in real time (50 ms
// chunks of 16 kHz PCM): road noise all the time, plus spoken rider audio
// (macOS text-to-speech: Vani for Tamil, Lekha for Hindi, Rishi for English).
// For each noise level it measures, over several rounds:
//   reply     the rider stops talking → Gemini's voice starts
//   barge-in  the rider starts talking over Gemini's answer → Gemini stops
//             (the server's "interrupted" signal), and → Gemini's
//             transcript of the interruption arrives
//   false     Gemini's answer cut off by noise alone (nobody spoke), and
//             answers to nobody during a quiet stretch of noise
// Noise is brown noise with wind gusts, set by its signal-to-noise ratio
// against the speech: off, wind (10 dB SNR), gale (5 dB), storm (0 dB).
// Like the app, it passes the "microphone" through the 200 Hz wind filter
// (public/pcm-capture.js) unless run with "nofilter".
//   node scripts/gemini-bench.mjs [http://localhost:3000] [ta|hi|en] [rounds=5] [nofilter]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.argv[2] || 'http://localhost:3000';
const LANG = process.argv[3] || 'ta';
const ROUNDS = Number(process.argv[4] || 5);
const RATE = 16000;
const CHUNK = RATE / 20; // 50 ms
const FILTER = process.argv[5] !== 'nofilter';
const LEVELS = [['off', null], ['wind', 10], ['gale', 5], ['storm', 0]];
const VOICE = { ta: 'Vani', hi: 'Lekha', en: 'Rishi' };
const SAY = {
  ta: { ask: 'இன்னைக்கு எவ்வளவு சம்பாதிச்சேன்?', stop: 'ஒரு நிமிஷம், நிறுத்து' },
  hi: { ask: 'आज मैंने कितना कमाया?', stop: 'रुको, एक मिनट' },
  en: { ask: 'How much did I earn today?', stop: 'Wait, stop for a second' },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => performance.now();
const post = (path, body) => fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });

// ------------------------------------------------------------------ audio
const dir = mkdtempSync(join(tmpdir(), 'hf-bench-'));
function speech(text) {
  const f = join(dir, `${Math.random().toString(36).slice(2)}.wav`);
  execFileSync('say', ['-v', VOICE[LANG], '-o', f, '--file-format=WAVE', `--data-format=LEI16@${RATE}`, text]);
  const b = readFileSync(f);
  let off = 12;
  while (off < b.length - 8 && b.toString('ascii', off, off + 4) !== 'data') off += 8 + b.readUInt32LE(off + 4);
  const len = Math.min(b.readUInt32LE(off + 4), b.length - off - 8);
  const pcm = new Float32Array(len / 2);
  for (let i = 0; i < pcm.length; i++) pcm[i] = b.readInt16LE(off + 8 + 2 * i) / 32768;
  return pcm;
}
const rms = (x) => {
  let s = 0;
  let n = 0;
  for (const v of x) if (Math.abs(v) > 0.01) { s += v * v; n += 1; } // voiced part only
  return Math.sqrt(s / Math.max(1, n));
};

// 20 s of wind: brown noise, gusting slowly, looped.
function wind(targetRms) {
  const n = RATE * 20;
  const out = new Float32Array(n);
  let brown = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    const t = i / RATE;
    const gust = 0.55 + 0.3 * Math.sin(2 * Math.PI * 0.23 * t) + 0.15 * Math.sin(2 * Math.PI * 0.71 * t + 1);
    out[i] = brown * gust;
    sum += out[i] * out[i];
  }
  const k = targetRms / Math.sqrt(sum / n);
  for (let i = 0; i < n; i++) out[i] *= k;
  return out;
}

// The app's wind filter (same as public/pcm-capture.js).
function highPass(cutoff, rate) {
  const w = (2 * Math.PI * cutoff) / rate;
  const a = Math.sin(w) / (2 * Math.SQRT1_2);
  const c = Math.cos(w);
  const a0 = 1 + a;
  const f = { b0: (1 + c) / 2 / a0, b1: -(1 + c) / a0, b2: (1 + c) / 2 / a0, a1: (-2 * c) / a0, a2: (1 - a) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
  return (s) => {
    const y = f.b0 * s + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
    f.x2 = f.x1; f.x1 = s; f.y2 = f.y1; f.y1 = y;
    return y;
  };
}

// ------------------------------------------------------------------ the "microphone"
class Mic {
  constructor(ws) { this.ws = ws; this.noise = null; this.pos = 0; this.queue = []; this.speaking = null; this.running = false; this.hp = FILTER ? highPass(200, RATE) : (s) => s; }
  say(pcm) { return new Promise((done) => this.queue.push({ pcm, at: 0, done })); }
  async run() {
    this.running = true;
    const t0 = now();
    for (let n = 0; this.running; n++) {
      const chunk = new Float32Array(CHUNK);
      if (this.noise) for (let i = 0; i < CHUNK; i++) chunk[i] = this.noise[(this.pos + i) % this.noise.length];
      this.pos += CHUNK;
      if (!this.speaking && this.queue.length) { this.speaking = this.queue.shift(); this.speaking.start = now(); }
      if (this.speaking) {
        const s = this.speaking;
        for (let i = 0; i < CHUNK && s.at < s.pcm.length; i++, s.at++) chunk[i] += s.pcm[s.at];
        if (s.at >= s.pcm.length) { this.speaking = null; s.done({ start: s.start, end: now() + 50 }); }
      }
      const b = Buffer.alloc(CHUNK * 2);
      for (let i = 0; i < CHUNK; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(this.hp(chunk[i]) * 32767))), 2 * i);
      if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b.toString('base64'), mimeType: `audio/pcm;rate=${RATE}` } } }));
      const wait = t0 + (n + 1) * 50 - now();
      if (wait > 0) await sleep(wait);
    }
  }
}

// ------------------------------------------------------------------ one session per noise level
const ask = speech(SAY[LANG].ask);
const stop = speech(SAY[LANG].stop);
const speechRms = rms(ask);
const pad = (pcm) => { const x = new Float32Array(pcm.length + RATE / 5); x.set(pcm, RATE / 10); return x; };

async function level(name, snr) {
  await post('/api/reset');
  await post('/api/rider/lang', { lang: LANG });
  const ws = new WebSocket(BASE.replace(/^http/, 'ws') + '/api/gemini/live');
  const ev = { audio: [], interrupted: [], inputText: [], turnComplete: [], generationComplete: [], heard: '' };
  let ready;
  const isReady = new Promise((r) => { ready = r; });
  ws.onmessage = async (e) => {
    const m = JSON.parse(typeof e.data === 'string' ? e.data : await e.data.text());
    const t = now();
    if (m.setupComplete) ready();
    if (m.haathfree?.error) console.log(`  server: ${m.haathfree.error}`);
    const sc = m.serverContent;
    if (!sc) return;
    if (sc.modelTurn?.parts?.some((p) => p.inlineData?.data)) ev.audio.push([t, sc.modelTurn.parts.reduce((n, p) => n + (p.inlineData?.data.length || 0) * 0.75, 0) / 2 / 24000]);
    if (sc.interrupted) ev.interrupted.push(t);
    if (sc.inputTranscription?.text) { ev.inputText.push(t); ev.heard += sc.inputTranscription.text; }
    if (sc.generationComplete) ev.generationComplete.push(t);
    if (sc.turnComplete) ev.turnComplete.push(t);
  };
  await isReady;
  ws.send(JSON.stringify({ haathfree: { noise: name } }));
  const mic = new Mic(ws);
  mic.noise = snr == null ? null : wind(speechRms * 10 ** (-snr / 20));
  mic.run();
  const after = (list, t) => list.find((x) => (Array.isArray(x) ? x[0] : x) > t);
  const settle = async (t, ms = 12000) => { const end = now() + ms; while (now() < end && !after(ev.turnComplete, t)) await sleep(50); };

  await settle(0); // the greeting
  await sleep(800);
  const r = { reply: [], bargeInterrupted: [], bargeTranscript: [], bargeMissed: 0, genDoneBeforeBarge: 0, notHeard: 0, early: 0, falseCut: 0, phantom: 0, heard: [] };

  for (let i = 0; i < ROUNDS; i++) {
    // 1) ask; time to Gemini's voice
    ev.heard = '';
    const { start, end } = await mic.say(pad(ask));
    // Gemini already talking while the rider asked: noise was taken for speech.
    if (after(ev.audio, start) && after(ev.audio, start)[0] < end) { r.early += 1; r.heard.push(`(talked over the rider) heard "${ev.heard.trim()}"`); await settle(end); await sleep(1500); continue; }
    const first = await (async () => { const lim = now() + 10000; while (now() < lim) { const a = after(ev.audio, end - 50); if (a) return a[0]; await sleep(10); } return null; })();
    if (first == null) { r.notHeard += 1; r.heard.push(`(no answer) heard "${ev.heard.trim()}"`); await settle(end); await sleep(1000); continue; }
    r.reply.push(first - end);
    // 2) talk over the answer 700 ms into its playback
    await sleep(Math.max(0, first + 700 - now()));
    if (after(ev.generationComplete, first)) r.genDoneBeforeBarge += 1;
    const b = await mic.say(pad(stop));
    await settle(b.end);
    const intr = after(ev.interrupted, b.start);
    const txt = after(ev.inputText, b.start);
    if (intr) r.bargeInterrupted.push(intr - b.start); else r.bargeMissed += 1;
    if (txt) r.bargeTranscript.push(txt - b.start);
    r.heard.push(ev.heard.trim());
    await sleep(1500);
  }

  // 3) noise alone: Gemini answers once, nobody interrupts; then 8 s of nobody talking.
  if (snr != null) {
    for (let i = 0; i < 2; i++) {
      const { end } = await mic.say(pad(ask));
      const cutFrom = end;
      await settle(end);
      if (after(ev.interrupted, cutFrom)) r.falseCut += 1;
      await sleep(1000);
    }
    const quietFrom = now();
    await sleep(8000);
    r.phantom = ev.audio.filter(([t]) => t > quietFrom).length ? 1 : 0;
  }

  mic.running = false;
  ws.close(1000);
  return r;
}

const stat = (xs) => {
  if (!xs.length) return 'n=0';
  const s = [...xs].sort((a, b) => a - b);
  const p = (q) => Math.round(s[Math.min(s.length - 1, Math.floor(q * s.length))]);
  return `p50 ${p(0.5)} ms, p90 ${p(0.9)} ms, min ${Math.round(s[0])}, max ${Math.round(s.at(-1))} (n=${s.length})`;
};

const cfg = await (await fetch(`${BASE}/api/config`)).json();
console.log(`Gemini Live barge-in benchmark · ${cfg.gemini.model} on Vertex AI ${cfg.gemini.location} · rider voice ${VOICE[LANG]} (${LANG}) · ${ROUNDS} rounds per level · wind filter ${FILTER ? 'on' : 'off'}\n`);
const results = {};
for (const [name, snr] of LEVELS) {
  console.log(`== ${name}${snr == null ? '' : ` (wind noise, ${snr} dB SNR)`}`);
  const r = await level(name, snr);
  results[name] = r;
  console.log(`  understood      ${ROUNDS - r.notHeard - r.early}/${ROUNDS}${r.notHeard ? ` · no answer ${r.notHeard}` : ''}${r.early ? ` · talked over the rider ${r.early}` : ''}`);
  console.log(`  reply           ${stat(r.reply)}`);
  console.log(`  barge-in        ${stat(r.bargeInterrupted)}; missed ${r.bargeMissed}/${ROUNDS}${r.genDoneBeforeBarge ? ` (answer already fully generated in ${r.genDoneBeforeBarge})` : ''}`);
  console.log(`  barge transcript ${stat(r.bargeTranscript)}`);
  if (snr != null) console.log(`  false cut-offs by noise: ${r.falseCut}/2 answers · spoke to nobody in 8 s of noise: ${r.phantom ? 'yes' : 'no'}`);
  console.log(`  Gemini heard: ${r.heard.map((h) => `"${h}"`).join(' | ')}\n`);
}
rmSync(dir, { recursive: true, force: true });
await post('/api/reset');
console.log(JSON.stringify({ model: cfg.gemini.model, location: cfg.gemini.location, lang: LANG, rounds: ROUNDS, windFilter: FILTER, results: Object.fromEntries(Object.entries(results).map(([k, r]) => [k, { reply: r.reply.map(Math.round), bargeIn: r.bargeInterrupted.map(Math.round), bargeTranscript: r.bargeTranscript.map(Math.round), bargeMissed: r.bargeMissed, notHeard: r.notHeard, early: r.early, falseCut: r.falseCut, phantom: r.phantom }])) }));
process.exit(0);
