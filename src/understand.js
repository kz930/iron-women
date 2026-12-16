import { parseMovePrefs, SORE } from './movePrefs.js';
import { foodSafety } from './foodSafety.js';
import { parseReps } from './moves.js';
import { fullBodyStats, parseCustomKcal } from './body.js';
import { healthNote } from './health.js';
import { quickAnswer } from './answers.js';
import { howToMove } from './exercises.js';
import { REMINDER_ASK, TODAY_EDIT, parseRequest, CLEARED, EXERCISE_Q, walkOnly } from './brain.js';
import { parseMove } from './moves.js';
import { parseDiet } from './food.js';
// Understand everyday messages: an open model on Nebius turns what she wrote into one or two of the
// bot's own commands, which the tested rules in brain.js then carry out. Short exact commands skip this.
// Only the message text is sent (no phone number). If the model is off, slow or unsure, the rules run as before.
import { EXERCISES_ZH } from './exercises-zh.js';
import { RECIPES_ZH } from './recipes-zh.js';
import { RECIPE_LIST } from './food.js';
import { nebiusChat } from './nebius.js';

const SYSTEM = `You route text messages for Iron Women, a fitness and food coach for women over iMessage.
Turn the message into 1 or 2 commands from this list, filled in with her details. Reply with JSON only:
{"commands":["..."]}  or  {"chat":true} when she asks a question, wants advice, or is just talking.

Commands (copy the shape exactly, in English):
WORKOUTS
- "<N> min at home <body part>" / "<N> min dumbbells <body part>" / "<N> min at the gym <body part>" : she wants a workout now. Keep the body part she names (legs, upper body, arms, back, core, full body). <N> is HER number of minutes
- "next workout" : she asks what WORKOUT or exercise to do today or tomorrow (练什么, 做什么运动), but gives no minutes
- "done" / "done too easy" / "done too hard" : she finished the workout
- "<N> min stretch" : she wants a yoga or stretch session now (拉伸, 瑜伽, 伸展, 想拉伸一下). Use 15 if she gives no minutes
- "warm up" / "cool down" : she wants a short warm-up (热身) or cool-down (放松) now
- "ran 5 km" / "walked 3 miles" : a distance she did. Keep the distance and its unit; never turn km or miles into minutes
- "ran" / "walked" : she did it but gave no time or distance
- "ran <N> min" / "walked <N> min" / "did yoga <N> min" : log a workout she did on her own. Only when she says she ALREADY did it (跑了, 做了瑜伽)
- "skip" : she is resting today
- "sleep, jog tomorrow" / "not now" / "tired" : she won't train now (keep "sleep" and any move she plans for later)
FOOD
- "I had <foods> for <breakfast|lunch|dinner|snack|dessert>" : log what she ate (translate foods to English, keep amounts)
- "it was <breakfast|lunch|dinner|snack|dessert>" : the food she just logged was a different meal
- "undo" : remove the last food she logged
- "calories today" : what she ate today and the total
- "meals" / "meals tomorrow" : what to eat today / tomorrow (吃什么, what should I eat), meal ideas or a meal plan
- "I have <ingredients>" : dinner ideas from her fridge
- "grocery list"
BODY
- "goal lose fat <amount>" / "goal build muscle" / "goal get stronger" / "goal feel healthier" : what she wants to achieve ("I want to lose 10 pounds by christmas", 想减肥). Keep any amount like "10 lb". Never "stats"
- "my period started <today|dec 3|yesterday|3 days ago>" (来了, 来月经了, started with no day: today) / "period ended <yesterday|today|dec 8>" / "cycle" / "cycle off"
- "weak knees" / "weak back" : a weak or problem spot (腿没力, 腰不好). Never a goal
- "stronger legs" / "stronger arms" / "core strength" : she wants a muscle stronger (加强腿部力量). Never a goal
- "bad knees" / "bad back" / "bad shoulder" / "no jumping" / "no <move>" / "I love <move>" / "moves" / "clear moves"
- "calories" : her daily calorie target
REMINDERS
- "workout <time>" (daily nudge to move, like "workout 7am") / "morning <time>" / "summary <time>" / "no workout reminder" / "reminders off" / "time zone <city>"
OTHER
- "stats" (how she is doing this week) / "dashboard" (charts of her progress) / "settings" / "help"

Rules: never invent foods, numbers or times she did not say. Copy her numbers exactly (20 stays 20). Use dates as she said them. If she says "tomorrow at 7" for a workout, use "workout 7am". Use a reminder command only when she asks to be reminded or gives a time. A question like "what should I do tomorrow?" or "明天做什么运动" is "next workout", never a reminder. A question about eating ("明天吃什么", "what should I eat") is "meals", never a workout. "stop reminding me" is "reminders off". "skipping today" is "skip". "how am I doing" is "stats". A food or drink name alone ("boba", "a banana") is food she had.
For thanks, hello or small talk, reply {"chat":true}.
If a message mixes a command and a question, give the command. If unsure, reply {"chat":true}.
Earlier messages, when shown, are context only. If her new message changes something she just asked for (like "make it 7" right after a 6 pm workout reminder), give the full new command, like "workout 7pm".`;

const CJK = /[㐀-鿿]/;

// Short words the rules already know in both languages: a greeting, stretch, warm-up or cool-down.
const RULES_KNOW = /^(?:(?:it was |that was |way )?(?:too easy|too hard)|太难了?|太简单了?|太累了|太轻松了?|reset everything|reset all|start over|how bad (?:is|was) (?:that|it)|is (?:that|it) bad|did i ruin (?:it|everything|my diet|my progress)|what do you (?:know|remember) about me|(?:i'?m new(?: here)?[,.!]? ?)?(?:how do i (?:start|begin|get started)|where do i (?:start|begin))|what should i eat after (?:a |my )?workout|high[- ]protein snacks|(?:so )?(?:what(?:'s| is) this|what are you|who are you|how (?:do|does) (?:you|this|it) work|how (?:do i|to) use (?:this|you|it)|what can you do|what do you do|这是什么|你是谁|怎么用|你能做什么)[?？!.]*|tone up|get toned|lose fat|build muscle|hi|hello|hey|start|stretch|yoga|warm ?up|cool ?down|你好|您好|嗨|哈喽|哈啰|开始|在吗|拉伸|伸展|瑜伽|热身|放松)[\s!！.。~～呀啊吧呢?？]*$/i;

// Natural sentences go to the model first; short exact commands ("workout 6pm", "too easy", "2") and setup answers don't.
export function shouldUnderstand(text, state) {
  if (!couldUnderstand(text, state)) return false;
  const t = String(text ?? '').trim();
  if (RULES_KNOW.test(t)) return false;
  if (foodSafety(t)) return false;
  if (/\b(are you (?:a )?(?:real|human|a person|a bot|a robot|an? ai)|is this (?:a )?(?:real person|human|a bot|ai)|is my (?:data|info|information|privacy)|do you (?:store|save|keep|sell) my|privacy)\b|你是(?:真人|机器人)|是真人吗|隐私/i.test(t)) return false; // honest, fixed answers
  if (fullBodyStats(t)) return false;
  if (healthNote(t)) return false;
  if (quickAnswer(t)) return false;
  if (/^(?:pace|speed)\s+\w+[.!]*$/i.test(t.trim())) return false; // calorie pace
  if (/\bwhat (?:did|have) i (?:eat|eaten|had)\b|\b(?:my food log|what i ate)\b|^(?:and |so )?what about my food\??$|今天吃了什么|吃了啥/.test(t.toLowerCase())) return false; // "what did I eat today": her food log
  if (CLEARED.test(t.toLowerCase())) return false; // cleared after a birth
  if (walkOnly(state) && (EXERCISE_Q.test(t.toLowerCase()) || /\bwalk/i.test(t))) return false; // exercise questions while pregnant: a fixed answer
  if (parseCustomKcal(t) != null || /^(?:please )?(?:save|set|update|change|log|record) (?:my )?weight\b|^(?:forget|remove|clear|delete|drop) (?:about )?(?:my |the )?(?:knees?|back|lower back|shoulders?|hips?|ankles?|neck|wrists?|feet|foot|elbows?|core)(?: limits?)?[.!]*$|^(?:turn (?:off )?everything|turn it all off|stop everything)\b/i.test(t.trim())) return false; // calories, weight, a limit, all check-ins off
  if (/^(?:please )?(?:stop|don'?t|do not) (?:texting|messaging|sending|text|message) me (?:in the|every|each|at) (?:mornings?|evenings?|night)\b|^(?:can you |please )?(?:show|send|give) me my (?:week|month|progress|dashboard|stats page)\b/i.test(t.trim())) return false; // one reminder off, the dashboard
  if (/\bday \d{1,2} of (?:my )?period\b|\b(?:skipped|missed) (?:my )?(?:workout|gym|training)\b/i.test(t)) return false; // cycle day, a skipped workout
  { const r = parseRequest(t); if (r.minutes != null && (r.equipment || r.focus) && (t.split(/\s+/).length <= 8 || /\b(?:new to|beginner|just starting|out of shape|never (?:worked out|exercised))\b/i.test(t)) && t.split(/\s+/).length <= 14) return false; } // "upper body with bands 20": the rules build it
  if (/\b(?:bored|boring|something (?:different|new)|mix it up|switch it up|same (?:moves|workouts?|exercises)|repetitive)\b/i.test(t) && t.split(/\s+/).length <= 10) return false; // new moves from the rules
  if (/\b(?:quiet|without (?:making )?(?:any )?noise|no noise|downstairs neighbou?rs?)\b|安静|楼下/i.test(t) && t.split(/\s+/).length <= 14) return false; // quiet: no jumping, saved by the rules
  if (/\b(?:lose|drop) (?:weight|fat)\b.*\b(?:build|gain|tone)\b|\b(?:build|gain)\b.*\b(?:lose|drop) (?:weight|fat)\b|\b(?:gain|put on) (?:some )?weight\b|\bbulk(?:ing)?\b/i.test(t) && t.split(/\s+/).length <= 14) return false; // goals: one clear answer
  if (/\bgrocer\w*|\bshopping list\b/i.test(t) && t.split(/\s+/).length <= 8) return false; // GROCERY: the rules know the days
  if (/^(?:(?:i'?m|i am|im) (?:a beginner|new|advanced|experienced)[,.!]? *)?(?:make it |make them )?(?:easier|harder)(?: please)?[.!]*$|^(?:it was |that was )?(?:perfect|just right)[.!]*$/i.test(t.trim())) return false; // level feedback
  if (parseRequest(t).equipment && t.split(/\s+/).length <= 10 && /\b(?:what (?:should|can|do) i do|what to do|workout|give me|plan|train)\b/i.test(t) && !/\b(?:wear|bring|eat|drink|buy|pack)\b/i.test(t)) return false; // "i'm at the gym, what should i do": the rules build it
  if (/\b(?:breakfast|lunch|dinner|snack|meal|recipe)s?\b.*\b(?:under|below|less than) \d{3}|\b(?:halal|kosher)\b/i.test(t)) return false; // recipe ideas under a calorie cap, halal/kosher food needs
  if (parseRequest(t).minutes != null && parseMovePrefs(t.toLowerCase())) return false; // time and a body limit: the rules keep both
  if (/\b(?:breakfast|lunch|dinner|snack|meal)s? (?:ideas?|options?|recipes?)\b/i.test(t) && /vegetarian|vegan|veggie|meatless|plant[- ]based|pescatarian|protein|\bno \w+/i.test(t)) return false; // recipe ideas
  if (/\b(?:had|ate|eaten)\b.*\b(?:(?:whole|entire|half (?:a|the)) (?:pizza|pie)|(?:whole |entire |big |family[- ]size )?(?:bag|sleeve|box) of)\b/i.test(t)) return false; // the rules count the slices
  if (/\b(?:idk|i don'?t know|not sure|no idea|don'?t know) (?:where|how) to (?:start|begin)\b/i.test(t)) return false; // the short intro
  if (/^(?:i weigh|my weight is|i weighed in at|weighed in at|now i weigh)\b|^(?:bmi|my bmi|what'?s my bmi)\b|\bam i (?:obese|overweight|underweight)\b|\b(?:good|healthy|ideal) weight (?:for me|for my height)\b|\bhow much should i weigh\b/i.test(t.trim())) return false; // weight and BMI: real math
  if (/\b(?:goal|want|wanna|trying|training for|train for|sign(?:ed)? up for|hope|plan|need)\b.*\b(?:5k|10k|half[- ]marathon|marathon|triathlon|fun run)\b/i.test(t)) return false; // a running goal
  if (/\$\s?\d+\b.*\b(?:groceries|grocery|food|week)\b|\b\d+ (?:dollars|bucks)\b.*\b(?:groceries|grocery|food|week)\b|\b(?:more|i (?:like|love|prefer))\s+[a-z]+(?: and [a-z]+)?\s+(?:food|dishes|meals|recipes|cuisine)\b/i.test(t)) return false; // budget food, food style
  if (/\b(?:give me|send me|suggest|recommend|ideas? for|what'?s a good)\b.*\b(?:breakfast|lunch|dinner|snack|meal|recipe)s?\b/i.test(t) && /vegetarian|vegan|veggie|meatless|plant[- ]based|pescatarian|protein/i.test(t)) return false; // recipe ideas from the built-in list
  if (state?.active && TODAY_EDIT.test(t.toLowerCase().trim())) return false;
  if (state?.active && /^(?:i'?m|i am|im) (?:actually )?(?:at|in) (?:the |a |my )?(?:park|hotel|office|beach|work)(?: actually| now| today)?[.!]*$/i.test(t.trim())) return false; // the open workout, somewhere else
  if (/^(?:can you |please |could you )?(?:give me |send me |i want )(?:a |an )?(?:harder|tougher|more intense|easier|lighter|gentler) (?:workout|one)/i.test(t.trim())) return false; // a change to the workout she has open
  if (/^(?:(?:swap|change|switch|replace|different|another|other|new)(?: (?:my|the|today'?s))? (?:breakfast|lunch|dinner|snack)|(?:换|换个|换一个|换掉)(?:早餐|早饭|午餐|午饭|晚餐|晚饭|加餐))[.!]?$/i.test(t.trim())) return false; // swap one planned meal // a common question with a fixed, careful answer
  if (REMINDER_ASK.test(t.toLowerCase().trim())) return false;
  if (/^(?:no|no more|stop|stop the|turn off|cancel|i don'?t (?:want|need)) (?:the |my |any )?(?:mornings?|summary|summaries|evenings?|night(?:ly)?|workout|exercise) ?(?:messages?|plans?|texts?|check-?ins?|reminders?|nudges?|summar(?:y|ies))?/i.test(t.trim())) return false; // turning one daily text off
  if (/\bburn(?:ed|t)?\b.*[?？]?$/i.test(t) && /calor|cals?\b|kcal/i.test(t) || /消耗了?多少/.test(t)) return false; // today's burn: the rules have the numbers
  if (/\b(?:last night|yesterday)\b|昨晚|昨天/i.test(t) && /\b(?:had|ate|drank)\b|吃了|喝了/i.test(t) && t.split(/\s+/).length <= 14) return false; // yesterday's food: the rules log it on yesterday // asking about reminders must never turn them off
  if (/\b(?:cheap|budget|affordable|inexpensive)\b.*\b(?:meals?|food|eating|groceries)\b|\bon a budget\b|\bpost[- ]workout (?:meal|food|snack)/i.test(t)) return false; // food questions with a direct answer
  const low = t.toLowerCase();
  if (parseMove(low)) return false; // "did a 45 min pilates class": the rules know the activity and the minutes
  if (parseMovePrefs(low) && low.split(/\s+/).length <= 8) return false; // "I can't do push-ups", "no burpees": the rules keep the exact move
  if (/^(?:i (?:just )?(?:got|bought|have|own)|i'?ve got|got)\b.*\b(?:dumbbells?|weights|bands?)\b/.test(low)) return false; // what she has at home
  if (/\b(?:don'?t eat|allergic|intolerant|vegan|vegetarian|pescatarian|dairy[- ]free)\b/.test(low) && parseDiet(low)) return false; // food needs // a health condition: the careful, fixed answer
  if (howToMove(t.toLowerCase())) return false; // how-to for a move: the rules know the real steps // "I'm 5'4, 140 lb, 30": saved by the rules
  if (parseReps(t.toLowerCase())) return false; // "did 50 pushups": the rules log it exactly
  if (state?.active && /\b(shorter|make it short|less time|too long|swap|replace|switch out)\b|短一点|短点|太长|换掉|换一下/i.test(t)) return false; // change today's workout // eating safety: always the careful, fixed answer
  const mp = parseMovePrefs(t);
  if (mp?.strengthen?.length || mp?.more?.length || mp?.healed?.length || mp?.avoid?.some((k) => k === 'pregnancy' || k === 'postpartum')) return false;
  if (CJK.test(t) && t.length <= 12 && mp?.avoid?.length) return false; // "膝盖酸痛", "腰疼": the rules know these
  if (SORE.test(t.toLowerCase()) && !mp && !/stretch|yoga|拉伸|伸展|瑜伽|\d/i.test(t)) return false; // "so sore from yesterday": the rules suggest a stretch // "strengthen my core", "想加强膝盖": the rules know these exactly
  if (CJK.test(t)) return true;
  return t.split(/\s+/).length >= 4;
}

// Short messages ("stop reminding me", "how am i doing"): the rules try first, the model only when they don't know it.
export function couldUnderstand(text, state) {
  const t = String(text ?? '').trim();
  if (!t || t === '[photo]' || t.length > 500) return false;
  // During setup, answers go to the rules. A message with no numbers during the height/weight question is not an answer.
  if (state?.onboarding && !(state.onboarding === 'body' && !/\d|[一二三四五六七八九十百]|^skip\b/i.test(t))) return false;
  if (state?.food?.pendingAdd?.length) return false; // a yes/no question is open
  if (/^[\d\s,.]+$/.test(t)) return false; // picking an option
  return true;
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

export async function understand({ fetchImpl, baseUrl, apiKey, model, text, justLogged = false, history = [] }) {
  const note = justLogged ? '\n(She logged food a moment ago.)' : '';
  // Earlier messages help with "what about tomorrow?" or "make that 30". Only her new message is routed.
  const before = history.length ? `Earlier in this chat, for context only (do not repeat these commands):\n${history.map((m) => `${m.role === 'user' ? 'She' : 'Coach'}: ${m.content.slice(0, 200).replace(/\n/g, ' ')}`).join('\n')}\n\nHer new message: ` : '';
  const res = await nebiusChat({
    fetchImpl, baseUrl, apiKey, model, maxTokens: 120, temperature: 0, timeoutMs: 6000,
    messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: before + String(text).slice(0, 500) + note }],
  });
  if (!res.ok) return { route: null, telemetry: res.telemetry, error: res.error };
  let route = parseRoute(res.text);
  const t = String(text).trim();
  if (history.length) {
    const lastBot = history.filter((m) => m.role === 'assistant').at(-1)?.content ?? '';
    const said = new Set(history.filter((m) => m.role === 'user').map((m) => m.content.trim().toLowerCase()));
    // A follow-up question after an answer ("why?", "what about after?", "how much should I take?"): answer it.
    const followUp = (/\?\s*$/.test(t) || t.split(/\s+/).length <= 5) && /^(?:and|or|so|but|what about|how about|why|what if|is (?:that|it|this)|are (?:they|those)|how (?:long|much|many|often|do i|should i)|what should i do|should i)\b/i.test(t);
    if (followUp && !/🏋️|🧘|(?:Today|Tomorrow)'s meals|Logged|✅/.test(lastBot)) route = { chat: true };
    // A command she sent earlier is not repeated for a new message.
    if (route?.commands) { const fresh = route.commands.filter((c) => !said.has(c.trim().toLowerCase())); route = fresh.length ? { commands: fresh } : { chat: true }; }
  }
  // "meals" needs food in her words, and not a question about a moment ("before a workout", "now", "to bring"): those are answered.
  if (route?.commands) {
    const foodWords = /\b(?:eat|food|meals?|breakfast|lunch|dinner|menu|cook|hungry)\b|吃|饭|菜/i.test(t);
    const moment = /\b(?:before|after|now|bring|pack|snack|for weight loss|good|best|healthy|right now)\b/i.test(t);
    const kept = route.commands.filter((c) => !/^meals?\b|^menu\b/i.test(c) || (foodWords && !moment) || /^(?:meals?|menu)$/i.test(t.trim()));
    // A calorie target needs calories in her words ("what else burns fat" is a question).
    const kept2 = kept.filter((c) => !/^calories$/i.test(c.trim()) || /cal|kcal|target|macro|卡|热量/i.test(t))
      // "I had almonds" only when she said she ate it: an idea the coach gave is not her food.
      .filter((c) => { const f = c.match(/^i (?:had|ate) (.+?)(?: for (?:breakfast|lunch|dinner|snack|dessert))?\.?$/i); return !f || /\b(?:had|ate|eaten|drank|drink|log|for (?:breakfast|lunch|dinner))\b|吃了|喝了/i.test(t) || f[1].toLowerCase().split(/[\s,]+/).some((w) => w.length > 3 && !/^(?:with|without|some|and|the|that|this|from|into|over|cup|cups|bowl|slice|slices|piece|small|large|plain)$/.test(w) && new RegExp(`\\b${w.replace(/[^a-z]/g, '')}`).test(t.toLowerCase())); })
      // "what's the best time to work out?": a question, not a request for a workout.
      .filter((c) => !(/^(?:next workout|\d+\s*min\b)/i.test(c) && /\?\s*$/.test(t) && /^(?:what|when|which|why|how|is|are|does|do|can|should)\b/i.test(t) && !/\d|\b(?:give|send|make) me\b|\bwhat should i do\b/i.test(t)));
    route = kept2.length ? { commands: kept2 } : { chat: true };
  }
  // "I'm going hiking for 3 hours tomorrow": her own plan, not a workout request.
  if (route?.commands && /\b(?:i'?m|i am|we'?re|gonna|going to|will|planning to)\b.*\b(?:tomorrow|tonight|this weekend|on (?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i.test(t) && !/\b(?:workout|plan|give me|send me|make me)\b/i.test(t)) route = { chat: true };
  // A goal must be in her words: "change my goal" alone picks nothing.
  if (route?.commands && !/lose|fat|weight|slim|lbs?\b|pounds?|kg|muscle|strong|tone|toned|fit\b|fitter|health|energy|abs\b|confiden|shape|lean|body|stamina|flexib|run|marathon|race|减|瘦|肌|壮|健康|力量/i.test(t)) {
    const kept = route.commands.filter((c) => !/^goal\b/i.test(c));
    route = kept.length ? { commands: kept } : null;
  }
  // "make it 7" right after a "6pm" reminder: 7 is a time she said.
  const lastHer = history.filter((m) => m.role === 'user').at(-1)?.content ?? '';
  const timeText = /^(?:actually,?\s*)?(?:make|change|move|switch) it(?: to)? \d{1,2}(?::\d\d)?\s*(?:am|pm)?[.!]?$/i.test(t) && /\b\d{1,2}(?::\d\d)?\s*(?:am|pm)\b/i.test(lastHer) ? t.replace(/(\d{1,2}(?::\d\d)?)/, 'at $1') : t;
  return { route: keepHerBody(keepHerLimits(keepHerNumbers(route, timeText), text), text), telemetry: res.telemetry };
}

// A minute count or amount the model wrote must be one she wrote. Times like "7am" may come from words ("早上7点").
// Limits she wrote inside a workout request ("bad knees", "no jumping") ride along with the workout command,
// even when the model leaves them out.
export function keepHerLimits(route, text) {
  if (!route?.commands) return route;
  const mp = parseMovePrefs(text);
  if (!mp?.avoid?.length && !mp?.like?.length) return route;
  if (route.commands.some((c) => parseMovePrefs(c))) return route; // the model kept them
  const words = [
    ...mp.avoid.map((k) => (['knees', 'wrists', 'back'].includes(k) ? `bad ${k}` : `no ${k}`)),
    ...mp.like.map((k) => `I love ${k}`),
  ];
  const i = route.commands.findIndex((c) => /^\d+ min\b/i.test(c));
  if (i < 0) return route;
  const commands = [...route.commands];
  commands[i] = `${commands[i]}, ${words.join(', ')}`;
  return { commands };
}

export function keepHerNumbers(route, text) {
  if (!route?.commands) return route;
  // Asking what to eat is never a workout.
  if (/吃|早餐|早饭|午餐|午饭|晚餐|晚饭|宵夜|\b(eat|food|meals?|breakfast|lunch|dinner)\b/i.test(String(text))) {
    const food = /明天|\b(tomorrow|tmr|tmrw)\b/i.test(String(text)) ? 'meals tomorrow' : 'meals';
    // "明天吃什么": the model sometimes drops "tomorrow"; her words decide.
    route = { commands: route.commands.map((c) => (c === 'next workout' || (c === 'meals' && food === 'meals tomorrow') ? food : c)) };
  }
  // A reminder time needs a time in her words: a number, 七点, am/pm, noon... Never one the model made up.
  const saysTime = /\d|[一二三四五六七八九十两]\s*点|\b(am|pm|noon|midnight)\b|中午|半夜/i.test(String(text));
  if (!saysTime && route.commands.some((c) => /^(workout|morning|summary)\s+\d/i.test(c))) return null;
  // "a 20 minute break, remind me tomorrow": a reminder hour must be one she said as a time ("7am", "at 7", "7:30", "7点").
  const ZH_H = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12 };
  const lowText = String(text).toLowerCase().replace(/(十[一二]?|[一二两三四五六七八九])(?=\s*点)/g, (w) => ZH_H[w]);
  const herTime = (h) => new RegExp(`\\b${h}(?::\\d\\d)?\\s*(?:am|pm|a\\.m|p\\.m|o'?clock)\\b|\\b(?:at|by|around) ${h}\\b|\\b${h}:\\d\\d|${h}\\s*点`).test(lowText) || (h === '12' && /\bnoon\b|中午/.test(lowText));
  const timed = route.commands.filter((c) => { const m = c.match(/^(?:workout|morning|summary)\s+(\d{1,2})(?!\d|\s*(?:-?\s*min|minutes?|mins?)\b)/i); return !m || herTime(m[1]) || (Number(m[1]) > 12 && herTime(String(Number(m[1]) - 12))); });
  if (timed.length < route.commands.length) { if (!timed.length) return null; route = { commands: timed }; }
  const hers = new Set(String(text).match(/\d+/g) ?? []);
  if (!hers.size) {
    // "lose fat": no amount in her words, so none in the goal (the model sometimes copies "10 lb" from its examples).
    const saysAmount = /[一二三四五六七八九十两半]|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|half|a few|couple)\b/i.test(String(text));
    if (saysAmount) return route;
    return { commands: route.commands.map((c) => (/^goal\b/i.test(c) ? c.replace(/\s*\d+(?:\.\d+)?\s*(?:lb|lbs|pounds?|kg|kgs|kilos?|斤)\b.*$/i, '') : c)) };
  }
  // Her age ("I'm 55", "55 years old") is never minutes or a weight.
  for (const m of String(text).toLowerCase().matchAll(/\b(?:i'?m|i am|im|age|aged) (\d{2})\b(?!\s*(?:min|minutes?|mins|lbs?|kg|pounds))|\b(\d{2}) ?(?:years? old|yo|y\/o)\b/g)) {
    const n = m[1] ?? m[2];
    if ((String(text).match(new RegExp(`\\b${n}\\b`, 'g')) ?? []).length === 1) hers.delete(n); // "I'm 30 and have 30 min": the other 30 is minutes
  }
  const ok = route.commands.every((c) => (c.match(/\b\d+(?=\s*(?:min|minutes?|x|times?|kg|lb|g)\b)/gi) ?? []).every((n) => hers.has(n)));
  return ok ? route : null;
}

// Her language is a setting: set once from her first message, then changed only when she asks.
export function detectLang(text, prev) {
  if (prev === 'zh' || prev === 'en') return prev;
  return CJK.test(String(text ?? '')) ? 'zh' : 'en';
}

// "中文" / "English": she switches the reply language herself.
export function langCommand(text) {
  const t = String(text ?? '').trim().toLowerCase().replace(/[.!。！]+$/, '');
  if (/^(中文|chinese|汉语|普通话|用中文|说中文|reply in chinese)$/.test(t)) return 'zh';
  if (/^(english|英文|英语|用英文|说英文|reply in english)$/.test(t)) return 'en';
  return null;
}
export const LANG_REPLY = {
  zh: '好的，以后都用中文回复你 ✅ 想换回英文，发 English。',
  en: "Got it, I'll reply in English from now on ✅ Text 中文 for Chinese.",
};

const ZH_SYSTEM = `Translate each text message from a fitness coach into natural Simplified Chinese, the way a friend texts. Keep it short.
Keep exactly as they are: links, numbers, units like cal, g, min, kg, emoji, line breaks, bullets and numbering.
Keep UPPERCASE commands in English (DONE, UNDO, MEALS, STATS, DASHBOARD, SETTINGS, SKIP, STOP, NO WORKOUT REMINDER). Translate example replies in quotes into natural Chinese she could send, like "30 min at home" -> "在家30分钟". Never repeat a phrase in brackets. Keep markers like ⟦L0⟧ (links) and ⟦C0⟧ (commands she can text) exactly as they are, once each.
Food and exercise names: translate them, unless already Chinese. Keep Chinese words exactly as they are. The coach's name is 钢铁女人 (never 铁娘子).
Reply with JSON only: {"messages":["...", "..."]}, one for each message, same order.`;

// Returns the replies in Chinese, or null (then the English replies are sent).
// Move names in the message match the workout page: put the page's Chinese names in before translating.
// Dish names too, so the meal message matches the meal page.
const MOVE_NAMES = [
  ...Object.entries(EXERCISES_ZH).map(([en, zh]) => [en, zh.name]),
  ...RECIPE_LIST.filter((r) => RECIPES_ZH[r.id]).map((r) => [r.name, RECIPES_ZH[r.id].name]),
].sort((a, b) => b[0].length - a[0].length);
export function withChineseMoveNames(text) {
  let out = String(text ?? '');
  for (const [en, zh] of MOVE_NAMES) out = out.split(en).join(zh);
  return out.replace(/Iron Women/g, '钢铁女人'); // the coach's Chinese name, never 铁娘子
}

export async function toChinese({ fetchImpl, baseUrl, apiKey, model, replies }) {
  const todo = replies.map((r) => String(r ?? ''));
  if (!todo.length || todo.every((r) => !r.trim() || (r.match(/[㐀-鿿]/g)?.length ?? 0) > r.length / 4)) return null;
  // A slow or broken answer gets one more try before she gets the English.
  for (let attempt = 0; attempt < 2; attempt++) {
    const out = await translateOnce({ fetchImpl, baseUrl, apiKey, model, todo });
    if (out) return out;
  }
  return null;
}

// The model's JSON, even when it forgets the closing ] or } at the end.
function parseLoose(text) {
  const body = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1) || text.slice(text.indexOf('{'));
  const tries = [body, body.replace(/"\s*\}\s*$/, '"]}'), body + ']}', body + '"]}', body + '}'];
  for (const t of tries) {
    try { return JSON.parse(t.trim()); } catch {}
  }
  try { return JSON.parse(text.slice(text.indexOf('{')).trim() + '"]}'); } catch {}
  throw new Error('bad JSON');
}

async function translateOnce({ fetchImpl, baseUrl, apiKey, model, todo }) {
  // Links go to the model as ⟦L0⟧, ⟦L1⟧... (not [[ ]], which the model mistakes for the end of its JSON) so it cannot change them; they are put back after.
  const links = [];
  // UPPERCASE commands (DONE, NO WORKOUT REMINDER) go as ⟦C0⟧, ⟦C1⟧... the same way, so they stay in English.
  const cmdList = [];
  const hide = (m) => m.replace(/https?:\/\/[^\s)]+/g, (u) => `⟦L${links.push(u) - 1}⟧`)
    .replace(/\b[A-Z]{2,}(?: [A-Z]{2,})*\b/g, (c) => `⟦C${cmdList.push(c) - 1}⟧`);
  const sentIn = todo.map((m) => hide(withChineseMoveNames(m)));
  const res = await nebiusChat({
    fetchImpl, baseUrl, apiKey, model, maxTokens: 1800, temperature: 0.2, timeoutMs: 12000,
    messages: [{ role: 'system', content: ZH_SYSTEM }, { role: 'user', content: JSON.stringify({ messages: sentIn }) }],
  });
  if (!res.ok) return null;
  try {
    const json = parseLoose(res.text);
    if (!Array.isArray(json.messages) || json.messages.length !== todo.length || json.messages.some((m) => typeof m !== 'string' || !m.trim())) return null;
    // Commands must survive: each ⟦C⟧ marker comes back exactly once, and no new UPPERCASE word is made up (a STOP would turn everything off).
    const marks = (m) => (m.match(/⟦\s*C\d+\s*⟧/g) ?? []).map((k) => k.replace(/\s/g, '')).sort().join();
    if (json.messages.some((m, i) => marks(m) !== marks(sentIn[i]) || /\b[A-Z]{2,}\b/.test(m.replace(/⟦[^⟧]*⟧/g, '')))) return null;
    const out = json.messages.map((m) => m.replace(/⟦\s*L(\d+)\s*⟧/g, (k, i) => links[i] ?? k).replace(/⟦\s*C(\d+)\s*⟧/g, (k, i) => cmdList[i] ?? k));
    // Links must survive the translation; if one went missing, send the English.
    for (let i = 0; i < todo.length; i++) {
      for (const url of todo[i].match(/https?:\/\/\S+/g) ?? []) if (!out[i].includes(url.replace(/[).,]+$/, ''))) return null;
    }
    return out;
  } catch {
    return null;
  }
}

// A body limit ("bad back") must name a body part she wrote. The model sometimes turns
// "I'm lactose intolerant" or "high blood pressure" into "bad back" or "bad knees".
const BODY_WORDS = {
  knees: /knee|膝/i, wrists: /wrist|hand|手腕|手/i, back: /back|spine|腰|背/i, shoulders: /shoulder|肩/i,
  neck: /neck|脖|颈/i, hips: /hip|髋|胯/i, ankles: /ankle|脚踝/i, pregnancy: /pregnan|expecting|怀孕|孕/i, postpartum: /baby|postpartum|post partum|c-section|birth|产后|生/i,
};
export function keepHerBody(route, text) {
  if (!route?.commands) return route;
  const commands = route.commands.filter((c) => {
    // A time zone change needs her to talk about where she lives ("I'm in menopause" is not a place).
    if (/^time ?zone\b/i.test(String(c)) && !/time ?zone|\blive in\b|\bmoved to\b|\bliving in\b|\bbased in\b|\btraveling to\b|时区|住在|搬到/i.test(String(text))) return false;
    // An off switch ("REMINDERS OFF", "STOP", "NO SUMMARY") needs a stop word in her own text.
    if (/\b(?:off|stop|no more|cancel|unsubscribe)\b|^no /i.test(String(c)) && /remind|check-?in|summary|morning|stop|unsubscribe/i.test(String(c))
        && !/\b(?:off|stop|no|cancel|don'?t|do not|quit|unsubscribe|enough)\b|不要|别|关|停|取消/i.test(String(text))) return false;
    // UNDO, DELETE or RESET only when she asked to take something back.
    if (/^(?:undo|delete|remove|reset|clear)\b/i.test(String(c)) && !/\b(?:undo|delete|remove|wrong|mistake|oops|take (?:it|that) back|reset|clear|erase|didn'?t)\b|撤销|删|错了|不对/i.test(String(text))) return false;
    const mp = parseMovePrefs(String(c).toLowerCase());
    const parts = [...(mp?.avoid ?? []), ...(mp?.strengthen ?? [])].filter((k) => BODY_WORDS[k]);
    return parts.every((k) => BODY_WORDS[k].test(String(text)));
  });
  // "X for breakfast and Y for lunch and Z for dinner": every meal she named gets logged, even one the model dropped.
  const meals = [...String(text).toLowerCase().matchAll(/(?:^|\band\b|,|\.)\s*(?:then |also |plus )?(?:i (?:had|ate) |had |ate )?(.+?)\s+for (breakfast|lunch|dinner|snack|dessert)\b/g)].map((m) => [m[1].trim(), m[2]]);
  if (meals.length >= 2) {
    const food = commands.filter((c) => /^i had\b/i.test(String(c)));
    const missing = meals.filter(([, meal]) => !food.some((c) => new RegExp(`\\bfor ${meal}\\b`, 'i').test(String(c))));
    for (const [what, meal] of missing) if (what.length >= 2 && what.split(/\s+/).length <= 8) commands.push(`I had ${what} for ${meal}`);
  }
  return commands.length ? { commands } : null;
}
