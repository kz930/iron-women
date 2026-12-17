import { safetyLevel, withPainNote, URGENT_REPLY, DIZZY_REPLY, CRISIS_REPLY, BLEED_REPLY } from './safety.js';
import { warmupFor, cooldownFor, mobMinutes, MOBILITY_ZH } from './mobility.js';
import { movePrefItems } from './movePrefs.js';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { realCommands } from './realCommands.js';
import { handle, newState, noteBeginner, remember, historyMessages, recentTurns, GOALS, FOCUS_LABEL, EQUIPMENT_LABEL, morningMessage, summaryMessage, workoutReminderMessage, buildWorkout } from './brain.js';
import { infoFor, demoUrl } from './exercises.js';
import { EXERCISES_ZH, FOCUS_ZH, EQUIPMENT_ZH, GOAL_ZH } from './exercises-zh.js';
import { GOAL_FOOD_TIP_ZH } from './recipes-zh.js';
import { hashPerson, redact } from './privacy.js';
import { verifyWebhook, normalizeInbound, sendLinqMessage } from './linq.js';
import { trackUser, askCoach, askRecipe, askEstimate, aboutHer } from './integrations.js';
import { logItems, localTime, PAST_FOOD } from './daily.js';
import { guessMeal, movedToday } from './moves.js';
import { parseEatOut } from './eatout.js';
import { fridgeIdeas, formatIdeas } from './fridge.js';
import { badgeText } from './nebius.js';
import { shouldUnderstand, couldUnderstand, understand, detectLang, toChinese, langCommand, LANG_REPLY } from './understand.js';
import { analyzeFoodPhoto, downloadPhoto, parseDataUrl, photoReplyLines, mealName, DEFAULT_VISION_MODEL } from './vision.js';
import { parseDiet } from './food.js';
import { describeAvoid, recipeDetail, groceryData, GOAL_FOOD_TIP, MEALS } from './food.js';

export function configFromEnv(env = process.env) {
  return {
    port: Number(env.PORT ?? 3000),
    tz: env.COACH_TZ ?? 'America/Los_Angeles',
    linqToken: env.LINQ_API_TOKEN ?? '',
    visionModel: env.NEBIUS_VISION_MODEL || DEFAULT_VISION_MODEL,
    linqBaseUrl: env.LINQ_API_BASE_URL ?? 'https://api.linqapp.com/api/partner/v3',
    linqWebhookSecret: env.LINQ_WEBHOOK_SECRET ?? '',
    linqNumber: env.LINQ_PHONE_NUMBER ?? '',
    // Real iMessage replies stay off until you set this to "true" yourself.
    repliesEnabled: env.LINQ_REPLIES_ENABLED === 'true',
    personHashSecret: env.PERSON_HASH_SECRET ?? '',
    msIngestKey: env.MS_INGEST_KEY ?? '',
    msProjectId: env.MS_PROJECT_ID ?? '',
    msProjectSlug: env.MS_PROJECT_SLUG ?? '',
    msIngestUrl: env.MS_USERS_ENDPOINT ?? 'https://app.merryshipmas.com/api/v1/public/users',
    // Nebius Token Factory (preferred, for the Nebius power-up) or any OpenAI-compatible API.
    llmBaseUrl: env.NEBIUS_API_KEY ? (env.NEBIUS_BASE_URL ?? 'https://api.tokenfactory.nebius.com/v1') : (env.LLM_BASE_URL ?? ''),
    llmApiKey: env.NEBIUS_API_KEY || env.LLM_API_KEY || '',
    llmModel: env.NEBIUS_API_KEY ? (env.NEBIUS_MODEL_ID ?? env.NEBIUS_MODEL ?? '') : (env.LLM_MODEL ?? ''),
    llmProvider: env.NEBIUS_API_KEY ? 'nebius' : env.LLM_API_KEY ? 'other' : null,
    // Where workout links point. On your phone, localhost won't open: use your Mac's Wi-Fi address
    // (e.g. http://192.168.1.20:3000) while testing, and the public https URL once deployed.
    publicBaseUrl: (env.PUBLIC_BASE_URL ?? `http://localhost:${env.PORT ?? 3000}`).replace(/\/$/, ''),
  };
}

const WORKOUT_ID = /^[A-Za-z0-9_-]{12}$/;
export const PRIVATE_INTENTS = /^(photo|eatlog_today|body_|numbers_|onboard_pace|custom_kcal|dashboard|cycle_|plan_cycle)/; // dashboard: the reply holds a private link

// Quick-reply buttons for the web test, matched to what the coach just asked.
// label = what the button shows, text = what it sends.
const ASK_WORKOUT_CHIPS = [
  { label: '30 min at home, legs', text: 'I have 30 minutes at home and want to work my legs' },
  { label: '20 min, dumbbells, upper body', text: '20 minutes with dumbbells, upper body' },
  { label: '45 min at the gym', text: '45 minutes at the gym, full body' },
  { label: '🧘 15 min stretch', text: '15 min stretch' },
];
const FOOD_CHIP = { label: 'I have chicken, rice, spinach 🍳', text: 'I have chicken, rice and spinach' };
export function suggestionsFor(intent, state) {
  if (intent === 'welcome') return [...ASK_WORKOUT_CHIPS];
  if ((intent === 'log' && state?.onboarding === 'goal') || intent === 'onboard_goal' || (intent === 'onboard_retry' && state?.onboarding === 'goal')) {
    return [
      { label: '1 · Lose fat', text: '1' }, { label: '2 · Build muscle', text: '2' },
      { label: '3 · Get stronger', text: '3' }, { label: '4 · Feel healthier', text: '4' },
    ];
  }
  if (intent === 'onboard_experience' || (intent === 'onboard_retry' && state?.onboarding === 'experience')) {
    return [{ label: '1 · Just starting', text: '1' }, { label: '2 · Sometimes', text: '2' }, { label: '3 · Regularly', text: '3' }, ...(state?.total ? [] : [{ label: '💪 Show me a sample workout', text: 'sample workout' }])];
  }
  if (intent === 'onboard_days' || (intent === 'onboard_retry' && state?.onboarding === 'days')) {
    return ['2', '3', '4', '5'].map((n) => ({ label: `${n} days a week`, text: n }));
  }
  if (intent === 'onboard_body' || intent === 'body_partial' || intent === 'body_retry') {
    return [{ label: 'Skip this', text: 'skip' }, { label: '165 cm, 60 kg, 25', text: '165 cm, 60 kg, 25' }, { label: "5'5\", 130 lb, 25", text: "5'5\", 130 lb, 25" }];
  }
  if (intent === 'onboard_diet' || intent === 'body_saved' && state?.onboarding === 'diet' || (intent === 'onboard_retry' && state?.onboarding === 'diet')) {
    return [
      { label: '1 · I eat everything', text: '1' }, { label: '2 · Vegetarian', text: '2' }, { label: '3 · Vegan', text: '3' },
      { label: '4 · Pescatarian', text: '4' }, { label: 'No peanuts', text: 'no peanuts' }, { label: 'Skip', text: 'skip' },
    ];
  }
  if (intent === 'onboard_pace' || intent === 'onboard_pace_retry') {
    return state?.profile?.goal === 'muscle'
      ? [{ label: '1 · Lean', text: '1' }, { label: '2 · Steady', text: '2' }, { label: '3 · Faster', text: '3' }, { label: 'Skip', text: 'skip' }]
      : [{ label: '1 · Gentle', text: '1' }, { label: '2 · Steady', text: '2' }, { label: '3 · Faster', text: '3' }, { label: '2, lose 5 kg', text: '2, lose 5 kg' }];
  }
  if (intent === 'onboard_style' || (intent === 'onboard_retry' && state?.onboarding === 'style')) {
    return [{ label: '1 · Chinese / Asian', text: '1' }, { label: '2 · Mexican', text: '2' }, { label: '3 · Mediterranean', text: '3' }, { label: '4 · Indian', text: '4' }, { label: '5 · American', text: '5' }, { label: '6 · Anything', text: '6' }, { label: '7 · Something else', text: '7' }];
  }
  if (intent === 'fridge' || intent === 'pantry_ready') {
    const n = state?.food?.ideas?.length ?? 0;
    return [...Array(n)].map((_, i) => ({ label: `${i + 1}`, text: `${i + 1}` })).concat([{ label: "I don't have rice", text: "I don't have rice" }]);
  }
  if (intent === 'fridge_pick' && state?.food?.pendingAdd?.length) return [{ label: 'Yes, add them 🛒', text: 'yes' }, { label: 'No thanks', text: 'no' }];
  if (intent === 'mobility') return [ASK_WORKOUT_CHIPS[0], { label: '🧘 15 min stretch', text: '15 min stretch' }];
  if (intent === 'equipment') return [{ label: '1 · No equipment', text: '1' }, { label: '2 · Dumbbells', text: '2' }, { label: '3 · Bands', text: '3' }];
  if (intent === 'home_kit') return [...ASK_WORKOUT_CHIPS];
  if (intent === 'settings') return ['Goal', 'Calories', 'Food needs', 'Food style', 'Check-ins', 'Show calories', 'Equipment'].map((l, i) => ({ label: `${i + 1} · ${l}`, text: String(i + 1) }));
  if (intent === 'food_style') return [{ label: "Today's meals", text: 'meals' }, { label: 'Grocery list 🛒', text: 'grocery list' }];
  if (intent === 'onboard_reminders' || (intent === 'onboard_retry' && state?.onboarding === 'reminders')) {
    return [{ label: '1 · Yes please', text: '1' }, { label: '2 · No thanks', text: '2' }];
  }
  if (intent === 'eatlog' || intent === 'eatlog_undo' || intent === 'photo_log') {
    return [{ label: 'Undo', text: 'undo' }, { label: 'Calories today', text: 'calories today' }, { label: 'My progress page', text: 'dashboard' }];
  }
  if (intent === 'later') return [{ label: 'Remind me 7am', text: 'workout 7am' }, { label: 'Remind me 6pm', text: 'workout 6pm' }];
  if (intent === 'eatlog_today') return [{ label: 'My progress page', text: 'dashboard' }, { label: "Today's meals", text: 'meals' }];
  if (intent === 'summary' || intent === 'morning' || intent === 'reminders') {
    return [{ label: 'Preview morning ☀️', text: 'morning' }, { label: 'Preview summary 🌙', text: 'summary' }, { label: 'Morning 7:30', text: 'morning 7:30' }, ASK_WORKOUT_CHIPS[0]];
  }
  if (intent === 'ask_minutes' || intent === 'too_short') {
    return ['15', '30', '45'].map((n) => ({ label: `${n} minutes`, text: n }));
  }
  if ((intent === 'plan' || intent === 'plan_cycle') && state?.active?.kind === 'flow') {
    return [{ label: 'I finished it 🧘', text: 'done' }, { label: '30 min yoga', text: '30 min yoga' }, ASK_WORKOUT_CHIPS[0]];
  }
  if (intent === 'plan' || intent === 'plan_cycle') {
    return [
      { label: 'I finished it 💪', text: 'done' },
      { label: 'Finished, too easy', text: 'done, too easy' },
      { label: 'Finished, too hard', text: 'done, too hard' },
      ...(state?.active && state.active.equipment !== 'bodyweight' && state.active.equipment !== 'gym' ? [{ label: 'No equipment today', text: 'no weights' }] : []),
      ...(state?.moves?.avoid?.includes('knees') ? [] : [{ label: '🦵 Bad knees', text: 'bad knees' }]),
      { label: '🧘 Stretch instead', text: '15 min stretch' },
    ];
  }
  if (intent === 'moves') return [...ASK_WORKOUT_CHIPS];
  if (intent === 'onboard_done') return [...ASK_WORKOUT_CHIPS, { label: '🌙 Fit to my cycle', text: 'cycle' }];
  if (intent === 'log' || intent === 'log_duplicate') {
    return [{ label: 'What should I eat today?', text: 'meals' }, { label: 'My progress', text: 'stats' }];
  }
  if (intent === 'meals') {
    return [{ label: 'Dinner recipe', text: 'dinner' }, { label: 'Grocery list 🛒', text: 'grocery list' }, { label: 'Other ideas', text: 'other' }];
  }
  if (intent === 'recipe') return [{ label: 'Grocery list 🛒', text: 'grocery list' }, { label: 'All meals', text: 'meals' }];
  if (intent === 'pantry' || intent === 'pantry_ai' || intent === 'pantry_more') {
    return [{ label: 'Another idea', text: 'other' }, { label: 'Meals for today', text: 'meals' }];
  }
  if (intent === 'grocery') {
    return [{ label: 'Just today', text: 'grocery today' }, { label: '3 days', text: 'grocery 3' }, { label: 'Whole week', text: 'grocery week' }, { label: "Today's meals", text: 'meals' }];
  }
  if (intent === 'diet') return [{ label: "Today's meals", text: 'meals' }, ASK_WORKOUT_CHIPS[0]];
  if (intent === 'pantry_ask') return [FOOD_CHIP, { label: 'I have eggs and spinach', text: 'I have eggs and spinach' }];
  return [...ASK_WORKOUT_CHIPS, FOOD_CHIP, { label: 'I had a burrito and a latte', text: 'I had a chicken burrito and a latte for lunch' }];
}

export function createApp({ config, store, fetchImpl = fetch, now = () => new Date(), log = () => {} }) {
  const page = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const workoutPage = fs.readFileSync(new URL('../public/workout.html', import.meta.url), 'utf8');
  const mealsPage = fs.readFileSync(new URL('../public/meals.html', import.meta.url), 'utf8');
  const fridgePage = fs.readFileSync(new URL('../public/fridge.html', import.meta.url), 'utf8');
  const listPage = fs.readFileSync(new URL('../public/list.html', import.meta.url), 'utf8');
  const mePage = fs.readFileSync(new URL('../public/me.html', import.meta.url), 'utf8');
  // The home page's style, script and picture files (public/site). Only files found here at start are served.
  const SITE_TYPES = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.html': 'text/html; charset=utf-8' };
  const siteFiles = new Map();
  const siteRoot = new URL('../public/site/', import.meta.url);
  (function walk(dir, prefix) {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.isDirectory()) walk(new URL(`${e.name}/`, dir), `${prefix}${e.name}/`);
      else {
        const type = SITE_TYPES[e.name.slice(e.name.lastIndexOf('.'))];
        if (type) siteFiles.set(`/${prefix}${e.name}`, { body: fs.readFileSync(new URL(e.name, dir)), type });
      }
    }
  })(siteRoot, '');
  // The fridge feature runs only on Nebius Token Factory (open models). Other AI keys don't count.
  const nebius = config.llmProvider === 'nebius' ? { fetchImpl, apiKey: config.llmApiKey, baseUrl: config.llmBaseUrl, model: config.llmModel } : {};

  // ---------- Shared grocery lists (public by link): only food names, nothing personal.
  const LIST_ID = /^[A-Za-z0-9_-]{12}$/;
  const DASH_ID = /^[A-Za-z0-9_-]{22}$/;

  // Progress page data: day-by-day workouts and food, for the private /me/<token> link.
  function meView(token) {
    const rec = DASH_ID.test(token) ? store.getWorkout(`d:${token}`) : null;
    const state = rec && !rec.revoked ? store.getChat(rec.chatKey) : null;
    if (!state || state.dashToken !== token) return null;
    const p = state.profile ?? {};
    const t = p.targets && !p.targets.minor ? p.targets : null;
    const hide = !!p.hideNumbers;
    const tz = state.reminders?.tz ?? config.tz;
    const days = Object.entries(state.days ?? {})
      .filter(([, d]) => d.workouts?.length || d.food?.length)
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([date, d]) => ({
        date,
        workouts: (d.workouts ?? []).map((w) => ({ type: w.type, minutes: w.minutes ?? null, kcal: hide ? null : w.kcal ?? null, source: w.source })),
        food: (d.food ?? []).map((f) => ({ name: f.name, ...(hide ? {} : { kcal: f.kcal ?? null, protein: f.protein ?? null }), ...(f.meal ? { meal: f.meal } : {}) })),
      }));
    return {
      today: localTime(now(), tz).date,
      timezone: tz,
      weekStartsOn: 1,
      botNumber: config.linqNumber || null,
      profile: { goal: p.goal ?? null, calorieTarget: hide ? null : t?.kcal ?? null, proteinTarget: hide ? null : t?.protein ?? null, hideNumbers: hide },
      streak: state.streak ?? 0,
      totalWorkouts: state.total ?? 0,
      days,
    };
  }
  function addToList(id, names) {
    const rec = store.getWorkout(`g:${id}`) ?? { items: [], createdAt: now().toISOString() };
    for (const name of names.map((n) => String(n).trim().slice(0, 60)).filter(Boolean)) {
      if (!rec.items.some((i) => i.name.toLowerCase() === name.toLowerCase())) rec.items.push({ name, done: false });
    }
    rec.items = rec.items.slice(-60);
    rec.updatedAt = now().toISOString();
    store.saveWorkout(`g:${id}`, rec);
    return rec;
  }
  function listView(id) {
    const rec = LIST_ID.test(id) ? store.getWorkout(`g:${id}`) : null;
    return rec ? { items: rec.items, updatedAt: rec.updatedAt ?? rec.createdAt } : null;
  }

  // Fridge ideas from the open model, for a chat whose built-in reply is already saved.
  // Swaps in the model's ideas when they come back valid; otherwise the built-in reply stays.
  async function liveFridge(chatKey, text, intent) {
    const state = store.getChat(chatKey);
    const f = state?.food;
    if (!f) return null;
    const res = await fridgeIdeas({
      text: f.fridgeText ?? text, pantry: f.pantry ?? [], avoid: f.avoid ?? {}, goal: state.profile?.goal ?? null,
      lacking: f.lackNames ?? [], llm: nebius,
    });
    if (res.telemetry) log(`nebius fridge source=${res.source}${res.reason ? ` reason=${res.reason}` : ''} ${badgeText(res.telemetry)}`);
    if (res.source !== 'live') return { telemetry: res.telemetry, source: res.source };
    f.ideas = res.ideas;
    f.pantry = [...new Set([...(f.pantry ?? []), ...res.have])].filter((x) => !(f.lackNames ?? []).includes(x)).slice(-40);
    store.setChat(chatKey, state);
    const intro = intent === 'pantry_ready' ? '🍲 You already have a meal ready! A few ways to eat it, or cook something new:' : null;
    return { text: formatIdeas(res, { hide: !!state.profile?.hideNumbers, intro }), telemetry: res.telemetry, source: 'live' };
  }


  // A food photo: the vision model estimates the plate, then it is logged as one meal (UNDO removes it).
  // The photo stays in memory for this one call. It is never saved, logged or shown in the live feed.
  async function photoReply(chatKey, photo, caption = '') {
    const fallback = (why) => ({ intent: 'photo', replies: [why + ' Tell me in words instead, like "2 eggs, toast and a latte for breakfast".'] });
    if (!photo) return fallback("📷 I couldn't open that photo.");
    if (!config.llmApiKey || !config.llmBaseUrl) return fallback("📷 I can't look at photos right now.");
    const res = await analyzeFoodPhoto({ fetchImpl, apiKey: config.llmApiKey, baseUrl: config.llmBaseUrl, model: config.visionModel, photo, caption });
    if (res.telemetry) log(`nebius vision ok=${res.ok} ${badgeText(res.telemetry)}${res.error ? ` error=${res.error}` : ''}`);
    if (!res.ok) return fallback("📷 I couldn't read that photo just now.");
    if (res.notFood) return fallback("📷 I don't see any food in that photo.");
    const state = store.getChat(chatKey) ?? newState();
    const { date, minutes } = localTime(now(), state.reminders?.tz ?? config.tz);
    const meal = guessMeal(String(caption).toLowerCase()) ?? (minutes < 630 ? 'breakfast' : minutes < 900 ? 'lunch' : minutes < 1020 ? 'snack' : 'dinner');
    const { lines, totals } = photoReplyLines(res.items, res.tip);
    const hide = state.profile?.hideNumbers;
    const shown = hide ? ["📸 Here's what I see:", ...res.items.map((i) => `• ${i.name}${i.portion ? ` (${i.portion})` : ''}`)] : lines;
    const logged = logItems(state, [{ name: mealName(res.items), kcal: totals.kcal, protein: totals.protein, qty: 1 }], { date, source: 'photo', meal });
    store.setChat(chatKey, state);
    return { intent: 'photo_log', replies: [[...shown, '', logged, hide ? '' : `Saved as ${meal} 🍽️ Wrong meal? Text "it was dessert" (or lunch, snack...). Wrong food? Text UNDO.`].filter((x, i, a) => x !== '' || i < a.length - 1).join('\n')], nebius: { source: 'live', telemetry: res.telemetry } };
  }

  // Everyday sentences ("it's dessert, not a meal", "我要睡了 明天跑步"): the model on Nebius picks the bot's
  // command(s), then the tested rules carry them out. Short exact commands and setup answers go straight to the rules.
  // Every reply: then a short memory of this exchange for the AI (not crisis or warning-sign messages, not photos).
  async function reply(chatKey, text, opts = {}) {
    const out = await replyOnce(chatKey, text, opts);
    // After a crisis message, the AI keeps no memory of the chat before it.
    if (out?.intent === 'safety_crisis') {
      const st = store.getChat(chatKey) ?? newState();
      delete st.recent;
      st.careUntil = new Date(now().getTime() + 24 * 3600 * 1000).toISOString(); // the AI stays gentle for a day
      store.setChat(chatKey, st);
    }
    // Fainting, chest pain, heavy bleeding, dizziness: the AI is told for a day, so "should I keep going?" gets a safe answer.
    if (/^safety_(?:urgent|bleed|dizzy)$/.test(out?.intent ?? '')) {
      const st = store.getChat(chatKey) ?? newState();
      st.warnUntil = new Date(now().getTime() + 24 * 3600 * 1000).toISOString();
      st.warnKind = { safety_urgent: 'chest pain, trouble breathing or fainting', safety_bleed: 'heavy bleeding', safety_dizzy: 'dizziness' }[out.intent];
      store.setChat(chatKey, st);
    }
    if (out?.replies?.length && !/^safety_crisis$|^language$/.test(out.intent ?? '') && text !== '[photo]') {
      const state = store.getChat(chatKey) ?? newState(); // a first question saves nothing else, so start a chat to remember it
      if (!state.optedOut && !['optout', 'body_deleted'].includes(out.intent)) store.setChat(chatKey, remember(state, { text, replies: out.replies, now: now() }));
    }
    return out;
  }

  async function replyOnce(chatKey, text, { keepLang = false } = {}) {
    // "中文" / "English": she sets the reply language. Nothing else changes it after her first message.
    const wanted = keepLang ? null : langCommand(text);
    if (wanted) {
      setLang(chatKey, wanted);
      return { intent: 'language', replies: [LANG_REPLY[wanted]] };
    }
    // "chest pain", "I feel faint": stop and get help, no workout. "my knee hurts": a safety note first, then the normal reply.
    const safety = safetyLevel(text);
    const before = store.getChat(chatKey);
    let out;
    if (safety === 'crisis') out = { intent: 'safety_crisis', replies: [CRISIS_REPLY] }; // even after STOP: this one always answers
    else if (safety === 'urgent' && !before?.optedOut) out = { intent: 'safety_urgent', replies: [URGENT_REPLY] };
    else if (safety === 'bleed' && !before?.optedOut) out = { intent: 'safety_bleed', replies: [BLEED_REPLY] };
    else if (safety === 'dizzy' && !before?.optedOut) out = { intent: 'safety_dizzy', replies: [DIZZY_REPLY] };
    else {
      out = await replyEnglish(chatKey, text);
      if (safety === 'pain') out = { ...out, replies: withPainNote(out.replies) };
    }
    let state = store.getChat(chatKey);
    const lang = detectLang(text, state?.lang);
    // A first "你好" may only get a chat answer, which saves nothing: keep her language anyway, so START is in Chinese.
    if (!state && lang === 'zh') state = newState();
    if (state && state.lang !== lang) { state.lang = lang; store.setChat(chatKey, state); }
    if (lang === 'zh' && nebius.apiKey && nebius.baseUrl && out.replies?.length) {
      const zh = await toChinese({ fetchImpl, baseUrl: config.llmBaseUrl, apiKey: config.llmApiKey, model: config.llmModel, replies: out.replies });
      log(`translate zh ${zh ? 'ok' : 'skipped'}`);
      if (zh) return { ...out, replies: zh };
    }
    return out;
  }

  function setLang(chatKey, lang) {
    const state = store.getChat(chatKey) ?? newState();
    state.lang = lang;
    store.setChat(chatKey, state);
  }

  async function replyEnglish(chatKey, text) {
    const prev = store.getChat(chatKey);
    const ai = nebius.apiKey && nebius.baseUrl;
    if (ai && shouldUnderstand(text, prev)) {
      const routed = await route(chatKey, text, prev);
      if (routed) return routed;
      return runRules(chatKey, text, text);
    }
    // A short message the rules don't know ("stop reminding me"): ask the model what she means before just chatting.
    if (ai && couldUnderstand(text, prev)) {
      const first = await runRules(chatKey, text, text, { coach: false });
      if (first.intent !== 'unknown') return first;
      if (prev) store.setChat(chatKey, prev);
      const routed = await route(chatKey, text, store.getChat(chatKey));
      if (routed) return routed;
    }
    return runRules(chatKey, text, text);
  }

  // The model turns her words into the bot's commands, then the tested rules carry them out. null: no fit.
  async function route(chatKey, text, prev) {
    {
      const today = localTime(now(), prev?.reminders?.tz ?? config.tz).date;
      const u = await understand({ fetchImpl, baseUrl: config.llmBaseUrl, apiKey: config.llmApiKey, model: config.llmModel, text, justLogged: prev?.lastLog?.date === today, history: historyMessages(prev, now()) });
      const route = u.route;
      log(`understand ${route?.chat ? 'chat' : route?.commands ? `commands=${route.commands.length}` : `none${u.error ? ` (${u.error})` : ''}`}${u.telemetry ? ` ${badgeText(u.telemetry)}` : ''}`);
      if (route?.chat) {
        const ai = await askCoach({ fetchImpl, baseUrl: config.llmBaseUrl, apiKey: config.llmApiKey, model: config.llmModel, text, about: aboutHer(prev, now()), history: historyMessages(prev, now()) });
        const real = realCommands(ai);
        if (real) return { intent: 'chat', replies: [real], nebius: u.telemetry ? { source: 'live', telemetry: u.telemetry } : null };
      }
      if (route?.commands) {
        const before = store.getChat(chatKey);
        if (before) { noteBeginner(before, text); store.setChat(chatKey, before); }
        const results = [];
        for (const cmd of route.commands) {
          // Food she described: the model estimates every item (the built-in list may know only some of them).
          const food = /^i had (.+?)(?: for (breakfast|lunch|dinner|snack|dessert))?\.?$/i.exec(cmd);
          const items = food ? await askEstimate({ fetchImpl, baseUrl: config.llmBaseUrl, apiKey: config.llmApiKey, model: config.llmModel, text: food[1] }) : null;
          if (items) {
            const state = store.getChat(chatKey) ?? newState();
            const date = localTime(now(), state.reminders?.tz ?? config.tz).date;
            const meal = food[2]?.toLowerCase() ?? guessMeal(text.toLowerCase());
            results.push({ intent: 'eatlog', replies: [logItems(state, items, { date, source: 'ai', meal })] });
            store.setChat(chatKey, state);
          } else results.push(await runRules(chatKey, cmd, text, { coach: false }));
        }
        // "Nothing to log yet" next to another answer: a "done" the model added, not hers.
        if (results.length > 1 && !/\b(?:done|finished|did it)\b/i.test(text)) for (let i = results.length - 1; i >= 0; i--) if (results[i].intent === 'log_without_workout') results.splice(i, 1);
        if (results.every((r) => r.intent !== 'unknown')) {
          return { intent: results.map((r) => r.intent).join('+'), replies: results.flatMap((r) => r.replies), nebius: results.find((r) => r.nebius)?.nebius ?? (u.telemetry ? { source: 'live', telemetry: u.telemetry } : null) };
        }
        if (before) store.setChat(chatKey, before); // the model's command didn't fit: undo and use the rules on her own words
      }
    }
    return null;
  }

  async function runRules(chatKey, text, original = text, { coach = true } = {}) {
    const workoutId = crypto.randomBytes(9).toString('base64url');
    const result = handle(store.getChat(chatKey), text, {
      dashId: crypto.randomBytes(16).toString('base64url'), dashUrl: (id) => `${config.publicBaseUrl}/me/${id}`,
      now: now(), tz: config.tz, workoutId, workoutUrl: (id) => `${config.publicBaseUrl}/w/${id}`,
      mealId: workoutId, mealUrl: (id) => `${config.publicBaseUrl}/m/${id}`,
      listUrl: (id) => `${config.publicBaseUrl}/g/${id}`,
      siteUrl: config.publicBaseUrl, number: config.linqNumber ? prettyNumber(config.linqNumber) : null,
    });
    // Meal page snapshot: saved on its own, not kept in the chat state.
    const snap = result.state.food?.pageSnapshot;
    if (snap) {
      delete result.state.food.pageSnapshot;
      store.saveWorkout(`m:${snap.id}`, { chatKey, ...snap, createdAt: now().toISOString() });
    }
    // "YES" to missing items: write them to the shared list page.
    const listAdd = result.state.food?.listAdd;
    if (listAdd) {
      delete result.state.food.listAdd;
      addToList(result.state.food.listId, listAdd);
    }
    // Private progress link: map the token to this chat; a replaced token stops working.
    const dash = result.state.dashToken;
    if (dash && store.getWorkout(`d:${dash}`)?.chatKey !== chatKey) store.saveWorkout(`d:${dash}`, { chatKey, createdAt: now().toISOString() });
    if (result.state.oldDashToken) {
      store.saveWorkout(`d:${result.state.oldDashToken}`, { revoked: true });
      delete result.state.oldDashToken;
    }
    store.setChat(chatKey, result.state);
    if (result.intent === 'plan' || result.intent === 'plan_cycle') {
      store.saveWorkout(workoutId, { chatKey, workout: result.state.active, createdAt: now().toISOString(), status: 'open' });
    }
    let replies = result.replies;
    const llm = { fetchImpl, baseUrl: config.llmBaseUrl, apiKey: config.llmApiKey, model: config.llmModel };
    // Fridge to dinner: the open model on Nebius writes the 3 ideas (built-in recipes if it's off or fails).
    let nebiusInfo = null;
    if (result.intent === 'fridge' || result.intent === 'pantry_ready') {
      const live = await liveFridge(chatKey, text, result.intent);
      if (live?.text) replies = [live.text];
      if (live) nebiusInfo = { source: live.source, telemetry: live.telemetry };
    }
    if (result.intent === 'unknown' && coach) {
      const ai = realCommands(await askCoach({ ...llm, text: original, about: aboutHer(result.state, now()), history: historyMessages(result.state, now()) }));
      if (ai) replies = [ai];
    }
    // Ingredients the built-in recipes don't cover well: ask the AI (Nebius) for a custom recipe.
    // Falls back to the built-in reply when the AI is off, slow or fails.
    if (result.intent === 'pantry_ai') {
      const ai = await askRecipe({ ...llm, text, avoid: describeAvoid(result.state.food?.avoid) });
      if (ai) replies = [ai + '\n\nText MEALS for a full day of meal ideas.'];
    }
    // A dish the built-in list doesn't know: ask the AI for an estimate, then log it.
    if (result.intent === 'eatlog_ai') {
      const items = await askEstimate({ ...llm, text });
      if (items) {
        const state = store.getChat(chatKey);
        const date = localTime(now(), state.reminders?.tz ?? config.tz).date;
        replies = [logItems(state, items, { date, source: 'ai', meal: guessMeal(text.toLowerCase()), past: PAST_FOOD.test(text.toLowerCase()) }), ...replies.slice(1)]; // keep a setup question that follows
        store.setChat(chatKey, state);
        return { intent: 'eatlog', replies };
      }
      // The AI is down: log the dishes the built-in list knows, so nothing she said is lost.
      const known = parseEatOut(text.toLowerCase());
      if (known.length) {
        const state = store.getChat(chatKey);
        const date = localTime(now(), state.reminders?.tz ?? config.tz).date;
        replies = [logItems(state, known, { date, meal: guessMeal(text.toLowerCase()), past: PAST_FOOD.test(text.toLowerCase()) }) + '\n(I could only estimate part of that.)', ...replies.slice(1)];
        store.setChat(chatKey, state);
        return { intent: 'eatlog', replies };
      }
    }
    return { intent: result.intent, replies, nebius: nebiusInfo };
  }

  // ---------- Daily check-ins: morning plan and evening summary, sent on each person's local time.
  // Only for people who said yes, who haven't opted out, and who texted in the last 7 days.
  // A message is sent at most once a day, within 2 hours of its time (so a restart doesn't send stale ones).
  async function runSchedule() {
    const sent = [];
    // Recent messages older than 24 hours: deleted, even if she never texts again.
    for (const key of store.chatKeys()) {
      const st = store.getChat(key);
      if (st?.careUntil && Date.parse(st.careUntil) <= now().getTime()) { delete st.careUntil; store.setChat(key, st); }
      if (st?.warnUntil && Date.parse(st.warnUntil) <= now().getTime()) { delete st.warnUntil; delete st.warnKind; store.setChat(key, st); }
      if (!st?.recent) continue;
      const kept = recentTurns(st, now());
      if (kept.length === st.recent.length) continue;
      if (kept.length) st.recent = kept; else delete st.recent;
      store.setChat(key, st);
    }
    for (const key of store.chatKeys()) {
      if (!key.startsWith('linq:')) continue;
      const state = store.getChat(key);
      const r = state?.reminders;
      if (!r?.on || state.optedOut) continue;
      const tz = r.tz ?? config.tz;
      const { date, minutes } = localTime(now(), tz);
      const daysQuiet = state.lastSeen ? (Date.parse(date) - Date.parse(state.lastSeen)) / 86400000 : 99;
      if (daysQuiet > 7) continue;
      r.sent ??= {};
      for (const kind of ['morning', 'workout', 'evening']) {
        const at = r[kind];
        if (at == null || r.sent[kind] === date || minutes < at || minutes >= at + 120) continue;
        if (kind === 'workout' && movedToday(state, date).length) { r.sent.workout = date; store.setChat(key, state); continue; } // already trained: stay quiet
        const mealId = crypto.randomBytes(9).toString('base64url');
        let text = kind === 'morning'
          ? morningMessage(state, { now: now(), tz: config.tz, mealId, mealUrl: (id) => `${config.publicBaseUrl}/m/${id}` })
          : kind === 'workout' ? workoutReminderMessage(state, { now: now(), tz: config.tz })
          : summaryMessage(state, { now: now(), tz: config.tz });
        // She writes Chinese: send the check-in in Chinese (English if the translation fails).
        if (state.lang === 'zh' && nebius.apiKey && nebius.baseUrl) {
          const zh = await toChinese({ fetchImpl, baseUrl: config.llmBaseUrl, apiKey: config.llmApiKey, model: config.llmModel, replies: [text] });
          if (zh) text = zh[0];
        }
        const snap = state.food?.pageSnapshot;
        if (snap) {
          delete state.food.pageSnapshot;
          store.saveWorkout(`m:${snap.id}`, { chatKey: key, ...snap, createdAt: now().toISOString() });
        }
        r.sent[kind] = date; // mark first, so a slow send never repeats
        store.setChat(key, state);
        const chatId = key.slice(5);
        let delivery = 'dry_run';
        try {
          if (config.repliesEnabled && config.linqToken) {
            await sendLinqMessage({
              fetchImpl, baseUrl: config.linqBaseUrl, token: config.linqToken, chatId, text,
              idempotencyKey: crypto.createHash('sha256').update(`${key}:${kind}:${date}`).digest('hex').slice(0, 32),
            });
            delivery = 'sent';
          }
        } catch (err) {
          delivery = 'failed';
          log(`check-in send failed: ${err.message}`);
        }
        const person = state.person ?? hashPerson(chatId, config.personHashSecret);
        store.addTurn({ at: now().toISOString(), person, role: 'coach', text: kind === 'morning' ? redact(text) : kind === 'workout' ? '💪 Workout time! (daily reminder)' : '[private: daily summary]' });
        log(`check-in ${kind} ${person} delivery=${delivery}`);
        sent.push({ key, kind, text, delivery });
      }
    }
    return sent;
  }

  // Linq webhook: verify, dedupe, ack fast, then do the work. Returns { status, body, work }.
  async function linqWebhook(rawBody, headers) {
    const nowSec = Math.floor(now().getTime() / 1000);
    const v = verifyWebhook({ headers, rawBody, secret: config.linqWebhookSecret, nowSec });
    if (!v.ok) return { status: v.reason === 'not_configured' ? 503 : 401, body: { error: v.reason } };
    let event;
    try { event = JSON.parse(rawBody.toString('utf8')); } catch { return { status: 400, body: { error: 'bad_json' } }; }
    if (event.event_type !== 'message.received') return { status: 200, body: { ignored: 'event_type' } };
    const m = normalizeInbound(event);
    if (m.isFromMe || m.isGroup || !m.chatId || !m.sender || (!m.text && !m.media?.length)) return { status: 200, body: { ignored: 'not_direct_text' } };
    const dedupeId = m.eventId ?? `msg:${m.messageId}`;
    if (!store.markSeen(dedupeId) || (m.messageId && m.eventId && !store.markSeen(`msg:${m.messageId}`))) {
      return { status: 200, body: { duplicate: true } };
    }
    const work = processInbound(m).catch((err) => log(`linq processing error: ${err.message}`));
    return { status: 200, body: { received: true }, work };
  }

  async function processInbound(m) {
    const person = hashPerson(m.sender, config.personHashSecret);
    // Tracking runs on its own; its failure never blocks the reply.
    const tracking = trackUser({ fetchImpl, url: config.msIngestUrl, key: config.msIngestKey, projectId: config.msProjectId, sender: m.sender });
    const photoPart = m.media?.find((x) => /^image\//.test(x.mime ?? 'image/'));
    const { intent, replies } = photoPart
      ? await photoReply(`linq:${m.chatId}`, await downloadPhoto({ fetchImpl, url: photoPart.url, token: config.linqToken }), m.text)
      : await reply(`linq:${m.chatId}`, m.text || '[photo]');
    const st = store.getChat(`linq:${m.chatId}`);
    if (st && st.person !== person) { st.person = person; store.setChat(`linq:${m.chatId}`, st); } // same anonymous id for check-ins
    // Height, weight, age and calorie targets never appear in the public live feed.
    const isPrivate = PRIVATE_INTENTS.test(intent);
    store.addTurn({ at: now().toISOString(), person, role: 'user', text: isPrivate ? `[private: ${/^photo/.test(intent) ? 'food photo' : /^(cycle_|plan_cycle)/.test(intent) ? 'cycle' : /^dashboard/.test(intent) ? 'link' : 'body info'}]` : redact(m.text) });
    let delivery = 'dry_run';
    for (const [i, text] of replies.entries()) {
      store.addTurn({ at: now().toISOString(), person, role: 'coach', text: isPrivate ? `[private: ${/^photo/.test(intent) ? 'food estimate' : /^(cycle_|plan_cycle)/.test(intent) ? 'cycle' : /^dashboard/.test(intent) ? 'link' : 'calorie target'}]` : redact(text) });
      if (config.repliesEnabled && config.linqToken) {
        await sendLinqMessage({
          fetchImpl, baseUrl: config.linqBaseUrl, token: config.linqToken, chatId: m.chatId, text,
          idempotencyKey: crypto.createHash('sha256').update(`${m.messageId}:${i}`).digest('hex').slice(0, 32),
        });
        delivery = 'sent';
      }
    }
    const tracked = await tracking;
    log(`linq inbound ${person} intent=${intent} replies=${replies.length} delivery=${delivery} tracked=${tracked.skipped ? 'skipped' : tracked.ok}`);
    return { intent, replies, delivery, tracked };
  }

  async function brain(body, ip = 'local') {
    const text = String(body?.text ?? '').slice(0, 500);
    const session = /^[a-z0-9-]{1,40}$/i.test(body?.session ?? '') ? body.session : 'judge';
    if (body?.image != null) {
      if (limited(ip)) return { status: 429, body: { error: 'slow_down' } };
      const photo = parseDataUrl(body.image);
      if (!photo) return { status: 400, body: { error: 'bad_image' } };
      const { intent, replies, nebius: ai } = await photoReply(`web:${session}`, photo, text);
      return { status: 200, body: { intent, replies, suggestions: suggestionsFor(intent, store.getChat(`web:${session}`)), nebius: ai ?? null, simulated: true, note: 'Web test only. The photo was not saved.' } };
    }
    if (!text.trim()) return { status: 400, body: { error: 'text_required' } };
    const { intent, replies, nebius: ai } = await reply(`web:${session}`, text);
    const suggestions = suggestionsFor(intent, store.getChat(`web:${session}`));
    return { status: 200, body: { intent, replies, suggestions, nebius: ai ?? null, simulated: true, note: 'Web test only. No iMessage was sent.' } };
  }

  // ---------- Fridge demo (browser): no login, no chat state. Small per-visitor limit, since it calls the model.
  const hits = new Map();
  function limited(ip) {
    const t = now().getTime();
    const list = (hits.get(ip) ?? []).filter((x) => t - x < 60_000);
    list.push(t);
    hits.set(ip, list);
    if (hits.size > 5000) hits.clear();
    return list.length > 12;
  }
  async function fridgeDemo(body, ip = 'local') {
    const text = String(body?.text ?? '').trim().slice(0, 600);
    if (!text) return { status: 400, body: { error: 'text_required' } };
    if (limited(ip)) return { status: 429, body: { error: 'slow_down' } };
    const diet = ['vegetarian', 'vegan', 'pescatarian'].includes(body?.diet) ? body.diet : null;
    const d = parseDiet(String(body?.avoid ?? '').toLowerCase().slice(0, 200).replace(/^(?!no |allergic)/, 'no '));
    const avoid = { diet, items: d?.items ?? [], other: d?.other ?? [] };
    const goal = ['fat_loss', 'muscle', 'strength', 'health'].includes(body?.goal) ? body.goal : null;
    const res = await fridgeIdeas({ text, avoid, goal, llm: nebius });
    if (res.telemetry) log(`nebius demo source=${res.source}${res.reason ? ` reason=${res.reason}` : ''} ${badgeText(res.telemetry)}`);
    return {
      status: 200,
      body: {
        source: res.source, reason: res.reason, simulated: res.source !== 'live',
        have: res.have, lacking: res.lacking, ideas: res.ideas, telemetry: res.telemetry,
        configuredModel: nebius.model || null,
      },
    };
  }

  // Public workout page data. Holds no personal details: just the plan and how to do it.
  // Meal page: recipes for today and tomorrow, and a grocery list for 1 to 7 days.
  // A week of meals, two choices each. The grocery list follows her picks ("2-dinner" = day 3, choice 2)
  // and starts from the day she is on (from), so an older link still shops from today.
  function mealView(id, daysParam, { from: fromParam = 0, picks: picksParam = '' } = {}) {
    const rec = WORKOUT_ID.test(id) ? store.getWorkout(`m:${id}`) : null;
    if (!rec) return null;
    const days = [1, 3, 7].includes(Number(daysParam)) ? Number(daysParam) : rec.days ?? 3;
    const chat = store.getChat(rec.chatKey);
    const zh = chat?.lang === 'zh';
    const start = localTime(new Date(rec.createdAt ?? now()), chat?.reminders?.tz ?? config.tz).date;
    const dateOf = (i) => new Date(Date.parse(start + 'T12:00:00Z') + i * 86400000).toISOString().slice(0, 10);
    // Her picks are saved under her number by date; a picks= list from an older page still counts.
    const saved = chat?.food?.picks ?? {};
    const picked = new Set(String(picksParam).split(',').filter((p) => /^[0-6]-(breakfast|lunch|dinner|snack)$/.test(p)));
    rec.plans.forEach((_, i) => MEALS.forEach((m) => { if (saved[`${dateOf(i)}-${m}`] === 2) picked.add(`${i}-${m}`); }));
    const chosenPlans = rec.plans.map((plan, i) => Object.fromEntries(MEALS.filter((m) => plan[m]).map((m) => {
      const alt = rec.alts?.[i]?.[m];
      return [m, picked.has(`${i}-${m}`) && alt ? alt : plan[m]];
    })));
    const from = Math.min(Math.max(Number(fromParam) || 0, 0), rec.plans.length - 1);
    const dayMeals = rec.plans.map((plan, i) => {
      const alt = rec.alts?.[i] ?? {};
      const items = MEALS.map((m) => {
        const r = recipeDetail(plan[m], { hide: rec.hide, zh });
        if (r && alt[m] && alt[m] !== plan[m]) r.alt = recipeDetail(alt[m], { hide: rec.hide, zh });
        return r;
      }).filter(Boolean);
      return {
        label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `Day ${i + 1}`, date: dateOf(i), items,
        kcal: rec.hide ? null : items.reduce((n, r) => n + r.kcal, 0),
        protein: rec.hide ? null : items.reduce((n, r) => n + r.protein, 0),
      };
    });
    return {
      lang: zh ? 'zh' : 'en',
      goal: rec.goal ? (zh ? GOAL_ZH[rec.goal] : GOALS[rec.goal].label) : null,
      tip: zh ? GOAL_FOOD_TIP_ZH[rec.goal] ?? GOAL_FOOD_TIP_ZH.health : GOAL_FOOD_TIP[rec.goal] ?? GOAL_FOOD_TIP.health,
      hide: !!rec.hide, targets: rec.hide ? null : rec.targets, tab: rec.tab, days,
      picks: [...picked].map((p) => `${dateOf(Number(p[0]))}-${p.slice(2)}`),
      dayMeals, from, grocery: groceryData(chosenPlans.slice(from, from + days), [], { zh }),
    };
  }

  function workoutView(id) {
    const rec = WORKOUT_ID.test(id) ? store.getWorkout(id) : null;
    if (!rec) return null;
    const w = rec.workout;
    const zh = store.getChat(rec.chatKey)?.lang === 'zh';
    const flow = w.kind === 'flow';
    // Warm-up and cool-down moves, timed on the page like holds, with how-to (English steps).
    const mob = (list) => list.map((x) => {
      const info = infoFor(x.name);
      return { name: zh ? MOBILITY_ZH[x.name] ?? x.name : x.name, sec: x.sec, muscles: info?.muscles ?? null, steps: info?.steps ?? [], mistake: info?.mistake ?? null, demo: demoUrl(x.name) };
    });
    return {
      lang: zh ? 'zh' : 'en',
      kind: flow ? 'flow' : 'strength',
      warmup: flow ? [] : mob(warmupFor(w.focus, w.prefs, w.minutes)),
      cooldown: flow ? [] : mob(cooldownFor(w.focus, w.prefs, w.minutes)),
      warmMin: flow ? 0 : mobMinutes(warmupFor(w.focus, w.prefs, w.minutes)),
      coolMin: flow ? 0 : mobMinutes(cooldownFor(w.focus, w.prefs, w.minutes)),
      sample: !!rec.sample, // the home page sample: no account, so no settings
      title: flow ? (zh ? `${w.minutes}分钟瑜伽拉伸` : `${w.minutes}-min Yoga & stretch`)
        : zh ? `${w.minutes}分钟${FOCUS_ZH[w.focus] ?? ''}训练` : `${w.minutes}-min ${FOCUS_LABEL[w.focus]} workout`,
      equipment: zh ? EQUIPMENT_ZH[w.equipment] : EQUIPMENT_LABEL[w.equipment],
      level: w.level,
      goalKey: w.goal ?? null,
      goal: w.goal ? (zh ? GOAL_ZH[w.goal] : GOALS[w.goal].label) : null,
      fits: movePrefItems(w.prefs, { zh }), // "easy on your knees": the limits this workout was built around
      restTip: (GOALS[w.goal] ?? GOALS.health).rest,
      restSec: w.restSec ?? 50,
      circuit: !flow && w.goal === 'fat_loss', // one set of each move in a row, then repeat
      status: rec.status,
      exercises: w.exercises.map((e) => {
        const m = e.dose.match(/^(\d+) × (\d+)(s?)$/); // "3 × 12" or "3 × 40s"
        const info = infoFor(e.name);
        const cn = zh ? EXERCISES_ZH[e.name] : null;
        return {
          name: cn?.name ?? (zh ? MOBILITY_ZH[e.name] : null) ?? e.name,
          dose: e.dose,
          sets: m ? Number(m[1]) : 1,
          holdSec: m && m[3] ? Number(m[2]) : null,
          eachSide: /\(each|\(每/.test(e.name),
          muscles: cn?.muscles ?? info?.muscles ?? null,
          steps: cn?.steps ?? info?.steps ?? [],
          mistake: cn?.mistake ?? info?.mistake ?? null,
          demo: cn ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${cn.name.replace(/（.*）$/, '')} 动作教学`) : demoUrl(e.name),
        };
      }),
    };
  }

  // Meal page: she picked choice 1 or 2 for one meal on one day. Saved under her number, so every
  // new link, other phones and the coach's messages use the same dish.
  function savePick(id, body) {
    const rec = WORKOUT_ID.test(id) ? store.getWorkout(`m:${id}`) : null;
    if (!rec) return { status: 404, body: { error: 'not_found' } };
    const date = String(body?.date ?? ''), meal = String(body?.meal ?? ''), choice = Number(body?.choice);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !MEALS.includes(meal) || ![1, 2].includes(choice)) return { status: 400, body: { error: 'bad_pick' } };
    const state = store.getChat(rec.chatKey);
    if (!state) return { status: 404, body: { error: 'not_found' } };
    const f = (state.food ??= { avoid: {}, shift: 0 });
    const picks = (f.picks ??= {});
    if (choice === 2) picks[`${date}-${meal}`] = 2; else delete picks[`${date}-${meal}`];
    // Keep two weeks back at most.
    const oldest = new Date(now().getTime() - 14 * 86400000).toISOString().slice(0, 10);
    for (const k of Object.keys(picks)) if (k.slice(0, 10) < oldest) delete picks[k];
    store.setChat(rec.chatKey, state);
    return { status: 200, body: { ok: true } };
  }

  // "I finished" on the page: logs the workout the same way as replying DONE in iMessage.
  // "Try a sample workout" on the home page: one shared 20-min workout, no phone and no chat behind it.
  const SAMPLE_ID = 'sample-full1';
  function sampleWorkout() {
    if (!store.getWorkout(SAMPLE_ID)) {
      const workout = buildWorkout({ minutes: 20, equipment: 'bodyweight', focus: 'full', level: 2, seed: 0 });
      workout.id = SAMPLE_ID;
      workout.restSec = GOALS.health.restSec;
      store.saveWorkout(SAMPLE_ID, { sample: true, workout, status: 'open', createdAt: now().toISOString() });
    }
    return SAMPLE_ID;
  }

  async function finishWorkout(id, body) {
    const rec = WORKOUT_ID.test(id) ? store.getWorkout(id) : null;
    if (!rec) return { status: 404, body: { error: 'not_found' } };
    if (rec.sample) return { status: 200, body: { ok: true, message: 'Nice work 💪 That was a sample. Text START to get workouts made for your body and your day.' } };
    const state = store.getChat(rec.chatKey);
    const zh = state?.lang === 'zh';
    if (rec.status === 'done') return { status: 200, body: { ok: true, already: true, message: zh ? '已经记录过了 💪' : 'Already logged 💪' } };
    if (state?.active?.id !== id) {
      return { status: 409, body: { error: 'replaced', message: zh ? '这个训练已被新的替换。请打开教练发来的最新链接。' : 'This workout was replaced by a newer one. Open the latest link from the coach.' } };
    }
    const feedback = { easy: ' too easy', hard: ' too hard' }[body?.feedback] ?? '';
    const { replies } = await reply(rec.chatKey, `done${feedback}`, { keepLang: true });
    store.saveWorkout(id, { ...rec, status: 'done' });
    return { status: 200, body: { ok: true, message: replies[0] } };
  }

  function prettyNumber(n) {
    const d = String(n).replace(/\D/g, '');
    return d.length === 11 && d[0] === '1' ? `+1 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}` : String(n).replace(/[<>&"]/g, '');
  }

  function renderPage() {
    const number = config.linqNumber;
    const smsHref = number ? `sms:${number}?&body=START` : 'sms:+15550101234?&body=START';
    // Merry Shipmas visitor counter: one public script tag, no keys. Only works on the saved live URL.
    const slug = /^[a-z0-9-]+$/i.test(config.msProjectSlug) ? config.msProjectSlug : '';
    const tracker = slug ? `<script defer src="https://app.merryshipmas.com/u.js" data-project="${slug}"></script>` : '';
    return page
      .replace('{{MS_TRACKER}}', tracker)
      .replaceAll('{{SMS_HREF}}', smsHref)
      .replaceAll('{{NUMBER_NOTE}}', number
        ? `<span class="phone"><span>📱 Text <b>START</b> to</span> <strong class="num">${prettyNumber(number)}</strong> <button type="button" class="copy" data-num="${number}">Copy</button></span><br><span class="small">From your iPhone, in iMessage.</span>`
        : 'Demo number shown. The live Linq number is not set yet.')
      .replaceAll('{{NUMBER}}', number ? prettyNumber(number) : 'the coach')
      .replaceAll('{{NUMBER_RAW}}', number || '');
  }

  async function http(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const send = (status, body, type = 'application/json') => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    try {
      if (req.method === 'GET' && url.pathname === '/') return send(200, renderPage(), 'text/html; charset=utf-8');
      if (req.method === 'GET' && siteFiles.has(url.pathname)) {
        const f = siteFiles.get(url.pathname);
        res.writeHead(200, { 'Content-Type': f.type, 'Cache-Control': 'public, max-age=3600' });
        return res.end(f.body);
      }
      if (req.method === 'GET' && url.pathname === '/api/health') return send(200, { ok: true, service: 'iron-women' });
      if (req.method === 'GET' && url.pathname === '/api/turns') return send(200, { turns: store.lastTurns(5) });
      if (req.method === 'GET' && url.pathname === '/sample') {
        res.writeHead(302, { Location: `/w/${sampleWorkout()}`, 'Cache-Control': 'no-store' });
        return res.end();
      }
      const wPage = url.pathname.match(/^\/w\/([^/]+)$/);
      if (req.method === 'GET' && wPage) return send(200, workoutPage, 'text/html; charset=utf-8');
      const mPage = url.pathname.match(/^\/m\/([^/]+)$/);
      if (req.method === 'GET' && mPage) return send(200, mealsPage, 'text/html; charset=utf-8');
      const mApi = url.pathname.match(/^\/api\/m\/([^/]+)$/);
      if (req.method === 'GET' && mApi) {
        const view = mealView(mApi[1], url.searchParams.get('days'), { from: url.searchParams.get('from'), picks: url.searchParams.get('picks') });
        return view ? send(200, view) : send(404, { error: 'not_found' });
      }
      // Language switch on the workout and meal pages: saved under her number, like texting 中文 / English.
      if (req.method === 'POST' && url.pathname === '/api/lang') {
        let body = {};
        try { body = JSON.parse((await readBody(req, 1_000)).toString('utf8') || '{}'); } catch { return send(400, { error: 'bad_json' }); }
        const id = String(body.id ?? '');
        const rec = !WORKOUT_ID.test(id) ? null : body.page === 'm' ? store.getWorkout(`m:${id}`) : body.page === 'w' ? store.getWorkout(id) : null;
        if (!rec?.chatKey || !['zh', 'en'].includes(body.lang)) return send(400, { error: 'bad_request' });
        setLang(rec.chatKey, body.lang);
        return send(200, { ok: true, lang: body.lang });
      }
      const mPick = url.pathname.match(/^\/api\/m\/([^/]+)\/pick$/);
      if (req.method === 'POST' && mPick) {
        let body = {};
        try { body = JSON.parse((await readBody(req, 2_000)).toString('utf8') || '{}'); } catch { return send(400, { error: 'bad_json' }); }
        const r = savePick(mPick[1], body);
        return send(r.status, r.body);
      }
      const wApi = url.pathname.match(/^\/api\/w\/([^/]+)$/);
      if (req.method === 'GET' && wApi) {
        const view = workoutView(wApi[1]);
        return view ? send(200, view) : send(404, { error: 'not_found' });
      }
      const wDone = url.pathname.match(/^\/api\/w\/([^/]+)\/done$/);
      if (req.method === 'POST' && wDone) {
        let body = {};
        try { body = JSON.parse((await readBody(req, 2_000)).toString('utf8') || '{}'); } catch { return send(400, { error: 'bad_json' }); }
        const r = await finishWorkout(wDone[1], body);
        return send(r.status, r.body);
      }
      if (req.method === 'GET' && url.pathname === '/fridge') return send(200, fridgePage, 'text/html; charset=utf-8');
      if (req.method === 'POST' && url.pathname === '/api/fridge') {
        let body;
        try { body = JSON.parse((await readBody(req, 5_000)).toString('utf8') || '{}'); } catch { return send(400, { error: 'bad_json' }); }
        const r = await fridgeDemo(body, String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'local').split(',')[0].trim());
        return send(r.status, r.body);
      }
      const mePath = url.pathname.match(/^\/me\/([^/]+)$/);
      if (req.method === 'GET' && mePath) return send(200, mePage, 'text/html; charset=utf-8');
      const meApi = url.pathname.match(/^\/api\/me\/([^/]+)$/);
      if (req.method === 'GET' && meApi) {
        const view = meView(meApi[1]);
        return view ? send(200, view) : send(404, { error: 'not_found' });
      }
      const gPage = url.pathname.match(/^\/g\/([^/]+)$/);
      if (req.method === 'GET' && gPage) return send(200, listPage, 'text/html; charset=utf-8');
      const gApi = url.pathname.match(/^\/api\/g\/([^/]+)$/);
      if (req.method === 'GET' && gApi) {
        const view = listView(gApi[1]);
        return view ? send(200, view) : send(404, { error: 'not_found' });
      }
      if (req.method === 'POST' && url.pathname === '/api/lists') {
        let body;
        try { body = JSON.parse((await readBody(req, 5_000)).toString('utf8') || '{}'); } catch { return send(400, { error: 'bad_json' }); }
        const names = Array.isArray(body?.items) ? body.items.slice(0, 20) : [];
        if (!names.length) return send(400, { error: 'items_required' });
        const id = LIST_ID.test(body?.id ?? '') && store.getWorkout(`g:${body.id}`) ? body.id : crypto.randomBytes(9).toString('base64url');
        addToList(id, names);
        return send(200, { id, url: `${config.publicBaseUrl}/g/${id}`, ...listView(id) });
      }
      const gToggle = url.pathname.match(/^\/api\/g\/([^/]+)\/toggle$/);
      if (req.method === 'POST' && gToggle) {
        let body;
        try { body = JSON.parse((await readBody(req, 1_000)).toString('utf8') || '{}'); } catch { return send(400, { error: 'bad_json' }); }
        const rec = LIST_ID.test(gToggle[1]) ? store.getWorkout(`g:${gToggle[1]}`) : null;
        const item = rec?.items?.[Number(body?.index)];
        if (!item) return send(404, { error: 'not_found' });
        item.done = !item.done;
        rec.updatedAt = now().toISOString();
        store.saveWorkout(`g:${gToggle[1]}`, rec);
        return send(200, listView(gToggle[1]));
      }
      if (req.method === 'POST' && (url.pathname === '/api/brain' || url.pathname === '/webhooks/linq')) {
        const raw = await readBody(req, url.pathname === '/api/brain' ? 4_000_000 : 100_000);
        if (url.pathname === '/api/brain') {
          let body;
          try { body = JSON.parse(raw.toString('utf8') || '{}'); } catch { return send(400, { error: 'bad_json' }); }
          const r = await brain(body, String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'local').split(',')[0].trim());
          return send(r.status, r.body);
        }
        const r = await linqWebhook(raw, req.headers);
        return send(r.status, r.body);
      }
      return send(404, { error: 'not_found' });
    } catch (err) {
      log(`http error: ${err.message}`);
      return send(err.message === 'too_large' ? 413 : 500, { error: 'server_error' });
    }
  }

  return { http, linqWebhook, brain, reply, workoutView, finishWorkout, mealView, savePick, runSchedule, fridgeDemo, listView, meView };
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
