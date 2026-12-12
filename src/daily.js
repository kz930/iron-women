// Daily rhythm: food log (eating out or the planned meals), reminder settings and local times.

import { parseEatOut, describeItem } from './eatout.js';
import { recipeById } from './food.js';
import { recordFood, undoFood, guessMeal } from './moves.js';

export const DEFAULT_MORNING = 8 * 60; // 8:00 am
export const DEFAULT_EVENING = 21 * 60; // 9:00 pm

// ---------- Local time in the user's time zone
export function localTime(now, tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
  }).formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute), weekday: parts.weekday };
}

export function fmtClock(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

// "7", "7:30", "7.30am", "19:00", "9pm". Without am/pm, mornings read as am and evenings as pm.
export function parseClock(text, { evening = false } = {}) {
  const m = String(text).toLowerCase().match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\b/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h > 23 || min > 59) return null;
  const ap = m[3]?.[0];
  if (ap === 'p' && h < 12) h += 12;
  else if (ap === 'a' && h === 12) h = 0;
  else if (!ap && evening && h >= 1 && h < 12) h += 12;
  return h * 60 + min;
}

const ZONES = [
  [/pacific|\bpst\b|\bpt\b|los angeles|\bla\b|san francisco|\bsf\b|seattle|california|portland|vegas/, 'America/Los_Angeles'],
  [/mountain|\bmst\b|denver|phoenix|arizona|utah|salt lake/, 'America/Denver'],
  [/central|\bcst\b|chicago|texas|houston|dallas|austin|minneapolis/, 'America/Chicago'],
  [/eastern|\best\b|new york|\bnyc\b|boston|miami|atlanta|\bdc\b|washington|philadelphia|toronto/, 'America/New_York'],
  [/hawaii|honolulu/, 'Pacific/Honolulu'],
  [/alaska/, 'America/Anchorage'],
  [/london|\buk\b|england/, 'Europe/London'],
  [/china|shanghai|beijing|hong kong|taiwan|taipei|singapore/, 'Asia/Shanghai'],
];
export const ZONE_NAMES = {
  'America/Los_Angeles': 'Pacific time', 'America/Denver': 'Mountain time', 'America/Chicago': 'Central time',
  'America/New_York': 'Eastern time', 'Pacific/Honolulu': 'Hawaii time', 'America/Anchorage': 'Alaska time',
  'Europe/London': 'UK time', 'Asia/Shanghai': 'China time',
};
export function parseZone(text) {
  const t = String(text).toLowerCase();
  const hit = ZONES.find(([re]) => re.test(t));
  if (hit) return hit[1];
  const iana = String(text).match(/\b[A-Z][a-z]+\/[A-Za-z_]+\b/)?.[0];
  if (iana) { try { new Intl.DateTimeFormat('en-US', { timeZone: iana }); return iana; } catch { /* not a zone */ } }
  return null;
}

export function reminderState(state) {
  return (state.reminders ??= { on: false, morning: DEFAULT_MORNING, evening: DEFAULT_EVENING, tz: null, sent: {} });
}

// ---------- Food log for today
export function todaysLog(state, date) {
  if (state.foodLog?.date !== date) state.foodLog = { date, entries: [] };
  return state.foodLog;
}

const n = (x) => Math.round(x).toLocaleString('en-US');

export function logItems(state, items, { date, source = 'estimate', meal = null }) {
  const log = todaysLog(state, date);
  const entries = items.map((i) => ({ name: describeItem(i), kcal: i.kcal, protein: i.protein, source }));
  log.entries.push(...entries);
  recordFood(state, date, entries.map((e) => ({ ...e, ...(meal ? { meal } : {}) })));
  log.entries = log.entries.slice(-30);
  return logReply(state, items);
}

export function logTotals(state) {
  const e = state.foodLog?.entries ?? [];
  return { kcal: e.reduce((s, x) => s + x.kcal, 0), protein: e.reduce((s, x) => s + x.protein, 0), count: e.length };
}

function logReply(state, items) {
  const hide = state.profile?.hideNumbers;
  const names = items.map(describeItem).join(' + ');
  if (hide) return `📝 Logged: ${names} ✅ It'll be in your evening summary.\nText UNDO if that's wrong.`;
  const k = items.reduce((s, i) => s + i.kcal, 0), p = items.reduce((s, i) => s + i.protein, 0);
  const tot = logTotals(state);
  const target = state.profile?.targets && !state.profile.targets.minor ? state.profile.targets : null;
  const lines = [`📝 Logged: ${names} (~${n(k)} cal, ${p} g protein)`];
  if (target) {
    lines.push(`Today so far: ${n(tot.kcal)} of ${n(target.kcal)} cal · ${tot.protein}${target.protein ? ` of ${target.protein}` : ''} g protein.`);
    const left = target.kcal - tot.kcal;
    if (left > 0) lines.push(`About ${n(left)} cal left today.`);
    else lines.push("You're a bit over today, and that's okay: one meal doesn't undo your progress. Keep the next one light, with protein and veggies.");
  } else {
    lines.push(`Today so far: about ${n(tot.kcal)} cal · ${tot.protein} g protein.`);
  }
  lines.push('(Estimates: restaurant portions vary.) Text UNDO if that\'s wrong.');
  return lines.join('\n');
}

const EAT_WORDS = /\b(i had|i've had|ive had|i ate|i just ate|just ate|ate|had|ordered|grabbed|i got|eating|drank|i drank)\b|^(breakfast|lunch|dinner|snack)\s*(was|:)/;
const NOT_EATING = /workout|\btrain|exercise|\bmins?\b|minutes|\bgym\b|\bhave\b|great day|good day|bad day|fun|time|enough|done|finished|too (easy|hard)/;

// Returns { intent, text } for food logging, or null when the message is not about what they ate.
export function handleFoodLog(state, t, { date }) {
  if (/^(undo|oops|wrong|delete last|remove last)\b/.test(t)) {
    const log = todaysLog(state, date);
    const gone = log.entries.pop();
    if (gone) undoFood(state, date);
    return { intent: 'eatlog_undo', text: gone ? `Removed: ${gone.name} ✅` : 'Nothing to undo today.' };
  }
  if (!EAT_WORDS.test(t) || NOT_EATING.test(t)) return null;

  // "I ate my lunch" / "had the dinner": the planned meal from MEALS.
  const planned = t.match(/\b(?:ate|had)\s+(?:my |the |today'?s )?(breakfast|lunch|dinner|snack)\b(?!\s+(?:at|out|with))/);
  const items = parseEatOut(t);
  const meal = guessMeal(t);
  if (planned && !items.length) {
    const r = state.food?.plan ? recipeById(state.food.plan[planned[1]]) : null;
    if (r) return { intent: 'eatlog', text: logItems(state, [{ name: r.name, kcal: r.kcal, protein: r.protein, qty: 1 }], { date, source: 'plan', meal: planned[1] }) };
    return { intent: 'eatlog_ask', text: `What did you have for ${planned[1]}? For example: "a chicken burrito and a latte".` };
  }
  if (items.length) return { intent: 'eatlog', text: logItems(state, items, { date, meal }) };
  // Something we don't know: the app may ask the AI for an estimate. This is the fallback reply.
  return { intent: 'eatlog_ai', text: "I couldn't estimate that one. Try naming the dish and size, like \"a chicken burrito and a latte\" or \"2 slices of pizza\"." };
}
