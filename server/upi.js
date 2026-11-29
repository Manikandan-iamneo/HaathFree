// Cash on delivery by voice: the rider says the amount, we build a standard
// UPI payment link (the same format every UPI app reads from a QR code).
// Without UPI_VPA the link uses a demo ID on a non-existent bank handle, so
// scanning opens a UPI app but no money can ever reach a stranger.

const DEMO_VPA = 'haathfree.demo@demo';
const VPA_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

export function upiConfig() {
  const vpa = (process.env.UPI_VPA || '').trim();
  const valid = VPA_RE.test(vpa);
  return {
    vpa: valid ? vpa : DEMO_VPA,
    name: (process.env.UPI_NAME || '').trim() || 'DemoEats delivery',
    demo: !valid,
  };
}

export function isValidVpa(vpa) {
  return VPA_RE.test(String(vpa || ''));
}

// upi://pay?pa=…&pn=…&am=450.00&cu=INR&tn=…&tr=…
export function buildUpiLink({ vpa, name, amount, note, ref }) {
  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0 || amt > 200000) throw new Error('bad amount');
  if (!isValidVpa(vpa)) throw new Error('bad UPI ID');
  const q = new URLSearchParams({ pa: vpa, pn: name || 'Merchant', am: amt.toFixed(2), cu: 'INR' });
  if (note) q.set('tn', String(note).slice(0, 60));
  if (ref) q.set('tr', String(ref).slice(0, 35));
  return `upi://pay?${q.toString().replace(/\+/g, '%20')}`;
}
