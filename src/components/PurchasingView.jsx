import React, { useState } from 'react'
import { FileText, CheckCircle2, Truck, AlertTriangle, Copy, Send, MessageSquare, Lock, ExternalLink, Upload, PlusCircle } from 'lucide-react'
import { BRANCHES } from '../data/seedData'

export default function PurchasingView({
  state,
  branchFilter,
  role,
  lang,
  t,
  onSendQuoteToCostControl,
  onCreatePO,
  onApproveAndCreatePO,
  onUpdatePOStatus,
  onResendClaimToSupplier,
  onNavigate,
}) {
  const canSeePrices = role.canViewPrices
  const [catTab, setCatTab] = useState('All')
  const [assigneeFilter, setAssigneeFilter] = useState('All')
  const [selectedLineId, setSelectedLineId] = useState(state.prs[0]?.lines[0]?.lineId || null)
  const [quoteSupplier, setQuoteSupplier] = useState('')
  const [quotePrice, setQuotePrice] = useState('')
  const [whatsappPo, setWhatsappPo] = useState(null)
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
    pr.lines.map((l) => ({ ...l, prId: pr.id, branchId: pr.branchId, neededBy: pr.neededBy }))
  )

  const filteredLines = allLines.filter((l) => {
    if (branchFilter !== 'all' && l.branchId !== branchFilter) return false
    if (catTab === 'Food' && l.category !== 'Food') return false
    if (catTab === 'Non-food' && l.category === 'Food') return false
    if (assigneeFilter !== 'All' && l.owner !== assigneeFilter) return false
    return true
  })

  const selectedLine = filteredLines.find((l) => l.lineId === selectedLineId) || filteredLines[0] || null

  const branchSuppliers = selectedLine
    ? state.posterSnapshot?.branches?.[selectedLine.branchId]?.suppliers || []
    : []

  const readyForPricingCount = allLines.filter((l) => !l.priceApproved && l.needApproved).length
  const approvedToSendCount = allLines.filter((l) => l.priceApproved && l.needApproved && l.stage === 'Approved').length
  const supplierDueCount = state.pos.filter((p) => p.status === 'Sent' || p.status === 'Confirmed').length
  const lateCount = allLines.filter((l) => l.overdue).length

  const formatWhatsappMessage = (po) => {
    const b = BRANCHES.find((x) => x.id === po.branchId)
    return [
      `*${b?.entity || 'L&C Restaurant Group'} — ${po.id} (Rev ${po.revision})*`,
      `Branch / Delivery: ${b?.name || po.branchId}`,
      `Supplier: ${po.supplier}`,
      `Required date: ${po.expectedDate}`,
      `---`,
      `• ${po.itemName}: ${po.orderedQty} ${po.unit} @ EGP ${po.approvedPrice}/${po.unit}`,
      `Total (excl. tax): EGP ${(po.orderedQty * po.approvedPrice).toLocaleString()}`,
      `---`,
      `Please confirm availability and delivery time. (Ref: ${po.prId})`,
    ].join('\n')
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
      `Please replace the missing/damaged items or issue credit note immediately. — Mohamed Noman`,
    ].join('\n')
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t.purchasingWorkspace}</h1>
          <p className="page-subtitle">
            {lang === 'ar'
              ? 'اعتماد طلبات الشيف اليومية، الإرسال للمورد عبر واتساب، وإعادة إرسال شكاوى الفواتير'
              : 'Mohamed Noman: Approve Chef daily requests, send POs via WhatsApp & resend Chef shortage/damage claims + invoices'}
          </p>
        </div>
      </div>

      {/* Urgent Claims Reported by Chef / Bar (Shortages or Bad Condition + Invoice) */}
      <div className="card" style={{ marginBottom: 16, border: openClaims.length > 0 ? '1.5px solid #fecdd3' : '1px solid var(--border)', background: openClaims.length > 0 ? '#fff8f8' : '#ffffff' }}>
        <div className="card-title" style={{ color: openClaims.length > 0 ? '#be123c' : 'var(--sidebar-bg)' }}>
          <span>🚨 Chef / Bar Discrepancy Claims — Fill Details, Attach Invoice & Send to Supplier</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {openClaims.length > 0 && <span className="pill pill-red">{openClaims.length} open</span>}
            <button
              type="button"
              className="btn btn-primary"
              style={{ minHeight: 34, fontSize: 12.5 }}
              onClick={() => openClaimEditor(null)}
            >
              <PlusCircle size={14} /> New Discrepancy & Invoice Form
            </button>
          </div>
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
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#ffffff',
                  border: '1px solid #fecdd3',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {iss.id} · {iss.refDoc} · {branchName(iss.branchId)} · {iss.itemName}
                    {' '}
                    <span className={`pill ${iss.status === 'Resent to Supplier (WhatsApp)' ? 'pill-blue' : 'pill-red'}`}>
                      {iss.status}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
                    Ordered: {iss.expectedQty} {iss.unit} → Received: {iss.actualQty} {iss.unit} · Issue: <strong>{iss.condition || iss.type}</strong> · Invoice: <strong>{iss.deliveryNoteNo || 'Pending attachment'}</strong>
                  </div>
                  {iss.chefNote && (
                    <div style={{ fontSize: 12.5, marginTop: 2 }}>Chef / Bar note: "{iss.chefNote}"</div>
                  )}
                </div>
                <button
                  className="btn btn-primary"
                  style={{ minHeight: 34, fontSize: 12.5 }}
                  onClick={() => openClaimEditor(iss)}
                >
                  <MessageSquare size={14} /> Edit / Attach Invoice & Send WhatsApp
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            No open discrepancies from Chef or Bartender right now. Use <strong>New Discrepancy & Invoice Form</strong> whenever a delivery does not match what was ordered.
          </div>
        )}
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
            <div className="kpi-label">Approved to send</div>
            <div className="kpi-value">{approvedToSendCount}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon"><Truck size={20} /></div>
          <div>
            <div className="kpi-label">Active POs</div>
            <div className="kpi-value">{supplierDueCount}</div>
          </div>
        </div>
        <div className="kpi-card amber">
          <div className="kpi-icon"><AlertTriangle size={20} /></div>
          <div>
            <div className="kpi-label">Late deliveries</div>
            <div className="kpi-value">{lateCount}</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="seg-group">
          {['All', 'Food', 'Non-food'].map((tab) => (
            <button key={tab} className={`seg-btn ${catTab === tab ? 'active' : ''}`} onClick={() => setCatTab(tab)}>
              {tab}
            </button>
          ))}
        </div>

        <div className="select-pill">
          <span>Assignee:</span>
          <select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)}>
            <option value="All">All assignees</option>
            <option value="Mona">Mona</option>
            <option value="Omar">Omar</option>
            <option value="Cost Control">Cost Control</option>
            <option value="HR">HR</option>
          </select>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        {/* Left: Requests Queue */}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Request / Item</th>
                <th>{t.restaurant}</th>
                <th>Stage</th>
                <th>Owner</th>
                <th>Due</th>
                <th>Next action</th>
              </tr>
            </thead>
            <tbody>
              {filteredLines.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                    No requests match the selected branch/filter.
                  </td>
                </tr>
              ) : filteredLines.map((line) => (
                <tr
                  key={line.lineId}
                  className={`clickable ${selectedLine?.lineId === line.lineId ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedLineId(line.lineId)
                    setQuoteSupplier(line.selectedSupplier || '')
                    setQuotePrice(String(line.proposedPrice || ''))
                  }}
                >
                  <td>
                    <div className="item-cell">
                      <div className="item-thumb">{line.emoji}</div>
                      <div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{line.prId}</div>
                        <div style={{ fontWeight: 600 }}>{line.itemName} · {line.qty} {line.unit}</div>
                      </div>
                    </div>
                  </td>
                  <td>{branchName(line.branchId)}</td>
                  <td>
                    <span
                      className={`pill ${
                        line.stage === 'Approved' || line.stage === 'Need approved'
                          ? 'pill-green'
                          : line.stage.includes('review') || line.stage.includes('confirmation')
                          ? 'pill-amber'
                          : 'pill-gray'
                      }`}
                    >
                      {line.stage}
                    </span>
                  </td>
                  <td>{line.owner}</td>
                  <td>
                    <span className={`pill ${line.overdue ? 'pill-red' : 'pill-amber'}`}>{line.due}</span>
                  </td>
                  <td>
                    {!line.needApproved ? (
                      <button
                        className="btn btn-primary"
                        style={{ minHeight: 32, fontSize: 12 }}
                        onClick={(e) => {
                          e.stopPropagation()
                          if (onApproveAndCreatePO) {
                            const po = onApproveAndCreatePO(line, {
                              supplier: line.selectedSupplier,
                              price: line.proposedPrice || line.lastPaid || 0,
                            })
                            if (po) setWhatsappPo(po)
                          }
                        }}
                      >
                        <MessageSquare size={13} /> Approve & WhatsApp PO
                      </button>
                    ) : line.stage === 'Approved' || line.stage === 'Need approved' ? (
                      <button
                        className="btn btn-primary"
                        style={{ minHeight: 32, fontSize: 12 }}
                        onClick={(e) => {
                          e.stopPropagation()
                          const po = onCreatePO(line)
                          if (po) setWhatsappPo(po)
                        }}
                      >
                        {t.createPo} & WhatsApp
                      </button>
                    ) : line.stage === 'Price review' ? (
                      <button
                        className="btn btn-outline"
                        style={{ minHeight: 32, fontSize: 12 }}
                        onClick={(e) => {
                          e.stopPropagation()
                          onNavigate('price_review', line.lineId)
                        }}
                      >
                        Price review
                      </button>
                    ) : (
                      <span className="pill pill-green" style={{ fontSize: 11.5 }}>{line.stage}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Right: Selected Item Detail & Quote Entry */}
        {selectedLine && (
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <div className="item-thumb" style={{ width: 48, height: 48, fontSize: 26 }}>{selectedLine.emoji}</div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>
                  {selectedLine.itemName} · {selectedLine.qty} {selectedLine.unit}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {selectedLine.prId} · {branchName(selectedLine.branchId)} · Rev {selectedLine.revision}
                </div>
              </div>
            </div>

            {!canSeePrices ? (
              <div className="notice notice-amber">
                <Lock size={16} />
                <span>Supplier prices & quotes are hidden for this role (ACC02).</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Last paid in Poster</span>
                  <strong>EGP {selectedLine.lastPaid}/{selectedLine.unit}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Approved ceiling</span>
                  <strong>EGP {selectedLine.ceiling}/{selectedLine.unit}</strong>
                </div>

                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Supplier (incl. live Poster suppliers for {branchName(selectedLine.branchId)})
                  </label>
                  <select
                    className="input"
                    style={{ width: '100%' }}
                    value={quoteSupplier || selectedLine.selectedSupplier || ''}
                    onChange={(e) => setQuoteSupplier(e.target.value)}
                  >
                    <option value={selectedLine.selectedSupplier}>{selectedLine.selectedSupplier}</option>
                    {branchSuppliers.map((s) => (
                      <option key={s.poster_supplier_id} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: 12.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    New supplier quote (EGP / {selectedLine.unit})
                  </label>
                  <input
                    type="number"
                    className="input"
                    style={{ width: '100%', fontWeight: 700 }}
                    value={quotePrice || selectedLine.proposedPrice || ''}
                    onChange={(e) => setQuotePrice(e.target.value)}
                  />
                </div>

                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Delivery: <strong>Included</strong> · Tax basis: <strong>Excluding tax</strong>
                </div>

                {!selectedLine.needApproved ? (
                  <button
                    className="btn btn-primary btn-lg"
                    style={{ marginTop: 6 }}
                    onClick={() => {
                      if (onApproveAndCreatePO) {
                        const po = onApproveAndCreatePO(selectedLine, {
                          supplier: quoteSupplier || selectedLine.selectedSupplier,
                          price: Number(quotePrice || selectedLine.proposedPrice || selectedLine.lastPaid || 0),
                        })
                        if (po) setWhatsappPo(po)
                      }
                    }}
                  >
                    <MessageSquare size={16} /> Approve Chef Request & Send via WhatsApp
                  </button>
                ) : (
                  <button
                    className="btn btn-primary btn-lg"
                    style={{ marginTop: 6 }}
                    onClick={() => {
                      onSendQuoteToCostControl(selectedLine.prId, selectedLine.lineId, {
                        supplier: quoteSupplier || selectedLine.selectedSupplier,
                        price: Number(quotePrice || selectedLine.proposedPrice),
                      })
                    }}
                  >
                    <Send size={16} /> {t.sendToCostControl}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Active Supplier Orders (POs) */}
      <div className="card">
        <div className="card-title">
          <span>Supplier Purchase Orders (POs) & WhatsApp Evidence</span>
          <span className="pill pill-gray">{state.pos.length} POs</span>
        </div>
        <div className="table-wrap" style={{ border: 'none' }}>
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
                  <td>{po.emoji} {po.itemName} ({po.orderedQty} {po.unit})</td>
                  {canSeePrices && <td><strong>EGP {po.invoiceAmount.toLocaleString()}</strong></td>}
                  <td>
                    <span className={`pill ${po.status === 'Received' ? 'pill-green' : po.status === 'Part received' ? 'pill-amber' : 'pill-blue'}`}>
                      {po.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-outline"
                        style={{ minHeight: 32, fontSize: 12 }}
                        onClick={() => setWhatsappPo(po)}
                      >
                        <MessageSquare size={14} /> {t.copyWhatsapp}
                      </button>
                      {po.status === 'Sent' && (
                        <button
                          className="btn btn-primary"
                          style={{ minHeight: 32, fontSize: 12 }}
                          onClick={() => onUpdatePOStatus(po.id, 'Confirmed')}
                        >
                          Mark Confirmed
                        </button>
                      )}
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
              Mohamed Noman sends this order via WhatsApp to <strong>{whatsappPo.supplier}</strong>. Once marked Sent, the Chef receives & checks it under Deliveries.
            </p>
            <textarea
              className="textarea"
              style={{ minHeight: 170, fontFamily: 'monospace', fontSize: 12.5 }}
              readOnly
              value={formatWhatsappMessage(whatsappPo)}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14, flexWrap: 'wrap' }}>
              <button
                className="btn btn-outline"
                onClick={() => {
                  navigator.clipboard?.writeText(formatWhatsappMessage(whatsappPo))
                  setCopiedId(whatsappPo.id)
                }}
              >
                <Copy size={15} /> {copiedId === whatsappPo.id ? 'Copied!' : 'Copy'}
              </button>
              <a
                className="btn btn-outline"
                href={`https://wa.me/?text=${encodeURIComponent(formatWhatsappMessage(whatsappPo))}`}
                target="_blank"
                rel="noreferrer"
                onClick={() => onUpdatePOStatus(whatsappPo.id, 'Sent')}
              >
                <ExternalLink size={15} /> Open WhatsApp & Send
              </a>
              <button
                className="btn btn-primary"
                onClick={() => {
                  onUpdatePOStatus(whatsappPo.id, 'Sent')
                  setWhatsappPo(null)
                }}
              >
                <CheckCircle2 size={15} /> Mark Sent to Supplier (Route to Chef)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Mohamed Noman Claim + Invoice Form Modal */}
      {claimModalIss && claimForm && (
        <div className="modal-backdrop" onClick={() => setClaimModalIss(null)}>
          <div className="modal-box" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, marginBottom: 4 }}>
              Mohamed Noman — Supplier Discrepancy & Invoice Form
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
