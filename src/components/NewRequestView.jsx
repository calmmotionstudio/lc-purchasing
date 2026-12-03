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
} from 'lucide-react'
import { BRANCHES, CURATED_CATALOG } from '../data/seedData'
import { classifyPosterItem, getBranchItemPhoto, normalizeSearchText } from '../data/inventoryUtils'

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

function createEmptyRow() {
  return {
    rowKey: `ROW-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    itemId: null,
    name: '',
    spec: '',
    category: '',
    unit: 'pcs',
    emoji: '📦',
    photo: null,
    inStock: null,
    unitPrice: '',
    qty: '',
    priority: 'Normal',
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
  const [neededBy, setNeededBy] = useState('2026-11-21')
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

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 220)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const posterBranchData = state.posterSnapshot?.branches?.[activeBranch]

  // Role-based category restriction:
  // Chef & Butchery -> Food only | Bartender -> Drinks only | Manager, Mohamed Noman & Owner -> All
  const allowedCategories = useMemo(() => {
    if (role.id === 'chef' || role.id === 'butchery') return ['Food']
    if (role.id === 'bartender') return ['Drinks']
    return ['Packaging & Cleaning', 'Non-Food Supplies', 'Drinks', 'Food']
  }, [role.id])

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
          : classified.cat === 'Drinks'
          ? 'Drinks'
          : 'Food'
      let subCat = classified.foodSub
      if (uiCat === 'Food') {
        if (/(clean|pack|dispos|hygiene|takeaway|paper|detergent|supplies)/.test(pCatLow)) {
          uiCat = 'Packaging & Cleaning'
          subCat = 'Packaging & Cleaning'
        } else if (/(alcohol|beer|wine|beverage|drink|soft|coffee|tea|juice|syrup)/.test(pCatLow)) {
          uiCat = 'Drinks'
          subCat = classified.foodSub || 'Beverages'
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
        nameAr: ov?.name || curatedMatch?.nameAr || it.name,
        spec: ov?.spec || [it.poster_category || subCat, `Poster #${it.poster_id}`].join(' · '),
        category: uiCat,
        subCategory: subCat || uiCat,
        unit: it.unit || 'pcs',
        emoji: getPosterEmoji(
          uiCat === 'Packaging & Cleaning' ? 'Consumables' : uiCat,
          classified.foodSub,
          it.poster_id,
          it.name
        ),
        photo: getBranchItemPhoto({ id: itemId }, activeBranch),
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
          photo: null,
          stock: Number(state.inventoryRecords?.[activeBranch]?.[c.id]?.initialQty ?? c.initialQty ?? 0),
          lastPaid: 0,
          ceiling: 0,
          wasOrdered: false,
          defaultSupplier: defaultSup,
        }
      })

    const catOrder = { 'Packaging & Cleaning': 0, 'Non-Food Supplies': 1, Drinks: 2, Food: 3 }
    return [...customMapped, ...nonFoodSupplies, ...posterMapped]
      .filter((it) => allowedCategories.includes(it.category))
      .sort((a, b) => (catOrder[a.category] ?? 9) - (catOrder[b.category] ?? 9))
  }, [posterBranchData, activeBranch, allowedCategories, state.itemOverrides, state.customItems, state.inventoryRecords])

  // Reset empty row cleanly when switching role or restaurant
  useEffect(() => {
    setRows([createEmptyRow()])
    setOpenComboIdx(null)
  }, [role.id, activeBranch])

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
            unit: match.unit,
            emoji: match.emoji,
            photo: match.photo,
            inStock: match.stock,
            unitPrice: match.lastPaid ? String(match.lastPaid) : '',
            qty: String(prefillOrderQty.qty || ''),
            defaultSupplier: match.defaultSupplier,
          },
        ])
      }
      if (onClearPrefill) onClearPrefill()
    }
  }, [prefillOrderQty, onClearPrefill, catalogItems])

  const selectCatalogItemForRow = (idx, item) => {
    setRows((prev) =>
      prev.map((r, i) =>
        i === idx
          ? {
              ...r,
              itemId: item.id,
              name: item.name,
              spec: item.spec,
              category: item.category,
              unit: item.unit,
              emoji: item.emoji,
              photo: item.photo,
              inStock: item.stock,
              unitPrice: item.lastPaid > 0 ? String(item.lastPaid) : '',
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
        category: r.category || matched?.category || (role.id === 'bartender' ? 'Drinks' : role.id === 'chef' || role.id === 'butchery' ? 'Food' : 'Non-food'),
        emoji: r.emoji || matched?.emoji || '📦',
        photo: r.photo || matched?.photo || null,
        spec: r.spec || matched?.spec || '',
        unit: r.unit || matched?.unit || 'pcs',
        qty: Number(r.qty),
        inStock: matched?.stock ?? (r.inStock !== null && r.inStock !== undefined ? Number(r.inStock) : 0),
        lastPaid: resolvedPrice,
        ceiling: matched?.ceiling || resolvedPrice,
        priority: r.priority || 'Normal',
        note: (r.note || '').trim(),
        defaultSupplier: r.defaultSupplier || matched?.defaultSupplier || 'Approved Supplier',
      }
    })

  const grandTotal = validOrderLines.reduce((sum, l) => sum + l.lastPaid * l.qty, 0)

  const handleSubmitOrder = () => {
    if (validOrderLines.length === 0) return
    const hasUrgent = validOrderLines.some((l) => l.priority === 'Urgent')
    const combinedNotes = validOrderLines.map((l) => (l.note ? `${l.name}: ${l.note}` : '')).filter(Boolean).join(' · ')
    onSubmitPR({
      branchId: activeBranch,
      neededBy,
      priority: hasUrgent ? 'Urgent' : 'Normal',
      reason: combinedNotes || reason || 'Daily replenishment',
      lines: validOrderLines,
    })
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
            {role.id === 'chef'
              ? 'Food items only from Poster POS — enter items row by row'
              : role.id === 'bartender'
              ? 'Bar & Drinks only from Poster POS — enter items row by row'
              : 'Packaging, Cleaning, Equipment & Non-Food Supplies first — enter items row by row'}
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
          {canEditCatalog && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setNewOrderItemName('')
                setNewOrderItemUnit('pcs')
                setNewOrderItemCat('Packaging & Cleaning')
                setShowAddOrderItem(true)
              }}
            >
              <PlusCircle size={15} /> New Catalog Item
            </button>
          )}
        </div>
      </div>

      {/* CLEAN EMPTY-FIRST LINE-BY-LINE BUILDER */}
      <div className="per-builder-wrap">
        <div className="per-row-head ${canSeePrices ? 'with-pricing' : ''}">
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
            : catalogItems
                .filter(
                  (s) =>
                    normalizeSearchText(s.name).includes(q) ||
                    normalizeSearchText(s.nameAr).includes(q) ||
                    normalizeSearchText(s.posterId).includes(q)
                )
                .slice(0, 60)

          const lineTotal = Number(row.unitPrice || 0) * Number(row.qty || 0)

          return (
            <div key={row.rowKey} className={`per-row-grid ${canSeePrices ? 'with-pricing' : ''}`}>
              <div className="item-num-desktop">#{idx + 1}</div>
              <div className="item-card-top-bar">
                <strong style={{ color: 'var(--sidebar-bg)', fontSize: 13.5 }}>Item #{idx + 1}</strong>
                {rows.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ minHeight: 30, fontSize: 12, padding: '0 10px' }}
                    onClick={() => setRows((p) => p.filter((_, i) => i !== idx))}
                  >
                    ✕ Remove
                  </button>
                )}
              </div>

              {/* Column 1: Empty Autocomplete Item Input + Dropdown */}
              <div>
                <div className="per-cell-label">Item Name</div>
                <div className="combo-wrap">
                  <div className="combo-input-row">
                    <input
                      type="text"
                      placeholder={`Type or pick item #${idx + 1} from ${catalogItems.length} catalog items...`}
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

              {/* Column 2: Photo Thumbnail */}
              <div>
                <div className="per-cell-label">Photo</div>
                {row.photo ? (
                  <img
                    src={row.photo}
                    alt={row.name}
                    className="per-photo-thumb"
                    onClick={() => setZoomPhoto({ name: row.name, src: row.photo })}
                    title="Click to enlarge"
                  />
                ) : (
                  <div className="per-photo-placeholder">{row.name ? row.emoji : '📷'}</div>
                )}
              </div>

              {/* Column 3: In Stock */}
              <div>
                <div className="per-cell-label">In Stock Now</div>
                <span className="per-stock-badge">
                  {row.inStock !== null ? `${row.inStock} ${row.unit}` : '—'}
                </span>
              </div>

              {/* Column 4 & 5: Price (if allowed) & Order Qty */}
              <div className="per-pair-row">
                {canSeePrices && (
                  <div>
                    <div className="per-cell-label">Price / {row.unit}</div>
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
                  </div>
                )}

                <div>
                  <div className="per-cell-label">Order Qty ({row.unit})</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <div className="stepper-box" style={{ flex: 1 }}>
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
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>{row.unit}</span>
                  </div>
                </div>
              </div>

              {/* Column 6: Line Total (if canSeePrices) */}
              {canSeePrices && (
                <div>
                  <div className="per-cell-label">Line Total</div>
                  <strong style={{ fontSize: 13.5, color: 'var(--sidebar-bg)', whiteSpace: 'nowrap' }}>
                    {lineTotal > 0 ? `EGP ${lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                  </strong>
                </div>
              )}

              {/* Column 7: Remove button */}
              <div className="per-remove-desktop-cell">
                {rows.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ minHeight: 34, padding: '0 8px' }}
                    onClick={() => setRows((p) => p.filter((_, i) => i !== idx))}
                    title="Remove row"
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
                  onChange={(e) =>
                    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, priority: e.target.value } : r)))
                  }
                >
                  <option value="Normal">{lang === 'ar' ? 'عادي' : 'Normal'}</option>
                  <option value="Urgent">{lang === 'ar' ? 'عاجل' : 'Urgent'}</option>
                </select>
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
            Total Order Cost (Price × Qty):
          </span>
          <strong style={{ fontSize: 18, color: 'var(--sidebar-bg)' }}>
            EGP {grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </strong>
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
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, marginLeft: 'auto' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {lang === 'ar'
              ? 'يُرسل الطلب مباشرة إلى محمد نعمان للموافقة والإرسال للمورد عبر واتساب.'
              : 'Request is sent directly to Mohamed Noman for approval and WhatsApp order to the supplier.'}
          </span>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={validOrderLines.length === 0}
            onClick={handleSubmitOrder}
          >
            <Send size={16} />{' '}
            {lang === 'ar'
              ? `إرسال الطلب لمحمد نعمان (${validOrderLines.length})`
              : `Send Request to Mohamed Noman (${validOrderLines.length})`}
          </button>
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
            <ShoppingBag size={14} /> Basket · {validOrderLines.length}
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
            return (
              normalizeSearchText(item.name).includes(bq) ||
              normalizeSearchText(item.nameAr).includes(bq) ||
              normalizeSearchText(item.posterId || item.id).includes(bq) ||
              normalizeSearchText(item.spec).includes(bq)
            )
          })

          const adjustFromCard = (item, delta) => {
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
                      {cat} ({count})
                    </button>
                  )
                })}
              </div>

              <div className="visual-catalog-grid">
                {visibleCards.map((item) => {
                  const inOrderRow = rows.find((r) => r.itemId === item.id)
                  const inOrderQty = Number(inOrderRow?.qty || 0)

                  return (
                    <div key={item.id} className={`visual-item-card ${inOrderQty > 0 ? 'in-basket' : ''}`}>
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
                            📦 In stock: <strong>{item.stock} {item.unit}</strong>
                          </div>
                          {canSeePrices && item.lastPaid > 0 && (
                            <div>
                              💵 Last price: <strong>EGP {item.lastPaid.toFixed(2)}</strong>
                            </div>
                          )}
                        </div>

                        <div style={{ marginTop: 'auto', paddingTop: 4 }}>
                          {inOrderQty > 0 ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ minHeight: 36, padding: '0 10px', fontWeight: 800 }}
                                onClick={() => adjustFromCard(item, -1)}
                              >
                                −
                              </button>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                className="input"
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
                                onChange={(e) => {
                                  const raw = e.target.value
                                  const num = Number(raw)
                                  if (raw === '' || Number.isNaN(num) || num <= 0) {
                                    adjustFromCard(item, -inOrderQty)
                                  } else {
                                    adjustFromCard(item, num - inOrderQty)
                                  }
                                }}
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
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                className="input"
                                placeholder="0"
                                aria-label={item.name}
                                style={{ width: 68, textAlign: 'center', fontWeight: 700, padding: '6px 4px', minHeight: 38 }}
                                onChange={(e) => {
                                  const num = Number(e.target.value)
                                  if (!Number.isNaN(num) && num > 0) {
                                    adjustFromCard(item, num)
                                  }
                                }}
                              />
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ flex: 1, justifyContent: 'center', minHeight: 38 }}
                                onClick={() => adjustFromCard(item, 1)}
                              >
                                {lang === 'ar' ? '+ أضف' : '+ Add'}
                              </button>
                            </div>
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
    </div>
  )
}
