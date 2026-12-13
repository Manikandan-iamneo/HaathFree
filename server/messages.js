// Everything HaathFree says or sends, as templates.
//  - TO_CUSTOMER: rider → customer messages in Tamil, Kannada, Hindi, English.
//  - TO_RIDER:    customer → rider messages in Hindi, Tamil, English.
//  - RIDER:       replies spoken to the rider (Hindi, Tamil, English).
// "Translation by understanding": we send a known message in the listener's
// language instead of machine-translating free speech, so nothing is garbled.

export const CUSTOMER_LANGS = ['ta', 'kn', 'hi', 'en'];
export const RIDER_LANGS = ['hi', 'ta', 'en'];

// Tamil "in <language>" (spoken style): கன்னடத்துல, not கன்னடம்-ல.
const TA_IN = { 'தமிழ்': 'தமிழ்ல', 'கன்னடம்': 'கன்னடத்துல', 'ஹிந்தி': 'ஹிந்தியில', 'ஆங்கிலம்': 'ஆங்கிலத்துல' };
const taIn = (name) => TA_IN[name] || `${name}-ல`;

export const LANG_NAMES = {
  hi: { ta: 'तमिल', kn: 'कन्नड़', hi: 'हिंदी', en: 'अंग्रेज़ी' },
  ta: { ta: 'தமிழ்', kn: 'கன்னடம்', hi: 'ஹிந்தி', en: 'ஆங்கிலம்' },
  kn: { ta: 'ತಮಿಳು', kn: 'ಕನ್ನಡ', hi: 'ಹಿಂದಿ', en: 'ಇಂಗ್ಲಿಷ್' },
  en: { ta: 'Tamil', kn: 'Kannada', hi: 'Hindi', en: 'English' },
};

const nm = (o, lang) => (o && typeof o === 'object' ? o[lang] || o.en : o ?? '');
const rs = (n) => `₹${Math.round(Number(n) * 100) / 100}`;
const km = (n) => String(Math.round(Number(n) * 10) / 10);
const spaced = (d) => String(d).split('').join(' ');

// ------------------------------------------------------------ rider → customer
export const TO_CUSTOMER = {
  assigned: {
    ta: (v) => `${nm(v.rider, 'ta')} உங்கள் டெலிவரி பார்ட்னர். இப்போது ${nm(v.store, 'ta')}-க்கு செல்கிறார்.`,
    kn: (v) => `${nm(v.rider, 'kn')} ನಿಮ್ಮ ಡೆಲಿವರಿ ಪಾರ್ಟ್ನರ್. ಈಗ ${nm(v.store, 'kn')}ಗೆ ಹೋಗುತ್ತಿದ್ದಾರೆ.`,
    hi: (v) => `${nm(v.rider, 'hi')} आपके डिलीवरी पार्टनर हैं। अभी ${nm(v.store, 'hi')} जा रहे हैं।`,
    en: (v) => `${nm(v.rider, 'en')} is your delivery partner, now heading to ${nm(v.store, 'en')}.`,
  },
  at_store: {
    ta: (v) => `${nm(v.rider, 'ta')} ${nm(v.store, 'ta')}-க்கு வந்துவிட்டார்.`,
    kn: (v) => `${nm(v.rider, 'kn')} ${nm(v.store, 'kn')} ತಲುಪಿದ್ದಾರೆ.`,
    hi: (v) => `${nm(v.rider, 'hi')} ${nm(v.store, 'hi')} पहुंच गए हैं।`,
    en: (v) => `${nm(v.rider, 'en')} has reached ${nm(v.store, 'en')}.`,
  },
  not_ready: {
    ta: (v) => `${nm(v.store, 'ta')} உங்கள் ஆர்டரை இன்னும் தயார் செய்கிறது${v.n ? `, இன்னும் சுமார் ${v.n} நிமிடம்` : ''}.`,
    kn: (v) => `${nm(v.store, 'kn')} ನಿಮ್ಮ ಆರ್ಡರ್ ಇನ್ನೂ ತಯಾರಿಸುತ್ತಿದೆ${v.n ? `, ಇನ್ನೂ ಸುಮಾರು ${v.n} ನಿಮಿಷ` : ''}.`,
    hi: (v) => `${nm(v.store, 'hi')} अभी आपका ऑर्डर तैयार कर रहा है${v.n ? `, लगभग ${v.n} मिनट और` : ''}।`,
    en: (v) => `${nm(v.store, 'en')} is still preparing your order${v.n ? `, about ${v.n} more minutes` : ''}.`,
  },
  picked_up: {
    ta: (v) => `${nm(v.rider, 'ta')} உங்கள் ஆர்டரை எடுத்துக்கொண்டு வருகிறார்.`,
    kn: (v) => `${nm(v.rider, 'kn')} ನಿಮ್ಮ ಆರ್ಡರ್ ತೆಗೆದುಕೊಂಡು ಬರುತ್ತಿದ್ದಾರೆ.`,
    hi: (v) => `${nm(v.rider, 'hi')} ने आपका ऑर्डर ले लिया है और रास्ते में हैं।`,
    en: (v) => `${nm(v.rider, 'en')} has picked up your order and is on the way.`,
  },
  on_the_way: {
    ta: (v) => `${nm(v.rider, 'ta')} வழியில் இருக்கிறார், விரைவில் வந்துவிடுவார்.`,
    kn: (v) => `${nm(v.rider, 'kn')} ದಾರಿಯಲ್ಲಿದ್ದಾರೆ, ಬೇಗ ಬರುತ್ತಾರೆ.`,
    hi: (v) => `${nm(v.rider, 'hi')} रास्ते में हैं, जल्दी पहुंचेंगे।`,
    en: (v) => `${nm(v.rider, 'en')} is on the way and will reach you soon.`,
  },
  eta: {
    ta: (v) => `${nm(v.rider, 'ta')} சுமார் ${v.n} நிமிடத்தில் வந்துவிடுவார்.`,
    kn: (v) => `${nm(v.rider, 'kn')} ಸುಮಾರು ${v.n} ನಿಮಿಷದಲ್ಲಿ ಬರುತ್ತಾರೆ.`,
    hi: (v) => `${nm(v.rider, 'hi')} लगभग ${v.n} मिनट में पहुंचेंगे।`,
    en: (v) => `${nm(v.rider, 'en')} will reach you in about ${v.n} minutes.`,
  },
  traffic: {
    ta: (v) => `வழியில் டிராஃபிக் அதிகம். ${nm(v.rider, 'ta')} ${v.n ? `சுமார் ${v.n} நிமிடம்` : 'சற்று'} தாமதமாகலாம்.`,
    kn: (v) => `ದಾರಿಯಲ್ಲಿ ಟ್ರಾಫಿಕ್ ಜಾಸ್ತಿ ಇದೆ. ${nm(v.rider, 'kn')} ${v.n ? `ಸುಮಾರು ${v.n} ನಿಮಿಷ` : 'ಸ್ವಲ್ಪ'} ತಡವಾಗಬಹುದು.`,
    hi: (v) => `रास्ते में ट्रैफिक है। ${nm(v.rider, 'hi')} ${v.n ? `लगभग ${v.n} मिनट` : 'थोड़ा'} देर से पहुंच सकते हैं।`,
    en: (v) => `Heavy traffic on the way. ${nm(v.rider, 'en')} may be ${v.n ? `about ${v.n} minutes` : 'a little'} late.`,
  },
  rain: {
    ta: (v) => `மழை பெய்கிறது. ${nm(v.rider, 'ta')} கவனமாக வருகிறார், விரைவில் வந்துவிடுவார்.`,
    kn: (v) => `ಮಳೆ ಬರುತ್ತಿದೆ. ${nm(v.rider, 'kn')} ಜಾಗರೂಕತೆಯಿಂದ ಬರುತ್ತಿದ್ದಾರೆ, ಬೇಗ ತಲುಪುತ್ತಾರೆ.`,
    hi: (v) => `बारिश हो रही है। ${nm(v.rider, 'hi')} ध्यान से आ रहे हैं, जल्दी पहुंचेंगे।`,
    en: (v) => `It's raining. ${nm(v.rider, 'en')} is riding carefully and will reach soon.`,
  },
  arrived: {
    ta: (v) => `${nm(v.rider, 'ta')} உங்கள் வாசலில் இருக்கிறார்.`,
    kn: (v) => `${nm(v.rider, 'kn')} ನಿಮ್ಮ ಗೇಟ್ ಬಳಿ ಇದ್ದಾರೆ.`,
    hi: (v) => `${nm(v.rider, 'hi')} आपके गेट पर हैं।`,
    en: (v) => `${nm(v.rider, 'en')} is at your gate.`,
  },
  come_down: {
    ta: () => 'தயவுசெய்து கீழே வந்து உங்கள் ஆர்டரை வாங்கிக்கொள்ளுங்கள்.',
    kn: () => 'ದಯವಿಟ್ಟು ಕೆಳಗೆ ಬಂದು ನಿಮ್ಮ ಆರ್ಡರ್ ತೆಗೆದುಕೊಳ್ಳಿ.',
    hi: () => 'कृपया नीचे आकर अपना ऑर्डर ले लीजिए।',
    en: () => 'Please come down to collect your order.',
  },
  gate_closed: {
    ta: (v) => `கேட் மூடியிருக்கிறது, செக்யூரிட்டி ${nm(v.rider, 'ta')}-ஐ உள்ளே விடவில்லை. செக்யூரிட்டியிடம் சொல்லுங்கள் அல்லது கீழே வாருங்கள்.`,
    kn: (v) => `ಗೇಟ್ ಮುಚ್ಚಿದೆ, ಸೆಕ್ಯೂರಿಟಿ ${nm(v.rider, 'kn')} ಅವರನ್ನು ಒಳಗೆ ಬಿಡುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ಸೆಕ್ಯೂರಿಟಿಗೆ ತಿಳಿಸಿ ಅಥವಾ ಕೆಳಗೆ ಬನ್ನಿ.`,
    hi: (v) => `गेट बंद है और सिक्योरिटी ${nm(v.rider, 'hi')} को अंदर नहीं आने दे रही। कृपया सिक्योरिटी को बताइए या नीचे आइए।`,
    en: (v) => `The gate is closed and security isn't letting ${nm(v.rider, 'en')} in. Please tell security or come down.`,
  },
  cant_find: {
    ta: (v) => `${nm(v.rider, 'ta')}-க்கு உங்கள் முகவரி கிடைக்கவில்லை. அருகிலுள்ள அடையாளத்தை (லேண்ட்மார்க்) சொல்லுங்கள்.`,
    kn: (v) => `${nm(v.rider, 'kn')} ಅವರಿಗೆ ನಿಮ್ಮ ವಿಳಾಸ ಸಿಗುತ್ತಿಲ್ಲ. ಹತ್ತಿರದ ಗುರುತು (ಲ್ಯಾಂಡ್‌ಮಾರ್ಕ್) ತಿಳಿಸಿ.`,
    hi: (v) => `${nm(v.rider, 'hi')} को आपका पता नहीं मिल रहा। पास का कोई लैंडमार्क बताइए।`,
    en: (v) => `${nm(v.rider, 'en')} can't find your address. Please share a nearby landmark.`,
  },
  which_floor: {
    ta: () => 'எந்த மாடி, எந்த ஃப்ளாட்? தயவுசெய்து சொல்லுங்கள்.',
    kn: () => 'ಯಾವ ಮಹಡಿ, ಯಾವ ಫ್ಲ್ಯಾಟ್? ದಯವಿಟ್ಟು ತಿಳಿಸಿ.',
    hi: () => 'कौन सी मंजिल और फ्लैट नंबर? कृपया बताइए।',
    en: () => 'Which floor and flat number? Please reply.',
  },
  calling: {
    ta: (v) => `${nm(v.rider, 'ta')} உங்களை அழைக்கிறார்.`,
    kn: (v) => `${nm(v.rider, 'kn')} ನಿಮಗೆ ಕರೆ ಮಾಡುತ್ತಿದ್ದಾರೆ.`,
    hi: (v) => `${nm(v.rider, 'hi')} आपको कॉल कर रहे हैं।`,
    en: (v) => `${nm(v.rider, 'en')} is calling you.`,
  },
  ask_otp: {
    ta: (v) => `தயவுசெய்து உங்கள் டெலிவரி OTP-ஐ ${nm(v.rider, 'ta')}-இடம் சொல்லுங்கள்.`,
    kn: (v) => `ದಯವಿಟ್ಟು ನಿಮ್ಮ ಡೆಲಿವರಿ OTP ಅನ್ನು ${nm(v.rider, 'kn')} ಅವರಿಗೆ ತಿಳಿಸಿ.`,
    hi: (v) => `कृपया अपना डिलीवरी OTP ${nm(v.rider, 'hi')} को बताइए।`,
    en: (v) => `Please share your delivery OTP with ${nm(v.rider, 'en')}.`,
  },
  cash_due: {
    ta: (v) => `${rs(v.amount)} செலுத்த வேண்டும். ரைடரின் QR-ஐ ஸ்கேன் செய்யுங்கள் அல்லது பணமாக கொடுங்கள்.`,
    kn: (v) => `${rs(v.amount)} ಪಾವತಿಸಬೇಕು. ರೈಡರ್ ಅವರ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ ನಗದು ನೀಡಿ.`,
    hi: (v) => `${rs(v.amount)} देने हैं। राइडर का QR स्कैन कीजिए या कैश दीजिए।`,
    en: (v) => `Please pay ${rs(v.amount)}. Scan the rider's QR or pay in cash.`,
  },
  paid_ok: {
    ta: (v) => `${rs(v.amount)} கிடைத்தது. நன்றி!`,
    kn: (v) => `${rs(v.amount)} ಪಾವತಿ ಸಿಕ್ಕಿದೆ. ಧನ್ಯವಾದಗಳು!`,
    hi: (v) => `${rs(v.amount)} मिल गए। धन्यवाद!`,
    en: (v) => `${rs(v.amount)} received. Thank you!`,
  },
  vehicle_issue: {
    ta: () => 'ரைடரின் வண்டியில் கோளாறு. உதவி ஏற்பாடு செய்கிறோம், தாமதத்திற்கு மன்னிக்கவும்.',
    kn: () => 'ರೈಡರ್ ಅವರ ವಾಹನದಲ್ಲಿ ತೊಂದರೆ ಆಗಿದೆ. ಸಹಾಯ ಏರ್ಪಡಿಸುತ್ತಿದ್ದೇವೆ, ತಡಕ್ಕಾಗಿ ಕ್ಷಮಿಸಿ.',
    hi: () => 'राइडर की गाड़ी में दिक्कत आ गई है। मदद भेज रहे हैं, देरी के लिए माफ़ कीजिए।',
    en: () => "Your rider's vehicle broke down. We're arranging help. Sorry for the delay.",
  },
  delivered: {
    ta: () => 'உங்கள் ஆர்டர் டெலிவரி செய்யப்பட்டது. நன்றி!',
    kn: () => 'ನಿಮ್ಮ ಆರ್ಡರ್ ಡೆಲಿವರಿ ಆಗಿದೆ. ಧನ್ಯವಾದಗಳು!',
    hi: () => 'आपका ऑर्डर डिलीवर हो गया। धन्यवाद!',
    en: () => 'Your order has been delivered. Thank you!',
  },
};

// Short labels for what was sent, so the rider hears a read-back:
// "Told the customer in Tamil: you've arrived, the gate is closed."
const SENT_LABEL = {
  at_store: { hi: () => 'आप स्टोर पहुंचे', ta: () => 'கடைக்கு வந்தாச்சு', en: () => "you're at the store" },
  not_ready: { hi: (v) => `ऑर्डर बन रहा है${v.n ? `, ${v.n} मिनट` : ''}`, ta: (v) => `ஆர்டர் இன்னும் ரெடி ஆகல${v.n ? `, ${v.n} நிமிஷம்` : ''}`, en: (v) => `the order is still being made${v.n ? `, ${v.n} min` : ''}` },
  picked_up: { hi: () => 'ऑर्डर ले लिया', ta: () => 'ஆர்டர் எடுத்தாச்சு', en: () => 'order picked up' },
  on_the_way: { hi: () => 'आप रास्ते में हैं', ta: () => 'வழியில இருக்கீங்க', en: () => "you're on the way" },
  eta: { hi: (v) => `${v.n} मिनट में पहुंचेंगे`, ta: (v) => `${v.n} நிமிஷத்துல வருவீங்க`, en: (v) => `arriving in ${v.n} min` },
  traffic: { hi: (v) => `ट्रैफिक है${v.n ? `, ${v.n} मिनट देर` : ''}`, ta: (v) => `டிராஃபிக்${v.n ? `, ${v.n} நிமிஷம் லேட்` : ''}`, en: (v) => `traffic${v.n ? `, ${v.n} min late` : ''}` },
  rain: { hi: () => 'बारिश हो रही है', ta: () => 'மழை பெய்யுது', en: () => "it's raining" },
  arrived: { hi: () => 'आप पहुंच गए', ta: () => 'நீங்க வந்துட்டீங்க', en: () => "you've arrived" },
  come_down: { hi: () => 'नीचे आइए', ta: () => 'கீழே வாங்க', en: () => 'please come down' },
  gate_closed: { hi: () => 'गेट बंद है', ta: () => 'கேட் மூடியிருக்கு', en: () => 'the gate is closed' },
  cant_find: { hi: () => 'पता नहीं मिल रहा, लैंडमार्क बताइए', ta: () => 'அட்ரஸ் கிடைக்கல, லேண்ட்மார்க் சொல்லுங்க', en: () => "can't find the address, share a landmark" },
  which_floor: { hi: () => 'कौन सी मंजिल, फ्लैट नंबर', ta: () => 'எந்த மாடி, ஃப்ளாட் நம்பர்', en: () => 'which floor and flat' },
  calling: { hi: () => 'आप कॉल कर रहे हैं', ta: () => 'நீங்க கால் பண்றீங்க', en: () => "you're calling" },
  ask_otp: { hi: () => 'OTP बताइए', ta: () => 'OTP சொல்லுங்க', en: () => 'share the OTP' },
  cash_due: { hi: (v) => `${rs(v.amount)} देने हैं`, ta: (v) => `${rs(v.amount)} கட்டணும்`, en: (v) => `${rs(v.amount)} to pay` },
  vehicle_issue: { hi: () => 'गाड़ी खराब है, देर होगी', ta: () => 'வண்டி ரிப்பேர், லேட் ஆகும்', en: () => 'vehicle problem, there will be a delay' },
  free: { hi: () => 'आपकी बात', ta: () => 'நீங்க சொன்னது', en: () => 'your words' },
};

// ------------------------------------------------------------ customer → rider
export const TO_RIDER = {
  coming_down: { hi: () => 'ग्राहक नीचे आ रहे हैं।', ta: () => 'கஸ்டமர் கீழே வர்றாங்க.', en: () => 'The customer is coming down.' },
  wait: {
    hi: (v) => (v.n ? `ग्राहक कह रहे हैं: ${v.n} मिनट रुकिए।` : 'ग्राहक कह रहे हैं: थोड़ा रुकिए।'),
    ta: (v) => (v.n ? `கஸ்டமர் ${v.n} நிமிஷம் காத்திருக்க சொல்றாங்க.` : 'கஸ்டமர் கொஞ்சம் காத்திருக்க சொல்றாங்க.'),
    en: (v) => (v.n ? `The customer asks you to wait ${v.n} minutes.` : 'The customer asks you to wait a moment.'),
  },
  leave_security: { hi: () => 'ग्राहक: सिक्योरिटी को दे दीजिए।', ta: () => 'கஸ்டமர்: செக்யூரிட்டி கிட்ட கொடுத்துடுங்க.', en: () => 'Customer: leave it with security.' },
  leave_door: { hi: () => 'ग्राहक: दरवाजे पर रख दीजिए।', ta: () => 'கஸ்டமர்: வாசல்ல வச்சிடுங்க.', en: () => 'Customer: leave it at the door.' },
  floor: {
    hi: (v) => `ग्राहक: ${v.floor === 0 ? 'ग्राउंड फ्लोर' : v.floor != null ? `फ्लोर ${v.floor}` : ''}${v.floor != null && v.flat ? ', ' : ''}${v.flat ? `फ्लैट ${v.flat}` : ''} पर आइए।`,
    ta: (v) => `கஸ்டமர்: ${v.floor === 0 ? 'கிரவுண்ட் ஃப்ளோர்' : v.floor != null ? `${v.floor}வது மாடி` : ''}${v.floor != null && v.flat ? ', ' : ''}${v.flat ? `ஃப்ளாட் ${v.flat}` : ''}-க்கு வாங்க.`,
    en: (v) => `Customer: come to ${v.floor === 0 ? 'the ground floor' : v.floor != null ? `floor ${v.floor}` : ''}${v.floor != null && v.flat ? ', ' : ''}${v.flat ? `flat ${v.flat}` : ''}.`,
  },
  call_me: { hi: () => 'ग्राहक कह रहे हैं: कॉल कीजिए।', ta: () => 'கஸ்டமர் கால் பண்ண சொல்றாங்க.', en: () => 'The customer asks you to call.' },
  come_in: { hi: () => 'ग्राहक: अंदर आ जाइए, सिक्योरिटी को बता दिया है।', ta: () => 'கஸ்டமர்: உள்ளே வாங்க, செக்யூரிட்டி கிட்ட சொல்லியாச்சு.', en: () => 'Customer: come in, security has been told.' },
  thanks: { hi: () => 'ग्राहक ने धन्यवाद कहा।', ta: () => 'கஸ்டமர் நன்றி சொன்னாங்க.', en: () => 'The customer says thank you.' },
  paid: { hi: () => 'ग्राहक कह रहे हैं: पेमेंट कर दिया।', ta: () => 'கஸ்டமர் பணம் கட்டிட்டேன்னு சொல்றாங்க.', en: () => "The customer says they've paid." },
  paid_upi: { hi: (v) => `UPI से ${rs(v.amount)} आ गए।`, ta: (v) => `UPI-ல ${rs(v.amount)} வந்துடுச்சு.`, en: (v) => `${rs(v.amount)} received by UPI.` },
  share_otp: { hi: (v) => `ग्राहक का OTP: ${spaced(v.digits)}।`, ta: (v) => `கஸ்டமர் OTP: ${spaced(v.digits)}.`, en: (v) => `Customer's OTP: ${spaced(v.digits)}.` },
};

// ------------------------------------------------------------ replies to the rider
const RIDER = {
  online_ok: { hi: () => 'आप ऑनलाइन हैं। नया ऑर्डर ढूंढ रहे हैं।', ta: () => 'நீங்க ஆன்லைன்ல இருக்கீங்க. புது ஆர்டர் தேடுறோம்.', en: () => "You're online. Looking for an order." },
  already_online: { hi: () => 'आप ऑनलाइन हैं।', ta: () => 'நீங்க ஆன்லைன்ல தான் இருக்கீங்க.', en: () => "You're already online." },
  offline_ok: { hi: () => 'आप ऑफलाइन हैं। आराम कीजिए!', ta: () => 'நீங்க ஆஃப்லைன். கொஞ்சம் ஓய்வு எடுங்க!', en: () => "You're offline. Take a rest!" },
  finish_first: { hi: () => 'पहले यह ऑर्डर पूरा कीजिए।', ta: () => 'முதல்ல இந்த ஆர்டரை முடிங்க.', en: () => 'Finish this order first.' },
  go_online_first: { hi: () => "आप ऑफलाइन हैं। पहले 'ड्यूटी शुरू' बोलिए।", ta: () => "நீங்க ஆஃப்லைன்ல இருக்கீங்க. முதல்ல 'டூட்டி ஸ்டார்ட்'னு சொல்லுங்க.", en: () => "You're offline. Say 'go online' first." },
  new_order: {
    hi: (v) => `नया ऑर्डर: ${nm(v.store, 'hi')}, ${km(v.km)} किलोमीटर, कमाई ${rs(v.payout)}। ${v.cod ? `कैश ${rs(v.cod)} लेना है।` : 'पेमेंट हो चुका है।'} लेना है?`,
    ta: (v) => `புது ஆர்டர்: ${nm(v.store, 'ta')}, ${km(v.km)} கிலோமீட்டர், வருமானம் ${rs(v.payout)}. ${v.cod ? `கேஷ் ${rs(v.cod)} வாங்கணும்.` : 'பணம் கட்டியாச்சு.'} எடுக்கலாமா?`,
    en: (v) => `New order: ${nm(v.store, 'en')}, ${km(v.km)} km, you earn ${rs(v.payout)}. ${v.cod ? `Collect ${rs(v.cod)} cash.` : 'Already paid.'} Take it?`,
  },
  accepted: {
    hi: (v) => `ऑर्डर आपका। ${nm(v.store, 'hi')} जाइए, ${km(v.km)} किलोमीटर। ग्राहक को बता दिया।`,
    ta: (v) => `ஆர்டர் உங்களுக்கு. ${nm(v.store, 'ta')}-க்கு போங்க, ${km(v.km)} கிலோமீட்டர். கஸ்டமருக்கு சொல்லியாச்சு.`,
    en: (v) => `It's yours. Head to ${nm(v.store, 'en')}, ${km(v.km)} km. The customer has been told.`,
  },
  rejected: { hi: () => 'ठीक है, यह ऑर्डर छोड़ दिया। अगला ढूंढ रहे हैं।', ta: () => 'சரி, இந்த ஆர்டரை விட்டாச்சு. அடுத்தது தேடுறோம்.', en: () => 'OK, skipped. Looking for the next one.' },
  at_store: {
    hi: (v) => `${nm(v.store, 'hi')} पहुंच गए। ऑर्डर मिलते ही बोलिए 'ऑर्डर ले लिया'।`,
    ta: (v) => `${nm(v.store, 'ta')} வந்தாச்சு. ஆர்டர் வாங்கினதும் 'எடுத்துட்டேன்'னு சொல்லுங்க.`,
    en: (v) => `At ${nm(v.store, 'en')}. Say 'picked up' when you have the order.`,
  },
  picked: {
    hi: (v) => `बढ़िया! अब ${nm(v.customer, 'hi')} के पास, ${km(v.km)} किलोमीटर। ग्राहक को ${v.lang} में बता दिया।`,
    ta: (v) => `சூப்பர்! இப்போ ${nm(v.customer, 'ta')} கிட்ட, ${km(v.km)} கிலோமீட்டர். கஸ்டமருக்கு ${taIn(v.lang)} சொல்லியாச்சு.`,
    en: (v) => `Great! Now to ${nm(v.customer, 'en')}, ${km(v.km)} km. Told the customer in ${v.lang}.`,
  },
  told: {
    hi: (v) => `ग्राहक को ${v.lang} में बता दिया: ${v.list}।`,
    ta: (v) => `கஸ்டமருக்கு ${taIn(v.lang)} சொல்லியாச்சு: ${v.list}.`,
    en: (v) => `Told the customer in ${v.lang}: ${v.list}.`,
  },
  ask_minutes: { hi: () => 'कितने मिनट?', ta: () => 'எத்தனை நிமிஷம்?', en: () => 'How many minutes?' },
  ask_otp_digits: { hi: () => 'OTP के नंबर बोलिए।', ta: () => 'OTP நம்பரை சொல்லுங்க.', en: () => 'Say the OTP digits.' },
  otp_ok: { hi: () => 'OTP सही है।', ta: () => 'OTP சரி.', en: () => 'OTP is correct.' },
  otp_wrong: {
    hi: (v) => `OTP गलत है, आपने ${spaced(v.digits)} बोला। दोबारा बोलिए।`,
    ta: (v) => `OTP தப்பு, நீங்க ${spaced(v.digits)} சொன்னீங்க. மறுபடி சொல்லுங்க.`,
    en: (v) => `Wrong OTP, you said ${spaced(v.digits)}. Please try again.`,
  },
  otp_not_needed: { hi: () => 'इस ऑर्डर में OTP नहीं चाहिए।', ta: () => 'இந்த ஆர்டருக்கு OTP தேவையில்ல.', en: () => "This order doesn't need an OTP." },
  qr: {
    hi: (v) => `${rs(v.amount)} का QR दिखा रहे हैं। ग्राहक स्कैन करें।`,
    ta: (v) => `${rs(v.amount)}-க்கு QR காட்டுறேன். கஸ்டமர் ஸ்கேன் பண்ணட்டும்.`,
    en: (v) => `Showing a QR for ${rs(v.amount)}. Let the customer scan it.`,
  },
  cash_mismatch: {
    hi: (v) => `बकाया ${rs(v.due)} है, आपने ${rs(v.said)} बोला। पैसे गिनकर रकम फिर से बोलिए।`,
    ta: (v) => `பாக்கி ${rs(v.due)}, நீங்க ${rs(v.said)} சொன்னீங்க. பணத்தை எண்ணிட்டு தொகையை மறுபடி சொல்லுங்க.`,
    en: (v) => `${rs(v.due)} is due, but you said ${rs(v.said)}. Count the cash and say the amount again.`,
  },
  qr_mismatch: {
    hi: (v) => `ध्यान दें: बकाया ${rs(v.due)} है, आपने ${rs(v.said)} बोला। ${rs(v.due)} का QR दिखा रहे हैं।`,
    ta: (v) => `கவனிங்க: பாக்கி ${rs(v.due)}, நீங்க ${rs(v.said)} சொன்னீங்க. ${rs(v.due)}-க்கு QR காட்டுறேன்.`,
    en: (v) => `Note: ${rs(v.due)} is due, you said ${rs(v.said)}. Showing a QR for ${rs(v.due)}.`,
  },
  prepaid_no_cash: { hi: () => 'यह ऑर्डर पहले से पेड है, पैसे नहीं लेने हैं।', ta: () => 'இந்த ஆர்டருக்கு பணம் ஏற்கனவே கட்டியாச்சு, வாங்க வேண்டாம்.', en: () => 'This order is prepaid. Do not collect cash.' },
  paid_ok: { hi: (v) => `${rs(v.amount)} मिल गए।`, ta: (v) => `${rs(v.amount)} வந்துடுச்சு.`, en: (v) => `${rs(v.amount)} received.` },
  already_paid: { hi: () => 'पेमेंट पहले ही हो चुका है।', ta: () => 'பணம் ஏற்கனவே வந்துடுச்சு.', en: () => 'Payment is already done.' },
  ask_paid: {
    hi: (v) => `${rs(v.amount)} मिल गए? 'हां' बोलिए, या QR के लिए 'कैश' बोलिए।`,
    ta: (v) => `${rs(v.amount)} வாங்கிட்டீங்களா? 'ஆமா'ன்னு சொல்லுங்க, இல்லனா QR-க்கு 'கேஷ்'னு சொல்லுங்க.`,
    en: (v) => `Did you collect ${rs(v.amount)}? Say 'yes', or say 'cash' to show the QR.`,
  },
  need_payment: {
    hi: (v) => `पहले ${rs(v.amount)} लीजिए। 'कैश' बोलिए तो QR दिखेगा।`,
    ta: (v) => `முதல்ல ${rs(v.amount)} வாங்குங்க. 'கேஷ்'னு சொன்னா QR வரும்.`,
    en: (v) => `Collect ${rs(v.amount)} first. Say 'cash' to show the QR.`,
  },
  need_otp: {
    hi: () => "पहले ग्राहक से OTP लेकर बोलिए, जैसे 'OTP 4 5 2 1'।",
    ta: () => "முதல்ல கஸ்டமர் கிட்ட OTP வாங்கி சொல்லுங்க, உதாரணம் 'OTP 4 5 2 1'.",
    en: () => "Get the OTP from the customer first and say it, like 'OTP 4 5 2 1'.",
  },
  delivered: {
    hi: (v) => `डिलीवर हो गया! इस ऑर्डर से ${rs(v.earned)}। आज ${v.count} ऑर्डर, ${rs(v.total)}।`,
    ta: (v) => `டெலிவரி ஆச்சு! இந்த ஆர்டருக்கு ${rs(v.earned)}. இன்னைக்கு ${v.count} ஆர்டர், ${rs(v.total)}.`,
    en: (v) => `Delivered! You earned ${rs(v.earned)}. Today: ${v.count} orders, ${rs(v.total)}.`,
  },
  earnings: {
    hi: (v) => `आज ${v.count} ऑर्डर, कुल ${rs(v.total)}।`,
    ta: (v) => `இன்னைக்கு ${v.count} ஆர்டர், மொத்தம் ${rs(v.total)}.`,
    en: (v) => `Today: ${v.count} orders, ${rs(v.total)} in total.`,
  },
  details: {
    hi: (v) => `${nm(v.store, 'hi')} से ${nm(v.customer, 'hi')} तक, ${nm(v.area, 'hi')}। ${v.items} आइटम, कमाई ${rs(v.payout)}। ${v.cod ? `कैश ${rs(v.cod)}।` : 'पेमेंट हो चुका है।'}`,
    ta: (v) => `${nm(v.store, 'ta')}-ல இருந்து ${nm(v.customer, 'ta')}, ${nm(v.area, 'ta')}. ${v.items} பொருள், வருமானம் ${rs(v.payout)}. ${v.cod ? `கேஷ் ${rs(v.cod)}.` : 'பணம் கட்டியாச்சு.'}`,
    en: (v) => `From ${nm(v.store, 'en')} to ${nm(v.customer, 'en')}, ${nm(v.area, 'en')}. ${v.items} items, you earn ${rs(v.payout)}. ${v.cod ? `Cash ${rs(v.cod)}.` : 'Prepaid.'}`,
  },
  no_order: { hi: () => 'अभी कोई ऑर्डर नहीं है।', ta: () => 'இப்போ ஆர்டர் எதுவும் இல்ல.', en: () => 'No active order right now.' },
  waiting: { hi: () => 'नए ऑर्डर का इंतजार है।', ta: () => 'புது ஆர்டருக்கு காத்திருக்கோம்.', en: () => 'Waiting for the next order.' },
  hint_offer: { hi: () => "नया ऑर्डर है: 'हां' या 'नहीं' बोलिए।", ta: () => "புது ஆர்டர் இருக்கு: 'சரி' இல்லனா 'வேண்டாம்'னு சொல்லுங்க.", en: () => "There's a new order: say 'yes' or 'no'." },
  hint_pickup: { hi: () => 'पहले स्टोर से ऑर्डर लीजिए।', ta: () => 'முதல்ல கடையில ஆர்டர் வாங்குங்க.', en: () => 'Pick up the order from the store first.' },
  head_to_store: { hi: () => "ठीक है। स्टोर पहुंचकर 'पहुंच गया' बोलिए।", ta: () => "சரி. கடைக்கு வந்ததும் 'வந்துட்டேன்'னு சொல்லுங்க.", en: () => "OK. Say 'reached' when you get to the store." },
  already: {
    hi: (v) => `यह हो चुका है। आगे बोल सकते हैं, जैसे ${v.example}।`,
    ta: (v) => `இது ஏற்கனவே ஆயிடுச்சு. அடுத்து சொல்லலாம், உதாரணம் ${v.example}.`,
    en: (v) => `That's already done. Next, you can say ${v.example}.`,
  },
  unclear1: { hi: () => 'समझ नहीं आया, फिर से बोलिए।', ta: () => 'புரியல, மறுபடி சொல்லுங்க.', en: () => "Sorry, I didn't get that. Say it again." },
  unclear2: {
    hi: (v) => `फोन मुंह के पास रखकर छोटा बोलिए, जैसे '${v.example}'।`,
    ta: (v) => `போனை வாய்கிட்ட வச்சு சுருக்கமா சொல்லுங்க, உதாரணம் '${v.example}'.`,
    en: (v) => `Hold the phone closer and keep it short, like '${v.example}'.`,
  },
  undo_ok: { hi: (v) => `वापस ले लिया: ${v.what}।`, ta: (v) => `மாத்தியாச்சு: ${v.what}.`, en: (v) => `Undone: ${v.what}.` },
  nothing_to_undo: { hi: () => 'वापस लेने को कुछ नहीं है।', ta: () => 'மாத்த எதுவும் இல்ல.', en: () => 'Nothing to undo.' },
  msg_no_undo: { hi: () => 'मैसेज जा चुका है, वापस नहीं हो सकता।', ta: () => 'மெசேஜ் போயாச்சு, திரும்ப எடுக்க முடியாது.', en: () => "That message is already sent and can't be unsent." },
  sos_ok: { hi: () => 'SOS भेज दिया। मदद आ रही है। वहीं रुकिए।', ta: () => 'SOS அனுப்பியாச்சு. உதவி வருது. அங்கேயே இருங்க.', en: () => 'SOS sent. Help is on the way. Stay where you are.' },
  sos_confirm: { hi: () => "इमरजेंसी है? 'हां' बोलिए, मदद भेज देंगे।", ta: () => "அவசரமா? 'ஆமா'ன்னு சொல்லுங்க, உதவி அனுப்புறோம்.", en: () => "Is this an emergency? Say 'yes' and I'll send help." },
  cancelled: { hi: () => 'ठीक है।', ta: () => 'சரி.', en: () => 'OK.' },
  cancel_request: { hi: () => 'ऑर्डर सिर्फ़ सपोर्ट कैंसल कर सकता है। सपोर्ट को बता दिया, वे आपको कॉल करेंगे।', ta: () => 'ஆர்டரை சப்போர்ட் மட்டும் தான் கேன்சல் பண்ண முடியும். சப்போர்ட்டுக்கு சொல்லிட்டேன், அவங்க கால் பண்ணுவாங்க.', en: () => "Only support can cancel an order. I've told them, and they'll call you." },
  no_customer_msg: { hi: () => 'ग्राहक का अभी कोई मैसेज नहीं है।', ta: () => 'கஸ்டமர்கிட்ட இருந்து இன்னும் மெசேஜ் வரல.', en: () => 'No message from the customer yet.' },
  thanks_reply: { hi: () => 'आपका स्वागत है। ध्यान से चलाइए!', ta: () => 'பரவாயில்ல. பத்திரமா போங்க!', en: () => "You're welcome. Ride safe!" },
  hello_reply: { hi: () => 'नमस्ते! बोलिए, मैं सुन रहा हूं।', ta: () => 'வணக்கம்! சொல்லுங்க, கேட்கிறேன்.', en: () => "Hi! I'm listening. Tell me what you need." },
  issue_vehicle: { hi: () => 'गाड़ी की दिक्कत दर्ज कर दी। सपोर्ट और ग्राहक को बता दिया।', ta: () => 'வண்டி பிரச்சனையை பதிவு பண்ணியாச்சு. சப்போர்ட்டுக்கும் கஸ்டமருக்கும் சொல்லியாச்சு.', en: () => 'Vehicle problem logged. Support and the customer have been told.' },
  issue_no_response: { hi: () => 'दर्ज कर दिया। सपोर्ट टीम ग्राहक से संपर्क करेगी। 5 मिनट रुकिए।', ta: () => 'பதிவு பண்ணியாச்சு. சப்போர்ட் டீம் கஸ்டமரை தொடர்பு கொள்வாங்க. 5 நிமிஷம் காத்திருங்க.', en: () => 'Logged. Support will contact the customer. Please wait 5 minutes.' },
  calling_store: { hi: (v) => `${nm(v.store, 'hi')} को कॉल लगा रहे हैं।`, ta: (v) => `${nm(v.store, 'ta')}-க்கு கால் பண்றேன்.`, en: (v) => `Calling ${nm(v.store, 'en')}.` },
  calling_support: { hi: () => 'सपोर्ट को कॉल लगा रहे हैं।', ta: () => 'சப்போர்ட்டுக்கு கால் பண்றேன்.', en: () => 'Calling support.' },
  calling: { hi: (v) => `${nm(v.customer, 'hi')} को कॉल लगा रहे हैं।`, ta: (v) => `${nm(v.customer, 'ta')}-க்கு கால் பண்றேன்.`, en: (v) => `Calling ${nm(v.customer, 'en')}.` },
  map: { hi: () => 'मैप खोल दिया।', ta: () => 'மேப் திறந்தாச்சு.', en: () => 'Opened the map.' },
  help: { hi: (v) => `आप बोल सकते हैं: ${v.examples}।`, ta: (v) => `நீங்க சொல்லலாம்: ${v.examples}.`, en: (v) => `You can say: ${v.examples}.` },
  did_you_mean: {
    hi: (v) => `क्या आपका मतलब है: ${v.action}? 'हां' या 'नहीं' बोलिए।`,
    ta: (v) => `நீங்க சொன்னது: ${v.action}-ஆ? 'ஆமா' இல்லனா 'இல்ல'னு சொல்லுங்க.`,
    en: (v) => `Did you mean: ${v.action}? Say yes or no.`,
  },
  learned: { hi: () => 'याद रख लिया, अगली बार सीधा समझ जाऊंगा।', ta: () => 'ஞாபகம் வச்சுக்கிட்டேன், அடுத்த தடவை நேரா புரியும்.', en: () => "Got it. I'll remember that next time." },
  dym_no: { hi: (v) => `ठीक है। ऐसे बोल सकते हैं: ${v.example}।`, ta: (v) => `சரி. இப்படி சொல்லலாம்: ${v.example}.`, en: (v) => `OK. You can say: ${v.example}.` },
  customer_said: { hi: (v) => `ग्राहक (${v.lang}): ${v.text}`, ta: (v) => `கஸ்டமர் (${v.lang}): ${v.text}`, en: (v) => `Customer (${v.lang}): ${v.text}` },
};

// What each undo is called, in the rider's language.
export const ACTION_LABEL = {
  accept: { hi: 'ऑर्डर लेना', ta: 'ஆர்டர் எடுத்தது', en: 'accepting the order' },
  reject: { hi: 'ऑर्डर छोड़ना', ta: 'ஆர்டரை விட்டது', en: 'skipping the order' },
  arrived_store: { hi: 'स्टोर पहुंचना', ta: 'கடைக்கு வந்தது', en: 'arriving at the store' },
  picked_up: { hi: 'ऑर्डर उठाना', ta: 'ஆர்டர் எடுத்தது', en: 'picking up' },
  arrived_drop: { hi: 'ग्राहक के पास पहुंचना', ta: 'கஸ்டமர் கிட்ட வந்தது', en: 'arriving at the customer' },
  paid: { hi: 'पेमेंट मिलना', ta: 'பணம் வந்தது', en: 'marking paid' },
  delivered: { hi: 'डिलीवर करना', ta: 'டெலிவரி', en: 'delivering' },
  online: { hi: 'ऑनलाइन होना', ta: 'ஆன்லைன்', en: 'going online' },
  offline: { hi: 'ऑफलाइन होना', ta: 'ஆஃப்லைன்', en: 'going offline' },
};

// What a guessed action is called in "Did you mean …?". "arrived" depends on
// where the rider is: the store before pickup, the customer after.
const INTENT_LABEL = {
  online: { hi: 'ड्यूटी शुरू करना', ta: 'டூட்டி ஸ்டார்ட்', en: 'start duty' },
  offline: { hi: 'ड्यूटी बंद करना', ta: 'டூட்டி முடிக்கணும்', en: 'end duty' },
  next_order: { hi: 'नया ऑर्डर', ta: 'புது ஆர்டர்', en: 'next order' },
  earnings: { hi: 'आज की कमाई', ta: 'இன்னைக்கு வருமானம்', en: "today's earnings" },
  accept: { hi: 'ऑर्डर लेना', ta: 'ஆர்டர் எடுக்கணும்', en: 'accept the order' },
  reject: { hi: 'ऑर्डर छोड़ना', ta: 'ஆர்டர் வேண்டாம்', en: 'skip the order' },
  'arrived@accepted': { hi: 'स्टोर पहुंच गए', ta: 'கடைக்கு வந்துட்டீங்க', en: 'reached the store' },
  arrived: { hi: 'ग्राहक के पास पहुंच गए', ta: 'கஸ்டமர் கிட்ட வந்துட்டீங்க', en: 'reached the customer' },
  picked_up: { hi: 'ऑर्डर ले लिया', ta: 'ஆர்டர் எடுத்துட்டீங்க', en: 'picked up the order' },
  not_ready: { hi: 'ऑर्डर अभी तैयार नहीं', ta: 'ஆர்டர் இன்னும் ரெடி ஆகல', en: 'order not ready yet' },
  navigate: { hi: 'मैप खोलना', ta: 'மேப் திறக்கணும்', en: 'open the map' },
  details: { hi: 'ऑर्डर की जानकारी', ta: 'ஆர்டர் விவரம்', en: 'order details' },
  call_customer: { hi: 'ग्राहक को कॉल', ta: 'கஸ்டமருக்கு கால்', en: 'call the customer' },
  delivered: { hi: 'डिलीवर हो गया', ta: 'டெலிவர் ஆயிடுச்சு', en: 'delivered' },
  come_down: { hi: 'ग्राहक को नीचे बुलाना', ta: 'கஸ்டமரை கீழ வர சொல்லணும்', en: 'ask the customer to come down' },
  cant_find: { hi: 'पता नहीं मिल रहा', ta: 'அட்ரஸ் கிடைக்கல', en: "can't find the address" },
};
export function intentLabel(intent, state, lang) {
  const e = INTENT_LABEL[`${intent}@${state}`] || INTENT_LABEL[intent];
  return e ? (e[lang] || e.en) : intent;
}

// Example phrases per order state, for help and "say it like this" tips.
export const EXAMPLES = {
  offline: { hi: ["'ड्यूटी शुरू'"], ta: ["'டூட்டி ஸ்டார்ட்'"], en: ["'go online'"] },
  idle: { hi: ["'नया ऑर्डर'", "'आज कितना कमाया'"], ta: ["'புது ஆர்டர்'", "'இன்னைக்கு எவ்வளவு'"], en: ["'next order'", "'my earnings'"] },
  offered: { hi: ["'हां, ले लो'", "'नहीं चाहिए'"], ta: ["'சரி, எடுக்கிறேன்'", "'வேண்டாம்'"], en: ["'yes, accept'", "'reject'"] },
  accepted: { hi: ["'रेस्टोरेंट पहुंच गया'"], ta: ["'கடைக்கு வந்துட்டேன்'"], en: ["'reached the store'"] },
  at_pickup: { hi: ["'ऑर्डर ले लिया'", "'ऑर्डर रेडी नहीं, 10 मिनट'"], ta: ["'எடுத்துட்டேன்'", "'இன்னும் ரெடி ஆகல'"], en: ["'picked up'", "'not ready, 10 minutes'"] },
  picked_up: { hi: ["'कस्टमर को बोलो 10 मिनट'", "'गेट पे हूं'"], ta: ["'கஸ்டமர் கிட்ட சொல்லு 10 நிமிஷம்'", "'வந்துட்டேன்'"], en: ["'tell the customer 10 minutes'", "'I'm at the gate'"] },
  at_drop: { hi: ["'नीचे आओ'", "'OTP 4 5 2 1'", "'450 कैश'", "'डिलीवर हो गया'"], ta: ["'கீழ வாங்க'", "'OTP 4 5 2 1'", "'கேஷ்'", "'டெலிவர் பண்ணிட்டேன்'"], en: ["'please come down'", "'OTP 4 5 2 1'", "'cash 450'", "'delivered'"] },
};

const pick = (table, key, lang, vars) => {
  const t = table[key];
  if (!t) throw new Error(`no template ${key}`);
  const f = t[lang] || t.en;
  // A var may be a function of the language (e.g. a language name), so the
  // English gloss never carries Hindi or Tamil words.
  const v = Object.fromEntries(Object.entries(vars || {}).map(([k, x]) => [k, typeof x === 'function' ? x(lang) : x]));
  return f(v);
};

// One reply to the rider: { lang, text, en } (en = gloss for judges).
export function riderSay(key, lang, vars = {}) {
  return { lang, text: pick(RIDER, key, lang, vars), en: pick(RIDER, key, 'en', vars) };
}

// A message for the customer, rendered in every customer language.
export function customerText(key, vars = {}) {
  return Object.fromEntries(CUSTOMER_LANGS.map((l) => [l, pick(TO_CUSTOMER, key, l, vars)]));
}

// A message for the rider (from the customer), rendered in every rider language.
export function riderText(key, vars = {}) {
  return Object.fromEntries(RIDER_LANGS.map((l) => [l, pick(TO_RIDER, key, l, vars)]));
}

export function sentLabel(key, lang, vars = {}) {
  return pick(SENT_LABEL, key, lang, vars);
}

export function langName(code, inLang) {
  return (LANG_NAMES[inLang] || LANG_NAMES.en)[code] || code;
}

// Join several replies into one, keeping the English gloss in step.
const END = /[.?!।]$/;
const term = (s, lang) => (END.test(s.trim()) ? s.trim() : `${s.trim()}${lang === 'hi' ? '।' : '.'}`);
export function join(lang, pieces) {
  const list = pieces.filter(Boolean);
  return { lang, text: list.map((p) => term(p.text, lang)).join(' '), en: list.map((p) => term(p.en, 'en')).join(' ') };
}

// "A, B and C" in each language.
export function listJoin(items, lang) {
  if (items.length <= 1) return items.join('');
  const and = { hi: ' और ', ta: ', ', en: ' and ', kn: ' ಮತ್ತು ' }[lang] || ', ';
  return `${items.slice(0, -1).join(', ')}${and}${items.at(-1)}`;
}

export const _templates = { TO_CUSTOMER, TO_RIDER, RIDER, SENT_LABEL };
