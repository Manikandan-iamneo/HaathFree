// The whole core flow, end to end, without a browser: a Hindi-speaking rider
// delivers to a Tamil speaker (prepaid, OTP) and then to a Kannada speaker
// (cash on delivery via a spoken amount and a UPI QR).
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.HAATHFREE_MEMORY = '1';
delete process.env.UPI_VPA;

let P;
let riderTurn;
let customerTurn;
let understandRider;
let understandCustomer;
let resetSessions;

before(async () => {
  P = await import('../server/platform.js');
  ({ riderTurn, customerTurn, resetSessions } = await import('../server/rider-policy.js'));
  ({ understandRider, understandCustomer } = await import('../server/understand.js'));
});

beforeEach(() => {
  P.setOfferDelay(null);
  resetSessions();
  P.reset();
  P.forgetLearned('all');
});

const rider = () => P.getRider('r1');
const order = () => P.activeOrder(rider());
const say = (text) => riderTurn('r1', understandRider(text, rider().lang));
const lastToCustomer = () => order().messages.filter((m) => m.from === 'rider').at(-1);

function startShift() {
  say('Duty shuru');
  assert.equal(rider().online, true);
  const o = P.offerNext('r1');
  assert.ok(o, 'an order is offered');
  return o;
}

test('prepaid order: accept → store → pick up → message → gate → OTP → delivered', () => {
  startShift();
  assert.equal(order().status, 'offered');
  assert.equal(order().customerLang, 'ta');

  let out = say('haan accept');
  assert.equal(order().status, 'accepted');
  assert.match(out.reply.text, /बिरयानी जंक्शन/);
  assert.equal(lastToCustomer().key, 'assigned');

  say('Restaurant pahunch gaya');
  assert.equal(order().status, 'at_pickup');

  out = say('order le liya');
  assert.equal(order().status, 'picked_up');
  assert.match(out.reply.text, /तमिल/, 'rider hears that the customer was told in Tamil');

  out = say('customer ko bolo 10 minute');
  const eta = lastToCustomer();
  assert.equal(eta.key, 'eta');
  assert.match(eta.text.ta, /10 நிமிடத்தில்/);
  assert.match(eta.text.kn, /10 ನಿಮಿಷದಲ್ಲಿ/);
  assert.deepEqual(eta.said, { lang: 'hi', text: 'customer ko bolo 10 minute' }, 'the rider\'s own words travel with the message');
  assert.match(out.reply.text, /10 मिनट/);
  assert.match(out.reply.en, /Told the customer in Tamil: .*10 min/i, 'the English gloss is all English');
  assert.doesNotMatch(out.reply.en, /[ऀ-ॿ஀-௿]/);

  out = say('Gate pe hoon, gate band hai');
  assert.equal(order().status, 'at_drop');
  const keys = order().messages.filter((m) => m.from === 'rider').slice(-2).map((m) => m.key);
  assert.deepEqual(keys, ['arrived', 'gate_closed']);
  assert.match(out.reply.text, /गेट बंद है/);

  // The customer answers in Tamil; the rider gets it in Hindi.
  const sent = customerTurn(order(), understandCustomer('கீழ வரேன்', 'ta'));
  assert.equal(sent[0].key, 'coming_down');
  assert.equal(sent[0].text.hi, 'ग्राहक नीचे आ रहे हैं।');

  out = say('delivered');
  assert.equal(out.pending, 'otp', 'asks for the OTP first');
  assert.equal(order().status, 'at_drop');

  out = say('4 5 2 1');
  assert.equal(order(), null, 'delivered, no active order');
  assert.deepEqual(rider().today.count, 6);
  assert.deepEqual(rider().today.total, 312);
  assert.match(out.reply.text, /डिलीवर हो गया/);
  assert.ok(out.effects.some((e) => e.type === 'delivered'));
});

test('cash on delivery: spoken amount → UPI QR → "haan" → delivered', () => {
  startShift();
  say('haan');           // order 1 (prepaid)
  P.getOrder(order().id).status = 'delivered';
  rider().orderId = null; // skip ahead to the second order
  const o = P.offerNext('r1');
  assert.equal(o.payment.mode, 'cod');
  assert.equal(o.customerLang, 'kn');

  say('accept');
  say('reached the store');
  say('picked up');
  say('I have reached');
  assert.equal(order().status, 'at_drop');

  const out = say('450 cash');
  const qr = out.effects.find((e) => e.type === 'qr');
  assert.ok(qr);
  assert.equal(qr.amount, 450);
  assert.match(qr.link, /^upi:\/\/pay\?pa=haathfree\.demo%40demo&/);
  assert.match(qr.link, /am=450\.00/);
  assert.equal(qr.demo, true);
  assert.match(lastToCustomer().text.kn, /₹450 ಪಾವತಿಸಬೇಕು/);

  let r = say('delivered');
  assert.equal(r.pending, 'confirm_paid');
  r = say('haan');
  assert.equal(order(), null);
  assert.equal(rider().today.total, 264 + 42);
});

test('a different spoken amount is flagged, and the QR shows what is due', () => {
  startShift();
  P.getOrder(order().id).status = 'delivered';
  rider().orderId = null;
  P.offerNext('r1');
  say('accept'); say('picked up'); say('reached');
  const out = say('400 rupees cash');
  assert.equal(out.effects.find((e) => e.type === 'qr').amount, 450);
  assert.match(out.reply.en, /450 is due, you said ₹400/);
});

test('undo by voice puts the order back', () => {
  startShift();
  say('accept');
  assert.equal(order().status, 'accepted');
  const out = say('undo');
  assert.equal(order().status, 'offered');
  assert.match(out.reply.en, /Undone/);
});

test('SOS goes straight to ops; a bare "help" asks first', () => {
  startShift();
  say('accept');
  let out = say('help');
  assert.equal(out.pending, 'confirm_sos');
  out = say('nahi');
  assert.equal(P.snapshot('ops').alerts.length, 0);
  out = say('accident ho gaya');
  assert.equal(P.snapshot('ops').alerts[0].type, 'sos');
  assert.ok(out.effects.some((e) => e.type === 'sos'));
});

test('wrong OTP is caught and the rider can retry', () => {
  startShift();
  say('accept'); say('order le liya'); say('pahunch gaya');
  let out = say('OTP 1 2 3 4');
  assert.match(out.reply.en, /Wrong OTP/);
  out = say('OTP 4 5 2 1, delivered');
  assert.equal(order(), null);
});

test('a correct OTP at the door completes the delivery', () => {
  startShift();
  say('accept'); say('order le liya'); say('gate pe hoon');
  const out = say('OTP 4 5 2 1');
  assert.equal(order(), null, 'delivered without a separate "delivered"');
  assert.ok(out.effects.some((e) => e.type === 'delivered'));
  assert.match(out.reply.en, /OTP is correct/);
});

test('replies follow the language the rider speaks', () => {
  startShift();
  const out = say('சரி எடுக்கிறேன்');
  assert.equal(out.reply.lang, 'ta');
  assert.match(out.reply.text, /பிரியாணி ஜங்ஷன்/);
});

test('unclear speech gets a retry, then a guess from where the order is', () => {
  startShift();
  say('accept');
  const a = say('umm the blue thing');
  assert.match(a.reply.en, /didn't get that/);
  const b = say('blah blah');
  assert.match(b.reply.en, /Did you mean: reached the store\?/);
  assert.equal(order().status, 'accepted', 'nothing happens before the rider says yes');
  const c = say('no');
  assert.match(c.reply.en, /You can say/);
  assert.equal(order().status, 'accepted');
  assert.equal(P.learnedPhrases().length, 0, 'a "no" teaches nothing');
});

test('Did you mean: a new phrase is guessed, confirmed, done and learned', () => {
  startShift();
  say('accept');
  say('restaurant pahunch gaya');
  assert.equal(order().status, 'at_pickup');
  const a = say('maal utha liya');
  assert.match(a.reply.en, /Did you mean: picked up the order\?/);
  assert.equal(a.pending, 'did_you_mean');
  assert.equal(order().status, 'at_pickup', 'asked first, not done');
  const b = say('haan');
  assert.equal(order().status, 'picked_up');
  assert.match(b.reply.en, /remember/);
  assert.equal(lastToCustomer().key, 'picked_up', 'the customer is told, as for "order le liya"');
  assert.deepEqual(P.learnedPhrases().map((x) => [x.text, x.intent]), [['maal utha liya', 'picked_up']]);

  // The next delivery (after a demo reset, which keeps what was learned): no question this time.
  resetSessions();
  P.reset();
  startShift();
  say('accept');
  say('restaurant pahunch gaya');
  const c = say('Maal utha liya');
  assert.equal(order().status, 'picked_up');
  assert.doesNotMatch(c.reply.en, /Did you mean/);
  assert.equal(P.learnedPhrases()[0].uses, 1);
});

test('Did you mean: never the opposite, and never risky', () => {
  startShift();
  const a = say('this one is fine i will do it');
  assert.match(a.reply.en, /Did you mean: accept the order\?/);
  say('yes');
  assert.equal(order().status, 'accepted');
  // A weak guess on a new order is not offered: accept and skip are equally likely.
  P.reset();
  resetSessions();
  startShift();
  say('umm hello there');
  const b = say('what what');
  assert.doesNotMatch(b.reply.en, /Did you mean/);
  assert.equal(order().status, 'offered');
});

test('Did you mean: works in Tamil, and learned phrases can be forgotten', () => {
  P.setRiderLang(rider(), 'ta');
  startShift();
  say('சரி');
  say('கடைக்கு வந்துட்டேன்');
  assert.equal(order().status, 'at_pickup');
  say('சாமான் கைல வந்துடுச்சு');
  const a = say('சாமான் கைல வந்துடுச்சு');
  assert.equal(a.reply.lang, 'ta');
  assert.match(a.reply.en, /Did you mean: picked up the order\?/);
  say('ஆமா');
  assert.equal(order().status, 'picked_up');
  const [x] = P.learnedPhrases();
  assert.equal(x.lang, 'ta');
  assert.equal(P.forgetLearned(x.id), true);
  assert.equal(P.learnedPhrases().length, 0);
});

test('false positives: stray sounds and words in the wrong place change nothing', () => {
  startShift();
  for (const noise of ['hmm', 'hmm uh', 'mm', 'umm']) {
    say(noise);
    assert.equal(order().status, 'offered', `"${noise}" must not accept an order`);
  }
  say('should I accept this?');
  assert.equal(order().status, 'offered', 'a question is not a yes');
  say("don't accept");
  assert.equal(order(), null, '"don\'t accept" skips the offer, it never accepts it');
  P.offerNext('r1');
  say('haan');
  assert.equal(order().status, 'accepted', 'a real yes still works');
  say('restaurant pahunch gaya');
  say('accept');
  assert.equal(order().status, 'at_pickup', '"accept" at the store does nothing');
  say('delivered');
  assert.equal(order().status, 'at_pickup', '"delivered" at the store does nothing');
  const sos = say('accident');
  assert.match(sos.reply.en, /emergency\?/, 'SOS asks first');
  say('hmm');
  assert.equal(P.snapshot('ops').alerts.length, 0, '"hmm" does not confirm an SOS');
});

test('false positives: a wrong cash amount is never marked paid', () => {
  startShift();
  say('nahi');
  P.offerNext('r1');
  assert.equal(order().payment.due, 450);
  say('haan');
  say('restaurant pahunch gaya');
  say('order le liya');
  say('pahunch gaya');
  const a = say('collected 400 cash');
  assert.equal(order().payment.paid, false, '₹400 said, ₹450 due: not paid');
  assert.match(a.reply.en, /₹450 is due, but you said ₹400/);
  const b = say('sorry, collected 450 cash');
  assert.equal(order().payment.paid, true);
  assert.match(b.reply.en, /₹450 received/);
});

test('mentor phrases: everyday English works at every step', () => {
  say('start my shift');
  assert.equal(rider().online, true);
  P.offerNext('r1');
  assert.match(say('repeat that').reply.en, /New order/, 'repeat on an offer reads the offer again');
  assert.match(say("what's the pay").reply.en, /you earn/);
  say('go ahead');
  assert.equal(order().status, 'accepted');
  const told = order().messages.length;
  say("tell the customer I'm on my way");
  assert.ok(order().messages.length > told, 'the customer is told when the rider asks');
  const c = say('cancel the order');
  assert.match(c.reply.en, /Only support can cancel/);
  assert.equal(order().status, 'accepted', '"cancel the order" is flagged, never an undo');
  const store = say('call the restaurant');
  assert.match(store.reply.en, /^Calling /);
  assert.ok(store.effects.some((e) => e.type === 'call'), 'a demo call to the store');
  assert.match(say('restaurant ko call karo').reply.en, /^Calling /);
  assert.equal(order().messages.at(-1).key === 'calling', false, 'calling the store does not ring the customer');
  assert.match(say('call support').reply.en, /Calling support/);
  assert.match(say('thank you').reply.en, /welcome/);
  assert.match(say('hello').reply.en, /listening/);
  say('reached the restaurant');
  say('got the order');
  say("I'm outside");
  assert.match(say('what did the customer say').reply.en, /No message/);
  P.sendToRider(order(), 'coming_down');
  assert.match(say('what did the customer say').reply.en, /coming down/);
});

test('mentor phrases: skipping and quitting in plain words', () => {
  startShift();
  say('yes no');
  assert.equal(order().status, 'offered', 'a mixed "yes… no" asks again, it neither takes nor skips');
  say('nah');
  assert.equal(order(), null);
  P.offerNext('r1');
  say('chhodo');
  assert.equal(order(), null);
  say('stop for today');
  assert.equal(rider().online, false);
});

test('Did you mean: a sentence with numbers is acted on but not learned', () => {
  startShift();
  say('accept');
  say('restaurant pahunch gaya');
  say('maal utha liya 2');
  say('haan');
  assert.equal(order().status, 'picked_up');
  assert.equal(P.learnedPhrases().length, 0);
});

test('taps saved and messages bridged are counted for the ops view', () => {
  startShift();
  say('accept');
  say('order le liya');
  say('customer ko bolo 10 minute');
  const s = P.snapshot('ops').stats;
  assert.ok(s.voiceActions >= 4);
  assert.ok(s.tapsSaved >= 22);
  assert.ok(s.bridged['hi>ta'] >= 3);
});

test('off-script phrases never get silence, and "on the way" reaches the customer', () => {
  startShift();
  say('haan accept');
  let out = say("I'm on the way");
  assert.equal(order().status, 'accepted', 'on the way to the store is not a pickup');
  assert.ok(out.reply?.text, 'rider hears a reply');
  say('Restaurant pahunch gaya');
  out = say('Restaurant pahunch gaya');
  assert.ok(out.reply?.text, 'saying "reached" twice still gets a reply');
  say('ok I have the food');
  assert.equal(order().status, 'picked_up');
  out = say("I'm on the way");
  assert.equal(lastToCustomer().key, 'on_the_way');
  assert.match(lastToCustomer().text.en, /on the way/);
  out = say('picked up');
  assert.ok(out.reply?.text, 'a repeated "picked up" gets a reply, not silence');
  say('gate pe hoon');
  const before = order().messages.length;
  out = say('gate pe hoon');
  assert.ok(out.reply?.text);
  assert.equal(order().messages.length, before + 1, 'arriving twice reminds the customer');
  say('the gate is locked');
  assert.equal(lastToCustomer().key, 'gate_closed');
});

test('free words carry a translation when one is available', () => {
  startShift();
  say('haan accept');
  say('order le liya');
  const u = understandRider('customer ko bolo main blue shirt mein hoon', rider().lang);
  u.freeTranslation = { lang: 'ta', text: 'நான் நீல சட்டையில் இருக்கிறேன்', provider: 'sarvam' };
  riderTurn('r1', u);
  const m = lastToCustomer();
  assert.equal(m.key, 'free');
  assert.equal(m.text.ta, 'நான் நீல சட்டையில் இருக்கிறேன்');
  assert.equal(m.free.text, 'main blue shirt mein hoon', 'the original words are kept');
  assert.equal(m.translatedBy, 'sarvam');
  // Without a translation the words still go, as spoken.
  riderTurn('r1', understandRider('customer ko bolo main blue shirt mein hoon', rider().lang));
  assert.equal(Object.keys(lastToCustomer().text).length, 1);
});

test('"collected 450 cash" marks the order paid instead of showing the QR again', () => {
  startShift();
  P.reject(order(), rider());
  P.offerNext('r1');
  assert.equal(order().payment.mode, 'cod');
  say('haan accept');
  say('order le liya');
  say('gate pe hoon');
  const out = say('collected 450 cash');
  assert.equal(order()?.payment?.paid ?? true, true);
  assert.ok(!out.effects.some((e) => e.type === 'qr'), 'no second QR');
});


test('false positives never act: "don\'t accept", "not reached", an accident on the road', () => {
  startShift();
  say("don't accept this order");
  assert.equal(order(), null, 'never accepted: like "accept nahi", it skips the offer');
  P.offerNext('r1');
  say('accept nahi karna');
  assert.equal(order()?.status ?? 'rejected', 'rejected', 'a Hindi "accept nahi" rejects');
  P.offerNext('r1');
  say('haan accept');
  say("I haven't reached yet");
  assert.equal(order().status, 'accepted');
  let out = say('there was an accident on the road so I am late');
  assert.equal(out.pending, 'confirm_sos', 'asks before raising an SOS');
  assert.ok(!out.effects.some((e) => e.type === 'sos'));
  out = say('no');
  assert.ok(!out.effects.some((e) => e.type === 'sos'));
  say('Restaurant pahunch gaya');
  say('order le liya');
  const n = order().messages.length;
  say('tell the customer I will accept only cash');
  assert.equal(lastToCustomer().key, 'free', 'sent as said, no QR, nothing accepted');
  assert.equal(order().messages.length, n + 1);
});

test('a long message goes as said when it is translated, as a template when not', () => {
  startShift();
  say('haan accept');
  say('order le liya');
  const text = 'tell the customer I am stuck in traffic near silk board, will take 20 more minutes';
  riderTurn('r1', understandRider(text, 'en'));
  assert.equal(lastToCustomer().key, 'traffic', 'no translation: the template still helps');
  const u = understandRider(text, 'en');
  u.freeTranslation = { lang: 'ta', text: 'சில்க் போர்டு அருகே டிராஃபிக்கில் மாட்டிக்கொண்டேன்', provider: 'sarvam' };
  riderTurn('r1', u);
  assert.equal(lastToCustomer().key, 'free');
  assert.equal(lastToCustomer().translatedBy, 'sarvam');
  // The customer side works the same way.
  const c = understandCustomer('I am not at home, my brother is coming to collect', 'en');
  c.freeTranslation = { lang: 'hi', text: 'मैं घर पर नहीं हूं, मेरा भाई लेने आ रहा है', provider: 'sarvam' };
  const sent = customerTurn(order(), c);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].key, 'free', 'not "I\'m coming down"');
});

test('"time lagega" on the road is a delay for the customer, not "food not ready"', () => {
  startShift();
  say('haan accept');
  say('order le liya');
  const out = say('thoda time lagega');
  assert.equal(out.pending, 'minutes');
  say('10');
  assert.equal(lastToCustomer().key, 'eta');
});
