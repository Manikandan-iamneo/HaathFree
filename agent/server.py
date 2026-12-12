"""HaathFree rider agent on Google's Agent Development Kit (ADK).

A small WebSocket service on 127.0.0.1, started by the Node server
(server/adk.js). For each rider voice session the Node server opens one
connection and speaks the Gemini Live message format to it (setup,
realtimeInput, clientContent, toolResponse). This service runs the
conversation as an ADK agent:

- an ADK ``Agent`` with the rider instructions and the app's tools, on
  Gemini Live (native audio) through Vertex AI,
- ``Runner.run_live`` with a ``LiveRequestQueue`` for the microphone audio
  and the app's notes (new orders, customer messages),
- tools whose work is done by the Node server: a tool call is sent back over
  the same connection as ``toolCall`` and the agent waits for its
  ``toolResponse``, so every action still goes through the delivery state
  machine.

ADK events go back to Node in the Gemini Live format (setupComplete,
serverContent with audio and transcripts, interrupted, turnComplete,
toolCall), so the browser does not know or care which engine runs.
"""

import asyncio
import base64
import contextlib
import json
import logging
import os
import re
import uuid
from typing import Any

from google.adk.agents import Agent, LiveRequestQueue
from google.adk.agents.run_config import RunConfig, StreamingMode
from google.adk.models import Gemini
from google.adk.runners import InMemoryRunner
from google.adk.tools import BaseTool
from google.genai import types
from google.oauth2.credentials import Credentials
from pydantic import Field
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

PORT = int(os.environ.get("ADK_PORT", "8765"))
TOOL_TIMEOUT_S = 20
log = logging.getLogger("haathfree.adk")


class LiveGemini(Gemini):
  """Gemini that reports when the live connection is up (Gemini's setupComplete)."""

  on_connected: Any = Field(default=None, exclude=True)

  @contextlib.asynccontextmanager
  async def connect(self, llm_request):
    async with super().connect(llm_request) as connection:
      if self.on_connected:
        self.on_connected()
      yield connection


class AppTool(BaseTool):
  """A tool declared by the Node app and carried out by it."""

  def __init__(self, declaration: dict, session: "Session"):
    super().__init__(name=declaration["name"], description=declaration.get("description", ""))
    self.declaration = types.FunctionDeclaration.model_validate(declaration)
    self.session = session

  def _get_declaration(self):
    return self.declaration

  async def run_async(self, *, args: dict[str, Any], tool_context) -> Any:
    return await self.session.call_app(self.name, dict(args or {}))


class Session:
  """One rider voice session: Node connection ⇄ ADK live run."""

  def __init__(self, ws, token: str):
    self.ws = ws
    self.token = token
    self.queue = LiveRequestQueue()
    self.pending: dict[str, asyncio.Future] = {}
    self.sent = {"in": "", "out": ""}

  async def send(self, message: dict) -> None:
    with contextlib.suppress(ConnectionClosed):
      await self.ws.send(json.dumps(message, ensure_ascii=False))

  async def call_app(self, name: str, args: dict) -> Any:
    call_id = uuid.uuid4().hex[:12]
    future = asyncio.get_running_loop().create_future()
    self.pending[call_id] = future
    await self.send({"toolCall": {"functionCalls": [{"id": call_id, "name": name, "args": args}]}})
    try:
      return await asyncio.wait_for(future, TOOL_TIMEOUT_S)
    except asyncio.TimeoutError:
      return {"ok": False, "result": "The app did not answer in time. Nothing was done."}
    finally:
      self.pending.pop(call_id, None)

  def build(self, setup: dict):
    """The ADK agent and run settings from a Gemini Live setup message."""
    m = re.match(r"projects/([^/]+)/locations/([^/]+)/publishers/google/models/(.+)", setup["model"])
    if not m:
      raise ValueError("setup.model must be a Vertex AI model path")
    project, location, model_name = m.groups()
    model = LiveGemini(
        model=model_name,
        client_kwargs={
            "vertexai": True,
            "project": project,
            "location": location,
            "credentials": Credentials(token=self.token),
        },
    )
    model.on_connected = lambda: asyncio.ensure_future(self.send({"setupComplete": {}}))
    text = "".join(p.get("text", "") for p in setup.get("systemInstruction", {}).get("parts", []))
    declarations = [d for t in setup.get("tools", []) for d in t.get("functionDeclarations", [])]
    agent = Agent(
        name="haathfree_rider",
        description="Voice co-pilot for a delivery rider.",
        model=model,
        # A callable keeps ADK from reading {braces} in the state JSON as template variables.
        instruction=lambda _ctx: text,
        tools=[AppTool(d, self) for d in declarations],
    )
    gen = setup.get("generationConfig", {})
    language = (gen.get("speechConfig") or {}).get("languageCode")
    run_config = RunConfig(
        streaming_mode=StreamingMode.BIDI,
        response_modalities=gen.get("responseModalities", ["AUDIO"]),
        speech_config=types.SpeechConfig(language_code=language) if language else None,
        input_audio_transcription=types.AudioTranscriptionConfig(),
        output_audio_transcription=types.AudioTranscriptionConfig(),
        realtime_input_config=types.RealtimeInputConfig.model_validate(setup["realtimeInputConfig"])
        if setup.get("realtimeInputConfig")
        else None,
        context_window_compression=types.ContextWindowCompressionConfig(sliding_window=types.SlidingWindow()),
    )
    return agent, run_config

  def transcript(self, kind: str, t) -> str:
    """Transcripts come as pieces, then once more in full: pass on each new piece once."""
    text = t.text or ""
    if not t.finished:
      self.sent[kind] += text
      return text
    done = self.sent[kind]
    self.sent[kind] = ""
    return text[len(done):] if text.startswith(done) else ("" if done else text)

  async def events_to_node(self, agent, run_config) -> None:
    runner = InMemoryRunner(agent=agent, app_name="haathfree")
    session = await runner.session_service.create_session(app_name="haathfree", user_id="rider")
    async for ev in runner.run_live(
        user_id="rider", session_id=session.id, live_request_queue=self.queue, run_config=run_config
    ):
      if ev.error_code:
        raise RuntimeError(f"{ev.error_code}: {ev.error_message}")
      sc: dict[str, Any] = {}
      parts = []
      for p in (ev.content.parts if ev.content and ev.content.parts else []):
        if p.inline_data and p.inline_data.data and (p.inline_data.mime_type or "").startswith("audio/"):
          parts.append({"inlineData": {"data": base64.b64encode(p.inline_data.data).decode(), "mimeType": p.inline_data.mime_type}})
      if parts:
        sc["modelTurn"] = {"parts": parts}
      if ev.input_transcription:
        piece = self.transcript("in", ev.input_transcription)
        if piece:
          sc["inputTranscription"] = {"text": piece}
      if ev.output_transcription:
        piece = self.transcript("out", ev.output_transcription)
        if piece:
          sc["outputTranscription"] = {"text": piece}
      if ev.interrupted:
        sc["interrupted"] = True
      if ev.turn_complete:
        sc["turnComplete"] = True
      if sc:
        await self.send({"serverContent": sc})
      if ev.go_away:
        await self.send({"goAway": {}})

  async def node_to_agent(self) -> None:
    async for raw in self.ws:
      try:
        m = json.loads(raw)
      except ValueError:
        continue
      ri = m.get("realtimeInput") or {}
      if ri.get("audio", {}).get("data"):
        a = ri["audio"]
        self.queue.send_realtime(types.Blob(data=base64.b64decode(a["data"]), mime_type=a.get("mimeType", "audio/pcm;rate=16000")))
      elif ri.get("audioStreamEnd"):
        self.queue.send_audio_stream_end()
      elif m.get("clientContent"):
        for turn in m["clientContent"].get("turns", []):
          parts = [types.Part(text=p["text"]) for p in turn.get("parts", []) if p.get("text")]
          if parts:
            self.queue.send_content(types.Content(role=turn.get("role", "user"), parts=parts))
      elif m.get("toolResponse"):
        for r in m["toolResponse"].get("functionResponses", []):
          f = self.pending.get(r.get("id"))
          if f and not f.done():
            f.set_result(r.get("response", {}))


async def handle(ws) -> None:
  auth = ws.request.headers.get("Authorization", "")
  token = auth.removeprefix("Bearer ").strip()
  if not token:
    await ws.close(1008, "missing token")
    return
  try:
    first = json.loads(await ws.recv())
    s = Session(ws, token)
    agent, run_config = s.build(first["setup"])
  except Exception as e:  # bad setup
    await ws.close(1007, f"bad setup: {e}"[:120])
    return
  agent_task = asyncio.create_task(s.events_to_node(agent, run_config))
  node_task = asyncio.create_task(s.node_to_agent())
  done, _ = await asyncio.wait({agent_task, node_task}, return_when=asyncio.FIRST_COMPLETED)
  s.queue.close()
  for t in (agent_task, node_task):
    t.cancel()
  code, reason = 1000, ""
  if agent_task in done and agent_task.exception():
    e = agent_task.exception()
    status = getattr(e, "code", None)
    code = 1007 if status in (400, 1007) else 1011
    reason = str(e)[:120]
    log.warning("live run ended: %s", e)
  with contextlib.suppress(Exception):
    await ws.close(code, reason)


async def main() -> None:
  logging.basicConfig(level=logging.WARNING, format="[adk] %(levelname)s %(message)s")
  async with serve(handle, "127.0.0.1", PORT, max_size=4 * 1024 * 1024, ping_interval=None):
    print(f"ADK agent ready on 127.0.0.1:{PORT}", flush=True)
    await asyncio.Future()


if __name__ == "__main__":
  asyncio.run(main())
