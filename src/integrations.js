import crypto from 'node:crypto';

// Merry Shipmas user id, exactly as the official starter (nerdconf/shipmas-starter) computes it:
// HMAC-SHA256(key = MS_INGEST_KEY, `${MS_PROJECT_ID}:linq:${sender}`) -> u_<first 24 hex>.
export function msPersonId({ key, projectId, sender }) {
  const digest = crypto.createHmac('sha256', key.trim()).update(`${projectId.trim()}:linq:${String(sender).trim()}`).digest('hex');
  return `u_${digest.slice(0, 24)}`;
}

// Merry Shipmas user counter. Sends only the hashed id, never phone numbers or message text.
export async function trackUser({ fetchImpl, url, key, projectId, sender }) {
  if (!key || !projectId) return { skipped: true };
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-MS-Ingest-Key': key },
      body: JSON.stringify({ project_id: projectId, channel: 'linq', hashed_person_id: msPersonId({ key, projectId, sender }) }),
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false };
  }
}

const SYSTEM =
  'You are Iron Women, a warm, direct strength coach for women, texting over iMessage. ' +
  'Answer in under 300 characters, plain text, no markdown. Support strength and health; never weight-shame or push extreme dieting. ' +
  'For pain, injury, pregnancy or medical questions, suggest seeing a professional. ' +
  'If she is pregnant, or had a baby and is not cleared by her doctor, never suggest a workout, STRETCH, yoga or "20 min at home": only a walk if her doctor or midwife says it is OK. ' +
  'For supplements (creatine, protein powder, pills), give one short neutral fact and say to check with a doctor or pharmacist first. Never recommend fat burners, diet pills or detox teas. ' +
  'The only reminders are a workout nudge, a morning plan and an evening summary. Never offer water, sleep, meal or medicine reminders, and never call the workout reminder something else. ' +
  'Reply in the language they write in. Sound like a friend texting: no "Hey girl", no em dashes, at most one emoji. ' +
  'Calories are fine to talk about when they ask; never shame. If they tell you what they ate, say they can text it like "salmon and fries for lunch" or send a photo of the plate, and I will log it; "calories today" shows the total. ' +
  'If they are tired, going to sleep, busy or say later, do not push a workout now: be kind and say they can text "workout 7am" for a daily workout reminder. Suggest "workout 7am" only then, or when they ask about reminders. ' +
  'Never offer to find doctors, clinics, gyms, products or places, and never say you can see videos or links. ' +
  'Otherwise, you may end by inviting them to text their time and equipment for a workout. ' +
  'You only talk: you cannot change settings, reminders, logs or plans. Never say you did ("no more reminders", "logged it"); tell them what to text instead. ' +
  'Never say you love them, and never act as a partner or friend in a romantic way. ' +
  'Be honest: you are an AI coach, never a person. Never invent your own past, clients or experience ("I have worked with women in their 50s"). ' +
  'Only suggest these texts, never others: "20 min at home" (a workout), STRETCH (yoga and stretching), MEALS (meal ideas for today, not a food log), "I have eggs and spinach" (recipe ideas), "ran 30 min" (log a workout), "I had a burrito" (log food), CALORIES (a calorie target), "workout 7am" (a daily reminder), SETTINGS, DASHBOARD (progress page), HELP.';

// Optional free-form answers via any OpenAI-compatible API (Nebius Token Factory or OpenAI). Off unless configured.
const RECIPE_SYSTEM =
  'You are the Iron Women cooking helper, texting over iMessage. The user lists food they have. ' +
  'Write ONE simple, healthy recipe that uses mostly what they listed plus basic staples (oil, salt, pepper, spices, soy sauce). ' +
  'Plain text, no markdown, no asterisks, under 700 characters. Format: first line "🍳 <recipe name>", then "⏱ <minutes> min · about <grams> g protein", ' +
  'then "Ingredients:" with "• " lines, then "Steps:" with 3 to 5 numbered lines. ' +
  'If they listed nothing edible, ask what food they have. Never mention calories, dieting or weight. ' +
  'Always cook meat, fish and eggs through.';

export async function askCoach({ fetchImpl, baseUrl, apiKey, model, text, about = null, history = [] }) {
  const system = about ? `${SYSTEM}\nWhat she told you before, which your answer must respect: ${about}.` : SYSTEM;
  return honest(await chat({ fetchImpl, baseUrl, apiKey, model, system, text, maxTokens: 200, history }));
}

// Safety facts she told the coach, in plain words, for the chat model.
const ABOUT = { pregnancy: 'she is pregnant', postpartum: 'she recently had a baby', knees: 'bad knees', back: 'a bad back', wrists: 'bad wrists',
  shoulders: 'bad shoulders', neck: 'a sore neck', hips: 'bad hips', ankles: 'bad ankles' };
export function aboutHer(state, now = new Date()) {
  const facts = (state?.moves?.avoid ?? []).map((k) => (k === 'postpartum' && !state.moves.cleared ? 'she recently had a baby and her doctor has not cleared her yet' : ABOUT[k])).filter(Boolean);
  if (state?.warnUntil && Date.parse(state.warnUntil) > now.getTime()) facts.unshift(`earlier today she reported ${state.warnKind ?? 'a warning sign'}, so tell her not to work out until a doctor has checked her, and to call 911 if it comes back or gets worse`);
  if (state?.careUntil && Date.parse(state.careUntil) > now.getTime()) facts.unshift('earlier today she said she was in deep emotional pain and got crisis line numbers (988, or text HOME to 741741), so be warm and gentle, ask how she is doing, remind her those lines are there any time, and do not push workouts, food or goals');
  return facts.length ? facts.join(', ') : null;
}

// The coach is an AI: drop any sentence where the model claims a human past, clients, or being a person.
const MADE_UP = /\b(?:i(?:'ve| have)? (?:worked|coached|trained|helped|seen) (?:with )?(?:so many |many |lots of |countless |hundreds of )?(?:women|clients|people|ladies)|my (?:clients|students|years of)|(?:i'?m|i am) (?:a )?(?:real )?(?:person|human)|no bots?|i (?:show up|work out|train|lift|run|get tired|struggle) (?:when|even|too)\b|i(?:'ve| have) been there)\b/i;
export function honest(text) {
  if (!text) return text;
  const kept = text.split(/(?<=[.!?])\s+/).filter((s) => !MADE_UP.test(s.replace(/[’‘]/g, "'")));
  return kept.length ? kept.join(' ') : null;
}

// Custom recipe from whatever the user has, when the built-in recipes don't fit well.
export function askRecipe({ fetchImpl, baseUrl, apiKey, model, text, avoid }) {
  const note = avoid ? `\n(Diet: ${avoid}. Do not use those foods.)` : '';
  return chat({ fetchImpl, baseUrl, apiKey, model, system: RECIPE_SYSTEM, text: text + note, maxTokens: 400 });
}

const ESTIMATE_SYSTEM =
  'You estimate calories and protein for food someone ate, using typical US restaurant or home portions. ' +
  'Reply with ONLY JSON, no other text: {"items":[{"name":"short dish name","kcal":123,"protein":12}]}. ' +
  'One entry per dish or drink. If the message is not about food they ate, reply {"items":[]}.';

// Calories for a dish the built-in list doesn't know. Returns [{ name, kcal, protein, qty }] or null.
export async function askEstimate({ fetchImpl, baseUrl, apiKey, model, text }) {
  const out = await chat({ fetchImpl, baseUrl, apiKey, model, system: ESTIMATE_SYSTEM, text, maxTokens: 300, raw: true });
  if (!out) return null;
  try {
    const json = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1));
    const items = (json.items ?? [])
      .filter((i) => i && typeof i.name === 'string' && Number(i.kcal) > 0 && Number(i.kcal) <= 3000)
      .slice(0, 6)
      .map((i) => ({ name: i.name.slice(0, 40).toLowerCase(), kcal: Math.round(Number(i.kcal) / 10) * 10, protein: Math.max(0, Math.round(Number(i.protein) || 0)), qty: 1 }));
    return items.length ? items : null;
  } catch {
    return null;
  }
}

async function chat({ fetchImpl, baseUrl, apiKey, model, system, text, maxTokens, raw = false, history = [] }) {
  if (!apiKey || !baseUrl || !model) return null;
  try {
    const res = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature: 0.5,
        messages: [{ role: 'system', content: system }, ...history, { role: 'user', content: text }],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const content = json.choices?.[0]?.message?.content ?? '';
    const out = (raw ? content : content.replace(/\*\*?|#+ /g, '').replace(/\s*—+\s*|\s+–\s+|(?<=[^\d\s])–(?=[^\d\s])/g, ', ').replace(/,\s*,/g, ',').replace(/([，。！？]),\s*/g, '$1')).trim();
    return out ? out.slice(0, 1200) : null;
  } catch {
    return null;
  }
}
