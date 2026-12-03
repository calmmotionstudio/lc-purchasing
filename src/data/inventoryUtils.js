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
  const n = ` ${(name || '').toLowerCase()} ${(posterCategory || '').toLowerCase()} `
  if (/(foam|silver plate|plate 420|microwave|cover|lid\b|straw|napkin|towel|tissue|sponge|soap|detergent|chlorine|sanitizer|foil|cling|film|\bbag\b|takeaway|container|glove|trash|garbage|clean|bleach|disposable|toothpick|skewer|paper|degreaser|dishwasher|polish|charcoal|candle|hygiene|supplies)/.test(n)) {
    return { cat: 'Consumables', foodSub: 'Packaging & Cleaning' }
  }
  if (/(beef|chicken|steak|burger|patty|meat|lamb|duck|turkey|fish|salmon|shrimp|prawn|calamari|tuna|crab|bacon|sausage|pepperoni|bresaola|prosciutto|veal|filet|ribeye|striploin|tenderloin|brisket|minced|kofta|shawarma)/.test(n)) {
    return { cat: 'Food', foodSub: 'Meat & Seafood' }
  }
  if (/(tomato|onion|garlic|lettuce|potato|carrot|cucumber|pepper|lemon|lime|orange|apple|banana|berry|strawberry|mango|avocado|mushroom|spinach|arugula|rocca|basil|mint|parsley|coriander|cilantro|ginger|chili|zucchini|eggplant|cabbage|broccoli|corn|pineapple|watermelon|melon|grape|pear|peach|kiwi|celery|leek|radish|beet|herb|jalapeno|rucola|green beans|red beans|batavia|oakleaf)/.test(n)) {
    return { cat: 'Food', foodSub: 'Produce (Veg & Fruit)' }
  }
  if (/(beer|wine|vodka|\bgin\b|\brum\b|whisky|whiskey|tequila|bourbon|brandy|cognac|liqueur|aperol|campari|vermouth|prosecco|champagne|stella|sakara|heineken|desperados|corona|alcohol|ouzo|arak|sake|soju|jagermeister|baileys|kahlua|amaretto|triple sec|bitters|sangria)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Alcohol' }
  }
  if (/(coffee|espresso|coffee beans|espresso beans|nescafe|\btea\b|matcha|chai|cocoa|hot chocolate)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Coffee & Tea' }
  }
  if (/(syrup|monin|puree|juice|cordial|nectar|grenadine|sour mix|cocktail mix|margarita mix|mojito|daiquiri)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Syrups & Juices' }
  }
  if (/(soda|cola|pepsi|sprite|fanta|schweppes|tonic|red bull|water|dasani|aquafina|kombucha|beverage|drink|soft|ginger ale|7up|mirinda|sparkling)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Beverages' }
  }
  if (/(milk|cheese|mozzarella|cheddar|parmesan|feta|cream|butter|yogurt|egg|ricotta|mascarpone|brie|gouda|emmental|halloumi|labneh|ghee)/.test(n)) {
    return { cat: 'Food', foodSub: 'Dairy & Eggs' }
  }
  return { cat: 'Food', foodSub: 'Dry, Sauces & Bakery' }
}

export function getItemAddedDate(item, branchId, customRecord) {
  if (customRecord?.addedDate) return customRecord.addedDate
  if (branchId === 'cairo' && (ITEM_IMAGES[item?.id] || item?.category === 'Non-food')) {
    return CAIRO_ADDED_DATE
  }
  if (item?.addedDates?.[branchId]) return item.addedDates[branchId]
  if (item?.addedDate) return item.addedDate
  if (item?.category === 'Non-food') return '18 Nov, 2026'
  if (item?.isPoster) return '27 Nov, 2026'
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
