// Every word HaathFree understands, in Hindi (Latin + Devanagari), Tamil
// (Latin + Tamil script), English and, for customers, Kannada. Chrome's
// hi-IN / ta-IN / kn-IN recognisers return native script and write English
// loanwords in that script ("डिलीवर्ड", "அக்செப்ட்"), so both are listed.
// Entries are normalised with norm() before matching (see understand.js).

// ---------------------------------------------------------------- numbers
const EN_UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

// Hindi 1-100 are irregular words, so every one is listed.
const HI_DEVA = 'एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');
const HI_LATN = 'ek do teen char paanch chhah saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnis bees ikkis bais teis chaubis pachchis chhabbis sattais atthais untis tees iktis battis taintis chauntis paintis chhattis saintis adtis untalis chalis iktalis bayalis taintalis chavalis paintalis chhiyalis saintalis adtalis unchas pachas ikyavan bavan tirpan chauvan pachpan chhappan sattavan atthavan unsath saath iksath basath tirsath chaunsath painsath chhiyasath sadsath adsath unhattar sattar ikhattar bahattar tihattar chauhattar pachhattar chhihattar sathattar athhattar unyasi assi ikyasi bayasi tirasi chaurasi pachasi chhiyasi sattasi atthasi navasi nabbe ikyanve banve tiranve chauranve pachanve chhiyanve sattanve atthanve ninyanve'.split(' ');
const HI_VARIANTS = {
  'पाँच': 5, 'छः': 6, 'छे': 6, 'छ': 6, chhe: 6, che: 6, chha: 6, panch: 5, paach: 5, chaar: 4, tin: 3, aat: 8, nao: 9, dus: 10,
  baara: 12, pandra: 15, solaa: 16, athara: 18, unnees: 19, bis: 20, pachees: 25, tis: 30, chalees: 40, chaalis: 40, pachaas: 50,
  sath: 60, assee: 80, 'अठ्ठारह': 18, 'अट्ठारह': 18, 'पन्द्रह': 15, 'सत्तरह': 17, 'जीरो': 0, 'शून्य': 0, shunya: 0,
};

const TA_UNITS = {
  0: ['பூஜ்ஜியம்', 'ஜீரோ', 'பூஜ்யம்'],
  1: ['onnu', 'onru', 'ondru', 'oru', 'ஒன்று', 'ஒன்னு', 'ஒண்ணு', 'ஒரு'],
  2: ['rendu', 'irandu', 'randu', 'ரெண்டு', 'இரண்டு', 'ரண்டு'],
  3: ['moonu', 'munu', 'moondru', 'moonru', 'மூணு', 'மூன்று'],
  4: ['naalu', 'nalu', 'naangu', 'naanku', 'நாலு', 'நான்கு'],
  5: ['anju', 'ainthu', 'aindhu', 'அஞ்சு', 'ஐந்து'],
  6: ['aaru', 'aru', 'ஆறு'],
  7: ['ezhu', 'elu', 'ezu', 'ஏழு'],
  8: ['ettu', 'yettu', 'எட்டு'],
  9: ['onbadhu', 'onbathu', 'ombadhu', 'ombothu', 'ஒன்பது'],
  10: ['pathu', 'paththu', 'padhu', 'பத்து'],
  11: ['padhinonnu', 'pathinonnu', 'பதினொன்று', 'பதினொன்னு'],
  12: ['pannendu', 'panniru', 'பன்னிரண்டு', 'பன்னெண்டு'],
  13: ['padhimoonu', 'pathimoonu', 'பதிமூன்று', 'பதிமூணு'],
  14: ['padhinaalu', 'pathinaalu', 'பதினான்கு', 'பதினாலு'],
  15: ['padhinanju', 'pathinanju', 'பதினைந்து', 'பதினஞ்சு'],
  16: ['padhinaaru', 'pathinaaru', 'பதினாறு'],
  17: ['padhinezhu', 'pathinezhu', 'பதினேழு'],
  18: ['padhinettu', 'pathinettu', 'பதினெட்டு'],
  19: ['patthonbadhu', 'pathonbathu', 'பத்தொன்பது'],
  20: ['irubadhu', 'irupathu', 'இருபது'],
  30: ['muppadhu', 'muppathu', 'முப்பது'],
  40: ['naarpadhu', 'narpathu', 'நாற்பது'],
  50: ['aimbadhu', 'ambadhu', 'aimbathu', 'ஐம்பது'],
  60: ['aruvadhu', 'arubathu', 'அறுபது'],
  70: ['ezhubadhu', 'ezhupathu', 'எழுபது'],
  80: ['embadhu', 'enpathu', 'எண்பது'],
  90: ['thonnooru', 'thonnuru', 'தொண்ணூறு'],
  100: ['nooru', 'nuru', 'நூறு'],
  200: ['irunooru', 'இருநூறு'],
  300: ['munnooru', 'முந்நூறு', 'முன்னூறு'],
  400: ['naanooru', 'நானூறு'],
  500: ['ainooru', 'ஐநூறு', 'ஐந்நூறு'],
  600: ['arunooru', 'அறுநூறு'],
  700: ['ezhunooru', 'எழுநூறு'],
  800: ['ennooru', 'எண்ணூறு'],
  900: ['tholaayiram', 'தொள்ளாயிரம்'],
  1000: ['aayiram', 'ayiram', 'ஆயிரம்'],
  2000: ['rendaayiram', 'ரெண்டாயிரம்', 'இரண்டாயிரம்'],
  3000: ['moovaayiram', 'மூவாயிரம்'],
  4000: ['naalaayiram', 'நாலாயிரம்', 'நான்காயிரம்'],
  5000: ['aiyaayiram', 'ஐயாயிரம்'],
  10000: ['pathaayiram', 'பத்தாயிரம்'],
};
// Forms that join a following smaller number: இருபத்தி + ஒன்று = 21,
// நானூற்று + ஐம்பது = 450, ஆயிரத்து + இருநூறு = 1200.
const TA_COMBINING = {
  20: ['irubathi', 'irubaththu', 'irupaththu', 'இருபத்தி', 'இருபத்து', 'இருபத்'],
  30: ['muppathi', 'muppaththu', 'முப்பத்தி', 'முப்பத்து', 'முப்பத்'],
  40: ['naarpathi', 'naarpaththu', 'நாற்பத்தி', 'நாற்பத்து', 'நாற்பத்'],
  50: ['aimbathi', 'aimbaththu', 'ஐம்பத்தி', 'ஐம்பத்து', 'ஐம்பத்'],
  60: ['arubathi', 'arubaththu', 'அறுபத்தி', 'அறுபத்து', 'அறுபத்'],
  70: ['ezhubathi', 'ezhubaththu', 'எழுபத்தி', 'எழுபத்து', 'எழுபத்'],
  80: ['enbathi', 'embaththu', 'எண்பத்தி', 'எண்பத்து', 'எண்பத்'],
  90: ['thonnoothi', 'thonnooththu', 'தொண்ணூற்றி', 'தொண்ணூற்று'],
  100: ['noothi', 'nootru', 'நூற்றி', 'நூற்று'],
  200: ['irunootru', 'இருநூற்று', 'இருநூற்றி'],
  300: ['munnootru', 'முந்நூற்று', 'முன்னூற்று', 'முந்நூற்றி'],
  400: ['naanootru', 'நானூற்று', 'நானூற்றி'],
  500: ['ainootru', 'ஐநூற்று', 'ஐந்நூற்று', 'ஐநூற்றி'],
  600: ['arunootru', 'அறுநூற்று'],
  700: ['ezhunootru', 'எழுநூற்று'],
  800: ['ennootru', 'எண்ணூற்று'],
  900: ['tholaayirathu', 'தொள்ளாயிரத்து'],
  1000: ['aayirathu', 'aayiraththu', 'ஆயிரத்து', 'ஆயிரத்தி'],
  2000: ['ரெண்டாயிரத்து', 'இரண்டாயிரத்து'],
};

const KN_UNITS = {
  0: ['ಸೊನ್ನೆ', 'sonne'],
  1: ['ಒಂದು', 'ondu'], 2: ['ಎರಡು', 'eradu'], 3: ['ಮೂರು', 'mooru'], 4: ['ನಾಲ್ಕು', 'naalku'], 5: ['ಐದು', 'aidu'],
  6: ['ಆರು'], 7: ['ಏಳು'], 8: ['ಎಂಟು', 'entu'], 9: ['ಒಂಬತ್ತು', 'ombattu'], 10: ['ಹತ್ತು', 'hattu'],
  11: ['ಹನ್ನೊಂದು'], 12: ['ಹನ್ನೆರಡು'], 15: ['ಹದಿನೈದು'], 20: ['ಇಪ್ಪತ್ತು', 'ippattu'], 25: ['ಇಪ್ಪತ್ತೈದು'],
  30: ['ಮೂವತ್ತು'], 40: ['ನಲವತ್ತು'], 50: ['ಐವತ್ತು'], 100: ['ನೂರು'], 1000: ['ಸಾವಿರ', 'saavira'],
};

export const NUMBER_WORDS = new Map();
EN_UNITS.forEach((w, i) => NUMBER_WORDS.set(w, i));
Object.entries(EN_TENS).forEach(([w, v]) => NUMBER_WORDS.set(w, v));
HI_DEVA.forEach((w, i) => NUMBER_WORDS.set(w, i + 1));
HI_LATN.forEach((w, i) => NUMBER_WORDS.set(w, i + 1));
Object.entries(HI_VARIANTS).forEach(([w, v]) => NUMBER_WORDS.set(w, v));
for (const table of [TA_UNITS, KN_UNITS]) Object.entries(table).forEach(([v, ws]) => ws.forEach((w) => NUMBER_WORDS.set(w, Number(v))));

// Words that add a following smaller number: "twenty one", "இருபத்தி ஒன்று".
export const COMBINING = new Map();
Object.entries(EN_TENS).forEach(([w, v]) => COMBINING.set(w, v));
Object.entries(TA_COMBINING).forEach(([v, ws]) => ws.forEach((w) => COMBINING.set(w, Number(v))));
for (const v of [20, 30, 40, 50, 60, 70, 80, 90]) TA_UNITS[v].forEach((w) => COMBINING.set(w, v));
for (const v of [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 2000, 3000, 4000, 5000]) TA_UNITS[v].forEach((w) => COMBINING.set(w, v));

// Multipliers: "do sau" = 200, "pandrah sau" = 1500, "dedh hazaar" = 1500.
export const HUNDRED = new Set(['hundred', 'sau', 'sao', 'सौ', 'nooru', 'நூறு', 'ನೂರು']);
export const THOUSAND = new Set(['thousand', 'hazaar', 'hazar', 'hajar', 'hazzar', 'हजार', 'aayiram', 'ஆயிரம்', 'ಸಾವಿರ', 'saavira', 'k']);

// Fractions: "saade teen sau" = 350, "sawa" +0.25, "paune" -0.25, "dedh" 1.5, "dhai" 2.5.
export const FRACTION_BEFORE = new Map([['saade', 0.5], ['sade', 0.5], ['saadhe', 0.5], ['साढ़े', 0.5], ['साढे', 0.5], ['sawa', 0.25], ['sava', 0.25], ['सवा', 0.25], ['paune', -0.25], ['pone', -0.25], ['पौने', -0.25]]);
export const FRACTION_WORDS = new Map([['dedh', 1.5], ['derh', 1.5], ['डेढ़', 1.5], ['डेढ', 1.5], ['dhai', 2.5], ['dhaai', 2.5], ['ढाई', 2.5], ['aadha', 0.5], ['adha', 0.5], ['आधा', 0.5], ['आधे', 0.5], ['half', 0.5], ['அரை', 0.5], ['arai', 0.5], ['ಅರ್ಧ', 0.5]]);

export const CURRENCY = new Set(['rupees', 'rupee', 'rupay', 'rupaye', 'rupaiye', 'rupya', 'rupiya', 'rs', 'inr', '₹', 'bucks', 'रुपये', 'रुपए', 'रूपये', 'रुपया', 'रुपयों', 'रू', 'ரூபாய்', 'ரூபா', 'ரூவா', 'ரூ', 'ರೂಪಾಯಿ', 'ರೂ']);
export const MINUTE_WORDS = new Set(['minute', 'minutes', 'min', 'mins', 'minit', 'minat', 'mint', 'मिनट', 'मिनिट', 'मिनट्स', 'मिनट्स', 'nimisham', 'nimisam', 'nimidam', 'நிமிஷம்', 'நிமிடம்', 'நிமிசம்', 'ನಿಮಿಷ', 'nimisha']);
export const MINUTE_STEMS = ['நிமிஷ', 'நிமிட', 'நிமிச', 'ನಿಮಿಷ', 'मिनट', 'minute'];
export const HOUR_WORDS = new Set(['hour', 'hours', 'ghanta', 'ghante', 'घंटा', 'घंटे', 'ಗಂಟೆ']);
export const HOUR_PHRASES = [['மணி', 'நேரம்'], ['மணி', 'நேரத்தில்'], ['மணி', 'நேரத்துல']];

// Ordinals for floors: "teesri manzil", "மூணாவது மாடி", "ಮೂರನೇ ಮಹಡಿ", "3rd floor".
export const ORDINALS = new Map(Object.entries({
  ground: 0, 'ग्राउंड': 0, 'கிரவுண்ட்': 0, 'ಗ್ರೌಂಡ್': 0,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
  pehli: 1, pahli: 1, pehla: 1, 'पहली': 1, 'पहला': 1, 'पहले': 1, doosri: 2, dusri: 2, 'दूसरी': 2, 'दूसरा': 2, 'दूसरे': 2,
  teesri: 3, tisri: 3, 'तीसरी': 3, 'तीसरा': 3, 'तीसरे': 3, chauthi: 4, 'चौथी': 4, 'चौथा': 4, 'चौथे': 4,
  paanchvi: 5, panchvi: 5, 'पांचवीं': 5, 'पांचवी': 5, 'पाँचवीं': 5, chhathi: 6, 'छठी': 6, 'छठा': 6, saatvi: 7, 'सातवीं': 7, 'सातवी': 7,
  aathvi: 8, 'आठवीं': 8, 'आठवी': 8, nauvi: 9, 'नौवीं': 9, dasvi: 10, 'दसवीं': 10, 'दसवी': 10,
  muthal: 1, 'முதல்': 1, 'முதலாவது': 1, rendaavadhu: 2, 'ரெண்டாவது': 2, 'இரண்டாவது': 2, moonaavadhu: 3, 'மூணாவது': 3, 'மூன்றாவது': 3,
  naalaavadhu: 4, 'நாலாவது': 4, 'நான்காவது': 4, anjaavadhu: 5, 'அஞ்சாவது': 5, 'ஐந்தாவது': 5, 'ஆறாவது': 6, 'ஏழாவது': 7,
  'எட்டாவது': 8, 'ஒன்பதாவது': 9, 'பத்தாவது': 10,
  'ಮೊದಲನೇ': 1, 'ಮೊದಲ': 1, 'ಎರಡನೇ': 2, 'ಮೂರನೇ': 3, 'ನಾಲ್ಕನೇ': 4, 'ಐದನೇ': 5, 'ಆರನೇ': 6, 'ಏಳನೇ': 7, 'ಎಂಟನೇ': 8, 'ಒಂಬತ್ತನೇ': 9, 'ಹತ್ತನೇ': 10,
}));
export const ORDINAL_SUFFIX = new Set(['st', 'nd', 'rd', 'th', 'वां', 'वीं', 'वी', 'वें', 'வது', 'ஆவது', 'ನೇ', 'ನೆಯ']);
export const FLOOR_WORDS = new Set(['floor', 'flr', 'फ्लोर', 'manzil', 'manjil', 'मंजिल', 'maala', 'माला', 'மாடி', 'ஃப்ளோர்', 'ப்ளோர்', 'தளம்', 'ಮಹಡಿ', 'ಫ್ಲೋರ್']);
export const FLOOR_STEMS = ['மாடி', 'ಮಹಡಿ', 'फ्लोर', 'मंजिल'];
export const FLAT_WORDS = new Set(['flat', 'फ्लैट', 'ஃப்ளாட்', 'ப்ளாட்', 'ಫ್ಲ್ಯಾಟ್', 'ಫ್ಲಾಟ್', 'apartment', 'house', 'door', 'डोर', 'டோர்', 'room', 'रूम', 'ரூம்']);
export const OTP_WORDS = new Set(['otp', 'ओटीपी', 'ஓடிபி', 'ஓ.டி.பி', 'ಓಟಿಪಿ', 'pin', 'पिन', 'code', 'कोड', 'கோட்', 'ಕೋಡ್']);
export const OTP_PHRASES = [['o', 't', 'p'], ['ओ', 'टी', 'पी'], ['ஓ', 'டி', 'பி']];

// Spelling variants Chrome produces for the same word: mapped to one form first.
export const TOKEN_ALIASES = {
  'आर्डर': 'ऑर्डर', 'ओर्डर': 'ऑर्डर', 'ऑडर': 'ऑर्डर', 'आडर': 'ऑर्डर',
  'डिलिवर': 'डिलीवर', 'डेलिवर': 'डिलीवर', 'डेलीवर': 'डिलीवर', 'डिलिवर्ड': 'डिलीवर्ड', 'डिलिवरी': 'डिलीवरी', 'डेलिवरी': 'डिलीवरी',
  'सिक्यूरिटी': 'सिक्योरिटी', 'सेक्यूरिटी': 'सिक्योरिटी', 'सिक्युरिटी': 'सिक्योरिटी', 'कसटमर': 'कस्टमर',
  'ऑफ़लाइन': 'ऑफलाइन', 'ओनलाइन': 'ऑनलाइन', 'आनलाइन': 'ऑनलाइन', 'फ़ोन': 'फोन',
  'ஆடர்': 'ஆர்டர்', 'ஆர்டரை': 'ஆர்டர்', 'டெலிவெரி': 'டெலிவரி', 'கஸ்டமரு': 'கஸ்டமர்', 'செக்யூரிட்டிகிட்ட': 'செக்யூரிட்டி',
  'customers': 'customer', 'costumer': 'customer', 'custmer': 'customer', 'kastamar': 'customer',
  'pahuch': 'pahunch', 'pohoch': 'pahunch', 'pohonch': 'pahunch', 'pahuncha': 'pahunch',
  'deliver': 'deliver', 'dilivered': 'delivered', 'delivred': 'delivered', 'deliverd': 'delivered',
  'otp.': 'otp', 'o.t.p': 'otp', 'o.t.p.': 'otp', 'qr.': 'qr', 'q.r': 'qr', 'kyu': 'q',
};

// ---------------------------------------------------------------- intents
// Each intent: phrases (token sequences, strongest), words (exact tokens),
// weak (exact tokens that only count a little) and stems (prefixes, for
// Tamil/Kannada/Hindi suffixes).
export const RIDER_INTENTS = {
  online: {
    phrases: ['duty shuru', 'duty start', 'start duty', 'start my duty', 'go online', 'online karo', 'online kar do', 'kaam shuru', 'ready hoon', 'ready hu', 'i am ready', "i'm ready",
      'ड्यूटी शुरू', 'ड्यूटी स्टार्ट', 'ऑनलाइन करो', 'ऑनलाइन कर दो', 'काम शुरू', 'रेडी हूं',
      'டூட்டி ஸ்டார்ட்', 'டூட்டி ஆரம்பி', 'ஆன்லைன் போ', 'வேலை ஆரம்பி', 'நான் ரெடி', 'naan ready',
      'start my shift', 'start shift', 'start work', 'start working', 'begin work', 'ready to work', 'log in', "let's start", 'lets start'],
    words: ['online', 'login', 'ऑनलाइन', 'ஆன்லைன்'],
    weak: ['duty', 'ड्यूटी', 'டூட்டி'],
  },
  offline: {
    phrases: ['go offline', 'duty band', 'duty khatam', 'duty off', 'duty over', 'aaj ke liye bas', 'take a break', 'break lena hai', 'band karo',
      'ड्यूटी बंद', 'ड्यूटी खत्म', 'आज के लिए बस', 'ब्रेक लेना है', 'டூட்டி முடிஞ்சது', 'டூட்டி ஆஃப்', 'இன்னைக்கு போதும்',
      'stop for today', 'done for the day', 'done for today', 'log out', 'end shift', 'end my shift', 'end duty', 'stop duty', 'going home'],
    words: ['offline', 'logout', 'ऑफलाइन', 'ஆஃப்லைன்', 'ஆப்லைன்'],
    weak: ['break', 'ब्रेक', 'பிரேக்'],
  },
  next_order: {
    phrases: ['next order', 'naya order', 'agla order', 'new order', 'another order', 'any orders', 'any order', 'any new order', 'any new orders', 'koi order', 'order hai kya', 'कोई ऑर्डर', 'ஆர்டர் இருக்கா', 'नया ऑर्डर', 'अगला ऑर्डर', 'नेक्स्ट ऑर्डर', 'அடுத்த ஆர்டர்', 'புது ஆர்டர்', 'நெக்ஸ்ட் ஆர்டர்'],
  },
  accept: {
    phrases: ['le lo', 'le leta hoon', 'le leta hu', 'le lunga', 'order le lo', 'accept karo', 'accept kar do', 'take it', 'take the order', 'i will take it', "i'll take it", "i'll take this", 'i will take this', 'accept it', 'go ahead',
      'ले लो', 'ले लेता हूं', 'ले लूंगा', 'ऑर्डर ले लो', 'एक्सेप्ट करो', 'एक्सेप्ट कर दो',
      'ஆர்டர் எடு', 'எடுக்கிறேன்', 'எடுத்துக்கிறேன்', 'அக்செப்ட் பண்ணு', 'அக்செப்ட் பண்ணுங்க'],
    words: ['accept', 'accepted', 'एक्सेप्ट', 'एक्सेप्टेड', 'அக்செப்ட்', 'அக்சப்ட்', 'ஏத்துக்கிறேன்', 'ஏற்கிறேன்'],
  },
  reject: {
    phrases: ['nahi chahiye', 'nahin chahiye', 'mat lo', 'skip karo', 'not this one', 'skip it', 'reject karo', "don't want", 'dont want', 'do not want', "don't accept", 'dont accept', 'do not accept', 'accept mat karo', 'mat accept karo', 'एक्सेप्ट मत करो', 'leave it', 'chhod do', 'rehne do', 'नहीं चाहिए', 'मत लो', 'स्किप करो', 'रिजेक्ट करो', 'छोड़ दो', 'रहने दो', 'ரிஜெக்ட் பண்ணு'],
    words: ['reject', 'rejected', 'decline', 'skip', 'pass', 'chhodo', 'छोड़ो', 'रिजेक्ट', 'स्किप', 'ரிஜெக்ட்', 'ஸ்கிப்'],
  },
  yes: {
    phrases: ['theek hai', 'thik hai', 'haan ji', 'ha ji', 'ठीक है', 'हां जी', 'சரி சரி', 'ok done', 'yes please'],
    words: ['haan', 'han', 'haa', 'ha', 'hm', 'hmm', 'ji', 'haanji', 'हां', 'हा', 'जी', 'हांजी', 'ok', 'okay', 'okk', 'ओके', 'ओक', 'theek', 'thik', 'ठीक', 'sahi', 'सही',
      'chalo', 'चलो', 'yes', 'yeah', 'yep', 'sure', 'sari', 'seri', 'சரி', 'ஆமா', 'ஆமாம்', 'ஆம்', 'ஓகே', 'ஓக்கே', 'correct'],
  },
  no: {
    phrases: ['nahi nahi', 'नहीं नहीं', 'இல்ல இல்ல'],
    words: ['nahi', 'nahin', 'nai', 'na', 'नहीं', 'नही', 'ना', 'no', 'nope', 'nah', 'naah', 'illa', 'illai', 'இல்ல', 'இல்லை', 'வேண்டாம்', 'வேணாம்'],
  },
  done: {
    phrases: ['ho gaya', 'ho gya', 'हो गया', 'हो गई', 'ho gayi', 'all done', 'its done', "it's done"],
    words: ['done', 'डन', 'முடிஞ்சது', 'ஆச்சு', 'ஆயிடுச்சு', 'finished'],
  },
  repeat: {
    phrases: ['phir se bolo', 'phir se', 'fir se', 'fir se bolo', 'dobara bolo', 'kya bola', 'samjha nahi', 'say again', 'say that again', 'come again', 'one more time', 'what did you say', 'repeat that', 'say it again', "didn't hear", 'did not hear', 'sorry what', 'can you repeat', 'kya kaha', 'क्या कहा',
      'फिर से बोलो', 'फिर से', 'दोबारा बोलो', 'क्या बोला', 'समझा नहीं', 'திரும்ப சொல்லு', 'திரும்ப சொல்லுங்க', 'மறுபடி சொல்லு', 'மறுபடி சொல்லுங்க'],
    words: ['repeat', 'रिपीट', 'ரிப்பீட்', 'மறுபடி', 'dobara', 'दोबारा', 'pardon'],
  },
  details: {
    phrases: ['order details', 'order kya hai', 'kya order hai', 'kahan jana hai', 'kahan jaana hai', 'kitna milega', 'kitne paise milenge', 'address batao', 'address bolo', 'how far', 'kitni door', 'kitna door', 'what is the order', 'where to go', 'order info', "what's the pay", 'what is the pay', 'how much is the pay', 'how much will i earn', 'how much will i get', 'where is the restaurant', 'where is the store', 'where is the shop', 'where do i deliver', 'where to deliver', 'drop location', 'pickup location', 'delivery address', 'where is the customer',
      'ऑर्डर डिटेल्स', 'क्या ऑर्डर है', 'ऑर्डर क्या है', 'कहां जाना है', 'कितना मिलेगा', 'एड्रेस बताओ', 'पता बताओ', 'कितनी दूर', 'कितना दूर',
      'என்ன ஆர்டர்', 'எங்கே போகணும்', 'எங்க போகணும்', 'அட்ரஸ் சொல்லு', 'எவ்வளவு கிடைக்கும்', 'எவ்வளவு தூரம்', 'எவ்ளோ தூரம்'],
    words: ['details', 'detail', 'डिटेल्स', 'டீடெயில்ஸ்', 'விவரம்'],
    weak: ['address', 'एड्रेस', 'पता', 'அட்ரஸ்', 'முகவரி'],
  },
  navigate: {
    phrases: ['rasta batao', 'raasta batao', 'map kholo', 'map dikhao', 'open map', 'open the map', 'show route', 'start navigation', 'how do i get there', 'how to go there', 'show me the way', 'show the way',
      'रास्ता बताओ', 'मैप खोलो', 'मैप दिखाओ', 'வழி சொல்லு', 'மேப் காட்டு', 'மேப் ஓபன் பண்ணு'],
    words: ['navigate', 'navigation', 'nevigation', 'directions', 'map', 'maps', 'route', 'नेविगेशन', 'मैप', 'रूट', 'நேவிகேஷன்', 'மேப்', 'ரூட்'],
  },
  arrived: {
    phrases: ['pahunch gaya', 'pahunch gayi', 'pahunch gaye', 'pahunch gya', 'punch gaya', 'pahunch chuka', 'aa gaya', 'aa gayi', 'aa gaya hoon', 'gate pe hoon', 'gate pe hu', 'gate par hoon', 'gate ke paas hoon',
      'neeche hoon', 'niche hu', 'niche hoon', 'bahar hoon', 'store pe hoon', 'restaurant pe hoon', 'shop pe hoon', 'dukaan pe hoon', 'dukan pe hoon', 'dukaan pe hu', 'dukaan pahunch gaya',
      'पहुंच गया', 'पहुंच गई', 'पहुंच गए', 'पहुंच चुका', 'आ गया', 'आ गई', 'आ गया हूं', 'गेट पे हूं', 'गेट पर हूं', 'गेट के पास हूं', 'नीचे हूं', 'बाहर हूं', 'स्टोर पे हूं', 'रेस्टोरेंट पे हूं', 'दुकान पे हूं', 'दुकान पर हूं', 'दुकान पहुंच गया', 'रेस्टोरेंट पहुंच गया', 'स्टोर पहुंच गया',
      'வந்துட்டேன்', 'வந்துட்டேங்க', 'வந்துவிட்டேன்', 'வந்தாச்சு', 'ரீச் ஆயிட்டேன்', 'கேட்ல இருக்கேன்', 'கேட் கிட்ட இருக்கேன்', 'கீழ இருக்கேன்', 'கீழே இருக்கேன்', 'வாசல்ல இருக்கேன்', 'வாசல்ல நிக்கிறேன்', 'வீட்டு வாசல்ல இருக்கேன்', 'ஹோட்டல்ல இருக்கேன்', 'கடையில இருக்கேன்',
      'i have reached', 'i reached', 'i am here', "i'm here", 'i am at the gate', "i'm at the gate", 'at the gate', 'at the store', 'at the restaurant', 'at the shop', 'reached the shop', 'reached the location', 'reached the place', 'i am at the location', "i'm at the location", 'reached the store', 'reached the restaurant', 'reached the gate', 'i am outside', "i'm outside", 'i am downstairs', "i'm downstairs"],
    words: ['reached', 'arrived', 'रीच्ड', 'पहुंचा', 'வந்துட்டேன்'],
    stems: ['வந்துட்ட', 'வந்தாச்'],
  },
  picked_up: {
    phrases: ['order le liya', 'le liya', 'order mil gaya', 'mil gaya order', 'pickup ho gaya', 'pick up ho gaya', 'pickup kar liya', 'pick kar liya', 'order utha liya', 'nikal raha hoon', 'nikal gaya', 'nikal raha hu',
      'ऑर्डर ले लिया', 'ले लिया', 'ऑर्डर मिल गया', 'पिकअप हो गया', 'पिक अप हो गया', 'पिकअप कर लिया', 'ऑर्डर उठा लिया', 'निकल रहा हूं', 'निकल गया',
      'ஆர்டர் எடுத்துட்டேன்', 'எடுத்துட்டேன்', 'பிக்கப் பண்ணிட்டேன்', 'பிக் அப் பண்ணிட்டேன்', 'கிளம்பிட்டேன்', 'கிளம்புறேன்', 'ஆர்டர் வாங்கிட்டேன்', 'வாங்கிட்டேன்', 'வாங்கியாச்சு', 'எடுத்தாச்சு', 'பார்சல் வாங்கிட்டேன்', 'பார்சல் எடுத்துட்டேன்',
      'खाना मिल गया', 'खाना ले लिया',
      'picked up', 'picked it up', 'picked up the order', 'got the order', 'leaving now', 'heading out',
      'i have the food', 'have the food', 'got the food', 'i have the order', 'collected the order', 'collected the food', 'collected the parcel', 'collected the package', 'got the parcel', 'have the parcel', 'food picked up'],
    words: ['pickup', 'picked', 'पिकअप', 'பிக்கப்', 'எடுத்துட்டேன்', 'கிளம்பிட்டேன்'],
  },
  on_the_way: {
    phrases: ['on the way', 'on my way', 'coming to you', 'heading to you', 'heading to the customer', 'raste mein hoon', 'raste me hoon', 'raste mein hu', 'raste me hu',
      'रास्ते में हूं', 'रास्ते में हैं', 'रास्ते में',
      'வழியில இருக்கேன்', 'வழியில இருக்கேங்க', 'வழில இருக்கேன்', 'வழியில வந்துட்டு இருக்கேன்', 'வழியில வந்துகிட்டு இருக்கேன்', 'வழியில'],
  },
  not_ready: {
    phrases: ['order ready nahi', 'ready nahi hai', 'abhi ready nahi', 'bana rahe hain', 'ban raha hai', 'time lagega', 'restaurant late hai', 'not ready', 'taiyar nahi', 'still preparing', 'still cooking', 'food not ready', 'order not ready', 'getting ready', 'being prepared', 'being made', 'not yet ready', 'still not ready',
      'ऑर्डर रेडी नहीं', 'रेडी नहीं है', 'तैयार नहीं', 'अभी तैयार नहीं', 'अभी रेडी नहीं', 'बना रहे हैं', 'बन रहा है', 'टाइम लगेगा', 'இன்னும் ரெடி ஆகல', 'ரெடி ஆகல', 'ரெடி இல்ல', 'இன்னும் ரெடி இல்ல', 'லேட் ஆகும்'],
  },
  eta: {
    phrases: ['minute mein', 'minute me', 'minat mein', 'min mein', 'pahunch raha', 'pahunch rahi', 'pahunchne wala', 'pahunchunga', 'aa raha hoon', 'aa rahi hoon', 'aa raha hu', 'aata hoon',
      'मिनट में', 'मिनिट में', 'पहुंच रहा', 'पहुंच रही', 'पहुंचने वाला', 'पहुंचूंगा', 'आ रहा हूं', 'आ रही हूं', 'आता हूं',
      'வந்துகிட்டு இருக்கேன்', 'வந்துட்டு இருக்கேன்', 'வர்றேன்', 'வரேன்', 'வந்துருவேன்', 'வந்துடுவேன்',
      'will reach', 'reaching in', 'be there in', 'arriving in', 'coming in', 'i will be there', "i'll be there"],
    words: ['eta', 'ईटीए'],
  },
  traffic: {
    phrases: ['traffic hai', 'traffic jam', 'jam hai', 'traffic mein', 'traffic me', 'stuck in traffic', 'heavy traffic', 'ट्रैफिक है', 'ट्रैफिक जाम', 'जाम है', 'ट्रैफिक में', 'டிராஃபிக் ஜாம்', 'டிராஃபிக்ல'],
    words: ['traffic', 'ट्रैफिक', 'டிராஃபிக்', 'டிராபிக்', 'ட்ராஃபிக்', 'jam', 'जाम'],
  },
  rain: {
    phrases: ['baarish ho rahi', 'barish ho rahi', 'it is raining', "it's raining", 'बारिश हो रही', 'மழை பெய்யுது', 'மழை பெய்கிறது', 'மழை பெய்யுதுங்க'],
    words: ['rain', 'raining', 'baarish', 'barish', 'बारिश', 'மழை'],
    stems: ['மழை'],
  },
  come_down: {
    phrases: ['neeche aao', 'neeche aa jao', 'niche aao', 'niche aa jao', 'neeche bulao', 'neeche aane ko bolo', 'niche bulao', 'come down', 'please come down', 'ask them to come down',
      'नीचे आओ', 'नीचे आ जाओ', 'नीचे आइए', 'नीचे बुलाओ', 'नीचे आने को बोलो', 'கீழ வாங்க', 'கீழே வாங்க', 'கீழ வர சொல்லு', 'கீழே வர சொல்லுங்க', 'கீழ வர சொல்லுங்க'],
  },
  gate_closed: {
    phrases: ['gate band hai', 'gate band', 'gate closed', 'gate lock hai', 'gate is closed', 'gate locked', 'security nahi chhod raha', 'security andar nahi', 'guard nahi chhod raha', 'andar nahi jaane de rahe', 'andar nahi aane de rahe',
      'gate is locked', 'gate is shut', 'gate shut', 'gate pe tala', 'security not allowing', 'security is not allowing', 'guard not allowing', 'not letting me in',
      'गेट बंद है', 'गेट बंद', 'गेट लॉक है', 'गेट पर ताला', 'गेट पे ताला', 'सिक्योरिटी नहीं छोड़ रहा', 'सिक्योरिटी अंदर नहीं', 'गार्ड नहीं छोड़ रहा', 'अंदर नहीं जाने दे रहे', 'अंदर नहीं आने दे रहे',
      'கேட் மூடி இருக்கு', 'கேட் மூடியிருக்கு', 'கேட் பூட்டியிருக்கு', 'கேட் பூட்டி இருக்கு', 'கேட் லாக்', 'செக்யூரிட்டி விடல', 'செக்யூரிட்டி உள்ள விடல', 'வாட்ச்மேன் விடல', 'உள்ள விடல'],
    weak: ['security', 'सिक्योरिटी', 'செக்யூரிட்டி', 'guard', 'गार्ड', 'watchman', 'वॉचमैन', 'வாட்ச்மேன்'],
  },
  cant_find: {
    phrases: ['address nahi mil raha', 'address nahi mila', 'ghar nahi mil raha', 'location nahi mil rahi', 'location galat hai', 'galat location', 'can not find', 'cannot find', "can't find", 'cant find', 'address not found', 'wrong location', 'location is wrong', 'unable to find', "can't find the place", "can't find the house", 'wrong address', 'galat address', 'address galat hai', 'jagah nahi mil rahi', 'jagah nahi mil raha', 'raasta nahi mil raha', 'rasta nahi mil raha',
      'जगह नहीं मिल रही', 'जगह नहीं मिल रहा', 'रास्ता नहीं मिल रहा', 'गलत एड्रेस', 'गलत पता', 'एड्रेस गलत है', 'அட்ரஸ் தப்பு', 'இடம் தெரியல', 'இடம் கிடைக்கல',
      'एड्रेस नहीं मिल रहा', 'पता नहीं मिल रहा', 'घर नहीं मिल रहा', 'लोकेशन नहीं मिल रही', 'लोकेशन गलत है', 'गलत लोकेशन',
      'அட்ரஸ் கிடைக்கல', 'வீடு கிடைக்கல', 'வீடு தெரியல', 'லொகேஷன் தப்பு', 'அட்ரஸ் தெரியல'],
    weak: ['landmark', 'लैंडमार्क', 'லேண்ட்மார்க்'],
  },
  which_floor: {
    phrases: ['kaunsa floor', 'kaun sa floor', 'kaun si manzil', 'kitne floor', 'floor kaunsa', 'flat number kya', 'which floor', 'what floor', 'which flat', 'flat number please',
      'कौन सा फ्लोर', 'कौनसा फ्लोर', 'कौन सी मंजिल', 'फ्लैट नंबर क्या', 'எந்த மாடி', 'எந்த ஃப்ளோர்', 'எந்த ஃப்ளாட்', 'ஃப்ளாட் நம்பர் என்ன'],
  },
  call_customer: {
    phrases: ['call karo', 'call kar do', 'call lagao', 'phone karo', 'phone lagao', 'customer ko call', 'call the customer', 'call customer', 'call her', 'call him', 'make a call',
      'कॉल करो', 'कॉल कर दो', 'कॉल लगाओ', 'फोन करो', 'फोन लगाओ', 'कस्टमर को कॉल', 'கால் பண்ணு', 'கால் பண்ணுங்க', 'போன் பண்ணு', 'கஸ்டமருக்கு கால்'],
    weak: ['call', 'कॉल', 'கால்'],
  },
  // Demo calls: on a real platform these go through its own masked calling.
  call_store: {
    phrases: ['call the restaurant', 'call the store', 'call the shop', 'call restaurant', 'call store', 'call the hotel', 'restaurant ko call', 'store ko call', 'dukaan ko call', 'restaurant ko phone',
      'रेस्टोरेंट को कॉल', 'दुकान को कॉल', 'स्टोर को कॉल', 'ஹோட்டலுக்கு கால்', 'கடைக்கு கால்', 'ரெஸ்டாரன்ட்டுக்கு கால்', 'கடைக்கு போன் பண்ணு'],
  },
  call_support: {
    phrases: ['call support', 'contact support', 'talk to support', 'call customer care', 'customer care', 'call the helpline', 'support ko call', 'support se baat', 'सपोर्ट को कॉल', 'सपोर्ट से बात', 'சப்போர்ட்டுக்கு கால்', 'சப்போர்ட் கிட்ட பேசணும்'],
    words: ['helpline'],
  },
  ask_otp: {
    phrases: ['otp batao', 'otp bolo', 'otp chahiye', 'otp kya hai', 'otp mango', 'otp maango', 'ask for otp', 'ask otp', 'what is the otp', 'need the otp', 'send otp', 'share otp',
      'ओटीपी बताओ', 'ओटीपी बोलो', 'ओटीपी चाहिए', 'ओटीपी क्या है', 'otp बताओ', 'otp बोलो', 'otp चाहिए', 'ஓடிபி சொல்லுங்க', 'otp சொல்லுங்க', 'ஓடிபி கேளு', 'otp கேளு'],
  },
  cash: {
    phrases: ['qr dikhao', 'qr code dikhao', 'qr dikha do', 'cash lena hai', 'paisa lena hai', 'payment lena hai', 'paise lene hain', 'show qr', 'show the qr', 'show qr code', 'collect cash', 'collect payment', 'take payment',
      'क्यूआर दिखाओ', 'क्यू आर दिखाओ', 'qr दिखाओ', 'कैश लेना है', 'पैसा लेना है', 'पैसे लेने हैं', 'पेमेंट लेना है', 'க்யூஆர் காட்டு', 'qr காட்டு', 'கேஷ் வாங்கணும்', 'பணம் வாங்கணும்'],
    words: ['cash', 'qr', 'upi', 'कैश', 'क्यूआर', 'यूपीआई', 'கேஷ்', 'க்யூஆர்', 'யுபிஐ', 'cod'],
    weak: ['payment', 'पेमेंट', 'பேமெண்ட்'],
  },
  paid: {
    phrases: ['paisa mil gaya', 'paise mil gaye', 'cash mil gaya', 'payment mil gaya', 'payment ho gaya', 'payment aa gaya', 'upi aa gaya', 'paisa aa gaya', 'paid ho gaya', 'payment received', 'payment done', 'got the cash', 'got the money', 'cash received', 'money received', 'customer paid', 'collected cash', 'cash collected', 'collected the cash', 'collected the money', 'received cash', 'received the cash', 'cash mila', 'paisa mila', 'paise mile', 'cash le liya', 'paise le liye', 'कैश मिला', 'पैसा मिला', 'पैसे मिले',
      'पैसा मिल गया', 'पैसे मिल गए', 'कैश मिल गया', 'पेमेंट मिल गया', 'पेमेंट हो गया', 'पेमेंट आ गया', 'पैसा आ गया',
      'பணம் வந்துடுச்சு', 'பணம் வந்துருச்சு', 'பணம் கிடைச்சுது', 'காசு வாங்கிட்டேன்', 'கேஷ் வாங்கிட்டேன்', 'பேமெண்ட் ஆயிடுச்சு', 'பேமெண்ட் வந்துடுச்சு'],
    words: ['paid', 'पेड', 'பேய்டு'],
  },
  delivered: {
    phrases: ['deliver ho gaya', 'deliver kar diya', 'delivery ho gaya', 'delivery ho gayi', 'order de diya', 'de diya', 'de diye', 'handover kar diya', 'hand over kar diya', 'order delivered', 'delivered the order', 'handed over', 'order complete', 'order completed', 'delivery complete', 'delivery completed', 'completed the order', 'mark complete', 'mark as complete', 'complete ho gaya', 'complete kar diya', 'ऑर्डर कंप्लीट', 'कंप्लीट हो गया', 'कंप्लीट कर दिया', 'ஆர்டர் கம்ப்ளீட்', 'கம்ப்ளீட் பண்ணிட்டேன்', 'கம்ப்ளீட் ஆயிடுச்சு', 'mark delivered', 'mark as delivered',
      'डिलीवर हो गया', 'डिलीवर कर दिया', 'डिलीवरी हो गई', 'डिलीवरी हो गया', 'ऑर्डर दे दिया', 'दे दिया', 'दे दिए', 'हैंडओवर कर दिया',
      'டெலிவர் பண்ணிட்டேன்', 'டெலிவரி பண்ணிட்டேன்', 'டெலிவரி ஆச்சு', 'டெலிவரி ஆயிடுச்சு', 'டெலிவர் ஆயிடுச்சு', 'கொடுத்துட்டேன்', 'குடுத்துட்டேன்', 'ஆர்டர் கொடுத்துட்டேன்'],
    words: ['delivered', 'डिलीवर्ड', 'டெலிவர்டு', 'டெலிவர்ட்', 'completed'],
  },
  earnings: {
    phrases: ['aaj kitna kamaya', 'kitna kamaya', 'kitni kamai', 'aaj ki kamai', 'kitne order hue', 'kitne order', 'how much did i earn', 'how much did i make', 'how much have i earned', 'how much have i made', 'my earnings', "today's earnings", 'how many orders',
      'आज कितना कमाया', 'कितना कमाया', 'कितनी कमाई', 'आज की कमाई', 'कितने ऑर्डर', 'இன்னைக்கு எவ்வளவு சம்பாதிச்சேன்', 'எவ்வளவு சம்பாதிச்சேன்', 'எத்தனை ஆர்டர்', 'இன்னைக்கு எவ்வளவு'],
    words: ['earnings', 'earning', 'kamai', 'कमाई', 'எர்னிங்', 'எர்னிங்ஸ்', 'வருமானம்', 'சம்பாத்தியம்'],
  },
  sos: {
    phrases: ['help me', 'madad karo', 'emergency hai', 'accident ho gaya', 'accident hua', 'i need help', 'i had an accident', 'call ambulance', 'call an ambulance',
      'मदद करो', 'इमरजेंसी है', 'एक्सीडेंट हो गया', 'एक्सीडेंट हुआ', 'உதவி வேணும்', 'ஆக்சிடென்ட் ஆயிடுச்சு'],
    words: ['sos', 'एसओएस', 'எஸ்ஓஎஸ்', 'bachao', 'bachaao', 'बचाओ', 'காப்பாத்துங்க', 'காப்பாற்றுங்கள்'],
  },
  // These words can describe something else ("there was an accident on the road"), so they ask first.
  sos_check: {
    phrases: ['i fell', 'fell down', 'i crashed', 'got hurt', 'i am hurt', "i'm hurt", 'gir gaya', 'gir gayi', 'chot lagi', 'गिर गया', 'चोट लगी', 'கீழ விழுந்துட்டேன்', 'அடிபட்டுடுச்சு'],
    words: ['injured', 'emergency', 'इमरजेंसी', 'எமர்ஜென்சி', 'accident', 'एक्सीडेंट', 'ஆக்சிடென்ட்', 'ஆக்ஸிடென்ட்', 'ambulance', 'एंबुलेंस', 'ஆம்புலன்ஸ்'],
  },
  help: {
    words: ['help', 'हेल्प', 'ஹெல்ப்', 'madad', 'मदद', 'உதவி'],
  },
  issue_vehicle: {
    phrases: ['tyre puncture', 'tire puncture', 'gaadi kharab', 'bike kharab', 'petrol khatam', 'battery khatam', 'flat tyre', 'flat tire', 'bike broke down', 'vehicle breakdown', 'bike is not starting',
      'टायर पंक्चर', 'गाड़ी खराब', 'गाडी खराब', 'बाइक खराब', 'पेट्रोल खत्म', 'बैटरी खत्म', 'வண்டி ரிப்பேர்', 'டயர் பஞ்சர்', 'பெட்ரோல் தீர்ந்துடுச்சு', 'வண்டி நின்னுடுச்சு'],
    words: ['puncture', 'पंक्चर', 'பஞ்சர்', 'breakdown', 'ब्रेकडाउन'],
  },
  issue_no_response: {
    phrases: ['customer phone nahi utha raha', 'phone nahi utha raha', 'customer nahi aa raha', 'koi jawab nahi', 'jawab nahi de raha', 'customer not responding', 'customer is not responding', 'not picking up', 'not picking my call', 'not picking the call', 'not picking', 'not answering', 'not responding', 'not lifting', 'no answer', 'no response', 'customer not answering', 'switched off',
      'कस्टमर फोन नहीं उठा रहा', 'फोन नहीं उठा रहा', 'कस्टमर नहीं आ रहा', 'कोई जवाब नहीं', 'जवाब नहीं दे रहा', 'கஸ்டமர் போன் எடுக்கல', 'போன் எடுக்கல', 'கஸ்டமர் வரல', 'பதில் இல்ல'],
  },
  undo: {
    phrases: ['galat ho gaya', 'wapas lo', 'undo karo', 'cancel karo', 'undo that', 'cancel that', 'that was wrong', 'go back', 'गलत हो गया', 'वापस लो', 'अनडू करो', 'कैंसल करो', 'தப்பா போச்சு', 'அன்டு பண்ணு', 'கேன்சல் பண்ணு'],
    words: ['undo', 'अनडू', 'அன்டு', 'galat', 'गलत', 'தப்பு'],
  },
  // "Cancel the order": only support can cancel, so it is flagged for them (never an undo).
  cancel_order: {
    phrases: ['cancel the order', 'cancel this order', 'cancel order', 'cancel my order', 'order cancel', 'order cancel karo', 'ऑर्डर कैंसल', 'ऑर्डर कैंसल करो', 'ஆர்டர் கேன்சல்', 'ஆர்டர் கேன்சல் பண்ணு'],
  },
  customer_said: {
    phrases: ['what did the customer say', 'what did she say', 'what did he say', 'what did they say', 'customer ne kya bola', 'customer ne kya kaha', 'customer kya bola', 'कस्टमर ने क्या बोला', 'कस्टमर ने क्या कहा', 'கஸ்டமர் என்ன சொன்னாங்க', 'கஸ்டமர் என்ன சொன்னார்'],
  },
  thanks: {
    phrases: ['thank you', 'thanks a lot'],
    words: ['thanks', 'thankyou', 'shukriya', 'dhanyavad', 'शुक्रिया', 'धन्यवाद', 'நன்றி', 'தேங்க்ஸ்'],
  },
  greet: {
    words: ['hello', 'hi', 'hey', 'namaste', 'नमस्ते', 'हेलो', 'வணக்கம்', 'ஹலோ'],
  },
  help_commands: {
    phrases: ['kya bol sakta', 'kya bolu', 'kya bolna hai', 'what can i say', 'what should i say', 'commands batao', 'how to use', 'क्या बोल सकता', 'क्या बोलूं', 'क्या बोलना है', 'என்ன சொல்லலாம்', 'என்ன சொல்லணும்'],
    words: ['commands', 'कमांड्स', 'examples'],
  },
};

// Says the rest of the sentence is for the customer: "customer ko bolo …".
export const MESSAGE_MARKER = {
  phrases: ['customer ko bolo', 'customer ko batao', 'customer ko bol do', 'customer ko bata do', 'customer ko message', 'customer ko', 'bolo ki', 'bata do ki', 'message karo', 'message bhejo', 'grahak ko bolo', 'grahak ko batao', 'grahak ko', 'tell the customer that', 'let the customer know', 'tell the customer', 'tell customer', 'message the customer', 'send a message', 'let them know', 'inform the customer', 'tell her', 'tell him',
    'कस्टमर को बोलो', 'कस्टमर को बताओ', 'कस्टमर को बोल दो', 'कस्टमर को बता दो', 'कस्टमर को मैसेज', 'कस्टमर को', 'बोलो कि', 'बता दो कि', 'मैसेज करो', 'मैसेज भेजो', 'ग्राहक को बोलो', 'ग्राहक को बताओ', 'ग्राहक को बोल दो', 'ग्राहक को बता दो', 'ग्राहक को',
    'கஸ்டமர் கிட்ட சொல்லு', 'கஸ்டமருக்கு சொல்லு', 'கஸ்டமர்கிட்ட சொல்லுங்க', 'கஸ்டமர் கிட்ட சொல்லுங்க', 'மெசேஜ் அனுப்பு'],
  words: ['message', 'मैसेज', 'மெசேஜ்'],
};

// What customers say back, in Tamil, Kannada, Hindi or English.
export const CUSTOMER_INTENTS = {
  coming_down: {
    phrases: ['keela varen', 'keezha varen', 'kila varen', 'கீழ வரேன்', 'கீழே வரேன்', 'கீழ வர்றேன்', 'கீழே வருகிறேன்', 'இதோ வரேன்', 'வந்துட்டே இருக்கேன்',
      'ಕೆಳಗೆ ಬರ್ತೀನಿ', 'ಕೆಳಗೆ ಬರುತ್ತೇನೆ', 'ಬರ್ತಾ ಇದ್ದೀನಿ', 'ಈಗ ಬರ್ತೀನಿ', 'ಬರುತ್ತಿದ್ದೇನೆ',
      'aa raha hoon', 'aa rahi hoon', 'neeche aa raha', 'neeche aa rahi', 'neeche aata hoon', 'आ रहा हूं', 'आ रही हूं', 'नीचे आ रहा', 'नीचे आ रही', 'नीचे आता हूं',
      'coming down', 'i am coming', "i'm coming", 'on my way down', 'be right there', 'coming now'],
    words: ['varen', 'வரேன்', 'வர்றேன்', 'ಬರ್ತೀನಿ', 'ಬರುತ್ತೇನೆ', 'coming'],
  },
  wait: {
    phrases: ['wait pannunga', 'wait panunga', 'konjam wait', 'காத்திருங்க', 'வெயிட் பண்ணுங்க', 'கொஞ்சம் வெயிட்', 'கொஞ்சம் இருங்க',
      'ಸ್ವಲ್ಪ ಕಾಯಿರಿ', 'ಸ್ವಲ್ಪ ವೇಟ್ ಮಾಡಿ', 'ವೇಟ್ ಮಾಡಿ', 'ruk jao', 'wait karo', 'wait kijiye', 'रुक जाओ', 'रुकिए', 'वेट करो', 'वेट कीजिए',
      'please wait', 'wait a minute', 'give me a minute', 'hold on', 'one minute'],
    words: ['wait', 'வெயிட்', 'ವೇಟ್', 'वेट', 'ruko', 'रुको', 'ಕಾಯಿರಿ'],
  },
  leave_security: {
    phrases: ['security kitta kudunga', 'செக்யூரிட்டி கிட்ட கொடுங்க', 'செக்யூரிட்டி கிட்ட குடுங்க', 'செக்யூரிட்டிகிட்ட கொடுங்க', 'வாட்ச்மேன் கிட்ட கொடுங்க',
      'ಸೆಕ್ಯೂರಿಟಿಗೆ ಕೊಡಿ', 'ಸೆಕ್ಯುರಿಟಿಗೆ ಕೊಡಿ', 'ವಾಚ್ಮನ್ಗೆ ಕೊಡಿ', 'security ko de do', 'guard ko de do', 'सिक्योरिटी को दे दो', 'सिक्योरिटी को दे दीजिए', 'गार्ड को दे दो',
      'leave it with security', 'give it to security', 'give it to the guard', 'leave with the guard', 'leave it with the guard', 'leave with security'],
  },
  leave_door: {
    phrases: ['door la vechidunga', 'vaasal la vechidunga', 'வாசல்ல வச்சிடுங்க', 'கதவு கிட்ட வச்சிடுங்க', 'வாசல்ல வைங்க', 'ಬಾಗಿಲ ಬಳಿ ಇಡಿ', 'ಬಾಗಿಲ ಹತ್ತಿರ ಇಡಿ', 'ಬಾಗಿಲಲ್ಲಿ ಇಡಿ',
      'darwaze pe rakh do', 'darwaze par rakh do', 'bahar rakh do', 'दरवाजे पे रख दो', 'दरवाजे पर रख दो', 'दरवाजे पर रख दीजिए', 'बाहर रख दो',
      'leave it at the door', 'leave at the door', 'keep it outside', 'leave it outside', 'drop it at the door'],
  },
  call_me: {
    phrases: ['call pannunga', 'call panunga', 'கால் பண்ணுங்க', 'போன் பண்ணுங்க', 'எனக்கு கால் பண்ணுங்க', 'ಕಾಲ್ ಮಾಡಿ', 'ಫೋನ್ ಮಾಡಿ', 'ನನಗೆ ಕಾಲ್ ಮಾಡಿ',
      'call karo', 'call kijiye', 'phone karo', 'mujhe call karo', 'कॉल करो', 'कॉल कीजिए', 'फोन करो', 'मुझे कॉल करो', 'call me', 'please call', 'give me a call'],
  },
  come_in: {
    phrases: ['ulla vaanga', 'உள்ள வாங்க', 'உள்ளே வாங்க', 'மேல வாங்க', 'செக்யூரிட்டி கிட்ட சொல்லிட்டேன்', 'ಒಳಗೆ ಬನ್ನಿ', 'ಮೇಲೆ ಬನ್ನಿ', 'ಸೆಕ್ಯೂರಿಟಿಗೆ ಹೇಳಿದ್ದೇನೆ',
      'andar aa jao', 'andar aaiye', 'upar aa jao', 'security ko bol diya', 'अंदर आ जाओ', 'अंदर आइए', 'ऊपर आ जाओ', 'सिक्योरिटी को बोल दिया', 'सिक्योरिटी को बता दिया',
      'come in', 'come inside', 'come up', 'come upstairs', 'i told security', 'security knows'],
  },
  thanks: {
    phrases: ['thank you', 'थैंक यू', 'தேங்க் யூ', 'ಥ್ಯಾಂಕ್ ಯೂ'],
    words: ['thanks', 'thank', 'thankyou', 'nandri', 'நன்றி', 'dhanyavaad', 'dhanyawad', 'धन्यवाद', 'shukriya', 'शुक्रिया', 'ಧನ್ಯವಾದ', 'ಧನ್ಯವಾದಗಳು', 'thx'],
  },
  paid: {
    phrases: ['pay pannitten', 'pay panniten', 'பே பண்ணிட்டேன்', 'பணம் அனுப்பிட்டேன்', 'பேமெண்ட் பண்ணிட்டேன்', 'ಪೇ ಮಾಡಿದೆ', 'ಪೇ ಮಾಡಿದ್ದೇನೆ', 'ಹಣ ಕಳಿಸಿದೆ',
      'pay kar diya', 'payment kar diya', 'paise bhej diye', 'पे कर दिया', 'पेमेंट कर दिया', 'पैसे भेज दिए', 'i have paid', "i've paid", 'payment done', 'paid it'],
    words: ['paid'],
  },
};

// Words that say which language a Latin-script sentence is in.
export const HI_HINTS = new Set(['hai', 'hoon', 'hu', 'ho', 'gaya', 'gayi', 'karo', 'bolo', 'nahi', 'aur', 'haan', 'ko', 'ki', 'ka', 'pe', 'mein', 'liya', 'diya', 'chahiye', 'kitna', 'abhi', 'bhai', 'raha']);
export const TA_HINTS = new Set(['vandhutten', 'varen', 'sollu', 'sollunga', 'pannunga', 'irukken', 'illa', 'sari', 'aama', 'enna', 'konjam', 'keela', 'vaanga', 'kitta', 'kudunga']);
