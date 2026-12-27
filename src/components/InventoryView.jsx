import React, { useState, useEffect } from 'react'
import * as XLSX from 'xlsx'
import { AlertTriangle, CheckCircle2, Search, Package, Edit3, PlusCircle, Calendar, RotateCcw, Camera, FileText, Trash2, Upload } from 'lucide-react'
import { BRANCHES, CURATED_CATALOG } from '../data/seedData'
import {
  CAIRO_ADDED_DATE,
  classifyPosterItem,
  expandArabicQuery,
  formatPosterDate,
  getBranchItemPhoto,
  getItemAddedDate,
  getSmartItemEmoji,
  isItemPendingName,
  matchesSearchQuery,
  normalizeArabicDigits,
  normalizeSearchText,
  translateProductNameAr,
  OPERATING_SUPPLIES_SUBS,
  ASSETS_SUBS,
  classifyOperatingOrAsset,
} from '../data/inventoryUtils'

export default function InventoryView({
  state,
  branchFilter,
  role,
  lang,
  onBranchChange,
  onLogBreakage,
  onUpdateInitialStock,
  onRenameItem,
  onAddCustomItem,
}) {
  const isAr = lang === 'ar'
  const isOwner = role.id === 'owner'
  const canLogBreakage = role.id === 'manager' || role.id === 'chef' || role.id === 'bartender' || role.id === 'butchery' || role.id === 'owner' || role.id === 'cost_control' || role.id === 'receiving'
  const canEditInitial = role.id === 'manager' || role.id === 'owner' || role.id === 'cost_control' || role.id === 'receiving'

  const activeBranch = branchFilter === 'all' ? 'boho' : branchFilter
  const [ownerBranchPicked, setOwnerBranchPicked] = useState(() => !isOwner || Boolean(branchFilter && branchFilter !== 'all'))
  useEffect(() => {
    if (branchFilter && branchFilter !== 'all') setOwnerBranchPicked(true)
  }, [branchFilter])
  const [invCatOpen, setInvCatOpen] = useState(false)
  const [invCategory, setInvCategory] = useState(() => {
    if (role.allowedCategories?.length) return role.allowedCategories.includes('Food') ? 'Food' : role.allowedCategories[0]
    if (role.id === 'bartender') return 'Drinks'
    if (role.id === 'chef' || role.id === 'butchery') return 'Food'
    return 'Operating Supplies & Smallwares'
  })

  useEffect(() => {
    if (role.allowedCategories?.length) {
      const defCat = role.allowedCategories.includes('Food') ? 'Food' : role.allowedCategories[0]
      setInvCategory(defCat)
      if (defCat === 'Food') setInvFoodSub('Meat & Seafood')
    } else if (role.id === 'bartender') {
      setInvCategory('Drinks')
      setInvDrinkSub('Beverages')
    } else if (role.id === 'chef' || role.id === 'butchery') {
      setInvCategory('Food')
      setInvFoodSub('Meat & Seafood')
    } else setInvCategory('Operating Supplies & Smallwares')
    setInvCatOpen(false)
    setInvSearch('')
    setOnlyNeedsNaming(false)
  }, [role.id, role.allowedCategories])
  const [invFoodSub, setInvFoodSub] = useState('Meat & Seafood')
  const [invDrinkSub, setInvDrinkSub] = useState('Beverages')
  const [invOpSub, setInvOpSub] = useState('Dinnerware')
  const [invAssetSub, setInvAssetSub] = useState('Kitchen & Refrigeration Equipment')
  const [invSearch, setInvSearch] = useState('')
  const [onlyNeedsNaming, setOnlyNeedsNaming] = useState(false)
  const [zoomedItem, setZoomedItem] = useState(null)

  // Breakage / Spoilage Modal state
  const [breakageItem, setBreakageItem] = useState(null)
  const [breakageQty, setBreakageQty] = useState('1')
  const [breakageReason, setBreakageReason] = useState('Broken')
  const [breakageNote, setBreakageNote] = useState('')
  const [breakagePhotoName, setBreakagePhotoName] = useState('')
  const [breakagePhotoDataUrl, setBreakagePhotoDataUrl] = useState('')

  // Item Name / Initial / Restock Edit Modal state
  const [editInitialItem, setEditInitialItem] = useState(null)
  const [editItemName, setEditItemName] = useState('')
  const [editItemSpec, setEditItemSpec] = useState('')
  const [editInitialQty, setEditInitialQty] = useState('')
  const [editInitialDate, setEditInitialDate] = useState(() =>
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ (\d{4})$/, ', $1')
  )

  // Add New Inventory Item Modal state
  const [showAddModal, setShowAddModal] = useState(false)
  const [newName, setNewName] = useState('')
  const [newSpec, setNewSpec] = useState('')
  const [newCategory, setNewCategory] = useState('Operating Supplies & Smallwares')
  const [newSubCategory, setNewSubCategory] = useState('Dinnerware')
  const getSubOptionsForCat = (catId) => {
    if (catId === 'Operating Supplies & Smallwares') {
      return OPERATING_SUPPLIES_SUBS.map((s) => ({ id: s.id, label: isAr ? s.ar : s.en }))
    }
    if (catId === 'Assets') {
      return ASSETS_SUBS.map((s) => ({ id: s.id, label: isAr ? s.ar : s.en }))
    }
    if (catId === 'Drinks') {
      return [
        { id: 'Beverages', label: isAr ? 'مشروبات ومياه' : 'Beverages & Water' },
        { id: 'Alcohol', label: isAr ? 'كحوليات وبيرة' : 'Alcohol & Beer' },
        { id: 'Coffee & Tea', label: isAr ? 'قهوة وشاي' : 'Coffee & Tea' },
        { id: 'Syrups & Juices', label: isAr ? 'سيروب وعصائر' : 'Syrups & Juices' },
        { id: 'Dairy & Eggs', label: isAr ? 'ألبان وحليب' : 'Dairy & Milk' },
      ]
    }
    if (catId === 'Food') {
      return [
        { id: 'Meat & Seafood', label: isAr ? 'لحوم ومأكولات بحرية' : 'Meat & Seafood' },
        { id: 'Produce (Veg & Fruit)', label: isAr ? 'خضار وفواكه' : 'Produce (Veg & Fruit)' },
        { id: 'Dairy & Eggs', label: isAr ? 'ألبان وبيض' : 'Dairy & Eggs' },
        { id: 'Dry, Sauces & Bakery', label: isAr ? 'جاف وصوصات ومخبوزات' : 'Dry, Sauces & Bakery' },
      ]
    }
    return []
  }
  const [newUnit, setNewUnit] = useState('pcs')
  const [newInitialQty, setNewInitialQty] = useState('10')
  const [newAddedDate, setNewAddedDate] = useState(() =>
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ (\d{4})$/, ', $1')
  )
  const [newPhysicalChecked, setNewPhysicalChecked] = useState(false)
  const [newPhotoDataUrl, setNewPhotoDataUrl] = useState('')
  const [addModalMode, setAddModalMode] = useState('single') // 'single' | 'bulk'
  const [bulkAddText, setBulkAddText] = useState('')
  const [bulkAddPhotoName, setBulkAddPhotoName] = useState('')
  const [bulkAddPhotoUrl, setBulkAddPhotoUrl] = useState('')
  const [parsedBulkAddRows, setParsedBulkAddRows] = useState([])

  // Daily Handwritten List (Photo + Free-Text Stock Parser) Modal state
  const [showDailyListModal, setShowDailyListModal] = useState(false)
  const [dailyListPhotoName, setDailyListPhotoName] = useState('')
  const [dailyListPhotoUrl, setDailyListPhotoUrl] = useState('')
  const [dailyListText, setDailyListText] = useState('')
  const [parsedListRows, setParsedListRows] = useState([])
  const [dailyListPhysicalChecked, setDailyListPhysicalChecked] = useState(false)

  const allInvCategories = [
    { id: 'Operating Supplies & Smallwares', label: isAr ? 'المستلزمات التشغيلية والأدوات الصغيرة' : 'Operating Supplies & Smallwares', icon: '🍽️' },
    { id: 'Assets', label: isAr ? 'الأصول والمعدات' : 'Assets', icon: '⚙️' },
    { id: 'Drinks', label: isAr ? 'مشروبات وبار' : 'Bar & Beverages', icon: '🍸' },
    { id: 'Food', label: isAr ? 'مواد غذائية (بوستر)' : 'Food (Kitchen & Poster)', icon: '🥬' },
  ]
  const invCategories = allInvCategories.filter((cat) => {
    if (role.allowedCategories?.length) return role.allowedCategories.includes(cat.id)
    if (role.id === 'bartender') return cat.id === 'Drinks'
    if (role.id === 'chef' || role.id === 'butchery') return cat.id === 'Food'
    // Restaurant Manager, Cost Control Office, and Owner see all categories (Inventory + Food + Bar/Drinks)
    return true
  })

  const getBranchRecords = (bId = activeBranch) => state.inventoryRecords?.[bId] || {}

  const getItemStats = (item, bId = activeBranch) => {
    const rec = getBranchRecords(bId)[item.id]
    const initialQty = rec?.initialQty !== undefined ? Number(rec.initialQty) : Number(item.posterStock?.[bId] ?? item.stockFallback ?? 0)
    const lostQty = Number(rec?.lostQty || 0)
    const availableQty = Math.max(0, Number((initialQty - lostQty).toFixed(3)))
    const addedDate = getItemAddedDate(item, bId, rec)
    return { initialQty, lostQty, availableQty, addedDate }
  }

  const getPosterBranchItems = (bId = activeBranch) =>
    (state.posterSnapshot?.branches?.[bId]?.items || []).map((p) => {
      const cls = classifyPosterItem(p.name, p.poster_category)
      const snapshotDate = formatPosterDate(state.posterSnapshot?.fetched_at_utc)
      const supplyDate = formatPosterDate(p.last_supply_date)
      return {
        id: `POSTER-${p.poster_id}`,
        name: p.name,
        nameAr: translateProductNameAr(p.name),
        spec: `Poster ID #${p.poster_id} · ${cls.cat === 'Food' ? cls.foodSub : cls.cat}${role.canViewPrices && p.prime_cost ? ` · ${p.prime_cost} EGP` : ''}`,
        category: cls.cat,
        subType: cls.cat === 'Food' ? cls.foodSub : cls.cat,
        foodSub: cls.foodSub,
        unit: p.unit,
        emoji: getSmartItemEmoji(cls.cat, cls.foodSub, p.name),
        posterStock: { [bId]: p.poster_stock },
        stockFallback: p.poster_stock,
        isPoster: true,
        lastSupplyDate: p.last_supply_date || '',
        addedDate: supplyDate || snapshotDate || 'Poster Sync',
      }
    })

  const nonFoodCatalog = CURATED_CATALOG.filter((c) => c.category === 'Non-food')
  const curatedFoodDrinks = CURATED_CATALOG.filter((c) => c.category === 'Food' || c.category === 'Drinks' || c.category === 'Cleaning')
  const posterBranchItems = getPosterBranchItems(activeBranch)
  const customBranchItems = (state.customItems || []).filter((c) => c.branchId === activeBranch || c.branchId === 'all')

  const applyItemOverride = (item) => {
    const ov = state.itemOverrides?.[item.id]
    const pendingName = isItemPendingName(item, ov)
    return ov
      ? { ...item, name: ov.name || item.name, spec: ov.spec ?? item.spec, pendingName }
      : { ...item, pendingName }
  }

  const matchesCategory = (item, catId) => {
    if (catId === 'Drinks') {
      const isBarMilk = role.id === 'bartender' && item.category === 'Food' && /\b(milk|lamar)\b/i.test(item.name)
      const isDrink = item.category === 'Drinks' || (item.isPoster && item.category === 'Drinks') || item.subType === 'Drinks' || isBarMilk
      if (!isDrink) return false
      if (invDrinkSub === 'All') return true
      if (isBarMilk) return invDrinkSub === 'Dairy & Eggs'
      return (item.foodSub || item.subType || 'Beverages') === invDrinkSub
    }
    if (catId === 'Food') {
      if (item.isPoster) return item.category === 'Food' && (invFoodSub === 'All' || item.foodSub === invFoodSub)
      return item.category === 'Food' && (invFoodSub === 'All' || !item.foodSub || item.foodSub === invFoodSub)
    }
    if (item.category === 'Food' || item.category === 'Drinks') return false
    const mapped = classifyOperatingOrAsset(item)
    if (catId === 'Operating Supplies & Smallwares') {
      if (mapped.cat !== 'Operating Supplies & Smallwares') return false
      return invOpSub === 'All' || mapped.sub === invOpSub
    }
    if (catId === 'Assets') {
      if (mapped.cat !== 'Assets') return false
      return invAssetSub === 'All' || mapped.sub === invAssetSub
    }
    return item.subType === catId || item.category === catId
  }

  const allCombinedItems = [...customBranchItems, ...nonFoodCatalog, ...curatedFoodDrinks, ...posterBranchItems]
    .filter((c) => !c.onlyBranches || c.onlyBranches.includes(activeBranch))
    .filter((c) => {
      if (role.allowedCategories?.length) {
        return role.allowedCategories.includes(c.category) || role.allowedCategories.includes(c.subType)
      }
      if (role.id === 'bartender') {
        return c.category === 'Drinks' || c.subType === 'Drinks' || (c.category === 'Food' && /\b(milk|lamar)\b/i.test(c.name))
      }
      if (role.id === 'chef') return c.category === 'Food'
      return true
    })
    .map(applyItemOverride)
  const sq = normalizeSearchText(invSearch)
  const unnamedItems = allCombinedItems.filter((c) => c.pendingName && (getItemStats(c).initialQty > 0 || getItemStats(c).lostQty > 0))

  const visibleItems = (onlyNeedsNaming
    ? unnamedItems
    : sq
    ? allCombinedItems
    : invCategory === 'Food'
    ? posterBranchItems.filter((p) => p.category === 'Food' && (invFoodSub === 'All' || p.foodSub === invFoodSub)).map(applyItemOverride)
    : allCombinedItems.filter((it) => matchesCategory(it, invCategory))
  ).filter((c) => {
    const stats = getItemStats(c)
    const isCustom = String(c.id || '').startsWith('CUST-')
    if (!isCustom && stats.initialQty <= 0 && stats.lostQty <= 0 && !sq) return false
    if (!sq) return true
    return matchesSearchQuery(c, invSearch)
  })

  const getCatCount = (cat) => {
    if (cat.id === 'Food') {
      return posterBranchItems.filter((p) => p.category === 'Food' && getItemStats(p).initialQty > 0).length
    }
    return allCombinedItems.filter((it) => matchesCategory(it, cat.id) && (getItemStats(it).initialQty > 0 || getItemStats(it).lostQty > 0)).length
  }

  const branchBreakageLog = (state.breakageLog || []).filter((l) => l.branchId === activeBranch)

  const parseDailyListLines = (rawText) => {
    const lines = String(rawText || '')
      .split(/\r?\n|[;،]+|,(?!\d)/)
      .map((l) => l.replace(/\t+/g, ' ').trim())
      .filter((l) => {
        if (!l) return false
        const low = l.toLowerCase()
        // Skip common Excel/CSV header lines
        if (/^(item|product|name|description|الصنف)\s+(qty|quantity|count|amount|الكمية)/.test(low)) return false
        return true
      })

    const reasonRules = [
      { re: /\b(broken|broke|crack|cracked|shattered|разбит|побил|сломан|كسر|مكسور)\b/i, label: 'Broken' },
      { re: /\b(spoil|spoiled|expired|rotten|bad|испорт|протух|тухл|تالف)\b/i, label: 'Spoiled' },
      { re: /\b(missing|short|lack|не хват|недоста|ناقص)\b/i, label: 'Missing' },
      { re: /\b(lost|утерян|пропал|потеря|مفقود)\b/i, label: 'Lost' },
    ]

    const searchableItems = allCombinedItems

    return lines
      .map((rawLine, idx) => {
        const asciiLine = normalizeArabicDigits(rawLine)
        let reason = 'Broken'
        for (const r of reasonRules) {
          if (r.re.test(asciiLine)) {
            reason = r.label
            break
          }
        }

        const qtyMatch = asciiLine.match(/(\d+(?:[.,]\d+)?)/)
        const qtyLost = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) : 1

        const cleaned = asciiLine
          .toLowerCase()
          .replace(/(\d+(?:[.,]\d+)?)/g, ' ')
          .replace(/\b(kg|g|gr|l|lt|ltr|ml|pcs|pc|pack|packs|box|boxes|btl|bottle|bottles|broken|broke|spoiled|spoil|expired|rotten|missing|lost|short|damaged|кг|гр|л|шт|уп|кор|побилось|разбито|испортилось|не хватает|утеряно)\b/gi, ' ')
          .replace(/(كيلو|كجم|جم|جرام|لتر|مل|حبه|قطعه|علبه|كرتونه|كيس|زجاجه|عبوه|كسر|مكسور|تالف|ناقص|مفقود)/g, ' ')
          .replace(/[-:–—•*.,/()]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()

        if (!cleaned) return null

        const normClean = normalizeSearchText(cleaned)
        const expandedTerms = expandArabicQuery(cleaned)
        const tokens = normClean.split(' ').filter((t) => t.length >= 2)
        let bestItem = null
        let bestScore = 0

        for (const it of searchableItems) {
          const nameLow = normalizeSearchText(it.name)
          const nameArLow = normalizeSearchText(it.nameAr || translateProductNameAr(it.name))
          const specLow = normalizeSearchText(it.spec || '')
          if (nameLow === normClean || (nameArLow && nameArLow === normClean)) {
            bestItem = it
            bestScore = 100
            break
          }
          let score = 0
          if (nameLow.includes(normClean) || normClean.includes(nameLow)) score += 55
          if (nameArLow && (nameArLow.includes(normClean) || normClean.includes(nameArLow))) score += 55
          for (const term of expandedTerms) {
            const nt = normalizeSearchText(term)
            if (nt && nt !== normClean && (nameLow.includes(nt) || (nameArLow && nameArLow.includes(nt)))) {
              score += 40
            }
          }
          for (const tok of tokens) {
            if (nameLow.includes(tok) || (nameArLow && nameArLow.includes(tok)) || specLow.includes(tok)) {
              score += 15
            }
          }
          if (score > 0 && getItemStats(it).initialQty > 0) score += 5
          if (score > bestScore) {
            bestScore = score
            bestItem = it
          }
        }

        if (!bestItem && searchableItems.length > 0) {
          bestItem = searchableItems[0]
        }

        return {
          rowId: `dl-${idx}-${Date.now()}`,
          rawLine,
          itemId: bestItem?.id || '',
          qtyLost: qtyLost > 0 ? qtyLost : 1,
          reason,
          matchedConfidence: bestScore,
        }
      })
      .filter(Boolean)
  }

  const handleExcelOrCsvBreakageUpload = async (file) => {
    if (!file) return
    try {
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const firstSheet = wb.SheetNames[0]
      if (!firstSheet) return
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { header: 1, defval: '' })
      const formattedLines = rows
        .map((r) =>
          (Array.isArray(r) ? r : [])
            .map((cell) => String(cell ?? '').trim())
            .filter(Boolean)
            .join(' ')
        )
        .filter(Boolean)
      const combined = formattedLines.join('\n')
      setDailyListText(combined)
      setParsedListRows(parseDailyListLines(combined))
    } catch (err) {
      console.error('Excel parse error:', err)
    }
  }

  const parseBulkNewItems = (rawText) => {
    const lines = String(rawText || '')
      .split(/\r?\n|[;،]+|,(?!\d)/)
      .map((l) => l.replace(/\t+/g, ' ').trim())
      .filter((l) => {
        if (!l) return false
        const low = l.toLowerCase()
        if (/^(item|product|name|description|الصنف)\s+(qty|quantity|count|amount|unit|الكمية)/.test(low)) return false
        return true
      })

    const defaultCat = invCategories[0]?.id || 'Operating Supplies & Smallwares'
    return lines
      .map((rawLine, idx) => {
        const ascii = normalizeArabicDigits(rawLine)
        const qtyMatch = ascii.match(/(\d+(?:[.,]\d+)?)/)
        const qty = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) : 1
        let unit = 'pcs'
        if (/\b(kg|kilo|كيلو|كجم)\b/i.test(ascii)) unit = 'kg'
        else if (/\b(l|lt|ltr|liter|litre|لتر)\b/i.test(ascii)) unit = 'L'
        else if (/\b(pack|packs|علبه|كيس)\b/i.test(ascii)) unit = 'packs'
        else if (/\b(box|boxes|case|كرتونه)\b/i.test(ascii)) unit = 'box'

        const nameClean = ascii
          .replace(/\b\d+(?:[.,]\d+)?\b/g, ' ')
          .replace(/\b(kg|kilo|g|gr|l|lt|ltr|liter|litre|ml|pcs|pc|piece|pieces|pack|packs|box|boxes|case|btl|bottle|bottles)\b/gi, ' ')
          .replace(/(كيلو|كجم|جم|جرام|لتر|مل|حبه|قطعه|علبه|كرتونه|كيس|زجاجه|عبوه)/g, ' ')
          .replace(/[-:–—•*.,/()]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()

        if (!nameClean) return null

        // Auto-detect best category & subcategory
        let cat = newCategory || defaultCat
        let sub = newSubCategory || getSubOptionsForCat(cat)[0]?.id || ''
        const opGuess = classifyOperatingOrAsset({ name: nameClean })
        if (opGuess && (opGuess.cat === 'Operating Supplies & Smallwares' || opGuess.cat === 'Assets')) {
          if (invCategories.some((c) => c.id === opGuess.cat)) {
            cat = opGuess.cat
            sub = opGuess.sub
          }
        }
        const postGuess = classifyPosterItem(nameClean, '')
        if (postGuess.cat === 'Drinks' && invCategories.some((c) => c.id === 'Drinks')) {
          cat = 'Drinks'
          sub = postGuess.foodSub || 'Beverages'
        } else if (postGuess.cat === 'Food' && postGuess.foodSub !== 'Dry, Sauces & Bakery' && invCategories.some((c) => c.id === 'Food')) {
          cat = 'Food'
          sub = postGuess.foodSub
        }

        return {
          rowId: `ba-${idx}-${Date.now()}`,
          name: nameClean,
          qty: qty > 0 ? qty : 1,
          unit,
          category: cat,
          subCategory: sub,
        }
      })
      .filter(Boolean)
  }

  const handleExcelBulkAddUpload = async (file) => {
    if (!file) return
    try {
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const firstSheet = wb.SheetNames[0]
      if (!firstSheet) return
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { header: 1, defval: '' })
      const formattedLines = rows
        .map((r) =>
          (Array.isArray(r) ? r : [])
            .map((cell) => String(cell ?? '').trim())
            .filter(Boolean)
            .join(' ')
        )
        .filter(Boolean)
      const combined = formattedLines.join('\n')
      setBulkAddText(combined)
      setParsedBulkAddRows(parseBulkNewItems(combined))
    } catch (err) {
      console.error('Excel parse error:', err)
    }
  }

  // Period Totals across visible or non-food + all items for this restaurant
  const branchTotals = allCombinedItems.reduce(
    (acc, item) => {
      const s = getItemStats(item)
      if (s.initialQty > 0 || s.lostQty > 0) {
        acc.initial += s.initialQty
        acc.lost += s.lostQty
        acc.available += s.availableQty
      }
      return acc
    },
    { initial: 0, lost: 0, available: 0 }
  )

  const activeBranchObj = BRANCHES.find((b) => b.id === activeBranch) || BRANCHES[0]
  const branchTitle = isAr ? activeBranchObj.nameAr : activeBranchObj.name
  const activeCatObj = invCategories.find((c) => c.id === invCategory) || invCategories[0]

  const needsBranchPick = isOwner && !ownerBranchPicked

  const isKitchenOrBar = role.id === 'chef' || role.id === 'bartender' || role.id === 'butchery' || Boolean(role.allowedCategories?.length)
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            📦{' '}
            {isKitchenOrBar
              ? isAr
                ? `المخزون · ${branchTitle}`
                : `Stock · ${branchTitle}`
              : isAr
              ? `المخزون والجرد والتوالف · ${branchTitle}`
              : `Inventory & Breakage · ${branchTitle}`}
          </h1>
          <p className="page-subtitle">
            {canLogBreakage
              ? isAr
                ? `مخزون ${branchTitle} · الرصيد الأصلي والتالف والمكسور والمتاح حالياً وتاريخ الإضافة.`
                : `${branchTitle} · Track Initial stock, Period Breakage/Spoilage/Loss, Available Now, and Added Date.`
              : isAr
              ? `مخزون ${branchTitle} · الرصيد الأصلي والتالف والمتاح حالياً وتاريخ الإضافة.`
              : `${branchTitle} · Initial vs Lost vs Available stock and Added Dates.`}
          </p>
        </div>
        <div className="inv-action-row">
          {(role.id === 'manager' || role.id === 'receiving' || role.id === 'cost_control') && !needsBranchPick && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setNewName('')
                setNewSpec('')
                setNewCategory(invCategory)
                const activeSub =
                  invCategory === 'Operating Supplies & Smallwares'
                    ? invOpSub
                    : invCategory === 'Assets'
                    ? invAssetSub
                    : invCategory === 'Drinks'
                    ? invDrinkSub
                    : invFoodSub
                setNewSubCategory(activeSub || getSubOptionsForCat(invCategory)[0]?.id || '')
                setNewUnit('pcs')
                setNewInitialQty('10')
                setNewAddedDate(activeBranch === 'cairo' ? CAIRO_ADDED_DATE : new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ (\d{4})$/, ', $1'))
                setNewPhotoDataUrl('')
                setAddModalMode('single')
                setBulkAddText('')
                setBulkAddPhotoName('')
                setBulkAddPhotoUrl('')
                setParsedBulkAddRows([])
                setShowAddModal(true)
              }}
            >
              <PlusCircle size={15} /> {isAr ? 'إضافة صنف' : 'Add New Item'}
            </button>
          )}
          {canLogBreakage && !needsBranchPick && (
            <button
              type="button"
              className="btn btn-outline"
              style={{ borderColor: '#0e3a2a', color: '#0e3a2a', fontWeight: 700 }}
              onClick={() => {
                setDailyListPhotoName('')
                setDailyListPhotoUrl('')
                setDailyListText('')
                setParsedListRows([])
                setDailyListPhysicalChecked(false)
                setShowDailyListModal(true)
              }}
            >
              <FileText size={15} />{' '}
              {isAr ? 'الهالك اليومي (صورة/نص)' : 'Daily Loss (Photo / Text)'}
            </button>
          )}
        </div>
      </div>

      {needsBranchPick ? (
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#0e3a2a', marginBottom: 10 }}>
            {isAr
              ? 'الخطوة ١: اختر المطعم لعرض المخزون وسجل التوالف'
              : 'Step 1: Choose a restaurant to inspect its inventory & breakage log'}
          </div>
          <div className="inv-branch-grid">
            {BRANCHES.map((b) => {
              const bNonFoodCount = nonFoodCatalog.filter((c) => getItemStats(c, b.id).initialQty > 0).length
              const bPosterCount = (state.posterSnapshot?.branches?.[b.id]?.items || []).filter((p) => p.poster_stock > 0).length
              const bLost = (state.breakageLog || []).filter((l) => l.branchId === b.id).reduce((s, l) => s + Number(l.qtyLost || 0), 0)
              return (
                <button
                  key={b.id}
                  type="button"
                  className="inv-branch-card"
                  onClick={() => {
                    onBranchChange(b.id)
                    setOwnerBranchPicked(true)
                    setInvCatOpen(false)
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ color: '#0e3a2a', fontSize: 15 }}>🏪 {b.name}</strong>
                    <span style={{ color: '#0e3a2a', fontWeight: 700 }}>→</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#526359', marginTop: 5 }}>
                    {isAr
                      ? `📍 ${b.city} · ${bNonFoodCount} مستلزمات ومعدات + ${bPosterCount} أكل ومشروبات`
                      : `📍 ${b.city} · ${bNonFoodCount} equipment/supplies + ${bPosterCount} food/bar`}
                  </div>
                  <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {bLost > 0 && (
                      <span className="pill pill-amber" style={{ fontSize: 11 }}>⚠️ Period Lost: −{bLost}</span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <>
          {isOwner && (
            <div className="inv-active-branch-bar">
              <div>
                <strong style={{ fontSize: 15 }}>🏪 {branchTitle}</strong>
                <div style={{ fontSize: 12, opacity: 0.88, marginTop: 2 }}>
                  📍 {activeBranchObj.city}
                </div>
              </div>
              <button
                type="button"
                className="inv-change-branch-btn"
                onClick={() => {
                  setOwnerBranchPicked(false)
                  setInvCatOpen(false)
                  setInvSearch('')
                }}
              >
                ← Change Restaurant
              </button>
            </div>
          )}

          {/* Category Picker + Search */}
          <div className="inv-picker-wrap" style={{ marginBottom: 12 }}>
            <button
              type="button"
              className="inv-picker-card"
              onClick={() => setInvCatOpen((v) => !v)}
            >
              <div style={{ minWidth: 0 }}>
                <div className="inv-picker-eyebrow">{isAr ? 'الفئة' : 'Category'}</div>
                <strong style={{ color: '#0e3a2a', fontSize: 15, display: 'block' }}>
                  {activeCatObj.icon} {activeCatObj.label}
                </strong>
                <div style={{ fontSize: 11.5, color: '#526359', marginTop: 2 }}>
                  {getCatCount(activeCatObj)} {isAr ? 'صنف مسجل' : 'items recorded'}
                </div>
              </div>
              <span className="inv-picker-chevron">
                {invCatOpen
                  ? isAr ? '▲ إغلاق' : '▲ Close'
                  : isAr ? 'اختر الفئة ▾' : 'Choose Category ▾'}
              </span>
            </button>

            {invCatOpen && (
              <div className="inv-picker-menu">
                {invCategories.map((cat) => {
                  const count = getCatCount(cat)
                  const isActive = invCategory === cat.id
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`inv-picker-option ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        setInvCategory(cat.id)
                        setOnlyNeedsNaming(false)
                        setInvCatOpen(false)
                      }}
                    >
                      <span>{cat.icon} <b>{cat.label}</b></span>
                      <span style={{ fontSize: 12, opacity: 0.85 }}>({count})</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="inv-search-wrap">
            <Search size={16} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#526359' }} />
            <input
              className="inv-search-input"
              style={{ paddingLeft: 38 }}
              placeholder={isAr ? 'ابحث باسم الصنف أو الفئة...' : 'Search item or category across this restaurant...'}
              value={invSearch}
              onChange={(e) => {
                setInvSearch(e.target.value)
                if (e.target.value) setOnlyNeedsNaming(false)
              }}
            />
            {invSearch && (
              <button
                type="button"
                className="inv-search-clear"
                onClick={() => setInvSearch('')}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          {(role.id === 'manager' || role.id === 'owner') && unnamedItems.length > 0 && (
            <div
              className="notice notice-amber"
              style={{ marginBottom: 14, justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}
            >
              <div>
                <strong>
                  📝 {unnamedItems.length} item(s) pending name in {branchTitle}
                </strong>
                <div style={{ fontSize: 12.5 }}>
                  Quantities are recorded. Restaurant Manager can open any photo card and click <strong>Set Name</strong>.
                </div>
              </div>
              <button
                type="button"
                className={`btn ${onlyNeedsNaming ? 'btn-primary' : 'btn-outline'}`}
                style={{ minHeight: 34, fontSize: 12.5 }}
                onClick={() => setOnlyNeedsNaming((v) => !v)}
              >
                {onlyNeedsNaming ? 'Show All Categories' : `Show Needs Naming (${unnamedItems.length})`}
              </button>
            </div>
          )}

          {!sq && invCategory === 'Operating Supplies & Smallwares' && (
            <div className="inv-subcat-bar">
              <div className="inv-subcat-label">{isAr ? 'الفئات الفرعية للمستلزمات والأدوات:' : 'Operating Supplies & Smallwares:'}</div>
              <div className="inv-subcat-grid">
                {OPERATING_SUPPLIES_SUBS.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    className={`inv-subcat-btn ${invOpSub === sub.id ? 'active' : ''}`}
                    onClick={() => setInvOpSub(sub.id)}
                  >
                    {isAr ? sub.ar : sub.en}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!sq && invCategory === 'Assets' && (
            <div className="inv-subcat-bar">
              <div className="inv-subcat-label">{isAr ? 'الفئات الفرعية للأصول والمعدات:' : 'Assets Subcategory:'}</div>
              <div className="inv-subcat-grid">
                {ASSETS_SUBS.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    className={`inv-subcat-btn ${invAssetSub === sub.id ? 'active' : ''}`}
                    onClick={() => setInvAssetSub(sub.id)}
                  >
                    {isAr ? sub.ar : sub.en}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!sq && invCategory === 'Drinks' && (
            <div className="inv-subcat-bar">
              <div className="inv-subcat-label">{isAr ? 'فئات البار والمشروبات:' : 'Bar & Drinks Subcategory:'}</div>
              <div className="inv-subcat-grid">
                {[
                  { id: 'Beverages', label: isAr ? '🥤 مشروبات ومياه' : '🥤 Beverages & Water' },
                  { id: 'Alcohol', label: isAr ? '🍷 كحوليات وبيرة' : '🍷 Alcohol & Beer' },
                  { id: 'Coffee & Tea', label: isAr ? '☕ قهوة وشاي' : '☕ Coffee & Tea' },
                  { id: 'Syrups & Juices', label: isAr ? '🍋 سيروب وعصائر' : '🍋 Syrups & Juices' },
                  { id: 'Dairy & Eggs', label: isAr ? '🧀 ألبان وحليب' : '🧀 Dairy & Milk' },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    className={`inv-subcat-btn ${invDrinkSub === sub.id ? 'active' : ''}`}
                    onClick={() => setInvDrinkSub(sub.id)}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!sq && invCategory === 'Food' && (
            <div className="inv-subcat-bar">
              <div className="inv-subcat-label">{isAr ? 'فئات المطبخ والأكل:' : 'Food Subcategory:'}</div>
              <div className="inv-subcat-grid">
                {[
                  { id: 'Meat & Seafood', label: isAr ? '🥩 لحوم ومأكولات بحرية' : '🥩 Meat & Seafood' },
                  { id: 'Produce (Veg & Fruit)', label: isAr ? '🥬 خضار وفواكه' : '🥬 Produce (Veg & Fruit)' },
                  { id: 'Dairy & Eggs', label: isAr ? '🧀 ألبان وبيض' : '🧀 Dairy & Eggs' },
                  { id: 'Dry, Sauces & Bakery', label: isAr ? '🧂 جاف وصوصات ومخبوزات' : '🧂 Dry, Sauces & Bakery' },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    className={`inv-subcat-btn ${invFoodSub === sub.id ? 'active' : ''}`}
                    onClick={() => setInvFoodSub(sub.id)}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Items Grid */}
          {visibleItems.length === 0 ? (
            <div className="card" style={{ color: '#526359', fontSize: 13.5 }}>
              No items found in "{activeCatObj.label}" for {branchTitle}.
            </div>
          ) : (
            <div className="inv-items-grid">
              {visibleItems.map((item) => {
                const imgSrc = getBranchItemPhoto(item, activeBranch)
                const stats = getItemStats(item)
                return (
                  <div key={item.id} className="inv-item-card" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                    <div
                      style={{ cursor: 'pointer' }}
                      onClick={() => setZoomedItem({ ...item, imgSrc, stats })}
                      title="Tap to enlarge"
                    >
                      <div className="inv-item-media" style={{ width: '100%', height: 140 }}>
                        {imgSrc ? (
                          <img src={imgSrc} alt={item.name} loading="lazy" />
                        ) : (
                          <span style={{ fontSize: 40 }}>{item.emoji || '📦'}</span>
                        )}
                      </div>
                      <div className="inv-item-body" style={{ flexDirection: 'column', gap: 6 }}>
                        <div>
                          {item.pendingName && (
                            <span className="pill pill-amber" style={{ fontSize: 10.5, marginBottom: 4, display: 'inline-flex' }}>
                              ⚠️ {isAr ? 'بانتظار التسمية (المدير)' : 'Needs Name (Manager to fill)'}
                            </span>
                          )}
                          <strong style={{ fontSize: 14, color: '#0e3a2a', display: 'block' }}>
                            {isAr ? item.nameAr || item.name : item.name}
                          </strong>
                          <div style={{ fontSize: 11.5, color: '#526359', marginTop: 2 }}>{item.spec}</div>
                        </div>

                        {/* Added Date Badge */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: '#3f5749', fontWeight: 600 }}>
                          <Calendar size={12} />
                          <span>{isAr ? 'تاريخ الإضافة:' : 'Added:'} <b>{stats.addedDate}</b></span>
                        </div>

                        {/* 3-Column Inventory Accounting: Initial | Lost | Available */}
                        <div className="inv-accounting-row">
                          <div className="inv-acc-cell">
                            <span>{isAr ? 'الأصلي' : 'Initial'}</span>
                            <strong>{stats.initialQty}</strong>
                          </div>
                          <div className={`inv-acc-cell ${stats.lostQty > 0 ? 'lost' : ''}`}>
                            <span>{isAr ? 'مفقود' : 'Lost'}</span>
                            <strong>{stats.lostQty > 0 ? `−${stats.lostQty}` : '0'}</strong>
                          </div>
                          <div className="inv-acc-cell avail">
                            <span>{isAr ? 'المتاح' : 'Available'}</span>
                            <strong>{stats.availableQty} {item.unit}</strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    {(canLogBreakage || canEditInitial) && (
                      <div style={{ padding: '0 12px 12px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {canLogBreakage && (
                          <button
                            type="button"
                            className="btn btn-danger-outline"
                            style={{ flex: '1 1 120px', minHeight: 34, fontSize: 12, padding: '0 10px' }}
                            onClick={() => {
                              setBreakageItem({ ...item, stats })
                              setBreakageQty('1')
                              setBreakageReason('Broken')
                              setBreakageNote('')
                            }}
                          >
                            ⚠️ {isAr ? 'تسجيل كسر / فقد' : 'Log Breakage / Loss'}
                          </button>
                        )}
                        {canEditInitial && (
                          <button
                            type="button"
                            className={`btn ${item.pendingName ? 'btn-primary' : 'btn-outline'}`}
                            style={{ minHeight: 34, fontSize: 12, padding: '0 10px' }}
                            onClick={() => {
                              setEditInitialItem({ ...item, stats })
                              setEditItemName(item.pendingName ? '' : item.name || '')
                              setEditItemSpec(item.spec || '')
                              setEditInitialQty(String(stats.initialQty))
                              setEditInitialDate(stats.addedDate)
                            }}
                            title={isAr ? 'تعديل الاسم والرصيد والتاريخ' : 'Edit Item Name, Stock & Date'}
                          >
                            <Edit3 size={13} />{' '}
                            {item.pendingName
                              ? isAr ? 'تسمية' : 'Set Name'
                              : isAr ? 'تعديل الاسم' : 'Edit / Rename'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* Period Breakage & Spoilage Ledger */}
          <div className="card" style={{ marginTop: 18 }}>
            <div className="card-title">
              <span>⚠️ {isAr ? `سجل التوالف والمكسورات للفترة · ${branchTitle}` : `Period Breakage, Spoilage & Loss Log · ${branchTitle}`}</span>
              <span className={`pill ${branchBreakageLog.length > 0 ? 'pill-amber' : 'pill-gray'}`}>
                {branchBreakageLog.length} {isAr ? 'سجل' : 'records'}
              </span>
            </div>
            {branchBreakageLog.length === 0 ? (
              <div style={{ fontSize: 13, color: '#526359' }}>
                {isAr
                  ? 'لا توجد سجلات كسر أو تلف لهذه الفترة بعد. استخدم زر «تسجيل كسر / فقد» على أي صنف أعلاه.'
                  : 'No breakage, spoilage or loss recorded for this period yet. Use "Log Breakage / Loss" on any item above.'}
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{isAr ? 'التاريخ / الوقت' : 'Date / Time'}</th>
                      <th>{isAr ? 'الصنف' : 'Item'}</th>
                      <th>{isAr ? 'الكمية المفقودة' : 'Lost Qty'}</th>
                      <th>{isAr ? 'السبب' : 'Reason'}</th>
                      <th>{isAr ? 'ملاحظة' : 'Note'}</th>
                      <th>{isAr ? 'بواسطة' : 'Reported By'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {branchBreakageLog.map((l) => (
                      <tr key={l.id}>
                        <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{l.date} {l.time}</td>
                        <td><strong>{l.itemName}</strong></td>
                        <td><span className="pill pill-red">−{l.qtyLost} {l.unit}</span></td>
                        <td><span className="pill pill-amber">{l.reason}</span></td>
                        <td style={{ fontSize: 12.5, color: '#526359' }}>{l.note || '—'}</td>
                        <td style={{ fontSize: 12.5 }}>{l.reportedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Enlarged Photo & Accounting Modal */}
      {zoomedItem && (
        <div className="modal-backdrop" onClick={() => setZoomedItem(null)}>
          <div className="modal-box" style={{ maxWidth: 480, padding: 0, overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ width: '100%', maxHeight: 320, background: '#f4f7f3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {zoomedItem.imgSrc ? (
                <img src={zoomedItem.imgSrc} alt={zoomedItem.name} style={{ width: '100%', maxHeight: 320, objectFit: 'contain' }} />
              ) : (
                <span style={{ fontSize: 72, padding: 30 }}>{zoomedItem.emoji || '📦'}</span>
              )}
            </div>
            <div style={{ padding: 18 }}>
              <strong style={{ fontSize: 18, color: '#0e3a2a', display: 'block' }}>
                {isAr ? zoomedItem.nameAr || zoomedItem.name : zoomedItem.name}
              </strong>
              <div style={{ fontSize: 13, color: '#526359', marginTop: 4 }}>{zoomedItem.spec}</div>
              <div style={{ fontSize: 12.5, color: '#3f5749', marginTop: 8, fontWeight: 600 }}>
                📅 {isAr ? 'تاريخ الإضافة للمخزون:' : 'Added to Inventory:'} <b>{zoomedItem.stats.addedDate}</b>
              </div>
              <div className="inv-accounting-row" style={{ marginTop: 12 }}>
                <div className="inv-acc-cell">
                  <span>{isAr ? 'الأصلي' : 'Initial'}</span>
                  <strong>{zoomedItem.stats.initialQty}</strong>
                </div>
                <div className={`inv-acc-cell ${zoomedItem.stats.lostQty > 0 ? 'lost' : ''}`}>
                  <span>{isAr ? 'مفقود / مكسور' : 'Lost / Broken'}</span>
                  <strong>{zoomedItem.stats.lostQty > 0 ? `−${zoomedItem.stats.lostQty}` : '0'}</strong>
                </div>
                <div className="inv-acc-cell avail">
                  <span>{isAr ? 'المتاح الآن' : 'Available Now'}</span>
                  <strong>{zoomedItem.stats.availableQty} {zoomedItem.unit}</strong>
                </div>
              </div>
              <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setZoomedItem(null)}>
                  ✕ {isAr ? 'إغلاق' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Log Breakage / Spoilage / Loss Modal */}
      {breakageItem && (
        <div className="modal-backdrop" onClick={() => setBreakageItem(null)}>
          <div className="modal-box" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, fontSize: 19, color: '#b42318' }}>
              ⚠️ Log Breakage / Spoilage / Loss
            </h2>
            <p className="page-subtitle" style={{ marginBottom: 14 }}>
              <strong>{breakageItem.name}</strong> · Initial: <b>{breakageItem.stats.initialQty}</b> · Already Lost: <b>{breakageItem.stats.lostQty}</b> · Available: <b>{breakageItem.stats.availableQty} {breakageItem.unit}</b>
            </p>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                Quantity Broken / Spoiled / Lost ({breakageItem.unit}):
              </label>
              <div className="stepper-box" style={{ width: '100%', justifyContent: 'space-between' }}>
                <button type="button" className="stepper-btn" onClick={() => setBreakageQty((v) => String(Math.max(1, Number(v || 1) - 1)))}>−</button>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  className="stepper-val"
                  value={breakageQty}
                  onChange={(e) => setBreakageQty(e.target.value)}
                />
                <button type="button" className="stepper-btn plus" onClick={() => setBreakageQty((v) => String(Number(v || 0) + 1))}>+</button>
              </div>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Reason:</label>
              <div className="chip-row">
                {['Broken', 'Spoiled', 'Damaged', 'Lost'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`chip-btn ${breakageReason === r ? 'active' : ''}`}
                    onClick={() => setBreakageReason(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                {isAr ? 'ملاحظة (اختياري):' : 'Note (optional):'}
              </label>
              <input
                className="input"
                style={{ width: '100%' }}
                placeholder={isAr ? 'مثال: سقط أثناء الخدمة / منتهي الصلاحية...' : 'e.g. Dropped during dinner service / expired...'}
                value={breakageNote}
                onChange={(e) => setBreakageNote(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                {isAr ? 'إرفاق صورة للكسر / التلف (اختياري):' : 'Attach Photo of Breakage / Loss (optional):'}
              </label>
              <label className="btn btn-outline" style={{ width: '100%', cursor: 'pointer', justifyContent: 'center' }}>
                <Camera size={16} />{' '}
                {breakagePhotoName
                  ? `📷 ${breakagePhotoName}`
                  : isAr
                  ? 'التقاط أو رفع صورة'
                  : 'Upload / Take Photo'}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    setBreakagePhotoName(file.name)
                    const reader = new FileReader()
                    reader.onload = () => setBreakagePhotoDataUrl(String(reader.result || ''))
                    reader.readAsDataURL(file)
                  }}
                />
              </label>
              {breakagePhotoDataUrl && (
                <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img
                    src={breakagePhotoDataUrl}
                    alt={breakagePhotoName}
                    style={{ maxHeight: 110, borderRadius: 8, border: '1px solid var(--border)' }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ minHeight: 28, fontSize: 12 }}
                    onClick={() => {
                      setBreakagePhotoName('')
                      setBreakagePhotoDataUrl('')
                    }}
                  >
                    {isAr ? 'حذف' : 'Remove'}
                  </button>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setBreakageItem(null)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: '#b42318' }}
                disabled={!Number(breakageQty) || Number(breakageQty) <= 0}
                onClick={() => {
                  onLogBreakage({
                    branchId: activeBranch,
                    item: breakageItem,
                    qtyLost: Number(breakageQty),
                    reason: breakageReason,
                    note: breakageNote.trim(),
                    photoName: breakagePhotoName,
                    photoDataUrl: breakagePhotoDataUrl,
                  })
                  setBreakagePhotoName('')
                  setBreakagePhotoDataUrl('')
                  setBreakageItem(null)
                }}
              >
                {isAr ? `حفظ الفقد (−${breakageQty} ${breakageItem.unit})` : `Save Loss (−${breakageQty} ${breakageItem.unit})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Item Name, Initial Stock & Added Date Modal */}
      {editInitialItem && (
        <div className="modal-backdrop" onClick={() => setEditInitialItem(null)}>
          <div className="modal-box" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, fontSize: 19, color: '#0e3a2a' }}>
              ✏️ {editInitialItem.pendingName ? 'Assign Name to Unnamed Item' : 'Edit Item Name, Stock & Added Date'}
            </h2>
            {getBranchItemPhoto(editInitialItem, activeBranch) && (
              <div style={{ marginBottom: 12, textAlign: 'center', background: '#f4f7f3', borderRadius: 10, padding: 8 }}>
                <img
                  src={getBranchItemPhoto(editInitialItem, activeBranch)}
                  alt={editInitialItem.name}
                  style={{ maxHeight: 160, borderRadius: 8, objectFit: 'contain' }}
                />
              </div>
            )}
            <p className="page-subtitle" style={{ marginBottom: 14 }}>
              <strong>{editInitialItem.name}</strong> ({editInitialItem.unit}) · Current Lost: <b>{editInitialItem.stats.lostQty}</b>
            </p>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                Item Name *:
              </label>
              <input
                type="text"
                className="input"
                style={{ width: '100%', fontWeight: 600 }}
                placeholder="Type real item name here..."
                value={editItemName}
                onChange={(e) => setEditItemName(e.target.value)}
                autoFocus
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                Specification / Details:
              </label>
              <input
                type="text"
                className="input"
                style={{ width: '100%' }}
                value={editItemSpec}
                onChange={(e) => setEditItemSpec(e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                  Initial Count ({editInitialItem.unit}):
                </label>
                <input
                  type="number"
                  className="input"
                  style={{ width: '100%', fontWeight: 700, fontSize: 15 }}
                  value={editInitialQty}
                  onChange={(e) => setEditInitialQty(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                  Added Date:
                </label>
                <input
                  type="text"
                  className="input"
                  style={{ width: '100%' }}
                  value={editInitialDate}
                  onChange={(e) => setEditInitialDate(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setEditInitialItem(null)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!editItemName.trim()}
                onClick={() => {
                  if (onRenameItem && (editItemName.trim() !== editInitialItem.name || editItemSpec.trim() !== (editInitialItem.spec || ''))) {
                    onRenameItem({
                      itemId: editInitialItem.id,
                      newName: editItemName.trim(),
                      newSpec: editItemSpec.trim(),
                    })
                  }
                  onUpdateInitialStock({
                    branchId: activeBranch,
                    item: editInitialItem,
                    initialQty: Math.max(0, Number(editInitialQty || 0)),
                    addedDate: editInitialDate.trim() || CAIRO_ADDED_DATE,
                  })
                  setEditInitialItem(null)
                }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Inventory Item Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div
            className="modal-box"
            style={{ maxWidth: addModalMode === 'bulk' ? 760 : 480, width: '95%', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 19, color: '#0e3a2a' }}>
                ➕ {isAr ? 'إضافة صنف للمخزون · ' : 'Add Inventory Item · '}{branchTitle}
              </h2>
              <button type="button" className="btn btn-outline" style={{ minHeight: 32, padding: '4px 10px' }} onClick={() => setShowAddModal(false)}>
                ✕
              </button>
            </div>
            <p className="page-subtitle" style={{ marginBottom: 12 }}>
              {isAr
                ? 'أضف صنفاً واحداً أو الصق قائمة / ملف Excel / صورة لإضافة عدة أصناف دفعة واحدة.'
                : `Add a single item or import a full list (text / Excel / photo) into ${branchTitle} inventory.`}
            </p>

            {/* Mode Switcher: Single Item vs Bulk List */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn ${addModalMode === 'single' ? 'btn-primary' : 'btn-outline'}`}
                style={{ minHeight: 36, fontSize: 13 }}
                onClick={() => setAddModalMode('single')}
              >
                ➕ {isAr ? 'صنف واحد' : 'Single Item'}
              </button>
              <button
                type="button"
                className={`btn ${addModalMode === 'bulk' ? 'btn-primary' : 'btn-outline'}`}
                style={{ minHeight: 36, fontSize: 13 }}
                onClick={() => setAddModalMode('bulk')}
              >
                📋 {isAr ? 'إضافة قائمة (نص / إكسل / صورة)' : 'Bulk List (Text / Excel / Photo)'}
              </button>
            </div>

            {addModalMode === 'bulk' ? (
              <div>
                {/* 1. Excel / CSV or Photo Upload */}
                <div className="card" style={{ marginBottom: 12, padding: 12, background: 'var(--bg-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong style={{ fontSize: 13.5 }}>
                        {isAr ? '١. استيراد ملف Excel / CSV أو صورة القائمة' : '1. Upload Excel / CSV or Paper List Photo'}
                      </strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {isAr
                          ? 'ارفع ملف Excel لتعبئة الأصناف تلقائياً، أو أرفق صورة الورقة كمرجع.'
                          : 'Upload .xlsx / .csv to auto-create items, or attach a photo of your handwritten list.'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <label className="btn btn-outline" style={{ cursor: 'pointer', minHeight: 36, borderColor: '#0e3a2a', color: '#0e3a2a', fontWeight: 700 }}>
                        <Upload size={16} /> {isAr ? 'استيراد Excel / CSV' : 'Import Excel / CSV'}
                        <input
                          type="file"
                          accept=".xlsx,.xls,.csv,.tsv,.txt"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (file) handleExcelBulkAddUpload(file)
                            e.target.value = ''
                          }}
                        />
                      </label>
                      <label className="btn btn-outline" style={{ cursor: 'pointer', minHeight: 36 }}>
                        <Camera size={16} /> {bulkAddPhotoName ? `📷 ${bulkAddPhotoName}` : isAr ? 'رفع صورة' : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            setBulkAddPhotoName(file.name)
                            const reader = new FileReader()
                            reader.onload = () => setBulkAddPhotoUrl(String(reader.result || ''))
                            reader.readAsDataURL(file)
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  {bulkAddPhotoUrl && (
                    <div style={{ marginTop: 10, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <img
                        src={bulkAddPhotoUrl}
                        alt={bulkAddPhotoName}
                        style={{ maxHeight: 150, borderRadius: 8, border: '1px solid var(--border)' }}
                      />
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ minHeight: 30, fontSize: 12 }}
                        onClick={() => {
                          setBulkAddPhotoName('')
                          setBulkAddPhotoUrl('')
                        }}
                      >
                        Remove photo
                      </button>
                    </div>
                  )}
                </div>

                {/* 2. Paste / Type Items */}
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                    {isAr ? '٢. الصق القائمة أو اكتب الأصناف الجديدة:' : '2. Paste from Excel / Notes or type new items (auto-parses live):'}
                  </label>
                  <textarea
                    className="textarea"
                    rows={5}
                    style={{
                      width: '100%',
                      minHeight: 140,
                      padding: '10px 12px',
                      fontFamily: 'inherit',
                      fontSize: 14,
                      lineHeight: 1.5,
                      boxSizing: 'border-box',
                    }}
                    placeholder={'Examples:\nWine Glass 24 pcs\nOld Fashion\t18\tpcs\nBlack Apron 12, Soup Spoon 30'}
                    value={bulkAddText}
                    onChange={(e) => {
                      const val = e.target.value
                      setBulkAddText(val)
                      setParsedBulkAddRows(val.trim() ? parseBulkNewItems(val) : [])
                    }}
                  />
                </div>

                {/* 3. Preview Table */}
                {parsedBulkAddRows.length > 0 && (
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6, color: '#0e3a2a' }}>
                      3. {isAr ? `الأصناف الجاهزة للإضافة (${parsedBulkAddRows.length}):` : `Items Ready to Add (${parsedBulkAddRows.length}):`}
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Item Name</th>
                            <th>Category</th>
                            <th>Subcategory</th>
                            <th>Qty</th>
                            <th>Unit</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {parsedBulkAddRows.map((row, idx) => (
                            <tr key={row.rowId}>
                              <td>
                                <input
                                  type="text"
                                  className="input"
                                  style={{ minWidth: 140, fontSize: 12.5, fontWeight: 700 }}
                                  value={row.name}
                                  onChange={(e) => {
                                    const next = [...parsedBulkAddRows]
                                    next[idx] = { ...row, name: e.target.value }
                                    setParsedBulkAddRows(next)
                                  }}
                                />
                              </td>
                              <td>
                                <select
                                  className="input"
                                  style={{ fontSize: 12 }}
                                  value={row.category}
                                  onChange={(e) => {
                                    const nextCat = e.target.value
                                    const opts = getSubOptionsForCat(nextCat)
                                    const next = [...parsedBulkAddRows]
                                    next[idx] = { ...row, category: nextCat, subCategory: opts[0]?.id || '' }
                                    setParsedBulkAddRows(next)
                                  }}
                                >
                                  {invCategories.map((c) => (
                                    <option key={c.id} value={c.id}>{c.label}</option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <select
                                  className="input"
                                  style={{ fontSize: 12 }}
                                  value={row.subCategory}
                                  onChange={(e) => {
                                    const next = [...parsedBulkAddRows]
                                    next[idx] = { ...row, subCategory: e.target.value }
                                    setParsedBulkAddRows(next)
                                  }}
                                >
                                  {getSubOptionsForCat(row.category).map((s) => (
                                    <option key={s.id} value={s.id}>{s.label}</option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  className="input"
                                  style={{ width: 68, fontWeight: 700 }}
                                  value={row.qty}
                                  onChange={(e) => {
                                    const next = [...parsedBulkAddRows]
                                    next[idx] = { ...row, qty: e.target.value }
                                    setParsedBulkAddRows(next)
                                  }}
                                />
                              </td>
                              <td>
                                <select
                                  className="input"
                                  style={{ fontSize: 12 }}
                                  value={row.unit}
                                  onChange={(e) => {
                                    const next = [...parsedBulkAddRows]
                                    next[idx] = { ...row, unit: e.target.value }
                                    setParsedBulkAddRows(next)
                                  }}
                                >
                                  <option value="pcs">pcs</option>
                                  <option value="kg">kg</option>
                                  <option value="L">L</option>
                                  <option value="packs">packs</option>
                                  <option value="box">box</option>
                                </select>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  style={{ minHeight: 28, padding: '2px 6px' }}
                                  onClick={() => setParsedBulkAddRows(parsedBulkAddRows.filter((_, i) => i !== idx))}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setShowAddModal(false)}>Cancel</button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={parsedBulkAddRows.length === 0}
                    onClick={() => {
                      for (const row of parsedBulkAddRows) {
                        if (!row.name.trim()) continue
                        const chosenSub = row.subCategory || getSubOptionsForCat(row.category)[0]?.id || row.category
                        if (onAddCustomItem) {
                          onAddCustomItem({
                            branchId: activeBranch,
                            name: row.name.trim(),
                            spec: `${chosenSub} · Added via Bulk List${bulkAddPhotoName ? ` (${bulkAddPhotoName})` : ''}`,
                            category: row.category === 'Food' || row.category === 'Drinks' ? row.category : 'Non-food',
                            subType: chosenSub,
                            subCategory: chosenSub,
                            foodSub: row.category === 'Food' || row.category === 'Drinks' ? chosenSub : undefined,
                            unit: row.unit || 'pcs',
                            initialQty: Math.max(0, Number(row.qty || 0)),
                            addedDate: newAddedDate.trim() || CAIRO_ADDED_DATE,
                          })
                        }
                      }
                      setShowAddModal(false)
                    }}
                  >
                    <PlusCircle size={15} /> Add {parsedBulkAddRows.length} Item{parsedBulkAddRows.length === 1 ? '' : 's'} to Inventory
                  </button>
                </div>
              </div>
            ) : (
              <div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Item Name *:</label>
              <input
                type="text"
                className="input"
                style={{ width: '100%' }}
                placeholder="e.g. Ceramic Burger Plate 28cm"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                autoFocus
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Specification / Notes:</label>
              <input
                type="text"
                className="input"
                style={{ width: '100%' }}
                placeholder="e.g. Matte white · Set of 12"
                value={newSpec}
                onChange={(e) => setNewSpec(e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                  {isAr ? 'الفئة:' : 'Category:'}
                </label>
                <select
                  className="input"
                  style={{ width: '100%' }}
                  value={newCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value
                    setNewCategory(nextCat)
                    const opts = getSubOptionsForCat(nextCat)
                    setNewSubCategory(opts[0]?.id || '')
                  }}
                >
                  {invCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.icon} {c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                  {isAr ? 'الوحدة:' : 'Unit:'}
                </label>
                <select className="input" style={{ width: '100%' }} value={newUnit} onChange={(e) => setNewUnit(e.target.value)}>
                  <option value="pcs">pcs</option>
                  <option value="kg">kg</option>
                  <option value="L">L</option>
                  <option value="packs">packs</option>
                  <option value="box">box</option>
                </select>
              </div>
            </div>

            {getSubOptionsForCat(newCategory).length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                  {isAr ? 'الفئة الفرعية:' : 'Subcategory:'}
                </label>
                <select
                  className="input"
                  style={{ width: '100%' }}
                  value={newSubCategory}
                  onChange={(e) => setNewSubCategory(e.target.value)}
                >
                  {getSubOptionsForCat(newCategory).map((sub) => (
                    <option key={sub.id} value={sub.id}>{sub.label}</option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Initial Stock ({newUnit}):</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  className="input"
                  style={{ width: '100%', fontWeight: 700 }}
                  value={newInitialQty}
                  onChange={(e) => setNewInitialQty(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Added Date:</label>
                <input
                  type="text"
                  className="input"
                  style={{ width: '100%' }}
                  value={newAddedDate}
                  onChange={(e) => setNewAddedDate(e.target.value)}
                />
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                📷 {isAr ? 'صورة الصنف (اختياري):' : 'Item Photo (optional):'}
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const reader = new FileReader()
                    reader.onload = () => {
                      const img = new Image()
                      img.onload = () => {
                        const maxSide = 480
                        const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
                        const canvas = document.createElement('canvas')
                        canvas.width = Math.round(img.width * scale)
                        canvas.height = Math.round(img.height * scale)
                        const ctx = canvas.getContext('2d')
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
                        setNewPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.72))
                      }
                      img.src = String(reader.result || '')
                    }
                    reader.readAsDataURL(file)
                  }}
                />
                {newPhotoDataUrl && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <img
                      src={newPhotoDataUrl}
                      alt="Preview"
                      style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }}
                    />
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ minHeight: 28, fontSize: 11.5, padding: '2px 8px' }}
                      onClick={() => setNewPhotoDataUrl('')}
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setShowAddModal(false)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!newName.trim()}
                onClick={() => {
                  const chosenSub = newSubCategory || getSubOptionsForCat(newCategory)[0]?.id || newCategory
                  if (onAddCustomItem) {
                    onAddCustomItem({
                      branchId: activeBranch,
                      name: newName.trim(),
                      spec: newSpec.trim() || `${chosenSub} · Added manually`,
                      category: newCategory === 'Food' || newCategory === 'Drinks' ? newCategory : 'Non-food',
                      subType: chosenSub,
                      subCategory: chosenSub,
                      foodSub: newCategory === 'Food' || newCategory === 'Drinks' ? chosenSub : undefined,
                      unit: newUnit,
                      initialQty: Math.max(0, Number(newInitialQty || 0)),
                      addedDate: newAddedDate.trim() || CAIRO_ADDED_DATE,
                      photo: newPhotoDataUrl || undefined,
                    })
                  }
                  setInvCategory(newCategory)
                  if (newCategory === 'Operating Supplies & Smallwares') setInvOpSub(chosenSub)
                  else if (newCategory === 'Assets') setInvAssetSub(chosenSub)
                  else if (newCategory === 'Drinks') setInvDrinkSub(chosenSub)
                  else if (newCategory === 'Food') setInvFoodSub(chosenSub)
                  setShowAddModal(false)
                }}
              >
                <PlusCircle size={15} /> Add Item
              </button>
            </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Daily Handwritten Loss / Breakage List (Photo + Free-Text Parser) Modal */}
      {showDailyListModal && (
        <div className="modal-backdrop" onClick={() => setShowDailyListModal(false)}>
          <div
            className="modal-box"
            style={{ maxWidth: 760, width: '95%', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 19, color: '#0e3a2a' }}>
                📋 {isAr ? 'قائمة الهالك / الكسر اليومية · ' : 'Daily Loss, Breakage & Missing List · '}
                {branchTitle}
              </h2>
              <button type="button" className="btn btn-outline" style={{ minHeight: 32, padding: '4px 10px' }} onClick={() => setShowDailyListModal(false)}>
                ✕
              </button>
            </div>
            <p className="page-subtitle" style={{ marginBottom: 14 }}>
              {isAr
                ? 'ارفع صورة قائمتك المكتوبة أو اكتب الأصناف التالفة/المكسورة/الناقصة لتحديث المخزون الفعلي فوراً.'
                : 'Upload a photo of your handwritten daily walk-around list and/or type items below — we parse your text and update actual stock.'}
            </p>

            {/* 1. Photo & Excel/CSV Upload */}
            <div className="card" style={{ marginBottom: 12, padding: 12, background: 'var(--bg-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <strong style={{ fontSize: 13.5 }}>
                    {isAr ? '١. رفع ملف إكسل / CSV أو صورة القائمة' : '1. Upload Excel / CSV File or Handwritten Photo'}
                  </strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {isAr
                      ? 'ارفع ملف Excel (.xlsx / .csv) ليتم تعبئة القائمة تلقائياً، أو أرفق صورة القائمة الورقية.'
                      : 'Upload an Excel (.xlsx / .xls / .csv) file to auto-fill & match items, or attach a photo of your paper list.'}
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <label className="btn btn-outline" style={{ cursor: 'pointer', minHeight: 36, borderColor: '#0e3a2a', color: '#0e3a2a', fontWeight: 700 }}>
                    <Upload size={16} /> {isAr ? 'استيراد Excel / CSV' : 'Import Excel / CSV'}
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv,.tsv,.txt"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleExcelOrCsvBreakageUpload(file)
                        e.target.value = ''
                      }}
                    />
                  </label>
                  <label className="btn btn-outline" style={{ cursor: 'pointer', minHeight: 36 }}>
                    <Camera size={16} /> {dailyListPhotoName ? `📷 ${dailyListPhotoName}` : isAr ? 'رفع صورة' : 'Upload List Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        setDailyListPhotoName(file.name)
                        const reader = new FileReader()
                        reader.onload = () => setDailyListPhotoUrl(String(reader.result || ''))
                        reader.readAsDataURL(file)
                      }}
                    />
                  </label>
                </div>
              </div>
              {dailyListPhotoUrl && (
                <div style={{ marginTop: 10, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <img
                    src={dailyListPhotoUrl}
                    alt={dailyListPhotoName}
                    style={{ maxHeight: 160, borderRadius: 8, border: '1px solid var(--border)' }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ minHeight: 30, fontSize: 12 }}
                    onClick={() => {
                      setDailyListPhotoName('')
                      setDailyListPhotoUrl('')
                    }}
                  >
                    Remove photo
                  </button>
                </div>
              )}
            </div>

            {/* 2. Free-text / Excel Paste Entry (auto-parses live) */}
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                {isAr
                  ? '٢. الصق من Excel أو اكتب القائمة (يتم المطابقة تلقائياً):'
                  : '2. Paste from Excel / Notes or type breakage list (auto-matches live):'}
              </label>
              <textarea
                className="textarea"
                rows={6}
                style={{
                  width: '100%',
                  minHeight: 165,
                  height: 'auto',
                  padding: '12px 14px',
                  fontFamily: 'inherit',
                  fontSize: 14,
                  lineHeight: 1.5,
                  resize: 'vertical',
                  boxSizing: 'border-box',
                }}
                placeholder={'Examples (or paste directly from Excel / WhatsApp):\nOld Fashion\t3\tBroken\n2 kg chicken breast spoiled\n3 beer stella broken\n4 highball glass broken'}
                value={dailyListText}
                onChange={(e) => {
                  const val = e.target.value
                  setDailyListText(val)
                  setParsedListRows(val.trim() ? parseDailyListLines(val) : [])
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Supports Excel paste, CSV, commas &amp; lines (EN / AR): <code>2 wine glass broken</code>, <code>coca-cola 4 lost</code>
                </span>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={!dailyListText.trim()}
                  onClick={() => setParsedListRows(parseDailyListLines(dailyListText))}
                >
                  🔍 {isAr ? 'تحديث المطابقة' : 'Refresh Match Preview'}
                </button>
              </div>
            </div>

            {/* 3. Parsed Preview Table */}
            {parsedListRows.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6, color: '#0e3a2a' }}>
                  3. Matched Stock Updates ({parsedListRows.length} line{parsedListRows.length > 1 ? 's' : ''}):
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Your Note</th>
                        <th>Matched Stock Item</th>
                        <th>Qty Deduct</th>
                        <th>Reason</th>
                        <th>Stock After</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedListRows.map((row, idx) => {
                        const matchedObj = allCombinedItems.find((x) => x.id === row.itemId)
                        const stats = matchedObj ? getItemStats(matchedObj) : { availableQty: 0 }
                        const afterQty = Math.max(0, Number((stats.availableQty - Number(row.qtyLost || 0)).toFixed(3)))
                        return (
                          <tr key={row.rowId}>
                            <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{row.rawLine}</td>
                            <td>
                              <select
                                className="input"
                                style={{
                                  width: '100%',
                                  minWidth: 160,
                                  fontSize: 12.5,
                                  borderColor: row.matchedConfidence === 0 ? '#f59e0b' : undefined,
                                }}
                                value={row.itemId}
                                onChange={(e) => {
                                  const next = [...parsedListRows]
                                  next[idx] = { ...row, itemId: e.target.value, matchedConfidence: 100 }
                                  setParsedListRows(next)
                                }}
                              >
                                {allCombinedItems.map((it) => (
                                  <option key={it.id} value={it.id}>
                                    {it.name} ({getItemStats(it).availableQty} {it.unit})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                className="input"
                                style={{ width: 76, fontWeight: 700 }}
                                value={row.qtyLost}
                                onChange={(e) => {
                                  const next = [...parsedListRows]
                                  next[idx] = { ...row, qtyLost: e.target.value }
                                  setParsedListRows(next)
                                }}
                              />
                            </td>
                            <td>
                              <select
                                className="input"
                                style={{ fontSize: 12.5 }}
                                value={row.reason}
                                onChange={(e) => {
                                  const next = [...parsedListRows]
                                  next[idx] = { ...row, reason: e.target.value }
                                  setParsedListRows(next)
                                }}
                              >
                                <option value="Broken">Broken</option>
                                <option value="Spoiled">Spoiled</option>
                                <option value="Missing">Missing</option>
                                <option value="Lost">Lost</option>
                              </select>
                            </td>
                            <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>
                              <span>{stats.availableQty}</span> → <strong style={{ color: '#b91c1c' }}>{afterQty}</strong> {matchedObj?.unit || ''}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ minHeight: 28, padding: '2px 6px' }}
                                onClick={() => setParsedListRows(parsedListRows.filter((_, i) => i !== idx))}
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                marginBottom: 14,
                borderRadius: 10,
                border: `1.5px solid ${dailyListPhysicalChecked ? '#14532d' : 'var(--border)'}`,
                background: dailyListPhysicalChecked ? '#f0fdf4' : 'var(--bg-subtle)',
                cursor: 'pointer',
                fontSize: 13.5,
                fontWeight: 700,
                color: dailyListPhysicalChecked ? '#14532d' : 'var(--text-main)',
              }}
            >
              <input
                type="checkbox"
                checked={dailyListPhysicalChecked}
                onChange={(e) => setDailyListPhysicalChecked(e.target.checked)}
                style={{ width: 17, height: 17, accentColor: '#14532d', cursor: 'pointer' }}
              />
              <span>
                {isAr
                  ? 'لقد تحققت من المخزون فعلياً (I checked physically on stock)'
                  : 'I checked physically on stock'}
              </span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setShowDailyListModal(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={parsedListRows.length === 0 || !dailyListPhysicalChecked}
                onClick={() => {
                  for (const row of parsedListRows) {
                    const matchedObj = allCombinedItems.find((x) => x.id === row.itemId)
                    const qty = Number(row.qtyLost || 0)
                    if (!matchedObj || qty <= 0) continue
                    onLogBreakage({
                      branchId: activeBranch,
                      item: matchedObj,
                      qtyLost: qty,
                      reason: row.reason,
                      note: `Daily List (${dailyListPhotoName ? `Photo: ${dailyListPhotoName} · ` : ''}"${row.rawLine}") · Physically checked on stock`,
                      photoName: dailyListPhotoName,
                      photoDataUrl: dailyListPhotoUrl,
                    })
                  }
                  setShowDailyListModal(false)
                }}
              >
                <CheckCircle2 size={16} /> Apply {parsedListRows.length} Update{parsedListRows.length === 1 ? '' : 's'} to Actual Stock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
