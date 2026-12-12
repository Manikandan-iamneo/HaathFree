"""No-network checks for the ADK agent service: python -m unittest agent/test_server.py"""
import json
import pathlib
import unittest
from types import SimpleNamespace

from server import AppTool, Session

SETUP = json.loads((pathlib.Path(__file__).parent / "test_setup.json").read_text())["setup"]


class AgentServiceTest(unittest.TestCase):
  def test_setup_becomes_an_adk_agent(self):
    agent, run_config = Session(ws=None, token="t").build(SETUP)
    self.assertEqual(len(agent.tools), len(SETUP["tools"][0]["functionDeclarations"]))
    self.assertTrue(all(isinstance(t, AppTool) for t in agent.tools))
    otp = next(t for t in agent.tools if t.name == "verify_otp")._get_declaration()
    self.assertEqual(otp.parameters.required, ["digits"])
    self.assertEqual(agent.model.model, "gemini-3.8-live")
    self.assertEqual(run_config.speech_config.language_code, "hi-IN")
    self.assertEqual(str(run_config.realtime_input_config.automatic_activity_detection.silence_duration_ms), "500")
    self.assertIn("Hindi", agent.instruction(None))

  def test_transcripts_pass_on_each_piece_once(self):
    s = Session(ws=None, token="t")
    piece = lambda text, finished=False: SimpleNamespace(text=text, finished=finished)
    self.assertEqual(s.transcript("out", piece("OTP ")), "OTP ")
    self.assertEqual(s.transcript("out", piece("sari")), "sari")
    self.assertEqual(s.transcript("out", piece("OTP sari", True)), "")
    self.assertEqual(s.transcript("in", piece("full text only", True)), "full text only")

  def test_a_bad_model_path_is_refused(self):
    with self.assertRaises(ValueError):
      Session(ws=None, token="t").build({**SETUP, "model": "models/x"})


if __name__ == "__main__":
  unittest.main()
