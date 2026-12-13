// The rider's voice turn: understood words + the order's state → platform
// actions, messages to the customer and one spoken reply. The same words mean
// different things by state ("ho gaya" = picked up at the store, delivered at
// the gate). Risky steps ask first; anything else can be undone by voice.
import * as P from './platform.js';
import { riderSay, join, sentLabel, langName, listJoin, intentLabel, ACTION_LABEL, EXAMPLES } from './messages.js';
import { guess, recall, keyOf, NEXT, STRONG } from './learn.js';

// Estimated taps/keystrokes a rider would otherwise spend on each action
// (typing a short chat message ≈ 22 keystrokes on a phone keyboard).
export const TAPS = { online: 2, offline: 2, accept: 2, reject: 3, arrived: 2, picked_up: 2, message: 22, call: 3, navigate: 3, otp: 6, qr: 4, paid: 2, delivered: 3, earnings: 3, details: 2, sos: 4, issue: 8 };

const sessions = new Map();
export function session(id) {
  if (!sessions.has(id)) sessions.set(id, { pending: null, lastReply: null, misses: 0 });
  return sessions.get(id);
}
export function resetSessions() { sessions.clear(); }

export function stateOf(r, o) {
  if (!o) return r.online ? 'idle' : 'offline';
  return o.status;
}

export function examplesFor(state, lang) {
  const e = EXAMPLES[state] || EXAMPLES.idle;
  return e[lang] || e.en;
}

const SUPPORT = { en: 'Support', hi: 'सपोर्ट', ta: 'சப்போர்ட்' };
const mapUrl = (place, city) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place}, ${city}`)}`;

// The new-order announcement, in the rider's language.
export function offerReadout(riderId = 'r1') {
  const r = P.getRider(riderId);
  const o = P.activeOrder(r);
  if (!o || o.status !== 'offered') return null;
  const v = P.varsOf(o);
  const reply = riderSay('new_order', r.lang, { store: v.store, km: o.pickupKm + o.dropKm, payout: o.payout, cod: v.cod });
  session(riderId).lastReply = reply;
  return reply;
}

// A customer's message, ready to be read to the rider.
export function messageReadout(riderId, msg) {
  const r = P.getRider(riderId);
  if (msg.key === 'free') {
    const t = msg.text[r.lang];
    const said = riderSay('customer_said', r.lang, { lang: (l) => langName(msg.free.lang, l), text: t || msg.free.text });
    return { ...said, translated: Boolean(t), original: msg.free };
  }
  return { lang: r.lang, text: msg.text[r.lang] || msg.text.en, en: msg.text.en };
}

export function riderTurn(riderId, u) {
  const r = P.getRider(riderId);
  const s = session(riderId);
  // A sentence a rider taught earlier ("Did you mean …?" → yes) now just works.
  if (!u.intents.length && !u.marker && u.text) {
    const known = recall(u.text, P.learnedPhrases());
    if (known) {
      u = { ...u, intents: [known.intent], preIntents: [known.intent], learned: known.id };
      P.usedLearned(known);
    }
  }
  const lang = ['hi', 'ta', 'en'].includes(u.lang) ? u.lang : r.lang;
  const spoken = { lang, text: u.text }; // kept with each message so the customer can see the original words
  // "Tell the customer <words>": send the words themselves when no template fits,
  // or when they say more than a template can and a translation is ready (or none is needed).
  const sendWords = Boolean(u.marker && u.freeText && ((u.freeWanted && (u.freeTranslation || u.sameLang)) || (!(u.postIntents || []).length && u.slots.minutes == null)));
  const I = sendWords ? (u.preIntents || []) : u.intents;
  const has = (k) => I.includes(k);
  const says = [];
  const effects = [];
  const told = [];
  const say = (k, v) => says.push(riderSay(k, lang, v));
  const count = (k) => P.countVoice(r, TAPS[k] ?? 2);
  let o = P.activeOrder(r);
  const city = P.cityOf().en;

  // Nothing matched: guess what the rider meant from where the order is and the
  // words used, and ask before doing anything. A close guess is asked at once;
  // after a miss, the likeliest next step is offered (never for a new order,
  // where accept and skip are equally likely).
  const askMeaning = () => {
    if (I.length || u.marker || !String(u.text || '').trim() || (u.tokens || []).length > 12) return false;
    const st = stateOf(r, o);
    const g = guess(u.text, st);
    if (!g) return false;
    let intent = null;
    if (g.score >= STRONG) intent = g.intent;
    else if (s.misses >= 1 && st !== 'offered') intent = NEXT[st][0];
    if (!intent) return false;
    // Numbers (minutes, OTP, amounts) change from one time to the next: act, but don't learn the sentence.
    s.pending = { kind: 'did_you_mean', intent, u, state: st, learn: !(u.tokens || []).some((t) => /\d/.test(t)) };
    say('did_you_mean', { action: (l) => intentLabel(intent, st, l) });
    return true;
  };

  const finish = () => {
    if (told.length && o) says.push(riderSay('told', lang, { lang: (l) => langName(o.customerLang, l), list: (l) => listJoin(told.map(([k, v]) => sentLabel(k, l, v)), l) }));
    const reply = says.length ? join(lang, says) : null;
    if (reply) s.lastReply = reply;
    const now = P.activeOrder(r);
    return { heard: u.text, intents: I, reply, effects, pending: s.pending?.kind || null, state: stateOf(r, now) };
  };
  const tell = (key, v = {}) => {
    P.sendToCustomer(o, key, v, spoken);
    told.push([key, v]);
    count('message');
  };

  const doSos = () => {
    P.raiseAlert('sos', r, o, u.text);
    count('sos');
    s.pending = null;
    say('sos_ok');
    effects.push({ type: 'sos' });
    return finish();
  };

  const pickUp = () => {
    P.checkpoint(r, o, ACTION_LABEL.picked_up);
    if (o.status === 'accepted') P.setStatus(o, 'at_pickup');
    P.setStatus(o, 'picked_up');
    count('picked_up');
    P.sendToCustomer(o, 'picked_up', {}, spoken);
    const v = P.varsOf(o);
    say('picked', { customer: v.customer, km: o.dropKm, lang: (l) => langName(o.customerLang, l) });
  };

  // Returns true if the OTP is right.
  const checkOtp = (digits) => {
    if (!o.otpRequired) { say('otp_not_needed'); return true; }
    if (o.otpVerified) return true;
    const ok = P.verifyOtp(o, digits);
    count('otp');
    if (ok) say('otp_ok');
    else { s.pending = { kind: 'otp' }; say('otp_wrong', { digits }); }
    return ok;
  };

  const tryDeliver = () => {
    if (o.payment.mode === 'cod' && !o.payment.paid) {
      s.pending = { kind: 'confirm_paid' };
      say('ask_paid', { amount: o.payment.due });
      return finish();
    }
    if (o.otpRequired && !o.otpVerified) {
      s.pending = { kind: 'otp' };
      say('need_otp');
      return finish();
    }
    P.checkpoint(r, o, ACTION_LABEL.delivered);
    if (o.status !== 'at_drop') P.setStatus(o, 'at_drop');
    const res = P.deliver(o, r, spoken);
    count('delivered');
    s.pending = null;
    say('delivered', res);
    effects.push({ type: 'delivered', ...res });
    return finish();
  };

  // "Collected 400" when ₹450 is due: nothing is marked paid until the amounts match.
  const wrongAmount = () => {
    const said = u.slots.amount;
    if (!Number.isFinite(said) || Math.abs(said - o.payment.due) < 1) return false;
    s.pending = { kind: 'confirm_paid' };
    say('cash_mismatch', { due: o.payment.due, said });
    return true;
  };

  const handleCash = () => {
    if (o.payment.mode !== 'cod') { say('prepaid_no_cash'); return; }
    if (o.payment.paid) { say('already_paid'); return; }
    const due = o.payment.due;
    const said = u.slots.amount;
    const qr = P.showQr(o, due, spoken);
    count('qr');
    effects.push({ type: 'qr', amount: due, link: qr.link, demo: qr.demo });
    if (said && Math.abs(said - due) >= 1) say('qr_mismatch', { due, said });
    else say('qr', { amount: due });
  };

  // ---------------------------------------------------------- 1. a question we asked
  if (s.pending) {
    const p = s.pending;
    s.pending = null;
    if (p.kind === 'did_you_mean') {
      if (has('yes') && !has('no')) {
        // Do what was meant, as if the rider had said it in known words, and remember the sentence.
        s.misses = 0;
        const out = riderTurn(riderId, { ...p.u, intents: [p.intent], preIntents: [p.intent], marker: false, freeText: null });
        if (p.learn) P.addLearned(r, { text: p.u.text, key: keyOf(p.u.text), lang: p.u.lang, intent: p.intent, state: p.state, label: intentLabel(p.intent, p.state, 'en') });
        const reply = join(lang, [out.reply, p.learn ? riderSay('learned', lang) : null]);
        s.lastReply = reply;
        return { ...out, heard: u.text, intents: I, reply, learned: p.learn ? p.u.text : null };
      }
      if (has('no')) {
        s.misses = 0;
        say('dym_no', { example: examplesFor(stateOf(r, o), lang).join(', ') });
        return finish();
      }
    }
    if (p.kind === 'confirm_sos') {
      if (has('yes') || has('sos') || has('sos_check')) return doSos();
      if (has('no')) { say('cancelled'); return finish(); }
    }
    if (p.kind === 'confirm_paid' && o) {
      if ((has('yes') || has('paid')) && !has('cash')) {
        if (wrongAmount()) return finish();
        P.checkpoint(r, o, ACTION_LABEL.paid);
        P.markPaid(o, 'cash', spoken);
        count('paid');
        say('paid_ok', { amount: o.payment.due });
        return tryDeliver();
      }
      if (has('no')) { say('need_payment', { amount: o.payment.due }); return finish(); }
    }
    if (p.kind === 'minutes' && o) {
      const bare = typeof u.slots.bare === 'number' && u.slots.bare > 0 && u.slots.bare <= 120 ? u.slots.bare : null;
      const m = u.slots.minutes ?? bare;
      if (m) { tell(p.key, { n: m }); return finish(); }
    }
    if (p.kind === 'otp' && o) {
      const d = u.slots.otp || u.slots.otpLoose;
      if (d) {
        const ok = checkOtp(d);
        if (ok && (has('delivered') || has('done') || o.status === 'at_drop')) return tryDeliver();
        return finish();
      }
    }
  }

  // ---------------------------------------------------------- 2. safety and meta
  if (has('sos')) return doSos();
  const specific = I.filter((k) => !['help', 'yes', 'no', 'done', 'repeat', 'sos_check'].includes(k));
  // "Accident", "emergency": ask before raising an alarm, unless the rider is busy with something else.
  if ((has('help') || has('sos_check')) && !specific.length && !sendWords) {
    s.pending = { kind: 'confirm_sos' };
    say('sos_confirm');
    return finish();
  }
  // Only support can cancel a running order; on an offer it simply means "skip".
  if (has('cancel_order') && o) {
    if (o.status === 'offered') {
      P.checkpoint(r, o, ACTION_LABEL.reject);
      P.reject(o, r);
      count('reject');
      say('rejected');
      return finish();
    }
    P.raiseAlert('cancel', r, o, u.text);
    count('issue');
    say('cancel_request');
    return finish();
  }
  if (has('undo')) {
    const label = P.undo(r);
    s.pending = null;
    if (label) say('undo_ok', { what: label[lang] || label.en });
    else say('nothing_to_undo');
    return finish();
  }
  if (has('repeat') && !specific.length) {
    // While an offer waits, "repeat" always means the offer.
    if (o && o.status === 'offered') says.push(offerReadout(r.id));
    else if (s.lastReply) says.push(s.lastReply);
    else say('no_order');
    return finish();
  }
  if (has('call_support')) {
    count('call');
    effects.push({ type: 'call', name: SUPPORT });
    say('calling_support');
    return finish();
  }
  if (has('customer_said')) {
    const last = o && [...o.messages].reverse().find((m) => m.from === 'customer');
    if (last) says.push(messageReadout(r.id, last));
    else say('no_customer_msg');
    return finish();
  }
  // "Thank you", "hello": a friendly word back, never an action.
  if ((has('thanks') || has('greet')) && I.every((k) => k === 'thanks' || k === 'greet') && !sendWords) {
    say(has('thanks') ? 'thanks_reply' : 'hello_reply');
    return finish();
  }
  if (has('help_commands')) {
    say('help', { examples: examplesFor(stateOf(r, o), lang).join(', ') });
    return finish();
  }
  if (has('earnings') && specific.length === 1) {
    count('earnings');
    say('earnings', r.today);
    return finish();
  }

  // ---------------------------------------------------------- 3. duty
  if (has('offline')) {
    if (o && o.status !== 'offered') { say('finish_first'); return finish(); }
    if (o) P.reject(o, r);
    P.checkpoint(r, null, ACTION_LABEL.offline);
    P.goOffline(r);
    count('offline');
    say('offline_ok');
    return finish();
  }
  if (has('online') || has('next_order')) {
    if (!r.online) {
      P.checkpoint(r, null, ACTION_LABEL.online);
      P.goOnline(r);
      count('online');
      say('online_ok');
      return finish();
    }
    if (!o) { P.scheduleOffer(r, 400); say('waiting'); return finish(); }
    if (o.status === 'offered') { says.push(offerReadout(r.id)); return finish(); }
    if (!specific.filter((k) => !['online', 'next_order'].includes(k)).length) { say('finish_first'); return finish(); }
  }
  if (!o) {
    if (askMeaning()) return finish();
    if (!I.length) s.misses += 1;
    say(r.online ? 'waiting' : 'go_online_first');
    return finish();
  }

  // ---------------------------------------------------------- 4. a new order on offer
  if (o.status === 'offered') {
    // "Yes… no": a mixed answer is not an answer. Ask again rather than guess.
    if (has('yes') && has('no') && !has('accept') && !has('reject')) { say('hint_offer'); return finish(); }
    if (has('accept') || (has('yes') && !has('reject') && !has('no'))) {
      P.checkpoint(r, o, ACTION_LABEL.accept);
      P.accept(o, spoken);
      count('accept');
      s.misses = 0;
      const v = P.varsOf(o);
      say('accepted', { store: v.store, km: o.pickupKm });
      return finish();
    }
    if (has('reject') || has('no')) {
      P.checkpoint(r, o, ACTION_LABEL.reject);
      P.reject(o, r);
      count('reject');
      say('rejected');
      return finish();
    }
    if (has('details') || has('repeat')) { says.push(offerReadout(r.id)); return finish(); }
    if (askMeaning()) return finish();
    say('hint_offer');
    return finish();
  }

  // ---------------------------------------------------------- 5. an order in progress
  let handled = false;
  if (u.slots.otp && ['picked_up', 'at_drop'].includes(o.status)) {
    const fresh = o.otpRequired && !o.otpVerified;
    const ok = checkOtp(u.slots.otp);
    handled = true;
    if (!ok) return finish();
    // A correct OTP at the door is the proof of delivery, as in the platforms' own apps.
    if (fresh) return tryDeliver();
  }

  for (const it of I) {
    const st = o.status;
    switch (it) {
      case 'arrived':
        if (st === 'accepted') {
          P.checkpoint(r, o, ACTION_LABEL.arrived_store);
          P.setStatus(o, 'at_pickup');
          count('arrived');
          P.sendToCustomer(o, 'at_store', {}, spoken);
          say('at_store', P.varsOf(o));
        } else if (st === 'picked_up') {
          P.checkpoint(r, o, ACTION_LABEL.arrived_drop);
          P.setStatus(o, 'at_drop');
          count('arrived');
          tell('arrived');
        } else if (st === 'at_pickup') {
          // Said again at the store: repeat what to do next.
          say('at_store', P.varsOf(o));
        } else if (st === 'at_drop') {
          // Said again at the door: remind the customer.
          tell('arrived');
        }
        handled = true;
        break;
      case 'picked_up':
        if (st === 'accepted' || st === 'at_pickup') pickUp();
        else if (st === 'picked_up') tell('on_the_way');
        handled = true;
        break;
      case 'on_the_way':
        // Leaving the store means the order is picked up; on the road it is an update for the customer.
        // "Picked up, on my way" is one update, not two.
        if (has('picked_up')) { handled = true; break; }
        if (st === 'at_pickup') pickUp();
        else if (st === 'accepted') { if (u.marker) tell('on_the_way'); else say('head_to_store'); }
        else if (st === 'picked_up') tell('on_the_way');
        handled = true;
        break;
      case 'done':
        if (st === 'at_pickup') { pickUp(); handled = true; } else if (st === 'at_drop') return tryDeliver();
        break;
      case 'not_ready':
        // "Time lagega" on the road is a delay for the customer, not the kitchen.
        if (st === 'picked_up' || st === 'at_drop') {
          if (u.slots.minutes) tell('eta', { n: u.slots.minutes });
          else { s.pending = { kind: 'minutes', key: 'eta' }; say('ask_minutes'); }
        } else tell('not_ready', { n: u.slots.minutes });
        handled = true;
        break;
      case 'eta':
        if (u.slots.minutes) tell('eta', { n: u.slots.minutes });
        else { s.pending = { kind: 'minutes', key: 'eta' }; say('ask_minutes'); }
        handled = true;
        break;
      case 'traffic':
        tell('traffic', { n: u.slots.minutes });
        handled = true;
        break;
      case 'rain':
      case 'come_down':
      case 'gate_closed':
      case 'cant_find':
      case 'which_floor':
        tell(it);
        handled = true;
        break;
      case 'ask_otp':
        if (!o.otpRequired) say('otp_not_needed');
        else if (!u.slots.otp) tell('ask_otp');
        handled = true;
        break;
      case 'call_store':
        count('call');
        effects.push({ type: 'call', name: P.varsOf(o).store });
        say('calling_store', P.varsOf(o));
        handled = true;
        break;
      case 'call_customer':
        // "Restaurant ko call karo" is a call to the store, not the customer.
        if (has('issue_no_response') || has('call_store')) break;
        P.sendToCustomer(o, 'calling', {}, spoken);
        count('call');
        effects.push({ type: 'call', name: P.varsOf(o).customer });
        say('calling', P.varsOf(o));
        handled = true;
        break;
      case 'navigate': {
        const toStore = st === 'accepted' || st === 'at_pickup';
        const place = toStore ? P.storeOf(o).area.en : P.customerOf(o).area.en;
        effects.push({ type: 'map', url: mapUrl(place, city) });
        count('navigate');
        say('map');
        handled = true;
        break;
      }
      case 'details':
        count('details');
        say('details', P.varsOf(o));
        handled = true;
        break;
      case 'cash':
        // "Collected 450 cash" / "paid by UPI" report a payment; only a bare "cash" asks for the QR.
        if (!has('paid')) handleCash();
        handled = true;
        break;
      case 'paid':
        if (o.payment.mode !== 'cod') say('prepaid_no_cash');
        else if (o.payment.paid) say('already_paid');
        else if (wrongAmount()) return finish();
        else {
          P.checkpoint(r, o, ACTION_LABEL.paid);
          P.markPaid(o, 'cash', spoken);
          count('paid');
          say('paid_ok', { amount: o.payment.due });
        }
        handled = true;
        break;
      case 'delivered':
        return tryDeliver();
      case 'issue_vehicle':
        P.raiseAlert('vehicle', r, o, u.text);
        count('issue');
        P.sendToCustomer(o, 'vehicle_issue', {}, spoken);
        say('issue_vehicle');
        handled = true;
        break;
      case 'issue_no_response':
        P.raiseAlert('no_response', r, o, u.text);
        count('issue');
        say('issue_no_response');
        handled = true;
        break;
      case 'earnings':
        count('earnings');
        say('earnings', r.today);
        handled = true;
        break;
      default:
        break;
    }
  }

  // "Customer ko bolo main blue shirt mein hoon" / "customer ko bolo 10 minute".
  if (sendWords) {
    P.sendFreeToCustomer(o, u.freeText, lang, u.freeTranslation);
    told.push(['free', {}]);
    count('message');
    handled = true;
  } else if (!handled && u.marker && u.slots.minutes) {
    tell('eta', { n: u.slots.minutes });
    handled = true;
  }
  // A bare OTP at the door: "4 5 2 1".
  if (!handled && !I.length && o.otpRequired && !o.otpVerified && ['picked_up', 'at_drop'].includes(o.status) && u.slots.otpLoose) {
    const ok = checkOtp(u.slots.otpLoose);
    handled = true;
    if (!ok) return finish();
    return tryDeliver();
  }
  // A bare "10 minute": a delay at the store, or an ETA on the road.
  if (!handled && u.slots.minutes && ['accepted', 'at_pickup', 'picked_up'].includes(o.status) && !I.length) {
    tell(o.status === 'at_pickup' ? 'not_ready' : 'eta', { n: u.slots.minutes });
    handled = true;
  }

  if (!handled && !says.length && !told.length) {
    if (askMeaning()) return finish();
    s.misses += 1;
    if (s.misses >= 2) say('unclear2', { example: examplesFor(stateOf(r, o), lang)[0].replace(/'/g, '') });
    else say('unclear1');
    return finish();
  }
  s.misses = 0;
  // Understood, but nothing left to do (e.g. "picked up" twice): say so, never answer with silence.
  if (!says.length && !told.length) say('already', { example: examplesFor(stateOf(r, P.activeOrder(r)), lang)[0] });
  return finish();
}

// What the customer said (or tapped), sent to the rider in the rider's language.
export const CUSTOMER_KEYS = new Set(['coming_down', 'wait', 'leave_security', 'leave_door', 'floor', 'call_me', 'come_in', 'thanks', 'paid', 'share_otp']);

export function customerTurn(o, u) {
  const sent = [];
  // More than a quick reply can say, and translated (or the same language): send the customer's own words.
  if (u.freeWanted && (u.freeTranslation || u.sameLang)) return [P.sendFreeToRider(o, u.text.trim().slice(0, 300), u.lang, u.freeTranslation)];
  for (const it of u.intents) {
    if (!CUSTOMER_KEYS.has(it)) continue;
    const said = { lang: u.lang, text: u.text };
    if (it === 'wait') sent.push(P.sendToRider(o, 'wait', { n: u.slots.minutes }, 'customer', said));
    else if (it === 'floor') sent.push(P.sendToRider(o, 'floor', { floor: u.slots.floor, flat: u.slots.flat }, 'customer', said));
    else if (it === 'share_otp') sent.push(P.sendToRider(o, 'share_otp', { digits: u.slots.otp }, 'customer', said));
    else sent.push(P.sendToRider(o, it, {}, 'customer', said));
  }
  if (!sent.length && u.text.trim()) sent.push(P.sendFreeToRider(o, u.text.trim().slice(0, 300), u.lang, u.freeTranslation));
  return sent;
}

// A tap on a quick-reply button (no speech needed).
export function customerQuick(o, intent, vars = {}, label = null) {
  if (!CUSTOMER_KEYS.has(intent)) return null;
  const clean = {};
  if (intent === 'wait' && Number.isFinite(Number(vars.n))) clean.n = Math.min(60, Math.max(1, Math.round(Number(vars.n))));
  if (intent === 'floor') {
    if (Number.isFinite(Number(vars.floor))) clean.floor = Math.min(60, Math.max(0, Math.round(Number(vars.floor))));
    if (vars.flat) clean.flat = String(vars.flat).replace(/[^0-9A-Za-z-]/g, '').slice(0, 8);
  }
  return P.sendToRider(o, intent, clean, 'customer', label ? { lang: o.customerLang, text: String(label).slice(0, 120) } : null);
}
