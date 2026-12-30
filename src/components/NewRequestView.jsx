import React, { useState, useMemo, useEffect, useRef } from 'react'
import {
  Calendar,
  AlertTriangle,
  CheckCircle2,
  X,
  PlusCircle,
  Send,
  Trash2,
  Edit3,
  Search,
  ShoppingBag,
  ArrowUp,
  FileText,
  Camera,
  Image as ImageIcon,
  MessageSquare,
  Copy,
  ExternalLink,
} from 'lucide-react'
import { BRANCHES, CURATED_CATALOG } from '../data/seedData'
import {
  classifyPosterItem,
  expandArabicQuery,
  getBranchItemPhoto,
  getSmartItemEmoji,
  matchesSearchQuery,
  normalizeArabicDigits,
  normalizeSearchText,
  translateProductNameAr,
  translateUnitAr,
} from '../data/inventoryUtils'
import { translateCategory } from '../data/i18n'

function getPosterEmoji(cat, foodSub, posterId, name) {
  const curated = CURATED_CATALOG.find(
    (c) => (c.posterId && c.posterId === posterId) || c.name.toLowerCase() === (name || '').toLowerCase()
  )
  if (curated?.emoji) return curated.emoji
  return getSmartItemEmoji(cat, foodSub, name)
}

function datePlusDays(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function getStockDisplay(row, lang) {
  if (row.inStock === null || row.inStock === undefined) {
    return { main: '—', sub: '' }
  }
  const raw = Number(Number(row.inStock).toFixed(2))
  const baseUnit = String(row.baseUnit || 'pcs').toLowerCase()
  const isSinglePieceBase =
    !baseUnit || ['pcs', 'pc', 'piece', 'pieces', 'bottle', 'btl', 'can'].includes(baseUnit)
  const unit = row.unit || 'pcs'

  if (unit === 'box (12 pcs)' || unit === 'box') {
    const boxes = isSinglePieceBase ? Number((raw / 12).toFixed(2)) : raw
    return {
      main: lang === 'ar' ? `${boxes} صندوق` : `${boxes} box`,
      sub: lang === 'ar' ? '(1 صندوق = 12 قطعة)' : '(1 box = 12 pcs)',
    }
  }
  if (unit === 'case (24 pcs)') {
    const cases = isSinglePieceBase ? Number((raw / 24).toFixed(2)) : raw
    return {
      main: lang === 'ar' ? `${cases} كرتونة` : `${cases} case`,
      sub: lang === 'ar' ? '(1 كرتونة = 24 قطعة)' : '(1 case = 24 pcs)',
    }
  }
  return { main: `${raw} ${unit}`, sub: '' }
}

function createEmptyRow() {
  return {
    rowKey: `ROW-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    itemId: null,
    name: '',
    spec: '',
    category: '',
    baseUnit: 'pcs',
    unit: 'pcs',
    emoji: '📦',
    photo: null,
    inStock: null,
    unitPrice: '',
    qty: '',
    priority: 'Normal',
    urgentDate: '',
    note: '',
    defaultSupplier: 'Approved Supplier',
  }
}

export default function NewRequestView({
  state,
  branchFilter,
  role,
  lang,
  t,
  prefillOrderQty,
  onClearPrefill,
  onSubmitPR,
  onNavigate,
  onRenameItem,
  onAddCustomItem,
}) {
  const activeBranch = branchFilter === 'all' ? 'boho' : branchFilter
  const branchObj = BRANCHES.find((b) => b.id === activeBranch) || BRANCHES[0]
  const canSeePrices = role.canViewPrices
  const canEditCatalog = role.id === 'owner' || role.id === 'manager'

  const [rows, setRows] = useState(() => [createEmptyRow()])
  const [openComboIdx, setOpenComboIdx] = useState(null)
  const [priority, setPriority] = useState('Normal')
  const [reason, setReason] = useState('Daily replenishment')
  const [zoomPhoto, setZoomPhoto] = useState(null)
  const [browseSearch, setBrowseSearch] = useState('')
  const [browseCat, setBrowseCat] = useState('')

  useEffect(() => {
    setBrowseCat('')
  }, [activeBranch, role.id])

  // Modals for renaming / adding items
  const [renameTarget, setRenameTarget] = useState(null)
  const [renameName, setRenameName] = useState('')
  const [renameSpec, setRenameSpec] = useState('')
  const [showAddOrderItem, setShowAddOrderItem] = useState(false)
  const [newOrderItemName, setNewOrderItemName] = useState('')
  const [newOrderItemUnit, setNewOrderItemUnit] = useState('pcs')
  const [newOrderItemCat, setNewOrderItemCat] = useState('Packaging & Cleaning')
  const [orderPhysicalChecked, setOrderPhysicalChecked] = useState(false)
  const [newOrderPhysicalChecked, setNewOrderPhysicalChecked] = useState(false)
  const [showScrollTop, setShowScrollTop] = useState(false)
  const topOrderRef = useRef(null)
  const [showOrderListModal, setShowOrderListModal] = useState(false)
  const [orderListPhotoName, setOrderListPhotoName] = useState('')
  const [orderListPhotoUrl, setOrderListPhotoUrl] = useState('')
  const [orderListPhotoLoading, setOrderListPhotoLoading] = useState(false)
  const [orderListPhotoError, setOrderListPhotoError] = useState('')
  const [orderListText, setOrderListText] = useState('')
  const [parsedOrderRows, setParsedOrderRows] = useState([])
  const [smartComboIdx, setSmartComboIdx] = useState(null)
  const [smartComboQuery, setSmartComboQuery] = useState('')
  const [vegLockNotice, setVegLockNotice] = useState('')
  const [vegSupplier, setVegSupplier] = useState('')
  const [vegWhatsappOrder, setVegWhatsappOrder] = useState(null)
  const [vegWhatsappText, setVegWhatsappText] = useState('')
  const [vegCopied, setVegCopied] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 220)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const posterBranchData = state.posterSnapshot?.branches?.[activeBranch]

  // Role-based category restriction:
  // Chef & Butchery -> Food only | Bartender -> Drinks only | Manager, Cost Control Office & Owner -> All
  const allowedCategories = useMemo(() => {
    if (role.allowedCategories?.length) return role.allowedCategories
    if (role.id === 'chef' || role.id === 'butchery') return ['Food']
    if (role.id === 'bartender') return ['Drinks']
    return ['Non-Food Supplies', 'Drinks', 'Food', 'Packaging & Cleaning']
  }, [role.id, role.allowedCategories])

  // Build unified catalog strictly from Poster POS + branch non-food inventory + custom items
  const catalogItems = useMemo(() => {
    const rawItems = posterBranchData?.items || []
    const defaultSup = posterBranchData?.suppliers?.[0]?.name || 'Approved Supplier'

    const nonFoodSupplies = CURATED_CATALOG.filter(
      (c) => c.category === 'Non-food' && (!c.onlyBranches || c.onlyBranches.includes(activeBranch))
    ).map((c) => {
      const ov = state.itemOverrides?.[c.id]
      const rec = state.inventoryRecords?.[activeBranch]?.[c.id]
      const initQ = rec?.initialQty !== undefined ? Number(rec.initialQty) : Number(c.posterStock?.[activeBranch] ?? 0)
      const lostQ = Number(rec?.lostQty || 0)
      const availQ = Math.max(0, Number((initQ - lostQ).toFixed(2)))
      return {
        id: c.id,
        posterId: c.posterId || c.id,
        name: ov?.name || c.name,
        nameAr: ov?.name || c.nameAr || c.name,
        spec: ov?.spec || `${c.subType || 'Non-Food'} · ${c.spec}`,
        category: 'Non-Food Supplies',
        subCategory: c.subType || 'Non-Food Supplies',
        unit: c.unit || 'pcs',
        emoji: c.emoji || '🧰',
        photo: getBranchItemPhoto(c, activeBranch),
        stock: availQ,
        lastPaid: c.lastPaidPoster || 0,
        ceiling: c.approvedCeiling || c.lastPaidPoster || 0,
        wasOrdered: true,
        defaultSupplier: c.defaultSupplier || defaultSup,
      }
    })

    const posterMapped = rawItems.map((it) => {
      const classified = classifyPosterItem(it.name, it.poster_category)
      const pCatLow = (it.poster_category || '').toLowerCase()
      let uiCat =
        classified.cat === 'Consumables'
          ? 'Packaging & Cleaning'
          : classified.cat === 'Non-food'
          ? 'Non-Food Supplies'
          : classified.cat === 'Drinks'
          ? 'Drinks'
          : 'Food'
      let subCat = classified.foodSub
      if (uiCat === 'Food') {
        if (/(clean|pack|dispos|hygiene|takeaway|paper|detergent|supplies)/.test(pCatLow)) {
          uiCat = 'Packaging & Cleaning'
          subCat = 'Packaging & Cleaning'
        } else if (/(alcohol|beer|wine|beverage|drink|soft|coffee|tea|juice|syrup)/.test(pCatLow) && !/(sauces & oils|pastry)/.test(pCatLow)) {
          uiCat = 'Drinks'
          if (/(coffee|tea|hot drink)/.test(pCatLow)) subCat = 'Coffee & Tea'
          else if (/(alcohol|beer|wine)/.test(pCatLow)) subCat = 'Alcohol'
          else if (/(syrup|juice)/.test(pCatLow)) subCat = 'Syrups & Juices'
          else if (subCat === 'Produce (Veg & Fruit)') subCat = 'Beverages'
          else subCat = classified.foodSub || 'Beverages'
        }
      }
      const itemId = `POS-${activeBranch}-${it.poster_id}`
      const ov = state.itemOverrides?.[itemId] || state.itemOverrides?.[`POSTER-${it.poster_id}`]
      const curatedMatch = CURATED_CATALOG.find(
        (c) => (c.posterId && c.posterId === it.poster_id) || c.name.toLowerCase() === it.name.toLowerCase()
      )
      return {
        id: itemId,
        posterId: it.poster_id,
        name: ov?.name || it.name,
        nameAr: ov?.name || curatedMatch?.nameAr || translateProductNameAr(it.name),
        spec: ov?.spec || [it.poster_category || subCat, `Poster #${it.poster_id}`].join(' · '),
        category: uiCat,
        subCategory: subCat || uiCat,
        isVegetable: subCat === 'Produce (Veg & Fruit)',
        unit: it.unit || 'pcs',
        emoji: getPosterEmoji(
          uiCat === 'Packaging & Cleaning' ? 'Consumables' : uiCat,
          classified.foodSub,
          it.poster_id,
          it.name
        ),
        photo: getBranchItemPhoto({ id: itemId, name: it.name }, activeBranch),
        stock: Number(it.poster_stock || 0),
        lastPaid: it.prime_cost > 0 ? Number(it.prime_cost) : 0,
        ceiling: it.prime_cost > 0 ? Math.round(it.prime_cost * 1.05) : 0,
        wasOrdered: Boolean(it.was_ordered),
        defaultSupplier: it.last_supplier || defaultSup,
      }
    })

    const customMapped = (state.customItems || [])
      .filter((c) => c.branchId === activeBranch || c.branchId === 'all')
      .map((c) => {
        const ov = state.itemOverrides?.[c.id]
        const mappedCat =
          c.category === 'Food'
            ? 'Food'
            : c.category === 'Drinks'
            ? 'Drinks'
            : c.category === 'Non-food'
            ? 'Non-Food Supplies'
            : 'Packaging & Cleaning'
        return {
          id: c.id,
          posterId: c.id,
          name: ov?.name || c.name,
          nameAr: ov?.name || c.name,
          spec: ov?.spec || c.spec || 'Added item',
          category: mappedCat,
          subCategory: c.subType || mappedCat,
          unit: c.unit || 'pcs',
          emoji: c.emoji || '📦',
          photo: c.photo || getBranchItemPhoto({ id: c.id, name: ov?.name || c.name }, activeBranch),
          stock: Number(state.inventoryRecords?.[activeBranch]?.[c.id]?.initialQty ?? c.initialQty ?? 0),
          lastPaid: 0,
          ceiling: 0,
          wasOrdered: false,
          defaultSupplier: defaultSup,
        }
      })

    const catOrder = { 'Non-Food Supplies': 0, Drinks: 1, Food: 2, 'Packaging & Cleaning': 3 }
    return [...customMapped, ...nonFoodSupplies, ...posterMapped]
      .filter((it) => {
        if (role.id === 'bartender') {
          if (it.subCategory === 'Produce (Veg & Fruit)') return false
          if (it.category === 'Drinks') return true
          if (it.category === 'Food' && /\b(milk|lamar)\b/i.test(it.name)) return true
          return false
        }
        if (allowedCategories.includes(it.category)) return true
        return false
      })
      .sort((a, b) => (catOrder[a.category] ?? 9) - (catOrder[b.category] ?? 9))
  }, [posterBranchData, activeBranch, allowedCategories, state.itemOverrides, state.customItems, state.inventoryRecords])

  // Reset empty row cleanly when switching role or restaurant
  useEffect(() => {
    setRows([createEmptyRow()])
    setOpenComboIdx(null)
  }, [role.id, activeBranch])

  const parseOrderListTextToRows = (rawText) => {
    const lines = String(rawText || '')
      .split(/\r?\n|[;،]+|,(?!\d)/)
      .map((l) => l.trim())
      .filter(Boolean)
    return lines
      .map((rawLine, idx) => {
        const asciiLine = normalizeArabicDigits(rawLine)
        const qtyMatch = asciiLine.match(/(\d+(?:[.,]\d+)?)/)
        const qty = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) : 1
        const cleaned = asciiLine
          .toLowerCase()
          .replace(/(\d+(?:[.,]\d+)?)/g, ' ')
          .replace(/\b(kg|g|gr|l|lt|ltr|ml|pcs|pc|pack|packs|box|boxes|btl|bottle|bottles)\b/gi, ' ')
          .replace(/(كيلو|كجم|جم|جرام|لتر|مل|حبه|قطعه|علبه|كرتونه|كيس|زجاجه|عبوه)/g, ' ')
          .replace(/[-:–—•*.,/()]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
        if (!cleaned) return null
        const normClean = normalizeSearchText(cleaned)
        const expanded = expandArabicQuery(cleaned)
        let bestItem = null
        let bestScore = 0
        for (const it of catalogItems) {
          const nameLow = normalizeSearchText(it.name)
          const nameArLow = normalizeSearchText(it.nameAr || translateProductNameAr(it.name))
          if (nameLow === normClean || (nameArLow && nameArLow === normClean)) {
            bestItem = it
            bestScore = 100
            break
          }
          let score = 0
          if (normClean && (nameLow.includes(normClean) || (nameArLow && nameArLow.includes(normClean)))) score += 50
          for (const term of expanded) {
            if (term.length >= 2 && (nameLow.includes(term) || (nameArLow && nameArLow.includes(term)))) score += 35
          }
          if (score > bestScore) {
            bestScore = score
            bestItem = it
          }
        }
        return {
          key: `ORDL-${idx}-${Date.now()}`,
          rawLine,
          itemId: bestItem && bestScore > 0 ? bestItem.id : '',
          qty: String(qty || 1),
          matched: Boolean(bestItem && bestScore > 0),
        }
      })
      .filter(Boolean)
  }

  useEffect(() => {
    if (!showOrderListModal) return
    if (!orderListText.trim()) {
      setParsedOrderRows([])
      return
    }
    setParsedOrderRows(parseOrderListTextToRows(orderListText))
  }, [orderListText, showOrderListModal])

  // Apply prefill if routed from Stock Checks
  useEffect(() => {
    if (prefillOrderQty && prefillOrderQty.itemId) {
      const match = catalogItems.find((x) => x.id === prefillOrderQty.itemId || x.posterId === prefillOrderQty.itemId)
      if (match) {
        setRows([
          {
            ...createEmptyRow(),
            itemId: match.id,
            name: match.name,
            spec: match.spec,
            category: match.category,
            baseUnit: match.unit || 'pcs',
            unit: match.unit,
            emoji: match.emoji,
            photo: match.photo,
            inStock: match.stock,
            unitPrice: match.lastPaid ? String(match.lastPaid) : '',
            qty: String(prefillOrderQty.qty || ''),
            defaultSupplier: match.defaultSupplier,
          },
        ])
      } else if (prefillOrderQty.name) {
        setRows([
          {
            ...createEmptyRow(),
            itemId: prefillOrderQty.itemId || '',
            name: prefillOrderQty.name,
            spec: prefillOrderQty.spec || '',
            category: prefillOrderQty.category || 'Food',
            baseUnit: prefillOrderQty.unit || 'pcs',
            unit: prefillOrderQty.unit || 'pcs',
            emoji: prefillOrderQty.emoji || '📦',
            qty: String(prefillOrderQty.qty || ''),
          },
        ])
      }
      if (onClearPrefill) onClearPrefill()
    }
  }, [prefillOrderQty, onClearPrefill, catalogItems])

  const isVegEntry = (obj) => Boolean(obj?.isVegetable || obj?.subCategory === 'Produce (Veg & Fruit)')
  const selectedOrderRows = rows.filter((r) => r.itemId || (r.name || '').trim())
  const orderMode =
    selectedOrderRows.length === 0 ? 'any' : selectedOrderRows.some(isVegEntry) ? 'vegetables' : 'regular'
  const branchSuppliers = posterBranchData?.suppliers || []
  const defaultVegSupplier =
    branchSuppliers.find((s) => /veg|fruit|abu amer|produce/i.test(s.name))?.name ||
    branchSuppliers[0]?.name ||
    'Vegetables Supplier'
  const resolvedVegSupplier = vegSupplier || defaultVegSupplier

  const checkMixViolation = (item) => {
    const itemIsVeg = isVegEntry(item)
    if (orderMode === 'vegetables' && !itemIsVeg) {
      setVegLockNotice(
        lang === 'ar'
          ? 'يتم طلب الخضروات مباشرة للمورد. أنهِ وأرسل طلب الخضروات أولاً، ثم ابدأ طلباً جديداً لباقي الأصناف.'
          : 'Vegetables are ordered directly from the supplier. Finish and send your Vegetables order first, then start a new order for other items.'
      )
      return true
    }
    if (orderMode === 'regular' && itemIsVeg) {
      setVegLockNotice(
        lang === 'ar'
          ? 'أنهِ وأرسل طلب المطبخ الحالي أولاً، ثم اطلب الخضروات في طلب منفصل مباشرة للمورد.'
          : 'Finish and send your current regular order first, then place Vegetables in a separate direct-to-supplier order.'
      )
      return true
    }
    setVegLockNotice('')
    return false
  }

  const selectCatalogItemForRow = (idx, item) => {
    if (checkMixViolation(item)) {
      setOpenComboIdx(null)
      return
    }
    setRows((prev) =>
      prev.map((r, i) =>
        i === idx
          ? {
              ...r,
              itemId: item.id,
              name: item.name,
              spec: item.spec,
              category: item.category,
              subCategory: item.subCategory || '',
              isVegetable: isVegEntry(item),
              baseUnit: item.unit || 'pcs',
              unit: item.unit === 'box' ? 'box (12 pcs)' : item.unit,
              emoji: item.emoji,
              photo: item.photo,
              inStock: item.stock,
              unitPrice: item.lastPaid > 0 ? String(item.lastPaid) : '',
              qty: r.qty && Number(r.qty) > 0 ? r.qty : '1',
              defaultSupplier: item.defaultSupplier,
            }
          : r
      )
    )
    setOpenComboIdx(null)
  }

  const validOrderLines = rows
    .filter((r) => (r.name || '').trim() && Number(r.qty) > 0)
    .map((r) => {
      const matched = catalogItems.find((x) => x.id === r.itemId || x.name.toLowerCase() === r.name.trim().toLowerCase())
      const resolvedPrice = Number(r.unitPrice || matched?.lastPaid || 0)
      return {
        id: matched?.id || r.itemId || `CUSTOM-${Date.now()}`,
        name: r.name.trim(),
        nameAr: matched?.nameAr || r.name.trim(),
        category: r.category || matched?.category || (role.allowedCategories?.length ? role.allowedCategories[0] : role.id === 'bartender' ? 'Drinks' : role.id === 'chef' || role.id === 'butchery' ? 'Food' : 'Non-food'),
        subCategory: r.subCategory || matched?.subCategory || '',
        isVegetable: Boolean(r.isVegetable || matched?.isVegetable || r.subCategory === 'Produce (Veg & Fruit)' || matched?.subCategory === 'Produce (Veg & Fruit)'),
        emoji: r.emoji || matched?.emoji || '📦',
        photo: r.photo || matched?.photo || null,
        spec: r.spec || matched?.spec || '',
        baseUnit: r.baseUnit || matched?.unit || 'pcs',
        unit: r.unit || matched?.unit || 'pcs',
        qty: Number(r.qty),
        inStock: matched?.stock ?? (r.inStock !== null && r.inStock !== undefined ? Number(r.inStock) : 0),
        lastPaid: resolvedPrice,
        ceiling: matched?.ceiling || resolvedPrice,
        priority: r.priority || 'Normal',
        urgentDate: r.priority === 'Urgent' ? (r.urgentDate || datePlusDays(1)) : '',
        note: (r.note || '').trim(),
        defaultSupplier: r.defaultSupplier || matched?.defaultSupplier || 'Approved Supplier',
      }
    })

  const unitPackMult = (u) => (/case\s*\(24/i.test(u) ? 24 : /box\s*\(12/i.test(u) ? 12 : 1)
  const grandTotal = validOrderLines.reduce((sum, l) => sum + l.lastPaid * l.qty * unitPackMult(l.unit), 0)

  const buildVegWhatsappText = (prId, supplierName, neededByDate, lines) => {
    const branchDisplay = branchObj.nameAr || branchObj.name
    return [
      `*طلب خضروات مباشر (${prId})*`,
      `الفرع / التوصيل: ${branchDisplay}`,
      `المورد: ${supplierName}`,
      `تاريخ التوصيل المطلوب: ${neededByDate}`,
      `---`,
      ...lines.map((l) => {
        const arName = l.nameAr && /[\u0600-\u06FF]/.test(l.nameAr) ? l.nameAr : translateProductNameAr(l.name)
        const arUnit = translateUnitAr(l.unit)
        return `• ${arName}: ${l.qty} ${arUnit}`
      }),
      `---`,
      `يرجى تأكيد التوفر وموعد التوصيل. (مرجع: ${prId})`,
    ].join('\n')
  }

  const handleSubmitOrder = () => {
    if (validOrderLines.length === 0) return
    const urgentDates = validOrderLines
      .filter((l) => l.priority === 'Urgent')
      .map((l) => l.urgentDate || datePlusDays(1))
      .sort()
    const hasUrgent = urgentDates.length > 0
    const resolvedNeededBy = hasUrgent ? urgentDates[0] : datePlusDays(2)
    const combinedNotes = validOrderLines.map((l) => (l.note ? `${l.name}: ${l.note}` : '')).filter(Boolean).join(' · ')
    const isVegOrder = validOrderLines.every(isVegEntry)
    const res = onSubmitPR({
      branchId: activeBranch,
      neededBy: resolvedNeededBy,
      priority: hasUrgent ? 'Urgent' : 'Normal',
      reason: combinedNotes || reason || (isVegOrder ? 'Direct Vegetables Order' : 'Daily replenishment'),
      lines: validOrderLines,
      isDirectSupplierOrder: isVegOrder,
      supplier: isVegOrder ? resolvedVegSupplier : '',
    })
    setVegLockNotice('')
    if (isVegOrder) {
      const prId = res?.prId || 'VEG-ORDER'
      setVegCopied(false)
      setVegWhatsappText(buildVegWhatsappText(prId, resolvedVegSupplier, resolvedNeededBy, validOrderLines))
      setVegWhatsappOrder({ prId, supplier: resolvedVegSupplier, neededBy: resolvedNeededBy })
      setRows([createEmptyRow()])
      return
    }
    setRows([createEmptyRow()])
    onNavigate('my_requests')
  }

  return (
    <div ref={topOrderRef}>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.newRequest}</h1>
          <p className="page-subtitle">
            {lang === 'ar' ? branchObj.nameAr : branchObj.name} ·{' '}
            {role.allowedCategories?.length
              ? lang === 'ar'
                ? 'الأكل والمشروبات من بوستر — أضف الأصناف صفاً بصف'
                : 'Food & Bar Drinks from Poster POS — enter items row by row'
              : role.id === 'chef'
              ? lang === 'ar'
                ? 'أصناف الأكل فقط من بوستر — أضف الأصناف صفاً بصف'
                : 'Food items only from Poster POS — enter items row by row'
              : role.id === 'bartender'
              ? lang === 'ar'
                ? 'مشروبات البار فقط من بوستر — أضف الأصناف صفاً بصف'
                : 'Bar & Drinks only from Poster POS — enter items row by row'
              : lang === 'ar'
              ? 'التغليف والنظافة والمعدات والمستلزمات — أضف الأصناف صفاً بصف'
              : 'Equipment, Tableware, Drinks, Food & Packaging — enter items row by row'}
          </p>
        </div>
        <div className="order-header-controls">
          <button
            type="button"
            className="btn btn-outline order-smart-btn"
            style={{ borderColor: 'var(--primary)', background: '#eef8f1', color: 'var(--primary)', fontWeight: 700 }}
            onClick={() => {
              setOrderListText('')
              setOrderListPhotoName('')
              setOrderListPhotoUrl('')
              setParsedOrderRows([])
              setShowOrderListModal(true)
            }}
          >
            <FileText size={15} />
            <Camera size={14} />
            <span>{lang === 'ar' ? 'قائمة طلب سريعة (نص / صورة)' : 'Smart Order (Text / Photo)'}</span>
          </button>
        </div>
      </div>

      {/* CLEAN EMPTY-FIRST LINE-BY-LINE BUILDER */}
      <div className="per-builder-wrap">
        <div className={`per-row-head ${canSeePrices ? 'with-pricing' : ''}`}>
          <div>#</div>
          <div>{lang === 'ar' ? 'اسم الصنف (بحث / قائمة)' : 'Item Name (Search / Dropdown)'}</div>
          <div>{lang === 'ar' ? 'صورة' : 'Photo'}</div>
          <div>{lang === 'ar' ? 'المخزون' : 'In Stock'}</div>
          {canSeePrices && <div>{lang === 'ar' ? 'السعر / الوحدة' : 'Price / Unit'}</div>}
          <div>{lang === 'ar' ? 'الكمية' : 'Order Qty'}</div>
          {canSeePrices && <div>{lang === 'ar' ? 'الإجمالي' : 'Line Total'}</div>}
          <div></div>
        </div>

        {rows.map((row, idx) => {
          const q = normalizeSearchText(row.name)
          const exactMatch = catalogItems.some((s) => normalizeSearchText(s.name) === q || normalizeSearchText(s.nameAr) === q)
          const dropdownMatches = !q || exactMatch
            ? catalogItems.slice(0, 60)
            : catalogItems.filter((s) => matchesSearchQuery(s, row.name)).slice(0, 60)

          const lineTotal = Number(row.unitPrice || 0) * Number(row.qty || 0)
          const hasItem = Boolean(row.itemId || (row.name || '').trim())
          const hasAnyInput = Boolean(hasItem || row.qty || row.note)

          return (
            <div key={row.rowKey} className={`per-row-grid ${canSeePrices ? 'with-pricing' : ''}`}>
              <div className="item-num-desktop">#{idx + 1}</div>
              <div className="item-card-top-bar">
                <strong style={{ color: 'var(--sidebar-bg)', fontSize: 13.5 }}>
                  {lang === 'ar' ? `صنف #${idx + 1}` : `Item #${idx + 1}`}
                </strong>
                {(rows.length > 1 || hasAnyInput) && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ minHeight: 30, fontSize: 12, padding: '0 10px' }}
                    onClick={() => {
                      if (rows.length > 1) {
                        setRows((p) => p.filter((_, i) => i !== idx))
                      } else {
                        setRows([createEmptyRow()])
                      }
                    }}
                  >
                    ✕ {rows.length > 1 ? (lang === 'ar' ? 'حذف' : 'Remove') : (lang === 'ar' ? 'مسح' : 'Clear')}
                  </button>
                )}
              </div>

              {/* Column 1: Empty Autocomplete Item Input + Dropdown */}
              <div>
                <div className="per-cell-label">{lang === 'ar' ? 'اسم الصنف' : 'Item Name'}</div>
                <div className="combo-wrap">
                  <div className="combo-input-row">
                    <input
                      type="text"
                      placeholder={
                        lang === 'ar'
                          ? `اكتب أو اختر الصنف #${idx + 1} من ${catalogItems.length} صنف...`
                          : `Type or pick item #${idx + 1} from ${catalogItems.length} catalog items...`
                      }
                      value={row.name}
                      onFocus={() => setOpenComboIdx(idx)}
                      onBlur={() => setTimeout(() => setOpenComboIdx((cur) => (cur === idx ? null : cur)), 180)}
                      onChange={(e) => {
                        const val = e.target.value
                        const exact = catalogItems.find((s) => s.name.toLowerCase() === val.trim().toLowerCase())
                        setRows((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? exact
                                ? {
                                    ...r,
                                    itemId: exact.id,
                                    name: val,
                                    spec: exact.spec,
                                    category: exact.category,
                                    unit: exact.unit,
                                    emoji: exact.emoji,
                                    photo: exact.photo,
                                    inStock: exact.stock,
                                    unitPrice: exact.lastPaid > 0 ? String(exact.lastPaid) : r.unitPrice,
                                    defaultSupplier: exact.defaultSupplier,
                                  }
                                : { ...r, itemId: null, name: val, inStock: null, photo: null }
                              : r
                          )
                        )
                        setOpenComboIdx(idx)
                      }}
                    />
                    {canEditCatalog && row.itemId && (
                      <button
                        type="button"
                        className="combo-toggle-btn"
                        style={{ borderInlineStart: '1px solid #dfe6dc' }}
                        title="Rename this item"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setRenameTarget({ id: row.itemId, name: row.name, spec: row.spec })
                          setRenameName(row.name)
                          setRenameSpec(row.spec || '')
                        }}
                      >
                        <Edit3 size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="combo-toggle-btn"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setOpenComboIdx((cur) => (cur === idx ? null : idx))}
                      aria-label="Open catalog dropdown"
                    >
                      ▾
                    </button>
                  </div>

                  {openComboIdx === idx && (
                    <div className="combo-menu">
                      {dropdownMatches.length === 0 ? (
                        <div className="combo-option" style={{ color: '#526359', cursor: 'default' }}>
                          <span>No matching item in {branchObj.name} catalog for this role.</span>
                        </div>
                      ) : (
                        dropdownMatches.map((item) => (
                          <div
                            key={item.id}
                            className="combo-option"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              selectCatalogItemForRow(idx, item)
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                              {item.photo ? (
                                <img
                                  src={item.photo}
                                  alt={item.name}
                                  style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                                />
                              ) : (
                                <span style={{ fontSize: 18, flexShrink: 0 }}>{item.emoji}</span>
                              )}
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {lang === 'ar' ? item.nameAr : item.name}
                                </div>
                                <div style={{ fontSize: 11, color: '#526359' }}>{item.category}</div>
                              </div>
                            </div>
                            <div style={{ textAlign: 'end', flexShrink: 0, fontSize: 11.5, color: '#526359' }}>
                              <div>
                                Stock: <strong style={{ color: 'var(--sidebar-bg)' }}>{item.stock} {item.unit}</strong>
                              </div>
                              {canSeePrices && item.lastPaid > 0 && (
                                <div>EGP {item.lastPaid}/{item.unit}</div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
                {row.spec && (
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>{row.spec}</div>
                )}
              </div>

              {/* Compact Meta Strip: Photo + In Stock + Price (placeholders on desktop when empty, hidden on mobile when empty) */}
              <div className={`per-item-meta-row ${hasItem ? 'has-item' : 'is-empty'}`}>
                {/* Column 2: Photo Thumbnail */}
                <div className="per-meta-photo">
                  {hasItem ? (
                    row.photo ? (
                      <img
                        src={row.photo}
                        alt={row.name}
                        className="per-photo-thumb"
                        onClick={() => setZoomPhoto({ name: row.name, src: row.photo })}
                        title={lang === 'ar' ? 'اضغط للتكبير' : 'Click to enlarge'}
                      />
                    ) : (
                      <div className="per-photo-placeholder">{row.emoji || '📦'}</div>
                    )
                  ) : (
                    <div className="per-photo-placeholder is-empty-icon" title={lang === 'ar' ? 'صورة الصنف' : 'Item photo'}>
                      <ImageIcon size={18} />
                    </div>
                  )}
                </div>

                {/* Column 3: In Stock */}
                <div className="per-meta-stock">
                  {hasItem ? (
                    (() => {
                      const stockDisp = getStockDisplay(row, lang)
                      return (
                        <>
                          <div className="per-cell-label">{lang === 'ar' ? 'المخزون' : 'In Stock'}</div>
                          <span className="per-stock-badge">
                            <span>{stockDisp.main}</span>
                            {stockDisp.sub && <span className="per-stock-sub">{stockDisp.sub}</span>}
                          </span>
                        </>
                      )
                    })()
                  ) : (
                    <span className="per-stock-badge is-placeholder">0</span>
                  )}
                </div>

                {/* Column 4: Price (if allowed) */}
                {canSeePrices && (
                  <div className="per-meta-price">
                    {hasItem && (
                      <>
                        <div className="per-cell-label">{lang === 'ar' ? `السعر / ${row.unit}` : `Price / ${row.unit}`}</div>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="per-price-input"
                          placeholder="EGP 0.00"
                          value={row.unitPrice}
                          onChange={(e) =>
                            setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, unitPrice: e.target.value } : r)))
                          }
                        />
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Column 5: Order Qty (shown only after an item is selected) */}
              <div className={`per-qty-cell ${hasItem ? 'has-item' : 'is-empty'}`}>
                {hasItem ? (
                  <>
                    <div className="per-cell-label">{lang === 'ar' ? `الكمية (${row.unit})` : `Order Qty (${row.unit})`}</div>
                    <div className="per-qty-controls">
                      <div className="stepper-box per-qty-stepper">
                        <button
                          type="button"
                          className="stepper-btn"
                          onClick={() => {
                            const cur = Number(row.qty || 0)
                            const next = Math.max(0, Number((cur - 1).toFixed(2)))
                            setRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, qty: next === 0 ? '' : String(next) } : r))
                            )
                          }}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          className="stepper-val"
                          placeholder="0"
                          value={row.qty}
                          onChange={(e) =>
                            setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)))
                          }
                        />
                        <button
                          type="button"
                          className="stepper-btn plus"
                          onClick={() => {
                            const cur = Number(row.qty || 0)
                            setRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, qty: String(Number((cur + 1).toFixed(2))) } : r))
                            )
                          }}
                        >
                          +
                        </button>
                      </div>
                      <select
                        className="per-unit-select"
                        value={row.unit || 'pcs'}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r)))
                        }
                        title={lang === 'ar' ? 'اختر وحدة الطلب' : 'Choose order unit'}
                      >
                        {Array.from(
                          new Set([
                            row.unit || 'pcs',
                            'pcs',
                            'box (12 pcs)',
                            'case (24 pcs)',
                            'carton',
                            'pack',
                            'kg',
                            'L',
                          ])
                        ).map((u) => (
                          <option key={u} value={u}>
                            {u === 'box' ? 'box (12 pcs)' : u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <span className="per-qty-placeholder">
                    {lang === 'ar' ? 'اختر الصنف أولاً' : 'Select item first'}
                  </span>
                )}
              </div>

              {/* Column 6: Line Total (if canSeePrices) */}
              {canSeePrices && (
                <div>
                  <div className="per-cell-label">{lang === 'ar' ? 'الإجمالي' : 'Line Total'}</div>
                  <strong style={{ fontSize: 13.5, color: 'var(--sidebar-bg)', whiteSpace: 'nowrap' }}>
                    {lineTotal > 0 ? `EGP ${lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                  </strong>
                </div>
              )}

              {/* Column 7: Remove / Clear button */}
              <div className="per-remove-desktop-cell">
                {(rows.length > 1 || hasAnyInput) && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ minHeight: 34, padding: '0 8px' }}
                    onClick={() => {
                      if (rows.length > 1) {
                        setRows((p) => p.filter((_, i) => i !== idx))
                      } else {
                        setRows([createEmptyRow()])
                      }
                    }}
                    title={rows.length > 1 ? 'Remove row' : 'Clear row'}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              {/* Per-item Priority & Note inside the item card */}
              <div
                style={{
                  gridColumn: '1 / -1',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                  paddingTop: 4,
                }}
              >
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                  {lang === 'ar' ? 'الأولوية:' : 'Item priority:'}
                </span>
                <select
                  className="input"
                  aria-label="Item priority"
                  style={{
                    width: 88,
                    height: 28,
                    fontSize: 12,
                    padding: '0 6px',
                    color: row.priority === 'Urgent' ? '#b91c1c' : 'var(--text-main)',
                    fontWeight: row.priority === 'Urgent' ? 700 : 500,
                  }}
                  value={row.priority || 'Normal'}
                  onChange={(e) => {
                    const nextPriority = e.target.value
                    setRows((prev) =>
                      prev.map((r, i) =>
                        i === idx
                          ? {
                              ...r,
                              priority: nextPriority,
                              urgentDate: nextPriority === 'Urgent' ? r.urgentDate || datePlusDays(1) : '',
                            }
                          : r
                      )
                    )
                  }}
                >
                  <option value="Normal">{lang === 'ar' ? 'عادي' : 'Normal'}</option>
                  <option value="Urgent">{lang === 'ar' ? 'عاجل' : 'Urgent'}</option>
                </select>
                {row.priority === 'Urgent' && (
                  <input
                    type="date"
                    className="input"
                    aria-label="Urgent needed date"
                    value={row.urgentDate || datePlusDays(1)}
                    min={datePlusDays(0)}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, urgentDate: e.target.value } : r))
                      )
                    }
                    style={{
                      width: 132,
                      height: 28,
                      fontSize: 12,
                      padding: '0 6px',
                      borderColor: '#fca5a5',
                      color: '#b91c1c',
                      fontWeight: 600,
                    }}
                  />
                )}
                <input
                  className="input"
                  aria-label="Item note"
                  style={{ width: 175, height: 28, fontSize: 12, padding: '0 8px' }}
                  value={row.note || ''}
                  onChange={(e) =>
                    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, note: e.target.value } : r)))
                  }
                  placeholder={lang === 'ar' ? 'ملاحظة للصنف (اختياري)' : 'Item note (optional)'}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* ADD ROW + READY PILL */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, flexWrap: 'wrap', gap: 10 }}>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setRows((prev) => [...prev, createEmptyRow()])}
        >
          <PlusCircle size={16} /> {lang === 'ar' ? '+ إضافة صنف آخر' : '+ Add Another Item'}
        </button>

        {validOrderLines.length > 0 && (
          <span className="pill pill-green" style={{ fontSize: 13 }}>
            {lang === 'ar' ? `جاهز: ${validOrderLines.length} صنف` : `Ready: ${validOrderLines.length} item(s)`}
          </span>
        )}
      </div>

      {canSeePrices && validOrderLines.length > 0 && (
        <div className="per-total-bar">
          <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--sidebar-bg)' }}>
            {lang === 'ar' ? 'إجمالي تكلفة الطلب (السعر × الكمية):' : 'Total Order Cost (Price × Qty):'}
          </span>
          <strong style={{ fontSize: 18, color: 'var(--sidebar-bg)' }}>
            EGP {grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </strong>
        </div>
      )}

      {vegLockNotice && (
        <div className="notice notice-amber" style={{ marginTop: 12, justifyContent: 'space-between', alignItems: 'center' }}>
          <span>⚠️ {vegLockNotice}</span>
          <button type="button" className="btn btn-outline" style={{ minHeight: 28, fontSize: 12, padding: '2px 8px' }} onClick={() => setVegLockNotice('')}>
            ✕
          </button>
        </div>
      )}

      <div
        style={{
          marginTop: 14,
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 8, width: '100%', maxWidth: 440, marginLeft: 'auto' }}>
          {orderMode === 'vegetables' ? (
            <>
              <div className="notice notice-green" style={{ fontSize: 12.5, fontWeight: 600 }}>
                🥬 {lang === 'ar'
                  ? 'طلب خضروات مباشر: يُرسل مباشرة إلى مورد الخضروات عبر واتساب ويمر بنفس دورة الاستلام والمتابعة.'
                  : 'Direct Vegetables Order: sent straight to your vegetable supplier via WhatsApp and tracked through Receiving & History.'}
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  {lang === 'ar' ? 'مورد الخضروات:' : 'Vegetables Supplier:'}
                </label>
                <select
                  className="input"
                  style={{ width: '100%' }}
                  value={resolvedVegSupplier}
                  onChange={(e) => setVegSupplier(e.target.value)}
                >
                  <option value={resolvedVegSupplier}>{resolvedVegSupplier}</option>
                  {branchSuppliers
                    .filter((s) => s.name !== resolvedVegSupplier)
                    .map((s) => (
                      <option key={s.poster_supplier_id} value={s.name}>{s.name}</option>
                    ))}
                </select>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-lg btn-full"
                disabled={validOrderLines.length === 0}
                onClick={handleSubmitOrder}
              >
                <MessageSquare size={16} />{' '}
                {lang === 'ar'
                  ? `إرسال طلب الخضروات للمورد واتساب (${validOrderLines.length})`
                  : `Send Vegetables Order to Supplier via WhatsApp (${validOrderLines.length})`}
              </button>
            </>
          ) : (
            <>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {lang === 'ar'
                  ? 'يُرسل الطلب مباشرة إلى مكتب مراقبة التكاليف للموافقة والإرسال للمورد عبر واتساب.'
                  : 'Request is sent directly to Cost Control Office for approval and WhatsApp order to the supplier.'}
              </span>
              <button
                type="button"
                className="btn btn-primary btn-lg btn-full"
                disabled={validOrderLines.length === 0}
                onClick={handleSubmitOrder}
              >
                <Send size={16} />{' '}
                {lang === 'ar'
                  ? `إرسال الطلب لمكتب مراقبة التكاليف (${validOrderLines.length})`
                  : `Send Request to Cost Control Office (${validOrderLines.length})`}
              </button>
            </>
          )}
        </div>
      </div>

      {/* VISUAL PHOTO CATALOG (ALL CATEGORIES & ITEMS OPEN SO STAFF CAN PICK BY PHOTO) */}
      <div className="visual-catalog-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: 'var(--sidebar-bg)' }}>
              {lang === 'ar' ? 'اختر الأصناف بالصور (جميع الفئات مفتوحة)' : 'Browse & Add by Photo — All Categories Open'}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
              {lang === 'ar'
                ? 'اضغط على أي صنف لإضافته إلى الطلب أعلاه بدون الحاجة لكتابة الاسم يدوياً.'
                : 'Tap any item card to add it straight to your order above — no spelling guesswork needed.'}
            </p>
          </div>
          <span className="pill pill-green" style={{ fontSize: 13, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShoppingBag size={14} /> {lang === 'ar' ? 'السلة' : 'Basket'} · {validOrderLines.length}
          </span>
        </div>

        <div style={{ position: 'relative', marginTop: 12 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="input"
            style={{ width: '100%', paddingLeft: 36, background: '#ffffff' }}
            placeholder={lang === 'ar' ? 'ابحث بالاسم أو الكود...' : 'Search by name or item code...'}
            value={browseSearch}
            onChange={(e) => setBrowseSearch(e.target.value)}
          />
        </div>

        {(() => {
          const getBrowseTab = (item) => {
            if (role.id === 'chef' || role.id === 'bartender') {
              return item.subCategory || item.category
            }
            if (item.category === 'Non-Food Supplies') {
              if (item.subCategory === 'Tableware & Glassware') return 'Tableware & Glassware'
              return 'Equipment & Tools'
            }
            return item.category
          }

          const tabList = Array.from(new Set(catalogItems.map(getBrowseTab).filter(Boolean)))
          const activeBrowseTab = tabList.includes(browseCat) ? browseCat : tabList[0] || ''
          const bq = normalizeSearchText(browseSearch)
          const visibleCards = catalogItems.filter((item) => {
            if (!bq && activeBrowseTab && getBrowseTab(item) !== activeBrowseTab) return false
            if (!bq) return true
            return matchesSearchQuery(item, browseSearch)
          })

          const adjustFromCard = (item, delta) => {
            if (delta > 0 && checkMixViolation(item)) return
            setRows((prev) => {
              const existingIdx = prev.findIndex((r) => r.itemId === item.id)
              if (existingIdx >= 0) {
                const cur = Number(prev[existingIdx].qty || 0)
                const next = Number((cur + delta).toFixed(2))
                if (next <= 0) {
                  const filtered = prev.filter((_, i) => i !== existingIdx)
                  return filtered.length > 0 ? filtered : [createEmptyRow()]
                }
                return prev.map((r, i) => (i === existingIdx ? { ...r, qty: String(next) } : r))
              }
              if (delta <= 0) return prev
              const newRow = {
                rowKey: `ROW-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                itemId: item.id,
                name: item.name,
                spec: item.spec || '',
                category: item.category || '',
                subCategory: item.subCategory || '',
                isVegetable: isVegEntry(item),
                unit: item.unit || 'pcs',
                emoji: item.emoji || '📦',
                photo: item.photo || null,
                inStock: item.stock,
                unitPrice: item.lastPaid > 0 ? String(item.lastPaid) : '',
                qty: String(delta),
                defaultSupplier: item.defaultSupplier || 'Approved Supplier',
              }
              const emptyIdx = prev.findIndex((r) => !r.itemId && !r.name.trim())
              if (emptyIdx >= 0) {
                return prev.map((r, i) => (i === emptyIdx ? newRow : r))
              }
              return [...prev, newRow]
            })
          }

          const setCardQty = (item, rawVal) => {
            setRows((prev) => {
              const existingIdx = prev.findIndex((r) => r.itemId === item.id)
              if (existingIdx >= 0) {
                return prev.map((r, i) => (i === existingIdx ? { ...r, qty: rawVal } : r))
              }
              return prev
            })
          }

          return (
            <>
              <div className="visual-cat-pills">
                {tabList.map((cat) => {
                  const count = catalogItems.filter((c) => getBrowseTab(c) === cat).length
                  return (
                    <button
                      key={cat}
                      type="button"
                      className={`visual-cat-pill ${activeBrowseTab === cat ? 'active' : ''}`}
                      onClick={() => setBrowseCat(cat)}
                    >
                      {cat === 'Produce (Veg & Fruit)'
                        ? (lang === 'ar' ? '🥬 الخضروات (مباشرة للمورد)' : '🥬 Vegetables (Direct)')
                        : translateCategory(cat, lang)} ({count})
                    </button>
                  )
                })}
              </div>

              <div className="visual-catalog-grid">
                {visibleCards.map((item) => {
                  const inOrderRow = rows.find((r) => r.itemId === item.id)
                  const isAdded = Boolean(inOrderRow)
                  const inOrderQty = Number(inOrderRow?.qty || 0)

                  return (
                    <div key={item.id} className={`visual-item-card ${isAdded ? 'in-basket' : ''}`}>
                      <div className="visual-item-photo">
                        {item.photo ? (
                          <img
                            src={item.photo}
                            alt={item.name}
                            loading="lazy"
                            onClick={() => setZoomPhoto({ src: item.photo, name: item.name })}
                          />
                        ) : (
                          <span style={{ fontSize: 44 }}>{item.emoji || '📦'}</span>
                        )}
                      </div>
                      <div className="visual-item-body">
                        <div className="visual-item-title-row">
                          <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text-main)', lineHeight: 1.25 }}>
                            {lang === 'ar' ? item.nameAr || item.name : item.name}
                          </div>
                          <span className="visual-unit-pill">{item.unit}</span>
                        </div>

                        <div className="visual-item-meta">
                          <div>
                            📦 {lang === 'ar' ? 'المخزون:' : 'In stock:'} <strong>{Number(Number(item.stock || 0).toFixed(2))} {item.unit}</strong>
                          </div>
                          {canSeePrices && item.lastPaid > 0 && (
                            <div>
                              💵 {lang === 'ar' ? 'آخر سعر:' : 'Last price:'} <strong>EGP {item.lastPaid.toFixed(2)}</strong>
                            </div>
                          )}
                        </div>

                        <div style={{ marginTop: 'auto', paddingTop: 4 }}>
                          {isAdded ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  style={{ minHeight: 36, padding: '0 10px', fontWeight: 800 }}
                                  onClick={() => adjustFromCard(item, inOrderQty > 0 ? -1 : 0)}
                                >
                                  −
                                </button>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  className="input"
                                  placeholder="0"
                                  aria-label={item.name}
                                  style={{
                                    flex: 1,
                                    minWidth: 54,
                                    textAlign: 'center',
                                    fontWeight: 800,
                                    fontSize: 13.5,
                                    color: 'var(--primary)',
                                    padding: '6px 4px',
                                  }}
                                  value={inOrderRow?.qty ?? ''}
                                  onChange={(e) => setCardQty(item, e.target.value)}
                                />
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  style={{ minHeight: 36, padding: '0 10px', fontWeight: 800 }}
                                  onClick={() => adjustFromCard(item, 1)}
                                >
                                  +
                                </button>
                              </div>
                              <select
                                className="input"
                                style={{ width: '100%', minHeight: 30, fontSize: 12, padding: '2px 6px', fontWeight: 600 }}
                                value={inOrderRow?.unit || item.unit || 'pcs'}
                                onChange={(e) =>
                                  setRows((prev) =>
                                    prev.map((r) => (r.itemId === item.id ? { ...r, unit: e.target.value } : r))
                                  )
                                }
                              >
                                {Array.from(
                                  new Set([inOrderRow?.unit || item.unit || 'pcs', 'pcs', 'box (12 pcs)', 'case (24 pcs)', 'pack', 'kg', 'L'])
                                ).map((u) => (
                                  <option key={u} value={u}>
                                    {u === 'box' ? 'box (12 pcs)' : u}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ width: '100%', justifyContent: 'center', minHeight: 38 }}
                              onClick={() => adjustFromCard(item, 1)}
                            >
                              {lang === 'ar' ? '+ أضف للطلب' : '+ Add'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
                {visibleCards.length === 0 && (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                    No items match "{browseSearch}".
                  </div>
                )}
              </div>
            </>
          )
        })()}
      </div>

      {/* Photo Zoom Modal */}
      {zoomPhoto && (
        <div className="modal-backdrop" onClick={() => setZoomPhoto(null)}>
          <div className="modal-box" style={{ maxWidth: 420, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>{zoomPhoto.name}</h3>
            <img src={zoomPhoto.src} alt={zoomPhoto.name} style={{ width: '100%', maxHeight: 340, objectFit: 'contain', borderRadius: 10 }} />
            <div style={{ marginTop: 12 }}>
              <button className="btn btn-outline" onClick={() => setZoomPhoto(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Item Modal */}
      {renameTarget && (
        <div className="modal-backdrop" onClick={() => setRenameTarget(null)}>
          <div className="modal-box" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>✏️ Rename Item</h2>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>New Name *:</label>
              <input className="input" style={{ width: '100%' }} value={renameName} onChange={(e) => setRenameName(e.target.value)} autoFocus />
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Spec:</label>
              <input className="input" style={{ width: '100%' }} value={renameSpec} onChange={(e) => setRenameSpec(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setRenameTarget(null)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!renameName.trim()}
                onClick={() => {
                  if (onRenameItem) onRenameItem({ itemId: renameTarget.id, newName: renameName.trim(), newSpec: renameSpec.trim() })
                  setRows((prev) =>
                    prev.map((r) => (r.itemId === renameTarget.id ? { ...r, name: renameName.trim(), spec: renameSpec.trim() } : r))
                  )
                  setRenameTarget(null)
                }}
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Item Modal */}
      {showAddOrderItem && (
        <div className="modal-backdrop" onClick={() => setShowAddOrderItem(false)}>
          <div className="modal-box" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>➕ Add New Item ({branchObj.name})</h2>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Item Name *:</label>
              <input
                className="input"
                style={{ width: '100%' }}
                placeholder="e.g. Kraft Takeaway Box 1000ml"
                value={newOrderItemName}
                onChange={(e) => setNewOrderItemName(e.target.value)}
                autoFocus
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Category:</label>
                <select className="input" style={{ width: '100%' }} value={newOrderItemCat} onChange={(e) => setNewOrderItemCat(e.target.value)}>
                  <option value="Packaging & Cleaning">Packaging &amp; Cleaning</option>
                  <option value="Non-food">Non-Food &amp; Equipment</option>
                  <option value="Drinks">Drinks</option>
                  <option value="Food">Food</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Unit:</label>
                <select className="input" style={{ width: '100%' }} value={newOrderItemUnit} onChange={(e) => setNewOrderItemUnit(e.target.value)}>
                  <option value="pcs">pcs</option>
                  <option value="kg">kg</option>
                  <option value="L">L</option>
                  <option value="packs">packs</option>
                  <option value="box">box</option>
                </select>
              </div>
            </div>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                marginBottom: 14,
                borderRadius: 10,
                border: `1.5px solid ${newOrderPhysicalChecked ? '#14532d' : 'var(--border)'}`,
                background: newOrderPhysicalChecked ? '#f0fdf4' : 'var(--bg-subtle)',
                cursor: 'pointer',
                fontSize: 13.5,
                fontWeight: 700,
                color: newOrderPhysicalChecked ? '#14532d' : 'var(--text-main)',
              }}
            >
              <input
                type="checkbox"
                checked={newOrderPhysicalChecked}
                onChange={(e) => setNewOrderPhysicalChecked(e.target.checked)}
                style={{ width: 17, height: 17, accentColor: '#14532d', cursor: 'pointer' }}
              />
              <span>
                {lang === 'ar'
                  ? 'لقد تحققت من المخزون فعلياً (I checked physically on stock)'
                  : 'I checked physically on stock'}
              </span>
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setShowAddOrderItem(false)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!newOrderItemName.trim() || !newOrderPhysicalChecked}
                onClick={() => {
                  if (onAddCustomItem) {
                    onAddCustomItem({
                      branchId: activeBranch,
                      name: newOrderItemName.trim(),
                      spec: `${newOrderItemCat} · Added manually`,
                      category: newOrderItemCat === 'Packaging & Cleaning' ? 'Consumables' : newOrderItemCat,
                      subType: newOrderItemCat === 'Non-food' ? 'Tableware & Glassware' : newOrderItemCat,
                      unit: newOrderItemUnit,
                      initialQty: 0,
                      addedDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ (\d{4})$/, ', $1'),
                      physicalChecked: true,
                    })
                  }
                  setNewOrderPhysicalChecked(false)
                  setShowAddOrderItem(false)
                }}
              >
                <CheckCircle2 size={15} /> Add Item
              </button>
            </div>
          </div>
        </div>
      )}

      {showScrollTop && (
        <button
          type="button"
          onClick={() => {
            if (topOrderRef.current) {
              topOrderRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }
          }}
          style={{
            position: 'fixed',
            right: 20,
            bottom: 78,
            zIndex: 60,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 16px',
            borderRadius: 999,
            border: '1px solid #0e3a2a',
            background: '#0e3a2a',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 13.5,
            boxShadow: '0 6px 20px rgba(14, 58, 42, 0.28)',
            cursor: 'pointer',
          }}
          aria-label="Scroll to order summary"
        >
          <ArrowUp size={16} />
          <span>
            {validOrderLines.length > 0
              ? lang === 'ar'
                ? `العودة للطلب (${validOrderLines.length})`
                : `Back to Order (${validOrderLines.length})`
              : lang === 'ar'
              ? 'أعلى'
              : 'Top'}
          </span>
        </button>
      )}

      {/* Smart Order List (Text / Photo) Modal */}
      {showOrderListModal && (
        <div className="modal-backdrop" onClick={() => setShowOrderListModal(false)}>
          <div className="modal-box" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 19, color: '#0e3a2a' }}>
                📋 {lang === 'ar' ? 'تحويل قائمة الطلب (نص أو صورة) إلى بطاقات' : 'Smart Order List (Text / Photo)'}
              </h2>
              <button
                type="button"
                className="btn btn-outline"
                style={{ minHeight: 32, padding: '4px 10px' }}
                onClick={() => setShowOrderListModal(false)}
              >
                ✕
              </button>
            </div>
            <p className="page-subtitle" style={{ marginBottom: 12 }}>
              {lang === 'ar'
                ? 'الصق قائمة اليوم (بالعربية أو الإنجليزية، في سطور منفصلة أو مفصولة بفاصلة) أو أرفق صورة القائمة المكتوبة — سيتم تحويل كل صنف تلقائياً إلى بطاقة طلب منفصلة.'
                : 'Paste your accumulated daily list (in Arabic or English, one per line or comma-separated) and/or attach a photo of your handwritten list — each item becomes an individual order card.'}
            </p>

            <div className="card" style={{ marginBottom: 12, padding: 12, background: 'var(--bg-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <strong style={{ fontSize: 13.5 }}>
                    {lang === 'ar' ? '١. صورة القائمة (اختياري)' : '1. Handwritten List Photo (Optional)'}
                  </strong>
                </div>
                <label className="btn btn-outline" style={{ cursor: 'pointer', minHeight: 34 }}>
                  <Camera size={15} />{' '}
                  {orderListPhotoName
                    ? `📷 ${orderListPhotoName}`
                    : lang === 'ar'
                    ? 'إرفاق صورة القائمة'
                    : 'Upload List Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      setOrderListPhotoName(file.name)
                      setOrderListPhotoError('')
                      setOrderListPhotoLoading(true)
                      const reader = new FileReader()
                      reader.onload = () => {
                        const rawUrl = String(reader.result || '')
                        const img = new Image()
                        img.onload = async () => {
                          try {
                            const maxSide = 1024
                            const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
                            const canvas = document.createElement('canvas')
                            canvas.width = Math.round(img.width * scale)
                            canvas.height = Math.round(img.height * scale)
                            const ctx = canvas.getContext('2d')
                            ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
                            const compressed = canvas.toDataURL('image/jpeg', 0.8)
                            setOrderListPhotoUrl(compressed)
                            const isSameDuck = typeof window !== 'undefined' && window.location.hostname.includes('duckdns.org')
                            const apiBase = isSameDuck
                              ? ''
                              : (import.meta.env.VITE_API_URL || 'https://lcpurchasing.duckdns.org').replace(/\/+$/, '')
                            const res = await fetch(`${apiBase}/api/ocr-list`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ imageDataUrl: compressed }),
                            })
                            const rawBody = await res.text()
                            let data = null
                            try {
                              data = JSON.parse(rawBody)
                            } catch {
                              data = null
                            }
                            if (res.ok && data?.ok && data?.text) {
                              const nextText = orderListText.trim() ? `${orderListText.trim()}\n${data.text}` : data.text
                              setOrderListText(nextText)
                              setParsedOrderRows(parseOrderListTextToRows(nextText))
                            } else {
                              setOrderListPhotoError(
                                lang === 'ar'
                                  ? 'تعذّر قراءة الصورة تلقائياً — يمكنك كتابة الأصناف يدوياً بالأسفل.'
                                  : `Could not read photo automatically (HTTP ${res.status}: ${data?.error || 'timeout/error'}). You can type items below.`
                              )
                            }
                          } catch (err) {
                            setOrderListPhotoError(
                              lang === 'ar'
                                ? 'تعذّر الاتصال بخدمة قراءة الصور — اكتب الأصناف بالأسفل.'
                                : `Could not reach photo OCR service (${err?.message || 'network'}). Please type items below.`
                            )
                          } finally {
                            setOrderListPhotoLoading(false)
                          }
                        }
                        img.onerror = () => {
                          setOrderListPhotoUrl(rawUrl)
                          setOrderListPhotoLoading(false)
                        }
                        img.src = rawUrl
                      }
                      reader.readAsDataURL(file)
                    }}
                  />
                </label>
              </div>
              {orderListPhotoLoading && (
                <div style={{ marginTop: 8, fontSize: 13, fontWeight: 700, color: '#0e3a2a' }}>
                  ⏳ {lang === 'ar' ? 'جاري قراءة القائمة من الصورة...' : 'Reading items from photo...'}
                </div>
              )}
              {orderListPhotoError && (
                <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 700, color: '#b42318' }}>
                  {orderListPhotoError}
                </div>
              )}
              {orderListPhotoUrl && (
                <div style={{ marginTop: 10 }}>
                  <img
                    src={orderListPhotoUrl}
                    alt={orderListPhotoName}
                    style={{ maxHeight: 150, borderRadius: 8, border: '1px solid var(--border)' }}
                  />
                </div>
              )}
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                {lang === 'ar'
                  ? '٢. اكتب أو الصق أصناف اليوم (في سطور أو مفصولة بفاصلة):'
                  : '2. Write or paste your daily items (one per line or comma-separated):'}
              </label>
              <textarea
                className="textarea"
                rows={5}
                style={{ width: '100%', padding: '10px 12px', fontSize: 14, lineHeight: 1.5 }}
                placeholder={
                  lang === 'ar'
                    ? 'أمثلة:\nطماطم 5 كيلو\nلبن 10 لتر\nبيض 2\nBeef Fillet 3 kg'
                    : 'Examples:\n5 kg tomato\n10 L milk\nطماطم 4 كيلو\nBeef Fillet 3 kg'
                }
                value={orderListText}
                onChange={(e) => setOrderListText(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={!orderListText.trim()}
                  onClick={() => {
                    setParsedOrderRows(parseOrderListTextToRows(orderListText))
                  }}
                >
                  🔍 {lang === 'ar' ? 'تحليل القائمة ومعاينة البطاقات' : 'Parse List & Preview Order Cards'}
                </button>
              </div>
            </div>

            {parsedOrderRows.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6, color: '#0e3a2a' }}>
                  {lang === 'ar'
                    ? `٣. الأصناف المطابقة (${parsedOrderRows.length}):`
                    : `3. Matched Order Cards (${parsedOrderRows.length}):`}
                </div>
                <div className="table-wrap" style={{ maxHeight: 240, overflowY: 'auto' }}>
                  <table>
                    <thead>
                      <tr>
                        <th>{lang === 'ar' ? 'النص' : 'Input'}</th>
                        <th>{lang === 'ar' ? 'الصنف في النظام' : 'Catalog Item'}</th>
                        <th style={{ width: 95 }}>{lang === 'ar' ? 'الكمية' : 'Qty'}</th>
                        <th style={{ width: 42 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedOrderRows.map((pr, i) => {
                        const selectedCatalogItem = pr.itemId ? catalogItems.find((c) => c.id === pr.itemId) : null
                        const isComboOpen = smartComboIdx === i
                        const comboMatches = isComboOpen
                          ? (smartComboQuery.trim()
                              ? catalogItems.filter((c) => matchesSearchQuery(c, smartComboQuery.trim()))
                              : catalogItems
                            ).slice(0, 25)
                          : []
                        const selectedDisplay = selectedCatalogItem
                          ? `${selectedCatalogItem.emoji} ${lang === 'ar' ? selectedCatalogItem.nameAr || selectedCatalogItem.name : selectedCatalogItem.name} (${selectedCatalogItem.unit})`
                          : ''
                        return (
                        <tr key={pr.key}>
                          <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {pr.rawLine}
                            {!pr.matched && (
                              <div style={{ color: '#b42318', fontWeight: 700 }}>
                                {lang === 'ar' ? '⚠️ لم يتم التعرف عليه — ابحث بالاسم أو احذفه' : '⚠️ Not matched — type to search or remove (✕)'}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ position: 'relative' }}>
                              <input
                                type="text"
                                className="input"
                                style={{
                                  width: '100%',
                                  fontSize: 12.5,
                                  padding: '5px 8px',
                                  borderColor: !pr.itemId ? '#dc2626' : undefined,
                                }}
                                placeholder={lang === 'ar' ? 'ابحث بالاسم...' : 'Type to search item...'}
                                value={isComboOpen ? smartComboQuery : selectedDisplay}
                                onFocus={() => {
                                  setSmartComboIdx(i)
                                  setSmartComboQuery('')
                                }}
                                onChange={(e) => {
                                  setSmartComboIdx(i)
                                  setSmartComboQuery(e.target.value)
                                }}
                                onBlur={() => {
                                  setTimeout(() => {
                                    setSmartComboIdx((prev) => (prev === i ? null : prev))
                                  }, 180)
                                }}
                              />
                              {isComboOpen && (
                                <div
                                  style={{
                                    marginTop: 4,
                                    maxHeight: 160,
                                    overflowY: 'auto',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: 8,
                                    background: '#ffffff',
                                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.12)',
                                  }}
                                >
                                  {comboMatches.length === 0 ? (
                                    <div style={{ padding: '6px 10px', fontSize: 12, color: '#64748b' }}>
                                      {lang === 'ar' ? 'لا توجد نتائج مطابقة' : 'No matching items'}
                                    </div>
                                  ) : (
                                    comboMatches.map((c) => (
                                      <button
                                        key={c.id}
                                        type="button"
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={() => {
                                          setParsedOrderRows((prev) =>
                                            prev.map((r, ri) => (ri === i ? { ...r, itemId: c.id, matched: true } : r))
                                          )
                                          setSmartComboIdx(null)
                                          setSmartComboQuery('')
                                        }}
                                        style={{
                                          display: 'block',
                                          width: '100%',
                                          textAlign: 'left',
                                          padding: '6px 10px',
                                          fontSize: 12.5,
                                          background: pr.itemId === c.id ? '#ecfdf5' : 'transparent',
                                          border: 'none',
                                          borderBottom: '1px solid #f1f5f9',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        {c.emoji} {lang === 'ar' ? c.nameAr || c.name : c.name} <span style={{ color: '#64748b' }}>({c.unit})</span>
                                      </button>
                                    ))
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0.01"
                              step="any"
                              className="input"
                              style={{ width: '100%', padding: '4px 6px', fontWeight: 700 }}
                              value={pr.qty}
                              onChange={(e) =>
                                setParsedOrderRows((prev) =>
                                  prev.map((r, ri) => (ri === i ? { ...r, qty: e.target.value } : r))
                                )
                              }
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-outline"
                              style={{ minHeight: 28, padding: '2px 8px' }}
                              onClick={() => setParsedOrderRows((prev) => prev.filter((_, ri) => ri !== i))}
                            >
                              ✕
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

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setShowOrderListModal(false)}>
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={parsedOrderRows.length === 0 || parsedOrderRows.some((r) => !r.itemId)}
                onClick={() => {
                  const mergedByItem = new Map()
                  for (const pr of parsedOrderRows) {
                    if (!pr.itemId) continue
                    const prevEntry = mergedByItem.get(pr.itemId)
                    if (prevEntry) {
                      prevEntry.qty = Number((prevEntry.qty + Number(pr.qty || 1)).toFixed(2))
                    } else {
                      mergedByItem.set(pr.itemId, { itemId: pr.itemId, qty: Number(pr.qty || 1) })
                    }
                  }
                  const newRows = Array.from(mergedByItem.values())
                    .map((pr, idx) => {
                      const item = catalogItems.find((c) => c.id === pr.itemId)
                      if (!item) return null
                      return {
                        rowKey: `ROW-BULK-${Date.now()}-${idx}`,
                        itemId: item.id,
                        name: item.name,
                        spec: item.spec || '',
                        category: item.category || '',
                        subCategory: item.subCategory || '',
                        isVegetable: isVegEntry(item),
                        unit: item.unit || 'pcs',
                        emoji: item.emoji || '📦',
                        photo: item.photo || null,
                        inStock: item.stock,
                        unitPrice: item.lastPaid > 0 ? String(item.lastPaid) : '',
                        qty: String(pr.qty || '1'),
                        priority: 'Normal',
                        note: orderListPhotoName ? `List photo: ${orderListPhotoName}` : '',
                        defaultSupplier: item.defaultSupplier || 'Approved Supplier',
                      }
                    })
                    .filter(Boolean)

                  const hasMixedInBulk = newRows.some(isVegEntry) && newRows.some((r) => !isVegEntry(r))
                  const conflictWithCurrent =
                    (orderMode === 'vegetables' && newRows.some((r) => !isVegEntry(r))) ||
                    (orderMode === 'regular' && newRows.some(isVegEntry))
                  if (hasMixedInBulk || conflictWithCurrent) {
                    setVegLockNotice(
                      lang === 'ar'
                        ? 'لا يمكن خلط الخضروات مع باقي الأصناف في نفس الطلب. أرسل طلب الخضروات للمورد أولاً.'
                        : 'Cannot mix Vegetables with other items in the same order. Send Vegetables directly to the supplier first.'
                    )
                    setShowOrderListModal(false)
                    return
                  }
                  setRows((prev) => {
                    const nonEmpty = prev.filter((r) => r.itemId && (r.name || '').trim())
                    return [...nonEmpty, ...newRows]
                  })
                  setShowOrderListModal(false)
                }}
              >
                <CheckCircle2 size={15} />{' '}
                {lang === 'ar'
                  ? `إضافة ${parsedOrderRows.length} صنف للطلب`
                  : `Add ${parsedOrderRows.length} Items to Order`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Direct Vegetables WhatsApp Modal */}
      {vegWhatsappOrder && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setVegWhatsappOrder(null)
            onNavigate('my_requests')
          }}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>
              🥬 {lang === 'ar' ? `إرسال طلب الخضروات — ${vegWhatsappOrder.prId}` : `Send Vegetables Order — ${vegWhatsappOrder.prId}`}
            </h2>
            <p className="page-subtitle" style={{ marginBottom: 12 }}>
              {lang === 'ar'
                ? `تم تسجيل الطلب وإعداده للإرسال مباشرة إلى ${vegWhatsappOrder.supplier} عبر واتساب.`
                : `Order logged in the system and ready to send straight to ${vegWhatsappOrder.supplier} via WhatsApp.`}
            </p>
            <textarea
              className="textarea"
              style={{ minHeight: 190, fontFamily: 'monospace', fontSize: 12.5 }}
              value={vegWhatsappText}
              onChange={(e) => setVegWhatsappText(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  navigator.clipboard?.writeText(vegWhatsappText)
                  setVegCopied(true)
                }}
              >
                <Copy size={15} /> {vegCopied ? (lang === 'ar' ? 'تم النسخ!' : 'Copied!') : (lang === 'ar' ? 'نسخ' : 'Copy')}
              </button>
              <a
                className="btn btn-primary"
                href={`https://wa.me/?text=${encodeURIComponent(vegWhatsappText)}`}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  setVegWhatsappOrder(null)
                  onNavigate('my_requests')
                }}
              >
                <ExternalLink size={15} /> {lang === 'ar' ? 'إرسال عبر واتساب' : 'Open WhatsApp & Send'}
              </a>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setVegWhatsappOrder(null)
                  onNavigate('my_requests')
                }}
              >
                {lang === 'ar' ? 'تم / عرض طلباتي' : 'Done / View My Orders'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
