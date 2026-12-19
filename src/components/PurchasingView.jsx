import React, { useState } from 'react'
import { FileText, CheckCircle2, Truck, AlertTriangle, Copy, Send, MessageSquare, Lock, ExternalLink, Upload, PlusCircle } from 'lucide-react'
import { BRANCHES } from '../data/seedData'
import { translateCategory, translateStatus } from '../data/i18n'
import { translateProductNameAr, translateUnitAr } from '../data/inventoryUtils'

export default function PurchasingView({
  state,
  branchFilter,
  role,
  lang,
  t,
  onSendQuoteToCostControl,
  onCreatePO,
  onApproveAndCreatePO,
  onSendBatchToSupplier,
  onUpdatePOStatus,
  onUpdatePOSupplier,
  onResendClaimToSupplier,
  onNavigate,
}) {
  const canSeePrices = role.canViewPrices
  const [catTab, setCatTab] = useState('All')
  const [uncheckedIds, setUncheckedIds] = useState({})
  const [batchSupplier, setBatchSupplier] = useState('')
  const [batchDate, setBatchDate] = useState('2026-11-22')
  const [whatsappPo, setWhatsappPo] = useState(null)
  const [whatsappText, setWhatsappText] = useState('')
  const [customModalSupplier, setCustomModalSupplier] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [claimModalIss, setClaimModalIss] = useState(null)
  const [claimForm, setClaimForm] = useState(null)
  const [claimCopiedId, setClaimCopiedId] = useState(null)

  const openClaimEditor = (iss) => {
    const defaultBranch = branchFilter !== 'all' ? branchFilter : BRANCHES[0].id
    const form = iss
      ? {
          id: iss.id,
          branchId: iss.branchId || defaultBranch,
          refDoc: iss.refDoc || '',
          supplier: iss.supplier || '',
          itemName: iss.itemName || '',
          expectedQty: iss.expectedQty ?? '',
          actualQty: iss.actualQty ?? '',
          unit: iss.unit || 'pcs',
          condition: iss.condition || iss.type || 'Shortage',
          chefNote: iss.chefNote || '',
          deliveryNoteNo: iss.deliveryNoteNo || '',
          invoicePhotoName: iss.invoicePhotoName || '',
          invoicePhotoDataUrl: iss.invoicePhotoDataUrl || '',
        }
      : {
          id: 'NEW',
          branchId: defaultBranch,
          refDoc: '',
          supplier: '',
          itemName: '',
          expectedQty: '',
          actualQty: '',
          unit: 'pcs',
          condition: 'Shortage',
          chefNote: '',
          deliveryNoteNo: '',
          invoicePhotoName: '',
          invoicePhotoDataUrl: '',
        }
    setClaimModalIss(iss || { id: 'NEW' })
    setClaimForm(form)
  }

  const handleInvoiceUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setClaimForm((prev) => ({
        ...prev,
        invoicePhotoName: file.name,
        invoicePhotoDataUrl: typeof reader.result === 'string' ? reader.result : '',
      }))
    }
    reader.readAsDataURL(file)
  }

  const branchName = (id) => {
    const b = BRANCHES.find((x) => x.id === id)
    return b ? (lang === 'ar' ? b.nameAr : b.name) : id
  }

  const allLines = state.prs.flatMap((pr) =>
    pr.lines.map((l) => ({
      ...l,
      prId: pr.id,
      branchId: pr.branchId,
      neededBy: pr.neededBy,
      requestedBy: pr.requestedBy,
      requesterRole: pr.requesterRole,
    }))
  )

  const filteredLines = allLines.filter((l) => {
    if (l.rejected || l.stage === 'Rejected') return false
    if (l.stage === 'PO Sent (WhatsApp)') return false
    if (role.id === 'receiving' && !l.needApproved) return false
    if (role.id !== 'receiving' && role.id !== 'cost_control' && branchFilter !== 'all' && l.branchId !== branchFilter) return false
    if (catTab === 'Food' && l.category !== 'Food') return false
    if (catTab === 'Non-food' && l.category === 'Food') return false
    return true
  })

  const checkedLines = filteredLines.filter((l) => !uncheckedIds[l.lineId])
  const activeBranchId = checkedLines[0]?.branchId || filteredLines[0]?.branchId || (branchFilter !== 'all' ? branchFilter : 'boho')
  const branchSuppliers = state.posterSnapshot?.branches?.[activeBranchId]?.suppliers || []
  const resolvedBatchSupplier =
    batchSupplier || checkedLines[0]?.selectedSupplier || branchSuppliers[0]?.name || 'Approved Supplier'
  const batchTotal = checkedLines.reduce((sum, l) => sum + Number(l.proposedPrice || l.lastPaid || 0) * Number(l.qty || 0), 0)

  const readyForPricingCount = allLines.filter((l) => !l.rejected && !l.priceApproved && l.needApproved).length
  const approvedToSendCount = allLines.filter((l) => !l.rejected && l.priceApproved && l.needApproved && l.stage === 'Approved').length
  const supplierDueCount = state.pos.filter((p) => p.status === 'Sent' || p.status === 'Confirmed').length
  const lateCount = allLines.filter((l) => !l.rejected && l.overdue).length

  const formatItemLineAr = (it) => {
    const arRaw = it.itemNameAr && /[\u0600-\u06FF]/.test(it.itemNameAr) ? it.itemNameAr : translateProductNameAr(it.itemName)
    const arName = arRaw || it.itemName
    const arUnit = translateUnitAr(it.unit)
    const enHint = arName !== it.itemName ? ` (${it.itemName})` : ''
    const reorderTag = it.isReorder ? ' [إعادة طلب · كان غير متوفر]' : ''
    const pricePart = it.approvedPrice > 0 ? ` @ ${it.approvedPrice} ج.م/${arUnit}` : ''
    return `• ${arName}${enHint}${reorderTag}: ${it.orderedQty} ${arUnit}${pricePart}`
  }

  const formatWhatsappMessage = (po) => {
    const b = BRANCHES.find((x) => x.id === po.branchId)
    const branchDisplay = b ? `${b.nameAr || b.name} (${b.name})` : po.branchId
    const reorderItems = Array.isArray(po.items)
      ? po.items.filter((it) => it.isReorder)
      : po.isReorder
      ? [po]
      : []
    const hasReorder = reorderItems.length > 0
    const prevSup = reorderItems[0]?.previousSupplier || po.previousSupplier || ''
    const prevPo = reorderItems[0]?.previousPoId || po.previousPoId || ''
    const sameSupplier = hasReorder && prevSup && String(po.supplier || '').trim().toLowerCase() === String(prevSup).trim().toLowerCase()
    const reorderNotice = hasReorder
      ? sameSupplier
        ? `⚠️ إعادة طلب عاجل${prevPo ? ` (مرجع ${prevPo})` : ''}: الصنف لم يكن متوفراً في الطلب السابق. يرجى البحث عنه بشكل عاجل — مطلوب فوراً للتشغيل بالمطعم.`
        : `⚠️ إعادة طلب عاجل${prevPo ? ` (مرجع ${prevPo})` : ''}: كان غير متوفر لدى ${prevSup || 'المورد السابق'}. مطلوب فوراً للتشغيل — يرجى تأكيد التوفر.`
      : null

    if (Array.isArray(po.items) && po.items.length > 0) {
      const total = po.items.reduce((s, it) => s + Number(it.orderedQty || 0) * Number(it.approvedPrice || 0), 0)
      return [
        `*${b?.entity || 'L&C Restaurant Group'} — ${hasReorder ? 'طلب عاجل (إعادة طلب)' : 'طلب شراء'} (${po.id})*`,
        `الفرع / التوصيل: ${branchDisplay}`,
        `المورد: ${po.supplier}`,
        `تاريخ التوصيل المطلوب: ${po.expectedDate}`,
        ...(reorderNotice ? [reorderNotice] : []),
        `---`,
        ...po.items.map(formatItemLineAr),
        `---`,
        ...(total > 0 ? [`الإجمالي (قبل الضريبة): ${total.toLocaleString()} ج.م`] : []),
        `يرجى تأكيد التوفر وموعد التوصيل. (Ref: ${po.prId})`,
      ].join('\n')
    }
    return [
      `*${b?.entity || 'L&C Restaurant Group'} — ${hasReorder ? 'طلب عاجل (إعادة طلب)' : po.id} (Rev ${po.revision})*`,
      `الفرع / التوصيل: ${branchDisplay}`,
      `المورد: ${po.supplier}`,
      `تاريخ التوصيل المطلوب: ${po.expectedDate}`,
      ...(reorderNotice ? [reorderNotice] : []),
      `---`,
      formatItemLineAr(po),
      ...(po.orderedQty * po.approvedPrice > 0
        ? [`الإجمالي (قبل الضريبة): ${(po.orderedQty * po.approvedPrice).toLocaleString()} ج.م`]
        : []),
      `---`,
      `يرجى تأكيد التوفر وموعد التوصيل. (Ref: ${po.prId})`,
    ].join('\n')
  }

  const openWhatsappModal = (po) => {
    setWhatsappPo(po)
    setCustomModalSupplier('')
    setWhatsappText(formatWhatsappMessage(po))
  }

  const openClaims = state.discrepancies.filter(
    (d) => (branchFilter === 'all' || d.branchId === branchFilter) && d.status !== 'Closed'
  )

  const formatClaimWhatsapp = (iss) => {
    const b = BRANCHES.find((x) => x.id === iss.branchId)
    const missingQty = Math.max(0, Number(((iss.expectedQty || 0) - (iss.actualQty || 0)).toFixed(3)))
    return [
      `*${b?.entity || 'L&C Restaurant Group'} — DELIVERY CLAIM (${iss.refDoc})*`,
      `Branch: ${b?.name || iss.branchId}`,
      `Supplier: ${iss.supplier || 'Supplier'}`,
      `Invoice / Delivery Note: ${iss.deliveryNoteNo || 'See attached invoice'}`,
      `---`,
      `• Item: ${iss.itemName}`,
      `• Ordered: ${iss.expectedQty} ${iss.unit} | Accepted: ${iss.actualQty} ${iss.unit} | Missing/Rejected: ${missingQty} ${iss.unit}`,
      `• Condition / Reason: ${iss.condition || iss.type}${iss.chefNote ? ` (${iss.chefNote})` : ''}`,
      iss.invoicePhotoName ? `• Attached Invoice Photo: ${iss.invoicePhotoName}` : `• Please refer to attached supplier invoice ${iss.deliveryNoteNo || ''}`,
      `---`,
      `Please replace the missing/damaged items or issue credit note immediately. — Cost Control Office`,
    ].join('\n')
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.purchasingWorkspace}</h1>
          <p className="page-subtitle">
            {lang === 'ar'
              ? 'مراجعة الأصناف المعتمدة وإرسالها للمورد عبر واتساب'
              : 'Cost Control Office: Review approved items, uncheck anything to hold, and send to supplier via WhatsApp.'}
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon"><FileText size={20} /></div>
          <div>
            <div className="kpi-label">Ready for pricing</div>
            <div className="kpi-value">{readyForPricingCount}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><CheckCircle2 size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'معتمد للإرسال' : 'Approved to send'}</div>
            <div className="kpi-value">{approvedToSendCount}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><Truck size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'أوامر شراء نشطة' : 'Active POs'}</div>
            <div className="kpi-value">{supplierDueCount}</div>
          </div>
        </div>
        <div className="kpi-card amber">
          <div className="kpi-icon"><AlertTriangle size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'توصيلات متأخرة' : 'Late deliveries'}</div>
            <div className="kpi-value">{lateCount}</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="seg-group">
          {['All', 'Food', 'Non-food'].map((tab) => (
            <button key={tab} className={`seg-btn ${catTab === tab ? 'active' : ''}`} onClick={() => setCatTab(tab)}>
              {translateCategory(tab, lang)}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>
          {lang === 'ar' ? 'محدد للإرسال:' : 'Selected to send:'}{' '}
          <strong style={{ color: 'var(--primary)' }}>{checkedLines.length}</strong> / {filteredLines.length}{' '}
          {lang === 'ar' ? 'صنف' : 'item(s)'}
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20, alignItems: 'start' }}>
        {/* Left: Approved Items Checklist (uncheck any item to exclude) */}
        <div className="table-wrap mobile-stack-table">
          <table>
            <thead>
              <tr>
                <th style={{ width: 38 }}>✓</th>
                <th>{lang === 'ar' ? 'الصنف' : 'Item'}</th>
                <th>{t.restaurant}</th>
                <th>{lang === 'ar' ? 'المخزون' : 'In Stock'}</th>
                <th>{lang === 'ar' ? 'الكمية' : 'Order Qty'}</th>
                {canSeePrices && <th>{lang === 'ar' ? 'الإجمالي التقديري' : 'Est. Total'}</th>}
              </tr>
            </thead>
            <tbody>
              {filteredLines.length === 0 ? (
                <tr>
                  <td colSpan={canSeePrices ? 6 : 5} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                    {lang === 'ar'
                      ? 'لا توجد أصناف جاهزة للشراء حالياً. اعتمد الأصناف من شاشة الطلبات أولاً.'
                      : 'No pending items to order right now. Approve items in Requests first.'}
                  </td>
                </tr>
              ) : filteredLines.map((line) => {
                const isChecked = !uncheckedIds[line.lineId]
                const unitP = Number(line.proposedPrice || line.lastPaid || 0)
                return (
                  <tr
                    key={line.lineId}
                    className={`clickable ${isChecked ? 'selected' : ''}`}
                    onClick={() =>
                      setUncheckedIds((prev) => ({
                        ...prev,
                        [line.lineId]: !prev[line.lineId],
                      }))
                    }
                  >
                    <td>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          e.stopPropagation()
                          setUncheckedIds((prev) => ({
                            ...prev,
                            [line.lineId]: !e.target.checked,
                          }))
                        }}
                      />
                    </td>
                    <td>
                      <div className="item-cell">
                        <div className="item-thumb">{line.emoji}</div>
                        <div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {line.prId}
                            {line.isReorder && (
                              <span className="pill pill-amber" style={{ marginInlineStart: 6, fontSize: 10, padding: '1px 6px' }}>
                                {lang === 'ar' ? `🔁 إعادة طلب (${line.previousPoId})` : `🔁 Re-order · Was Not Available (${line.previousPoId})`}
                              </span>
                            )}
                          </div>
                          <div style={{ fontWeight: 700 }}>{lang === 'ar' ? translateProductNameAr(line.itemNameAr || line.itemName) : line.itemName}</div>
                        </div>
                      </div>
                    </td>
                    <td>{branchName(line.branchId)}</td>
                    <td><span className="pill pill-gray">{line.inStock ?? '—'} {line.unit}</span></td>
                    <td><strong>{line.qty} {line.unit}</strong></td>
                    {canSeePrices && <td><strong>EGP {(unitP * line.qty).toLocaleString()}</strong></td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Right: Order Summary & Send Request to Supplier */}
        <div className="card">
          <div className="card-title" style={{ marginBottom: 10 }}>
            <span>Order Summary &amp; Send to Supplier</span>
            <span className="pill pill-green">{checkedLines.length} items</span>
          </div>

          {checkedLines.length === 0 ? (
            <div className="notice notice-amber">
              <span>Check at least one item on the left to send to the supplier.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', background: '#fafcfa' }}>
                {checkedLines.map((l) => (
                  <div key={l.lineId} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px dashed #e5ece6', fontSize: 13 }}>
                    <span>
                      {l.emoji} <strong>{lang === 'ar' ? translateProductNameAr(l.itemNameAr || l.itemName) : l.itemName}</strong> × {l.qty} {lang === 'ar' ? translateUnitAr(l.unit) : l.unit}
                      {l.isReorder && (
                        <span className="pill pill-amber" style={{ marginInlineStart: 6, fontSize: 10, padding: '1px 5px' }}>
                          {lang === 'ar' ? 'إعادة طلب' : 'Re-order'}
                        </span>
                      )}
                    </span>
                    {canSeePrices && (
                      <span style={{ fontWeight: 700 }}>
                        EGP {(Number(l.proposedPrice || l.lastPaid || 0) * l.qty).toLocaleString()}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div>
                <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Supplier ({branchName(activeBranchId)})
                </label>
                <select
                  className="input"
                  style={{ width: '100%' }}
                  value={resolvedBatchSupplier}
                  onChange={(e) => setBatchSupplier(e.target.value)}
                >
                  <option value={resolvedBatchSupplier}>{resolvedBatchSupplier}</option>
                  {branchSuppliers
                    .filter((s) => s.name !== resolvedBatchSupplier)
                    .map((s) => (
                      <option key={s.poster_supplier_id} value={s.name}>{s.name}</option>
                    ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  {lang === 'ar' ? 'تاريخ التوصيل المتوقع' : 'Expected Delivery Date'}
                </label>
                <input
                  type="date"
                  className="input"
                  style={{ width: '100%' }}
                  value={batchDate}
                  onChange={(e) => setBatchDate(e.target.value)}
                />
              </div>

              {canSeePrices && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: 10, background: '#f2f7f3', border: '1px solid #d4dfd7' }}>
                  <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                    {lang === 'ar' ? 'إجمالي تكلفة الطلب' : 'Total Order Cost'}
                  </span>
                  <strong style={{ fontSize: 18, color: 'var(--sidebar-bg)' }}>
                    EGP {batchTotal.toLocaleString()}
                  </strong>
                </div>
              )}

              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => {
                  if (onSendBatchToSupplier) {
                    const batch = onSendBatchToSupplier(checkedLines, {
                      supplier: resolvedBatchSupplier,
                      expectedDate: batchDate,
                    })
                    if (batch) openWhatsappModal(batch)
                  }
                }}
              >
                <MessageSquare size={16} />{' '}
                {lang === 'ar' ? 'إرسال الطلب للمورد (واتساب)' : 'Send Request to Supplier (WhatsApp)'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Active Supplier Orders (POs) */}
      <div className="card">
        <div className="card-title">
          <span>{lang === 'ar' ? 'أوامر شراء الموردين وسجل واتساب' : 'Supplier Purchase Orders (POs) & WhatsApp Evidence'}</span>
          <span className="pill pill-gray">{state.pos.length} {lang === 'ar' ? 'أمر شراء' : 'POs'}</span>
        </div>
        <div className="table-wrap mobile-stack-table" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>PO # / Rev</th>
                <th>{t.restaurant}</th>
                <th>Supplier</th>
                <th>Item & Qty</th>
                {canSeePrices && <th>Approved Total</th>}
                <th>Status</th>
                <th>Supplier Communication (SUP02)</th>
              </tr>
            </thead>
            <tbody>
              {state.pos.filter((p) => branchFilter === 'all' || p.branchId === branchFilter).map((po) => (
                <tr key={po.id}>
                  <td><strong>{po.id}</strong> · rev {po.revision}</td>
                  <td>{branchName(po.branchId)}</td>
                  <td>{po.supplier}</td>
                  <td>{po.emoji} {lang === 'ar' ? translateProductNameAr(po.itemNameAr || po.itemName) : po.itemName} ({po.orderedQty} {lang === 'ar' ? translateUnitAr(po.unit) : po.unit})</td>
                  {canSeePrices && <td><strong>EGP {po.invoiceAmount.toLocaleString()}</strong></td>}
                  <td>
                    <span className={`pill ${po.status === 'Received' ? 'pill-green' : po.status === 'Part received' ? 'pill-amber' : 'pill-blue'}`}>
                      {translateStatus(po.status, lang)}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-outline"
                        style={{ minHeight: 32, fontSize: 12 }}
                        onClick={() => openWhatsappModal(po)}
                      >
                        <MessageSquare size={14} /> {t.copyWhatsapp}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* WhatsApp PO Modal */}
      {whatsappPo && (
        <div className="modal-backdrop" onClick={() => setWhatsappPo(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>WhatsApp Supplier Order — {whatsappPo.id}</h2>
            <p className="page-subtitle" style={{ marginBottom: 12 }}>
              Cost Control Office sends this order via WhatsApp to <strong>{whatsappPo.supplier}</strong>. You can switch supplier or edit the note below before sending.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, marginBottom: 10, alignItems: 'end' }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  {lang === 'ar' ? 'تغيير المورد (اختياري):' : 'Supplier (switch if out of stock):'}
                </label>
                <select
                  className="input"
                  style={{ width: '100%' }}
                  value={whatsappPo.supplier || ''}
                  onChange={(e) => {
                    const nextSup = e.target.value
                    const updated = { ...whatsappPo, supplier: nextSup }
                    setWhatsappPo(updated)
                    setWhatsappText(formatWhatsappMessage(updated))
                    if (onUpdatePOSupplier) onUpdatePOSupplier(whatsappPo.id, nextSup)
                  }}
                >
                  <option value={whatsappPo.supplier || ''}>{whatsappPo.supplier || 'Approved Supplier'}</option>
                  {(state.posterSnapshot?.branches?.[whatsappPo.branchId]?.suppliers || [])
                    .filter((s) => s.name !== whatsappPo.supplier)
                    .map((s) => (
                      <option key={s.poster_supplier_id} value={s.name}>{s.name}</option>
                    ))}
                </select>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input"
                  style={{ width: 160 }}
                  placeholder={lang === 'ar' ? 'أو اسم مورد آخر...' : 'Or other supplier...'}
                  value={customModalSupplier}
                  onChange={(e) => setCustomModalSupplier(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={!customModalSupplier.trim()}
                  onClick={() => {
                    const nextSup = customModalSupplier.trim()
                    if (!nextSup) return
                    const updated = { ...whatsappPo, supplier: nextSup }
                    setWhatsappPo(updated)
                    setWhatsappText(formatWhatsappMessage(updated))
                    setCustomModalSupplier('')
                    if (onUpdatePOSupplier) onUpdatePOSupplier(whatsappPo.id, nextSup)
                  }}
                >
                  {lang === 'ar' ? 'تطبيق' : 'Apply'}
                </button>
              </div>
            </div>
            <textarea
              className="textarea"
              style={{ minHeight: 190, fontFamily: 'monospace', fontSize: 12.5 }}
              value={whatsappText}
              onChange={(e) => setWhatsappText(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14, flexWrap: 'wrap' }}>
              <button
                className="btn btn-outline"
                onClick={() => {
                  navigator.clipboard?.writeText(whatsappText)
                  setCopiedId(whatsappPo.id)
                }}
              >
                <Copy size={15} /> {copiedId === whatsappPo.id ? (lang === 'ar' ? 'تم النسخ!' : 'Copied!') : (lang === 'ar' ? 'نسخ' : 'Copy')}
              </button>
              <a
                className="btn btn-primary"
                href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  onUpdatePOStatus(whatsappPo.id, 'Sent to Supplier')
                  setWhatsappPo(null)
                }}
              >
                <ExternalLink size={15} /> {lang === 'ar' ? 'إرسال للمورد (واتساب)' : 'Send to Supplier (WhatsApp)'}
              </a>
              <button
                className="btn btn-outline"
                onClick={() => {
                  onUpdatePOStatus(whatsappPo.id, 'Sent to Supplier')
                  setWhatsappPo(null)
                }}
              >
                <CheckCircle2 size={15} /> {lang === 'ar' ? 'تأكيد الإرسال للمورد' : 'Mark Sent to Supplier'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Cost Control Office Claim + Invoice Form Modal */}
      {claimModalIss && claimForm && (
        <div className="modal-backdrop" onClick={() => setClaimModalIss(null)}>
          <div className="modal-box" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, marginBottom: 4 }}>
              Cost Control Office — Supplier Discrepancy & Invoice Form
            </h2>
            <p className="page-subtitle" style={{ marginBottom: 14 }}>
              Record what was ordered vs what Chef / Bartender actually received, attach the invoice, and send directly to the supplier via WhatsApp.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginBottom: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Load from PO (Optional)
                </label>
                <select
                  className="input"
                  style={{ width: '100%' }}
                  value={claimForm.refDoc}
                  onChange={(e) => {
                    const po = state.pos.find((p) => p.id === e.target.value)
                    if (po) {
                      setClaimForm((prev) => ({
                        ...prev,
                        refDoc: po.id,
                        branchId: po.branchId,
                        supplier: po.supplier,
                        itemName: po.itemName,
                        expectedQty: po.orderedQty,
                        actualQty: po.receivedQty ?? '',
                        unit: po.unit || 'pcs',
                      }))
                    } else {
                      setClaimForm((prev) => ({ ...prev, refDoc: e.target.value }))
                    }
                  }}
                >
                  <option value="">-- Select PO or enter below --</option>
                  {state.pos.map((po) => (
                    <option key={po.id} value={po.id}>
                      {po.id} · {po.itemName} ({po.supplier})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Branch
                </label>
                <select
                  className="input"
                  style={{ width: '100%' }}
                  value={claimForm.branchId}
                  onChange={(e) => setClaimForm((prev) => ({ ...prev, branchId: e.target.value }))}
                >
                  {BRANCHES.map((b) => (
                    <option key={b.id} value={b.id}>{lang === 'ar' ? b.nameAr : b.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Supplier
                </label>
                <input
                  className="input"
                  style={{ width: '100%' }}
                  placeholder="Supplier name"
                  value={claimForm.supplier}
                  onChange={(e) => setClaimForm((prev) => ({ ...prev, supplier: e.target.value }))}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Item Name
                </label>
                <input
                  className="input"
                  style={{ width: '100%' }}
                  placeholder="e.g. Chicken Breast / Glasses"
                  value={claimForm.itemName}
                  onChange={(e) => setClaimForm((prev) => ({ ...prev, itemName: e.target.value }))}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Ordered Qty ({claimForm.unit})
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  className="input"
                  style={{ width: '100%' }}
                  value={claimForm.expectedQty}
                  onChange={(e) => setClaimForm((prev) => ({ ...prev, expectedQty: e.target.value }))}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Actual Received from Chef/Bar ({claimForm.unit})
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  className="input"
                  style={{ width: '100%' }}
                  value={claimForm.actualQty}
                  onChange={(e) => setClaimForm((prev) => ({ ...prev, actualQty: e.target.value }))}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Discrepancy / Condition
                </label>
                <select
                  className="input"
                  style={{ width: '100%' }}
                  value={claimForm.condition}
                  onChange={(e) => setClaimForm((prev) => ({ ...prev, condition: e.target.value }))}
                >
                  <option value="Shortage">Shortage (Qty Missing)</option>
                  <option value="Bad Quality / Damaged">Bad Quality / Damaged</option>
                  <option value="Wrong Item">Wrong Item Delivered</option>
                  <option value="Expired / Near Expiry">Expired / Near Expiry</option>
                  <option value="Shortage & Damaged">Shortage & Damaged</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                  Invoice / Delivery Note #
                </label>
                <input
                  className="input"
                  style={{ width: '100%' }}
                  placeholder="e.g. INV-2026-441"
                  value={claimForm.deliveryNoteNo}
                  onChange={(e) => setClaimForm((prev) => ({ ...prev, deliveryNoteNo: e.target.value }))}
                />
              </div>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>
                Details from Chef / Bartender (What didn't match)
              </label>
              <textarea
                className="textarea"
                style={{ minHeight: 68 }}
                placeholder="Enter everything the Chef or Bartender reported (missing boxes, damaged items, wrong spec)..."
                value={claimForm.chefNote}
                onChange={(e) => setClaimForm((prev) => ({ ...prev, chefNote: e.target.value }))}
              />
            </div>

            <div style={{ marginBottom: 12, padding: 10, borderRadius: 10, background: '#f7f9f7', border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700 }}>
                    Attach Supplier Invoice (Photo / PDF)
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {claimForm.invoicePhotoName ? `Attached: ${claimForm.invoicePhotoName}` : 'No invoice file attached yet'}
                  </div>
                </div>
                <label className="btn btn-outline" style={{ minHeight: 34, cursor: 'pointer', fontSize: 12.5 }}>
                  <Upload size={14} /> {claimForm.invoicePhotoName ? 'Replace Invoice' : 'Upload Invoice'}
                  <input type="file" accept="image/*,.pdf" style={{ display: 'none' }} onChange={handleInvoiceUpload} />
                </label>
              </div>
              {claimForm.invoicePhotoDataUrl && claimForm.invoicePhotoDataUrl.startsWith('data:image') && (
                <img
                  src={claimForm.invoicePhotoDataUrl}
                  alt={claimForm.invoicePhotoName || 'Invoice'}
                  style={{ marginTop: 8, maxHeight: 140, borderRadius: 8, border: '1px solid var(--border)' }}
                />
              )}
            </div>

            <div style={{ marginBottom: 6, fontSize: 12, fontWeight: 700 }}>WhatsApp Message Preview</div>
            <textarea
              className="textarea"
              style={{ minHeight: 140, fontFamily: 'monospace', fontSize: 12 }}
              readOnly
              value={formatClaimWhatsapp({
                ...claimForm,
                expectedQty: Number(claimForm.expectedQty || 0),
                actualQty: Number(claimForm.actualQty || 0),
                refDoc: claimForm.refDoc || 'MANUAL-CLAIM',
              })}
            />

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  const msg = formatClaimWhatsapp({
                    ...claimForm,
                    expectedQty: Number(claimForm.expectedQty || 0),
                    actualQty: Number(claimForm.actualQty || 0),
                    refDoc: claimForm.refDoc || 'MANUAL-CLAIM',
                  })
                  navigator.clipboard?.writeText(msg)
                  setClaimCopiedId(claimForm.id)
                }}
              >
                <Copy size={15} /> {claimCopiedId === claimForm.id ? 'Copied!' : 'Copy'}
              </button>
              <a
                className="btn btn-outline"
                href={`https://wa.me/?text=${encodeURIComponent(
                  formatClaimWhatsapp({
                    ...claimForm,
                    expectedQty: Number(claimForm.expectedQty || 0),
                    actualQty: Number(claimForm.actualQty || 0),
                    refDoc: claimForm.refDoc || 'MANUAL-CLAIM',
                  })
                )}`}
                target="_blank"
                rel="noreferrer"
                onClick={() => onResendClaimToSupplier && onResendClaimToSupplier(claimForm.id, claimForm)}
              >
                <ExternalLink size={15} /> Open WhatsApp & Send to Supplier
              </a>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (onResendClaimToSupplier) onResendClaimToSupplier(claimForm.id, claimForm)
                  setClaimModalIss(null)
                }}
              >
                <CheckCircle2 size={15} /> Save & Mark Sent to Supplier
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
