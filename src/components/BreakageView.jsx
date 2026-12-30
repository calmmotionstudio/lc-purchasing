import React, { useMemo, useState } from 'react'
import { Download, Printer, Search, AlertTriangle, Calendar, ArrowRight } from 'lucide-react'
import * as XLSX from 'xlsx'
import { BRANCHES, CURATED_CATALOG } from '../data/seedData'
import {
  classifyPosterItem,
  getBranchItemPhoto,
  getSmartItemEmoji,
} from '../data/inventoryUtils'

function toIsoDateLocal(d) {
  const yr = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const dy = String(d.getDate()).padStart(2, '0')
  return `${yr}-${mo}-${dy}`
}

export default function BreakageView({
  state,
  branchFilter,
  role,
  lang,
  onBranchChange,
  onNavigate,
}) {
  const isAr = lang === 'ar'
  const canSeePrices = Boolean(role?.canViewPrices)
  const allowedBranches = role?.allowedBranches || BRANCHES.map((b) => b.id)
  const activeBranch = allowedBranches.includes(branchFilter) ? branchFilter : allowedBranches[0] || 'boho'
  const branchInfo = BRANCHES.find((b) => b.id === activeBranch) || BRANCHES[0]
  const branchTitle = isAr ? branchInfo.nameAr : branchInfo.name

  const [datePreset, setDatePreset] = useState('all') // 'all' | 'today' | 'yesterday' | 'week' | 'custom'
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [reasonFilter, setReasonFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [zoomedPhoto, setZoomedPhoto] = useState(null)

  const todayIso = toIsoDateLocal(new Date())
  const yesterdayIso = toIsoDateLocal(new Date(Date.now() - 86400000))
  const weekAgoIso = toIsoDateLocal(new Date(Date.now() - 6 * 86400000))

  // Build quick item lookup for photos, categories & unit prices
  const itemLookup = useMemo(() => {
    const map = new Map()
    for (const item of CURATED_CATALOG) {
      if (item.onlyBranches && !item.onlyBranches.includes(activeBranch)) continue
      map.set(item.id, {
        id: item.id,
        name: item.name,
        category: item.category || 'Non-food',
        subCategory: item.subType || item.subCategory || '',
        unit: item.unit || 'pcs',
        photo: getBranchItemPhoto(item, activeBranch),
        emoji: item.emoji || getSmartItemEmoji(item.category, item.subType || item.subCategory, item.name),
        price: Number(item.lastPaidPoster || item.price || 0),
      })
    }
    const posterItems = state.posterSnapshot?.branches?.[activeBranch]?.items || []
    for (const p of posterItems) {
      const id = `POSTER-${activeBranch.toUpperCase()}-${p.poster_id}`
      const cls = classifyPosterItem(p.name, p.poster_category)
      map.set(id, {
        id,
        name: p.name,
        category: cls.cat,
        subCategory: cls.foodSub,
        unit: p.unit || 'pcs',
        photo: getBranchItemPhoto({ id, name: p.name }, activeBranch),
        emoji: getSmartItemEmoji(cls.cat, cls.foodSub, p.name),
        price: Number(p.prime_cost || 0),
      })
    }
    for (const ci of state.customItems || []) {
      if (ci.branchId && ci.branchId !== activeBranch && ci.branchId !== 'all') continue
      map.set(ci.id, {
        id: ci.id,
        name: ci.name,
        category: ci.category || 'Non-food',
        subCategory: ci.subCategory || '',
        unit: ci.unit || 'pcs',
        photo: getBranchItemPhoto(ci, activeBranch),
        emoji: ci.emoji || getSmartItemEmoji(ci.category, ci.subCategory, ci.name),
        price: Number(ci.price || 0),
      })
    }
    for (const rec of Object.values(state.inventoryRecords?.[activeBranch] || {})) {
      if (!rec || !rec.id) continue
      if (!map.has(rec.id)) {
        map.set(rec.id, {
          id: rec.id,
          name: rec.name,
          category: rec.category || 'Non-food',
          subCategory: rec.subCategory || '',
          unit: rec.unit || 'pcs',
          photo: getBranchItemPhoto(rec, activeBranch),
          emoji: rec.emoji || getSmartItemEmoji(rec.category, rec.subCategory, rec.name),
          price: Number(rec.price || 0),
        })
      }
    }
    return map
  }, [state.posterSnapshot, state.customItems, state.inventoryRecords, activeBranch])

  const branchEntries = useMemo(() => {
    const raw = (state.breakageLog || []).filter((l) => l.branchId === activeBranch)
    return raw.map((l) => {
      const meta = itemLookup.get(l.itemId) || {}
      const ov = state.itemOverrides?.[`${activeBranch}:${l.itemId}`] || state.itemOverrides?.[l.itemId]
      const itemName = ov?.name || l.itemName || meta.name || 'Item'
      const photo =
        ov?.photo ||
        meta.photo ||
        getBranchItemPhoto({ id: l.itemId, name: itemName, photo: l.itemPhoto }, activeBranch) ||
        l.photoDataUrl ||
        ''
      const emoji = meta.emoji || getSmartItemEmoji(meta.category, meta.subCategory, itemName)
      const qtyLost = Number(l.qtyLost || 0)
      const estCost = canSeePrices && meta.price > 0 ? Number((qtyLost * meta.price).toFixed(2)) : 0
      return {
        ...l,
        itemName,
        category: meta.subCategory || meta.category || 'Inventory',
        photo,
        emoji,
        qtyLost,
        estCost,
      }
    })
  }, [state.breakageLog, state.itemOverrides, activeBranch, itemLookup, canSeePrices])

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase()
    return branchEntries.filter((e) => {
      const d = String(e.date || '').slice(0, 10)
      if (datePreset === 'today' && d !== todayIso) return false
      if (datePreset === 'yesterday' && d !== yesterdayIso) return false
      if (datePreset === 'week' && (d < weekAgoIso || d > todayIso)) return false
      if (datePreset === 'custom') {
        if (dateFrom && d < dateFrom) return false
        if (dateTo && d > dateTo) return false
      }
      if (reasonFilter !== 'all' && String(e.reason || '').toLowerCase() !== reasonFilter) return false
      if (q) {
        const hay = `${e.itemName} ${e.category} ${e.reason} ${e.note || ''} ${e.reportedBy || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [branchEntries, datePreset, dateFrom, dateTo, reasonFilter, search, todayIso, yesterdayIso, weekAgoIso])

  const totalLostQty = filteredEntries.reduce((s, e) => s + Number(e.qtyLost || 0), 0)
  const totalLostValue = filteredEntries.reduce((s, e) => s + Number(e.estCost || 0), 0)
  const topReason = useMemo(() => {
    const counts = {}
    for (const e of filteredEntries) {
      const r = e.reason || 'Broken'
      counts[r] = (counts[r] || 0) + 1
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1])
    return sorted[0]?.[0] || '—'
  }, [filteredEntries])

  const handleExportExcel = () => {
    const rows = filteredEntries.map((e) => {
      const base = {
        Date: e.date || '',
        Time: e.time || '',
        Branch: branchInfo.name,
        Item: e.itemName,
        Category: e.category,
        'Lost Qty': e.qtyLost,
        Unit: e.unit || 'pcs',
        Reason: e.reason || '',
        Note: e.note || '',
        'Reported By': e.reportedBy || '',
      }
      if (canSeePrices) {
        base['Est. Cost (EGP)'] = e.estCost || 0
      }
      return base
    })
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Status: 'No breakage records in selected filter' }])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Breakage Log')
    const suffix = datePreset === 'today' ? todayIso : datePreset === 'yesterday' ? yesterdayIso : 'report'
    XLSX.writeFile(wb, `Breakage_${activeBranch}_${suffix}.xlsx`)
  }

  return (
    <div style={{ paddingBottom: 30 }}>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title">
            ⚠️ {isAr ? `سجل التوالف والكسر · ${branchTitle}` : `Breakage, Spoilage & Loss · ${branchTitle}`}
          </h1>
          <p className="page-subtitle">
            {isAr
              ? 'عرض تفصيلي حسب التاريخ والسبب مع الصور وإمكانية تصدير تقرير Excel.'
              : 'Detailed breakage & loss ledger by date and reason with item photos and Excel export.'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {allowedBranches.length > 1 && (
            <select
              className="input"
              style={{ width: 'auto', minHeight: 38, fontWeight: 700 }}
              value={activeBranch}
              onChange={(e) => onBranchChange && onBranchChange(e.target.value)}
            >
              {BRANCHES.filter((b) => allowedBranches.includes(b.id)).map((b) => (
                <option key={b.id} value={b.id}>
                  {isAr ? b.nameAr : b.name}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="btn btn-outline" onClick={() => onNavigate && onNavigate('inventory')}>
            {isAr ? 'تسجيل من المخزون' : 'Log from Inventory'} <ArrowRight size={14} />
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={filteredEntries.length === 0}
            onClick={handleExportExcel}
          >
            <Download size={15} /> {isAr ? 'تصدير Excel' : 'Export Excel'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            disabled={filteredEntries.length === 0}
            onClick={() => window.print()}
          >
            <Printer size={15} /> {isAr ? 'طباعة / PDF' : 'Print / PDF'}
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="kpi-grid" style={{ marginBottom: 14 }}>
        <div className="kpi-card">
          <div className="kpi-icon"><AlertTriangle size={20} /></div>
          <div>
            <div className="kpi-label">{isAr ? 'عدد السجلات' : 'Records'}</div>
            <div className="kpi-value">{filteredEntries.length}</div>
          </div>
        </div>
        <div className="kpi-card amber">
          <div className="kpi-icon"><Calendar size={20} /></div>
          <div>
            <div className="kpi-label">{isAr ? 'إجمالي الكمية المفقودة' : 'Total Lost Qty'}</div>
            <div className="kpi-value">{Number(totalLostQty.toFixed(2))}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><AlertTriangle size={20} /></div>
          <div>
            <div className="kpi-label">{isAr ? 'أكثر سبب متكرر' : 'Top Reason'}</div>
            <div className="kpi-value" style={{ fontSize: 17 }}>{topReason}</div>
          </div>
        </div>
        {canSeePrices && (
          <div className="kpi-card">
            <div className="kpi-icon"><Download size={20} /></div>
            <div>
              <div className="kpi-label">{isAr ? 'التكلفة التقديرية' : 'Est. Loss Value'}</div>
              <div className="kpi-value" style={{ fontSize: 18 }}>
                EGP {totalLostValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 14, padding: 14 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
          {[
            { id: 'all', labelEn: 'All Dates', labelAr: 'كل التواريخ' },
            { id: 'today', labelEn: 'Today', labelAr: 'اليوم' },
            { id: 'yesterday', labelEn: 'Yesterday', labelAr: 'أمس' },
            { id: 'week', labelEn: 'Last 7 Days', labelAr: 'آخر 7 أيام' },
            { id: 'custom', labelEn: 'Date Range', labelAr: 'فترة محددة' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              className={`btn ${datePreset === p.id ? 'btn-primary' : 'btn-outline'}`}
              style={{ minHeight: 34, padding: '4px 12px', fontSize: 12.5 }}
              onClick={() => setDatePreset(p.id)}
            >
              {isAr ? p.labelAr : p.labelEn}
            </button>
          ))}
        </div>

        {datePreset === 'custom' && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <label style={{ fontSize: 12.5, fontWeight: 700 }}>
              {isAr ? 'من:' : 'From:'}{' '}
              <input
                type="date"
                className="input"
                style={{ width: 'auto', display: 'inline-block', marginLeft: 4 }}
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </label>
            <label style={{ fontSize: 12.5, fontWeight: 700 }}>
              {isAr ? 'إلى:' : 'To:'}{' '}
              <input
                type="date"
                className="input"
                style={{ width: 'auto', display: 'inline-block', marginLeft: 4 }}
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </label>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--text-muted)' }} />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder={isAr ? 'ابحث باسم الصنف، السبب، أو الموظف...' : 'Search item, category, reason, or reporter...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input"
            style={{ width: 'auto', minWidth: 150 }}
            value={reasonFilter}
            onChange={(e) => setReasonFilter(e.target.value)}
          >
            <option value="all">{isAr ? 'كل الأسباب' : 'All Reasons'}</option>
            <option value="broken">Broken</option>
            <option value="spoiled">Spoiled</option>
            <option value="missing">Missing</option>
            <option value="lost">Lost</option>
          </select>
        </div>
      </div>

      {/* Breakage Table */}
      <div className="card">
        {filteredEntries.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: 14 }}>
            {isAr
              ? 'لا توجد سجلات توالف أو كسر مطابقة للفلاتر الحالية.'
              : 'No breakage, spoilage, or loss records match the current filters.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{isAr ? 'الصورة' : 'Photo'}</th>
                  <th>{isAr ? 'التاريخ / الوقت' : 'Date / Time'}</th>
                  <th>{isAr ? 'الصنف' : 'Item'}</th>
                  <th>{isAr ? 'الكمية المفقودة' : 'Lost Qty'}</th>
                  <th>{isAr ? 'السبب' : 'Reason'}</th>
                  {canSeePrices && <th>{isAr ? 'التكلفة' : 'Est. Cost'}</th>}
                  <th>{isAr ? 'ملاحظة' : 'Note'}</th>
                  <th>{isAr ? 'بواسطة' : 'Reported By'}</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((l) => (
                  <tr key={l.id}>
                    <td style={{ width: 60 }}>
                      {l.photo ? (
                        <button
                          type="button"
                          onClick={() => setZoomedPhoto({ src: l.photo, name: l.itemName, evidenceSrc: l.photoDataUrl && l.photoDataUrl !== l.photo ? l.photoDataUrl : '' })}
                          title={isAr ? 'اضغط لتكبير الصورة' : 'Tap to enlarge'}
                          style={{
                            padding: 0,
                            border: '1px solid var(--border)',
                            borderRadius: 8,
                            background: '#fff',
                            cursor: 'pointer',
                            display: 'block',
                            overflow: 'hidden',
                            width: 48,
                            height: 48,
                          }}
                        >
                          <img
                            src={l.photo}
                            alt={l.itemName}
                            style={{
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                              display: 'block',
                            }}
                          />
                        </button>
                      ) : (
                        <div
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 8,
                            background: '#f4f7f3',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 20,
                          }}
                        >
                          {l.emoji || '📦'}
                        </div>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      <div style={{ fontWeight: 700 }}>{l.date}</div>
                      <div style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>{l.time}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{l.itemName}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{l.category}</div>
                    </td>
                    <td>
                      <span className="pill pill-red">−{l.qtyLost} {l.unit}</span>
                    </td>
                    <td>
                      <span className="pill pill-amber">{l.reason}</span>
                    </td>
                    {canSeePrices && (
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>
                        {l.estCost > 0 ? `EGP ${l.estCost.toFixed(2)}` : '—'}
                      </td>
                    )}
                    <td style={{ fontSize: 12.5, color: 'var(--text-muted)', maxWidth: 220 }}>{l.note || '—'}</td>
                    <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>{l.reportedBy || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {zoomedPhoto && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 9999, padding: 16 }}
          onClick={() => setZoomedPhoto(null)}
        >
          <div
            className="modal-box"
            style={{
              width: '100%',
              maxWidth: 560,
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 16,
              textAlign: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={zoomedPhoto.src}
              alt={zoomedPhoto.name}
              style={{
                width: '100%',
                maxHeight: '65vh',
                borderRadius: 12,
                objectFit: 'contain',
                background: '#f8fafc',
              }}
            />
            {zoomedPhoto.evidenceSrc && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                  {isAr ? 'صورة السجل المرفقة' : 'Attached Breakage Photo'}
                </div>
                <img
                  src={zoomedPhoto.evidenceSrc}
                  alt={`${zoomedPhoto.name} evidence`}
                  style={{
                    width: '100%',
                    maxHeight: '45vh',
                    borderRadius: 10,
                    objectFit: 'contain',
                    background: '#f8fafc',
                  }}
                />
              </div>
            )}
            <div style={{ fontWeight: 800, fontSize: 16, marginTop: 12 }}>{zoomedPhoto.name}</div>
            <button
              type="button"
              className="btn btn-outline"
              style={{ marginTop: 12, minWidth: 120 }}
              onClick={() => setZoomedPhoto(null)}
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
