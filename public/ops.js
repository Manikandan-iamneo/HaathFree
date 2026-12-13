// HaathFree ops dashboard: what a delivery platform sees when its riders run
// deliveries by voice. Live over Server-Sent Events.
// Styling: Tailwind classes, compiled into app.css.
import { icon } from './icons.js';

const $ = (s) => document.querySelector(s);
const LANG = { hi: 'Hindi', ta: 'Tamil', kn: 'Kannada', en: 'English' };
const ALL = ['hi', 'ta', 'kn', 'en'];
const STATUS = { offered: 'Reviewing an offer', accepted: 'Going to pickup', at_pickup: 'At pickup', picked_up: 'On a delivery', at_drop: 'At customer' };
const ALERT = { sos: 'SOS', vehicle: 'Vehicle problem', no_response: 'Customer not responding', cancel: 'Cancel request' };
const WHERE = { offline: 'while offline', idle: 'while waiting for an order', offered: 'on a new order', accepted: 'on the way to the store', at_pickup: 'at the store', picked_up: 'on the way to the customer', at_drop: 'at the customer' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const time = (at) => new Date(at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const pairLabel = (p) => p.split('>').map((l) => LANG[l] || l).join(' to ');

// Shared class strings (shadcn/ui-style button and alert dialog).
const BTN = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';
const LINK = 'inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-sm hover:border-primary';
const panel = (title, body, extra = '') => `<section class="rounded-2xl border border-border bg-card p-4" ${extra}><h2 class="mb-3 font-display text-lg font-semibold">${title}</h2>${body}</section>`;
const kpi = (id, label, subId = '', sub = '') => `<div class="rounded-2xl border border-border bg-card p-4"><p class="font-display text-3xl font-bold text-primary" id="${id}">0</p><p class="mt-1 text-sm font-medium">${label}</p>${subId || sub ? `<p class="text-xs text-muted-foreground"${subId ? ` id="${subId}"` : ''}>${sub}</p>` : ''}</div>`;

$('#ops').innerHTML = `
  <header class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-3">
      <h1 class="font-display text-2xl font-bold">Haath<span class="text-primary">Free</span> Ops</h1>
      <span class="flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-1 text-xs font-semibold text-success"><span class="size-2 animate-pulse rounded-full bg-success"></span>Live</span>
    </div>
    <div class="flex flex-wrap gap-2">
      <a href="/rider" target="_blank" rel="noopener" class="${LINK}">Rider app${icon('ArrowUpRight', 'size-3.5')}</a>
      <a href="/customer" target="_blank" rel="noopener" class="${LINK}">Customer app${icon('ArrowUpRight', 'size-3.5')}</a>
      <button type="button" id="reset" class="inline-flex items-center justify-center whitespace-nowrap font-medium cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80 h-8 px-3 text-xs gap-1 rounded-full">${icon('RotateCcw', 'size-3.5')}Reset demo</button>
    </div>
  </header>

  <p class="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground" id="sinceT">Since the demo started</p>
  <section class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-labelledby="sinceT">
    ${kpi('kDel', 'Deliveries completed by voice')}
    ${kpi('kAct', 'Voice actions', '', 'Spoken commands that replaced a tap or typing')}
    ${kpi('kTaps', 'Taps saved', 'kTapsSub', 'Estimated for each action')}
    ${kpi('kMsg', 'Messages across languages', 'kMsgSub', 'Rider to customer and back')}
    ${kpi('kCash', 'Cash collected with a spoken amount', '', 'UPI QR shown for the amount the rider said')}
  </section>

  <div class="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
    <div class="space-y-6">
      ${panel('Needs attention', '<div id="alerts"></div>')}
      ${panel('Learned from riders', '<div id="learned"></div>')}
      ${panel('Riders', `<div class="overflow-x-auto"><table class="w-full min-w-[640px] text-left text-sm"><thead class="text-xs text-muted-foreground"><tr>${['Rider', 'Language', 'Now', 'Orders', 'Earnings', 'Voice use'].map((h) => `<th class="pb-2 font-medium">${h}</th>`).join('')}</tr></thead><tbody id="riders"></tbody></table></div>`)}
      ${panel('Messages across languages', '<div class="overflow-x-auto"><table class="w-full min-w-[420px] text-center text-sm" id="matrix"></table></div>')}
    </div>
    ${panel('Live feed', '<div id="feed"></div>')}
  </div>

  <div id="dialog" hidden>
    <div class="fixed inset-0 z-50 bg-black/80 animate-in fade-in-0" data-close></div>
    <div role="alertdialog" aria-modal="true" aria-labelledby="dlgT" aria-describedby="dlgD" class="fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 animate-in fade-in-0 zoom-in-95 sm:rounded-lg">
      <div class="flex flex-col space-y-2 text-center sm:text-left">
        <h2 class="text-lg font-semibold" id="dlgT">Reset the demo?</h2>
        <p class="text-sm text-muted-foreground" id="dlgD">This clears the current delivery, messages, alerts and counters in every open tab. Phrases learned from riders are kept.</p>
      </div>
      <div class="flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2">
        <button type="button" data-close class="${BTN} border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2 mt-2 sm:mt-0">Cancel</button>
        <button type="button" id="dlgOk" class="${BTN} bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 px-4 py-2">Reset demo</button>
      </div>
    </div>
  </div>
  <ol class="fixed bottom-4 right-4 z-50 grid w-[356px] max-w-[calc(100vw-2rem)] gap-2" id="toasts" aria-live="assertive"></ol>`;

function chime(severe) {
  try {
    const ctx = chime.ctx || (chime.ctx = new (window.AudioContext || window.webkitAudioContext)());
    (severe ? [880, 660, 880, 660] : [660, 880]).forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.connect(g); g.connect(ctx.destination);
      const t0 = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      o.start(t0); o.stop(t0 + 0.17);
    });
  } catch { /* audio blocked until the page is clicked */ }
}

function toast(title, description) {
  const li = document.createElement('li');
  li.className = 'flex items-start gap-3 rounded-lg border border-border bg-background p-4 text-foreground shadow-lg animate-in fade-in slide-in-from-bottom-2';
  li.innerHTML = `${icon('AlertTriangle', 'mt-0.5 size-4 shrink-0 text-destructive')}<div><p class="text-sm font-semibold"></p><p class="text-sm text-muted-foreground"></p></div>`;
  li.querySelector('p').textContent = title;
  li.querySelectorAll('p')[1].textContent = description;
  $('#toasts').append(li);
  setTimeout(() => li.remove(), 6000);
}

function render(s) {
  const st = s.stats;
  $('#kDel').textContent = st.deliveries;
  $('#kAct').textContent = st.voiceActions;
  $('#kTaps').textContent = st.tapsSaved;
  const mins = Math.round((st.tapsSaved * 1.2) / 60);
  $('#kTapsSub').textContent = `About ${mins} minute${mins === 1 ? '' : 's'} of phone handling`;
  $('#kMsg').textContent = st.messagesOut + st.messagesIn;
  const pairs = Object.entries(st.bridged || {}).filter(([p, n]) => n > 0 && p.split('>')[0] !== p.split('>')[1]).length;
  $('#kMsgSub').textContent = `Across ${pairs} language pair${pairs === 1 ? '' : 's'}`;
  $('#kCash').textContent = st.cashCollected;

  // Needs attention
  const alerts = $('#alerts');
  if (!s.alerts.length) alerts.innerHTML = "<p class=\"text-sm text-muted-foreground\">No open alerts. When a rider says 'accident' or reports a problem, it shows up here at once.</p>";
  else {
    alerts.innerHTML = '<ul class="space-y-2"></ul>';
    for (const a of [...s.alerts].reverse()) {
      const r = s.riders.find((x) => x.id === a.riderId);
      const li = document.createElement('li');
      li.className = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3';
      li.innerHTML = `<div class="min-w-0"><p class="flex items-center gap-1.5 font-semibold">${icon('AlertTriangle', 'size-4 shrink-0 text-destructive')}${esc(ALERT[a.type] || a.type)} · ${esc(r?.name.en || '')}</p><p class="truncate text-sm">“${esc(a.detail)}”</p><p class="text-xs text-muted-foreground">${time(a.at)}${a.orderId ? ` · Order ${esc(a.orderId)}` : ''}</p></div><button type="button" class="${BTN} bg-primary text-primary-foreground shadow hover:bg-primary/90 h-8 rounded-md px-3 text-xs">Resolve</button>`;
      li.querySelector('button').onclick = () => fetch('/api/alerts/resolve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: a.id }) });
      alerts.firstChild.append(li);
    }
  }

  // Phrases riders taught with "Did you mean …?"
  const learned = s.learned || [];
  const lp = $('#learned');
  if (!learned.length) lp.innerHTML = '<p class="text-sm text-muted-foreground">Nothing yet. When a rider says something HaathFree doesn\'t know, it guesses from where the order is and asks “Did you mean …?”. If the rider says yes, it does it and remembers the phrase for every rider.</p>';
  else {
    lp.innerHTML = `<ul class="space-y-2">${learned.map((x) => `<li class="flex items-center justify-between gap-3 rounded-lg bg-secondary/60 px-3 py-2 text-sm"><div class="min-w-0"><p class="truncate font-semibold">“${esc(x.text)}”</p><p class="text-xs text-muted-foreground">${esc(LANG[x.lang] || x.lang)} · means <span class="font-semibold">${esc(x.label)}</span> · learned ${esc(WHERE[x.state] || x.state)} · ${time(x.at)} · used ${x.uses} time${x.uses === 1 ? '' : 's'} since</p></div><button type="button" data-forget="${x.id}" class="${BTN} border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-8 rounded-md px-3 text-xs">Forget</button></li>`).join('')}</ul><p class="mt-3 text-xs text-muted-foreground">${learned.length} phrase${learned.length === 1 ? '' : 's'} learned. Kept when the demo is reset.</p>`;
    lp.querySelectorAll('[data-forget]').forEach((b) => { b.onclick = () => fetch('/api/learned/forget', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: Number(b.dataset.forget) }) }); });
  }

  // Riders
  $('#riders').innerHTML = s.riders.map((r) => {
    let status = r.status;
    if (r.demo) {
      const o = s.order;
      status = o ? `${STATUS[o.status] || o.status}${['picked_up', 'at_drop'].includes(o.status) ? ` · ${o.id}` : ''}` : r.online ? 'Waiting for order' : 'Offline';
    }
    const voice = r.voice ? `${r.voice.actions} actions · ${r.voice.tapsSaved} taps saved` : 'Not using voice yet';
    return `<tr class="border-t border-border"><td class="py-2.5"><p class="font-semibold">${esc(r.name.en)}${r.demo ? '<span class="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">Demo rider</span>' : ''}</p><p class="text-xs text-muted-foreground">${esc(r.vehicle)}</p></td><td>${esc(LANG[r.lang] || r.lang)}</td><td>${esc(status)}</td><td>${r.today.count}</td><td>₹${r.today.total}</td><td class="text-xs">${esc(voice)}</td></tr>`;
  }).join('');

  // Messages across languages
  const b = st.bridged || {};
  $('#matrix').innerHTML = `<thead><tr><th class="pb-2 text-left text-xs font-medium text-muted-foreground">Spoken ↓ / Read →</th>${ALL.map((l) => `<th class="pb-2 text-xs font-medium text-muted-foreground">${LANG[l]}</th>`).join('')}</tr></thead><tbody>${ALL.map((from) => `<tr class="border-t border-border"><td class="py-2 text-left font-medium">${LANG[from]}</td>${ALL.map((to) => { const n = b[`${from}>${to}`] || 0; return `<td class="${n ? 'font-display text-lg font-bold text-primary' : 'text-muted-foreground'}">${n}</td>`; }).join('')}</tr>`).join('')}</tbody>`;

  // Live feed
  const events = [...(s.events || [])].reverse().filter((e) => e.summary);
  const feed = $('#feed');
  if (!events.length) { feed.innerHTML = '<p class="text-sm text-muted-foreground">Nothing yet. Events appear here as the delivery moves.</p>'; return; }
  feed.innerHTML = `<ul class="max-h-[900px] space-y-2 overflow-y-auto">${events.slice(0, 40).map((e) => {
    const alert = e.type === 'alert';
    const tag = alert ? 'Alert' : e.pair && e.pair.split('>')[0] !== e.pair.split('>')[1] ? pairLabel(e.pair) : '';
    return `<li class="rounded-lg bg-secondary/60 px-3 py-2 text-sm"><div class="flex items-center justify-between gap-2 text-[11px] text-muted-foreground"><span>${time(e.at)}</span>${tag ? `<span class="${alert ? 'rounded-full bg-destructive/20 px-2 text-destructive' : 'rounded-full bg-accent/15 px-2 text-accent'}">${esc(tag)}</span>` : ''}</div><p class="mt-0.5">${esc(e.summary)}</p></li>`;
  }).join('')}</ul>`;
}

// Reset asks first, in the same dialog style as the rest of the design.
const dialog = $('#dialog');
$('#reset').onclick = () => { dialog.hidden = false; $('#dlgOk').focus(); };
dialog.querySelectorAll('[data-close]').forEach((el) => { el.onclick = () => { dialog.hidden = true; }; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') dialog.hidden = true; });
$('#dlgOk').onclick = async () => { dialog.hidden = true; await fetch('/api/reset', { method: 'POST' }); };

const live = new URLSearchParams(location.search).has('nolive') ? null : new EventSource('/api/events?role=ops');
fetch('/api/state?role=ops').then((r) => r.json()).then(render);
if (live) {
  live.addEventListener('hello', (e) => render(JSON.parse(e.data).snapshot));
  live.addEventListener('update', (e) => {
    const { event, snapshot } = JSON.parse(e.data);
    render(snapshot);
    if (event.type === 'alert') {
      const severe = event.alert.type === 'sos';
      const name = snapshot.riders.find((r) => r.id === event.riderId)?.name.en || 'a rider';
      chime(severe);
      toast(severe ? `SOS from ${name}` : `${ALERT[event.alert.type] || 'Problem'} reported by ${name}`, `“${event.alert.detail}”${event.alert.orderId ? ` · ${event.alert.orderId}` : ''}`);
    }
    if (event.type === 'delivered') chime(false);
  });
}
