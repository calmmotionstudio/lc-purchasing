import React, { useMemo, useState } from 'react'
import {
  CheckCircle2,
  AlertTriangle,
  ShoppingBag,
  Clock,
  Calendar,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Utensils,
  Wine,
  Package,
  ArrowLeftRight,
  XCircle,
  Database,
  Phone,
  MessageCircle,
} from 'lucide-react'
import { BRANCHES } from '../data/seedData'

function getLocalYMD(dateObj = new Date()) {
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const d = String(dateObj.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatShortDate(ymd, lang) {
  if (!ymd) return ''
  const [y, m, d] = ymd.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1)
  return dt.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function buildMonthDays(year, monthIdx) {
  const first = new Date(year, monthIdx, 1)
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate()
  // Monday-first offset (0=Mon .. 6=Sun)
  const offset = (first.getDay() + 6) % 7
  const cells = []
  for (let i = 0; i < offset; i++) cells.push(null)
  for (let day = 1; day <= daysInMonth; day++) {
    const mStr = String(monthIdx + 1).padStart(2, '0')
    const dStr = String(day).padStart(2, '0')
    cells.push({ day, ymd: `${year}-${mStr}-${dStr}` })
  }
  return cells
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
    c.includes('non-food') ||
    c.includes('non food') ||
    c.includes('non_food') ||
    c.includes('operating supplies') ||
    c.includes('smallware') ||
    c.includes('tableware') ||
    c.includes('glassware') ||
    c.includes('silverware') ||
    c.includes('asset') ||
    c.includes('equipment') ||
    c.includes('uniform') ||
    c.includes('packaging') ||
    c.includes('cleaning')
  ) {
    return 'non_daily'
  }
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
    /\bfood\b/.test(c) ||
    c.includes('veg') ||
    c.includes('fruit') ||
    c.includes('meat') ||
    c.includes('butchery') ||
    c.includes('kitchen')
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
  onResolveIssue,
}) {
  const canSeePrices = Boolean(role?.canViewPrices)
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

  const [dateMode, setDateMode] = useState('today') // 'today' | 'yesterday' | 'custom'
  const [rangeStart, setRangeStart] = useState(todayYMD)
  const [rangeEnd, setRangeEnd] = useState(todayYMD)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [pickStep, setPickStep] = useState(0) // 0 = start fresh, 1 = waiting for end date
  const [calView, setCalView] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const [openCategories, setOpenCategories] = useState({})
  const [expandedOrderKeys, setExpandedOrderKeys] = useState({})
  const [selectedIssue, setSelectedIssue] = useState(null)
  const [ccoPhone, setCcoPhone] = useState(() => {
    try {
      return localStorage.getItem('lc_cco_phone') || ''
    } catch {
      return ''
    }
  })
  const [showPhoneEdit, setShowPhoneEdit] = useState(false)
  const [phoneDraft, setPhoneDraft] = useState('')
  const cleanCcoPhone = ccoPhone.replace(/[^\d+]/g, '').replace(/^0/, '20')

  const toggleCategory = (catKey) => {
    setOpenCategories((prev) => ({ ...prev, [catKey]: !prev[catKey] }))
  }

  const inSelectedPeriod = (rawDate) => {
    const ymd = extractYMD(rawDate)
    if (!ymd) return false
    if (dateMode === 'today') return ymd === todayYMD
    if (dateMode === 'yesterday') return ymd === yesterdayYMD
    const start = rangeStart || '0000-00-00'
    const end = rangeEnd || rangeStart || '9999-12-31'
    return ymd >= start && ymd <= end
  }

  const handleDayTap = (ymd) => {
    setDateMode('custom')
    if (pickStep === 0 || rangeStart !== rangeEnd) {
      setRangeStart(ymd)
      setRangeEnd(ymd)
      setPickStep(1)
    } else {
      if (ymd < rangeStart) {
        setRangeEnd(rangeStart)
        setRangeStart(ymd)
      } else {
        setRangeEnd(ymd)
      }
      setPickStep(0)
    }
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

  const openShortagesAll = useMemo(() => {
    return (state.discrepancies || []).filter((d) => {
      if (!matchBranch(d.branchId)) return false
      if (d.status === 'Closed' || d.status === 'Resent to Supplier (WhatsApp)') return false
      // If a newer PO for the same item & branch was already sent to supplier, auto-treat as resolved
      const linkedPO = (state.pos || []).find((p) => p.id === d.refDoc)
      const linkedPR = linkedPO?.prId ? (state.prs || []).find((r) => r.id === linkedPO.prId) : null
      const origTime = String(linkedPR?.createdAt || linkedPO?.sentAt || '')
      const normItem = String(d.itemName || '').trim().toLowerCase()
      const alreadyReordered = (state.pos || []).some(
        (p) =>
          p.id !== linkedPO?.id &&
          p.branchId === d.branchId &&
          String(p.itemName || '').trim().toLowerCase() === normItem &&
          String(p.sentAt || p.createdAt || '') > origTime &&
          /sent/i.test(String(p.status || ''))
      )
      return !alreadyReordered
    })
  }, [state.discrepancies, state.pos, state.prs, branchFilter])

  // 2. Date-filtered orders & requests grouped into Food, Drinks, Non-Daily
  const periodPOs = useMemo(
    () =>
      (state.pos || []).filter(
        (p) => matchBranch(p.branchId) && inSelectedPeriod(p.sentAt || p.createdAt || p.expectedDate)
      ),
    [state.pos, branchFilter, dateMode, rangeStart, rangeEnd]
  )

  const periodPendingPRLines = useMemo(
    () =>
      scopedPrLines.filter(
        (l) =>
          !l.rejected &&
          l.stage !== 'PO Sent (WhatsApp)' &&
          inSelectedPeriod(l.createdAt || l.neededBy)
      ),
    [scopedPrLines, dateMode, rangeStart, rangeEnd]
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
    [state.transfers, branchFilter, dateMode, rangeStart, rangeEnd]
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
        detail: `${l.rejectedBy || l.owner || 'Cost Control Office'}: ${l.rejectionReason || l.rejectReason || (lang === 'ar' ? 'مرفوض' : 'Rejected')}`,
        status: 'Rejected',
        date: l.rejectedAt || l.createdAt || '—',
      }))

    return [...discs, ...rejected]
  }, [state.discrepancies, scopedPrLines, branchFilter, dateMode, rangeStart, rangeEnd, lang])

  const sumCost = (groups) => groups.reduce((s, g) => s + Number(g.totalCost || 0), 0)
  const countItems = (groups) => groups.reduce((s, g) => s + g.items.length, 0)

  const totalPeriodOrders = foodGroups.length + drinksGroups.length + nonDailyGroups.length
  const totalPeriodSpend = sumCost(foodGroups) + sumCost(drinksGroups) + sumCost(nonDailyGroups)

  const periodLabel = useMemo(() => {
    if (dateMode === 'today') return `${lang === 'ar' ? 'اليوم' : 'Today'} (${todayYMD})`
    if (dateMode === 'yesterday') return `${lang === 'ar' ? 'أمس' : 'Yesterday'} (${yesterdayYMD})`
    if (rangeStart === rangeEnd) return formatShortDate(rangeStart, lang)
    return `${formatShortDate(rangeStart, lang)} → ${formatShortDate(rangeEnd, lang)}`
  }, [dateMode, todayYMD, yesterdayYMD, rangeStart, rangeEnd, lang])

  const baseCategorySections = [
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

  const categorySections =
    role?.id === 'cost_control'
      ? [
          ...baseCategorySections.filter((s) => s.key !== 'food' && s.key !== 'drinks'),
          ...baseCategorySections.filter((s) => s.key === 'food' || s.key === 'drinks'),
        ]
      : baseCategorySections

  // Dedicated full-chain detail screen when clicking "Open" on an issue
  if (selectedIssue) {
    const iss = (state.discrepancies || []).find((d) => d.id === selectedIssue.id) || selectedIssue
    const linkedPO = (state.pos || []).find((p) => p.id === iss.refDoc) || null
    const linkedPR = linkedPO?.prId ? (state.prs || []).find((r) => r.id === linkedPO.prId) : null

    const requestedBy =
      linkedPR?.requestedBy ||
      linkedPR?.requester ||
      linkedPO?.requestedBy ||
      (lang === 'ar' ? 'فريق المطعم' : 'Restaurant Staff')
    const requestedAt = linkedPR?.createdAt || linkedPO?.expectedDate || '—'
    const approvedBy = linkedPO?.approvedBy || 'Cost Control Office'
    const sentAt = linkedPO?.sentAt || '—'
    const supplierName = iss.supplier || linkedPO?.supplier || '—'

    // Check if there is any newer PR or PO (reorder) for this exact item & branch after original PR/PO
    const normItem = String(iss.itemName || '').trim().toLowerCase()
    const origTime = String(linkedPR?.createdAt || linkedPO?.sentAt || '')
    const reorderedPOs = (state.pos || []).filter(
      (p) =>
        p.id !== linkedPO?.id &&
        p.branchId === iss.branchId &&
        String(p.itemName || '').trim().toLowerCase() === normItem &&
        String(p.sentAt || p.createdAt || '') > origTime
    )
    const reorderedPRs = (state.prs || []).filter(
      (r) =>
        r.id !== linkedPR?.id &&
        r.branchId === iss.branchId &&
        String(r.createdAt || '') > origTime &&
        (r.lines || []).some((l) => String(l.itemName || '').trim().toLowerCase() === normItem)
    )

    const hasCostControlReply =
      iss.status === 'Resent to Supplier (WhatsApp)' ||
      iss.status === 'Closed' ||
      Boolean(iss.resolvedAt || iss.resolutionNote)

    const hasReorder = reorderedPOs.length > 0 || reorderedPRs.length > 0

    const canResolve = role?.id === 'owner' || role?.id === 'cost_control' || role?.id === 'receiving'

    return (
      <div>
        <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{ minHeight: 36, fontSize: 13 }}
            onClick={() => setSelectedIssue(null)}
          >
            ← {lang === 'ar' ? 'الرجوع للملخص' : 'Back to Overview'}
          </button>

          {canResolve && iss.status !== 'Closed' && onResolveIssue && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ minHeight: 36, fontSize: 13 }}
              onClick={() => {
                onResolveIssue(iss.id, {
                  outcome: `Resolved by ${role?.actorName || 'Owner'}`,
                  docRef: iss.refDoc || iss.id,
                  note: 'Marked as resolved',
                })
                setSelectedIssue(null)
              }}
            >
              <CheckCircle2 size={15} /> {lang === 'ar' ? 'تحديد كـ تم الحل (Resolved)' : 'Mark as Resolved'}
            </button>
          )}
        </div>

        {/* Header Summary Card */}
        <div className="card" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 24 }}>{linkedPO?.emoji || '⚠️'}</span>
                <h2 style={{ fontSize: 19, fontWeight: 800, margin: 0 }}>{iss.itemName}</h2>
                <span className="pill pill-gray">{getBranchLabel(iss.branchId, lang)}</span>
                <span className={`pill ${iss.status === 'Closed' ? 'pill-green' : iss.status === 'Open' ? 'pill-red' : 'pill-amber'}`}>
                  {iss.status}
                </span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>
                {iss.id} · {iss.refDoc}
                {linkedPR ? ` · ${linkedPR.id}` : ''}
                {iss.deliveryNoteNo ? ` · DN: ${iss.deliveryNoteNo}` : ''}
              </div>
            </div>
            {canSeePrices && (
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {lang === 'ar' ? 'قيمة العجز / التأثير' : 'Unmatched / Order Value'}
                </div>
                <strong style={{ fontSize: 18, color: '#b91c1c' }}>
                  EGP {Number(iss.unmatchedEgp || linkedPO?.invoiceAmount || 0).toLocaleString()}
                </strong>
              </div>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 10,
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px solid var(--border)',
              fontSize: 13,
            }}
          >
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{lang === 'ar' ? 'المطلوب' : 'Ordered'}</div>
              <strong>{iss.expectedQty} {iss.unit}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{lang === 'ar' ? 'المستلم فعلياً' : 'Actually Received'}</div>
              <strong style={{ color: '#b91c1c' }}>{iss.actualQty} {iss.unit}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{lang === 'ar' ? 'المورد' : 'Supplier'}</div>
              <strong>{supplierName}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{lang === 'ar' ? 'السبب / الحالة' : 'Condition / Note'}</div>
              <strong>{iss.condition || iss.type}</strong>
            </div>
          </div>

          {iss.invoicePhotoDataUrl && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                {lang === 'ar' ? 'صورة الفاتورة المرفقة:' : 'Attached Invoice Photo:'}
              </div>
              <img
                src={iss.invoicePhotoDataUrl}
                alt="Invoice"
                style={{ maxWidth: 260, borderRadius: 10, border: '1px solid var(--border)' }}
              />
            </div>
          )}
        </div>

        {/* Full Chain Breakdown */}
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="card-title">
            <span>{lang === 'ar' ? 'تسلسل الطلب والمتابعة بالكامل' : 'Full Order & Escalation Chain'}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Step 1: Requested */}
            <div style={{ padding: '10px 12px', borderRadius: 10, background: '#f8fafc', border: '1px solid var(--border)' }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span>1. {lang === 'ar' ? 'من طلب الصنف ومتى' : 'Who Ordered & When'}</span>
                <span className="pill pill-green">{linkedPR?.id || 'PR'}</span>
              </div>
              <div style={{ fontSize: 13, marginTop: 4 }}>
                <strong>{requestedBy}</strong> · {requestedAt}
                {linkedPR?.neededBy ? ` (${lang === 'ar' ? 'مطلوب ليوم' : 'Needed by'}: ${linkedPR.neededBy})` : ''}
              </div>
            </div>

            {/* Step 2: Approved & Sent to Supplier */}
            <div style={{ padding: '10px 12px', borderRadius: 10, background: '#f8fafc', border: '1px solid var(--border)' }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span>2. {lang === 'ar' ? 'الاعتماد والإرسال للمورد' : 'Approved & Sent to Supplier'}</span>
                <span className="pill pill-blue">{iss.refDoc}</span>
              </div>
              <div style={{ fontSize: 13, marginTop: 4 }}>
                {lang === 'ar' ? 'تم الاعتماد بواسطة' : 'Approved by'}: <strong>{approvedBy}</strong> · {sentAt}
                {' '}({lang === 'ar' ? 'عبر' : 'via'} {linkedPO?.sentVia || 'WhatsApp'} → <strong>{supplierName}</strong>)
              </div>
            </div>

            {/* Step 3: Delivery Issue Reported */}
            <div style={{ padding: '10px 12px', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca' }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span>3. {lang === 'ar' ? 'تسجيل مشكلة الاستلام' : 'Delivery Issue Reported'}</span>
                <span className="pill pill-red">{iss.condition || iss.type}</span>
              </div>
              <div style={{ fontSize: 13, marginTop: 4 }}>
                {lang === 'ar' ? 'المُبلّغ' : 'Reported by'}: <strong>{iss.reportedBy || 'Branch Staff'}</strong>
                {iss.deliveryNoteNo ? ` · DN: ${iss.deliveryNoteNo}` : ''}
              </div>
              {iss.chefNote && (
                <div style={{ fontSize: 12.5, color: '#7f1d1d', marginTop: 4 }}>
                  {lang === 'ar' ? 'ملاحظة:' : 'Note:'} "{iss.chefNote}"
                </div>
              )}
            </div>

            {/* Step 4: Cost Control Office Response & Reorder Status */}
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: hasCostControlReply ? '#f0fdf4' : '#fff9ee',
                border: `1px solid ${hasCostControlReply ? '#bbf7d0' : '#f5d89a'}`,
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span>4. {lang === 'ar' ? 'رد Cost Control Office وحالة إعادة الطلب' : 'Cost Control Office Response & Reorder Status'}</span>
                <span className={`pill ${hasCostControlReply ? 'pill-green' : 'pill-amber'}`}>
                  {hasCostControlReply
                    ? lang === 'ar'
                      ? 'تم الرد / المتابعة'
                      : 'Responded / Action Taken'
                    : lang === 'ar'
                    ? 'بانتظار رد Cost Control Office'
                    : 'Waiting for Cost Control Office'}
                </span>
              </div>
              <div style={{ fontSize: 13, marginTop: 6 }}>
                <div>
                  <strong>{lang === 'ar' ? 'الحالة الحالية:' : 'Current Action:'}</strong> {iss.nextAction}
                </div>
                <div style={{ marginTop: 6 }}>
                  <strong>{lang === 'ar' ? 'حالة إعادة الطلب:' : 'Reorder Status:'}</strong>{' '}
                  {hasReorder ? (
                    <span style={{ color: '#15803d', fontWeight: 700 }}>
                      {reorderedPOs.length > 0
                        ? `Reordered (${reorderedPOs.map((p) => `${p.id} · ${p.orderedQty} ${p.unit} · ${p.status}`).join(', ')})`
                        : `New Request Created (${reorderedPRs.map((r) => `${r.id} · ${r.createdAt}`).join(', ')})`}
                    </span>
                  ) : (
                    <span style={{ color: '#a15206', fontWeight: 600 }}>
                      {lang === 'ar'
                        ? 'لم يتم إنشاء طلب جديد لهذا الصنف بعد'
                        : 'No separate reorder placed for this item yet'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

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
      <div className="card" style={{ marginBottom: 14, padding: '12px 14px', position: 'relative' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => {
              setDateMode('today')
              setRangeStart(todayYMD)
              setRangeEnd(todayYMD)
              setPickStep(0)
              setCalendarOpen(false)
            }}
            className={`btn ${dateMode === 'today' ? 'btn-primary' : 'btn-outline'}`}
            style={{ minHeight: 36, padding: '6px 14px', fontSize: 13 }}
          >
            {lang === 'ar' ? 'اليوم' : 'Today'}
          </button>

          <button
            type="button"
            onClick={() => {
              setDateMode('yesterday')
              setRangeStart(yesterdayYMD)
              setRangeEnd(yesterdayYMD)
              setPickStep(0)
              setCalendarOpen(false)
            }}
            className={`btn ${dateMode === 'yesterday' ? 'btn-primary' : 'btn-outline'}`}
            style={{ minHeight: 36, padding: '6px 14px', fontSize: 13 }}
          >
            {lang === 'ar' ? 'أمس' : 'Yesterday'}
          </button>

          <button
            type="button"
            onClick={() => setCalendarOpen((v) => !v)}
            className={`btn ${dateMode === 'custom' || calendarOpen ? 'btn-primary' : 'btn-outline'}`}
            style={{ minHeight: 36, padding: '6px 14px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Calendar size={15} />
            <span>
              {dateMode === 'custom'
                ? rangeStart === rangeEnd
                  ? formatShortDate(rangeStart, lang)
                  : `${formatShortDate(rangeStart, lang)} – ${formatShortDate(rangeEnd, lang)}`
                : lang === 'ar'
                ? 'التقويم'
                : 'Calendar'}
            </span>
          </button>
        </div>

        {calendarOpen && (
          <div
            style={{
              marginTop: 12,
              padding: 14,
              borderRadius: 14,
              border: '1px solid var(--border)',
              background: '#fff',
              boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
              maxWidth: 340,
            }}
          >
            {/* Month Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ minHeight: 30, padding: '4px 8px' }}
                onClick={() =>
                  setCalView((v) =>
                    v.month === 0 ? { year: v.year - 1, month: 11 } : { year: v.year, month: v.month - 1 }
                  )
                }
              >
                <ChevronLeft size={16} />
              </button>
              <strong style={{ fontSize: 14 }}>
                {new Date(calView.year, calView.month, 1).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </strong>
              <button
                type="button"
                className="btn btn-outline"
                style={{ minHeight: 30, padding: '4px 8px' }}
                onClick={() =>
                  setCalView((v) =>
                    v.month === 11 ? { year: v.year + 1, month: 0 } : { year: v.year, month: v.month + 1 }
                  )
                }
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Weekday Headers */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gap: 4,
                textAlign: 'center',
                fontSize: 11,
                fontWeight: 700,
                color: 'var(--text-muted)',
                marginBottom: 6,
              }}
            >
              {(lang === 'ar' ? ['ن', 'ث', 'ر', 'خ', 'ج', 'س', 'ح'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).map(
                (wd) => (
                  <div key={wd}>{wd}</div>
                )
              )}
            </div>

            {/* Days Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
              {buildMonthDays(calView.year, calView.month).map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} />
                const isStart = dateMode === 'custom' && cell.ymd === rangeStart
                const isEnd = dateMode === 'custom' && cell.ymd === rangeEnd
                const isInRange =
                  dateMode === 'custom' && cell.ymd > rangeStart && cell.ymd < rangeEnd
                const isToday = cell.ymd === todayYMD

                return (
                  <button
                    key={cell.ymd}
                    type="button"
                    onClick={() => handleDayTap(cell.ymd)}
                    style={{
                      height: 36,
                      borderRadius: isStart || isEnd ? 18 : isInRange ? 8 : 10,
                      border: isToday && !isStart && !isEnd ? '1.5px solid #1b4332' : 'none',
                      background:
                        isStart || isEnd
                          ? '#1b4332'
                          : isInRange
                          ? '#dcfce7'
                          : 'transparent',
                      color: isStart || isEnd ? '#fff' : isInRange ? '#14532d' : 'var(--text)',
                      fontWeight: isStart || isEnd || isToday ? 700 : 500,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {cell.day}
                  </button>
                )
              })}
            </div>

            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 10, textAlign: 'center' }}>
              {pickStep === 1
                ? lang === 'ar'
                  ? 'اضغط على تاريخ النهاية لتحديد الفترة'
                  : 'Tap a 2nd date to select the full range'
                : lang === 'ar'
                ? 'اضغط على يوم، أو يومين لتحديد فترة'
                : 'Tap 1 date for a day, or 2 dates for a range'}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 10 }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ minHeight: 32, padding: '4px 10px', fontSize: 12.5 }}
                onClick={() => {
                  setDateMode('today')
                  setRangeStart(todayYMD)
                  setRangeEnd(todayYMD)
                  setPickStep(0)
                  setCalendarOpen(false)
                }}
              >
                {lang === 'ar' ? 'إعادة لليوم' : 'Reset'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ minHeight: 32, padding: '4px 14px', fontSize: 12.5 }}
                onClick={() => setCalendarOpen(false)}
              >
                {lang === 'ar' ? 'تم' : 'Done'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Urgent / Actionable: Needs Your Decision (Always live) */}
      {(needsDecision.length > 0 || openShortagesAll.length > 0) ? (
        <div className="card" style={{ marginBottom: 14, borderColor: '#f5d89a', background: '#fffdf7' }}>
          <div className="card-title" style={{ flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>{lang === 'ar' ? 'يحتاج قرارك الآن' : 'Needs Your Decision'}</span>
              <span className="pill pill-amber">{needsDecision.length + openShortagesAll.length}</span>
            </div>
            {role?.canApproveBudget && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {cleanCcoPhone ? (
                  <a
                    href={`tel:${cleanCcoPhone}`}
                    className="btn btn-outline"
                    style={{ minHeight: 30, padding: '4px 10px', fontSize: 12, textDecoration: 'none' }}
                  >
                    <Phone size={13} /> {lang === 'ar' ? 'اتصال بمحمد النعماني' : 'Call Mohamed'}
                  </a>
                ) : (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }}
                    onClick={() => {
                      setPhoneDraft(ccoPhone)
                      setShowPhoneEdit((v) => !v)
                    }}
                  >
                    <Phone size={13} /> {lang === 'ar' ? 'اتصال بمحمد النعماني' : 'Call Mohamed'}
                  </button>
                )}
                <a
                  href={`https://wa.me/${cleanCcoPhone.replace(/^\+/, '')}?text=${encodeURIComponent(
                    `Hi Mohamed, let's discuss the ${needsDecision.length} item(s) pending my approval in L&C Purchasing.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline"
                  style={{ minHeight: 30, padding: '4px 10px', fontSize: 12, borderColor: '#16a34a', color: '#15803d', background: '#f0fdf4', textDecoration: 'none' }}
                >
                  <MessageCircle size={13} /> {lang === 'ar' ? 'واتساب محمد' : 'WhatsApp Mohamed'}
                </a>
                {cleanCcoPhone && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    title={lang === 'ar' ? 'تعديل رقم الهاتف' : 'Edit phone number'}
                    style={{ minHeight: 30, padding: '4px 8px', fontSize: 11.5 }}
                    onClick={() => {
                      setPhoneDraft(ccoPhone)
                      setShowPhoneEdit((v) => !v)
                    }}
                  >
                    ✎
                  </button>
                )}
              </div>
            )}
          </div>
          {showPhoneEdit && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', padding: '8px 10px', background: '#fff', borderRadius: 8, border: '1px solid #f5d89a' }}>
              <input
                type="tel"
                className="input"
                style={{ flex: '1 1 180px', minHeight: 34, fontSize: 13 }}
                placeholder={lang === 'ar' ? 'أدخل رقم محمد النعماني (مثال: 010...)' : "Enter Mohamed El-Nomany's phone (e.g. +2010...)"}
                value={phoneDraft}
                onChange={(e) => setPhoneDraft(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary"
                style={{ minHeight: 34, fontSize: 12.5 }}
                onClick={() => {
                  const val = phoneDraft.trim()
                  setCcoPhone(val)
                  try {
                    localStorage.setItem('lc_cco_phone', val)
                  } catch {}
                  setShowPhoneEdit(false)
                }}
              >
                {lang === 'ar' ? 'حفظ' : 'Save'}
              </button>
            </div>
          )}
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
                      onClick={() => onRejectNeed(line.prId, line.lineId, 'Rejected by Owner')}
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
                  {role?.canApproveBudget && (
                    <a
                      href={`https://wa.me/${cleanCcoPhone.replace(/^\+/, '')}?text=${encodeURIComponent(
                        `Hi Mohamed, regarding ${line.prId}: ${line.itemName} (${line.qty} ${line.unit}) — please clarify.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      title={lang === 'ar' ? 'مناقشة عبر واتساب مع محمد' : 'Discuss on WhatsApp with Mohamed'}
                      className="btn btn-outline"
                      style={{ minHeight: 34, padding: '5px 9px', fontSize: 12.5, borderColor: '#16a34a', color: '#15803d', textDecoration: 'none' }}
                    >
                      <MessageCircle size={14} />
                    </a>
                  )}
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
                  onClick={() => setSelectedIssue(iss)}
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
                EGP {Number(totalPeriodSpend || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                      EGP {Number(catTotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {sec.groups.map((g) => {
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
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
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
                              {canSeePrices && (
                                <strong style={{ fontSize: 13.5 }}>
                                  EGP {Number(g.totalCost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </strong>
                              )}
                            </div>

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
                                      <span style={{ fontWeight: 600 }}>EGP {Number(it.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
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

      {canSeePrices && role?.id === 'owner' && (
        <div
          style={{
            marginTop: 12,
            padding: '8px 12px',
            borderRadius: 10,
            background: '#f7faf7',
            border: '1px solid var(--border)',
            fontSize: 11.5,
            color: 'var(--text-muted)',
            lineHeight: 1.45,
          }}
        >
          {lang === 'ar'
            ? 'ℹ️ مصدر الأسعار: متزامنة مباشرة مع تكلفة الوحدة في مخزون بوستر (Cost/unit بدون ضريبة، أو آخر فاتورة توريد في بوستر إذا كانت تكلفة المخزون 0).'
            : 'ℹ️ Price source: synced directly from Poster POS Stock (Cost/unit ex-VAT, or latest Poster supply invoice when stock cost is 0).'}
        </div>
      )}
    </div>
  )
}
