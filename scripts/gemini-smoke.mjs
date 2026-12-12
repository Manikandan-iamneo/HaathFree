// End-to-end check of Gemini Live mode against a running server, without a
// microphone. It opens the same voice socket the rider's phone uses
// (/api/gemini/live), sends rider sentences as text, and prints what Gemini
// did (tool calls), what it said, and how fast its voice started.
//   node scripts/gemini-smoke.mjs [http://localhost:3000] [ta|hi|en]
const BASE = process.argv[2] || 'http://localhost:3000';
const LANG = process.argv[3] || 'ta';

const post = async (path, body) => {
  const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path}: ${data.error || r.status}`);
  return data;
};
const get = async (path) => (await fetch(BASE + path)).json();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// null = wait for the next order offer and let Gemini announce it.
const STEPS = {
  ta: ['டூட்டி ஸ்டார்ட் பண்ணு', null, 'சரி, இந்த ஆர்டர் எடுத்துக்கறேன்', 'கடைக்கு வந்துட்டேன்', 'சாப்பாடு வாங்கிட்டேன், கிளம்புறேன்', 'கஸ்டமர் கிட்ட சொல்லு நான் நீல சட்டை போட்டிருக்கேன், பத்து நிமிஷத்துல வரேன்', 'வந்துட்டேன், கேட் மூடியிருக்கு', 'OTP 4 5 2 1'],
  hi: ['ड्यूटी शुरू करो', null, 'हां, ये ऑर्डर ले लो', 'रेस्टोरेंट पहुंच गया', 'खाना ले लिया, निकल रहा हूं', 'कस्टमर को बोलो मैं नीली शर्ट में हूं, दस मिनट में आऊंगा', 'पहुंच गया, गेट बंद है', 'OTP 4 5 2 1'],
  en: ['start my duty', null, 'yes, take this order', "I'm at the restaurant", 'got the food, leaving now', "tell the customer I'm in a blue shirt and will be there in ten minutes", "I'm here, the gate is closed", 'the OTP is 4 5 2 1'],
};

await post('/api/reset');
await post('/api/rider/lang', { lang: LANG });
const cfg = await get('/api/config');
if (!cfg.gemini?.enabled) { console.log('Gemini Live is off on this server.'); process.exit(1); }
console.log(`model ${cfg.gemini.model} (${cfg.gemini.location})`);

const ws = new WebSocket(BASE.replace(/^http/, 'ws') + '/api/gemini/live');
let turn = null; // { started, firstAudio, audioBytes, said, tools, notes }
let waiting = null;
const t0 = performance.now();
await new Promise((resolve, reject) => {
  ws.onerror = () => reject(new Error('could not open the voice socket'));
  ws.onclose = (e) => { console.log(`socket closed: ${e.code} ${e.reason}`); process.exit(1); };
  ws.onmessage = async (e) => {
    const m = JSON.parse(typeof e.data === 'string' ? e.data : await e.data.text());
    if (m.setupComplete) { console.log(`session ready in ${Math.round(performance.now() - t0)} ms\n`); resolve(); }
    const app = m.haathfree;
    if (app?.error) console.log(`server: ${app.error}`);
    if (app?.tool && turn) turn.tools.push(`${app.tool.name}${Object.keys(app.tool.args).length ? ` ${JSON.stringify(app.tool.args)}` : ''} → ${app.tool.ok ? 'ok' : 'FAILED'}: ${app.tool.result}`);
    if (app?.event && turn) turn.notes.push(app.event);
    const sc = m.serverContent;
    if (sc && turn) {
      for (const p of sc.modelTurn?.parts || []) {
        if (p.inlineData?.data) {
          turn.firstAudio ??= performance.now() - turn.started;
          turn.audioBytes += Math.floor((p.inlineData.data.length * 3) / 4);
        }
      }
      if (sc.outputTranscription?.text) turn.said += sc.outputTranscription.text;
      if (sc.turnComplete && turn.audioBytes) { const t = turn; turn = null; waiting?.(t); }
    }
  };
});

async function say(label, send) {
  turn = { started: performance.now(), firstAudio: null, audioBytes: 0, said: '', tools: [], notes: [] };
  const done = new Promise((r) => { waiting = r; });
  send();
  const t = await Promise.race([done, sleep(30000).then(() => null)]);
  console.log(`> ${label}`);
  if (!t) { console.log('  (no spoken answer in 30 s)\n'); turn = null; return; }
  for (const x of t.notes) console.log(`  app: ${x}`);
  for (const x of t.tools) console.log(`  tool: ${x}`);
  console.log(`  gemini: ${t.said.trim() || '(no transcript)'}`);
  console.log(`  voice started after ${t.firstAudio == null ? '-' : Math.round(t.firstAudio)} ms, ${(t.audioBytes / 48000).toFixed(1)} s of speech\n`);
}

await say('(session start: greeting)', () => {});
for (const step of STEPS[LANG]) {
  if (step === null) await say('(the platform offers an order)', () => {});
  else await say(step, () => ws.send(JSON.stringify({ text: step })));
}

const cust = await get('/api/state?role=customer');
const o = cust.order || cust.lastOrder;
console.log(`customer screen (${o?.customerLang}), last messages:`);
for (const m of o?.messages.slice(-5) || []) console.log(`  [${m.from} ${m.key}] ${m.text?.[o.customerLang] || m.free?.text || m.text?.en}`);
const st = await get('/api/gemini/state');
console.log(`\nrider today: ${st.today.orders} orders, ₹${st.today.earned}`);
ws.onclose = null;
ws.close(1000);
await post('/api/reset');
process.exit(0);
