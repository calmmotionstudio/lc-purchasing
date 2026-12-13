import React, { useState } from 'react'
import { AlertTriangle, CheckCircle2, RotateCcw, Lock } from 'lucide-react'
import { BRANCHES } from '../data/seedData'

export default function PriceReviewView({
  state,
  branchFilter,
  focusedLineId,
  role,
  lang,
  t,
  onApprovePrice,
  onReturnPrice,
}) {
  const canSeePrices = role.canViewPrices
  const branchObj = BRANCHES.find((x) => x.id === branchFilter) || BRANCHES[0]
  const branchTitle = lang === 'ar' ? branchObj.nameAr : branchObj.name

  const allLines = state.prs
    .filter((pr) => pr.branchId === branchObj.id)
    .flatMap((pr) =>
      pr.lines.map((l) => ({ ...l, prId: pr.id, branchId: pr.branchId, createdAt: pr.createdAt }))
    )

  const reviewable = allLines.filter((l) => !l.priceApproved && l.needApproved)
  const [selectedId, setSelectedId] = useState(focusedLineId || reviewable[0]?.lineId || allLines[0]?.lineId)
  const line = allLines.find((l) => l.lineId === selectedId) || reviewable[0] || allLines[0]

  const [chosenQuoteIdx, setChosenQuoteIdx] = useState(0)
  const [customPrice, setCustomPrice] = useState('')
  const [reason, setReason] = useState('')

  if (!canSeePrices) {
    return (
      <div className="card">
        <div className="notice notice-amber">
          <Lock size={20} />
          <div>
            <strong>{lang === 'ar' ? 'الأسعار مخفية لهذا الدور' : 'Prices are hidden for this role'}</strong>
          </div>
        </div>
      </div>
    )
  }

  if (!line) {
    return (
      <div className="card">
        <div className="notice notice-green">
          <CheckCircle2 size={18} />
          <span>{lang === 'ar' ? `لا توجد أسعار للمراجعة في ${branchTitle}` : `No prices waiting for review in ${branchTitle}.`}</span>
        </div>
      </div>
    )
  }

  const quotes = line.quotes && line.quotes.length > 0
    ? line.quotes
    : [{ supplier: line.selectedSupplier || 'Approved Supplier', price: line.proposedPrice || line.lastPaid, delivery: 'Included', date: 'Tomorrow' }]

  const activeQuote = quotes[chosenQuoteIdx] || quotes[0]
  const effectivePrice = customPrice !== '' && Number(customPrice) > 0 ? Number(customPrice) : activeQuote.price
  const lowestPrice = Math.min(...quotes.map((q) => q.price))
  const driftEgpPerUnit = effectivePrice - (line.ceiling || line.lastPaid || effectivePrice)
  const driftTotal = driftEgpPerUnit * line.qty
  const baseForPct = line.ceiling || line.lastPaid || effectivePrice || 1
  const driftPct = Math.round((driftEgpPerUnit / baseForPct) * 100)
  const needsJustification = effectivePrice > lowestPrice || effectivePrice > (line.ceiling || effectivePrice)
  const canAct = role.canApprovePrice && !line.priceApproved
  const currentIdx = Math.max(0, allLines.findIndex((l) => l.lineId === line.lineId))
  const approvedCount = allLines.filter((l) => l.priceApproved).length

  const selectLine = (targetLineId) => {
    setSelectedId(targetLineId)
    setChosenQuoteIdx(0)
    setCustomPrice('')
    setReason('')
  }

  return (
    <div>
      {/* Clear Restaurant Context + Sequential Progress Bar */}
      <div
        className="card"
        style={{
          marginBottom: 14,
          padding: '12px 16px',
          background: '#f4faf6',
          border: '1.5px solid #bfe3cd',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: allLines.length > 1 ? 10 : 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="pill pill-green" style={{ fontSize: 12.5, fontWeight: 800 }}>
              🏪 {branchTitle}
            </span>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#36473d' }}>
              {line.prId} · {lang === 'ar' ? `بند ${currentIdx + 1} من ${allLines.length}` : `Step ${currentIdx + 1} of ${allLines.length}`}
            </span>
            <span className="pill" style={{ background: '#ffffff', border: '1px solid #cfd9cb', fontSize: 12, color: '#0e3a2a' }}>
              <CheckCircle2 size={13} color="#16a34a" /> {approvedCount}/{allLines.length} {lang === 'ar' ? 'معتمد' : 'approved'}
            </span>
          </div>

          {allLines.length > 1 && (
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ minHeight: 32, fontSize: 12.5, padding: '0 10px' }}
                disabled={currentIdx === 0}
                onClick={() => selectLine(allLines[currentIdx - 1].lineId)}
              >
                ← {lang === 'ar' ? 'السابق' : 'Prev'}
              </button>
              <button
                type="button"
                className="btn btn-outline"
                style={{ minHeight: 32, fontSize: 12.5, padding: '0 10px' }}
                disabled={currentIdx >= allLines.length - 1}
                onClick={() => selectLine(allLines[currentIdx + 1].lineId)}
              >
                {lang === 'ar' ? 'التالي' : 'Next'} →
              </button>
            </div>
          )}
        </div>

        {allLines.length > 1 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {allLines.map((l, idx) => {
              const isCurrent = l.lineId === line.lineId
              const isDone = Boolean(l.priceApproved)
              return (
                <button
                  key={l.lineId}
                  type="button"
                  onClick={() => selectLine(l.lineId)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: isCurrent ? 800 : 600,
                    cursor: 'pointer',
                    border: isCurrent
                      ? '1.5px solid #0e3a2a'
                      : isDone
                      ? '1px solid #86efac'
                      : '1px solid #d5dfd7',
                    background: isCurrent ? '#0e3a2a' : isDone ? '#dcfce7' : '#ffffff',
                    color: isCurrent ? '#ffffff' : isDone ? '#15803d' : '#1e2c24',
                  }}
                >
                  {isDone && <CheckCircle2 size={13} />}
                  <span>{idx + 1}. {lang === 'ar' ? l.itemNameAr : l.itemName}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="item-thumb" style={{ width: 56, height: 56, fontSize: 30 }}>{line.emoji}</div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h1 className="page-title" style={{ margin: 0 }}>{t.checkPriceTitle}</h1>
              {line.priceApproved && (
                <span className="pill pill-green" style={{ fontSize: 12 }}>
                  <CheckCircle2 size={13} /> {lang === 'ar' ? 'تمت الموافقة' : 'Approved'}
                </span>
              )}
            </div>
            <p className="page-subtitle">
              {branchTitle} · <strong>{lang === 'ar' ? line.itemNameAr : line.itemName}</strong> · {line.qty} {line.unit}
            </p>
          </div>
        </div>
      </div>

      {/* 3 Big Simple Price Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, marginBottom: 14 }}>
        <div className="card" style={{ background: 'var(--bg-subtle)' }}>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>{t.lastDeliveryPrice}:</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{line.lastPaid} EGP/{line.unit}</div>
        </div>
        <div className="card" style={{ background: 'var(--bg-subtle)' }}>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>{t.allowedPrice}:</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{line.ceiling} EGP/{line.unit}</div>
        </div>
        <div className="card" style={{ background: driftTotal > 0 ? '#fff5df' : 'var(--green-bg)', borderColor: driftTotal > 0 ? 'var(--amber-border)' : '#bfe3cd' }}>
          <div style={{ fontSize: 13, color: driftTotal > 0 ? 'var(--amber-text)' : 'var(--green-text)', marginBottom: 6 }}>{t.chosenPrice}:</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: driftTotal > 0 ? 'var(--amber-text)' : 'var(--green-text)' }}>
            {effectivePrice} EGP/{line.unit}
          </div>
        </div>
      </div>

      {driftTotal > 0 && (
        <div className="notice notice-amber" style={{ marginBottom: 16, fontWeight: 600 }}>
          <AlertTriangle size={18} />
          <span>
            {lang === 'ar'
              ? `أغلى بنسبة ${driftPct}% · +${driftTotal.toLocaleString()} EGP لـ ${line.qty} ${line.unit}`
              : `${driftPct}% more expensive · +${driftTotal.toLocaleString()} EGP for ${line.qty} ${line.unit}`}
          </span>
        </div>
      )}

      {/* Simple Supplier Table */}
      <div className="table-wrap" style={{ marginBottom: 16 }}>
        <table>
          <thead>
            <tr>
              <th></th>
              <th>{lang === 'ar' ? 'المورد' : 'Supplier'}</th>
              <th>{lang === 'ar' ? 'السعر' : 'Price'}</th>
              <th>{lang === 'ar' ? 'امتى هيوصل' : 'When'}</th>
              <th>{lang === 'ar' ? 'التوصيل' : 'Delivery'}</th>
            </tr>
          </thead>
          <tbody>
            {quotes.map((q, idx) => (
              <tr
                key={q.supplier + idx}
                className={`clickable ${chosenQuoteIdx === idx ? 'selected' : ''}`}
                onClick={() => setChosenQuoteIdx(idx)}
              >
                <td style={{ width: 40 }}>
                  <input type="radio" checked={chosenQuoteIdx === idx} onChange={() => setChosenQuoteIdx(idx)} />
                </td>
                <td><strong>{q.supplier}</strong></td>
                <td><strong>{q.price} EGP/{line.unit}</strong></td>
                <td>{q.date || 'Tomorrow'}</td>
                <td>{q.delivery || 'Included'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Propose own price + Justification */}
      <div className="card">
        {role.canApprovePrice && (
          <div style={{ marginBottom: 14 }}>
            <label style={{ fontWeight: 700, fontSize: 14, display: 'block', marginBottom: 6 }}>
              {lang === 'ar' ? `اقترح سعرك الخاص (EGP / ${line.unit}) — اختياري` : `Propose your own price (EGP / ${line.unit}) — optional`}
            </label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="number"
                min="0"
                step="any"
                className="input"
                style={{ maxWidth: 200 }}
                placeholder={String(activeQuote.price || '')}
                value={customPrice}
                onChange={(e) => setCustomPrice(e.target.value)}
              />
              {customPrice !== '' && (
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ minHeight: 34, fontSize: 12 }}
                  onClick={() => setCustomPrice('')}
                >
                  {lang === 'ar' ? 'إلغاء السعر المقترح' : 'Reset'}
                </button>
              )}
            </div>
          </div>
        )}

        <label style={{ fontWeight: 700, fontSize: 15, display: 'block', marginBottom: 8 }}>
          {t.whyMoreExpensive} {needsJustification ? '*' : ''}
        </label>
        {needsJustification && (
          <div className="chip-row" style={{ marginBottom: 10 }}>
            {[
              lang === 'ar' ? 'المورد الأساسي مخلص' : 'Regular supplier out of stock',
              lang === 'ar' ? 'جودة أحسن' : 'Better quality',
              lang === 'ar' ? 'محتاجينه ضروري النهاردة' : 'Urgent delivery today',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                className={`chip-btn ${reason === chip ? 'active' : ''}`}
                onClick={() => setReason(chip)}
              >
                {chip}
              </button>
            ))}
          </div>
        )}
        <textarea
          className="textarea"
          placeholder={lang === 'ar' ? 'أو اكتب السبب هنا...' : 'Or type another reason here...'}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        {needsJustification && !reason.trim() && (
          <div style={{ fontSize: 12.5, color: 'var(--amber-text)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
            <AlertTriangle size={14} />
            <span>{lang === 'ar' ? 'مينفعش توافق من غير ما تكتب السبب' : 'Cannot approve without a written reason'}</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
          <button
            className="btn btn-primary btn-lg"
            disabled={!canAct || (needsJustification && !reason.trim())}
            onClick={() => {
              onApprovePrice(line.prId, line.lineId, {
                supplier: activeQuote.supplier,
                price: effectivePrice,
                reason: reason.trim() || (customPrice ? `Owner proposed ${effectivePrice} EGP/${line.unit}` : 'Within allowed price'),
              })
              const nextPending = allLines.find((l) => l.lineId !== line.lineId && !l.priceApproved)
              if (nextPending) selectLine(nextPending.lineId)
            }}
          >
            <CheckCircle2 size={17} /> {t.approvePrice}
          </button>
          <button
            className="btn btn-outline btn-lg"
            disabled={!canAct}
            onClick={() =>
              onReturnPrice(
                line.prId,
                line.lineId,
                customPrice
                  ? `Owner target price: ${effectivePrice} EGP/${line.unit}${reason ? ` — ${reason}` : ''}`
                  : reason || 'Returned to Cost Control Office'
              )
            }
          >
            <RotateCcw size={17} /> {t.returnToNoman}
          </button>
        </div>
      </div>
    </div>
  )
}
