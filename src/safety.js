// Pain and warning signs in her message. Pure functions: no I/O.
// "my knee hurts" gets a short safety note before the coach's normal reply.
// "chest pain", "can't breathe", "I feel faint" get only an urgent stop-and-get-help reply.
// "bad knees" alone is a lasting limit, not new pain: the coach just goes easy on them, with no note.
// Normal muscle soreness ("sore legs") is not pain here: it is part of training.

const URGENT = [
  /\bchest (?:pain|hurts?|hurting|is (?:tight|hurting)|feels tight|tightness|pressure)\b/,
  /\b(?:pain|tightness|pressure) in (?:my |the )?chest\b/,
  /\b(?:can'?t|cannot|could ?n'?t|struggling to|hard to) breathe\b|\b(?:trouble|difficulty) breathing\b|\bshort(?:ness)? of breath\b/,
  /\b(?:i'?m|i am|feel|feeling|felt|getting|got) (?:really |very |so |a bit |kinda |kind of )?faint\b/,
  /\b(?:passed out|fainted|blacked out)\b/,
  /\bheart (?:is )?(?:racing|pounding)\b.*\b(?:stop|won'?t|not slowing|scared)\b/,
  /胸口?(?:痛|疼|闷)|喘不(?:过|上)气|呼吸困难|晕倒|昏倒|心慌/,
];
// Thoughts of suicide or self-harm: always a fixed reply with real help lines, never the model, even after STOP.
const CRISIS = /\b(?:kill(?:ing)? my ?self|end(?:ing)? my (?:own )?life|take my (?:own )?life|suicid\w*|want to die|wanna die|wish i (?:was|were) dead|better off dead|don'?t want to (?:live|be alive|be here) ?(?:anymore)?|no reason to live|(?:i )?want to disappear(?! (?:from|for|off|into))|wish i (?:could )?(?:disappear|was gone|wasn'?t here|wasn'?t alive|was never born|could just not wake up)|(?:nobody|no one|no-one) would (?:care|notice|miss me) if i (?:was|were|died|disappeared)|(?:everyone|they|people) (?:would be|are) better off without me|better off without me|(?:can'?t|cannot) (?:go on|do this) anymore|(?:end|ending) it all|not worth living|life (?:is|isn'?t) (?:not )?worth (?:it|living)|i'?m a burden|hurt(?:ing)? my ?self|cut(?:ting)? my ?self|self[- ]harm\w*|kms)\b|想死|不想活|自杀|自残|轻生|割腕/;
export const CRISIS_REPLY =
  "I'm really glad you told me, and I'm so sorry you're hurting 💛 You deserve support from a real person right now.\n" +
  "• In the US: call or text 988 (Suicide & Crisis Lifeline), any time, free.\n" +
  "• Or text HOME to 741741 (Crisis Text Line).\n" +
  "• If you might act on it or are in danger now, call 911.\n" +
  "Outside the US, please call your local emergency number. If you can, reach out to someone you trust and tell them how you feel. I'm an AI coach, so I can't be the help you need here, but you matter.";

// Dizzy or light-headed on its own: often not enough water or food. Calm steps first, and when to get help.
// Very heavy period bleeding, with dizziness or soaking through: a doctor today, or 911.
const HEAVY_BLEED = /\b(?:bleeding (?:a lot|so much|heavily|really heavy|very heavy|through)|(?:really |very |super )?heavy (?:period|bleeding|flow)|soak(?:ing|ed)? (?:through )?(?:a |my |one )?(?:pad|tampon|cup)|huge (?:blood )?clots?)\b|月经量(?:特别|很|非常)?大|大出血/;
export const BLEED_REPLY =
  "Please take this seriously 💛 Very heavy bleeding can make you dizzy because you're losing a lot of blood.\n" +
  "• Call 911 (or your local emergency number) if you feel faint, your heart races, or you soak through a pad or tampon every hour for 2 hours.\n" +
  "• Otherwise, please call your doctor today. Lie down, drink water and eat something.\n" +
  "No workout today.";

const DIZZY = /\b(?:dizzy|light-?headed|woozy)\b|头晕|眼前发黑/;
export const DIZZY_REPLY =
  "Please stop and sit or lie down for a few minutes 💛 Sip some water and eat something small, like fruit or crackers. " +
  "This often happens after a hard workout without enough food or water.\n" +
  "Call 911 (or your local emergency number) if it comes with chest pain, trouble breathing or fainting, or if it doesn't pass after you rest. " +
  "If it keeps happening, check with a doctor. No more training today.";

const PAIN = /\b(?:hurts?|hurting|pain|painful|aches?|aching|achy|injur(?:ed|y|ies)|sprain(?:ed)?|strain(?:ed)?|twisted|swollen|swelling|tweaked|pulled (?:a |my )?(?:muscle|hamstring|groin|calf|back))\b|疼|痛|受伤|扭伤|拉伤|肿/;
// "no pain", "it doesn't hurt anymore", "pain-free", "no pain no gain": not new pain.
const NOT_PAIN = /\b(?:no|not|without|never|doesn'?t|don'?t|didn'?t|won'?t|isn'?t|wasn'?t|stopped|no longer|anymore)\b[^.,!?]{0,20}\b(?:pain|hurt|hurts|hurting|ache|aches|aching|injur\w*)\b|\bpain[- ]free\b|\b(?:hurts?|pain|aches?) (?:is )?(?:gone|better|over)\b|不(?:疼|痛)了?|没(?:有)?(?:疼|痛)/;

const SORE_ONLY = /酸痛|好酸|肌肉酸|浑身酸|全身酸|\bdoms\b|\bsore\b|\bachy\b/;
const INJURY_HINT = /injur|sprain|strain|swollen|swelling|sharp|twisted|tweaked|pulled|knee|back|shoulder|ankle|neck|hip|wrist|受伤|扭伤|拉伤|肿|刺痛|膝|腰|背|肩|脚踝|脖|颈|髋|手腕/;

export const URGENT_REPLY =
  "Please stop and rest right now. Chest pain, trouble breathing or feeling faint can be serious. " +
  "If it is strong or does not pass in a few minutes, call 911 (or your local emergency number). " +
  "No workout today. Text me when you feel OK again.";

export const PAIN_NOTE =
  "Sorry it hurts. Stop any move that causes pain, and rest that spot today. " +
  "If the pain is sharp, swollen, or lasts more than a few days, please see a doctor or physical therapist.";

// null: nothing to add. 'urgent': warning signs. 'pain': new pain or an injury.
export function safetyLevel(text) {
  const t = String(text ?? '').toLowerCase();
  if (!t.trim()) return null;
  if (CRISIS.test(t)) return 'crisis';
  if (URGENT.some((re) => re.test(t))) return 'urgent';
  if (HEAVY_BLEED.test(t) && (DIZZY.test(t) || /\bfaint|weak|every hour|soak/.test(t))) return 'bleed';
  if (DIZZY.test(t)) return 'dizzy';
  // "全身酸痛", "achy from yesterday": normal muscle soreness, answered on its own (a gentle day), not an injury.
  if (SORE_ONLY.test(t) && !INJURY_HINT.test(t)) return null;
  if (PAIN.test(t) && !NOT_PAIN.test(t)) return 'pain';
  return null;
}

// Put the pain note before the first reply. Replies stay as they were otherwise.
export function withPainNote(replies) {
  if (!replies?.length) return replies;
  return [`${PAIN_NOTE}\n\n${replies[0]}`, ...replies.slice(1)];
}
