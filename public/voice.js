// Browser speech for HaathFree: recognition (with up to 3 guesses) and
// speaking replies in Hindi, Tamil, Kannada or English. Keyless: uses the
// Web Speech API built into Chrome/Edge. Half-duplex: never listens while
// speaking, so the app doesn't hear itself.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const IS_ANDROID = /Android/i.test(navigator.userAgent);
export const BCP = { hi: 'hi-IN', ta: 'ta-IN', kn: 'kn-IN', en: 'en-IN' };
export const canListen = Boolean(SR);

let voices = [];
function loadVoices() { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; }
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

export function voiceFor(lang) {
  const code = (BCP[lang] || 'en-IN').toLowerCase();
  const norm = (v) => v.lang.replace('_', '-').toLowerCase();
  return voices.find((v) => norm(v) === code && /google/i.test(v.name))
    || voices.find((v) => norm(v) === code)
    || voices.find((v) => norm(v).startsWith(`${lang}-`))
    || null;
}

// Numbers and symbols read the way people say them.
function speakable(text, lang) {
  let t = String(text).replace(/₹\s?(\d[\d,]*(?:\.\d+)?)/g, (_, n) => (lang === 'en' ? `${n} rupees` : lang === 'hi' ? `${n} रुपये` : lang === 'ta' ? `${n} ரூபாய்` : `${n} ರೂಪಾಯಿ`));
  t = t.replace(/\bOTP\b/g, 'O T P').replace(/\bQR\b/g, 'Q R').replace(/\bUPI\b/g, 'U P I');
  return t;
}

let current = null; // { stop() }
let speakingAudio = false;

export function stop() {
  if (window.speechSynthesis) speechSynthesis.cancel();
  if (current) { try { current.stop(); } catch { /* already stopped */ } current = null; }
}

// End the current listening turn but keep what was heard (tap mic to finish).
export function finishListening() {
  if (current?.finish) { try { current.finish(); } catch { /* already stopped */ } }
}

// Speak { lang, text, en }. Falls back to the English gloss when the device
// has no voice for that language (desktop Chrome has Hindi but not Tamil).
// Resolves when finished; onFallback(lang) is called once per missing language.
const warned = new Set();
export function speak(reply, { onFallback, rate } = {}) {
  return new Promise((resolve) => {
    if (!window.speechSynthesis || !reply?.text) return resolve();
    let voice = voiceFor(reply.lang);
    let text = speakable(reply.text, reply.lang);
    let lang = reply.lang;
    if (!voice && reply.lang !== 'en' && reply.en) {
      voice = voiceFor('en');
      text = speakable(reply.en, 'en');
      lang = 'en';
      if (!warned.has(reply.lang)) { warned.add(reply.lang); onFallback?.(reply.lang); }
    }
    const u = new SpeechSynthesisUtterance(text);
    if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = BCP[lang];
    u.rate = rate || (lang === 'en' ? 1.05 : 1);
    const timer = setTimeout(done, Math.min(30000, 2500 + text.length * 120));
    function done() { clearTimeout(timer); speakingAudio = false; resolve(); }
    u.onend = done;
    u.onerror = done;
    speechSynthesis.cancel();
    speakingAudio = true;
    speechSynthesis.speak(u);
  });
}

export const isSpeaking = () => speakingAudio;

// Listen once. Calls onInterim(text) while the person talks and resolves with
// { alternatives: [...] } (empty when nothing was heard) or rejects with an
// error code ('no-mic', 'not-allowed', 'network', …).
export function listen(lang, { onStart, onInterim, maxMs = 15000, silenceMs = 1300 } = {}) {
  return new Promise((resolve, reject) => {
    if (!SR) return reject(Object.assign(new Error('no speech recognition'), { code: 'unsupported' }));
    stop();
    const rec = new SR();
    rec.lang = BCP[lang] || 'en-IN';
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    // Desktop Chrome keeps listening through short pauses; we end the turn
    // ourselves after a moment of silence. Android ends turns on its own.
    rec.continuous = !IS_ANDROID;
    const finals = [];
    let lastAlts = [];
    let silence = null;
    let errorCode = null;
    const hard = setTimeout(() => rec.stop(), maxMs);
    const arm = (ms) => { clearTimeout(silence); silence = setTimeout(() => rec.stop(), ms); };
    const handle = { stop: () => rec.abort(), finish: () => rec.stop() };
    current = handle;
    rec.onstart = () => { onStart?.(); arm(7000); };
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) { finals.push(r[0].transcript.trim()); lastAlts = Array.from(r).map((a) => a.transcript.trim()); } else interim += r[0].transcript;
      }
      onInterim?.(`${finals.join(' ')} ${interim}`.trim());
      arm(interim ? silenceMs + 900 : silenceMs);
    };
    rec.onerror = (e) => { errorCode = e.error; };
    rec.onend = () => {
      clearTimeout(silence);
      clearTimeout(hard);
      if (current === handle) current = null;
      if (errorCode && !['no-speech', 'aborted'].includes(errorCode)) {
        return reject(Object.assign(new Error(errorCode), { code: errorCode }));
      }
      if (!finals.length) return resolve({ alternatives: [] });
      const text = finals.join(' ');
      const alts = finals.length === 1 ? lastAlts : [text, ...lastAlts.map((a) => [...finals.slice(0, -1), a].join(' '))];
      resolve({ alternatives: [...new Set([text, ...alts].filter(Boolean))] });
    };
    try { rec.start(); } catch (err) { reject(Object.assign(err, { code: 'start-failed' })); }
  });
}

// On-device translation (Chrome desktop's built-in Translator API), keyless.
// Returns null when the browser can't do it.
export async function translateOnDevice(text, from, to) {
  try {
    if (!('Translator' in self) || from === to) return null;
    const avail = await self.Translator.availability({ sourceLanguage: from, targetLanguage: to });
    if (avail === 'unavailable') return null;
    const t = await self.Translator.create({ sourceLanguage: from, targetLanguage: to });
    return await t.translate(text);
  } catch {
    return null;
  }
}
