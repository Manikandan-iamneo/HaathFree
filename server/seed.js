// Demo data: one Hindi-speaking rider in Bengaluru, customers who speak
// Tamil, Kannada, English and Hindi, and a queue of orders that cycles.
// Every person, store and address here is fictional, and the mock platform
// ("DemoEats") is not a real brand.

const N = (en, hi, ta, kn) => ({ en, hi, ta, kn });

export function buildSeed(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  return {
    version: 1,
    city: N('Bengaluru', 'बेंगलुरु', 'பெங்களூரு', 'ಬೆಂಗಳೂರು'),
    platform: { name: 'DemoEats' },
    riders: [
      { id: 'r1', name: N('Ravi', 'रवि', 'ரவி', 'ರವಿ'), vehicle: 'KA 01 HX 4821', lang: 'hi', online: false, orderId: null, today: { date: today, count: 5, total: 264 }, voice: { actions: 0, tapsSaved: 0 }, demo: true },
      { id: 'r2', name: N('Imran', 'इमरान', 'இம்ரான்', 'ಇಮ್ರಾನ್'), vehicle: 'KA 05 JM 1180', lang: 'hi', online: true, status: 'On a delivery', today: { date: today, count: 9, total: 431 } },
      { id: 'r3', name: N('Murugan', 'मुरुगन', 'முருகன்', 'ಮುರುಗನ್'), vehicle: 'KA 03 EV 7702', lang: 'ta', online: true, status: 'Waiting for order', today: { date: today, count: 7, total: 352 } },
      { id: 'r4', name: N('Shivu', 'शिवू', 'சிவு', 'ಶಿವು'), vehicle: 'KA 51 HQ 2290', lang: 'kn', online: true, status: 'At pickup', today: { date: today, count: 11, total: 518 } },
      { id: 'r5', name: N('Arjun', 'अर्जुन', 'அர்ஜுன்', 'ಅರ್ಜುನ್'), vehicle: 'KA 01 AB 9034', lang: 'en', online: false, status: 'Offline', today: { date: today, count: 4, total: 190 } },
    ],
    stores: {
      s1: { name: N('Biryani Junction', 'बिरयानी जंक्शन', 'பிரியாணி ஜங்ஷன்', 'ಬಿರಿಯಾನಿ ಜಂಕ್ಷನ್'), area: N('HSR Layout', 'एचएसआर लेआउट', 'எச்எஸ்ஆர் லேஅவுட்', 'ಎಚ್‌ಎಸ್‌ಆರ್ ಲೇಔಟ್') },
      s2: { name: N('Greenleaf Mart', 'ग्रीनलीफ मार्ट', 'கிரீன்லீஃப் மார்ட்', 'ಗ್ರೀನ್‌ಲೀಫ್ ಮಾರ್ಟ್'), area: N('Koramangala', 'कोरमंगला', 'கோரமங்களா', 'ಕೋರಮಂಗಲ') },
      s3: { name: N('Dosa Corner', 'डोसा कॉर्नर', 'தோசை கார்னர்', 'ದೋಸೆ ಕಾರ್ನರ್'), area: N('Indiranagar', 'इंदिरानगर', 'இந்திராநகர்', 'ಇಂದಿರಾನಗರ') },
      s4: { name: N('Chai Adda', 'चाय अड्डा', 'சாய் அட்டா', 'ಚಾಯ್ ಅಡ್ಡಾ'), area: N('BTM Layout', 'बीटीएम लेआउट', 'பிடிஎம் லேஅவுட்', 'ಬಿಟಿಎಂ ಲೇಔಟ್') },
    },
    customers: {
      c1: { name: N('Kavya', 'काव्या', 'காவ்யா', 'ಕಾವ್ಯ'), lang: 'ta', area: N('Koramangala 4th Block', 'कोरमंगला 4th ब्लॉक', 'கோரமங்களா 4வது பிளாக்', 'ಕೋರಮಂಗಲ 4ನೇ ಬ್ಲಾಕ್'), address: 'Lake View Apartments, Block B, Flat 304' },
      c2: { name: N('Suresh', 'सुरेश', 'சுரேஷ்', 'ಸುರೇಶ್'), lang: 'kn', area: N('HSR Layout Sector 2', 'एचएसआर सेक्टर 2', 'எச்எஸ்ஆர் செக்டர் 2', 'ಎಚ್‌ಎಸ್‌ಆರ್ ಸೆಕ್ಟರ್ 2'), address: 'Sunrise Residency, 2nd floor' },
      c3: { name: N('Priya', 'प्रिया', 'பிரியா', 'ಪ್ರಿಯಾ'), lang: 'en', area: N('Indiranagar 12th Main', 'इंदिरानगर 12th मेन', 'இந்திராநகர் 12வது மெயின்', 'ಇಂದಿರಾನಗರ 12ನೇ ಮೇನ್'), address: 'House 21, 12th Main' },
      c4: { name: N('Arjun', 'अर्जुन', 'அர்ஜுன்', 'ಅರ್ಜುನ್'), lang: 'hi', area: N('BTM Layout 2nd Stage', 'बीटीएम 2nd स्टेज', 'பிடிஎம் 2வது ஸ்டேஜ்', 'ಬಿಟಿಎಂ 2ನೇ ಹಂತ'), address: 'PG Block C, Room 12' },
    },
    // Orders the platform offers, in turn. The first is the demo flow:
    // prepaid with an OTP, then a cash-on-delivery order for a Kannada speaker.
    queue: [
      { store: 's1', customer: 'c1', items: [{ name: 'Chicken Biryani', qty: 2 }, { name: 'Raita', qty: 1 }], pickupKm: 1.2, dropKm: 2.4, payout: 48, payment: { mode: 'prepaid', due: 0 }, otp: '4521', otpRequired: true },
      { store: 's2', customer: 'c2', items: [{ name: 'Atta 5 kg', qty: 1 }, { name: 'Toor dal 1 kg', qty: 1 }, { name: 'Milk 1 L', qty: 2 }, { name: 'Eggs (6)', qty: 2 }, { name: 'Onions 1 kg', qty: 1 }], pickupKm: 0.8, dropKm: 1.9, payout: 42, payment: { mode: 'cod', due: 450 }, otp: '7302', otpRequired: false },
      { store: 's3', customer: 'c3', items: [{ name: 'Masala Dosa', qty: 2 }, { name: 'Filter Coffee', qty: 2 }], pickupKm: 1.5, dropKm: 3.1, payout: 55, payment: { mode: 'prepaid', due: 0 }, otp: '2468', otpRequired: true },
      { store: 's4', customer: 'c4', items: [{ name: 'Masala Chai', qty: 2 }, { name: 'Bun Maska', qty: 2 }], pickupKm: 0.6, dropKm: 1.4, payout: 35, payment: { mode: 'cod', due: 180 }, otp: '1357', otpRequired: false },
    ],
    queueIndex: 0,
    orders: [],
    alerts: [],
    events: [],
    learned: [], // phrases riders taught with "Did you mean …?" (kept across demo resets)
    stats: { deliveries: 0, voiceActions: 0, tapsSaved: 0, messagesOut: 0, messagesIn: 0, bridged: {}, sos: 0, issues: 0, cashCollected: 0 },
    seq: { order: 4520, msg: 0, event: 0, alert: 0 },
  };
}
