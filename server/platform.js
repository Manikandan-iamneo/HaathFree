// A mock delivery platform (the part Swiggy / Zepto / Rapido already have).
// HaathFree's voice layer talks to it only through these functions, so a real
// platform plugs in by implementing the same adapter: getRider, activeOrder,
// accept, reject, setStatus, sendToCustomer, showQr, markPaid, verifyOtp,
// deliver, raiseAlert.
import { load, persist, reset as resetStore } from './store.js';
import { customerText, riderText } from './messages.js';
import { buildUpiLink, upiConfig } from './upi.js';

const listeners = new Set();
const timers = new Map();
let offerDelay = 1500;

export const onEvent = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const setOfferDelay = (ms) => { offerDelay = ms; };

const LANG_EN = { hi: 'Hindi', ta: 'Tamil', kn: 'Kannada', en: 'English' };
const STATUS_EN = { accepted: 'accepted', at_pickup: 'reached the store for', picked_up: 'picked up', at_drop: 'is at the customer for', delivered: 'delivered', rejected: 'skipped' };
const ALERT_EN = { sos: 'SOS', vehicle: 'vehicle problem', no_response: 'customer not responding' };

// One plain-English line per event, for the ops feed.
function summarize(type, data) {
  const d = load();
  const r = data.riderId ? d.riders.find((x) => x.id === data.riderId) : null;
  const o = data.orderId ? d.orders.find((x) => x.id === data.orderId) : null;
  const who = r?.name.en || 'Rider';
  const cust = o ? d.customers[o.customer].name.en : '';
  switch (type) {
    case 'rider': return data.lang ? `${who} switched to ${LANG_EN[data.lang]}` : `${who} went ${data.online ? 'online' : 'offline'}`;
    case 'customer': return `${cust} switched to ${LANG_EN[data.lang]}`;
    case 'offer': return `Order ${o.id} offered to ${who}: ${d.stores[o.store].name.en} → ${cust}`;
    case 'status': return data.status === 'delivered' ? null : `${who} ${STATUS_EN[data.status] || data.status} ${o.id}`;
    case 'message': {
      const m = data.message;
      const text = m.key === 'free' ? `“${m.free.text}”` : (m.text.en || '');
      return data.to === 'customer' ? `${who} → ${cust}: ${text}` : `${m.from === 'system' ? 'Payments' : cust} → ${who}: ${text}`;
    }
    case 'qr': return `Voice QR for ₹${data.amount} on ${o.id}`;
    case 'paid': return `₹${data.amount} collected by ${data.method === 'upi' ? 'UPI' : 'cash'} on ${o.id}`;
    case 'otp': return data.ok ? `OTP verified for ${o.id}` : `Wrong OTP tried on ${o.id}`;
    case 'delivered': return `${who} delivered ${o.id} (+₹${data.earned})`;
    case 'alert': return `${ALERT_EN[data.alert.type] || data.alert.type} from ${who}${o ? ` on ${o.id}` : ''}`;
    case 'alert_resolved': return 'Alert resolved';
    case 'undo': return `${who} undid the last action by voice`;
    case 'reset': return 'Demo reset';
    case 'learned': return `${who} taught a new phrase: “${data.text}” means ${data.label}`;
    case 'forgot': return data.all ? 'All learned phrases removed' : `Learned phrase removed: “${data.text}”`;
    default: return type;
  }
}

function pairOf(type, data) {
  if (type !== 'message' || data.message.key === 'free') return null;
  const d = load();
  const r = d.riders.find((x) => x.id === data.riderId);
  const o = d.orders.find((x) => x.id === data.orderId);
  if (data.message.from === 'system') return null;
  return data.to === 'customer' ? `${r.lang}>${o.customerLang}` : `${o.customerLang}>${r.lang}`;
}

function emit(type, data = {}) {
  const db = load();
  const ev = { id: ++db.seq.event, at: Date.now(), type, ...data };
  try { ev.summary = summarize(type, data); ev.pair = pairOf(type, data); } catch { ev.summary = type; }
  db.events.push(ev);
  if (db.events.length > 300) db.events.splice(0, db.events.length - 300);
  persist();
  for (const fn of listeners) {
    try { fn(ev); } catch (err) { console.error('event listener failed', err); }
  }
  return ev;
}

const db = () => load();
export const getRider = (id = 'r1') => db().riders.find((r) => r.id === id);
export const getOrder = (id) => db().orders.find((o) => o.id === id);
export const activeOrder = (r) => (r?.orderId ? getOrder(r.orderId) : null);
export const storeOf = (o) => db().stores[o.store];
export const customerOf = (o) => db().customers[o.customer];
export const cityOf = () => db().city;

// Names and places a template might need, in every language.
export function varsOf(o) {
  const r = getRider(o.riderId);
  const s = storeOf(o);
  const c = customerOf(o);
  return { rider: r.name, store: s.name, customer: c.name, area: c.area, payout: o.payout, items: o.items.reduce((n, i) => n + i.qty, 0), cod: o.payment.mode === 'cod' ? o.payment.due : null };
}

function rollDay(r) {
  const d = new Date().toISOString().slice(0, 10);
  if (r.today?.date !== d) r.today = { date: d, count: 0, total: 0 };
}

// ------------------------------------------------------------- duty & offers
export function goOnline(r) {
  r.online = true;
  emit('rider', { riderId: r.id, online: true });
  if (!r.orderId) scheduleOffer(r);
}

export function goOffline(r) {
  r.online = false;
  clearTimeout(timers.get(r.id));
  emit('rider', { riderId: r.id, online: false });
}

export function scheduleOffer(r, delay = offerDelay) {
  clearTimeout(timers.get(r.id));
  if (delay == null) return;
  const t = setTimeout(() => offerNext(r.id), delay);
  t.unref?.();
  timers.set(r.id, t);
}

export function offerNext(riderId = 'r1') {
  const d = db();
  const r = getRider(riderId);
  if (!r?.online || r.orderId) return null;
  const tpl = d.queue[d.queueIndex % d.queue.length];
  d.queueIndex += 1;
  const now = Date.now();
  const o = {
    id: `HF${++d.seq.order}`,
    riderId: r.id,
    store: tpl.store,
    customer: tpl.customer,
    customerLang: d.customers[tpl.customer].lang,
    items: tpl.items.map((i) => ({ ...i })),
    pickupKm: tpl.pickupKm,
    dropKm: tpl.dropKm,
    payout: tpl.payout,
    payment: { mode: tpl.payment.mode, due: tpl.payment.due, paid: tpl.payment.mode !== 'cod', method: tpl.payment.mode === 'cod' ? null : 'prepaid', qr: null },
    otp: tpl.otp,
    otpRequired: tpl.otpRequired,
    otpVerified: false,
    status: 'offered',
    timeline: [{ status: 'offered', at: now }],
    messages: [],
    createdAt: now,
  };
  d.orders.push(o);
  if (d.orders.length > 60) d.orders.splice(0, d.orders.length - 60);
  r.orderId = o.id;
  emit('offer', { riderId: r.id, orderId: o.id });
  return o;
}

export function setStatus(o, status) {
  o.status = status;
  o.timeline.push({ status, at: Date.now() });
  emit('status', { riderId: o.riderId, orderId: o.id, status });
}

// The words someone actually said (or the reply they tapped), kept with the message.
const saidOf = (said) => (said && said.text ? { lang: String(said.lang || ''), text: String(said.text).slice(0, 200) } : undefined);

export function accept(o, said) {
  setStatus(o, 'accepted');
  sendToCustomer(o, 'assigned', {}, said);
}

export function reject(o, r) {
  setStatus(o, 'rejected');
  r.orderId = null;
  scheduleOffer(r, 2500);
}

// ------------------------------------------------------------- messages
function bump(pair) {
  const s = db().stats;
  s.bridged[pair] = (s.bridged[pair] || 0) + 1;
}

export function sendToCustomer(o, key, extra = {}, said) {
  const d = db();
  const r = getRider(o.riderId);
  const msg = { id: ++d.seq.msg, at: Date.now(), from: 'rider', key, vars: extra, text: customerText(key, { ...varsOf(o), ...extra }), said: saidOf(said) };
  o.messages.push(msg);
  d.stats.messagesOut += 1;
  bump(`${r.lang}>${o.customerLang}`);
  emit('message', { riderId: o.riderId, orderId: o.id, to: 'customer', message: msg });
  return msg;
}

// Words we have no template for. With a translation (from a Sarvam key) the
// message carries it; without one it goes as spoken, and the other screen can
// still translate it on the device.
function freeMessage(d, from, text, lang, tr) {
  const msg = { id: ++d.seq.msg, at: Date.now(), from, key: 'free', free: { lang, text }, text: { [lang]: text } };
  if (tr?.text && tr.lang && tr.lang !== lang) {
    msg.text[tr.lang] = tr.text;
    msg.translatedBy = tr.provider || 'sarvam';
  }
  return msg;
}

export function sendFreeToCustomer(o, text, lang, tr = null) {
  const d = db();
  const msg = freeMessage(d, 'rider', text, lang, tr);
  o.messages.push(msg);
  d.stats.messagesOut += 1;
  emit('message', { riderId: o.riderId, orderId: o.id, to: 'customer', message: msg });
  return msg;
}

export function sendToRider(o, key, extra = {}, from = 'customer', said) {
  const d = db();
  const r = getRider(o.riderId);
  const msg = { id: ++d.seq.msg, at: Date.now(), from, key, vars: extra, text: riderText(key, { ...varsOf(o), ...extra }), said: saidOf(said) };
  o.messages.push(msg);
  d.stats.messagesIn += 1;
  if (from === 'customer') bump(`${o.customerLang}>${r.lang}`);
  emit('message', { riderId: o.riderId, orderId: o.id, to: 'rider', message: msg });
  return msg;
}

export function sendFreeToRider(o, text, lang, tr = null) {
  const d = db();
  const msg = freeMessage(d, 'customer', text, lang, tr);
  o.messages.push(msg);
  d.stats.messagesIn += 1;
  emit('message', { riderId: o.riderId, orderId: o.id, to: 'rider', message: msg });
  return msg;
}

// ------------------------------------------------------------- payment & OTP
export function showQr(o, amount, said) {
  const cfg = upiConfig();
  const link = buildUpiLink({ vpa: cfg.vpa, name: cfg.name, amount, note: `Order ${o.id}`, ref: o.id });
  o.payment.qr = { amount, link, demo: cfg.demo, at: Date.now() };
  emit('qr', { riderId: o.riderId, orderId: o.id, amount, link, demo: cfg.demo });
  sendToCustomer(o, 'cash_due', { amount }, said);
  return o.payment.qr;
}

export function markPaid(o, method = 'cash', said) {
  const d = db();
  o.payment.paid = true;
  o.payment.method = method;
  d.stats.cashCollected += o.payment.due;
  emit('paid', { riderId: o.riderId, orderId: o.id, amount: o.payment.due, method });
  sendToCustomer(o, 'paid_ok', { amount: o.payment.due }, said);
}

export function verifyOtp(o, digits) {
  const ok = String(digits) === String(o.otp);
  if (ok) o.otpVerified = true;
  emit('otp', { riderId: o.riderId, orderId: o.id, ok });
  return ok;
}

// ------------------------------------------------------------- delivery
export function deliver(o, r, said) {
  const d = db();
  rollDay(r);
  setStatus(o, 'delivered');
  r.today.count += 1;
  r.today.total += o.payout;
  r.orderId = null;
  d.stats.deliveries += 1;
  sendToCustomer(o, 'delivered', {}, said);
  emit('delivered', { riderId: r.id, orderId: o.id, earned: o.payout, today: { ...r.today } });
  if (r.online) scheduleOffer(r, 7000);
  return { earned: o.payout, count: r.today.count, total: r.today.total };
}

export function raiseAlert(type, r, o, detail = '') {
  const d = db();
  const alert = { id: ++d.seq.alert, at: Date.now(), type, riderId: r.id, orderId: o?.id || null, detail, status: 'open' };
  d.alerts.push(alert);
  if (type === 'sos') d.stats.sos += 1; else d.stats.issues += 1;
  emit('alert', { riderId: r.id, orderId: o?.id || null, alert });
  return alert;
}

export function resolveAlert(id) {
  const a = db().alerts.find((x) => x.id === Number(id));
  if (a) { a.status = 'resolved'; emit('alert_resolved', { alert: a }); }
  return a;
}

// Every spoken action counts toward "taps saved" (an estimate per action).
export function countVoice(r, taps) {
  const s = db().stats;
  r.voice.actions += 1;
  r.voice.tapsSaved += taps;
  s.voiceActions += 1;
  s.tapsSaved += taps;
}

export function setRiderLang(r, lang) {
  r.lang = lang;
  emit('rider', { riderId: r.id, lang });
}

// The customer picked another language: every screen shows the change.
export function setCustomerLang(o, lang) {
  if (o.customerLang === lang) return;
  o.customerLang = lang;
  emit('customer', { riderId: o.riderId, orderId: o.id, lang });
}

// ------------------------------------------------------------- undo
export function checkpoint(r, o, label) {
  r.undo = { at: Date.now(), label, rider: structuredClone({ ...r, undo: null }), order: o ? structuredClone(o) : null, stats: structuredClone(db().stats) };
}

export function undo(r) {
  const u = r.undo;
  if (!u || Date.now() - u.at > 2 * 60 * 1000) return null;
  const d = db();
  Object.assign(r, u.rider, { undo: null });
  if (u.order) {
    const i = d.orders.findIndex((x) => x.id === u.order.id);
    if (i >= 0) d.orders[i] = u.order;
  }
  d.stats = u.stats;
  clearTimeout(timers.get(r.id));
  emit('undo', { riderId: r.id, orderId: u.order?.id || null });
  return u.label;
}

// ------------------------------------------------------------- learned phrases
// Sentences a rider confirmed with "yes" after "Did you mean …?".
export const learnedPhrases = () => (db().learned ||= []);

export function addLearned(r, { text, key, lang, intent, state, label }) {
  const list = learnedPhrases();
  const d = db();
  const old = list.find((x) => x.key === key);
  if (old) Object.assign(old, { intent, state, label, at: Date.now() });
  else list.push({ id: (d.seq.learn = (d.seq.learn || 0) + 1), text: String(text).slice(0, 120), key, lang, intent, state, label, at: Date.now(), uses: 0, by: r.id });
  if (list.length > 200) list.splice(0, list.length - 200);
  emit('learned', { riderId: r.id, text, intent, label });
}

export function usedLearned(x) {
  x.uses += 1;
  persist();
}

export function forgetLearned(id) {
  const list = learnedPhrases();
  if (id === 'all') { list.length = 0; emit('forgot', { all: true }); return true; }
  const i = list.findIndex((x) => x.id === Number(id));
  if (i < 0) return false;
  const [x] = list.splice(i, 1);
  emit('forgot', { text: x.text });
  return true;
}

// ------------------------------------------------------------- views
function orderView(o, role) {
  if (!o) return null;
  const s = storeOf(o);
  const c = customerOf(o);
  return {
    id: o.id,
    status: o.status,
    store: { name: s.name, area: s.area },
    customer: { name: c.name, lang: c.lang, area: c.area, address: c.address },
    customerLang: o.customerLang,
    riderLang: getRider(o.riderId).lang,
    items: o.items,
    pickupKm: o.pickupKm,
    dropKm: o.dropKm,
    payout: o.payout,
    payment: o.payment,
    otpRequired: o.otpRequired,
    otpVerified: o.otpVerified,
    otp: role === 'rider' ? undefined : o.otp,
    // Demo only: the rider screen's "try saying" chip needs the OTP the
    // customer would read out at the door. A real rider app never gets it.
    demoOtp: role === 'rider' ? o.otp : undefined,
    timeline: o.timeline,
    messages: o.messages.slice(-40),
    riderId: o.riderId,
  };
}

function riderView(r) {
  return { id: r.id, name: r.name, vehicle: r.vehicle, lang: r.lang, online: r.online, orderId: r.orderId, today: r.today, voice: r.voice, canUndo: Boolean(r.undo && Date.now() - r.undo.at < 2 * 60 * 1000) };
}

export function snapshot(role = 'ops', riderId = 'r1') {
  const d = db();
  const r = getRider(riderId);
  const active = activeOrder(r);
  const last = [...d.orders].reverse().find((o) => o.riderId === riderId && o.status !== 'offered' && o.status !== 'rejected');
  const cfg = upiConfig();
  return {
    now: Date.now(),
    city: d.city,
    platform: d.platform,
    rider: riderView(r),
    order: orderView(active, role),
    lastOrder: role === 'rider' ? null : orderView(last, role),
    riders: role === 'ops' ? d.riders.map((x) => ({ id: x.id, name: x.name, lang: x.lang, vehicle: x.vehicle, online: x.online, status: x.demo ? null : x.status, today: x.today, voice: x.voice || null, orderId: x.orderId || null, demo: Boolean(x.demo) })) : undefined,
    stats: d.stats,
    alerts: d.alerts.filter((a) => a.status === 'open').slice(-20),
    events: role === 'ops' ? d.events.slice(-40) : undefined,
    learned: role === 'ops' ? learnedPhrases().slice(-30).reverse().map(({ id, text, lang, intent, state, label, at, uses }) => ({ id, text, lang, intent, state, label, at, uses })) : undefined,
    upi: { demo: cfg.demo },
  };
}

export function reset() {
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
  resetStore();
  emit('reset', {});
}
