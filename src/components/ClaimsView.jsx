import React, { useState } from 'react'
import { AlertTriangle, CheckCircle2, Copy, ExternalLink, MessageSquare, PlusCircle, Upload } from 'lucide-react'
import { BRANCHES } from '../data/seedData'
import { translateStatus, translateActorAr } from '../data/i18n'
import { translateProductNameAr, translateUnitAr } from '../data/inventoryUtils'

export default function ClaimsView({
  state,
  branchFilter,
  lang,
  onResendClaimToSupplier,
  onResolveDiscrepancy,
}) {
  const [claimModalIss, setClaimModalIss] = useState(null)
  const [claimForm, setClaimForm] = useState(null)
  const [claimCopiedId, setClaimCopiedId] = useState(null)
  const [resolveModalIss, setResolveModalIss] = useState(null)
  const [resolveOutcome, setResolveOutcome] = useState('Replacement delivered')
  const [resolveDocRef, setResolveDocRef] = useState('')
  const [resolveNote, setResolveNote] = useState('')

  const branchName = (id) => {
    const b = BRANCHES.find((x) => x.id === id)
    return b ? (lang === 'ar' ? b.nameAr : b.name) : id
  }

  const openClaims = state.discrepancies.filter(
    (d) => (branchFilter === 'all' || d.branchId === branchFilter) && d.status !== 'Closed'
  )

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
      iss.invoicePhotoName
        ? `• صورة الفاتورة المرفقة: ${iss.invoicePhotoName}`
        : `• يرجى مراجعة الفاتورة المرفقة ${iss.deliveryNoteNo || ''}`,
      `---`,
      `يرجى تعويض النواقص/التالف أو إصدار إشعار دائن فوراً. — مكتب مراقبة التكاليف`,
    ].join('\n')
  }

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

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {lang === 'ar' ? 'الطلبات المتضررة والمخالفات' : 'Issues & Claims'}
          </h1>
          <p className="page-subtitle">
            {lang === 'ar'
              ? 'جميع المخالفات التي أبلغ عنها الشيف أو البارتندر أو المدير عند الاستلام — أرفق الفاتورة وأرسلها للمورد عبر واتساب.'
              : 'All delivery shortages, damaged items & mismatches reported by Chef, Bartender or Manager — attach the invoice and send to the supplier via WhatsApp.'}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={() => openClaimEditor(null)}
        >
          <PlusCircle size={16} />{' '}
          {lang === 'ar' ? 'نموذج مخالفة وفاتورة جديد' : 'New Discrepancy & Invoice Form'}
        </button>
      </div>

      <div className="card" style={{ border: openClaims.length > 0 ? '1.5px solid #fecdd3' : '1px solid var(--border)' }}>
        <div className="card-title">
          <span>{lang === 'ar' ? 'التوصيلات المتضررة والشكاوى' : 'Problematic Deliveries & Claims'}</span>
          <span className={`pill ${openClaims.length > 0 ? 'pill-red' : 'pill-green'}`}>
            {openClaims.length} {lang === 'ar' ? 'مفتوحة' : 'open'}
          </span>
        </div>

        {openClaims.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {openClaims.map((iss) => (
              <div
                key={iss.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: '#fff8f8',
                  border: '1px solid #fecdd3',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {iss.id} · {iss.refDoc} · {branchName(iss.branchId)} · {lang === 'ar' ? translateProductNameAr(iss.itemName) : iss.itemName}
                    {' '}
                    <span className={`pill ${iss.status === 'Resent to Supplier (WhatsApp)' ? 'pill-blue' : 'pill-red'}`}>
                      {translateStatus(iss.status, lang)}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    {lang === 'ar' ? 'المطلوب:' : 'Ordered:'} <strong>{iss.expectedQty} {lang === 'ar' ? translateUnitAr(iss.unit) : iss.unit}</strong> →{' '}
                    {lang === 'ar' ? 'المستلم:' : 'Received:'} <strong>{iss.actualQty} {lang === 'ar' ? translateUnitAr(iss.unit) : iss.unit}</strong> ·{' '}
                    {lang === 'ar' ? 'المشكلة:' : 'Issue:'} <strong>{translateStatus(iss.condition || iss.type, lang)}</strong> ·{' '}
                    {lang === 'ar' ? 'الفاتورة:' : 'Invoice:'} <strong>{iss.deliveryNoteNo || (lang === 'ar' ? 'معلق' : 'Pending')}</strong>
                  </div>
                  {iss.reportedBy && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      {lang === 'ar' ? 'بواسطة:' : 'Reported by:'} {translateActorAr(iss.reportedBy, lang)}
                    </div>
                  )}
                  {iss.chefNote && (
                    <div style={{ fontSize: 12.5, marginTop: 3 }}>
                      {lang === 'ar' ? 'ملاحظة:' : 'Note:'} &quot;{translateStatus(iss.chefNote, lang)}&quot;
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-primary"
                    style={{ minHeight: 34, fontSize: 12.5 }}
                    onClick={() => openClaimEditor(iss)}
                  >
                    <MessageSquare size={14} />{' '}
                    {lang === 'ar' ? 'تعديل / إرسال واتساب' : 'Edit / Attach Invoice & Send WhatsApp'}
                  </button>
                  {onResolveDiscrepancy && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{
                        minHeight: 34,
                        fontSize: 12.5,
                        color: '#15803d',
                        borderColor: '#86efac',
                        background: '#f0fdf4',
                      }}
                      onClick={() => {
                        setResolveOutcome('Replacement delivered')
                        setResolveDocRef('')
                        setResolveNote('')
                        setResolveModalIss(iss)
                      }}
                    >
                      <CheckCircle2 size={14} />{' '}
                      {lang === 'ar' ? 'تم الحل' : 'Mark as Resolved'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="notice notice-green">
            <CheckCircle2 size={18} />
            <span>
              No open delivery issues right now. Whenever Chef, Bartender or Manager reports a mismatch on arrival, it will appear here for Cost Control Office.
            </span>
          </div>
        )}
      </div>

      {claimModalIss && claimForm && (
        <div className="modal-backdrop" onClick={() => setClaimModalIss(null)}>
          <div className="modal-box" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, marginBottom: 4 }}>
              Cost Control Office — Supplier Discrepancy &amp; Invoice Form
            </h2>
            <p className="page-subtitle" style={{ marginBottom: 14 }}>
              Record what was ordered vs what arrived, attach the invoice, and send directly to the supplier via WhatsApp.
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
                  placeholder="e.g. Beer Stella / Chicken"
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
                  Actual Received ({claimForm.unit})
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
                  <option value="Shortage & Damaged">Shortage &amp; Damaged</option>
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
                Details from Chef / Bartender / Manager
              </label>
              <textarea
                className="textarea"
                style={{ minHeight: 68 }}
                placeholder="Enter everything reported on arrival..."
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
                <ExternalLink size={15} /> Open WhatsApp &amp; Send to Supplier
              </a>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (onResendClaimToSupplier) onResendClaimToSupplier(claimForm.id, claimForm)
                  setClaimModalIss(null)
                }}
              >
                <CheckCircle2 size={15} /> Save &amp; Mark Sent to Supplier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mark as Resolved Modal */}
      {resolveModalIss && (
        <div className="modal-backdrop" onClick={() => setResolveModalIss(null)}>
          <div className="modal-box" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, color: '#15803d', fontSize: 19 }}>
              ✓ {lang === 'ar' ? 'إغلاق وحل المشكلة' : 'Mark Claim as Resolved'} — {resolveModalIss.id}
            </h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
              <strong>{resolveModalIss.itemName}</strong> · {branchName(resolveModalIss.branchId)} · {resolveModalIss.refDoc}
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block', marginBottom: 5 }}>
                {lang === 'ar' ? 'طريقة الحل *' : 'Resolution Outcome *'}
              </label>
              <select
                className="input"
                style={{ width: '100%' }}
                value={resolveOutcome}
                onChange={(e) => setResolveOutcome(e.target.value)}
              >
                <option value="Replacement delivered">
                  {lang === 'ar' ? 'تم توريد البديل' : 'Replacement delivered'}
                </option>
                <option value="Supplier credit note">
                  {lang === 'ar' ? 'إشعار دائن من المورد (Credit Note)' : 'Supplier credit note'}
                </option>
                <option value="Invoice deduction / refund">
                  {lang === 'ar' ? 'خصم من الفاتورة / استرداد' : 'Invoice deduction / refund'}
                </option>
                <option value="Accepted with adjustment">
                  {lang === 'ar' ? 'مقبول بعد التسوية' : 'Accepted with adjustment'}
                </option>
                <option value="Other">
                  {lang === 'ar' ? 'أخرى' : 'Other'}
                </option>
              </select>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block', marginBottom: 5 }}>
                {lang === 'ar' ? 'رقم إشعار الدائن / إذن البديل *' : 'Credit Note / Replacement Doc Ref # *'}
              </label>
              <input
                className="input"
                style={{ width: '100%' }}
                placeholder={lang === 'ar' ? 'مثال: CN-2026-041 أو DN-8890' : 'e.g. CN-2026-041 or DN-8890'}
                value={resolveDocRef}
                onChange={(e) => setResolveDocRef(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block', marginBottom: 5 }}>
                {lang === 'ar' ? 'ملاحظات الحل' : 'Resolution Note'}
              </label>
              <textarea
                className="input"
                rows={3}
                style={{ width: '100%' }}
                placeholder={lang === 'ar' ? 'اكتب تفاصيل التسوية هنا...' : 'Enter settlement / replacement details...'}
                value={resolveNote}
                onChange={(e) => setResolveNote(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setResolveModalIss(null)}>
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (onResolveDiscrepancy) {
                    onResolveDiscrepancy(resolveModalIss.id, {
                      outcome: resolveOutcome,
                      docRef: resolveDocRef.trim() || 'Resolved',
                      note: resolveNote.trim(),
                    })
                  }
                  setResolveModalIss(null)
                }}
              >
                <CheckCircle2 size={15} /> {lang === 'ar' ? 'تأكيد الحل' : 'Confirm Resolved'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
