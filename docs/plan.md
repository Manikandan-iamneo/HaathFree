# HaathFree: implementation plan (module by module)

> **HaathFree**: a voice mode for delivery riders. The rider runs the whole delivery by speaking
> (Hindi, Tamil, English or a mix). Customers get the rider's updates in **their** language.
> Cash orders: the rider says the amount and a UPI QR appears.
> *"Haath handle pe, nazar road pe."* (Hands on the handle, eyes on the road.)

Theme: **Livelihoods and small business**.
Deadline: **30 Nov 2026, 11:59 pm**. One core flow must work end to end with `docker compose up` and **no API keys**.

---

## 1. The one core flow (what judges will test)

| # | Rider says (any of Hindi / Tamil / English) | What happens |
|---|---|---|
| 1 | *"Duty shuru"* / "Go online" | Rider goes online; a new order is **read aloud** (store, distance, payout) |
| 2 | *"Haan, accept"* / *"சரி"* | Order accepted; customer sees "Rider assigned" in their language |
| 3 | *"Restaurant pahunch gaya"* | Status → at pickup |
| 4 | *"Order le liya"* | Status → on the way; customer told "picked up" |
| 5 | *"Customer ko bolo 10 minute"* | Customer gets a message **in Tamil/Kannada/English/Hindi** (text + voice) |
| 6 | *"Gate pe hoon, gate band hai"* | Customer told the rider is at the gate and it's closed |
| 7 | Customer replies by voice or a tap in their language ("I'm coming down", "3rd floor") | Rider **hears it in their own language** |
| 8 | *"OTP 4 5 2 1"* | OTP checked; a prepaid order is delivered |
| 9 | *"450 cash"* (cash on delivery) | A **UPI QR for ₹450** appears; any UPI app opens with the amount filled in |
| 10 | *"Paisa mil gaya, delivered"* | Delivered; earnings updated and read out: "Aaj 6 order, ₹312" |

Every step also works by **typing or tapping an example** (for judges on Firefox or without a mic).

---

## 2. Architecture (keyless by design)

```
 Rider phone (browser)          Customer phone (browser)        Ops dashboard (browser)
 Web Speech STT + TTS           Web Speech STT + TTS            KPIs, live feed, alerts
 hands-free listen loop          quick replies in own language
        │  POST /api/rider/turn          │ POST /api/customer/reply         │
        ▼                                ▼                                  │
 ┌──────────────────────────── Node server (built-ins only) ─────────────────────────┐
 │ understand.js  → intent + slots (numbers, minutes, ₹, OTP, floor)                 │
 │ rider-policy.js → context-aware decision (order state, confirmations, undo)        │
 │ messages.js    → "translation by understanding": intent → template in the        │
 │                  listener's language (ta / kn / hi / en)                         │
 │ platform.js    → mock delivery platform (orders, states, OTP, COD, earnings)      │
 │ upi.js         → upi://pay link for the QR      store.js → JSON file              │
 └──────────────── SSE /api/events pushes every change to all three screens ─────────┘
 Optional with keys: Sarvam AI (better STT/TTS, free-text translation). Without keys → "key not set".
```

**Why keyless works here:** a rider's commands are a small, closed set. Understanding them with our own multilingual
lexicon is fast, free, offline-friendly and **predictable** (no hallucinated messages sent to customers).
Free-text messages fall back to Chrome's on-device Translator API (desktop) or Sarvam (with a key).

**Plug-in story for platforms:** the voice core is platform-agnostic. A real platform (Swiggy, Zepto, Rapido…) calls
`POST /api/rider/turn` with the transcript and order context and gets back structured actions
(`accept`, `status:picked_up`, `message:{intent,slots}`, `show_qr:{amount}`, …). `platform.js` is the adapter we swap.

---

## 3. Modules

Status: ☐ not started · ◐ in progress · ☑ done

| ID | Module | Files | Done when… | Status |
|---|---|---|---|---|
| **M0** | Project setup & brand | `package.json`, `Dockerfile`, `docker-compose.yml`, `.env.example`, `.gitignore`, `.dockerignore`, `LICENSE` | `npm start` serves a page; zero npm dependencies; Docker starts with no `.env` | ☑ |
| **M1** | Server core | `server/index.js` | Routes, static files, SSE event hub, JSON errors, path-traversal guard | ☑ |
| **M2** | Data store & demo seed | `server/store.js`, `server/seed.js` | Riders, stores, customers (Tamil, Kannada, English, Hindi speakers), order queue; reset endpoint | ☑ |
| **M3** | Delivery platform simulator | `server/platform.js` | Order states `offered → accepted → at_pickup → picked_up → at_drop → delivered`; OTP; COD; payout & earnings; events log; **adapter interface** documented | ☑ |
| **M4** | Speech understanding | `server/lexicon.js`, `server/numbers.js`, `server/understand.js` | Rider intents (25+) and customer intents (10+) in Hindi, Tamil, English, Kannada (customer), Latin + native scripts + Chrome's loanword spellings ("डिलीवर्ड", "அக்செப்ட்"); numbers: ₹ amounts ("chaar sau pachaas", "நானூற்று ஐம்பது", "four fifty"), minutes, floors, OTP digits; best-of-3 recogniser alternatives | ☑ |
| **M5** | Rider dialogue policy | `server/rider-policy.js` | Same words mean different things by state ("ho gaya" = picked up / delivered); confirmations only where risky; **undo** last action; repeat/help; guidance when a command doesn't fit the state | ☑ |
| **M6** | Language bridge | `server/messages.js` | Every rider→customer and customer→rider message as templates in **ta / kn / hi / en**; rider replies in rider's language; English gloss for judges; free-text passthrough (+ optional translation) | ☑ |
| **M7** | Voice cash collection (UPI QR) | `server/upi.js`, `public/vendor/qrcode.mjs` | Spoken amount → `upi://pay?...&am=450.00` → QR on rider screen; mismatch warning if the amount ≠ due; "paid" by voice or customer tap | ☑ |
| **M8** | Rider app | `public/index.html`, `public/rider.html`, `public/rider.js`, `public/voice.js`, `public/app.css` | Phone-first UI (design generated in Lovable): task card, big mic, **hands-free loop** (read-out → listen), context hint chips, QR overlay, earnings, "taps saved" counter, typing/example fallback, mic/permission/network errors handled | ☑ |
| **M9** | Customer app | `public/customer.html`, `public/customer.js` | Live status timeline; rider messages in the customer's language (+ original), auto-read aloud; quick replies; voice reply in ta/kn/hi/en; UPI pay button; side-by-side with rider on desktop | ☑ |
| **M10** | Ops dashboard (platform view) | `public/ops.html`, `public/ops.js` | KPIs (deliveries by voice, voice actions, taps saved, messages bridged by language pair), live feed, SOS/issue alerts with sound, riders table, reset demo | ☑ |
| **M11** | Safety & reliability | across M4–M9 | SOS by voice ("help", "accident", "bachao"), issue reports (puncture, customer not responding), noise → re-prompt then tip, undo, no-speech/Firefox fallback, never sends a customer message it didn't understand without saying so | ☑ |
| **M12** | Optional AI upgrade (keys) | `server/sarvam.js` | With `SARVAM_API_KEY`: Sarvam STT/TTS/translate; without: endpoints return 501 "key not set" and the app still works | ◐ translation only |
| **M13** | Tests | `test/*.test.js` | `npm test` covers numbers, rider + customer intents in all scripts, the full 10-step flow, templates for every language, UPI link | ☑ |
| **M14** | Packaging & README | `README.md`, Docker | Fresh clone + `docker compose up` + open `localhost:3000` works with no keys; README: problem, flow, run, "try saying", architecture, integration API, dependencies & fallbacks, privacy, credits | ☑ |
| **M15** | Pitch deck (PDF) | `docs/deck.html` → `docs/HaathFree-deck.pdf` | Problem & solution, users, market (gig workforce, orders/day), dependencies with cost/availability risks, go-to-market, competition, business model, founder story; ≤30 pages, text-first | ☑ |
| **M16** | Demo video script | `docs/video-script.md` | ≤3 min script + shot list (rider + customer side by side, ops dashboard, the founder's own delivery story) | ☑ |
| **M17** | Publish | GitHub repo, optional live link | Public repo (needs your GitHub login), optional deploy (needs your hosting account), submission form | ☐ |

---

## 4. Languages

| Who | Speaks (recognition) | Hears / reads (output) |
|---|---|---|
| Rider | Hindi (hi-IN), Tamil (ta-IN), English (en-IN), Hinglish | Same language as chosen |
| Customer | Tamil, Kannada, Hindi, English | Same language as chosen |

Demo story: **Ravi** (Hindi-speaking rider in Bengaluru) delivers to **Kavya** (Tamil) and **Suresh** (Kannada).
All people, stores and addresses are fictional; the mock platform uses no real brand.

---

## 5. Timeline

| When | Work |
|---|---|
| 28 Nov | ☑ M0–M16 done: server, three apps, tests passing, Docker verified, README, deck PDF, video script. ☑ UI: design generated in Lovable from a features-only brief and rebuilt in plain HTML/JS (Tailwind theme compiled to app.css); 25 tests |
| 29 Nov | M8–M11 apps + polish; real-mic testing on laptop and Android; Docker; README |
| 30 Nov (morning–evening) | Deck PDF, video recording, GitHub push, optional deploy, submit with hours to spare |
