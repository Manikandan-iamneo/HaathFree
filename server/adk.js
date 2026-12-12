// Starts and watches the ADK agent service (agent/server.py) when
// GEMINI_ENGINE=adk. It listens on 127.0.0.1 only; server/live.js connects to
// it for each rider voice session. If it is not running, voice sessions use
// Gemini Live directly, so the app keeps working.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../agent/server.py', import.meta.url));
export const port = () => Number(process.env.ADK_PORT || 8765);

let child = null;
let ready = false;
let restarts = 0;

export const adkReady = () => ready;

// The agent must not outlive this server.
let hooked = false;
function hookExit() {
  if (hooked) return;
  hooked = true;
  process.on('exit', () => child?.kill());
  for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, () => { child?.kill(); process.exit(0); });
}

export function startAdk() {
  hookExit();
  if (child) return;
  const python = process.env.ADK_PYTHON || 'python3';
  child = spawn(python, ['-u', SCRIPT], { env: { ...process.env, ADK_PORT: String(port()) }, stdio: ['ignore', 'pipe', 'pipe'] });
  const onLine = (buf) => {
    for (const line of String(buf).split('\n').filter(Boolean)) {
      if (line.includes('ADK agent ready')) { ready = true; restarts = 0; }
      console.log(`  [adk] ${line}`);
    }
  };
  child.stdout.on('data', onLine);
  child.stderr.on('data', onLine);
  child.on('error', (e) => console.log(`  [adk] could not start ${python}: ${e.message}. Using Gemini Live directly.`));
  child.on('exit', (code) => {
    ready = false;
    child = null;
    if (restarts < 5) {
      restarts += 1;
      setTimeout(startAdk, 1000 * restarts);
    } else {
      console.log(`  [adk] stopped (exit ${code}). Using Gemini Live directly.`);
    }
  });
}

export function stopAdk() {
  restarts = Infinity;
  child?.kill();
}
