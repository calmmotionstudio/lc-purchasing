import React, { useState, useEffect } from 'react'
import { CheckCircle2, AlertTriangle, Database, Camera, Utensils, Shirt, Wrench, Truck, Clock, MessageSquare, Copy, ExternalLink, Coffee, FileText, Send } from 'lucide-react'
import { BRANCHES } from '../data/seedData'
import { isCategoryAllowedForRole } from '../data/inventoryUtils'
import { translateCategory, translateStatus } from '../data/i18n'
import { translateProductNameAr, translateUnitAr } from '../data/inventoryUtils'

export default function ReceivingView({ state, branchFilter, role, lang, t, onConfirmReceipt, onResolveDiscrepancy, onResendClaimToSupplier, onSaveReceivingReport }) {
  const canSeePrices = role.canViewPrices
  const isPurchasing = role.id === 'purchasing' || role.id === 'receiving' || role.id === 'cost_control'
  const allBranchPOs = state.pos.filter(
    (p) => (branchFilter === 'all' || p.branchId === branchFilter) && isCategoryAllowedForRole(p.category, role)
  )
  const firstPendingPo = allBranchPOs.find((p) => p.receivedQty < p.orderedQty) || allBranchPOs[0]
  const [selectedPoId, setSelectedPoId] = useState(firstPendingPo?.id || '')
  const po = allBranchPOs.find((p) => p.id === selectedPoId) || firstPendingPo
  // Scope the arriving items queue strictly to the CURRENT order (same PR batch),
  // never mixing old already-received items from previous orders.
  const receivablePOs = po
    ? po.prId
      ? allBranchPOs.filter((p) => p.prId === po.prId)
      : [po]
    : []

  const allowedReceivingTabs =
    role.allowedCategories?.length
      ? [
          ...(role.allowedCategories.includes('Food') ? [['Food', <Utensils size={14} key="f" />]] : []),
          ...(role.allowedCategories.includes('Drinks') ? [['Drinks', <Coffee size={14} key="d" />]] : []),
        ]
      : role.id === 'bartender'
      ? [['Drinks', <Coffee size={14} key="d" />]]
      : role.id === 'chef' || role.id === 'butchery'
      ? [['Food', <Utensils size={14} key="f" />]]
      : role.id === 'manager'
      ? [
          ['Tableware', <Database size={14} key="t" />],
          ['Equipment', <Wrench size={14} key="e" />],
          ['Uniforms', <Shirt size={14} key="u" />],
        ]
      : [
          ['Food', <Utensils size={14} key="f" />],
          ['Drinks', <Coffee size={14} key="d" />],
          ['Tableware', <Database size={14} key="t" />],
          ['Uniforms', <Shirt size={14} key="u" />],
          ['Equipment', <Wrench size={14} key="e" />],
        ]

  const [categoryTab, setCategoryTab] = useState(po?.category || allowedReceivingTabs[0]?.[0] || 'Food')
  const [broughtInput, setBroughtInput] = useState(po ? String(Math.max(0, po.orderedQty - po.receivedQty)) : '0')
  const [acceptedInput, setAcceptedInput] = useState(po ? String(Math.max(0, po.orderedQty - po.receivedQty)) : '0')
  const [physicalChecked, setPhysicalChecked] = useState(false)
  const [showReceivingSummary, setShowReceivingSummary] = useState(false)
  const [sessionLogs, setSessionLogs] = useState({})

  useEffect(() => {
    if (!po) return
    const rem = String(Math.max(0, Number((po.orderedQty - po.receivedQty).toFixed(3))))
    setCategoryTab(po.category || allowedReceivingTabs[0]?.[0] || 'Food')
    setBroughtInput(rem)
    setAcceptedInput(rem)
    setCondition('Accepted')
    setChefNote('')
    setInvoicePhotoName('')
    setInvoicePhotoDataUrl('')
    setPhysicalChecked(false)
  }, [po?.id])
  const [problemReason, setProblemReason] = useState('Damaged packaging')
  const [tempC, setTempC] = useState('4')
  const [condition, setCondition] = useState('Accepted')
  const [expiryDate, setExpiryDate] = useState('2026-11-24')
  const [damagedCount, setDamagedCount] = useState('0')
  const [sizeVerified, setSizeVerified] = useState('Size M · Matches approved sample')
  const [serialNo, setSerialNo] = useState('EQ014-8821')
  const [deliveryNoteNo, setDeliveryNoteNo] = useState('DN-8841')
  const [chefNote, setChefNote] = useState('')
  const [invoicePhotoName, setInvoicePhotoName] = useState('')
  const [invoicePhotoDataUrl, setInvoicePhotoDataUrl] = useState('')
  const [missingAction, setMissingAction] = useState('Resend shortage / damaged claim + invoice to supplier')
  const [techAccepted, setTechAccepted] = useState(true)
  const [resolveModalIss, setResolveModalIss] = useState(null)
  const [resolveOutcome, setResolveOutcome] = useState('Supplier credit note')
  const [resolveDocRef, setResolveDocRef] = useState('')
  const [resolveNote, setResolveNote] = useState('')
  const [claimWhatsappIss, setClaimWhatsappIss] = useState(null)
  const [claimCopiedId, setClaimCopiedId] = useState(null)

  const branchName = (id) => {
    const b = BRANCHES.find((x) => x.id === id)
    return b ? (lang === 'ar' ? b.nameAr : b.name) : id
  }

  const formatClaimWhatsapp = (iss) => {
    const b = BRANCHES.find((x) => x.id === iss.branchId)
    const missingQty = Math.max(0, Number(((iss.expectedQty || 0) - (iss.actualQty || 0)).toFixed(3)))
    const arItem = translateProductNameAr(iss.itemName)
    const arUnit = translateUnitAr(iss.unit)
    const arReason = translateStatus(iss.condition || iss.type, 'ar')
    return [
      `*بلاغ نقص / مشكلة توريد (${iss.refDoc})*`,
      `الفرع: ${b ? (b.nameAr || b.name) : iss.branchId}`,
      `المورد: ${iss.supplier || 'المورد'}`,
      `رقم الفاتورة: ${iss.deliveryNoteNo || 'مرفق صورة الفاتورة'}`,
      `---`,
      `• الصنف: ${arItem}`,
      `• المطلوب: ${iss.expectedQty} ${arUnit} | المستلم: ${iss.actualQty} ${arUnit} | الناقص/المرفوض: ${missingQty} ${arUnit}`,
      `• الحالة / السبب: ${arReason}${iss.chefNote ? ` (${translateStatus(iss.chefNote, 'ar')})` : ''}`,
      iss.invoicePhotoName ? `• صورة الفاتورة المرفقة: ${iss.invoicePhotoName}` : `• يرجى مراجعة الفاتورة المرفقة ${iss.deliveryNoteNo || ''}`,
      `---`,
      `يرجى تعويض النواقص/التالف أو تأكيد إشعار دائن فوراً. — مكتب مراقبة التكاليف`,
    ].join('\n')
  }

  // MOHAMED NOMAN CLAIM & DELIVERY TRACKING VIEW
  if (isPurchasing) {
    const openIssues = state.discrepancies.filter(
      (d) => (branchFilter === 'all' || d.branchId === branchFilter) && d.status !== 'Closed'
    )
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">{lang === 'ar' ? 'متابعة الاستلام والمخالفات مع المورد' : 'Chef Delivery Claims & Supplier Follow-Up'}</h1>
            <p className="page-subtitle">
              Cost Control Office reviews shortages & bad-condition items reported by the Chef and resends them with the attached invoice to the Supplier via WhatsApp.
            </p>
          </div>
        </div>

        {/* Open Shortages / Bad Condition Claims from Chef */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-title">
            <span>Reported by Chef / Bar — Resend to Supplier with Invoice</span>
            <span className="pill pill-amber">{openIssues.length} open</span>
          </div>
          {openIssues.length === 0 ? (
            <div className="notice notice-green">
              <CheckCircle2 size={18} />
              <span>All reported shortages and delivery condition issues are resolved.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {openIssues.map((iss) => (
                <div
                  key={iss.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: '#fff9ee',
                    border: '1px solid var(--amber-border)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 14 }}>
                        {iss.id} · {iss.refDoc} · {branchName(iss.branchId)} · {iss.itemName}
                      </strong>
                      <span className={`pill ${iss.status === 'Resent to Supplier (WhatsApp)' ? 'pill-blue' : 'pill-red'}`}>
                        {iss.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                      {iss.expectedQty > 0
                        ? `Ordered: ${iss.expectedQty} ${iss.unit} → Chef accepted: ${iss.actualQty} ${iss.unit}`
                        : iss.nextAction}
                      {iss.condition ? ` · Condition: ${iss.condition}` : ''}
                      {iss.deliveryNoteNo ? ` · Invoice: ${iss.deliveryNoteNo}` : ''}
                      {canSeePrices && iss.unmatchedEgp > 0 ? ` · Unmatched: EGP ${iss.unmatchedEgp}` : ''}
                    </div>
                    {iss.chefNote && (
                      <div style={{ fontSize: 12.5, color: 'var(--text-main)', marginTop: 3 }}>
                        Chef note: "{iss.chefNote}"
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: 'var(--amber-text)', marginTop: 3 }}>
                      Action: {iss.nextAction} · Reported by: {iss.reportedBy || 'Chef'}
                    </div>
                    {iss.invoicePhotoDataUrl && (
                      <div style={{ marginTop: 8 }}>
                        <img
                          src={iss.invoicePhotoDataUrl}
                          alt={iss.invoicePhotoName || 'Invoice'}
                          style={{ maxHeight: 72, borderRadius: 8, border: '1px solid var(--border)' }}
                        />
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>📷 {iss.invoicePhotoName}</div>
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-primary"
                      style={{ minHeight: 34, fontSize: 12 }}
                      onClick={() => setClaimWhatsappIss(iss)}
                    >
                      <MessageSquare size={14} /> Resend + Invoice via WhatsApp
                    </button>
                    <button
                      className="btn btn-outline"
                      style={{ minHeight: 34, fontSize: 12 }}
                      onClick={() => {
                        setResolveModalIss(iss)
                        setResolveOutcome('Supplier credit note')
                        setResolveDocRef(iss.deliveryNoteNo || '')
                        setResolveNote('')
                      }}
                    >
                      <CheckCircle2 size={14} /> Resolve Issue
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* All POs Delivery & Receiver Confirmation Log */}
        <div className="card">
          <div className="card-title">
            <span>All Sent POs & Branch Receiver Confirmations</span>
            <span className="pill pill-gray">{receivablePOs.length} POs</span>
          </div>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>PO #</th>
                  <th>{t.restaurant}</th>
                  <th>Supplier</th>
                  <th>Item</th>
                  <th>Ordered / Accepted</th>
                  <th>Receiver Evidence</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {receivablePOs.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.id}</strong></td>
                    <td>{branchName(p.branchId)}</td>
                    <td>{p.supplier}</td>
                    <td>{p.emoji} <strong>{p.itemName}</strong></td>
                    <td>
                      <strong>{p.receivedQty}</strong> / {p.orderedQty} {p.unit}
                    </td>
                    <td style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {p.lastReceiptNote
                        ? p.lastReceiptNote
                        : p.receivedQty > 0
                        ? 'Confirmed by branch receiver'
                        : 'Awaiting branch physical arrival'}
                    </td>
                    <td>
                      <span
                        className={`pill ${
                          p.status === 'Received'
                            ? 'pill-green'
                            : p.status === 'Part received'
                            ? 'pill-amber'
                            : 'pill-blue'
                        }`}
                      >
                        {p.status === 'Confirmed' || p.status === 'Sent' || p.status === 'Sent to Supplier' ? (
                          <><Clock size={12} /> {p.status}</>
                        ) : (
                          p.status
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {resolveModalIss && (
          <div className="modal-backdrop" onClick={() => setResolveModalIss(null)}>
            <div className="modal-box" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ marginTop: 0 }}>Resolve Issue — {resolveModalIss.id} ({resolveModalIss.refDoc})</h2>
              <p className="page-subtitle" style={{ marginBottom: 12 }}>
                ISS01–ISS02: Closing a discrepancy requires a documented outcome and supporting reference. "Done" alone is not allowed.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>Resolution Outcome *</label>
                  <select className="input" style={{ width: '100%' }} value={resolveOutcome} onChange={(e) => setResolveOutcome(e.target.value)}>
                    <option value="Supplier credit note">Supplier credit note (deduct unmatched EGP)</option>
                    <option value="Later delivery scheduled">Later delivery scheduled (keep balance open)</option>
                    <option value="Return / Replacement">Return / Replacement arranged</option>
                    <option value="Approved cancellation">Approved cancellation of remainder</option>
                    <option value="Verified count correction">Verified count correction</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Supporting Document / Reference # *
                  </label>
                  <input
                    className="input"
                    style={{ width: '100%' }}
                    placeholder="e.g. Credit Note #CN-412, New ETA 22 Nov 10:00, or WhatsApp ref"
                    value={resolveDocRef}
                    onChange={(e) => setResolveDocRef(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>Resolution Note *</label>
                  <textarea
                    className="textarea"
                    placeholder="Explain how the shortage/discrepancy was settled with the supplier..."
                    value={resolveNote}
                    onChange={(e) => setResolveNote(e.target.value)}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
                <button className="btn btn-outline" onClick={() => setResolveModalIss(null)}>Cancel</button>
                <button
                  className="btn btn-primary"
                  disabled={!resolveDocRef.trim() || !resolveNote.trim()}
                  onClick={() => {
                    onResolveDiscrepancy(resolveModalIss.id, {
                      outcome: resolveOutcome,
                      docRef: resolveDocRef.trim(),
                      note: resolveNote.trim(),
                    })
                    setResolveModalIss(null)
                  }}
                >
                  <CheckCircle2 size={15} /> Save Resolution
                </button>
              </div>
            </div>
          </div>
        )}
        {claimWhatsappIss && (
          <div className="modal-backdrop" onClick={() => setClaimWhatsappIss(null)}>
            <div className="modal-box" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ marginTop: 0 }}>Resend Claim + Invoice via WhatsApp — {claimWhatsappIss.refDoc}</h2>
              <p className="page-subtitle" style={{ marginBottom: 12 }}>
                Cost Control Office resends the Chef's shortage / damaged-condition claim together with the invoice to{' '}
                <strong>{claimWhatsappIss.supplier || 'Supplier'}</strong>.
              </p>
              {claimWhatsappIss.invoicePhotoDataUrl && (
                <div style={{ marginBottom: 12, padding: 10, borderRadius: 10, background: '#f7f9f7', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                    📷 Attached Invoice Photo: {claimWhatsappIss.invoicePhotoName}
                  </div>
                  <img
                    src={claimWhatsappIss.invoicePhotoDataUrl}
                    alt={claimWhatsappIss.invoicePhotoName || 'Invoice'}
                    style={{ maxHeight: 160, borderRadius: 8, border: '1px solid var(--border)' }}
                  />
                </div>
              )}
              <textarea
                className="textarea"
                style={{ minHeight: 175, fontFamily: 'monospace', fontSize: 12.5 }}
                readOnly
                value={formatClaimWhatsapp(claimWhatsappIss)}
              />
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14, flexWrap: 'wrap' }}>
                <button
                  className="btn btn-outline"
                  onClick={() => {
                    navigator.clipboard?.writeText(formatClaimWhatsapp(claimWhatsappIss))
                    setClaimCopiedId(claimWhatsappIss.id)
                  }}
                >
                  <Copy size={15} /> {claimCopiedId === claimWhatsappIss.id ? 'Copied!' : 'Copy Message'}
                </button>
                <a
                  className="btn btn-outline"
                  href={`https://wa.me/?text=${encodeURIComponent(formatClaimWhatsapp(claimWhatsappIss))}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink size={15} /> Open in WhatsApp
                </a>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    if (onResendClaimToSupplier) onResendClaimToSupplier(claimWhatsappIss.id)
                    setClaimWhatsappIss(null)
                  }}
                >
                  <CheckCircle2 size={15} /> Mark Resent to Supplier
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // CHEF / BARTENDER / MANAGER PHYSICAL VERIFICATION VIEW
  if (!po) {
    const scopeText =
      role.allowedCategories?.length
        ? lang === 'ar'
          ? 'الأكل والمشروبات'
          : 'Food & Bar Drinks'
        : role.id === 'bartender'
        ? lang === 'ar'
          ? 'البار والمشروبات'
          : 'Bar & Drinks'
        : role.id === 'chef'
        ? lang === 'ar'
          ? 'الأكل والمطبخ'
          : 'Food'
        : role.id === 'manager'
        ? lang === 'ar'
          ? 'الأواني والمعدات والمستلزمات'
          : 'Tableware, Equipment & Non-Food'
        : lang === 'ar'
        ? 'جميع الأقسام'
        : 'All Categories'
    return (
      <div className="card">
        <div className="card-title">
          <span>
            <Truck size={18} style={{ verticalAlign: 'middle', marginInlineEnd: 8 }} />
            {lang === 'ar' ? `مراجعة الطلبيات الواردة (${scopeText})` : `Check Arriving Orders (${scopeText})`}
          </span>
        </div>
        <div className="notice notice-blue">
          <CheckCircle2 size={18} />
          <span>
            {lang === 'ar'
              ? `لا توجد طلبات واردة حالياً لقسم (${scopeText}). الطلبات التي يرسلها مكتب مراقبة التكاليف عبر واتساب ستظهر هنا.`
              : `No arriving ${scopeText} deliveries right now. Once Cost Control Office approves & sends an order via WhatsApp, it will appear here for physical check.`}
          </span>
        </div>
      </div>
    )
  }

  const remainingBefore = Number((po.orderedQty - po.receivedQty).toFixed(3))
  const acceptedNum = Math.min(remainingBefore, Math.max(0, Number(acceptedInput || 0)))
  const stillDue = Number((remainingBefore - acceptedNum).toFixed(3))
  const acceptedValue = acceptedNum * po.approvedPrice
  const unmatchedEgp = Math.max(0, Number((po.invoiceAmount - (po.receivedQty + acceptedNum) * po.approvedPrice).toFixed(2)))
  const hasConditionIssue = condition !== 'Accepted' && condition !== 'Chilled OK'
  const hasIssue = stillDue > 0 || hasConditionIssue || Number(damagedCount || 0) > 0

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Truck size={22} style={{ verticalAlign: 'middle', marginInlineEnd: 8 }} />
            {lang === 'ar' ? `فحص الطلب الواصل · ${po.id}` : `Check Arriving Order · ${po.id}`}
          </h1>
          <p className="page-subtitle">
            {lang === 'ar' ? (
              <>
                أُرسل بواسطة مكتب مراقبة التكاليف عبر واتساب · المورد: <strong>{po.supplier}</strong> · المطعم: <strong>{branchName(po.branchId)}</strong> · المتوقع: <strong>{po.expectedDate}</strong>
              </>
            ) : (
              <>
                Sent by Cost Control Office via WhatsApp · Supplier: <strong>{po.supplier}</strong> · Restaurant: <strong>{branchName(po.branchId)}</strong> · Expected: <strong>{po.expectedDate}</strong>
              </>
            )}
          </p>
        </div>

        <div className="select-pill">
          <span>{lang === 'ar' ? 'أمر الشراء:' : 'Expected PO:'}</span>
          <select
            value={po.id}
            onChange={(e) => {
              const next = state.pos.find((x) => x.id === e.target.value)
              setSelectedPoId(e.target.value)
              if (next) {
                setCategoryTab(next.category || 'Food')
                const rem = Math.max(0, next.orderedQty - next.receivedQty)
                setAcceptedInput(String(rem))
              }
            }}
          >
            {receivablePOs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} · {lang === 'ar' ? p.itemNameAr || p.itemName : p.itemName} ({translateStatus(p.status, lang)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Step-by-step Arriving Items Queue (shows ALL ordered items) */}
      <div className="card" style={{ marginBottom: 14, padding: '12px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ fontSize: 13.5, color: 'var(--sidebar-bg)' }}>
            {lang === 'ar'
              ? `قائمة الأصناف الواصلة (${receivablePOs.filter((p) => p.receivedQty >= p.orderedQty).length} / ${receivablePOs.length} تم تأكيدها)`
              : `Arriving Items Queue (${receivablePOs.filter((p) => p.receivedQty >= p.orderedQty).length} / ${receivablePOs.length} confirmed)`}
          </strong>
          {receivablePOs.every((p) => p.receivedQty >= p.orderedQty) && (
            <span className="pill pill-green">
              ✓ {lang === 'ar' ? 'تم فحص جميع الأصناف الواصلة' : 'All arriving items checked'}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {receivablePOs.map((p, idx) => {
            const linkedIss = state.discrepancies.find((d) => d.refDoc === p.id && d.status !== 'Closed')
            const isZeroArrived = p.status === 'Not received' || (p.receivedQty === 0 && Boolean(linkedIss))
            const isPartialOrIssue = !isZeroArrived && (Boolean(linkedIss) || (p.receivedQty > 0 && p.receivedQty < p.orderedQty))
            const isFullOk = !isZeroArrived && !isPartialOrIssue && p.receivedQty >= p.orderedQty
            const isSelected = p.id === po.id

            const icon = isZeroArrived ? '❌' : isPartialOrIssue ? '⚠️' : isFullOk ? '✅' : `${idx + 1}.`
            const bg = isZeroArrived ? '#fef2f2' : isPartialOrIssue ? '#fffbeb' : isFullOk ? '#eef8f1' : '#ffffff'
            const border = isZeroArrived
              ? '1.5px solid #ef4444'
              : isPartialOrIssue
              ? '1.5px solid #f59e0b'
              : isFullOk
              ? '1.5px solid #22c55e'
              : '1.5px solid #d4dfd7'

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPoId(p.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 12px',
                  borderRadius: 10,
                  border,
                  boxShadow: isSelected ? '0 0 0 2px var(--primary)' : 'none',
                  background: bg,
                  color: 'var(--text-main)',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <span>{icon}</span>
                <span>{p.emoji} {p.itemName}</span>
                <span style={{ opacity: 0.75 }}>({p.receivedQty}/{p.orderedQty} {p.unit})</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Category Check Templates (filtered by role responsibility) */}
      <div className="tabs-row" style={{ marginBottom: 16 }}>
        <div className="seg-group">
          {allowedReceivingTabs.map(([cat, icon]) => (
            <button
              key={cat}
              className={`seg-btn ${categoryTab === cat ? 'active' : ''}`}
              onClick={() => {
                setCategoryTab(cat)
                const matchingPo =
                  receivablePOs.find((p) => p.category === cat && p.orderedQty > p.receivedQty) ||
                  receivablePOs.find((p) => p.category === cat)
                if (matchingPo) {
                  setSelectedPoId(matchingPo.id)
                  const rem = Math.max(0, matchingPo.orderedQty - matchingPo.receivedQty)
                  setAcceptedInput(String(rem))
                }
              }}
            >
              {icon} <span style={{ marginInlineStart: 5 }}>{translateCategory(cat, lang)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid-2">
        {/* Left: Physical Acceptance & Category Checklist */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
            <div className="item-cell">
              <div className="item-thumb" style={{ width: 52, height: 52, fontSize: 28 }}>{po.emoji}</div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 17 }}>{po.itemName}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{po.spec}</div>
              </div>
            </div>
            {remainingBefore > 0 && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ background: 'var(--green-bg)', color: 'var(--green-text)', borderColor: '#bfe3cd' }}
                onClick={() => {
                  setBroughtInput(String(remainingBefore))
                  setAcceptedInput(String(remainingBefore))
                }}
              >
                <CheckCircle2 size={15} /> {lang === 'ar' ? `كله وصل تمام (${remainingBefore} ${po.unit})` : `All ${remainingBefore} ${po.unit} arrived OK`}
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 16 }}>
            <div className="card" style={{ background: 'var(--bg-subtle)', padding: 12 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.ordered}:</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{remainingBefore} {po.unit}</div>
            </div>
            <div className="card" style={{ padding: 12 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>{t.brought}:</div>
              <input
                type="number"
                step="any"
                min="0"
                max={remainingBefore}
                className="input"
                style={{ width: '100%', fontWeight: 700, fontSize: 18 }}
                value={broughtInput}
                onChange={(e) => {
                  const val = e.target.value
                  setBroughtInput(val)
                  if (val !== '' && !Number.isNaN(Number(val)) && Number(val) < Number(acceptedInput || 0)) {
                    setAcceptedInput(val)
                  }
                }}
              />
            </div>
            <div className="card" style={{ padding: 12, borderColor: 'var(--primary)' }}>
              <div style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600, marginBottom: 4 }}>{t.accepted} *</div>
              <input
                type="number"
                step="any"
                min="0"
                max={remainingBefore}
                className="input"
                style={{ width: '100%', fontWeight: 700, fontSize: 18 }}
                value={acceptedInput}
                onChange={(e) => setAcceptedInput(e.target.value)}
              />
            </div>
          </div>

          {stillDue > 0 && (
            <div className="card" style={{ background: '#fff9ee', borderColor: 'var(--amber-border)', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--amber-text)', marginBottom: 10 }}>
                <AlertTriangle size={18} /> {t.thereIsProblem}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10, marginBottom: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>{t.rejectedMissing}:</label>
                  <div className="input" style={{ display: 'flex', alignItems: 'center', fontWeight: 700, background: '#fdecc8', borderColor: 'var(--amber-border)' }}>
                    {stillDue} {po.unit}
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>{t.reason}:</label>
                  <select className="input" style={{ width: '100%' }} value={problemReason} onChange={(e) => {
                    const val = e.target.value
                    setProblemReason(val)
                    if (val === 'Not delivered at all') {
                      setBroughtInput('0')
                      setAcceptedInput('0')
                    }
                  }}>
                    <option value="Not delivered at all">{lang === 'ar' ? 'لم يصل نهائياً (غير متوفر)' : 'Not delivered at all (Out of stock)'}</option>
                    <option value="Damaged packaging">{lang === 'ar' ? 'التغليف مقطوع / بايظ' : 'Damaged packaging'}</option>
                    <option value="Short delivery">{lang === 'ar' ? 'ناقص من المورد' : 'Short delivery'}</option>
                    <option value="Wrong item / size">{lang === 'ar' ? 'صنف أو مقاس غلط' : 'Wrong item / size'}</option>
                    <option value="Bad quality / expired">{lang === 'ar' ? 'جودة وحشة / منتهي الصلاحية' : 'Bad quality / expired'}</option>
                  </select>
                </div>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--amber-text)' }}>
                ℹ {lang === 'ar' ? `بخصوص الـ ${stillDue} ${po.unit} المشتريات هتتصرف فيها` : `Purchasing will handle the missing ${stillDue} ${po.unit}`}
              </div>
            </div>
          )}

          {/* Category-Specific Checklist (RCV02) */}
          <div className="notice notice-green" style={{ marginBottom: 12, fontWeight: 600 }}>
            {lang === 'ar'
              ? `${translateCategory(categoryTab, lang)}: فحص الجودة والمواصفات الفعلية`
              : `${categoryTab}: Actual quality & specification checks (RCV02)`}
          </div>

          {categoryTab === 'Food' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                  {lang === 'ar' ? 'درجة الحرارة °C *' : 'Measured temp °C *'}
                </label>
                <input className="input" style={{ width: '100%' }} value={tempC} onChange={(e) => setTempC(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                  {lang === 'ar' ? 'الحالة *' : 'Condition *'}
                </label>
                <select className="input" style={{ width: '100%' }} value={condition} onChange={(e) => {
                  const val = e.target.value
                  setCondition(val)
                  if (val === 'Not delivered at all') {
                    setBroughtInput('0')
                    setAcceptedInput('0')
                    setProblemReason('Not delivered at all')
                  }
                }}>
                  <option value="Accepted">{lang === 'ar' ? 'مقبول (حالة سليمة)' : 'Accepted (Good condition)'}</option>
                  <option value="Chilled OK">{lang === 'ar' ? 'مبرد سليم' : 'Chilled OK'}</option>
                  <option value="Not delivered at all">{lang === 'ar' ? 'لم يصل نهائياً (غير متوفر)' : 'Not delivered at all (Out of stock)'}</option>
                  <option value="Damaged / Bad condition">{lang === 'ar' ? 'تالف / حالة سيئة' : 'Damaged / Bad condition'}</option>
                  <option value="Spoiled / Expired">{lang === 'ar' ? 'فاسد / منتهي الصلاحية' : 'Spoiled / Expired'}</option>
                  <option value="Wrong temperature">{lang === 'ar' ? 'درجة حرارة خاطئة' : 'Wrong temperature'}</option>
                  <option value="Wrong item / spec">{lang === 'ar' ? 'صنف أو مواصفات خاطئة' : 'Wrong item / spec'}</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                  {lang === 'ar' ? 'تاريخ الصلاحية *' : 'Expiry checked *'}
                </label>
                <input type="date" className="input" style={{ width: '100%' }} value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
              </div>
            </div>
          )}

          {categoryTab === 'Equipment' && (
            <div className="notice notice-amber" style={{ marginBottom: 14 }}>
              <Wrench size={18} />
              <div style={{ flex: 1 }}>
                <strong>EQP03 Technical Acceptance Gate:</strong> Delivery does NOT equal acceptance (e.g. undersized fryer case).
                <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Model / Serial #</label>
                    <input className="input" style={{ width: '100%' }} value={serialNo} onChange={(e) => setSerialNo(e.target.value)} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', paddingTop: 18 }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 12.5 }}>
                      <input type="checkbox" checked={techAccepted} onChange={(e) => setTechAccepted(e.target.checked)} />
                      Capacity & site fit verified
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {categoryTab === 'Tableware' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Model & Dimensions</label>
                <input className="input" style={{ width: '100%' }} readOnly value="TW-027 · 27 cm Porcelain" />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Damaged / Broken count</label>
                <input type="number" min="0" className="input" style={{ width: '100%' }} value={damagedCount} onChange={(e) => setDamagedCount(e.target.value)} />
              </div>
            </div>
          )}

          {categoryTab === 'Uniforms' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Size & Approved Sample *</label>
                <input className="input" style={{ width: '100%' }} value={sizeVerified} onChange={(e) => setSizeVerified(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Store Custody (UNI02)</label>
                <input className="input" style={{ width: '100%' }} readOnly value="Receive to Uniform Store (before staff issue)" />
              </div>
            </div>
          )}

          {categoryTab !== 'Food' && stillDue === 0 && (
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                {lang === 'ar' ? 'حالة الاستلام *' : 'Delivery Condition *'}
              </label>
              <select className="input" style={{ width: '100%' }} value={condition} onChange={(e) => {
                const val = e.target.value
                setCondition(val)
                if (val === 'Not delivered at all') {
                  setBroughtInput('0')
                  setAcceptedInput('0')
                  setProblemReason('Not delivered at all')
                }
              }}>
                <option value="Accepted">{lang === 'ar' ? 'مقبول (حالة سليمة)' : 'Accepted (Good condition)'}</option>
                <option value="Not delivered at all">{lang === 'ar' ? 'لم يصل نهائياً (غير متوفر)' : 'Not delivered at all (Out of stock)'}</option>
                <option value="Damaged / Bad condition">{lang === 'ar' ? 'تالف / مكسور' : 'Damaged / Bad condition'}</option>
                <option value="Spoiled / Expired">{lang === 'ar' ? 'فاسد / منتهي الصلاحية' : 'Spoiled / Expired'}</option>
                <option value="Wrong item / spec">{lang === 'ar' ? 'صنف أو مواصفات خاطئة' : 'Wrong item / spec'}</option>
              </select>
            </div>
          )}

          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
              {lang === 'ar'
                ? role?.id === 'bartender'
                  ? 'ملاحظات البارتندر'
                  : role?.id === 'manager'
                  ? 'ملاحظات مدير المطعم'
                  : role?.id === 'butchery'
                  ? 'ملاحظات الجزارة'
                  : role?.id === 'chef'
                  ? 'ملاحظات الشيف'
                  : 'ملاحظات المستلم'
                : role?.id === 'bartender'
                ? 'Bartender Notes'
                : role?.id === 'manager'
                ? 'Restaurant Manager Notes'
                : role?.id === 'butchery'
                ? 'Butchery Notes'
                : role?.id === 'chef'
                ? 'Chef Notes'
                : 'Receiver Notes'}
            </label>
            <input
              className="input"
              style={{ width: '100%' }}
              placeholder={
                lang === 'ar'
                  ? 'اكتب أي ملاحظات هنا...'
                  : 'Add any notes here...'
              }
              value={chefNote}
              onChange={(e) => setChefNote(e.target.value)}
            />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label
              className="btn btn-outline"
              style={{ width: '100%', cursor: 'pointer', justifyContent: 'center' }}
            >
              <Camera size={16} />{' '}
              {invoicePhotoName
                ? `📷 ${invoicePhotoName}`
                : hasIssue
                ? lang === 'ar'
                  ? 'إرفاق صورة التلف / النقص'
                  : 'Attach Broken / Shortage Photo'
                : lang === 'ar'
                ? 'إرفاق صورة البضاعة المستلمة (اختياري)'
                : 'Attach Photo of Received Goods (optional)'}
              <input
                type="file"
                accept="image/*,.pdf"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  setInvoicePhotoName(file.name)
                  if (file.type.startsWith('image/')) {
                    const reader = new FileReader()
                    reader.onload = () => setInvoicePhotoDataUrl(String(reader.result || ''))
                    reader.readAsDataURL(file)
                  } else {
                    setInvoicePhotoDataUrl('')
                  }
                }}
              />
            </label>
            {invoicePhotoDataUrl && (
              <div style={{ marginTop: 10 }}>
                <img
                  src={invoicePhotoDataUrl}
                  alt={invoicePhotoName}
                  style={{ maxHeight: 110, borderRadius: 8, border: '1px solid var(--border)' }}
                />
              </div>
            )}
          </div>

          {!hasIssue && (
            <>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    {lang === 'ar' ? 'رقم فاتورة المورد / إذن الاستلام *' : 'Supplier Invoice / Delivery Note # *'}
                  </label>
                  <input className="input" style={{ width: '100%' }} value={deliveryNoteNo} onChange={(e) => setDeliveryNoteNo(e.target.value)} />
                </div>
                <div style={{ flex: 1, minWidth: 180 }}>
                  <label
                    className="btn btn-outline"
                    style={{ width: '100%', cursor: 'pointer', justifyContent: 'center' }}
                  >
                    <Camera size={16} />{' '}
                    {invoicePhotoName
                      ? `📷 ${invoicePhotoName}`
                      : lang === 'ar'
                      ? 'إرفاق صورة الفاتورة / الإذن'
                      : 'Attach Invoice / Note Photo'}
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        setInvoicePhotoName(file.name)
                        if (file.type.startsWith('image/')) {
                          const reader = new FileReader()
                          reader.onload = () => setInvoicePhotoDataUrl(String(reader.result || ''))
                          reader.readAsDataURL(file)
                        } else {
                          setInvoicePhotoDataUrl('')
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
              {invoicePhotoDataUrl && (
                <div style={{ marginTop: 10 }}>
                  <img
                    src={invoicePhotoDataUrl}
                    alt={invoicePhotoName}
                    style={{ maxHeight: 110, borderRadius: 8, border: '1px solid var(--border)' }}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Right: Invoice Match & Claim Routing to Cost Control Office */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <div className="card-title">
              {lang === 'ar' ? 'حالة الفاتورة والمطابقة' : 'Invoice & Match Status (INV01)'}
            </div>
            {canSeePrices ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}>
                  <span style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'مبلغ الفاتورة' : 'Invoice amount'}</span>
                  <strong>EGP {po.invoiceAmount.toLocaleString()}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}>
                  <span style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'المقبول في هذا الاستلام' : 'Accepted this receipt'}</span>
                  <strong>EGP {acceptedValue.toLocaleString()}</strong>
                </div>
                {unmatchedEgp > 0 && (
                  <div className="notice notice-amber" style={{ justifyContent: 'space-between', fontWeight: 700, marginBottom: 8 }}>
                    <span>{lang === 'ar' ? 'غير مطابق' : 'Unmatched'}</span>
                    <span>EGP {unmatchedEgp.toLocaleString()} · {lang === 'ar' ? 'بانتظار المراجعة' : 'Pending review'}</span>
                  </div>
                )}
              </>
            ) : (
              <div className="notice notice-gray">
                <span>
                  {lang === 'ar'
                    ? 'الإجماليات المالية مخفية للمطبخ والبار. أي نقص أو تلف يُرسل مباشرة لمكتب مراقبة التكاليف مع الفاتورة.'
                    : 'Monetary totals hidden for Kitchen / Bar (ACC02). Any shortage or bad condition goes straight to Cost Control Office with the invoice.'}
                </span>
              </div>
            )}
          </div>

          {hasIssue && (
            <div className="card" style={{ background: '#fff5f5', borderColor: '#fecdd3' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: '#be123c', marginBottom: 8 }}>
                <AlertTriangle size={18} />
                {stillDue > 0
                  ? lang === 'ar'
                    ? `نقص: ${stillDue} ${po.unit}`
                    : `Shortage: ${stillDue} ${po.unit} (${condition})`
                  : lang === 'ar'
                  ? `بلاغ حالة سيئة: ${translateStatus(condition, lang)}`
                  : `Bad Condition Reported: ${condition}`}
              </div>
              <div style={{ fontSize: 13, marginBottom: 10 }}>
                <div>{lang === 'ar' ? 'يُرسل إلى:' : 'Sent to:'} <strong>{lang === 'ar' ? 'مكتب مراقبة التكاليف' : 'Cost Control Office'}</strong></div>
                <div>
                  {lang === 'ar' ? 'الخطوة التالية:' : 'Next step:'}{' '}
                  <strong>
                    {lang === 'ar'
                      ? `إعادة إرسال الشكوى والفاتورة للمورد (${po.supplier})`
                      : `Resend claim + Invoice ${deliveryNoteNo} to Supplier (${po.supplier})`}
                  </strong>
                </div>
              </div>
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                {lang === 'ar' ? 'الإجراء المطلوب من مكتب مراقبة التكاليف *' : 'Requested action for Cost Control Office *'}
              </label>
              <select className="input" style={{ width: '100%' }} value={missingAction} onChange={(e) => setMissingAction(e.target.value)}>
                <option value="Resend shortage / damaged claim + invoice to supplier">
                  {lang === 'ar' ? 'إرسال شكوى النقص/التلف + الفاتورة للمورد' : 'Resend shortage / damaged claim + invoice to supplier'}
                </option>
                <option value="Request supplier credit note">
                  {lang === 'ar' ? 'طلب إشعار دائن من المورد' : 'Request supplier credit note'}
                </option>
                <option value="Demand immediate replacement from supplier">
                  {lang === 'ar' ? 'طلب استبدال فوري من المورد' : 'Demand immediate replacement from supplier'}
                </option>
              </select>
            </div>
          )}

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              <Database size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
              {lang === 'ar' ? 'الترحيل لبوستر:' : 'Poster posting:'} <strong>{translateStatus(po.postingStatus, lang)}</strong>
            </div>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 10,
                border: `1.5px solid ${physicalChecked ? '#14532d' : 'var(--border)'}`,
                background: physicalChecked ? '#f0fdf4' : 'var(--bg-subtle)',
                cursor: 'pointer',
                fontSize: 13.5,
                fontWeight: 700,
                color: physicalChecked ? '#14532d' : 'var(--text-main)',
              }}
            >
              <input
                type="checkbox"
                checked={physicalChecked}
                onChange={(e) => setPhysicalChecked(e.target.checked)}
                style={{ width: 17, height: 17, accentColor: '#14532d', cursor: 'pointer' }}
              />
              <span>
                {condition === 'Not delivered at all' || problemReason === 'Not delivered at all'
                  ? lang === 'ar'
                    ? 'أؤكد ذلك (I confirm it)'
                    : 'I confirm it'
                  : lang === 'ar'
                  ? 'استلمته فعلياً بنفسي (I received it physically)'
                  : 'I received it physically'}
              </span>
            </label>
            <button
              className={`btn ${hasIssue ? 'btn-danger-outline' : 'btn-primary'} btn-lg`}
              disabled={!physicalChecked}
              onClick={() => {
                onConfirmReceipt(po.id, {
                  acceptedQty: acceptedNum,
                  stillDue,
                  unmatchedEgp,
                  deliveryNoteNo,
                  missingAction,
                  hasConditionIssue,
                  condition,
                  problemReason,
                  chefNote,
                  invoicePhotoName,
                  invoicePhotoDataUrl,
                  physicalChecked: true,
                  techAccepted: categoryTab === 'Equipment' ? techAccepted : true,
                  receiptSummary: `DN ${deliveryNoteNo} · ${condition} (${tempC}°C) · Accepted ${acceptedNum} ${po.unit} · Physically checked on stock`,
                })
                setSessionLogs((prev) => ({
                  ...prev,
                  [po.id]: {
                    poId: po.id,
                    itemName: po.itemName,
                    emoji: po.emoji || '📦',
                    unit: po.unit,
                    orderedQty: po.orderedQty,
                    acceptedQty: Number((po.receivedQty + acceptedNum).toFixed(3)),
                    returnedQty: Math.max(0, Number((po.orderedQty - (po.receivedQty + acceptedNum)).toFixed(3))),
                    condition,
                    note: chefNote || '',
                    hasIssue,
                    deliveryNoteNo,
                  },
                }))
                setPhysicalChecked(false)
                const nextPending = receivablePOs.find(
                  (p) => p.id !== po.id && p.receivedQty < p.orderedQty
                )
                if (nextPending) {
                  setSelectedPoId(nextPending.id)
                } else {
                  setShowReceivingSummary(true)
                }
              }}
            >
              <CheckCircle2 size={18} />{' '}
              {remainingBefore <= 0
                ? lang === 'ar'
                  ? `تحديث الاستلام (${acceptedNum} ${po.unit})`
                  : `Update Receipt (${acceptedNum} ${po.unit})`
                : hasIssue
                ? lang === 'ar'
                  ? `إرسال شكوى + فاتورة لمكتب مراقبة التكاليف (${acceptedNum}/${remainingBefore} ${po.unit})`
                  : `Send Claim + Invoice to Cost Control Office (${acceptedNum}/${remainingBefore} ${po.unit} OK)`
                : lang === 'ar'
                ? `تأكيد واستلام الكل ${acceptedNum} ${po.unit}`
                : `Confirm & Accept All ${acceptedNum} ${po.unit}`}
            </button>
            {receivablePOs.some((p) => p.receivedQty > 0 || p.hasConditionIssue) && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowReceivingSummary(true)}
              >
                <FileText size={16} /> {lang === 'ar' ? 'عرض تقرير الاستلام' : 'View Receiving Summary Report'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Saved Receiving Reports Archive */}
      {(state.receivingReports || []).filter((r) => branchFilter === 'all' || r.branchId === branchFilter).length > 0 && (
        <div className="card" style={{ marginTop: 18 }}>
          <div className="card-title">
            {lang === 'ar' ? '📁 أرشيف تقارير الاستلام المحفوظة' : '📁 Saved Receiving Reports Archive'}
          </div>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>Report ID</th>
                  <th>Date &amp; Time</th>
                  <th>Receiver</th>
                  <th>DN / Invoice</th>
                  <th>Items</th>
                  <th>Accepted</th>
                  <th>Returned / Shortage</th>
                  <th>Manager Status</th>
                </tr>
              </thead>
              <tbody>
                {(state.receivingReports || [])
                  .filter((r) => branchFilter === 'all' || r.branchId === branchFilter)
                  .map((rep) => (
                    <tr key={rep.id}>
                      <td><strong>{rep.id}</strong></td>
                      <td style={{ fontSize: 12.5 }}>{rep.createdAt}</td>
                      <td>{rep.receiver}</td>
                      <td>{rep.deliveryNoteNo}</td>
                      <td>{rep.totalItems}</td>
                      <td><span className="pill pill-green">{rep.totalAccepted}</span></td>
                      <td>
                        <span className={`pill ${rep.totalReturned > 0 ? 'pill-amber' : 'pill-gray'}`}>
                          {rep.totalReturned}
                        </span>
                      </td>
                      <td>
                        <span className={`pill ${rep.sentToManager ? 'pill-green' : 'pill-gray'}`}>
                          {rep.sentToManager ? 'Sent to Manager' : 'Saved'}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Receiving Completion Summary Modal */}
      {showReceivingSummary && (() => {
        const summaryItems = receivablePOs.map((p) => {
          const logged = sessionLogs[p.id]
          if (logged) return logged
          const returnedQty = Math.max(0, Number((p.orderedQty - p.receivedQty).toFixed(3)))
          const itemIssue = Boolean(p.hasConditionIssue) || returnedQty > 0
          return {
            poId: p.id,
            itemName: p.itemName,
            emoji: p.emoji || '📦',
            unit: p.unit,
            orderedQty: p.orderedQty,
            acceptedQty: p.receivedQty,
            returnedQty,
            condition: p.hasConditionIssue ? 'Damaged / Issue' : returnedQty > 0 ? 'Shortage' : 'Accepted',
            note: p.receiptSummary || '',
            hasIssue: itemIssue,
            deliveryNoteNo,
          }
        })
        const activeBranchId = branchFilter === 'all' ? (po?.branchId || 'boho') : branchFilter
        const branchTitle = BRANCHES.find((b) => b.id === activeBranchId)?.name || activeBranchId
        const acceptedAllCount = summaryItems.filter((i) => !i.hasIssue && i.acceptedQty >= i.orderedQty).length
        const issueCount = summaryItems.filter((i) => i.hasIssue || i.returnedQty > 0).length

        return (
          <div className="modal-backdrop" onClick={() => setShowReceivingSummary(false)}>
            <div
              className="modal-box"
              style={{ maxWidth: 780, width: '95%', maxHeight: '90vh', overflowY: 'auto' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h2 style={{ margin: 0, fontSize: 20, color: '#0e3a2a' }}>
                  ✅ Receiving Complete · {branchTitle}
                </h2>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ minHeight: 32, padding: '4px 10px' }}
                  onClick={() => setShowReceivingSummary(false)}
                >
                  ✕
                </button>
              </div>
              <p className="page-subtitle" style={{ marginBottom: 14 }}>
                Receiver: <strong>{role.actorName}</strong> · Invoice / DN: <strong>{deliveryNoteNo}</strong> · Accepted OK: <strong>{acceptedAllCount}</strong> · Returned / Issues: <strong>{issueCount}</strong>
              </p>

              <div className="table-wrap" style={{ marginBottom: 16 }}>
                <table>
                  <thead>
                    <tr>
                      <th>PO / Item</th>
                      <th>Ordered</th>
                      <th>Accepted</th>
                      <th>Returned / Shortage</th>
                      <th>Condition &amp; Note</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryItems.map((it) => {
                      const statusLabel = it.acceptedQty === 0
                        ? 'Rejected / Missing'
                        : it.hasIssue || it.returnedQty > 0
                        ? 'Shortage / Issue'
                        : 'Accepted OK'
                      const pillCls = it.acceptedQty === 0
                        ? 'pill-red'
                        : it.hasIssue || it.returnedQty > 0
                        ? 'pill-amber'
                        : 'pill-green'
                      return (
                        <tr key={it.poId}>
                          <td>
                            <strong>{it.emoji} {it.itemName}</strong>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{it.poId}</div>
                          </td>
                          <td>{it.orderedQty} {it.unit}</td>
                          <td><strong>{it.acceptedQty} {it.unit}</strong></td>
                          <td style={{ color: it.returnedQty > 0 ? '#b91c1c' : 'var(--text-muted)', fontWeight: it.returnedQty > 0 ? 700 : 400 }}>
                            {it.returnedQty > 0 ? `${it.returnedQty} ${it.unit}` : '0'}
                          </td>
                          <td style={{ fontSize: 12.5 }}>
                            <div>{it.condition}</div>
                            {it.note && <div style={{ color: 'var(--text-muted)' }}>{it.note}</div>}
                          </td>
                          <td>
                            <span className={`pill ${pillCls}`}>{statusLabel}</span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    if (onSaveReceivingReport) {
                      onSaveReceivingReport({
                        branchId: activeBranchId,
                        items: summaryItems,
                        sentToManager: false,
                        deliveryNoteNo,
                      })
                    }
                    setShowReceivingSummary(false)
                  }}
                >
                  <FileText size={16} /> {lang === 'ar' ? 'حفظ وإغلاق' : 'Save and Close'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    if (onSaveReceivingReport) {
                      onSaveReceivingReport({
                        branchId: activeBranchId,
                        items: summaryItems,
                        sentToManager: true,
                        deliveryNoteNo,
                      })
                    }
                    setShowReceivingSummary(false)
                  }}
                >
                  <Send size={16} /> {lang === 'ar' ? 'حفظ وإرسال للمدير' : 'Save and Send to Manager'}
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
