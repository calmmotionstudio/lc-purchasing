import React, { useMemo, useState } from 'react'
import { Scale, Search, Lock, TrendingDown, TrendingUp, Minus } from 'lucide-react'
import { BRANCHES, CURATED_CATALOG } from '../data/seedData'
import { classifyPosterItem } from '../data/inventoryUtils'
import { translateCategory } from '../data/i18n'

export default function PriceCompareView({
  state,
  branchFilter,
  role,
  lang,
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

  // Build real cross-branch Poster price map (normalized item name -> best/other branch real prices)
  const crossBranchMap = useMemo(() => {
    const map = new Map()
    const branchesData = state.posterSnapshot?.branches || {}
    for (const b of BRANCHES) {
      for (const it of branchesData[b.id]?.items || []) {
        const price = Number(it.prime_cost || 0)
        if (price <= 0) continue
        const key = String(it.name || '').trim().toLowerCase()
        if (!key) continue
        if (!map.has(key)) map.set(key, [])
        map.get(key).push({
          branchId: b.id,
          branchName: lang === 'ar' ? b.nameAr : b.name,
          price,
          supplier: it.last_supplier || '',
          date: it.last_supply_date || '',
          posterId: it.poster_id,
        })
      }
    }
    return map
  }, [state.posterSnapshot, lang])

  const rows = useMemo(() => {
    const posterItems = (state.posterSnapshot?.branches?.[branchObj.id]?.items || []).map((it) => {
      const classified = classifyPosterItem(it.name, it.poster_category)
      const primeCost = Number(it.prime_cost || 0)
      return {
        id: `POS-${branchObj.id}-${it.poster_id}`,
        posterId: it.poster_id,
        name: it.name,
        nameAr: it.name,
        category: classified.cat === 'Consumables' ? 'Non-food' : classified.cat,
        subType: it.poster_category || classified.foodSub,
        unit: it.unit || 'pcs',
        lastPaidPoster: primeCost,
        sourceLabel:
          primeCost > 0
            ? `Poster #${it.poster_id}${it.last_supplier ? ` · ${it.last_supplier}` : ''}${it.last_supply_date ? ` (${it.last_supply_date})` : ''}`
            : `Poster #${it.poster_id} · No supply price (0.00)`,
      }
    })

    const curatedItems = (state.catalog || CURATED_CATALOG)
      .filter((item) => !item.onlyBranches || item.onlyBranches.includes(branchObj.id))
      .map((item) => ({
        ...item,
        sourceLabel:
          Number(item.lastPaidPoster || 0) > 0
            ? `Poster${item.posterId ? ` #${item.posterId}` : ''}${item.lastPaidDate ? ` (${item.lastPaidDate})` : ''}`
            : lang === 'ar'
            ? 'لا يوجد سعر مؤكد في بوستر (0.00)'
            : 'No confirmed Poster price (0.00)',
      }))

    return [...posterItems, ...curatedItems].map((item) => {
      const ourPrice = Number(item.lastPaidPoster || 0)
      const key = String(item.name || '').trim().toLowerCase()
      const otherBranches = (crossBranchMap.get(key) || []).filter((x) => x.branchId !== branchObj.id)
      const minOther = otherBranches.length > 0 ? otherBranches.reduce((a, b) => (b.price < a.price ? b : a), otherBranches[0]) : null

      const manualNearby = nearbyMap[item.id] !== undefined && Number(nearbyMap[item.id]) > 0 ? Number(nearbyMap[item.id]) : null
      const comparePrice = manualNearby !== null ? manualNearby : minOther ? minOther.price : null
      const compareSource =
        manualNearby !== null
          ? (lang === 'ar' ? 'سعر سوق مدخل يدوياً' : 'Confirmed market quote')
          : minOther
          ? `Poster (${minOther.branchName})${minOther.supplier ? ` · ${minOther.supplier}` : ''}`
          : null

      const hasComparison = ourPrice > 0 && comparePrice !== null && comparePrice > 0
      const diff = hasComparison ? Number((ourPrice - comparePrice).toFixed(2)) : 0
      const diffPct = hasComparison ? Math.round((diff / comparePrice) * 100) : 0
      let status = 'none'
      if (hasComparison) {
        status = 'match'
        if (diffPct >= 3) status = 'overpaying'
        else if (diffPct <= -3) status = 'cheaper'
      }
      return {
        ...item,
        ourPrice,
        comparePrice,
        compareSource,
        hasComparison,
        diff,
        diffPct,
        status,
      }
    })
  }, [state.catalog, state.posterSnapshot, branchObj.id, nearbyMap, crossBranchMap, lang])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (catFilter === 'Overpaying' && r.status !== 'overpaying') return false
      if (catFilter === 'Unpriced' && r.ourPrice > 0) return false
      if (catFilter !== 'All' && catFilter !== 'Overpaying' && catFilter !== 'Unpriced' && r.category !== catFilter) return false
      if (catFilter === 'All' && !q && r.ourPrice <= 0) return false
      if (!q) return true
      return (
        r.name.toLowerCase().includes(q) ||
        (r.nameAr || '').includes(search.trim()) ||
        (r.subType || '').toLowerCase().includes(q) ||
        (r.sourceLabel || '').toLowerCase().includes(q)
      )
    })
  }, [rows, search, catFilter])

  const pricedRows = rows.filter((r) => r.ourPrice > 0)
  const cheaperCount = pricedRows.filter((r) => r.status === 'cheaper').length
  const overpayingCount = pricedRows.filter((r) => r.status === 'overpaying').length
  const matchCount = pricedRows.filter((r) => r.status === 'match').length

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
              ? 'أسعار حقيقية 100% من بوستر (Cost Price) ومقارنة بين الفروع بدون أي أرقام تقديرية'
              : '100% real Poster POS prime_cost & cross-branch comparison — zero invented estimates'}
          </p>
        </div>
      </div>

      <div className="notice notice-blue" style={{ marginBottom: 16 }}>
        <Scale size={18} />
        <div>
          <strong>
            {lang === 'ar'
              ? 'مصدر الأسعار: Poster POS (prime_cost / آخر فاتورة مورد)'
              : 'Price Source: Poster POS (prime_cost / Last Supplier Invoice)'}
          </strong>
          <div style={{ fontSize: 12.5, opacity: 0.9, marginTop: 2 }}>
            {lang === 'ar'
              ? 'تظهر هذه الصفحة للمالك ومكتب مراقبة التكاليف فقط. الأصناف الجديدة غير المسعرة في بوستر تبقى بقيمة 0.00 EGP.'
              : 'Visible only to Admin / Owner and Cost Control Office (Mohamed Noman). Items with no confirmed Poster purchase history remain EGP 0.00.'}
          </div>
        </div>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi-card">
          <div className="kpi-icon"><Scale size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'أصناف مسعرة في بوستر' : 'Confirmed Poster Prices'}</div>
            <div className="kpi-value">{pricedRows.length}</div>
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
            <div className="kpi-label">{lang === 'ar' ? 'سعرنا أعلى' : 'We Pay More'}</div>
            <div className="kpi-value">{overpayingCount}</div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="seg-group">
          {['All', 'Food', 'Drinks', 'Non-food', 'Overpaying', 'Unpriced'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`seg-btn ${catFilter === tab ? 'active' : ''}`}
              onClick={() => setCatFilter(tab)}
            >
              {tab === 'Overpaying'
                ? (lang === 'ar' ? 'الأعلى سعراً' : 'We Pay More')
                : tab === 'Unpriced'
                ? (lang === 'ar' ? 'بدون سعر (0 EGP)' : 'No Price (0 EGP)')
                : translateCategory(tab, lang)}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: 240, flex: '0 1 320px' }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="input"
            style={{ width: '100%', paddingLeft: 32 }}
            placeholder={lang === 'ar' ? 'بحث عن صنف أو مورد...' : 'Search item or supplier...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span>{lang === 'ar' ? 'مقارنة الأسعار المؤكدة (Poster POS)' : 'Confirmed Price Comparison (Poster POS)'}</span>
          <span className="pill pill-gray">{filtered.length} {lang === 'ar' ? 'صنف' : 'items'}</span>
        </div>

        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>{lang === 'ar' ? 'الصنف ومصدر السعر' : 'Item & Price Source'}</th>
                <th>{lang === 'ar' ? 'الفئة' : 'Category'}</th>
                <th>{lang === 'ar' ? 'الوحدة' : 'Unit'}</th>
                <th>{lang === 'ar' ? 'سعرنا المؤكد (EGP)' : 'Confirmed Price (EGP)'}</th>
                <th>{lang === 'ar' ? 'مقارنة حقيقية (فروع / سوق)' : 'Real Comparison (Branch / Quote)'}</th>
                <th>{lang === 'ar' ? 'الفرق' : 'Difference'}</th>
                <th>{lang === 'ar' ? 'التقييم' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{lang === 'ar' ? r.nameAr || r.name : r.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.sourceLabel}</div>
                  </td>
                  <td><span className="pill pill-gray">{translateCategory(r.category, lang)}</span></td>
                  <td>{r.unit}</td>
                  <td>
                    <strong style={{ color: r.ourPrice > 0 ? 'var(--sidebar-bg)' : 'var(--text-muted)' }}>
                      EGP {r.ourPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>
                  </td>
                  <td>
                    {r.comparePrice !== null ? (
                      <div>
                        <span style={{ fontWeight: 700 }}>
                          EGP {r.comparePrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.compareSource}</div>
                      </div>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>
                  <td>
                    {r.hasComparison ? (
                      <span
                        style={{
                          fontWeight: 700,
                          color: r.status === 'overpaying' ? '#be123c' : r.status === 'cheaper' ? '#15803d' : 'var(--text-muted)',
                        }}
                      >
                        {r.diff > 0 ? `+${r.diff.toFixed(2)}` : r.diff.toFixed(2)} ({r.diffPct > 0 ? `+${r.diffPct}%` : `${r.diffPct}%`})
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>
                  <td>
                    {r.ourPrice <= 0 ? (
                      <span className="pill pill-gray">{lang === 'ar' ? 'بدون سعر (0)' : 'No Price (0)'}</span>
                    ) : r.status === 'cheaper' ? (
                      <span className="pill pill-green">{lang === 'ar' ? 'أرخص' : 'We Pay Less'}</span>
                    ) : r.status === 'match' ? (
                      <span className="pill pill-gray">{lang === 'ar' ? 'مطابق' : 'Same Level'}</span>
                    ) : r.status === 'overpaying' ? (
                      <span className="pill pill-red">{lang === 'ar' ? 'أعلى' : 'We Pay More'}</span>
                    ) : (
                      <span className="pill pill-gray">{lang === 'ar' ? 'سعر بوستر فقط' : 'Poster Only'}</span>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>
                    {lang === 'ar' ? 'لا توجد أصناف مطابقة للبحث' : 'No matching items found.'}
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
