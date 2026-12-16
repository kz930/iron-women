// Optional daily calorie and protein target.
// Mifflin-St Jeor (female): 10 × kg + 6.25 × cm − 5 × age − 161, times an activity factor.
// Safety: deficit capped at 25%, never below 1,200 or resting needs, no deficit when BMI is
// already low, and no calorie target at all under 18.

const num = (s) => Number(String(s).replace(',', '.'));

// Reads height, weight and age from a message like "165 cm, 60 kg, 25" or "5'5, 130 lb, 25 years".
export function parseBody(text, known = {}) {
  let t = String(text).toLowerCase().replace(/[’`]/g, "'").replace(/[”″]/g, '"');
  const out = {};
  const take = (re, fn) => {
    const m = t.match(re);
    if (!m) return;
    const v = fn(m);
    if (v != null) { Object.assign(out, v); t = t.replace(m[0], ' '); }
  };
  // Height
  take(/(\d)\s*(?:'|ft|feet|foot)\s*(\d{1,2})?\s*(?:"|in(?:ches)?)?/, (m) => {
    const cm = (Number(m[1]) * 12 + Number(m[2] ?? 0)) * 2.54;
    return cm >= 120 && cm <= 220 ? { heightCm: Math.round(cm) } : null;
  });
  if (!out.heightCm) take(/(\d{3}(?:[.,]\d)?)\s*cm\b/, (m) => (num(m[1]) >= 120 && num(m[1]) <= 220 ? { heightCm: Math.round(num(m[1])) } : null));
  if (!out.heightCm) take(/\b(1[.,]\d{1,2})\s*m\b/, (m) => ({ heightCm: Math.round(num(m[1]) * 100) }));
  // Weight
  take(/(\d{2,3}(?:[.,]\d)?)\s*(?:kg|kgs|kilos?|kilograms?)\b/, (m) => (num(m[1]) >= 30 && num(m[1]) <= 250 ? { weightKg: num(m[1]) } : null));
  if (!out.weightKg) take(/(\d{2,3}(?:[.,]\d)?)\s*(?:lb|lbs|pounds?)\b/, (m) => (num(m[1]) >= 66 && num(m[1]) <= 550 ? { weightKg: Math.round(num(m[1]) * 0.4536 * 10) / 10 } : null));
  // Age
  take(/(?:age|aged|i'?m|i am)\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:y\/?o|yrs?|years?(?: old)?)\b/, (m) => {
    const a = Number(m[1] ?? m[2]);
    return a >= 10 && a <= 99 ? { age: a } : null;
  });
  // Height in feet with a bare weight ("5'6, 150, 28"): the weight is in pounds.
  if (out.heightCm && /\d\s*(?:'|ft|feet|foot)/.test(String(text)) && !out.weightKg && !known.weightKg) {
    const lb = (t.match(/\b\d{2,3}\b/g) ?? []).map(Number).find((n) => n >= 80 && n <= 450);
    if (lb) { out.weightKg = Math.round(lb * 0.4536 * 10) / 10; t = t.replace(new RegExp(`\\b${lb}\\b`), ' '); }
  }
  // Bare numbers: a height in cm (130 to 220) or an age (10 to 99), when the unit was left out.
  for (const n of (t.match(/\b\d{2,3}\b/g) ?? []).map(Number)) {
    if (!out.heightCm && !known.heightCm && n >= 130 && n <= 220) out.heightCm = n;
    else if (!out.age && !known.age && n >= 10 && n <= 99 && (out.weightKg || out.heightCm || known.weightKg || known.heightCm)) out.age = n;
  }
  return out;
}

export function activityFactor(days) {
  if (!days || days <= 1) return 1.3;
  if (days <= 2) return 1.375;
  if (days <= 4) return 1.55;
  return 1.725;
}

const round = (n, step) => Math.round(n / step) * step;
const PROTEIN_PER_KG = { fat_loss: 1.6, muscle: 1.8, strength: 1.8, health: 1.2 };

// How fast: calories a day under (fat loss) or over (muscle) what you burn.
// About 7,700 calories ≈ 1 kg of body fat. Fat loss is also capped at 25% under, and muscle gain
// stays small, because a bigger surplus mostly adds fat.
export const PACES = {
  fat_loss: { gentle: 250, steady: 450, faster: 650 },
  muscle: { gentle: 150, steady: 300, faster: 450 },
};
export const PACE_LABEL = { gentle: 'Gentle', steady: 'Steady', faster: 'Faster' };
export const KCAL_MIN = 1200;
export const KCAL_MAX = 4500;

export function computeTargets({ heightCm, weightKg, age, days, goal, pace = null, goalKg = null, customKcal = null }) {
  const bmi = Math.round((weightKg / (heightCm / 100) ** 2) * 10) / 10;
  if (age < 18) return { minor: true, bmi };
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  const maintain = bmr * activityFactor(days);
  const floor = Math.max(bmr, KCAL_MIN);
  let kcal = maintain;
  let note = '';
  let usedPace = null;
  if (goal === 'fat_loss') {
    if (bmi < 20) {
      note = "Your weight is already on the lighter side, so I set this to maintain, not lose. Getting stronger will still change how you look and feel.";
    } else if (pace && PACES.fat_loss[pace]) {
      usedPace = pace;
      const want = maintain - Math.min(PACES.fat_loss[pace], maintain * 0.25);
      kcal = Math.max(want, floor);
      note = kcal > want + 25
        ? `I kept it at ${(Math.round(kcal / 50) * 50).toLocaleString('en-US')} so you still eat enough to fuel your body. Going lower costs muscle and energy.`
        : pace === 'faster'
          ? 'Faster works best for a few weeks at a time. If you feel tired, hungry or your sleep or period changes, switch to STEADY.'
          : pace === 'gentle'
            ? 'Slow and easy to keep up. Your energy and muscle stay protected.'
            : 'Steady progress you can keep up, without losing your energy or muscle.';
    } else {
      kcal = Math.max(maintain * 0.85, floor);
      note = "That's a gentle deficit, about 15% under what you burn. Slow and steady keeps your energy up and your muscle on.";
    }
  } else if (goal === 'muscle') {
    if (pace && PACES.muscle[pace]) {
      usedPace = pace;
      kcal = maintain + PACES.muscle[pace];
      note = pace === 'faster'
        ? 'A bigger surplus builds muscle a bit faster, and adds some fat along the way.'
        : 'A small surplus gives your muscles what they need to grow, with little extra fat.';
    } else {
      kcal = maintain * 1.1;
      note = 'A small surplus (about 10% over what you burn) gives your muscles what they need to grow.';
    }
  } else {
    note = 'This is about what you burn, so your energy stays steady for training.';
  }
  const protein = round(weightKg * (PROTEIN_PER_KG[goal] ?? 1.4), 5);
  let custom = false;
  if (customKcal) {
    custom = true;
    kcal = customKcal;
    note = customKcal < bmr
      ? "That's your own goal. It's below what your body uses at rest, so keep protein high and check in with how you feel."
      : "That's your own goal ✅";
  }
  const out = { kcal: round(kcal, 50), protein, bmi, maintain: round(maintain, 50), note, pace: usedPace, custom };
  // Weekly change and, with a goal weight, roughly how long it takes.
  const diff = out.kcal - out.maintain;
  if ((goal === 'fat_loss' || goal === 'muscle') && Math.abs(diff) >= 100) {
    out.perWeekKg = Math.round((Math.abs(diff) * 7 / 7700) * 10) / 10;
    if (goal === 'muscle') out.perWeekKg = Math.min(out.perWeekKg, 0.3); // most of a big surplus isn't muscle
    if (goalKg && out.perWeekKg > 0) {
      const gap = goal === 'fat_loss' ? weightKg - goalKg : goalKg - weightKg;
      if (gap > 0) out.weeks = Math.ceil(gap / out.perWeekKg);
    }
  }
  if (goalKg) out.goalKg = goalKg;
  return out;
}

// "1", "steady", "lose 5 kg", "goal 55kg", "get to 120 lb", "2, goal 58 kg".
export function parsePace(text) {
  let t = String(text).toLowerCase();
  const out = {};
  const kg = t.match(/(\d{1,3}(?:[.,]\d)?)\s*(kg|kgs|kilos?|lb|lbs|pounds?)\b/);
  if (kg) {
    let v = Number(kg[1].replace(',', '.'));
    if (/^(lb|lbs|pound)/.test(kg[2])) v = Math.round(v * 0.4536 * 10) / 10;
    out.amountKg = v;
    out.relative = /\b(lose|drop|gain|put on|add)\b/.test(t) && !/\b(to|reach|get to|goal|target)\b/.test(t);
    t = t.replace(kg[0], ' ');
  }
  const m = t.match(/\b(?:([1-3])|(gentle|gentler|slow|slower|easy|easier|steady|normal|medium|moderate|fast|faster|quick|quicker|aggressive))\b/);
  if (m) {
    const w = m[1] ?? m[2];
    out.pace = /^(1|gentle|gentler|slow|slower|easy|easier)$/.test(w) ? 'gentle' : /^(2|steady|normal|medium|moderate)$/.test(w) ? 'steady' : 'faster';
  }
  return Object.keys(out).length ? out : null;
}

// "my calories 1800", "set calories to 1,800", "calorie goal 1800", "1800 calories a day".
export function parseCustomKcal(text) {
  const t = String(text).toLowerCase().replace(/(\d),(\d{3})/, '$1$2');
  const m = t.match(/^(?:set |change )?(?:my )?(?:daily )?(?:calories?|calorie (?:goal|target)|cal goal|goal calories)\s*(?:to|=|:|at|is)?\s*(\d{3,4})\b/)
    ?? t.match(/^(?:i want |set (?:it )?to |make it )?(\d{3,4})\s*(?:cal|cals|calories|kcal)\s*(?:a|per|each|every)?\s*day\b/)
    ?? t.match(/^(?:set|make) (?:it|my goal) (?:to )?(\d{3,4})\b/);
  return m ? Number(m[1]) : null;
}

const GOAL_WORDS = { fat_loss: 'losing fat', muscle: 'building muscle', strength: 'getting stronger', health: 'feeling healthier' };

export function formatTargets(t, { goal, days }) {
  if (t.minor) {
    return "Since you're under 18, I won't set a calorie target. Growing bodies need plenty of food: eat regular meals with protein, and a doctor can help with specific goals.";
  }
  return [
    'Your daily target 🍽️',
    `• About ${t.kcal.toLocaleString('en-US')} calories`
      + (t.maintain - t.kcal >= 100 ? ` (you burn about ${t.maintain.toLocaleString('en-US')}, so ~${(t.maintain - t.kcal).toLocaleString('en-US')} less each day)` : '')
      + (t.kcal - t.maintain >= 100 ? ` (you burn about ${t.maintain.toLocaleString('en-US')}, so ~${(t.kcal - t.maintain).toLocaleString('en-US')} more each day)` : ''),
    t.protein ? `• About ${t.protein} g protein` : '',
    `(For ${GOAL_WORDS[goal] ?? 'staying healthy'}${t.pace && !t.custom ? `, ${PACE_LABEL[t.pace].toLowerCase()} pace` : ''}, with ${days ?? 3} training days a week.)`,
    t.perWeekKg && !t.custom ? `📈 About ${t.perWeekKg} kg (${Math.round(t.perWeekKg * 2.2 * 10) / 10} lb) ${goal === 'fat_loss' ? 'lost' : 'gained'} a week${t.weeks ? `, so ${t.goalKg} kg in roughly ${t.weeks} weeks` : ''}.` : '',
    t.note,
    `BMI ${t.bmi}: only a rough guide, since it can't tell muscle from fat.`,
    t.custom ? 'Text CALORIES AUTO to go back to my suggestion.' : 'Want a different number? Text e.g. MY CALORIES 1800' + (goal === 'fat_loss' || goal === 'muscle' ? ', or PACE to change how fast.' : '.'),
    'Text HIDE CALORIES anytime to stop seeing numbers, or DELETE MY DATA to erase your height, weight and age.',
  ].filter(Boolean).join('\n');
}

export function describeMissing(b) {
  const miss = [!b.heightCm && 'height', !b.weightKg && 'weight (with kg or lb)', !b.age && 'age'].filter(Boolean);
  return miss.length ? miss.join(', ').replace(/, ([^,]*)$/, ' and $1') : '';
}

// "I'm 5'4, 140 lb, 30" sent any time: height, weight and age all there, with units.
export function fullBodyStats(t) {
  const text = String(t ?? '').toLowerCase();
  if (!/\b(cm|kg|kgs|lb|lbs|pounds?|kilos?)\b|\d\s*'|\bft\b|\bfeet\b|厘米|公斤|斤|米/.test(text)) return null;
  const b = parseBody(text, {});
  return b.heightCm && b.weightKg && b.age ? b : null;
}
