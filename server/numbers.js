// Spoken numbers → values, the way Indian riders and customers say them:
// "dhai sau" = 250, "saade teen sau" = 350, "ek hazaar do sau" = 1200,
// "நானூற்று ஐம்பது" = 450, "four fifty" = 450, "char paanch do ek" = OTP 4521,
// "das minute", "aadha ghanta", "teesri manzil", "3rd floor", "flat 304".
import {
  NUMBER_WORDS, COMBINING, HUNDRED, THOUSAND, FRACTION_BEFORE, FRACTION_WORDS, CURRENCY,
  MINUTE_WORDS, MINUTE_STEMS, HOUR_WORDS, HOUR_PHRASES, ORDINALS, ORDINAL_SUFFIX,
  FLOOR_WORDS, FLOOR_STEMS, FLAT_WORDS, OTP_WORDS, OTP_PHRASES,
} from './lexicon.js';
import { norm } from './text.js';

const n = (s) => norm(s);
const NUM = new Map([...NUMBER_WORDS].map(([k, v]) => [n(k), v]));
const COMB = new Map([...COMBINING].map(([k, v]) => [n(k), v]));
const set = (s) => new Set([...s].map(n));
const H = set(HUNDRED);
const K = set(THOUSAND);
const FB = new Map([...FRACTION_BEFORE].map(([k, v]) => [n(k), v]));
const FW = new Map([...FRACTION_WORDS].map(([k, v]) => [n(k), v]));
const CUR = set(CURRENCY);
const MIN = set(MINUTE_WORDS);
const MIN_STEMS = MINUTE_STEMS.map(n);
const HOUR = set(HOUR_WORDS);
const HOUR_PH = HOUR_PHRASES.map((p) => p.map(n));
const ORD = new Map([...ORDINALS].map(([k, v]) => [n(k), v]));
const ORD_SUF = set(ORDINAL_SUFFIX);
const FLOOR = set(FLOOR_WORDS);
const FLOOR_ST = FLOOR_STEMS.map(n);
const FLAT = set(FLAT_WORDS);
const OTP = set(OTP_WORDS);
const OTP_PH = OTP_PHRASES.map((p) => p.map(n));

const isDigits = (t) => /^\d+(\.\d+)?$/.test(t ?? '');
const isNum = (t) => t != null && (isDigits(t) || NUM.has(t) || COMB.has(t));
const valOf = (t) => (isDigits(t) ? parseFloat(t) : NUM.has(t) ? NUM.get(t) : COMB.get(t));
const place = (b) => (b % 1000 === 0 ? 1000 : b % 100 === 0 ? 100 : 10);

// Parse one number starting at token i. Returns { value, end, words } or null.
function parseAt(t, i, below = Infinity) {
  let j = i;
  let frac = 0;
  let value;
  if (FB.has(t[j]) && isNum(t[j + 1])) { frac = FB.get(t[j]); j++; }
  if (FW.has(t[j])) { value = FW.get(t[j]); j++; }
  else if (isNum(t[j])) {
    value = valOf(t[j]); j++;
    // Joining forms: twenty + one, இருபத்தி + ஒன்று, நானூற்று + ஐம்பது, ஆயிரத்து + இருநூறு.
    if (COMB.has(t[j - 1]) && !isDigits(t[j - 1]) && isNum(t[j]) && !isDigits(t[j])) {
      const tail = parseAt(t, j, place(value));
      if (tail && tail.value < place(value)) { value += tail.value; j = tail.end; }
    }
  } else return null;
  value += frac;
  if (H.has(t[j]) && value < 100) {
    value *= 100; j++;
    const tail = isNum(t[j]) ? parseAt(t, j, 100) : null;
    if (tail && tail.value < 100) { value += tail.value; j = tail.end; }
  }
  if (K.has(t[j]) && value < 1000) {
    value *= 1000; j++;
    const tail = isNum(t[j]) || FW.has(t[j]) ? parseAt(t, j, 1000) : null;
    if (tail && tail.value < 1000) { value += tail.value; j = tail.end; }
  }
  if (value >= below) return null;
  const words = t.slice(i, j).some((x) => !isDigits(x));
  return { value: Math.round(value * 100) / 100, start: i, end: j, words };
}

// Every number in the sentence, left to right.
export function readNumbers(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length;) {
    const r = parseAt(tokens, i);
    if (r) { out.push({ ...r, raw: tokens.slice(r.start, r.end).join(' ') }); i = r.end; } else i++;
  }
  return out;
}

const near = (tokens, span, testAt, reach = 2) => {
  for (let k = span.end; k < Math.min(tokens.length, span.end + reach); k++) if (testAt(k)) return true;
  for (let k = span.start - 1; k >= Math.max(0, span.start - reach); k--) if (testAt(k)) return true;
  return false;
};

// Rupees: a number next to a currency word wins; else "four fifty" style pairs; else the biggest number.
export function extractAmount(tokens, spans = readNumbers(tokens), { loose = false } = {}) {
  const isCur = (k) => CUR.has(tokens[k]);
  const withCur = spans.filter((s) => near(tokens, s, isCur));
  const pick = (list) => list.filter((s) => s.value >= 1 && s.value <= 200000).sort((a, b) => b.value - a.value)[0];
  // "four fifty" = 450: a word 1-9 followed straight away by a word 10-99.
  for (let i = 0; i + 1 < spans.length; i++) {
    const a = spans[i];
    const b = spans[i + 1];
    if (a.words && b.words && a.end === b.start && a.value >= 1 && a.value <= 9 && Number.isInteger(a.value) && b.value >= 10 && b.value <= 99) {
      if (withCur.includes(a) || withCur.includes(b) || loose) return a.value * 100 + b.value;
    }
  }
  const best = pick(withCur) || (loose ? pick(spans.filter((s) => !isMinuteSpan(tokens, s))) : null);
  return best ? best.value : null;
}

const isMinuteTok = (t) => t != null && (MIN.has(t) || MIN_STEMS.some((s) => t.startsWith(s)));
function isMinuteSpan(tokens, s) {
  return isMinuteTok(tokens[s.end]) || isMinuteTok(tokens[s.end + 1]);
}
function hourAt(tokens, k) {
  if (HOUR.has(tokens[k])) return 1;
  for (const ph of HOUR_PH) if (ph.every((w, x) => tokens[k + x] === w)) return ph.length;
  return 0;
}

// Minutes: "10 minute", "das minute mein", "பத்து நிமிஷத்துல", "aadha ghanta" (30), "ek ghanta" (60).
export function extractMinutes(tokens, spans = readNumbers(tokens)) {
  for (const s of spans) {
    if (isMinuteTok(tokens[s.end]) || (isMinuteTok(tokens[s.end + 1]) && !isNum(tokens[s.end]))) return s.value;
    for (const k of [s.end, s.end + 1]) if (hourAt(tokens, k)) return Math.round(s.value * 60);
  }
  for (let k = 0; k < tokens.length; k++) if (hourAt(tokens, k) && !spans.some((s) => s.end === k || s.end === k - 1)) return 60;
  return null;
}

// OTP: digits after "OTP" ("OTP 4 5 2 1", "otp char paanch do ek"), or a lone 4-6 digit number.
export function extractOtp(tokens, spans = readNumbers(tokens), { assume = false } = {}) {
  let from = -1;
  for (let k = 0; k < tokens.length; k++) {
    if (OTP.has(tokens[k])) { from = k + 1; break; }
    const ph = OTP_PH.find((p) => p.every((w, x) => tokens[k + x] === w));
    if (ph) { from = k + ph.length; break; }
  }
  const digitsOf = (list) => list.map((s) => (Number.isInteger(s.value) ? String(s.value) : '')).join('');
  if (from >= 0) {
    const after = spans.filter((s) => s.start >= from && s.start <= from + 8);
    const d = digitsOf(after);
    if (d.length >= 3 && d.length <= 8) return d;
    return null;
  }
  if (assume) {
    const single = spans.find((s) => !s.words && /^\d{4,6}$/.test(tokens[s.start]));
    if (single) return tokens[single.start];
    const run = spans.filter((s) => Number.isInteger(s.value) && s.value <= 9);
    if (run.length >= 4 && run.length <= 6 && run.length === spans.length) return digitsOf(run);
  }
  return null;
}

const isFloorTok = (t) => t != null && (FLOOR.has(t) || FLOOR_ST.some((s) => t.startsWith(s)));

// Floor: "teesri manzil", "மூணாவது மாடி", "ಮೂರನೇ ಮಹಡಿ", "3rd floor", "floor 3", "ground floor".
export function extractFloor(tokens, spans = readNumbers(tokens)) {
  for (let k = 0; k < tokens.length; k++) {
    if (ORD.has(tokens[k]) && (isFloorTok(tokens[k + 1]) || isFloorTok(tokens[k + 2]) || isFloorTok(tokens[k - 1]))) return ORD.get(tokens[k]);
  }
  for (const s of spans) {
    const suffix = ORD_SUF.has(tokens[s.end]);
    const after = suffix ? s.end + 1 : s.end;
    if (isFloorTok(tokens[after]) || isFloorTok(tokens[s.start - 1])) return s.value;
    if (suffix && Number.isInteger(s.value) && s.value <= 40 && tokens.some(isFloorTok)) return s.value;
  }
  for (let k = 0; k < tokens.length; k++) if (ORD.has(tokens[k]) && tokens.some(isFloorTok)) return ORD.get(tokens[k]);
  return null;
}

// Flat/house number: "flat 304", "flat number 12B" (digits part only).
export function extractFlat(tokens, spans = readNumbers(tokens)) {
  for (let k = 0; k < tokens.length; k++) {
    if (!FLAT.has(tokens[k])) continue;
    const s = spans.find((x) => x.start > k && x.start <= k + 2);
    if (s) return String(s.value);
  }
  return null;
}
