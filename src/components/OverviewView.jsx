import React, { useMemo, useState } from 'react'
import {
  CheckCircle2,
  AlertTriangle,
  ShoppingBag,
  Clock,
  Calendar,
  ChevronDown,
  ChevronRight,
  Utensils,
  Wine,
  Package,
  ArrowLeftRight,
  XCircle,
  Database,
} from 'lucide-react'
import { BRANCHES } from '../data/seedData'

function getLocalYMD(dateObj = new Date()) {
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const d = String(dateObj.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getYesterdayYMD() {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return getLocalYMD(d)
}

function extractYMD(raw) {
  if (!raw) return ''
  const s = String(raw).trim()
  const match = s.match(/(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : ''
}

function getBranchLabel(branchId, lang) {
  const b = BRANCHES.find((x) => x.id === branchId)
  if (!b) return branchId || '—'
  return lang === 'ar' ? b.nameAr : b.name
}

function classifyCategory(catRaw) {
  const c = String(catRaw || '').toLowerCase()
  if (
    c === 'drinks' ||
    c === 'bar & beverages' ||
    c.includes('drink') ||
    c.includes('beverage') ||
    c.includes('bar')
  ) {
    return 'drinks'
  }
  if (
    c === 'food' ||
    c.includes('food') ||
    c.includes('veg') ||
    c.includes('fruit') ||
    c.includes('meat') ||
    c.includes('butchery') ||
    c.includes('kitchen') && !c.includes('smallware') && !c.includes('tool') && !c.includes('equipment')
  ) {
    return 'food'
  }
  return 'non_daily'
}

export default function OverviewView({
  state,
  branchFilter,
  role,
  lang,
  onNavigate,
  onApproveOwnerLine,
  onRejectNeed,
}) {
  const canSeePrices = role ? role.canViewPrices : true
  const isAllBranches = branchFilter === 'all'
  const branchObj = BRANCHES.find((x) => x.id === branchFilter)
  const branchTitle = isAllBranches
    ? lang === 'ar'
      ? 'كل المطاعم'
      : 'All Restaurants'
    : lang === 'ar'
    ? branchObj?.nameAr || branchFilter
    : branchObj?.name || branchFilter

  const todayYMD = useMemo(() => getLocalYMD(), [])
  const yesterdayYMD = useMemo(() => getYesterdayYMD(), [])

  const [dateMode, setDateMode] = useState('today') // 'today' | 'yesterday' | 'single' | 'range'
  const [singleDate, setSingleDate] = useState(todayYMD)
  const [rangeStart, setRangeStart] = useState(todayYMD)
  const [rangeEnd, setRangeEnd] = useState(todayYMD)
  const [openCategories, setOpenCategories] = useState({})
  const [expandedOrderKeys, setExpandedOrderKeys] = useState({})

  const toggleCategory = (catKey) => {
    setOpenCategories((prev) => ({ ...prev, [catKey]: !prev[catKey] }))
  }

  const toggleOrder = (orderKey) => {
    setExpandedOrderKeys((prev) => ({ ...prev, [orderKey]: !prev[orderKey] }))
  }

  const inSelectedPeriod = (rawDate) => {
    const ymd = extractYMD(rawDate)
    if (!ymd) return false
    if (dateMode === 'today') return ymd === todayYMD
    if (dateMode === 'yesterday') return ymd === yesterdayYMD
    if (dateMode === 'single') return ymd === singleDate
    if (dateMode === 'range') {
      const start = rangeStart || '0000-00-00'
      const end = rangeEnd || '9999-12-31'
      return ymd >= start && ymd <= end
    }
    return true
  }

  const matchBranch = (bId) => isAllBranches || bId === branchFilter

  // 1. Always-current pending decisions (not filtered by date so nothing urgent is missed)
  const scopedPrLines = useMemo(
    () =>
      (state.prs || [])
        .filter((pr) => matchBranch(pr.branchId))
        .flatMap((pr) =>
          (pr.lines || []).map((l) => ({
            ...l,
            prId: pr.id,
            branchId: pr.branchId,
            requestedBy: pr.requestedBy || pr.requester || 'Branch Staff',
            createdAt: pr.createdAt,
            neededBy: pr.neededBy,
          }))
        ),
    [state.prs, branchFilter]
  )

  const needsDecision = useMemo(
    () =>
      scopedPrLines.filter(
        (l) =>
          !l.rejected &&
          l.stage !== 'PO Sent (WhatsApp)' &&
          ((l.escalatedToOwner && !l.needApproved) ||
            (!l.priceApproved && Number(l.proposedPrice || 0) * Number(l.qty || 0) > 10000) ||
            (!l.priceApproved && l.ceiling && Number(l.proposedPrice || 0) > Number(l.ceiling || 0)))
      ),
    [scopedPrLines]
  )

  const openShortagesAll = useMemo(
    () => (state.discrepancies || []).filter((d) => matchBranch(d.branchId) && d.status !== 'Closed'),
    [state.discrepancies, branchFilter]
  )

  // 2. Date-filtered orders & requests grouped into Food, Drinks, Non-Daily
  const periodPOs = useMemo(
    () =>
      (state.pos || []).filter(
        (p) => matchBranch(p.branchId) && inSelectedPeriod(p.sentAt || p.createdAt || p.expectedDate)
      ),
    [state.pos, branchFilter, dateMode, singleDate, rangeStart, rangeEnd]
  )

  const periodPendingPRLines = useMemo(
    () =>
      scopedPrLines.filter(
        (l) =>
          !l.rejected &&
          l.stage !== 'PO Sent (WhatsApp)' &&
          inSelectedPeriod(l.createdAt || l.neededBy)
      ),
    [scopedPrLines, dateMode, singleDate, rangeStart, rangeEnd]
  )

  const buildOrderGroupsForBucket = (bucketKey) => {
    const groups = new Map()

    // Add POs
    for (const p of periodPOs) {
      if (classifyCategory(p.category) !== bucketKey) continue
      const key = `PO|${p.prId || p.id}|${p.branchId}|${p.supplier || ''}`
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          kind: 'PO',
          docId: p.prId || p.id,
          branchId: p.branchId,
          supplier: p.supplier || 'Approved Supplier',
          date: p.sentAt || p.expectedDate || '—',
          requestedBy: p.requestedBy || '',
          items: [],
          totalCost: 0,
          receivedCount: 0,
          issueCount: 0,
        })
      }
      const g = groups.get(key)
      g.items.push({
        id: p.id,
        name: lang === 'ar' ? p.itemNameAr || p.itemName : p.itemName,
        qty: p.orderedQty,
        receivedQty: p.receivedQty,
        unit: p.unit,
        status: p.status,
        amount: Number(p.invoiceAmount || 0),
        emoji: p.emoji || '📦',
      })
      g.totalCost += Number(p.invoiceAmount || 0)
      if (p.status === 'Received') g.receivedCount += 1
      if (p.status === 'Part received' || p.status === 'Not Delivered') g.issueCount += 1
    }

    // Add active PRs not yet converted to PO
    for (const l of periodPendingPRLines) {
      if (classifyCategory(l.category) !== bucketKey) continue
      const key = `PR|${l.prId}|${l.branchId}`
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          kind: 'PR',
          docId: l.prId,
          branchId: l.branchId,
          supplier: l.supplier || (lang === 'ar' ? 'قيد المراجعة' : 'Pending Cost Control'),
          date: l.createdAt || l.neededBy || '—',
          requestedBy: l.requestedBy || 'Branch Staff',
          items: [],
          totalCost: 0,
          receivedCount: 0,
          issueCount: 0,
        })
      }
      const g = groups.get(key)
      const mult = /case\s*\(24/i.test(l.unit) ? 24 : /box\s*\(12/i.test(l.unit) ? 12 : 1
      const est = Number(l.lastPaid || l.proposedPrice || 0) * Number(l.qty || 0) * mult
      g.items.push({
        id: l.lineId,
        name: lang === 'ar' ? l.itemNameAr || l.itemName : l.itemName,
        qty: l.qty,
        unit: l.unit,
        status: l.stage || 'Need review',
        amount: est,
        emoji: l.emoji || '📝',
      })
      g.totalCost += est
    }

    return Array.from(groups.values())
  }

  const foodGroups = useMemo(
    () => buildOrderGroupsForBucket('food'),
    [periodPOs, periodPendingPRLines, lang]
  )
  const drinksGroups = useMemo(
    () => buildOrderGroupsForBucket('drinks'),
    [periodPOs, periodPendingPRLines, lang]
  )
  const nonDailyGroups = useMemo(
    () => buildOrderGroupsForBucket('non_daily'),
    [periodPOs, periodPendingPRLines, lang]
  )

  const periodTransfers = useMemo(
    () =>
      (state.transfers || []).filter(
        (tr) =>
          (isAllBranches || tr.sourceBranchId === branchFilter || tr.destBranchId === branchFilter) &&
          inSelectedPeriod(tr.dispatchedAt || tr.createdAt || tr.date)
      ),
    [state.transfers, branchFilter, dateMode, singleDate, rangeStart, rangeEnd]
  )

  const periodIssues = useMemo(() => {
    const discs = (state.discrepancies || [])
      .filter((d) => matchBranch(d.branchId) && inSelectedPeriod(d.createdAt || d.date))
      .map((d) => ({
        key: `DISC-${d.id}`,
        type: 'Issue',
        id: d.id,
        refDoc: d.refDoc,
        branchId: d.branchId,
        itemName: d.itemName,
        detail: d.nextAction || d.issueType || d.note || 'Shortage / Damage',
        status: d.status || 'Open',
        date: d.createdAt || d.date || '—',
      }))

    const rejected = scopedPrLines
      .filter((l) => l.rejected && inSelectedPeriod(l.rejectedAt || l.createdAt))
      .map((l) => ({
        key: `REJ-${l.prId}-${l.lineId}`,
        type: 'Rejected',
        id: l.prId,
        refDoc: l.prId,
        branchId: l.branchId,
        itemName: `${lang === 'ar' ? l.itemNameAr || l.itemName : l.itemName} (${l.qty} ${l.unit})`,
        detail: l.rejectReason || (lang === 'ar' ? 'مرفوض' : 'Rejected'),
        status: 'Rejected',
        date: l.rejectedAt || l.createdAt || '—',
      }))

    return [...discs, ...rejected]
  }, [state.discrepancies, scopedPrLines, branchFilter, dateMode, singleDate, rangeStart, rangeEnd, lang])

  const sumCost = (groups) => groups.reduce((s, g) => s + Number(g.totalCost || 0), 0)
  const countItems = (groups) => groups.reduce((s, g) => s + g.items.length, 0)

  const totalPeriodOrders = foodGroups.length + drinksGroups.length + nonDailyGroups.length
  const totalPeriodSpend = sumCost(foodGroups) + sumCost(drinksGroups) + sumCost(nonDailyGroups)

  const periodLabel = useMemo(() => {
    if (dateMode === 'today') return `${lang === 'ar' ? 'اليوم' : 'Today'} (${todayYMD})`
    if (dateMode === 'yesterday') return `${lang === 'ar' ? 'أمس' : 'Yesterday'} (${yesterdayYMD})`
    if (dateMode === 'single') return singleDate
    return `${rangeStart} → ${rangeEnd}`
  }, [dateMode, todayYMD, yesterdayYMD, singleDate, rangeStart, rangeEnd, lang])

  const categorySections = [
    {
      key: 'food',
      title: lang === 'ar' ? 'الأكل والمطبخ' : 'Food & Kitchen',
      icon: Utensils,
      accent: '#15803d',
      bg: '#f0fdf4',
      groups: foodGroups,
      kind: 'orders',
    },
    {
      key: 'drinks',
      title: lang === 'ar' ? 'المشروبات والبار' : 'Drinks & Bar',
      icon: Wine,
      accent: '#0369a1',
      bg: '#f0f9ff',
      groups: drinksGroups,
      kind: 'orders',
    },
    {
      key: 'non_daily',
      title: lang === 'ar' ? 'المستلزمات والأصول (Non-Daily)' : 'Non-Daily Supplies & Assets',
      icon: Package,
      accent: '#7c3aed',
      bg: '#f5f3ff',
      groups: nonDailyGroups,
      kind: 'orders',
    },
    {
      key: 'transfers',
      title: lang === 'ar' ? 'التحويلات بين الفروع' : 'Inter-Branch Transfers',
      icon: ArrowLeftRight,
      accent: '#b45309',
      bg: '#fffbeb',
      items: periodTransfers,
      kind: 'transfers',
    },
    {
      key: 'issues',
      title: lang === 'ar' ? 'النواقص والشكاوى والمرفوضات' : 'Shortages, Claims & Rejected',
      icon: XCircle,
      accent: '#b91c1c',
      bg: '#fef2f2',
      items: periodIssues,
      kind: 'issues',
    },
  ]

  return (
    <div>
      <div className="page-header" style={{ marginBottom: 14 }}>
        <div>
          <h1 className="page-title">{branchTitle}</h1>
          <p className="page-subtitle">
            {lang === 'ar'
              ? `ملخص العمليات حسب الفئة والتاريخ — ${periodLabel}`
              : `Operations by category & date — ${periodLabel}`}
          </p>
        </div>
      </div>

      {/* Date / Period Filter Bar */}
      <div className="card" style={{ marginBottom: 14, padding: '12px 14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--text-muted)', marginRight: 4 }}>
            <Calendar size={15} />
            {lang === 'ar' ? 'الفترة:' : 'Period:'}
          </span>

          {[
            { id: 'today', label: lang === 'ar' ? 'اليوم' : 'Today' },
            { id: 'yesterday', label: lang === 'ar' ? 'أمس' : 'Yesterday' },
            { id: 'single', label: lang === 'ar' ? 'تاريخ محدد' : 'Specific Date' },
            { id: 'range', label: lang === 'ar' ? 'من - إلى' : 'Date Range' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setDateMode(m.id)}
              className={`btn ${dateMode === m.id ? 'btn-primary' : 'btn-outline'}`}
              style={{ minHeight: 34, padding: '5px 12px', fontSize: 13 }}
            >
              {m.label}
            </button>
          ))}

          {dateMode === 'single' && (
            <input
              type="date"
              value={singleDate}
              onChange={(e) => setSingleDate(e.target.value || todayYMD)}
              style={{
                padding: '6px 10px',
                borderRadius: 8,
                border: '1px solid var(--border)',
                fontSize: 13,
                background: '#fff',
              }}
            />
          )}

          {dateMode === 'range' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => setRangeStart(e.target.value)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  fontSize: 13,
                  background: '#fff',
                }}
              />
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>→</span>
              <input
                type="date"
                value={rangeEnd}
                onChange={(e) => setRangeEnd(e.target.value)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  fontSize: 13,
                  background: '#fff',
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Urgent / Actionable: Needs Your Decision (Always live) */}
      {(needsDecision.length > 0 || openShortagesAll.length > 0) ? (
        <div className="card" style={{ marginBottom: 14, borderColor: '#f5d89a', background: '#fffdf7' }}>
          <div className="card-title">
            <span>{lang === 'ar' ? 'يحتاج قرارك الآن' : 'Needs Your Decision'}</span>
            <span className="pill pill-amber">{needsDecision.length + openShortagesAll.length}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {needsDecision.map((line) => (
              <div
                key={`${line.prId}-${line.lineId}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#fff9ee',
                  border: '1px solid #f5d89a',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 22 }}>{line.emoji || '📦'}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>
                      {lang === 'ar' ? line.itemNameAr || line.itemName : line.itemName} · {line.qty} {line.unit}
                      {isAllBranches && (
                        <span className="pill pill-gray" style={{ marginLeft: 6, fontSize: 11 }}>
                          {getBranchLabel(line.branchId, lang)}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {line.prId} · {line.escalationReason || line.stage}
                      {canSeePrices && line.proposedPrice ? ` · ${(Number(line.proposedPrice) * Number(line.qty)).toLocaleString()} EGP` : ''}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {role?.canApproveBudget && (
                    <button
                      className="btn btn-primary"
                      style={{ minHeight: 34, padding: '5px 10px', fontSize: 12.5 }}
                      onClick={() => onApproveOwnerLine && onApproveOwnerLine(line.prId, line.lineId)}
                    >
                      <CheckCircle2 size={14} /> {lang === 'ar' ? 'موافقة' : 'Approve'}
                    </button>
                  )}
                  {role?.canApproveBudget && onRejectNeed && (
                    <button
                      className="btn btn-outline"
                      style={{ minHeight: 34, padding: '5px 10px', fontSize: 12.5, color: '#b91c1c', borderColor: '#fecaca' }}
                      onClick={() => onRejectNeed(line.prId, line.lineId)}
                    >
                      {lang === 'ar' ? 'رفض' : 'Reject'}
                    </button>
                  )}
                  <button
                    className="btn btn-outline"
                    style={{ minHeight: 34, padding: '5px 10px', fontSize: 12.5 }}
                    onClick={() => onNavigate('price_review', line.lineId)}
                  >
                    {lang === 'ar' ? 'التفاصيل' : 'Details'}
                  </button>
                </div>
              </div>
            ))}

            {openShortagesAll.map((iss) => (
              <div
                key={iss.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#fff9ee',
                  border: '1px solid #f5d89a',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <AlertTriangle size={18} color="#a15206" />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {iss.itemName} ({iss.refDoc})
                      {isAllBranches && (
                        <span className="pill pill-gray" style={{ marginLeft: 6, fontSize: 11 }}>
                          {getBranchLabel(iss.branchId, lang)}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{iss.nextAction}</div>
                  </div>
                </div>
                <button
                  className="btn btn-outline"
                  style={{ minHeight: 32, padding: '4px 10px', fontSize: 12.5 }}
                  onClick={() => onNavigate('history')}
                >
                  {lang === 'ar' ? 'عرض' : 'Open'}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="notice notice-green" style={{ marginBottom: 14 }}>
          <CheckCircle2 size={17} />
          <span>
            {lang === 'ar'
              ? `لا توجد قرارات معلقة في ${branchTitle}.`
              : `No pending approvals or open issues in ${branchTitle}.`}
          </span>
        </div>
      )}

      {/* 4 Compact KPI Cards for Selected Period */}
      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi-card">
          <div className="kpi-icon"><ShoppingBag size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'الطلبات في الفترة' : 'Orders in Period'}</div>
            <div className="kpi-value">{totalPeriodOrders}</div>
          </div>
        </div>
        {canSeePrices && (
          <div className="kpi-card">
            <div className="kpi-icon"><Database size={20} /></div>
            <div>
              <div className="kpi-label">{lang === 'ar' ? 'إجمالي الفترة' : 'Period Spend'}</div>
              <div className="kpi-value" style={{ fontSize: 18 }}>
                EGP {Math.round(totalPeriodSpend).toLocaleString()}
              </div>
            </div>
          </div>
        )}
        <div className="kpi-card">
          <div className="kpi-icon"><ArrowLeftRight size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'التحويلات' : 'Transfers'}</div>
            <div className="kpi-value">{periodTransfers.length}</div>
          </div>
        </div>
        <div className={`kpi-card ${periodIssues.length > 0 ? 'amber' : ''}`}>
          <div className="kpi-icon"><AlertTriangle size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'مشاكل ومرفوضات' : 'Issues & Rejects'}</div>
            <div className="kpi-value">{periodIssues.length}</div>
          </div>
        </div>
      </div>

      {/* 5 Major Collapsible Categories for Selected Date / Period */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {categorySections.map((sec) => {
          const Icon = sec.icon
          const isOpen = Boolean(openCategories[sec.key])
          const count = sec.kind === 'orders' ? sec.groups.length : sec.items.length
          const itemCount = sec.kind === 'orders' ? countItems(sec.groups) : sec.items.length
          const catTotal = sec.kind === 'orders' ? sumCost(sec.groups) : 0

          return (
            <div key={sec.key} className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <button
                type="button"
                onClick={() => toggleCategory(sec.key)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '13px 16px',
                  background: isOpen ? sec.bg : '#fff',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 9,
                      background: sec.bg,
                      color: sec.accent,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={18} />
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)' }}>{sec.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {sec.kind === 'orders'
                        ? lang === 'ar'
                          ? `${count} طلبات · ${itemCount} أصناف`
                          : `${count} orders · ${itemCount} items`
                        : lang === 'ar'
                        ? `${count} عمليات`
                        : `${count} records`}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {canSeePrices && sec.kind === 'orders' && catTotal > 0 && (
                    <span className="pill pill-green" style={{ fontWeight: 700 }}>
                      EGP {Math.round(catTotal).toLocaleString()}
                    </span>
                  )}
                  <span className={`pill ${count > 0 ? 'pill-blue' : 'pill-gray'}`}>{count}</span>
                  {isOpen ? <ChevronDown size={18} color="var(--text-muted)" /> : <ChevronRight size={18} color="var(--text-muted)" />}
                </div>
              </button>

              {isOpen && (
                <div style={{ padding: '10px 14px 14px', borderTop: '1px solid var(--border)', background: '#fafafa' }}>
                  {count === 0 ? (
                    <div style={{ textAlign: 'center', padding: '14px 8px', color: 'var(--text-muted)', fontSize: 13 }}>
                      {lang === 'ar'
                        ? 'لا توجد عمليات في هذه الفئة خلال الفترة المختارة.'
                        : 'No activity in this category for the selected date/period.'}
                    </div>
                  ) : sec.kind === 'orders' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {sec.groups.map((g) => {
                        const isOrderExpanded = Boolean(expandedOrderKeys[g.key])
                        const allReceived = g.kind === 'PO' && g.receivedCount === g.items.length
                        const statusPill =
                          g.kind === 'PR'
                            ? { cls: 'pill-amber', text: lang === 'ar' ? 'قيد الاعتماد' : 'Pending Approval' }
                            : g.issueCount > 0
                            ? { cls: 'pill-amber', text: lang === 'ar' ? 'يوجد نقص/مشكلة' : 'Partial / Issue' }
                            : allReceived
                            ? { cls: 'pill-green', text: lang === 'ar' ? 'تم الاستلام' : 'Received' }
                            : { cls: 'pill-blue', text: lang === 'ar' ? 'تم الإرسال للمورد' : 'Sent to Supplier' }

                        return (
                          <div
                            key={g.key}
                            style={{
                              background: '#fff',
                              border: '1px solid var(--border)',
                              borderRadius: 10,
                              padding: '10px 12px',
                            }}
                          >
                            <div
                              onClick={() => toggleOrder(g.key)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                cursor: 'pointer',
                                flexWrap: 'wrap',
                              }}
                            >
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span>{g.docId}</span>
                                  {isAllBranches && (
                                    <span className="pill pill-gray" style={{ fontSize: 11 }}>
                                      {getBranchLabel(g.branchId, lang)}
                                    </span>
                                  )}
                                  <span className={`pill ${statusPill.cls}`} style={{ fontSize: 11 }}>
                                    {statusPill.text}
                                  </span>
                                </div>
                                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                                  {g.supplier} · {g.date} · {g.items.length} {lang === 'ar' ? 'أصناف' : 'items'}
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                {canSeePrices && (
                                  <strong style={{ fontSize: 13.5 }}>
                                    EGP {Math.round(g.totalCost).toLocaleString()}
                                  </strong>
                                )}
                                {isOrderExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                              </div>
                            </div>

                            {isOrderExpanded && (
                              <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {g.items.map((it) => (
                                  <div
                                    key={it.id}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: 8,
                                      fontSize: 12.5,
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    <div>
                                      <span>{it.emoji} </span>
                                      <strong>{it.name}</strong>
                                      <span style={{ color: 'var(--text-muted)' }}>
                                        {' '}· {it.qty} {it.unit}
                                        {it.receivedQty != null && it.receivedQty !== it.qty
                                          ? ` (${lang === 'ar' ? 'وصل' : 'rec'}: ${it.receivedQty})`
                                          : ''}
                                      </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                      <span className="pill pill-gray" style={{ fontSize: 11 }}>{it.status}</span>
                                      {canSeePrices && it.amount > 0 && (
                                        <span style={{ fontWeight: 600 }}>EGP {Math.round(it.amount).toLocaleString()}</span>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ) : sec.kind === 'transfers' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {sec.items.map((tr) => (
                        <div
                          key={tr.id}
                          style={{
                            background: '#fff',
                            border: '1px solid var(--border)',
                            borderRadius: 10,
                            padding: '10px 12px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                              {lang === 'ar' ? tr.itemNameAr || tr.itemName : tr.itemName} · {tr.qty} {tr.unit}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {getBranchLabel(tr.sourceBranchId, lang)} → {getBranchLabel(tr.destBranchId, lang)} · {tr.dispatchedAt || tr.createdAt || '—'}
                            </div>
                          </div>
                          <span className={`pill ${tr.status === 'Received' ? 'pill-green' : 'pill-amber'}`}>
                            {tr.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {sec.items.map((iss) => (
                        <div
                          key={iss.key}
                          style={{
                            background: '#fff',
                            border: '1px solid #fecaca',
                            borderRadius: 10,
                            padding: '10px 12px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                              {iss.itemName}
                              {isAllBranches && (
                                <span className="pill pill-gray" style={{ marginLeft: 6, fontSize: 11 }}>
                                  {getBranchLabel(iss.branchId, lang)}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {iss.refDoc} · {iss.detail} · {iss.date}
                            </div>
                          </div>
                          <span className="pill pill-red">{iss.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
