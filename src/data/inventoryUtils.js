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
  if (/(shrimp|prawn|beef|chicken|steak|burger|patty|meat|lamb|duck|turkey|fish|salmon|calamari|tuna|crab|bacon|sausage|pepperoni|bresaola|prosciutto|veal|filet|ribeye|striploin|tenderloin|brisket|minced|kofta|shawarma|fat\s*cubs?|beef\s*fat)/.test(n)) {
    return { cat: 'Food', foodSub: 'Meat & Seafood' }
  }
  if (/(tea bag|jasmine tea|green tea|black tea|herbal tea|orange tea|mango.*tea|passion.*tea|pepper\s*mint|peppermint|coffee|espresso|coffee beans|espresso beans|nescafe|\btea\b|matcha|chai|cocoa|hot chocolate|nesquik)/.test(n) && !/(sauce|marinade|steak)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Coffee & Tea' }
  }
  if (/(tomato|onion|garlic|lettuce|potato|carrot|cucumber|\bpepper\b|lemon|lime|orange|apple|banana|berry|berries|strawberry|strawbery|strawberries|blueberry|blueberries|blackberry|blackberries|mango|avocado|mushroom|spinach|arugula|rocca|basil|mint|parsley|coriander|cilantro|ginger|chili|zucchini|eggplant|cabbage|broccoli|corn|pineapple|watermelon|melon|grape|pear|peach|kiwi|celery|leek|radish|beet|\bherb\b|jalapeno|rucola|green beans|red beans|batavia|oakleaf)/.test(n) || /(vegetables|fruits|frozen fruit)/.test(rawCat)) {
    if (!/(syrup|monin|puree|juice|cordial|nectar|mojito|\btea\b|coffee|hot drink|sauce|powder|stock|tablet)/.test(n)) {
      return { cat: 'Food', foodSub: 'Produce (Veg & Fruit)' }
    }
  }
  if (/(rice paper)/.test(rawName) || (rawCat.includes('spices') && /\bglove\b/.test(rawName))) {
    return { cat: 'Food', foodSub: 'Dry, Sauces & Bakery' }
  }

  if (/(bactrojell|alcohol 70%|dettol|fat remover|descaler|roll stretch|roll silver|d-fence|pest control|foam|silver plate|silver leaf|plate 420|plate microwave|plate plastic|microwave|\bcover\b|\blid\b|\bstraw\b|\bplastic\b.*straw|napkin|towel|tissue|sponge|sponsh|soap|detergent|chlorine|sanitizer|foil|\bcling\b|\bfilm\b|\bbag\b|\bbags\b|takeaway|take away|container|glove|gloves|trash|garbage|cleaner|cleaning|bleach|disposable|tooth\s*pick|skewer|kebab\s*stick|\bpaper\b|degreaser|dishwasher|polish|spolish|charcoal|candle|hygiene|supplies|broom|mop|moub|duster|squeegee|squazer|wiper|apron|hairnet|disinfectant|antiseptic|freshner|freshener|shemex|drain|filter|gas\s*cyl[ie]nder)/.test(n)) {
    return { cat: 'Consumables', foodSub: 'Packaging & Cleaning' }
  }
  if (/(sauce\s*bowel|sauce\s*bowl|stainless\s*basket)/.test(n)) {
    return { cat: 'Non-food', foodSub: 'Tableware & Glassware' }
  }
  if (/(beer|birel|meister|luxor|wine|vodka|\bgin\b|\brum\b|whisky|whisk\s*y|whiskey|auld\s*stag|old\s*stag[e]?|tequila|bourbon|brandy|cognac|liqueur|aperol|campari|vermouth|prosecco|champagne|champenoise|bubolos|stella|sakara|sakkara|heineken|desperados|corona|alcohol|ouzo|arak|sake|soju|jagermeister|baileys|kahlua|amaretto|triple sec|bitters|sangria|limoncello|limoncillo|chateau|chatue|granville|jardin|baila|nala|lavita|la vita|aria white|xo white|xo rose|beausoleil|beasoliel|shahrazad|omar|le baron|grand marquis|cape bay|valmont|gianaclis|obelisk|ayadina)/.test(n) && !/(sauce|vinegar|marinade|glaze|reduction|sauces & oils)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Alcohol' }
  }
  if (/(milk|cheese|mozzarella|cheddar|parmesan|feta|cream|butter|yogurt|egg|ricotta|mascarpone|brie|gouda|emmental|halloumi|labneh|ghee)/.test(n) && !/(ice cream)/.test(n)) {
    return { cat: 'Food', foodSub: 'Dairy & Eggs' }
  }
  if (/(syrup|monin|puree|juice|cordial|nectar|grenadine|sour mix|cocktail mix|margarita mix|mojito|daiquiri)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Syrups & Juices' }
  }
  if (/(soda|\bcola\b|\bcoca[-\s]*cola\b|\bcoca\b|pepsi|sprite|\bsprit\b|fanta|schweppes|tonic|red bull|\bwater\b|dasani|aquafina|povana|puvana|kombucha|beverage|soft drink|ginger ale|7up|mirinda|sparkling|sparcling|\banise\b|\bhibiscus\b)/.test(n) && !/(chocolate|sauce|pastry|mousse)/.test(n)) {
    return { cat: 'Drinks', foodSub: 'Beverages' }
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
  [/\bsweet\s*potato(?!.*\bnoodl)/, './items/stock-pics/pic-03.jpg'],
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
  [/\b(frying\s*oil|oil\s*for\s*frying|nada\s*oil)\b/, './items/stock-pics/pic-05.jpg'],
  [/\b(cooking\s*oil|kitchen\s*oil|sunflower\s*oil|corn\s*oil|vegetable\s*oil)\b/, './items/stock-pics/pic-75.jpg'],
  [/\bbalsamic\b/, './items/stock-pics/pic-58.jpg'],
  [/\bapple\s*(cider\s*)?vinegar\b/, './items/stock-pics/pic-60.jpg'],
  [/\bvinegar\b/, './items/stock-pics/pic-71.jpg'],
  [/\bhoney\b/, './items/stock-pics/pic-55.jpg'],
  [/\bnutella\b/, './items/stock-pics/pic-82.jpg'],

  // Pickles & Canned
  [/\bcapers\b/, './items/stock-pics/pic-07.jpg'],
  [/\bjalapeno\b/, './items/stock-pics/pic-56.jpg'],
  [/\b(pickle|gherkin|sweet\s*cucumber)\b/, './items/stock-pics/pic-63.jpg'],
  [/\bpineapple\b(?!.*\bjuice\b)/, './items/stock-pics/pic-41.jpg'],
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
  [/\bvanilla\b(?!.*\bsyrup\b)|\bvanillin\b/, './items/stock-pics/pic-39.jpg'],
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

  // Wines (Specific colors before generic)
  [/\b(beausoleil|beasoliel).*ros[eé]\b/, './items/stock-pics/pic-083.jpg'],
  [/\b(beausoleil|beasoliel).*white\b/, './items/stock-pics/pic-102.jpg'],
  [/\b(beausoleil|beasoliel)\b/, './items/stock-pics/pic-106.jpg'],
  [/\bomar.*ros[eé]\b/, './items/stock-pics/pic-087.jpg'],
  [/\bomar.*white\b/, './items/stock-pics/pic-084.jpg'],
  [/\bomar.*red\b/, './items/stock-pics/pic-098.jpg'],
  [/\bbaila.*ros[eé]\b/, './items/stock-pics/pic-085.jpg'],
  [/\bbaila.*white\b/, './items/stock-pics/pic-086.jpg'],
  [/\bbaila\b/, './items/stock-pics/pic-103.jpg'],
  [/\b(granville|chateau.*granville).*white\b/, './items/stock-pics/pic-088.jpg'],
  [/\b(granville|chatue\s*de\s*granville)\b/, './items/stock-pics/pic-099.jpg'],
  [/\bshahrazad[e]?.*ros[eé]\b/, './items/stock-pics/pic-091.jpg'],
  [/\bshahrazad[e]?.*white\b/, './items/stock-pics/pic-089.jpg'],
  [/\bshahrazad[e]?\b/, './items/stock-pics/pic-097.jpg'],
  [/\bnala.*white\b/, './items/stock-pics/pic-090.jpg'],
  [/\bnala\b/, './items/stock-pics/pic-100.jpg'],
  [/\bcape(\s*bay)?.*white\b/, './items/stock-pics/pic-092.jpg'],
  [/\bcape(\s*bay)?.*red\b/, './items/stock-pics/pic-104.jpg'],
  [/\bjardin.*white\b/, './items/stock-pics/pic-093.jpg'],
  [/\b(jardin|gardonil)\b/, './items/stock-pics/pic-096.jpg'],
  [/\bgrand\s*marqui[sz].*white\b/, './items/stock-pics/pic-094.jpg'],
  [/\bgrand\s*marqui[sz]\b/, './items/stock-pics/pic-101.jpg'],
  [/\b(byblos|bubolos)\b/, './items/stock-pics/pic-095.jpg'],
  [/\ble\s*baron.*ros[eé]\b/, './items/stock-pics/pic-105.jpg'],
  [/\ble\s*baron\b/, './items/stock-pics/pic-109.jpg'],
  [/\b(la\s*vita|lavita)\b/, './items/stock-pics/pic-107.jpg'],
  [/\baria\b/, './items/stock-pics/pic-108.jpg'],

  // Spirits, Beers & Malt
  [/\bouzo\b/, './items/stock-pics/pic-110.jpg'],
  [/\bdevlin\b/, './items/stock-pics/pic-111.jpg'],
  [/\b(cubana|rum\s*white|white\s*rum)\b/, './items/stock-pics/pic-112.jpg'],
  [/\b(aloha\s*rum|rum\s*dark|dark\s*rum)\b/, './items/stock-pics/pic-118.jpg'],
  [/\bvodka\b/, './items/stock-pics/pic-113.jpg'],
  [/\bgin\b/, './items/stock-pics/pic-114.jpg'],
  [/\bbirel+/, './items/stock-pics/pic-115.jpg'],
  [/\b(tequila|malvado)\b/, './items/stock-pics/pic-116.jpg'],
  [/\bbrandy\b/, './items/stock-pics/pic-117.jpg'],
  [/\b(auld\s*stag|old\s*stage)\b/, './items/stock-pics/pic-119.jpg'],
  [/\bstella\b/, './items/stock-pics/pic-120.jpg'],
]

const BOHO_ONLY_STOCK_PHOTO_RULES = [
  // Energy Drinks, Sodas & Water (Boho only)
  [/\bred\s*bull\s*(zero|sugar\s*free)\b/, './items/stock-pics/pic-122.jpg'],
  [/\bred\s*bull\s*white\b/, './items/stock-pics/pic-125.jpg'],
  [/\bred\s*bull\b/, './items/stock-pics/pic-121.jpg'],
  [/\b(coca[\s-]*cola\s*zero|cola\s*zero)\b/, './items/stock-pics/pic-124.jpg'],
  [/\b(coca[\s-]*cola|cola)\b/, './items/stock-pics/pic-123.jpg'],
  [/\b(sprite|sprit)\s*(zero|diet)\b/, './items/stock-pics/pic-128.jpg'],
  [/\b(sprite|sprit)\b/, './items/stock-pics/pic-126.jpg'],
  [/\btonic\b/, './items/stock-pics/pic-129.jpg'],
  [/\b(club\s*soda|soda\s*water|wine\s*soda|soda)\b/, './items/stock-pics/pic-127.jpg'],
  [/\bfanta\b/, './items/stock-pics/pic-130.jpg'],
  [/\b(puvana|povana|bovana).*(spark|medium)|\bsparkling\s*water\b/, './items/stock-pics/pic-133.jpg'],
  [/\b(puvana.*500|mineral\s*small)\b/, './items/stock-pics/pic-134.jpg'],
  [/\b(puvana|povana)\b/, './items/stock-pics/pic-132.jpg'],
  [/\b(dasani|water\s*0\.5|water\s*small)\b/, './items/stock-pics/pic-135.jpg'],

  // Monin Syrups, Purees & Sauces (Boho only)
  [/\b(peach\s*puree|passon\s*pure\s*peach)\b/, './items/stock-pics/pic-131.jpg'],
  [/\bpeach\s*syrup\b/, './items/stock-pics/pic-138.jpg'],
  [/\btoffee\s*nut\b/, './items/stock-pics/pic-136.jpg'],
  [/\bcaramel\s*sauce\b/, './items/stock-pics/pic-147.jpg'],
  [/\bcaramel\s*syrup\b/, './items/stock-pics/pic-137.jpg'],
  [/\bcoconut\s*(puree\s*)?syrup\b/, './items/stock-pics/pic-139.jpg'],
  [/\btriple\s*sec\b/, './items/stock-pics/pic-140.jpg'],
  [/\b(vanilla\s*syrup|monin\s*vanilla)\b/, './items/stock-pics/pic-141.jpg'],
  [/\bchai\b/, './items/stock-pics/pic-142.jpg'],
  [/\blavender\b/, './items/stock-pics/pic-143.jpg'],
  [/\bbitter\s*syrup\b/, './items/stock-pics/pic-144.jpg'],
  [/\bstrawberry\s*(puree|syrup)\b/, './items/stock-pics/pic-145.jpg'],
  [/\b(dark\s*chocolate\s*sauce|chocolate\s*sauce|sauce\s*chocolate)\b/, './items/stock-pics/pic-146.jpg'],
]

const SAIGON_CHEF_PHOTO_RULES = [
  [/\b(black\s*soya\s*sauce|dark\s*soy\s*sauce)\b/, './items/saigon/saigon-chef-01.jpg'],
  [/\bcoconut\s*cream\b/, './items/saigon/saigon-chef-02.jpg'],
  [/\bfish\s*fillet\b/, './items/saigon/saigon-chef-03.jpg'],
  [/\bbeausoleil\s*red\b/, './items/saigon/saigon-chef-04.jpg'],
  [/\bwhipping\s*cream\b/, './items/saigon/saigon-chef-05.jpg'],
  [/\b(beef\s*fat|fat\s*cubs)\b/, './items/saigon/saigon-chef-06.jpg'],
  [/\bsesame\s*oil\b/, './items/saigon/saigon-chef-09.jpg'],
  [/\bsesame\b/, './items/saigon/saigon-chef-07.jpg'],
  [/\bwhite\s*sugar\b/, './items/saigon/saigon-chef-08.jpg'],
  [/\bcoriander\s*(seeds|dry)\b/, './items/saigon/saigon-chef-10.jpg'],
  [/\bhoney\b/, './items/saigon/saigon-chef-11.jpg'],
  [/\bwhite\s*vinegar\b/, './items/saigon/saigon-chef-12.jpg'],
  [/\b(bono\s*salt|salt)\b(?!.*\b(fish|chinese|lemon)\b)/, './items/saigon/saigon-chef-13.jpg'],
  [/\bshrimps?\s*20[-–]30\b/, './items/saigon/saigon-chef-14.jpg'],
  [/\bjasmine\s*rice\b/, './items/saigon/saigon-chef-15.jpg'],
  [/\begg\b(?!.*\b(noodle|yolk|plant)\b)/, './items/saigon/saigon-chef-16.jpg'],
  [/\bbeef\s*bone\b/, './items/saigon/saigon-chef-17.jpg'],
  [/\bchicken\s*wings\b/, './items/saigon/saigon-chef-18.jpg'],
  [/\bchicken\s*breasts?\b/, './items/saigon/saigon-chef-19.jpg'],
  [/\bchicken\s*shish\b/, './items/saigon/saigon-chef-20.jpg'],
]

export function getSmartItemEmoji(cat, foodSub, name = '') {
  const n = (name || '').toLowerCase()
  // Packaging, Cleaning, Hygiene & Tools (diverse recognizable icons)
  if (/sponge|sponsh/.test(n)) return '🧽'
  if (/hand\s*soap|liquid\s*soap|soap/.test(n)) return '🧼'
  if (/sanitizer|antiseptic|disinfectant|bactrojell|gel/.test(n)) return '🧴'
  if (/dishwasher|dettol|descaler|fat\s*remover/.test(n)) return '🫧'
  if (/floor\s*smell|air\s*freshener/.test(n)) return '🌸'
  if (/pest\s*control/.test(n)) return '🪲'
  if (/broom|sweeper|squeegee|squazer/.test(n)) return '🧹'
  if (/mop|moub|bucket/.test(n)) return '🪣'
  if (/garbage|trash|bin/.test(n)) return '🗑️'
  if (/glove/.test(n)) return '🧤'
  if (/apron|hairnet/.test(n)) return '🥼'
  if (/toilet|tissue|napkin|napken|wipe|wip|paper\s*towel|hand\s*paper/.test(n)) return '🧻'
  if (/tooth\s*pick|skewer|kebab\s*stick/.test(n)) return '🍢'
  if (/straw\b/.test(n)) return '🧋'
  if (/cup\b/.test(n)) return '🥤'
  if (/take\s*away|foam|container|box|silver\s*plate|silver\s*leaf|plate\s*420|plate\s*microwave|plate\s*plastic/.test(n)) return '🥡'
  if (/\bbag\b|\bbags\b/.test(n)) return '🛍️'
  if (/foil|cling|film|wrap|roll\s*stretch|roll\s*silver/.test(n)) return '🎞️'
  if (/gas\s*cyl|charcoal|lighter|match/.test(n)) return '🔥'
  if (/candle/.test(n)) return '🕯️'
  if (/brush/.test(n)) return '🪥'
  if (/bleach|chlorine|cleaner|degreaser|polish|spolish|chemical|drain|freshener|shemex/.test(n)) return '🧪'
  if (/filter|machine|blender|grinder/.test(n)) return '⚙️'
  if (/roll\s*cashier|receipt/.test(n)) return '🧾'
  if (/towel|duster|stainless\s*basket/.test(n)) return '🧺'
  if (/\bcover\b|\blid\b/.test(n)) return '🛡️'

  // Tableware & Equipment
  if (/knife|knives/.test(n)) return '🔪'
  if (/fork|spoon|cutlery/.test(n)) return '🍴'
  if (/bowl|bowel/.test(n)) return '🥣'
  if (/wine\s*glass/.test(n)) return '🍷'
  if (/champagne|flute|prosecco|champenoise|bubolos/.test(n)) return '🥂'
  if (/glass|goblet|tumbler/.test(n)) return '🥛'
  if (/teapot|kettle/.test(n)) return '🫖'
  if (/pan\b|skillet/.test(n)) return '🍳'
  if (/pot\b|tom\s*yam/.test(n)) return '🍲'
  if (/plate|dish|platter/.test(n)) return '🍽️'

  // Drinks & Bar (Champagne, Wine, Beer, Spirits, Cocktails, Coffee, Tea, Water, Soda, Juice)
  if (/champagne|prosecco|champenoise|bubolos/.test(n)) return '🥂'
  if (/beer|stella|sakara|sakkara|heineken|desperados|corona|birel|meister|luxor/.test(n)) return '🍺'
  if (/wine|merlot|cabernet|chardonnay|sauvignon|pinot|shiraz|chateau|chatue|granville|jardin|baila|nala|lavita|la\s*vita|aria\s*white|xo\s*(white|rose|red)|beausoleil|beasoliel|shahrazad|omar|le\s*baron|grand\s*marquis|cape\s*bay|valmont|gianaclis|obelisk|ayadina/.test(n)) return '🍷'
  if (/vodka|whisky|whiskey|rum\b|gin\b|tequila|brandy|cognac|bourbon|ouzo|arak|sake|soju|baileys|kahlua|amaretto|limoncello|limoncillo|jagermeister|triple\s*sec|cointreau|sambuca|devlin|liqueur/.test(n)) return '🥃'
  if (/cocktail|mojito|aperol|campari|daiquiri|martini|vermouth|sangria/.test(n)) return '🍹'
  if (/coffee|espresso|nescafe|latte|cappuccino|mocha|nesquik|cocoa/.test(n)) return '☕'
  if (/\btea\b|matcha|chai|hibiscus|karkadeh|anise|anis/.test(n)) return '🍵'
  if (/juice|puree|syrup|monin|grenadine|crush|cordial|nectar/.test(n)) return '🧃'
  if (/water|puvana|dasani|aquafina|san\s*pellegrino|perrier|mineral/.test(n)) return '💧'
  if (/cola|pepsi|sprite|sprit|fanta|7up|mirinda|schweppes|tonic|soda|red\s*bull/.test(n)) return '🥤'
  if (/ice\b/.test(n)) return '🧊'

  // Meat, Poultry & Seafood
  if (/duck|quail/.test(n)) return '🦆'
  if (/chicken|wings|breast|thigh|drumstick/.test(n)) return '🍗'
  if (/turkey/.test(n)) return '🦃'
  if (/shrimp|prawn|gambas/.test(n)) return '🦐'
  if (/crab/.test(n)) return '🦀'
  if (/lobster/.test(n)) return '🦞'
  if (/squid|calamari|octopus/.test(n)) return '🦑'
  if (/mussel|clam|oyster/.test(n)) return '🦪'
  if (/salmon|fish|tuna|cod|sea\s*bass|anchov/.test(n)) return '🐟'
  if (/bacon|salami|pepperoni|peproni|ham\b|schinken/.test(n)) return '🥓'
  if (/sausage|hot\s*dog/.test(n)) return '🌭'
  if (/burger|patty/.test(n)) return '🍔'
  if (/lamb|shank|osubuko|ossobuco/.test(n)) return '🍖'
  if (/beef|steak|veal|meat|fillet|fille|rib\s*eye|ribeye|tenderloin|striploin|brisket|shoulder|minced/.test(n)) return '🥩'

  // Dairy & Eggs
  if (/\begg/.test(n)) return '🥚'
  if (/cheese|chedar|cheddar|mozzarella|feta|brie|camembert|parmesan|grana|kiri|gouda|halloumi|burrata|blue/.test(n)) return '🧀'
  if (/butter|ghee|fern/.test(n)) return '🧈'
  if (/milk|yoghurt|yogurt|youghert/.test(n)) return '🥛'
  if (/ice\s*cream/.test(n)) return '🍨'
  if (/cream|labneh/.test(n)) return '🥣'

  // Produce (Veggies & Fruits)
  if (/tomato/.test(n)) return '🍅'
  if (/sweet\s*potato|beetroot/.test(n)) return '🍠'
  if (/potato|fries|frites/.test(n)) return '🥔'
  if (/onion|shallot/.test(n)) return '🧅'
  if (/garlic/.test(n)) return '🧄'
  if (/carrot/.test(n)) return '🥕'
  if (/corn/.test(n)) return '🌽'
  if (/cucumber|pickle|gherkin|zucchini/.test(n)) return '🥒'
  if (/broccoli/.test(n)) return '🥦'
  if (/mushroom/.test(n)) return '🍄'
  if (/avocado/.test(n)) return '🥑'
  if (/eggplant/.test(n)) return '🍆'
  if (/pumpkin/.test(n)) return '🎃'
  if (/chili|jalapeno/.test(n)) return '🌶️'
  if (/bell\s*pepper|pepper/.test(n)) return '🫑'
  if (/olive/.test(n)) return '🫒'
  if (/bean|pea|lentil|chickpea|foul|ful\b/.test(n)) return '🫘'
  if (/lemon/.test(n)) return '🍋'
  if (/lime|cantaloupe|melon/.test(n)) return '🍈'
  if (/orange/.test(n)) return '🍊'
  if (/apple/.test(n)) return '🍎'
  if (/banana/.test(n)) return '🍌'
  if (/strawberr|strawbery/.test(n)) return '🍓'
  if (/blueberr|blackberr|berry|berries|fig\b/.test(n)) return '🫐'
  if (/mango/.test(n)) return '🥭'
  if (/pineapple/.test(n)) return '🍍'
  if (/watermelon/.test(n)) return '🍉'
  if (/grape/.test(n)) return '🍇'
  if (/peach|plum/.test(n)) return '🍑'
  if (/kiwi/.test(n)) return '🥝'
  if (/coconut/.test(n)) return '🥥'
  if (/cherry/.test(n)) return '🍒'
  if (/rosemary|rucola|sorrel|basil|mint|coriander|parsley|dill|celery|leek|asparagus|microgreen|molokhia|okra|herb/.test(n)) return '🌿'
  if (/lettuce|arugula|spinach|cabbage|batavia|oakleaf/.test(n)) return '🥬'

  // Bakery, Dry Pantry & Desserts
  if (/croissant/.test(n)) return '🥐'
  if (/baguette/.test(n)) return '🥖'
  if (/tortilla|pita/.test(n)) return '🫓'
  if (/bread|bun\b|brioche|toast|yeast|pastry/.test(n)) return '🍞'
  if (/rice|risotto/.test(n)) return '🍚'
  if (/pasta|spaghetti|macaroni|noodle|vermicelli|orzo|penne/.test(n)) return '🍝'
  if (/flour|oat/.test(n)) return '🌾'
  if (/walnut|cashew|almond|pistachio|hazelnut|pine\s*nut/.test(n)) return '🥜'
  if (/creme\s*brulee|panna\s*cotta|tiramisu|cheesecake/.test(n)) return '🍮'
  if (/honey/.test(n)) return '🍯'
  if (/chocolate|nutella/.test(n)) return '🍫'
  if (/cookie|biscuit/.test(n)) return '🍪'
  if (/sugar|salt|spice|paprika|cumin|turmeric|cinnamon|thyme|oregano|cardamom|clove|vegeta|vanilla/.test(n)) return '🧂'
  if (/oil\b/.test(n)) return '🛢️'
  if (/sauce|ketchup|mayo|mustard|vinegar|balsamic|paste|tahina|sous/.test(n)) return '🥫'

  if (cat === 'Drinks') return '🥤'
  if (cat === 'Consumables') return '🧴'
  if (foodSub === 'Meat & Seafood') return '🥩'
  if (foodSub === 'Produce (Veg & Fruit)') return '🥬'
  if (foodSub === 'Dairy & Eggs') return '🧀'
  return '🍽️'
}

export function getStockPhotoByName(name) {
  const n = (name || '').toLowerCase()
  if (!n) return null
  if (
    /\b(bag|bags|paper|box|boxes|cup|cups|lid|lids|container|take\s*away|takeaway|wrapper|wrap|foil|napkin|tissue|straw|bowl|bowel|tray)\b/.test(n) &&
    !/\b(tea\s*bag|rice\s*paper)\b/.test(n)
  ) {
    return null
  }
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
  if (item?.id === 'CUST-14221' || /\bhand\s*mixer\b/i.test(String(item?.name || ''))) {
    return `${import.meta.env.BASE_URL}items/gouna/hand_mixer.jpg`
  }
  if (item?.id === 'CUST-GOUNA-SF24' || (branchId === 'gouna' && /\bsmall\s*forks?\b/i.test(String(item?.name || '')))) {
    return `${import.meta.env.BASE_URL}items/gouna/small_forks.jpg`
  }
  if (item?.id === 'CUST-GOUNA-SK24' || (branchId === 'gouna' && /\bsmall\s*knif[e]s?\b/i.test(String(item?.name || '')))) {
    return `${import.meta.env.BASE_URL}items/gouna/small_knife.jpg`
  }
  if (item?.id === 'GOUNA-UNI-01' || (branchId === 'gouna' && /\bblack\s*long[-\s]*sleeve\b/i.test(String(item?.name || '')))) {
    return `${import.meta.env.BASE_URL}items/gouna/uniform_black_shirt.jpg`
  }
  if (item?.id === 'GOUNA-UNI-02' || (branchId === 'gouna' && /\bblue\s*overalls\b/i.test(String(item?.name || '')))) {
    return `${import.meta.env.BASE_URL}items/gouna/uniform_blue_overalls.jpg`
  }
  const cairoPhoto = getBranchCairoPhoto(item?.id, branchId)
  if (cairoPhoto) return cairoPhoto
  if (branchId === 'boho') {
    const norm = String(item?.name || '').toLowerCase()
    for (const [re, path] of BOHO_ONLY_STOCK_PHOTO_RULES) {
      if (re.test(norm)) return path
    }
  }
  if (branchId === 'saigon') {
    const norm = String(item?.name || '').toLowerCase()
    for (const [re, path] of SAIGON_CHEF_PHOTO_RULES) {
      if (re.test(norm)) return path
    }
  }
  return getStockPhotoByName(item?.name)
}

export function isItemPendingName(item, override) {
  if (override?.name && override.name.trim() && !/^(unnamed|item #|boho item|gouna item|cairo item)/i.test(override.name.trim())) {
    return false
  }
  return Boolean(item?.needsNaming) || /^(unnamed|boho item #|gouna item #|cairo item #)/i.test((item?.name || '').trim())
}

export function isCategoryAllowedForRole(category, roleOrId) {
  const c = (category || '').toLowerCase()
  const allowedCats = typeof roleOrId === 'object' ? roleOrId?.allowedCategories : null
  const roleId = typeof roleOrId === 'string' ? roleOrId : roleOrId?.id
  if (Array.isArray(allowedCats) && allowedCats.length > 0) {
    const foodSet = ['food', 'meat & seafood', 'produce (veg & fruit)', 'dairy & eggs', 'dry, sauces & bakery']
    const drinkSet = ['drinks', 'beverages', 'alcohol', 'coffee & tea', 'syrups & juices', 'bar']
    return (
      (allowedCats.includes('Food') && foodSet.includes(c)) ||
      (allowedCats.includes('Drinks') && drinkSet.includes(c)) ||
      allowedCats.some((a) => a.toLowerCase() === c)
    )
  }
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

export function normalizeArabicDigits(str) {
  return String(str || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
}

export function normalizeSearchText(str) {
  return normalizeArabicDigits(str)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
}

// Comprehensive Egyptian & Standard Arabic -> English culinary, bar, packaging & equipment search terms
const AR_SEARCH_SYNONYMS = [
  ['طماطم', ['tomato']],
  ['قوطه', ['tomato']],
  ['صلصه', ['tomato paste', 'sauce', 'paste']],
  ['بطاطس', ['potato', 'fries', 'frites']],
  ['فرايز', ['fries', 'french fries', 'farm frites']],
  ['برجر', ['burger', 'patty']],
  ['بطاطا', ['sweet potato', 'potato']],
  ['بصل', ['onion', 'shallot']],
  ['ثوم', ['garlic']],
  ['توم', ['garlic']],
  ['فلفل', ['pepper', 'chili', 'jalapeno']],
  ['شطه', ['chili', 'tabasco', 'sriracha', 'hot']],
  ['هالوبينو', ['jalapeno']],
  ['خيار', ['cucumber', 'pickle', 'gherkin']],
  ['مخلل', ['pickle', 'gherkin']],
  ['خس', ['lettuce', 'batavia', 'oakleaf', 'iceberg']],
  ['كابوتشا', ['iceberg', 'lettuce']],
  ['جرجير', ['rocca', 'arugula', 'rucola']],
  ['سبانخ', ['spinach']],
  ['ملوخيه', ['molokhia']],
  ['باميه', ['okra', 'bamia']],
  ['كوسه', ['zucchini']],
  ['باذنجان', ['eggplant']],
  ['بتنجان', ['eggplant']],
  ['قرع', ['pumpkin', 'squash']],
  ['بروكلي', ['broccoli']],
  ['قرنبيط', ['cauliflower']],
  ['كرنب', ['cabbage']],
  ['جزر', ['carrot']],
  ['بنجر', ['beetroot', 'beet']],
  ['فجل', ['radish']],
  ['كرفس', ['celery']],
  ['كرات', ['leek']],
  ['اسباراجوس', ['asparagus']],
  ['مشروم', ['mushroom']],
  ['عيش غراب', ['mushroom']],
  ['ذره', ['corn', 'sweet corn']],
  ['دره', ['corn', 'sweet corn']],
  ['فاصوليا', ['beans', 'kidney beans', 'green beans']],
  ['بسله', ['peas']],
  ['فول', ['foul', 'ful', 'fava']],
  ['حمص', ['chickpea']],
  ['عدس', ['lentil']],
  ['زيتون', ['olive']],
  ['كابري', ['capers']],
  ['بقدونس', ['parsley']],
  ['كزبره', ['coriander', 'cilantro']],
  ['شبت', ['dill']],
  ['نعناع', ['mint']],
  ['ريحان', ['basil']],
  ['روزماري', ['rosemary']],
  ['زعتر', ['thyme', 'zaatar', 'oregano']],
  ['ليمون', ['lemon', 'lime']],
  ['برتقال', ['orange']],
  ['تفاح', ['apple']],
  ['موز', ['banana']],
  ['فراوله', ['strawberry', 'strawbery', 'strawberries']],
  ['توت', ['blueberry', 'blueberries', 'blackberry', 'blackberries', 'berry', 'berries']],
  ['مانجو', ['mango']],
  ['مانجا', ['mango']],
  ['اناناس', ['pineapple']],
  ['بطيخ', ['watermelon']],
  ['شمام', ['melon', 'cantaloupe']],
  ['كانتالوب', ['cantaloupe']],
  ['عنب', ['grape']],
  ['خوخ', ['peach']],
  ['برقوق', ['plum']],
  ['كمثري', ['pear']],
  ['كيوي', ['kiwi']],
  ['افوكادو', ['avocado']],
  ['رمان', ['pomegranate']],
  ['تين', ['fig']],
  ['جوز هند', ['coconut']],
  ['كريز', ['cherry']],
  ['لحم', ['beef', 'meat', 'veal', 'lamb', 'steak']],
  ['لحمه', ['beef', 'meat', 'veal', 'lamb', 'steak']],
  ['بتلو', ['veal']],
  ['ضاني', ['lamb']],
  ['موزة', ['shank']],
  ['فيليه', ['fillet', 'fille', 'tenderloin']],
  ['ستيك', ['steak', 'ribeye', 'rib eye', 'striploin', 'tenderloin']],
  ['برجر', ['burger', 'patty']],
  ['مفروم', ['minced', 'ground']],
  ['سجق', ['sausage']],
  ['سوسيس', ['sausage', 'hot dog']],
  ['بيكون', ['bacon']],
  ['سلامي', ['salami']],
  ['بيبروني', ['pepperoni', 'peproni']],
  ['فراخ', ['chicken']],
  ['دجاج', ['chicken']],
  ['صدور', ['breast']],
  ['وراك', ['thigh', 'leg', 'drumstick']],
  ['أجنحه', ['wings']],
  ['اجنحه', ['wings']],
  ['بط', ['duck']],
  ['سمان', ['quail']],
  ['رومي', ['turkey']],
  ['سمك', ['fish', 'salmon', 'cod', 'sea bass', 'tuna']],
  ['سلمون', ['salmon']],
  ['تونه', ['tuna']],
  ['انشوجه', ['anchov']],
  ['جمبري', ['shrimp', 'prawn', 'gambas']],
  ['كاليماري', ['calamari', 'squid']],
  ['سبيط', ['calamari', 'squid']],
  ['اخطبوط', ['octopus']],
  ['كابوريا', ['crab']],
  ['استاكوزا', ['lobster']],
  ['بلح البحر', ['mussel']],
  ['بيض', ['egg']],
  ['لبن', ['milk']],
  ['حليب', ['milk']],
  ['كريمه', ['cream', 'whipping', 'wipping', 'sour cream']],
  ['زبده', ['butter', 'fern']],
  ['سمنه', ['ghee', 'fern']],
  ['جبن', ['cheese', 'feta', 'cheddar', 'mozzarella', 'parmesan', 'brie', 'kiri', 'gouda', 'halloumi', 'camembert', 'burrata']],
  ['جبنه', ['cheese', 'feta', 'cheddar', 'mozzarella', 'parmesan', 'brie', 'kiri', 'gouda', 'halloumi', 'camembert', 'burrata']],
  ['فيتا', ['feta', 'obour']],
  ['شيدر', ['cheddar', 'chedar']],
  ['موتزاريلا', ['mozzarella']],
  ['بارميزان', ['parmesan', 'grana']],
  ['كيري', ['kiri']],
  ['زبادي', ['yoghurt', 'yogurt', 'youghert']],
  ['عيش', ['bread', 'bun', 'brioche', 'toast', 'pita', 'tortilla']],
  ['خبز', ['bread', 'bun', 'brioche', 'toast', 'pita', 'tortilla']],
  ['رز', ['rice', 'risotto']],
  ['ارز', ['rice', 'risotto']],
  ['مكرونه', ['pasta', 'spaghetti', 'macaroni', 'penne', 'orzo', 'vermicelli', 'noodle']],
  ['باستا', ['pasta', 'spaghetti', 'macaroni', 'penne']],
  ['شعريه', ['vermicelli']],
  ['لسان عصفور', ['orzo', 'risoni']],
  ['دقيق', ['flour', 'tempura']],
  ['بقسماط', ['bread crumb', 'panko']],
  ['بانكو', ['panko']],
  ['نشا', ['corn starch', 'cornstarch']],
  ['بيكنج بودر', ['baking powder']],
  ['فانيليا', ['vanilla', 'vanillin']],
  ['خميره', ['yeast']],
  ['سكر', ['sugar']],
  ['ملح', ['salt']],
  ['زيت', ['oil']],
  ['خل', ['vinegar', 'balsamic']],
  ['كاتشب', ['ketchup']],
  ['مايونيز', ['mayonnaise', 'mayo']],
  ['مسترده', ['mustard']],
  ['باربكيو', ['bbq']],
  ['صويا', ['soy']],
  ['عسل', ['honey']],
  ['طحينه', ['tahina', 'tahini']],
  ['نوتيلا', ['nutella']],
  ['شوكولاته', ['chocolate', 'nutella', 'cocoa']],
  ['مربي', ['jam']],
  ['قرفه', ['cinnamon']],
  ['كمون', ['cumin']],
  ['بابريكا', ['paprika']],
  ['كركم', ['turmeric']],
  ['حبهان', ['cardamom']],
  ['ورق لورا', ['bay leaf']],
  ['قرنفل', ['clove', 'glove']],
  ['مرقه', ['stock', 'broth', 'knorr']],
  ['مكعبات', ['stock', 'knorr']],
  ['مكسرات', ['walnut', 'cashew', 'almond', 'pistachio', 'hazelnut']],
  ['عين جمل', ['walnut']],
  ['كاجو', ['cashew']],
  ['مياه', ['water', 'puvana', 'mineral', 'sparkling']],
  ['ميه', ['water', 'puvana', 'mineral', 'sparkling']],
  ['بيبسي', ['pepsi']],
  ['كولا', ['cola']],
  ['كوكاكولا', ['cola']],
  ['سبرايت', ['sprite', 'sprit']],
  ['فانتا', ['fanta']],
  ['سفن', ['7up']],
  ['ريد بول', ['red bull']],
  ['صودا', ['soda', 'tonic', 'schweppes']],
  ['قهوه', ['coffee', 'espresso', 'nescafe', 'latte']],
  ['اسبريسو', ['espresso']],
  ['بن', ['coffee', 'espresso']],
  ['شاي', ['tea', 'arosa']],
  ['كركديه', ['hibiscus']],
  ['ينسون', ['anise', 'anis']],
  ['عصير', ['juice', 'nectar']],
  ['سيرب', ['syrup', 'monin']],
  ['بيوريه', ['puree']],
  ['بيره', ['beer', 'stella', 'sakara', 'sakkara', 'heineken', 'desperados', 'corona', 'birel']],
  ['نبيذ', ['wine', 'granville', 'jardin', 'baila', 'nala', 'le baron', 'cape bay', 'shahrazad', 'beausoleil', 'omar']],
  ['واين', ['wine', 'granville', 'jardin', 'baila', 'nala', 'le baron', 'cape bay', 'shahrazad', 'beausoleil', 'omar']],
  ['شمبانيا', ['champagne', 'prosecco', 'champenoise']],
  ['فودكا', ['vodka']],
  ['جن', ['gin']],
  ['رم', ['rum']],
  ['ويسكي', ['whisky', 'whiskey']],
  ['تيكيلا', ['tequila']],
  ['تلج', ['ice']],
  ['ثلج', ['ice']],
  ['منديل', ['napkin', 'tissue', 'wipes', 'toilet']],
  ['مناديل', ['napkin', 'tissue', 'wipes', 'toilet']],
  ['صابون', ['soap']],
  ['معقم', ['sanitizer', 'antiseptic', 'bactrojell', 'dettol']],
  ['ديتول', ['dettol']],
  ['كلور', ['chlorine', 'bleach']],
  ['سفنجه', ['sponge', 'sponsh']],
  ['اسبونج', ['sponge', 'sponsh']],
  ['مقشه', ['broom', 'sweeper']],
  ['مساحه', ['squeegee', 'squazer', 'wiper']],
  ['شرشوبه', ['mop', 'moub']],
  ['جوانتي', ['glove']],
  ['قفازات', ['glove']],
  ['كيس', ['bag', 'garbage']],
  ['اكياس', ['bag', 'bags', 'garbage']],
  ['زباله', ['garbage', 'trash']],
  ['فويل', ['foil', 'silver']],
  ['سترتش', ['stretch', 'cling', 'film']],
  ['ورق', ['paper', 'roll']],
  ['شفاطه', ['straw']],
  ['شاليموه', ['straw']],
  ['كوبايه', ['cup', 'glass']],
  ['اكواب', ['cup', 'glass']],
  ['كاس', ['glass', 'goblet', 'flute']],
  ['طبق', ['plate', 'foam', 'silver plate']],
  ['اطباق', ['plate', 'foam', 'silver plate']],
  ['بوله', ['bowl', 'bowel']],
  ['شوكه', ['fork']],
  ['سكينه', ['knife']],
  ['معلقه', ['spoon']],
  ['خله', ['tooth']],
  ['شيش', ['skewer', 'kebab']],
  ['غاز', ['gas']],
  ['انبوبه', ['gas']],
  ['فحم', ['charcoal']],
  ['مريله', ['apron']],
  ['شبكه شعر', ['hairnet']],
]

export function expandArabicQuery(rawQuery) {
  const norm = normalizeSearchText(rawQuery)
  if (!norm) return []
  const out = new Set([norm])
  const cleaned = norm.replace(/^(ال)/, '')
  if (cleaned && cleaned !== norm) out.add(cleaned)
  for (const [arKey, enList] of AR_SEARCH_SYNONYMS) {
    const arNoAl = arKey.replace(/^ال/, '')
    if (norm.includes(arKey) || norm.includes(arNoAl) || arKey.includes(norm)) {
      for (const en of enList) out.add(en.toLowerCase())
    }
  }
  const tokens = norm.split(' ').filter((t) => t.length >= 2)
  for (const tok of tokens) {
    const tokNoAl = tok.replace(/^ال/, '')
    for (const [arKey, enList] of AR_SEARCH_SYNONYMS) {
      if (tok === arKey || tokNoAl === arKey || arKey.startsWith(tokNoAl)) {
        for (const en of enList) out.add(en.toLowerCase())
      }
    }
  }
  return [...out]
}

export function matchesSearchQuery(item, rawQuery) {
  const norm = normalizeSearchText(rawQuery)
  if (!norm) return true
  const hay = normalizeSearchText(
    [item?.name, item?.nameAr, item?.posterId, item?.id, item?.spec, item?.category, item?.subCategory, item?.subType]
      .filter(Boolean)
      .join(' ')
  )
  if (hay.includes(norm)) return true
  const expanded = expandArabicQuery(norm)
  return expanded.some((term) => term.length >= 2 && hay.includes(term))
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

const PRODUCT_AR_PHRASES = [
  [/\bfull cream milk\b/gi, 'حليب كامل الدسم'],
  [/\bfresh milk\b/gi, 'حليب طازج'],
  [/\bcoconut milk\b/gi, 'حليب جوز الهند'],
  [/\bcondensed milk\b/gi, 'حليب مكثف'],
  [/\bwhipping cream|wipping cream\b/gi, 'كريمة خفق'],
  [/\bcooking cream\b/gi, 'كريمة طبخ'],
  [/\bsour cream\b/gi, 'كريمة حامضة'],
  [/\bcream cheese\b/gi, 'جبنة كريمي'],
  [/\bchicken breast\b/gi, 'صدور دجاج'],
  [/\bchicken fillet\b/gi, 'فيليه دجاج'],
  [/\bchicken wings\b/gi, 'أجنحة دجاج'],
  [/\bwhole chicken|chicken griller\b/gi, 'دجاج كامل'],
  [/\bbeef fillet|tenderloin\b/gi, 'فيليه لحم بقري'],
  [/\bbeef bacon\b/gi, 'لحم بقري مدخن'],
  [/\bsmoked salmon\b/gi, 'سلمون مدخن'],
  [/\bsweet potato(es)?\b/gi, 'بطاطا حلوة'],
  [/\bfrench fries|pommes frites|farm frites\b/gi, 'بطاطس مقلية'],
  [/\bcherry tomato(es)?\b/gi, 'طماطم شيري'],
  [/\bbell pepper\b/gi, 'فلفل ألوان'],
  [/\bblack pepper\b/gi, 'فلفل أسود'],
  [/\bolive oil\b/gi, 'زيت زيتون'],
  [/\bfrying oil\b/gi, 'زيت قلي'],
  [/\bcooking oil|sunflower oil|corn oil|vegetable oil\b/gi, 'زيت طبخ'],
  [/\bapple (cider )?vinegar\b/gi, 'خل تفاح'],
  [/\bbalsamic vinegar\b/gi, 'خل بلسمك'],
  [/\btomato paste\b/gi, 'صلصة طماطم'],
  [/\bsoy sauce|dark soy|black soya sauce\b/gi, 'صويا صوص'],
  [/\bsesame oil\b/gi, 'زيت سمسم'],
  [/\bjasmine rice\b/gi, 'أرز ياسمين'],
  [/\bbeef fat|fat cubs\b/gi, 'دهن بقري'],
  [/\bbeef bone\b/gi, 'عظم بقري'],
  [/\bchicken shish\b/gi, 'شيش طاووق'],
  [/\bsweet chili\b/gi, 'سويت شيلي'],
  [/\bbbq sauce|barbecue\b/gi, 'صوص باربكيو'],
  [/\bice cream\b/gi, 'آيس كريم'],
  [/\bsparkling water|sparcling\b/gi, 'مياه فوارة'],
  [/\bsoda water|club soda\b/gi, 'مياه صودا'],
  [/\btonic water\b/gi, 'مياه تونيك'],
  [/\bwater gallon\b/gi, 'جالون مياه'],
  [/\bwater small|water 0\.5\b/gi, 'مياه صغيرة'],
  [/\bcoca[- ]?cola zero|cola zero\b/gi, 'كوكاكولا زيرو'],
  [/\bcoca[- ]?cola\b/gi, 'كوكاكولا'],
  [/\bsprite zero|sprit zero|sprite diet\b/gi, 'سبرايت زيرو'],
  [/\bred bull zero|red bull sugar\s*free\b/gi, 'ريد بول زيرو'],
  [/\bred bull\b/gi, 'ريد بول'],
  [/\borange juice\b/gi, 'عصير برتقال'],
  [/\bmango juice\b/gi, 'عصير مانجو'],
  [/\bapple juice\b/gi, 'عصير تفاح'],
  [/\bpineapple juice\b/gi, 'عصير أناناس'],
  [/\bpeach puree\b/gi, 'بيوريه خوخ'],
  [/\bstrawberry puree\b/gi, 'بيوريه فراولة'],
  [/\bcaramel sauce\b/gi, 'صوص كراميل'],
  [/\bdark chocolate sauce|chocolate sauce\b/gi, 'صوص شوكولاتة'],
  [/\bcaramel syrup\b/gi, 'سيروب كراميل'],
  [/\bvanilla syrup\b/gi, 'سيروب فانيليا'],
  [/\bcoconut syrup\b/gi, 'سيروب جوز الهند'],
  [/\bpeach syrup\b/gi, 'سيروب خوخ'],
  [/\btoffee nut\b/gi, 'توفي نت'],
  [/\btriple sec\b/gi, 'تريبل سيك'],
  [/\bgarbage bag\b/gi, 'كيس قمامة'],
  [/\bpaper napkin\b/gi, 'مناديل ورقية'],
  [/\bmedical gloves\b/gi, 'قفازات طبية'],
  [/\bdish\s*washer\b/gi, 'غسالة أطباق'],
]

const PRODUCT_AR_WORDS = {
  milk: 'حليب',
  cheese: 'جبنة',
  mozzarella: 'موتزاريلا',
  cheddar: 'شيدر',
  parmesan: 'بارميزان',
  feta: 'فيتا',
  butter: 'زبدة',
  ghee: 'سمنة',
  cream: 'كريمة',
  yogurt: 'زبادي',
  yoghurt: 'زبادي',
  egg: 'بيض',
  eggs: 'بيض',
  chicken: 'دجاج',
  beef: 'لحم بقري',
  steak: 'ستيك',
  lamb: 'لحم ضاني',
  duck: 'بط',
  salmon: 'سلمون',
  shrimp: 'جمبري',
  shrimps: 'جمبري',
  calamari: 'كاليماري',
  octopus: 'أخطبوط',
  mussels: 'بلح البحر',
  tuna: 'تونة',
  salami: 'سلامي',
  bacon: 'بيكون',
  tomato: 'طماطم',
  tomatoes: 'طماطم',
  potato: 'بطاطس',
  potatoes: 'بطاطس',
  onion: 'بصل',
  onions: 'بصل',
  garlic: 'ثوم',
  ginger: 'زنجبيل',
  cucumber: 'خيار',
  carrot: 'جزر',
  carrots: 'جزر',
  zucchini: 'كوسة',
  eggplant: 'باذنجان',
  broccoli: 'بروكلي',
  mushroom: 'مشروم',
  mushrooms: 'مشروم',
  avocado: 'أفوكادو',
  lettuce: 'خس',
  rucola: 'جرجير',
  rocket: 'جرجير',
  spinach: 'سبانخ',
  lemon: 'ليمون',
  lime: 'ليمون أخضر',
  orange: 'برتقال',
  apple: 'تفاح',
  banana: 'موز',
  mango: 'مانجو',
  strawberry: 'فراولة',
  pineapple: 'أناناس',
  watermelon: 'بطيخ',
  mint: 'نعناع',
  basil: 'ريحان',
  parsley: 'بقدونس',
  coriander: 'كزبرة',
  rosemary: 'روزماري',
  rice: 'أرز',
  pasta: 'مكرونة',
  spaghetti: 'سباغيتي',
  penne: 'بيني',
  flour: 'دقيق',
  sugar: 'سكر',
  salt: 'ملح',
  oil: 'زيت',
  vinegar: 'خل',
  honey: 'عسل',
  bread: 'خبز',
  tortilla: 'تورتيلا',
  chocolate: 'شوكولاتة',
  ketchup: 'كاتشب',
  mayonnaise: 'مايونيز',
  mustard: 'مستردة',
  tahina: 'طحينة',
  tahini: 'طحينة',
  olives: 'زيتون',
  pickles: 'مخلل',
  jalapeno: 'هالبينو',
  corn: 'ذرة',
  cinnamon: 'قرفة',
  cumin: 'كمون',
  paprika: 'بابريكا',
  turmeric: 'كركم',
  thyme: 'زعتر',
  oregano: 'أوريجانو',
  cardamom: 'حبهان',
  tea: 'شاي',
  coffee: 'قهوة',
  espresso: 'إسبريسو',
  nescafe: 'نسكافيه',
  water: 'مياه',
  juice: 'عصير',
  syrup: 'سيروب',
  puree: 'بيوريه',
  sauce: 'صوص',
  soda: 'صودا',
  tonic: 'تونيك',
  sprite: 'سبرايت',
  sprit: 'سبرايت',
  fanta: 'فانتا',
  cola: 'كولا',
  beer: 'بيرة',
  stella: 'ستيلا',
  steller: 'ستيلا',
  birell: 'بيريل',
  birel: 'بيريل',
  wine: 'نبيذ',
  white: 'أبيض',
  red: 'أحمر',
  rose: 'روزيه',
  vodka: 'فودكا',
  gin: 'جين',
  rum: 'رم',
  whisky: 'ويسكي',
  whiskey: 'ويسكي',
  tequila: 'تكيلا',
  brandy: 'براندي',
  ouzo: 'أوزو',
  fresh: 'طازج',
  frozen: 'مجمد',
  dry: 'جاف',
  powder: 'بودرة',
  bottle: 'زجاجة',
  glass: 'كأس',
  bag: 'كيس',
  box: 'صندوق',
  soap: 'صابون',
  dettol: 'ديتول',
  sponge: 'إسفنجة',
  gloves: 'قفازات',
  napkin: 'منديل',
  napkins: 'مناديل',
  cup: 'كوب',
  straw: 'شفاط',
  straws: 'شفاطات',
  plate: 'طبق',
  plates: 'أطباق',
  bowl: 'بولة',
  bowls: 'بولات',
  tray: 'صينية',
  trays: 'صواني',
  foil: 'فويل',
  pepsi: 'بيبسي',
  '7up': 'سفن أب',
  mirinda: 'ميرندا',
  schweppes: 'شويبس',
  diet: 'دايت',
  zero: 'زيرو',
  sparkling: 'فوارة',
  heineken: 'هاينكن',
  sakara: 'سقارة',
  gold: 'جولد',
  beausoleil: 'بوسولي',
  shahrazad: 'شهرزاد',
  shahrazade: 'شهرزاد',
  omar: 'عمر',
  khayam: 'الخيام',
  strawberries: 'فراولة',
  vanilla: 'فانيليا',
  caramel: 'كراميل',
  hazelnut: 'بندق',
  coconut: 'جوز هند',
  peach: 'خوخ',
  passion: 'باشن فروت',
  cherry: 'كرز',
  grenadine: 'جرينادين',
  ice: 'ثلج',
  small: 'صغير',
  large: 'كبير',
  medium: 'وسط',
  extra: 'إكسترا',
  free: 'فري',
  full: 'كامل',
  potato: 'بطاطس',
  potatoes: 'بطاطس',
  fries: 'بطاطس مقلية',
  beans: 'فاصوليا',
  noodles: 'نودلز',
  soy: 'صويا',
  mayo: 'مايونيز',
  burger: 'برجر',
  bun: 'عيش برجر',
  buns: 'عيش برجر',
  sesame: 'سمسم',
  laptop: 'لابتوب',
  paper: 'ورق',
  roll: 'رول',
  rolls: 'رولات',
  tissue: 'مناديل',
  tissues: 'مناديل',
  towel: 'فوطة',
  towels: 'فوط',
  sanitizer: 'معقم',
  cleaner: 'منظف',
  bleach: 'كلور',
  trash: 'قمامة',
  garbage: 'قمامة',
  bags: 'أكياس',
  cups: 'أكواب',
  lid: 'غطاء',
  lids: 'أغطية',
  fork: 'شوكة',
  forks: 'شوك',
  spoon: 'ملعقة',
  spoons: 'ملاعق',
  knife: 'سكينة',
  knives: 'سكاكين',
  apron: 'مريلة',
  charcoal: 'فحم',
  gas: 'غاز',
  filter: 'فلتر',
  filters: 'فلاتر',
  pitcher: 'إبريق',
  jug: 'دورق',
  basket: 'سلة',
  bucket: 'جردل',
  pan: 'طاسة',
  pot: 'حلة',
  fillet: 'فيليه',
  shish: 'شيش',
  butchery: 'جزارة',
  shrimps: 'جمبري',
  shrimp: 'جمبري',
  cover: 'بقشره',
  tandoori: 'تندوري',
  paste: 'معجون',
  tempura: 'تمبورا',
  demi: 'ديمي',
  glace: 'جلاس',
  stock: 'مرقة',
  cape: 'كيب',
  bay: 'باي',
  elarosa: 'العروسة',
  cubana: 'كوبانا',
  chateau: 'شاتو',
  granville: 'جرانفيل',
  merlot: 'ميرلو',
  jardin: 'جاردان',
  baron: 'بارون',
  gallon: 'جالون',
  coca: 'كوكا',
  with: 'مع',
  and: 'و',
}

export function translateUnitAr(unit) {
  const u = String(unit || '').trim()
  if (!u) return 'قطعة'
  const lower = u.toLowerCase()
  if (lower === 'pcs' || lower === 'pc' || lower === 'piece') return 'قطعة'
  if (lower === 'kg') return 'كجم'
  if (lower === 'g' || lower === 'gr') return 'جم'
  if (lower === 'l' || lower === 'ltr' || lower === 'liter') return 'لتر'
  if (lower === 'ml') return 'مل'
  if (lower === 'bottle') return 'زجاجة'
  if (lower === 'pack') return 'باكت'
  if (lower === 'box') return 'صندوق'
  if (lower === 'case') return 'كرتونة'
  if (lower.startsWith('case')) return u.replace(/case/i, 'كرتونة').replace(/pcs/i, 'قطعة')
  if (lower.startsWith('box')) return u.replace(/box/i, 'صندوق').replace(/pcs/i, 'قطعة')
  return u
}

export function translateProductNameAr(name) {
  const raw = String(name || '').trim()
  if (!raw) return ''
  // Already contains Arabic characters
  if (/[\u0600-\u06FF]/.test(raw)) return raw
  let out = raw
  for (const [re, ar] of PRODUCT_AR_PHRASES) {
    out = out.replace(re, ar)
  }
  out = out.replace(/\b([A-Za-z]+)\b/g, (w) => PRODUCT_AR_WORDS[w.toLowerCase()] || w)
  return out
}

export const OPERATING_SUPPLIES_SUBS = [
  { id: 'Dinnerware', en: 'Dinnerware', ar: 'أطباق التقديم' },
  { id: 'Glassware', en: 'Glassware', ar: 'الأواني الزجاجية' },
  { id: 'Silverware', en: 'Silverware', ar: 'أدوات المائدة الفضية' },
  { id: 'Table Linen & Accessories', en: 'Table Linen & Accessories', ar: 'مفروشات الطاولات والإكسسوارات' },
  { id: 'Serviceware', en: 'Serviceware', ar: 'أدوات التقديم والخدمة' },
  { id: 'Kitchen Smallwares', en: 'Kitchen Smallwares', ar: 'أدوات المطبخ الصغيرة' },
  { id: 'Bar & Coffee Smallwares', en: 'Bar & Coffee Smallwares', ar: 'أدوات البار والقهوة الصغيرة' },
  { id: 'Uniforms & Workwear', en: 'Uniforms & Workwear', ar: 'الزي الموحد وملابس العمل' },
  { id: 'Cleaning & Hygiene Supplies', en: 'Cleaning & Hygiene Supplies', ar: 'مستلزمات التنظيف والنظافة' },
  { id: 'Packaging & Disposables', en: 'Packaging & Disposables', ar: 'التغليف والمستهلكات' },
]

export const ASSETS_SUBS = [
  { id: 'Kitchen & Refrigeration Equipment', en: 'Kitchen & Refrigeration Equipment', ar: 'معدات المطبخ والتبريد' },
  { id: 'Bar, Coffee & Catering Equipment', en: 'Bar, Coffee & Catering Equipment', ar: 'معدات البار والقهوة والضيافة' },
  { id: 'Furniture & Fixtures', en: 'Furniture & Fixtures', ar: 'الأثاث والتجهيزات' },
  { id: 'POS & IT Equipment', en: 'POS & IT Equipment', ar: 'أجهزة الكاشير وتقنية المعلومات' },
]

const OP_SUB_SET = new Set(OPERATING_SUPPLIES_SUBS.map((s) => s.id))
const ASSET_SUB_SET = new Set(ASSETS_SUBS.map((s) => s.id))

export function classifyOperatingOrAsset(item) {
  const explicit = item?.subCategory || item?.subType || ''
  if (ASSET_SUB_SET.has(explicit) && explicit !== 'All') {
    return { cat: 'Assets', sub: explicit }
  }
  if (OP_SUB_SET.has(explicit) && explicit !== 'All') {
    return { cat: 'Operating Supplies & Smallwares', sub: explicit }
  }

  const cleanSpec = String(item?.spec || '').replace(/tableware\s*(&|and)\s*glassware/gi, '')
  const cleanSub = String(item?.subType || '').replace(/tableware\s*(&|and)\s*glassware/gi, '')
  const n = `${item?.name || ''} ${cleanSpec} ${cleanSub}`.toLowerCase()

  // 1. Assets
  if (/(pos\b|printer|tablet|ipad|router|camera|cctv|network|lock\s*16|rolls?\s*cashier|visa\s*machine|charger\s*cable|power\s*plug|adapter)/.test(n) && !/(cleaner|cleaning|vegetables)/.test(n)) {
    return { cat: 'Assets', sub: 'POS & IT Equipment' }
  }
  if (/(furniture|table\b|chair|sofa|umbrella|lamp\b|lighting|fixture|decor)/.test(n) && !/(table\s*linen|tablecloth|table\s*napkin|table\s*decor|tableware)/.test(n)) {
    return { cat: 'Assets', sub: 'Furniture & Fixtures' }
  }
  if (/(coffee\s*machine|espresso\s*machine|coffee\s*grinder|blender|ice\s*maker|ice\s*crusher|drier\s*machine|juicer|chafing|catering|glass\s*washer|bar\s*equipment)/.test(n) && !/(bag|spray|cleaner|tablet|sponge)/.test(n)) {
    return { cat: 'Assets', sub: 'Bar, Coffee & Catering Equipment' }
  }
  if (/(refrigerat|freezer|fridge\b|oven\b|grill|fryer|range\b|hood\b|salamander|dishwasher\s*machine|glass\s*washer|heater\b|slicer|small\s*equipment|equipment)/.test(n) && !/(bag|spray|cleaner|tablet|sponge|bar\s*equipment)/.test(n)) {
    return { cat: 'Assets', sub: 'Kitchen & Refrigeration Equipment' }
  }

  // 2. Operating Supplies & Smallwares
  if (/(uniform|apron|chef\s*jacket|shirt|sweatshirt|overall|overalls|jumpsuit|cap\b|hairnet|heirnet|workwear)/.test(n)) {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Uniforms & Workwear' }
  }
  if (/(table\s*linen|tablecloth|table\s*napkin|table\s*decor|placemat|coaster|ashtray|folder|bill\s*presenter|candle|blanket|flower\s*vase|salt\s*(&|and)\s*pepper|salt.*mill|pepper.*mill)/.test(n) && !/(filter)/.test(n) || explicit === 'Linen & Textiles') {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Table Linen & Accessories' }
  }
  if (/(fork|knife|knives|spoon|cutlery|silverware|chopstick)/.test(n) && !/(plastic|wood|disposable|bar\s*knife|bar\s*spoon|honey\s*spoon|cutlery\s*box|cutlery\s*jar)/.test(n)) {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Silverware' }
  }
  if (/(glass\s*measure|glass\s*jar\s*for\s*dry|milk\s*pitcher|milk\s*carafe|milk\s*jar|shaker|jigger|measure|muddler|bar\s*spoon|bar\s*strainer|bar\s*knife|bar\s*storage|barware|ice\s*pockets|ice\s*scoop|ice\s*cream\s*scoop|ice\s*bucket|ice\s*tong|champagne\s*(bucket|cooler)|wine\s*stand|garnish\s*box|tea\s*box|honey\s*spoon|citrus\s*squeezer|hawthorne|boston\s*shaker|tamper|knock\s*box|tea\s*pot)/.test(n)) {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Bar & Coffee Smallwares' }
  }
  if (/(burger\s*plate|wings\s*holder|wings\s*plate|nachos\s*plate|tray|pitcher|carafe|jug|cloche|skillet|basket|sauce\s*boat|sugar\s*jar|cutlery\s*jar|cutlery\s*box|serviceware|serving\s*tool)/.test(n) && !/(frying\s*basket|stainless\s*basket|garbage)/.test(n)) {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Serviceware' }
  }
  if (/(glass\b|glasses|goblet|tumbler|hi-?ball|high\s*ball|old\s*fashion|cocktail|martini|wine\s*glass|champagne|beer\s*glass|hurricane|daiquiri|tulip|shot|latte\s*glass)/.test(n)) {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Glassware' }
  }
  if (/(plate|bowl|saucer|dinnerware|porcelain|ceramic|espresso\s*cup|cappuccino|americano|long\s*cup|mug\b|underliner|coffee\s*&\s*tea|wings\s*holder|soup\s*holder|ice\s*cream\s*cup)/.test(n) && !/(foam|paper|plastic|take\s*away|silver\s*plate|420|1135)/.test(n)) {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Dinnerware' }
  }
  if (/(sponge|sponsh|soap|dettol|sanitizer|disinfectant|bactrojell|descaler|dishwasher|d-fence|polish|wipe|wiper|broom|mop|moub|squeegee|squazer|sweeper|duster|glove|tissue|hand\s*paper|air\s*fresh|pest|cleaning|cleaner|hygiene|gel\b|alcohol\s*70|steel\s*brush|garbage\s*basket|change\s*filters)/.test(n) || item?.category === 'Cleaning') {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Cleaning & Hygiene Supplies' }
  }
  if (/(take\s*away|takeaway|foam|container|garbage|trash|bag\b|bags\b|foil|cling|stretch|rolle|roll\s*silver|napkin|napken|straw|tooth\s*pick|skewer|kebab\s*stick|cup\s*one\s*way|cup\s*take|lid|cover|silver\s*plate|silver\s*leaf|plate\s*420|1135|sauce\s*bowl\s*square|gas\s*cyl|charcoal)/.test(n) || item?.category === 'Consumables' || explicit === 'Consumables') {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Packaging & Disposables' }
  }
  if (/(tongs|whisk|strainer|peeler|cutting\s*board|frying\s*basket|stainless\s*basket|kitchen\s*tool|smallware|thermometer|spatula|squeezer\s*bottle|pan\b|pot\b)/.test(n) || explicit === 'Kitchen & Bar Tools') {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Kitchen Smallwares' }
  }
  if (/(tableware)/.test(n) || explicit === 'Tableware & Glassware') {
    return { cat: 'Operating Supplies & Smallwares', sub: 'Dinnerware' }
  }

  return { cat: 'Operating Supplies & Smallwares', sub: 'Kitchen Smallwares' }
}
