// Daily rhythm: food log (eating out or the planned meals), reminder settings and local times.

import { parseEatOut, describeItem, unknownFood } from './eatout.js';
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

// "last night", "yesterday", "昨晚": food that belongs on yesterday's day.
export const PAST_FOOD = /\b(?:last night|yesterday)\b|昨晚|昨天/;
export const dayBefore = (date) => new Date(Date.parse(`${date}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);

export function logItems(state, items, { date, source = 'estimate', meal = null, past = false }) {
  if (past) {
    // Yesterday's food goes on yesterday's day only; today's total stays as it is.
    const day = dayBefore(date);
    recordFood(state, day, items.map((i) => ({ name: describeItem(i), kcal: i.kcal, protein: i.protein, source, ...(meal ? { meal } : {}) })));
    const k = items.reduce((s, i) => s + i.kcal, 0), p = items.reduce((s, i) => s + i.protein, 0);
    return `📝 Logged for yesterday: ${items.map(describeItem).join(' + ')}${state.profile?.hideNumbers ? '' : ` (~${n(k)} cal, ${p} g protein)`}\nToday's total is not changed. One day never ruins progress 💛`;
  }
  const log = todaysLog(state, date);
  const entries = items.map((i) => ({ name: describeItem(i), kcal: i.kcal, protein: i.protein, source }));
  log.entries.push(...entries);
  recordFood(state, date, entries.map((e) => ({ ...e, ...(meal ? { meal } : {}) })));
  state.lastLog = { date, n: entries.length };
  state.lastEntry = { kind: 'food', date };
  // How many items each message logged today, so UNDO takes a whole message back.
  if (state.logSizes?.date !== date) state.logSizes = { date, sizes: [] };
  state.logSizes.sizes = [...state.logSizes.sizes, entries.length].slice(-30);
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

const EAT_WORDS = /\b(i had|i've had|ive had|i ate|i just ate|just ate|ate|had|ordered|grabbed|i got|eating|drank|i drank)\b|^(breakfast|lunch|dinner|snack)\s*(was|:)|^(?:a |an |my |one |two |\d )?(?:iced |hot |black )?(?:coffee|latte|cappuccino|tea|matcha|smoothie|protein shake)(?: with [a-z ]{2,20})?[.!]*$/;
const NOT_EATING = /workout|\btrain|exercise|\bmins?\b|minutes|\bgym\b|\bhave\b|great day|good day|bad day|fun|time|enough|done|finished|too (easy|hard)/;

// Returns { intent, text } for food logging, or null when the message is not about what they ate.
// "how many calories today", "what did I eat today", "今天吃了多少卡", "今天的热量"
export const CAL_Q = /\b(how many|how much|total|my|today'?s?)\b.*\b(calories|cals?|kcal|protein)\b|\b(calories|cals?|kcal)\b.*\b(today|so far)\b|\bwhat (did|have) i (eat|eaten|had)\b|\b(food log|my food|what i ate)\b|吃了多少|多少卡|卡路里|热量|今天吃了什么|吃了啥/;
const ZH_EAT = /(吃了|喝了|早餐|午餐|晚餐|早饭|午饭|晚饭|宵夜|零食)/;

export function todaySoFar(state, date) {
  const log = todaysLog(state, date);
  const hide = state.profile?.hideNumbers;
  if (!log.entries.length) return 'Nothing logged yet today. Tell me what you ate, like "2 eggs and toast for breakfast", or send a photo of your plate.';
  const tot = logTotals(state);
  const target = state.profile?.targets && !state.profile.targets.minor ? state.profile.targets : null;
  const lines = ['🍽️ Today so far:', ...log.entries.map((e) => `• ${e.name}${hide ? '' : ` (~${n(e.kcal)} cal)`}`)];
  if (!hide) {
    lines.push('', `Total: ~${n(tot.kcal)} cal · ${tot.protein} g protein`);
    if (target) lines.push(target.kcal - tot.kcal > 0 ? `About ${n(target.kcal - tot.kcal)} cal left of your ${n(target.kcal)}.` : `That's around your ${n(target.kcal)} target for today.`);
  }
  lines.push('Text DASHBOARD for your week and month.');
  return lines.join('\n');
}

export function handleFoodLog(state, t, { date }) {
  const relabel = relabelMeal(state, t, date);
  if (relabel) return relabel;
  if (CAL_Q.test(t) && !/\b(burn|burned|burnt)\b/.test(t)) return { intent: 'eatlog_today', text: todaySoFar(state, date) };
  if (/^(undo|oops|wrong|delete last|remove last)\b/.test(t)) {
    const log = todaysLog(state, date);
    // The whole last message: "2 eggs and toast" is 2 items, and UNDO takes both back.
    const last = state.logSizes?.date === date ? state.logSizes.sizes.pop() ?? 1 : 1;
    const gone = log.entries.splice(-Math.max(1, Math.min(last, log.entries.length)));
    for (let i = 0; i < gone.length; i += 1) undoFood(state, date);
    delete state.lastLog;
    return { intent: 'eatlog_undo', text: gone.length ? `Removed: ${gone.map((g) => g.name).join(' + ')} ✅` : 'Nothing to undo today.' };
  }
  if (/^(?:换|换个|换一个|换掉)(?:早餐|早饭|午餐|午饭|晚餐|晚饭|加餐)$/.test(t)) return null; // "换晚餐": swap a planned meal, not a log
  const zh = ZH_EAT.test(t);
  if (!zh && (!EAT_WORDS.test(t) || NOT_EATING.test(t))) return null;

  // "I ate my lunch" / "had the dinner": the planned meal from MEALS.
  const planned = t.match(/\b(?:ate|had)\s+(?:my |the |today'?s )?(breakfast|lunch|dinner|snack)\b(?!\s+(?:at|out|with))/);
  const items = parseEatOut(t);
  const meal = guessMeal(t);
  if (planned && !items.length) {
    const r = state.food?.plan ? recipeById(state.food.plan[planned[1]]) : null;
    if (r) return { intent: 'eatlog', text: logItems(state, [{ name: r.name, kcal: r.kcal, protein: r.protein, qty: 1 }], { date, source: 'plan', meal: planned[1] }) };
    return { intent: 'eatlog_ask', text: `What did you have for ${planned[1]}? For example: "a chicken burrito and a latte".` };
  }
  // Some dishes known, some not ("a big mac and fries"): the app asks the AI for the whole message, and logs the known part if that fails.
  if (items.length && !zh && unknownFood(t)) return { intent: 'eatlog_ai', text: "I couldn't estimate that one. Try naming the dish and size, like \"a chicken burrito and a latte\" or \"2 slices of pizza\"." };
  if (items.length) return { intent: 'eatlog', text: logItems(state, items, { date, meal, past: PAST_FOOD.test(t) }) };
  // Something we don't know: the app may ask the AI for an estimate. This is the fallback reply.
  return { intent: 'eatlog_ai', text: "I couldn't estimate that one. Try naming the dish and size, like \"a chicken burrito and a latte\" or \"2 slices of pizza\"." };
}

// "It is dessert. Not any meals.", "that was lunch", "这是甜点": change the meal of what was just logged.
const MEAL_LABEL = { dessert: 'dessert', desert: 'dessert', sweets: 'dessert', breakfast: 'breakfast', brunch: 'breakfast', lunch: 'lunch', dinner: 'dinner', supper: 'dinner', snack: 'snack' };
const ZH_LABEL = { 甜点: 'dessert', 甜品: 'dessert', 早餐: 'breakfast', 早饭: 'breakfast', 午餐: 'lunch', 午饭: 'lunch', 晚餐: 'dinner', 晚饭: 'dinner', 零食: 'snack', 宵夜: 'snack', 夜宵: 'snack', 加餐: 'snack' };
const LABEL_WORDS = Object.keys(MEAL_LABEL).join('|');
const RELABEL_EN = new RegExp(`^(?:no[,.!]?\\s*|nope[,.!]?\\s*|actually[,]?\\s*)?(?:it(?:'s| is| was)|its|this (?:is|was)|that(?:'s| is| was)|thats|make it|change it to|save (?:it |that )?as|mark (?:it |that )?as|call it)\\s+(?:a |an |my |just |for )?(${LABEL_WORDS})\\b`);
const RELABEL_NOT = new RegExp(`\\bnot (?:a |my |any )?(?:meals?|${LABEL_WORDS})\\b`);
const RELABEL_ZH = new RegExp(`(?:这|那|它)?个?(?:是|算)(${Object.keys(ZH_LABEL).join('|')})`);
export function relabelMeal(state, t, date) {
  let meal = MEAL_LABEL[t.match(RELABEL_EN)?.[1]];
  if (!meal && RELABEL_NOT.test(t)) meal = MEAL_LABEL[t.replace(RELABEL_NOT, '').match(new RegExp(`\\b(${LABEL_WORDS})\\b`))?.[1]];
  if (!meal && t.length <= 20) meal = ZH_LABEL[t.match(RELABEL_ZH)?.[1]];
  if (!meal) return null;
  const last = state.lastLog;
  const food = state.days?.[date]?.food;
  if (!last || last.date !== date || !food?.length) return { intent: 'eatlog_relabel', text: `Nothing logged yet today to change. Send a photo or text what you ate, like "brownie for ${meal}".` };
  for (const f of food.slice(-last.n)) f.meal = meal;
  const zhName = { dessert: '甜点', breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '零食' }[meal];
  return { intent: 'eatlog_relabel', text: /[一-鿿]/.test(t) ? `好的，已改成${zhName} ✅` : `Got it, saved as ${meal} ✅` };
}
