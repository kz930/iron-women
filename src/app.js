import fs from 'node:fs';
import crypto from 'node:crypto';
import { handle, GOALS, FOCUS_LABEL, EQUIPMENT_LABEL, morningMessage, summaryMessage } from './brain.js';
import { infoFor, demoUrl } from './exercises.js';
import { hashPerson, redact } from './privacy.js';
import { verifyWebhook, normalizeInbound, sendLinqMessage } from './linq.js';
import { trackUser, askCoach, askRecipe, askEstimate } from './integrations.js';
import { logItems, localTime } from './daily.js';
import { describeAvoid, recipeDetail, groceryData, GOAL_FOOD_TIP, MEALS } from './food.js';

export function configFromEnv(env = process.env) {
  return {
    port: Number(env.PORT ?? 3000),
    tz: env.COACH_TZ ?? 'America/Los_Angeles',
    linqToken: env.LINQ_API_TOKEN ?? '',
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
    llmModel: env.NEBIUS_API_KEY ? (env.NEBIUS_MODEL_ID ?? '') : (env.LLM_MODEL ?? ''),
    // Where workout links point. On your phone, localhost won't open: use your Mac's Wi-Fi address
    // (e.g. http://192.168.1.20:3000) while testing, and the public https URL once deployed.
    publicBaseUrl: (env.PUBLIC_BASE_URL ?? `http://localhost:${env.PORT ?? 3000}`).replace(/\/$/, ''),
  };
}

const WORKOUT_ID = /^[A-Za-z0-9_-]{12}$/;
const PRIVATE_INTENTS = /^(body_|numbers_|onboard_pace|custom_kcal)/;

// Quick-reply buttons for the web test, matched to what the coach just asked.
// label = what the button shows, text = what it sends.
const ASK_WORKOUT_CHIPS = [
  { label: '30 min at home, legs', text: 'I have 30 minutes at home and want to work my legs' },
  { label: '20 min, dumbbells, upper body', text: '20 minutes with dumbbells, upper body' },
  { label: '45 min at the gym', text: '45 minutes at the gym, full body' },
];
const FOOD_CHIP = { label: 'I have chicken, rice, spinach 🍳', text: 'I have chicken, rice and spinach' };
export function suggestionsFor(intent, state) {
  if (intent === 'welcome' || intent === 'onboard_goal' || (intent === 'onboard_retry' && state?.onboarding === 'goal')) {
    return [
      { label: '1 · Lose fat', text: '1' }, { label: '2 · Build muscle', text: '2' },
      { label: '3 · Get stronger', text: '3' }, { label: '4 · Feel healthier', text: '4' },
    ];
  }
  if (intent === 'onboard_experience' || (intent === 'onboard_retry' && state?.onboarding === 'experience')) {
    return [{ label: '1 · Just starting', text: '1' }, { label: '2 · Sometimes', text: '2' }, { label: '3 · Regularly', text: '3' }];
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
  if (intent === 'settings') return ['Goal', 'Calories', 'Food needs', 'Food style', 'Check-ins', 'Show calories'].map((l, i) => ({ label: `${i + 1} · ${l}`, text: String(i + 1) }));
  if (intent === 'food_style') return [{ label: "Today's meals", text: 'meals' }, { label: 'Grocery list 🛒', text: 'grocery list' }];
  if (intent === 'onboard_reminders' || (intent === 'onboard_retry' && state?.onboarding === 'reminders')) {
    return [{ label: '1 · Yes please', text: '1' }, { label: '2 · No thanks', text: '2' }];
  }
  if (intent === 'eatlog' || intent === 'eatlog_undo') {
    return [{ label: 'Undo', text: 'undo' }, { label: 'My day so far', text: 'summary' }, { label: "Today's meals", text: 'meals' }];
  }
  if (intent === 'summary' || intent === 'morning' || intent === 'reminders') {
    return [{ label: 'Preview morning ☀️', text: 'morning' }, { label: 'Preview summary 🌙', text: 'summary' }, { label: 'Morning 7:30', text: 'morning 7:30' }, ASK_WORKOUT_CHIPS[0]];
  }
  if (intent === 'ask_minutes' || intent === 'too_short') {
    return ['15', '30', '45'].map((n) => ({ label: `${n} minutes`, text: n }));
  }
  if (intent === 'plan') {
    return [
      { label: 'I finished it 💪', text: 'done' },
      { label: 'Finished, too easy', text: 'done, too easy' },
      { label: 'Finished, too hard', text: 'done, too hard' },
    ];
  }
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

  async function reply(chatKey, text) {
    const workoutId = crypto.randomBytes(9).toString('base64url');
    const result = handle(store.getChat(chatKey), text, {
      now: now(), tz: config.tz, workoutId, workoutUrl: (id) => `${config.publicBaseUrl}/w/${id}`,
      mealId: workoutId, mealUrl: (id) => `${config.publicBaseUrl}/m/${id}`,
    });
    // Meal page snapshot: saved on its own, not kept in the chat state.
    const snap = result.state.food?.pageSnapshot;
    if (snap) {
      delete result.state.food.pageSnapshot;
      store.saveWorkout(`m:${snap.id}`, { chatKey, ...snap, createdAt: now().toISOString() });
    }
    store.setChat(chatKey, result.state);
    if (result.intent === 'plan') {
      store.saveWorkout(workoutId, { chatKey, workout: result.state.active, createdAt: now().toISOString(), status: 'open' });
    }
    let replies = result.replies;
    const llm = { fetchImpl, baseUrl: config.llmBaseUrl, apiKey: config.llmApiKey, model: config.llmModel };
    if (result.intent === 'unknown') {
      const ai = await askCoach({ ...llm, text });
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
        replies = [logItems(state, items, { date, source: 'ai' })];
        store.setChat(chatKey, state);
        return { intent: 'eatlog', replies };
      }
    }
    return { intent: result.intent, replies };
  }

  // ---------- Daily check-ins: morning plan and evening summary, sent on each person's local time.
  // Only for people who said yes, who haven't opted out, and who texted in the last 7 days.
  // A message is sent at most once a day, within 2 hours of its time (so a restart doesn't send stale ones).
  async function runSchedule() {
    const sent = [];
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
      for (const kind of ['morning', 'evening']) {
        const at = r[kind];
        if (at == null || r.sent[kind] === date || minutes < at || minutes >= at + 120) continue;
        const mealId = crypto.randomBytes(9).toString('base64url');
        const text = kind === 'morning'
          ? morningMessage(state, { now: now(), tz: config.tz, mealId, mealUrl: (id) => `${config.publicBaseUrl}/m/${id}` })
          : summaryMessage(state, { now: now(), tz: config.tz });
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
        store.addTurn({ at: now().toISOString(), person, role: 'coach', text: kind === 'morning' ? redact(text) : '[private: daily summary]' });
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
    if (m.isFromMe || m.isGroup || !m.chatId || !m.sender || !m.text) return { status: 200, body: { ignored: 'not_direct_text' } };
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
    const { intent, replies } = await reply(`linq:${m.chatId}`, m.text);
    const st = store.getChat(`linq:${m.chatId}`);
    if (st && st.person !== person) { st.person = person; store.setChat(`linq:${m.chatId}`, st); } // same anonymous id for check-ins
    // Height, weight, age and calorie targets never appear in the public live feed.
    const isPrivate = PRIVATE_INTENTS.test(intent);
    store.addTurn({ at: now().toISOString(), person, role: 'user', text: isPrivate ? '[private: body info]' : redact(m.text) });
    let delivery = 'dry_run';
    for (const [i, text] of replies.entries()) {
      store.addTurn({ at: now().toISOString(), person, role: 'coach', text: isPrivate ? '[private: calorie target]' : redact(text) });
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

  async function brain(body) {
    const text = String(body?.text ?? '').slice(0, 500);
    const session = /^[a-z0-9-]{1,40}$/i.test(body?.session ?? '') ? body.session : 'judge';
    if (!text.trim()) return { status: 400, body: { error: 'text_required' } };
    const { intent, replies } = await reply(`web:${session}`, text);
    const suggestions = suggestionsFor(intent, store.getChat(`web:${session}`));
    return { status: 200, body: { intent, replies, suggestions, simulated: true, note: 'Web test only. No iMessage was sent.' } };
  }

  // Public workout page data. Holds no personal details: just the plan and how to do it.
  // Meal page: recipes for today and tomorrow, and a grocery list for 1 to 7 days.
  function mealView(id, daysParam) {
    const rec = WORKOUT_ID.test(id) ? store.getWorkout(`m:${id}`) : null;
    if (!rec) return null;
    const days = [1, 3, 7].includes(Number(daysParam)) ? Number(daysParam) : rec.days ?? 3;
    const dayMeals = rec.plans.slice(0, 2).map((plan, i) => {
      const items = MEALS.map((m) => recipeDetail(plan[m], { hide: rec.hide })).filter(Boolean);
      return {
        label: i === 0 ? 'Today' : 'Tomorrow', items,
        kcal: rec.hide ? null : items.reduce((n, r) => n + r.kcal, 0),
        protein: rec.hide ? null : items.reduce((n, r) => n + r.protein, 0),
      };
    });
    return {
      goal: rec.goal ? GOALS[rec.goal].label : null, tip: GOAL_FOOD_TIP[rec.goal] ?? GOAL_FOOD_TIP.health,
      hide: !!rec.hide, targets: rec.hide ? null : rec.targets, tab: rec.tab, days,
      dayMeals, grocery: groceryData(rec.plans.slice(0, days)),
    };
  }

  function workoutView(id) {
    const rec = WORKOUT_ID.test(id) ? store.getWorkout(id) : null;
    if (!rec) return null;
    const w = rec.workout;
    return {
      title: `${w.minutes}-min ${FOCUS_LABEL[w.focus]} workout`,
      equipment: EQUIPMENT_LABEL[w.equipment],
      level: w.level,
      goal: w.goal ? GOALS[w.goal].label : null,
      restTip: (GOALS[w.goal] ?? GOALS.health).rest,
      restSec: w.restSec ?? 50,
      circuit: w.goal === 'fat_loss', // one set of each move in a row, then repeat
      status: rec.status,
      exercises: w.exercises.map((e) => {
        const m = e.dose.match(/^(\d+) × (\d+)(s?)$/); // "3 × 12" or "3 × 40s"
        const info = infoFor(e.name);
        return {
          name: e.name,
          dose: e.dose,
          sets: m ? Number(m[1]) : 1,
          holdSec: m && m[3] ? Number(m[2]) : null,
          muscles: info?.muscles ?? null,
          steps: info?.steps ?? [],
          mistake: info?.mistake ?? null,
          demo: demoUrl(e.name),
        };
      }),
    };
  }

  // "I finished" on the page: logs the workout the same way as replying DONE in iMessage.
  async function finishWorkout(id, body) {
    const rec = WORKOUT_ID.test(id) ? store.getWorkout(id) : null;
    if (!rec) return { status: 404, body: { error: 'not_found' } };
    if (rec.status === 'done') return { status: 200, body: { ok: true, already: true, message: 'Already logged 💪' } };
    const state = store.getChat(rec.chatKey);
    if (state?.active?.id !== id) {
      return { status: 409, body: { error: 'replaced', message: 'This workout was replaced by a newer one. Open the latest link from the coach.' } };
    }
    const feedback = { easy: ' too easy', hard: ' too hard' }[body?.feedback] ?? '';
    const { replies } = await reply(rec.chatKey, `done${feedback}`);
    store.saveWorkout(id, { ...rec, status: 'done' });
    return { status: 200, body: { ok: true, message: replies[0] } };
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
      .replaceAll('{{NUMBER_NOTE}}', number ? 'Opens iMessage with START ready to send.' : 'Demo number shown. The live Linq number is not set yet.');
  }

  async function http(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const send = (status, body, type = 'application/json') => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    try {
      if (req.method === 'GET' && url.pathname === '/') return send(200, renderPage(), 'text/html; charset=utf-8');
      if (req.method === 'GET' && url.pathname === '/api/health') return send(200, { ok: true, service: 'iron-women' });
      if (req.method === 'GET' && url.pathname === '/api/turns') return send(200, { turns: store.lastTurns(5) });
      const wPage = url.pathname.match(/^\/w\/([^/]+)$/);
      if (req.method === 'GET' && wPage) return send(200, workoutPage, 'text/html; charset=utf-8');
      const mPage = url.pathname.match(/^\/m\/([^/]+)$/);
      if (req.method === 'GET' && mPage) return send(200, mealsPage, 'text/html; charset=utf-8');
      const mApi = url.pathname.match(/^\/api\/m\/([^/]+)$/);
      if (req.method === 'GET' && mApi) {
        const view = mealView(mApi[1], url.searchParams.get('days'));
        return view ? send(200, view) : send(404, { error: 'not_found' });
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
      if (req.method === 'POST' && (url.pathname === '/api/brain' || url.pathname === '/webhooks/linq')) {
        const raw = await readBody(req, 100_000);
        if (url.pathname === '/api/brain') {
          let body;
          try { body = JSON.parse(raw.toString('utf8') || '{}'); } catch { return send(400, { error: 'bad_json' }); }
          const r = await brain(body);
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

  return { http, linqWebhook, brain, reply, workoutView, finishWorkout, mealView, runSchedule };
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
