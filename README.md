# HaathFree: a voice mode for delivery riders

**Haath handle pe, nazar road pe.** *(Hands on the handle, eyes on the road.)*

HaathFree lets a delivery rider run a whole delivery **by speaking** in Hindi, Tamil, English or a mix:
accept the order, update the status, message the customer, check the OTP and collect cash.
The customer gets every update **in their own language**: Tamil, Kannada, Hindi or English.

![Rider (Hindi) and customer (Tamil) side by side](docs/screenshot-stage.png)

## The problem
- India has **over 1 crore gig workers (2024–25), heading to 2.35 crore by 2029–30** ([NITI Aayog via PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/aug/doc2025830624501.pdf)). Swiggy alone averages **6.49 lakh active delivery partners a month** ([Swiggy FY26](https://www.swiggy.com/corporate/press-release/swiggys-food-delivery-gov-grew-22-6-yoy-with-inr-1000-cr-in-adjusted-ebitda-overall-revenue-surges-45-to-inr-6383-cr-losses-narrow-by-inr-281-cr-yoy/)).
- Every order means **taps and typing while riding**: accept, "reached store", "picked up", chat with the customer, OTP, cash. Riders even install unofficial "auto-accept" apps to avoid tapping. Speed pressure makes it dangerous ([Al Jazeera on 10-minute delivery](https://www.aljazeera.com/features/2026/1/28/india-curbs-grocery-under-10-minutes-but-riders-must-still-fatally-race); [91 gig workers in road accidents in Hyderabad in 2025](https://www.deccanchronicle.com/southern-states/telangana/gig-workers-pay-with-life-for-quick-deliveries-1912102)).
- **Language gap:** many riders are migrants who can't talk to local customers, which has led to viral language fights ([Bengaluru, 2024](https://www.deccanherald.com/india/karnataka/bengaluru/karnataka-or-pakistan-bengaluru-womans-post-on-swiggy-delivery-partner-not-knowing-kannada-goes-viral-3191039)).
- The world is moving: **Uber started rolling out voice in its driver app in the US (Sept 2026)** ([Uber](https://www.uber.com/us/en/blog/voice-in-the-driver-app/)) and Grab is testing live call translation ([Grab](https://www.grab.com/inside-grab/stories/live-voice-translations-solving-language-barriers-with-seamless-calls/)). **No Indian delivery platform has a rider voice mode yet.**

## The core flow (try it)
| # | Rider says (Hindi, Tamil or English) | What happens |
|---|---|---|
| 1 | *"Duty shuru"* / *"டூட்டி ஸ்டார்ட்"* / "Go online" | Online. A new order is **read aloud**: store, distance, earning |
| 2 | *"Haan, le lo"* / *"சரி எடுக்கிறேன்"* / "Accept" | Accepted. The customer sees "Ravi is your delivery partner" in Tamil |
| 3 | *"Restaurant pahunch gaya"* | At the store |
| 4 | *"Order le liya"* | Picked up. The customer is told, in their language |
| 5 | *"Customer ko bolo 10 minute"* | The customer reads **"ரவி சுமார் 10 நிமிடத்தில் வந்துவிடுவார்"** |
| 6 | *"Gate pe hoon, gate band hai"* | Two things from one sentence: arrived **and** "the gate is closed, please tell security" |
| 7 | Customer taps or says *"கீழ வரேன்"* | The rider **hears** "ग्राहक नीचे आ रहे हैं" ("The customer is coming down") |
| 8 | *"OTP 4 5 2 1"* | OTP checked; for a prepaid order that completes the delivery, as in the platforms' own apps |
| 9 | *"Chaar sau pachaas cash"* (cash order) | A **UPI QR for ₹450** appears; any UPI app opens with the amount filled in |
| 10 | *"Paisa mil gaya, delivered"* | Delivered. Earnings read out: *"Aaj 7 order, ₹354"* |

Every reply is spoken back, and the app listens again: **hands-free**. Tap the mic (or press Space) once to start; tap again to stop talking or to interrupt.

## Run it (no keys needed)
```bash
docker compose up --build
```
Open **http://localhost:3000** in **Chrome or Edge** and allow the microphone.
- `/`: demo page with the **rider and customer phones side by side**, plus the latest message as it crosses languages
- `/rider`: the rider app on its own (open it on a phone)
- `/customer`: customer app (open it on a second phone for a real two-person demo)
- `/ops`: platform ops dashboard (deliveries by voice, taps saved, messages bridged, SOS alerts)

Without Docker: `npm start` (Node 20+, **no `npm install`**, zero dependencies). Tests: `npm test`.

No mic or using Firefox? Tap the **"Try saying"** chips or type: every step works without voice too.

## Try saying
| Step | Hindi | Tamil | English |
|---|---|---|---|
| Start | ड्यूटी शुरू | டூட்டி ஸ்டார்ட் | Go online |
| Accept | हां, ले लो | சரி எடுக்கிறேன் | Yes, accept |
| At store | रेस्टोरेंट पहुंच गया | கடைக்கு வந்துட்டேன் | Reached the store |
| Picked up | ऑर्डर ले लिया | எடுத்துட்டேன் | Picked up |
| Message | कस्टमर को बोलो 10 मिनट | கஸ்டமர் கிட்ட சொல்லு பத்து நிமிஷத்துல வரேன் | Tell the customer 10 minutes |
| At gate | गेट पे हूं, गेट बंद है | கேட்ல இருக்கேன், கேட் மூடியிருக்கு | I'm at the gate, the gate is closed |
| OTP | ओटीपी 4 5 2 1 | ஓடிபி நாலு அஞ்சு ரெண்டு ஒண்ணு | OTP four five two one |
| Cash | चार सौ पचास कैश | நானூற்று ஐம்பது ரூபாய் கேஷ் | Cash four fifty |
| Done | पैसा मिल गया, डिलीवर हो गया | பணம் வந்துடுச்சு, டெலிவர் பண்ணிட்டேன் | Payment received, delivered |
| Anytime | आज कितना कमाया · वापस लो · एक्सीडेंट हो गया | இன்னைக்கு எவ்வளவு சம்பாதிச்சேன் | My earnings · Undo · Help |

## How it works
```
Rider phone (browser)            Customer phone (browser)         Ops dashboard
speech in/out, hands-free loop   updates in own language, replies  KPIs, live feed, SOS
        │ POST /api/rider/turn            │ POST /api/customer/reply          │
        ▼                                 ▼                                   │
┌─────────────────────── Node server (built-ins only, no keys) ──────────────────────┐
│ understand.js   words → intents + slots (₹, minutes, OTP, floor) in 4 languages     │
│ rider-policy.js same words mean different things by order state; confirm; undo      │
│ messages.js     "translation by understanding": intent → sentence in the listener's │
│                 language (Tamil, Kannada, Hindi, English)                           │
│ platform.js     mock delivery platform: orders, OTP, cash, earnings, alerts         │
│ upi.js          standard upi://pay link for the QR                                  │
└──────────────── Server-Sent Events keep all three screens live ─────────────────────┘
```
- **Understanding Indian speech, keyless:** phrases in Latin and native scripts, including the way Chrome writes English loanwords ("डिलीवर्ड", "அக்செப்ட்"). Numbers the way people say them: *dhai sau* = 250, *saade teen sau* = 350, *நானூற்று ஐம்பது* = 450, *four fifty* = 450, *teesri manzil* = 3rd floor, *char paanch do ek* = OTP 4521. Up to 3 recogniser guesses are scored; the best one wins.
- **Translation by understanding:** we don't machine-translate a rider's words. We understand the intent ("10 minutes", "gate closed") and send a **known, correct sentence** in the customer's language. No garbled or invented messages reach customers. Unrecognised free text is passed on as said, marked as original, with on-device translation (Chrome) or Sarvam (with a key).
- **Context-aware:** "ho gaya" means *picked up* at the store and *delivered* at the gate. One sentence can carry two actions.
- **Safe by design:** read-back of what was sent ("Told the customer in Tamil: you've arrived and the gate is closed"). OTP and cash are checked before "delivered". **Undo** by voice. "Accident" / "bachao" sends an **SOS** straight to ops; a bare "help" asks first.
- **Taps saved:** each spoken action counts the taps or keystrokes it replaced (an estimate per action, e.g. typing a chat message ≈ 22).

## Plug into a delivery platform
The voice core is platform-agnostic. A platform calls one endpoint per utterance and gets structured actions back; `server/platform.js` is the adapter to swap for the platform's own APIs.
```http
POST /api/rider/turn
{ "text": "gate pe hoon, gate band hai", "alternatives": ["…"], "lang": "hi" }

→ { "intents": ["arrived", "gate_closed"],
    "reply": { "lang": "hi", "text": "ग्राहक को तमिल में बता दिया: आप पहुंच गए और गेट बंद है।", "en": "Told the customer in Tamil: you've arrived and the gate is closed." },
    "effects": [], "state": "at_drop" }
```

## What it depends on (and what if that stops)
| Dependency | Cost | If it changes or fails |
|---|---|---|
| Browser speech recognition (Web Speech API in Chrome/Edge) | Free | Needs internet. Fallbacks: typing and tap chips. Upgrade path: Sarvam / Bhashini speech-to-text, or on-device AI4Bharat IndicConformer behind the same turn API |
| Browser voices (speechSynthesis) | Free | Desktop Chrome lacks Tamil/Kannada voices, so the English gloss is read; Android has them. Optional Sarvam TTS |
| Our parser, message templates and dialogue rules | Free (our code) | Runs on the server with no third party and no key |
| Chrome on-device Translator API (free text only) | Free | Desktop only; optional `SARVAM_API_KEY` for translation |
| UPI deep links (`upi://pay`) | Free, open standard | Real payment confirmation comes from the platform's payment gateway |
| Google Fonts (Noto) | Free | Falls back to system fonts |

Optional settings are listed in `.env.example`: `SARVAM_API_KEY` (free-text translation) and `UPI_VPA` (your UPI ID for the cash QR). **Without `UPI_VPA` the QR uses a demo ID that cannot receive money**, so nobody pays a stranger by mistake.

## Privacy
All riders, customers, stores and addresses are fictional, and "DemoEats" is not a real platform. No phone numbers are stored. Data stays in a local JSON file (`data/db.json`, a Docker volume). The OTP is shown on the customer's screen; the rider screen receives it only as a demo hint for the "Try saying" chip.

## Project layout
```
server/  index.js (HTTP + live events) · understand.js · numbers.js · lexicon.js · text.js
         rider-policy.js · messages.js · platform.js · store.js · seed.js · upi.js · sarvam.js
public/  index.html (demo page) · rider.html + rider.js (rider app) · customer.html + customer.js · ops.html + ops.js
         voice.js (browser speech) · app.css (compiled design) · icons.js · vendor/qrcode.mjs
test/    understand · flow (whole delivery end to end) · messages
docs/    HaathFree-deck.pdf (pitch deck) + deck.html · plan.md · video-script.md · screenshots · design/ (UI theme source)
```

## Credits
UI design: generated with [Lovable](https://lovable.dev) from a features-only brief, then rebuilt here in plain HTML and JavaScript. Its Tailwind v4 theme is compiled once into `public/app.css` (source: `docs/design/app.input.css`), so there is still no build step. Icons: [Lucide](https://lucide.dev) (ISC). QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT, see `public/vendor/qrcode-LICENSE.txt`). Fonts: Bricolage Grotesque and Noto (SIL Open Font License).

MIT licence.
