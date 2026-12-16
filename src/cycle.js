// Cycle-aware coaching: from the first day of her last period, which phase is she in today,
// and what that means for training and food. General guidance, not medical advice.

export const DEFAULT_LEN = 28;
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const DAY = 86400000;
const toDate = (s) => new Date(s + 'T12:00:00Z');
const iso = (d) => d.toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / DAY);

const PERIOD_RE = /\b(?:(?:my )?period (?:started|start(?:s|ed)? on|came|began|is here)|got my period|started my period|first day of (?:my )?period|i'?m on my period|on my period|day \d{1,2} of (?:my )?period)\b/;

// "yesterday", "3 days ago", "dec 3", "3 dec", "12/3", or today. 'too_old' past 60 days.
function parseWhen(t, today) {
  const year = Number(today.slice(0, 4));
  let d = null;
  const dayN = t.match(/\bday (\d{1,2}) of (?:my )?period\b/);
  const ago = dayN ? [null, String(Number(dayN[1]) - 1)] : t.match(/(\d{1,2})\s*days?\s*ago/);
  const named = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(\d{1,2})\b|\b(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/);
  const slash = t.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (/\byesterday\b/.test(t)) d = iso(new Date(toDate(today) - DAY));
  else if (ago) d = iso(new Date(toDate(today) - Number(ago[1]) * DAY));
  else if (named) {
    const mon = MONTHS[named[1] ?? named[4]];
    const day = Number(named[2] ?? named[3]);
    d = iso(new Date(Date.UTC(year, mon, day, 12)));
  } else if (slash) d = iso(new Date(Date.UTC(year, Number(slash[1]) - 1, Number(slash[2]), 12)));
  else d = today;
  if (d > today) d = iso(new Date(Date.UTC(year - 1, Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)), 12))); // "dec 30" said in January
  const back = daysBetween(d, today);
  return back >= 0 && back <= 60 ? d : 'too_old';
}

// "period started", "got my period yesterday", "period started dec 3", "period started 12/3", "3 days ago"
export function parsePeriodStart(t, today) {
  if (!PERIOD_RE.test(t) || END_RE.test(t)) return null;
  return parseWhen(t, today);
}

// "period ended", "my period is over", "period stopped yesterday", "period finished 2 days ago"
const END_RE = /\b(?:(?:my )?period(?:'s| is| has)? (?:ended|end(?:s|ed)? on|is over|over|finished|stopped|done|gone|went away)|(?:my )?period (?:just )?(?:ended|stopped|finished)|end of (?:my )?period|no more period)\b/;
export function parsePeriodEnd(t, today) {
  if (!END_RE.test(t)) return null;
  return parseWhen(t, today);
}

// "my cycle is 30 days", "cycle length 26", "cycle 32"
export function parseCycleLength(t) {
  const m = t.match(/\bcycle(?: length)?(?: is)?(?: about)?\s*(\d{2})\b|\b(\d{2})[- ]day cycle\b/);
  if (!m) return null;
  const n = Number(m[1] ?? m[2]);
  return n >= 21 && n <= 40 ? n : 'bad';
}

export const PHASES = {
  period: {
    label: 'Period', emoji: '🩸', level: -1,
    train: 'Energy can be lower, so today is lighter. Walking, mobility and easy strength all count. Skip anything that feels bad.',
    food: 'Iron helps now: spinach, beans, lentils, red meat or tofu. Warm drinks and enough water too.',
  },
  follicular: {
    label: 'Follicular', emoji: '🌱', level: 0,
    train: 'Energy usually rises after your period. A great time to push a bit harder or try heavier sets.',
    food: 'Normal eating. Protein with each meal helps you build.',
  },
  ovulation: {
    label: 'Ovulation', emoji: '✨', level: 0,
    train: 'Often your strongest days. Go for it, and warm up well: joints can be a bit looser now.',
    food: 'Normal eating. Keep protein up.',
  },
  luteal: {
    label: 'Luteal', emoji: '🌙', level: 0,
    train: 'Steady training works well. Feeling tired or bloated is normal. Go lighter if you need to.',
    food: 'Your body burns a little more now (often 100–300 cal a day), so a bit more food and some cravings are normal. Add a snack with protein.',
  },
  premenstrual: {
    label: 'Late luteal', emoji: '🌙', level: -1,
    train: 'Your period is likely in a few days. Lighter sessions, walks or yoga are great if energy is low.',
    food: 'A bit more food is normal now. Magnesium-rich foods (nuts, dark chocolate, leafy greens) may help with cramps and mood.',
  },
};

// Which phase on `date`. Null if she hasn't set a start date or turned it off.
export function cyclePhase(cycle, date) {
  if (!cycle?.on || !cycle.start) return null;
  const len = cycle.len ?? DEFAULT_LEN;
  const since = daysBetween(cycle.start, date);
  if (since < 0) return null;
  const day = (since % len) + 1;
  const ov = len - 14; // ovulation day, about 14 days before the next period
  const bleed = cycle.periodLen ?? 5;
  const key = day <= bleed ? 'period' : day < ov - 1 ? 'follicular' : day <= ov + 1 ? 'ovulation' : day > len - 4 ? 'premenstrual' : 'luteal';
  const nextIn = len - day + 1;
  return { key, day, len, nextIn, periodLen: bleed, periodSet: cycle.periodLen != null, stale: since >= len * 2, ...PHASES[key] };
}

export function phaseLine(p) {
  return `${p.emoji} Cycle day ${p.day} (${p.label.toLowerCase()}${p.key === 'period' ? '' : `, period in about ${p.nextIn} days`})`;
}

export function cycleReport(p) {
  return [
    phaseLine(p),
    `🏋️ ${p.train}`,
    `🍽️ ${p.food}`,
    p.key === 'period' && !p.periodSet ? 'When it ends, text "period ended" so I know how long yours lasts.' : null,
    p.stale ? 'It\'s been a while since you told me your period date. Text "period started" when the next one comes so I stay accurate.' : null,
  ].filter(Boolean).join('\n');
}

export const CYCLE_NOTE = 'General guidance, not medical advice. Cycles vary; hormonal birth control or pregnancy can change this. Text CYCLE OFF anytime.';

export const CYCLE_HOW = 'I can fit your workouts and food to your cycle 🌙\n' +
  'Text the first day of your last period, like "period started Dec 3" (or just "period started" if it\'s today).\n' +
  'When it ends, text "period ended". Different cycle length? Text "my cycle is 30 days". It stays private between us.';
