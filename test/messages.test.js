// Every template renders in every language with real values (no "undefined").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { _templates, CUSTOMER_LANGS, RIDER_LANGS, riderSay, customerText, riderText } from '../server/messages.js';
import { buildUpiLink, upiConfig, isValidVpa } from '../server/upi.js';

const N = (en) => ({ en, hi: `${en}-hi`, ta: `${en}-ta`, kn: `${en}-kn` });
const vars = { rider: N('Ravi'), store: N('Store'), customer: N('Kavya'), area: N('Area'), n: 10, amount: 450, due: 450, said: 400, km: 3.6, payout: 48, cod: 450, items: 3, earned: 48, count: 6, total: 312, digits: '4521', floor: 3, flat: '304', lang: 'Tamil', list: 'x', what: 'y', example: 'z', examples: 'a, b', text: 't', action: 'picked up' };

test('rider → customer messages exist in Tamil, Kannada, Hindi and English', () => {
  for (const key of Object.keys(_templates.TO_CUSTOMER)) {
    const t = customerText(key, vars);
    for (const l of CUSTOMER_LANGS) {
      assert.ok(t[l] && !/undefined|NaN|\[object/.test(t[l]), `${key}.${l}: ${t[l]}`);
    }
  }
});

test('customer → rider messages exist in Hindi, Tamil and English', () => {
  for (const key of Object.keys(_templates.TO_RIDER)) {
    const t = riderText(key, vars);
    for (const l of RIDER_LANGS) assert.ok(t[l] && !/undefined|NaN|\[object/.test(t[l]), `${key}.${l}: ${t[l]}`);
  }
});

test('every reply to the rider renders, with an English gloss', () => {
  for (const key of Object.keys(_templates.RIDER)) {
    for (const l of RIDER_LANGS) {
      const r = riderSay(key, l, vars);
      assert.ok(r.text && r.en && !/undefined|NaN|\[object/.test(r.text + r.en), `${key}.${l}: ${r.text}`);
    }
  }
});

test('UPI link is standard and safe by default', () => {
  delete process.env.UPI_VPA;
  const cfg = upiConfig();
  assert.equal(cfg.demo, true);
  const link = buildUpiLink({ vpa: cfg.vpa, name: 'DemoEats delivery', amount: 450, note: 'Order HF4521', ref: 'HF4521' });
  assert.equal(link, 'upi://pay?pa=haathfree.demo%40demo&pn=DemoEats%20delivery&am=450.00&cu=INR&tn=Order%20HF4521&tr=HF4521');
  assert.throws(() => buildUpiLink({ vpa: cfg.vpa, amount: 0 }));
  assert.equal(isValidVpa('ravi@okaxis'), true);
  assert.equal(isValidVpa('not a vpa'), false);
  process.env.UPI_VPA = 'ravi@okaxis';
  assert.equal(upiConfig().demo, false);
  delete process.env.UPI_VPA;
});
