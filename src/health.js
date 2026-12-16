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
  ['surgery', /\b(?:acl|meniscus|knee|hip|shoulder|back|spine|ankle) (?:surgery|replacement|reconstruction)\b|\b(?:recovering from|after) (?:my |a |an )?(?:\w+ )?surgery\b|\bpost[- ]?op\b|手术/, 'After surgery: your surgeon\'s and physical therapist\'s plan comes first. Ask them which moves are OK, and stop anything that hurts the area.'],
  ['plantar', /\bplantar fasci\w*|\bheel pain\b|足底筋膜/, 'With plantar fasciitis: skip jumping, stretch your calves daily, and roll your foot on a cold bottle after a workout. Supportive shoes help.'],
  ['shin', /\bshin splints?\b|胫骨/, 'With shin splints: cut back on running for a while, skip jumping, and build up slowly again. Calf raises help strengthen your lower legs.'],
  ['diastasis', /\bdiastasis(?: recti)?\b|\b(?:ab|abdominal) separation\b|腹直肌分离/, 'With ab separation (diastasis recti): a pelvic floor physical therapist can check it and guide you. Breathe out as you lift, and stop if your belly domes or bulges.'],
  ['disc', /\b(?:herniated|bulging|slipped|ruptured) discs?\b|\bsciatica\b|椎间盘突出|坐骨神经/, 'With a disc problem or sciatica: skip heavy lifting, deep forward bends, sit-ups and twists. Keep your back long and stop if pain shoots down your leg.'],
  ['hypermobility', /\bhypermobil\w*|\bhypermobile\b|\b(?:eds|ehlers[- ]danlos)\b|\bdouble[- ]jointed\b/, 'With hypermobility: build strength slowly and stay in a middle range. Don\'t push stretches to the end, and keep knees and elbows soft, not locked.'],
  ['fibromyalgia', /\bfibromyalgia\b|\bfibro\b|\bchronic fatigue\b|\bme\/cfs\b|纤维肌痛/, 'With fibromyalgia or chronic fatigue: start very short and gentle, like 10 minutes, and rest on flare days. Slow and steady beats pushing hard. STRETCH is a good start.'],
  ['endometriosis', /\bendometriosis\b|\badenomyosis\b|子宫内膜异位/, 'With endometriosis: gentle movement can ease pain for some women. Go lighter on painful days, STRETCH or a walk counts. Text "cycle" if you want workouts that follow your cycle.'],
  ['autoimmune', /\blupus\b|\brheumatoid\b|\bmultiple sclerosis\b|\bcrohn'?s\b|\bcolitis\b|红斑狼疮/, 'With an autoimmune condition: energy can change day to day, so keep tired or flare days light, like STRETCH or a short walk. Stay cool and drink water.'],
  ['anemia', /\ban(?:a)?emi(?:a|c)\b|\blow iron\b|\biron deficien\w*|贫血/, 'With anemia or low iron: you may tire faster, so keep the effort moderate and stop if you feel dizzy or short of breath. Iron foods help: red meat, beans, lentils, spinach, with some vitamin C.'],
  ['tendon', /\btendon(?:itis|initis|opathy)\b|\btennis elbow\b|\bgolfer'?s elbow\b|\bcarpal tunnel\b|\bbursitis\b|肌腱炎|网球肘/, 'With tendonitis or a sore tendon: rest it from moves that hurt, and skip heavy gripping and pushing for now. Ice for 15 minutes can help. A physical therapist can give you exercises that heal it.'],
  ['migraine', /\bmigraines?\b|偏头痛/, 'With migraines: drink water, eat before you train, and skip a workout during an attack.'],
];
const HAS = /\b(?:i have|i've got|i got|i get|i keep getting|diagnosed with|i suffer from|i live with|i'm|i am|my)\b|我有|有/;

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
