import React, { useMemo, useState } from 'react'
import { Scale, Search, Lock, TrendingDown, TrendingUp, Minus } from 'lucide-react'
import { BRANCHES, CURATED_CATALOG } from '../data/seedData'
import { classifyPosterItem } from '../data/inventoryUtils'

function defaultNearbyPrice(item, ourPrice) {
  // Deterministic realistic benchmark around +/- 8% for initial presentation;
  // managers / Mohamed Noman / Owner can override any item inline.
  const seed = String(item.id || item.name)
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  const pctOffsets = [-0.07, -0.04, 0.02, 0.06, 0.09, -0.02, 0.05, -0.06]
  const offset = pctOffsets[seed % pctOffsets.length]
  return Number((ourPrice * (1 + offset)).toFixed(2))
}

export default function PriceCompareView({
  state,
  branchFilter,
  role,
  lang,
  onUpdateNearbyPrice,
}) {
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('All')

  if (!role?.canViewPrices) {
    return (
      <div className="card">
        <div className="notice notice-amber">
          <Lock size={20} />
          <div>
            <strong>
              {lang === 'ar' ? 'مقارنة الأسعار مخفية لهذا الدور' : 'Price Comparing is hidden for this role'}
            </strong>
          </div>
        </div>
      </div>
    )
  }

  const branchObj = BRANCHES.find((b) => b.id === branchFilter) || BRANCHES[0]
  const branchTitle = lang === 'ar' ? branchObj.nameAr : branchObj.name
  const nearbyMap = state.nearbyPrices || {}

  const rows = useMemo(() => {
    const posterItems = (state.posterSnapshot?.branches?.[branchObj.id]?.items || []).map((it) => {
      const classified = classifyPosterItem(it.name, it.poster_category)
      return {
        id: `POS-${branchObj.id}-${it.poster_id}`,
        name: it.name,
        nameAr: it.name,
        category: classified.cat === 'Consumables' ? 'Non-food' : classified.cat,
        subType: it.poster_category || classified.foodSub,
        unit: it.unit || 'pcs',
        lastPaidPoster: Number(it.prime_cost || 0),
      }
    })

    const curatedItems = (state.catalog || CURATED_CATALOG).filter(
      (item) => !item.onlyBranches || item.onlyBranches.includes(branchObj.id)
    )

    return [...curatedItems, ...posterItems]
      .map((item) => {
        const ourPrice = Number(item.lastPaidPoster || item.weightedAvgCost || item.approvedCeiling || 0)
        if (ourPrice <= 0) return null
        const nearbyPrice =
          nearbyMap[item.id] !== undefined ? Number(nearbyMap[item.id]) : defaultNearbyPrice(item, ourPrice)
        const diff = Number((ourPrice - nearbyPrice).toFixed(2))
        const diffPct = nearbyPrice > 0 ? Math.round((diff / nearbyPrice) * 100) : 0
        let status = 'match'
        if (diffPct >= 3) status = 'overpaying'
        else if (diffPct <= -3) status = 'cheaper'
        return {
          ...item,
          ourPrice,
          nearbyPrice,
          diff,
          diffPct,
          status,
        }
      })
      .filter(Boolean)
  }, [state.catalog, state.posterSnapshot, branchObj.id, nearbyMap])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (catFilter === 'Overpaying' && r.status !== 'overpaying') return false
      if (catFilter !== 'All' && catFilter !== 'Overpaying' && r.category !== catFilter) return false
      if (!q) return true
      return (
        r.name.toLowerCase().includes(q) ||
        (r.nameAr || '').includes(search.trim()) ||
        (r.subType || '').toLowerCase().includes(q)
      )
    })
  }, [rows, search, catFilter])

  const cheaperCount = rows.filter((r) => r.status === 'cheaper').length
  const overpayingCount = rows.filter((r) => r.status === 'overpaying').length
  const matchCount = rows.filter((r) => r.status === 'match').length

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {lang === 'ar' ? 'مقارنة الأسعار' : 'Price Compare'}
          </h1>
          <p className="page-subtitle">
            {branchTitle} ·{' '}
            {lang === 'ar'
              ? 'مقارنة سعر الطلب الخاص بنا مع أسعار المطاعم المجاورة (قسم تحليلي منفصل عن التشغيل اليومي)'
              : 'Our Order Price vs Nearby Restaurants Price — separate analytical view'}
          </p>
        </div>
      </div>

      <div className="notice notice-blue" style={{ marginBottom: 16 }}>
        <Scale size={18} />
        <div>
          <strong>
            {lang === 'ar'
              ? 'لوحة مقارنة منفصلة للإدارة والمشتريات فقط'
              : 'Dedicated Comparing View — Separated from Daily Ordering'}
          </strong>
          <div style={{ fontSize: 12.5, opacity: 0.9, marginTop: 2 }}>
            {lang === 'ar'
              ? 'هذه الصفحة لا تظهر للشيف أو البارتندر حتى لا تسبب ارتباكاً أثناء الطلب. يمكنك تعديل سعر المطاعم المجاورة مباشرة في الجدول.'
              : 'Hidden from Chef & Bartender so operational ordering stays simple. Compares 2 prices: Our Order Price vs Nearby Restaurants Price (click any nearby price to update).'}
          </div>
        </div>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi-card">
          <div className="kpi-icon"><Scale size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'أصناف تمت مقارنتها' : 'Items Compared'}</div>
            <div className="kpi-value">{rows.length}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon" style={{ color: '#15803d', background: '#dcfce7' }}><TrendingDown size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'سعرنا أقل' : 'We Pay Less'}</div>
            <div className="kpi-value">{cheaperCount}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><Minus size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'متطابق (±3%)' : 'Same Level (±3%)'}</div>
            <div className="kpi-value">{matchCount}</div>
          </div>
        </div>
        <div className="kpi-card amber">
          <div className="kpi-icon"><TrendingUp size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'سعرنا أعلى (فرصة توفير)' : 'We Pay More'}</div>
            <div className="kpi-value">{overpayingCount}</div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="seg-group">
          {['All', 'Food', 'Drinks', 'Non-food', 'Overpaying'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`seg-btn ${catFilter === tab ? 'active' : ''}`}
              onClick={() => setCatFilter(tab)}
            >
              {tab === 'Overpaying' ? (lang === 'ar' ? 'الأعلى سعراً' : 'We Pay More') : tab}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: 240, flex: '0 1 320px' }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="input"
            style={{ width: '100%', paddingLeft: 32 }}
            placeholder={lang === 'ar' ? 'بحث عن صنف...' : 'Search item...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span>{lang === 'ar' ? 'مقارنة السعرين: سعرنا مقابل المطاعم المجاورة' : '2-Price Comparison: Our Order Price vs Nearby Restaurants'}</span>
          <span className="pill pill-gray">{filtered.length} items</span>
        </div>

        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>{lang === 'ar' ? 'الصنف' : 'Item'}</th>
                <th>{lang === 'ar' ? 'الفئة' : 'Category'}</th>
                <th>{lang === 'ar' ? 'الوحدة' : 'Unit'}</th>
                <th>{lang === 'ar' ? 'سعر طلبنا (EGP)' : 'Our Order Price (EGP)'}</th>
                <th>{lang === 'ar' ? 'سعر المطاعم المجاورة (EGP)' : 'Nearby Restaurants (EGP)'}</th>
                <th>{lang === 'ar' ? 'الفرق' : 'Difference'}</th>
                <th>{lang === 'ar' ? 'التقييم' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{lang === 'ar' ? r.nameAr || r.name : r.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.subType}</div>
                  </td>
                  <td><span className="pill pill-gray">{r.category}</span></td>
                  <td>{r.unit}</td>
                  <td>
                    <strong style={{ color: 'var(--sidebar-bg)' }}>
                      EGP {r.ourPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="input"
                      style={{ width: 112, fontWeight: 700, padding: '6px 8px' }}
                      value={r.nearbyPrice}
                      onChange={(e) => {
                        const val = Number(e.target.value)
                        if (!Number.isNaN(val) && onUpdateNearbyPrice) {
                          onUpdateNearbyPrice(r.id, val)
                        }
                      }}
                    />
                  </td>
                  <td>
                    <span
                      style={{
                        fontWeight: 700,
                        color: r.status === 'overpaying' ? '#be123c' : r.status === 'cheaper' ? '#15803d' : 'var(--text-muted)',
                      }}
                    >
                      {r.diff > 0 ? `+${r.diff.toFixed(2)}` : r.diff.toFixed(2)} ({r.diffPct > 0 ? `+${r.diffPct}%` : `${r.diffPct}%`})
                    </span>
                  </td>
                  <td>
                    {r.status === 'cheaper' && (
                      <span className="pill pill-green">{lang === 'ar' ? 'أرخص' : 'We Pay Less'}</span>
                    )}
                    {r.status === 'match' && (
                      <span className="pill pill-gray">{lang === 'ar' ? 'مطابق' : 'Market Match'}</span>
                    )}
                    {r.status === 'overpaying' && (
                      <span className="pill pill-red">{lang === 'ar' ? 'أعلى من الجيران' : 'We Pay More'}</span>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>
                    {lang === 'ar' ? 'لا توجد أصناف مسعرة مطابقة للبحث' : 'No priced items match your search.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
