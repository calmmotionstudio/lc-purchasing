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

export function getBranchItemPhoto(item, branchId) {
  if (item?.customPhoto) return item.customPhoto
  if (item?.branchPhotos?.[branchId]) return item.branchPhotos[branchId]
  if (item?.photo && (!item?.branchId || item.branchId === branchId || item.branchId === 'all')) {
    return item.photo
  }
  return getBranchCairoPhoto(item?.id, branchId)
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
