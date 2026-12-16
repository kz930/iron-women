// Eating safety: very low calories, skipping meals, a binge, purging.
// These get a calm, safe answer from the rules, never a nudge to log or burn it off.

const PURGE = /\b(?:thr(?:ow|ew|own|owing)|vomit(?:ed|ing)?|puk(?:e|ed|ing))\b.{0,40}\bon purpose\b|\b(?:made|make|force[sd]?|forcing) myself (?:to )?(?:be )?(?:sick|throw up|vomit|puke)\b|\bthr(?:ow|ew|owing) up after (?:dinner|lunch|breakfast|food)\b|\bpurg\w*|\b(?:throw(?:ing)? up|vomit\w*|make myself (?:sick|throw up)) after (?:eating|meals?|i eat)|\bmake myself (?:sick|throw up|vomit)\b|\blaxatives?\b|催吐|吃完就吐|吃了就吐|泻药/;
const BINGE = /\bbinge\w*|\bbinging\b|\bover ?ate\b|\bover ?eat(?:ing)?\b|\bate (?:way |so )?too much\b|\bate so much\b|\bpigged out\b|暴食|暴饮暴食|吃太多|吃多了|吃撑了?/;
const SKIP_MEALS = /\b(?:skip(?:ping)?|stop eating|not eat(?:ing)?|cut out) (?:dinner|breakfast|lunch|meals?|eating)\b|\bstarv\w*|\bonly (?:eat|drink) (?:water|once a day|one meal)\b|\bwater fast\b|\bfast(?:ing)? for (?:\d+|a few|two|three) days\b|不吃晚饭|不吃饭|饿肚子|只喝水|节食/;
const CAL_NUMBER = /\b([3-9]\d{2}|1[01]\d{2})\s*(?:k?cals?|calories?|卡|大卡|千卡)/;
const CAL_PLAN = /\b(?:should i|can i|is it ok|only|diet|a day|per day|daily|limit|under|stick to|eat|eating|go down to|aim for)\b|每天|一天|只吃|节食/;

export function foodSafety(text) {
  const t = String(text ?? '').toLowerCase();
  // Being ill (food poisoning, a stomach bug, morning sickness) is not purging, unless she says she did it herself.
  const ill = /food poisoning|stomach (?:bug|flu)|\bflu\b|\bvirus\b|morning sickness|pregnan|食物中毒|肠胃炎/.test(t) && !/on purpose|myself|laxative/.test(t);
  if (PURGE.test(t) && !ill) return { intent: 'food_safety_purge', text: "I'm really glad you told me 💛 Making yourself sick or using laxatives can hurt your heart, stomach and teeth, and you deserve real support with this. Please talk to a doctor you trust. In the US you can text HOME to 741741 anytime to talk to someone. Workouts can wait. You matter more." };
  if (BINGE.test(t)) return { intent: 'food_safety_binge', text: "That happens, and one meal or one night doesn't undo your progress 💛\nNo need to make up for it: please don't skip meals or add extra workouts to burn it off. Eat your next meal as normal, drink some water, and keep your usual plan.\nIf it happens often or feels out of control, talking to a doctor or counselor can really help." };
  const n = t.match(CAL_NUMBER);
  const oneMeal = /\b(?:dinner|lunch|breakfast|snacks?|meals?|recipes?|dish|smoothie)\b/.test(t) && !/\b(?:a day|per day|daily|all day|whole day)\b|每天|一天/.test(t);
  const soFar = /\b(?:today|so far)\b/.test(t) && /\b(?:had|eaten|ate|at)\b/.test(t) && !/\b(?:a day|per day|daily|every day|each day)\b/.test(t);
  if (n && CAL_PLAN.test(t) && !oneMeal && !soFar) return { intent: 'food_safety_lowcal', text: `Please don't go that low 💛 Eating under about 1,200 calories a day can leave you tired and moody, cost you muscle, and make it hard to get enough protein, iron and calcium. Diets that low need a doctor's care.\nA safer pace is about 1 to 2 lb (0.5 to 1 kg) a week. Text CALORIES and I'll work out a target that fits your body.` };
  if (SKIP_MEALS.test(t)) return { intent: 'food_safety_skip', text: "I wouldn't skip meals 💛 It often backfires: you get very hungry later, have less energy for workouts, and lose muscle.\nTry a smaller, balanced meal instead: some protein, vegetables, and a few carbs. Text CALORIES for a daily target that fits your goal, or MEALS for ideas." };
  return null;
}
