// HaathFree rider app. Hands-free loop: new orders and customer messages are
// read aloud, then the app listens; every reply is spoken back. Tap the mic
// once to start; tap again to finish talking or to interrupt.
// Styling: Tailwind classes, compiled into app.css.
import { listen, speak, stop as stopVoice, finishListening, canListen, translateOnDevice } from './voice.js';
import { icon } from './icons.js';
import qrcode from './vendor/qrcode.mjs';

const $ = (s) => document.querySelector(s);
const LN = {
  hi: { ta: 'तमिल', kn: 'कन्नड़', hi: 'हिंदी', en: 'अंग्रेज़ी' },
  ta: { ta: 'தமிழ்', kn: 'கன்னடம்', hi: 'ஹிந்தி', en: 'ஆங்கிலம்' },
  en: { ta: 'Tamil', kn: 'Kannada', hi: 'Hindi', en: 'English' },
};
const NATIVE = { hi: 'हिंदी', ta: 'தமிழ்', en: 'English' };
// Tamil case endings for language names ("from Kannada", "in Kannada").
const TA_FROM = { 'தமிழ்': 'தமிழிலிருந்து', 'கன்னடம்': 'கன்னடத்திலிருந்து', 'ஹிந்தி': 'ஹிந்தியிலிருந்து', 'ஆங்கிலம்': 'ஆங்கிலத்திலிருந்து' };
const TA_IN = { 'தமிழ்': 'தமிழில்', 'கன்னடம்': 'கன்னடத்தில்', 'ஹிந்தி': 'ஹிந்தியில்', 'ஆங்கிலம்': 'ஆங்கிலத்தில்' };
const UI = {
  hi: {
    online: 'ऑनलाइन', offline: 'ऑफ़लाइन', offlineTitle: "आप ऑफ़लाइन हैं। माइक दबाएं और बोलें 'ड्यूटी शुरू'", goOnline: 'ऑनलाइन जाएं',
    waitingTitle: 'ऑर्डर ढूंढ रहे हैं…', waitingSub: 'अगला ऑर्डर हम बोलकर सुनाएंगे।',
    newOrder: 'नया ऑर्डर', totalDistance: 'कुल दूरी', items: 'आइटम', payment: 'भुगतान', prepaid: 'प्रीपेड', paid: 'पैसा मिला', customerLang: 'ग्राहक की भाषा', accept: 'स्वीकार करें', reject: 'मना करें',
    goStore: 'स्टोर पर जाएं', atStore: 'स्टोर पर', goCustomer: 'ग्राहक के पास जाएं', atCustomer: 'ग्राहक के पास',
    otpNeeded: 'OTP ज़रूरी', otpChecked: 'OTP सही', noOtp: 'OTP नहीं',
    trySaying: 'बोलकर देखें', idle: 'दबाएं और बोलें', listening: 'सुन रहे हैं…', thinking: 'समझ रहे हैं…', speaking: 'बोल रहे हैं · रोकने के लिए दबाएं', spaceHint: 'या लैपटॉप पर Space दबाएं', paused: 'हैंड्स-फ्री रुका है। दबाकर बोलें।',
    typePh: 'बोलने की जगह लिखें', send: 'भेजें', undo: 'वापस लें', hf: 'हैंड्स-फ्री',
    today: 'आज', earnings: 'कमाई', orders: 'ऑर्डर', taps: 'टैप बचे', conversation: 'बातचीत',
    scanUpi: 'किसी भी UPI ऐप से स्कैन करके भुगतान करें', demoUpi: 'डेमो UPI ID: इसमें पैसे नहीं आ सकते।', cashReceived: 'कैश मिल गया', close: 'बंद करें',
    sos: 'SOS भेज दिया। मदद आ रही है। सपोर्ट आपकी लोकेशन देख सकता है। जहां हैं वहीं रहें।', ok: 'ठीक है', openMap: 'मैप खोलें',
    free: 'फ्री मोड: कोई API key नहीं चाहिए। आपके ब्राउज़र की अपनी आवाज़ इस्तेमाल होती है।',
    noMic: 'माइक्रोफ़ोन की अनुमति बंद है।', noSR: 'यह ब्राउज़र सुन नहीं सकता। सुझाव दबाएं या लिखें।', noNet: 'आवाज़ पहचान के लिए इंटरनेट चाहिए। तब तक नीचे लिखें।',
    collectCash: (n) => `₹${n} कैश लें`, toCust: (n) => `${n} को:`, custSaid: (l) => `ग्राहक ने कहा, ${l} से:`, custSaidPlain: 'ग्राहक ने कहा',
    delivered: (n) => `डिलीवर हो गया, +₹${n} कमाए`, calling: (n) => `${n} को कॉल कर रहे हैं…`, callDemo: 'डेमो कॉल। इंटीग्रेशन के बाद यह प्लेटफ़ॉर्म की अपनी कॉलिंग से अपने-आप जुड़ेगी।', connErr: 'नेटवर्क की दिक्कत। फिर से बोलिए।',
    noVoice: (l) => `इस डिवाइस में ${l} आवाज़ नहीं है, इसलिए जवाब अंग्रेज़ी में पढ़े जाएंगे।`, custMsgIn: (l) => `ग्राहक ने ${l} में मैसेज भेजा।`,
    steps: ['स्वीकार', 'स्टोर', 'पिकअप', 'गेट', 'डिलीवर'],
    phrases: { online: 'ड्यूटी शुरू', offline: 'ड्यूटी बंद', accept: 'हां, ले लो', reject: 'नहीं चाहिए', paid: 'पैसा मिल गया', undo: 'वापस लो' },
  },
  ta: {
    online: 'ஆன்லைன்', offline: 'ஆஃப்லைன்', offlineTitle: "நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். மைக்கைத் தட்டி 'டூட்டி ஸ்டார்ட்' என்று சொல்லுங்கள்", goOnline: 'ஆன்லைன் செல்',
    waitingTitle: 'ஆர்டர்களைத் தேடுகிறோம்…', waitingSub: 'அடுத்த ஆர்டரை சத்தமாகப் படிப்போம்.',
    newOrder: 'புதிய ஆர்டர்', totalDistance: 'மொத்த தூரம்', items: 'பொருட்கள்', payment: 'கட்டணம்', prepaid: 'முன்பணம்', paid: 'பணம் வந்தது', customerLang: 'வாடிக்கையாளர் மொழி', accept: 'ஏற்கவும்', reject: 'நிராகரி',
    goStore: 'கடைக்குச் செல்லுங்கள்', atStore: 'கடையில்', goCustomer: 'வாடிக்கையாளரிடம் செல்லுங்கள்', atCustomer: 'வாடிக்கையாளரிடம்',
    otpNeeded: 'OTP தேவை', otpChecked: 'OTP சரிபார்க்கப்பட்டது', noOtp: 'OTP இல்லை',
    trySaying: 'இப்படிச் சொல்லுங்கள்', idle: 'தட்டிப் பேசுங்கள்', listening: 'கேட்கிறோம்…', thinking: 'புரிந்துகொள்கிறோம்…', speaking: 'பேசுகிறோம் · நிறுத்த தட்டவும்', spaceHint: 'அல்லது லேப்டாப்பில் Space அழுத்தவும்', paused: 'ஹேண்ட்ஸ்-ஃப்ரீ நிறுத்தியிருக்கு. தட்டிப் பேசுங்கள்.',
    typePh: 'பேசுவதற்குப் பதில் தட்டச்சு செய்யுங்கள்', send: 'அனுப்பு', undo: 'செயல்தவிர்', hf: 'கைகளற்ற முறை',
    today: 'இன்று', earnings: 'வருமானம்', orders: 'ஆர்டர்கள்', taps: 'சேமித்த தட்டல்கள்', conversation: 'உரையாடல்',
    scanUpi: 'எந்த UPI செயலியிலும் ஸ்கேன் செய்து செலுத்துங்கள்', demoUpi: 'டெமோ UPI ID: இதில் பணம் பெற முடியாது.', cashReceived: 'பணம் கிடைத்தது', close: 'மூடு',
    sos: 'SOS அனுப்பப்பட்டது. உதவி வருகிறது. உங்கள் இருப்பிடத்தை சப்போர்ட் பார்க்க முடியும். இருக்கும் இடத்திலேயே இருங்கள்.', ok: 'சரி', openMap: 'வரைபடம் திற',
    free: 'இலவச முறை: API key தேவையில்லை. உங்கள் உலாவியின் உள்ளமைந்த குரலைப் பயன்படுத்துகிறது.',
    noMic: 'மைக்ரோஃபோன் அனுமதி தடுக்கப்பட்டுள்ளது.', noSR: 'இந்த உலாவியால் கேட்க முடியாது. பரிந்துரையைத் தட்டவும் அல்லது தட்டச்சு செய்யவும்.', noNet: 'குரல் அடையாளத்துக்கு இன்டர்நெட் வேணும். அதுவரை கீழே டைப் பண்ணுங்க.',
    collectCash: (n) => `₹${n} பணம் வசூலிக்கவும்`, toCust: (n) => `${n} அவர்களுக்கு:`, custSaid: (l) => `வாடிக்கையாளர் சொன்னது, ${TA_FROM[l] || l}:`, custSaidPlain: 'வாடிக்கையாளர் சொன்னது',
    delivered: (n) => `டெலிவரி முடிந்தது, +₹${n} சம்பாதித்தீர்கள்`, calling: (n) => `${n}-க்கு கால் பண்றோம்…`, callDemo: 'டெமோ கால். இணைத்த பிறகு, பிளாட்ஃபார்மின் சொந்த காலிங் மூலம் தானாக இணையும்.', connErr: 'நெட்வொர்க் பிரச்சனை. மறுபடி சொல்லுங்க.',
    noVoice: (l) => `இந்தச் சாதனத்தில் ${l} குரல் இல்லை, அதனால் பதில்கள் ஆங்கிலத்தில் படிக்கப்படும்.`, custMsgIn: (l) => `கஸ்டமர் ${TA_IN[l] || l} மெசேஜ் அனுப்பியிருக்காங்க.`,
    steps: ['ஏற்பு', 'கடை', 'எடுத்தது', 'வாசல்', 'டெலிவரி'],
    phrases: { online: 'டூட்டி ஸ்டார்ட்', offline: 'டூட்டி முடிஞ்சது', accept: 'சரி எடுக்கிறேன்', reject: 'வேண்டாம்', paid: 'பணம் வந்துடுச்சு', undo: 'அன்டு பண்ணு' },
  },
  en: {
    online: 'Online', offline: 'Offline', offlineTitle: "You're offline. Tap the mic and say 'go online'", goOnline: 'Go online',
    waitingTitle: 'Looking for orders…', waitingSub: "We'll read the next order out loud.",
    newOrder: 'New order', totalDistance: 'Total distance', items: 'Items', payment: 'Payment', prepaid: 'Prepaid', paid: 'Paid', customerLang: "Customer's language", accept: 'Accept', reject: 'Reject',
    goStore: 'Go to the store', atStore: 'At the store', goCustomer: 'Go to the customer', atCustomer: 'At the customer',
    otpNeeded: 'OTP needed', otpChecked: 'OTP checked', noOtp: 'No OTP',
    trySaying: 'Try saying', idle: 'Tap and speak', listening: 'Listening…', thinking: 'Understanding…', speaking: 'Speaking · tap to interrupt', spaceHint: 'or press Space on a laptop', paused: 'Hands-free paused. Tap to talk.',
    typePh: 'Type instead of speaking', send: 'Send', undo: 'Undo', hf: 'Hands-free',
    today: 'Today', earnings: 'Earnings', orders: 'Orders', taps: 'Taps saved', conversation: 'Conversation',
    scanUpi: 'Scan with any UPI app to pay', demoUpi: 'Demo UPI ID: it cannot receive money.', cashReceived: 'Cash received', close: 'Close',
    sos: 'SOS sent. Help is on the way. Support can see your location. Stay where you are.', ok: 'OK', openMap: 'Open map',
    free: "Free mode: no API keys needed. Uses your browser's built-in speech.",
    noMic: 'Microphone permission is blocked.', noSR: "This browser can't listen. Tap a suggestion or type instead.", noNet: 'Speech recognition needs an internet connection. Type meanwhile.',
    collectCash: (n) => `Collect ₹${n} cash`, toCust: (n) => `To ${n}:`, custSaid: (l) => `Customer said, from ${l}:`, custSaidPlain: 'Customer said',
    delivered: (n) => `Delivered, +₹${n} earned`, calling: (n) => `Calling ${n}…`, callDemo: "Demo call. Once integrated, it connects automatically through the platform's own calling.", connErr: 'Connection problem. Please say it again.',
    noVoice: (l) => `This device has no ${l} voice, so replies are read in English.`, custMsgIn: (l) => `The customer sent a message in ${l}.`,
    steps: ['Accepted', 'Store', 'Picked up', 'Gate', 'Delivered'],
    phrases: { online: 'go online', offline: 'go offline', accept: 'yes, accept', reject: 'reject', paid: 'payment received', undo: 'undo' },
  },
};
const HINTS = {
  offline: { hi: ['ड्यूटी शुरू'], ta: ['டூட்டி ஸ்டார்ட்'], en: ['Go online'] },
  idle: { hi: ['आज कितना कमाया', 'ड्यूटी बंद'], ta: ['இன்னைக்கு எவ்வளவு சம்பாதிச்சேன்', 'டூட்டி முடிஞ்சது'], en: ['How much did I earn', 'Go offline'] },
  offered: { hi: ['हां, ले लो', 'नहीं चाहिए'], ta: ['சரி எடுக்கிறேன்', 'வேண்டாம்'], en: ['Yes, accept', 'Reject'] },
  accepted: { hi: ['रेस्टोरेंट पहुंच गया', 'कस्टमर को बोलो 10 मिनट', 'रास्ता बताओ'], ta: ['கடைக்கு வந்துட்டேன்', 'கஸ்டமர் கிட்ட சொல்லு பத்து நிமிஷத்துல வரேன்', 'மேப் காட்டு'], en: ['Reached the store', 'Tell the customer 10 minutes', 'Navigate'] },
  at_pickup: { hi: ['ऑर्डर ले लिया', 'ऑर्डर रेडी नहीं है, 10 मिनट'], ta: ['எடுத்துட்டேன்', 'இன்னும் ரெடி ஆகல, பத்து நிமிஷம்'], en: ['Picked up', 'Order not ready, 10 minutes'] },
  picked_up: { hi: ['कस्टमर को बोलो 10 मिनट', 'गेट पे हूं, गेट बंद है', 'रास्ता बताओ', 'एक्सीडेंट हो गया'], ta: ['கஸ்டமர் கிட்ட சொல்லு பத்து நிமிஷத்துல வரேன்', 'கேட்ல இருக்கேன், கேட் மூடியிருக்கு', 'மேப் காட்டு', 'ஆக்சிடென்ட் ஆயிடுச்சு'], en: ['Tell the customer 10 minutes', "I'm at the gate, the gate is closed", 'Navigate', 'I had an accident'] },
};
// While "Did you mean …?" waits for an answer, the suggestions are the answer.
const YES_NO = { hi: ['हां', 'नहीं'], ta: ['ஆமா', 'இல்ல'], en: ['Yes', 'No'] };
const CASH_WORDS = { 450: 'चार सौ पचास', 180: 'एक सौ अस्सी' };
function dropHints(o, lang) {
  const otp = o.demoOtp ? `OTP ${o.demoOtp.split('').join(' ')}` : '';
  const call = { hi: 'कस्टमर को कॉल करो', ta: 'கஸ்டமருக்கு கால் பண்ணு', en: 'Call the customer' }[lang];
  if (o.payment.mode === 'cod' && !o.payment.paid) {
    const due = o.payment.due;
    const cash = o.payment.qr
      ? { hi: 'पैसा मिल गया, डिलीवर हो गया', ta: 'பணம் வந்துடுச்சு, டெலிவர் பண்ணிட்டேன்', en: 'Payment received, delivered' }
      : { hi: `${CASH_WORDS[due] || due} कैश`, ta: `${due} ரூபாய் கேஷ்`, en: `Cash ${due}` };
    return [cash[lang], call];
  }
  const need = o.otpRequired && !o.otpVerified;
  const done = { hi: 'डिलीवर हो गया', ta: 'டெலிவர் பண்ணிட்டேன்', en: 'Delivered' }[lang];
  return [need ? otp : done, call].filter(Boolean);
}

// Shared class strings (shadcn/ui-style button, switch and input).
const BTN = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';
const B = {
  primary: `${BTN} bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 px-4 py-2`,
  secondary: `${BTN} bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80 h-9 px-4 py-2`,
  success: `${BTN} shadow h-9 px-4 py-2 bg-success text-success-foreground hover:bg-success/90`,
  destructive: `${BTN} bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90 h-9 px-4 py-2`,
  icon: `${BTN} bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 w-9`,
  ghostSm: 'inline-flex items-center justify-center whitespace-nowrap font-medium cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground rounded-md text-xs h-7 gap-1 px-2',
};
const SWITCH = 'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent shadow-sm transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input';
const THUMB = 'pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0';
const sw = (id, on, label) => `<button type="button" role="switch" id="${id}" aria-checked="${on}" data-state="${on ? 'checked' : 'unchecked'}" aria-label="${label}" class="${SWITCH}"><span data-state="${on ? 'checked' : 'unchecked'}" class="${THUMB}"></span></button>`;
const setSwitch = (el, on) => { el.setAttribute('aria-checked', String(on)); el.dataset.state = on ? 'checked' : 'unchecked'; el.firstElementChild.dataset.state = el.dataset.state; };
const MIC = {
  base: 'flex size-20 items-center justify-center rounded-full transition-transform active:scale-95',
  idle: 'bg-primary text-primary-foreground', thinking: 'bg-primary text-primary-foreground',
  listening: 'animate-mic bg-destructive text-destructive-foreground', speaking: 'bg-accent text-accent-foreground',
};

// The rider app's frame; the demo page and /rider both mount it into #rider.
const SHELL = `
<div class="relative flex min-h-[760px] flex-col gap-3 bg-background p-4 text-foreground" id="riderRoot">
  <header class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
    <div class="flex min-w-0 items-center gap-2.5">
      <div class="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary font-display text-lg font-bold text-primary-foreground" id="avatar">R</div>
      <div class="min-w-0">
        <p class="truncate font-display text-base font-semibold leading-tight" id="who">Ravi</p>
        <p class="flex items-center gap-1 text-xs text-muted-foreground">${icon('Bike', 'size-3')}<span id="vehicle"></span></p>
      </div>
    </div>
    <label class="flex shrink-0 items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold">
      <span id="dutyText" class="text-muted-foreground">Offline</span>${sw('duty', false, 'Duty')}
    </label>
  </header>
  <div class="flex gap-1 rounded-full bg-secondary p-1" role="group" aria-label="Rider language" id="langs">
    ${['hi', 'ta', 'en'].map((l) => `<button type="button" data-lang="${l}" lang="${l}" aria-pressed="false" class="flex-1 rounded-full py-1.5 text-sm font-medium transition-colors text-muted-foreground hover:text-foreground">${NATIVE[l]}</button>`).join('')}
  </div>
  <p class="flex items-start gap-1.5 rounded-lg bg-secondary/60 px-3 py-2 text-[11px] leading-snug text-muted-foreground" role="status" id="noticeRow">${icon('Info', 'mt-0.5 size-3 shrink-0')}<span id="notice"></span></p>
  <section class="rounded-2xl bg-card p-4" id="task" aria-live="polite"></section>
  <section class="flex flex-col items-center gap-2 py-1">
    <button type="button" id="mic" data-state="idle" class="${MIC.base} ${MIC.idle}"></button>
    <p class="text-sm font-semibold" id="status"></p>
    <p class="w-full rounded-xl bg-card px-3 py-2 text-center text-base font-medium leading-snug" id="caption" aria-hidden="true" hidden></p>
    <p class="text-[11px] text-muted-foreground" id="spaceHint"></p>
    <p class="max-w-full truncate rounded-full bg-secondary px-3 py-1 text-sm italic" id="partial" hidden></p>
    <div class="flex items-center gap-3 text-xs">
      <label class="flex items-center gap-2">${sw('hf', true, 'Hands-free')}<span id="hfLabel">Hands-free</span></label>
      <button type="button" id="undo" disabled class="${B.ghostSm}">${icon('Undo2', 'size-3.5')}<span id="undoLabel">Undo</span></button>
    </div>
  </section>
  <section id="hintsWrap">
    <p class="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground" id="tryLabel"></p>
    <div class="flex flex-wrap gap-1.5" id="hints"></div>
  </section>
  <form class="flex gap-2" id="typebox">
    <input id="typed" autocomplete="off" class="flex h-9 w-full rounded-md border border-input px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm bg-secondary">
    <button type="submit" id="sendBtn" class="${B.icon}">${icon('Send', 'size-4')}</button>
  </form>
  <section class="min-h-0 flex-1">
    <p class="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground" id="convoLabel"></p>
    <ul class="max-h-64 space-y-2 overflow-y-auto pr-1" id="convo" aria-live="polite"></ul>
  </section>
  <section class="grid grid-cols-3 gap-2 rounded-2xl bg-card p-3 text-center">
    <p class="col-span-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground" id="tLabel"></p>
    <div><p class="font-display text-xl font-bold text-primary" id="tEarn">₹0</p><p class="text-[11px] text-muted-foreground" id="tEarnL"></p></div>
    <div><p class="font-display text-xl font-bold text-primary" id="tCount">0</p><p class="text-[11px] text-muted-foreground" id="tOrders"></p></div>
    <div><p class="font-display text-xl font-bold text-primary" id="tTaps">0</p><p class="text-[11px] text-muted-foreground" id="tTapsL"></p></div>
  </section>
  <div class="absolute inset-0 z-20 flex items-end bg-background/80 p-3 backdrop-blur-sm sm:items-center" id="overlay" role="dialog" aria-modal="true" hidden>
    <div class="w-full rounded-2xl bg-card p-5 shadow-phone" id="overlayCard"></div>
  </div>
</div>`;
$('#rider').innerHTML = SHELL;
const CROSSING_EMPTY = document.querySelector('#crossing')?.innerHTML || '';
// On the phone (/rider) pop-ups sit on the screen, not at the bottom of a long page.
if (!document.querySelector('#crossing')) {
  $('#overlay').classList.replace('absolute', 'fixed');
  $('#overlayCard').classList.add('mx-auto', 'max-w-md');
}

const state = {
  lang: 'hi',
  snap: null,
  mode: 'idle', // idle | listening | thinking | speaking
  armed: false, // mic tapped at least once: hands-free may open the mic by itself
  activated: false, // any tap/key: the browser now allows speech output
  handsFree: (() => { try { return localStorage.getItem('hf-handsfree') !== '0'; } catch { return true; } })(),
  silent: 0,
  queue: [],
  turnId: 0,
  lastHeard: '',
  overlay: null, // { type: 'qr' | 'sos' | 'delivered' | 'notice', ... }
  notice: null,
  free: true,
};
const t = () => UI[state.lang];

// ---------------------------------------------------------------- helpers
async function post(url, data) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.error || r.statusText), { status: r.status });
  return body;
}
const nm = (o) => (o ? o[state.lang] || o.en : '');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The notice line shows a problem when there is one, otherwise "free mode".
function showNotice() {
  const text = state.notice || (state.free ? t().free : '');
  $('#notice').textContent = text;
  $('#noticeRow').hidden = !text;
}
function banner(text, ms = 0) {
  state.notice = text;
  showNotice();
  clearTimeout(banner.t);
  if (ms) banner.t = setTimeout(() => { state.notice = null; showNotice(); }, ms);
}

// Hands-free means nobody touches the phone, so keep the screen on while on duty.
let wake = null;
let waking = false;
async function keepAwake(on) {
  try {
    if (on && !wake && !waking && navigator.wakeLock && document.visibilityState === 'visible') {
      waking = true;
      wake = await navigator.wakeLock.request('screen');
      wake.addEventListener('release', () => { wake = null; });
    } else if (!on && wake) {
      await wake.release();
      wake = null;
    }
  } catch { wake = null; } finally { waking = false; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') keepAwake(Boolean(state.snap?.rider.online));
});

function setMode(mode, text) {
  state.mode = mode;
  const mic = $('#mic');
  mic.dataset.state = mode;
  mic.className = `${MIC.base} ${MIC[mode] || MIC.idle}`;
  mic.innerHTML = mode === 'speaking' ? icon('Volume2', 'size-8') : icon('Mic', 'size-8');
  const label = text || t()[mode];
  mic.setAttribute('aria-label', label);
  $('#status').textContent = label;
  const hint = mode === 'idle' && !text;
  $('#spaceHint').textContent = hint ? t().spaceHint : '';
  $('#spaceHint').hidden = !hint;
}

// Conversation rows, newest first. kind: said | reply | sent | received
function addRow(kind, text, { en = '', label = '' } = {}) {
  const li = document.createElement('li');
  const showEn = en && en !== text && state.lang !== 'en';
  if (kind === 'said') {
    li.className = 'ml-8 rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground';
    li.textContent = text;
  } else if (kind === 'reply') {
    li.className = 'mr-8 rounded-2xl rounded-bl-sm bg-secondary px-3 py-2 text-sm';
    li.innerHTML = `<p class="flex gap-1.5">${icon('Volume2', 'mt-0.5 size-3.5 shrink-0 text-accent')}<span></span></p>${showEn ? '<p class="mt-1 text-[11px] text-muted-foreground"></p>' : ''}`;
    li.querySelector('span').textContent = text;
    if (showEn) li.lastElementChild.textContent = `EN: ${en}`;
  } else if (kind === 'sent') {
    li.className = 'mr-8 rounded-2xl border border-accent/40 bg-accent/10 px-3 py-2 text-sm';
    li.innerHTML = '<span class="font-semibold text-accent"></span> <span></span>';
    li.children[0].textContent = label;
    li.children[1].textContent = text;
  } else {
    li.className = 'mr-8 rounded-2xl border border-primary/40 bg-primary/10 px-3 py-2 text-sm';
    li.innerHTML = `<span class="font-semibold text-primary"></span> <span></span>${showEn ? '<p class="mt-1 text-[11px] text-muted-foreground"></p>' : ''}`;
    li.children[0].textContent = label;
    li.children[1].textContent = text;
    if (showEn) li.lastElementChild.textContent = `EN: ${en}`;
  }
  // The newest reply is also shown under the mic, so it can be read in a noisy place.
  if (kind === 'said') $('#caption').hidden = true;
  if (kind === 'reply' || kind === 'received') {
    $('#caption').textContent = label ? `${label} ${text}` : text;
    $('#caption').hidden = false;
  }
  const box = $('#convo');
  const partial = box.querySelector('[data-partial]');
  if (partial) partial.after(li); else box.prepend(li);
  while (box.children.length > 30) box.lastElementChild.remove();
  box.scrollTop = 0;
  return li;
}

function setPartial(text) {
  const box = $('#convo');
  let li = box.querySelector('[data-partial]');
  if (!text) { li?.remove(); $('#partial').hidden = true; return; }
  if (!li) {
    li = document.createElement('li');
    li.dataset.partial = '1';
    li.className = 'ml-8 rounded-2xl rounded-br-sm bg-primary/20 px-3 py-2 text-sm italic opacity-80';
    box.prepend(li);
  }
  li.textContent = `${text}…`;
  $('#partial').textContent = `“${text}…”`;
  $('#partial').hidden = false;
}

function beep() {
  if (!state.activated) return;
  try {
    const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
    [880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.connect(g); g.connect(ctx.destination);
      const t0 = ctx.currentTime + i * 0.16;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
      o.start(t0); o.stop(t0 + 0.15);
    });
  } catch { /* audio unavailable */ }
}

// ---------------------------------------------------------------- rendering
const STEP_OF = { accepted: 0, at_pickup: 1, picked_up: 2, at_drop: 3, delivered: 4 };

function progress(step, labels) {
  return `<ol class="grid grid-cols-5 gap-1" aria-label="Trip progress">${labels.map((s, i) => {
    const done = i <= step;
    return `<li class="flex min-w-0 flex-col items-center gap-1 text-center"><span class="flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${done ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground'}">${done ? icon('Check', 'size-3.5') : i + 1}</span><span class="w-full truncate text-[10px] leading-tight ${done ? 'text-foreground' : 'text-muted-foreground'}">${esc(s)}</span></li>`;
  }).join('')}</ol>`;
}
const fact = (label, value) => `<div class="rounded-lg bg-secondary px-2.5 py-1.5"><dt class="text-[10px] uppercase tracking-wide text-muted-foreground">${esc(label)}</dt><dd class="font-semibold">${esc(value)}</dd></div>`;
const chip = (text) => `<span class="rounded-full bg-secondary px-2.5 py-1">${esc(text)}</span>`;

function render(snap) {
  if (!snap) return;
  state.snap = snap;
  const r = snap.rider;
  const o = snap.order;
  const L = t();
  $('#who').textContent = nm(r.name);
  $('#avatar').textContent = r.name.en.charAt(0);
  $('#vehicle').textContent = r.vehicle;
  setSwitch($('#duty'), r.online);
  keepAwake(r.online);
  $('#dutyText').textContent = r.online ? L.online : L.offline;
  $('#dutyText').className = r.online ? 'text-success' : 'text-muted-foreground';
  document.querySelectorAll('#langs button').forEach((b) => {
    const on = b.dataset.lang === state.lang;
    b.setAttribute('aria-pressed', String(on));
    b.className = `flex-1 rounded-full py-1.5 text-sm font-medium transition-colors ${on ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`;
  });
  document.documentElement.lang = state.lang;
  showNotice();

  const key = !o ? (r.online ? 'idle' : 'offline') : o.status;
  const task = $('#task');
  if (!o) {
    task.innerHTML = r.online
      ? `<div class="flex items-center gap-3"><span class="relative flex size-3 shrink-0"><span class="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-70"></span><span class="relative inline-flex size-3 rounded-full bg-success"></span></span><div><p class="font-display text-lg font-semibold">${esc(L.waitingTitle)}</p><p class="text-sm text-muted-foreground">${esc(L.waitingSub)}</p></div></div>`
      : `<div class="space-y-3"><p class="font-display text-lg font-semibold leading-snug">${esc(L.offlineTitle)}</p><button type="button" id="goOnline" class="${B.primary} w-full">${esc(L.goOnline)}</button></div>`;
    $('#goOnline')?.addEventListener('click', () => sendTurn([L.phrases.online], true));
  } else {
    const cl = LN[state.lang][o.customerLang || o.customer.lang];
    const payTxt = o.payment.mode === 'cod' ? (o.payment.paid ? L.paid : L.collectCash(o.payment.due)) : L.prepaid;
    const items = o.items.reduce((n, i) => n + i.qty, 0);
    if (o.status === 'offered') {
      task.innerHTML = `<div class="space-y-3">
        <div class="flex items-baseline justify-between"><p class="text-xs font-semibold uppercase tracking-wider text-primary">${esc(L.newOrder)}</p><p class="font-display text-3xl font-bold text-primary">₹${o.payout}</p></div>
        <p class="font-display text-lg font-semibold">${esc(nm(o.store.name))}</p>
        <p class="text-sm text-muted-foreground">${esc(nm(o.store.area))} → ${esc(nm(o.customer.area))}</p>
        <dl class="grid grid-cols-2 gap-2 text-sm">${fact(L.totalDistance, `${(o.pickupKm + o.dropKm).toFixed(1)} km`)}${fact(L.items, String(items))}${fact(L.payment, payTxt)}${fact(L.customerLang, cl)}</dl>
        <div class="grid grid-cols-2 gap-2"><button type="button" id="rejectBtn" class="${B.secondary}">${esc(L.reject)}</button><button type="button" id="acceptBtn" class="${B.success}">${esc(L.accept)}</button></div>
      </div>`;
      $('#acceptBtn').onclick = () => sendTurn([L.phrases.accept], true);
      $('#rejectBtn').onclick = () => sendTurn([L.phrases.reject], true);
    } else {
      const toStore = o.status === 'accepted' || o.status === 'at_pickup';
      const doNow = { accepted: L.goStore, at_pickup: L.atStore, picked_up: L.goCustomer, at_drop: L.atCustomer }[o.status] || '';
      const dest = toStore ? nm(o.store.name) : nm(o.customer.name);
      const where = toStore ? `${nm(o.store.area)} · ${o.pickupKm} km` : `${nm(o.customer.area)} · ${o.dropKm} km`;
      const detail = toStore
        ? `<ul class="space-y-1 rounded-lg bg-secondary px-3 py-2 text-sm">${o.items.map((i) => `<li class="flex items-center gap-2">${icon('Package', 'size-3.5 text-primary')}${i.qty} × ${esc(i.name)}</li>`).join('')}</ul>`
        : `<p class="rounded-lg bg-secondary px-3 py-2 text-sm">${esc(o.customer.address)}, ${esc(nm(o.customer.area))}</p>`;
      const otpTxt = o.otpRequired ? (o.otpVerified ? L.otpChecked : L.otpNeeded) : L.noOtp;
      task.innerHTML = `<div class="space-y-3">
        <p class="text-xs font-semibold uppercase tracking-wider text-primary">${esc(doNow)}</p>
        <div><p class="font-display text-xl font-semibold">${esc(dest)}</p><p class="flex items-center gap-1 text-sm text-muted-foreground">${icon('MapPin', 'size-3.5')}${esc(where)}</p></div>
        ${detail}
        <div class="flex flex-wrap gap-1.5 text-xs">${chip(payTxt)}${chip(otpTxt)}${chip(`${L.customerLang}: ${cl}`)}</div>
      </div>
      <div class="mt-4">${progress(STEP_OF[o.status] ?? -1, L.steps)}</div>`;
    }
  }

  $('#tLabel').textContent = L.today;
  $('#tEarn').textContent = `₹${r.today.total}`;
  $('#tEarnL').textContent = L.earnings;
  $('#tCount').textContent = r.today.count;
  $('#tOrders').textContent = L.orders;
  $('#tTaps').textContent = r.voice.tapsSaved;
  $('#tTapsL').textContent = L.taps;
  $('#hfLabel').textContent = L.hf;
  $('#hf').setAttribute('aria-label', L.hf);
  $('#undo').disabled = !r.canUndo;
  $('#undoLabel').textContent = L.undo;
  $('#typed').placeholder = L.typePh;
  $('#typed').setAttribute('aria-label', L.typePh);
  $('#sendBtn').setAttribute('aria-label', L.send);
  $('#convoLabel').textContent = L.conversation;
  $('#tryLabel').textContent = L.trySaying;

  renderHints(key, o);
  syncQr(o);
  renderOverlay();
  seedConvo(snap);
  stageLabels(snap, o);
}

function stageLabels(snap, o) {
  const rl = $('#riderLabel');
  if (rl) rl.textContent = `Rider: ${snap.rider.name.en} speaks ${LN.en[state.lang]}`;
  const c = o?.customer || snap.lastOrder?.customer;
  const cl = o?.customerLang || snap.lastOrder?.customerLang || c?.lang;
  if (c && $('#custLabel')) $('#custLabel').textContent = `Customer: ${c.name.en} reads ${LN.en[cl]}`;
}

// After a reload, show the last few messages of the order so the screen isn't empty.
function seedConvo(snap) {
  if (state.seeded || $('#convo').children.length) return;
  state.seeded = true;
  const o = snap.order;
  if (!o) return;
  const custName = nm(o.customer.name);
  for (const m of o.messages.slice(-4)) {
    if (m.from === 'system') continue;
    const text = m.key === 'free' ? (m.from === 'rider' ? m.free.text : (m.text[state.lang] || m.free.text)) : (m.text[state.lang] || m.text.en);
    if (m.from === 'rider') addRow('sent', text, { label: t().toCust(custName) });
    else addRow('received', text, { en: m.key === 'free' ? '' : m.text.en, label: t().custSaid(LN[state.lang][o.customerLang] || '') });
  }
  const last = [...o.messages].reverse().find((m) => m.from !== 'system');
  if (last) bridgeFor(last, o, snap);
}

function renderHints(key, o) {
  const box = $('#hints');
  const list = state.asking ? YES_NO[state.lang] : key === 'at_drop' && o ? dropHints(o, state.lang) : (HINTS[key] || HINTS.idle)[state.lang];
  box.innerHTML = '';
  for (const h of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 text-sm text-foreground transition-colors hover:bg-primary/20';
    b.textContent = `“${h}”`;
    b.title = 'Tap to send this as if you had said it';
    b.onclick = () => { stopVoice(); sendTurn([h], true); };
    box.append(b);
  }
  $('#hintsWrap').hidden = !list.length;
}

// ---------------------------------------------------------------- overlays (QR, SOS, delivered, notices)
function syncQr(o) {
  const qr = o?.payment?.qr;
  const showing = state.overlay?.type === 'qr';
  if (qr && !o.payment.paid && state.qrClosed !== `${o.id}:${qr.at}`) {
    if (!showing || state.overlay.link !== qr.link) state.overlay = { type: 'qr', link: qr.link, amount: qr.amount, demo: qr.demo, key: `${o.id}:${qr.at}` };
  } else if (showing) state.overlay = null;
}

function upiId(link) {
  const m = /[?&]pa=([^&]+)/.exec(link);
  return m ? decodeURIComponent(m[1]) : '';
}

function renderOverlay() {
  const box = $('#overlay');
  const ov = state.overlay;
  if (!ov) { box.hidden = true; box.dataset.key = ''; return; }
  const L = t();
  const key = `${ov.type}:${ov.link || ov.text || ov.earned || ''}:${state.lang}`;
  box.hidden = false;
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  const card = $('#overlayCard');
  if (ov.type === 'qr') {
    const q = qrcode(0, 'M');
    q.addData(ov.link);
    q.make();
    card.innerHTML = `<div class="flex flex-col items-center gap-3 text-center">
      <p class="font-display text-3xl font-bold">₹${esc(ov.amount)}</p>
      <div class="rounded-xl bg-paper p-3"><div class="size-44" role="img" aria-label="UPI payment QR code">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div></div>
      <p class="text-sm font-medium">${esc(L.scanUpi)}</p>
      <p class="text-xs text-muted-foreground">${esc(upiId(ov.link))}${ov.demo ? ` · ${esc(L.demoUpi)}` : ''}</p>
      <div class="grid w-full grid-cols-2 gap-2"><button type="button" id="qrClose" class="${B.secondary}">${esc(L.close)}</button><button type="button" id="qrPaid" class="${B.success}">${esc(L.cashReceived)}</button></div>
    </div>`;
    card.querySelector('svg')?.setAttribute('class', 'size-full');
    $('#qrClose').onclick = () => { state.qrClosed = ov.key; state.overlay = null; renderOverlay(); };
    $('#qrPaid').onclick = () => { stopVoice(); sendTurn([L.phrases.paid], true); };
  } else if (ov.type === 'sos') {
    card.innerHTML = `<div class="flex flex-col items-center gap-3 text-center">${icon('AlertTriangle', 'size-12 text-destructive')}<p class="font-display text-lg font-semibold">${esc(L.sos)}</p><button type="button" id="ovOk" class="${B.destructive} w-full">${esc(L.ok)}</button></div>`;
  } else if (ov.type === 'delivered') {
    card.innerHTML = `<div class="flex flex-col items-center gap-3 text-center">${icon('CheckCircle2', 'size-12 text-success')}<p class="font-display text-xl font-semibold">${esc(L.delivered(ov.earned))}</p><button type="button" id="ovOk" class="${B.primary} w-full">${esc(L.ok)}</button></div>`;
  } else {
    card.innerHTML = `<div class="flex flex-col items-center gap-3 text-center">${ov.href ? icon('MapPin', 'size-10 text-primary') : icon('Phone', 'size-10 text-primary')}<p class="font-display text-lg font-semibold">${esc(ov.text)}</p>${ov.sub ? `<p class="text-xs text-muted-foreground">${esc(ov.sub)}</p>` : ''}${ov.href ? `<a href="${esc(ov.href)}" target="_blank" rel="noreferrer" class="text-sm font-medium text-primary underline">${esc(L.openMap)}</a>` : ''}<button type="button" id="ovOk" class="${B.secondary} w-full">${esc(L.ok)}</button></div>`;
  }
  const ok = $('#ovOk');
  if (ok) ok.onclick = () => { state.overlay = null; renderOverlay(); };
}

function showOverlay(ov) { state.overlay = ov; renderOverlay(); }

// ---------------------------------------------------------------- demo page: the latest message across languages
// The panel between the phones shows each message as it crosses languages:
// who said it, their own words, who received it and the text they got.
function showCrossing({ fromName, fromLang, original, toName, toLang, text, en }) {
  const box = $('#crossing');
  if (!box || !original || !text) return;
  box.innerHTML = `<p class="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Latest message, across languages</p>
    <div class="mt-4 space-y-3 animate-in fade-in slide-in-from-bottom-2">
      <div><p class="text-xs text-muted-foreground">${esc(fromName)} said, in ${esc(LN.en[fromLang] || fromLang)}</p><p class="font-display text-lg font-semibold">“${esc(original)}”</p></div>
      ${icon('ArrowDown', 'size-5 text-primary')}
      <div><p class="text-xs text-muted-foreground">${esc(toName)} received, in ${esc(LN.en[toLang] || toLang)}</p><p class="font-display text-lg font-semibold text-primary">${esc(text)}</p></div>
      ${en ? `<p class="border-t border-border pt-3 text-sm text-muted-foreground">English meaning: <span class="text-foreground">${esc(en)}</span></p>` : ''}
    </div>`;
}

const crossing = { turn: null, texts: [], en: [] };
function bridgeFor(msg, o, snap = state.snap) {
  const rider = snap.rider;
  const cl = o.customerLang || o.customer.lang;
  if (msg.from === 'rider') {
    const free = msg.key === 'free';
    const freeTr = free && msg.free.lang !== cl ? msg.text[cl] : null; // translated on the server
    const text = free ? (freeTr || msg.free.text) : (msg.text[cl] || msg.text.en);
    const original = msg.said?.text || (free ? msg.free.text : state.lastHeard || msg.text[rider.lang] || msg.text.en);
    const turn = `${msg.said?.text || ''}#${state.turnId}`;
    if (crossing.turn !== turn) Object.assign(crossing, { turn, texts: [], en: [] });
    crossing.texts.push(text);
    if (!free && cl !== 'en') crossing.en.push(msg.text.en);
    showCrossing({ fromName: rider.name.en, fromLang: msg.said?.lang || rider.lang, original, toName: o.customer.name.en, toLang: free && !freeTr ? msg.free.lang : cl, text: crossing.texts.join(' '), en: crossing.en.join(' ') });
  } else if (msg.from === 'customer') {
    crossing.turn = null;
    const rl = state.lang;
    const text = msg.key === 'free' ? (msg.text[rl] || msg.free.text) : (msg.text[rl] || msg.text.en);
    showCrossing({ fromName: o.customer.name.en, fromLang: msg.said?.lang || msg.free?.lang || cl, original: msg.said?.text || msg.free?.text || msg.text?.[cl] || msg.text?.en, toName: rider.name.en, toLang: rl, text, en: rl === 'en' || msg.key === 'free' ? '' : msg.text.en });
  }
}

// The customer phone on the demo page is an iframe; it reports its height so both phones sit naturally.
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.data?.type !== 'hf-height') return;
  const f = document.querySelector('.customer-frame');
  if (f) f.style.height = `${Math.max(760, Math.ceil(Number(e.data.h) || 0))}px`;
});

// ---------------------------------------------------------------- effects from a turn
function handleEffect(e) {
  const o = state.snap?.order;
  if (e.type === 'qr' && o) syncQr(o);
  if (e.type === 'map') state.overlay = { type: 'notice', text: t().openMap, href: e.url };
  if (e.type === 'call') state.overlay = { type: 'notice', text: t().calling(nm(e.name)), sub: t().callDemo };
  if (e.type === 'sos') { state.overlay = { type: 'sos' }; navigator.vibrate?.([200, 100, 200]); }
  if (e.type === 'delivered') state.overlay = { type: 'delivered', earned: e.earned };
  // Hands-free means no tap needed: calls, maps and "delivered" close by themselves.
  if (['call', 'map', 'delivered'].includes(e.type)) {
    const ov = state.overlay;
    setTimeout(() => { if (state.overlay === ov) { state.overlay = null; renderOverlay(); } }, 5000);
  }
  renderOverlay();
}

// ---------------------------------------------------------------- speech loop
async function speakReply(reply) {
  if (!state.activated || !reply) return;
  setMode('speaking');
  await speak(reply, { onFallback: (l) => banner(t().noVoice(LN[state.lang][l] || l), 9000) });
  if (state.mode === 'speaking') setMode('idle');
}

function enqueue(reply) {
  state.queue.push(reply);
  if (state.mode === 'idle') pump();
}

async function pump() {
  if (state.mode !== 'idle') return;
  const reply = state.queue.shift();
  if (!reply) return;
  await speakReply(reply);
  if (state.queue.length) return pump();
  if (state.handsFree && state.armed && state.mode === 'idle') listenTurn();
}

async function listenTurn() {
  if (!canListen) { banner(t().noSR); return; }
  if (state.mode !== 'idle') return;
  setMode('listening');
  try {
    const { alternatives } = await listen(state.lang, { onInterim: (text) => setPartial(text) });
    setPartial('');
    setMode('idle');
    if (!alternatives.length) {
      state.silent += 1;
      if (state.handsFree && state.silent < 2 && !state.queue.length) return listenTurn();
      setMode('idle', t().paused);
      return pump();
    }
    state.silent = 0;
    await sendTurn(alternatives);
  } catch (err) {
    setPartial('');
    setMode('idle');
    if (err.code === 'not-allowed' || err.code === 'service-not-allowed' || err.code === 'audio-capture') banner(t().noMic);
    else if (err.code === 'network') banner(t().noNet);
    pump();
  }
}

async function sendTurn(alternatives, typed = false) {
  if (!alternatives.length) return;
  state.activated = true;
  state.turnId += 1;
  state.lastHeard = alternatives[0];
  addRow('said', alternatives[0]);
  setMode('thinking');
  let r;
  try {
    r = await post('/api/rider/turn', { text: alternatives[0], alternatives, lang: state.lang });
  } catch {
    addRow('reply', t().connErr);
    setMode('idle');
    return;
  }
  state.asking = r.pending === 'did_you_mean';
  render(r.snapshot);
  for (const e of r.effects || []) handleEffect(e);
  if (r.reply) addRow('reply', r.reply.text, { en: r.reply.en });
  setMode('idle');
  if (r.reply) await speakReply(r.reply);
  if (state.queue.length) return pump();
  if (state.handsFree && state.armed && !typed && state.mode === 'idle') listenTurn();
}

// A message from the customer: translate free text on the device if we can.
async function customerMessage(msg, say, orderId) {
  let reply = say;
  const o = state.snap?.order;
  if (msg.key === 'free' && !say.translated) {
    const from = msg.free.lang;
    let tr = await translateOnDevice(msg.free.text, from, state.lang);
    if (!tr) {
      try { tr = (await post('/api/translate', { text: msg.free.text, from, to: state.lang })).text; } catch { tr = null; }
    }
    reply = tr
      ? { lang: state.lang, text: `${t().custSaidPlain}: ${tr}`, en: `Customer said: ${tr}` }
      : { lang: state.lang, text: t().custMsgIn(LN[state.lang][from] || from), en: `The customer sent a message in ${LN.en[from] || from}.` };
    addRow('received', tr || msg.free.text, { label: t().custSaid(LN[state.lang][from] || from) });
  } else if (msg.from === 'system') {
    addRow('received', reply.text, { en: reply.en, label: 'UPI:' });
  } else {
    addRow('received', reply.text, { en: reply.en, label: t().custSaid(LN[state.lang][o?.customerLang || 'en']) });
  }
  if (msg.from !== 'system' && o && (!orderId || o.id === orderId)) bridgeFor(msg, o);
  enqueue(reply);
}

// ---------------------------------------------------------------- wiring
$('#mic').onclick = () => {
  state.armed = true;
  state.activated = true;
  state.silent = 0;
  if (state.mode === 'listening') { finishListening(); return; }
  if (state.mode === 'speaking') { stopVoice(); setMode('idle'); listenTurn(); return; }
  if (state.mode === 'thinking') return;
  listenTurn();
};
document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || e.target.closest('input, textarea, button, select, [role=switch]')) return;
  e.preventDefault();
  $('#mic').click();
});
document.addEventListener('pointerdown', () => { state.activated = true; }, { capture: true });

setSwitch($('#hf'), state.handsFree);
$('#hf').onclick = (e) => {
  e.preventDefault();
  state.handsFree = !state.handsFree;
  setSwitch($('#hf'), state.handsFree);
  try { localStorage.setItem('hf-handsfree', state.handsFree ? '1' : '0'); } catch { /* private mode */ }
};
$('#typebox').onsubmit = (e) => {
  e.preventDefault();
  const v = $('#typed').value.trim();
  if (!v) return;
  $('#typed').value = '';
  stopVoice();
  sendTurn([v], true);
};
$('#undo').onclick = () => { stopVoice(); sendTurn([t().phrases.undo], true); };
$('#duty').onclick = (e) => { e.preventDefault(); stopVoice(); sendTurn([state.snap?.rider.online ? t().phrases.offline : t().phrases.online], true); };
document.querySelectorAll('#langs button').forEach((b) => {
  b.onclick = async () => {
    state.lang = b.dataset.lang;
    try { await post('/api/rider/lang', { lang: state.lang }); } catch { /* offline: keep local */ }
    render(state.snap);
    setMode(state.mode);
  };
});

const NOLIVE = new URLSearchParams(location.search).has('nolive');
if (NOLIVE) { const f = document.querySelector('.customer-frame'); if (f) f.src = '/customer?embed=1&nolive'; }

function connect() {
  if (NOLIVE) {
    fetch('/api/state?role=rider').then((r) => r.json()).then((snap) => { state.lang = snap.rider.lang; render(snap); setMode('idle'); });
    return;
  }
  const es = new EventSource('/api/events?role=rider');
  es.addEventListener('hello', (e) => {
    const { snapshot } = JSON.parse(e.data);
    if (!state.snap) state.lang = snapshot.rider.lang;
    render(snapshot);
    setMode(state.mode);
  });
  es.addEventListener('update', (e) => {
    const { event, snapshot, say } = JSON.parse(e.data);
    render(snapshot);
    if (event.type === 'offer' && say) {
      beep();
      if (state.overlay?.type === 'delivered') { state.overlay = null; renderOverlay(); }
      addRow('reply', say.text, { en: say.en });
      enqueue(say);
    }
    if (event.type === 'message' && event.to === 'customer' && snapshot.order) {
      const m = event.message;
      addRow('sent', m.key === 'free' ? m.free.text : (m.text[state.lang] || m.text.en), { label: t().toCust(nm(snapshot.order.customer.name)) });
      bridgeFor(m, snapshot.order, snapshot);
    }
    if (event.type === 'message' && event.to === 'rider' && say) customerMessage(event.message, say, event.orderId);
    if (event.type === 'paid' && event.method === 'upi' && state.overlay?.type === 'qr') { state.overlay = null; renderOverlay(); }
    if (event.type === 'reset') {
      $('#convo').innerHTML = '';
      state.queue = [];
      state.overlay = null;
      state.lastHeard = '';
      state.qrClosed = null;
      renderOverlay();
      const c = $('#crossing');
      if (c) c.innerHTML = CROSSING_EMPTY;
    }
  });
  es.onerror = () => { /* EventSource reconnects by itself */ };
}

(async function init() {
  setMode('idle');
  try {
    const cfg = await fetch('/api/config').then((r) => r.json());
    state.free = !cfg.sarvam;
  } catch { /* server not ready yet: the event stream will retry */ }
  showNotice();
  if (!canListen) banner(t().noSR);
  connect();
})();
