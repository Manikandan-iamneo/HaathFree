// Optional upgrade: Sarvam AI (https://www.sarvam.ai) for free-text
// translation between Indian languages. Only used when SARVAM_API_KEY is set;
// without it HaathFree still works end to end (template messages in every
// language, browser speech), and these calls answer 501 "key not set".
const KEY = () => process.env.SARVAM_API_KEY || '';
const BCP = { hi: 'hi-IN', ta: 'ta-IN', kn: 'kn-IN', en: 'en-IN', te: 'te-IN', bn: 'bn-IN', mr: 'mr-IN' };

export const enabled = () => KEY().length > 0;

function notSet() {
  return Object.assign(new Error('SARVAM_API_KEY not set'), { status: 501 });
}

export async function translate(text, from, to, { timeoutMs = 8000 } = {}) {
  if (!enabled()) throw notSet();
  if (!BCP[from] || !BCP[to]) throw Object.assign(new Error('unsupported language'), { status: 400 });
  const res = await fetch('https://api.sarvam.ai/translate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'api-subscription-key': KEY() },
    body: JSON.stringify({ input: String(text).slice(0, 1000), source_language_code: BCP[from], target_language_code: BCP[to] }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw Object.assign(new Error(`Sarvam translate failed (${res.status})`), { status: 502 });
  const data = await res.json();
  return { text: data.translated_text ?? data.output ?? '', provider: 'sarvam' };
}
