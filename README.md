# HaathFree

**Voice mode for delivery riders.** *Haath handle pe, nazar road pe.* (Hands on the handle, eyes on the road.)

HaathFree lets a delivery rider run a whole delivery **by speaking** in Hindi, Tamil or English, while the customer gets every update **in their own language**: Tamil, Kannada, Hindi or English.

## Demo video

[![Watch the HaathFree demo](https://img.youtube.com/vi/7Hbo-BUrbr4/maxresdefault.jpg)](https://youtu.be/7Hbo-BUrbr4)

▶️ **https://youtu.be/7Hbo-BUrbr4** (2½ minutes)

🌐 **Live demo: https://haathfree.onrender.com** (open in Chrome or Edge and allow the microphone; on free hosting the first load can take about a minute). Rider app: [/rider](https://haathfree.onrender.com/rider) · Customer app: [/customer](https://haathfree.onrender.com/customer) · Ops dashboard: [/ops](https://haathfree.onrender.com/ops)

## Why

I'm a software engineer. Early in my career I delivered part-time for Instamart, Zomato and Swiggy, and I had an accident trying to tap "Accept" while riding.

- India has **over 1 crore gig workers**, heading to 2.35 crore by 2029–30 ([NITI Aayog via PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/aug/doc2025830624501.pdf)).
- Every order means **tapping and typing while riding**: accept, "picked up", chat with the customer, OTP, cash ([91 gig workers in road accidents in Hyderabad in 2025](https://www.deccanchronicle.com/southern-states/telangana/gig-workers-pay-with-life-for-quick-deliveries-1912102)).
- Many riders are migrants who **can't speak the customer's language**.
- Uber started rolling out voice in its US driver app in Sept 2026 ([Uber](https://www.uber.com/us/en/blog/voice-in-the-driver-app/)). **No Indian delivery platform has a rider voice mode yet.**

![Rider and customer screens side by side](docs/screenshot-stage.png)

## What the rider can do by voice

| Rider says | What happens |
|---|---|
| "Duty shuru" / "Go online" | Goes online; the next offer is **read aloud** |
| "Haan, le lo" / "Yes, accept it" | Order accepted; the customer is told who is coming, in their language |
| "Customer ko bolo 10 minute" | The customer reads "arriving in about 10 minutes" in Tamil, Kannada, Hindi or English |
| "Gate pe hoon, gate band hai" | Two actions from one sentence: arrived, and "the gate is closed" |
| *(customer taps a reply)* | The rider **hears** it in their own language |
| "OTP 4 5 2 1" | OTP checked, delivery done, earnings read back |
| "Chaar sau pachaas cash" | A **UPI QR for exactly ₹450** appears |
| "Accident ho gaya" | **SOS** sent to the ops dashboard |

Every reply is spoken back and the app listens again, so the rider never has to look at or touch the phone.

## How it works

- **Speech in the browser:** speech recognition and voices come from the browser (Web Speech API).
- **Understanding, not machine translation:** the server works out what the rider meant ("10 minutes", "gate closed") and sends the customer a known, correct sentence in their language, so no garbled messages reach customers.
- **Indian numbers and mixed speech:** *dhai sau* = 250, *four fifty* = 450, *char paanch do ek* = OTP 4521, Latin or native script.
- **Context-aware:** "ho gaya" means *picked up* at the store and *delivered* at the gate. Undo by voice; OTP and cash are checked before "delivered".
- **Three live screens:** rider app, customer app and an ops dashboard (deliveries by voice, taps saved, messages across languages, SOS), kept in sync with Server-Sent Events.
- **Keyless and light:** plain Node.js with zero npm dependencies; runs with `docker compose up` and needs no API keys.
- **Platform-ready:** one API call per utterance (`POST /api/rider/turn`) returns structured actions; `server/platform.js` is the adapter for a real delivery platform.

## Gemini Live mode

`/gemini` is the same rider app on **Gemini Live** (Vertex AI, native audio in and out), run as an agent on Google's **Agent Development Kit** (ADK). The rider talks naturally in Tamil, Hindi or English, Gemini acts through the app's own actions (accept, picked up, OTP, cash, customer messages, SOS), and answers aloud in the rider's language. The rider can interrupt it mid-sentence. The customer and ops screens work unchanged. The rules mode at `/rider` stays as the keyless fallback.

Every Gemini action still goes through the delivery state machine, so a wrong OTP or a wrong cash amount is refused, not just claimed. See [docs/GEMINI.md](docs/GEMINI.md) for the design, setup, Cloud Run deployment and the windy-road latency benchmark.

## Project layout

```
server/  understanding (understand.js, numbers.js, lexicon.js), dialogue (rider-policy.js),
         messages in 4 languages (messages.js), mock delivery platform (platform.js), UPI QR (upi.js),
         Gemini Live tools and session (gemini.js, live.js, ws.js, adk.js)
agent/   the rider agent on ADK (server.py, Python), started by the Node server
public/  demo page, rider app (rules and Gemini Live), customer app, ops dashboard
scripts/ Gemini Live end-to-end check, windy-road benchmark, Cloud Run deploy
test/    understanding, messages, Gemini tools and a full delivery end to end
docs/    pitch deck (HaathFree-deck.pdf) and screenshots
```

All riders, customers, stores and addresses are fictional; "DemoEats" is not a real platform.

## Credits

Icons: [Lucide](https://lucide.dev) (ISC). QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT). Fonts: Bricolage Grotesque and Noto (SIL Open Font License).

MIT licence.
