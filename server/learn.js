// "Did you mean …?" for sentences HaathFree doesn't know yet.
// When nothing matches, guess the likeliest action from two things:
//   1. where the order is: at the store, "picked up" is the likely next step;
//   2. how close the words are to phrases we already know, in any script.
// The rider is asked first. If they say yes, the action runs and the sentence
// is remembered, so the next time it just works (see riderTurn).
import { RIDER_INTENTS } from './lexicon.js';
import { tokenize } from './text.js';

// The sensible next steps at each point of a delivery, likeliest first.
// Only these are ever suggested: never SOS, cash or anything risky.
export const NEXT = {
  offline: ['online'],
  idle: ['next_order', 'earnings', 'offline'],
  offered: ['accept', 'reject'],
  accepted: ['arrived', 'navigate', 'details'],
  at_pickup: ['picked_up', 'not_ready', 'details'],
  picked_up: ['arrived', 'navigate', 'call_customer'],
  at_drop: ['delivered', 'call_customer', 'come_down', 'cant_find'],
};

// A guess this close is asked about at once; a weaker one only after a miss.
export const STRONG = 0.5;
const PRIOR = [0.1, 0.05, 0.02, 0];

const PHRASES = Object.fromEntries(Object.entries(RIDER_INTENTS).map(([intent, e]) => [
  intent, [...(e.phrases || []), ...(e.words || [])].map((p) => tokenize(p)).filter((t) => t.length),
]));

// Character-trigram overlap (Dice), so spelling, romanisation and
// speech-recognition variants still count as close: "utha" ~ "uthaa".
const gramCache = new Map();
function grams(s) {
  if (gramCache.has(s)) return gramCache.get(s);
  const t = ` ${s} `;
  const g = new Map();
  for (let i = 0; i + 3 <= t.length; i++) { const k = t.slice(i, i + 3); g.set(k, (g.get(k) || 0) + 1); }
  if (gramCache.size > 20000) gramCache.clear();
  gramCache.set(s, g);
  return g;
}
export function dice(a, b) {
  if (a === b) return 1;
  const A = grams(a), B = grams(b);
  let inter = 0, na = 0, nb = 0;
  for (const v of A.values()) na += v;
  for (const v of B.values()) nb += v;
  for (const [k, v] of A) if (B.has(k)) inter += Math.min(v, B.get(k));
  return na + nb ? (2 * inter) / (na + nb) : 0;
}

// A phrase with "not" in it can't match a sentence without one:
// "this one is fine" is not "not this one".
const NEGATIONS = new Set(['not', 'no', "don't", 'dont', 'never', 'nahi', 'nahin', 'nai', 'mat', 'नहीं', 'नही', 'मत', 'illa', 'illai', 'venda', 'vendam', 'இல்ல', 'இல்லை', 'வேண்டாம்', 'வேணாம்', 'ஆகல']);

// Longer words say more than "i", "the" or "ko".
const weight = (t) => Math.min([...t].length, 6);

// How well a sentence matches one known phrase: mostly how much of the phrase
// is in the sentence, a little how much of the sentence the phrase explains.
function phraseScore(words, phrase) {
  const best = (t, pool) => Math.max(...pool.map((x) => dice(t, x)));
  let cov = 0, cw = 0, prec = 0, pw = 0;
  for (const t of phrase) { cov += weight(t) * best(t, words); cw += weight(t); }
  for (const t of words) { prec += weight(t) * best(t, phrase); pw += weight(t); }
  const score = 0.7 * (cov / cw) + 0.3 * (prec / pw);
  const negated = (list) => list.some((t) => NEGATIONS.has(t) || [...NEGATIONS].some((n) => t.endsWith(n) && [...n].length >= 3));
  return negated(phrase) !== negated(words) ? score * 0.4 : score;
}

export function closeness(words, intent) {
  let top = { score: 0, phrase: null };
  for (const p of PHRASES[intent] || []) {
    const sc = phraseScore(words, p);
    if (sc > top.score) top = { score: sc, phrase: p.join(' ') };
  }
  return top;
}

// The best guess for a sentence in this state, or null if nothing fits.
export function guess(text, state) {
  const words = tokenize(text).filter((t) => !/\d/.test(t));
  const options = NEXT[state] || [];
  if (!words.length || !options.length) return null;
  let best = null;
  options.forEach((intent, i) => {
    const { score, phrase } = closeness(words, intent);
    const total = score + (PRIOR[i] ?? 0);
    if (!best || total > best.total) best = { intent, score, total, phrase };
  });
  return best;
}

// The same sentence, spelled once: what a learned phrase is stored under.
export const keyOf = (text) => tokenize(text).join(' ');

// A learned sentence said again, exactly or nearly (a recogniser rarely spells
// the same words twice the same way).
export function recall(text, list) {
  const key = keyOf(text);
  if (!key || !list?.length) return null;
  const exact = list.find((x) => x.key === key);
  if (exact) return exact;
  let best = null, bestScore = 0;
  for (const x of list) {
    const sc = dice(key, x.key);
    if (sc > bestScore) { best = x; bestScore = sc; }
  }
  return bestScore >= 0.85 ? best : null;
}
