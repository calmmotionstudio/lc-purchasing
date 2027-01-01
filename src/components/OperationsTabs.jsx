import React, { useState, useEffect } from 'react'
import { CheckCircle2, ArrowRightLeft, Database, ShieldAlert, Lock, History, Plus, AlertTriangle, ClipboardCheck, Camera, FileText, X, Clock } from 'lucide-react'
import { BRANCHES, CURATED_CATALOG } from '../data/seedData'
import {
  isCategoryAllowedForRole,
  expandArabicQuery,
  normalizeArabicDigits,
  normalizeSearchText,
  translateProductNameAr,
  translateUnitAr,
} from '../data/inventoryUtils'
import { translateStatus } from '../data/i18n'

const branchName = (id, lang) => {
  const b = BRANCHES.find((x) => x.id === id)
  return b ? (lang === 'ar' ? b.nameAr : b.name) : id
}

export function MyRequestsView({
  state,
  branchFilter,
  role,
  lang,
  onApproveNeed,
  onRejectNeed,
  onEscalateToOwner,
  onApproveFoodBatch,
  onReturnPRForClarification,
  onRequestReport,
  onAskForUpdate,
  onAddOrderNote,
  onOrderAgain,
  onNavigate,
}) {
  const canSeePrices = role.canViewPrices
  const isBuyerRole = role.id === 'receiving' || role.id === 'purchasing' || role.id === 'cost_control'
  const prs = state.prs
    .filter((p) => isBuyerRole || branchFilter === 'all' || p.branchId === branchFilter)
    .map((p) => ({
      ...p,
      lines: (p.lines || []).filter(
        (l) => isCategoryAllowedForRole(l.category, role) && (!isBuyerRole || (l.stage !== 'PO Sent (WhatsApp)' && !l.rejected))
      ),
    }))
    .filter((p) => p.lines.length > 0)
  const branchPOs = state.pos.filter(
    (p) => (branchFilter === 'all' || p.branchId === branchFilter) && isCategoryAllowedForRole(p.category, role)
  )
  const [reportModalPr, setReportModalPr] = useState(null)
  const [reportNote, setReportNote] = useState('')
  const [selectedOrderId, setSelectedOrderId] = useState(branchPOs[1]?.id || branchPOs[0]?.id || prs[0]?.id)
  const [noteInputOpen, setNoteInputOpen] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [showOriginalModal, setShowOriginalModal] = useState(false)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectPreset, setRejectPreset] = useState('Not needed / sufficient stock')
  const [rejectCustom, setRejectCustom] = useState('')
  const [reqBranchFilter, setReqBranchFilter] = useState('all')
  const [checkedFoodIds, setCheckedFoodIds] = useState(() => {
    const map = {}
    prs.forEach((pr) =>
      pr.lines.filter((l) => l.category === 'Food').forEach((l) => {
        map[l.lineId] = true
      })
    )
    return map
  })
  const [clarifyPrId, setClarifyPrId] = useState(null)
  const [clarifyNote, setClarifyNote] = useState('')
  const [zoomedReqLine, setZoomedReqLine] = useState(null)

  // CLEAN INLINE-EXPANDABLE "MY ORDERS" FOR RECIPIENTS (Chef / Bartender / Butchery / Staff)
  if (role.id === 'staff' || role.id === 'chef' || role.id === 'bartender' || role.id === 'butchery') {
    const simpleCards = [
      ...prs.map((pr) => {
        const allRejected = pr.lines.length > 0 && pr.lines.every((l) => l.rejected)
        const someRejected = pr.lines.some((l) => l.rejected)
        const allApproved = pr.lines.length > 0 && pr.lines.every((l) => l.needApproved)
        const firstRejectLine = pr.lines.find((l) => l.rejected)
        const firstRejectReason = firstRejectLine?.rejectionReason || firstRejectLine?.rejectReason || ''
        const rejectedBy = firstRejectLine?.rejectedBy || firstRejectLine?.owner || 'Cost Control Office'
        return {
          id: pr.id,
          kind: 'PR',
          branchId: pr.branchId,
          date: pr.createdAt || pr.neededBy || '',
          title:
            pr.lines.length > 1
              ? `${pr.lines.length} items (${pr.lines.map((l) => (lang === 'ar' ? l.itemNameAr || l.itemName : l.itemName)).slice(0, 2).join(', ')}${pr.lines.length > 2 ? '…' : ''})`
              : `${lang === 'ar' ? pr.lines[0]?.itemNameAr || pr.lines[0]?.itemName : pr.lines[0]?.itemName || 'Order'} · ${pr.lines[0]?.qty || ''} ${pr.lines[0]?.unit || ''}`,
          emoji: pr.lines[0]?.emoji || '🛒',
          status: allRejected
            ? lang === 'ar' ? 'مرفوض' : 'Rejected'
            : someRejected
            ? lang === 'ar' ? 'مرفوض جزئياً' : 'Partially Rejected'
            : allApproved
            ? lang === 'ar' ? 'اتوافق عليه' : 'Approved'
            : lang === 'ar' ? 'مستني موافقة' : 'Waiting approval',
          pillClass: allRejected || someRejected ? 'pill-red' : allApproved ? 'pill-green' : 'pill-amber',
          ordered: pr.lines.reduce((s, l) => s + Number(l.qty || 0), 0),
          received: 0,
          unit: pr.lines.length > 1 ? 'items' : pr.lines[0]?.unit || '',
          itemName: pr.lines.length > 1 ? `${pr.id} · ${pr.lines.length} items` : pr.lines[0]?.itemName || pr.id,
          itemNameAr: pr.lines.length > 1 ? `${pr.id} · ${pr.lines.length} أصناف` : pr.lines[0]?.itemNameAr || pr.id,
          lines: pr.lines,
          buyer: 'Cost Control Office',
          rejectedBy,
          rejectReason: firstRejectReason,
          note: allRejected || someRejected
            ? lang === 'ar'
              ? `مرفوض من ${rejectedBy}: ${firstRejectReason || 'تم الرفض من المشتريات'}`
              : `Rejected by ${rejectedBy}: ${firstRejectReason || 'Rejected by Purchasing'}`
            : allApproved
            ? lang === 'ar' ? 'تم الاعتماد وجاري الإرسال للمورد' : 'Approved — sending to supplier'
            : lang === 'ar' ? 'في انتظار مراجعة مكتب مراقبة التكاليف' : 'Waiting for Cost Control Office review',
          nextTask: allRejected
            ? lang === 'ar' ? 'يمكنك إعادة طلب الصنف الآن' : 'You can reorder this item immediately below'
            : lang === 'ar' ? 'متابعة التوريد' : 'Wait for supplier delivery',
          isShort: false,
          isRejected: allRejected || someRejected,
        }
      }),
      ...branchPOs.map((po) => {
        const missing = Math.max(0, Number((po.orderedQty - po.receivedQty).toFixed(3)))
        const isShort = po.status === 'Part received' && missing > 0
        return {
          id: po.id,
          kind: 'PO',
          branchId: po.branchId,
          date: po.sentAt || po.expectedDate || '',
          title: `${lang === 'ar' ? po.itemNameAr || po.itemName : po.itemName} · ${po.orderedQty} ${po.unit}`,
          emoji: po.emoji || '📦',
          status: isShort ? (lang === 'ar' ? 'ناقص' : 'Shortage') : po.status,
          pillClass: po.status === 'Received' ? 'pill-green' : isShort ? 'pill-amber' : 'pill-blue',
          ordered: po.orderedQty,
          received: po.receivedQty,
          missing,
          unit: po.unit,
          itemName: po.itemName,
          itemNameAr: po.itemNameAr || po.itemName,
          buyer: 'Cost Control Office',
          note: isShort
            ? (lang === 'ar' ? 'المورد وعد يجيب الباقي' : 'Shortage reported — awaiting remaining delivery')
            : (lang === 'ar' ? `المورد: ${po.supplier}` : `Supplier: ${po.supplier}`),
          nextTask: isShort
            ? (lang === 'ar' ? 'تأكيد استلام الباقي' : 'Confirm remaining delivery when it arrives')
            : po.status === 'Received'
            ? (lang === 'ar' ? 'تم الاستلام بالكامل' : 'Completed')
            : (lang === 'ar' ? 'متابعة الوصول' : 'Track arrival'),
          extraNotes: po.extraNotes || [],
          prId: po.prId,
          supplier: po.supplier,
          isShort,
          isRejected: false,
        }
      }),
    ]

    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">{lang === 'ar' ? 'طلباتي' : 'My orders'}</h1>
            <p className="page-subtitle">
              {branchName(branchFilter, lang)} · {lang === 'ar' ? 'اضغط على أي طلب لعرض التفاصيل' : 'Tap any order to open full details'}
            </p>
          </div>
        </div>

        {simpleCards.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
            {lang === 'ar' ? 'لا توجد طلبات مسجلة بعد' : 'No orders yet.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {simpleCards.map((c) => {
              const isOpen = selectedOrderId === c.id
              return (
                <div
                  key={c.id}
                  className="card"
                  style={{
                    padding: 0,
                    overflow: 'hidden',
                    borderColor: c.isRejected ? '#fecaca' : isOpen ? 'var(--primary)' : 'var(--border)',
                  }}
                >
                  {/* Tap-to-Expand Header */}
                  <div
                    onClick={() => setSelectedOrderId(isOpen ? null : c.id)}
                    style={{
                      cursor: 'pointer',
                      padding: '12px 14px',
                      background: c.isRejected ? '#fef2f2' : isOpen ? '#f4faf6' : '#fff',
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0, flex: 1 }}>
                      <div className="item-thumb" style={{ flexShrink: 0 }}>{c.emoji}</div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: 14.5, color: 'var(--text-main)' }}>{c.title}</strong>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                          {c.id} · {c.date || '—'}
                        </div>
                        {c.isRejected && c.rejectReason && (
                          <div style={{ fontSize: 12, color: '#b42318', fontWeight: 700, marginTop: 4 }}>
                            ✕ {c.rejectedBy}: {c.rejectReason}
                          </div>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <span className={`pill ${c.pillClass}`}>{translateStatus(c.status, lang)}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: 15, fontWeight: 700 }}>
                        {isOpen ? '▾' : '▸'}
                      </span>
                    </div>
                  </div>

                  {/* Inline Expanded Details */}
                  {isOpen && (
                    <div style={{ padding: '12px 14px 14px', borderTop: '1px solid var(--border)', background: '#fff' }}>
                      {/* Order Path Summary */}
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          marginBottom: 12,
                          background: c.isRejected ? '#fef2f2' : '#f0fdf4',
                          border: `1px solid ${c.isRejected ? '#fecaca' : '#bbf7d0'}`,
                          fontSize: 13,
                        }}
                      >
                        <div style={{ fontWeight: 700, color: c.isRejected ? '#991b1b' : '#166534' }}>
                          {c.note}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                          {lang === 'ar' ? 'المسؤول:' : 'Handled by:'} <strong>{c.buyer}</strong> · {c.nextTask}
                        </div>
                      </div>

                      {/* Ordered Items Breakdown (for PRs) */}
                      {c.lines && c.lines.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                          <div style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--text-muted)' }}>
                            {lang === 'ar' ? `الأصناف المطلوبة (${c.lines.length}):` : `Ordered Items (${c.lines.length}):`}
                          </div>
                          {c.lines.map((l) => (
                            <div
                              key={l.lineId}
                              style={{
                                padding: '10px 12px',
                                borderRadius: 10,
                                border: `1px solid ${l.rejected ? '#fecaca' : 'var(--border)'}`,
                                background: l.rejected ? '#fffafa' : '#fafafa',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                                  {l.emoji || '📦'} {lang === 'ar' ? l.itemNameAr || l.itemName : l.itemName}
                                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}> · {l.qty} {l.unit}</span>
                                </div>
                                <span
                                  className={`pill ${l.rejected ? 'pill-red' : l.needApproved ? 'pill-green' : 'pill-amber'}`}
                                  style={{ fontSize: 11 }}
                                >
                                  {l.rejected ? (lang === 'ar' ? 'مرفوض' : 'Rejected') : l.stage}
                                </span>
                              </div>

                              {l.note && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{l.note}</div>}

                              {l.rejected && (
                                <div
                                  style={{
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    background: '#fee2e2',
                                    color: '#991b1b',
                                    fontSize: 12.5,
                                    fontWeight: 600,
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 8,
                                    flexWrap: 'wrap',
                                  }}
                                >
                                  <span>
                                    ✕ {lang === 'ar' ? `سبب الرفض (${l.rejectedBy || l.owner || 'Cost Control Office'}):` : `Reason (${l.rejectedBy || l.owner || 'Cost Control Office'}):`}{' '}
                                    {l.rejectionReason || l.rejectReason || (lang === 'ar' ? 'تم الرفض من المشتريات' : 'Rejected by Purchasing')}
                                  </span>
                                  {onOrderAgain && (
                                    <button
                                      type="button"
                                      className="btn btn-primary"
                                      style={{ minHeight: 32, fontSize: 12, padding: '4px 12px' }}
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        onOrderAgain(l, c.branchId || branchFilter)
                                      }}
                                    >
                                      🔁 {lang === 'ar' ? 'اطلب تاني الآن' : 'Reorder This Item'}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        /* Single PO Breakdown */
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, padding: '10px 12px', background: '#fafafa', borderRadius: 10, border: '1px solid var(--border)', marginBottom: 12, fontSize: 13 }}>
                          <div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{lang === 'ar' ? 'المطلوب' : 'Ordered'}</div>
                            <strong>{c.ordered} {c.unit}</strong>
                          </div>
                          <div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{lang === 'ar' ? 'المستلم' : 'Received'}</div>
                            <strong>{c.received} {c.unit}</strong>
                          </div>
                          {c.supplier && (
                            <div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{lang === 'ar' ? 'المورد' : 'Supplier'}</div>
                              <strong>{c.supplier}</strong>
                            </div>
                          )}
                        </div>
                      )}

                      {noteInputOpen && (
                        <div className="card" style={{ background: 'var(--bg-subtle)', marginBottom: 10, padding: 10 }}>
                          <input
                            className="input"
                            style={{ width: '100%', marginBottom: 8 }}
                            placeholder={lang === 'ar' ? 'اكتب ملاحظة...' : 'Write a note...'}
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                          />
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              className="btn btn-primary"
                              style={{ minHeight: 32, fontSize: 12.5 }}
                              disabled={!noteText.trim()}
                              onClick={() => {
                                onAddOrderNote(c.id, noteText.trim())
                                setNoteText('')
                                setNoteInputOpen(false)
                              }}
                            >
                              Save note
                            </button>
                            <button className="btn btn-outline" style={{ minHeight: 32, fontSize: 12.5 }} onClick={() => setNoteInputOpen(false)}>
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ minHeight: 34, fontSize: 12.5 }}
                          onClick={() => onAskForUpdate(c.id, c.itemName)}
                        >
                          {lang === 'ar' ? 'اسأل على التحديث' : 'Ask for update'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ minHeight: 34, fontSize: 12.5 }}
                          onClick={() => setNoteInputOpen((v) => !v)}
                        >
                          📎 {lang === 'ar' ? 'إضافة ملاحظة' : 'Add note'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ minHeight: 34, fontSize: 12.5 }}
                          onClick={() => onNavigate('new_request')}
                        >
                          🔁 {lang === 'ar' ? 'طلب جديد' : 'New order'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // MANAGER "REVIEW REQUEST" WITH APPROVE CHECKBOXES & BATCH FOOD APPROVAL (Screenshot #1)
  if (role.id === 'manager') {
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">{lang === 'ar' ? 'مراجعة الطلب' : 'Review request'}</h1>
            <p className="page-subtitle">
              {branchName(branchFilter, lang)} · {lang === 'ar' ? 'الأكل يكمل عادي بينما غير الغذائي يتراجع' : 'Food can continue while uniforms & equipment are checked (WF02)'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {prs.map((pr) => {
            const foodLines = pr.lines.filter((l) => l.category === 'Food')
            const nonFoodLines = pr.lines.filter((l) => l.category !== 'Food')
            const checkedIds = foodLines.filter((l) => checkedFoodIds[l.lineId]).map((l) => l.lineId)
            const foodEstimate = foodLines
              .filter((l) => checkedFoodIds[l.lineId])
              .reduce((s, l) => s + l.qty * l.lastPaid, 0)

            return (
              <div key={pr.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18 }}>{pr.id} · Needed by {pr.neededBy}</h2>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Requester: {pr.requester} · {pr.reason}</div>
                  </div>
                </div>

                {foodLines.length > 0 && (
                  <div className="card" style={{ background: 'var(--bg-subtle)', marginBottom: 12 }}>
                    <div style={{ fontWeight: 700, marginBottom: 8 }}>Food items ({foodLines.length})</div>
                    {foodLines.map((l) => (
                      <div key={l.lineId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                        <div className="item-cell">
                          <div className="item-thumb">{l.emoji}</div>
                          <div>
                            <div style={{ fontWeight: 700 }}>{lang === 'ar' ? l.itemNameAr : l.itemName}</div>
                            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                              {l.qty} {l.unit}{canSeePrices ? ` · Last supply · EGP ${l.lastPaid}/${l.baseUnit || l.unit}` : ''}
                            </div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'end' }}>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13.5, cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={!!checkedFoodIds[l.lineId]}
                              onChange={(e) => setCheckedFoodIds((p) => ({ ...p, [l.lineId]: e.target.checked }))}
                            />
                            Approve need
                          </label>
                          {canSeePrices && (
                            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
                              Est. EGP {(l.qty * (/case\s*\(24/i.test(l.unit) ? 24 : /box\s*\(12/i.test(l.unit) ? 12 : 1) * l.lastPaid).toLocaleString()}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {nonFoodLines.map((l) => (
                  <div key={l.lineId} className="card" style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div className="item-cell">
                      <div className="item-thumb">{l.emoji}</div>
                      <div>
                        <div style={{ fontWeight: 700 }}>{l.itemName} · {l.qty} {l.unit}</div>
                        <span className="pill pill-amber" style={{ marginTop: 4 }}>{l.stage}</span>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>Assigned to: {l.owner} · {l.due}</div>
                      </div>
                    </div>
                    {canSeePrices && (
                      <div style={{ textAlign: 'end' }}>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Estimate</div>
                        <strong>EGP {(l.qty * (/case\s*\(24/i.test(l.unit) ? 24 : /box\s*\(12/i.test(l.unit) ? 12 : 1) * l.lastPaid).toLocaleString()}</strong>
                      </div>
                    )}
                  </div>
                ))}

                {foodLines.length > 0 && (
                  <>
                    {canSeePrices && (
                      <div className="card" style={{ background: 'var(--bg-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <div>
                          <strong>Food estimate</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Estimates are not supplier quotes.</div>
                        </div>
                        <strong style={{ fontSize: 18 }}>EGP {foodEstimate.toLocaleString()}</strong>
                      </div>
                    )}
                    <div className="notice notice-gray" style={{ marginBottom: 12 }}>
                      <span>Food can continue while uniforms & equipment are checked.</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <button
                        className="btn btn-primary btn-lg btn-full"
                        disabled={checkedIds.length === 0}
                        onClick={() => onApproveFoodBatch(pr.id, checkedIds)}
                      >
                        Approve food needs ({checkedIds.length})
                      </button>
                      <button
                        className="btn btn-outline btn-lg btn-full"
                        onClick={() => {
                          setClarifyPrId(pr.id)
                          setClarifyNote('')
                        }}
                      >
                        Return for clarification
                      </button>
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>

        {clarifyPrId && (
          <div className="modal-backdrop" onClick={() => setClarifyPrId(null)}>
            <div className="modal-box" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ marginTop: 0 }}>Return {clarifyPrId} for clarification</h2>
              <textarea
                className="textarea"
                placeholder="What needs to be clarified by the requester?"
                value={clarifyNote}
                onChange={(e) => setClarifyNote(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
                <button className="btn btn-outline" onClick={() => setClarifyPrId(null)}>Cancel</button>
                <button
                  className="btn btn-primary"
                  disabled={!clarifyNote.trim()}
                  onClick={() => {
                    onReturnPRForClarification(clarifyPrId, clarifyNote.trim())
                    setClarifyPrId(null)
                  }}
                >
                  Send back to requester
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  const approvedReadyCount = prs.reduce(
    (sum, pr) => sum + pr.lines.filter((l) => l.needApproved && !l.rejected).length,
    0
  )

  const sortedFilteredPrs = [...prs]
    .filter((pr) => !isBuyerRole || reqBranchFilter === 'all' || pr.branchId === reqBranchFilter)
    .sort((a, b) => {
      const aPending = a.lines.some((l) => !l.needApproved && !l.rejected) ? 1 : 0
      const bPending = b.lines.some((l) => !l.needApproved && !l.rejected) ? 1 : 0
      return bPending - aPending
    })

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {role.id === 'owner'
              ? (lang === 'ar' ? 'الطلبات وأوامر الشراء' : 'Branch Requests & Orders')
              : role.id === 'receiving' || role.id === 'cost_control'
              ? (lang === 'ar' ? 'الطلبات الواردة من الفروع' : 'Requests')
              : (lang === 'ar' ? 'طلباتي' : 'Branch Requests (PRs)')}
          </h1>
          <p className="page-subtitle">
            {role.id === 'owner'
              ? 'Read-only executive view of branch requests.'
              : 'Review stock vs requested quantities, approve items, then open Purchasing to send to suppliers.'}
          </p>
        </div>
        {isBuyerRole && (
          <button
            type="button"
            className="btn btn-primary"
            style={{ minHeight: 36, fontSize: 13 }}
            onClick={() => onNavigate('purchasing')}
          >
            {lang === 'ar'
              ? `فتح المشتريات (${approvedReadyCount}) ←`
              : `Open Purchasing (${approvedReadyCount}) →`}
          </button>
        )}
      </div>

      {isBuyerRole && (
        <div className="seg-group" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`seg-btn ${reqBranchFilter === 'all' ? 'active' : ''}`}
            onClick={() => setReqBranchFilter('all')}
          >
            {lang === 'ar' ? 'كل المطاعم' : 'All Restaurants'} ({prs.length})
          </button>
          {BRANCHES.map((b) => {
            const count = prs.filter((p) => p.branchId === b.id).length
            const pending = prs
              .filter((p) => p.branchId === b.id)
              .reduce((s, p) => s + p.lines.filter((l) => !l.needApproved && !l.rejected).length, 0)
            return (
              <button
                key={b.id}
                type="button"
                className={`seg-btn ${reqBranchFilter === b.id ? 'active' : ''}`}
                onClick={() => setReqBranchFilter(b.id)}
              >
                {lang === 'ar' ? b.nameAr : b.name} ({count}
                {pending > 0 ? ` · ${pending} new` : ''})
              </button>
            )
          })}
        </div>
      )}

      {sortedFilteredPrs.length === 0 && (
        <div className="card">
          <div className="notice notice-green">
            <CheckCircle2 size={18} />
            <span>
              {lang === 'ar'
                ? 'لا توجد طلبات بانتظار الموافقة حالياً.'
                : 'No pending requests waiting for approval right now.'}
            </span>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {sortedFilteredPrs.map((pr) => {
          const foodTotal = pr.lines.filter((l) => l.category === 'Food').reduce((s, l) => s + l.qty * l.lastPaid, 0)
          const drinksTotal = pr.lines.filter((l) => l.category === 'Drinks').reduce((s, l) => s + l.qty * l.lastPaid, 0)
          const nonFoodTotal = pr.lines.filter((l) => l.category !== 'Food' && l.category !== 'Drinks').reduce((s, l) => s + l.qty * l.lastPaid, 0)
          return (
            <div key={pr.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>
                    {pr.id} · {branchName(pr.branchId, lang)}
                  </h2>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    Needed by {pr.neededBy} · Requester: {pr.requester} · {pr.reason}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  {canSeePrices && foodTotal > 0 && (
                    <span className="pill pill-green">Food est: EGP {foodTotal.toLocaleString()}</span>
                  )}
                  {canSeePrices && drinksTotal > 0 && (
                    <span className="pill pill-green">Drinks est: EGP {drinksTotal.toLocaleString()}</span>
                  )}
                  {canSeePrices && nonFoodTotal > 0 && (
                    <span className="pill pill-amber">Non-food est: EGP {nonFoodTotal.toLocaleString()}</span>
                  )}
                  {(role.id === 'receiving' || role.id === 'cost_control') &&
                    onEscalateToOwner &&
                    pr.lines.some((l) => !l.needApproved && !l.rejected && !l.escalatedToOwner) && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ minHeight: 32, fontSize: 12, borderColor: '#f59e0b', color: '#92400e', background: '#fffbeb' }}
                        onClick={() => onEscalateToOwner(pr.id, '__ALL__')}
                      >
                        📤 {lang === 'ar' ? 'إرسال الطلب للمالك' : 'Send Order to Owner'}
                      </button>
                    )}
                  {role.canRequestReport && (
                    <button
                      className="btn btn-outline"
                      style={{ minHeight: 32, fontSize: 12 }}
                      onClick={() => {
                        setReportModalPr(pr)
                        setReportNote('')
                      }}
                    >
                      Request report
                    </button>
                  )}
                </div>
              </div>

              <div className="table-wrap desktop-only-table">
                <table>
                  <thead>
                    <tr>
                      <th>{lang === 'ar' ? 'الصنف والتفاصيل' : 'Item & Details'}</th>
                      <th>{lang === 'ar' ? 'المخزون الحالي' : 'In Stock'}</th>
                      <th>{lang === 'ar' ? 'الكمية المطلوبة' : 'Order Qty'}</th>
                      {canSeePrices && <th>{lang === 'ar' ? 'آخر سعر' : 'Last paid'}</th>}
                      {canSeePrices && <th>{lang === 'ar' ? 'التقدير' : 'Estimate'}</th>}
                      <th>{lang === 'ar' ? 'الحالة' : 'Approval / Stage'}</th>
                      <th>{lang === 'ar' ? 'الإجراء' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pr.lines.map((l) => {
                      const fallbackPoster = state.posterSnapshot?.branches?.[pr.branchId]?.items?.find(
                        (p) => `POS-${pr.branchId}-${p.poster_id}` === l.itemId || p.name.toLowerCase() === l.itemName?.toLowerCase()
                      )
                      const curatedFallback = CURATED_CATALOG.find(
                        (c) => c.id === l.itemId || c.name.toLowerCase() === l.itemName?.toLowerCase()
                      )
                      const linePhoto = l.photo || curatedFallback?.branchPhotos?.[pr.branchId] || curatedFallback?.photo || null
                      const stockVal = l.inStock !== undefined && l.inStock !== null ? l.inStock : (fallbackPoster?.poster_stock ?? '—')
                      return (
                      <tr key={l.lineId}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <button
                              type="button"
                              onClick={() => setZoomedReqLine({ ...l, photo: linePhoto, stockVal, branchId: pr.branchId })}
                              title={lang === 'ar' ? 'اضغط لتكبير الصورة والتفاصيل' : 'Click to enlarge photo & item details'}
                              style={{
                                width: 52,
                                height: 52,
                                borderRadius: 10,
                                border: '1.5px solid var(--border)',
                                background: '#f4f7f3',
                                padding: 0,
                                overflow: 'hidden',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                flexShrink: 0,
                              }}
                            >
                              {linePhoto ? (
                                <img src={linePhoto} alt={l.itemName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              ) : (
                                <span style={{ fontSize: 24 }}>{l.emoji || '📦'}</span>
                              )}
                            </button>
                            <div>
                              <strong style={{ fontSize: 14 }}>{lang === 'ar' ? l.itemNameAr || l.itemName : l.itemName}</strong>
                              {l.isReorder && (
                                <span
                                  className="pill pill-amber"
                                  style={{ marginInlineStart: 6, fontSize: 10.5, padding: '2px 7px', fontWeight: 700 }}
                                >
                                  {lang === 'ar'
                                    ? `🔁 إعادة طلب · كان غير متوفر (${l.previousPoId || 'طلب سابق'})`
                                    : `🔁 Re-order · Was Not Available (${l.previousPoId || 'prev. PO'})`}
                                </span>
                              )}
                              {l.priority === 'Urgent' && (
                                <span className="pill pill-red" style={{ marginInlineStart: 6, fontSize: 10.5, padding: '1px 6px' }}>
                                  {lang === 'ar' ? 'عاجل' : 'Urgent'}
                                </span>
                              )}
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                                {l.category || 'Item'}{l.spec ? ` · ${l.spec}` : ''}{l.previousSupplier ? ` · ${lang === 'ar' ? 'المورد السابق:' : 'Prev. supplier:'} ${l.previousSupplier}` : ''}{l.note ? ` · 📝 ${l.note}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td><span className="pill pill-gray">{stockVal} {l.baseUnit || (/case|box/i.test(l.unit) ? 'pcs' : l.unit)}</span></td>
                        <td>
                          <strong>{l.qty} {l.unit}</strong>
                          {/case\s*\(24/i.test(l.unit) && (
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>= {Number((l.qty * 24).toFixed(2))} pcs</div>
                          )}
                          {/box\s*\(12/i.test(l.unit) && (
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>= {Number((l.qty * 12).toFixed(2))} pcs</div>
                          )}
                        </td>
                        {canSeePrices && <td>EGP {l.lastPaid}/{l.baseUnit || (/case|box/i.test(l.unit) ? 'pcs' : l.unit)}</td>}
                        {canSeePrices && <td><strong>EGP {(l.qty * (/case\s*\(24/i.test(l.unit) ? 24 : /box\s*\(12/i.test(l.unit) ? 12 : 1) * l.lastPaid).toLocaleString()}</strong></td>}
                        <td>
                          <span className={`pill ${l.rejected ? 'pill-red' : l.needApproved ? 'pill-green' : 'pill-amber'}`}>
                            {l.rejected
                              ? lang === 'ar'
                                ? `مرفوض من ${l.rejectedBy || l.owner || 'مكتب مراقبة التكاليف'}`
                                : `Rejected by ${l.rejectedBy || l.owner || 'Cost Control Office'}`
                              : l.ownerApproved && l.needApproved
                              ? lang === 'ar' ? '✓ موافقة المالك' : '✓ Approved by Owner'
                              : l.needApproved
                              ? lang === 'ar' ? 'تمت الموافقة' : l.stage
                              : lang === 'ar' ? 'بانتظار المراجعة' : l.stage}
                          </span>
                          {l.rejected && l.rejectionReason && (
                            <div style={{ fontSize: 11.5, color: '#b42318', marginTop: 4, fontWeight: 600 }}>
                              {l.rejectionReason}
                            </div>
                          )}
                        </td>
                        <td>
                          {!l.needApproved && !l.rejected && !l.escalatedToOwner && role.canApproveNeed ? (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                className="btn btn-primary"
                                style={{ minHeight: 32, fontSize: 12 }}
                                onClick={() => onApproveNeed(pr.id, l.lineId)}
                              >
                                <CheckCircle2 size={14} />{' '}
                                {lang === 'ar' ? 'موافقة' : 'Approve need'}
                              </button>
                              {(role.id === 'receiving' || role.id === 'cost_control') && onEscalateToOwner && (
                                <button
                                  className="btn btn-outline"
                                  style={{ minHeight: 32, fontSize: 12, borderColor: '#f59e0b', color: '#92400e', background: '#fffbeb' }}
                                  onClick={() => onEscalateToOwner(pr.id, l.lineId)}
                                >
                                  📤 {lang === 'ar' ? 'إرسال للمالك' : 'Send to Owner'}
                                </button>
                              )}
                              {onRejectNeed && (
                                <button
                                  className="btn btn-danger-outline"
                                  style={{ minHeight: 32, fontSize: 12 }}
                                  onClick={() => {
                                    setRejectPreset('Not needed / sufficient stock')
                                    setRejectCustom('')
                                    setRejectTarget({ prId: pr.id, lineId: l.lineId, itemName: l.itemName })
                                  }}
                                >
                                  ✕ {lang === 'ar' ? 'رفض' : 'Reject'}
                                </button>
                              )}
                            </div>
                          ) : l.escalatedToOwner && !l.needApproved && !l.rejected ? (
                            role.id === 'owner' ? (
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button
                                  className="btn btn-primary"
                                  style={{ minHeight: 32, fontSize: 12 }}
                                  onClick={() => onApproveNeed(pr.id, l.lineId)}
                                >
                                  <CheckCircle2 size={14} /> {lang === 'ar' ? 'موافقة المالك' : 'Owner Approve'}
                                </button>
                                {onRejectNeed && (
                                  <button
                                    className="btn btn-danger-outline"
                                    style={{ minHeight: 32, fontSize: 12 }}
                                    onClick={() => {
                                      setRejectPreset('Not needed / sufficient stock')
                                      setRejectCustom('')
                                      setRejectTarget({ prId: pr.id, lineId: l.lineId, itemName: l.itemName })
                                    }}
                                  >
                                    ✕ {lang === 'ar' ? 'رفض' : 'Reject'}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="pill pill-amber" style={{ fontSize: 12 }}>
                                {lang === 'ar' ? 'بانتظار موافقة المالك' : 'Pending Owner Approval'}
                              </span>
                            )
                          ) : l.rejected ? (
                            <div>
                              <span className="pill pill-red" style={{ fontSize: 12 }}>
                                ✕ {lang === 'ar' ? 'مرفوض' : 'Rejected'}
                              </span>
                              {l.rejectionReason && (
                                <div style={{ fontSize: 11.5, color: '#b42318', marginTop: 4 }}>
                                  {l.rejectionReason}
                                </div>
                              )}
                              {onOrderAgain && !isBuyerRole && role.id !== 'owner' && role.id !== 'cost_control' && (
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  style={{ minHeight: 28, fontSize: 11.5, padding: '2px 10px', marginTop: 6 }}
                                  onClick={() => onOrderAgain(l, pr.branchId)}
                                >
                                  🔁 {lang === 'ar' ? 'اطلب تاني' : 'Order Again'}
                                </button>
                              )}
                            </div>
                          ) : l.needApproved ? (
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                              <span className="pill pill-green" style={{ fontSize: 12 }}>
                                <CheckCircle2 size={13} />{' '}
                                {role.id === 'owner'
                                  ? lang === 'ar' ? 'تمت موافقة مكتب مراقبة التكاليف' : 'Approved by Cost Control Office'
                                  : lang === 'ar' ? 'تمت الموافقة' : 'Approved'}
                              </span>
                              {role.canApproveNeed && onRejectNeed && (
                                <button
                                  className="btn btn-danger-outline"
                                  style={{ minHeight: 28, fontSize: 11.5, padding: '2px 8px' }}
                                  onClick={() => {
                                    setRejectPreset('Not needed / sufficient stock')
                                    setRejectCustom('')
                                    setRejectTarget({ prId: pr.id, lineId: l.lineId, itemName: l.itemName })
                                  }}
                                >
                                  ✕ {lang === 'ar' ? 'رفض' : 'Reject'}
                                </button>
                              )}
                            </div>
                          ) : role.canApprovePrice && !l.priceApproved && (l.stage === 'Price review' || l.escalatedToOwner) ? (
                            <button
                              className="btn btn-outline"
                              style={{ minHeight: 32, fontSize: 12 }}
                              onClick={() => onNavigate('price_review', l.lineId)}
                            >
                              {lang === 'ar' ? 'مراجعة السعر' : 'Review price'}
                            </button>
                          ) : (
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {role.id === 'owner'
                                ? lang === 'ar' ? 'بانتظار مكتب مراقبة التكاليف' : 'Pending Cost Control Office'
                                : lang === 'ar' ? 'بانتظار الموافقة' : 'Awaiting approval'}
                            </span>
                          )}
                        </td>
                      </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile-friendly zero-scroll cards for Requests (Mohamed Noman & Reviewers) */}
              <div className="mobile-only-cards">
                {pr.lines.map((l) => {
                  const fallbackPoster = state.posterSnapshot?.branches?.[pr.branchId]?.items?.find(
                    (p) => `POS-${pr.branchId}-${p.poster_id}` === l.itemId || p.name.toLowerCase() === l.itemName?.toLowerCase()
                  )
                  const curatedFallback = CURATED_CATALOG.find(
                    (c) => c.id === l.itemId || c.name.toLowerCase() === l.itemName?.toLowerCase()
                  )
                  const linePhoto = l.photo || curatedFallback?.branchPhotos?.[pr.branchId] || curatedFallback?.photo || null
                  const stockVal = l.inStock !== undefined && l.inStock !== null ? l.inStock : (fallbackPoster?.poster_stock ?? '—')
                  const packMult = /case\s*\(24/i.test(l.unit) ? 24 : /box\s*\(12/i.test(l.unit) ? 12 : 1
                  const baseU = l.baseUnit || (/case|box/i.test(l.unit) ? 'pcs' : l.unit)
                  return (
                    <div
                      key={`mob-${l.lineId}`}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        padding: 12,
                        background: '#ffffff',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                          <button
                            type="button"
                            onClick={() => setZoomedReqLine({ ...l, photo: linePhoto, stockVal, branchId: pr.branchId })}
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: 10,
                              border: '1.5px solid var(--border)',
                              background: '#f4f7f3',
                              padding: 0,
                              overflow: 'hidden',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {linePhoto ? (
                              <img src={linePhoto} alt={l.itemName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <span style={{ fontSize: 22 }}>{l.emoji || '📦'}</span>
                            )}
                          </button>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: 14, wordBreak: 'break-word' }}>
                              {lang === 'ar' ? translateProductNameAr(l.itemNameAr || l.itemName) : l.itemName}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                              {l.category || 'Item'}
                              {l.isReorder && ` · 🔁 Re-order (${l.previousPoId || ''})`}
                              {l.priority === 'Urgent' && ' · 🔴 Urgent'}
                            </div>
                          </div>
                        </div>
                        <span className={`pill ${l.rejected ? 'pill-red' : l.needApproved ? 'pill-green' : 'pill-amber'}`} style={{ flexShrink: 0, fontSize: 11 }}>
                          {l.rejected
                            ? (lang === 'ar' ? `مرفوض (${l.rejectedBy || 'مرفوض'})` : `Rejected (${l.rejectedBy || l.owner || 'Rejected'})`)
                            : l.ownerApproved && l.needApproved
                            ? (lang === 'ar' ? '✓ موافقة المالك' : '✓ Approved by Owner')
                            : l.needApproved
                            ? (lang === 'ar' ? 'موافق' : l.stage)
                            : (lang === 'ar' ? 'مراجعة' : l.stage)}
                        </span>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: canSeePrices ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)', gap: 6, background: '#f7faf7', padding: '8px 10px', borderRadius: 8, fontSize: 12 }}>
                        <div>
                          <div style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>{lang === 'ar' ? 'المخزون' : 'In Stock'}</div>
                          <strong>{Number(Number(stockVal || 0).toFixed(2))} {baseU}</strong>
                        </div>
                        <div>
                          <div style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>{lang === 'ar' ? 'المطلوب' : 'Order Qty'}</div>
                          <strong>{l.qty} {l.unit}</strong>
                        </div>
                        {canSeePrices && (
                          <div>
                            <div style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>{lang === 'ar' ? 'التقدير' : 'Estimate'}</div>
                            <strong>EGP {(l.qty * packMult * l.lastPaid).toLocaleString()}</strong>
                          </div>
                        )}
                      </div>

                      {!l.needApproved && !l.rejected && !l.escalatedToOwner && role.canApproveNeed && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ flex: 1, justifyContent: 'center', minHeight: 38, fontSize: 13 }}
                            onClick={() => onApproveNeed(pr.id, l.lineId)}
                          >
                            <CheckCircle2 size={15} /> {lang === 'ar' ? 'موافقة' : 'Approve need'}
                          </button>
                          {(role.id === 'receiving' || role.id === 'cost_control') && onEscalateToOwner && (
                            <button
                              type="button"
                              className="btn btn-outline"
                              style={{ flex: 1, justifyContent: 'center', minHeight: 38, fontSize: 13, borderColor: '#f59e0b', color: '#92400e', background: '#fffbeb' }}
                              onClick={() => onEscalateToOwner(pr.id, l.lineId)}
                            >
                              📤 {lang === 'ar' ? 'إرسال للمالك' : 'Send to Owner'}
                            </button>
                          )}
                          {onRejectNeed && (
                            <button
                              type="button"
                              className="btn btn-danger-outline"
                              style={{ flex: 1, justifyContent: 'center', minHeight: 38, fontSize: 13 }}
                              onClick={() => {
                                setRejectPreset('Not needed / sufficient stock')
                                setRejectCustom('')
                                setRejectTarget({ prId: pr.id, lineId: l.lineId, itemName: l.itemName })
                              }}
                            >
                              ✕ {lang === 'ar' ? 'رفض' : 'Reject'}
                            </button>
                          )}
                        </div>
                      )}

                      {l.escalatedToOwner && !l.needApproved && !l.rejected && role.id === 'owner' && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ flex: 1, justifyContent: 'center', minHeight: 38, fontSize: 13 }}
                            onClick={() => onApproveNeed(pr.id, l.lineId)}
                          >
                            <CheckCircle2 size={15} /> {lang === 'ar' ? 'موافقة المالك' : 'Owner Approve'}
                          </button>
                          {onRejectNeed && (
                            <button
                              type="button"
                              className="btn btn-danger-outline"
                              style={{ flex: 1, justifyContent: 'center', minHeight: 38, fontSize: 13 }}
                              onClick={() => {
                                setRejectPreset('Not needed / sufficient stock')
                                setRejectCustom('')
                                setRejectTarget({ prId: pr.id, lineId: l.lineId, itemName: l.itemName })
                              }}
                            >
                              ✕ {lang === 'ar' ? 'رفض' : 'Reject'}
                            </button>
                          )}
                        </div>
                      )}

                      {l.needApproved && !l.rejected && role.canApproveNeed && onRejectNeed && (
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-danger-outline"
                            style={{ minHeight: 32, fontSize: 12, padding: '4px 12px' }}
                            onClick={() => {
                              setRejectPreset('Not needed / sufficient stock')
                              setRejectCustom('')
                              setRejectTarget({ prId: pr.id, lineId: l.lineId, itemName: l.itemName })
                            }}
                          >
                            ✕ {lang === 'ar' ? 'رفض' : 'Reject'}
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              {isBuyerRole && pr.lines.some((l) => l.needApproved) && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onNavigate('purchasing')}
                  >
                    Open Purchasing ({pr.lines.filter((l) => l.needApproved).length} approved) →
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {reportModalPr && (
        <div className="modal-backdrop" onClick={() => setReportModalPr(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>Request Report — {reportModalPr.id}</h2>
            <p className="page-subtitle" style={{ marginBottom: 12 }}>
              Assigns a report / verification task to Cost Control Office & Cost Control for {branchName(reportModalPr.branchId, lang)}.
            </p>
            <textarea
              className="textarea"
              placeholder="What should Cost Control Office verify or report on this request?"
              value={reportNote}
              onChange={(e) => setReportNote(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
              <button className="btn btn-outline" onClick={() => setReportModalPr(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                disabled={!reportNote.trim()}
                onClick={() => {
                  onRequestReport(reportModalPr.id, reportModalPr.branchId, reportNote.trim())
                  setReportModalPr(null)
                }}
              >
                Send report request
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Enlarged Photo & Item Details Modal for Cost Control Office */}
      {zoomedReqLine && (
        <div className="modal-backdrop" onClick={() => setZoomedReqLine(null)}>
          <div className="modal-box" style={{ maxWidth: 480, padding: 0, overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ width: '100%', maxHeight: 340, background: '#f4f7f3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {zoomedReqLine.photo ? (
                <img src={zoomedReqLine.photo} alt={zoomedReqLine.itemName} style={{ width: '100%', maxHeight: 340, objectFit: 'contain' }} />
              ) : (
                <span style={{ fontSize: 78, padding: 36 }}>{zoomedReqLine.emoji || '📦'}</span>
              )}
            </div>
            <div style={{ padding: 18 }}>
              <strong style={{ fontSize: 18, color: '#0e3a2a', display: 'block' }}>
                {lang === 'ar' ? zoomedReqLine.itemNameAr || zoomedReqLine.itemName : zoomedReqLine.itemName}
              </strong>
              {zoomedReqLine.itemNameAr && zoomedReqLine.itemNameAr !== zoomedReqLine.itemName && (
                <div style={{ fontSize: 13, color: '#526359', marginTop: 2 }}>
                  {lang === 'ar' ? zoomedReqLine.itemName : zoomedReqLine.itemNameAr}
                </div>
              )}
              <div style={{ fontSize: 12.5, color: '#526359', marginTop: 6 }}>
                {zoomedReqLine.category || 'Item'} {zoomedReqLine.spec ? `· ${zoomedReqLine.spec}` : ''} · {branchName(zoomedReqLine.branchId, lang)}
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                <span className="pill pill-gray">
                  {lang === 'ar' ? 'المخزون:' : 'In Stock:'} {Number(Number(zoomedReqLine.stockVal || 0).toFixed(2))} {zoomedReqLine.unit}
                </span>
                <span className="pill pill-green">
                  {lang === 'ar' ? 'المطلوب:' : 'Ordered:'} {zoomedReqLine.qty} {zoomedReqLine.unit}
                </span>
                {zoomedReqLine.priority === 'Urgent' && (
                  <span className="pill pill-red">{lang === 'ar' ? 'عاجل' : 'Urgent'}</span>
                )}
              </div>
              {zoomedReqLine.note && (
                <div className="notice notice-amber" style={{ marginTop: 10, fontSize: 13 }}>
                  📝 {zoomedReqLine.note}
                </div>
              )}
              <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-primary" onClick={() => setZoomedReqLine(null)}>
                  {lang === 'ar' ? 'إغلاق' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {rejectTarget && (
        <div className="modal-backdrop" onClick={() => setRejectTarget(null)}>
          <div className="modal-box" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, color: '#b42318' }}>
              {lang === 'ar' ? 'رفض الطلب' : 'Reject Request'} — {rejectTarget.itemName}
            </h3>
            <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block', marginBottom: 6 }}>
              {lang === 'ar' ? 'اختر سبب الرفض *' : 'Select Rejection Reason *'}
            </label>
            <select
              className="input"
              style={{ width: '100%', marginBottom: 12 }}
              value={rejectPreset}
              onChange={(e) => setRejectPreset(e.target.value)}
            >
              <option value="Not needed / sufficient stock">
                {lang === 'ar' ? 'غير مطلوب / المخزون كافٍ' : 'Not needed / sufficient stock'}
              </option>
              <option value="Wrong item / specification">
                {lang === 'ar' ? 'صنف أو مواصفات غير صحيحة' : 'Wrong item / specification'}
              </option>
              <option value="Over budget / too expensive">
                {lang === 'ar' ? 'السعر مرتفع / خارج الميزانية' : 'Over budget / too expensive'}
              </option>
              <option value="Duplicate request">
                {lang === 'ar' ? 'طلب مكرر' : 'Duplicate request'}
              </option>
              <option value="Other">
                {lang === 'ar' ? 'سبب آخر (كتابة يدوية)' : 'Other (write manually)'}
              </option>
            </select>
            <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block', marginBottom: 6 }}>
              {lang === 'ar' ? 'أو اكتب السبب يدوياً' : 'Or write reason manually'}
            </label>
            <textarea
              className="input"
              rows={3}
              style={{ width: '100%', marginBottom: 14 }}
              placeholder={lang === 'ar' ? 'اكتب تفاصيل الرفض هنا...' : 'Enter rejection reason...'}
              value={rejectCustom}
              onChange={(e) => setRejectCustom(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setRejectTarget(null)}>
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: '#b42318', borderColor: '#b42318' }}
                onClick={() => {
                  const reason = rejectCustom.trim()
                    ? rejectPreset !== 'Other'
                      ? `${rejectPreset} — ${rejectCustom.trim()}`
                      : rejectCustom.trim()
                    : rejectPreset
                  if (onRejectNeed) {
                    onRejectNeed(rejectTarget.prId, rejectTarget.lineId, reason)
                  }
                  setRejectTarget(null)
                }}
              >
                ✕ {lang === 'ar' ? 'تأكيد الرفض' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function TransfersView({ state, branchFilter, role, lang, onCreateTransfer, onAcceptTransfer }) {
  const isBranchLocked = Boolean(branchFilter && branchFilter !== 'all' && role?.id !== 'owner' && role?.id !== 'receiving' && role?.id !== 'cost_control')
  const [direction, setDirection] = useState('incoming') // 'incoming' = my branch receives (Dest locked); 'outgoing' = my branch sends (Source locked)
  const isDestLocked = isBranchLocked && direction === 'incoming'
  const isSourceLocked = isBranchLocked && direction === 'outgoing'
  const isAutoReceive = isDestLocked

  const initialDest = isDestLocked ? branchFilter : 'saigon'
  const initialSource = isSourceLocked ? branchFilter : (BRANCHES.find((b) => b.id !== initialDest) || BRANCHES[0]).id

  const [source, setSource] = useState(initialSource)
  const [dest, setDest] = useState(initialDest)
  const [type, setType] = useState('Loan')
  const [itemName, setItemName] = useState('Espresso beans')
  const [qty, setQty] = useState('2')
  const [unit, setUnit] = useState('kg')

  useEffect(() => {
    if (!isBranchLocked || !branchFilter) return
    if (direction === 'incoming') {
      setDest(branchFilter)
      setSource((prev) => (prev === branchFilter ? (BRANCHES.find((b) => b.id !== branchFilter) || BRANCHES[0]).id : prev))
    } else {
      setSource(branchFilter)
      setDest((prev) => (prev === branchFilter ? (BRANCHES.find((b) => b.id !== branchFilter) || BRANCHES[0]).id : prev))
    }
  }, [isBranchLocked, branchFilter, direction])

  const handleSwapDirection = () => {
    const nextDir = direction === 'incoming' ? 'outgoing' : 'incoming'
    setDirection(nextDir)
    const oldSrc = source
    setSource(dest)
    setDest(oldSrc)
  }

  // Smart Transfer (Text / Photo) modal state
  const [showSmartModal, setShowSmartModal] = useState(false)
  const [smartText, setSmartText] = useState('')
  const [smartPhotoUrl, setSmartPhotoUrl] = useState('')
  const [smartPhotoName, setSmartPhotoName] = useState('')
  const [parsedRows, setParsedRows] = useState([])

  const allCatalogNames = React.useMemo(() => {
    const map = new Map()
    const branchSnap = state.posterSnapshot?.branches?.[source]?.items || []
    for (const it of [...CURATED_CATALOG, ...branchSnap]) {
      if (it?.name && !map.has(it.name.toLowerCase())) {
        map.set(it.name.toLowerCase(), { name: it.name, nameAr: it.nameAr || it.name, unit: it.unit || 'pcs' })
      }
    }
    return Array.from(map.values())
  }, [state.posterSnapshot, source])

  const parseTransferTextToRows = (rawText) => {
    const lines = String(rawText || '')
      .split(/\r?\n|[;،]+|,(?!\d)/)
      .map((l) => l.trim())
      .filter(Boolean)
    return lines.map((rawLine, idx) => {
      const asciiLine = normalizeArabicDigits(rawLine)
      const qtyMatch = asciiLine.match(/(\d+(?:[.,]\d+)?)/)
      const parsedQty = qtyMatch ? Number(qtyMatch[1].replace(',', '.')) : 1
      let detectedUnit = ''
      if (/\b(kg|kilo)\b|كيلو|كجم/i.test(asciiLine)) detectedUnit = 'kg'
      else if (/\b(l|lt|ltr|liter|litre)\b|لتر/i.test(asciiLine)) detectedUnit = 'L'
      else if (/\b(box|boxes)\b|صندوق/i.test(asciiLine)) detectedUnit = 'box (12 pcs)'
      else if (/\b(case|cases|carton)\b|كرتونة/i.test(asciiLine)) detectedUnit = 'case (24 pcs)'
      else if (/\b(pack|packs|bag)\b|كيس|عبوة/i.test(asciiLine)) detectedUnit = 'pack'

      const cleaned = asciiLine
        .toLowerCase()
        .replace(/(\d+(?:[.,]\d+)?)/g, ' ')
        .replace(/\b(kg|kilo|g|gr|l|lt|ltr|liter|litre|ml|pcs|pc|pack|packs|box|boxes|case|cases|carton|btl|bottle|bottles)\b/gi, ' ')
        .replace(/(كيلو|كجم|جم|جرام|لتر|مل|حبه|قطعه|علبه|كرتونه|صندوق|كيس|زجاجه|عبوه)/g, ' ')
        .replace(/[-:–—•*.,/()]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      const expanded = expandArabicQuery(cleaned)
      let bestMatch = null
      let bestScore = 0
      for (const it of allCatalogNames) {
        const nLow = normalizeSearchText(it.name)
        if (nLow === normalizeSearchText(cleaned)) {
          bestMatch = it
          bestScore = 100
          break
        }
        let score = 0
        if (cleaned && nLow.includes(normalizeSearchText(cleaned))) score += 50
        for (const term of expanded) {
          if (term.length >= 2 && nLow.includes(term)) score += 35
        }
        if (score > bestScore) {
          bestScore = score
          bestMatch = it
        }
      }
      return {
        id: `TRF-SMART-${Date.now()}-${idx}`,
        rawLine,
        itemName: bestMatch ? (lang === 'ar' ? translateProductNameAr(bestMatch.name) : bestMatch.name) : cleaned || rawLine,
        qty: String(parsedQty > 0 ? parsedQty : 1),
        unit: detectedUnit || bestMatch?.unit || 'pcs',
        matched: Boolean(bestMatch),
      }
    })
  }

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 className="page-title">
            {lang === 'ar' ? 'التحويلات والإعارات بين الفروع' : 'Transfers, Loans & Transport (TRF01–TRF08)'}
          </h1>
          <p className="page-subtitle">
            {lang === 'ar'
              ? 'الفرع المرسل يُسجل الخروج، والفرع المستلم يؤكد الاستلام الفعلي.'
              : 'Source custodian dispatches; destination receiver independently confirms actual arrival.'}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline order-smart-btn"
          onClick={() => setShowSmartModal(true)}
        >
          <Camera size={15} />
          <FileText size={15} />
          <span>{lang === 'ar' ? 'تحويل ذكي (نص / صورة)' : 'Smart Transfer (Text / Photo)'}</span>
        </button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span>{lang === 'ar' ? 'تحويل / إعارة جديدة بين الفروع' : 'New Inter-Branch Transfer / Loan'}</span>
          <button
            type="button"
            className="btn btn-outline"
            style={{ minHeight: 30, fontSize: 12, padding: '4px 10px' }}
            onClick={handleSwapDirection}
          >
            <ArrowRightLeft size={14} />{' '}
            {direction === 'incoming'
              ? lang === 'ar'
                ? 'تبديل: إرسال من فرعي'
                : 'Swap: Send from my branch'
              : lang === 'ar'
              ? 'تبديل: استلام لفرعي'
              : 'Swap: Receive to my branch'}
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10, alignItems: 'end' }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600 }}>
              {lang === 'ar' ? 'من فرع (المصدر)' : 'Source'}
              {isSourceLocked && <Lock size={11} style={{ marginInlineStart: 4, verticalAlign: 'middle', color: 'var(--primary)' }} />}
            </label>
            <select
              className="input"
              style={{ width: '100%', opacity: isSourceLocked ? 0.85 : 1, background: isSourceLocked ? '#f3f7f4' : undefined }}
              value={source}
              disabled={isSourceLocked}
              onChange={(e) => setSource(e.target.value)}
            >
              {BRANCHES.filter((b) => !isDestLocked || b.id !== dest).map((b) => (
                <option key={b.id} value={b.id}>{branchName(b.id, lang)}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600 }}>
              {lang === 'ar' ? 'إلى فرع (الوجهة)' : 'Destination'}
              {isDestLocked && <Lock size={11} style={{ marginInlineStart: 4, verticalAlign: 'middle', color: 'var(--primary)' }} />}
            </label>
            <select
              className="input"
              style={{ width: '100%', opacity: isDestLocked ? 0.85 : 1, background: isDestLocked ? '#f3f7f4' : undefined }}
              value={dest}
              disabled={isDestLocked}
              onChange={(e) => setDest(e.target.value)}
            >
              {BRANCHES.filter((b) => !isSourceLocked || b.id !== source).map((b) => (
                <option key={b.id} value={b.id}>{branchName(b.id, lang)}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600 }}>{lang === 'ar' ? 'النوع' : 'Type'}</label>
            <select className="input" style={{ width: '100%' }} value={type} onChange={(e) => setType(e.target.value)}>
              <option value="Loan">{lang === 'ar' ? 'إعارة مؤقتة' : 'Temporary Loan'}</option>
              <option value="Permanent transfer">{lang === 'ar' ? 'تحويل دائم' : 'Permanent Transfer'}</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600 }}>{lang === 'ar' ? 'الصنف' : 'Item'}</label>
            <input className="input" style={{ width: '100%' }} value={itemName} onChange={(e) => setItemName(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600 }}>{lang === 'ar' ? 'الكمية' : 'Qty'}</label>
            <input type="number" className="input" style={{ width: '100%' }} value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600 }}>{lang === 'ar' ? 'الوحدة' : 'Unit'}</label>
            <select className="input" style={{ width: '100%' }} value={unit} onChange={(e) => setUnit(e.target.value)}>
              {['kg', 'pcs', 'L', 'box (12 pcs)', 'case (24 pcs)', 'pack', 'carton'].map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
          <button
            className="btn btn-primary trf-dispatch-btn"
            disabled={source === dest || Number(qty) <= 0 || !itemName.trim()}
            onClick={() => onCreateTransfer({ sourceBranchId: source, destBranchId: dest, type, itemName: itemName.trim(), qty: Number(qty), unit, autoReceive: isAutoReceive })}
          >
            {isAutoReceive ? <CheckCircle2 size={16} /> : <Plus size={16} />}{' '}
            {isAutoReceive ? (lang === 'ar' ? 'تم الاستلام' : 'Received') : (lang === 'ar' ? 'إرسال' : 'Dispatch')}
          </button>
        </div>
        {source === dest && (
          <div style={{ fontSize: 12, color: 'var(--red-text)', marginTop: 6 }}>
            {lang === 'ar'
              ? 'لا يمكن أن يكون فرع المصدر وفرع الوجهة نفس المطعم.'
              : 'TRF01: Source and destination cannot be identical. (Same-warehouse use is an internal issue, not a transfer.)'}
          </div>
        )}
      </div>

      {showSmartModal && (
        <div className="modal-backdrop" onClick={() => setShowSmartModal(false)}>
          <div className="modal-box" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>
                {lang === 'ar' ? 'تحويل ذكي (نص أو صورة القائمة)' : 'Smart Transfer List (Text or Photo)'}
              </h2>
              <button type="button" className="btn btn-outline" style={{ padding: '4px 8px' }} onClick={() => setShowSmartModal(false)}>
                <X size={16} />
              </button>
            </div>
            <p className="page-subtitle" style={{ marginBottom: 12 }}>
              {lang === 'ar'
                ? 'الصق قائمة الأصناف المأخوذة من المطعم الآخر (سطر لكل صنف أو مفصولة بفاصلة) و/أو أرفق صورة الورقة — وسيتم تحويلها تلقائياً لبطاقات تحويل.'
                : 'Paste the list of items requested/taken from the other restaurant (one per line or comma-separated) and/or attach a photo — each item becomes a transfer line.'}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  {lang === 'ar' ? 'من فرع (المصدر)' : 'From (Source)'}
                  {isSourceLocked && <Lock size={11} style={{ marginInlineStart: 4, verticalAlign: 'middle', color: 'var(--primary)' }} />}
                </label>
                <select
                  className="input"
                  style={{ width: '100%', opacity: isSourceLocked ? 0.85 : 1, background: isSourceLocked ? '#f3f7f4' : undefined }}
                  value={source}
                  disabled={isSourceLocked}
                  onChange={(e) => setSource(e.target.value)}
                >
                  {BRANCHES.filter((b) => !isDestLocked || b.id !== dest).map((b) => (
                    <option key={b.id} value={b.id}>{branchName(b.id, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  {lang === 'ar' ? 'إلى فرع (الوجهة)' : 'To (Destination)'}
                  {isDestLocked && <Lock size={11} style={{ marginInlineStart: 4, verticalAlign: 'middle', color: 'var(--primary)' }} />}
                </label>
                <select
                  className="input"
                  style={{ width: '100%', opacity: isDestLocked ? 0.85 : 1, background: isDestLocked ? '#f3f7f4' : undefined }}
                  value={dest}
                  disabled={isDestLocked}
                  onChange={(e) => setDest(e.target.value)}
                >
                  {BRANCHES.filter((b) => !isSourceLocked || b.id !== source).map((b) => (
                    <option key={b.id} value={b.id}>{branchName(b.id, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>{lang === 'ar' ? 'النوع' : 'Type'}</label>
                <select className="input" style={{ width: '100%' }} value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="Loan">{lang === 'ar' ? 'إعارة مؤقتة' : 'Temporary Loan'}</option>
                  <option value="Permanent transfer">{lang === 'ar' ? 'تحويل دائم' : 'Permanent Transfer'}</option>
                </select>
              </div>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                {lang === 'ar' ? '١. أرفق صورة القائمة / البضاعة (اختياري):' : '1. Attach photo of list / items (optional):'}
              </label>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <label className="btn btn-outline" style={{ cursor: 'pointer' }}>
                  <Camera size={15} />
                  <span>{smartPhotoName || (lang === 'ar' ? 'اختر صورة أو صوّر بالكاميرا' : 'Choose or Take Photo')}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      setSmartPhotoName(file.name)
                      const reader = new FileReader()
                      reader.onload = () => setSmartPhotoUrl(String(reader.result || ''))
                      reader.readAsDataURL(file)
                    }}
                  />
                </label>
              </div>
              {smartPhotoUrl && (
                <div style={{ marginTop: 8 }}>
                  <img src={smartPhotoUrl} alt={smartPhotoName} style={{ maxHeight: 130, borderRadius: 8, border: '1px solid var(--border)' }} />
                </div>
              )}
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                {lang === 'ar' ? '٢. اكتب أو الصق الأصناف (سطر لكل صنف أو مفصولة بفاصلة):' : '2. Write or paste items (one per line or comma-separated):'}
              </label>
              <textarea
                className="textarea"
                rows={4}
                style={{ width: '100%', padding: '10px 12px', fontSize: 14, lineHeight: 1.5 }}
                placeholder={lang === 'ar' ? 'مثال:\n2 كيلو طماطم\n3 كولا, 1 صندوق تونيك' : 'Examples:\n2 kg tomato\n3 cola, 1 box tonic'}
                value={smartText}
                onChange={(e) => setSmartText(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={!smartText.trim()}
                  onClick={() => setParsedRows(parseTransferTextToRows(smartText))}
                >
                  {lang === 'ar' ? 'تحليل القائمة تلقائياً' : 'Parse List Automatically'}
                </button>
              </div>
            </div>

            {parsedRows.length > 0 && (
              <div style={{ marginBottom: 12, maxHeight: 240, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 10, padding: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                  {lang === 'ar' ? `تم التعرف على ${parsedRows.length} صنف:` : `Parsed ${parsedRows.length} item(s):`}
                </div>
                {parsedRows.map((pr, i) => (
                  <div key={pr.id} style={{ display: 'grid', gridTemplateColumns: '1fr 72px 110px 32px', gap: 6, alignItems: 'center', marginBottom: 6 }}>
                    <input
                      className="input"
                      value={pr.itemName}
                      onChange={(e) => setParsedRows((prev) => prev.map((x, j) => (j === i ? { ...x, itemName: e.target.value } : x)))}
                    />
                    <input
                      type="number"
                      className="input"
                      value={pr.qty}
                      onChange={(e) => setParsedRows((prev) => prev.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))}
                    />
                    <select
                      className="input"
                      value={pr.unit}
                      onChange={(e) => setParsedRows((prev) => prev.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))}
                    >
                      {Array.from(new Set([pr.unit, 'kg', 'pcs', 'L', 'box (12 pcs)', 'case (24 pcs)', 'pack', 'carton'])).map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ padding: '4px 6px', color: '#b91c1c' }}
                      onClick={() => setParsedRows((prev) => prev.filter((_, j) => j !== i))}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-outline" onClick={() => setShowSmartModal(false)}>
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={source === dest || (parsedRows.length === 0 && !smartPhotoUrl)}
                onClick={() => {
                  const list =
                    parsedRows.length > 0
                      ? parsedRows.filter((r) => r.itemName.trim() && Number(r.qty) > 0)
                      : [{ itemName: smartPhotoName || 'Photo Transfer List', qty: '1', unit: 'pcs' }]
                  list.forEach((r) => {
                    onCreateTransfer({
                      sourceBranchId: source,
                      destBranchId: dest,
                      type,
                      itemName: r.itemName.trim(),
                      qty: Number(r.qty),
                      unit: r.unit,
                      autoReceive: isAutoReceive,
                    })
                  })
                  setSmartText('')
                  setSmartPhotoUrl('')
                  setSmartPhotoName('')
                  setParsedRows([])
                  setShowSmartModal(false)
                }}
              >
                <CheckCircle2 size={15} />
                {isAutoReceive
                  ? lang === 'ar'
                    ? `تأكيد الاستلام (${parsedRows.length || 1})`
                    : `Mark All Received (${parsedRows.length || 1})`
                  : lang === 'ar'
                  ? `إرسال (${parsedRows.length || 1})`
                  : `Dispatch All (${parsedRows.length || 1})`}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{lang === 'ar' ? 'رقم التحويل' : 'ID'}</th>
              <th>{lang === 'ar' ? 'المسار' : 'Route'}</th>
              <th>{lang === 'ar' ? 'النوع' : 'Type'}</th>
              <th>{lang === 'ar' ? 'الصنف' : 'Item'}</th>
              <th>{lang === 'ar' ? 'المرسل / المستلم' : 'Dispatched / Received'}</th>
              <th>{lang === 'ar' ? 'موعد الإرجاع' : 'Return Due'}</th>
              <th>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th>{lang === 'ar' ? 'إجراء الوجهة' : 'Destination Action'}</th>
            </tr>
          </thead>
          <tbody>
            {(state.transfers || [])
              .filter((tr) => {
                const isExec = role?.id === 'owner' || role?.id === 'cost_control' || role?.id === 'receiving'
                if (branchFilter && branchFilter !== 'all') {
                  return tr.sourceBranchId === branchFilter || tr.destBranchId === branchFilter
                }
                return isExec
              })
              .map((tr) => (
              <tr key={tr.id}>
                <td><strong>{tr.id}</strong></td>
                <td><ArrowRightLeft size={14} style={{ marginInlineEnd: 5 }} />{branchName(tr.sourceBranchId, lang)} → {branchName(tr.destBranchId, lang)}</td>
                <td>{lang === 'ar' ? (tr.type === 'Loan' ? 'إعارة مؤقتة' : 'تحويل دائم') : tr.type}</td>
                <td>{tr.emoji} <strong>{lang === 'ar' ? translateProductNameAr(tr.itemName) : tr.itemName}</strong></td>
                <td>{tr.dispatchedQty} / {tr.receivedQty} {tr.unit}</td>
                <td>{tr.returnDueDate || '—'}</td>
                <td>
                  <span className={`pill ${tr.status === 'Received' ? 'pill-green' : tr.status === 'Part received' ? 'pill-amber' : 'pill-blue'}`}>
                    {tr.status}
                  </span>
                </td>
                <td>
                  {tr.receivedQty < tr.dispatchedQty ? (
                    <button
                      className="btn btn-primary"
                      style={{ minHeight: 32, fontSize: 12 }}
                      onClick={() => onAcceptTransfer(tr.id)}
                    >
                      Confirm arrival ({tr.dispatchedQty - tr.receivedQty} {tr.unit})
                    </button>
                  ) : (
                    <span className="pill pill-green">Settled</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function NonFoodView({ state, branchFilter, lang }) {
  const rows = state.nonFoodRegister.filter((r) => branchFilter === 'all' || r.branchId === branchFilter)
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Non-food Accountability Register</h1>
          <p className="page-subtitle">Equipment custody, Uniform employee issue & Tableware counts (EQP / UNI / NFD).</p>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Type</th>
              <th>Item</th>
              <th>Branch & Location</th>
              <th>Custodian</th>
              <th>Quantity / State</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.code}</strong></td>
                <td>{r.type}</td>
                <td><strong>{r.name}</strong></td>
                <td>{branchName(r.branchId, lang)} · {r.location}</td>
                <td>{r.custodian}</td>
                <td>{r.qty}</td>
                <td><span className="pill pill-green">{r.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function AccountingView({ state, role, lang, onMarkPosted }) {
  const canSeePrices = role.canViewPrices
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Accounting & Poster Posting Queue (PST01–PST04)</h1>
          <p className="page-subtitle">Reconcile receipts, duplicate invoice checks & external posting IDs.</p>
        </div>
      </div>

      {!canSeePrices && (
        <div className="notice notice-amber" style={{ marginBottom: 16 }}>
          <Lock size={18} />
          <span>ACC02 Active: Accounting reconciles posting keys, delivery status & external IDs without site price/total visibility.</span>
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>PO #</th>
              <th>Branch</th>
              <th>Supplier</th>
              <th>Accepted / Ordered</th>
              {canSeePrices && <th>Invoice EGP</th>}
              <th>Posting State</th>
              <th>Poster Supply ID</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {state.pos.map((po) => (
              <tr key={po.id}>
                <td><strong>{po.id}</strong></td>
                <td>{branchName(po.branchId, lang)}</td>
                <td>{po.supplier}</td>
                <td>{po.receivedQty} / {po.orderedQty} {po.unit}</td>
                {canSeePrices && <td>EGP {po.invoiceAmount.toLocaleString()}</td>}
                <td>
                  <span className={`pill ${po.postingStatus === 'Posted' ? 'pill-green' : 'pill-amber'}`}>
                    {po.postingStatus}
                  </span>
                </td>
                <td><code>{po.posterSupplyId || 'Pending'}</code></td>
                <td>
                  {po.postingStatus !== 'Posted' ? (
                    <button className="btn btn-outline" style={{ minHeight: 32, fontSize: 12 }} onClick={() => onMarkPosted(po.id)}>
                      Reconcile Poster ID
                    </button>
                  ) : (
                    <span className="pill pill-green">Verified</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function IntegrationsView({ state, role }) {
  const branches = Object.values(state.posterSnapshot?.branches || {})
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Poster POS Integration & System Health</h1>
          <p className="page-subtitle">
            Snapshot fetched: <strong>{state.posterSnapshot?.fetched_at_utc}</strong> · Credentials stored server-side only (INT01).
          </p>
        </div>
      </div>

      {!role.canViewPrices && (
        <div className="notice notice-gray" style={{ marginBottom: 16 }}>
          <ShieldAlert size={18} />
          <span>ACC06: IT Lead manages technical sync & permissions without purchasing approval or price visibility.</span>
        </div>
      )}

      <div className="kpi-grid">
        {branches.map((b) => (
          <div key={b.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong>{b.name}</strong>
              <span className="pill pill-green">{b.is_pilot ? 'Pilot #1' : 'Connected'}</span>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 8 }}>
              Account: <code>{b.poster_account}</code> · {b.city}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
              <div>Storages: <strong>{b.storages.length}</strong> ({b.storages.slice(0, 3).map((s) => s.name).join(', ')}...)</div>
              <div>Active Ingredients: <strong>{b.total_ingredients_in_poster}</strong></div>
              <div>Active Suppliers: <strong>{b.suppliers_count}</strong></div>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-title"><Database size={18} /> Integration Capability Matrix (INT06)</div>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Operation</th>
                <th>Poster API Endpoint</th>
                <th>Mode</th>
                <th>Idempotency / Fallback</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Storages & Warehouses Read</td><td><code>storage.getStorages</code></td><td><span className="pill pill-green">Automated (Live)</span></td><td>Cached snapshot (5 min SLA)</td></tr>
              <tr><td>Stock Leftovers Snapshot</td><td><code>storage.getStorageLeftovers</code></td><td><span className="pill pill-green">Automated (Live)</span></td><td>Marked Stale if &gt; 15 min (INT02)</td></tr>
              <tr><td>Suppliers Directory</td><td><code>storage.getSuppliers</code></td><td><span className="pill pill-green">Automated (Live)</span></td><td>Read-only mapping</td></tr>
              <tr><td>Supply / Receipt Write</td><td><code>storage.createSupply</code></td><td><span className="pill pill-amber">Controlled Queue (PST01)</span></td><td>Unique operation key + Unknown outcome check</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export function HistoryView({ state, branchFilter, role, lang, onApproveOwnerLine, onRejectNeed }) {
  const canSeePrices = Boolean(role?.canViewPrices)
  const isOwnerOrAdmin = role?.id === 'owner'
  const canSeeAuditLog = role?.id === 'owner' || role?.id === 'cost_control' || role?.id === 'receiving'
  const pos = (state.pos || []).filter((p) => (branchFilter === 'all' ? canSeeAuditLog : p.branchId === branchFilter))
  const transfers = (state.transfers || []).filter((tr) =>
    branchFilter === 'all' ? canSeeAuditLog : tr.sourceBranchId === branchFilter || tr.destBranchId === branchFilter
  )
  const scopedPrLines = (state.prs || [])
    .filter((pr) => (branchFilter === 'all' ? canSeeAuditLog : pr.branchId === branchFilter))
    .flatMap((pr) =>
      (pr.lines || []).map((l) => ({
        ...l,
        prId: pr.id,
        branchId: pr.branchId,
        requestedBy: pr.requestedBy || pr.requester || 'Branch Staff',
        requesterRole: pr.requesterRole || '',
        createdAt: pr.createdAt,
        neededBy: pr.neededBy,
      }))
    )
  const dailyCategories = ['Food', 'Drinks', 'Bar & Beverages']
  const pendingOwnerLines = scopedPrLines.filter((l) => l.escalatedToOwner && !l.needApproved && !l.rejected)
  const rejectedLines = scopedPrLines.filter((l) => l.rejected)
  const nonDailyManagerLines = scopedPrLines.filter(
    (l) => !dailyCategories.includes(l.category) && l.stage !== 'PO Sent (WhatsApp)'
  )
  const nonDailyPos = pos.filter((p) => !dailyCategories.includes(p.category))
  const dailyPos = pos.filter((p) => dailyCategories.includes(p.category))
  const dailyPrLines = scopedPrLines.filter((l) => dailyCategories.includes(l.category))
  const logs = canSeeAuditLog
    ? (state.auditLog || []).filter((a) => branchFilter === 'all' || a.branchId === branchFilter || a.branchId === 'all')
    : []
  const [openPendingOwner, setOpenPendingOwner] = useState(true)
  const [openNonDaily, setOpenNonDaily] = useState(true)
  const [openTransfers, setOpenTransfers] = useState(true)
  const [openRejected, setOpenRejected] = useState(false)
  const [openDailyOrders, setOpenDailyOrders] = useState(false)
  const [expandedDailyOrderKeys, setExpandedDailyOrderKeys] = useState({})
  const [openOpsLog, setOpenOpsLog] = useState(false)
  const [expandedLogIds, setExpandedLogIds] = useState({})

  // Group active daily PRs (Need review / Need approved, not yet sent as PO) by prId
  const dailyPrGroups = (() => {
    const map = new Map()
    for (const l of dailyPrLines) {
      if (l.stage === 'PO Sent (WhatsApp)' || l.rejected) continue
      const key = `PR|${l.prId}|${l.branchId}`
      if (!map.has(key)) {
        map.set(key, {
          key,
          prId: l.prId,
          branchId: l.branchId,
          date: l.createdAt || l.neededBy || '—',
          requestedBy: l.requestedBy || 'Branch Staff',
          items: [],
          estCost: 0,
        })
      }
      const g = map.get(key)
      g.items.push(l)
      const mult = /case\s*\(24/i.test(l.unit) ? 24 : /box\s*\(12/i.test(l.unit) ? 12 : 1
      g.estCost += Number(l.lastPaid || 0) * Number(l.qty || 0) * mult
    }
    return Array.from(map.values())
  })()

  // Group daily POs into clean order cards by prId + branchId + supplier
  const dailyOrderGroups = (() => {
    const map = new Map()
    for (const p of dailyPos) {
      const key = `${p.prId || p.id}|${p.branchId}|${p.supplier || ''}`
      if (!map.has(key)) {
        map.set(key, {
          key,
          prId: p.prId || p.id,
          branchId: p.branchId,
          supplier: p.supplier || 'Approved Supplier',
          date: p.sentAt || p.expectedDate || '—',
          requestedBy: p.requestedBy || '',
          approvedBy: p.approvedBy || 'Cost Control Office',
          items: [],
          totalCost: 0,
        })
      }
      const g = map.get(key)
      g.items.push(p)
      g.totalCost += Number(p.invoiceAmount || 0)
      if (!g.requestedBy && p.requestedBy) g.requestedBy = p.requestedBy
    }
    return Array.from(map.values())
  })()

  const resolveLogMeta = (entry) => {
    const actionStr = String(entry.action || '')
    const poMatches = actionStr.match(/PO-\d+-[A-Z0-9]+/g) || []
    const prMatch = actionStr.match(/PR-\d+-[A-Z0-9]+/)
    const issMatch = actionStr.match(/ISS-\d+-[A-Z0-9]+/)
    const linkedPos = poMatches.length > 0 ? (state.pos || []).filter((p) => poMatches.includes(p.id)) : []
    const linkedPr = prMatch ? (state.prs || []).find((p) => p.id === prMatch[0]) : null
    const linkedIss = issMatch ? (state.discrepancies || []).find((d) => d.id === issMatch[0]) : null
    let resolvedBranchId = entry.branchId
    if (!resolvedBranchId || resolvedBranchId === 'all') {
      resolvedBranchId = linkedPos[0]?.branchId || linkedPr?.branchId || linkedIss?.branchId || 'all'
    }
    const branchDisplay =
      resolvedBranchId === 'all'
        ? (lang === 'ar' ? 'كل المطاعم' : 'All Restaurants')
        : branchName(resolvedBranchId, lang)
    const totalCost = linkedPos.reduce((s, p) => s + Number(p.invoiceAmount || 0), 0)
    return { branchDisplay, linkedPos, linkedPr, linkedIss, totalCost }
  }

  const fullyReceived = pos.filter((p) => p.status === 'Received' && p.receivedQty >= p.orderedQty).length
  const issueCount = pos.filter((p) => p.status === 'Part received' || p.receivedQty < p.orderedQty && p.receivedQty > 0).length +
    (state.discrepancies || []).filter((d) => (branchFilter === 'all' || d.branchId === branchFilter) && d.status !== 'Closed').length
  const totalSpend = pos.reduce((sum, p) => sum + Number(p.invoiceAmount || 0), 0)

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {lang === 'ar' ? 'سجل الطلبات والاستلام' : 'Order & Delivery History'}
          </h1>
          <p className="page-subtitle">
            {lang === 'ar'
              ? 'ملخص واضح لما تم طلبه وما وصل فعلياً مع الفروقات والموردين.'
              : 'Clear overview of what was ordered, what arrived, shortages/issues, and supplier totals.'}
          </p>
        </div>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi-card">
          <div className="kpi-icon"><History size={20} /></div>
          <div>
            <div className="kpi-label">Total Orders (POs)</div>
            <div className="kpi-value">{pos.length}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon" style={{ color: '#15803d', background: '#dcfce7' }}><CheckCircle2 size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'تم الاستلام بالكامل' : 'Fully Received'}</div>
            <div className="kpi-value">{fullyReceived}</div>
          </div>
        </div>
        <div className="kpi-card amber">
          <div className="kpi-icon"><AlertTriangle size={20} /></div>
          <div>
            <div className="kpi-label">{lang === 'ar' ? 'نواقص / مشاكل' : 'Shortages / Issues'}</div>
            <div className="kpi-value">{issueCount}</div>
          </div>
        </div>
        {canSeePrices && (
          <div className="kpi-card">
            <div className="kpi-icon"><Database size={20} /></div>
            <div>
              <div className="kpi-label">{lang === 'ar' ? 'إجمالي قيمة الطلبات' : 'Total Ordered Value'}</div>
              <div className="kpi-value" style={{ fontSize: 19 }}>EGP {totalSpend.toLocaleString()}</div>
            </div>
          </div>
        )}
      </div>

      {/* 1. Pending Owner Approval — OPEN by default */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div
          className="card-title"
          style={{ cursor: 'pointer', marginBottom: openPendingOwner ? 12 : 0 }}
          onClick={() => setOpenPendingOwner((v) => !v)}
        >
          <span>
            <Clock size={16} style={{ verticalAlign: 'middle', marginInlineEnd: 6, color: '#b45309' }} />
            {lang === 'ar' ? 'طلبات بانتظار موافقة المالك' : 'Pending Owner Approval'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="pill pill-amber">{pendingOwnerLines.length} {lang === 'ar' ? 'معلق' : 'pending'}</span>
            <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 700 }}>{openPendingOwner ? '▾' : '▸'}</span>
          </div>
        </div>
        {openPendingOwner && (
          <div className="table-wrap mobile-stack-table" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>{lang === 'ar' ? 'رقم الطلب / التاريخ' : 'Request # / Date'}</th>
                  <th>{lang === 'ar' ? 'المطعم والطالب' : 'Restaurant & Requester'}</th>
                  <th>{lang === 'ar' ? 'الصنف والكمية' : 'Item & Qty'}</th>
                  {canSeePrices && <th>{lang === 'ar' ? 'التقدير' : 'Estimate'}</th>}
                  <th>{lang === 'ar' ? 'الحالة / الإجراء' : 'Status / Action'}</th>
                </tr>
              </thead>
              <tbody>
                {pendingOwnerLines.length === 0 ? (
                  <tr>
                    <td colSpan={canSeePrices ? 5 : 4} style={{ textAlign: 'center', padding: 18, color: 'var(--text-muted)' }}>
                      {lang === 'ar' ? 'لا توجد طلبات معلقة لموافقة المالك حالياً.' : 'No requests currently waiting for Owner approval.'}
                    </td>
                  </tr>
                ) : (
                  pendingOwnerLines.map((pl) => (
                    <tr key={`pend-own-${pl.prId}-${pl.lineId}`}>
                      <td data-label={lang === 'ar' ? 'رقم الطلب' : 'Request #'}>
                        <div style={{ fontWeight: 700 }}>{pl.prId}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{pl.createdAt || pl.neededBy || '—'}</div>
                      </td>
                      <td data-label={lang === 'ar' ? 'المطعم' : 'Restaurant'}>
                        <div><strong>{branchName(pl.branchId, lang)}</strong></div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{pl.requestedBy}</div>
                      </td>
                      <td data-label={lang === 'ar' ? 'الصنف' : 'Item'}>
                        <strong>{pl.emoji || '📦'} {lang === 'ar' ? translateProductNameAr(pl.itemNameAr || pl.itemName) : pl.itemName}</strong>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {pl.qty} {pl.unit} · {pl.category || 'Item'}
                        </div>
                      </td>
                      {canSeePrices && (
                        <td data-label={lang === 'ar' ? 'التقدير' : 'Estimate'}><strong>EGP {(Number(pl.lastPaid || 0) * Number(pl.qty || 0)).toLocaleString()}</strong></td>
                      )}
                      <td data-label={lang === 'ar' ? 'الحالة' : 'Status'}>
                        {isOwnerOrAdmin && onApproveOwnerLine ? (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ minHeight: 30, fontSize: 12 }}
                              onClick={() => onApproveOwnerLine(pl.prId, pl.lineId)}
                            >
                              ✓ {lang === 'ar' ? 'موافقة المالك' : 'Approve'}
                            </button>
                            {onRejectNeed && (
                              <button
                                type="button"
                                className="btn btn-danger-outline"
                                style={{ minHeight: 30, fontSize: 12 }}
                                onClick={() => onRejectNeed(pl.prId, pl.lineId, 'Rejected by Owner')}
                              >
                                ✕ {lang === 'ar' ? 'رفض' : 'Reject'}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="pill pill-amber">{lang === 'ar' ? 'بانتظار موافقة المالك' : 'Pending Owner Approval'}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 2. Non-Daily Orders & Manager Requests — OPEN by default */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div
          className="card-title"
          style={{ cursor: 'pointer', marginBottom: openNonDaily ? 12 : 0 }}
          onClick={() => setOpenNonDaily((v) => !v)}
        >
          <span>
            <FileText size={16} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
            {lang === 'ar' ? 'الطلبات غير اليومية (المعدات والمستلزمات)' : 'Non-Daily Orders & Manager Requests (Equipment, Supplies & Assets)'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="pill pill-gray">{nonDailyPos.length + nonDailyManagerLines.length}</span>
            <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 700 }}>{openNonDaily ? '▾' : '▸'}</span>
          </div>
        </div>
        {openNonDaily && (
          <div className="table-wrap mobile-stack-table" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>{lang === 'ar' ? 'التاريخ / رقم الطلب' : 'Date / Order #'}</th>
                  <th>{lang === 'ar' ? 'المطعم والطالب' : 'Restaurant & Requester'}</th>
                  <th>{lang === 'ar' ? 'الصنف والفئة' : 'Item & Category'}</th>
                  <th>{lang === 'ar' ? 'الكمية' : 'Qty'}</th>
                  {canSeePrices && <th>{lang === 'ar' ? 'التكلفة' : 'Cost'}</th>}
                  <th>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {nonDailyPos.length === 0 && nonDailyManagerLines.length === 0 ? (
                  <tr>
                    <td colSpan={canSeePrices ? 6 : 5} style={{ textAlign: 'center', padding: 18, color: 'var(--text-muted)' }}>
                      {lang === 'ar' ? 'لا توجد طلبات غير يومية مسجلة.' : 'No non-daily / equipment orders recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  <>
                    {nonDailyPos.map((p) => (
                      <tr key={`nd-po-${p.id}`}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{p.id}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.sentAt || p.expectedDate}</div>
                        </td>
                        <td>
                          <div><strong>{branchName(p.branchId, lang)}</strong></div>
                          {p.requestedBy && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.requestedBy}</div>}
                        </td>
                        <td>
                          <strong>{p.emoji} {lang === 'ar' ? translateProductNameAr(p.itemNameAr || p.itemName) : p.itemName}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.category}</div>
                        </td>
                        <td><strong>{p.orderedQty} {p.unit}</strong></td>
                        {canSeePrices && <td><strong>EGP {Number(p.invoiceAmount || 0).toLocaleString()}</strong></td>}
                        <td><span className="pill pill-blue">{translateStatus(p.status, lang)}</span></td>
                      </tr>
                    ))}
                    {nonDailyManagerLines.map((nl) => (
                      <tr key={`nd-pr-${nl.prId}-${nl.lineId}`}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{nl.prId}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{nl.createdAt || nl.neededBy || '—'}</div>
                        </td>
                        <td>
                          <div><strong>{branchName(nl.branchId, lang)}</strong></div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{nl.requestedBy}</div>
                        </td>
                        <td>
                          <strong>{nl.emoji || '📦'} {lang === 'ar' ? translateProductNameAr(nl.itemNameAr || nl.itemName) : nl.itemName}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{nl.category}{nl.spec ? ` · ${nl.spec}` : ''}</div>
                        </td>
                        <td><strong>{nl.qty} {nl.unit}</strong></td>
                        {canSeePrices && <td><strong>EGP {(Number(nl.lastPaid || 0) * Number(nl.qty || 0)).toLocaleString()}</strong></td>}
                        <td>
                          <span className={`pill ${nl.rejected ? 'pill-red' : nl.needApproved ? 'pill-green' : 'pill-amber'}`}>
                            {nl.rejected ? (lang === 'ar' ? 'مرفوض' : 'Rejected') : nl.stage}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 3. Inter-Branch Transfers History — OPEN by default */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div
          className="card-title"
          style={{ cursor: 'pointer', marginBottom: openTransfers ? 12 : 0 }}
          onClick={() => setOpenTransfers((v) => !v)}
        >
          <span>
            <ArrowRightLeft size={16} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
            {lang === 'ar' ? 'سجل التحويلات بين المطاعم' : 'Inter-Branch Transfers History'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="pill pill-blue">{transfers.length} {lang === 'ar' ? 'تحويل' : 'transfers'}</span>
            <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 700 }}>{openTransfers ? '▾' : '▸'}</span>
          </div>
        </div>
        {openTransfers && (
          <div className="table-wrap mobile-stack-table" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>{lang === 'ar' ? 'رقم التحويل / التاريخ' : 'Transfer # / Date'}</th>
                  <th>{lang === 'ar' ? 'من ← إلى' : 'From → To'}</th>
                  <th>{lang === 'ar' ? 'الصنف والكمية' : 'Item & Qty'}</th>
                  <th>{lang === 'ar' ? 'النوع / المسؤول' : 'Type / Responsible'}</th>
                  <th>{lang === 'ar' ? 'المستلم' : 'Received'}</th>
                  <th>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {transfers.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 18, color: 'var(--text-muted)' }}>
                      {lang === 'ar' ? 'لا توجد تحويلات بين المطاعم بعد.' : 'No inter-branch transfers recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  transfers.map((tr) => {
                    const trfDone = (tr.receivedQty || 0) >= (tr.dispatchedQty || 0)
                    return (
                      <tr key={`trf-hist-${tr.id}`}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{tr.id}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{tr.dispatchedAt || tr.createdAt || '—'}</div>
                        </td>
                        <td>
                          <strong>{branchName(tr.sourceBranchId, lang)}</strong> → <strong>{branchName(tr.destBranchId, lang)}</strong>
                        </td>
                        <td>
                          <strong>{tr.emoji || '📦'} {lang === 'ar' ? translateProductNameAr(tr.itemName) : tr.itemName}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {tr.dispatchedQty} {tr.unit}
                          </div>
                        </td>
                        <td style={{ fontSize: 12.5 }}>
                          <div>{tr.type || 'Transfer'}</div>
                          {tr.owner && <div style={{ color: 'var(--text-muted)' }}>{tr.owner}</div>}
                        </td>
                        <td>
                          <strong style={{ color: trfDone ? '#15803d' : 'var(--text-muted)' }}>
                            {tr.receivedQty || 0} / {tr.dispatchedQty} {tr.unit}
                          </strong>
                        </td>
                        <td>
                          <span className={`pill ${trfDone ? 'pill-green' : 'pill-blue'}`}>{translateStatus(tr.status, lang)}</span>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. Rejected / Cancelled Requests — CLOSED dropdown on page */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div
          className="card-title"
          style={{ cursor: 'pointer', marginBottom: openRejected ? 12 : 0 }}
          onClick={() => setOpenRejected((v) => !v)}
        >
          <span>
            <AlertTriangle size={16} style={{ verticalAlign: 'middle', marginInlineEnd: 6, color: '#b42318' }} />
            {lang === 'ar' ? 'سجل الطلبات المرفوضة والملغاة' : 'Rejected / Cancelled Requests'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="pill pill-red">{rejectedLines.length} {lang === 'ar' ? 'مرفوض' : 'rejected'}</span>
            <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 700 }}>{openRejected ? '▾' : '▸'}</span>
          </div>
        </div>
        {openRejected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {rejectedLines.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 18, color: 'var(--text-muted)' }}>
                {lang === 'ar' ? 'لا توجد طلبات مرفوضة.' : 'No rejected requests recorded.'}
              </div>
            ) : (
              rejectedLines.map((rl) => (
                <div
                  key={`rej-${rl.prId}-${rl.lineId}`}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: '1px solid #fecaca',
                    background: '#fffafa',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                    <div>
                      <strong style={{ fontSize: 14.5 }}>
                        {rl.emoji || '📦'} {lang === 'ar' ? translateProductNameAr(rl.itemNameAr || rl.itemName) : rl.itemName}
                        <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}> · {rl.qty} {rl.unit}</span>
                      </strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        {rl.prId} · {branchName(rl.branchId, lang)} · {rl.requestedBy} · {rl.rejectedAt || rl.createdAt || '—'}
                      </div>
                    </div>
                    <span className="pill pill-red">✕ {lang === 'ar' ? 'مرفوض' : 'Rejected'}</span>
                  </div>
                  <div style={{ padding: '7px 10px', borderRadius: 8, background: '#fee2e2', color: '#991b1b', fontSize: 12.5, fontWeight: 600 }}>
                    {lang === 'ar' ? `السبب (${rl.rejectedBy || rl.owner || 'Cost Control Office'}):` : `Reason (${rl.rejectedBy || rl.owner || 'Cost Control Office'}):`}{' '}
                    {rl.rejectionReason || rl.rejectReason || (lang === 'ar' ? 'لم يُذكر سبب' : 'No reason specified')}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* 5. Daily Orders & Requests (Food & Drinks) — CLOSED dropdown on page */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div
          className="card-title"
          style={{ cursor: 'pointer', marginBottom: openDailyOrders ? 12 : 0 }}
          onClick={() => setOpenDailyOrders((v) => !v)}
        >
          <span>
            <History size={16} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
            {lang === 'ar' ? 'الطلبات اليومية (الأكل والمشروبات)' : 'Daily Orders & Requests (Food & Drinks)'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="pill pill-gray">
              {dailyPrGroups.length + dailyOrderGroups.length} {lang === 'ar' ? 'طلب' : 'orders'} · {dailyPrGroups.reduce((s, g) => s + g.items.length, 0) + dailyPos.length} {lang === 'ar' ? 'صنف' : 'items'}
            </span>
            <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 700 }}>{openDailyOrders ? '▾' : '▸'}</span>
          </div>
        </div>
        {openDailyOrders && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {dailyPrGroups.length === 0 && dailyOrderGroups.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 18, color: 'var(--text-muted)' }}>
                {lang === 'ar' ? 'لا توجد طلبات يومية مرسلة بعد.' : 'No daily orders or requests recorded yet.'}
              </div>
            ) : (
              <>
                {dailyPrGroups.map((grp) => {
                  const isExpanded = Boolean(expandedDailyOrderKeys[grp.key])
                  const allApproved = grp.items.every((l) => l.needApproved)
                  const anyApproved = grp.items.some((l) => l.needApproved)
                  return (
                    <div
                      key={grp.key}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        padding: 12,
                        background: '#fffdf7',
                      }}
                    >
                      <div
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', cursor: 'pointer' }}
                        onClick={() => setExpandedDailyOrderKeys((prev) => ({ ...prev, [grp.key]: !prev[grp.key] }))}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong>{grp.prId}</strong>
                            <span className="pill pill-gray">{branchName(grp.branchId, lang)}</span>
                            <span className={`pill ${allApproved ? 'pill-green' : 'pill-amber'}`}>
                              {allApproved
                                ? (lang === 'ar' ? 'تمت الموافقة · بانتظار الإرسال للمورد' : 'Approved · Ready for Supplier')
                                : anyApproved
                                ? (lang === 'ar' ? 'موافقة جزئية' : 'Partially Approved')
                                : (lang === 'ar' ? 'بانتظار مراجعة مكتب التكاليف' : 'Pending Cost Control Review')}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                            📅 {grp.date} · {lang === 'ar' ? 'الطلب من:' : 'Ordered by:'} <strong>{grp.requestedBy}</strong>
                          </div>
                        </div>
                        <div style={{ textAlign: 'end', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                          {canSeePrices && (
                            <strong style={{ fontSize: 15, color: 'var(--sidebar-bg)' }}>
                              {lang === 'ar' ? 'تقدير:' : 'Est.'} EGP {grp.estCost.toLocaleString()}
                            </strong>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline"
                            style={{ minHeight: 28, fontSize: 12, padding: '2px 10px' }}
                          >
                            {isExpanded
                              ? (lang === 'ar' ? `إخفاء الأصناف (${grp.items.length}) ▴` : `Hide ${grp.items.length} items ▴`)
                              : (lang === 'ar' ? `عرض كل الأصناف (${grp.items.length}) ▾` : `View all ${grp.items.length} items ▾`)}
                          </button>
                        </div>
                      </div>
                      {isExpanded && (
                        <div className="table-wrap mobile-stack-table" style={{ marginTop: 10, border: '1px solid var(--border)', borderRadius: 8, background: '#fff' }}>
                          <table>
                            <thead>
                              <tr>
                                <th>{lang === 'ar' ? 'الصنف' : 'Item'}</th>
                                <th>{lang === 'ar' ? 'المطلوب' : 'Qty'}</th>
                                {canSeePrices && <th>{lang === 'ar' ? 'التقدير' : 'Est. Cost'}</th>}
                                <th>{lang === 'ar' ? 'الحالة' : 'Stage'}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {grp.items.map((l) => {
                                const mult = /case\s*\(24/i.test(l.unit) ? 24 : /box\s*\(12/i.test(l.unit) ? 12 : 1
                                return (
                                  <tr key={l.lineId}>
                                    <td><strong>{l.emoji} {lang === 'ar' ? translateProductNameAr(l.itemNameAr || l.itemName) : l.itemName}</strong></td>
                                    <td><strong>{l.qty} {l.unit}</strong></td>
                                    {canSeePrices && <td>EGP {(Number(l.lastPaid || 0) * Number(l.qty || 0) * mult).toLocaleString()}</td>}
                                    <td>
                                      <span className={`pill ${l.needApproved ? 'pill-green' : 'pill-amber'}`}>
                                        {translateStatus(l.stage, lang)}
                                      </span>
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )
                })}
              {dailyOrderGroups.map((grp) => {
                const isExpanded = Boolean(expandedDailyOrderKeys[grp.key])
                const isItemProblem = (p) => {
                  const diff = Number(((p.receivedQty || 0) - (p.orderedQty || 0)).toFixed(3))
                  const linkedIssue = (state.discrepancies || []).find((d) => d.refDoc === p.id)
                  return Boolean(linkedIssue) || (p.receivedQty > 0 && diff < 0)
                }
                const anyProblem = grp.items.some(isItemProblem)
                const allProblem = grp.items.length > 0 && grp.items.every(isItemProblem)
                const allReceived = grp.items.every((p) => p.status === 'Received' && (p.receivedQty || 0) >= (p.orderedQty || 0))
                const anyReceived = grp.items.some((p) => (p.receivedQty || 0) > 0 || p.status === 'Received')
                const isMixed = !allReceived && !allProblem && (anyProblem || anyReceived)
                return (
                  <div
                    key={grp.key}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: 12,
                      background: '#fafcfa',
                    }}
                  >
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', cursor: 'pointer' }}
                      onClick={() => setExpandedDailyOrderKeys((prev) => ({ ...prev, [grp.key]: !prev[grp.key] }))}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong>{grp.prId}</strong>
                          <span className="pill pill-gray">{branchName(grp.branchId, lang)}</span>
                          {!isMixed && (
                            <span className={`pill ${allReceived ? 'pill-green' : allProblem ? 'pill-red' : 'pill-blue'}`}>
                              {allReceived
                                ? (lang === 'ar' ? 'تم الاستلام' : 'Received')
                                : allProblem
                                ? (lang === 'ar' ? 'نقص / مشكلة' : 'Issue / Shortage')
                                : translateStatus(grp.items[0]?.status || 'Sent', lang)}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                          📅 {grp.date} · 🏪 {grp.supplier}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                          {grp.requestedBy && (
                            <span>{lang === 'ar' ? 'الطلب من:' : 'Ordered by:'} <strong>{grp.requestedBy}</strong> · </span>
                          )}
                          {lang === 'ar' ? 'الموافقة:' : 'Approved by:'} <strong>{grp.approvedBy}</strong>
                        </div>
                      </div>
                      <div style={{ textAlign: 'end', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                        {canSeePrices && (
                          <strong style={{ fontSize: 15, color: 'var(--sidebar-bg)' }}>
                            EGP {grp.totalCost.toLocaleString()}
                          </strong>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ minHeight: 28, fontSize: 12, padding: '2px 10px' }}
                        >
                          {isExpanded
                            ? (lang === 'ar' ? `إخفاء الأصناف (${grp.items.length}) ▴` : `Hide ${grp.items.length} items ▴`)
                            : (lang === 'ar' ? `عرض كل الأصناف (${grp.items.length}) ▾` : `View all ${grp.items.length} items ▾`)}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="table-wrap" style={{ marginTop: 10, border: '1px solid var(--border)', borderRadius: 8, background: '#fff' }}>
                        <table>
                          <thead>
                            <tr>
                              <th>{lang === 'ar' ? 'الصنف' : 'Item'}</th>
                              <th>{lang === 'ar' ? 'المطلوب' : 'Ordered'}</th>
                              <th>{lang === 'ar' ? 'المستلم' : 'Received'}</th>
                              {canSeePrices && <th>{lang === 'ar' ? 'التكلفة' : 'Cost'}</th>}
                              <th>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {grp.items.map((p) => {
                              const diff = Number(((p.receivedQty || 0) - (p.orderedQty || 0)).toFixed(3))
                              const linkedIssue = (state.discrepancies || []).find((d) => d.refDoc === p.id)
                              const isOk = p.status === 'Received' && diff >= 0 && !linkedIssue
                              const hasProblem = Boolean(linkedIssue) || (p.receivedQty > 0 && diff < 0)
                              return (
                                <tr key={p.id}>
                                  <td>
                                    <strong>{p.emoji} {lang === 'ar' ? translateProductNameAr(p.itemNameAr || p.itemName) : p.itemName}</strong>
                                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.id}</div>
                                  </td>
                                  <td><strong>{p.orderedQty} {p.unit}</strong></td>
                                  <td>
                                    <strong style={{ color: hasProblem ? '#be123c' : p.receivedQty > 0 ? '#15803d' : 'var(--text-muted)' }}>
                                      {p.receivedQty || 0} {p.unit}
                                    </strong>
                                  </td>
                                  {canSeePrices && <td>EGP {Number(p.invoiceAmount || 0).toLocaleString()}</td>}
                                  <td>
                                    <span className={`pill ${isOk ? 'pill-green' : hasProblem ? 'pill-red' : 'pill-blue'}`}>
                                      {hasProblem ? (lang === 'ar' ? 'نقص / مشكلة' : 'Issue / Shortage') : translateStatus(p.status, lang)}
                                    </span>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )
              })}
              </>
            )}
          </div>
        )}
      </div>

      {/* 6. Daily Restaurant Operations Log — CLOSED dropdown on page */}
      {canSeeAuditLog && (
        <div className="card" style={{ marginBottom: 14 }}>
          <div
            className="card-title"
            style={{ cursor: 'pointer', marginBottom: openOpsLog ? 12 : 0 }}
            onClick={() => setOpenOpsLog((v) => !v)}
          >
            <span>
              <ClipboardCheck size={16} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
              {lang === 'ar' ? 'سجل العمليات اليومية بالمطاعم' : 'Daily Restaurant Operations Log'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="pill pill-gray">{logs.length} {lang === 'ar' ? 'حدث' : 'events'}</span>
              <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 700 }}>{openOpsLog ? '▾' : '▸'}</span>
            </div>
          </div>
          {openOpsLog && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {logs.map((a) => {
                const meta = resolveLogMeta(a)
                const hasItems = meta.linkedPos.length > 0 || (meta.linkedPr?.lines?.length || 0) > 0
                const isLogOpen = Boolean(expandedLogIds[a.id])
                const summaryTitle =
                  meta.linkedPos.length > 0
                    ? `${meta.linkedPos.length} ${lang === 'ar' ? 'صنف' : 'item(s)'} · ${meta.linkedPos[0]?.supplier || ''}${canSeePrices && meta.totalCost > 0 ? ` · EGP ${meta.totalCost.toLocaleString()}` : ''}`
                    : a.action
                return (
                  <div
                    key={a.id}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '10px 12px',
                      background: '#fafafa',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 12 }}>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>📅 {a.time}</span>
                        <span className="pill pill-gray">{meta.branchDisplay}</span>
                        <strong>{a.actor}</strong>
                      </div>
                      {hasItems && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ minHeight: 26, fontSize: 11.5, padding: '2px 8px' }}
                          onClick={() => setExpandedLogIds((prev) => ({ ...prev, [a.id]: !prev[a.id] }))}
                        >
                          {isLogOpen
                            ? (lang === 'ar' ? 'إخفاء التفاصيل ▴' : 'Hide items ▴')
                            : (lang === 'ar' ? 'عرض الأصناف ▾' : 'View items ▾')}
                        </button>
                      )}
                    </div>
                    <div style={{ fontSize: 13, marginTop: 6, fontWeight: 600, wordBreak: 'break-word' }}>
                      {meta.linkedPos.length > 0 ? `${meta.linkedPos[0]?.status || 'Order'}: ${summaryTitle}` : a.action}
                    </div>
                    {isLogOpen && hasItems && (
                      <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--border)', fontSize: 12.5 }}>
                        {meta.linkedPos.length > 0
                          ? meta.linkedPos.map((lp) => (
                              <div key={lp.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', gap: 8 }}>
                                <span>{lp.emoji} {lang === 'ar' ? translateProductNameAr(lp.itemNameAr || lp.itemName) : lp.itemName} × <strong>{lp.orderedQty} {lp.unit}</strong></span>
                                {canSeePrices && <strong>EGP {Number(lp.invoiceAmount || 0).toLocaleString()}</strong>}
                              </div>
                            ))
                          : (meta.linkedPr?.lines || []).map((ln) => (
                              <div key={ln.lineId} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', gap: 8 }}>
                                <span>{ln.emoji} {lang === 'ar' ? translateProductNameAr(ln.itemNameAr || ln.itemName) : ln.itemName} × <strong>{ln.qty} {ln.unit}</strong></span>
                                {canSeePrices && <strong>EGP {(Number(ln.lastPaid || 0) * Number(ln.qty || 0)).toLocaleString()}</strong>}
                              </div>
                            ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function StockChecksView({ state, branchFilter, role, lang, onResolveCheck, onSaveStockCheck, onApplySuggestedOrder, onNavigate }) {
  const activeBranch = branchFilter === 'all' ? 'boho' : branchFilter
  const checks = state.stockChecks.filter((c) => branchFilter === 'all' || c.branchId === branchFilter)
  const openCount = checks.filter((c) => c.status === 'Open').length
  const matchedCount = checks.filter((c) => c.status === 'Resolved' || c.status === 'Matched').length

  const branchRecs = state.inventoryRecords?.[activeBranch] || {}
  const resolveItemWithRecords = (item) => {
    const ov = state.itemOverrides?.[item.id]
    const rec = branchRecs[item.id]
    const baseInitial = rec?.initialQty !== undefined ? Number(rec.initialQty) : Number(item.posterStock?.[activeBranch] ?? item.stockFallback ?? 0)
    const lost = Number(rec?.lostQty || 0)
    const avail = Math.max(0, Number((baseInitial - lost).toFixed(3)))
    return {
      ...item,
      name: ov?.name || item.name,
      spec: ov?.spec ?? item.spec,
      posterStock: { ...(item.posterStock || {}), [activeBranch]: avail },
      targetCoverage: item.targetCoverage || {},
      incomingQty: item.incomingQty || {},
      checkPolicy: item.checkPolicy || 'Optional',
    }
  }

  const branchCheckItems = [
    ...(state.customItems || [])
      .filter((c) => c.branchId === activeBranch || c.branchId === 'all')
      .map(resolveItemWithRecords),
    ...CURATED_CATALOG.filter((c) => !c.onlyBranches || c.onlyBranches.includes(activeBranch)).map(resolveItemWithRecords),
    ...(state.posterSnapshot?.branches?.[activeBranch]?.items || []).slice(0, 60).map((p) => {
      const id = `POSTER-${p.poster_id}`
      return resolveItemWithRecords({
        id,
        name: p.name,
        nameAr: p.name,
        spec: `Poster ID #${p.poster_id}`,
        category: 'Poster Food / Bar',
        unit: p.unit || 'pcs',
        emoji: '📦',
        posterStock: { [activeBranch]: p.poster_stock || 0 },
        targetCoverage: { [activeBranch]: p.min_limit > 0 ? p.min_limit : Math.ceil((p.poster_stock || 0) + 5) },
        incomingQty: { [activeBranch]: 0 },
        checkPolicy: 'Optional',
      })
    }),
  ]

  const [staffItemId, setStaffItemId] = useState(branchCheckItems[0]?.id || '')
  const [staffCount, setStaffCount] = useState('0')
  const [staffPhysicalChecked, setStaffPhysicalChecked] = useState(false)
  const [countItemId, setCountItemId] = useState(branchCheckItems[0]?.id || '')
  const [countedVal, setCountedVal] = useState('0')
  const [mgrPhysicalChecked, setMgrPhysicalChecked] = useState(false)

  // ULTRA-SIMPLE MONOBANK-STYLE "CHECK STOCK" FOR RECIPIENTS (Chef / Bartender / Butchery / Staff)
  if (role.id === 'staff' || role.id === 'chef' || role.id === 'bartender' || role.id === 'butchery') {
    const item = branchCheckItems.find((x) => x.id === staffItemId) || branchCheckItems[0]
    if (!item) {
      return (
        <div className="card" style={{ maxWidth: 680 }}>
          <h1 className="page-title">{lang === 'ar' ? 'جرد المخزن' : 'Check stock'}</h1>
          <p className="page-subtitle">{lang === 'ar' ? 'لا توجد أصناف للجرد في هذا الفرع حالياً.' : 'No items available to check in this branch yet.'}</p>
        </div>
      )
    }
    const recorded = item.posterStock?.[activeBranch] ?? 0
    const target = item.targetCoverage?.[activeBranch] ?? 20
    const incoming = item.incomingQty?.[activeBranch] ?? 0
    const countedNum = Number(staffCount || 0)
    const diff = Number((countedNum - recorded).toFixed(2))
    const suggested = Math.max(0, Number((target - countedNum - incoming).toFixed(2)))

    return (
      <div style={{ maxWidth: 680 }}>
        <div className="page-header">
          <div>
            <h1 className="page-title">{lang === 'ar' ? 'جرد المخزن' : 'Check stock'}</h1>
            <p className="page-subtitle">
              {branchName(activeBranch, lang)} · {lang === 'ar' ? 'عدّ واكتب الكمية الموجودة دلوقتي' : 'Operational check'}
            </p>
          </div>
          <div className="select-pill">
            <select
              value={item?.id || staffItemId}
              onChange={(e) => {
                const next = branchCheckItems.find((x) => x.id === e.target.value)
                setStaffItemId(e.target.value)
                if (next) setStaffCount(String(Math.max(0, (next.posterStock[activeBranch] ?? 1) - 1)))
              }}
            >
              {branchCheckItems.slice(0, 20).map((it) => (
                <option key={it.id} value={it.id}>{it.emoji} {lang === 'ar' ? it.nameAr : it.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Item Summary Card */}
        <div className="card" style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div className="item-cell">
            <div className="item-thumb" style={{ width: 52, height: 52, fontSize: 28 }}>{item.emoji}</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{lang === 'ar' ? item.nameAr : item.name} · {item.unit}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{item.spec}</div>
            </div>
          </div>
          <div style={{ textAlign: 'end' }}>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{lang === 'ar' ? 'المسجل في بوستر' : 'Recorded stock'}</div>
            <div style={{ fontWeight: 700, fontSize: 18 }}>{recorded} {item.unit}</div>
          </div>
        </div>

        {/* How much is there now? */}
        <div className="card" style={{ marginBottom: 14, textAlign: 'center' }}>
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 12 }}>
            {lang === 'ar' ? 'موجود كام دلوقتي؟' : 'How much is there now?'}
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <div className="stepper-box" style={{ padding: 6, gap: 12 }}>
              <button
                type="button"
                className="stepper-btn"
                style={{ width: 46, height: 46, background: 'var(--accent-soft)', color: '#b5381e' }}
                onClick={() => setStaffCount(String(Math.max(0, countedNum - 1)))}
              >
                −
              </button>
              <input
                type="number"
                step="any"
                className="stepper-val"
                style={{ fontSize: 28, minWidth: 74 }}
                value={staffCount}
                onChange={(e) => setStaffCount(e.target.value)}
              />
              <span style={{ fontSize: 18, color: 'var(--text-muted)', fontWeight: 600 }}>{item.unit}</span>
              <button
                type="button"
                className="stepper-btn"
                style={{ width: 46, height: 46, background: 'var(--accent-soft)', color: '#b5381e' }}
                onClick={() => setStaffCount(String(countedNum + 1))}
              >
                +
              </button>
            </div>
          </div>

          {diff !== 0 && (
            <div className="notice notice-amber" style={{ justifyContent: 'center', fontWeight: 600 }}>
              <AlertTriangle size={18} />
              <span>
                {lang === 'ar'
                  ? `الفرق: ${Math.abs(diff)} ${item.unit} ${diff < 0 ? 'أقل' : 'زيادة'} (المسجل ${recorded} · عدّيت ${countedNum})`
                  : `Difference: ${Math.abs(diff)} ${item.unit} ${diff < 0 ? 'less' : 'more'} (Recorded ${recorded} · Counted ${countedNum})`}
              </span>
            </div>
          )}
        </div>

        {/* Ordering guide */}
        <div className="card" style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 10 }}>
            🛒 {lang === 'ar' ? 'دليل الطلب' : 'Ordering guide'}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
            <span style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'المطلوب لبكرة:' : 'Needed through tomorrow:'}</span>
            <strong>{target} {item.unit}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 10 }}>
            <span style={{ color: 'var(--text-muted)' }}>{lang === 'ar' ? 'جاي في الطريق:' : 'Confirmed incoming:'}</span>
            <strong>{incoming} {item.unit}</strong>
          </div>
          <div className="notice" style={{ background: 'var(--accent-soft)', color: '#b5381e', justifyContent: 'space-between', fontWeight: 700 }}>
            <span>{lang === 'ar' ? 'الكمية المقترحة للطلب:' : 'Suggested order:'}</span>
            <span>{suggested} {item.unit}</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 10,
              border: `1.5px solid ${staffPhysicalChecked ? '#14532d' : 'var(--border)'}`,
              background: staffPhysicalChecked ? '#f0fdf4' : 'var(--bg-subtle)',
              cursor: 'pointer',
              fontSize: 13.5,
              fontWeight: 700,
              color: staffPhysicalChecked ? '#14532d' : 'var(--text-main)',
            }}
          >
            <input
              type="checkbox"
              checked={staffPhysicalChecked}
              onChange={(e) => setStaffPhysicalChecked(e.target.checked)}
              style={{ width: 17, height: 17, accentColor: '#14532d', cursor: 'pointer' }}
            />
            <span>
              {lang === 'ar'
                ? 'لقد تحققت من المخزون فعلياً (I checked physically on stock)'
                : 'I checked physically on stock'}
            </span>
          </label>
          <button
            className="btn btn-primary btn-lg btn-full"
            disabled={!staffPhysicalChecked}
            onClick={() => {
              onSaveStockCheck({
                branchId: activeBranch,
                item: { ...item, stock: recorded },
                countedQty: countedNum,
                diff,
                physicalChecked: true,
              })
              setStaffPhysicalChecked(false)
              if (suggested > 0 && onApplySuggestedOrder) {
                onApplySuggestedOrder(item.id, suggested)
              }
            }}
          >
            {suggested > 0
              ? (lang === 'ar' ? `احفظ واطلب ${suggested} ${item.unit}` : `Save count & order ${suggested} ${item.unit}`)
              : (lang === 'ar' ? 'احفظ العدّ' : 'Save count')}
          </button>
          <button className="btn btn-outline btn-lg btn-full" onClick={() => onNavigate('new_request')}>
            {lang === 'ar' ? 'ارجع للطلب' : 'Back to order'}
          </button>
        </div>
      </div>
    )
  }

  const selectedItem = branchCheckItems.find((x) => x.id === countItemId) || branchCheckItems[0]
  const posterQty = selectedItem ? (selectedItem.posterStock?.[activeBranch] ?? 0) : 0
  const liveDiff = Number((Number(countedVal || 0) - posterQty).toFixed(3))

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{lang === 'ar' ? 'مراقبة المخزون والجرد' : 'Stock Control & Cycle Counts (STK01–STK07)'}</h1>
          <p className="page-subtitle">
            Physical count observations vs Poster snapshot. Variances create assigned tasks without silently altering Poster (STK03).
          </p>
        </div>
        <span className="pill pill-green">Poster sync: {state.posterSnapshot?.fetched_at_utc}</span>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon"><ClipboardCheck size={20} /></div>
          <div>
            <div className="kpi-label">Critical daily items</div>
            <div className="kpi-value">{branchCheckItems.filter((i) => i.checkPolicy === 'Count due').length}</div>
          </div>
        </div>
        <div className={`kpi-card ${openCount > 0 ? 'amber' : ''}`}>
          <div className="kpi-icon"><AlertTriangle size={20} /></div>
          <div>
            <div className="kpi-label">Open variances</div>
            <div className="kpi-value">{openCount}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><CheckCircle2 size={20} /></div>
          <div>
            <div className="kpi-label">Reviewed / Matched</div>
            <div className="kpi-value">{matchedCount}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><Database size={20} /></div>
          <div>
            <div className="kpi-label">Poster feed status</div>
            <div className="kpi-value" style={{ fontSize: 18 }}>Fresh (&lt;5m)</div>
          </div>
        </div>
      </div>

      {/* Perform New Physical Count */}
      <div className="card" style={{ marginBottom: 16, maxWidth: '100%', overflow: 'hidden' }}>
        <div className="card-title" style={{ flexWrap: 'wrap', gap: 6 }}>
          <span>{lang === 'ar' ? `تسجيل جرد فعلي (${branchName(activeBranch, lang)})` : `Record Physical Count Observation (${branchName(activeBranch, lang)})`}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, alignItems: 'end' }}>
          <div style={{ minWidth: 0 }}>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>{lang === 'ar' ? 'الصنف' : 'Item'}</label>
            <select
              className="input"
              style={{ width: '100%', maxWidth: '100%', minWidth: 0 }}
              value={selectedItem?.id || countItemId}
              onChange={(e) => {
                const next = branchCheckItems.find((x) => x.id === e.target.value)
                setCountItemId(e.target.value)
                if (next) setCountedVal(String(Math.max(0, (next.posterStock[activeBranch] ?? 0) - 1)))
              }}
            >
              {branchCheckItems.map((it) => (
                <option key={it.id} value={it.id}>{it.emoji} {it.name} ({it.unit})</option>
              ))}
            </select>
          </div>
          <div style={{ minWidth: 0 }}>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>{lang === 'ar' ? 'رصيد بوستر' : 'Poster Stock'}</label>
            <input className="input" style={{ width: '100%', minWidth: 0, background: 'var(--bg-subtle)' }} readOnly value={selectedItem ? `${posterQty} ${selectedItem.unit}` : '0'} />
          </div>
          <div style={{ minWidth: 0 }}>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>{lang === 'ar' ? `العد الفعلي (${selectedItem?.unit || 'pcs'})` : `Counted Physically (${selectedItem?.unit || 'pcs'})`}</label>
            <input type="number" step="any" className="input" style={{ width: '100%', minWidth: 0, fontWeight: 700 }} value={countedVal} onChange={(e) => setCountedVal(e.target.value)} />
          </div>
          <div style={{ minWidth: 0 }}>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>{lang === 'ar' ? 'الفرق' : 'Live Variance'}</label>
            <div className={`pill ${liveDiff === 0 ? 'pill-green' : 'pill-amber'}`} style={{ height: 38, width: '100%', justifyContent: 'center', boxSizing: 'border-box' }}>
              {liveDiff > 0 ? `+${liveDiff}` : liveDiff} {selectedItem?.unit || 'pcs'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 12 }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flex: '1 1 240px',
              minWidth: 0,
              boxSizing: 'border-box',
              padding: '9px 12px',
              borderRadius: 10,
              border: `1.5px solid ${mgrPhysicalChecked ? '#14532d' : 'var(--border)'}`,
              background: mgrPhysicalChecked ? '#f0fdf4' : 'var(--bg-subtle)',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: 700,
              color: mgrPhysicalChecked ? '#14532d' : 'var(--text-main)',
            }}
          >
            <input
              type="checkbox"
              checked={mgrPhysicalChecked}
              onChange={(e) => setMgrPhysicalChecked(e.target.checked)}
              style={{ width: 16, height: 16, flexShrink: 0, accentColor: '#14532d', cursor: 'pointer' }}
            />
            <span>
              {lang === 'ar'
                ? 'لقد تحققت من المخزون فعلياً (I checked physically on stock)'
                : 'I checked physically on stock'}
            </span>
          </label>
          <button
            className="btn btn-primary"
            style={{ flex: '1 1 160px', justifyContent: 'center', minHeight: 40 }}
            disabled={!mgrPhysicalChecked}
            onClick={() => {
              onSaveStockCheck({
                branchId: activeBranch,
                item: { ...selectedItem, stock: posterQty },
                countedQty: Number(countedVal || 0),
                diff: liveDiff,
                physicalChecked: true,
              })
              setMgrPhysicalChecked(false)
            }}
          >
            <Plus size={16} /> {lang === 'ar' ? 'حفظ الجرد' : 'Save Count'}
          </button>
        </div>
      </div>

      {/* Count Observations & Variances */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title">Count Observations & Variance Tasks</div>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Branch</th>
                <th>Item</th>
                <th>Poster Stock</th>
                <th>Counted</th>
                <th>Difference</th>
                <th>Counted By</th>
                <th>Assigned To</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {checks.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.id}</strong></td>
                  <td>{branchName(c.branchId, lang)}</td>
                  <td><strong>{c.itemName}</strong></td>
                  <td>{c.posterStock} {c.unit}</td>
                  <td><strong>{c.countedQty} {c.unit}</strong></td>
                  <td>
                    <span className={`pill ${c.diff === 0 ? 'pill-green' : 'pill-amber'}`}>
                      {c.diff > 0 ? `+${c.diff}` : c.diff} {c.unit}
                    </span>
                  </td>
                  <td>{c.countedBy} <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{c.countedAt}</div></td>
                  <td>{c.assignedTo}</td>
                  <td><span className={`pill ${c.status === 'Resolved' || c.status === 'Matched' ? 'pill-green' : 'pill-amber'}`}>{translateStatus(c.status, lang)}</span></td>
                  <td>
                    {c.status === 'Open' && (role.canApproveNeed || role.canApproveBudget || role.canApprovePrice) ? (
                      <button className="btn btn-primary" style={{ minHeight: 32, fontSize: 12 }} onClick={() => onResolveCheck(c.id)}>
                        {lang === 'ar' ? 'تمت المراجعة' : 'Mark Reviewed'}
                      </button>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{translateStatus(c.status, lang)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cycle Count Policies */}
      <div className="card">
        <div className="card-title">Configured Count Policies (STK02)</div>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Poster Stock ({branchName(activeBranch, lang)})</th>
                <th>Target Coverage</th>
                <th>Count Policy</th>
              </tr>
            </thead>
            <tbody>
              {branchCheckItems.slice(0, 8).map((it) => (
                <tr key={it.id}>
                  <td><strong>{it.emoji} {it.name}</strong></td>
                  <td>{it.category}</td>
                  <td>{it.posterStock?.[activeBranch] ?? 0} {it.unit}</td>
                  <td>{it.targetCoverage?.[activeBranch] ?? 10} {it.unit}</td>
                  <td>
                    <span className={`pill ${it.checkPolicy === 'Count due' ? 'pill-amber' : 'pill-gray'}`}>
                      {it.checkPolicy === 'Count due' ? 'Critical daily check' : it.checkPolicy}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
