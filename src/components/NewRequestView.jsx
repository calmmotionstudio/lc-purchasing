import React, { useState, useMemo, useEffect } from 'react'
import {
  Search,
  RotateCcw,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  X,
  ShoppingCart,
  ChevronDown,
  ChevronUp,
  Edit3,
  PlusCircle,
} from 'lucide-react'
import { BRANCHES, CURATED_CATALOG } from '../data/seedData'
import { classifyPosterItem, getBranchCairoPhoto } from '../data/inventoryUtils'

function getPosterEmoji(cat, foodSub, posterId, name) {
  const curated = CURATED_CATALOG.find(
    (c) => (c.posterId && c.posterId === posterId) || c.name.toLowerCase() === (name || '').toLowerCase()
  )
  if (curated?.emoji) return curated.emoji
  if (cat === 'Drinks') return '🥤'
  if (cat === 'Consumables') return '📦'
  if (foodSub === 'Meat & Seafood') return '🥩'
  if (foodSub === 'Produce (Veg & Fruit)') return '🥬'
  if (foodSub === 'Dairy & Eggs') return '🧀'
  return '🍽️'
}

export default function NewRequestView({
  state,
  branchFilter,
  role,
  lang,
  t,
  prefillOrderQty,
  onClearPrefill,
  onSaveStockCheck,
  onSubmitPR,
  onNavigate,
  onRenameItem,
  onAddCustomItem,
}) {
  const activeBranch = branchFilter === 'all' ? 'boho' : branchFilter
  const branchObj = BRANCHES.find((b) => b.id === activeBranch) || BRANCHES[0]
  const canSeePrices = role.canViewPrices
  const canEditCatalog = role.id === 'owner' || role.id === 'manager'

  const [renameTarget, setRenameTarget] = useState(null)
  const [renameName, setRenameName] = useState('')
  const [renameSpec, setRenameSpec] = useState('')
  const [showAddOrderItem, setShowAddOrderItem] = useState(false)
  const [newOrderItemName, setNewOrderItemName] = useState('')
  const [newOrderItemUnit, setNewOrderItemUnit] = useState('pcs')
  const [newOrderItemCat, setNewOrderItemCat] = useState('Packaging & Cleaning')

  const [viewMode, setViewMode] = useState('quick') // quick | photo
  // Collapsed by default so Chef/Bartender/Manager focuses straight on Search!
  const [browseFilter, setBrowseFilter] = useState(null) // null | 'ordered' | 'Food' | 'Drinks' | 'Packaging & Cleaning' | 'Non-Food Supplies' | 'all'
  const [includeManagerFood, setIncludeManagerFood] = useState(false)
  const [search, setSearch] = useState('')
  const [showMoreCount, setShowMoreCount] = useState(80)
  const [neededBy, setNeededBy] = useState('2026-11-21')
  const [quantities, setQuantities] = useState({})
  const [checkItem, setCheckItem] = useState(null)
  const [countedInput, setCountedInput] = useState('')
  const [showBasket, setShowBasket] = useState(false)
  const [priority, setPriority] = useState('Normal')
  const [reason, setReason] = useState('Daily replenishment')

  useEffect(() => {
    setBrowseFilter(null)
    setIncludeManagerFood(false)
    setSearch('')
    setShowMoreCount(80)
  }, [role.id, activeBranch])

  useEffect(() => {
    if (prefillOrderQty && prefillOrderQty.itemId) {
      setQuantities((prev) => ({ ...prev, [prefillOrderQty.itemId]: String(prefillOrderQty.qty) }))
      if (onClearPrefill) onClearPrefill()
    }
  }, [prefillOrderQty, onClearPrefill])

  const posterBranchData = state.posterSnapshot?.branches?.[activeBranch]

  // Open incoming qty from active POs for this branch
  const incomingByItemName = useMemo(() => {
    const map = {}
    state.pos
      .filter(
        (p) =>
          p.branchId === activeBranch &&
          p.status !== 'Received' &&
          p.status !== 'Closed' &&
          p.orderedQty > p.receivedQty
      )
      .forEach((p) => {
        const key = (p.itemName || '').toLowerCase()
        map[key] = Number(((map[key] || 0) + (p.orderedQty - p.receivedQty)).toFixed(3))
      })
    return map
  }, [state.pos, activeBranch])

  // Role-based category restriction:
  // Chef -> Food only | Bartender -> Drinks only | Restaurant Manager -> Non-food / Packaging / Equipment / Drinks first (Food optional override) | Owner -> All (Non-food first)
  const allowedCategories = useMemo(() => {
    if (role.id === 'chef') return ['Food']
    if (role.id === 'bartender') return ['Drinks']
    if (role.id === 'manager') {
      return includeManagerFood
        ? ['Packaging & Cleaning', 'Non-Food Supplies', 'Drinks', 'Food']
        : ['Packaging & Cleaning', 'Non-Food Supplies', 'Drinks']
    }
    return ['Packaging & Cleaning', 'Non-Food Supplies', 'Drinks', 'Food']
  }, [role.id, includeManagerFood])

  // FULL Poster POS catalog + Non-Food Supplies/Equipment for Manager/Owner
  const fullPosterCatalog = useMemo(() => {
    const rawItems = posterBranchData?.items || []
    const defaultSup = posterBranchData?.suppliers?.[0]?.name || 'Approved Supplier'
    const nonFoodSupplies = CURATED_CATALOG.filter(
      (c) => c.category === 'Non-food' && (!c.onlyBranches || c.onlyBranches.includes(activeBranch))
    ).map((c) => {
      const ov = state.itemOverrides?.[c.id]
      return {
        id: c.id,
        posterId: c.posterId || c.id,
        name: ov?.name || c.name,
        nameAr: ov?.name || c.nameAr || c.name,
        spec: ov?.spec || `${c.subType || 'Non-Food'} · ${c.spec}`,
        category: 'Non-Food Supplies',
        posterCategory: c.subType || 'Non-Food Supplies',
        unit: c.unit || 'pcs',
        emoji: c.emoji || '🧰',
        stock: Number(state.inventoryRecords?.[activeBranch]?.[c.id]?.initialQty ?? c.posterStock?.[activeBranch] ?? 0),
        target: c.targetCoverage?.[activeBranch] ?? 10,
        incoming: incomingByItemName[(ov?.name || c.name).toLowerCase()] ?? (c.incomingQty?.[activeBranch] ?? 0),
        wasOrdered: true,
        lastSupplyDate: c.lastPaidDate || '',
        lastPaid: c.lastPaidPoster || null,
        ceiling: c.approvedCeiling || null,
        checkPolicy: c.checkPolicy || 'Optional',
        defaultSupplier: c.defaultSupplier || defaultSup,
      }
    })

    const posterMapped = rawItems.map((it) => {
      const classified = classifyPosterItem(it.name)
      const pCatLow = (it.poster_category || '').toLowerCase()
      let uiCat =
        classified.cat === 'Consumables'
          ? 'Packaging & Cleaning'
          : classified.cat === 'Drinks'
          ? 'Drinks'
          : 'Food'
      if (uiCat === 'Food') {
        if (/(clean|pack|dispos|hygiene|takeaway|paper|detergent|supplies)/.test(pCatLow)) {
          uiCat = 'Packaging & Cleaning'
        } else if (/(alcohol|beer|wine|beverage|drink|soft|coffee|tea|juice|syrup)/.test(pCatLow)) {
          uiCat = 'Drinks'
        }
      }
      const parTarget = it.min_limit > 0 ? it.min_limit : Math.max(5, Math.ceil((it.poster_stock || 0) + 5))
      const incoming = incomingByItemName[it.name.toLowerCase()] || 0
      const curatedMatch = CURATED_CATALOG.find(
        (c) => (c.posterId && c.posterId === it.poster_id) || c.name.toLowerCase() === it.name.toLowerCase()
      )
      const itemId = `POS-${activeBranch}-${it.poster_id}`
      const ov = state.itemOverrides?.[itemId] || state.itemOverrides?.[`POSTER-${it.poster_id}`]
      return {
        id: itemId,
        posterId: it.poster_id,
        name: ov?.name || it.name,
        nameAr: ov?.name || curatedMatch?.nameAr || it.name,
        spec: ov?.spec || [
          it.poster_category ? it.poster_category : classified.foodSub,
          `Poster #${it.poster_id}`,
          it.was_ordered ? `Ordered ${it.last_supply_date || 'previously'}` : 'In Poster catalog',
        ].join(' · '),
        category: uiCat,
        posterCategory: it.poster_category || '',
        unit: it.unit || 'pcs',
        emoji: getPosterEmoji(
          uiCat === 'Packaging & Cleaning' ? 'Consumables' : uiCat,
          classified.foodSub,
          it.poster_id,
          it.name
        ),
        stock: Number(it.poster_stock || 0),
        target: parTarget,
        incoming,
        wasOrdered: Boolean(it.was_ordered),
        lastSupplyDate: it.last_supply_date || '',
        lastPaid: it.prime_cost > 0 ? it.prime_cost : null,
        ceiling: it.prime_cost > 0 ? Math.round(it.prime_cost * 1.05) : null,
        checkPolicy: it.min_limit > 0 && it.poster_stock <= it.min_limit ? 'Count due' : 'Optional',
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
          posterCategory: c.subType || mappedCat,
          unit: c.unit || 'pcs',
          emoji: c.emoji || '📦',
          stock: Number(state.inventoryRecords?.[activeBranch]?.[c.id]?.initialQty ?? c.initialQty ?? 0),
          target: 10,
          incoming: incomingByItemName[(ov?.name || c.name).toLowerCase()] || 0,
          wasOrdered: false,
          lastSupplyDate: '',
          lastPaid: null,
          ceiling: null,
          checkPolicy: 'Optional',
          defaultSupplier: defaultSup,
        }
      })

    const catOrder = { 'Packaging & Cleaning': 0, 'Non-Food Supplies': 1, Drinks: 2, Food: 3 }
    return [...customMapped, ...nonFoodSupplies, ...posterMapped]
      .filter((it) => allowedCategories.includes(it.category))
      .sort((a, b) => (catOrder[a.category] ?? 9) - (catOrder[b.category] ?? 9))
  }, [posterBranchData, activeBranch, incomingByItemName, allowedCategories, state.itemOverrides, state.customItems, state.inventoryRecords])

  const counts = useMemo(() => {
    return {
      all: fullPosterCatalog.length,
      ordered: fullPosterCatalog.filter((x) => x.wasOrdered).length,
      Food: fullPosterCatalog.filter((x) => x.category === 'Food').length,
      Drinks: fullPosterCatalog.filter((x) => x.category === 'Drinks').length,
      'Packaging & Cleaning': fullPosterCatalog.filter((x) => x.category === 'Packaging & Cleaning').length,
      'Non-Food Supplies': fullPosterCatalog.filter((x) => x.category === 'Non-Food Supplies').length,
    }
  }, [fullPosterCatalog])

  const shouldShowResults = search.trim().length > 0 || browseFilter !== null

  const filteredItems = useMemo(() => {
    if (!shouldShowResults) return []
    const q = search.trim().toLowerCase()
    return fullPosterCatalog.filter((it) => {
      if (browseFilter === 'ordered' && !it.wasOrdered) return false
      if (
        browseFilter &&
        browseFilter !== 'all' &&
        browseFilter !== 'ordered' &&
        it.category !== browseFilter
      ) {
        return false
      }
      if (!q) return true
      return (
        it.name.toLowerCase().includes(q) ||
        it.nameAr.includes(search.trim()) ||
        it.posterId.includes(q) ||
        it.posterCategory.toLowerCase().includes(q) ||
        it.defaultSupplier.toLowerCase().includes(q)
      )
    })
  }, [fullPosterCatalog, search, browseFilter, shouldShowResults])

  const visibleItems = filteredItems.slice(0, showMoreCount)

  const selectedLines = useMemo(() => {
    return Object.entries(quantities)
      .filter(([, q]) => Number(q) > 0)
      .map(([id, qty]) => {
        const meta = fullPosterCatalog.find((x) => x.id === id)
        return meta ? { ...meta, qty: Number(qty) } : null
      })
      .filter(Boolean)
  }, [quantities, fullPosterCatalog])

  const openCheckDrawer = (item) => {
    setCheckItem(item)
    setCountedInput(String(Math.max(0, item.stock - 1)))
  }

  const handleRepeatPrev = () => {
    const recentDefaults = fullPosterCatalog.filter((x) => x.wasOrdered).slice(0, 3)
    if (recentDefaults.length === 0) return
    const nextQ = {}
    recentDefaults.forEach((it) => {
      nextQ[it.id] = String(Math.max(1, Math.min(10, Math.round(it.target - it.stock) || 5)))
    })
    setQuantities((prev) => ({ ...prev, ...nextQ }))
  }

  const handleSubmitBasket = () => {
    if (selectedLines.length === 0) return
    onSubmitPR({
      branchId: activeBranch,
      neededBy,
      priority,
      reason,
      lines: selectedLines,
    })
    setQuantities({})
    setShowBasket(false)
    onNavigate('my_requests')
  }

  const checkDiff = checkItem ? Number((Number(countedInput || 0) - checkItem.stock).toFixed(3)) : 0
  const planningQty = checkItem
    ? Math.max(0, Number((checkItem.target - Number(countedInput || 0) - checkItem.incoming).toFixed(3)))
    : 0

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.newRequest}</h1>
          <p className="page-subtitle">
            {lang === 'ar' ? branchObj.nameAr : branchObj.name} ·{' '}
            {lang === 'ar'
              ? `كتالوج بوستر الكامل (${fullPosterCatalog.length} صنف)`
              : `Poster POS Catalog & Past Supplies only (${fullPosterCatalog.length} items)`}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="select-pill">
            <Calendar size={15} />
            <span>{t.neededBy}:</span>
            <input
              type="date"
              value={neededBy}
              onChange={(e) => setNeededBy(e.target.value)}
              style={{ border: 'none', outline: 'none', fontWeight: 600, background: 'transparent' }}
            />
          </div>
          <span className="pill pill-green">
            Poster Live · {fullPosterCatalog.length} items ({counts.ordered} ordered before)
          </span>
        </div>
      </div>

      {/* SEARCH-FIRST HERO BAR */}
      <div className="order-search-hero">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--primary)' }}>
            {lang === 'ar'
              ? 'ابحث عن الصنف من بوستر لإضافته للطلب:'
              : 'Search Poster catalog or previously ordered items to enter your order qty:'}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="seg-group">
              <button className={`seg-btn ${viewMode === 'quick' ? 'active' : ''}`} onClick={() => setViewMode('quick')}>
                {t.quickList}
              </button>
              <button className={`seg-btn ${viewMode === 'photo' ? 'active' : ''}`} onClick={() => setViewMode('photo')}>
                {t.photoCatalogue}
              </button>
            </div>
            <button className="btn btn-outline" style={{ minHeight: 36, fontSize: 12.5 }} onClick={handleRepeatPrev}>
              <RotateCcw size={14} /> {t.repeatPrev}
            </button>
            {canEditCatalog && (
              <button
                type="button"
                className="btn btn-primary"
                style={{ minHeight: 36, fontSize: 12.5 }}
                onClick={() => {
                  setNewOrderItemName('')
                  setNewOrderItemUnit('pcs')
                  setNewOrderItemCat('Packaging & Cleaning')
                  setShowAddOrderItem(true)
                }}
              >
                <PlusCircle size={14} /> Add Item
              </button>
            )}
          </div>
        </div>

        <div className="order-search-box">
          <Search
            size={20}
            style={{ position: 'absolute', top: 14, insetInlineStart: 14, color: 'var(--primary)' }}
          />
          <input
            className="order-search-input"
            placeholder={
              lang === 'ar'
                ? 'اكتب اسم الصنف أو كود بوستر...'
                : role.id === 'chef'
                ? `Search ${fullPosterCatalog.length} Food items from Poster (e.g. Chicken, Tomato, Beef, Sauce)...`
                : role.id === 'bartender'
                ? `Search ${fullPosterCatalog.length} Drinks & Bar items from Poster (e.g. Cola, Syrup, Espresso, Tonic)...`
                : `Search ${fullPosterCatalog.length} Packaging, Cleaning, Tableware, Equipment & Drinks first...`
            }
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setShowMoreCount(80)
            }}
            autoFocus
          />
          {search && (
            <button
              type="button"
              className="inv-search-clear"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filter / Expand Chips (List stays collapsed until Search or Chip click) */}
        <div className="chip-row" style={{ marginTop: 12 }}>
          {[
            ...(allowedCategories.includes('Packaging & Cleaning')
              ? [['Packaging & Cleaning', `Packaging & Cleaning (${counts['Packaging & Cleaning']})`]]
              : []),
            ...(allowedCategories.includes('Non-Food Supplies')
              ? [['Non-Food Supplies', `Non-Food & Equipment (${counts['Non-Food Supplies']})`]]
              : []),
            ...(allowedCategories.includes('Drinks') ? [['Drinks', `Drinks (${counts.Drinks})`]] : []),
            ...(allowedCategories.includes('Food') ? [['Food', `Food (${counts.Food})`]] : []),
            ['ordered', `Recently Ordered (${counts.ordered})`],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`chip-btn ${browseFilter === k ? 'active' : ''}`}
              onClick={() => {
                setBrowseFilter((prev) => (prev === k ? null : k))
                setShowMoreCount(80)
              }}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className={`chip-btn ${browseFilter === 'all' ? 'active' : ''}`}
            onClick={() => {
              setBrowseFilter((prev) => (prev === 'all' ? null : 'all'))
              setShowMoreCount(80)
            }}
          >
            {browseFilter === 'all' ? (
              <><ChevronUp size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> Hide List</>
            ) : (
              <><ChevronDown size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} /> Expand All ({counts.all})</>
            )}
          </button>
          {role.id === 'manager' && (
            <button
              type="button"
              className={`chip-btn ${includeManagerFood ? 'active' : ''}`}
              onClick={() => setIncludeManagerFood((v) => !v)}
              title="Food is normally ordered by Chef; enable only if Manager needs to place an urgent Food order"
            >
              {includeManagerFood ? '✓ Food Included (Chef Override)' : '+ Include Food (Emergency)'}
            </button>
          )}
        </div>
        {(role.id === 'chef' || role.id === 'bartender' || role.id === 'manager') && (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 10 }}>
            {role.id === 'chef'
              ? '🔒 Chef ordering scope: Food items only (Drinks → Bartender · Packaging, Cleaning & Non-Food → Restaurant Manager).'
              : role.id === 'bartender'
              ? '🔒 Bartender ordering scope: Drinks & Bar beverages only (Food → Chef · Packaging, Cleaning & Non-Food → Restaurant Manager).'
              : '👔 Restaurant Manager scope: All non-food items first (Packaging, Cleaning, Tableware, Glassware, Equipment, Uniforms & Bar Supplies). Food stays with Chef.'}
          </div>
        )}
      </div>

      {/* CURRENTLY SELECTED ITEMS IN ORDER (Always visible cleanly right below search!) */}
      {selectedLines.length > 0 && (
        <div className="card" style={{ marginBottom: 16, border: '1.5px solid var(--primary)', background: '#f6fbf7' }}>
          <div className="card-title">
            <span>🛒 Current Order Basket · {selectedLines.length} item(s)</span>
            <button className="btn btn-primary" style={{ minHeight: 36 }} onClick={() => setShowBasket(true)}>
              {t.reviewRequest} →
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {selectedLines.map((line) => (
              <div
                key={line.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  padding: '8px 12px',
                  background: '#ffffff',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 20 }}>{line.emoji}</span>
                  <div>
                    <strong style={{ fontSize: 14 }}>{line.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {line.defaultSupplier} · Stock: {line.stock} {line.unit}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className="stepper-box">
                    <button
                      type="button"
                      className="stepper-btn"
                      onClick={() => {
                        const next = Math.max(0, Number((line.qty - 1).toFixed(2)))
                        setQuantities((prev) => ({ ...prev, [line.id]: next === 0 ? '' : String(next) }))
                      }}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="stepper-val"
                      value={quantities[line.id] ?? ''}
                      onChange={(e) => setQuantities((prev) => ({ ...prev, [line.id]: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="stepper-btn plus"
                      onClick={() => setQuantities((prev) => ({ ...prev, [line.id]: String(Number((line.qty + 1).toFixed(2))) }))}
                    >
                      +
                    </button>
                  </div>
                  <span style={{ fontSize: 12.5, fontWeight: 700, minWidth: 32 }}>{line.unit}</span>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ minHeight: 32, padding: '0 8px' }}
                    onClick={() => setQuantities((prev) => ({ ...prev, [line.id]: '' }))}
                    title="Remove"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COLLAPSED PROMPT VS SEARCH/BROWSE RESULTS */}
      {!shouldShowResults ? (
        <div className="card" style={{ textAlign: 'center', padding: '28px 20px', color: 'var(--text-muted)' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>🔎</div>
          <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text-main)', marginBottom: 4 }}>
            Catalog is collapsed to keep ordering fast
          </div>
          <div style={{ fontSize: 13.5, maxWidth: 560, margin: '0 auto 14px' }}>
            Type in the search box above to find any item from <strong>{branchObj.name}</strong>'s Poster POS catalog
            ({fullPosterCatalog.length} items) or pick a category button above.
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-light)' }}>
            Only items existing in Poster POS or previously supplied in Poster can be requested.
          </div>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 24 }}>
          <strong>No matching items in {branchObj.name} Poster POS catalog</strong>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            Try another keyword or clear your category filter. Only items registered in Poster POS can be ordered.
          </div>
        </div>
      ) : viewMode !== 'photo' ? (
        <div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Poster Item</th>
                  <th>Poster Stock</th>
                  <th title="Par = target stock norm; On way = qty already ordered on open POs">
                    Par / On the way
                  </th>
                  {canSeePrices && <th>Last supply price</th>}
                  <th>Order qty</th>
                  <th>Check</th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((item) => {
                  const qty = quantities[item.id] ?? ''
                  const cairoPhoto = getBranchCairoPhoto(item.id, activeBranch)
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="item-cell">
                          {cairoPhoto ? (
                            <img
                              src={cairoPhoto}
                              alt={item.name}
                              className="item-thumb"
                              style={{ objectFit: 'cover', background: '#fff' }}
                            />
                          ) : (
                            <div className="item-thumb">{item.emoji}</div>
                          )}
                          <div>
                            <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span>{lang === 'ar' ? item.nameAr : item.name}</span>
                              <span style={{ color: 'var(--text-light)', fontWeight: 400 }}>{item.unit}</span>
                              {item.wasOrdered && (
                                <span className="pill pill-green" style={{ fontSize: 10.5, padding: '2px 7px' }}>
                                  Ordered before
                                </span>
                              )}
                              {canEditCatalog && (
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  style={{ minHeight: 22, padding: '0 6px', fontSize: 11 }}
                                  title="Rename item"
                                  onClick={() => {
                                    setRenameTarget(item)
                                    setRenameName(item.name)
                                    setRenameSpec(item.spec || '')
                                  }}
                                >
                                  <Edit3 size={11} />
                                </button>
                              )}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {item.spec} · {item.defaultSupplier}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td><strong>{item.stock} {item.unit}</strong></td>
                      <td style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                        Par {item.target} · On way {item.incoming}
                      </td>
                      {canSeePrices && (
                        <td>
                          {item.lastPaid ? (
                            <strong>EGP {item.lastPaid}</strong>
                          ) : (
                            <span className="pill pill-gray">N/A</span>
                          )}
                        </td>
                      )}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div className="stepper-box">
                            <button
                              type="button"
                              className="stepper-btn"
                              onClick={() => {
                                const cur = Number(qty || 0)
                                const next = Math.max(0, Number((cur - 1).toFixed(2)))
                                setQuantities((prev) => ({ ...prev, [item.id]: next === 0 ? '' : String(next) }))
                              }}
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              className="stepper-val"
                              placeholder="0"
                              value={qty}
                              onChange={(e) =>
                                setQuantities((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="stepper-btn plus"
                              onClick={() => {
                                const cur = Number(qty || 0)
                                setQuantities((prev) => ({ ...prev, [item.id]: String(Number((cur + 1).toFixed(2))) }))
                              }}
                            >
                              +
                            </button>
                          </div>
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.unit}</span>
                        </div>
                      </td>
                      <td>
                        <button
                          className="btn btn-outline"
                          style={{
                            minHeight: 32,
                            fontSize: 12,
                            background: item.checkPolicy === 'Count due' ? 'var(--amber-bg)' : undefined,
                            color: item.checkPolicy === 'Count due' ? 'var(--amber-text)' : undefined,
                            borderColor: item.checkPolicy === 'Count due' ? 'var(--amber-border)' : undefined,
                          }}
                          onClick={() => openCheckDrawer(item)}
                        >
                          Check
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span>
              <strong>Par / On the way:</strong> Par = target stock norm for the branch · On way = qty already ordered & in transit (PO).
            </span>
            {filteredItems.length > showMoreCount && (
              <button className="btn btn-outline" style={{ minHeight: 34, fontSize: 12.5 }} onClick={() => setShowMoreCount((n) => n + 100)}>
                Show more ({filteredItems.length - showMoreCount} remaining)
              </button>
            )}
          </div>
        </div>
      ) : (
        <div>
          <div className="photo-grid">
            {visibleItems.map((item) => {
              const cairoPhoto = getBranchCairoPhoto(item.id, activeBranch)
              return (
                <div key={item.id} className="photo-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    {cairoPhoto ? (
                      <img
                        src={cairoPhoto}
                        alt={item.name}
                        style={{ width: 52, height: 52, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border)', flexShrink: 0 }}
                      />
                    ) : (
                      <span style={{ fontSize: 32, lineHeight: 1 }}>{item.emoji}</span>
                    )}
                    <span className={`pill ${item.wasOrdered ? 'pill-green' : 'pill-gray'}`} style={{ fontSize: 11 }}>
                      {item.wasOrdered ? 'Ordered before' : 'In Poster'}
                    </span>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14.5, wordBreak: 'break-word' }}>
                      {lang === 'ar' ? item.nameAr : item.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{item.spec}</div>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    Stock: <strong>{item.stock} {item.unit}</strong> · Par {item.target} · On way {item.incoming}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 'auto', width: '100%', minWidth: 0 }}>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="input"
                      style={{ flex: 1, minWidth: 0, width: '100%' }}
                      placeholder={`Qty (${item.unit})`}
                      value={quantities[item.id] ?? ''}
                      onChange={(e) => setQuantities((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ flexShrink: 0, padding: '0 12px', minHeight: 38 }}
                      onClick={() => openCheckDrawer(item)}
                    >
                      Check
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
          {filteredItems.length > showMoreCount && (
            <div style={{ textAlign: 'center', marginTop: 14 }}>
              <button className="btn btn-outline" onClick={() => setShowMoreCount((n) => n + 100)}>
                Show more ({filteredItems.length - showMoreCount} remaining)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Sticky Bottom Bar */}
      <div className="sticky-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ShoppingCart size={20} />
          <strong>{selectedLines.length} items selected</strong>
          {canSeePrices && selectedLines.length > 0 && (
            <span style={{ opacity: 0.85, fontSize: 13 }}>
              · Est. EGP {selectedLines.reduce((acc, l) => acc + (l.lastPaid || 0) * l.qty, 0).toLocaleString()}
            </span>
          )}
        </div>
        <button
          className="btn btn-outline"
          style={{ background: '#fff', color: 'var(--primary)', borderColor: '#fff' }}
          disabled={selectedLines.length === 0}
          onClick={() => setShowBasket(true)}
        >
          {t.reviewRequest} →
        </button>
      </div>

      {/* Inline Targeted Stock Check Drawer */}
      {checkItem && (
        <div className="drawer-backdrop" onClick={() => setCheckItem(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 19 }}>Check {checkItem.name}</h2>
              <button className="btn btn-outline" style={{ minHeight: 34, padding: '0 8px' }} onClick={() => setCheckItem(null)}>
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="item-thumb" style={{ width: 52, height: 52, fontSize: 28 }}>{checkItem.emoji}</div>
              <div>
                <div style={{ fontWeight: 700 }}>{checkItem.name}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Per {checkItem.unit} · {branchObj.name}</div>
              </div>
            </div>

            <div className="grid-equal-2">
              <div className="card" style={{ background: 'var(--bg-subtle)' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Poster stock</div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{checkItem.stock} {checkItem.unit}</div>
              </div>
              <div className="card">
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Counted physically</div>
                <input
                  type="number"
                  step="any"
                  className="input"
                  style={{ width: '100%', fontWeight: 700, fontSize: 18 }}
                  value={countedInput}
                  onChange={(e) => setCountedInput(e.target.value)}
                />
              </div>
            </div>

            {checkDiff !== 0 && (
              <div className="notice notice-amber">
                <AlertTriangle size={18} />
                <div>
                  <strong>Difference: {checkDiff > 0 ? `+${checkDiff}` : checkDiff} {checkItem.unit}</strong>
                  <div style={{ fontSize: 12 }}>Creates discrepancy task assigned to Restaurant Manager.</div>
                </div>
              </div>
            )}

            <div className="card" style={{ background: 'var(--bg-subtle)' }}>
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Suggested Order Math</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                <span>Par level (target stock through {neededBy}):</span>
                <strong>{checkItem.target} {checkItem.unit}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 8 }}>
                <span>On the way (incoming POs):</span>
                <strong>{checkItem.incoming} {checkItem.unit}</strong>
              </div>
              <div className="notice notice-green" style={{ justifyContent: 'space-between', fontWeight: 700 }}>
                <span>Suggested order qty:</span>
                <span>{planningQty} {checkItem.unit}</span>
              </div>
            </div>

            <button
              className="btn btn-primary btn-lg"
              onClick={() => {
                onSaveStockCheck({
                  branchId: activeBranch,
                  item: checkItem,
                  countedQty: Number(countedInput || 0),
                  diff: checkDiff,
                })
                setQuantities((prev) => ({ ...prev, [checkItem.id]: String(planningQty) }))
                setCheckItem(null)
              }}
            >
              <CheckCircle2 size={18} /> Save count & apply {planningQty} {checkItem.unit}
            </button>
          </div>
        </div>
      )}

      {/* Basket / Review PR Modal */}
      {showBasket && (
        <div className="modal-backdrop" onClick={() => setShowBasket(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h2 style={{ margin: 0 }}>Review daily order for Mohamed Noman</h2>
              <button className="btn btn-outline" style={{ minHeight: 34, padding: '0 8px' }} onClick={() => setShowBasket(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="stepper">
              <div className="step-node done"><div className="step-circle">✓</div><span>Request</span></div>
              <div className="step-node"><div className="step-circle">2</div><span>Mohamed Noman</span></div>
              <div className="step-node"><div className="step-circle">3</div><span>WhatsApp Supplier</span></div>
              <div className="step-node"><div className="step-circle">4</div><span>Chef Check</span></div>
            </div>

            <div className="table-wrap" style={{ marginBottom: 14 }}>
              <table>
                <thead>
                  <tr>
                    <th>Poster Item</th>
                    <th>Qty</th>
                    {canSeePrices && <th>Ref price</th>}
                    {canSeePrices && <th>Est. total</th>}
                  </tr>
                </thead>
                <tbody>
                  {selectedLines.map((l) => (
                    <tr key={l.id}>
                      <td><strong>{l.emoji} {l.name}</strong></td>
                      <td>{l.qty} {l.unit}</td>
                      {canSeePrices && <td>{l.lastPaid ? `EGP ${l.lastPaid}` : 'N/A'}</td>}
                      {canSeePrices && <td><strong>EGP {((l.lastPaid || 0) * l.qty).toLocaleString()}</strong></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid-equal-2" style={{ marginBottom: 14 }}>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>Priority</label>
                <select className="input" style={{ width: '100%' }} value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="Normal">Normal</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>Reason</label>
                <input className="input" style={{ width: '100%' }} value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>
            </div>

            <div className="notice notice-amber" style={{ marginBottom: 14 }}>
              <AlertTriangle size={16} />
              <span>
                {lang === 'ar'
                  ? 'يُرسل الطلب اليومي مباشرة إلى محمد نعمان للموافقة والإرسال للمورد عبر واتساب.'
                  : 'Daily request is sent directly to Mohamed Noman for approval and WhatsApp dispatch to the supplier.'}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-outline" onClick={() => setShowBasket(false)}>Back</button>
              <button className="btn btn-primary" onClick={handleSubmitBasket}>
                {lang === 'ar' ? 'إرسال الطلب إلى محمد نعمان' : 'Send Request to Mohamed Noman'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Item Modal */}
      {renameTarget && (
        <div className="modal-backdrop" onClick={() => setRenameTarget(null)}>
          <div className="modal-box" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>✏️ Rename Item</h2>
            <p className="page-subtitle" style={{ marginBottom: 12 }}>
              Current: <strong>{renameTarget.name}</strong>
            </p>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>New Name *:</label>
              <input
                className="input"
                style={{ width: '100%' }}
                value={renameName}
                onChange={(e) => setRenameName(e.target.value)}
                autoFocus
              />
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Description / Spec:</label>
              <input
                className="input"
                style={{ width: '100%' }}
                value={renameSpec}
                onChange={(e) => setRenameSpec(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setRenameTarget(null)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!renameName.trim()}
                onClick={() => {
                  if (onRenameItem) {
                    onRenameItem({ itemId: renameTarget.id, newName: renameName.trim(), newSpec: renameSpec.trim() })
                  }
                  setRenameTarget(null)
                }}
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Orderable Item Modal */}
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
                  <option value="Packaging & Cleaning">Packaging & Cleaning</option>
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
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setShowAddOrderItem(false)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!newOrderItemName.trim()}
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
                    })
                  }
                  setSearch(newOrderItemName.trim())
                  setShowAddOrderItem(false)
                }}
              >
                <PlusCircle size={15} /> Add Item
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
