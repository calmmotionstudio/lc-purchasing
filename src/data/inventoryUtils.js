export const CAIRO_ADDED_DATE = '26 May, 2026'

export const ITEM_IMAGES = {
  'CAT-IRG': './items/irish-coffee-glass.jpg',
  'CAT-LTG': './items/latte-glass.jpg',
  'CAT-ESP-U': './items/espresso-underline.jpg',
  'CAT-ESP-C': './items/espresso-cup.jpg',
  'CAT-CAP-C': './items/cappuccino-cup.jpg',
  'CAT-AMR-C': './items/americano-cup.jpg',
  'CAT-SUG-J': './items/jar-for-sugar.jpg',
  'CAT-MLK-J': './items/milk-jar.jpg',
  'CAT-CAP-U': './items/cappuccino-underline.jpg',
  'CAT-AMR-U': './items/americano-underline.jpg',
  'CAT-MSR': './items/measure.jpg',
  'CAT-TEAP': './items/tea-pot.jpg',
  'CAT-MICC': './items/metal-ice-cream-cup.jpg',
  'CAT-SCHW-OF': './items/schweppes-old-fashion.jpg',
  'CAT-HB-300': './items/hi-ball-300ml.jpg',
  'CAT-COKE-G': './items/coca-cola-glass.jpg',
  'CAT-SPK-G': './items/sparkling-wine-glass.jpg',
  'CAT-CKG': './items/cocktail-glass.jpg',
  'CAT-OF-G': './items/old-fashion-glass.jpg',
  'CAT-HB-400': './items/hi-ball-400ml.jpg',
  'CAT-SHK': './items/bar-shaker.jpg',
  'CAT-WNG': './items/wine-glass.jpg',
  'CAT-BEER-L': './items/beer-glass-large.jpg',
  'CAT-BEER-S': './items/beer-glass-small.jpg',
  'CAT-FLDR-C': './items/folder-car.jpg',
  'CAT-WCB': './items/wooden-cutlery-box.jpg',
  'CAT-ASHT': './items/ashtray.jpg',
  'CAT-BBP-L': './items/bb-plate-large.jpg',
  'CAT-BBP-S': './items/bb-plate-small.jpg',
  'CAT-SAN-B': './items/sanitizer-bottle-black.jpg',
  'CAT-SAN-G': './items/sanitizer-bottle-grey.jpg',
  'CAT-BCJ': './items/black-cutlery-jar.jpg',
  'CAT-FORK': './items/fork.jpg',
  'CAT-KNIFE': './items/knife.jpg',
  'CAT-HURR-G': './items/hurricane-glass.jpg',
  'CAT-DAIQ-G': './items/daiquiri-glass.jpg',
  'CAT-BLND': './items/blender.jpg',
  'CAT-DRIER': './items/drier-machine.jpg',
  'CAT-GRND': './items/coffee-grinder.jpg',
  'CAT-LATT-S': './items/latte-spoon.jpg',
  'CAT-TEA-S': './items/tea-spoon.jpg',
  'CAT-SOUP-S': './items/soup-spoon.jpg',
}

export function classifyPosterItem(name, posterCategory = '') {
  const rawName = (name || '').toLowerCase()
  const rawCat = (posterCategory || '').toLowerCase()
  const n = ` ${rawName} ${rawCat} `

  // Explicit food/drink guards before Consumables so items like "Strawberry", "Tea Bag",
  // "Rice Paper", "Shrimps with Cover", "Puvana sparcling", or "Glove (Spices)" are never misclassified
  if (/(shrimp|prawn|beef|chicken|steak|burger|patty|meat|lamb|duck|turkey|fish|salmon|calamari|tuna|crab|bacon|sausage|pepperoni|bresaola|prosciutto|veal|filet|ribeye|striploin|tenderloin|brisket|minced|kofta|shawarma)/.test(n)) {
    return { cat: 'Food', foodSub: 'Meat & Seafood' }
  }
  if (/(tomato|onion|garlic|lettuce|potato|carrot|cucumber|\bpepper\b|lemon|lime|orange|apple|banana|berry|berries|strawberry|strawbery|strawberries|blueberry|blueberries|blackberry|blackberries|mango|avocado|mushroom|spinach|arugula|rocca|basil|mint|parsley|coriander|cilantro|ginger|chili|zucchini|eggplant|cabbage|broccoli|corn|pineapple|watermelon|melon|grape|pear|peach|kiwi|celery|leek|radish|beet|herb|jalapeno|rucola|green beans|red beans|batavia|oakleaf)/.test(n) || /(vegetables|fruits|frozen fruit)/.test(rawCat)) {
    if (!/(syrup|monin|puree|juice|cordial|nectar|mojito)/.test(rawName) && !/(syrup|juice)/.test(rawCat)) {
      return { cat: 'Food', foodSub: 'Produce (Veg & Fruit)' }
    }
  }
  if (/(tea bag|jasmine tea|green tea|black tea|herbal tea|coffee|espresso|coffee beans|espresso beans|nescafe|\btea\b|matcha|chai|cocoa|hot chocolate)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Coffee & Tea' }
  }
  if (/(rice paper)/.test(rawName) || (rawCat.includes('spices') && /\bglove\b/.test(rawName))) {
    return { cat: 'Food', foodSub: 'Dry, Sauces & Bakery' }
  }

  if (/(foam|silver plate|plate 420|microwave|\bcover\b|\blid\b|\bstraw\b|\bplastic\b.*straw|napkin|towel|tissue|sponge|sponsh|soap|detergent|chlorine|sanitizer|foil|\bcling\b|\bfilm\b|\bbag\b|\bbags\b|takeaway|take away|container|glove|gloves|trash|garbage|cleaner|cleaning|bleach|disposable|toothpick|skewer|\bpaper\b|degreaser|dishwasher|polish|spolish|charcoal|candle|hygiene|supplies|broom|mop|moub|duster|squeegee|squazer|wiper|apron|hairnet|disinfectant|antiseptic|freshner|freshener|shemex|drain|filter)/.test(n)) {
    return { cat: 'Consumables', foodSub: 'Packaging & Cleaning' }
  }
  if (/(beer|wine|vodka|\bgin\b|\brum\b|whisky|whiskey|tequila|bourbon|brandy|cognac|liqueur|aperol|campari|vermouth|prosecco|champagne|stella|sakara|heineken|desperados|corona|alcohol|ouzo|arak|sake|soju|jagermeister|baileys|kahlua|amaretto|triple sec|bitters|sangria)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Alcohol' }
  }
  if (/(syrup|monin|puree|juice|cordial|nectar|grenadine|sour mix|cocktail mix|margarita mix|mojito|daiquiri)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Syrups & Juices' }
  }
  if (/(soda|cola|pepsi|sprite|fanta|schweppes|tonic|red bull|water|dasani|aquafina|kombucha|beverage|drink|soft drink|ginger ale|7up|mirinda|sparkling|sparcling)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Beverages' }
  }
  if (/(milk|cheese|mozzarella|cheddar|parmesan|feta|cream|butter|yogurt|egg|ricotta|mascarpone|brie|gouda|emmental|halloumi|labneh|ghee)/.test(n)) {
    return { cat: 'Food', foodSub: 'Dairy & Eggs' }
  }
  return { cat: 'Food', foodSub: 'Dry, Sauces & Bakery' }
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatPosterDate(dateStr) {
  if (!dateStr) return ''
  const clean = String(dateStr).trim().slice(0, 10)
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean)
  if (!m) return String(dateStr)
  const monthIdx = Number(m[2]) - 1
  if (monthIdx < 0 || monthIdx > 11) return clean
  return `${m[3]} ${MONTHS_SHORT[monthIdx]}, ${m[1]}`
}

export function getItemAddedDate(item, branchId, customRecord) {
  if (customRecord?.addedDate) return customRecord.addedDate
  if (branchId === 'cairo' && (ITEM_IMAGES[item?.id] || item?.category === 'Non-food')) {
    return CAIRO_ADDED_DATE
  }
  if (item?.addedDates?.[branchId]) return item.addedDates[branchId]
  if (item?.lastSupplyDate) return formatPosterDate(item.lastSupplyDate)
  if (item?.addedDate) return item.addedDate
  if (item?.category === 'Non-food') return '18 Nov, 2026'
  if (item?.isPoster) return 'Poster Sync'
  return '20 Nov, 2026'
}

export function getBranchCairoPhoto(itemId, branchId) {
  if (branchId !== 'cairo') return null
  return ITEM_IMAGES[itemId] || null
}

const STOCK_PHOTO_RULES = [
  // Dairy & Eggs
  [/\b(whipping|wipping|cooking)\s*cream\b/, './items/stock-pics/pic-08.jpg'],
  [/\bsour\s*cream\b/, './items/stock-pics/pic-49.jpg'],
  [/\bcoconut\s*cream\b/, './items/stock-pics/pic-68.jpg'],
  [/\b(kiri|cream\s*cheese)\b/, './items/stock-pics/pic-50.jpg'],
  [/\b(grana\s*padano|parmesan|parmigiano)\b/, './items/stock-pics/pic-43.jpg'],
  [/\b(blue\s*cheese|roquefort|danablu)\b/, './items/stock-pics/pic-46.jpg'],
  [/\b(goat\s*cheese|chevrette)\b/, './items/stock-pics/pic-48.jpg'],
  [/\bcheddar\b/, './items/stock-pics/pic-47.jpg'],
  [/\bbrie\b/, './items/stock-pics/pic-51.jpg'],
  [/\b(feta|obour\s*land)\b/, './items/stock-pics/pic-04.jpg'],
  [/\b(fern|ghee|cooking\s*butter)\b/, './items/stock-pics/pic-45.jpg'],
  [/\bbutter\b/, './items/stock-pics/pic-44.jpg'],
  [/\bcoconut\s*milk\b/, './items/stock-pics/pic-80.jpg'],
  [/\b(full\s*cream\s*milk|fresh\s*milk|lamar\s*milk|milk\b)/, './items/stock-pics/pic-01.jpg'],

  // Meat, Poultry & Seafood
  [/\bsmoked\s*salmon|\bsalmon\b/, './items/stock-pics/pic-34.jpg'],
  [/\b(beef\s*bacon|smoked\s*beef)\b/, './items/stock-pics/pic-27.jpg'],
  [/\bchicken\s*wings|\bwings\b/, './items/stock-pics/pic-28.jpg'],
  [/\bchicken\s*(breast|fillet)\b/, './items/stock-pics/pic-30.jpg'],
  [/\bchicken\s*(thigh|leg|drumstick)\b/, './items/stock-pics/pic-33.jpg'],
  [/\b(whole\s*chicken|chicken\s*frozen|chicken\s*griller)\b/, './items/stock-pics/pic-26.jpg'],
  [/\bchicken\s*(stock|powder|broth)\b/, './items/stock-pics/pic-79.jpg'],
  [/\bbeef\s*(stock|powder|broth|demi)\b/, './items/stock-pics/pic-18.jpg'],
  [/\b(beef\s*fillet|tenderloin|striploin|ribeye|sirloin|brisket|steak|beef\b)/, './items/stock-pics/pic-32.jpg'],

  // Frozen Veg & Fries
  [/\bsweet\s*potato/, './items/stock-pics/pic-03.jpg'],
  [/\b(french\s*fries|farm\s*frites|pommes\s*frites|fries\b)/, './items/stock-pics/pic-02.jpg'],
  [/\b(molokhia|spinach)\b/, './items/stock-pics/pic-29.jpg'],
  [/\b(mixed\s*veg|peas\s*(&|and)\s*carrot)\b/, './items/stock-pics/pic-31.jpg'],
  [/\b(green\s*beans|okra|bamia)\b/, './items/stock-pics/pic-36.jpg'],

  // Sauces, Oils, Vinegars & Condiments
  [/\bsweet\s*chili\b/, './items/stock-pics/pic-09.jpg'],
  [/\bsweet\s*soy|kecap\b/, './items/stock-pics/pic-77.jpg'],
  [/\b(dark\s*soy|soy\s*sauce)\b/, './items/stock-pics/pic-81.jpg'],
  [/\b(bbq|barbecue)\b/, './items/stock-pics/pic-11.jpg'],
  [/\bketchup\b/, './items/stock-pics/pic-52.jpg'],
  [/\b(mayonnaise|mayo\b)/, './items/stock-pics/pic-06.jpg'],
  [/\bmustard\b/, './items/stock-pics/pic-76.jpg'],
  [/\b(tahina|tahini)\b/, './items/stock-pics/pic-57.jpg'],
  [/\b(tomato\s*paste)\b/, './items/stock-pics/pic-64.jpg'],
  [/\b(olive\s*oil)\b/, './items/stock-pics/pic-53.jpg'],
  [/\b(frying\s*oil|nada\s*oil)\b/, './items/stock-pics/pic-05.jpg'],
  [/\b(cooking\s*oil|sunflower\s*oil|corn\s*oil|vegetable\s*oil)\b/, './items/stock-pics/pic-75.jpg'],
  [/\bbalsamic\b/, './items/stock-pics/pic-58.jpg'],
  [/\bapple\s*(cider\s*)?vinegar\b/, './items/stock-pics/pic-60.jpg'],
  [/\bvinegar\b/, './items/stock-pics/pic-71.jpg'],
  [/\bhoney\b/, './items/stock-pics/pic-55.jpg'],
  [/\bnutella\b/, './items/stock-pics/pic-82.jpg'],

  // Pickles & Canned
  [/\bcapers\b/, './items/stock-pics/pic-07.jpg'],
  [/\bjalapeno\b/, './items/stock-pics/pic-56.jpg'],
  [/\b(pickle|gherkin|sweet\s*cucumber)\b/, './items/stock-pics/pic-63.jpg'],
  [/\bpineapple\b/, './items/stock-pics/pic-41.jpg'],
  [/\b(red\s*beans|kidney\s*beans)\b/, './items/stock-pics/pic-73.jpg'],
  [/\b(fava|ful\b|white\s*beans|chickpea)\b/, './items/stock-pics/pic-42.jpg'],
  [/\b(sweet\s*corn|corn\b)/, './items/stock-pics/pic-74.jpg'],

  // Dry Pantry, Pasta, Rice, Flour, Sugar & Spices
  [/\b(icing\s*sugar|powder(ed)?\s*sugar)\b/, './items/stock-pics/pic-14.jpg'],
  [/\b(brown\s*sugar|caramel\s*sugar)\b/, './items/stock-pics/pic-37.jpg'],
  [/\bsugar\b/, './items/stock-pics/pic-12.jpg'],
  [/\b(panko|thai\s*bread\s*crumb)\b/, './items/stock-pics/pic-15.jpg'],
  [/\bbread\s*crumb/, './items/stock-pics/pic-17.jpg'],
  [/\btempura\b/, './items/stock-pics/pic-59.jpg'],
  [/\bcorn\s*starch|cornstarch\b/, './items/stock-pics/pic-66.jpg'],
  [/\bbaking\s*powder\b/, './items/stock-pics/pic-38.jpg'],
  [/\b(vanilla|vanillin)\b/, './items/stock-pics/pic-39.jpg'],
  [/\byeast\b/, './items/stock-pics/pic-69.jpg'],
  [/\bflour\b/, './items/stock-pics/pic-35.jpg'],
  [/\bvermicelli|shariya\b/, './items/stock-pics/pic-67.jpg'],
  [/\b(orzo|risoni|lesan)\b/, './items/stock-pics/pic-72.jpg'],
  [/\b(macaroni|elbow|pasta|penne|spaghetti)\b/, './items/stock-pics/pic-10.jpg'],
  [/\brice\b/, './items/stock-pics/pic-13.jpg'],
  [/\bsalt\b/, './items/stock-pics/pic-61.jpg'],
  [/\b(far\s*east|fries\s*seasoning|seasoning)\b/, './items/stock-pics/pic-20.jpg'],
  [/\bcinnamon\b/, './items/stock-pics/pic-19.jpg'],
  [/\b(thyme|zaatar)\b/, './items/stock-pics/pic-21.jpg'],
  [/\bpaprika\b/, './items/stock-pics/pic-22.jpg'],
  [/\bcumin\b/, './items/stock-pics/pic-23.jpg'],
  [/\bturmeric\b/, './items/stock-pics/pic-24.jpg'],
  [/\bonion\s*powder\b/, './items/stock-pics/pic-25.jpg'],
  [/\bgarlic\s*powder\b/, './items/stock-pics/pic-40.jpg'],
  [/\bblack\s*pepper\b/, './items/stock-pics/pic-16.jpg'],
  [/\b(bay\s*leaf|cardamom|oregano)\b/, './items/stock-pics/pic-65.jpg'],
  [/\b(arosa|black\s*tea)\b/, './items/stock-pics/pic-70.jpg'],
]

export function getStockPhotoByName(name) {
  const n = (name || '').toLowerCase()
  if (!n) return null
  for (const [re, path] of STOCK_PHOTO_RULES) {
    if (re.test(n)) return path
  }
  return null
}

export function getBranchItemPhoto(item, branchId) {
  if (item?.customPhoto) return item.customPhoto
  if (item?.branchPhotos?.[branchId]) return item.branchPhotos[branchId]
  if (item?.photo && (!item?.branchId || item.branchId === branchId || item.branchId === 'all')) {
    return item.photo
  }
  const cairoPhoto = getBranchCairoPhoto(item?.id, branchId)
  if (cairoPhoto) return cairoPhoto
  return getStockPhotoByName(item?.name)
}

export function isItemPendingName(item, override) {
  if (override?.name && override.name.trim() && !/^(unnamed|item #|boho item)/i.test(override.name.trim())) {
    return false
  }
  return Boolean(item?.needsNaming) || /^(unnamed|boho item #)/i.test((item?.name || '').trim())
}

export function isCategoryAllowedForRole(category, roleId) {
  const c = (category || '').toLowerCase()
  if (roleId === 'bartender') {
    return ['drinks', 'beverages', 'alcohol', 'coffee & tea', 'syrups & juices', 'bar'].includes(c)
  }
  if (roleId === 'chef' || roleId === 'butchery') {
    return ['food', 'meat & seafood', 'produce (veg & fruit)', 'dairy & eggs', 'dry, sauces & bakery'].includes(c)
  }
  if (roleId === 'manager') {
    return !['food', 'drinks', 'beverages', 'alcohol', 'coffee & tea', 'syrups & juices'].includes(c)
  }
  return true
}

export function normalizeSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
}

export function buildInitialInventoryRecords(branches, catalog) {
  const records = {}
  for (const b of branches) {
    records[b.id] = {}
    for (const item of catalog) {
      const initialQty = Number(item.posterStock?.[b.id] ?? 0)
      records[b.id][item.id] = {
        initialQty,
        lostQty: 0,
        addedDate: getItemAddedDate(item, b.id, null),
      }
    }
  }
  return records
}
