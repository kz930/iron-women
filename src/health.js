// Health conditions she mentions ("I have asthma"): a doctor check first, then one plain safety tip.
// Never a diagnosis. Joint problems also point to the text that keeps hard moves out.

const CONDITIONS = [
  ['blood_pressure', /\b(?:high blood pressure|hypertension|bp is high)\b|高血压/, 'With high blood pressure: keep breathing through every move and never hold your breath. Skip very heavy lifts, and stop if you get a headache or feel dizzy.'],
  ['asthma', /\basthma\b|哮喘/, 'With asthma: keep your inhaler close, warm up a little longer, and slow down if you start to wheeze.'],
  ['diabetes', /\bdiabet\w*|\binsulin\b|糖尿病/, 'With diabetes: check your blood sugar before and after a workout, and keep a snack ready in case it drops.'],
  ['heart', /\bheart (?:condition|disease|problem|issue|murmur|failure)|\barrhythmia\b|\bafib\b|心脏病|心脏不好/, 'With a heart condition: please get your doctor\'s OK before any workout. Keep the effort easy, where you can still talk.'],
  ['arthritis', /\barthritis\b|关节炎/, 'With arthritis: gentle, regular movement usually helps. Go easy on sore joints, and tell me which ones, like "bad knees" or "bad wrists", so I keep hard moves off them.'],
  ['scoliosis', /\bscoliosis\b|脊柱侧弯/, 'With scoliosis: strength and core work usually help. Avoid heavy weights on your spine, and text "bad back" if it hurts, so I keep hard back moves out.'],
  ['osteoporosis', /\bosteo(?:porosis|penia)\b|骨质疏松/, 'With osteoporosis: strength work is good for your bones, but skip jumping, deep twists and rounding your back under load. Text "no jumping" and "no crunches" and I will leave them out.'],
  ['pcos', /\bpcos\b|多囊/, 'With PCOS: regular strength training and balanced meals with protein and fiber can really help how you feel.'],
  ['thyroid', /\b(?:hypo|hyper)thyroid\w*|\bthyroid\b|甲状腺/, 'With a thyroid condition: energy can go up and down, so it is fine to keep some days light. Text STRETCH on tired days.'],
  ['epilepsy', /\bepilep\w*|\bseizures?\b|癫痫/, 'With epilepsy: train with someone nearby when you can, and skip anything where a fall could hurt you.'],
  ['migraine', /\bmigraines?\b|偏头痛/, 'With migraines: drink water, eat before you train, and skip a workout during an attack.'],
];
const HAS = /\b(?:i have|i've got|i got|diagnosed with|i suffer from|i live with|i'm|i am|my)\b|我有|有/;

export function healthNote(text) {
  const t = String(text ?? '').toLowerCase();
  if (!HAS.test(t) && t.split(/\s+/).length > 3) return null;
  const found = CONDITIONS.filter(([, re]) => re.test(t));
  if (!found.length) return null;
  return {
    intent: 'health_note',
    text: `Thanks for telling me 💛 Please check with your doctor that exercise is OK for you, and stop if anything feels wrong.\n${found.map(([, , tip]) => tip).join('\n')}\nWhen you're ready, text your time and place, like "20 min at home".`,
  };
}
