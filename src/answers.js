// Common questions with a short, fixed answer. The open model was vague or wrong on these.
// Each answer is plain and honest about what the coach can and can't do yet.

const ANSWERS = [
  // Training split / weekly plan
  [/\b(?:split|weekly plan|week(?:ly)? (?:schedule|routine|program)|plan (?:for )?(?:the|my|a|this) week|plan my week|make me a (?:weekly |week )?plan|how many days a week should i (?:train|work ?out|lift))\b/,
    () => "I plan one workout at a time, so it fits the time you have that day 📅 A simple week:\n• 3 days: full body each time\n• 4 days: upper, lower, rest, upper, lower\n• 5 days: the 4-day week plus a core day or a long walk\nOn each day, text it, like \"30 min upper body\" or \"30 min legs\". Or text NEXT WORKOUT and I'll pick the right one for you."],
  // Cardio or weights first
  [/\b(?:cardio|running|run) (?:or|vs\.?|before|after) (?:weights|lifting|strength)\b|\b(?:weights|lifting|strength) (?:or|vs\.?|before|after) (?:cardio|running)\b/,
    () => "If you do both on one day, lift first while you have the most energy, then do cardio 💪 If running is your main goal, run first. Either way, both count."],
  // A friend wants to join
  [/\b(?:my )?(?:friend|sister|mom|mum|daughter|coworker|roommate|partner|wife)s? (?:wants? to|would like to|can) (?:join|use|try|sign up)|\bhow (?:can|do) (?:my )?(?:friends?|others|other people|she) (?:join|sign up|use (?:this|it|you))|\bshare (?:this|you) with (?:a |my )?friends?\b/,
    ({ number, siteUrl }) => `Love that 💛 She just texts ${number ? `this number, ${number}` : 'this same number'}${siteUrl ? `, or opens ${siteUrl}` : ''}.\nEach person gets her own private coach. I never share your info with her.`],
  // Period cramps and what to do
  [/\b(?:period |menstrual )?cramps?\b.*\b(?:workout|work out|exercise|train|what (?:should|can) i do)\b|\b(?:workout|exercise)\b.*\bcramps?\b/,
    () => "Gentle movement often eases cramps 🌙 A walk, or text STRETCH for 15 easy minutes.\nFeeling up to more? Text \"20 min at home\" and stop anything that feels bad. A heating pad and water help too.\nText \"period started\" and I'll fit workouts to your cycle."],
  // Breastfeeding and calories
  [/\b(?:breast ?feeding|nursing|pumping)\b|哺乳|母乳/,
    () => "While breastfeeding, your body needs about 300 to 500 extra calories a day 🍼 So please don't cut hard: losing more than about 1 lb (0.5 kg) a week can lower your milk. Check with your doctor too.\nMy calorie targets don't count breastfeeding yet, so if you ask me for one, add about 400 to it."],
  // Menopause
  [/\b(?:menopaus\w*|perimenopaus\w*|peri[- ]menopaus\w*|hot flash\w*)\b|更年期|绝经/,
    () => "Menopause can change where you store fat and make muscle harder to keep, so you're not doing anything wrong 💛\nWhat helps most: strength training 2 to 3 times a week, protein at every meal, good sleep, and daily walks. Ask your doctor about any symptoms that bother you.\nText \"lose fat\" to set that goal, or \"20 min at home\" for a workout."],
  // Teens and weight loss
  [/\b(?:i'?m|i am|im) 1[0-7](?: years? old| yo)?\b(?!\s*(?:min|minutes|lb|lbs|kg|pounds))/,
    () => "Thanks for telling me 💛 At your age your body is still growing, so I won't give you a calorie cut.\nThe best start: strength workouts a few times a week, regular meals with protein, and enough sleep. If your weight worries you, please talk to a parent or a doctor.\nWant a workout? Text your time and place, like \"20 min at home\"."],
  // Equipment the coach doesn't build workouts for yet
  [/\b(?:i (?:only )?(?:have|got|own|bought)|i'?ve got|got) (?:a |an |some |my own )?(kettlebells?|pull[- ]?up bar|trx|jump ?rope|skipping rope|treadmill|exercise bike|stationary bike|peloton|rowing machine|rower|stair ?master|stepper|elliptical)\b/,
    (_, m) => `Nice, a ${m[1]}! I don't build ${m[1]} workouts yet, so for now I'll give you bodyweight ones.${/kettlebell/.test(m[1]) ? ' Many moves still work with it: hold it at your chest for squats, or in both hands for deadlifts.' : /treadmill|bike|peloton|rower|rowing|stair|stepper|elliptical|rope/.test(m[1]) ? ` Use it for cardio and tell me after, like "did 30 min on the ${m[1]}", and I'll log it.` : ''}\nText your time, like "20 min at home".`],
];

export function quickAnswer(text, ctx = {}) {
  const t = String(text ?? '').toLowerCase();
  for (const [re, reply] of ANSWERS) {
    const m = t.match(re);
    if (m) return reply(ctx, m);
  }
  return null;
}
