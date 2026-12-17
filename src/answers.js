// Common questions with a short, fixed answer. The open model was vague or wrong on these.
// Each answer is plain and honest about what the coach can and can't do yet.

const ANSWERS = [
  // Nausea during or after workouts
  [/\b(?:nause\w*|feel(?:ing)? sick|want to (?:throw up|puke)|queasy)\b.*\b(?:workouts?|working out|training|exercis\w*|gym|running|lifting)\b|\b(?:workouts?|working out|training|exercis\w*|gym|running|lifting)\b.*\b(?:nause\w*|queasy)\b|运动.*(?:恶心|想吐)|(?:恶心|想吐).*运动/,
    () => "That's common, and you can usually fix it 💛\n• Eat something light 1 to 2 hours before, not a big meal right before\n• Sip water through the day, not a lot at once during the workout\n• Slow down and rest longer between rounds\nIf you feel sick right now, stop, sit down and sip water. If it keeps happening, or comes with chest pain or fainting, please see a doctor."],
  // Wheelchair users
  [/\b(?:wheel ?chair|paralyz\w*|paraplegi\w*|can'?t (?:use|move) my legs|can'?t stand|can'?t walk)\b|轮椅|瘫痪/,
    () => "Thank you for telling me 💛 I don't have seated workouts yet, so I won't send ones with squats or lunges.\nMoves many people do seated: arm circles, shoulder presses with water bottles, chest opener stretches, and seated twists. A physical therapist can build a plan that fits you.\nFood help works the same for everyone: text MEALS, or \"I had a burrito\" to log a meal."],
  // Food before a workout
  [/\b(?:what (?:should|can|do) i eat|what to eat|eat anything) (?:before|pre)[- ]?(?:a |my |the |morning )*(?:workout|training|gym|run|exercise)|\bpre[- ]workout (?:meal|food|snack)s?\b|练前吃什么|运动前吃什么/,
    () => "Before a workout, something light with carbs, 30 to 90 minutes before 🍌\n• A banana, or toast with peanut butter\n• Yogurt with fruit\n• A small bowl of oatmeal\nEarly morning and not hungry? A banana or even just water is fine for a short workout."],
  // Doesn't cook
  [/\b(?:i )?(?:don'?t|do not|can'?t|cannot|never) cook\b|\bno[- ]cook\b|\bwithout cooking\b|不会做饭|不做饭/,
    () => "No cooking needed 🥪 Easy, healthy picks:\n• Greek yogurt with fruit and granola\n• Rotisserie chicken with a bagged salad\n• Tuna or hummus wrap\n• Cottage cheese, crackers and fruit\n• Overnight oats (just stir and leave in the fridge)\nOrdering out? Text what you had, like \"a chicken burrito bowl\", and I'll log it."],
  // Who made it
  [/\bwho (?:made|built|created|owns|runs) (?:you|this|iron women)\b|\bwhat (?:ai|model) (?:are you|do you use)\b|谁做的你|你是谁做的/,
    () => "I'm Iron Women, an AI coach made as an independent project 💪 The workouts, safety rules and recipes are built in. An open AI model, running on Nebius, helps me understand your texts."],
  // Android
  [/\b(?:android|samsung|pixel|google phone)\b/,
    () => "I'm built for iMessage, so an iPhone, iPad or Mac works best. On Android, try texting this number. If you don't get a reply, your phone isn't supported yet, sorry!"],
  // Past workouts
  [/\b(?:remember|see|show|track)\b.*\b(?:my )?(?:workouts?|progress|history)\b.*\b(?:last week|last month|before|past|history)\b|\b(?:workout|training) history\b/,
    () => "Yes 📊 I keep your workouts and food for the last 3 months. Text DASHBOARD for your private page: today, this week, this month and your 8-week trend."],
  // Fewer messages
  [/\b(?:text|message) me less\b|\btoo many (?:texts|messages)\b|\bfewer (?:texts|messages)\b|\bless (?:texts|messages)\b/,
    () => "Sure 👍 You can turn off any of the daily texts:\n• NO MORNING: no morning plan\n• NO SUMMARY: no 9 pm summary\n• NO WORKOUT REMINDER: no workout nudge\n• REMINDERS OFF: none at all\nI only reply when you text me, otherwise."],
  // Ate nothing
  [/^i (?:ate|had|have eaten|'?ve eaten) nothing(?: (?:today|all day|yet))?[.!]*$|^i (?:haven'?t|have not|didn'?t) eat(?:en)? (?:anything|today|all day)(?: today| yet)?[.!]*$|^今天(?:什么都)?没吃(?:东西)?$/,
    () => "Please eat something soon 💛 Your body needs fuel to feel good and to build strength. Even something small helps: a banana, yogurt, toast, or a handful of nuts.\nIf skipping meals happens a lot, or eating feels hard, please talk to a doctor you trust."],
  // Weight loss win
  [/\b(?:i )?(?:lost|dropped|down) (\d+(?:\.\d)?) ?(lbs?|pounds?|kgs?|kilos?)\b(?! (?:to go|more))/,
    (_, m) => `That's real progress, well done 🎉 ${m[1]} ${m[2]} at a steady pace is the kind that lasts.\nText your new weight, like "I weigh 140 lb", and I'll update your calorie target.`],
  // Drinks every day (a habit, not a log)
  [/\b(?:i )?(?:drink|have)\s+(?:like\s+)?(\d+|a few|two|three|four|five|a lot of|lots of)\s+(?:cans? of\s+)?(cokes?|sodas?|pops?|energy drinks?|red ?bulls?|monsters?|sweet teas?|frappuccinos?|juices?)\s+(?:a|per|every)\s+day\b/,
    (_, m) => `Thanks for being honest 💛 Sugary drinks add up fast: one can of soda is about 140 calories and 39 g of sugar.\nNo need to quit at once. Try swapping one a day for sparkling water, or a zero-sugar version, and go from there.\nTo log today's, text it like "I had a coke".`],
  // Water reminders (not something it can do)
  [/\bremind me to (?:drink|have) (?:more )?water\b|\bwater reminders?\b|提醒我喝水/,
    () => "I can't send water reminders yet, sorry 💧 A simple trick: keep a bottle where you can see it, and drink a glass with each meal.\nI can send a daily workout nudge (WORKOUT 6pm), a morning plan (MORNING 7:30) and an evening summary (SUMMARY 9pm)."],
  // A friend with an eating disorder
  [/\b(?:my )?(?:friend|sister|daughter|mom|mother|partner|roommate|coworker|cousin)\b.*\b(?:eating disorder|anorexi\w*|bulimi\w*|binge eating)\b/,
    () => "It's kind of you to want to help 💛 A few things that usually help:\n• Talk in private, calmly, with \"I'm worried about you\" and no comments on food or weight.\n• Listen more than you advise, and gently encourage seeing a doctor or specialist.\n• Be patient: it can take more than one talk.\nANAD (anad.org) has free support for friends and family too. If she's in danger, call 911."],
  // Eating disorder
  [/\b(?:i (?:think i )?(?:have|might have|struggle with|am recovering from|'m recovering from)|recovering from|diagnosed with) (?:an? )?(?:eating disorder|anorexia|bulimia|binge eating disorder|\bed\b)|\beating disorder\b|厌食症|暴食症|进食障碍/,
    () => "Thank you for trusting me with this 💛 That takes courage. An eating disorder is a real health condition, and you deserve care from a doctor or a specialist, not a calorie app.\n• In the US, ANAD runs a free helpline and support groups: anad.org\n• If you're in crisis, call or text 988.\nI'll keep things gentle: no calorie targets unless you ask, and you can text HIDE NUMBERS to hide calories in my replies."],
  // Every day?
  [/\b(?:can|should|is it ok to|is it okay to|is it bad to) i? ?(?:work ?out|train|exercise|lift) (?:every ?day|daily|7 days a week)\b/,
    () => "You can move every day, but mix it up 💪 Muscles grow while you rest, so give each body part a day off after a hard workout.\nA good pattern: strength 3 to 4 days (upper, lower, or full body), and on other days a walk, STRETCH or easy yoga. Feel very sore or tired? Take a full rest day."],
  // Pregnancy loss
  [/\b(?:miscarr\w*|pregnancy loss|lost (?:the|my) (?:baby|pregnancy)|stillbirth|ectopic)\b|流产|小产/,
    () => "I'm so sorry for your loss 💛 Please be gentle with yourself. Your body and your heart both need time.\nCheck with your doctor before you exercise again; until then, short easy walks are usually fine if you feel up to it.\nIf the sadness feels too heavy, talking to a counselor or your doctor can really help. I'm here whenever you want to start again."],
  // Trying to conceive
  [/\b(?:trying to (?:get|become) pregnant|trying to conceive|\bttc\b|want to get pregnant)|备孕/,
    () => "Good luck 💕 Regular, moderate exercise is great while you try: strength 2 to 3 times a week and daily walks. Most people can keep training as usual.\nPlease ask your doctor about anything specific to you. When you're pregnant, text \"I'm pregnant\" and I'll make every workout safe for that."],
  // Period late / am I pregnant
  [/\b(?:my period is late|late period|missed (?:my )?period|am i pregnant|might be pregnant|could i be pregnant)\b|月经推迟|例假没来/,
    () => "I can't tell you that, sorry 💛 A home pregnancy test is the quickest check, and a doctor can help if you're worried. Stress, sleep, hard training and big weight changes can also make a period late.\nUntil you know, gentle workouts are fine: text STRETCH or \"20 min at home\"."],
  // Feeling down
  [/\b(?:i'?m|i am|im|i feel|feeling|i've been) (?:so |really |very |kinda |pretty )?(?:depressed|hopeless|empty|worthless)\b|\bdepression\b|抑郁/,
    () => "I'm really sorry you're feeling this way 💛 You don't have to handle it alone. Talking to a doctor or a counselor can really help, and depression is treatable.\nIf you ever think about hurting yourself, call or text 988 (in the US) anytime.\nIf it helps, a short walk outside or text STRETCH for 15 gentle minutes. No pressure at all."],
  // Sick
  [/\b(?:i (?:have|got|caught) (?:a |the )?(?:cold|flu|covid|fever|stomach bug|sore throat)|i'?m sick|i am sick|feeling sick|i feel sick|(?:recovering|getting over|just had|got over) (?:from )?(?:a |the )?(?:cold|flu|covid|a virus|being sick))\b(?!.*\b(?:workout|gym|training|exercis)\w*\b.*\b(?:nause|queasy))|感冒了|发烧/,
    () => "Feel better soon 💛 A simple rule: with mild cold symptoms above the neck (stuffy nose, light sore throat), an easy walk or STRETCH is OK if you feel up to it.\nWith a fever, body aches, chest symptoms or a stomach bug, rest fully and drink lots of fluids. Come back slowly once you feel well for a day or two."],
  // Photos
  [/\b(?:can you (?:see|read|look at|use) (?:my |a )?(?:photos?|pictures?|pics?)|can i send (?:you )?(?:a )?(?:photos?|pictures?|pics?)|do you (?:take|accept) (?:photos?|pictures?))\b/,
    () => "Yes 📷 Send a photo of your meal and I'll estimate the calories, protein, carbs and fat, then log it. Add words like \"my lunch\" to say which meal. If the guess is off, text UNDO."],
  // Other languages
  [/\b(?:speak|talk|reply|text|write|answer|respond|in)\b.*\b(?:spanish|espa[nñ]ol|french|fran[cç]ais|german|deutsch|portuguese|italian|japanese|korean|hindi|vietnamese|tagalog|arabic|russian)\b(?!\s+(?:food|dishes|meals|recipes|cuisine))|\bhablas?\b|\bparlez\b|^(?:hola|bonjour|ciao|ol[aá]|hallo|buenos d[ií]as)\b/,
    () => "Sorry, I only speak English and Chinese for now 💛 Text 中文 for Chinese. In English, try \"20 min at home\" for a workout or MEALS for food ideas."],
  // Nothing but coffee
  [/\b(?:had|ate|eaten) nothing but (?:coffee|water|tea|a coffee|diet coke)\b|\bonly (?:had|drank) (?:coffee|water|tea) (?:today|all day)\b/,
    () => "Please eat something soon 💛 Coffee alone can leave you shaky and tired, and your body needs fuel to train. Something small helps: a banana, yogurt, toast or a handful of nuts.\nIf skipping meals happens a lot, please talk to a doctor you trust."],
  // Empty fridge
  [/\b(?:nothing|not much|no food) in (?:my|the) (?:fridge|kitchen|house)\b|\bempty fridge\b|\bmy fridge is empty\b/,
    () => "Time to shop 🛒 Text GROCERY LIST for a 3-day list sorted by store section (or GROCERY WEEK).\nFor tonight, easy no-cook picks: a rotisserie chicken with a bagged salad, or yogurt, fruit and granola."],
  // "I can't do a single push-up": build up to it, never ban it
  [/\b(?:can'?t|cannot|can not|unable to) do (?:a single|one|even one|any|a) (push[- ]?ups?|pull[- ]?ups?|plank|squat)s?\b/,
    (_, m) => /pull/.test(m[1]) ? 'Most women start there 💪 Build up with dead hangs (just hang from the bar), slow lowering from the top, and band-assisted pull-ups. Rows in your workouts help too. Practice 2 to 3 times a week.' : /push/.test(m[1]) ? 'Totally normal, and you can build up to it 💪\n1. Push-ups against a wall\n2. Then against a kitchen counter\n3. Then on your knees\n4. Then slow lowering from the top on your toes\nDo a few 2 to 3 times a week. Your workouts already use easier versions when needed.' : 'No problem, start where you are 💪 Tell me "too hard" after a workout and the next one gets easier.'],
  // Stretching: before or after
  [/\b(?:should i|do i|when (?:should|do) i) stretch (?:before|after|before or after|after or before)\b|\bstretch(?:ing)? before or after\b/,
    () => 'Both, in different ways 🧘\n• Before: a short warm-up with moving stretches, like arm circles and leg swings. Every workout I send starts with one.\n• After: slow stretches you hold for 20 to 30 seconds.\nText STRETCH for a full 15-min stretch.'],
  // A muscle cramp
  [/\b(?:cramp(?:s|ing)?|charley horse)\b.*\b(?:calf|calves|leg|foot|feet|hamstring|thigh)\b|\b(?:calf|calves|leg|foot|hamstring|thigh) (?:cramps?|cramping)\b/,
    () => 'Ouch! Gently stretch it: for a calf, straighten your leg and pull your toes toward you. Massage it, and drink some water 💧\nIf cramps keep coming back, or come with swelling or redness, please see a doctor.'],
  // Skipped a meal (not a plan to skip meals)
  [/^(?:i )?(?:didn'?t|did not|didnt|haven'?t|have not|havent) (?:eat|eaten|have|had) (?:any )?(breakfast|lunch|dinner)(?: today| yet)?[.!]*$|^(?:i )?(?:skipped|missed) (breakfast|lunch|dinner)(?: today)?[.!]*$/,
    (_, m) => `No problem 💛 Just make your next meal a good one, with some protein, like eggs, yogurt, chicken or tofu, so you don't get too hungry later.${(m[1] ?? m[2]) === 'breakfast' ? ' A banana or yogurt now helps too.' : ''} Text MEALS for ideas.`],
  // A restaurant name only
  [/^(?:i )?(?:ate out|went out to eat|had dinner out|had lunch out)(?: at (?:a |an |the )?([a-z]+(?: [a-z]+)?) (?:restaurant|place))?(?: for (?:breakfast|lunch|dinner))?[.!]*$/,
    (_, m) => `What did you order${m[1] ? ` at the ${m[1].replace(/(^|\s)\w/g, (c) => c.toUpperCase())} place` : ''}? Text it like "spaghetti and a glass of wine" and I'll log it 🍝`],
  [/^(?:i )?(?:had|ate|got|grabbed|ate out at|went to) (?:some )?(mcdonald'?s|mcdonalds|mcd'?s|taco bell|wendy'?s|burger king|kfc|subway|starbucks|chick[- ]?fil[- ]?a|panda express|domino'?s|pizza hut|five guys|in[- ]n[- ]out|popeyes|dunkin'?|chipotle|panera|sweetgreen|olive garden|cheesecake factory)(?: for (?:breakfast|lunch|dinner))?[.!]*$/,
    (_, m) => `What did you get at ${({ mcdonalds: "McDonald's", "mcdonald's": "McDonald's", mcds: "McDonald's", "mcd's": "McDonald's", kfc: 'KFC' })[m[1]] ?? m[1].replace(/(^|[\s-])\w/g, (c) => c.toUpperCase())}? Text what you ordered, like "a burger and medium fries", and I'll log it 🍔`],
  // "I've only had 800 calories today": the day so far, not a diet plan
  [/\b(?:i'?ve|i have|ive|i|i've just|i just) (?:only |just )?(?:had|eaten|ate|eat|consumed) (?:only |just )?(?:like |about |around |maybe |roughly |approx(?:imately)?\.? |~)?(\d{3,4}) ?(?:cal|cals|calories|kcal)(?: so far)? today\b|\bonly (\d{3,4}) ?(?:cal|cals|calories) (?:so far )?today\b/,
    (_, m) => Number(m[1] ?? m[2]) < 1200 ? "If the day isn't over, please eat a proper meal 💛 Most active women need well over 1,200 calories a day. Some protein, carbs and vegetables, like chicken, rice and greens, is a great choice.\nFor your own number, text CALORIES." : "Sounds like a normal day so far 👍 For your own daily number, text CALORIES and send your height, weight and age."],
  // Tired but wants to move
  [/\b(?:tired|exhausted|drained|no energy|low energy|wiped)\b.*\b(?:but|still) (?:i )?(?:want|wanna|would like) to (?:do something|move|work ?out|train|exercise)\b/,
    () => "Love that you still want to move 💛 Keep it gentle today:\n• STRETCH for 15 easy minutes of yoga\n• Or a calm walk outside\n• Or \"10 min at home\" and stop when you've had enough\nRest is fine too."],
  // "I'm at 1200 calories today, is that enough?"
  [/\b(?:i'?m at|i'?ve had|i ate|i'?m on|at) (?:about |around )?\d{3,4} ?(?:cal|cals|calories)\b.*\b(?:enough|too (?:much|little|low)|ok|okay)\b/,
    () => "It depends on your body, goal and how active you are 💛 Most active women need more than 1,200 a day, so if the day isn't over, a balanced dinner with protein is a good idea.\nFor your own number, text CALORIES and send your height, weight and age."],
  // Keto and other diets
  [/^(?:what about |thoughts on |is |should i (?:do|try|go) |how about )?(?:the )?(keto|paleo|carnivore|atkins|whole30|low[- ]carb|juice cleanse|detox)(?: diet)?(?: good| ok| okay| healthy| bad| worth it)?(?: for (?:me|weight loss|losing weight))?[?!.]*$/,
    (_, m) => `${m[1][0].toUpperCase() + m[1].slice(1)} can work for some people, but it's hard to keep up, and the weight often comes back when you stop 💛 What works for most: enough protein, lots of plants, foods you enjoy, and a small calorie gap if you want to lose fat.\nMy meal ideas aren't ${m[1]}, but they're balanced. If you have a health condition, ask your doctor before a strict diet.`],
  // Junk food habit
  [/\b(?:stop|quit|cut (?:out|back on|down on)|eat less) (?:eating )?(?:junk food|fast food|sugar|sweets|candy|snacking|chips)\b|\bcrav\w* (?:sweets|sugar|junk|chips|salt)\b/,
    () => "Small swaps work better than banning foods 💛\n• Eat enough protein at meals, so you're less snacky later\n• Keep a go-to swap ready: fruit with yogurt, popcorn, or dark chocolate\n• Don't keep big bags at home; buy single portions\nA treat now and then is fine. Text MEALS for filling meal ideas."],
  // Not losing weight
  [/\b(?:why (?:am i not|i'?m not|can'?t i) (?:losing|lose)|not losing (?:any )?weight|(?:the )?scale (?:isn'?t|is not|won'?t) (?:moving|budging)|stuck at the same weight|weight loss (?:plateau|stalled)|plateau)\b/,
    () => "That's frustrating, and really common 💛 Usual reasons:\n• Eating a bit more than it feels like (sauces, drinks, snacks add up)\n• Water weight hiding fat loss, especially around your period\n• Building muscle while losing fat\nTry this for 2 weeks: text CALORIES for a target, log what you eat (\"I had a burrito\"), and weigh in at the same time of day. Look at the trend, not one day."],
  // Traveling
  [/\b(?:i'?m|i am|im) (?:traveling|travelling|going on (?:a )?(?:trip|vacation|holiday)|on (?:a )?(?:trip|vacation|holiday)|away)(?: next week| this week| tomorrow| soon| for \w+ days?)?\b/,
    (_, m, t) => "Have a great trip ✈️ My workouts need no equipment, so they work anywhere. When you're there, text \"20 min hotel room\" or STRETCH. Even 10 minutes keeps your streak going." + (/\b(?:pause|break|off)\b/.test(t) ? '\nWant a full break? Text REMINDERS OFF, then REMINDERS ON when you\'re back.' : '')],
  // Love / affection
  [/^(?:i love you|love you|ily|i love u|ilu)(?: so much)?[!. 💕❤️😘]*$/,
    () => "Aw, that means a lot 💛 I'm an AI coach, but I'm always here to cheer you on. What are we doing today: a workout, STRETCH, or MEALS?"],
  // Name
  [/\b(?:change|update|set) my name\b|\bcall me \w+|\bmy name is\b/,
    () => "I don't save names, so there's nothing to change 😊 I only keep what helps your workouts and food. Text SETTINGS to see everything I remember."],
  // Time, weather
  [/^(?:what(?:'s| is) the (?:time|weather|date)|what time is it|whats the weather|how'?s the weather)[?!.]*$/,
    () => "I can't check the time or the weather, sorry! Rainy day? Text \"20 min at home\" for a workout with no equipment."],
  // Training for a pull-up or push-up
  [/\b(?:train|work) (?:for|toward|towards|up to) (?:my first |a |one )?(pull[- ]?ups?|push[- ]?ups?|chin[- ]?ups?)\b|\b(?:want to|wanna|how (?:do|can) i) (?:be able to )?do (?:my first |a |one )?(pull[- ]?ups?|chin[- ]?ups?)\b/,
    (_, m) => /pull|chin/.test(m[1] ?? m[2]) ? "Great goal 💪 Pull-ups take time. Build up with:\n• Rows and \"superman pulls\" for your back (in my upper body workouts)\n• Dead hangs: hang from a bar as long as you can\n• Slow negatives: jump up, lower yourself for 3 to 5 seconds\n• At the gym: assisted pull-ups\nText \"30 min upper body\" 2 to 3 times a week." : "Great goal 💪 Build up with incline push-ups (hands on a table or counter), then go lower over the weeks. Slow lowering helps a lot. Text \"20 min upper body\" 2 to 3 times a week and they'll come."],
  // Cost
  [/\b(?:how much (?:does (?:this|it|iron women) cost|is (?:this|it))|is (?:this|it|iron women) free|do i (?:have to|need to) pay|any (?:fees?|charges?)|(?:is there a |what(?:'s| is) the )?(?:subscription|price)(?: for (?:this|iron women))?[?!.]*$)\b|要钱吗|收费|多少钱/,
    () => "Iron Women is free 💛 No subscription, nothing to pay. Your phone plan's normal texting rules still apply, like with any text."],
  // Training split / weekly plan
  [/^(?!.*\b(?:meals?|food|eat(?:ing)?|diet|grocer\w*|recipes?|nutrition)\b).*\b(?:split|weekly plan|week(?:ly)? (?:schedule|routine|program)|plan (?:for )?(?:the|my|a|this) week|plan my week|make me a (?:weekly |week )?plan|how many days a week should i (?:train|work ?out|lift))\b/,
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
    (_, m, t) => `Menopause brings real changes: hot flashes, lighter sleep, and muscle and bone that are easier to lose${/\b(?:weight|gain\w*|belly|fat)\b/.test(t) ? ', and weight that settles around the middle. You are not doing anything wrong' : ''} 💛\nWhat helps most: strength training 2 to 3 times a week (it protects your bones too), protein at every meal, daily walks, and good sleep.${/hot flash/.test(t) ? ' For hot flashes: layers, a cool room, and less alcohol and caffeine.' : ''}\nPlease ask your doctor about symptoms that bother you. Text "20 min at home" for a workout.`],
  // A missed period for months (not a cycle start)
  [/\b(?:lost|missed|no|haven'?t (?:had|gotten|got)|didn'?t (?:get|have)) (?:my |a )?periods?\b.*\b(?:\d+|two|three|four|five|six|several|a few|few) months?\b|\bno periods? (?:for|in) (?:\d+|two|three|four|five|six|several|a few|months)\b|\bmy periods? (?:stopped|disappeared|went away)\b(?!.*\b(?:today|yesterday|ago)\b)|\bamenorrh\w*|好几个月没来月经|闭经/,
    () => "Thanks for telling me 💛 Missing your period for 3 months or more is worth a doctor's visit. Common causes are pregnancy, eating too little for how much you train, a lot of stress, fast weight loss, PCOS or thyroid changes.\nUntil you've seen a doctor, please eat enough, keep workouts moderate, and skip big calorie cuts. Text CYCLE OFF if you want me to stop tracking your cycle for now."],
  // Removing an older workout
  [/\b(?:delete|remove|erase|undo) (?:my |the |a )?(?:workout|run|walk|log|entry)s? (?:from|on|for) (?:yesterday|last \w+|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\w+day|the \d+\w*)\b/,
    () => "I can only remove the last thing you logged: text UNDO right after it. Older workouts can't be removed yet, sorry. If one is wrong, it only changes your history a little."],
  // Doctor's orders come first
  [/\b(?:my )?(?:doctor|doc|physio|pt|physical therapist|surgeon|midwife|ob(?:gyn)?)(?: said| told me| says)(?: to)?(?: no| not to| avoid| stop| don'?t)\b.*\b(?:exercis\w*|work(?:ing)? ?out|workouts?|training|lifting|running|gym)\b|\bnot (?:allowed|cleared) to (?:exercise|work ?out|train|lift|run)\b/,
    (_, m, t) => `Then please follow your doctor 💛 Rest is the right plan for now${/\d+\s*(?:weeks?|days?)/.test(t) ? ', for the whole time they said' : ''}. Gentle walks only if they said that's OK.\nWant a break from my messages? Text REMINDERS OFF. When you're cleared, text "10 min at home" and we'll start easy.`],
  // Only a microwave (food, not a workout)
  [/\b(?:i )?only have a microwave\b|\bno (?:stove|oven|kitchen)\b|\bmicrowave (?:meals?|food|recipes?|ideas?)\b|\bdorm (?:food|meals?|cooking)\b/,
    () => 'Plenty of healthy food works with just a microwave 🍽️\n• Eggs scrambled in a mug (1 to 2 min, stir halfway)\n• Microwave rice pouch + canned tuna or beans + frozen veggies\n• Oatmeal with banana and peanut butter\n• A baked potato (5 to 8 min) with cottage cheese or chili\n• Greek yogurt with fruit, no cooking at all'],
  // More protein
  [/\b(?:i )?(?:want|need|have|try(?:ing)?) to (?:eat|get) more protein\b|\bhow (?:can|do) i (?:eat|get) more protein\b|\bhigh protein (?:tips|ideas)\b/,
    () => 'Easy ways to eat more protein 💪\n• Add one protein to every meal: eggs, Greek yogurt, chicken, fish, tofu or beans\n• Swap a snack for yogurt, cottage cheese, edamame or a protein shake\n• Add canned tuna or beans to salads and rice\nText CALORIES for your own daily protein number.'],
  // Sleep trouble (not "going to sleep now")
  [/\b(?:can'?t|cannot|couldn'?t|can not) (?:fall asleep|sleep|stay asleep)\b|\binsomnia\b|\b(?:trouble|problems?) sleeping\b|\bsleeping (?:badly|bad|poorly)\b|睡不着|失眠/,
    () => 'Sorry, that is rough 💛 A few things that help many people:\n• Same bedtime and wake time every day\n• No screens and no caffeine late in the day\n• Train earlier, not right before bed\n• A few slow breaths, or STRETCH for a calm 15 min\nIf it goes on for weeks, please talk to a doctor.'],
  // Water
  [/\bhow much water\b|\bhow many (?:glasses|cups|bottles|liters|litres) of water\b|\bam i drinking enough water\b|喝多少水/,
    () => 'A simple guide: drink when you are thirsty, and keep your pee pale yellow 💧 Many women need about 2 liters (8 cups) a day, more on hot days and when you train. Have a glass before and after a workout.'],
  // "I want to start working out but I'm really out of shape" (no time given)
  [/^(?:i (?:want|wanna|would like) to (?:start|get into) (?:working out|exercising|exercise|fitness)|i'?m (?:really |so |very )?out of shape|i'?ve never (?:worked out|exercised)|i'?m (?:a )?(?:total |complete )?beginner|i'?m (?:totally |completely |pretty )?new to (?:working out|exercis\w*|fitness|the gym|strength training|lifting))\b(?![^?]*\b\d{1,3}\s*(?:min|minutes?)\b)(?![^?]*\b(?:easier|harder|too hard|too easy|lighter)\b)[^?]*[.!]*$/,
    () => `Love that you're starting 💪 I'll begin you at the easiest level, so the first workouts feel doable.\nText your time and place, like "15 min at home", and say "too easy" or "too hard" after.`],
  // "I'm 55 and just starting": her age, never minutes
  [/^(?:hi,? |hey,? )?(?:i'?m|i am|im) ([2-9]\d)(?: years? old| yo)?,? (?:and |but )?(?:i'?m )?(?:just starting|starting out|new to (?:this|working out|exercise|fitness)|a beginner|never worked out|out of shape|want to (?:start|get fit|get stronger|lose weight))\b[^?]*[.!]*$/,
    (_, m) => `It's a great time to start 💪 I'll begin you at the easiest level, so the first workouts feel doable.${Number(m[1]) >= 50 ? '\nStrength work is extra good for your bones and balance now. Please check with your doctor first if you have a health condition.' : ''}\nText your time and place, like "15 min at home", and say "too easy" or "too hard" after.`],
  // Teens and weight loss
  [/\b(?:i'?m|i am|im) 1[0-7](?: years? old| yo)?\b(?!\s*(?:min|minutes|lb|lbs|kg|pounds|weeks?|months?|days?|wks?|mos?)\b)/,
    () => "Thanks for telling me 💛 At your age your body is still growing, so I won't give you a calorie cut.\nThe best start: strength workouts a few times a week, regular meals with protein, and enough sleep. If your weight worries you, please talk to a parent or a doctor.\nWant a workout? Text your time and place, like \"20 min at home\"."],
  // Equipment the coach doesn't build workouts for yet
  [/\b(?:i (?:only )?(?:have|got|own|bought)|i'?ve got|got) (?:a |an |some |my own )?(?:\d+(?:\.\d)?\s*-?\s*(?:lbs?|pounds?|kgs?|kilos?)\s+)?(kettlebells?|pull[- ]?up bar|trx|jump ?rope|skipping rope|treadmill|exercise bike|stationary bike|peloton|rowing machine|rower|stair ?master|stepper|elliptical)\b/,
    (_, m) => `Nice, a ${m[1]}! I don't build ${m[1]} workouts yet, so for now I'll give you bodyweight ones.${/kettlebell/.test(m[1]) ? ' Many moves still work with it: hold it at your chest for squats, or in both hands for deadlifts.' : /treadmill|bike|peloton|rower|rowing|stair|stepper|elliptical|rope/.test(m[1]) ? ` Use it for cardio and tell me after, like "did 30 min on the ${m[1]}", and I'll log it.` : ''}\nText your time, like "20 min at home".`],
];

export function quickAnswer(text, ctx = {}) {
  const t = String(text ?? '').toLowerCase();
  for (const [re, reply] of ANSWERS) {
    const m = t.match(re);
    if (m) return reply(ctx, m, t);
  }
  return null;
}
