# HaathFree: demo video script (under 3 minutes)

Upload to YouTube as **Unlisted** (or Public), maximum 3:00. Vimeo and Google Drive links are rejected.

## Before you record
1. `docker compose up --build`, then open **http://localhost:3000** in **desktop Chrome** with the window at about 1360 × 960, so both phones show side by side.
2. Open **http://localhost:3000/ops** in a second tab and click **Reset demo**.
3. Choose **हिंदी** on the rider phone. Allow the microphone when Chrome asks.
4. Optional, for the QR shot: start with your own UPI ID so a real phone scan opens your UPI app with ₹450 filled in. **Don't complete the payment.**
   `UPI_VPA=yourname@okaxis docker compose up --build`
5. Record the screen with sound (QuickTime: File → New Screen Recording → Options → your mic). Speak clearly, about 20–30 cm from the laptop mic. Practise the lines once.

## Shot list

| Time | On screen | You say (voice-over or live) |
|---|---|---|
| 0:00–0:15 | You on camera, or a photo of a delivery bike | "I'm a software engineer, and I've also delivered orders part-time. At every gate I had to stop, unlock my phone and type in English to a customer who spoke another language." |
| 0:15–0:30 | Title card: *HaathFree: voice mode for delivery riders. Haath handle pe, nazar road pe.* Three lines of text: "1 crore+ gig workers", "Every order = taps while riding", "Uber launched rider voice in the US. India has none." | "India has over a crore gig workers. Every order means taps and typing while riding. HaathFree lets riders run the whole delivery by voice." |
| 0:30–0:50 | Rider phone: tap the mic (or press Space) and say **"Duty shuru"**. The order is read aloud. Say **"Haan, le lo"** | (Let the app speak. Point at the customer phone:) "The customer is told in Tamil who's coming." |
| 0:50–1:10 | **"Restaurant pahunch gaya"** → **"Order le liya"** → **"Customer ko bolo 10 minute"**. Zoom in on the Tamil message on the customer phone | "I speak Hindi. Kavya reads Tamil. No typing, no broken English." |
| 1:10–1:35 | **"Gate pe hoon, gate band hai"**. Customer phone: tap **"கீழே வருகிறேன்"**. The rider phone speaks Hindi | "One sentence, two actions: I've arrived, and the gate is closed. Her reply comes to me in Hindi." |
| 1:35–1:50 | **"OTP 4 5 2 1"**. "Delivered, +₹48 earned" appears and earnings are read out. The middle panel has shown each message crossing from Hindi to Tamil | "OTP checked, delivered, and my earnings read back, all hands-free." |
| 1:50–2:15 | Next order (Kannada, cash): **"Haan"**, **"Order le liya"**, **"Pahunch gaya"**, **"Chaar sau pachaas cash"**. The QR appears; scan it with your phone if you set UPI_VPA. Then **"Paisa mil gaya, delivered"** | "Cash orders: I say the amount and a UPI QR appears with exactly ₹450. Suresh reads everything in Kannada." |
| 2:15–2:30 | Say **"Accident ho gaya"**. Switch to the ops tab: the red SOS alert, then the KPIs and the language-bridge counts | "Safety first: one phrase sends an SOS. Platforms see deliveries by voice, taps saved and every Hindi-to-Tamil message." |
| 2:30–2:50 | README / deck: "One API call per utterance". Mention "₹20 per rider per month" | "HaathFree plugs into any rider app with one API. At ₹20 per rider a month, Swiggy's riders alone are worth about ₹15 crore a year." |
| 2:50–3:00 | Title card again | "No API keys, runs with docker compose up. HaathFree: haath handle pe, nazar road pe." |

## If something goes wrong while recording
- **A phrase isn't understood:** say it again shorter, or tap the matching suggestion under "बोलकर देखें". It sends the same text.
- **No Tamil or Kannada voice on desktop:** expected. The customer phone shows the text; Android Chrome has those voices.
- **Start over:** Ops tab → Reset demo, then reload the rider page.
