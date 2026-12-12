// DemoEats customer app: the rider's updates arrive in the customer's own
// language (Tamil, Kannada, Hindi or English). Replies by voice or a tap go
// to the rider in the rider's language.
// Styling: Tailwind classes, compiled into app.css.
import { listen, speak, stop as stopVoice, finishListening, canListen, translateOnDevice } from './voice.js';
import { icon } from './icons.js';

const $ = (s) => document.querySelector(s);
const EMBED = new URLSearchParams(location.search).has('embed');

const LN = {
  ta: { ta: 'தமிழ்', kn: 'கன்னடம்', hi: 'ஹிந்தி', en: 'ஆங்கிலம்' },
  kn: { ta: 'ತಮಿಳು', kn: 'ಕನ್ನಡ', hi: 'ಹಿಂದಿ', en: 'ಇಂಗ್ಲಿಷ್' },
  hi: { ta: 'तमिल', kn: 'कन्नड़', hi: 'हिंदी', en: 'अंग्रेज़ी' },
  en: { ta: 'Tamil', kn: 'Kannada', hi: 'Hindi', en: 'English' },
};
const NATIVE = { ta: 'தமிழ்', kn: 'ಕನ್ನಡ', hi: 'हिंदी', en: 'English' };
const UI = {
  ta: {
    order: 'ஆர்டர்', finding: 'டெலிவரி பார்ட்னரைத் தேடுகிறோம்…',
    st: { accepted: (r) => `${r} கடைக்குச் செல்கிறார்`, at_pickup: (r) => `${r} உங்கள் ஆர்டரை எடுக்கிறார்`, picked_up: (r) => `${r} உங்கள் ஆர்டருடன் வருகிறார்`, at_drop: (r) => `${r} உங்கள் வாசலில் இருக்கிறார்`, delivered: () => 'டெலிவரி முடிந்தது. மகிழுங்கள்!' },
    address: 'டெலிவரி முகவரி', rider: 'உங்கள் ரைடர்', otp: 'டெலிவரி OTP', tellRider: 'உங்கள் ரைடரிடம் சொல்லுங்கள்', messages: 'செய்திகள்', noMessages: 'இன்னும் செய்திகள் இல்லை',
    listen: 'கேளுங்கள்', translate: 'மொழிபெயர்', translating: 'மொழிபெயர்க்கிறது…', cantTranslate: 'இதை மொழிபெயர்க்க முடியவில்லை. ரைடரின் சொந்த வார்த்தைகள்.', noTranslate: 'மொழிபெயர்ப்புக்கு கணினியில் Chrome அல்லது Sarvam key வேண்டும்',
    you: 'நீங்கள்', more: 'மேலும் பதில்கள்', fewer: 'குறைவான பதில்கள்', floor: 'மாடி…', whichFloor: 'எந்த மாடி?', ground: 'தரை', typeMsg: 'செய்தியைத் தட்டச்சு செய்யுங்கள்', send: 'அனுப்பு', speak: 'பேசு', listening: 'கேட்கிறோம்…',
    speaks: (l) => `${l} பேசுவார்`, saidIn: (l) => `${({ 'தமிழ்': 'தமிழில்', 'கன்னடம்': 'கன்னடத்தில்', 'ஹிந்தி': 'ஹிந்தியில்', 'ஆங்கிலம்': 'ஆங்கிலத்தில்' })[l] || l} சொன்னது`, pay: (a) => `UPI மூலம் ₹${a} செலுத்து (டெமோ)`,
    hint: 'தமிழில் பேசுங்கள் அல்லது ஒரு பதிலைத் தட்டுங்கள். உங்கள் ரைடருக்கு அவரது மொழியில் சென்றடையும்.',
    q: { coming_down: 'கீழே வருகிறேன்', wait: '2 நிமிடம் காத்திருங்கள்', leave_security: 'செக்யூரிட்டியிடம் கொடுங்கள்', leave_door: 'வாசலில் வையுங்கள்', call_me: 'எனக்கு கால் பண்ணுங்கள்', come_in: 'உள்ளே வாருங்கள்', thanks: 'நன்றி', paid: 'பணம் செலுத்திவிட்டேன்' },
    waitN: (n) => `${n} நிமிடம் காத்திருங்கள்`, floorN: (n) => (n === 0 ? 'கிரவுண்ட் ஃப்ளோர்' : `${n}வது மாடி`), flat: (f) => `ஃப்ளாட் ${f}`,
  },
  kn: {
    order: 'ಆರ್ಡರ್', finding: 'ಡೆಲಿವರಿ ಪಾರ್ಟ್ನರ್ ಹುಡುಕುತ್ತಿದ್ದೇವೆ…',
    st: { accepted: (r) => `${r} ಅಂಗಡಿಗೆ ಹೋಗುತ್ತಿದ್ದಾರೆ`, at_pickup: (r) => `${r} ನಿಮ್ಮ ಆರ್ಡರ್ ತೆಗೆದುಕೊಳ್ಳುತ್ತಿದ್ದಾರೆ`, picked_up: (r) => `${r} ನಿಮ್ಮ ಆರ್ಡರ್ ಜೊತೆ ಬರುತ್ತಿದ್ದಾರೆ`, at_drop: (r) => `${r} ನಿಮ್ಮ ಗೇಟ್ ಬಳಿ ಇದ್ದಾರೆ`, delivered: () => 'ತಲುಪಿಸಲಾಗಿದೆ. ಆನಂದಿಸಿ!' },
    address: 'ಡೆಲಿವರಿ ವಿಳಾಸ', rider: 'ನಿಮ್ಮ ರೈಡರ್', otp: 'ಡೆಲಿವರಿ OTP', tellRider: 'ನಿಮ್ಮ ರೈಡರ್‌ಗೆ ತಿಳಿಸಿ', messages: 'ಸಂದೇಶಗಳು', noMessages: 'ಇನ್ನೂ ಸಂದೇಶಗಳಿಲ್ಲ',
    listen: 'ಕೇಳಿ', translate: 'ಅನುವಾದಿಸಿ', translating: 'ಅನುವಾದಿಸುತ್ತಿದೆ…', cantTranslate: 'ಇದನ್ನು ಅನುವಾದಿಸಲಾಗಲಿಲ್ಲ. ರೈಡರ್ ಅವರ ಸ್ವಂತ ಮಾತುಗಳು.', noTranslate: 'ಅನುವಾದಕ್ಕೆ ಕಂಪ್ಯೂಟರ್‌ನ Chrome ಅಥವಾ Sarvam key ಬೇಕು',
    you: 'ನೀವು', more: 'ಇನ್ನಷ್ಟು ಉತ್ತರಗಳು', fewer: 'ಕಡಿಮೆ ಉತ್ತರಗಳು', floor: 'ಮಹಡಿ…', whichFloor: 'ಯಾವ ಮಹಡಿ?', ground: 'ನೆಲ', typeMsg: 'ಸಂದೇಶ ಟೈಪ್ ಮಾಡಿ', send: 'ಕಳುಹಿಸಿ', speak: 'ಮಾತನಾಡಿ', listening: 'ಕೇಳುತ್ತಿದ್ದೇವೆ…',
    speaks: (l) => `${l} ಮಾತನಾಡುತ್ತಾರೆ`, saidIn: (l) => `${({ 'ತಮಿಳು': 'ತಮಿಳಿನಲ್ಲಿ', 'ಕನ್ನಡ': 'ಕನ್ನಡದಲ್ಲಿ', 'ಹಿಂದಿ': 'ಹಿಂದಿಯಲ್ಲಿ', 'ಇಂಗ್ಲಿಷ್': 'ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ' })[l] || l} ಹೇಳಿದ್ದು`, pay: (a) => `UPI ಮೂಲಕ ₹${a} ಪಾವತಿಸಿ (ಡೆಮೊ)`,
    hint: 'ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಉತ್ತರವನ್ನು ಒತ್ತಿ. ನಿಮ್ಮ ರೈಡರ್‌ಗೆ ಅವರ ಭಾಷೆಯಲ್ಲೇ ತಲುಪುತ್ತದೆ.',
    q: { coming_down: 'ಕೆಳಗೆ ಬರ್ತೀನಿ', wait: '2 ನಿಮಿಷ ಕಾಯಿರಿ', leave_security: 'ಸೆಕ್ಯೂರಿಟಿಗೆ ಕೊಡಿ', leave_door: 'ಬಾಗಿಲ ಬಳಿ ಇಡಿ', call_me: 'ನನಗೆ ಕಾಲ್ ಮಾಡಿ', come_in: 'ಒಳಗೆ ಬನ್ನಿ', thanks: 'ಧನ್ಯವಾದ', paid: 'ಪಾವತಿಸಿದ್ದೇನೆ' },
    waitN: (n) => `${n} ನಿಮಿಷ ಕಾಯಿರಿ`, floorN: (n) => (n === 0 ? 'ಗ್ರೌಂಡ್ ಫ್ಲೋರ್' : `${n}ನೇ ಮಹಡಿ`), flat: (f) => `ಫ್ಲ್ಯಾಟ್ ${f}`,
  },
  hi: {
    order: 'ऑर्डर', finding: 'डिलीवरी पार्टनर ढूंढ रहे हैं…',
    st: { accepted: (r) => `${r} स्टोर जा रहे हैं`, at_pickup: (r) => `${r} आपका ऑर्डर ले रहे हैं`, picked_up: (r) => `${r} आपका ऑर्डर लेकर आ रहे हैं`, at_drop: (r) => `${r} आपके गेट पर हैं`, delivered: () => 'डिलीवर हो गया। आनंद लें!' },
    address: 'डिलीवरी पता', rider: 'आपका राइडर', otp: 'डिलीवरी OTP', tellRider: 'अपने राइडर को बताएं', messages: 'संदेश', noMessages: 'अभी कोई संदेश नहीं',
    listen: 'सुनें', translate: 'अनुवाद करें', translating: 'अनुवाद हो रहा है…', cantTranslate: 'इसका अनुवाद नहीं हो सका। राइडर के अपने शब्द।', noTranslate: 'अनुवाद के लिए कंप्यूटर पर Chrome या Sarvam key चाहिए',
    you: 'आप', more: 'और जवाब', fewer: 'कम जवाब', floor: 'मंज़िल…', whichFloor: 'कौन सी मंज़िल?', ground: 'ग्राउंड', typeMsg: 'संदेश लिखें', send: 'भेजें', speak: 'बोलें', listening: 'सुन रहे हैं…',
    speaks: (l) => `${l} बोलते हैं`, saidIn: (l) => `${l} में कहा`, pay: (a) => `UPI से ₹${a} भरें (डेमो)`,
    hint: 'हिंदी में बोलें या कोई जवाब चुनें। आपके राइडर को उनकी अपनी भाषा में मिलेगा।',
    q: { coming_down: 'नीचे आ रहा हूं', wait: '2 मिनट रुकिए', leave_security: 'सिक्योरिटी को दे दीजिए', leave_door: 'दरवाजे पर रख दीजिए', call_me: 'मुझे कॉल कीजिए', come_in: 'अंदर आ जाइए', thanks: 'धन्यवाद', paid: 'पेमेंट कर दिया' },
    waitN: (n) => `${n} मिनट रुकिए`, floorN: (n) => (n === 0 ? 'ग्राउंड फ्लोर' : `फ्लोर ${n}`), flat: (f) => `फ्लैट ${f}`,
  },
  en: {
    order: 'Order', finding: 'Finding a delivery partner…',
    st: { accepted: (r) => `${r} is going to the store`, at_pickup: (r) => `${r} is picking up your order`, picked_up: (r) => `${r} is on the way with your order`, at_drop: (r) => `${r} is at your gate`, delivered: () => 'Delivered. Enjoy your order!' },
    address: 'Delivery address', rider: 'Your rider', otp: 'Delivery OTP', tellRider: 'Tell your rider', messages: 'Messages', noMessages: 'No messages yet',
    listen: 'Listen', translate: 'Translate', translating: 'Translating…', cantTranslate: "Couldn't translate this. Showing the rider's own words.", noTranslate: 'Translation needs desktop Chrome or a Sarvam key',
    you: 'You', more: 'More replies', fewer: 'Fewer replies', floor: 'Floor…', whichFloor: 'Which floor?', ground: 'Ground', typeMsg: 'Type a message', send: 'Send', speak: 'Speak', listening: 'Listening…',
    speaks: (l) => `Speaks ${l}`, saidIn: (l) => `Said in ${l}`, pay: (a) => `Pay ₹${a} by UPI (demo)`,
    hint: 'Speak in English or tap a reply. Your rider gets it in their own language.',
    q: { coming_down: "I'm coming down", wait: 'Wait 2 minutes', leave_security: 'Leave it with security', leave_door: 'Leave it at the door', call_me: 'Call me', come_in: 'Come in', thanks: 'Thank you', paid: "I've paid" },
    waitN: (n) => `Wait ${n} minutes`, floorN: (n) => (n === 0 ? 'Ground floor' : `Floor ${n}`), flat: (f) => `flat ${f}`,
  },
};
// The replies a customer most likely needs at each step; the rest sit behind "More replies".
const PRIMARY = {
  accepted: ['call_me', 'leave_door', 'leave_security'],
  at_pickup: ['call_me', 'leave_door', 'leave_security'],
  picked_up: ['leave_security', 'leave_door', 'floor', 'call_me'],
  at_drop: ['coming_down', 'wait', 'come_in', 'leave_security'],
  delivered: ['thanks'],
};
const ALL = ['coming_down', 'wait', 'leave_security', 'leave_door', 'call_me', 'come_in', 'floor', 'thanks'];
const STEP_OF = { accepted: 0, at_pickup: 1, picked_up: 2, at_drop: 3, delivered: 4 };
const STEPS = {
  ta: ['ஏற்பு', 'கடை', 'எடுத்தது', 'வாசல்', 'டெலிவரி'], kn: ['ಸ್ವೀಕಾರ', 'ಅಂಗಡಿ', 'ಪಿಕ್ ಅಪ್', 'ಗೇಟ್', 'ತಲುಪಿತು'],
  hi: ['स्वीकार', 'स्टोर', 'पिकअप', 'गेट', 'डिलीवर'], en: ['Accepted', 'Store', 'Picked up', 'Gate', 'Delivered'],
};

// Shared class strings (shadcn/ui-style button and input).
const BTN = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';
const MIC_IDLE = `${BTN} shadow h-9 w-9 shrink-0 bg-brand text-brand-foreground hover:bg-brand/90`;
const MIC_ON = `${BTN} shadow h-9 w-9 shrink-0 animate-mic bg-destructive text-destructive-foreground`;

const SHELL = `
<div class="flex min-h-[760px] flex-col gap-3 bg-paper p-4 text-paper-foreground" id="cRoot">
  <header class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
    <p class="font-display text-xl font-bold text-brand" id="cTitle">DemoEats</p>
    <label class="flex items-center gap-1 rounded-full bg-paper-muted px-2 py-1 text-sm">${icon('Languages', 'size-3.5 shrink-0')}
      <select id="cLang" aria-label="Customer language" class="bg-transparent outline-hidden">${Object.entries(NATIVE).map(([l, n]) => `<option value="${l}">${n}</option>`).join('')}</select>
    </label>
  </header>
  <section class="rounded-2xl bg-brand p-4 text-brand-foreground">
    <p class="text-xs opacity-80" id="cOrder"></p>
    <p class="mt-1 font-display text-xl font-semibold leading-snug" id="cStatus"></p>
    <div class="mt-3 rounded-xl bg-paper p-2.5" id="cStepsWrap" hidden></div>
  </section>
  <section class="flex items-center justify-between rounded-2xl border-2 border-dashed border-brand/50 bg-paper p-3" id="cOtp" hidden>
    <div><p class="text-xs text-paper-muted-foreground" id="cOtpTitle"></p><p class="text-sm font-medium" id="cOtpHint"></p></div>
    <p class="font-display text-3xl font-bold tracking-[0.2em] text-brand" id="cOtpVal"></p>
  </section>
  <section class="grid gap-2 text-sm">
    <div class="flex items-center gap-3 rounded-2xl bg-paper-muted p-3" id="cRider" hidden>
      <div class="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground">${icon('Bike', 'size-5')}</div>
      <div class="min-w-0"><p class="text-xs text-paper-muted-foreground" id="cRiderT"></p><p class="font-semibold" id="cRiderName"></p><p class="text-xs text-paper-muted-foreground" id="cRiderMeta"></p></div>
    </div>
    <div class="flex items-start gap-3 rounded-2xl bg-paper-muted p-3" id="cAddrBox" hidden>
      ${icon('MapPin', 'mt-0.5 size-4 shrink-0 text-brand')}
      <div><p class="text-xs text-paper-muted-foreground" id="cAddrT"></p><p class="font-medium" id="cAddr"></p></div>
    </div>
  </section>
  <button type="button" id="cPay" class="${BTN} shadow h-9 px-4 py-2 w-full gap-2 bg-brand text-brand-foreground hover:bg-brand/90" hidden>${icon('Wallet', 'size-4')}<span></span></button>
  <section class="min-h-0 flex-1">
    <p class="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-paper-muted-foreground" id="cMsgsT"></p>
    <ul class="max-h-72 space-y-2 overflow-y-auto pr-1" id="cMsgs" aria-live="polite"></ul>
  </section>
  <section class="space-y-2" id="cDock" hidden>
    <div class="flex flex-wrap gap-1.5" id="cQuick"></div>
    <div class="rounded-xl bg-paper-muted p-2" id="cFloors" hidden>
      <p class="mb-1.5 text-xs font-medium" id="cFloorT"></p>
      <div class="grid grid-cols-5 gap-1" id="cFloorGrid"></div>
    </div>
    <form class="flex gap-2" id="cForm">
      <button type="button" id="cMic" class="${MIC_IDLE}">${icon('Mic', 'size-4')}</button>
      <input id="cText" autocomplete="off" class="flex h-9 w-full rounded-md border px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm border-paper-border bg-paper">
      <button type="submit" id="cSend" class="${BTN} shadow h-9 w-9 shrink-0 bg-paper-foreground text-paper hover:bg-paper-foreground/90">${icon('Send', 'size-4')}</button>
    </form>
    <p class="text-[11px] text-paper-muted-foreground" id="cHint"></p>
  </section>
</div>`;
$('#app').innerHTML = SHELL;

const state = { lang: 'ta', snap: null, order: null, listening: false, activated: false, spoken: new Set(), translations: new Map(), notes: new Set(), more: false, floorOpen: false, quickKey: '' };
const t = () => UI[state.lang];
const nm = (o) => (o ? o[state.lang] || o.en : '');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function post(url, data) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.error || r.statusText), { status: r.status });
  return body;
}

function mineText(m) {
  const L = t();
  if (m.key === 'free') return m.free.text;
  if (m.key === 'wait') return m.vars?.n ? L.waitN(m.vars.n) : L.q.wait;
  if (m.key === 'floor') return [m.vars?.floor != null ? L.floorN(m.vars.floor) : '', m.vars?.flat ? L.flat(m.vars.flat) : ''].filter(Boolean).join(', ');
  if (m.key === 'share_otp') return `OTP ${m.vars?.digits || ''}`;
  return L.q[m.key] || m.key;
}

function progress(step) {
  return `<ol class="grid grid-cols-5 gap-1" aria-label="Trip progress">${STEPS[state.lang].map((s, i) => {
    const done = i <= step;
    return `<li class="flex min-w-0 flex-col items-center gap-1 text-center"><span class="flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${done ? 'border-brand bg-brand text-brand-foreground' : 'border-paper-border text-paper-muted-foreground'}">${done ? icon('Check', 'size-3.5') : i + 1}</span><span class="w-full truncate text-[10px] leading-tight ${done ? 'text-paper-foreground' : 'text-paper-muted-foreground'}">${esc(s)}</span></li>`;
  }).join('')}</ol>`;
}

function render(snap) {
  if (!snap) return;
  state.snap = snap;
  // The order on screen: the live one (even while it is still being offered), else the last one.
  const o = snap.order || snap.lastOrder;
  const isNew = o && state.order?.id !== o.id;
  if (isNew && o.customerLang) state.lang = o.customerLang;
  state.order = o;
  const L = t();
  document.documentElement.lang = state.lang;
  $('#cLang').value = state.lang;
  $('#cTitle').textContent = snap.platform?.name || 'DemoEats';
  $('#cText').placeholder = L.typeMsg;
  $('#cText').setAttribute('aria-label', L.typeMsg);
  $('#cSend').setAttribute('aria-label', L.send);
  if (!state.listening) { $('#cHint').textContent = L.hint; $('#cMic').setAttribute('aria-label', L.speak); }
  $('#cMsgsT').textContent = L.messages;

  const hasRider = o && o.status !== 'offered';
  const riderName = nm(snap.rider.name);
  $('#cOrder').textContent = o ? `${L.order} #${o.id} · ${nm(o.store.name)}` : '';
  $('#cStatus').textContent = hasRider ? (L.st[o.status] || (() => ''))(riderName) : L.finding;
  $('#cStepsWrap').hidden = !hasRider;
  if (hasRider) $('#cStepsWrap').innerHTML = progress(STEP_OF[o.status] ?? -1);

  $('#cOtp').hidden = !(hasRider && o.otpRequired && !o.otpVerified && o.status !== 'delivered');
  if (o) {
    $('#cOtpTitle').textContent = L.otp;
    $('#cOtpHint').textContent = L.tellRider;
    $('#cOtpVal').textContent = o.otp || '----';
  }
  $('#cRider').hidden = !hasRider;
  $('#cRiderT').textContent = L.rider;
  $('#cRiderName').textContent = `${riderName} · ${snap.rider.vehicle}`;
  $('#cRiderMeta').textContent = o ? L.speaks(LN[state.lang][o.riderLang || snap.rider.lang]) : '';
  $('#cAddrBox').hidden = !o;
  $('#cAddrT').textContent = L.address;
  if (o) $('#cAddr').textContent = `${o.customer.address}, ${nm(o.customer.area)}`;

  const pay = $('#cPay');
  pay.hidden = !(o && o.payment.mode === 'cod' && !o.payment.paid && o.payment.qr && o.status !== 'delivered');
  if (o) pay.querySelector('span').textContent = L.pay(o.payment.qr?.amount || o.payment.due);

  renderMessages(o);
  renderQuick(hasRider ? o.status : null);
  reportHeight();
}

function renderMessages(o) {
  const L = t();
  const box = $('#cMsgs');
  const shown = o ? o.messages.filter((m) => m.from !== 'system') : [];
  box.innerHTML = shown.length ? '' : `<li class="text-sm text-paper-muted-foreground">${esc(L.noMessages)}</li>`;
  for (const m of [...shown].reverse()) {
    const li = document.createElement('li');
    if (m.from === 'customer') {
      li.className = 'ml-10 rounded-2xl rounded-br-sm bg-paper-foreground px-3 py-2 text-sm text-paper';
      li.innerHTML = `<p class="text-[10px] opacity-70">${esc(L.you)}</p><span></span>`;
      li.querySelector('span').textContent = mineText(m);
      box.append(li);
      continue;
    }
    if (m.key === 'delivered') {
      li.className = 'flex items-center gap-2 rounded-2xl bg-paper-muted px-3 py-2 text-sm font-medium';
      li.innerHTML = `${icon('CheckCircle2', 'size-4 shrink-0 text-brand')}<span></span>`;
      li.querySelector('span').textContent = m.text[state.lang] || m.text.en;
      box.append(li);
      continue;
    }
    const free = m.key === 'free';
    // A translation made on the server (Sarvam key) or on this device.
    const tr = free ? (state.translations.get(`${m.id}:${state.lang}`) || (m.free.lang !== state.lang ? m.text?.[state.lang] : null) || null) : null;
    const text = free ? (tr || m.free.text) : (m.text[state.lang] || m.text.en);
    const from = free ? m.free.lang : (m.said?.lang || o.riderLang || state.snap.rider.lang);
    const original = free ? (tr ? m.free.text : '') : (m.said?.text || '');
    li.className = `mr-6 rounded-2xl rounded-bl-sm px-3 py-2 text-sm ${m.key === 'cash_due' ? 'border-2 border-brand bg-paper' : 'bg-paper-muted'}`;
    li.innerHTML = `<p class="font-medium"></p>${free && !tr ? `<p class="mt-1 text-[11px] text-paper-muted-foreground">${esc(L.cantTranslate)}</p>` : ''}${state.notes.has(m.id) ? `<p class="mt-1 text-[11px] text-paper-muted-foreground">${esc(L.noTranslate)}</p>` : ''}
      <div class="mt-1.5 flex items-center gap-3 text-[11px] text-paper-muted-foreground"><span></span></div>
      <div class="mt-1 flex gap-3 text-xs font-medium text-brand"><button type="button" class="flex items-center gap-1 hover:underline" data-act="listen">${icon('Volume2', 'size-3.5')}${esc(L.listen)}</button>${free && !tr ? `<button type="button" class="flex items-center gap-1 hover:underline" data-act="translate">${icon('Languages', 'size-3.5')}${esc(L.translate)}</button>` : ''}</div>`;
    li.querySelector('p').textContent = text;
    li.querySelector('div span').textContent = `${L.saidIn(LN[state.lang][from] || from)}${original ? ` · “${original}”` : ''}`;
    li.querySelector('[data-act=listen]').onclick = () => { state.activated = true; speak({ lang: free && !tr ? from : state.lang, text, en: m.text?.en || text }); };
    li.querySelector('[data-act=translate]')?.addEventListener('click', (e) => translateFree(m, e.currentTarget));
    box.append(li);
  }
  box.scrollTop = 0;
}

async function translateFree(m, btn) {
  btn.lastChild.textContent = t().translating;
  let tr = await translateOnDevice(m.free.text, m.free.lang, state.lang);
  if (!tr) {
    try { tr = (await post('/api/translate', { text: m.free.text, from: m.free.lang, to: state.lang })).text; } catch { tr = null; }
  }
  if (tr) state.translations.set(`${m.id}:${state.lang}`, tr); else state.notes.add(m.id);
  renderMessages(state.order);
}

function renderQuick(status) {
  const L = t();
  $('#cDock').hidden = !status;
  if (state.quickKey !== `${state.order?.id}:${status}`) { state.quickKey = `${state.order?.id}:${status}`; state.more = false; state.floorOpen = false; }
  const box = $('#cQuick');
  box.innerHTML = '';
  if (!status) return;
  const keys = state.more ? ALL : (PRIMARY[status] || []);
  for (const k of keys) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rounded-full border border-paper-border bg-paper px-3 py-1.5 text-sm transition-colors hover:border-brand hover:text-brand';
    b.textContent = k === 'floor' ? L.floor : L.q[k];
    b.onclick = () => (k === 'floor' ? (state.floorOpen = !state.floorOpen, renderFloors()) : quick(k, k === 'wait' ? { n: 2 } : {}, L.q[k]));
    box.append(b);
  }
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'px-2 py-1.5 text-sm font-medium text-brand underline-offset-2 hover:underline';
  more.textContent = state.more ? L.fewer : L.more;
  more.onclick = () => { state.more = !state.more; renderQuick(status); reportHeight(); };
  box.append(more);
  renderFloors();
}

function renderFloors() {
  const box = $('#cFloors');
  box.hidden = !state.floorOpen;
  if (!state.floorOpen) return;
  $('#cFloorT').textContent = t().whichFloor;
  $('#cFloorGrid').innerHTML = '';
  for (let n = 0; n <= 9; n++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rounded-md bg-paper py-1.5 text-sm hover:text-brand';
    b.textContent = n === 0 ? t().ground : String(n);
    b.setAttribute('aria-label', t().floorN(n));
    b.onclick = () => { state.floorOpen = false; renderFloors(); quick('floor', { floor: n }, t().floorN(n)); };
    $('#cFloorGrid').append(b);
  }
  reportHeight();
}

async function quick(intent, vars, label) {
  state.activated = true;
  try { await post('/api/customer/reply', { orderId: state.order?.id, intent, vars, label }); } catch { /* order finished */ }
}

async function sendText(alternatives) {
  try { await post('/api/customer/reply', { orderId: state.order?.id, text: alternatives[0], alternatives, lang: state.lang }); } catch { /* order finished */ }
}

// New rider messages are read aloud on a standalone customer phone.
function maybeSpeak(m) {
  if (EMBED || !state.activated || state.spoken.has(m.id) || m.from !== 'rider' || m.key === 'free') return;
  state.spoken.add(m.id);
  speak({ lang: state.lang, text: m.text[state.lang] || m.text.en, en: m.text.en });
}

// On the demo page this app sits in an iframe: tell the page how tall it is.
function reportHeight() {
  if (!EMBED || window.parent === window) return;
  requestAnimationFrame(() => window.parent.postMessage({ type: 'hf-height', h: $('#cRoot').scrollHeight }, location.origin));
}

$('#cMic').onclick = async () => {
  state.activated = true;
  if (state.listening) { finishListening(); return; }
  if (!canListen) { $('#cText').focus(); return; }
  stopVoice();
  state.listening = true;
  $('#cMic').className = MIC_ON;
  $('#cMic').setAttribute('aria-label', t().listening);
  $('#cHint').textContent = t().listening;
  try {
    const { alternatives } = await listen(state.lang, { onInterim: (x) => { $('#cText').value = x; } });
    $('#cText').value = '';
    if (alternatives.length) await sendText(alternatives);
  } catch { /* mic blocked: typing still works */ }
  state.listening = false;
  $('#cMic').className = MIC_IDLE;
  $('#cMic').setAttribute('aria-label', t().speak);
  $('#cHint').textContent = t().hint;
};
$('#cForm').onsubmit = (e) => {
  e.preventDefault();
  const v = $('#cText').value.trim();
  if (!v) return;
  $('#cText').value = '';
  state.activated = true;
  sendText([v]);
};
$('#cPay').onclick = async () => {
  state.activated = true;
  try { await post('/api/customer/pay', { orderId: state.order?.id }); } catch { /* already paid */ }
};
$('#cLang').onchange = async (e) => {
  state.lang = e.target.value;
  state.activated = true;
  if (state.order) { try { await post('/api/customer/lang', { orderId: state.order.id, lang: state.lang }); } catch { /* finished order */ } }
  render(state.snap);
};
document.addEventListener('pointerdown', () => { state.activated = true; }, { capture: true });
if (EMBED && 'ResizeObserver' in window) new ResizeObserver(reportHeight).observe($('#cRoot'));
document.fonts?.ready.then(reportHeight);

if (new URLSearchParams(location.search).has('nolive')) {
  fetch('/api/state?role=customer').then((r) => r.json()).then(render);
} else {
  const es = new EventSource('/api/events?role=customer');
  es.addEventListener('hello', (e) => render(JSON.parse(e.data).snapshot));
  es.addEventListener('update', (e) => {
    const { event, snapshot } = JSON.parse(e.data);
    render(snapshot);
    if (event.type === 'message' && event.to === 'customer') maybeSpeak(event.message);
  });
}
