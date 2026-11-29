// One utterance → intents + slots. Deterministic and keyless: phrases first
// (longest wins), then exact words, then stems for Tamil/Kannada suffixes.
// The same sentence can carry several intents: "Gate pe hoon, gate band hai"
// → arrived + gate_closed.
import { RIDER_INTENTS, CUSTOMER_INTENTS, MESSAGE_MARKER } from './lexicon.js';
import { norm, tokenize, detectLang } from './text.js';
import { readNumbers, extractAmount, extractMinutes, extractOtp, extractFloor, extractFlat } from './numbers.js';

const W = { word: 2, weak: 1, stem: 1.5 };
const phraseWeight = (len) => 1.5 + len;

function compile(table) {
  const phrases = [];
  const words = new Map();
  const stems = [];
  const addWord = (tok, intent, weight) => {
    if (!words.has(tok)) words.set(tok, []);
    words.get(tok).push({ intent, weight });
  };
  for (const [intent, e] of Object.entries(table)) {
    for (const p of e.phrases || []) {
      const toks = tokenize(p);
      if (toks.length === 1) addWord(toks[0], intent, phraseWeight(1));
      else if (toks.length) phrases.push({ intent, toks });
    }
    for (const w of e.words || []) for (const t of tokenize(w)) addWord(t, intent, W.word);
    for (const w of e.weak || []) for (const t of tokenize(w)) addWord(t, intent, W.weak);
    for (const s of e.stems || []) stems.push({ intent, stem: norm(s) });
  }
  phrases.sort((a, b) => b.toks.length - a.toks.length);
  return { phrases, words, stems };
}

const RIDER_LEX = compile({ ...RIDER_INTENTS, _marker: MESSAGE_MARKER });
const CUSTOMER_LEX = compile(CUSTOMER_INTENTS);

function match(tokens, lex) {
  const hits = [];
  const used = new Array(tokens.length).fill(false);
  for (let i = 0; i < tokens.length; i++) {
    const p = lex.phrases.find((ph) => ph.toks.every((w, k) => tokens[i + k] === w && !used[i + k]));
    if (!p) continue;
    hits.push({ intent: p.intent, start: i, end: i + p.toks.length, weight: phraseWeight(p.toks.length), kind: 'phrase' });
    for (let k = i; k < i + p.toks.length; k++) used[k] = true;
    i += p.toks.length - 1;
  }
  tokens.forEach((t, i) => {
    if (used[i]) return;
    const list = lex.words.get(t);
    if (list) {
      list.forEach((w) => hits.push({ intent: w.intent, start: i, end: i + 1, weight: w.weight, kind: 'word' }));
      used[i] = true;
      return;
    }
    const st = lex.stems.find((s) => s.stem.length >= 3 && t.startsWith(s.stem));
    if (st) { hits.push({ intent: st.intent, start: i, end: i + 1, weight: W.stem, kind: 'stem' }); used[i] = true; }
  });
  return hits.sort((a, b) => a.start - b.start || b.weight - a.weight);
}

function orderedIntents(hits) {
  const seen = new Set();
  const out = [];
  for (const h of hits) {
    if (h.intent.startsWith('_') || seen.has(h.intent)) continue;
    seen.add(h.intent);
    out.push(h.intent);
  }
  return out;
}

const scoreOf = (hits, slots) => hits.reduce((s, h) => s + h.weight, 0)
  + Object.values(slots).filter((v) => v != null && v !== false).length * 0.75;

// What a rider said. lang falls back to the rider's chosen language.
export function understandRider(text, fallbackLang = 'hi') {
  const tokens = tokenize(text);
  const hits = match(tokens, RIDER_LEX);
  const spans = readNumbers(tokens);
  const intents = orderedIntents(hits);
  const has = (k) => intents.includes(k);
  const marker = hits.find((h) => h.intent === '_marker');
  const slots = {
    minutes: extractMinutes(tokens, spans),
    amount: extractAmount(tokens, spans, { loose: has('cash') || has('paid') }),
    otp: extractOtp(tokens, spans),
    otpLoose: extractOtp(tokens, spans, { assume: true }),
    bare: spans.length === 1 && !spans[0].words ? spans[0].value : spans.length === 1 ? spans[0].value : null,
  };
  // Everything after "customer ko bolo …" that isn't a known message is passed on as the rider said it.
  let freeText = null;
  if (marker) {
    const rest = tokens.slice(marker.end).join(' ').trim();
    freeText = rest || null;
  }
  const detected = detectLang(text);
  return {
    text: String(text),
    lang: ['hi', 'ta', 'en'].includes(detected) ? detected : fallbackLang,
    tokens,
    hits,
    intents,
    marker: Boolean(marker),
    slots,
    freeText,
    score: scoreOf(hits, { m: slots.minutes, a: slots.amount, o: slots.otp }),
  };
}

// What a customer said back. Floors, flats, minutes and OTPs become intents too.
export function understandCustomer(text, fallbackLang = 'ta') {
  const tokens = tokenize(text);
  const hits = match(tokens, CUSTOMER_LEX);
  const spans = readNumbers(tokens);
  const intents = orderedIntents(hits);
  const slots = {
    minutes: extractMinutes(tokens, spans),
    floor: extractFloor(tokens, spans),
    flat: extractFlat(tokens, spans),
    otp: extractOtp(tokens, spans),
  };
  if ((slots.floor != null || slots.flat) && !intents.includes('floor')) intents.push('floor');
  if (slots.otp && !intents.includes('share_otp')) intents.push('share_otp');
  if (slots.minutes != null && !intents.includes('wait') && !intents.includes('coming_down')) intents.push('wait');
  const detected = detectLang(text);
  return {
    text: String(text),
    lang: ['ta', 'kn', 'hi', 'en'].includes(detected) ? detected : fallbackLang,
    tokens,
    hits,
    intents,
    slots,
    score: scoreOf(hits, slots),
  };
}

// The recogniser gives up to 3 guesses. Keep the one we understand best.
export function pickBest(candidates, fn, ...args) {
  const list = [...new Set(candidates.map((c) => String(c ?? '').slice(0, 500).trim()).filter(Boolean))].slice(0, 5);
  let best = null;
  for (const c of list) {
    const u = fn(c, ...args);
    if (!best || u.score > best.score) best = u;
  }
  return best || fn('', ...args);
}
