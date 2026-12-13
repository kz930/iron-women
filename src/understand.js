// Understand everyday messages: an open model on Nebius turns what she wrote into one or two of the
// bot's own commands, which the tested rules in brain.js then carry out. Short exact commands skip this.
// Only the message text is sent (no phone number). If the model is off, slow or unsure, the rules run as before.
import { nebiusChat } from './nebius.js';

const SYSTEM = `You route text messages for Iron Women, a fitness and food coach for women over iMessage.
Turn the message into 1 or 2 commands from this list, filled in with her details. Reply with JSON only:
{"commands":["..."]}  or  {"chat":true} when she asks a question, wants advice, or is just talking.

Commands (copy the shape exactly, in English):
WORKOUTS
- "30 min at home legs" / "20 min dumbbells upper" / "45 min at the gym" : she wants a workout now (minutes, place or equipment, body part if said)
- "done" / "done too easy" / "done too hard" : she finished the workout
- "ran 30 min" / "walked 40 min" / "did yoga 45 min" : log a workout she did on her own
- "skip" : she is resting today
- "sleep, jog tomorrow" / "not now" / "tired" : she won't train now (keep "sleep" and any move she plans for later)
FOOD
- "I had <foods> for <breakfast|lunch|dinner|snack|dessert>" : log what she ate (translate foods to English, keep amounts)
- "it was <breakfast|lunch|dinner|snack|dessert>" : the food she just logged was a different meal
- "undo" : remove the last food she logged
- "calories today" : what she ate today and the total
- "meals" : ideas for what to eat today
- "I have <ingredients>" : dinner ideas from her fridge
- "grocery list"
BODY
- "my period started <dec 3|yesterday|3 days ago>" / "period ended <yesterday|today|dec 8>" / "cycle" / "cycle off"
- "bad knees" / "bad back" / "no jumping" / "no <move>" / "I love <move>" / "moves" / "clear moves"
- "calories" : her daily calorie target
REMINDERS
- "workout 7am" (daily nudge to move) / "morning 7:30" / "summary 10pm" / "no workout reminder" / "reminders off" / "time zone <city>"
OTHER
- "stats" / "dashboard" (charts of her progress) / "settings" / "help"

Rules: never invent foods, numbers or times she did not say. Use dates as she said them. If she says "tomorrow at 7" for a workout, use "workout 7am".
If a message mixes a command and a question, give the command. If unsure, reply {"chat":true}.`;

const CJK = /[㐀-鿿]/;

// Natural sentences go to the model; short exact commands ("workout 6pm", "too easy", "2") and setup answers don't.
export function shouldUnderstand(text, state) {
  const t = String(text ?? '').trim();
  if (!t || t === '[photo]' || t.length > 500) return false;
  if (state?.onboarding) return false;
  if (state?.food?.pendingAdd?.length) return false; // a yes/no question is open
  if (/^[\d\s,.]+$/.test(t)) return false; // picking an option
  if (CJK.test(t)) return true;
  return t.split(/\s+/).length >= 4;
}

export function parseRoute(raw) {
  try {
    const json = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    if (json.chat === true) return { chat: true };
    const commands = (Array.isArray(json.commands) ? json.commands : [])
      .filter((c) => typeof c === 'string' && c.trim() && c.length <= 200)
      .map((c) => c.trim())
      .slice(0, 2);
    return commands.length ? { commands } : null;
  } catch {
    return null;
  }
}

export async function understand({ fetchImpl, baseUrl, apiKey, model, text, justLogged = false }) {
  const note = justLogged ? '\n(She logged food a moment ago.)' : '';
  const res = await nebiusChat({
    fetchImpl, baseUrl, apiKey, model, maxTokens: 120, temperature: 0, timeoutMs: 6000,
    messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: String(text).slice(0, 500) + note }],
  });
  if (!res.ok) return { route: null, telemetry: res.telemetry, error: res.error };
  return { route: parseRoute(res.text), telemetry: res.telemetry };
}
