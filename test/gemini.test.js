// Gemini Live mode without a network: the tools Gemini calls drive the same
// delivery state machine, and the session setup is well formed.
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.HAATHFREE_MEMORY = '1';
process.env.GOOGLE_CLOUD_PROJECT = 'test-project';
delete process.env.UPI_VPA;

let P;
let G;
let resetSessions;

before(async () => {
  P = await import('../server/platform.js');
  G = await import('../server/gemini.js');
  ({ resetSessions } = await import('../server/rider-policy.js'));
});

beforeEach(() => {
  P.setOfferDelay(null);
  resetSessions();
  P.reset();
});

const rider = () => P.getRider('r1');
const order = () => P.activeOrder(rider());
const run = (name, args = {}) => G.runTool('r1', name, args, `(test) ${name}`);
const last = () => order().messages.filter((m) => m.from === 'rider').at(-1);

test('a whole prepaid delivery through Gemini tools', () => {
  run('go_online');
  assert.equal(rider().online, true);
  P.offerNext('r1');
  let r = run('accept_order');
  assert.equal(r.ok, true);
  assert.equal(order().status, 'accepted');
  assert.equal(r.state.order.customer_language, 'Tamil');
  run('reached');
  assert.equal(order().status, 'at_pickup');
  run('picked_up');
  assert.equal(order().status, 'picked_up');
  run('notify_customer', { update: 'eta', minutes: 10 });
  assert.equal(last().key, 'eta');
  r = run('message_customer', { rider_words: 'நான் நீல சட்டை போட்டிருக்கேன்', text_for_customer: 'நான் நீல சட்டை அணிந்திருக்கிறேன்' });
  assert.equal(r.ok, true);
  assert.equal(last().key, 'free');
  assert.equal(last().translatedBy, 'gemini');
  run('reached');
  assert.equal(order().status, 'at_drop');
  r = run('verify_otp', { digits: '1111' });
  assert.notEqual(order()?.status, 'delivered', 'a wrong OTP does not deliver');
  r = run('verify_otp', { digits: '4 5 2 1' });
  assert.equal(r.ok, true);
  assert.equal(P.activeOrder(rider()), null, 'the right OTP completes the delivery');
  assert.equal(r.state.today.orders, rider().today.count);
});

test('cash must match what is due, and prepaid orders have no cash', () => {
  run('go_online');
  P.offerNext('r1');
  P.reject(order(), rider());
  P.offerNext('r1');
  assert.equal(order().payment.mode, 'cod');
  run('accept_order');
  run('picked_up');
  run('reached');
  let r = run('confirm_cash_collected', { amount: 400 });
  assert.equal(r.ok, false);
  assert.equal(order().payment.paid, false, 'a wrong amount marks nothing');
  r = G.runTool('r1', 'confirm_cash_collected', { amount: 450 }, 'நானூறு ரூபாய் கேஷ் வாங்கிட்டேன்');
  assert.equal(r.ok, false, 'the rider said 400: refused even though Gemini passed 450');
  assert.equal(order().payment.paid, false);
  r = G.runTool('r1', 'confirm_cash_collected', { amount: 450 }, 'சாரி, நானூத்தி அம்பது ரூபாய் கேஷ் வாங்கிட்டேன்');
  assert.equal(r.ok, true);
  assert.equal(order()?.payment.paid ?? true, true);
});

test('tools refuse what makes no sense, instead of pretending', () => {
  assert.equal(run('message_customer', { rider_words: 'hello', text_for_customer: 'hello' }).ok, false, 'no order yet');
  assert.equal(run('notify_customer', { update: 'dance' }).ok, false);
  assert.equal(run('no_such_tool').ok, false);
  run('go_online');
  P.offerNext('r1');
  run('accept_order');
  const before = order().messages.length;
  assert.equal(run('message_customer', { rider_words: 'blue shirt', text_for_customer: 'I am in a blue shirt' }).ok, false, 'a Tamil customer gets Tamil, not English');
  assert.equal(order().messages.length, before, 'nothing was sent');
  assert.equal(run('confirm_cash_collected', { amount: 100 }).ok, false, 'prepaid: no cash');
});

test('the session setup is well formed', () => {
  const { setup } = G.setupFor('r1');
  assert.match(setup.model, /^projects\/test-project\/locations\/[a-z0-9-]+\/publishers\/google\/models\/.+/);
  assert.deepEqual(setup.generationConfig.responseModalities, ['AUDIO']);
  assert.equal(setup.generationConfig.speechConfig.languageCode, 'hi-IN');
  assert.ok(setup.systemInstruction.parts[0].text.includes('Hindi'));
  const decls = setup.tools[0].functionDeclarations;
  assert.ok(decls.length >= 15);
  for (const d of decls) {
    assert.match(d.name, /^[a-z_]+$/);
    assert.ok(d.description.length > 10, d.name);
    if (d.parameters) {
      assert.equal(d.parameters.type, 'OBJECT');
      for (const k of d.parameters.required) assert.ok(d.parameters.properties[k], `${d.name}.${k}`);
    }
  }
  assert.equal(G.setupFor('r1', { plain: true }).setup.generationConfig.speechConfig, undefined);
  assert.deepEqual(G.setupFor('r1', { handle: 'h1' }).setup.sessionResumption, { handle: 'h1' });
});

test('latency samples are summarised by kind and road noise', () => {
  G.resetMetrics();
  for (const ms of [300, 500, 700]) G.recordMetric({ kind: 'reply', ms, noise: 'wind' });
  assert.equal(G.recordMetric({ kind: 'nope', ms: 1 }), false);
  const m = G.metrics()['reply:wind'];
  assert.equal(m.count, 3);
  assert.equal(m.p50, 500);
  assert.equal(m.min, 300);
});

test('the voice socket carries small and large messages both ways', async () => {
  const { createServer } = await import('node:http');
  const { acceptWebSocket } = await import('../server/ws.js');
  const server = createServer();
  server.on('upgrade', (req, socket, head) => acceptWebSocket(req, socket, head, (conn) => {
    conn.onmessage = (text) => conn.send(JSON.stringify({ len: text.length, tail: text.slice(-3) }));
  }));
  await new Promise((r) => server.listen(0, r));
  const ws = new WebSocket(`ws://localhost:${server.address().port}/`);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const replies = [];
  const got = new Promise((r) => { ws.onmessage = (e) => { replies.push(JSON.parse(e.data)); if (replies.length === 3) r(); }; });
  ws.send('hi!');
  ws.send('ஆ'.repeat(300) + 'end'); // multi-byte, 126-byte length form
  ws.send('x'.repeat(100000) + 'END'); // 64-bit length form
  await got;
  assert.deepEqual(replies, [{ len: 3, tail: 'hi!' }, { len: 303, tail: 'end' }, { len: 100003, tail: 'END' }]);
  const closed = new Promise((r) => { ws.onclose = (e) => r(e.code); });
  ws.close(1000);
  assert.equal(await closed, 1000);
  server.close();
});

test('voice sessions go to the ADK agent only while it is running', () => {
  assert.deepEqual(G.liveTarget('adk', true), { engine: 'adk', url: 'ws://127.0.0.1:8765/live' });
  assert.equal(G.liveTarget('adk', false).engine, 'direct', 'agent not running: Gemini Live directly');
  assert.match(G.liveTarget('direct', true).url, /^wss:\/\/[a-z0-9-]+-aiplatform\.googleapis\.com\//);
});
