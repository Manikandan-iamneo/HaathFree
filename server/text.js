// Text helpers shared by the number reader and the intent matcher.
import { TOKEN_ALIASES, HI_HINTS, TA_HINTS } from './lexicon.js';

const TAMIL = /[஀-௿]/;
const DEVANAGARI = /[ऀ-ॿ]/;
const KANNADA = /[ಀ-೿]/;

// One spelling per word: NFC, lower case, no zero-width joiners, no Hindi
// nukta (ज़ → ज) and chandrabindu written as anusvara (ँ → ं).
export function norm(s) {
  return String(s)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[‌‍]/g, '')
    .normalize('NFD')
    .replace(/़/g, '')
    .normalize('NFC')
    .replace(/ँ/g, 'ं')
    .replace(/[’‘`]/g, "'");
}

export function tokenize(text) {
  return norm(text)
    .replace(/(\d),(\d{3})\b/g, '$1$2')          // 1,200 -> 1200
    .replace(/(\d)\s*\.\s*(\d)/g, '$1.$2')        // "4 . 5" -> 4.5
    .replace(/([^\d\s.])\.(\d)/g, '$1 $2')        // rs.450 -> rs 450
    .replace(/(\d)([^\d\s.])/g, '$1 $2')          // 3rd -> 3 rd, 450rs -> 450 rs
    .replace(/([^\d\s.])(\d)/g, '$1 $2')          // ₹450 -> ₹ 450
    .replace(/[,!?;:"“”()[\]{}।॥|/\\–—-]+/g, ' ')
    .replace(/(^|\s)\.+|\.+(?=\s|$)/g, ' ')       // stray full stops, keep 4.5 and o.t.p
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => TOKEN_ALIASES[t] || t);
}

// Which language a sentence is in, from its script (or, for Latin text,
// a few telltale words). null means "keep the language already chosen".
export function detectLang(text) {
  if (TAMIL.test(text)) return 'ta';
  if (KANNADA.test(text)) return 'kn';
  if (DEVANAGARI.test(text)) return 'hi';
  const words = norm(text).split(/\s+/);
  const hi = words.filter((w) => HI_HINTS.has(w)).length;
  const ta = words.filter((w) => TA_HINTS.has(w)).length;
  if (hi > ta && hi > 0) return 'hi';
  if (ta > hi && ta > 0) return 'ta';
  return null;
}
