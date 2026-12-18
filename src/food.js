// Food: recipes from what you have, daily meals matched to your goal, and a grocery list.
// Pure and deterministic. No calorie counting here: just simple, filling, protein-aware meals.

// Ingredient dictionary: key -> label, grocery section, words people text for it.
// diet: 'meat' | 'fish' | 'egg' | 'dairy' marks what vegetarian/vegan/pescatarian skip.
import { RECIPES_ZH, INGREDIENTS_ZH, STAPLES_ZH, SECTIONS_ZH, amountZh } from './recipes-zh.js';

const INGREDIENTS = {
  chicken: { label: 'chicken breast', section: 'Protein & dairy', re: /chicken/, diet: 'meat' },
  turkey: { label: 'ground turkey', section: 'Protein & dairy', re: /turkey|mince/, diet: 'meat' },
  beef: { label: 'lean beef (sliced or ground)', section: 'Protein & dairy', re: /\bbeef\b|steak/, diet: 'meat' },
  salmon: { label: 'salmon', section: 'Protein & dairy', re: /salmon/, diet: 'fish' },
  tuna: { label: 'canned tuna', section: 'Protein & dairy', re: /tuna/, diet: 'fish' },
  shrimp: { label: 'shrimp', section: 'Protein & dairy', re: /shrimp|prawns?/, diet: 'fish' },
  eggs: { label: 'eggs', section: 'Protein & dairy', re: /\beggs?\b/, diet: 'egg' },
  tofu: { label: 'firm tofu', section: 'Protein & dairy', re: /tofu/ },
  yogurt: { label: 'Greek yogurt', section: 'Protein & dairy', re: /yogh?urt/, diet: 'dairy' },
  cottage: { label: 'cottage cheese', section: 'Protein & dairy', re: /cottage cheese/, diet: 'dairy' },
  cheese: { label: 'shredded cheese', section: 'Protein & dairy', re: /(?<!(cottage|feta) )cheese/, diet: 'dairy' },
  feta: { label: 'feta cheese', section: 'Protein & dairy', re: /feta/, diet: 'dairy' },
  edamame: { label: 'frozen edamame', section: 'Protein & dairy', re: /edamame/ },
  milk: { label: 'milk (any kind)', section: 'Protein & dairy', re: /\bmilk\b/ },
  rice: { label: 'rice', section: 'Grains & bread', re: /\brice\b/ },
  pasta: { label: 'pasta', section: 'Grains & bread', re: /pasta|spaghetti|penne/ },
  noodles: { label: 'noodles (ramen, udon or soba)', section: 'Grains & bread', re: /noodles?|ramen|udon|soba/ },
  quinoa: { label: 'quinoa', section: 'Grains & bread', re: /quinoa/ },
  pita: { label: 'pita bread', section: 'Grains & bread', re: /pita/ },
  oats: { label: 'rolled oats', section: 'Grains & bread', re: /\boats?\b|oatmeal/ },
  bread: { label: 'whole-grain bread', section: 'Grains & bread', re: /bread|toast/ },
  tortilla: { label: 'tortillas', one: 'tortilla', section: 'Grains & bread', re: /tortillas?|wraps?\b/ },
  potato: { label: 'potatoes', one: 'potato', section: 'Produce', re: /(?<!sweet )potato(es)?/ },
  sweet_potato: { label: 'sweet potato', section: 'Produce', re: /sweet potato(es)?/ },
  spinach: { label: 'spinach', section: 'Produce', re: /spin[ai]?ch|kale|greens/ },
  broccoli: { label: 'broccoli', section: 'Produce', re: /broc+ol+i/ },
  pepper: { label: 'bell pepper', section: 'Produce', re: /bell peppers?|\bpeppers?\b|capsicum/ },
  carrots: { label: 'carrots', one: 'carrot', section: 'Produce', re: /carrots?/ },
  onion: { label: 'onion', section: 'Produce', re: /onions?/ },
  garlic: { label: 'garlic', section: 'Produce', re: /garlic/ },
  tomato: { label: 'tomatoes', one: 'tomato', section: 'Produce', re: /tomato(es)?(?! sauce)/ },
  cucumber: { label: 'cucumber', section: 'Produce', re: /cucumbers?/ },
  zucchini: { label: 'zucchini', section: 'Produce', re: /zuc+h?ini|courgettes?/ },
  mushrooms: { label: 'mushrooms', section: 'Produce', re: /mushro+ms?/ },
  lettuce: { label: 'lettuce', section: 'Produce', re: /lettuce|salad greens|\bsalads?\b(?! dressing)|cabbage/ },
  avocado: { label: 'avocado', section: 'Produce', re: /av[ao]cados?/ },
  banana: { label: 'bananas', one: 'banana', section: 'Produce', re: /bananas?/ },
  berries: { label: 'berries (fresh or frozen)', section: 'Produce', re: /berr(y|ies)/ },
  apple: { label: 'apples', one: 'apple', section: 'Produce', re: /apples?/ },
  lemon: { label: 'lemon', section: 'Produce', re: /lemons?|limes?/ },
  frozen_veg: { label: 'frozen mixed vegetables', section: 'Produce', re: /frozen (veg|vegetables|peas)|mixed veg|\bpeas\b/ },
  beans: { label: 'canned black beans', section: 'Pantry', re: /black beans|\bbeans\b/ },
  chickpeas: { label: 'canned chickpeas', section: 'Pantry', re: /chickpeas?|garbanzo/ },
  lentils: { label: 'lentils', section: 'Pantry', re: /lentils?/ },
  tomato_sauce: { label: 'tomato sauce or canned tomatoes', section: 'Pantry', re: /tomato sauce|marinara|canned tomato/ },
  peanut_butter: { label: 'peanut butter', avoidLabel: 'nuts', section: 'Pantry', re: /peanut|\bpb\b|almond|\bnuts?\b/ },
  hummus: { label: 'hummus', section: 'Pantry', re: /hummus/ },
};
const SECTIONS = ['Produce', 'Protein & dairy', 'Grains & bread', 'Pantry'];

// Recipes. ing: [key, amount]. staples: things most kitchens have (not on the grocery list).
// fit: goals this meal suits best. protein: rough grams per serving.
const RECIPES = [
  // Breakfast
  { id: 'yogurt-bowl', name: 'Greek yogurt berry bowl', meal: 'breakfast', min: 5, protein: 20, fit: ['fat_loss', 'muscle', 'health'],
    ing: [['yogurt', '1 cup'], ['berries', '½ cup'], ['oats', '2 tbsp']], staples: ['honey (optional)'],
    steps: ['Spoon the yogurt into a bowl.', 'Top with berries and oats.', 'Add a little honey if you like it sweeter.'] },
  { id: 'egg-scramble', name: 'Spinach egg scramble on toast', meal: 'breakfast', min: 10, protein: 24, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['eggs', '3'], ['spinach', '1 big handful'], ['bread', '1 slice']], staples: ['oil', 'salt and pepper'],
    steps: ['Warm a little oil in a pan on medium heat and wilt the spinach (1 min).', 'Add beaten eggs and stir slowly until just set.', 'Season and serve on toast.'] },
  { id: 'overnight-oats', name: 'Overnight oats', meal: 'breakfast', min: 5, protein: 20, fit: ['muscle', 'strength', 'health'],
    ing: [['oats', '½ cup'], ['milk', '½ cup'], ['yogurt', '½ cup'], ['banana', '1']], staples: ['cinnamon (optional)'],
    steps: ['The night before, mix oats, milk and yogurt in a jar.', 'Put it in the fridge overnight.', 'In the morning, top with sliced banana.'] },
  { id: 'pb-toast', name: 'Peanut butter banana toast', meal: 'breakfast', min: 5, protein: 14, fit: ['muscle', 'strength', 'health'],
    ing: [['bread', '2 slices'], ['peanut_butter', '1 tbsp'], ['banana', '1']], staples: [],
    steps: ['Toast the bread.', 'Spread the peanut butter.', 'Top with banana slices.'] },
  { id: 'avocado-egg-toast', name: 'Avocado toast with eggs', meal: 'breakfast', min: 10, protein: 16, fit: ['fat_loss', 'health'],
    ing: [['bread', '1 slice'], ['avocado', '½'], ['eggs', '2']], staples: ['salt and pepper'],
    steps: ['Boil or fry the eggs.', 'Mash avocado on toast with a pinch of salt.', 'Top with the eggs and some pepper.'] },
  // Lunch
  { id: 'chicken-rice-bowl', name: 'Chicken, rice & broccoli bowl', meal: 'lunch', min: 25, protein: 40, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['chicken', '150 g'], ['rice', '1 cup cooked'], ['broccoli', '1 cup']], staples: ['oil', 'soy sauce'],
    steps: ['Cut the chicken into bites and cook in a little oil, 6 to 8 min, until no longer pink inside.', 'Steam or pan-cook the broccoli for 3 to 4 min.', 'Serve over rice with a splash of soy sauce.'] },
  { id: 'tuna-wrap', name: 'Tuna salad wrap', meal: 'lunch', min: 10, protein: 30, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['tuna', '1 can'], ['yogurt', '2 tbsp'], ['tortilla', '1'], ['lettuce', '1 handful'], ['cucumber', '¼']], staples: ['salt and pepper'],
    steps: ['Drain the tuna and mix it with yogurt, salt and pepper.', 'Lay lettuce and sliced cucumber on the tortilla.', 'Add the tuna, roll it up tight and cut in half.'] },
  { id: 'chickpea-salad', name: 'Crunchy chickpea salad', meal: 'lunch', min: 10, protein: 15, fit: ['fat_loss', 'health'],
    ing: [['chickpeas', '1 can'], ['cucumber', '½'], ['tomato', '1'], ['onion', '¼'], ['lemon', '½']], staples: ['olive oil', 'salt'],
    steps: ['Rinse and drain the chickpeas.', 'Chop cucumber, tomato and onion.', 'Mix everything with lemon juice, olive oil and salt.'] },
  { id: 'bean-quesadilla', name: 'Black bean quesadilla', meal: 'lunch', min: 15, protein: 20, fit: ['muscle', 'strength', 'health'],
    ing: [['tortilla', '2'], ['beans', '½ can'], ['cheese', '¼ cup'], ['pepper', '½']], staples: ['oil'],
    steps: ['Mash the beans a little and slice the pepper thin.', 'Fill one tortilla with beans, pepper and cheese; top with the other.', 'Cook in a dry pan 2 to 3 min per side until golden, then cut.'] },
  { id: 'egg-fried-rice', name: 'Egg fried rice', meal: 'lunch', min: 15, protein: 18, fit: ['muscle', 'strength', 'health'],
    ing: [['rice', '1½ cups cooked'], ['eggs', '2'], ['frozen_veg', '1 cup'], ['garlic', '1 clove']], staples: ['oil', 'soy sauce'],
    steps: ['Fry garlic and frozen veg in a little oil for 3 min.', 'Push to the side, scramble the eggs, then mix together.', 'Add the rice and soy sauce and stir-fry until hot.'] },
  // Dinner
  { id: 'salmon-sheet-pan', name: 'Sheet-pan salmon, sweet potato & broccoli', meal: 'dinner', min: 30, protein: 35, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['salmon', '1 fillet'], ['sweet_potato', '1'], ['broccoli', '1 cup']], staples: ['olive oil', 'salt and pepper'],
    steps: ['Heat oven to 200°C / 400°F. Cube the sweet potato, toss with oil and salt, roast 10 min.', 'Add broccoli and salmon to the tray, drizzle with oil.', 'Roast 12 to 15 min more, until the salmon flakes easily.'] },
  { id: 'turkey-pasta', name: 'Turkey tomato pasta with spinach', meal: 'dinner', min: 25, protein: 38, fit: ['muscle', 'strength', 'health'],
    ing: [['pasta', '80 g dry'], ['turkey', '120 g'], ['tomato_sauce', '1 cup'], ['spinach', '1 handful'], ['garlic', '1 clove']], staples: ['oil', 'salt'],
    steps: ['Boil the pasta in salted water.', 'Brown the turkey with garlic in a little oil, then add tomato sauce and simmer 5 min.', 'Stir in the spinach until it wilts, then mix with the pasta.'] },
  { id: 'tofu-stir-fry', name: 'Tofu veggie stir-fry', meal: 'dinner', min: 20, protein: 22, fit: ['fat_loss', 'health', 'muscle'],
    ing: [['tofu', '150 g'], ['pepper', '1'], ['broccoli', '1 cup'], ['rice', '1 cup cooked'], ['garlic', '1 clove']], staples: ['oil', 'soy sauce'],
    steps: ['Pat the tofu dry, cube it and pan-fry in oil until golden (8 min).', 'Add garlic, sliced pepper and broccoli; stir-fry 4 min.', 'Add soy sauce and serve over rice.'] },
  { id: 'chicken-tray-bake', name: 'Chicken & potato tray bake', meal: 'dinner', min: 35, protein: 38, fit: ['muscle', 'strength', 'health'],
    ing: [['chicken', '150 g'], ['potato', '2 small'], ['carrots', '2'], ['onion', '½']], staples: ['olive oil', 'salt and pepper', 'dried herbs'],
    steps: ['Heat oven to 200°C / 400°F. Chop potatoes, carrots and onion.', 'Toss with chicken pieces, oil, salt and herbs on a tray.', 'Roast 25 to 30 min until the chicken is cooked through.'] },
  { id: 'lentil-soup', name: 'Easy lentil soup', meal: 'dinner', min: 30, protein: 18, fit: ['fat_loss', 'health'],
    ing: [['lentils', '½ cup dry'], ['carrots', '1'], ['onion', '½'], ['tomato_sauce', '½ cup'], ['garlic', '1 clove']], staples: ['oil', 'salt', 'stock cube (optional)'],
    steps: ['Soften chopped onion, carrot and garlic in a little oil (5 min).', 'Add lentils, tomato and 3 cups of water or stock.', 'Simmer 20 min until the lentils are soft. Season with salt.'] },
  { id: 'shrimp-tacos', name: 'Quick shrimp tacos', meal: 'dinner', min: 15, protein: 28, fit: ['fat_loss', 'muscle', 'health'],
    ing: [['shrimp', '150 g'], ['tortilla', '2'], ['avocado', '½'], ['lettuce', '1 handful'], ['lemon', '½']], staples: ['oil', 'chili or paprika'],
    steps: ['Cook the shrimp in oil with chili or paprika, 2 min per side, until pink.', 'Warm the tortillas.', 'Fill with lettuce, shrimp and avocado; squeeze lime or lemon on top.'] },
  // Snacks
  { id: 'apple-pb', name: 'Apple with peanut butter', meal: 'snack', min: 2, protein: 7, fit: ['muscle', 'strength', 'health'],
    ing: [['apple', '1'], ['peanut_butter', '1 tbsp']], staples: [], steps: ['Slice the apple.', 'Dip in peanut butter.', 'Enjoy!'] },
  { id: 'boiled-eggs', name: 'Two boiled eggs', meal: 'snack', min: 10, protein: 12, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['eggs', '2']], staples: ['salt'], steps: ['Boil eggs for 9 min.', 'Cool them in cold water, then peel.', 'Add a pinch of salt. Make a batch for the week.'] },
  { id: 'cottage-berries', name: 'Cottage cheese with berries', meal: 'snack', min: 2, protein: 14, fit: ['fat_loss', 'muscle', 'strength'],
    ing: [['cottage', '½ cup'], ['berries', '½ cup']], staples: [], steps: ['Scoop cottage cheese into a bowl.', 'Top with berries.', 'Done.'] },
  { id: 'hummus-veg', name: 'Hummus & veggie sticks', meal: 'snack', min: 5, protein: 6, fit: ['fat_loss', 'health'],
    ing: [['hummus', '3 tbsp'], ['carrots', '1'], ['cucumber', '½']], staples: [], steps: ['Cut carrots and cucumber into sticks.', 'Scoop hummus into a small bowl.', 'Dip and enjoy.'] },

  // ----- More breakfasts
  { id: 'breakfast-burrito', name: 'Egg & black bean breakfast burrito', meal: 'breakfast', style: ['mexican'], min: 10, protein: 28, fit: ['muscle', 'strength', 'health'],
    ing: [['tortilla', '1'], ['eggs', '2'], ['beans', '¼ can'], ['cheese', '2 tbsp'], ['pepper', '¼']], staples: ['oil', 'salsa (optional)'],
    steps: ['Cook the diced pepper in a little oil for 2 min, then scramble in the eggs.', 'Warm the beans and the tortilla.', 'Fill with eggs, beans and cheese, add salsa, and roll it up.'] },
  { id: 'shakshuka', name: 'Shakshuka (eggs in tomato sauce)', meal: 'breakfast', style: ['mediterranean'], min: 20, protein: 18, fit: ['fat_loss', 'health', 'strength'],
    ing: [['eggs', '2'], ['tomato_sauce', '1 cup'], ['pepper', '½'], ['onion', '½'], ['bread', '1 slice']], staples: ['olive oil', 'cumin or paprika', 'salt'],
    steps: ['Soften sliced onion and pepper in olive oil for 5 min.', 'Add the tomato sauce and spices and simmer 5 min.', 'Make two dips, crack in the eggs, cover and cook 5 to 7 min. Serve with toast.'] },
  { id: 'masala-omelette', name: 'Masala omelette', meal: 'breakfast', style: ['indian'], min: 10, protein: 20, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['eggs', '3'], ['onion', '¼'], ['tomato', '½'], ['spinach', '1 handful']], staples: ['oil', 'turmeric or curry powder', 'salt'],
    steps: ['Beat the eggs with a pinch of turmeric and salt.', 'Finely chop onion, tomato and spinach and stir them in.', 'Cook in an oiled pan on medium heat, 2 min per side.'] },
  { id: 'tamago-rice', name: 'Japanese-style egg & spinach rice bowl', meal: 'breakfast', style: ['asian'], min: 10, protein: 18, fit: ['muscle', 'strength', 'health'],
    ing: [['rice', '¾ cup cooked'], ['eggs', '2'], ['spinach', '1 handful']], staples: ['soy sauce', 'sesame seeds (optional)'],
    steps: ['Warm the rice.', 'Soft-scramble the eggs and wilt the spinach in the same pan.', 'Pile on the rice and finish with a little soy sauce.'] },
  { id: 'tofu-scramble', name: 'Tofu veggie scramble on toast', meal: 'breakfast', min: 10, protein: 22, fit: ['fat_loss', 'muscle', 'health'],
    ing: [['tofu', '150 g'], ['spinach', '1 handful'], ['pepper', '½'], ['bread', '1 slice']], staples: ['oil', 'turmeric (optional)', 'salt and pepper'],
    steps: ['Crumble the tofu with your hands.', 'Cook the pepper in oil 2 min, add tofu, turmeric and salt, then the spinach.', 'Cook 4 min more and serve on toast.'] },
  { id: 'banana-pancakes', name: 'Banana oat pancakes', meal: 'breakfast', style: ['american'], min: 15, protein: 18, fit: ['muscle', 'strength', 'health'],
    ing: [['banana', '1'], ['eggs', '2'], ['oats', '⅓ cup'], ['berries', '½ cup']], staples: ['oil', 'cinnamon (optional)'],
    steps: ['Mash the banana, then mix in the eggs and oats.', 'Cook small pancakes in a lightly oiled pan, 2 min per side.', 'Top with berries.'] },
  { id: 'cottage-toast', name: 'Cottage cheese & tomato toast', meal: 'breakfast', style: ['american'], min: 5, protein: 18, fit: ['fat_loss', 'muscle', 'health'],
    ing: [['bread', '2 slices'], ['cottage', '½ cup'], ['tomato', '1']], staples: ['salt and pepper'],
    steps: ['Toast the bread.', 'Spread the cottage cheese on top.', 'Add sliced tomato, salt and pepper.'] },

  { id: 'pb-oatmeal', name: 'Peanut butter banana oatmeal', meal: 'breakfast', min: 10, protein: 15, fit: ['muscle', 'strength', 'health'],
    ing: [['oats', '½ cup'], ['milk', '1 cup'], ['peanut_butter', '1 tbsp'], ['banana', '½']], staples: ['cinnamon (optional)'],
    steps: ['Simmer the oats in the milk for 5 min, stirring.', 'Stir in the peanut butter.', 'Top with sliced banana and cinnamon.'] },

  // ----- More lunches
  { id: 'bean-rice-bowl', name: 'Black bean, rice & avocado bowl', meal: 'lunch', style: ['mexican'], min: 15, protein: 17, fit: ['fat_loss', 'health'],
    ing: [['beans', '½ can'], ['rice', '¾ cup cooked'], ['pepper', '½'], ['avocado', '½'], ['tomato', '1']], staples: ['olive oil', 'cumin', 'lime or salsa (optional)'],
    steps: ['Warm the beans with a pinch of cumin.', 'Cook the sliced pepper 3 min in a little oil.', 'Build a bowl with rice, beans, pepper, tomato and avocado.'] },
  { id: 'tomato-egg-rice', name: 'Tomato & egg stir-fry with rice', meal: 'lunch', style: ['asian'], min: 15, protein: 22, fit: ['health', 'muscle', 'strength'],
    ing: [['eggs', '3'], ['tomato', '2'], ['rice', '1 cup cooked']], staples: ['oil', 'salt', 'a pinch of sugar'],
    steps: ['Scramble the eggs in oil until just set, then take them out.', 'Cook the chopped tomatoes 3 min until soft and saucy, with salt and a pinch of sugar.', 'Add the eggs back, stir, and serve over rice.'] },
  { id: 'sesame-noodles', name: 'Cold sesame noodles with chicken', meal: 'lunch', style: ['asian'], min: 20, protein: 35, fit: ['muscle', 'strength', 'health'],
    ing: [['noodles', '80 g dry'], ['chicken', '100 g'], ['cucumber', '½'], ['carrots', '1']], staples: ['soy sauce', 'sesame oil', 'rice vinegar (optional)'],
    steps: ['Cook the noodles, rinse in cold water and drain.', 'Cook the chicken 6 to 8 min, then shred it.', 'Toss noodles, chicken and thin-cut cucumber and carrot with soy sauce, sesame oil and vinegar.'] },
  { id: 'beef-rice-bowl', name: 'Korean-style beef rice bowl', meal: 'lunch', style: ['asian'], min: 20, protein: 32, fit: ['muscle', 'strength'],
    ing: [['beef', '120 g'], ['rice', '1 cup cooked'], ['carrots', '1'], ['spinach', '1 handful'], ['garlic', '1 clove']], staples: ['soy sauce', 'a little sugar or honey', 'sesame oil'],
    steps: ['Mix thin-sliced beef with soy sauce, garlic and a little sugar.', 'Stir-fry the beef 3 to 4 min; cook the carrots and spinach quickly in the same pan.', 'Serve over rice with a drizzle of sesame oil.'] },
  { id: 'burrito-bowl', name: 'Chicken burrito bowl', meal: 'lunch', style: ['mexican'], min: 25, protein: 45, fit: ['muscle', 'strength', 'health'],
    ing: [['chicken', '120 g'], ['rice', '¾ cup cooked'], ['beans', '½ can'], ['tomato', '1'], ['lettuce', '1 handful']], staples: ['oil', 'chili or cumin', 'salsa (optional)'],
    steps: ['Season the chicken with chili or cumin and cook 6 to 8 min, then slice.', 'Warm the beans; chop the tomato and lettuce.', 'Build a bowl: rice, beans, chicken, tomato, lettuce, salsa.'] },
  { id: 'greek-pita', name: 'Greek chicken pita with yogurt sauce', meal: 'lunch', style: ['mediterranean'], min: 20, protein: 38, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['pita', '1'], ['chicken', '120 g'], ['tomato', '1'], ['cucumber', '½'], ['yogurt', '3 tbsp']], staples: ['olive oil', 'dried oregano', 'salt'],
    steps: ['Cook the chicken with oregano and salt, 6 to 8 min, then slice.', 'Grate a little cucumber into the yogurt with salt for a quick sauce.', 'Fill the pita with chicken, tomato, cucumber and sauce.'] },
  { id: 'quinoa-bowl', name: 'Quinoa, chickpea & feta bowl', meal: 'lunch', style: ['mediterranean'], min: 20, protein: 20, fit: ['fat_loss', 'health'],
    ing: [['quinoa', '⅓ cup dry'], ['chickpeas', '½ can'], ['cucumber', '½'], ['tomato', '1'], ['feta', '30 g'], ['lemon', '½']], staples: ['olive oil', 'salt'],
    steps: ['Cook the quinoa (about 15 min) and let it cool a little.', 'Chop cucumber and tomato; rinse the chickpeas.', 'Mix everything with lemon juice, olive oil and salt; crumble feta on top.'] },
  { id: 'chana-masala', name: 'Chickpea curry (chana masala) with rice', meal: 'lunch', style: ['indian'], min: 25, protein: 20, fit: ['health', 'muscle'],
    ing: [['chickpeas', '1 can'], ['tomato_sauce', '1 cup'], ['onion', '½'], ['garlic', '2 cloves'], ['spinach', '1 handful'], ['rice', '¾ cup cooked']], staples: ['oil', 'curry powder or garam masala', 'salt'],
    steps: ['Soften onion and garlic in oil (5 min), then stir in the curry powder for 30 sec.', 'Add tomato sauce and chickpeas; simmer 10 min.', 'Stir in the spinach and serve with rice.'] },
  { id: 'chicken-avocado-sandwich', name: 'Chicken avocado sandwich', meal: 'lunch', style: ['american'], min: 15, protein: 35, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['bread', '2 slices'], ['chicken', '100 g'], ['avocado', '½'], ['lettuce', '1 handful'], ['tomato', '½']], staples: ['salt and pepper'],
    steps: ['Cook and slice the chicken (or use leftovers).', 'Mash the avocado on the bread with salt and pepper.', 'Layer chicken, lettuce and tomato and close the sandwich.'] },
  { id: 'tofu-noodle-soup', name: 'Tofu & mushroom noodle soup', meal: 'lunch', style: ['asian'], min: 15, protein: 22, fit: ['fat_loss', 'health'],
    ing: [['noodles', '60 g dry'], ['tofu', '100 g'], ['mushrooms', '1 cup'], ['spinach', '1 handful']], staples: ['stock cube or miso paste', 'soy sauce'],
    steps: ['Bring 2 cups of water to a boil with the stock cube or miso.', 'Add the noodles, sliced mushrooms and cubed tofu; cook 4 min.', 'Add spinach for the last minute and season with soy sauce.'] },

  // ----- More dinners
  { id: 'mapo-tofu', name: 'Mapo-style tofu with rice', meal: 'dinner', style: ['asian'], min: 20, protein: 32, fit: ['muscle', 'strength', 'health'],
    ing: [['tofu', '150 g'], ['turkey', '80 g'], ['garlic', '2 cloves'], ['rice', '1 cup cooked']], staples: ['oil', 'chili bean paste or chili flakes', 'soy sauce'],
    steps: ['Brown the turkey with garlic in a little oil.', 'Add chili paste, soy sauce and ½ cup water, then the cubed tofu; simmer 5 min.', 'Serve over rice. Less chili if you like it mild.'] },
  { id: 'teriyaki-salmon', name: 'Teriyaki salmon with rice & broccoli', meal: 'dinner', style: ['asian'], min: 20, protein: 36, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['salmon', '1 fillet'], ['rice', '1 cup cooked'], ['broccoli', '1 cup']], staples: ['soy sauce', 'honey', 'oil'],
    steps: ['Mix 1 tbsp soy sauce with 1 tsp honey.', 'Pan-fry the salmon 4 min per side, then pour the sauce in and let it get sticky.', 'Serve with rice and steamed broccoli.'] },
  { id: 'beef-broccoli', name: 'Beef & broccoli stir-fry', meal: 'dinner', style: ['asian'], min: 20, protein: 34, fit: ['muscle', 'strength'],
    ing: [['beef', '120 g'], ['broccoli', '1½ cups'], ['garlic', '1 clove'], ['rice', '1 cup cooked']], staples: ['oil', 'soy sauce', 'cornstarch (optional)'],
    steps: ['Stir-fry thin-sliced beef in a hot pan 2 min, then take it out.', 'Stir-fry broccoli and garlic 3 min with a splash of water.', 'Add the beef and soy sauce back, toss, and serve with rice.'] },
  { id: 'chicken-fajitas', name: 'Chicken fajitas', meal: 'dinner', style: ['mexican'], min: 20, protein: 42, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['chicken', '150 g'], ['pepper', '1'], ['onion', '½'], ['tortilla', '2'], ['lemon', '½']], staples: ['oil', 'chili and cumin'],
    steps: ['Slice chicken, pepper and onion into strips.', 'Cook in a hot oiled pan with chili and cumin, 8 min, until the chicken is cooked through.', 'Squeeze lime on top and wrap in warm tortillas.'] },
  { id: 'turkey-chili', name: 'Turkey & bean chili', meal: 'dinner', style: ['mexican', 'american'], min: 30, protein: 40, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['turkey', '120 g'], ['beans', '½ can'], ['tomato_sauce', '1 cup'], ['onion', '½'], ['pepper', '½']], staples: ['oil', 'chili powder and cumin', 'salt'],
    steps: ['Brown the turkey with chopped onion and pepper (6 min).', 'Add spices, tomato sauce and beans.', 'Simmer 15 min. Even better the next day.'] },
  { id: 'lemon-salmon-quinoa', name: 'Lemon salmon with quinoa & zucchini', meal: 'dinner', style: ['mediterranean'], min: 25, protein: 38, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['salmon', '1 fillet'], ['quinoa', '⅓ cup dry'], ['zucchini', '1'], ['lemon', '½']], staples: ['olive oil', 'salt and pepper'],
    steps: ['Cook the quinoa (about 15 min).', 'Pan-fry the salmon 4 min per side; cook sliced zucchini in the same pan.', 'Squeeze lemon over everything.'] },
  { id: 'chicken-curry', name: 'Chicken tikka-style curry with rice', meal: 'dinner', style: ['indian'], min: 30, protein: 46, fit: ['muscle', 'strength', 'health'],
    ing: [['chicken', '150 g'], ['yogurt', '¼ cup'], ['tomato_sauce', '½ cup'], ['onion', '½'], ['garlic', '2 cloves'], ['rice', '¾ cup cooked']], staples: ['oil', 'garam masala or curry powder', 'salt'],
    steps: ['Mix the chicken with half the yogurt and the spices.', 'Soften onion and garlic in oil, add the chicken and cook 6 min.', 'Add tomato sauce, simmer 10 min, stir in the rest of the yogurt off the heat. Serve with rice.'] },
  { id: 'spinach-dal', name: 'Spinach dal with rice', meal: 'dinner', style: ['indian'], min: 30, protein: 24, fit: ['fat_loss', 'health'],
    ing: [['lentils', '½ cup dry'], ['spinach', '2 handfuls'], ['onion', '½'], ['garlic', '2 cloves'], ['tomato', '1'], ['rice', '½ cup cooked']], staples: ['oil', 'turmeric and cumin', 'salt'],
    steps: ['Simmer the lentils in 2 cups water with turmeric for 20 min until soft.', 'Fry onion, garlic, cumin and chopped tomato in oil for 5 min.', 'Stir it into the lentils with the spinach. Serve with rice.'] },
  { id: 'shrimp-zucchini-pasta', name: 'Garlic shrimp & zucchini pasta', meal: 'dinner', style: ['mediterranean'], min: 20, protein: 34, fit: ['fat_loss', 'muscle', 'health'],
    ing: [['pasta', '70 g dry'], ['shrimp', '120 g'], ['zucchini', '1'], ['garlic', '2 cloves'], ['lemon', '½']], staples: ['olive oil', 'salt and pepper'],
    steps: ['Boil the pasta.', 'Cook garlic, sliced zucchini and shrimp in olive oil, 4 to 5 min, until the shrimp is pink.', 'Toss with the pasta, lemon juice, salt and pepper.'] },
  { id: 'burger-bowl', name: 'Turkey burger bowl with potato wedges', meal: 'dinner', style: ['american'], min: 30, protein: 36, fit: ['muscle', 'strength', 'health'],
    ing: [['turkey', '130 g'], ['potato', '1'], ['lettuce', '1 handful'], ['tomato', '1'], ['cheese', '2 tbsp']], staples: ['olive oil', 'salt and pepper', 'mustard or ketchup'],
    steps: ['Cut the potato into wedges, toss with oil and salt, and bake at 220°C / 425°F for 25 min.', 'Shape the turkey into a patty and pan-fry 5 min per side.', 'Serve on lettuce with tomato, cheese and the wedges.'] },

  { id: 'sweet-potato-tacos', name: 'Sweet potato & black bean tacos', meal: 'dinner', style: ['mexican'], min: 25, protein: 18, fit: ['fat_loss', 'health'],
    ing: [['sweet_potato', '1'], ['beans', '½ can'], ['tortilla', '2'], ['avocado', '½'], ['lemon', '½']], staples: ['olive oil', 'chili or paprika', 'salt'],
    steps: ['Cube the sweet potato and pan-fry or roast with oil, chili and salt until soft (15 min).', 'Warm the beans and tortillas.', 'Fill with sweet potato, beans and avocado; squeeze lime on top.'] },

  // ----- More plant-based (vegan) meals
  { id: 'tofu-breakfast-burrito', name: 'Tofu & black bean breakfast burrito', meal: 'breakfast', style: ['mexican'], min: 10, protein: 24, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['tortilla', '1'], ['tofu', '120 g'], ['beans', '¼ can'], ['pepper', '½']], staples: ['oil', 'turmeric and cumin', 'salsa (optional)'],
    steps: ['Cook the diced pepper in oil for 2 min.', 'Crumble in the tofu with turmeric, cumin and salt; cook 4 min. Add the beans to warm.', 'Fill the tortilla, add salsa, and roll it up.'] },
  { id: 'oat-smoothie-bowl', name: 'Berry oat smoothie bowl', meal: 'breakfast', min: 5, protein: 14, fit: ['muscle', 'strength', 'health'],
    ing: [['milk', '¾ cup'], ['banana', '1'], ['berries', '½ cup'], ['oats', '¼ cup'], ['peanut_butter', '1 tbsp']], staples: [],
    steps: ['Blend milk, banana, berries and half the oats until thick.', 'Pour into a bowl.', 'Top with the rest of the oats and a drizzle of peanut butter.'] },
  { id: 'peanut-tofu-noodles', name: 'Peanut tofu noodles', meal: 'lunch', style: ['asian'], min: 20, protein: 26, fit: ['muscle', 'strength', 'health'],
    ing: [['noodles', '70 g dry'], ['tofu', '120 g'], ['carrots', '1'], ['cucumber', '½'], ['peanut_butter', '1 tbsp']], staples: ['soy sauce', 'rice vinegar or lime (optional)'],
    steps: ['Cook the noodles and rinse in cold water.', 'Pan-fry cubed tofu until golden. Whisk peanut butter, soy sauce and 2 tbsp warm water into a sauce.', 'Toss noodles, tofu, shredded carrot and cucumber with the sauce.'] },
  { id: 'hummus-wrap', name: 'Hummus & crunchy veggie wrap', meal: 'lunch', style: ['mediterranean'], min: 10, protein: 15, fit: ['fat_loss', 'health'],
    ing: [['tortilla', '1'], ['hummus', '3 tbsp'], ['chickpeas', '¼ can'], ['carrots', '1'], ['cucumber', '½'], ['spinach', '1 handful']], staples: ['salt and pepper'],
    steps: ['Spread hummus on the tortilla.', 'Add spinach, shredded carrot, sliced cucumber and chickpeas.', 'Roll it up tight and cut in half.'] },
  { id: 'lentil-bolognese', name: 'Lentil bolognese pasta', meal: 'dinner', style: ['mediterranean'], min: 30, protein: 26, fit: ['fat_loss', 'muscle', 'health'],
    ing: [['pasta', '70 g dry'], ['lentils', '⅓ cup dry'], ['tomato_sauce', '1 cup'], ['onion', '½'], ['carrots', '1'], ['garlic', '1 clove']], staples: ['olive oil', 'dried herbs', 'salt'],
    steps: ['Soften chopped onion, carrot and garlic in oil (5 min).', 'Add lentils, tomato sauce and 1 cup water; simmer 20 min until the lentils are soft.', 'Serve over the boiled pasta.'] },
  { id: 'edamame-fried-rice', name: 'Tofu & edamame fried rice', meal: 'dinner', style: ['asian'], min: 20, protein: 28, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['rice', '1 cup cooked'], ['tofu', '100 g'], ['edamame', '½ cup'], ['frozen_veg', '½ cup'], ['garlic', '1 clove']], staples: ['oil', 'soy sauce'],
    steps: ['Pan-fry cubed tofu until golden, then push it to the side.', 'Add garlic, edamame and frozen veg; cook 3 min.', 'Add the rice and soy sauce and stir-fry until hot.'] },

  // ----- More snacks
  { id: 'edamame', name: 'Salted edamame', meal: 'snack', style: ['asian'], min: 5, protein: 17, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['edamame', '1 cup']], staples: ['salt'], steps: ['Boil or microwave the edamame for 4 min.', 'Sprinkle with salt.', 'Pop the beans out of the pods as you eat.'] },
  { id: 'yogurt-honey', name: 'Greek yogurt with honey & cinnamon', meal: 'snack', min: 2, protein: 17, fit: ['fat_loss', 'muscle', 'strength', 'health'],
    ing: [['yogurt', '¾ cup']], staples: ['honey', 'cinnamon (optional)'], steps: ['Spoon the yogurt into a bowl.', 'Drizzle with a little honey.', 'Add a pinch of cinnamon.'] },
  { id: 'roasted-chickpeas', name: 'Crispy roasted chickpeas', meal: 'snack', style: ['mediterranean', 'indian'], min: 25, protein: 8, fit: ['fat_loss', 'health'],
    ing: [['chickpeas', '½ can']], staples: ['olive oil', 'paprika or curry powder', 'salt'], steps: ['Rinse and dry the chickpeas well.', 'Toss with oil, salt and spice.', 'Bake at 200°C / 400°F for 20 to 25 min until crunchy.'] },
  { id: 'berry-smoothie', name: 'Berry banana protein smoothie', meal: 'snack', min: 5, protein: 20, fit: ['muscle', 'strength', 'health'],
    ing: [['milk', '1 cup'], ['banana', '1'], ['berries', '½ cup'], ['yogurt', '½ cup']], staples: [], steps: ['Put everything in a blender.', 'Blend until smooth.', 'Add ice if you like it cold.'] },
];
// Food style of the older recipes. Breakfasts and snacks without a style fit everyone.
const STYLE = {
  'chicken-rice-bowl': ['asian', 'american'], 'tuna-wrap': ['american'], 'chickpea-salad': ['mediterranean'], 'bean-quesadilla': ['mexican'],
  'egg-fried-rice': ['asian'], 'salmon-sheet-pan': ['american'], 'turkey-pasta': ['mediterranean', 'american'], 'tofu-stir-fry': ['asian'],
  'chicken-tray-bake': ['american'], 'lentil-soup': ['mediterranean', 'indian'], 'shrimp-tacos': ['mexican'],
};
for (const r of RECIPES) r.style ??= STYLE[r.id] ?? [];
// Rough calories per serving (standard nutrition-label values, rounded to 10). Estimates, not exact.
const KCAL = {
  'yogurt-bowl': 230, 'egg-scramble': 340, 'overnight-oats': 390, 'pb-toast': 360, 'avocado-egg-toast': 350,
  'chicken-rice-bowl': 530, 'tuna-wrap': 290, 'chickpea-salad': 480, 'bean-quesadilla': 570, 'egg-fried-rice': 600,
  'salmon-sheet-pan': 520, 'turkey-pasta': 590, 'tofu-stir-fry': 560, 'chicken-tray-bake': 620, 'lentil-soup': 440,
  'shrimp-tacos': 510, 'apple-pb': 190, 'boiled-eggs': 150, 'cottage-berries': 130, 'hummus-veg': 120,
  'breakfast-burrito': 450, shakshuka: 360, 'masala-omelette': 290, 'tamago-rice': 380, 'tofu-scramble': 310,
  'banana-pancakes': 380, 'cottage-toast': 300,
  'tomato-egg-rice': 500, 'sesame-noodles': 560, 'beef-rice-bowl': 600, 'burrito-bowl': 620, 'greek-pita': 480,
  'quinoa-bowl': 510, 'chana-masala': 590, 'chicken-avocado-sandwich': 490, 'tofu-noodle-soup': 400,
  'mapo-tofu': 560, 'teriyaki-salmon': 610, 'beef-broccoli': 560, 'chicken-fajitas': 560, 'turkey-chili': 480,
  'lemon-salmon-quinoa': 560, 'chicken-curry': 600, 'spinach-dal': 500, 'shrimp-zucchini-pasta': 500, 'burger-bowl': 580,
  'pb-oatmeal': 400, 'bean-rice-bowl': 540, 'sweet-potato-tacos': 560,
  'tofu-breakfast-burrito': 390, 'oat-smoothie-bowl': 380, 'peanut-tofu-noodles': 560, 'hummus-wrap': 420, 'lentil-bolognese': 520, 'edamame-fried-rice': 540,
  edamame: 190, 'yogurt-honey': 160, 'roasted-chickpeas': 170, 'berry-smoothie': 300,
};
for (const r of RECIPES) r.kcal = KCAL[r.id];
const BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
export const labelOf = (k) => INGREDIENTS[k]?.label ?? k;
// "1 banana", "½ tomato" (not "1 bananas"): singular when the amount is one or less.
const ingName = (k, amt) => (/^(1|½|⅓|¼|¾)$/.test(String(amt).trim()) && INGREDIENTS[k]?.one) || INGREDIENTS[k].label;

// Does free text (an AI-written recipe) use a food they avoid? Checks diet, named foods and their own words.
const DIET_WORDS = {
  meat: /\b(chicken|beef|pork|turkey|bacon|ham|lamb|sausages?|steak|mince|meatballs?|prosciutto|chorizo)\b/,
  fish: /\b(fish|salmon|tuna|shrimp|prawns?|cod|crab|lobster|anchov(y|ies)|sardines?|tilapia|seafood)\b/,
  egg: /\beggs?\b|omelet|frittata|mayo/,
  dairy: /\b(milk|cheese|yogh?urt|butter|cream|paneer|ghee|feta|parmesan|mozzarella)\b/,
};
export function violatesAvoid(text, avoid = {}) {
  const t = String(text).toLowerCase();
  const skips = avoid.diet ? DIET_SKIPS[avoid.diet] : [];
  for (const d of skips) {
    let hit = DIET_WORDS[d].test(t);
    if (hit && d === 'dairy') hit = DIET_WORDS.dairy.test(t.replace(/\b(plant|oat|soy|almond|coconut|peanut|nut|vegan) (milk|butter|cream|yogh?urt|cheese)\b/g, ''));
    if (hit && d === 'meat') hit = DIET_WORDS.meat.test(t.replace(/\b(vegan|plant|veggie|meatless|beyond|impossible) (chicken|beef|sausages?|burger|meatballs?|mince)\b/g, ''));
    if (hit) return true;
  }
  for (const k of avoid.items ?? []) if (INGREDIENTS[k]?.re.test(t)) return true;
  return (avoid.other ?? []).some((w) => t.includes(w.replace(/e?s$/, '')));
}
export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];

// ---------- Food styles people like
export const STYLES = {
  asian: 'Chinese / Asian', mexican: 'Mexican', mediterranean: 'Mediterranean / Italian', indian: 'Indian', american: 'American / simple',
};
const STYLE_ORDER = ['asian', 'mexican', 'mediterranean', 'indian', 'american'];
export function parseStyles(t) {
  const out = new Set();
  if (/^\s*6\s*$|\b(anything|everything|all of (them|it)|no preference|any)\b|都行|都可以|随便|什么都|无所谓|都喜欢/.test(t)) return [];
  for (const d of t.match(/\b[1-5]\b/g) ?? []) out.add(STYLE_ORDER[Number(d) - 1]);
  if (/chinese|asian|japanese|korean|thai|vietnam|taiwan|cantonese|sichuan|szechuan|hong kong|filipino|malaysian|indonesian|singapore|sushi|ramen|noodle|stir.?fry|dim sum|中(?!东)|亚洲|日式|日本|韩|泰|越南|粤|川|面/.test(t)) out.add('asian');
  if (/mexican|latin|tex.?mex|tacos?|burrito|salvador|peruvian|colombian|caribbean|cuban|puerto ric|墨西哥|拉丁/.test(t)) out.add('mexican');
  if (/mediterranean|greek|italian|middle eastern|lebanese|turkish|persian|israeli|moroccan|spanish|pasta|falafel|地中海|意大利|意式|希腊|中东/.test(t)) out.add('mediterranean');
  if (/indian|curry|south asian|pakistani|bangladeshi|sri lank|nepal|印度|咖喱/.test(t)) out.add('indian');
  if (/american|simple|classic|western|basic|comfort|southern|bbq|barbecue|burgers?|sandwich|美式|简单|西餐|汉堡/.test(t)) out.add('american');
  return out.size ? [...out] : null;
}

// A style we have no recipes for ("French", "Ethiopian"): keep their words, so we can be honest about it.
export function parseOtherStyle(t) {
  const w = String(t).toLowerCase().replace(/^(7|other)\b[\s:,.-]*/, '').replace(/\b(i (like|love|prefer|want)|food|dishes|meals|cuisine|please|and|more|only)\b/g, ' ').replace(/[^a-z㐀-鿿 ' -]/g, ' ').replace(/\s+/g, ' ').trim();
  return w && w.length <= 30 && w.split(' ').length <= 4 ? w : null;
}
export const describeStyles = (styles) => (styles?.length ? styles.map((s) => STYLES[s]).join(', ') : 'everything');

// Same order every time for a given meal, but mixed up so styles alternate.
function shuffled(list, salt) {
  const a = [...list];
  let x = salt * 9301 + 49297;
  for (let i = a.length - 1; i > 0; i -= 1) {
    x = (x * 9301 + 49297) % 233280;
    const j = Math.floor((x / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const MEAL_ICON = { breakfast: '🌅', lunch: '🥗', dinner: '🍲', snack: '🍎' };

export const GOAL_FOOD_TIP = {
  fat_loss: 'Built to keep you full: protein and veggies at every meal. No starving: eat when you are hungry.',
  muscle: 'Protein at every meal helps your muscles grow. Try to eat within a couple of hours after training.',
  strength: 'Protein plus carbs to fuel your training. Do not skip meals on heavy days.',
  health: 'Balanced meals with lots of color. Simple food, eaten regularly, is the goal.',
};

// ---------- Diet: vegetarian / vegan / pescatarian, and "no X" / "allergic to X"
const DIET_SKIPS = { vegetarian: ['meat', 'fish'], pescatarian: ['meat'], vegan: ['meat', 'fish', 'egg', 'dairy'] };
const recipeText = (r) => `${r.name} ${r.staples.join(' ')}`.toLowerCase();
const recipeOk = (r, avoid = {}) => r.ing.every(([k]) => {
  const d = INGREDIENTS[k].diet;
  if (avoid.diet && d && DIET_SKIPS[avoid.diet].includes(d)) return false;
  if (avoid.diet === 'vegan' && k === 'milk') return true; // any milk: use plant milk
  return !(avoid.items ?? []).includes(k);
}) && !(avoid.other ?? []).some((w) => recipeText(r).includes(w.replace(/e?s$/, '')));

// Common foods people avoid that are not in the recipe list. Spelling slips are fine ("cillantro").
const EXTRA_FOODS = [
  [/cil+ant+ro|coriander/, 'cilantro'], [/mushro+ms?/, 'mushrooms'], [/olives?/, 'olives'], [/\bpork\b|bacon|ham\b/, 'pork'],
  [/\bbeef\b|steak/, 'beef'], [/\blamb\b/, 'lamb'], [/sesame/, 'sesame'], [/\bsoy\b/, 'soy'], [/coconut/, 'coconut'],
  [/celery/, 'celery'], [/eggplant|aubergine/, 'eggplant'], [/mayo/, 'mayo'], [/spicy|chil+i/, 'chili'],
  [/pickles?/, 'pickles'], [/\bcorn\b/, 'corn'], [/ginger/, 'ginger'], [/honey/, 'honey'], [/raisins?/, 'raisins'],
];
// Words after "no" that are not food ("no problem", "no equipment", "no thanks").
const NOT_FOOD = /^(problem|problems|thanks?|thank you|thx|worries|equipment|time|gym|weights?|dumbbells?|bands?|way|idea|ones?|more|rest|need|it|that|this|longer|mins?|minutes?|days?|pain|energy|stress|sleep|sugar crash|clue|i|you|me|thing|things|worry)$/;

export function parseDiet(t) {
  t = t.replace(/\b(?:i'?m |i am |im |i eat |i only eat |i keep )?halal\b/g, 'no pork, no alcohol').replace(/\b(?:i'?m |i am |im |i eat |i keep )?kosher\b/g, 'no pork, no shellfish')
    .replace(/\b(?:i'?m |i am )?lactose[- ]intolerant\b|\bdairy[- ]free\b|乳糖不耐受?/g, 'no dairy')
    .replace(/\b(?:i'?m |i am |im )?(?:gluten[- ]free|celiac|coeliac)\b|麸质过敏|不吃麸质/g, 'no gluten')
    .replace(/\b(?:i'?m |i am |im )?(nut|egg|soy)[- ]free\b/g, 'no $1');
  const diet = /\bvegan\b/.test(t) ? 'vegan' : /pescatarian|pescetarian/.test(t) || (/vegetarian|no meat|don'?t eat meat/.test(t) && /\b(?:but|except|still|also) (?:i )?(?:eat |do eat )?(?:fish|seafood|salmon)|\beat fish\b/.test(t)) ? 'pescatarian' : /vegetarian|veggie diet|no meat|don'?t eat meat/.test(t) ? 'vegetarian' : null;
  const items = [];
  const other = [];
  const m = t.match(/(?:\bno\b|\bwithout\b|allergic to|allergy to|allergies:?|intolerant to|can'?t eat|cannot eat|don'?t eat|avoid|don'?t like|do not like|hate|dislike)\s+(.+)/) ??
    t.match(/([a-z ]+?)\s+(?:allergy|allergies|intolerance|free)\b/);
  // "I hate X" / "I don't like X" also matches non-food ("I hate burpees"), so only known foods count there.
  const loose = m && /(don'?t like|do not like|hate|dislike)\s+$/.test(t.slice(0, t.indexOf(m[1])));
  if (m) {
    for (let phrase of m[1].split(/,|;|\/|\band\b|\bor\b|\bno\b|\balso\b|\bplus\b|\bplease\b|\bthanks?\b/)) {
      phrase = phrase.replace(/[^a-z' -]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(any|eating|eat|like|the|i|i'?m|to|allergic to)\s+/, '');
      if (!phrase || phrase.length > 25 || NOT_FOOD.test(phrase) || /^(?:meat|vegetarian|vegan|pescatarian|veggie|plant[- ]based)$/.test(phrase)) continue;
      const expanded = phrase.replace(/\b(fish|seafood)\b/g, 'salmon tuna shrimp').replace(/\b(dairy|lactose)\b/g, 'yogurt cottage cheese cheese milk').replace(/\bgluten\b/g, 'bread pasta tortilla oats');
      let hit = false;
      for (const [k, v] of Object.entries(INGREDIENTS)) if (v.re.test(expanded)) { if (!items.includes(k)) items.push(k); hit = true; }
      const extra = EXTRA_FOODS.find(([re]) => re.test(phrase));
      if (extra) { if (!other.includes(extra[1])) other.push(extra[1]); hit = true; }
      if (!hit && !loose && /^[a-z][a-z' -]{1,24}$/.test(phrase)) other.push(phrase); // "no okra": trust them
    }
  }
  return diet || items.length || other.length ? { diet, items, other } : null;
}

export function describeAvoid(avoid) {
  const parts = [];
  if (avoid?.diet) parts.push(avoid.diet);
  const names = [...(avoid?.items ?? []).map((k) => INGREDIENTS[k].avoidLabel ?? INGREDIENTS[k].label), ...(avoid?.other ?? [])];
  if (names.length) parts.push('no ' + names.join(', no '));
  return parts.join(', ');
}

// Avoided foods that no recipe uses anyway, so we can reassure the user.
export function unusedAvoids(other = []) {
  return other.filter((w) => !RECIPES.some((r) => recipeText(r).includes(w.replace(/e?s$/, ''))));
}

// ---------- What did they say they have?
export function parsePantry(t) {
  const found = [];
  for (const [k, v] of Object.entries(INGREDIENTS)) if (v.re.test(t)) found.push(k);
  // "sweet potato" should not also count as "potato"; "cottage cheese" not as "cheese"
  return found;
}

// ---------- 1. Cook from what you have
// Vegetables in a recipe can be swapped for another vegetable you have (spinach instead of broccoli).
const SWAPPABLE_VEG = ['broccoli', 'spinach', 'frozen_veg', 'pepper', 'carrots'];
function swapsFor(r, set) {
  const swaps = {};
  const spare = SWAPPABLE_VEG.filter((v) => set.has(v) && !r.ing.some(([k]) => k === v));
  for (const [k] of r.ing) if (!set.has(k) && SWAPPABLE_VEG.includes(k) && spare.length) swaps[k] = spare.shift();
  return swaps;
}

const STEP_WORD = { broccoli: 'broccoli', spinach: 'spinach', frozen_veg: 'frozen veg', pepper: 'pepper', carrots: 'carrot' };
function swapWords(text, swaps) {
  let out = text;
  for (const [from, to] of Object.entries(swaps)) out = out.replace(new RegExp(`\\b${STEP_WORD[from]}s?\\b`, 'g'), STEP_WORD[to]);
  return out;
}

// lacking: things they said they don't have; recipes that need them (with no swap) are left out.
export function recipesFromPantry(have, { goal = null, avoid = {}, lacking = [] } = {}) {
  const set = new Set(have);
  const lack = new Set(lacking);
  return RECIPES.filter((r) => r.meal !== 'snack' && recipeOk(r, avoid))
    .map((r) => {
      const keys = r.ing.map(([k]) => k);
      const swaps = swapsFor(r, set);
      if (r.ing.some(([k]) => lack.has(k) && !swaps[k])) return null;
      const used = keys.filter((k) => set.has(k) || swaps[k]).length;
      return { r, used, missing: keys.length - used, fit: goal && r.fit.includes(goal) ? 1 : 0 };
    })
    .filter((x) => x && x.used > 0)
    .sort((a, b) => b.used - a.used || a.missing - b.missing || b.fit - a.fit || b.r.protein - a.r.protein)
    .map((x) => ({ recipe: x.r, used: x.used, missing: x.missing }));
}

export function formatRecipe(r, have = [], { hide = false } = {}) {
  const set = new Set(have);
  const swaps = have.length ? swapsFor(r, set) : {};
  const label = (k) => INGREDIENTS[swaps[k] ?? k].label;
  const yes = r.ing.filter(([k]) => set.has(k) || swaps[k]).map(([k]) => label(k));
  const need = r.ing.filter(([k]) => !set.has(k) && !swaps[k]).map(([k]) => label(k));
  return [
    `🍳 ${r.name}${Object.keys(swaps).length ? ` (with your ${Object.values(swaps).map((k) => INGREDIENTS[k].label).join(' and ')})` : ''}`,
    `⏱ ${r.min} min${hide ? '' : ` · about ${r.kcal} calories · ${r.protein} g protein`} · 1 serving`,
    ...(have.length && yes.length ? [`✅ You have: ${yes.join(', ')}`] : []),
    ...(have.length && need.length ? [`🛒 You'd also need: ${need.join(', ')}`] : []),
    'Ingredients:',
    ...r.ing.map(([k, amt]) => `• ${amt} ${ingName(swaps[k] ?? k, amt)}${swaps[k] ? ` (instead of ${INGREDIENTS[k].label})` : ''}`),
    ...(r.staples.length ? [`• plus: ${r.staples.join(', ')}`] : []),
    'Steps:',
    ...r.steps.map((s, i) => `${i + 1}. ${swapWords(s, swaps)}`),
  ].join('\n');
}

// ---------- 2. A day of meals matched to the goal
export function mealPlan(opts = {}) {
  return pickMeals(opts, 0);
}

// A second choice for each meal, from the same menu pool, far from today's pick (and from tomorrow's).
export function mealAlternatives(opts = {}) {
  return pickMeals(opts, 'alt');
}

// OTHER: fresh ideas for today. Never today's dish, its second choice or tomorrow's dish (when the pool allows).
export function mealReroll(opts = {}, n = 1) {
  return pickMeals(opts, 'reroll', n);
}

function pickMeals({ goal = null, seed = 0, avoid = {}, styles = [] } = {}, which, n = 1) {
  const plan = {};
  for (const [mi, meal] of MEALS.entries()) {
    const pool = RECIPES.filter((r) => r.meal === meal && recipeOk(r, avoid));
    // Muscle and strength goals: favor higher-protein options.
    const minProtein = goal === 'muscle' || goal === 'strength' ? (meal === 'snack' ? 10 : 20) : 0;
    const good = pool.filter((r) => (!goal || r.fit.includes(goal)) && r.protein >= minProtein);
    let list = good.length >= 3 ? good : pool;
    // Favorite styles first; recipes without a style (most breakfasts and snacks) suit everyone.
    if (styles?.length) {
      const liked = list.filter((r) => r.style.some((s) => styles.includes(s)) || (!r.style.length && meal !== 'lunch' && meal !== 'dinner'));
      // Mostly favorites, plus a few others so the week doesn't loop every few days.
      const others = shuffled(list.filter((r) => !liked.includes(r)), mi + 7);
      list = liked.length >= 7 ? liked : [...liked, ...others.slice(0, Math.max(2, Math.ceil(liked.length / 2)))];
    }
    // A new recipe each day: walk through the list, so nothing repeats until the list runs out.
    if (!list.length) continue;
    const i = (((seed + mi * 3) % list.length) + list.length) % list.length;
    const altStep = Math.max(2, Math.floor(list.length / 2)) % list.length;
    let step = which === 'alt' ? altStep : 0;
    if (which === 'alt' && !step) continue; // only one recipe fits: no second choice
    if (which === 'reroll') {
      // Skip every dish already in this week's menu: days 0-6 sit at steps 0-6, their second choices at altStep + 0-6.
      const taken = new Set(Array.from({ length: 7 }, (_, d) => [d % list.length, (d + altStep) % list.length]).flat());
      const free = Array.from({ length: list.length }, (_, k) => k).filter((k) => !taken.has(k));
      const fallback = Array.from({ length: list.length }, (_, k) => k).filter((k) => k !== 0 && k !== 1 && k !== altStep);
      const pool = free.length ? free : fallback.length ? fallback : Array.from({ length: list.length - 1 }, (_, k) => k + 1);
      if (!pool.length) continue;
      step = pool[(n - 1) % pool.length];
    }
    plan[meal] = shuffled(list, mi + 1)[(i + step) % list.length].id;
  }
  return plan;
}

export function formatMealPlan(plan, goal, targets = null, { hide = false, link = null, day = 'Today', alts = null } = {}) {
  const lines = [`🍽️ ${day}'s meals${goal ? ` · 🎯 ${{ fat_loss: 'Lose fat', muscle: 'Build muscle', strength: 'Get stronger', health: 'Feel healthier' }[goal]}` : ''}`];
  lines.push(GOAL_FOOD_TIP[goal] ?? GOAL_FOOD_TIP.health, '');
  for (const meal of MEALS) {
    const r = BY_ID[plan[meal]];
    if (r) lines.push(`${MEAL_ICON[meal]} ${meal[0].toUpperCase() + meal.slice(1)}: ${r.name} (${hide ? `${r.min} min` : `~${r.kcal} cal, ${r.protein} g protein`})`);
    const a = alts && alts[meal] !== plan[meal] ? BY_ID[alts[meal]] : null;
    if (r && a) lines.push(`   or: ${a.name} (${hide ? `${a.min} min` : `~${a.kcal} cal`})`);
  }
  if (!hide) {
    const sum = (k) => Object.values(plan).reduce((n, id) => n + (BY_ID[id]?.[k] ?? 0), 0);
    const kcal = sum('kcal'), protein = sum('protein');
    lines.push('', `📊 Total: about ${kcal.toLocaleString('en-US')} calories · ${protein} g protein`);
    if (targets) {
      lines.push(`🎯 Your target: about ${targets.kcal.toLocaleString('en-US')} calories${targets.protein ? ` · ${targets.protein} g protein` : ''}`);
      const gap = targets.kcal - kcal;
      lines.push(
        gap > 250 ? `You have about ${gap.toLocaleString('en-US')} calories left: add a snack or bigger portions so you don't run low on energy.` :
        gap < -150 ? 'A bit over your target: use smaller portions of rice, pasta or bread.' :
        'Right on target ✅',
      );
      if (targets.protein && protein < targets.protein - 10) lines.push(`Protein is ${targets.protein - protein} g short: add eggs, Greek yogurt or a bigger serving of protein.`);
    }
    lines.push('(Calories are estimates.)');
  }
  lines.push('', link ? `👉 Every recipe, step by step, and your grocery list: ${link}` : 'Reply BREAKFAST, LUNCH, DINNER or SNACK for the recipe, GROCERY for a shopping list, or OTHER for new ideas.');
  if (link) lines.push('Text OTHER for new ideas.');
  return lines.join('\n');
}

export function recipeById(id) {
  return BY_ID[id] ?? null;
}

// ---------- Amounts: "½ cup" + "½ cup" -> "1 cup", "2 slices" + "1 slice" -> "3 slices"
const FRACTIONS = { '¼': 0.25, '½': 0.5, '¾': 0.75 };
function parseAmount(text) {
  const m = String(text).match(/^(\d+)?([¼½¾])?\s*(.*)$/);
  if (!m || (!m[1] && !m[2])) return null;
  const n = Number(m[1] ?? 0) + (FRACTIONS[m[2]] ?? 0);
  const unit = m[3].trim().replace(/^(big|small|large) (handful)/, '$2').replace(/\b(cups|slices|cloves|cans|fillets|handfuls|tbsps)\b/, (w) => w.slice(0, -1));
  return { n, unit };
}
function showNumber(n) {
  const whole = Math.floor(n);
  const frac = Object.entries(FRACTIONS).find(([, v]) => Math.abs(n - whole - v) < 0.01)?.[0];
  if (frac) return whole ? `${whole}${frac}` : frac;
  return String(Math.round(n * 10) / 10);
}
const PLURAL = /^(cup|slice|clove|can|fillet|handful)\b/;
export function addAmounts(list) {
  let byUnit = new Map();
  const odd = [];
  for (const a of list) {
    const p = parseAmount(a);
    if (!p) { odd.push(a); continue; }
    byUnit.set(p.unit, (byUnit.get(p.unit) ?? 0) + p.n);
  }
  // 4 tbsp = ¼ cup: "2 cups + 2 tbsp" stays, but "8 tbsp" becomes "½ cup".
  const tbsp = byUnit.get('tbsp') ?? 0;
  if (tbsp >= 4) {
    const quarters = Math.floor(tbsp / 4);
    byUnit.set('cup', (byUnit.get('cup') ?? 0) + quarters * 0.25);
    if (tbsp % 4) byUnit.set('tbsp', tbsp % 4); else byUnit.delete('tbsp');
    const cup = byUnit.get('cup'); byUnit.delete('cup');
    byUnit = new Map([['cup', cup], ...byUnit]);
  }
  const parts = [...byUnit].map(([unit, n]) => {
    const u = n > 1 && PLURAL.test(unit) ? unit.replace(PLURAL, '$1s') : unit;
    return `${showNumber(n)}${u ? ' ' + u : ''}`;
  });
  return [...parts, ...odd].join(' + ');
}

// ---------- 3. Grocery list for a meal plan, grouped by store section
// Plans for several days: two meal sets (A and B) take turns, so the list stays short
// and nothing goes to waste. Day 1 is today's plan.
// One plan per day, each day different. Day 1 is today's plan.
export function plansForDays({ today, goal = null, seed = 0, avoid = {}, styles = [], days = 3 }) {
  return Array.from({ length: days }, (_, i) => (i === 0 ? today : mealPlan({ goal, seed: seed + i, avoid, styles })));
}

// Structured grocery list (for the web page and the text version).
export function groceryData(plans, have = [], { zh = false } = {}) {
  const list = Array.isArray(plans) ? plans : [plans];
  const skip = new Set(have);
  const items = new Map();
  const staples = new Set();
  for (const plan of list) {
    for (const id of Object.values(plan)) {
      const r = BY_ID[id];
      if (!r) continue;
      for (const [k, amt] of r.ing) {
        if (skip.has(k)) continue;
        const e = items.get(k) ?? { amounts: [] };
        e.amounts.push(amt);
        items.set(k, e);
      }
      r.staples.forEach((x) => staples.add(x.replace(/ \(optional\)/, '')));
    }
  }
  if (staples.has('salt and pepper')) staples.delete('salt');
  if (staples.has('olive oil')) staples.delete('oil');
  // Which days eat which meal set, e.g. "Days 1, 3" and "Day 2".
  const sets = new Map();
  list.forEach((plan, i) => {
    const key = JSON.stringify(plan);
    sets.set(key, [...(sets.get(key) ?? []), i + 1]);
  });
  const nameOf = (id) => (zh ? RECIPES_ZH[id]?.name : null) ?? BY_ID[id]?.name;
  const schedule = [...sets].map(([key, d]) => ({
    label: zh ? `第${d.join('、')}天` : `${d.length > 1 ? 'Days' : 'Day'} ${d.join(', ')}`,
    meals: MEALS.map((m) => JSON.parse(key)[m]).filter((id) => BY_ID[id]).map(nameOf),
  }));
  const sections = SECTIONS.map((name) => ({
    name: zh ? SECTIONS_ZH[name] ?? name : name,
    items: [...items].filter(([k]) => INGREDIENTS[k].section === name).map(([k, e]) => ({
      key: k, label: (zh ? INGREDIENTS_ZH[k] : null) ?? INGREDIENTS[k].label, amount: zh ? amountZh(addAmounts(e.amounts)) : addAmounts(e.amounts),
    })),
  })).filter((x) => x.items.length);
  const days = list.length;
  const tip = zh
    ? (days >= 5 ? '买一整周的话，浆果和蔬菜买冷冻的，就不会放坏。' : days > 1 ? '晚饭做双份，剩下的带去当午饭。' : '多买一点蛋白质和蔬菜，明天可以再做一次。')
    : days >= 5 ? 'For a whole week, buy frozen berries and veggies so nothing goes bad.'
    : days > 1 ? 'Cook a double batch at dinner and take the rest for lunch.' : 'Buy a little extra protein and veggies and you can repeat meals tomorrow.';
  const staplesOut = [...staples].map((x) => (zh ? STAPLES_ZH[x] ?? x : x));
  return { days, schedule, sections, staples: staplesOut, tip, count: sections.reduce((n, x) => n + x.items.length, 0) };
}

export function groceryList(plans, have = [], { days = Array.isArray(plans) ? plans.length : 1 } = {}) {
  const g = groceryData(plans, have);
  const lines = [days === 1 ? "🛒 Grocery list for today's meals" : `🛒 Grocery list for ${days} days`];
  if (days > 1) g.schedule.forEach((x) => lines.push(`${x.label}: ${x.meals.join(' · ')}`));
  for (const section of g.sections) {
    lines.push('', section.name.toUpperCase());
    section.items.forEach((i) => lines.push(`☐ ${i.label}: ${i.amount}`));
  }
  if (g.staples.length) lines.push('', `Also check you have: ${g.staples.join(', ')}.`);
  lines.push('', 'Tip: ' + g.tip);
  lines.push(days === 1 ? 'Want more days? Text GROCERY 3 or GROCERY WEEK.' : 'Text GROCERY TODAY for just today, or GROCERY WEEK for 7 days.');
  return lines.join('\n');
}

// One recipe as data, for the web page.
export function recipeDetail(id, { hide = false, zh = false } = {}) {
  const r = BY_ID[id];
  if (!r) return null;
  const cn = zh ? RECIPES_ZH[r.id] : null;
  return {
    id: r.id, meal: r.meal, icon: MEAL_ICON[r.meal], name: cn?.name ?? r.name, min: r.min,
    kcal: hide ? null : r.kcal, protein: hide ? null : r.protein,
    ingredients: r.ing.map(([k, amt]) => (cn ? `${INGREDIENTS_ZH[k] ?? INGREDIENTS[k].label} ${amountZh(amt)}` : `${amt} ${ingName(k, amt)}`)),
    staples: cn ? r.staples.map((x) => STAPLES_ZH[x] ?? x) : r.staples,
    steps: cn?.steps ?? r.steps,
  };
}

export const RECIPE_LIST = RECIPES;
export const INGREDIENT_LIST = INGREDIENTS;

// "a high protein vegetarian dinner": a few built-in recipes that fit, for a question (nothing is saved).
export function suggestRecipes({ text, avoid = {} }) {
  const t = String(text ?? '').toLowerCase();
  const meal = (t.match(/\b(breakfast|lunch|dinner|snack)\b/) ?? [])[1] ?? (/supper/.test(t) ? 'dinner' : null);
  const diet = /\bvegan\b/.test(t) ? 'vegan' : /vegetarian|veggie|meatless|plant[- ]based/.test(t) ? 'vegetarian' : /pescatarian|pescetarian/.test(t) ? 'pescatarian' : avoid.diet ?? null;
  const asked = /\b(?:no|without)\b/.test(t) ? parseDiet(t) ?? {} : {};
  const rules = { ...avoid, diet, items: [...(avoid.items ?? []), ...(asked.items ?? [])], other: [...(avoid.other ?? []), ...(asked.other ?? [])] };
  const high = /protein/.test(t);
  const cap = Number(t.match(/\b(?:under|below|less than|max|at most)\s*(\d{3,4})\s*(?:k?cals?|calories)?/)?.[1]) || null;
  let list = RECIPES.filter((r) => (!meal || r.meal === meal) && recipeOk(r, rules) && (!cap || r.kcal <= cap));
  if (high) list = list.filter((r) => r.protein >= (r.meal === 'snack' ? 10 : 20));
  list = list.sort((a, b) => (high ? b.protein - a.protein : 0)).slice(0, 3);
  if (!list.length) return null;
  const what = [high ? 'high-protein' : '', diet ?? '', meal ?? 'meal'].filter(Boolean).join(' ');
  return `${list.length} ${what} ideas${cap ? ` under ${cap} cal` : ''} 🍽️\n${list.map((r, i) => `${i + 1}. ${r.name} (~${r.kcal} cal, ${r.protein} g protein, ${r.min} min)`).join('\n')}\nText MEALS for a full day, or tell me what you have, like "I have tofu and rice".`;
}
