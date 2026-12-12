// Speech understanding: numbers and intents in Hindi, Tamil, English, Kannada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize } from '../server/text.js';
import { readNumbers, extractAmount, extractMinutes, extractOtp, extractFloor, extractFlat } from '../server/numbers.js';
import { understandRider, understandCustomer, pickBest } from '../server/understand.js';

const amount = (s) => { const t = tokenize(s); return extractAmount(t, readNumbers(t), { loose: true }); };
const minutes = (s) => { const t = tokenize(s); return extractMinutes(t, readNumbers(t)); };
const otp = (s) => { const t = tokenize(s); return extractOtp(t, readNumbers(t)); };
const floor = (s) => { const t = tokenize(s); return extractFloor(t, readNumbers(t)); };

test('rupee amounts the way people say them', () => {
  assert.equal(amount('dhai sau rupaye'), 250);
  assert.equal(amount('saade teen sau'), 350);
  assert.equal(amount('ek hazaar do sau rupaye'), 1200);
  assert.equal(amount('pandrah sau rupees'), 1500);
  assert.equal(amount('चार सौ पचास रुपये'), 450);
  assert.equal(amount('நானூற்று ஐம்பது ரூபாய்'), 450);
  assert.equal(amount('ஆயிரத்து இருநூற்று ஐம்பது ரூபாய்'), 1250);
  assert.equal(amount('four fifty rupees'), 450);
  assert.equal(amount('₹450 cash'), 450);
  assert.equal(amount('Rs.1,250'), 1250);
  assert.equal(amount('dedh hazaar'), 1500);
});

test('minutes, hours and half hours', () => {
  assert.equal(minutes('10 minute mein pahunch raha hoon'), 10);
  assert.equal(minutes('das minute'), 10);
  assert.equal(minutes('பத்து நிமிஷத்துல வரேன்'), 10);
  assert.equal(minutes('ಎರಡು ನಿಮಿಷ'), 2);
  assert.equal(minutes('aadha ghanta'), 30);
  assert.equal(minutes('half an hour'), 30);
  assert.equal(minutes('அரை மணி நேரம்'), 30);
});

test('OTP digits in every script', () => {
  assert.equal(otp('OTP 4 5 2 1'), '4521');
  assert.equal(otp('otp char paanch do ek'), '4521');
  assert.equal(otp('ओटीपी 4521'), '4521');
  assert.equal(otp('ஓடிபி நாலு அஞ்சு ரெண்டு ஒண்ணு'), '4521');
  assert.equal(otp('O T P four five two one'), '4521');
});

test('floors and flat numbers', () => {
  assert.equal(floor('teesri manzil'), 3);
  assert.equal(floor('3rd floor'), 3);
  assert.equal(floor('மூணாவது மாடி'), 3);
  assert.equal(floor('3வது மாடி'), 3);
  assert.equal(floor('ಮೂರನೇ ಮಹಡಿ'), 3);
  assert.equal(floor('ground floor'), 0);
  const t = tokenize('floor 3, flat 304');
  assert.equal(extractFlat(t, readNumbers(t)), '304');
});

const intents = (s) => understandRider(s, 'hi').intents;

test('rider commands in Hindi (both scripts), Tamil and English', () => {
  for (const s of ['Duty shuru', 'ड्यूटी शुरू', 'டூட்டி ஸ்டார்ட்', 'go online']) assert.ok(intents(s).includes('online'), s);
  for (const s of ['haan accept', 'हां ले लो', 'சரி எடுக்கிறேன்', 'take it']) assert.ok(intents(s).includes('accept'), s);
  for (const s of ['Restaurant pahunch gaya', 'रेस्टोरेंट पहुंच गया', 'கடைக்கு வந்துட்டேன்', 'I reached the store']) assert.deepEqual(intents(s), ['arrived'], s);
  for (const s of ['order le liya', 'ऑर्डर ले लिया', 'எடுத்துட்டேன்', 'I have the food']) assert.deepEqual(intents(s), ['picked_up'], s);
  assert.ok(intents('ok I have the food').includes('picked_up'));
  assert.deepEqual(intents('picked up, on my way'), ['picked_up', 'on_the_way']);
  for (const s of ['paisa mil gaya, delivered', 'पैसा मिल गया डिलीवर हो गया', 'பணம் வந்துடுச்சு டெலிவர் பண்ணிட்டேன்']) assert.deepEqual(intents(s), ['paid', 'delivered'], s);
  for (const s of ['aaj kitna kamaya', 'आज कितना कमाया']) assert.deepEqual(intents(s), ['earnings'], s);
});

test('one sentence, two things: arrived and the gate is closed', () => {
  assert.deepEqual(intents('Gate pe hoon, gate band hai'), ['arrived', 'gate_closed']);
  assert.deepEqual(intents('गेट पे हूं गेट बंद है'), ['arrived', 'gate_closed']);
  assert.deepEqual(intents('கேட்ல இருக்கேன் கேட் மூடியிருக்கு'), ['arrived', 'gate_closed']);
});

test('messages for the customer, with minutes and free text', () => {
  const a = understandRider('customer ko bolo 10 minute', 'hi');
  assert.ok(a.marker);
  assert.equal(a.slots.minutes, 10);
  const b = understandRider('கஸ்டமர் கிட்ட சொல்லு பத்து நிமிஷத்துல வரேன்', 'ta');
  assert.equal(b.lang, 'ta');
  assert.equal(b.slots.minutes, 10);
  const c = understandRider('customer ko bolo main blue shirt mein hoon', 'hi');
  assert.equal(c.freeText, 'main blue shirt mein hoon');
});

test('cash: spoken amounts and the QR request', () => {
  const u = understandRider('चार सौ पचास कैश', 'hi');
  assert.deepEqual(u.intents, ['cash']);
  assert.equal(u.slots.amount, 450);
  assert.equal(understandRider('show QR four fifty', 'en').slots.amount, 450);
});

test('safety words: SOS and problems', () => {
  assert.deepEqual(intents('accident ho gaya'), ['sos']);
  assert.deepEqual(intents('help'), ['help']);
  assert.deepEqual(intents('tyre puncture'), ['issue_vehicle']);
  assert.deepEqual(intents('customer phone nahi utha raha'), ['issue_no_response']);
});

test('customer replies in Tamil, Kannada, Hindi and English', () => {
  const c = (s, l = 'ta') => understandCustomer(s, l);
  assert.deepEqual(c('கீழ வரேன்').intents, ['coming_down']);
  assert.deepEqual(c('ಕೆಳಗೆ ಬರ್ತೀನಿ', 'kn').intents, ['coming_down']);
  assert.equal(c('ಕೆಳಗೆ ಬರ್ತೀನಿ', 'ta').lang, 'kn');
  assert.deepEqual(c('ரெண்டு நிமிஷம் வெயிட் பண்ணுங்க').intents, ['wait']);
  assert.equal(c('ரெண்டு நிமிஷம் வெயிட் பண்ணுங்க').slots.minutes, 2);
  assert.deepEqual(c('ಸೆಕ್ಯೂರಿಟಿಗೆ ಕೊಡಿ', 'kn').intents, ['leave_security']);
  const f = c('மூணாவது மாடி, ஃப்ளாட் 304');
  assert.deepEqual([f.intents, f.slots.floor, f.slots.flat], [['floor'], 3, '304']);
  assert.deepEqual(c('aa raha hoon', 'hi').intents, ['coming_down']);
  assert.deepEqual(c('leave it at the door', 'en').intents, ['leave_door']);
  assert.deepEqual(c('OTP 4521', 'en').intents, ['share_otp']);
  assert.deepEqual(c('near the big temple opposite SBI', 'en').intents, []);
});

test('the best of several recogniser guesses wins', () => {
  const u = pickBest(['older leave a', 'order le liya'], understandRider, 'hi');
  assert.deepEqual(u.intents, ['picked_up']);
});

test('everyday phrasings a new user tries', () => {
  for (const s of ["I'm on the way", 'मैं रास्ते में हूं', 'வழியில இருக்கேன்']) assert.deepEqual(intents(s), ['on_the_way'], s);
  for (const s of ['the gate is locked', 'கேட் பூட்டியிருக்கு', 'गेट पर ताला है']) assert.ok(intents(s).includes('gate_closed'), s);
  for (const s of ['at the shop', 'reached the location', 'दुकान पे हूं']) assert.deepEqual(intents(s), ['arrived'], s);
  for (const s of ['how much did I make today', 'how much have I earned']) assert.deepEqual(intents(s), ['earnings'], s);
  assert.ok(intents('how far is the restaurant').includes('details'));
  assert.ok(intents('खाना अभी तैयार नहीं है').includes('not_ready'));
  const c = understandRider('ग्राहक को बोलो मैं नीली शर्ट में हूं', 'hi');
  assert.equal(c.marker, true);
  assert.equal(c.freeText, 'मैं नीली शर्ट में हूं');
});


test('false positives: negations, filler sounds and look-alike words do nothing', () => {
  const none = (s, ...bad) => { const got = understandRider(s, 'en').intents; for (const k of bad) assert.ok(!got.includes(k), `${s} → ${got}`); };
  none("don't accept this order", 'accept', 'yes');
  none('I can\'t accept this order', 'accept');
  none('accept mat karo', 'accept');
  none('ruko na', 'no');
  none('hmm let me think', 'yes');
  none("I haven't reached yet", 'arrived');
  none('पहुंचा नहीं हूं', 'arrived');
  none('order not picked up yet', 'picked_up');
  none('not delivered yet', 'delivered');
  none('what is the complete address', 'delivered');
  none('customer has not paid', 'paid');
  none('I collected the parcel', 'paid');
  none("don't call the customer", 'call_customer');
  none('no traffic today', 'traffic');
  // The real thing still works.
  assert.deepEqual(understandRider('na', 'hi').intents, ['no']);
  assert.ok(understandRider('haan ji', 'hi').intents.includes('yes'));
  assert.ok(understandRider('collected 450 cash', 'en').intents.includes('paid'));
  assert.ok(understandRider('order completed', 'en').intents.includes('delivered'));
  assert.ok(understandRider('not ready, 10 minutes', 'en').intents.includes('not_ready'), 'a phrase with "not" in it is not negated');
  // "Accident" may be about the road: it asks first. "SOS" and "bachao" don't.
  assert.deepEqual(understandRider('there was an accident on the road so I am late', 'en').intents, ['sos_check']);
  assert.ok(understandRider('bachao', 'hi').intents.includes('sos'));
  // Customers too.
  for (const s of ['I am not coming down', "don't wait for me", "don't call me", 'I have not paid yet']) assert.deepEqual(understandCustomer(s, 'en').intents, [], s);
});

test('after "tell the customer", only messages count, and long messages go as said', () => {
  let u = understandRider('tell the customer I will accept only cash', 'en');
  assert.deepEqual(u.intents, []);
  u = understandRider('tell the customer there was an accident on the road', 'en');
  assert.deepEqual(u.intents, []);
  u = understandRider('tell the customer I am stuck in traffic near silk board, will take 20 more minutes', 'en');
  assert.equal(u.freeWanted, true);
  for (const s of ['tell the customer 10 minutes', 'customer ko bolo main raste mein hoon', 'கஸ்டமர் கிட்ட சொல்லு வழியில இருக்கேன்', 'tell the customer the gate is closed']) {
    assert.equal(understandRider(s, 'en').freeWanted, false, s);
  }
  assert.equal(understandCustomer('I am not at home, my brother is coming to collect', 'en').freeWanted, true);
  assert.equal(understandCustomer('please wait 5 minutes, coming', 'en').freeWanted, false);
});

test('questions are not commands, and short-only words need a short sentence', () => {
  assert.deepEqual(understandRider('is it cash on delivery', 'en').intents, ['details']);
  assert.deepEqual(understandRider('main aa gaya hoon kya', 'hi').intents, ['details']);
  assert.deepEqual(understandRider('picked up?', 'en').intents, ['details']);
  assert.ok(!understandRider('yeh galat address hai', 'hi').intents.includes('undo'));
  assert.ok(understandRider('galat', 'hi').intents.includes('undo'));
  assert.ok(!understandRider('app band ho gaya', 'hi').intents.includes('done'));
  assert.ok(understandRider('haan ho gaya', 'hi').intents.includes('done'));
  assert.ok(understandRider('मुझे जगह नहीं मिल रही', 'hi').intents.includes('cant_find'));
  assert.ok(!understandCustomer('are you coming?', 'en').intents.includes('coming_down'));
  // Demo phrases are untouched.
  for (const [s, k] of [['டூட்டி ஸ்டார்ட்', 'online'], ['சரி எடுக்கிறேன்', 'accept'], ['கடைக்கு வந்துட்டேன்', 'arrived'], ['எடுத்துட்டேன்', 'picked_up'], ['டெலிவர் பண்ணிட்டேன்', 'delivered']]) {
    assert.ok(understandRider(s, 'ta').intents.includes(k), s);
  }
});
