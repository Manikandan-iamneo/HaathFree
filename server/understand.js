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

// ------------------------------------------------------------ false positives
// "Don't accept", "not reached yet", "पहुंचा नहीं", "accept mat karo": a negation
// next to an action cancels it. English and Hindi negate before the verb; Hindi
// can also negate after it. Tamil and Kannada negate inside the verb itself
// ("வரல"), so their lexicons never match a negative form in the first place.
const NEG_EN = new Set(['not', 'never', 'cannot', 'dont', "don't", 'didnt', "didn't", 'havent', "haven't", 'hasnt', "hasn't", 'isnt', "isn't", 'wasnt', "wasn't", 'cant', "can't", 'couldnt', "couldn't", 'wont', "won't", 'arent', "aren't", 'doesnt', "doesn't"]);
const NEG_HI = new Set(['nahi', 'nahin', 'nhi', 'mat', 'नहीं', 'नही', 'मत']);
const NEGATABLE_RIDER = new Set(['accept', 'reject', 'yes', 'arrived', 'picked_up', 'on_the_way', 'delivered', 'done', 'paid', 'cash', 'online', 'offline', 'call_customer', 'traffic', 'rain', 'sos_check']);
const NEGATABLE_CUSTOMER = new Set(['coming_down', 'wait', 'call_me', 'come_in', 'leave_door', 'leave_security', 'paid']);
// "No traffic today": a plain "no" right before these means there isn't any.
const NO_BEFORE = new Set(['traffic', 'rain']);
// Short sounds that mean yes or no only when said on their own: "na" (no) is
// also a Hindi filler ("ruko na"), and "hmm" is thinking, not agreeing.
const PARTICLES = new Set(['na', 'ha', 'haa', 'hm', 'hmm', 'ji']);
// "Hmm" is never a yes on its own: a stray "hmm", or road noise heard as one,
// must not accept an order, confirm cash or teach a phrase. The rider is asked again.
const NEVER_YES = new Set(['hm', 'hmm', 'hmmm', 'mm', 'mmm', 'uh', 'um', 'umm']);
// Words that are commands only in a short sentence: "galat" alone is "undo",
// but "yeh galat address hai" is about the address; "ho gaya" alone is "done",
// but "app band ho gaya" is not.
const SHORT_ONLY = new Set(['galat', 'गलत', 'தப்பு', 'ho gaya', 'ho gya', 'हो गया', 'हो गई', 'ho gayi', 'ஆச்சு']);

function refine(tokens, hits, negatable) {
  const inPhrase = new Array(tokens.length).fill(false);
  for (const h of hits) if (h.kind === 'phrase') for (let k = h.start; k < h.end; k++) inPhrase[k] = true;
  const any = (from, to, set) => {
    for (let k = Math.max(0, from); k < Math.min(tokens.length, to); k++) if (!inPhrase[k] && set.has(tokens[k])) return true;
    return false;
  };
  return hits.filter((h) => {
    if (h.intent === 'yes' && h.kind === 'word' && NEVER_YES.has(tokens[h.start])) return false;
    if ((h.intent === 'yes' || h.intent === 'no') && h.kind === 'word' && PARTICLES.has(tokens[h.start]) && (h.start > 0 || tokens.length > 3)) return false;
    if (tokens.length > 3 && SHORT_ONLY.has(tokens.slice(h.start, h.end).join(' '))) return false;
    if (!negatable.has(h.intent)) return true;
    if (any(h.start - 2, h.start, NEG_EN) || any(h.start - 1, h.start, NEG_HI) || any(h.end, h.end + 2, NEG_HI)) return false;
    if (NO_BEFORE.has(h.intent) && h.start > 0 && tokens[h.start - 1] === 'no') return false;
    return true;
  });
}

// Small words that carry no meaning of their own. A message counts as "covered"
// by a template only if almost every other word was understood.
const FILLER = new Set(['i', "i'm", 'im', 'am', 'is', 'are', 'was', 'the', 'a', 'an', 'it', 'to', 'for', 'in', 'on', 'at', 'of', 'and', 'that', 'please', 'pls', 'plz', 'sir', 'madam', 'maam', "ma'am", 'bhai', 'bhaiya', 'anna', 'akka', 'ji', 'ok', 'okay', 'just', 'now', 'me', 'you', 'will', 'be', 'so',
  'मैं', 'में', 'है', 'हूं', 'हूँ', 'हैं', 'हो', 'को', 'का', 'की', 'के', 'से', 'भाई', 'भैया', 'जी', 'अभी', 'main', 'mein', 'hai', 'hoon', 'hu', 'hun', 'ho', 'ko', 'ka', 'ki', 'ke', 'se', 'abhi',
  'நான்', 'ஒரு', 'சார்', 'அண்ணா', 'அக்கா', 'ಸರ್', 'ನಾನು', 'ಅಣ್ಣ']);
const MINUTE = /^(min|mins|minute|minutes|मिनट|நிமிஷ|நிமிட|ನಿಮಿಷ)/;

// How many meaningful words from `from` on were not understood. Weak words
// ("security", "call") don't count as understood: alone they are only a hint.
function unexplained(tokens, hits, spans, from = 0) {
  const ok = new Array(tokens.length).fill(false);
  for (const h of hits) if (h.weight > W.weak) for (let k = h.start; k < h.end; k++) ok[k] = true;
  for (const sp of spans) for (let k = sp.start; k < sp.end; k++) ok[k] = true;
  let n = 0;
  for (let k = from; k < tokens.length; k++) if (!ok[k] && !FILLER.has(tokens[k]) && !MINUTE.test(tokens[k]) && !/^\d/.test(tokens[k])) n++;
  return n;
}

// After "tell the customer", only messages count: "tell the customer I will accept
// only cash" must not accept anything or show a QR.
const NOT_A_MESSAGE = new Set(['accept', 'reject', 'online', 'offline', 'next_order', 'earnings', 'navigate', 'details', 'undo', 'help_commands', 'repeat', 'help', 'sos_check', 'cash', 'paid', 'delivered', 'done', 'yes', 'no']);
const RECEIVED = new Set(['collected', 'received', 'got']);

// A question is not a command: "is it cash on delivery?" must not show a QR, and
// "main aa gaya hoon kya?" must not mark the rider arrived. It gets the order details.
const QUESTION = new Set(['what', 'which', 'how', 'why', 'where', 'when', 'kya', 'kaise', 'kaisa', 'kitna', 'kitne', 'kitni', 'kahan', 'kaha', 'kyun', 'kyon', 'kab',
  'क्या', 'कैसे', 'कितना', 'कितने', 'कितनी', 'कहां', 'कहाँ', 'क्यों', 'कब', 'என்ன', 'எப்படி', 'எங்கே', 'எங்க', 'எந்த', 'ஏன்', 'எப்போ', 'எவ்வளவு']);
const QUESTION_START = new Set(['is', 'are', 'do', 'does', 'did', 'should', 'shall', 'can', 'could', 'will', 'has', 'have']);
const NOT_IF_ASKED = { rider: new Set(['accept', 'arrived', 'picked_up', 'on_the_way', 'delivered', 'done', 'paid', 'cash']), customer: new Set(['coming_down', 'paid']) };
function isQuestion(text, tokens, hits, upTo = tokens.length) {
  if (/[?？]\s*$/.test(text)) return true;
  if (tokens.length > 2 && QUESTION_START.has(tokens[0])) return true;
  const inPhrase = new Array(tokens.length).fill(false);
  for (const h of hits) if (h.kind === 'phrase') for (let k = h.start; k < h.end; k++) inPhrase[k] = true;
  return tokens.some((t, k) => k < upTo && !inPhrase[k] && QUESTION.has(t));
}

// The rider's own words after "tell the customer", with their case and punctuation,
// so a message goes out as it was said. Falls back to the tokens if not found.
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function wordsAfter(text, head) {
  if (!head.length) return null;
  const re = new RegExp(head.map(escapeRe).join('[\\s,.!?।]+'), 'iu');
  const m = re.exec(text);
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length).replace(/^[\s,.!?:;।-]+/u, '').trim();
  return rest || null;
}

const scoreOf = (hits, slots) => hits.reduce((s, h) => s + h.weight, 0)
  + Object.values(slots).filter((v) => v != null && v !== false).length * 0.75;

// What a rider said. lang falls back to the rider's chosen language.
export function understandRider(text, fallbackLang = 'hi') {
  const tokens = tokenize(text);
  const all = refine(tokens, match(tokens, RIDER_LEX), NEGATABLE_RIDER);
  const spans = readNumbers(tokens);
  const marker = all.find((h) => h.intent === '_marker');
  let hits = marker ? all.filter((h) => h.start < marker.end || !NOT_A_MESSAGE.has(h.intent)) : all;
  const head = marker ? marker.start : tokens.length;
  const asked = isQuestion(String(text), tokens, hits, head);
  const n = hits.length;
  if (asked) hits = hits.filter((h) => h.start >= head || !NOT_IF_ASKED.rider.has(h.intent));
  const intents = orderedIntents(hits);
  if (hits.length < n && !intents.length) intents.push('details');
  // "Collected 450 cash", "received 450": a payment. A bare "collected" may be the parcel.
  if (!asked && !intents.includes('paid') && tokens.some((t) => RECEIVED.has(t)) && (intents.includes('cash') || spans.length)) intents.push('paid');
  const has = (k) => intents.includes(k);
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
    freeText = rest ? wordsAfter(String(text), tokens.slice(0, marker.end)) || rest : null;
  }
  // A message with details our templates can't carry ("stuck in traffic near Silk
  // Board, 20 more minutes") is better sent as said, translated, than as a template.
  const freeWanted = Boolean(freeText) && unexplained(tokens, hits, spans, marker.end) >= 2;
  const detected = detectLang(text);
  return {
    text: String(text),
    lang: ['hi', 'ta', 'en'].includes(detected) ? detected : fallbackLang,
    tokens,
    hits,
    intents,
    marker: Boolean(marker),
    // Intents said before "tell the customer", and the messages after it.
    preIntents: marker ? orderedIntents(hits.filter((h) => h.start < marker.start)) : intents,
    postIntents: marker ? orderedIntents(hits.filter((h) => h.start >= marker.end)) : [],
    slots,
    freeText,
    freeWanted,
    score: scoreOf(hits, { m: slots.minutes, a: slots.amount, o: slots.otp }),
  };
}

// What a customer said back. Floors, flats, minutes and OTPs become intents too.
export function understandCustomer(text, fallbackLang = 'ta') {
  const tokens = tokenize(text);
  let hits = refine(tokens, match(tokens, CUSTOMER_LEX), NEGATABLE_CUSTOMER);
  if (isQuestion(String(text), tokens, hits)) hits = hits.filter((h) => !NOT_IF_ASKED.customer.has(h.intent));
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
    // "I'm not at home, my brother will collect it": more than a quick reply can say.
    freeWanted: unexplained(tokens, hits, spans) >= 2,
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
