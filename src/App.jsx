import React, { useState, useEffect, useMemo } from 'react'
import { INITIAL_STATE, BRANCHES, CURATED_CATALOG } from './data/seedData'

const STORAGE_KEY = 'lc_unified_purchasing_v6'
const AUTH_STORAGE_KEY = 'lc_auth_role_v1'

const ROLES = [
  { id: 'staff', labelEn: 'Kitchen / Bar', labelAr: 'المطبخ / البار', icon: '🍳', pin: '1111', desc: 'View restaurant inventory, report breakage & request equipment', tabs: ['inventory', 'periodic'] },
  { id: 'manager', labelEn: 'Restaurant Manager', labelAr: 'مدير المطعم', icon: '🧑‍💼', pin: '2222', desc: 'Update inventory, report breakage, receiving & equipment orders', tabs: ['inventory', 'periodic', 'receiving', 'shortages'] },
  { id: 'owner', labelEn: 'Owner · Lyudmyla', labelAr: 'المالكة · ليودميلا', icon: '👑', pin: null, desc: 'Inspect inventory across all 4 restaurants, final approvals & history', tabs: ['inventory', 'periodic', 'history', 'shortages'] },
]

const ITEM_IMAGES = {
  'CAT-IRG': './items/irish-coffee-glass.jpg',
  'CAT-LTG': './items/latte-glass.jpg',
  'CAT-ESP-U': './items/espresso-underline.jpg',
  'CAT-ESP-C': './items/espresso-cup.jpg',
  'CAT-CAP-C': './items/cappuccino-cup.jpg',
  'CAT-AMR-C': './items/americano-cup.jpg',
  'CAT-SUG-J': './items/jar-for-sugar.jpg',
  'CAT-MLK-J': './items/milk-jar.jpg',
  'CAT-CAP-U': './items/cappuccino-underline.jpg',
  'CAT-AMR-U': './items/americano-underline.jpg',
  'CAT-MSR': './items/measure.jpg',
  'CAT-TEAP': './items/tea-pot.jpg',
  'CAT-MICC': './items/metal-ice-cream-cup.jpg',
  'CAT-SCHW-OF': './items/schweppes-old-fashion.jpg',
  'CAT-HB-300': './items/hi-ball-300ml.jpg',
  'CAT-COKE-G': './items/coca-cola-glass.jpg',
  'CAT-SPK-G': './items/sparkling-wine-glass.jpg',
  'CAT-CKG': './items/cocktail-glass.jpg',
  'CAT-OF-G': './items/old-fashion-glass.jpg',
  'CAT-HB-400': './items/hi-ball-400ml.jpg',
  'CAT-SHK': './items/bar-shaker.jpg',
  'CAT-WNG': './items/wine-glass.jpg',
  'CAT-BEER-L': './items/beer-glass-large.jpg',
  'CAT-BEER-S': './items/beer-glass-small.jpg',
  'CAT-FLDR-C': './items/folder-car.jpg',
  'CAT-WCB': './items/wooden-cutlery-box.jpg',
  'CAT-ASHT': './items/ashtray.jpg',
  'CAT-BBP-L': './items/bb-plate-large.jpg',
  'CAT-BBP-S': './items/bb-plate-small.jpg',
  'CAT-SAN-B': './items/sanitizer-bottle-black.jpg',
  'CAT-SAN-G': './items/sanitizer-bottle-grey.jpg',
  'CAT-BCJ': './items/black-cutlery-jar.jpg',
  'CAT-FORK': './items/fork.jpg',
  'CAT-KNIFE': './items/knife.jpg',
  'CAT-HURR-G': './items/hurricane-glass.jpg',
  'CAT-DAIQ-G': './items/daiquiri-glass.jpg',
  'CAT-BLND': './items/blender.jpg',
  'CAT-DRIER': './items/drier-machine.jpg',
  'CAT-GRND': './items/coffee-grinder.jpg',
  'CAT-LATT-S': './items/latte-spoon.jpg',
  'CAT-TEA-S': './items/tea-spoon.jpg',
  'CAT-SOUP-S': './items/soup-spoon.jpg',
}

function getItemPhotoByName(itemName, customPhoto, bId = 'cairo') {
  if (customPhoto) return customPhoto
  if (bId && bId !== 'cairo') return null
  const q = (itemName || '').trim().toLowerCase()
  if (!q) return null
  const cat = CURATED_CATALOG.find((c) => c.name.toLowerCase() === q)
  return cat && ITEM_IMAGES[cat.id] ? ITEM_IMAGES[cat.id] : null
}

function formatEGP(val) {
  return Number(val || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function buildInitialInventoryCounts() {
  const counts = {}
  for (const b of BRANCHES) {
    counts[b.id] = {}
    for (const item of CURATED_CATALOG) {
      counts[b.id][item.id] = Number(item.posterStock?.[b.id] ?? 0)
    }
  }
  return counts
}

function loadState() {
  const defaultCounts = buildInitialInventoryCounts()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        ...INITIAL_STATE,
        ...parsed,
        posterSnapshot: INITIAL_STATE.posterSnapshot,
        inventoryCounts: parsed.inventoryCounts || defaultCounts,
        inventoryLog: parsed.inventoryLog || [],
      }
    }
  } catch (e) {
    // ignore
  }
  return { ...INITIAL_STATE, inventoryCounts: defaultCounts, inventoryLog: [] }
}

export default function App() {
  const isDemoMode = typeof window !== 'undefined' && window.location.search.includes('demo=1')
  const isStartMode = typeof window !== 'undefined' && window.location.search.includes('start=1')
  const [authRoleId, setAuthRoleId] = useState(() => {
    if (isDemoMode) return 'owner'
    if (isStartMode) {
      try {
        localStorage.removeItem(AUTH_STORAGE_KEY)
        localStorage.removeItem('lc_auth_branch_v2')
      } catch (e) {
        // ignore
      }
      return null
    }
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY)
      return ROLES.some((r) => r.id === saved) ? saved : null
    } catch (e) {
      return null
    }
  })
  const [authBranchSelected, setAuthBranchSelected] = useState(() => {
    if (isDemoMode) return true
    if (isStartMode) return false
    try {
      const savedRole = localStorage.getItem(AUTH_STORAGE_KEY)
      if (!ROLES.some((r) => r.id === savedRole)) return false
      if (savedRole === 'owner') return true
      return Boolean(localStorage.getItem('lc_auth_branch_v2'))
    } catch (e) {
      return false
    }
  })
  const [pendingPinRole, setPendingPinRole] = useState(null)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')

  const [state, setState] = useState(loadState)
  const [branchId, setBranchId] = useState(() => {
    try {
      return localStorage.getItem('lc_auth_branch_v2') || 'boho'
    } catch (e) {
      return 'boho'
    }
  })
  const [roleId, setRoleId] = useState(() => authRoleId || 'owner')
  const [lang, setLang] = useState('en')
  const [activeTab, setActiveTab] = useState('inventory')
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (authRoleId && authRoleId !== 'owner') {
      setRoleId(authRoleId)
    }
  }, [authRoleId])

  const loginAsRole = (r) => {
    if (!r.pin) {
      localStorage.setItem(AUTH_STORAGE_KEY, r.id)
      setAuthRoleId(r.id)
      setRoleId(r.id)
      if (r.id === 'owner') {
        setAuthBranchSelected(true)
      } else {
        localStorage.removeItem('lc_auth_branch_v2')
        setAuthBranchSelected(false)
      }
      setPendingPinRole(null)
      setPinInput('')
      setPinError('')
      return
    }
    setPendingPinRole(r)
    setPinInput('')
    setPinError('')
  }

  const submitPinLogin = (e) => {
    e.preventDefault()
    if (!pendingPinRole) return
    if (pinInput.trim() === pendingPinRole.pin) {
      localStorage.setItem(AUTH_STORAGE_KEY, pendingPinRole.id)
      setAuthRoleId(pendingPinRole.id)
      setRoleId(pendingPinRole.id)
      if (pendingPinRole.id === 'owner') {
        setAuthBranchSelected(true)
      } else {
        localStorage.removeItem('lc_auth_branch_v2')
        setAuthBranchSelected(false)
      }
      setPendingPinRole(null)
      setPinInput('')
      setPinError('')
    } else {
      setPinError('Incorrect PIN. Please try again.')
    }
  }

  const selectBranchAndEnter = (bId) => {
    setBranchId(bId)
    localStorage.setItem('lc_auth_branch_v2', bId)
    setAuthBranchSelected(true)
  }

  const changeRestaurantScreen = () => {
    localStorage.removeItem('lc_auth_branch_v2')
    setAuthBranchSelected(false)
  }

  const lockRoleScreen = () => {
    localStorage.removeItem(AUTH_STORAGE_KEY)
    localStorage.removeItem('lc_auth_branch_v2')
    setAuthRoleId(null)
    setAuthBranchSelected(false)
    setPendingPinRole(null)
    setPinInput('')
    setPinError('')
  }

  const role = ROLES.find((r) => r.id === roleId) || ROLES[0]
  const branch = BRANCHES.find((b) => b.id === branchId) || BRANCHES[0]
  const branchTitle = lang === 'ar' ? branch.nameAr : branch.name
  const isAr = roleId !== 'owner' && lang === 'ar'
  const isUk = roleId === 'owner' && lang === 'uk'

  useEffect(() => {
    if (roleId === 'owner' && lang === 'ar') setLang('en')
    if (roleId !== 'owner' && lang === 'uk') setLang('en')
  }, [roleId, lang])

  useEffect(() => {
    document.documentElement.dir = isAr ? 'rtl' : 'ltr'
    document.documentElement.lang = isAr ? 'ar' : isUk ? 'uk' : 'en'
  }, [isAr, isUk])

  useEffect(() => {
    try {
      const { posterSnapshot, ...rest } = state
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rest))
    } catch (e) {
      // ignore
    }
  }, [state])

  useEffect(() => {
    if (!role.tabs.includes(activeTab)) {
      setActiveTab(role.tabs[0])
    }
  }, [roleId, role.tabs, activeTab])

  const notify = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3200)
  }

  // ============ WHATSAPP NUMBERS ============
  const DEFAULT_WA_PHONES = {
    office: '201000000001',
    costMgr: '201000000003',
    owner: '201000000004',
    supplier: '',
  }
  const [waPhones, setWaPhones] = useState(() => ({
    office: localStorage.getItem('lc_wa_office') || DEFAULT_WA_PHONES.office,
    costMgr: localStorage.getItem('lc_wa_costmgr') || DEFAULT_WA_PHONES.costMgr,
    owner: localStorage.getItem('lc_wa_owner') || DEFAULT_WA_PHONES.owner,
    supplier: localStorage.getItem('lc_wa_supplier') || DEFAULT_WA_PHONES.supplier,
  }))
  const [editingWaPhones, setEditingWaPhones] = useState(false)

  const saveWaPhones = () => {
    localStorage.setItem('lc_wa_office', waPhones.office)
    localStorage.setItem('lc_wa_costmgr', waPhones.costMgr)
    localStorage.setItem('lc_wa_owner', waPhones.owner)
    localStorage.setItem('lc_wa_supplier', waPhones.supplier)
    setEditingWaPhones(false)
    notify(isAr ? '✅ تم حفظ أرقام الواتساب' : '✅ WhatsApp contacts saved')
  }

  const clearWaPhones = () => {
    setWaPhones({ ...DEFAULT_WA_PHONES })
    localStorage.removeItem('lc_wa_office')
    localStorage.removeItem('lc_wa_costmgr')
    localStorage.removeItem('lc_wa_owner')
    localStorage.removeItem('lc_wa_supplier')
    setEditingWaPhones(false)
    notify(isAr ? 'تمت استعادة الأرقام الافتراضية' : 'Default numbers restored')
  }

  const sendWhatsApp = (phone, msg) => {
    const clean = (phone || '').replace(/[^0-9]/g, '')
    if (!clean) {
      alert(isAr ? 'اكتب رقم الواتساب الأول واضغط حفظ' : 'Please enter and save the WhatsApp number first.')
      return
    }
    window.open(`https://wa.me/${clean}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  const printOrderPdf = ({ id, type, branchName, department, date, items, status }) => {
    const win = window.open('', '_blank', 'width=860,height=920')
    if (!win) {
      alert('Please allow pop-ups in your browser to generate the PDF.')
      return
    }
    const rowsHtml = items
      .map(
        (it, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${it.name}</strong>${it.specs ? `<div style="font-size:11px;color:#555">${it.specs}</div>` : ''}</td>
          <td style="text-align:right"><strong>${it.qty}</strong></td>
        </tr>`
      )
      .join('')
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${id} - L&C Operations</title>
      <style>
        body { font-family: Inter, Arial, sans-serif; padding: 28px; color: #15221b; }
        .head { display:flex; justify-content:space-between; align-items:flex-start; border-bottom: 3px solid #0e3a2a; padding-bottom: 12px; margin-bottom: 18px; }
        .brand { font-size: 20px; font-weight: 800; color: #0e3a2a; }
        .meta { font-size: 13px; line-height: 1.5; margin-bottom: 16px; background: #f4f7f3; padding: 12px; border-radius: 8px; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { background: #0e3a2a; color: #fff; padding: 9px 10px; text-align: left; font-size: 13px; }
        td { padding: 9px 10px; border-bottom: 1px solid #dfe6dc; font-size: 13.5px; }
        .foot { margin-top: 24px; font-size: 12px; color: #526359; }
      </style></head><body>
      <div class="head">
        <div><div class="brand">L&amp;C Operations — Purchase Order (${type})</div><div style="font-size:12px;color:#526359">${branchName}</div></div>
        <div style="text-align:right"><strong>${id}</strong><div style="font-size:12px">Date: ${date}</div></div>
      </div>
      <div class="meta">
        <div><strong>Restaurant:</strong> ${branchName}</div>
        <div><strong>Department:</strong> ${department}</div>
        <div><strong>Approval Status:</strong> ${status}</div>
      </div>
      <table><thead><tr><th style="width:40px">#</th><th>Item</th><th style="width:110px;text-align:right">Order Qty</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <div class="foot">Generated from L&amp;C Operations · Ready to send to Supplier</div>
      <script>window.onload = () => { window.print(); }</script></body></html>`)
    win.document.close()
  }

  const sendSupplierWhatsApp = ({ id, branchName, department, date, items }) => {
    const lines = items.map((i) => `- ${i.name}: ${i.qty}`).join('\n')
    sendWhatsApp(
      waPhones.supplier,
      `📦 Purchase Order ${id}\nRestaurant: ${branchName} (${department})\nDate: ${date}\n\nItems to supply:\n${lines}`
    )
  }

  // ============ EQUIPMENT & SUPPLIES STATE ============
  const [perReqNo, setPerReqNo] = useState(`PER-00${state.periodicRequests.length + 1}`)
  const [perDate, setPerDate] = useState('2026-11-24')
  const [perDept, setPerDept] = useState('Restaurant')
  const [perRows, setPerRows] = useState([
    { name: '', specs: '', category: 'Tableware & Glassware', inventory: '0', unitPrice: '', qty: '1', photo: '' },
  ])
  const [savedPerPreview, setSavedPerPreview] = useState(null)
  const [openPerComboIdx, setOpenPerComboIdx] = useState(null)

  const supplyItems = CURATED_CATALOG.filter((c) => c.category === 'Non-food')

  const getBranchStock = (item, bId = branchId) => {
    if (!item) return 0
    const stored = state.inventoryCounts?.[bId]?.[item.id]
    return stored !== undefined ? Number(stored) : Number(item.posterStock?.[bId] ?? 0)
  }

  const getLastInventory = (itemName) => {
    const q = (itemName || '').trim().toLowerCase()
    if (!q) return 0
    // 1. Live branch inventory (updated by Restaurant Manager adjustments or Periodic requests)
    const cat = supplyItems.find((s) => s.name.toLowerCase() === q || s.nameAr === itemName.trim())
    if (cat) return getBranchStock(cat, branchId)
    // 2. Fallback to most recent saved periodic request for this branch
    for (const pr of state.periodicRequests) {
      if (pr.branchId !== branchId) continue
      const found = pr.items.find((i) => i.name.toLowerCase() === q)
      if (found && found.inventory !== undefined) return Number(found.inventory)
    }
    return 0
  }

  const branchPeriodic = state.periodicRequests.filter((p) => p.branchId === branchId)
  const [selectedPerId, setSelectedPerId] = useState(branchPeriodic[0]?.id || state.periodicRequests[0]?.id)
  const activePer = state.periodicRequests.find((p) => p.id === selectedPerId && p.branchId === branchId) || branchPeriodic[0]

  const [stepInputs, setStepInputs] = useState({
    1: { name: '', sig: '', notes: '' },
    2: { name: '', sig: '', notes: '' },
    3: { name: '', sig: '', notes: '' },
  })

  const savePeriodic = () => {
    const items = perRows
      .filter((r) => r.name.trim() && Number(r.qty) > 0)
      .map((r) => {
        const unitPrice = Math.max(0, Number(r.unitPrice || 0))
        const qty = Number(r.qty)
        return {
          name: r.name.trim(),
          specs: r.specs,
          category: r.category,
          inventory: Number(r.inventory || 0),
          unitPrice,
          lineTotal: Number((unitPrice * qty).toFixed(2)),
          photo: getItemPhotoByName(r.name, r.photo, branchId) || '',
          qty,
        }
      })
    if (items.length === 0) {
      notify(isAr ? 'اختر صنفاً واحداً على الأقل أولاً' : 'Please select or type at least 1 item first.')
      return
    }
    const totalCost = Number(items.reduce((s, i) => s + (i.lineTotal || 0), 0).toFixed(2))
    const newId = perReqNo.trim() || `PER-00${state.periodicRequests.length + 1}`
    setSavedPerPreview({
      id: newId,
      branchId,
      branchName: branchTitle,
      date: perDate,
      department: perDept,
      totalCost,
      items,
      targetRole: 'Owner (Lyudmyla)',
    })
  }

  const sendPeriodicFromPreview = () => {
    if (!savedPerPreview) return
    const { id: newId, items, totalCost, date: reqDate, department: reqDept } = savedPerPreview
    const time = new Date().toTimeString().slice(0, 5)
    const submitterLabel = roleId === 'staff' ? 'Kitchen / Bar' : 'Restaurant Manager'
    setState((prev) => {
      const nextBranchCounts = { ...(prev.inventoryCounts?.[branchId] || {}) }
      for (const r of items) {
        const cat = CURATED_CATALOG.find((c) => c.name.toLowerCase() === r.name.toLowerCase())
        if (cat) nextBranchCounts[cat.id] = r.inventory
      }
      return {
        ...prev,
        inventoryCounts: {
          ...(prev.inventoryCounts || {}),
          [branchId]: nextBranchCounts,
        },
        periodicRequests: [
          {
            id: newId,
            branchId,
            date: reqDate,
            department: reqDept,
            totalCost,
            status: 'Waiting Owner Final Approval',
            step1: {
              approved: true,
              name: submitterLabel,
              sig: 'Submitted',
              time,
            },
            step2: {
              approved: true,
              name: submitterLabel,
              sig: 'Direct to Owner',
              time,
            },
            step3: { approved: false, name: '', sig: '', time: '' },
            items,
          },
          ...prev.periodicRequests,
        ],
      }
    })
    setSelectedPerId(newId)
    setSavedPerPreview(null)
    setPerRows([{ name: '', specs: '', category: 'Tableware & Glassware', inventory: '0', unitPrice: '', qty: '1', photo: '' }])
    setPerReqNo(`PER-00${state.periodicRequests.length + 2}`)
    notify(isAr ? `✅ تم إرسال الطلب ${newId} إلى Owner (Lyudmyla)` : `✅ Success! Request ${newId} sent to Owner (Lyudmyla)`)
  }

  const updatePeriodicItemPrice = (perId, itemIdx, priceVal) => {
    const unitPrice = Math.max(0, Number(priceVal || 0))
    setState((prev) => ({
      ...prev,
      periodicRequests: prev.periodicRequests.map((p) => {
        if (p.id !== perId) return p
        const nextItems = p.items.map((it, idx) =>
          idx === itemIdx
            ? { ...it, unitPrice, lineTotal: Number((unitPrice * Number(it.qty || 0)).toFixed(2)) }
            : it
        )
        const totalCost = Number(nextItems.reduce((s, it) => s + Number(it.unitPrice || 0) * Number(it.qty || 0), 0).toFixed(2))
        return { ...p, items: nextItems, totalCost }
      }),
    }))
  }

  const approvePeriodicStep = (perId, stepNum, escalateToOwner = false) => {
    const inp = stepInputs[stepNum]
    if (stepNum !== 3 && (!inp.name.trim() || !inp.sig.trim())) {
      alert(isAr ? 'اكتب الاسم والتوقيع الأول' : 'Please enter Name and Signature first.')
      return
    }
    const time = new Date().toTimeString().slice(0, 5)
    setState((prev) => ({
      ...prev,
      periodicRequests: prev.periodicRequests.map((p) => {
        if (p.id !== perId) return p
        const next = { ...p }
        if (stepNum === 1) {
          next.step1 = { approved: true, name: inp.name.trim(), sig: inp.sig.trim(), notes: inp.notes, time }
          next.status = 'Waiting Cost Control Manager'
        } else if (stepNum === 2) {
          next.step2 = { approved: true, name: inp.name.trim(), sig: inp.sig.trim(), notes: inp.notes, time }
          next.status = escalateToOwner
            ? 'Waiting Owner Final Approval'
            : 'Approved by Cost Control Manager (Sent to Cost Control Office)'
        } else if (stepNum === 3) {
          next.step3 = { approved: true, name: 'Lyudmyla (Owner)', sig: 'Approved', notes: inp.notes, time }
          next.status = 'Fully Approved by Owner'
        }
        return next
      }),
    }))
    notify(
      escalateToOwner
        ? (isAr ? `✅ تم اعتماد ${perId} والإرسال للمالكة` : `✅ ${perId} approved & sent to Owner`)
        : isUk
        ? `✅ ${perId} погоджено`
        : isAr
        ? `✅ تم اعتماد ${perId}`
        : `✅ ${perId} approved`
    )
  }

  const rejectPeriodicStep = (perId, stepNum) => {
    const inp = stepInputs[stepNum]
    const reason = inp.notes?.trim() || (isUk ? 'Відхилено' : isAr ? 'مرفوض' : 'Rejected')
    const time = new Date().toTimeString().slice(0, 5)
    setState((prev) => ({
      ...prev,
      periodicRequests: prev.periodicRequests.map((p) => {
        if (p.id !== perId) return p
        const next = { ...p }
        next.status = stepNum === 3 ? `Rejected by Owner (${reason})` : `Rejected by Cost Control Manager (${reason})`
        if (stepNum === 2) {
          next.step2 = { approved: false, rejected: true, name: inp.name.trim() || 'Cost Control Manager', notes: reason, time }
        }
        if (stepNum === 3) {
          next.step3 = { approved: false, rejected: true, name: 'Lyudmyla (Owner)', notes: reason, time }
        }
        return next
      }),
    }))
    notify(isUk ? `❌ ${perId} відхилено` : isAr ? `❌ تم رفض الطلب ${perId}` : `❌ ${perId} rejected`)
  }

  // ============ RECEIVING -> AUTO-CREATES PENDING SHORTAGES ============
  const branchPOs = state.pos.filter((p) => p.branchId === branchId)
  const [rcvPoId, setRcvPoId] = useState(branchPOs[0]?.id || state.pos[0]?.id)
  const activeRcvPo = branchPOs.find((p) => p.id === rcvPoId) || branchPOs[0]
  const [rcvArrived, setRcvArrived] = useState(activeRcvPo ? String(Math.max(0, activeRcvPo.orderedQty - activeRcvPo.receivedQty)) : '0')
  const [rcvReason, setRcvReason] = useState('Damaged packaging')
  const [rcvTemp, setRcvTemp] = useState('4')
  const [rcvExpiry, setRcvExpiry] = useState('2026-11-28')
  const [rcvNoteNo, setRcvNoteNo] = useState('DN-9012')

  const confirmReceiving = () => {
    if (!activeRcvPo) return
    const rem = Number((activeRcvPo.orderedQty - activeRcvPo.receivedQty).toFixed(3))
    const acc = Math.min(rem, Math.max(0, Number(rcvArrived || 0)))
    const missing = Number((rem - acc).toFixed(3))
    const time = new Date().toTimeString().slice(0, 5)

    setState((prev) => {
      const nextDiscrepancies =
        missing > 0
          ? [
              {
                id: `ISS-${402 + prev.discrepancies.length}`,
                branchId,
                type: 'Arrived Less',
                refDoc: activeRcvPo.id,
                itemName: activeRcvPo.itemName,
                expectedQty: rem,
                actualQty: acc,
                unit: activeRcvPo.unit,
                unmatchedEgp: 0,
                owner: 'Cost Control / Purchasing',
                due: 'Tomorrow 10:00',
                nextAction: `${rcvReason} (DN: ${rcvNoteNo})`,
                status: 'Pending',
                timeline: [
                  { time, text: `Ordered ${rem} ${activeRcvPo.unit}, accepted ${acc} ${activeRcvPo.unit}` },
                  { time, text: `Missing ${missing} ${activeRcvPo.unit} (${rcvReason})` },
                ],
              },
              ...prev.discrepancies,
            ]
          : prev.discrepancies

      return {
        ...prev,
        pos: prev.pos.map((p) =>
          p.id !== activeRcvPo.id
            ? p
            : {
                ...p,
                receivedQty: Number((p.receivedQty + acc).toFixed(3)),
                status: missing === 0 ? 'Received' : 'Part received',
              }
        ),
        discrepancies: nextDiscrepancies,
      }
    })
    notify(
      missing > 0
        ? `Saved! ${missing} ${activeRcvPo.unit} added to Shortages (Pending)`
        : `✅ All ${acc} ${activeRcvPo.unit} received OK`
    )
  }

  // ============ MY ORDERS (STAFF) & HISTORY ============
  const [historyFilter, setHistoryFilter] = useState('All')
  const [expandedHistoryId, setExpandedHistoryId] = useState(null)
  const [myOrdersFilter, setMyOrdersFilter] = useState('All')
  const [myOrdersSearch, setMyOrdersSearch] = useState('')
  const [expandedMyOrderId, setExpandedMyOrderId] = useState(null)
  const [expandedPeriodicId, setExpandedPeriodicId] = useState(null)
  const [expandedOwnerReqId, setExpandedOwnerReqId] = useState(null)
  const [expandedShortageId, setExpandedShortageId] = useState(null)
  const [invCategory, setInvCategory] = useState('Tableware & Glassware')
  const [invFoodSub, setInvFoodSub] = useState('Meat & Seafood')
  const [invBranchPicked, setInvBranchPicked] = useState(false)
  const [invCatOpen, setInvCatOpen] = useState(false)
  const [invSearch, setInvSearch] = useState('')
  const [zoomedInvItem, setZoomedInvItem] = useState(null)
  const [editingInvId, setEditingInvId] = useState(null)
  const [invEditQty, setInvEditQty] = useState('')
  const [invEditReason, setInvEditReason] = useState('')

  const saveInventoryAdjustment = (item) => {
    const newQty = Math.max(0, Number(invEditQty || 0))
    const reason = invEditReason.trim()
    if (!reason) {
      alert(isAr ? 'اكتب سبب التعديل الأول' : 'Please enter a reason (e.g. Broken, Damaged, Recount).')
      return
    }
    const prevQty = getBranchStock(item)
    const time = new Date().toTimeString().slice(0, 5)
    const date = new Date().toISOString().slice(0, 10)
    setState((prev) => ({
      ...prev,
      inventoryCounts: {
        ...(prev.inventoryCounts || {}),
        [branchId]: {
          ...(prev.inventoryCounts?.[branchId] || {}),
          [item.id]: newQty,
        },
      },
      inventoryLog: [
        {
          id: `INV-${Date.now()}`,
          branchId,
          date,
          time,
          itemName: item.name,
          unit: item.unit,
          prevQty,
          newQty,
          reason,
          by: role.labelEn,
        },
        ...(prev.inventoryLog || []),
      ],
    }))
    setEditingInvId(null)
    setInvEditReason('')
    notify(`✅ ${item.name}: ${prevQty} → ${newQty} (${reason})`)
  }

  const compactStatus = (st) => {
    if (!st) return '—'
    if (st.includes('Cost Control Office') && st.includes('Waiting')) return isUk ? '⏳ Офіс CC' : '⏳ CC Office'
    if (st.includes('Cost Control Manager') && st.includes('Waiting')) return isUk ? '⏳ Менеджер CC' : '⏳ CC Mgr'
    if (st.includes('Owner') && st.includes('Waiting')) return isUk ? '⏳ Власник' : '⏳ Owner'
    if (st.includes('Fully Approved')) return isUk ? '✅ Погоджено' : '✅ Owner OK'
    if (st.includes('Approved by Cost Control Manager')) return isUk ? '✅ Погоджено CC' : '✅ CC Approved'
    if (st.includes('Approved by Cost Control Office')) return isUk ? '✅ Погоджено' : '✅ Approved'
    if (st.includes('Rejected')) return isUk ? '❌ Відхилено' : '❌ Rejected'
    return st
  }
  const branchDaily = state.dailyRequests.filter((d) => d.branchId === branchId)
  const [selectedOrderId, setSelectedOrderId] = useState(branchDaily[0]?.id || branchPOs[0]?.id)
  const [orderNoteText, setOrderNoteText] = useState('')
  const branchShortages = state.discrepancies.filter((d) => d.branchId === branchId)

  const addTimelineNote = (id, text) => {
    if (!text.trim()) return
    const time = new Date().toTimeString().slice(0, 5)
    setState((prev) => ({
      ...prev,
      dailyRequests: prev.dailyRequests.map((d) =>
        d.id === id ? { ...d, timeline: [...(d.timeline || []), { time, text: text.trim() }] } : d
      ),
      discrepancies: prev.discrepancies.map((s) =>
        s.id === id ? { ...s, timeline: [...(s.timeline || []), { time, text: text.trim() }] } : s
      ),
    }))
    setOrderNoteText('')
    notify('Note added to timeline')
  }

  if (!authRoleId) {
    return (
      <div className="auth-screen">
        <header className="wa-header">
          <h1>L&amp;C Operations</h1>
          <p>Select your role to enter · Device stays signed in</p>
        </header>
        <div className="auth-body">
          <div style={{ fontSize: 14, color: '#2b3a31', fontWeight: 600 }}>
            Tap your role card below. Owner enters directly without a password; team roles require a 4-digit PIN once per device.
          </div>

          <div className="auth-grid">
            {ROLES.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`auth-role-card ${r.id === 'owner' ? 'owner-card' : ''}`}
                onClick={() => loginAsRole(r)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 22 }}>{r.icon}</span>
                  <span className={`wa-badge compact ${r.pin ? 'gray' : 'green'}`}>
                    {r.pin ? '🔒 PIN' : '🔓 No PIN'}
                  </span>
                </div>
                <strong style={{ fontSize: 15, color: '#0e3a2a', display: 'block' }}>{r.labelEn}</strong>
                <div style={{ fontSize: 12, color: '#526359', marginTop: 4 }}>{r.desc}</div>
              </button>
            ))}
          </div>

          {pendingPinRole && (
            <form className="auth-pin-box" onSubmit={submitPinLogin}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ color: '#0e3a2a' }}>
                  {pendingPinRole.icon} Enter 4-digit PIN for {pendingPinRole.labelEn}
                </strong>
                <button type="button" className="wa-btn ghost" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setPendingPinRole(null)}>
                  Cancel
                </button>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  placeholder="PIN (e.g. 1111)"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  style={{ flex: '1 1 160px', padding: '10px 12px', border: '1.5px solid #0e3a2a', borderRadius: 10, fontSize: 16 }}
                />
                <button type="submit" className="wa-btn">
                  🔓 Enter System
                </button>
              </div>
              {pinError && <div style={{ color: '#b42318', fontSize: 12.5, fontWeight: 700, marginTop: 6 }}>{pinError}</div>}
              <div style={{ fontSize: 11.5, color: '#526359', marginTop: 8 }}>
                Demo PINs — Kitchen/Bar: <b>1111</b> · Restaurant Manager: <b>2222</b>
              </div>
            </form>
          )}
        </div>
      </div>
    )
  }

  if (authRoleId !== 'owner' && !authBranchSelected) {
    return (
      <div className="auth-screen">
        <header className="wa-header">
          <div className="header-eyebrow">● STEP 2 OF 2 · SELECT RESTAURANT</div>
          <h1>{role.icon} {role.labelEn}</h1>
          <p>Choose the restaurant you are working in right now</p>
        </header>
        <div className="auth-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 14, color: '#2b3a31', fontWeight: 600 }}>
              Tap your restaurant below to open its stock, requests &amp; orders.
            </div>
            <button
              type="button"
              className="wa-btn ghost"
              style={{ padding: '6px 12px', fontSize: 12 }}
              onClick={lockRoleScreen}
            >
              ← Switch Role
            </button>
          </div>

          <div className="branch-pick-grid">
            {BRANCHES.map((b) => (
              <button
                key={b.id}
                type="button"
                className="auth-role-card"
                onClick={() => selectBranchAndEnter(b.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 22 }}>🏪</span>
                  <span className="wa-badge compact green">{b.city}</span>
                </div>
                <strong style={{ fontSize: 15.5, color: '#0e3a2a', display: 'block' }}>{b.name}</strong>
                <div style={{ fontSize: 12, color: '#526359', marginTop: 4 }}>{b.nameAr}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="wa-container">
      {/* Deep Forest Green Header */}
      <header className="wa-header">
        <h1>L&amp;C Operations</h1>
        <p>
          {isAr
            ? 'جرد المعدات والأدوات · تحديث المخزون وتسجيل التالف · طلبات التوريد'
            : isUk
            ? 'Інвентар по 4 ресторанах · Залишки та списання · Запити на обладнання'
            : 'Equipment & Supplies Inventory · Stock & Breakage Control · Requests'}
        </p>
      </header>

      {/* Top Controls Bar */}
      <div className="wa-controls-bar">
        <div className="wa-control-group">
          {authRoleId === 'owner' ? (
            <div className="wa-pill-select">
              <span>🏪 {isAr ? 'المطعم:' : isUk ? 'Ресторан:' : 'Restaurant:'}</span>
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {BRANCHES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {isAr ? b.nameAr : b.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="wa-pill-select">
              <span>🏪 <b>{branchTitle}</b></span>
              <button
                type="button"
                className="wa-btn ghost"
                style={{ padding: '2px 8px', fontSize: 11.5, borderRadius: 6 }}
                onClick={changeRestaurantScreen}
              >
                🔄 {isAr ? 'تغيير' : 'Switch'}
              </button>
            </div>
          )}

          {authRoleId === 'owner' ? (
            <div className="wa-pill-select">
              <span>👑 {isUk ? 'Роль:' : 'View Role:'}</span>
              <select value={roleId} onChange={(e) => setRoleId(e.target.value)}>
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isAr ? r.labelAr : r.labelEn}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="wa-pill-select">
              <span>{role.icon} {isAr ? role.labelAr : role.labelEn}</span>
              <button
                type="button"
                className="wa-btn ghost"
                style={{ padding: '2px 8px', fontSize: 11.5, borderRadius: 6 }}
                onClick={lockRoleScreen}
              >
                🔒 Switch
              </button>
            </div>
          )}
        </div>

        <div className="wa-control-group">
          <button className={`wa-lang-btn ${lang === 'en' ? 'active' : ''}`} onClick={() => setLang('en')}>
            EN
          </button>
          {roleId === 'owner' ? (
            <button className={`wa-lang-btn ${lang === 'uk' ? 'active' : ''}`} onClick={() => setLang('uk')}>
              УКР
            </button>
          ) : (
            <button className={`wa-lang-btn ${lang === 'ar' ? 'active' : ''}`} onClick={() => setLang('ar')}>
              مصري
            </button>
          )}
          <button
            className="wa-btn ghost"
            style={{ padding: '6px 10px', fontSize: 12 }}
            onClick={() => {
              localStorage.removeItem(STORAGE_KEY)
              localStorage.removeItem(AUTH_STORAGE_KEY)
              localStorage.removeItem('lc_auth_branch_v2')
              setState(INITIAL_STATE)
              setAuthRoleId(null)
              setAuthBranchSelected(false)
              setPendingPinRole(null)
              setPinInput('')
              setPinError('')
              notify('Reset done')
            }}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Horizontal Top Tabs */}
      <div className="wa-tabs">
        {role.tabs.includes('inventory') && (
          <button className={activeTab === 'inventory' ? 'active' : ''} onClick={() => setActiveTab('inventory')}>
            📦 {isAr ? 'المخزون والجرد' : isUk ? 'Інвентар' : 'Inventory'}
            <small>
              {roleId === 'owner'
                ? (isUk ? 'Залишки та фото по 4 ресторанах' : 'Stock & photos across 4 restaurants')
                : (isAr ? 'تحديث الرصيد وتسجيل التالف' : 'Update counts & report breakage')}
            </small>
          </button>
        )}
        {role.tabs.includes('periodic') && (
          <button className={activeTab === 'periodic' ? 'active' : ''} onClick={() => setActiveTab('periodic')}>
            🍽️ {isAr ? 'معدات وأدوات المطعم' : isUk ? 'Обладнання та інвентар' : 'Equipment & Supplies'}
            <small>
              {isAr
                ? 'أدوات المطبخ والبار والمعدات مع الجرد'
                : isUk
                ? 'Фінальне погодження запитів'
                : roleId === 'owner'
                ? 'Final Approve / Reject for equipment requests'
                : 'Tableware, bar tools & equipment orders'}
            </small>
          </button>
        )}
        {role.tabs.includes('receiving') && (
          <button className={activeTab === 'receiving' ? 'active' : ''} onClick={() => setActiveTab('receiving')}>
            🚚 {isAr ? 'الاستلام' : 'Receiving'}
            <small>{isAr ? 'تأكيد الكمية المستلمة وتسجيل النواقص' : 'Confirm delivery & auto-flag shortages'}</small>
          </button>
        )}
        {role.tabs.includes('history') && (
          <button className={activeTab === 'history' ? 'active' : ''} onClick={() => setActiveTab('history')}>
            📋 {isAr ? 'سجل الطلبات' : isUk ? 'Історія замовлень' : 'Orders History'}
            <small>{isAr ? `سجل طلبات ${branchTitle}` : isUk ? `Усі запити на обладнання · ${branchTitle}` : `Equipment & Supplies log · ${branchTitle}`}</small>
          </button>
        )}
        {role.tabs.includes('shortages') && (
          <button className={activeTab === 'shortages' ? 'active' : ''} onClick={() => setActiveTab('shortages')}>
            ⚠️ {isAr ? 'وصل أقل من المطلوب' : isUk ? 'Нестачі' : 'Shortages'}
            <small>
              {branchShortages.filter((s) => s.status === 'Pending' || s.status === 'Open').length}{' '}
              {isUk ? 'очікує · Нестачі доставки' : 'pending · Short deliveries log'}
            </small>
          </button>
        )}
      </div>

      {/* Main Content Body */}
      <div className="wa-body">
        {/* ================= TAB: EQUIPMENT & SUPPLIES ================= */}
        {activeTab === 'periodic' && (
          <div>
            <div className="section-head-clean">
              <h2>
                {roleId === 'owner'
                  ? `👑 ${isUk ? `Погодження власника · ${branchTitle}` : `Owner Approvals · ${branchTitle}`}`
                  : `🍽️ ${isAr ? `معدات وأدوات المطعم · ${branchTitle}` : `Equipment & Supplies · ${branchTitle}`}`}
              </h2>
              <p>
                {roleId === 'owner'
                  ? (isUk
                      ? 'Тут ви отримуєте запити на обладнання та інвентар для фінального рішення — погодити (Approve) або відхилити (Reject). Натисніть на картку, щоб переглянути деталі.'
                      : 'Review Equipment & Supplies requests from your restaurant teams for final Approve or Reject decision.')
                  : isAr
                  ? 'طلبات المعدات والأطباق والزجاجيات وأدوات المطبخ والبار مع مقارنة الرصيد الحالي.'
                  : 'Requests for Tableware & Glassware, Kitchen & Bar Tools, Small Equipment & Textiles sent to Owner.'}
              </p>
            </div>

            {roleId !== 'owner' && (
              <div className="wa-contacts-bar">
                {!editingWaPhones ? (
                  <div className="wa-contacts-summary">
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <span style={{ fontWeight: 700, color: '#425348' }}>
                        📱 {isAr ? 'جهات اتصال الموافقات:' : 'Approval Contact (WhatsApp):'}
                      </span>
                      <span className="wa-contact-pill">
                        Owner (Lyudmyla): <b>{waPhones.owner || DEFAULT_WA_PHONES.owner}</b>
                      </span>
                    </div>
                    <button
                      type="button"
                      className="wa-contact-edit-btn"
                      onClick={() => setEditingWaPhones(true)}
                    >
                      ✏️ {isAr ? 'تعديل' : 'Edit'}
                    </button>
                  </div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <strong style={{ fontSize: 12.5, color: '#0e3a2a' }}>
                        📱 {isAr ? 'تعديل رقم الواتساب' : 'Edit Owner WhatsApp Number'}
                      </strong>
                      <button
                        type="button"
                        className="wa-contact-edit-btn"
                        onClick={() => setEditingWaPhones(false)}
                      >
                        ✕ {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                    <div className="wa-grid">
                      <div className="wa-field">
                        <label>Owner / Lyudmyla WhatsApp</label>
                        <input placeholder="2010xxxxxxxx" value={waPhones.owner} onChange={(e) => setWaPhones((p) => ({ ...p, owner: e.target.value }))} />
                      </div>
                    </div>
                    <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button className="wa-btn" style={{ padding: '6px 12px', fontSize: 12.5 }} onClick={saveWaPhones}>
                        ✅ Save
                      </button>
                      <button className="wa-btn ghost" style={{ padding: '6px 12px', fontSize: 12.5 }} onClick={clearWaPhones}>
                        ↺ Reset Default
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Restaurant Manager & Kitchen / Bar: Create Equipment & Supplies Request */}
            {(roleId === 'manager' || roleId === 'staff') && (
              !savedPerPreview ? (
                <div className="wa-card">
                <div className="wa-grid-3" style={{ marginBottom: 12 }}>
                  <div className="wa-field">
                    <label>Request No.</label>
                    <input value={perReqNo} onChange={(e) => setPerReqNo(e.target.value)} />
                  </div>
                  <div className="wa-field">
                    <label>Date</label>
                    <input type="date" value={perDate} onChange={(e) => setPerDate(e.target.value)} />
                  </div>
                  <div className="wa-field">
                    <label>Department</label>
                    <select value={perDept} onChange={(e) => setPerDept(e.target.value)}>
                      <option>Restaurant</option>
                      <option>Kitchen</option>
                      <option>Bar</option>
                      <option>Maintenance</option>
                    </select>
                  </div>
                </div>

                <div className="wa-table-wrap">
                  <div className={`per-row-head ${roleId === 'cost_control' ? 'with-pricing' : ''}`}>
                    <div>#</div>
                    <div>{isAr ? 'الفئة' : 'Category'}</div>
                    <div>{isAr ? 'الصنف' : 'Item'}</div>
                    {roleId === 'cost_control' && <div>Photo</div>}
                    <div>{isAr ? 'الموجود حالياً' : 'Have Now'}</div>
                    {roleId === 'cost_control' && <div>Price / Unit</div>}
                    <div>{isAr ? 'المطلوب' : 'Need to Order'}</div>
                    <div></div>
                  </div>
                  {perRows.map((row, idx) => {
                    const catItems = supplyItems.filter((s) => s.subType === row.category)
                    const q = (row.name || '').trim().toLowerCase()
                    const exactMatch = catItems.some((s) => s.name.toLowerCase() === q)
                    const filteredCatItems = !q || exactMatch
                      ? catItems
                      : catItems.filter((s) => s.name.toLowerCase().includes(q) || s.nameAr.includes(row.name.trim()))
                    const resolvedPhoto = getItemPhotoByName(row.name, row.photo, branchId)
                    return (
                      <div key={idx} className={`per-row-grid ${roleId === 'cost_control' ? 'with-pricing' : ''}`}>
                        <div className="item-num-desktop">#{idx + 1}</div>
                        <div className="item-card-top-bar">
                          <strong style={{ color: '#0e3a2a', fontSize: 13.5 }}>
                            {isAr ? `صنف #${idx + 1}` : `Item #${idx + 1}`}
                          </strong>
                          <button
                            type="button"
                            className="wa-btn ghost"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={() => setPerRows((p) => p.filter((_, i) => i !== idx))}
                          >
                            ✕ {isAr ? 'حذف' : 'Remove'}
                          </button>
                        </div>
                        <div>
                          <div className="per-cell-label">
                            <span>{isAr ? 'الفئة' : 'Category'}</span>
                          </div>
                          <select
                            value={row.category}
                            onChange={(e) => {
                              const newCat = e.target.value
                              const firstInCat = supplyItems.find((s) => s.subType === newCat)
                              const lastInv = firstInCat ? getLastInventory(firstInCat.name) : 0
                              setPerRows((p) =>
                                p.map((r, i) =>
                                  i === idx
                                    ? {
                                        ...r,
                                        category: newCat,
                                        name: firstInCat ? firstInCat.name : '',
                                        specs: firstInCat ? firstInCat.spec : '',
                                        inventory: firstInCat ? String(lastInv) : '0',
                                        photo: '',
                                      }
                                    : r
                                )
                              )
                              setOpenPerComboIdx(null)
                            }}
                          >
                            <option value="Tableware & Glassware">{isAr ? 'أطباق وكاسات وأدوات مائدة' : 'Tableware & Glassware'}</option>
                            <option value="Kitchen & Bar Tools">{isAr ? 'أدوات المطبخ والبار' : 'Kitchen & Bar Tools'}</option>
                            <option value="Small Equipment">{isAr ? 'معدات صغيرة' : 'Small Equipment'}</option>
                            <option value="Linen & Textiles">{isAr ? 'مفروشات وملابس' : 'Linen & Textiles'}</option>
                            <option value="Spare Parts">{isAr ? 'قطع غيار' : 'Spare Parts'}</option>
                          </select>
                        </div>

                        <div>
                          <div className="per-cell-label">Item (type or choose)</div>
                          <div className="combo-wrap">
                            <div className="combo-input-row">
                              <input
                                type="text"
                                placeholder={isAr ? 'اكتب أو اختر الصنف...' : 'Type or pick item...'}
                                value={row.name}
                                onFocus={() => setOpenPerComboIdx(idx)}
                                onBlur={() => setTimeout(() => setOpenPerComboIdx((cur) => (cur === idx ? null : cur)), 160)}
                                onChange={(e) => {
                                  const val = e.target.value
                                  const match = catItems.find((s) => s.name.toLowerCase() === val.trim().toLowerCase())
                                  setPerRows((p) =>
                                    p.map((r, i) =>
                                      i === idx
                                        ? {
                                            ...r,
                                            name: val,
                                            specs: match ? match.spec : '',
                                            inventory: match ? String(getLastInventory(match.name)) : r.inventory,
                                          }
                                        : r
                                    )
                                  )
                                  setOpenPerComboIdx(idx)
                                }}
                              />
                              {catItems.length > 0 && (
                                <button
                                  type="button"
                                  className="combo-toggle-btn"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => setOpenPerComboIdx((cur) => (cur === idx ? null : idx))}
                                  aria-label="Toggle items list"
                                >
                                  ▾
                                </button>
                              )}
                            </div>

                            {openPerComboIdx === idx && catItems.length > 0 && (
                              <div className="combo-menu">
                                {filteredCatItems.length === 0 ? (
                                  <div className="combo-option" style={{ color: '#526359', cursor: 'default' }}>
                                    <span>{isAr ? `صنف مخصص: "${row.name}"` : `Custom item: "${row.name}" (will be saved as typed)`}</span>
                                  </div>
                                ) : (
                                  filteredCatItems.map((s) => (
                                    <div
                                      key={s.id}
                                      className="combo-option"
                                      onMouseDown={(e) => {
                                        e.preventDefault()
                                        const lastInv = getLastInventory(s.name)
                                        setPerRows((p) =>
                                          p.map((r, i) =>
                                            i === idx
                                              ? {
                                                  ...r,
                                                  name: s.name,
                                                  specs: s.spec,
                                                  inventory: String(lastInv),
                                                  photo: '',
                                                }
                                              : r
                                          )
                                        )
                                        setOpenPerComboIdx(null)
                                      }}
                                    >
                                      <span>
                                        {getItemPhotoByName(s.name, null, branchId) ? '📷 ' : ''}
                                        <b>{isAr ? s.nameAr : s.name}</b>
                                        <span style={{ color: '#526359', marginInlineStart: 6, fontSize: 12 }}>
                                          {isAr ? s.name : s.nameAr}
                                        </span>
                                      </span>
                                      <small>Stock: {getLastInventory(s.name)}</small>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                          {row.specs && (
                            <div style={{ fontSize: 11.5, color: '#526359', marginTop: 3 }}>
                              {row.specs}
                            </div>
                          )}
                        </div>

                        {roleId === 'cost_control' ? (
                          <>
                            <div className="per-pair-row">
                              <div>
                                <div className="per-cell-label">Inventory Photo (Ref)</div>
                                <div className="per-photo-box">
                                  {resolvedPhoto ? (
                                    <img
                                      src={resolvedPhoto}
                                      alt={row.name || 'Item'}
                                      className="per-photo-thumb"
                                      style={{ cursor: 'pointer' }}
                                      title="Tap to enlarge Inventory photo"
                                      onClick={() =>
                                        setZoomedInvItem({
                                          name: row.name,
                                          spec: row.specs || 'Inventory reference photo',
                                          imgSrc: resolvedPhoto,
                                          qty: row.inventory || 0,
                                          unit: 'pcs',
                                        })
                                      }
                                    />
                                  ) : (
                                    <span
                                      className="per-photo-placeholder"
                                      title="No photo in this restaurant's Inventory"
                                    >
                                      No photo
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div>
                                <div className="per-cell-label">{isAr ? 'الموجود حالياً' : 'Inventory (Have Now)'}</div>
                                <div className="inv-badge-wrap">
                                  <span className="inv-count-pill">{row.inventory || 0}</span>
                                </div>
                              </div>
                            </div>

                            <div className="per-pair-row">
                              <div>
                                <div className="per-cell-label">Price / Unit (1 pc, EGP)</div>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  placeholder="0.00 EGP"
                                  className="per-price-input"
                                  value={row.unitPrice ?? ''}
                                  onChange={(e) => setPerRows((p) => p.map((r, i) => (i === idx ? { ...r, unitPrice: e.target.value } : r)))}
                                />
                              </div>

                              <div>
                                <div className="per-cell-label">Need to Order</div>
                                <div className="stepper-box">
                                  <button
                                    type="button"
                                    className="stepper-btn"
                                    onClick={() =>
                                      setPerRows((p) =>
                                        p.map((r, i) => (i === idx ? { ...r, qty: String(Math.max(0, Number(r.qty || 0) - 1)) } : r))
                                      )
                                    }
                                  >
                                    −
                                  </button>
                                  <input
                                    type="number"
                                    className="stepper-val"
                                    value={row.qty}
                                    onChange={(e) => setPerRows((p) => p.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)))}
                                  />
                                  <button
                                    type="button"
                                    className="stepper-btn plus"
                                    onClick={() =>
                                      setPerRows((p) =>
                                        p.map((r, i) => (i === idx ? { ...r, qty: String(Number(r.qty || 0) + 1) } : r))
                                      )
                                    }
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="per-steppers-pair">
                            <div>
                              <div className="per-cell-label">{isAr ? 'الموجود حالياً' : 'Inventory (Have Now)'}</div>
                              <div className="inv-badge-wrap">
                                <span className="inv-count-pill">{row.inventory || 0}</span>
                                {(roleId === 'manager' || roleId === 'staff') && (
                                  <div className="inv-arrow-stack">
                                    <button
                                      type="button"
                                      className="inv-arrow-btn"
                                      title="Increase inventory"
                                      onClick={() =>
                                        setPerRows((p) =>
                                          p.map((r, i) => (i === idx ? { ...r, inventory: String(Number(r.inventory || 0) + 1) } : r))
                                        )
                                      }
                                    >
                                      ▲
                                    </button>
                                    <button
                                      type="button"
                                      className="inv-arrow-btn"
                                      title="Decrease inventory"
                                      onClick={() =>
                                        setPerRows((p) =>
                                          p.map((r, i) => (i === idx ? { ...r, inventory: String(Math.max(0, Number(r.inventory || 0) - 1)) } : r))
                                        )
                                      }
                                    >
                                      ▼
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div>
                              <div className="per-cell-label">Need to Order</div>
                              <div className="stepper-box">
                                <button
                                  type="button"
                                  className="stepper-btn"
                                  onClick={() =>
                                    setPerRows((p) =>
                                      p.map((r, i) => (i === idx ? { ...r, qty: String(Math.max(0, Number(r.qty || 0) - 1)) } : r))
                                    )
                                  }
                                >
                                  −
                                </button>
                                <input
                                  type="number"
                                  className="stepper-val"
                                  value={row.qty}
                                  onChange={(e) => setPerRows((p) => p.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)))}
                                />
                                <button
                                  type="button"
                                  className="stepper-btn plus"
                                  onClick={() =>
                                    setPerRows((p) =>
                                      p.map((r, i) => (i === idx ? { ...r, qty: String(Number(r.qty || 0) + 1) } : r))
                                    )
                                  }
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="per-remove-desktop-cell">
                          <button className="wa-btn ghost" style={{ padding: '6px 10px' }} onClick={() => setPerRows((p) => p.filter((_, i) => i !== idx))}>✕</button>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {roleId === 'cost_control' && (() => {
                  const draftTotal = perRows.reduce((s, r) => s + Number(r.unitPrice || 0) * Number(r.qty || 0), 0)
                  const totalUnits = perRows.reduce((s, r) => s + Number(r.qty || 0), 0)
                  return (
                    <div className="per-total-bar">
                      <div style={{ fontSize: 13, color: '#2b3a31' }}>
                        <strong>Total Order Cost (Price × Qty)</strong>
                        <div style={{ fontSize: 11.5, color: '#526359', marginTop: 2 }}>
                          {perRows.filter((r) => r.name.trim()).length} items · {totalUnits} units
                        </div>
                      </div>
                      <strong style={{ fontSize: 17, color: '#0e3a2a' }}>
                        💰 {formatEGP(draftTotal)} EGP
                      </strong>
                    </div>
                  )
                })()}

                <div className="per-actions-bar">
                  <button
                    className="wa-btn ghost"
                    onClick={() =>
                      setPerRows((p) => [
                        ...p,
                        { name: '', specs: '', category: 'Tableware & Glassware', inventory: '0', unitPrice: '', qty: '1', photo: '' },
                      ])
                    }
                  >
                    + Add Item
                  </button>
                  <button className="wa-btn" onClick={savePeriodic}>
                    ✅ {isAr ? 'حفظ الطلب' : 'Save Equipment Request'}
                  </button>
                </div>
                </div>
              ) : (
                  <div className="draft-review-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <b style={{ fontSize: 15.5, color: '#0e3a2a' }}>
                          📋 Draft Review · {savedPerPreview.id}
                        </b>
                        <div style={{ fontSize: 12.5, color: '#526359', marginTop: 3 }}>
                          🏪 {savedPerPreview.branchName} ({savedPerPreview.department}) · 📅 {savedPerPreview.date}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="draft-edit-btn"
                        onClick={() => setSavedPerPreview(null)}
                      >
                        ✏️ Edit
                      </button>
                    </div>

                    <div style={{ marginTop: 12, background: '#ffffff', border: '1px solid #d5ded2', borderRadius: 10, padding: '8px 12px' }}>
                      {savedPerPreview.items.map((item, idx) => (
                        <div key={idx} className="history-detail-row" style={{ alignItems: 'center', gap: 10 }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {item.photo && <img src={item.photo} alt={item.name} className="per-photo-thumb" style={{ width: 34, height: 34 }} />}
                            <span>
                              <strong>{item.name}</strong>
                              <span style={{ color: '#526359', marginInlineStart: 6, fontSize: 12 }}>
                                ({item.category} · Have: {item.inventory})
                              </span>
                            </span>
                          </span>
                          <span style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                            <strong style={{ color: '#0e3a2a' }}>× {item.qty}</strong>
                            {roleId === 'cost_control' && item.unitPrice > 0 && (
                              <span style={{ display: 'block', fontSize: 11.5, color: '#3f5749' }}>
                                {formatEGP(item.unitPrice)} EGP/pc = <b>{formatEGP(item.lineTotal)} EGP</b>
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>

                    {roleId === 'cost_control' && (
                      <div className="per-total-bar" style={{ marginTop: 10, padding: '10px 12px' }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#2b3a31' }}>
                          Total Order Cost (Price × Qty):
                        </span>
                        <strong style={{ fontSize: 16, color: '#0e3a2a' }}>
                          💰 {formatEGP(savedPerPreview.totalCost)} EGP
                        </strong>
                      </div>
                    )}

                    <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <button
                        type="button"
                        className="wa-btn"
                        style={{ width: '100%' }}
                        onClick={sendPeriodicFromPreview}
                      >
                        📤 {isAr ? 'إرسال الطلب إلى المالكة' : 'Send Request to Owner (Lyudmyla)'}
                      </button>
                    </div>
                  </div>
              )
            )}

            {/* Approval Workflow — Direct to Owner */}
            {branchPeriodic.length > 0 && (() => {
              const waitingOwner = branchPeriodic.filter((p) => !p.step3?.approved && !p.step3?.rejected && !p.status.includes('Rejected'))
              const completedOrRejected = branchPeriodic.filter((p) => !waitingOwner.includes(p))

              const buckets = [
                {
                  num: 3,
                  title: 'Owner (Lyudmyla)',
                  subtitle: isAr ? 'في انتظار اعتماد المالكة' : 'Waiting for Owner final approval',
                  items: waitingOwner,
                  canAct: roleId === 'owner',
                  reminderPhone: waPhones.owner,
                  reminderLabel: isAr ? '📱 تذكير المالكة' : '📱 Send Reminder to Owner',
                },
              ]

              const visibleBuckets = buckets

              return (
                <div style={{ marginTop: roleId === 'owner' ? 8 : 22 }}>
                  {roleId !== 'owner' && (
                    <h3 style={{ margin: '0 0 10px', fontSize: 16, color: '#0e3a2a' }}>
                      📋 {isAr ? 'الطلبات المرسلة وحالة الاعتماد' : 'Submitted Requests & Approval Status'}
                    </h3>
                  )}
                  {visibleBuckets.map((bucket) => {
                    const isUrgentMine = roleId === 'cost_control' && bucket.canAct && bucket.items.length > 0
                    const isSecondaryBucket = roleId === 'cost_control' && !bucket.canAct
                    return (
                    <div
                      key={bucket.num}
                      className={`approval-bucket ${isUrgentMine ? 'urgent-mine' : isSecondaryBucket ? 'secondary-bucket' : bucket.items.length > 0 ? 'has-pending' : ''}`}
                    >
                      <div className="approval-bucket-head">
                        <div>
                          <b style={{ fontSize: 15, color: isUrgentMine ? '#991b1b' : '#0e3a2a' }}>
                            {roleId === 'owner' ? (isUk ? 'Очікують на ваше рішення' : 'Pending Your Final Approval') : bucket.title}
                          </b>
                          {roleId !== 'owner' && (
                            <div style={{ fontSize: 12, color: isUrgentMine ? '#7f1d1d' : '#526359', marginTop: 2 }}>{bucket.subtitle}</div>
                          )}
                        </div>
                        <span className={`wa-badge ${isUrgentMine ? 'red' : isSecondaryBucket ? 'gray' : bucket.items.length > 0 ? 'amber' : 'gray'}`}>
                          {bucket.items.length > 0
                            ? isUrgentMine
                              ? `${bucket.items.length} Action Required`
                              : `${bucket.items.length} ${isUk ? 'очікує' : 'Pending'}`
                            : (isUk ? 'Немає запитів' : 'No pending')}
                        </span>
                      </div>

                      {roleId === 'owner' && bucket.items.length === 0 && (
                        <div style={{ marginTop: 10, fontSize: 13, color: '#526359' }}>
                          {isUk
                            ? `Немає запитів, які очікують на ваше погодження в ${branchTitle}.`
                            : `No requests waiting for your approval in ${branchTitle}.`}
                        </div>
                      )}

                      {bucket.items.map((req) => {
                        if (roleId === 'owner') {
                          const isOwnerOpen = expandedOwnerReqId === req.id
                          const reqTotalCost = req.items.reduce(
                            (s, i) => s + Number(i.unitPrice || 0) * Number(i.qty || 0),
                            0
                          ) || Number(req.totalCost || 0)
                          const previewItems = req.items.slice(0, 2).map((i) => `${i.name} (×${i.qty})`).join(', ') + (req.items.length > 2 ? ` +${req.items.length - 2}` : '')
                          return (
                            <div key={req.id} className={`history-card ${isOwnerOpen ? 'expanded' : ''}`} style={{ marginTop: 10 }}>
                              <div
                                className="history-card-summary"
                                onClick={() => setExpandedOwnerReqId((cur) => (cur === req.id ? null : req.id))}
                              >
                                <div className="history-card-top">
                                  <div className="history-card-left">
                                    <strong style={{ color: '#0e3a2a' }}>{req.id}</strong>
                                    <span className="dept-pill" style={{ fontSize: 11.5, padding: '2px 8px' }}>{req.department}</span>
                                    <span style={{ fontSize: 12, color: '#526359' }}>📅 {req.date}</span>
                                  </div>
                                  <div className="history-card-right">
                                    <span className="owner-total-pill">
                                      💰 {isUk ? 'Сума:' : 'Total:'} {formatEGP(reqTotalCost)} EGP
                                    </span>
                                    <span className="wa-badge amber compact">{isUk ? '⏳ На погодження' : '⏳ Final Approval'}</span>
                                    <span style={{ fontWeight: 700, color: '#0e3a2a', fontSize: 13 }}>{isOwnerOpen ? '▾' : '▸'}</span>
                                  </div>
                                </div>
                                <div className="history-preview-line">
                                  {req.items.length} {isUk ? 'поз.' : 'items'}: {previewItems}
                                </div>
                                <div className="history-card-sub" style={{ marginTop: 2 }}>
                                  <span>{req.step2?.name ? `✓ ${req.step2.name}` : ''}</span>
                                  <span>{isOwnerOpen ? (isUk ? 'Згорнути' : 'Hide') : (isUk ? 'Натисніть для деталей' : 'Tap for details')}</span>
                                </div>
                              </div>

                              {isOwnerOpen && (
                                <div className="history-card-details">
                                  <div className="wf-meta-row" style={{ marginTop: 0, marginBottom: 8 }}>
                                    {req.step1?.approved && (
                                      <span style={{ color: '#146c43' }}>
                                        ✅ {isUk ? 'Подано:' : 'Submitted:'} <b>{req.step1.name}</b> ({req.step1.time})
                                      </span>
                                    )}
                                    {req.step2?.approved && (
                                      <span style={{ color: '#146c43' }}>
                                        ✅ Cost Control: <b>{req.step2.name}</b> ({req.step2.time})
                                      </span>
                                    )}
                                  </div>
                                  {req.items.map((item, idx) => {
                                    const itemPhoto = getItemPhotoByName(item.name, item.photo, req.branchId)
                                    const unitP = Number(item.unitPrice || 0)
                                    const lineSum = unitP * Number(item.qty || 0)
                                    return (
                                      <div key={idx} className="history-detail-row" style={{ alignItems: 'center', gap: 10 }}>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                          {itemPhoto && <img src={itemPhoto} alt={item.name} className="per-photo-thumb" style={{ width: 34, height: 34 }} />}
                                          <span>
                                            <strong>{item.name}</strong>
                                            <span style={{ color: '#526359', marginInlineStart: 6, fontSize: 12 }}>
                                              ({isUk ? 'Є:' : 'Have:'} {item.inventory ?? 0})
                                            </span>
                                          </span>
                                        </span>
                                        <span style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                                          <strong style={{ color: '#0e3a2a' }}>× {item.qty}</strong>
                                          {unitP > 0 && (
                                            <span style={{ display: 'block', fontSize: 11.5, color: '#3f5749' }}>
                                              {formatEGP(unitP)} EGP/pc = <b>{formatEGP(lineSum)} EGP</b>
                                            </span>
                                          )}
                                        </span>
                                      </div>
                                    )
                                  })}
                                  <div className="per-total-bar" style={{ marginTop: 10, padding: '8px 12px' }}>
                                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#2b3a31' }}>
                                      {isUk ? 'Загальна вартість запиту:' : 'Total Request Cost:'}
                                    </span>
                                    <strong style={{ fontSize: 15, color: '#0e3a2a' }}>
                                      💰 {formatEGP(reqTotalCost)} EGP
                                    </strong>
                                  </div>
                                  <div style={{ marginTop: 10 }}>
                                    <input
                                      style={{ width: '100%', padding: '7px 10px', border: '1.5px solid #cfd9cb', borderRadius: 8, fontSize: 13 }}
                                      placeholder={isUk ? "Коментар або причина відмови (необов'язково)..." : 'Optional note or reject reason...'}
                                      value={stepInputs[3].notes}
                                      onChange={(e) => setStepInputs((p) => ({ ...p, 3: { ...p[3], notes: e.target.value } }))}
                                    />
                                  </div>
                                </div>
                              )}

                              <div
                                className="owner-card-actions"
                                style={{ padding: '0 14px 12px', marginTop: isOwnerOpen ? 0 : 2 }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  className="wa-btn"
                                  onClick={() => approvePeriodicStep(req.id, 3, false)}
                                >
                                  ✅ {isUk ? 'Погодити' : 'Approve'}
                                </button>
                                <button
                                  className="wa-btn red"
                                  onClick={() => rejectPeriodicStep(req.id, 3)}
                                >
                                  ❌ {isUk ? 'Відхилити' : 'Reject'}
                                </button>
                                <button
                                  className="wa-btn owner-contact-btn"
                                  onClick={() =>
                                    sendWhatsApp(
                                      waPhones.costMgr,
                                      `Hi Cost Control Manager, regarding Equipment Request ${req.id} (${branchTitle} - ${req.department}, Total: ${formatEGP(reqTotalCost)} EGP):\n${req.items.map((i) => `- ${i.name} (Have: ${i.inventory ?? 0}, Need: ${i.qty}${i.unitPrice ? `, Price: ${formatEGP(i.unitPrice)} EGP` : ''})`).join('\n')}`
                                    )
                                  }
                                >
                                  📞 {isUk ? 'Зв’язатися з Cost Control Manager' : 'Contact Cost Control Manager'}
                                </button>
                              </div>
                            </div>
                          )
                        }

                        const isPerOpen = expandedPeriodicId === req.id
                        return (
                        <div key={req.id} className="wf-request-box">
                          <div
                            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, cursor: 'pointer' }}
                            onClick={() => setExpandedPeriodicId((cur) => (cur === req.id ? null : req.id))}
                          >
                            <div>
                              <b style={{ fontSize: 15, color: '#0e3a2a' }}>
                                {req.id} · {branchTitle} ({req.department})
                              </b>
                              <div style={{ fontSize: 12.5, color: '#526359', marginTop: 3 }}>
                                {req.items.length} {req.items.length === 1 ? 'item' : 'items'}: {req.items.slice(0, 2).map((i) => `${i.name} (×${i.qty})`).join(', ')}{req.items.length > 2 ? ` +${req.items.length - 2}` : ''}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span className={`wa-badge ${isUrgentMine ? 'red' : 'amber'}`}>
                                {isUrgentMine ? `⚡ Waiting for you · ${req.date}` : `Pending · ${req.date}`}
                              </span>
                              <span style={{ fontSize: 13, fontWeight: 700, color: '#0e3a2a' }}>{isPerOpen ? '▲' : '▼'}</span>
                            </div>
                          </div>

                          {isPerOpen && (
                          <>
                          <div className="wf-meta-row" style={{ marginTop: 10 }}>
                            {req.step1?.approved && (
                              <span style={{ color: '#146c43' }}>
                                ✅ Approved by Restaurant Manager: <b>{req.step1.name}</b> ({req.step1.time})
                              </span>
                            )}
                            {req.step2?.approved && (
                              <span style={{ color: '#146c43' }}>
                                ✅ Approved by Cost Control Manager: <b>{req.step2.name}</b> ({req.step2.time})
                              </span>
                            )}
                          </div>

                          <div className="wf-items-list">
                            <div className="wf-item-row head">
                              <div>{isUk ? 'Категорія' : isAr ? 'الفئة' : 'Category'}</div>
                              <div>{isUk ? 'Позиція' : isAr ? 'الصنف' : 'Item'}</div>
                              <div>{isUk ? 'Є зараз' : isAr ? 'الموجود' : 'Have Now'}</div>
                              <div>{(roleId === 'cost_control' || roleId === 'owner') ? 'Qty & Price (EGP)' : (isUk ? 'Замовити' : isAr ? 'المطلوب' : 'Need to Order')}</div>
                            </div>
                            {req.items.map((item, idx) => {
                              const itemPhoto = getItemPhotoByName(item.name, item.photo, req.branchId)
                              const unitP = Number(item.unitPrice || 0)
                              const lineSum = unitP * Number(item.qty || 0)
                              return (
                              <div key={idx} className="wf-item-row">
                                <div style={{ color: '#526359', fontSize: 12 }}>{item.category || 'Non-food'}</div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  {itemPhoto && <img src={itemPhoto} alt={item.name} className="per-photo-thumb" style={{ width: 32, height: 32 }} />}
                                  <div>
                                    <b>{item.name}</b>
                                    {item.specs && <div style={{ fontSize: 11.5, color: '#526359' }}>{item.specs}</div>}
                                  </div>
                                </div>
                                <div>{isUk ? 'Є:' : isAr ? 'موجود:' : 'Have:'} <b>{item.inventory ?? 0}</b></div>
                                <div>
                                  {isUk ? 'Замовити:' : isAr ? 'مطلوب:' : 'Order:'} <b style={{ color: '#0e3a2a' }}>{item.qty}</b>
                                  {roleId === 'cost_control' && bucket.canAct ? (
                                    <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                                      <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        placeholder="Price/pc"
                                        value={item.unitPrice ?? ''}
                                        onChange={(e) => updatePeriodicItemPrice(req.id, idx, e.target.value)}
                                        style={{ width: 78, padding: '3px 6px', border: '1px solid #9ab0a2', borderRadius: 6, fontSize: 12, fontWeight: 700 }}
                                      />
                                      <span style={{ fontSize: 11.5, color: '#3f5749' }}>
                                        = {formatEGP(lineSum)} EGP
                                      </span>
                                    </div>
                                  ) : unitP > 0 && (roleId === 'cost_control' || roleId === 'owner') ? (
                                    <div style={{ fontSize: 11.5, color: '#3f5749', marginTop: 2 }}>
                                      {formatEGP(unitP)} EGP/pc = <b>{formatEGP(lineSum)} EGP</b>
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            )})}
                          </div>

                          {(roleId === 'cost_control' || roleId === 'owner') && (
                            <div className="per-total-bar" style={{ marginTop: 10, padding: '8px 12px' }}>
                              <span style={{ fontSize: 12.5, fontWeight: 700, color: '#2b3a31' }}>
                                Total Request Cost:
                              </span>
                              <strong style={{ fontSize: 15, color: '#0e3a2a' }}>
                                💰 {formatEGP(req.items.reduce((s, it) => s + Number(it.unitPrice || 0) * Number(it.qty || 0), 0))} EGP
                              </strong>
                            </div>
                          )}

                          {bucket.canAct ? (
                            <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #eef2ec' }}>
                              <div className="wa-grid">
                                <div className="wa-field">
                                  <label>{isUk ? "Ім'я" : isAr ? 'الاسم' : 'Name'}</label>
                                  <input
                                    placeholder={isUk ? "Ваше ім'я" : isAr ? 'اكتب الاسم' : 'Your name'}
                                    value={stepInputs[bucket.num].name}
                                    onChange={(e) => setStepInputs((p) => ({ ...p, [bucket.num]: { ...p[bucket.num], name: e.target.value } }))}
                                  />
                                </div>
                                <div className="wa-field">
                                  <label>{isUk ? 'Підпис' : isAr ? 'التوقيع' : 'Signature'}</label>
                                  <input
                                    placeholder={isUk ? 'Введіть ім’я як підпис' : isAr ? 'اكتب الاسم كتوقيع' : 'Type name as signature'}
                                    value={stepInputs[bucket.num].sig}
                                    onChange={(e) => setStepInputs((p) => ({ ...p, [bucket.num]: { ...p[bucket.num], sig: e.target.value } }))}
                                  />
                                </div>
                                <div className="wa-field">
                                  <label>{isUk ? 'Примітки' : isAr ? 'ملاحظات' : 'Notes'}</label>
                                  <input
                                    placeholder={isUk ? "Необов'язково (або причина відмови)" : isAr ? 'اختياري (أو سبب الرفض)' : 'Optional (or reject reason)'}
                                    value={stepInputs[bucket.num].notes}
                                    onChange={(e) => setStepInputs((p) => ({ ...p, [bucket.num]: { ...p[bucket.num], notes: e.target.value } }))}
                                  />
                                </div>
                              </div>
                              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                <button className="wa-btn" onClick={() => approvePeriodicStep(req.id, bucket.num, false)}>
                                  ✅ {isUk ? 'Погодити' : isAr ? 'موافقة' : 'Approve'}
                                </button>
                                {bucket.num === 2 && (
                                  <button className="wa-btn amber" onClick={() => approvePeriodicStep(req.id, 2, true)}>
                                    📤 {isAr ? 'موافقة وإرسال للمالكة' : 'Approve & Send to Owner'}
                                  </button>
                                )}
                                {(bucket.num === 2 || bucket.num === 3) && (
                                  <button className="wa-btn red" onClick={() => rejectPeriodicStep(req.id, bucket.num)}>
                                    ❌ {isUk ? 'Відхилити' : isAr ? 'رفض' : 'Reject'}
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : roleId !== 'owner' ? (
                            <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              <button
                                className="wa-btn whatsapp"
                                onClick={() =>
                                  sendWhatsApp(
                                    bucket.reminderPhone,
                                    `⏰ Reminder: Equipment Request ${req.id} (${branchTitle} - ${req.department}) is waiting for your approval.\n${req.items.map((i) => `- ${i.name} (Have: ${i.inventory ?? 0}, Need: ${i.qty})`).join('\n')}`
                                  )
                                }
                              >
                                {bucket.reminderLabel}
                              </button>
                            </div>
                          ) : null}
                          </>
                          )}
                        </div>
                      )
                      })}
                    </div>
                    )
                  })}

                  {roleId !== 'owner' && completedOrRejected.length > 0 && (
                    <div className="approval-bucket">
                      <div className="approval-bucket-head">
                        <b style={{ fontSize: 15, color: '#0e3a2a' }}>✅ Completed / Closed Requests</b>
                        <span className="wa-badge green">{completedOrRejected.length}</span>
                      </div>
                      {completedOrRejected.map((req) => {
                        const isFullyApproved = !req.status.includes('Rejected') && (req.status.includes('Approved by Cost Control Manager') || req.status === 'Fully Approved by Owner')
                        const approverParts = [
                          req.step1?.approved ? `Submitted: ${req.step1.name}` : null,
                          req.step2?.approved ? `Approved by Cost Control Manager: ${req.step2.name} (${req.step2.time})` : req.step2?.rejected ? `Rejected by Cost Control Manager: ${req.step2.name}` : null,
                          req.step3?.approved ? `Approved by Owner: ${req.step3.name} (${req.step3.time})` : req.step3?.rejected ? `Rejected by Owner: ${req.step3.name}` : null,
                        ].filter(Boolean)
                        return (
                        <div key={req.id} className="wf-request-box" style={{ background: req.status.includes('Rejected') ? '#fff8f8' : '#f7fbf8' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                            <b>{req.id} · {req.department} ({req.date})</b>
                            <span className={`wa-badge ${req.status.includes('Rejected') ? 'red' : 'green'}`}>{req.status}</span>
                          </div>
                          {approverParts.length > 0 && (
                            <div style={{ fontSize: 12, color: '#146c43', fontWeight: 600, marginTop: 6 }}>
                              {approverParts.join(' · ')}
                            </div>
                          )}
                          <div style={{ fontSize: 12.5, color: '#2b3a31', marginTop: 6 }}>
                            {req.items.map((i) => `${i.name} (Have: ${i.inventory ?? 0} → Order: ${i.qty})`).join(' · ')}
                          </div>
                          {isFullyApproved && (roleId === 'manager' || roleId === 'owner') && (
                            <div className="supplier-box">
                              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0e3a2a', marginBottom: 6 }}>
                                📤 {isAr ? 'إرسال الطلب المعتمد للمورد:' : 'Fully Approved — Send to Supplier:'}
                              </div>
                              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                                <input
                                  placeholder="Supplier WhatsApp (2010...)"
                                  value={waPhones.supplier}
                                  onChange={(e) => setWaPhones((p) => ({ ...p, supplier: e.target.value }))}
                                  style={{ flex: '1 1 160px', padding: '7px 10px', border: '1px solid #9ab0a2', borderRadius: 8, fontSize: 13 }}
                                />
                                <button
                                  className="wa-btn ghost"
                                  style={{ padding: '7px 12px', fontSize: 12.5 }}
                                  onClick={() =>
                                    printOrderPdf({
                                      id: req.id,
                                      type: 'Periodic',
                                      branchName: branchTitle,
                                      department: req.department,
                                      date: req.date,
                                      items: req.items,
                                      status: req.status,
                                    })
                                  }
                                >
                                  📄 PDF
                                </button>
                                <button
                                  className="wa-btn whatsapp"
                                  style={{ padding: '7px 12px', fontSize: 12.5 }}
                                  onClick={() =>
                                    sendSupplierWhatsApp({
                                      id: req.id,
                                      branchName: branchTitle,
                                      department: req.department,
                                      date: req.date,
                                      items: req.items,
                                    })
                                  }
                                >
                                  📱 WhatsApp Supplier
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
            })()}
          </div>
        )}

        {/* ================= TAB: INVENTORY EXPLORER (OWNER VIEW + MANAGER & KITCHEN/BAR UPDATE & BREAKAGE) ================= */}
        {activeTab === 'inventory' && (() => {
          const invCategories = [
            { id: 'Tableware & Glassware', label: isUk ? 'Посуд та скло' : isAr ? 'أطباق وكاسات' : 'Tableware & Glassware', icon: '🍽️' },
            { id: 'Kitchen & Bar Tools', label: isUk ? 'Інвентар кухні та бару' : isAr ? 'أدوات المطبخ والبار' : 'Kitchen & Bar Tools', icon: '🔪' },
            { id: 'Small Equipment', label: isUk ? 'Обладнання' : isAr ? 'معدات' : 'Equipment & Tools', icon: '⚙️' },
            { id: 'Linen & Textiles', label: isUk ? 'Текстиль та форма' : isAr ? 'مفروشات وملابس' : 'Linen & Uniforms', icon: '🧺' },
            { id: 'Consumables', label: isUk ? 'Упаковка та хімія' : isAr ? 'مستهلكات وتغليف' : 'Packaging & Hygiene', icon: '🧤' },
          ]

          const matchesInvCategory = (item, catId) => {
            if (catId === 'Small Equipment') return item.subType === 'Small Equipment' || item.subType === 'Equipment'
            if (catId === 'Linen & Textiles') return item.subType === 'Linen & Textiles' || item.subType === 'Uniforms'
            return item.subType === catId
          }

          const branchItemQty = (item, bId = branchId) => getBranchStock(item, bId)
          const sq = invSearch.trim().toLowerCase()
          const canEditInv = roleId === 'manager' || roleId === 'staff'
          const nonFoodCatalog = CURATED_CATALOG.filter((c) => c.category === 'Non-food')

          const catCatalogItems = (sq
            ? nonFoodCatalog
            : nonFoodCatalog.filter((c) => matchesInvCategory(c, invCategory))
          ).filter((c) => {
            if (branchItemQty(c) <= 0 && !canEditInv) return false
            if (canEditInv && branchItemQty(c) <= 0 && !sq) return false
            if (!sq) return true
            return (
              c.name.toLowerCase().includes(sq) ||
              (c.nameAr || '').includes(invSearch.trim()) ||
              (c.spec || '').toLowerCase().includes(sq) ||
              (c.subType || '').toLowerCase().includes(sq)
            )
          })

          const branchLog = (state.inventoryLog || []).filter((l) => l.branchId === branchId)

          return (
            <div>
              <div className="section-head-clean">
                <h2>📦 {isUk ? `Інвентар та залишки · ${branchTitle}` : isAr ? `مخزون وجرد المطعم · ${branchTitle}` : `Restaurant Inventory · ${branchTitle}`}</h2>
                <p>
                  {canEditInv
                    ? isAr
                      ? 'اعرض الرصيد الحالي وعدّل الكمية الفعلية أو سجّل التالف والمكسور مع كتابة السبب.'
                      : 'View current tableware, kitchen/bar tools & equipment. Update actual counts or report breakage with a mandatory reason.'
                    : isUk
                    ? 'Переглядайте наявний посуд, інвентар кухні/бару та обладнання по кожному ресторану.'
                    : 'Inspect tableware, kitchen/bar tools, equipment & supplies across each restaurant.'}
                </p>
              </div>

              {(() => {
                const needsBranchPick = roleId === 'owner' && !invBranchPicked
                const activeBranchObj = BRANCHES.find((b) => b.id === branchId) || BRANCHES[0]
                const activeNonFoodCount = nonFoodCatalog.filter((c) => branchItemQty(c, activeBranchObj.id) > 0).length
                const getCatCount = (cat) =>
                  nonFoodCatalog.filter((c) => matchesInvCategory(c, cat.id) && branchItemQty(c) > 0).length
                const activeCatObj = invCategories.find((c) => c.id === invCategory) || invCategories[0]

                if (needsBranchPick) {
                  return (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0e3a2a', marginBottom: 10 }}>
                        {isUk ? 'Крок 1: Оберіть ресторан, щоб переглянути інвентар' : 'Step 1: Choose a restaurant to view its inventory'}
                      </div>
                      <div className="inv-branch-grid">
                        {BRANCHES.map((b) => {
                          const nCount = nonFoodCatalog.filter((c) => branchItemQty(c, b.id) > 0).length
                          return (
                            <button
                              key={b.id}
                              type="button"
                              className="inv-branch-card"
                              onClick={() => {
                                setBranchId(b.id)
                                setInvBranchPicked(true)
                                setInvCatOpen(false)
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                                <strong style={{ color: '#0e3a2a', fontSize: 15 }}>🏪 {b.name}</strong>
                                <span style={{ color: '#0e3a2a', fontWeight: 700 }}>→</span>
                              </div>
                              <div style={{ fontSize: 12, color: '#526359', marginTop: 5 }}>
                                📍 {b.city} · {nCount} {isUk ? 'позицій' : 'items in stock'}
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                }

                return (
                  <>
                    {roleId === 'owner' && (
                      <div className="inv-active-branch-bar">
                        <div>
                          <strong style={{ fontSize: 15 }}>🏪 {activeBranchObj.name}</strong>
                          <div style={{ fontSize: 11.5, opacity: 0.85, marginTop: 2 }}>
                            📍 {activeBranchObj.city} · {activeNonFoodCount} {isUk ? 'позицій в наявності' : 'items in stock'}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="inv-change-branch-btn"
                          onClick={() => {
                            setInvBranchPicked(false)
                            setInvCatOpen(false)
                            setInvSearch('')
                          }}
                        >
                          ← {isUk ? 'Змінити ресторан' : 'Change Restaurant'}
                        </button>
                      </div>
                    )}

                    <div className="inv-picker-wrap" style={{ marginBottom: 12 }}>
                      <button
                        type="button"
                        className="inv-picker-card"
                        onClick={() => setInvCatOpen((v) => !v)}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className="inv-picker-eyebrow">{isUk ? 'Крок 2 · Категорія' : isAr ? 'الفئة' : 'Category'}</div>
                          <strong style={{ color: '#0e3a2a', fontSize: 15, display: 'block' }}>
                            {activeCatObj.icon} {activeCatObj.label}
                          </strong>
                          <div style={{ fontSize: 11.5, color: '#526359', marginTop: 2 }}>
                            {getCatCount(activeCatObj)} {isUk ? 'позицій в наявності' : isAr ? 'صنف متاح' : 'items in stock'}
                          </div>
                        </div>
                        <span className="inv-picker-chevron">{invCatOpen ? '▲ Close' : 'Choose Category ▾'}</span>
                      </button>

                      {invCatOpen && (
                        <div className="inv-picker-menu">
                          {invCategories.map((cat) => {
                            const count = getCatCount(cat)
                            const isActive = invCategory === cat.id
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                className={`inv-picker-option ${isActive ? 'active' : ''}`}
                                onClick={() => {
                                  setInvCategory(cat.id)
                                  setInvCatOpen(false)
                                }}
                              >
                                <span>
                                  {cat.icon} <b>{cat.label}</b>
                                </span>
                                <span style={{ fontSize: 12, opacity: 0.85 }}>({count})</span>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>

                    <div className="inv-search-wrap">
                      <input
                        className="inv-search-input"
                        placeholder={
                          isUk
                            ? '🔍 Пошук по назві або категорії (наприклад: Glass, Fork, Napkin)...'
                            : isAr
                            ? '🔍 ابحث باسم الصنف أو الفئة...'
                            : '🔍 Search item or category across this restaurant...'
                        }
                        value={invSearch}
                        onChange={(e) => setInvSearch(e.target.value)}
                      />
                      {invSearch && (
                        <button
                          type="button"
                          className="inv-search-clear"
                          onClick={() => setInvSearch('')}
                          aria-label="Clear search"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </>
                )
              })()}

              {!(roleId === 'owner' && !invBranchPicked) && (
              <>

              {catCatalogItems.length === 0 ? (
                <div className="wa-card" style={{ color: '#526359', fontSize: 13.5 }}>
                  {isUk
                    ? `У категорії «${invCategories.find((c) => c.id === invCategory)?.label}» для ${branchTitle} зараз немає позицій на обліку.`
                    : `No items recorded in "${invCategory}" for ${branchTitle}.`}
                </div>
              ) : (
                <div className="inv-items-grid">
                  {catCatalogItems.map((item) => {
                    const imgSrc = branchId === 'cairo' ? ITEM_IMAGES[item.id] : null
                    const qty = branchItemQty(item)
                    const isEditing = editingInvId === item.id
                    return (
                      <div key={item.id} className="inv-item-card" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                        <div
                          style={{ display: 'flex', flexDirection: 'inherit', cursor: 'pointer' }}
                          onClick={() => setZoomedInvItem({ ...item, imgSrc, qty })}
                          title="Tap to view larger"
                        >
                          <div className="inv-item-media" style={{ width: '100%', height: 145 }}>
                            {imgSrc ? (
                              <img src={imgSrc} alt={item.name} loading="lazy" />
                            ) : (
                              <span style={{ fontSize: 42 }}>{item.emoji || '📦'}</span>
                            )}
                          </div>
                          <div className="inv-item-body">
                            <div style={{ minWidth: 0 }}>
                              <strong style={{ fontSize: 14, color: '#0e3a2a', display: 'block' }}>{item.name}</strong>
                              <div style={{ fontSize: 12, color: '#526359', marginTop: 2 }}>{item.spec}</div>
                            </div>
                            <span className="wa-badge compact green">
                              {qty} {item.unit}
                            </span>
                          </div>
                        </div>

                        {canEditInv && !isEditing && (
                          <div style={{ padding: '0 12px 10px' }}>
                            <button
                              type="button"
                              className="wa-btn ghost"
                              style={{ width: '100%', padding: '6px 10px', fontSize: 12.5 }}
                              onClick={() => {
                                setEditingInvId(item.id)
                                setInvEditQty(String(qty))
                                setInvEditReason('')
                              }}
                            >
                              ✏️ Update / Report Breakage
                            </button>
                          </div>
                        )}

                        {canEditInv && isEditing && (
                          <div style={{ padding: '10px 12px', borderTop: '1px solid #dfe6dc', background: '#f8faf7' }}>
                            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>New Actual Count ({item.unit}):</div>
                            <div className="stepper-box" style={{ width: '100%', justifyContent: 'space-between', marginBottom: 8 }}>
                              <button type="button" className="stepper-btn" onClick={() => setInvEditQty((v) => String(Math.max(0, Number(v || 0) - 1)))}>−</button>
                              <input type="number" className="stepper-val" value={invEditQty} onChange={(e) => setInvEditQty(e.target.value)} />
                              <button type="button" className="stepper-btn plus" onClick={() => setInvEditQty((v) => String(Number(v || 0) + 1))}>+</button>
                            </div>
                            <div className="chip-row" style={{ marginBottom: 6 }}>
                              {['Broken', 'Damaged', 'Lost', 'Recount'].map((rs) => (
                                <button
                                  key={rs}
                                  type="button"
                                  className={`chip-btn ${invEditReason === rs ? 'active' : ''}`}
                                  style={{ padding: '4px 8px', fontSize: 11.5 }}
                                  onClick={() => setInvEditReason(rs)}
                                >
                                  {rs}
                                </button>
                              ))}
                            </div>
                            <input
                              placeholder="Reason (required)..."
                              value={invEditReason}
                              onChange={(e) => setInvEditReason(e.target.value)}
                              style={{ width: '100%', padding: '7px 9px', border: '1px solid #cfd9cb', borderRadius: 8, fontSize: 12.5, marginBottom: 8 }}
                            />
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="wa-btn" style={{ flex: 1, padding: '6px 10px', fontSize: 12 }} onClick={() => saveInventoryAdjustment(item)}>
                                ✅ Save
                              </button>
                              <button type="button" className="wa-btn ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => setEditingInvId(null)}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {branchLog.length > 0 && (
                <div className="wa-card" style={{ marginTop: 16 }}>
                  <h3 style={{ marginTop: 0, fontSize: 15 }}>
                    📝 {isUk ? `Журнал змін та бою · ${branchTitle}` : `Inventory Adjustments & Breakage Log · ${branchTitle}`}
                  </h3>
                  {branchLog.map((l) => (
                    <div key={l.id} className="history-detail-row">
                      <span>
                        <strong>{l.itemName}</strong>: {l.prevQty} → <strong>{l.newQty} {l.unit}</strong>
                        <span className="wa-badge amber compact" style={{ marginInlineStart: 8 }}>{l.reason}</span>
                      </span>
                      <span style={{ fontSize: 12, color: '#526359' }}>{l.date} {l.time}</span>
                    </div>
                  ))}
                </div>
              )}
              </>
              )}
            </div>
          )
        })()}

        {/* ================= TAB 4: RECEIVING (1-TAP OK OR AUTO-CREATE PENDING SHORTAGE) ================= */}
        {activeTab === 'receiving' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ margin: 0 }}>🚚 {isAr ? `الاستلام · ${branchTitle}` : `Receiving · ${branchTitle}`}</h2>
              {branchPOs.length > 0 && (
                <select
                  className="wa-pill-select"
                  value={activeRcvPo?.id || ''}
                  onChange={(e) => {
                    const next = branchPOs.find((p) => p.id === e.target.value)
                    setRcvPoId(e.target.value)
                    if (next) setRcvArrived(String(Math.max(0, next.orderedQty - next.receivedQty)))
                  }}
                >
                  {branchPOs.map((p) => (
                    <option key={p.id} value={p.id}>{p.id} · {p.itemName} ({p.status})</option>
                  ))}
                </select>
              )}
            </div>

            {!activeRcvPo ? (
              <div className="wa-card" style={{ marginTop: 14 }}>No pending deliveries for {branchTitle}.</div>
            ) : (
              (() => {
                const rem = Number((activeRcvPo.orderedQty - activeRcvPo.receivedQty).toFixed(3))
                const acc = Math.min(rem, Math.max(0, Number(rcvArrived || 0)))
                const missing = Number((rem - acc).toFixed(3))
                return (
                  <div className="wa-card" style={{ marginTop: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                      <div>
                        <strong style={{ fontSize: 17 }}>{activeRcvPo.emoji} {activeRcvPo.itemName}</strong>
                        <div style={{ fontSize: 13, color: '#526359' }}>{activeRcvPo.spec} · Supplier: {activeRcvPo.supplier}</div>
                      </div>
                      {rem > 0 && (
                        <button
                          type="button"
                          className="wa-btn whatsapp"
                          onClick={() => setRcvArrived(String(rem))}
                        >
                          ✅ All {rem} {activeRcvPo.unit} arrived OK
                        </button>
                      )}
                    </div>

                    <div className="wa-grid" style={{ marginBottom: 14 }}>
                      <div className="wa-field">
                        <label>Ordered / Remaining</label>
                        <input readOnly value={`${rem} ${activeRcvPo.unit}`} style={{ background: '#f4f7f3', fontWeight: 700 }} />
                      </div>
                      <div className="wa-field">
                        <label>Arrived & Accepted ({activeRcvPo.unit})</label>
                        <input type="number" step="any" min="0" max={rem} value={rcvArrived} onChange={(e) => setRcvArrived(e.target.value)} style={{ fontWeight: 700 }} />
                      </div>
                      <div className="wa-field">
                        <label>Delivery Note #</label>
                        <input value={rcvNoteNo} onChange={(e) => setRcvNoteNo(e.target.value)} />
                      </div>
                    </div>

                    {missing > 0 && (
                      <div style={{ background: '#fef3dc', border: '1px solid #f5d89a', borderRadius: 12, padding: 12, marginBottom: 14 }}>
                        <strong style={{ color: '#9a4d06' }}>⚠️ Missing {missing} {activeRcvPo.unit} — will automatically appear in Shortages (Pending)</strong>
                        <div className="chip-row" style={{ marginTop: 8 }}>
                          {['Damaged packaging', 'Short delivery', 'Wrong item', 'Expired'].map((rs) => (
                            <button
                              key={rs}
                              type="button"
                              className={`chip-btn ${rcvReason === rs ? 'active' : ''}`}
                              onClick={() => setRcvReason(rs)}
                            >
                              {rs}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="wa-grid" style={{ marginBottom: 14 }}>
                      <div className="wa-field">
                        <label>Temp °C</label>
                        <input value={rcvTemp} onChange={(e) => setRcvTemp(e.target.value)} />
                      </div>
                      <div className="wa-field">
                        <label>Expiry Date</label>
                        <input type="date" value={rcvExpiry} onChange={(e) => setRcvExpiry(e.target.value)} />
                      </div>
                    </div>

                    <button className="wa-btn" disabled={rem <= 0 || acc <= 0} onClick={confirmReceiving}>
                      ✅ {rem <= 0 ? 'Fully received' : `Save Receipt (${acc} ${activeRcvPo.unit})`}
                    </button>
                  </div>
                )
              })()
            )}
          </div>
        )}

        {/* ================= TAB: ORDERS HISTORY (EQUIPMENT & SUPPLIES) ================= */}
        {activeTab === 'history' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ margin: 0 }}>
                📋 {isAr ? `سجل الطلبات · ${branchTitle}` : isUk ? `Історія замовлень · ${branchTitle}` : `Orders History · ${branchTitle}`}
              </h2>
            </div>

            <div className="history-list">
              {state.periodicRequests
                .filter((p) => p.branchId === branchId)
                .map((p) => ({
                  type: 'Equipment',
                  id: p.id,
                  date: p.date,
                  dept: p.department,
                  actor: [
                    p.step1?.approved ? `${isUk ? 'Подано:' : 'Requested:'} ${p.step1.name}` : null,
                    p.step3?.approved ? `Owner: ${p.step3.name}` : null,
                  ].filter(Boolean).join(' · '),
                  approvedBy: p.step3?.approved
                    ? (isUk ? `Погоджено: Owner (${p.step3.name})` : `Approved by: Owner (${p.step3.name})`)
                    : p.step3?.rejected
                    ? (isUk ? `Відхилено: Owner (${p.step3.name})` : `Rejected by: Owner (${p.step3.name})`)
                    : '',
                  itemsList: p.items.map((i) => ({ name: i.name, qty: i.qty, stockLabel: `Have: ${i.inventory ?? 0}` })),
                  status: p.status,
                  timeline: [],
                }))
              .map((r) => {
                const isOpen = expandedHistoryId === r.id
                const previewText = r.itemsList.slice(0, 2).map((it) => `${it.name} (×${it.qty})`).join(', ') + (r.itemsList.length > 2 ? ` +${r.itemsList.length - 2}` : '')
                return (
                  <div key={r.id} className={`history-card ${isOpen ? 'expanded' : ''}`}>
                    <div
                      className="history-card-summary"
                      onClick={() => setExpandedHistoryId((cur) => (cur === r.id ? null : r.id))}
                    >
                      <div className="history-card-top">
                        <div className="history-card-left">
                          <span className={`wa-badge compact ${r.type === 'Daily' ? 'green' : 'amber'}`}>{r.type}</span>
                          <strong style={{ color: '#0e3a2a' }}>{r.id}</strong>
                          <span style={{ color: '#526359', fontSize: 12.5 }}>· {r.dept}</span>
                        </div>
                        <div className="history-card-right">
                          <span className={`wa-badge compact ${r.status.includes('Waiting') ? 'amber' : r.status.includes('Rejected') ? 'red' : 'green'}`}>
                            {compactStatus(r.status)}
                          </span>
                          <span style={{ fontWeight: 700, color: '#0e3a2a', fontSize: 13 }}>{isOpen ? '▾' : '▸'}</span>
                        </div>
                      </div>
                      <div className="history-preview-line">
                        {previewText}
                      </div>
                      {r.approvedBy && (
                        <div style={{ fontSize: 12, fontWeight: 700, color: r.status.includes('Rejected') ? '#b42318' : '#146c43' }}>
                          {r.approvedBy}
                        </div>
                      )}
                      <div className="history-card-sub">
                        <span>
                          📅 {r.date} · {r.itemsList.length} {isUk ? 'поз.' : 'items'}
                        </span>
                        <span>{isOpen ? (isUk ? 'Згорнути' : 'Hide') : (isUk ? 'Деталі' : 'Details')}</span>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="history-card-details">
                        {r.actor && (
                          <div style={{ fontSize: 12.5, color: '#526359', marginBottom: 8 }}>
                            👤 {r.actor}
                          </div>
                        )}
                        {r.itemsList.map((it, idx) => (
                          <div key={idx} className="history-detail-row">
                            <span>
                              <strong>{it.name}</strong>
                              <span style={{ color: '#526359', marginInlineStart: 8, fontSize: 12 }}>({it.stockLabel})</span>
                            </span>
                            <strong>× {it.qty}</strong>
                          </div>
                        ))}
                        {r.timeline.length > 0 && (
                          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #eef2ec', fontSize: 12, color: '#526359' }}>
                            {r.timeline.map((t, i) => (
                              <div key={i}>• <strong>{t.time}</strong> — {t.text}</div>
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
        )}

        {/* ================= TAB 6: SHORTAGES (FACTUAL ONLY, STATUS = PENDING) ================= */}
        {activeTab === 'shortages' && (
          <div>
            <h2 style={{ marginTop: 0 }}>
              ⚠️ {isAr ? `وصل أقل من المطلوب · ${branchTitle}` : isUk ? `Нестачі при прийманні · ${branchTitle}` : `Arrived Less Than Ordered · ${branchTitle}`}
            </h2>
            <p style={{ color: '#526359', fontSize: 13.5, marginTop: 4 }}>
              {isAr
                ? 'عرض فعلي للأصناف التي وصلت بكمية أقل من المطلوب (تظهر تلقائياً من الاستلام).'
                : isUk
                ? 'Фактичний перелік позицій, які прибули у меншій кількості, ніж замовляли (підтягується з прийомки).'
                : 'Factual view of items that actually arrived in a smaller quantity than ordered (auto-populated from Receiving).'}
            </p>

            <div className="history-list">
              {branchShortages.map((s) => {
                const missing = Math.max(0, Number((s.expectedQty - s.actualQty).toFixed(3)))
                const displayStatus = s.status === 'Open' ? 'Pending' : s.status
                const isShOpen = expandedShortageId === s.id
                return (
                  <div key={s.id} className={`history-card ${isShOpen ? 'expanded' : ''}`}>
                    <div
                      className="history-card-summary"
                      onClick={() => setExpandedShortageId((cur) => (cur === s.id ? null : s.id))}
                    >
                      <div className="history-card-top">
                        <div className="history-card-left">
                          <strong style={{ color: '#0e3a2a' }}>{s.id}</strong>
                          <strong style={{ color: '#15221b' }}>· {s.itemName}</strong>
                        </div>
                        <div className="history-card-right">
                          <span className="wa-badge red compact">−{missing} {s.unit}</span>
                          <span className={`wa-badge compact ${displayStatus === 'Closed' ? 'green' : 'amber'}`}>{displayStatus}</span>
                          <span style={{ fontWeight: 700, color: '#0e3a2a', fontSize: 13 }}>{isShOpen ? '▾' : '▸'}</span>
                        </div>
                      </div>
                      <div className="history-card-sub">
                        <span>
                          {s.refDoc} · {isUk ? 'Замовлено:' : 'Ordered:'} {s.expectedQty} {s.unit} → {isUk ? 'Прибуло:' : 'Arrived:'} {s.actualQty} {s.unit}
                        </span>
                        <span>{isShOpen ? (isUk ? 'Згорнути' : 'Hide') : (isUk ? 'Деталі' : 'Details')}</span>
                      </div>
                    </div>

                    {isShOpen && (
                      <div className="history-card-details">
                        <div style={{ fontSize: 13, marginBottom: 6 }}>
                          <strong>{isUk ? 'Дія / Причина:' : 'Action / Reason:'}</strong> {s.nextAction}
                        </div>
                        {s.timeline && s.timeline.length > 0 && (
                          <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid #eef2ec', fontSize: 12, color: '#526359' }}>
                            {s.timeline.map((t, i) => (
                              <div key={i}>• <strong>{t.time}</strong> — {t.text}</div>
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
        )}
      </div>

      {zoomedInvItem && (
        <div className="item-modal-backdrop" onClick={() => setZoomedInvItem(null)}>
          <div className="item-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="item-modal-media">
              {zoomedInvItem.imgSrc ? (
                <img src={zoomedInvItem.imgSrc} alt={zoomedInvItem.name} />
              ) : (
                <span style={{ fontSize: 72, padding: 32 }}>{zoomedInvItem.emoji || '📦'}</span>
              )}
            </div>
            <div style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <strong style={{ fontSize: 17, color: '#0e3a2a', display: 'block' }}>{zoomedInvItem.name}</strong>
                  <div style={{ fontSize: 13, color: '#526359', marginTop: 4 }}>{zoomedInvItem.spec}</div>
                </div>
                <span className="wa-badge green">
                  {zoomedInvItem.qty} {zoomedInvItem.unit}
                </span>
              </div>
              <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="wa-btn ghost" onClick={() => setZoomedInvItem(null)}>
                  ✕ Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="wa-toast">{toast}</div>}
    </div>
  )
}
