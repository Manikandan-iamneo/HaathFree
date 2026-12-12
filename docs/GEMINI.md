# Gemini Live mode

`/gemini` is the HaathFree rider app on **Gemini Live**, the native-audio model on Vertex AI, run as an agent on Google's **Agent Development Kit (ADK)**. The rider taps once and talks naturally in Tamil, Hindi or English, or a mix. Gemini hears the speech directly (no separate speech-to-text step), acts through the app's own actions, and answers aloud in the rider's language. The rider can interrupt it mid-sentence. The customer screen (`/customer`) and the ops dashboard (`/ops`) are unchanged and update live.

The rules mode at `/rider` stays as it is: it needs no keys and no cloud, and it is the fallback when there is no network.

## How it works

```
phone microphone
  → AudioWorklet (public/pcm-capture.js): 16 kHz 16-bit PCM, 200 Hz wind filter, 50 ms chunks
  → WebSocket /api/gemini/live (server/ws.js, no dependencies)
  → server/live.js: one voice session per rider
  → ADK agent (agent/server.py, on 127.0.0.1 in the same container)
       Agent + Runner.run_live + LiveRequestQueue, RunConfig: audio out, transcripts, voice detection
  → Gemini Live on Vertex AI, model gemini-3.8-live
       ← 24 kHz speech, transcripts, "interrupted", tool calls
  tool calls → ADK tool → back over the same connection → server/gemini.js runTool()
             → the same delivery state machine as the rules mode
             → customer and ops screens (Server-Sent Events)
  new orders and customer messages → told to the agent as [platform] / [customer] turns
```

**Two engines, one design.** `GEMINI_ENGINE=adk` (the default in the container image) runs the conversation as an ADK agent. The Node server starts it (`server/adk.js`), and it listens on 127.0.0.1 only. `GEMINI_ENGINE=direct` (the default for `npm start`) has the Node server talk to the Gemini Live API itself. Both use the same session setup, instructions and 17 tool declarations from `server/gemini.js`. The ADK agent builds its `Agent` and `RunConfig` from that setup, and each ADK tool hands the call back to Node, so there is one source of truth. Both speak the same messages to the phone, so the phone doesn't know which engine runs. If the ADK agent is not running, or fails to start a session, that session uses the direct engine, so a voice session never fails because of ADK.

**The server holds the Gemini session, not the browser.** This is why:

- **No key in the browser and no API key at all.** On Cloud Run the server uses its service account's token (role `aiplatform.user` only); on a laptop it uses the signed-in `gcloud` account.
- **Every action is checked.** Gemini calls tools such as `accept_order`, `verify_otp`, `confirm_cash_collected`, `notify_customer` and `message_customer`. Each runs through `rider-policy.js`, the same code the rules mode uses. A wrong OTP is refused. A cash amount that doesn't match what is due is refused with the reason. The amount is read from the rider's own words (Gemini's transcript of them), because a model that knows ₹450 is due can turn a spoken "400" into 450. A message for the customer is refused unless it is written in the customer's language. Tools are declared `BLOCKING`, and the instructions say never to claim an action that did not return `ok: true`, so the rider never hears "done" for something that failed.
- **App events reach the conversation.** When the platform offers an order or the customer sends a message, the server tells Gemini at once and Gemini speaks it to the rider. Gemini is told never to act on these notes by itself: only the rider's own words start an action.

**Languages.** Standard updates such as "10 minutes away", "gate closed" or "please come down" use the app's fixed, correct sentences in the customer's language (`notify_customer`). Anything else, such as "I am in a blue shirt", is translated by Gemini (`message_customer`), and the customer screen shows the translation.

**Interrupting (barge-in).** Gemini's own voice detection hears the rider start talking and sends `interrupted`, and the phone stops playing at once. Start-of-speech sensitivity is set to low so that wind doesn't count as talking. If Gemini had already finished generating the answer, no `interrupted` comes. In that case the phone stops as soon as Gemini's transcript shows real words over the answer, so wind alone never cuts an answer off. Echo cancellation and noise suppression are on in the browser, and earphones work best.

**Safety.** Gemini asks before sending an SOS when the rider mentions an accident, and sends it at once on "help", "SOS" or "bachao". OTP digits and amounts are never guessed: if the audio is unclear, Gemini asks the rider to repeat.

## Run it locally

Needs Node 22 and the Google Cloud CLI, signed in to an account with Vertex AI access on a project with billing.

```sh
gcloud auth login
GOOGLE_CLOUD_PROJECT=<project-id> npm start
# open http://localhost:3000/gemini (rider), /customer and /ops in other tabs or devices
```

With the ADK agent (Python 3.10–3.13):

```sh
uv venv --python 3.13 agent/.venv && uv pip install --python agent/.venv/bin/python -r agent/requirements.txt
GOOGLE_CLOUD_PROJECT=<project-id> GEMINI_ENGINE=adk ADK_PYTHON=agent/.venv/bin/python npm start
```

| Variable | Default | |
|---|---|---|
| `GOOGLE_CLOUD_PROJECT` | (none: Gemini mode is off) | Project for Vertex AI |
| `GEMINI_LOCATION` | `asia-south1` | Vertex AI region |
| `GEMINI_LIVE_MODEL` | `gemini-3.8-live` | `gemini-live-2.5-flash-native-audio` also works (us-central1) |
| `GEMINI_ENGINE` | `direct` (`adk` in the container image) | `adk`: the ADK agent runs the conversation |
| `ADK_PYTHON` | `python3` | Python with `agent/requirements.txt` installed |
| `ADK_PORT` | `8765` | Local port of the ADK agent (127.0.0.1 only) |

The page also has a text box to type what the rider says, for a noisy room.

## Deploy to Cloud Run

```sh
scripts/deploy-cloudrun.sh <project-id> [region]
```

The script enables the APIs and creates a service account that may only call Vertex AI. It then builds from the `Dockerfile` (Python with ADK, plus Node) and deploys one instance at most, with the ADK engine (`ENGINE=direct scripts/deploy-cloudrun.sh …` deploys without it): the demo keeps its state in memory, and all three screens must reach the same instance. The request timeout is 60 minutes for the live connections. With minimum instances at 0, the service costs nothing while idle, and a restart resets the demo.

## Checks

- `cd agent && .venv/bin/python -m unittest test_server.py`: no network. Covers the ADK agent built from the app's setup and the transcript handling.
- `npm test`: no network. Covers the Gemini tools driving a whole delivery, cash and OTP refusals, the session setup, the latency statistics and the WebSocket server.
- `node scripts/gemini-smoke.mjs http://localhost:3000 ta`: a whole Tamil delivery through real Gemini Live, using the same socket the phone uses. It prints every tool call, what Gemini said and how fast its voice started.
- `node scripts/gemini-bench.mjs http://localhost:3000 ta 4 [nofilter]`: the windy-road benchmark below.

## Windy-road barge-in benchmark

**Method** (`scripts/gemini-bench.mjs`): the script streams a microphone to the voice socket in real time, in 50 ms chunks of 16 kHz audio, exactly as the phone does.
- **Noise:** road noise plays all the time. It is brown noise with slow wind gusts, set by its signal-to-noise ratio (SNR) against the voice.
- **Rider speech:** recorded Tamil questions are mixed in, spoken by macOS's Tamil voice (Vani): "இன்னைக்கு எவ்வளவு சம்பாதிச்சேன்?" ("how much did I earn today?").
- **The interruption:** 0.7 seconds into Gemini's spoken answer, the "rider" talks over it: "ஒரு நிமிஷம், நிறுத்து" ("one minute, stop").
- **What is measured:**
  - Reply: the rider stops talking → Gemini's voice starts. This includes the 0.5 s of silence Gemini waits for to know the rider has finished.
  - Barge-in: the rider starts talking over the answer → Gemini stops (`interrupted`).
  - False cut-offs: answers cut off by noise alone.
  - Phantom replies: Gemini speaking during 8 s of noise with nobody talking.

**Results, direct engine**, measured 12 Dec 2026: `gemini-3.8-live`, Vertex AI asia-south1, over home broadband, 4 questions per level, all times are medians.

| Road noise | Understood, wind filter on | Understood, filter off | Reply | Barge-in | False cut-offs | Phantom replies |
|---|---|---|---|---|---|---|
| None | 4/4 | 4/4 | 1.04 s | 0.30 s | n/a | n/a |
| Wind, 10 dB SNR | 4/4 | 3/4 | 1.04 s | 0.30 s | 0 of 2 | none |
| Gale, 5 dB SNR | **4/4** | 2/4 | 1.01 s | 0.35 s | 0 of 2 | none |
| Storm, 0 dB SNR | 2/4 | 2/4 | 1.01 s | 0.35 s | 0 of 2 | none |

Reply, barge-in and false cut-off figures are with the wind filter on.

**Results, ADK engine**: the same benchmark, the same evening, through the ADK agent, with the wind filter on.

| Road noise | Understood | Reply | Barge-in | False cut-offs | Phantom replies |
|---|---|---|---|---|---|
| None | 4/4 | 0.96 s | 0.26 s | n/a | n/a |
| Wind, 10 dB SNR | 4/4 | 1.00 s | 0.31 s | 0 of 2 | none |
| Gale, 5 dB SNR | 4/4 | 1.04 s | 0.31 s | 0 of 2 | none |
| Storm, 0 dB SNR | 3/4 | 0.99 s | 0.41 s | 0 of 2 | none |

Running the conversation as an ADK agent adds no measurable delay: the agent sits next to the server, and the differences are within run-to-run variation. That includes storm 3/4 against 2/4, which is small-sample noise, not an ADK effect.

What it shows:
- **Barge-in held up at every noise level.** Every interruption that was spoken over an answer stopped it, in about 0.3 s (0.35 s in heavy wind). Wind alone never cut an answer off, and Gemini never answered noise.
- **The 200 Hz wind filter earns its place.** At 5 dB SNR it took understanding from 2/4 to 4/4. When Gemini did hear the rider, it heard the words exactly.
- **At 0 dB SNR (wind as loud as the voice), half the questions were not heard at all.** Gemini stayed silent and did not guess. Nothing wrong was done, and the rider simply repeats.

Caveats: the sample is small (4 rounds per level), and the voice is synthetic. The wind is synthetic too, mixed in digitally without the phone's own noise suppression, so a real phone with noise suppression and a headset microphone should do better. There is no speaker echo in this setup.

Next steps:
- Repeat the benchmark with recorded riders on real roads.
- Try a shorter end-of-speech wait to bring replies under a second.

## Limits

- Voice sessions end after 15 minutes; tap the mic to start a new one. At most 2 at a time per server.
- One shared demo rider: every screen shows the same delivery.
