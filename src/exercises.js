import { MOBILITY_INFO } from './mobility.js';
import { EXERCISES_ZH } from './exercises-zh.js';
// Plain-language how-to for every exercise the coach can pick.
// cue: one short hint for the iMessage list. steps: 3 simple steps. mistake: the most common error.
export const EXERCISES = {
  // Bodyweight: lower
  'Bodyweight squats': {
    muscles: 'Legs, glutes', cue: 'sit back like into a chair',
    steps: ['Stand with feet shoulder-width apart, toes slightly out.', 'Push your hips back and bend your knees, like sitting into a chair.', 'Go as low as feels good, then push through your heels to stand.'],
    mistake: 'Knees caving inward. Keep them pointing the same way as your toes.',
  },
  'Reverse lunges (each leg)': {
    muscles: 'Legs, glutes', cue: 'step back, lower the back knee',
    steps: ['Stand tall with feet hip-width apart.', 'Step one foot back and lower until both knees bend to about 90°.', 'Push through the front heel to return. Switch legs.'],
    mistake: 'Leaning far forward. Keep your chest up and your weight in the front heel.',
  },
  'Glute bridges': {
    muscles: 'Glutes, hamstrings', cue: 'lie down, lift your hips',
    steps: ['Lie on your back, knees bent, feet flat near your hips.', 'Squeeze your glutes and lift your hips until your body is a straight line.', 'Pause for 1 second at the top, then lower slowly.'],
    mistake: 'Arching your lower back. Lift with your glutes, not your back.',
  },
  'Wall sit': {
    muscles: 'Thighs', cue: 'back on a wall, hold a chair position',
    steps: ['Stand with your back flat against a wall.', 'Slide down until your knees are bent, like sitting on an invisible chair.', 'Hold, breathing steadily, with your weight in your heels.'],
    mistake: 'Knees past your toes. Walk your feet a little further from the wall.',
  },
  'Step-ups on a sturdy chair (each leg)': {
    muscles: 'Legs, glutes', cue: 'step up onto a chair, stand tall',
    steps: ['Use a sturdy chair or step that will not slide.', 'Put one whole foot on it and push through that heel to stand up tall.', 'Step down slowly with control. Do all reps, then switch legs.'],
    mistake: 'Pushing off the floor foot. Let the top leg do the work.',
  },
  'Single-leg glute bridges (each leg)': {
    muscles: 'Glutes, hamstrings', cue: 'bridge with one leg lifted',
    steps: ['Lie on your back, knees bent, then lift one foot off the floor.', 'Push through the planted heel and lift your hips.', 'Lower slowly. Do all reps, then switch legs.'],
    mistake: 'Hips tilting to one side. Keep them level.',
  },
  // Bodyweight: upper
  'Push-ups (knees or incline is fine)': {
    muscles: 'Chest, shoulders, arms', cue: 'hands on floor or a table, lower your chest',
    steps: ['Place hands a bit wider than your shoulders, on the floor, a bench or a table.', 'Keep your body in a straight line from head to knees or feet.', 'Lower your chest toward your hands, then push back up.'],
    mistake: 'Hips sagging. Squeeze your stomach and glutes the whole time.',
  },
  'Chair triceps dips': {
    muscles: 'Back of arms, shoulders', cue: 'hands on a chair behind you, bend elbows',
    steps: ['Sit on the edge of a sturdy chair, hands next to your hips.', 'Slide your hips off the chair, feet on the floor.', 'Bend your elbows straight back to lower, then press up.'],
    mistake: 'Elbows flaring out or going too deep. Keep them pointing back and stop before it hurts.',
  },
  'Pike push-ups': {
    muscles: 'Shoulders, arms', cue: 'hips high like an upside-down V',
    steps: ['Start in a push-up position, then walk your feet in so your hips go up into a V.', 'Bend your elbows and lower the top of your head toward the floor.', 'Push back up to the V.'],
    mistake: 'Dropping the hips. Keep them high so your shoulders do the work.',
  },
  'Superman pulls': {
    muscles: 'Upper back, lower back', cue: 'lie face down, pull elbows back',
    steps: ['Lie face down with arms stretched out in front.', 'Lift your chest and arms a little off the floor.', 'Pull your elbows back toward your ribs, squeeze, then reach forward again.'],
    mistake: 'Cranking your neck up. Look at the floor just in front of you.',
  },
  // Bodyweight: core
  'Plank': {
    muscles: 'Core, shoulders', cue: 'forearms down, body straight',
    steps: ['Put your forearms on the floor, elbows under your shoulders.', 'Step your feet back so your body is a straight line. Knees down is fine.', 'Squeeze your stomach and glutes, and breathe.'],
    mistake: 'Hips too high or too low. Aim for a straight line from head to heels.',
  },
  'Dead bugs': {
    muscles: 'Deep core', cue: 'on your back, opposite arm and leg out',
    steps: ['Lie on your back, arms up, knees bent at 90° above your hips.', 'Slowly lower one arm behind you and the opposite leg toward the floor.', 'Return and switch sides. Keep your lower back pressed down.'],
    mistake: 'Lower back lifting off the floor. Move a smaller range.',
  },
  'Bicycle crunches': {
    muscles: 'Abs, obliques', cue: 'elbow to opposite knee, pedal slowly',
    steps: ['Lie on your back, hands lightly behind your head, knees up.', 'Bring one elbow toward the opposite knee while the other leg extends.', 'Switch sides slowly, like pedaling. Each side counts as 1.'],
    mistake: 'Pulling on your neck. Keep your hands light and turn from your ribs.',
  },
  'Side plank (each side)': {
    muscles: 'Obliques, hips', cue: 'on one forearm, hips up',
    steps: ['Lie on one side, forearm under your shoulder.', 'Stack or stagger your feet (or bend your knees) and lift your hips.', 'Hold a straight line, then switch sides.'],
    mistake: 'Hips dropping. Push the floor away and lift through the bottom hip.',
  },
  // Dumbbells
  'Goblet squats': {
    muscles: 'Legs, glutes, core', cue: 'hold one dumbbell at your chest and squat',
    steps: ['Hold one dumbbell upright against your chest with both hands.', 'Feet shoulder-width apart, sit your hips down between your heels.', 'Keep your chest up, then push through your heels to stand.'],
    mistake: 'Heels lifting. Keep your whole foot down; go only as low as you can control.',
  },
  'Dumbbell Romanian deadlifts': {
    muscles: 'Hamstrings, glutes, back', cue: 'hinge at hips, weights slide down your legs',
    steps: ['Stand holding dumbbells in front of your thighs, knees slightly bent.', 'Push your hips back and let the weights slide down your legs, back flat.', 'Stop when you feel a stretch in your hamstrings, then squeeze your glutes to stand.'],
    mistake: 'Rounding your back. Keep it flat and the weights close to your legs.',
  },
  'Dumbbell reverse lunges (each leg)': {
    muscles: 'Legs, glutes', cue: 'step back holding dumbbells at your sides',
    steps: ['Hold a dumbbell in each hand at your sides.', 'Step one foot back and lower until both knees bend to about 90°.', 'Push through the front heel to return. Switch legs.'],
    mistake: 'Short wobbly steps. Step back far enough to keep your balance.',
  },
  'Dumbbell hip thrusts': {
    muscles: 'Glutes', cue: 'back on a couch, dumbbell on hips, lift',
    steps: ['Sit with your upper back against a couch or bench, dumbbell on your hips.', 'Feet flat, push through your heels to lift your hips level with your knees.', 'Squeeze your glutes at the top, then lower slowly.'],
    mistake: 'Over-arching at the top. Tuck your chin and ribs slightly.',
  },
  'Dumbbell rows (each arm)': {
    muscles: 'Back, arms', cue: 'lean on a chair, pull the weight to your hip',
    steps: ['Put one hand and knee on a bench or chair, back flat.', 'Hold the dumbbell with the other arm hanging straight.', 'Pull it toward your hip, squeeze your back, then lower slowly.'],
    mistake: 'Twisting your body to lift. Use a lighter weight and keep your hips square.',
  },
  'Dumbbell shoulder press': {
    muscles: 'Shoulders, arms', cue: 'press weights from shoulders to overhead',
    steps: ['Sit or stand holding dumbbells at shoulder height, palms forward.', 'Press them straight up until your arms are almost straight.', 'Lower back to your shoulders with control.'],
    mistake: 'Arching your back. Squeeze your stomach and glutes.',
  },
  'Dumbbell floor press': {
    muscles: 'Chest, arms', cue: 'lie down, press the weights up',
    steps: ['Lie on the floor, knees bent, a dumbbell in each hand.', 'Start with elbows on the floor at about 45° from your body.', 'Press the weights up over your chest, then lower until your elbows touch down.'],
    mistake: 'Elbows straight out to the sides. Tuck them a little toward your body.',
  },
  'Dumbbell biceps curls': {
    muscles: 'Front of arms', cue: 'elbows still, curl the weights up',
    steps: ['Stand holding dumbbells at your sides, palms forward.', 'Keep your elbows at your sides and curl the weights up.', 'Lower slowly all the way down.'],
    mistake: 'Swinging your body. Use a weight you can lift without rocking.',
  },
  'Weighted Russian twists': {
    muscles: 'Obliques, abs', cue: 'sit leaning back, turn side to side',
    steps: ['Sit with knees bent, holding one dumbbell at your chest.', 'Lean back a little with a straight back.', 'Turn your chest to one side, then the other. Each side counts as 1.'],
    mistake: 'Only moving your arms. Turn your whole upper body.',
  },
  'Suitcase carry (each side, 30 steps)': {
    muscles: 'Core, grip, shoulders', cue: 'walk tall holding one heavy weight',
    steps: ['Hold one heavy dumbbell in one hand at your side.', 'Stand tall, shoulders level, and walk 30 slow steps.', 'Switch hands and repeat.'],
    mistake: 'Leaning toward the weight. Stay perfectly upright.',
  },
  // Bands
  'Banded squats': {
    muscles: 'Legs, glutes', cue: 'band above knees, push knees out as you squat',
    steps: ['Put a band just above your knees, feet shoulder-width apart.', 'Squat down, gently pushing your knees out against the band.', 'Stand up and squeeze your glutes.'],
    mistake: 'Letting the band pull your knees in.',
  },
  'Banded glute bridges': {
    muscles: 'Glutes', cue: 'band above knees, bridge up',
    steps: ['Lie on your back, band above your knees, feet flat.', 'Press your knees out slightly and lift your hips.', 'Pause at the top, then lower slowly.'],
    mistake: 'Knees falling inward at the top.',
  },
  'Lateral band walks (each way)': {
    muscles: 'Side glutes, hips', cue: 'band around legs, small side steps',
    steps: ['Put a band above your knees or ankles and bend your knees slightly.', 'Take small steps to the side, keeping tension on the band.', 'Do all steps one way, then come back.'],
    mistake: 'Standing up straight. Stay in a slight squat the whole time.',
  },
  'Band rows': {
    muscles: 'Back, arms', cue: 'pull the band to your ribs',
    steps: ['Anchor the band at chest height (a door anchor or wrapped around a pole).', 'Hold both ends and step back until the band is tight.', 'Pull your elbows back to your ribs, squeeze, then return slowly.'],
    mistake: 'Shrugging your shoulders up. Keep them down and back.',
  },
  'Band chest press': {
    muscles: 'Chest, arms', cue: 'band behind your back, press forward',
    steps: ['Wrap the band behind your upper back and hold one end in each hand.', 'Start with hands at your chest, elbows bent.', 'Press both hands forward until your arms are straight, then return slowly.'],
    mistake: 'Letting the band snap back. Control the return.',
  },
  'Band pull-aparts': {
    muscles: 'Upper back, shoulders', cue: 'arms out front, pull the band apart',
    steps: ['Hold the band in front of you at shoulder height, arms straight.', 'Pull your hands apart until the band touches your chest.', 'Squeeze your shoulder blades, then return slowly.'],
    mistake: 'Bending your elbows a lot. Keep arms almost straight.',
  },
  'Band overhead press': {
    muscles: 'Shoulders, arms', cue: 'stand on the band, press up overhead',
    steps: ['Stand on the middle of the band, ends in your hands at your shoulders.', 'Press both hands straight up overhead.', 'Lower slowly back to your shoulders.'],
    mistake: 'Arching your back. Keep your ribs down.',
  },
  'Band Pallof press (each side)': {
    muscles: 'Deep core', cue: 'resist the band pulling you sideways',
    steps: ['Anchor the band at chest height and stand sideways to it.', 'Hold the band at your chest with both hands.', 'Press your hands straight out, resist the twist, and bring them back.'],
    mistake: 'Twisting toward the anchor. Stay square and still.',
  },
  // Gym
  'Leg press': {
    muscles: 'Legs, glutes', cue: 'push the platform away with your heels',
    steps: ['Sit with your back flat, feet shoulder-width on the platform.', 'Lower the platform until your knees bend to about 90°.', 'Press through your heels to push it back up. Do not lock your knees.'],
    mistake: 'Lower back lifting off the seat at the bottom. Do not go that deep.',
  },
  'Romanian deadlifts': {
    muscles: 'Hamstrings, glutes, back', cue: 'hinge at hips, bar slides down your legs',
    steps: ['Hold a barbell or dumbbells at your thighs, knees slightly bent.', 'Push your hips back and slide the weight down your legs, back flat.', 'Stop at a hamstring stretch, then squeeze your glutes to stand.'],
    mistake: 'Rounding your back. Keep it flat and the weight close.',
  },
  'Hip thrusts': {
    muscles: 'Glutes', cue: 'back on a bench, weight on hips, lift',
    steps: ['Sit with your upper back on a bench, a padded bar or a dumbbell on your hips.', 'Push through your heels to lift your hips level with your knees.', 'Squeeze at the top, then lower slowly.'],
    mistake: 'Pushing with your lower back. Keep your chin and ribs tucked.',
  },
  'Walking lunges (each leg)': {
    muscles: 'Legs, glutes', cue: 'big steps forward, lower the back knee',
    steps: ['Step forward and lower until both knees bend to about 90°.', 'Push through the front heel and step the back foot forward into the next lunge.', 'Keep walking, alternating legs.'],
    mistake: 'Front knee caving in. Keep it over your middle toes.',
  },
  'Lat pulldown': {
    muscles: 'Back, arms', cue: 'pull the bar to your upper chest',
    steps: ['Sit with your thighs under the pads, hands a bit wider than shoulders.', 'Pull the bar down to your upper chest, elbows going down and back.', 'Let it rise slowly until your arms are straight.'],
    mistake: 'Leaning far back and yanking. Use a weight you can pull smoothly.',
  },
  'Seated cable row': {
    muscles: 'Back, arms', cue: 'sit tall, pull the handle to your stomach',
    steps: ['Sit tall with feet on the platform and knees slightly bent.', 'Pull the handle to your stomach, squeezing your shoulder blades.', 'Return slowly with your back straight.'],
    mistake: 'Rocking your body back and forth. Only your arms and back should move.',
  },
  'Dumbbell bench press': {
    muscles: 'Chest, shoulders, arms', cue: 'lie on a bench, press the weights up',
    steps: ['Lie on a bench with dumbbells at your chest, feet on the floor.', 'Press them up until your arms are straight above your chest.', 'Lower slowly until your elbows are just below the bench.'],
    mistake: 'Bouncing the weights at the bottom. Lower with control.',
  },
  'Machine shoulder press': {
    muscles: 'Shoulders, arms', cue: 'press the handles overhead',
    steps: ['Adjust the seat so the handles are at shoulder height.', 'Press the handles up until your arms are almost straight.', 'Lower slowly back to shoulder height.'],
    mistake: 'Arching your back off the pad. Keep it flat.',
  },
  'Cable woodchops (each side)': {
    muscles: 'Obliques, core', cue: 'pull the cable across your body, high to low',
    steps: ['Set the cable high and stand sideways to it, holding the handle with both hands.', 'Pull it down and across your body to the opposite hip, turning your chest.', 'Return slowly. Do all reps, then switch sides.'],
    mistake: 'Only using your arms. Turn from your core.',
  },
  'Hanging knee raises': {
    muscles: 'Lower abs, grip', cue: 'hang from a bar, lift your knees',
    steps: ['Hang from a pull-up bar or use the arm pads of a knee-raise station.', 'Bring your knees up toward your chest.', 'Lower slowly without swinging.'],
    mistake: 'Swinging. Pause at the bottom before the next rep.',
  },
  // Cardio
  'Jumping jacks': {
    muscles: 'Full body, heart', cue: 'jump feet out, arms up',
    steps: ['Stand with feet together and arms at your sides.', 'Jump your feet out wide while raising your arms overhead.', 'Jump back to the start. Step side to side instead if you want no jumping.'],
    mistake: 'Landing hard on your heels. Land softly on the balls of your feet.',
  },
  'Mountain climbers': {
    muscles: 'Core, shoulders, heart', cue: 'in a push-up position, run your knees in',
    steps: ['Start in a push-up position, hands under your shoulders.', 'Drive one knee toward your chest, then switch legs quickly.', 'Keep your hips level. Go slower if you need to.'],
    mistake: 'Hips bouncing up high. Keep your body flat like a plank.',
  },
  'High knees': {
    muscles: 'Legs, heart', cue: 'run in place, knees up',
    steps: ['Stand tall and run in place.', 'Lift your knees toward hip height.', 'Pump your arms. March instead of running for a lower-impact version.'],
    mistake: 'Leaning back. Stay tall with a slight forward lean.',
  },
  'Fast step-ups (alternating)': {
    muscles: 'Legs, heart', cue: 'quickly step up and down on a step',
    steps: ['Stand in front of a sturdy step or the bottom stair.', 'Step up with one foot, then the other, then step down.', 'Alternate the leading foot and keep a quick, steady pace.'],
    mistake: 'Only putting your toes on the step. Place your whole foot.',
  },
  // Back day and arms day (added for the back / chest-shoulders-arms split)
  'Reverse snow angels': {
    muscles: 'Upper back, shoulders', cue: 'lie face down, sweep arms like a snow angel',
    steps: ['Lie face down, arms by your sides, palms down, forehead just off the floor.', 'Lift your arms slightly and sweep them out wide and up past your head.', 'Sweep them back to your sides, squeezing your shoulder blades the whole time.'],
    mistake: 'Moving fast. Go slowly and keep your arms off the floor.',
  },
  'Prone Y-T raises': {
    muscles: 'Upper back, posture', cue: 'lie face down, lift arms in a Y then a T',
    steps: ['Lie face down with your thumbs pointing up.', 'Lift your arms into a Y shape over your head, hold 1 second, lower.', 'Then lift them straight out to the sides like a T, hold 1 second, lower. That is 1 time.'],
    mistake: 'Shrugging your shoulders to your ears. Keep them pulled down and back.',
  },
  'Bird dogs (each side)': {
    muscles: 'Lower back, core, glutes', cue: 'on hands and knees, reach opposite arm and leg',
    steps: ['Start on hands and knees, hands under shoulders, knees under hips.', 'Reach one arm forward and the opposite leg back until both are straight.', 'Hold 2 seconds without tipping your hips, then return and switch sides.'],
    mistake: 'Twisting your hips. Imagine a cup of water on your lower back.',
  },
  'Plank shoulder taps (each side)': {
    muscles: 'Shoulders, core, chest', cue: 'high plank, tap the opposite shoulder',
    steps: ['Start in a high plank on your hands. Knees down is fine.', 'Lift one hand and tap the opposite shoulder.', 'Put it back and switch hands, keeping your hips still.'],
    mistake: 'Rocking your hips side to side. Widen your feet to stay steady.',
  },
  'Dumbbell bent-over rows (both arms)': {
    muscles: 'Back, biceps', cue: 'hinge forward, pull both weights to your ribs',
    steps: ['Hold a dumbbell in each hand, knees soft, and hinge forward with a flat back.', 'Pull both dumbbells up toward your ribs, elbows close to your body.', 'Squeeze your shoulder blades, then lower slowly.'],
    mistake: 'Rounding your back. Push your hips back and keep your chest proud.',
  },
  'Dumbbell reverse flyes': {
    muscles: 'Upper back, rear shoulders', cue: 'hinge forward, open arms like wings',
    steps: ['Hold light dumbbells and hinge forward with a flat back, arms hanging down.', 'With a small bend in your elbows, lift your arms out to the sides.', 'Squeeze your shoulder blades at the top, then lower slowly.'],
    mistake: 'Using weights that are too heavy. Light weights work best here.',
  },
  'Dumbbell triceps kickbacks': {
    muscles: 'Back of the arms (triceps)', cue: 'hinge forward, straighten the arm back',
    steps: ['Hinge forward with a flat back, elbows bent and tucked by your sides.', 'Keep your upper arm still and straighten your arm behind you.', 'Squeeze the back of your arm, then bend back slowly.'],
    mistake: 'Swinging the elbow. Only the forearm should move.',
  },
  'Band face pulls': {
    muscles: 'Upper back, rear shoulders', cue: 'pull the band toward your face, elbows high',
    steps: ['Anchor the band at face height (in a door or around a pole) and hold both ends.', 'Step back, then pull the band toward your face with your elbows high and wide.', 'Squeeze your shoulder blades, then let your arms go forward slowly.'],
    mistake: 'Elbows dropping down. Keep them at shoulder height.',
  },
  'Band lat pulldowns': {
    muscles: 'Back (lats), arms', cue: 'band overhead, pull elbows down to your sides',
    steps: ['Anchor the band high (top of a door) or hold it overhead with both hands wide.', 'Pull your elbows down toward your sides, bringing your hands to shoulder height.', 'Squeeze your back, then let your arms go up slowly.'],
    mistake: 'Leaning far back. Stay tall and pull with your back.',
  },
  'Band biceps curls': {
    muscles: 'Front of the arms (biceps)', cue: 'stand on the band, curl your hands up',
    steps: ['Stand on the middle of the band, ends in your hands, palms facing forward.', 'Keep your elbows by your sides and curl your hands up to your shoulders.', 'Lower slowly back down.'],
    mistake: 'Swinging your body. Keep your elbows still.',
  },
  'Cable face pulls': {
    muscles: 'Upper back, rear shoulders', cue: 'rope at face height, pull to your face',
    steps: ['Set a cable with a rope at face height and hold both ends, palms in.', 'Pull the rope toward your face, elbows high and wide.', 'Squeeze your shoulder blades, then return slowly.'],
    mistake: 'Pulling with too much weight and leaning back. Go lighter and stay tall.',
  },
  'Assisted pull-ups': {
    muscles: 'Back (lats), arms', cue: 'use the assisted machine, chin over the bar',
    steps: ['Kneel on the assisted pull-up machine pad, hands on the bar a bit wider than shoulders.', 'Pull your chest up toward the bar by driving your elbows down.', 'Lower slowly until your arms are straight. More assist weight makes it easier.'],
    mistake: 'Shrugging up with your shoulders. Pull your shoulder blades down first.',
  },
  'Cable triceps pushdowns': {
    muscles: 'Back of the arms (triceps)', cue: 'elbows by your sides, push the bar down',
    steps: ['Stand facing a high cable with a bar or rope, elbows tucked by your sides.', 'Push down until your arms are straight.', 'Let it come back up slowly to about chest height.'],
    mistake: 'Elbows drifting forward. Keep them pinned by your sides.',
  },
  // Gentle moves that build up a weak spot (knees, hips, ankles, shoulders, neck)
  'Side-lying leg raises (each side)': {
    muscles: 'Hips, outer glutes', cue: 'lie on your side, lift the top leg',
    steps: ['Lie on your side, legs straight, head resting on your arm.', 'Lift the top leg slowly to about hip height, toes facing forward.', 'Lower it slowly. Switch sides halfway.'],
    mistake: 'Rolling your hips back. Keep them stacked and the move small.',
  },
  'Clamshells (each side)': {
    muscles: 'Hips, glutes', cue: 'on your side, open your knees like a shell',
    steps: ['Lie on your side, knees bent, feet together.', 'Keep your feet touching and lift the top knee up.', 'Lower it slowly. Switch sides halfway.'],
    mistake: 'Rolling your body back. Keep your hips still and open only as far as feels good.',
  },
  'Calf raises': {
    muscles: 'Calves, ankles', cue: 'rise onto your toes, lower slowly',
    steps: ['Stand tall, holding a wall or chair for balance.', 'Rise up onto your toes as high as you can.', 'Lower your heels slowly, taking 2 seconds.'],
    mistake: 'Dropping fast. Lower slowly, and keep your ankles from rolling out.',
  },
  'Single-leg balance (each side)': {
    muscles: 'Ankles, knees, hips', cue: 'stand on one foot, hold a wall if needed',
    steps: ['Stand next to a wall or chair.', 'Lift one foot a little off the floor and balance on the other.', 'Keep a soft knee. Switch feet halfway.'],
    mistake: 'Locking the standing knee. Keep it a little bent, and touch the wall whenever you need.',
  },
  'Wall angels': {
    muscles: 'Shoulders, upper back', cue: 'back on a wall, slide arms up and down',
    steps: ['Stand with your back, head and bottom against a wall.', 'Raise your arms like a goal post, backs of the hands toward the wall.', 'Slide your arms up slowly, then back down. Stop where it pinches.'],
    mistake: 'Arching your lower back off the wall. Keep your ribs down and the move pain-free.',
  },
  'Chin tucks': {
    muscles: 'Neck, upper back', cue: 'pull your chin straight back',
    steps: ['Sit or stand tall, looking straight ahead.', 'Gently pull your chin straight back, like making a double chin.', 'Hold 2 seconds, then relax.'],
    mistake: 'Tipping your head down. Move straight back, small and gentle.',
  },
};

export function infoFor(name) {
  return EXERCISES[name] ?? MOBILITY_INFO[name] ?? null;
}

export function demoUrl(name) {
  const base = name.replace(/\s*\(.*\)\s*$/, '');
  return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`how to do ${base} proper form`);
}

// The built-in how-to for a move she asks about.
const ALL_MOVES = () => [...Object.keys(EXERCISES), ...Object.keys(MOBILITY_INFO)];
const bare = (n) => n.toLowerCase().replace(/\s*\(.*\)\s*$/, '').replace(/-/g, ' ').replace(/s\b/g, '').trim();
export function howToMove(t) {
  const m = t.match(/^(?:how (?:do|should|can) (?:i|you) (?:do|perform)|how to do|how do you do|what(?:'s| is| are)(?: a| an| the)?|explain|show me(?: how to do)?)\s+(?:a |an |the )?(.+?)[?？!.]*$/) || t.match(/^(.+?)(?:怎么做|怎么练|是什么动作|是什么)[?？]*$/);
  if (!m) return null;
  const q = m[1].replace(/-/g, ' ').replace(/s\b/g, '').trim();
  if (q.length < (/[\u4e00-\u9fff]/.test(q) ? 2 : 4)) return null;
  const name = ALL_MOVES().find((n) => bare(n) === q) ?? ALL_MOVES().find((n) => bare(n).includes(q) && q.length >= 6)
    ?? Object.keys(EXERCISES_ZH).find((n) => EXERCISES_ZH[n].name.replace(/（.*）/, '') === m[1].trim());
  const info = name && infoFor(name);
  if (!info) return null;
  return `${name.replace(/\s*\(.*\)\s*$/, '')}${info.muscles ? ` (works: ${info.muscles.toLowerCase()})` : ''}\n${info.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n⚠️ Avoid: ${info.mistake}\n▶ Demo: ${demoUrl(name)}`;
}

