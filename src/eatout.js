// Eating out: rough calories and protein for common restaurant and cafe items.
// Typical US restaurant portions, rounded. These are estimates, and replies say so.
// Order matters: more specific dishes come first ("burrito bowl" before "burrito").

const FOODS = [
  // Mexican
  ['burrito bowl', /burrito bowl|chipotle bowl/, 700, 40],
  ['chicken burrito', /burritos?/, 1000, 45],
  ['quesadilla', /quesadillas?/, 800, 35],
  ['nachos', /nachos/, 1000, 30],
  ['taco', /tacos?/, 200, 10],
  // Burgers, sandwiches, fried
  ['cheeseburger', /cheese ?burgers?/, 800, 38],
  ['burger', /burgers?|hamburgers?/, 750, 35],
  ['chicken sandwich', /chicken sandwich|chick-?fil-?a/, 650, 35],
  ['chicken nuggets (10)', /nuggets?/, 450, 23],
  ['chicken wings (6)', /wings?/, 500, 40],
  ['fried chicken (2 pieces)', /fried chicken|kfc/, 600, 40],
  ['fries', /fries|french fries/, 380, 4],
  ['footlong sub', /footlong|\bsubs?\b|subway/, 900, 45],
  ['sandwich', /sandwich(es)?|panini/, 550, 25],
  ['wrap', /\bwraps?\b/, 550, 28],
  ['hot dog', /hot ?dogs?/, 300, 11],
  // Pizza, pasta
  ['slice of pizza', /pizza/, 300, 12],
  ['mac and cheese', /mac (and|&|n) cheese/, 700, 25],
  ['pasta', /pasta|spaghetti|lasagna|fettuccine|alfredo|carbonara/, 900, 30],
  // Asian
  ['poke bowl', /poke/, 650, 35],
  ['sushi roll', /(?:sushi,? ?)?(?:\d+ )?(?:sushi )?rolls?\b|sushi|maki/, 300, 12],
  ['ramen', /ramen/, 750, 30],
  ['pho', /\bpho\b/, 500, 30],
  ['pad thai', /pad thai/, 900, 30],
  ['fried rice', /fried rice/, 700, 18],
  ['orange chicken plate', /orange chicken|panda express|general tso/, 900, 30],
  ['curry with rice', /curry|tikka masala/, 750, 30],
  ['dumplings (6)', /dumplings?|gyoza|potstickers?|bao/, 400, 15],
  ['teriyaki chicken bowl', /teriyaki/, 650, 40],
  // Salads, bowls, healthy
  ['chicken caesar salad', /chicken caesar( salad)?/, 700, 40],
  ['caesar salad', /caesar( salad)?/, 550, 15],
  ['grain bowl', /grain bowl|sweetgreen|cava|rice bowl/, 650, 25],
  ['salad', /salads?/, 350, 10],
  // Home cooking and leftovers (a normal bowl or plate)
  ['beef stew', /beef stew|\bstew\b/, 450, 32],
  ['soup', /\bsoups?\b/, 300, 12],
  ['chili', /\bchil+i\b(?! (flakes|powder|sauce|oil))/, 400, 28],
  ['rice (1 cup)', /\brice\b/, 200, 4],
  ['acai bowl', /a[cç]a[ií]/, 550, 8],
  ['grilled chicken', /grilled chicken/, 350, 45],
  ['steak', /steak/, 700, 60],
  ['salmon', /salmon/, 450, 40],
  // Breakfast and cafe
  ['eggs benedict', /benedict/, 750, 30],
  ['omelette', /omelet+e?/, 450, 30],
  ['pancakes', /pancakes?|waffles?|french toast/, 600, 12],
  ['avocado toast', /avocado toast/, 400, 12],
  ['bagel with cream cheese', /bagels?/, 450, 14],
  ['breakfast sandwich', /breakfast sandwich|egg mcmuffin|mcmuffin/, 400, 18],
  ['croissant', /croissants?/, 270, 5],
  ['muffin', /muffins?/, 450, 6],
  ['donut', /donuts?|doughnuts?/, 300, 4],
  ['oatmeal', /oatmeal|porridge/, 300, 10],
  // Drinks
  ['frappuccino', /frappuccino|frappe/, 400, 5],
  ['latte', /lattes?|flat white/, 190, 12],
  ['cappuccino', /cappuccinos?/, 130, 8],
  ['bubble tea', /boba|bubble tea|milk tea/, 350, 2],
  ['smoothie', /smoothies?/, 350, 8],
  ['soda', /soda|coke|sprite|pepsi/, 150, 0],
  ['beer', /beers?/, 150, 1],
  ['glass of wine', /wine/, 125, 0],
  ['cocktail', /cocktails?|margarita|mojito/, 200, 0],
  ['juice', /juice/, 120, 1],
  // Sweets and snacks
  ['ice cream', /ice cream|gelato|froyo/, 250, 4],
  ['cookie', /cookies?/, 220, 3],
  ['slice of cake', /cake|cheesecake/, 450, 5],
  ['chips', /\bchips\b|crisps/, 150, 2],
  ['protein bar', /protein bar/, 200, 20],
  ['coffee with milk', /coffee with (?:milk|oat milk|almond milk|cream|creamer)/, 60, 2],
  ['coffee', /\b(?:black )?coffee\b/, 5, 0],
  ['tea', /\b(?:green |black |herbal )?tea\b/, 2, 0],
  ['banana', /\bbananas?\b/, 105, 1],
  ['apple', /\bapples?\b/, 95, 0],
  ['orange', /\boranges?\b/, 62, 1],
  ['Greek yogurt', /\b(?:greek )?yog(?:h)?urt\b/, 150, 15],
  ['egg', /\b(?:boiled |hard[- ]boiled |fried |scrambled )?eggs?\b/, 70, 6],
  ['toast', /\btoast\b/, 80, 3],
];

const WORD_NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, couple: 2, few: 3 };

// Finds known dishes in a message like "I had 2 slices of pizza and a latte".
export function parseEatOut(text) {
  let t = ` ${String(text).toLowerCase()} `;
  const found = [];
  for (const [name, re, kcal, protein] of FOODS) {
    const m = t.match(re);
    if (!m) continue;
    // A number or "two" just before the dish: "3 tacos", "two slices of pizza"
    const before = t.slice(Math.max(0, m.index - 22), m.index);
    const q = before.match(/(\d+|a|an|one|two|three|four|five|six|couple|few)\s+(?:(?:slices?|pieces?|of|cups?|glass(?:es)?|scoops?|small|large|big)\s+)*$/);
    let qty = Math.min(q ? Number(q[1]) || WORD_NUM[q[1]] || 1 : 1, 10);
    let bigBag = false;
    // "a whole pizza", "an entire pizza": about 8 slices.
    if (/^slice of /.test(name) && /\b(?:whole|entire|full|large)\s+$/.test(before)) qty = 8;
    else if (/^slice of /.test(name) && /\b(?:half (?:a|the)|half)\s+$/.test(before)) qty = 4;
    // "an entire bag of chips": a big bag, about 4 small ones.
    else if (/^(?:chips|popcorn|candy|cookies?)$/.test(name) && /\b(?:(?:whole|entire|full|family[- ]size|big|large) (?:bag|sleeve|box|pack)|(?:a )?sleeve) of\s+$/.test(before)) { qty = 4; bigBag = true; }
    found.push({ name, kcal: kcal * qty, protein: protein * qty, qty, at: m.index, ...(bigBag ? { bigBag } : {}) });
    t = t.replace(m[0], ' '.repeat(m[0].length)); // keep positions, so items stay in the order they were said
  }
  // A plain salad next to a main dish is a side salad, not a big restaurant salad.
  const side = found.find((i) => i.name === 'salad');
  if (side && found.length > 1) Object.assign(side, { name: 'side salad', kcal: 100 * side.qty, protein: 2 * side.qty });
  const items = found.sort((a, b) => a.at - b.at).map(({ at, ...i }) => i);
  items.rest = t; // what is left once the known dishes are taken out
  return items;
}

// Words left over that may be a dish we don't know ("big mac" in "a big mac and fries").
const FILLER = new Set(('i im i\'m had have ate eat eating eaten just a an the and with for of some my me breakfast lunch dinner brunch snack snacks dessert today tonight ' +
  'last night yesterday this morning afternoon evening at from on side small large big medium regular cup cups glass glasses slice slices piece pieces ' +
  'bowl bowls plate plates also plus then too drank drink drinking was were it its cal cals calories kcal about around like half whole extra little bit ' +
  'got grabbed ordered made cooked homemade home out place restaurant usual same again later after before during workout gym really so very ' +
  'one two three four five six couple few lot lots any much more less only no not but or').split(' '));
const fillerOnly = (s) => !String(s).replace(/[^a-z' ]/g, ' ').split(/\s+/).some((w) => w.length >= 3 && !FILLER.has(w));
// A part of the message ("a big mac", split at "and", commas, "with") where no known dish was found.
// Small extras on a known dish ("coffee with milk", "yogurt with berries"): not a dish of their own.
const ADD_IN = /^(?:a little |some |a splash of |a bit of |extra )?(?:oat |almond |whole |skim |soy )?(?:milk|cream|creamer|sugar|honey|berries|blueberries|strawberries|fruit|ice|lemon|syrup|butter|jam|cinnamon|granola|nuts|seeds|salsa|hot sauce|ketchup)[.!]*$/;

export function unknownFood(text) {
  return String(text ?? '').toLowerCase().split(/,|;|&|\+|\band\b|\bwith\b|\bplus\b|\bthen\b/)
    .some((part) => !parseEatOut(part).length && !fillerOnly(part) && !ADD_IN.test(part.trim()));
}

export function describeItem(i) {
  if (i.qty > 1 && /^slice of /.test(i.name)) return `${i.qty} slices of ${i.name.slice(9)}`;
  if (i.qty === 4 && i.bigBag) return /cookie/.test(i.name) ? 'a sleeve of cookies' : `a big bag of ${i.name}`;
  return `${i.qty > 1 ? `${i.qty} × ` : ''}${i.name}`;
}
