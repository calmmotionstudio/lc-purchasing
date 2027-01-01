import React, { useState, useEffect, useRef } from 'react'
import {
  Home,
  ShoppingCart,
  Tag,
  Truck,
  History,
  PlusSquare,
  FileText,
  ClipboardList,
  ArrowRightLeft,
  Package,
  Database,
  Calculator,
  Menu,
  RotateCcw,
  Store,
  UserCircle,
  CheckCircle2,
  Lock,
  LogOut,
  ArrowLeft,
  ArrowUp,
  Scale,
  AlertTriangle,
  Crown,
  Briefcase,
  ChefHat,
  Wine,
  Beef,
  Bell,
} from 'lucide-react'

const ROLE_ICON_META = {
  owner: { Icon: Crown, bg: '#dcfce7', color: '#15803d', border: '#bbf7d0' },
  cost_control: { Icon: Calculator, bg: '#fef3c7', color: '#b45309', border: '#fde68a' },
  manager: { Icon: Briefcase, bg: '#e0f2fe', color: '#0369a1', border: '#bae6fd' },
  chef: { Icon: ChefHat, bg: '#ffedd5', color: '#c2410c', border: '#fed7aa' },
  bartender: { Icon: Wine, bg: '#f3e8ff', color: '#7e22ce', border: '#e9d5ff' },
  butchery: { Icon: Beef, bg: '#ffe4e6', color: '#be123c', border: '#fecdd3' },
  receiving: { Icon: ShoppingCart, bg: '#ccfbf1', color: '#0f766e', border: '#99f6e4' },
}
import { INITIAL_STATE, ROLES, BRANCHES, CURATED_CATALOG } from './data/seedData'
import { LABELS } from './data/i18n'
import { buildInitialInventoryRecords, CAIRO_ADDED_DATE } from './data/inventoryUtils'
import OverviewView from './components/OverviewView'
import NewRequestView from './components/NewRequestView'
import PurchasingView from './components/PurchasingView'
import ClaimsView from './components/ClaimsView'
import PriceReviewView from './components/PriceReviewView'
import PriceCompareView from './components/PriceCompareView'
import ReceivingView from './components/ReceivingView'
import InventoryView from './components/InventoryView'
import BreakageView from './components/BreakageView'
import {
  MyRequestsView,
  TransfersView,
  AccountingView,
  IntegrationsView,
  HistoryView,
  StockChecksView,
} from './components/OperationsTabs'

const STORAGE_KEY = 'lc_purchasing_v3_prod_live'
const SESSION_KEY = 'lc_purchasing_v2_3_session_r1'
const API_BASE = (import.meta.env.VITE_API_URL || 'https://lcpurchasing.duckdns.org').replace(/\/+$/, '')

function createDefaultState() {
  return {
    ...INITIAL_STATE,
    inventoryRecords: buildInitialInventoryRecords(BRANCHES, CURATED_CATALOG),
    breakageLog: [],
    itemOverrides: {},
    customItems: [],
    receivingReports: [],
  }
}

const REPORT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

function pruneReportHistory30Days(list) {
  if (!Array.isArray(list)) return []
  const cutoff = Date.now() - REPORT_RETENTION_MS
  return list.filter((entry) => {
    if (!entry || typeof entry !== 'object') return false
    if (typeof entry.createdAtMs === 'number' && Number.isFinite(entry.createdAtMs)) {
      return entry.createdAtMs >= cutoff
    }
    const rawDate = entry.createdAt || entry.time
    if (!rawDate) return true
    const parsed = Date.parse(String(rawDate).replace(' ', 'T'))
    if (Number.isNaN(parsed)) return true
    return parsed >= cutoff
  })
}

function mergeRemoteState(parsed) {
  const defaults = createDefaultState()
  if (!parsed || typeof parsed !== 'object') return defaults
  const mergedRecords = { ...defaults.inventoryRecords }
  if (parsed.inventoryRecords && typeof parsed.inventoryRecords === 'object') {
    for (const b of BRANCHES) {
      mergedRecords[b.id] = {
        ...(defaults.inventoryRecords[b.id] || {}),
        ...(parsed.inventoryRecords[b.id] || {}),
      }
    }
  }
  return {
    ...defaults,
    ...parsed,
    posterSnapshot: INITIAL_STATE.posterSnapshot,
    inventoryRecords: mergedRecords,
    breakageLog: Array.isArray(parsed.breakageLog) ? parsed.breakageLog : [],
    itemOverrides: parsed.itemOverrides && typeof parsed.itemOverrides === 'object' ? parsed.itemOverrides : {},
    customItems: Array.isArray(parsed.customItems) ? parsed.customItems : [],
    receivingReports: pruneReportHistory30Days(parsed.receivingReports),
    auditLog: pruneReportHistory30Days(Array.isArray(parsed.auditLog) ? parsed.auditLog : defaults.auditLog),
  }
}

function loadState() {
  const defaults = createDefaultState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      const mergedRecords = { ...defaults.inventoryRecords }
      if (parsed.inventoryRecords && typeof parsed.inventoryRecords === 'object') {
        for (const b of BRANCHES) {
          mergedRecords[b.id] = {
            ...(defaults.inventoryRecords[b.id] || {}),
            ...(parsed.inventoryRecords[b.id] || {}),
          }
        }
      }
      return {
        ...defaults,
        ...parsed,
        posterSnapshot: INITIAL_STATE.posterSnapshot,
        inventoryRecords: mergedRecords,
        breakageLog: Array.isArray(parsed.breakageLog) ? parsed.breakageLog : [],
        itemOverrides: parsed.itemOverrides && typeof parsed.itemOverrides === 'object' ? parsed.itemOverrides : {},
        customItems: Array.isArray(parsed.customItems) ? parsed.customItems : [],
        receivingReports: pruneReportHistory30Days(parsed.receivingReports),
        auditLog: pruneReportHistory30Days(Array.isArray(parsed.auditLog) ? parsed.auditLog : defaults.auditLog),
      }
    }
  } catch (e) {
    // ignore
  }
  return defaults
}

function hydrateSessionFromRoles(parsed) {
  const roleDef = ROLES.find((r) => r.id === parsed?.roleId)
  if (!roleDef) return null
  if (roleDef.id === 'cost_control' && parsed?.pin !== roleDef.pin) {
    return null
  }
  if (roleDef.pinAccess) {
    let matchedPin = parsed.pin && roleDef.pinAccess[parsed.pin] ? parsed.pin : null
    if (!matchedPin && parsed.actorName) {
      matchedPin = Object.keys(roleDef.pinAccess).find((k) => roleDef.pinAccess[k].actorName === parsed.actorName) || null
    }
    if (!matchedPin && Array.isArray(parsed.allowedBranches)) {
      const targetKey = [...parsed.allowedBranches].sort().join(',')
      const branchMatches = Object.keys(roleDef.pinAccess).filter(
        (k) => [...roleDef.pinAccess[k].branches].sort().join(',') === targetKey
      )
      if (branchMatches.length === 1) matchedPin = branchMatches[0]
    }
    if (matchedPin) {
      const entry = roleDef.pinAccess[matchedPin]
      return {
        ...parsed,
        pin: matchedPin,
        allowedBranches: entry.branches,
        actorName: entry.actorName || roleDef.actorName,
        allowedCategories: entry.categories || null,
        branchId: entry.branches.includes(parsed.branchId) ? parsed.branchId : entry.branches[0],
      }
    }
    return parsed
  }
  return {
    ...parsed,
    allowedBranches: BRANCHES.map((b) => b.id),
    actorName: roleDef.actorName,
    allowedCategories: null,
  }
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      const hydrated = hydrateSessionFromRoles(parsed)
      if (hydrated) return hydrated
    }
    const params = new URLSearchParams(window.location.search)
    if (params.get('demo') === '1') {
      return { roleId: 'owner', inspectedRoleId: null, branchId: 'boho' }
    }
  } catch (e) {
    // ignore
  }
  return null
}

export default function App() {
  const [state, setState] = useState(loadState)
  const [authSession, setAuthSession] = useState(loadSession)
  const [pendingRoleId, setPendingRoleId] = useState(null)
  const [pinVerified, setPinVerified] = useState(false)
  const [verifiedBranchIds, setVerifiedBranchIds] = useState(null)
  const [verifiedActorName, setVerifiedActorName] = useState(null)
  const [verifiedCategories, setVerifiedCategories] = useState(null)
  const [verifiedPin, setVerifiedPin] = useState(null)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')

  const [branchFilter, setBranchFilter] = useState(() => loadSession()?.branchId || 'boho')
  const [lang, setLang] = useState(() => {
    const saved = loadSession()?.lang || localStorage.getItem('lc_purchasing_lang')
    return saved === 'ar' ? 'ar' : 'en'
  })
  const [activeTab, setActiveTab] = useState(() => {
    const s = loadSession()
    const r = ROLES.find((x) => x.id === (s?.inspectedRoleId || s?.roleId)) || ROLES[0]
    const hashTab = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : ''
    const candidate = hashTab || s?.activeTab
    if (candidate && (r.navTabs.includes(candidate) || (r.id === 'receiving' && candidate === 'purchasing'))) {
      return candidate
    }
    return r.defaultTab || 'overview'
  })
  const [navHistory, setNavHistory] = useState([])
  const [focusedLineId, setFocusedLineId] = useState(null)
  const [prefillOrderQty, setPrefillOrderQty] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifPerm, setNotifPerm] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  )
  const [installPrompt, setInstallPrompt] = useState(null)
  const [showScrollTop, setShowScrollTop] = useState(false)
  const serverVersionRef = useRef(0)
  const hydratedFromServerRef = useRef(false)
  const skipNextPushRef = useRef(false)
  const saveTimerRef = useRef(null)
  const latestPosterRef = useRef(INITIAL_STATE.posterSnapshot)
  const seenNotifIdsRef = useRef(null)

  const effectiveRoleId =
    authSession?.roleId === 'owner' && authSession?.inspectedRoleId
      ? authSession.inspectedRoleId
      : authSession?.roleId || 'owner'
  const baseRole = ROLES.find((r) => r.id === effectiveRoleId) || ROLES[0]
  const role =
    !authSession?.inspectedRoleId && (authSession?.actorName || authSession?.allowedCategories)
      ? {
          ...baseRole,
          ...(authSession.actorName ? { actorName: authSession.actorName } : {}),
          ...(authSession.allowedCategories ? { allowedCategories: authSession.allowedCategories } : {}),
        }
      : baseRole
  const isOwnerSession = authSession?.roleId === 'owner'
  const t = LABELS[lang]

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0
      setShowScrollTop(y > 220)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [activeTab])

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.lang = lang
    try {
      localStorage.setItem('lc_purchasing_lang', lang)
    } catch (e) {
      // ignore
    }
  }, [lang])

  // Initial hydration + 4s background polling from Hetzner backend
  useEffect(() => {
    let active = true

    const syncFromServer = async (isInitial = false) => {
      if (!isInitial && saveTimerRef.current) return
      const shouldHydrate = isInitial || !hydratedFromServerRef.current
      try {
        const res = await fetch(`${API_BASE}/api/state`, { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        if (!active || !data?.ok) return
        if (data.state && typeof data.state === 'object') {
          const remoteVer = Number(data.version || 0)
          if (shouldHydrate || remoteVer > serverVersionRef.current) {
            serverVersionRef.current = remoteVer
            skipNextPushRef.current = true
            setState((prev) => ({
              ...mergeRemoteState(data.state),
              posterSnapshot: prev.posterSnapshot || latestPosterRef.current,
            }))
          }
          if (active) hydratedFromServerRef.current = true
        } else if (shouldHydrate) {
          const { posterSnapshot: _ps, ...rest } = state
          const initRes = await fetch(`${API_BASE}/api/state`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ baseVersion: 0, state: rest }),
          })
          if (initRes.ok) {
            const initData = await initRes.json()
            if (initData?.version) serverVersionRef.current = initData.version
            if (active) hydratedFromServerRef.current = true
          }
        }
      } catch (e) {
        // Fallback silently to localStorage when offline; retry hydration on next poll
      }
    }

    syncFromServer(true)
    const interval = setInterval(() => syncFromServer(false), 4000)
    let lastUpdateCheck = 0
    const checkForAppUpdate = async () => {
      const now = Date.now()
      if (now - lastUpdateCheck < 15000) return
      lastUpdateCheck = now
      try {
        navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {})
        const currentScript = document.querySelector('script[type="module"][src*="assets/index-"]')?.getAttribute('src')
        if (!currentScript) return
        const res = await fetch('./index.html', { cache: 'no-store' })
        if (!res.ok) return
        const html = await res.text()
        const match = html.match(/src=["']([^"']*assets\/index-[^"']+\.js)["']/)
        if (match && match[1] && match[1] !== currentScript) {
          window.location.reload()
        }
      } catch (e) {
        // ignore offline update checks
      }
    }
    checkForAppUpdate()

    const onResume = () => {
      if (document.visibilityState === 'visible') {
        syncFromServer(false)
        checkForAppUpdate()
      }
    }
    window.addEventListener('focus', onResume)
    window.addEventListener('pageshow', onResume)
    document.addEventListener('visibilitychange', onResume)

    const syncPosterSnapshot = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/poster-snapshot`, { cache: 'no-store' })
        if (!res.ok) return
        const snap = await res.json()
        if (active && snap?.branches && snap.fetched_at_utc !== latestPosterRef.current?.fetched_at_utc) {
          latestPosterRef.current = snap
          skipNextPushRef.current = true
          setState((prev) => ({ ...prev, posterSnapshot: snap }))
        }
      } catch (e) {
        // Fallback to bundled snapshot
      }
    }
    syncPosterSnapshot()
    const posterInterval = setInterval(syncPosterSnapshot, 300000)

    return () => {
      active = false
      clearInterval(interval)
      clearInterval(posterInterval)
      window.removeEventListener('focus', onResume)
      window.removeEventListener('pageshow', onResume)
      document.removeEventListener('visibilitychange', onResume)
    }
  }, [])

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault()
      setInstallPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstallPwa = async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    try {
      await installPrompt.userChoice
    } catch (e) {
      // ignore
    }
    setInstallPrompt(null)
  }

  useEffect(() => {
    let rest
    try {
      const { posterSnapshot, ...clean } = state
      rest = clean
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rest))
    } catch (e) {
      return
    }

    if (!hydratedFromServerRef.current) return
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false
      return
    }

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/state`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ baseVersion: serverVersionRef.current, state: rest }),
        })
        if (res.ok) {
          const data = await res.json()
          if (data?.version) serverVersionRef.current = data.version
          if (data?.state && typeof data.state === 'object') {
            skipNextPushRef.current = true
            setState((prev) => ({
              ...mergeRemoteState(data.state),
              posterSnapshot: prev.posterSnapshot || latestPosterRef.current,
            }))
          }
        }
      } catch (e) {
        // Ignore network errors; localStorage retains state
      } finally {
        saveTimerRef.current = null
      }
    }, 250)
  }, [state])

  useEffect(() => {
    try {
      if (authSession) {
        localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            ...authSession,
            branchId: branchFilter,
            lang,
            activeTab,
          })
        )
      } else {
        localStorage.removeItem(SESSION_KEY)
      }
    } catch (e) {
      // ignore
    }
  }, [authSession, branchFilter, lang, activeTab])

  const notify = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3500)
  }

  const appendNotifications = (prev, entries = []) => {
    const existing = Array.isArray(prev.notifications) ? prev.notifications : []
    const stamped = entries.map((e, i) => ({
      id: e.id || `NTF-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: nowStr(),
      createdAtMs: Date.now(),
      readBy: [],
      ...e,
    }))
    return [...stamped, ...existing].slice(0, 150)
  }

  const branchLabel = (id) => {
    const b = BRANCHES.find((x) => x.id === id)
    return b ? (lang === 'ar' ? b.nameAr : b.name) : id || 'All'
  }

  const canReceiveNotifications = role?.id === 'owner' || role?.id === 'cost_control' || role?.id === 'receiving'
  const notifReadKey = `${role.id}:${authSession?.actorName || role.actorName}`
  const isNotificationForMe = (ntf) => {
    if (!ntf || !role || !canReceiveNotifications) return false
    if (Array.isArray(ntf.targetRoles) && !ntf.targetRoles.includes(role.id)) return false
    return true
  }

  const myNotifications = (state.notifications || []).filter(isNotificationForMe)
  const unreadNotifications = myNotifications.filter((n) => !(n.readBy || []).includes(notifReadKey))

  useEffect(() => {
    if (!authSession) return
    const allIds = new Set(myNotifications.map((n) => n.id))
    if (seenNotifIdsRef.current === null) {
      seenNotifIdsRef.current = allIds
      return
    }
    const newlyArrived = unreadNotifications.filter((n) => !seenNotifIdsRef.current.has(n.id))
    for (const id of allIds) seenNotifIdsRef.current.add(id)
    if (newlyArrived.length > 0) {
      const top = newlyArrived[0]
      const title = lang === 'ar' ? top.titleAr || top.titleEn : top.titleEn
      const body = lang === 'ar' ? top.bodyAr || top.bodyEn : top.bodyEn
      notify(`🔔 ${title}`)
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          if (navigator.serviceWorker?.ready) {
            navigator.serviceWorker.ready
              .then((reg) => reg.showNotification(title, { body, icon: '/icon-192.png', tag: top.id }))
              .catch(() => new Notification(title, { body }))
          } else {
            new Notification(title, { body })
          }
        } catch (e) {
          // ignore browser notification errors
        }
      }
    }
  }, [state.notifications, authSession?.roleId, branchFilter, lang])

  const markNotificationRead = (ntfId) => {
    setState((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).map((n) =>
        n.id === ntfId && !(n.readBy || []).includes(notifReadKey)
          ? { ...n, readBy: [...(n.readBy || []), notifReadKey] }
          : n
      ),
    }))
  }

  const markAllNotificationsRead = () => {
    const ids = new Set(unreadNotifications.map((n) => n.id))
    if (ids.size === 0) return
    setState((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).map((n) =>
        ids.has(n.id) && !(n.readBy || []).includes(notifReadKey)
          ? { ...n, readBy: [...(n.readBy || []), notifReadKey] }
          : n
      ),
    }))
  }

  const requestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') return
    try {
      const res = await Notification.requestPermission()
      setNotifPerm(res)
      if (res === 'granted') notify(lang === 'ar' ? 'تم تفعيل الإشعارات بنجاح' : 'Notifications enabled!')
    } catch (e) {
      // ignore
    }
  }

  const nowStr = () => {
    const d = new Date()
    return d.toISOString().slice(0, 16).replace('T', ' ')
  }

  const appendAudit = (prev, branchId, action, rev = 'v1') =>
    pruneReportHistory30Days([
      {
        id: `AUD-${Date.now()}`,
        time: nowStr(),
        createdAtMs: Date.now(),
        actor: role.actorName,
        role: role.id,
        branchId,
        action,
        rev,
      },
      ...(prev.auditLog || []),
    ])

  useEffect(() => {
    const onPopState = (e) => {
      if (e.state && e.state.tab) {
        setActiveTab(e.state.tab)
        setFocusedLineId(e.state.lineId || null)
        setNavHistory((prev) => prev.slice(0, -1))
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const handleNavigate = (tab, lineId = null) => {
    if (tab !== activeTab) {
      setNavHistory((prev) => [...prev, { tab: activeTab, lineId: focusedLineId }])
      window.history.pushState({ tab, lineId }, '', `#${tab}`)
    }
    setActiveTab(tab)
    setFocusedLineId(lineId || null)
    setSidebarOpen(false)
  }

  const handleBack = () => {
    if (navHistory.length === 0) return
    const prev = navHistory[navHistory.length - 1]
    setNavHistory((h) => h.slice(0, -1))
    setActiveTab(prev.tab)
    setFocusedLineId(prev.lineId || null)
    setSidebarOpen(false)
  }

  const completeLogin = (targetRole, chosenBranchId) => {
    const allowedBranches = verifiedBranchIds || BRANCHES.map((b) => b.id)
    const session = {
      roleId: targetRole.id,
      inspectedRoleId: null,
      branchId: chosenBranchId,
      allowedBranches,
      actorName: verifiedActorName || targetRole.actorName,
      allowedCategories: verifiedCategories || null,
      pin: verifiedPin || null,
    }
    setAuthSession(session)
    setBranchFilter(chosenBranchId)
    setPendingRoleId(null)
    setPinVerified(false)
    setVerifiedBranchIds(null)
    setVerifiedActorName(null)
    setVerifiedCategories(null)
    setVerifiedPin(null)
    setPinInput('')
    setPinError('')
    setNavHistory([])
    setActiveTab(targetRole.defaultTab)
    window.history.replaceState(
      { tab: targetRole.defaultTab, lineId: null },
      '',
      `${window.location.pathname}#${targetRole.defaultTab}`
    )
    const bName = BRANCHES.find((b) => b.id === chosenBranchId)?.name || chosenBranchId
    notify(`Signed in · ${session.actorName} (${bName})`)
  }

  const handleSelectEntryRole = (r) => {
    setPinError('')
    setPinInput('')
    setVerifiedBranchIds(null)
    setVerifiedActorName(null)
    setVerifiedCategories(null)
    setVerifiedPin(null)
    setPendingRoleId(r.id)
    // Owner has no PIN -> proceeds straight to Restaurant Picker screen; others verify PIN first
    setPinVerified(!r.pin)
  }

  const handleVerifyPinOnly = (e) => {
    e.preventDefault()
    const targetRole = ROLES.find((r) => r.id === pendingRoleId)
    if (!targetRole) return
    const entered = pinInput.trim()
    if (targetRole.pinAccess) {
      const match = targetRole.pinAccess[entered]
      if (!match) {
        setPinError(lang === 'ar' ? 'الرقم السري غير صحيح' : 'Wrong PIN. Please check your assigned PIN.')
        return
      }
      setPinError('')
      setVerifiedBranchIds(match.branches)
      setVerifiedActorName(match.actorName || null)
      setVerifiedCategories(match.categories || null)
      setVerifiedPin(entered)
      setPinVerified(true)
      return
    }
    if (targetRole.pin && entered !== targetRole.pin) {
      setPinError(lang === 'ar' ? 'الرقم السري غير صحيح' : 'Wrong PIN. Please check your assigned PIN.')
      return
    }
    setPinError('')
    setVerifiedBranchIds(null)
    setVerifiedActorName(null)
    setVerifiedCategories(null)
    setVerifiedPin(entered || null)
    setPinVerified(true)
  }

  const handleOwnerSwitchRole = (newRoleId) => {
    if (!isOwnerSession) return
    const nextRole = ROLES.find((r) => r.id === newRoleId) || ROLES[0]
    setAuthSession((prev) => ({
      ...prev,
      inspectedRoleId: newRoleId === 'owner' ? null : newRoleId,
    }))
    setNavHistory([])
    setActiveTab(nextRole.defaultTab)
    setFocusedLineId(null)
    window.history.replaceState({ tab: nextRole.defaultTab, lineId: null }, '', `#${nextRole.defaultTab}`)
  }

  const handleLockSession = () => {
    setAuthSession(null)
    setPendingRoleId(null)
    setPinVerified(false)
    setPinInput('')
    setPinError('')
    setNavHistory([])
  }

  const handleResetDemo = () => {
    localStorage.removeItem(SESSION_KEY)
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    const freshDefaults = createDefaultState()
    const nextResetState = {
      ...freshDefaults,
      // Preserve Manager-entered item names, custom items & nearby benchmarks;
      // reset test orders/POs/claims and restore initial loaded inventory counts.
      itemOverrides: state.itemOverrides || {},
      customItems: state.customItems || [],
      nearbyPrices: state.nearbyPrices || {},
      inventoryRecords: buildInitialInventoryRecords(BRANCHES, CURATED_CATALOG),
    }
    skipNextPushRef.current = true
    setState(nextResetState)
    const { posterSnapshot: _ps, ...cleanReset } = nextResetState
    fetch(`${API_BASE}/api/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: cleanReset }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.version) serverVersionRef.current = data.version
      })
      .catch(() => {})
    setAuthSession(null)
    setPendingRoleId(null)
    setPinVerified(false)
    setPinInput('')
    setPinError('')
    setNavHistory([])
    notify('Test orders reset — inventory & saved item names preserved')
  }

  // Inventory, Rename, Custom Item & Breakage Handlers
  const handleLogBreakage = ({ branchId, item, itemId, itemName, qtyLost, unit, reason, note, photoName, photoDataUrl }) => {
    const resolvedId = item?.id || itemId
    const resolvedName = item?.name || itemName || 'Item'
    const resolvedUnit = item?.unit || unit || 'pcs'
    const qty = Number(qtyLost || 0)
    if (qty <= 0 || !resolvedId) return
    const now = new Date()
    const formattedDate = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    const timeStr = now.toTimeString().slice(0, 5)
    setState((prev) => {
      const branchRecs = prev.inventoryRecords?.[branchId] || {}
      const existing = branchRecs[resolvedId] || {
        initialQty: Number(item?.posterStock?.[branchId] ?? item?.stockFallback ?? 0),
        lostQty: 0,
        addedDate: branchId === 'cairo' ? CAIRO_ADDED_DATE : '15 Nov, 2026',
      }
      const nextLost = Number(((existing.lostQty || 0) + qty).toFixed(2))
      return {
        ...prev,
        inventoryRecords: {
          ...prev.inventoryRecords,
          [branchId]: {
            ...branchRecs,
            [resolvedId]: {
              ...existing,
              lostQty: nextLost,
            },
          },
        },
        breakageLog: [
          {
            id: `BRK-${Date.now().toString().slice(-4)}`,
            branchId,
            itemId: resolvedId,
            itemName: resolvedName,
            qtyLost: qty,
            unit: resolvedUnit,
            reason,
            note,
            photoName: photoName || '',
            photoDataUrl: photoDataUrl || '',
            reportedBy: role.actorName,
            date: formattedDate,
            time: timeStr,
          },
          ...(prev.breakageLog || []),
        ],
        auditLog: appendAudit(
          prev,
          branchId,
          `Logged ${qty} ${resolvedUnit} lost/broken on ${resolvedName} (${reason}${note ? `: ${note}` : ''})`
        ),
      }
    })
    notify(`Logged -${qty} ${resolvedUnit} (${reason}) for ${resolvedName}`)
  }

  const handleUpdateInitialStock = ({ branchId, item, itemId, itemName, initialQty, addedDate }) => {
    const resolvedId = item?.id || itemId
    const resolvedName = item?.name || itemName || 'Item'
    if (!resolvedId) return
    setState((prev) => {
      const branchRecs = prev.inventoryRecords?.[branchId] || {}
      const existing = branchRecs[resolvedId] || { initialQty: 0, lostQty: 0, addedDate: CAIRO_ADDED_DATE }
      return {
        ...prev,
        inventoryRecords: {
          ...prev.inventoryRecords,
          [branchId]: {
            ...branchRecs,
            [resolvedId]: {
              ...existing,
              initialQty: Math.max(0, Number(initialQty || 0)),
              addedDate: (addedDate || '').trim() || existing.addedDate,
            },
          },
        },
        auditLog: appendAudit(
          prev,
          branchId,
          `Updated inventory baseline for ${resolvedName}: Initial=${initialQty}, Added=${addedDate}`
        ),
      }
    })
    notify(`Updated baseline for ${resolvedName}`)
  }

  const handleRenameItem = ({ itemId, newName, newSpec }) => {
    if (!itemId || !newName) return
    setState((prev) => ({
      ...prev,
      itemOverrides: {
        ...(prev.itemOverrides || {}),
        [itemId]: { name: newName, spec: newSpec },
      },
      customItems: (prev.customItems || []).map((c) =>
        c.id === itemId ? { ...c, name: newName, spec: newSpec ?? c.spec } : c
      ),
      auditLog: appendAudit(prev, branchFilter, `Renamed item ${itemId} -> "${newName}"`),
    }))
    notify(`Item renamed to "${newName}"`)
  }

  const handleAddCustomItem = ({ branchId, name, spec, category, subType, unit, initialQty, addedDate, photo }) => {
    if (!name) return
    const newId = `CUST-${Date.now().toString().slice(-5)}-${Math.random().toString(36).slice(2, 6)}`
    const resolvedDate = (addedDate || '').trim() || (branchId === 'cairo' ? CAIRO_ADDED_DATE : '02 Dec, 2026')
    const newItem = {
      id: newId,
      branchId,
      name,
      nameAr: name,
      spec: spec || `${subType || category} · Added manually`,
      category: category || 'Non-food',
      subType: subType || 'Tableware & Glassware',
      unit: unit || 'pcs',
      emoji: category === 'Food' ? '🍽️' : category === 'Drinks' ? '🥤' : '📦',
      ...(photo ? { photo, customPhoto: photo } : {}),
      initialQty: Math.max(0, Number(initialQty || 0)),
      posterStock: { [branchId]: Math.max(0, Number(initialQty || 0)) },
      addedDate: resolvedDate,
    }
    setState((prev) => ({
      ...prev,
      customItems: [newItem, ...(prev.customItems || [])],
      inventoryRecords: {
        ...prev.inventoryRecords,
        [branchId]: {
          ...(prev.inventoryRecords?.[branchId] || {}),
          [newId]: {
            initialQty: Math.max(0, Number(initialQty || 0)),
            lostQty: 0,
            addedDate: resolvedDate,
          },
        },
      },
      auditLog: appendAudit(prev, branchId, `Added new item "${name}" (${initialQty} ${unit}, Added ${resolvedDate})`),
    }))
    notify(`Added "${name}" to ${branchId}`)
  }

  // Purchasing & Operational Workflow Handlers
  const handleSaveStockCheck = ({ branchId, item, countedQty, diff }) => {
    setState((prev) => ({
      ...prev,
      stockChecks: [
        {
          id: `CHK-${Date.now().toString().slice(-4)}`,
          branchId,
          itemId: item.id,
          itemName: item.name,
          posterStock: item.stock,
          countedQty,
          diff,
          unit: item.unit,
          countedBy: role.actorName,
          countedAt: nowStr(),
          assignedTo: 'Restaurant manager',
          status: diff === 0 ? 'Matched' : 'Open',
        },
        ...prev.stockChecks,
      ],
      auditLog: appendAudit(
        prev,
        branchId,
        `Physical count for ${item.name}: Poster ${item.stock} ${item.unit}, Counted ${countedQty} ${item.unit} (Diff: ${diff})`
      ),
      ...(diff !== 0
        ? {
            notifications: appendNotifications(prev, [
              {
                branchId,
                targetRoles: ['cost_control'],
                titleEn: `Stock Variance · ${branchLabel(branchId)}`,
                titleAr: `فرق جرد · ${branchLabel(branchId)}`,
                bodyEn: `${role.actorName} counted ${item.name}: ${countedQty} ${item.unit} (diff ${diff > 0 ? `+${diff}` : diff})`,
                bodyAr: `${role.actorName} سجّل فرق جرد في ${item.name}: ${diff}`,
                tab: 'stock_checks',
              },
            ]),
          }
        : {}),
    }))
    notify(`Count saved for ${item.name} (Poster stock unchanged)`)
  }

  const shortUid = () => Math.random().toString(36).slice(2, 5).toUpperCase()

  const handleSubmitPR = ({ branchId, neededBy, priority, reason, lines, isDirectSupplierOrder = false, supplier = '' }) => {
    const prId = `PR-${1043 + state.prs.length}-${shortUid()}`
    const resolvedSupplier = supplier || 'Vegetables Supplier'
    const newPR = {
      id: prId,
      branchId,
      requester: role.actorName,
      requestedBy: role.actorName,
      requesterRole: role.id,
      neededBy,
      priority,
      reason,
      createdAt: nowStr(),
      ...(isDirectSupplierOrder ? { isDirectSupplierOrder: true, directSupplier: resolvedSupplier } : {}),
      lines: lines.map((l, idx) => ({
        lineId: `${prId}-${idx + 1}`,
        itemId: l.id,
        itemName: l.name,
        itemNameAr: l.nameAr || l.name,
        category: l.category || 'Food',
        subCategory: l.subCategory || '',
        isVegetable: Boolean(l.isVegetable),
        emoji: l.emoji || '📦',
        photo: l.photo || null,
        spec: l.spec || '',
        qty: l.qty,
        inStock: l.inStock ?? 0,
        baseUnit: l.baseUnit || 'pcs',
        unit: l.unit,
        priority: l.priority || priority || 'Normal',
        note: l.note || '',
        lastPaid: l.lastPaid || 0,
        ceiling: l.ceiling || l.lastPaid || 0,
        stage: isDirectSupplierOrder ? 'PO Sent (WhatsApp)' : role.id === 'buyer' ? 'Need approved' : 'Need review',
        owner: isDirectSupplierOrder ? resolvedSupplier : 'Cost Control Office',
        due: 'Today 17:00',
        selectedSupplier: isDirectSupplierOrder ? resolvedSupplier : l.defaultSupplier || 'Approved Supplier',
        proposedPrice: l.lastPaid || 0,
        quotes: l.lastPaid
          ? [{ supplier: l.defaultSupplier || 'Approved Supplier', price: l.lastPaid, delivery: 'Included', taxBasis: 'Excluding tax', date: 'Today', pdf: 'ref.pdf' }]
          : [],
        needApproved: isDirectSupplierOrder || role.id === 'buyer',
        priceApproved: Boolean(isDirectSupplierOrder),
        revision: 1,
      })),
    }

    const basePoNum = 2062 + state.pos.length
    const batchUid = shortUid()
    const directPOs = isDirectSupplierOrder
      ? newPR.lines.map((line, i) => ({
          id: `PO-${basePoNum + i}-${batchUid}`,
          prId,
          branchId,
          requestedBy: role.actorName,
          requesterRole: role.id,
          approvedBy: role.actorName,
          supplier: resolvedSupplier,
          category: line.category || 'Food',
          itemId: line.itemId,
          itemName: line.itemName,
          itemNameAr: line.itemNameAr,
          spec: `Unit: ${line.unit}`,
          emoji: line.emoji,
          orderedQty: line.qty,
          receivedQty: 0,
          unit: line.unit,
          approvedPrice: Number(line.proposedPrice || 0),
          invoiceAmount: Number(line.qty || 0) * Number(line.proposedPrice || 0),
          expectedDate: neededBy,
          revision: 1,
          status: 'Sent to Supplier',
          sentVia: 'WhatsApp',
          sentAt: nowStr(),
          postingStatus: 'Pending validation',
          isDirectSupplierOrder: true,
        }))
      : []

    setState((prev) => ({
      ...prev,
      prs: [newPR, ...prev.prs],
      pos: directPOs.length > 0 ? [...directPOs, ...prev.pos] : prev.pos,
      auditLog: appendAudit(
        prev,
        branchId,
        isDirectSupplierOrder
          ? `${prId} (Vegetables) sent directly to ${resolvedSupplier} via WhatsApp by ${role.actorName} (${lines.length} items)`
          : `${prId} submitted (${lines.length} lines, Priority: ${priority})`
      ),
      notifications: appendNotifications(prev, [
        {
          branchId,
          targetRoles: ['receiving', 'cost_control'],
          titleEn: isDirectSupplierOrder
            ? `Direct Vegetables Order ${prId} · ${branchLabel(branchId)}`
            : `New Order ${prId} · ${branchLabel(branchId)}`,
          titleAr: isDirectSupplierOrder
            ? `طلب خضروات مباشر ${prId} · ${branchLabel(branchId)}`
            : `طلب جديد ${prId} · ${branchLabel(branchId)}`,
          bodyEn: isDirectSupplierOrder
            ? `${role.actorName} sent ${lines.length} vegetable item(s) directly to ${resolvedSupplier}`
            : `${role.actorName} ordered ${lines.length} item(s) (${priority || 'Normal'})`,
          bodyAr: isDirectSupplierOrder
            ? `${role.actorName} أرسل ${lines.length} صنف خضار مباشرة إلى ${resolvedSupplier}`
            : `${role.actorName} طلب ${lines.length} صنف`,
          tab: isDirectSupplierOrder ? 'history' : 'my_requests',
        },
      ]),
    }))
    notify(
      isDirectSupplierOrder
        ? `${prId} (Vegetables) created & ready for WhatsApp to ${resolvedSupplier}`
        : `${prId} submitted for review`
    )
    return isDirectSupplierOrder
      ? { prId, branchId, supplier: resolvedSupplier, expectedDate: neededBy, items: directPOs }
      : { prId }
  }

  const handleApproveNeed = (prId, lineId) => {
    setState((prev) => {
      const targetPr = prev.prs.find((p) => p.id === prId)
      const targetLine = targetPr?.lines?.find((l) => l.lineId === lineId)
      const branchId = targetPr?.branchId || branchFilter
      const requesterTargets = Array.from(
        new Set([targetPr?.requesterRole, 'manager', 'chef', 'bartender', 'butchery', 'staff'].filter(Boolean))
      )
      const isOwner = role.id === 'owner'
      const notifyTargets = isOwner
        ? ['receiving', 'cost_control', ...requesterTargets]
        : role.id === 'cost_control'
        ? [...requesterTargets, 'receiving']
        : requesterTargets
      return {
        ...prev,
        prs: prev.prs.map((pr) =>
          pr.id !== prId
            ? pr
            : {
                ...pr,
                lines: pr.lines.map((l) =>
                  l.lineId === lineId
                    ? {
                        ...l,
                        needApproved: true,
                        priceApproved: isOwner ? true : l.priceApproved,
                        escalatedToOwner: false,
                        ownerApproved: isOwner ? true : Boolean(l.ownerApproved),
                        ownerApprovedAt: isOwner ? nowStr() : l.ownerApprovedAt,
                        ownerApprovedBy: isOwner ? (role.actorName || 'Admin / Owner') : l.ownerApprovedBy,
                        rejected: false,
                        stage: isOwner ? 'Approved by Owner' : 'Need approved',
                        owner: 'Cost Control Office',
                      }
                    : l
                ),
              }
        ),
        auditLog: appendAudit(
          prev,
          branchId,
          isOwner
            ? `${prId} line ${lineId} approved by Owner & returned to Cost Control Office`
            : `${prId} line ${lineId} need-approved`
        ),
        notifications: appendNotifications(prev, [
          {
            branchId,
            targetRoles: Array.from(new Set(notifyTargets)),
            titleEn: isOwner ? `Owner Approved · ${prId}` : `Order Approved · ${prId}`,
            titleAr: isOwner ? `تمت موافقة المالك · ${prId}` : `تمت الموافقة على الطلب · ${prId}`,
            bodyEn: isOwner
              ? `${role.actorName || 'Owner'} approved ${targetLine?.itemName || 'item'} (${targetLine?.qty || ''} ${targetLine?.unit || ''}) — returned to Cost Control Office`
              : `${role.actorName} approved ${targetLine?.itemName || 'item'} (${targetLine?.qty || ''} ${targetLine?.unit || ''})`,
            bodyAr: isOwner
              ? `وافق المالك على ${targetLine?.itemNameAr || targetLine?.itemName || 'صنف'} وأعيد لمكتب مراقبة التكاليف`
              : `${role.actorName} وافق على ${targetLine?.itemNameAr || targetLine?.itemName || 'صنف'}`,
            tab: 'my_requests',
          },
        ]),
      }
    })
    notify(role.id === 'owner' ? 'Approved & returned to Cost Control Office' : 'Line need approved & routed to Purchasing')
  }

  const handleCostControlEscalateToOwner = (prId, lineId, reason = '') => {
    setState((prev) => {
      const targetPr = prev.prs.find((p) => p.id === prId)
      const isWholeOrder = lineId === '__ALL__'
      const targetLine = !isWholeOrder ? targetPr?.lines?.find((l) => l.lineId === lineId) : null
      const senderName = role.actorName || 'Cost Control Office'
      const cleanReason = String(reason || '').trim() || 'Needs Owner price / spend approval'
      return {
        ...prev,
        prs: prev.prs.map((pr) =>
          pr.id !== prId
            ? pr
            : {
                ...pr,
                lines: pr.lines.map((l) => {
                  const shouldEscalate = isWholeOrder
                    ? !l.needApproved && !l.rejected && !l.escalatedToOwner
                    : l.lineId === lineId
                  return shouldEscalate
                    ? {
                        ...l,
                        escalatedToOwner: true,
                        needApproved: false,
                        rejected: false,
                        ownerApproved: false,
                        escalatedBy: senderName,
                        escalationReason: cleanReason,
                        stage: 'Pending Owner Approval',
                        owner: 'Owner',
                      }
                    : l
                }),
              }
        ),
        auditLog: appendAudit(
          prev,
          targetPr?.branchId || branchFilter,
          isWholeOrder
            ? `${prId} sent to Owner for approval by ${senderName}`
            : `${prId} line ${lineId} escalated to Owner by ${senderName}`
        ),
        notifications: appendNotifications(prev, [
          {
            branchId: targetPr?.branchId || 'all',
            targetRoles: ['owner'],
            titleEn: `Needs Owner Approval · ${prId}`,
            titleAr: `طلب يحتاج موافقة المالك · ${prId}`,
            bodyEn: isWholeOrder
              ? `${senderName} sent order ${prId} (${branchLabel(targetPr?.branchId)}) for Owner approval`
              : `${senderName} sent ${targetLine?.itemName || 'item'} (${branchLabel(targetPr?.branchId)}) for Owner approval`,
            bodyAr: isWholeOrder
              ? `${senderName} أرسل الطلب ${prId} لموافقة المالك`
              : `${senderName} أرسل ${targetLine?.itemNameAr || targetLine?.itemName || 'صنف'} لموافقة المالك`,
            tab: 'overview',
          },
        ]),
      }
    })
    notify('Sent to Owner for approval')
  }

  const handleRejectNeed = (prId, lineId, reason = '') => {
    const isOwner = role.id === 'owner'
    const cleanReason = String(reason || '').trim() || (isOwner ? 'Rejected by Owner' : '')
    setState((prev) => {
      const targetPr = prev.prs.find((p) => p.id === prId)
      const targetLine = targetPr?.lines?.find((l) => l.lineId === lineId)
      const rejector = role.actorName || (isOwner ? 'Admin / Owner' : 'Cost Control Office')
      const branchId = targetPr?.branchId || branchFilter
      const notifyTargets = isOwner
        ? ['receiving', 'cost_control', targetPr?.requesterRole || 'manager']
        : [targetPr?.requesterRole || 'manager', 'cost_control']
      return {
        ...prev,
        prs: prev.prs.map((pr) =>
          pr.id !== prId
            ? pr
            : {
                ...pr,
                lines: pr.lines.map((l) =>
                  l.lineId === lineId
                    ? {
                        ...l,
                        needApproved: false,
                        escalatedToOwner: false,
                        ownerApproved: false,
                        rejected: true,
                        rejectionReason: cleanReason,
                        rejectedAt: nowStr(),
                        rejectedBy: rejector,
                        stage: 'Rejected',
                        owner: rejector,
                      }
                    : l
                ),
              }
        ),
        auditLog: appendAudit(
          prev,
          branchId,
          `${prId} · ${targetLine?.itemName || lineId} (${targetLine?.qty || ''} ${targetLine?.unit || ''}) rejected by ${rejector}${cleanReason ? ` — ${cleanReason}` : ''}`
        ),
        notifications: appendNotifications(prev, [
          {
            branchId,
            targetRoles: Array.from(new Set(notifyTargets.filter(Boolean))),
            titleEn: isOwner ? `Rejected by Owner · ${prId}` : `Request Rejected · ${prId}`,
            titleAr: isOwner ? `مرفوض من المالك · ${prId}` : `تم رفض الطلب · ${prId}`,
            bodyEn: `${rejector} rejected ${targetLine?.itemName || 'item'}${cleanReason ? ` (${cleanReason})` : ''} — returned to Cost Control Office`,
            bodyAr: `${rejector} رفض ${targetLine?.itemNameAr || targetLine?.itemName || 'صنف'}${cleanReason ? ` (${cleanReason})` : ''}`,
            tab: 'my_requests',
          },
        ]),
      }
    })
    notify(cleanReason ? `Rejected: ${cleanReason}` : 'Line rejected')
  }

  const handleSendQuoteToCostControl = (prId, lineId, { supplier, price }) => {
    setState((prev) => ({
      ...prev,
      prs: prev.prs.map((pr) =>
        pr.id !== prId
          ? pr
          : {
              ...pr,
              lines: pr.lines.map((l) => {
                if (l.lineId !== lineId) return l
                const withinCeiling = l.ceiling > 0 && price <= l.ceiling && price * l.qty <= 10000
                return {
                  ...l,
                  selectedSupplier: supplier,
                  proposedPrice: price,
                  quotes: [
                    { supplier, price, delivery: 'Included', taxBasis: 'Excluding tax', date: 'Today', pdf: 'quote-new.pdf' },
                    ...(l.quotes || []).filter((q) => q.supplier !== supplier),
                  ],
                  priceApproved: withinCeiling,
                  stage: withinCeiling ? 'Approved' : 'Price review',
                  owner: withinCeiling ? 'Cost Control Office' : 'Admin / Owner',
                }
              }),
            }
      ),
      auditLog: appendAudit(prev, 'all', `${prId} quote submitted (${supplier} @ EGP ${price})`),
    }))
    notify('Quote submitted')
  }

  const handleApprovePrice = (prId, lineId, { supplier, price, reason }) => {
    setState((prev) => ({
      ...prev,
      prs: prev.prs.map((pr) =>
        pr.id !== prId
          ? pr
          : {
              ...pr,
              lines: pr.lines.map((l) =>
                l.lineId === lineId
                  ? {
                      ...l,
                      selectedSupplier: supplier,
                      proposedPrice: price,
                      priceApproved: true,
                      escalatedToOwner: false,
                      stage: 'Approved',
                      owner: 'Cost Control Office',
                    }
                  : l
              ),
            }
      ),
      auditLog: appendAudit(prev, 'all', `${prId} price approved (${supplier} @ EGP ${price}). Note: ${reason}`),
    }))
    notify('Price approved — ready to create PO')
  }

  const handleReturnPrice = (prId, lineId, reason) => {
    setState((prev) => ({
      ...prev,
      prs: prev.prs.map((pr) =>
        pr.id !== prId
          ? pr
          : {
              ...pr,
              lines: pr.lines.map((l) =>
                l.lineId === lineId ? { ...l, stage: 'Returned', owner: 'Cost Control Office', priceApproved: false } : l
              ),
            }
      ),
      auditLog: appendAudit(prev, 'all', `${prId} returned to Receiving/Purchasing: ${reason}`),
    }))
    notify('Returned for revision')
  }

  const handleRejectPrice = (prId, lineId, reason) => {
    setState((prev) => ({
      ...prev,
      prs: prev.prs.map((pr) =>
        pr.id !== prId
          ? pr
          : {
              ...pr,
              lines: pr.lines.map((l) =>
                l.lineId === lineId ? { ...l, stage: 'Rejected', owner: 'Closed', priceApproved: false } : l
              ),
            }
      ),
      auditLog: appendAudit(prev, 'all', `${prId} rejected: ${reason}`),
    }))
    notify('Line rejected')
  }

  const handleApproveOwnerLine = (prId, lineId) => {
    setState((prev) => {
      const targetPr = prev.prs.find((p) => p.id === prId)
      const targetLine = targetPr?.lines?.find((l) => l.lineId === lineId)
      const branchId = targetPr?.branchId || 'all'
      return {
        ...prev,
        prs: prev.prs.map((pr) =>
          pr.id !== prId
            ? pr
            : {
                ...pr,
                lines: pr.lines.map((l) =>
                  l.lineId === lineId
                    ? {
                        ...l,
                        needApproved: true,
                        priceApproved: true,
                        escalatedToOwner: false,
                        ownerApproved: true,
                        ownerApprovedAt: nowStr(),
                        ownerApprovedBy: role.actorName || 'Admin / Owner',
                        rejected: false,
                        stage: 'Approved by Owner',
                        owner: 'Cost Control Office',
                      }
                    : l
                ),
              }
        ),
        auditLog: appendAudit(prev, branchId, `Owner approved escalated spend for ${prId} & returned to Cost Control Office`),
        notifications: appendNotifications(prev, [
          {
            branchId,
            targetRoles: ['receiving', 'cost_control', targetPr?.requesterRole || 'manager'],
            titleEn: `Owner Approved · ${prId}`,
            titleAr: `تمت موافقة المالك · ${prId}`,
            bodyEn: `Owner approved ${targetLine?.itemName || 'item'} — returned to Cost Control Office`,
            bodyAr: `المالك وافق على ${targetLine?.itemNameAr || targetLine?.itemName || 'صنف'} وأعيد لمكتب مراقبة التكاليف`,
            tab: 'my_requests',
          },
        ]),
      }
    })
    notify('Escalated spend approved by Owner')
  }

  const handleCreatePO = (line) => {
    const poId = `PO-${2062 + state.pos.length}-${shortUid()}`
    const newPo = {
      id: poId,
      prId: line.prId,
      branchId: line.branchId,
      requestedBy: line.requestedBy || state.prs.find((p) => p.id === line.prId)?.requestedBy || 'Restaurant Staff',
      requesterRole: line.requesterRole || state.prs.find((p) => p.id === line.prId)?.requesterRole || '',
      approvedBy: role.actorName || 'Cost Control Office',
      supplier: line.selectedSupplier || 'Approved Supplier',
      category: line.category || 'Food',
      itemId: line.itemId,
      itemName: line.itemName,
      itemNameAr: line.itemNameAr,
      spec: `Unit: ${line.unit}`,
      emoji: line.emoji,
      orderedQty: line.qty,
      receivedQty: 0,
      unit: line.unit,
      approvedPrice: line.proposedPrice,
      invoiceAmount: line.qty * line.proposedPrice,
      expectedDate: line.neededBy || '2026-11-22',
      revision: 1,
      status: 'Not sent',
      postingStatus: 'Pending validation',
    }
    setState((prev) => ({
      ...prev,
      pos: [newPo, ...prev.pos],
      prs: prev.prs.map((pr) =>
        pr.id !== line.prId
          ? pr
          : {
              ...pr,
              lines: pr.lines.map((l) => (l.lineId === line.lineId ? { ...l, stage: 'PO Created' } : l)),
            }
      ),
      auditLog: appendAudit(prev, line.branchId, `Created ${poId} from ${line.prId} (${newPo.supplier})`),
    }))
    notify(`${poId} created`)
    return newPo
  }

  const handleSendBatchToSupplier = (selectedLines, { supplier, expectedDate }) => {
    if (!selectedLines || selectedLines.length === 0) return null
    const basePoNum = 2062 + state.pos.length
    const resolvedSupplier = supplier || selectedLines[0]?.selectedSupplier || 'Approved Supplier'
    const resolvedDate = expectedDate || selectedLines[0]?.neededBy || '2026-11-22'
    const batchUid = shortUid()
    const createdPOs = selectedLines.map((line, i) => {
      const resolvedPrice = Number(line.proposedPrice ?? line.lastPaid ?? 0)
      const parentPr = state.prs.find((p) => p.id === line.prId)
      return {
        id: `PO-${basePoNum + i}-${batchUid}`,
        prId: line.prId,
        branchId: line.branchId,
        requestedBy: line.requestedBy || parentPr?.requestedBy || 'Restaurant Staff',
        requesterRole: line.requesterRole || parentPr?.requesterRole || '',
        approvedBy: role.actorName || 'Cost Control Office',
        supplier: resolvedSupplier,
        category: line.category || 'Food',
        itemId: line.itemId,
        itemName: line.itemName,
        itemNameAr: line.itemNameAr,
        spec: `Unit: ${line.unit}`,
        emoji: line.emoji,
        orderedQty: line.qty,
        receivedQty: 0,
        unit: line.unit,
        approvedPrice: resolvedPrice,
        invoiceAmount: line.qty * resolvedPrice,
        expectedDate: resolvedDate,
        revision: 1,
        status: 'Sent',
        sentVia: 'WhatsApp',
        sentAt: nowStr(),
        postingStatus: 'Pending validation',
        ...(line.isReorder ? { isReorder: true, previousPoId: line.previousPoId, previousSupplier: line.previousSupplier } : {}),
      }
    })
    const lineIdSet = new Set(selectedLines.map((l) => l.lineId))
    setState((prev) => ({
      ...prev,
      pos: [...createdPOs, ...prev.pos],
      prs: prev.prs.map((pr) => ({
        ...pr,
        lines: pr.lines.map((l) =>
          lineIdSet.has(l.lineId)
            ? {
                ...l,
                needApproved: true,
                priceApproved: true,
                selectedSupplier: resolvedSupplier,
                stage: 'PO Sent (WhatsApp)',
                owner: 'Cost Control Office',
              }
            : l
        ),
      })),
      auditLog: appendAudit(
        prev,
        selectedLines[0]?.branchId || 'all',
        `Cost Control Office sent ${createdPOs.length} item(s) to ${resolvedSupplier} via WhatsApp (${createdPOs.map((p) => p.id).join(', ')})`
      ),
      notifications: appendNotifications(prev, [
        {
          branchId: selectedLines[0]?.branchId || 'all',
          targetRoles: ['cost_control', 'manager', 'chef', 'bartender', 'butchery', 'staff'],
          titleEn: `Order Confirmed & Sent · ${branchLabel(selectedLines[0]?.branchId)}`,
          titleAr: `تم تأكيد وإرسال الطلب · ${branchLabel(selectedLines[0]?.branchId)}`,
          bodyEn: `Cost Control Office sent ${createdPOs.length} item(s) to ${resolvedSupplier}`,
          bodyAr: `مكتب مراقبة التكاليف أرسل ${createdPOs.length} صنف إلى ${resolvedSupplier}`,
          tab: 'my_requests',
        },
      ]),
    }))
    notify(`Sent ${createdPOs.length} item(s) to ${resolvedSupplier} via WhatsApp`)
    return {
      id: createdPOs.map((p) => p.id).join(', '),
      branchId: selectedLines[0]?.branchId,
      supplier: resolvedSupplier,
      expectedDate: resolvedDate,
      items: createdPOs,
      prId: selectedLines.map((l) => l.prId).filter((v, i, a) => a.indexOf(v) === i).join(', '),
    }
  }

  const handleApproveAndCreatePO = (line, { supplier, price }) => {
    const poId = `PO-${2062 + state.pos.length}`
    const resolvedPrice = Number(price ?? line.proposedPrice ?? line.lastPaid ?? 0)
    const resolvedSupplier = supplier || line.selectedSupplier || 'Approved Supplier'
    const parentPr = state.prs.find((p) => p.id === line.prId)
    const newPo = {
      id: poId,
      prId: line.prId,
      branchId: line.branchId,
      requestedBy: line.requestedBy || parentPr?.requestedBy || 'Restaurant Staff',
      requesterRole: line.requesterRole || parentPr?.requesterRole || '',
      approvedBy: role.actorName || 'Cost Control Office',
      supplier: resolvedSupplier,
      category: line.category || 'Food',
      itemId: line.itemId,
      itemName: line.itemName,
      itemNameAr: line.itemNameAr,
      spec: `Unit: ${line.unit}`,
      emoji: line.emoji,
      orderedQty: line.qty,
      receivedQty: 0,
      unit: line.unit,
      approvedPrice: resolvedPrice,
      invoiceAmount: line.qty * resolvedPrice,
      expectedDate: line.neededBy || '2026-11-22',
      revision: 1,
      status: 'Sent',
      sentVia: 'WhatsApp',
      sentAt: nowStr(),
      postingStatus: 'Pending validation',
    }
    setState((prev) => ({
      ...prev,
      pos: [newPo, ...prev.pos],
      prs: prev.prs.map((pr) =>
        pr.id !== line.prId
          ? pr
          : {
              ...pr,
              lines: pr.lines.map((l) =>
                l.lineId === line.lineId
                  ? {
                      ...l,
                      needApproved: true,
                      priceApproved: true,
                      selectedSupplier: resolvedSupplier,
                      proposedPrice: resolvedPrice,
                      stage: 'PO Sent (WhatsApp)',
                      owner: 'Cost Control Office',
                    }
                  : l
              ),
            }
      ),
      auditLog: appendAudit(
        prev,
        line.branchId,
        `Cost Control Office approved ${line.prId} (${line.itemName}) and created ${poId} for WhatsApp to ${resolvedSupplier}`
      ),
    }))
    notify(`Approved & ready to send ${poId} via WhatsApp`)
    return newPo
  }

  const handleUpdatePOStatus = (poId, status) => {
    const idSet = new Set(String(poId || '').split(',').map((s) => s.trim()).filter(Boolean))
    setState((prev) => {
      const matchedPos = prev.pos.filter((p) => idSet.has(p.id))
      const resolvedBranch = matchedPos[0]?.branchId || 'all'
      const isSent = status === 'Sent to Supplier'
      const sentTime = nowStr()
      const nextDiscrepancies = isSent
        ? (prev.discrepancies || []).map((d) => {
            if (d.status === 'Closed') return d
            const matchingPo = matchedPos.find(
              (p) =>
                p.branchId === d.branchId &&
                String(p.itemName || '').trim().toLowerCase() === String(d.itemName || '').trim().toLowerCase()
            )
            if (!matchingPo) return d
            return {
              ...d,
              status: 'Closed',
              resolvedAt: sentTime,
              resolutionNote: `Auto-resolved: reordered & sent to supplier (${matchingPo.id})`,
              nextAction: `Auto-resolved via reorder ${matchingPo.id} sent to ${matchingPo.supplier || 'Supplier'}`,
            }
          })
        : prev.discrepancies
      return {
        ...prev,
        pos: prev.pos.map((p) => (idSet.has(p.id) ? { ...p, status, sentAt: sentTime } : p)),
        discrepancies: nextDiscrepancies,
        auditLog: appendAudit(prev, resolvedBranch, `${poId} marked ${status}`),
      }
    })
    notify(`${poId} marked ${status}`)
  }

  const handleUpdatePOSupplier = (poOrIds, newSupplier) => {
    const cleanSupplier = String(newSupplier || '').trim()
    if (!cleanSupplier) return
    const idSet = new Set(
      Array.isArray(poOrIds)
        ? poOrIds
        : String(poOrIds || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
    )
    if (idSet.size === 0) return
    setState((prev) => {
      const matchedPos = prev.pos.filter((p) => idSet.has(p.id))
      const resolvedBranch = matchedPos[0]?.branchId || 'all'
      return {
        ...prev,
        pos: prev.pos.map((p) => (idSet.has(p.id) ? { ...p, supplier: cleanSupplier } : p)),
        auditLog: appendAudit(prev, resolvedBranch, `${[...idSet].join(', ')} supplier changed to ${cleanSupplier}`),
      }
    })
    notify(`Supplier updated to ${cleanSupplier}`)
  }

  const handleSaveReceivingReport = ({ branchId, items, sentToManager, deliveryNoteNo }) => {
    const reportId = `RCV-${Date.now().toString().slice(-5)}`
    const totalItems = items.length
    const totalAccepted = items.reduce((s, it) => s + Number(it.acceptedQty || 0), 0)
    const totalReturned = items.reduce((s, it) => s + Number(it.returnedQty || 0), 0)
    const report = {
      id: reportId,
      branchId,
      createdAt: nowStr(),
      createdAtMs: Date.now(),
      receiver: role.actorName,
      receiverRole: role.id,
      deliveryNoteNo: deliveryNoteNo || 'N/A',
      sentToManager: Boolean(sentToManager),
      totalItems,
      totalAccepted,
      totalReturned,
      items,
    }
    setState((prev) => ({
      ...prev,
      receivingReports: pruneReportHistory30Days([report, ...(prev.receivingReports || [])]),
      auditLog: appendAudit(
        prev,
        branchId,
        sentToManager
          ? `Receiving Report ${reportId} (${totalItems} items) saved & sent to Restaurant Manager by ${role.actorName}`
          : `Receiving Report ${reportId} (${totalItems} items) saved to archive by ${role.actorName}`
      ),
    }))
    notify(
      sentToManager
        ? `Receiving report ${reportId} saved & sent to Restaurant Manager`
        : `Receiving report ${reportId} saved to archive`
    )
  }

  const handleConfirmReceipt = (
    poId,
    {
      acceptedQty,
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
      techAccepted,
      receiptSummary,
    }
  ) => {
    const flaggedIssue = stillDue > 0 || Boolean(hasConditionIssue)
    const isNotAvailable = condition === 'Not delivered at all' || problemReason === 'Not delivered at all'
    setState((prev) => {
      const targetPo = prev.pos.find((p) => p.id === poId)
      const isUpdatingExisting = (targetPo?.receivedQty || 0) >= (targetPo?.orderedQty || 0)
      const newReceived = isUpdatingExisting
        ? Number(acceptedQty.toFixed(3))
        : Number(((targetPo?.receivedQty || 0) + acceptedQty).toFixed(3))
      const fully = newReceived >= (targetPo?.orderedQty || 0) && !hasConditionIssue
      const issueLabel = isNotAvailable
        ? 'Not delivered at all (Out of stock)'
        : stillDue > 0 && hasConditionIssue
        ? `Shortage & ${condition}`
        : hasConditionIssue
        ? `Bad Condition (${condition})`
        : 'Shortage'
      const nextDiscrepancies = flaggedIssue
        ? [
            {
              id: `ISS-${402 + prev.discrepancies.length}-${shortUid()}`,
              branchId: targetPo.branchId,
              type: issueLabel,
              refDoc: poId,
              supplier: targetPo.supplier,
              deliveryNoteNo,
              condition: condition || problemReason,
              chefNote: chefNote || problemReason || '',
              invoicePhotoName: invoicePhotoName || '',
              invoicePhotoDataUrl: invoicePhotoDataUrl || '',
              itemName: targetPo.itemName,
              expectedQty: targetPo.orderedQty,
              actualQty: newReceived,
              unit: targetPo.unit,
              unmatchedEgp,
              owner: 'Cost Control Office',
              reportedBy: role.actorName,
              due: 'Immediate',
              nextAction: isNotAvailable
                ? 'Returned to Cost Control Office for re-approval & re-order'
                : missingAction,
              status: isNotAvailable ? 'Returned for Re-order' : 'Open',
              ...(isNotAvailable ? { notAvailableReorder: true } : {}),
            },
            ...prev.discrepancies,
          ]
        : prev.discrepancies

      const reorderQty = stillDue > 0 ? stillDue : Number(targetPo?.orderedQty || 0)
      const shouldCreateReorderPr = isNotAvailable && reorderQty > 0
      const reorderPrId = shouldCreateReorderPr ? `REORD-${402 + prev.prs.length}-${shortUid()}` : null
      const tomorrowStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
      const nextPrs = shouldCreateReorderPr
        ? [
            {
              id: reorderPrId,
              branchId: targetPo.branchId,
              requester: targetPo.requestedBy || role.actorName || 'Branch Staff',
              requestedBy: targetPo.requestedBy || role.actorName || 'Branch Staff',
              requesterRole: targetPo.requesterRole || role.id,
              createdAt: nowStr(),
              neededBy: tomorrowStr,
              reason: `Re-order — Not Available on ${poId} (${targetPo.supplier})`,
              isReorder: true,
              previousPoId: poId,
              previousSupplier: targetPo.supplier,
              lines: [
                {
                  lineId: `${reorderPrId}-1`,
                  itemId: targetPo.itemId,
                  itemName: targetPo.itemName,
                  itemNameAr: targetPo.itemNameAr,
                  category: targetPo.category || 'Food',
                  spec: targetPo.spec || '',
                  emoji: targetPo.emoji || '📦',
                  unit: targetPo.unit || 'pcs',
                  qty: reorderQty,
                  lastPaid: Number(targetPo.approvedPrice || 0),
                  proposedPrice: Number(targetPo.approvedPrice || 0),
                  priority: 'Urgent',
                  needApproved: false,
                  priceApproved: true,
                  selectedSupplier: targetPo.supplier,
                  stage: 'Pending Re-approval (Not Available)',
                  owner: 'Cost Control Office',
                  isReorder: true,
                  previousPoId: poId,
                  previousSupplier: targetPo.supplier,
                  unavailableNote: chefNote || 'Not delivered at all (Out of stock)',
                  note: `Previously ordered on ${poId} (${targetPo.supplier}) — was Not Available`,
                },
              ],
            },
            ...prev.prs,
          ]
        : prev.prs

      return {
        ...prev,
        pos: prev.pos.map((p) =>
          p.id !== poId
            ? p
            : {
                ...p,
                receivedQty: newReceived,
                status: !techAccepted
                  ? 'On hold (Tech)'
                  : isNotAvailable
                  ? 'Returned for Re-order'
                  : flaggedIssue
                  ? 'Claim Sent to Cost Control Office'
                  : fully
                  ? 'Received'
                  : 'Part received',
                postingStatus: 'Pending authorized review',
                lastReceiptNote: receiptSummary || `DN ${deliveryNoteNo} · Accepted ${acceptedQty} ${targetPo.unit}`,
              }
        ),
        prs: nextPrs,
        discrepancies: nextDiscrepancies,
        auditLog: appendAudit(
          prev,
          targetPo.branchId,
          isNotAvailable
            ? `${targetPo.itemName} marked Not Available on ${poId} (${targetPo.supplier}) -> created ${reorderPrId} for Cost Control Office re-approval`
            : flaggedIssue
            ? `Chef flagged ${issueLabel} on ${poId} (Accepted ${acceptedQty}/${targetPo.orderedQty} ${targetPo.unit}, Invoice: ${deliveryNoteNo}) -> routed to Cost Control Office`
            : `Receipt confirmed on ${poId}: accepted ${acceptedQty} ${targetPo.unit} (DN: ${deliveryNoteNo}) in good condition`
        ),
        notifications: appendNotifications(prev, [
          isNotAvailable
            ? {
                branchId: targetPo.branchId,
                targetRoles: ['receiving', 'cost_control'],
                titleEn: `Not Available (Re-order) · ${poId}`,
                titleAr: `غير متوفر (إعادة طلب) · ${poId}`,
                bodyEn: `${targetPo.itemName} was not delivered at ${branchLabel(targetPo.branchId)} — needs re-approval`,
                bodyAr: `${targetPo.itemName} لم يصل في ${branchLabel(targetPo.branchId)} — يحتاج إعادة موافقة`,
                tab: 'my_requests',
              }
            : flaggedIssue
            ? {
                branchId: targetPo.branchId,
                targetRoles: ['receiving', 'cost_control'],
                titleEn: `Delivery Issue · ${poId}`,
                titleAr: `مشكلة استلام · ${poId}`,
                bodyEn: `${targetPo.itemName}: ${issueLabel} (${acceptedQty}/${targetPo.orderedQty} ${targetPo.unit})`,
                bodyAr: `${targetPo.itemName}: ${issueLabel}`,
                tab: 'claims',
              }
            : fully
            ? {
                branchId: targetPo.branchId,
                targetRoles: ['receiving', 'cost_control'],
                titleEn: `Order Fully Received · ${poId}`,
                titleAr: `تم الاستلام بالكامل · ${poId}`,
                bodyEn: `${role.actorName} confirmed full delivery of ${targetPo.itemName} (${acceptedQty} ${targetPo.unit}) at ${branchLabel(targetPo.branchId)}`,
                bodyAr: `${role.actorName} استلم ${targetPo.itemName} (${acceptedQty} ${targetPo.unit}) بالكامل`,
                tab: 'history',
              }
            : {
                branchId: targetPo.branchId,
                targetRoles: ['receiving', 'cost_control'],
                titleEn: `Partial Delivery · ${poId}`,
                titleAr: `استلام جزئي · ${poId}`,
                bodyEn: `${role.actorName} accepted ${acceptedQty}/${targetPo.orderedQty} ${targetPo.unit} of ${targetPo.itemName}`,
                bodyAr: `${role.actorName} استلم ${acceptedQty}/${targetPo.orderedQty} ${targetPo.unit}`,
                tab: 'history',
              },
        ]),
      }
    })
    notify(
      isNotAvailable
        ? `Item marked Not Available on ${poId} — returned to Cost Control Office for re-approval & re-order`
        : flaggedIssue
        ? `Shortage / Bad Condition claim + Invoice sent to Cost Control Office for ${poId}`
        : `All ${acceptedQty} confirmed received on ${poId}`
    )
  }

  const handleResendClaimToSupplier = (issueId, claimPayload) => {
    setState((prev) => {
      const p = claimPayload || {}
      if (issueId === 'NEW') {
        const newId = `ISS-${402 + prev.discrepancies.length}`
        const expected = Number(p.expectedQty || 0)
        const actual = Number(p.actualQty || 0)
        const created = {
          id: newId,
          branchId: p.branchId || BRANCHES[0].id,
          type: p.condition || 'Shortage',
          refDoc: p.refDoc || 'MANUAL-CLAIM',
          supplier: p.supplier || 'Supplier',
          deliveryNoteNo: p.deliveryNoteNo || '',
          condition: p.condition || 'Shortage',
          chefNote: p.chefNote || '',
          invoicePhotoName: p.invoicePhotoName || '',
          invoicePhotoDataUrl: p.invoicePhotoDataUrl || '',
          itemName: p.itemName || 'Order Item',
          expectedQty: expected,
          actualQty: actual,
          unit: p.unit || 'pcs',
          unmatchedEgp: 0,
          owner: 'Cost Control Office',
          reportedBy: 'Cost Control Office',
          due: 'Immediate',
          nextAction: `Claim & Invoice ${p.deliveryNoteNo || ''} sent via WhatsApp to ${p.supplier || 'Supplier'} by Cost Control Office`,
          status: 'Closed',
          resolvedAt: nowStr(),
          resolutionNote: 'Auto-resolved: claim sent to supplier via WhatsApp',
        }
        return {
          ...prev,
          discrepancies: [created, ...prev.discrepancies],
          auditLog: appendAudit(
            prev,
            created.branchId,
            `Cost Control Office created & sent ${newId} (${created.refDoc} · Invoice ${created.deliveryNoteNo || 'attached'}) to Supplier via WhatsApp`
          ),
        }
      }

      const target = prev.discrepancies.find((d) => d.id === issueId)
      return {
        ...prev,
        discrepancies: prev.discrepancies.map((d) =>
          d.id === issueId
            ? {
                ...d,
                ...(claimPayload
                  ? {
                      branchId: p.branchId || d.branchId,
                      refDoc: p.refDoc || d.refDoc,
                      supplier: p.supplier || d.supplier,
                      itemName: p.itemName || d.itemName,
                      expectedQty: p.expectedQty !== '' && p.expectedQty !== undefined ? Number(p.expectedQty) : d.expectedQty,
                      actualQty: p.actualQty !== '' && p.actualQty !== undefined ? Number(p.actualQty) : d.actualQty,
                      unit: p.unit || d.unit,
                      condition: p.condition || d.condition,
                      chefNote: p.chefNote !== undefined ? p.chefNote : d.chefNote,
                      deliveryNoteNo: p.deliveryNoteNo !== undefined ? p.deliveryNoteNo : d.deliveryNoteNo,
                      invoicePhotoName: p.invoicePhotoName || d.invoicePhotoName,
                      invoicePhotoDataUrl: p.invoicePhotoDataUrl || d.invoicePhotoDataUrl,
                    }
                  : {}),
                status: 'Closed',
                resolvedAt: nowStr(),
                resolutionNote: 'Auto-resolved: claim resent to supplier via WhatsApp',
                nextAction: `Claim & Invoice ${p.deliveryNoteNo || d.deliveryNoteNo || ''} resent via WhatsApp to ${p.supplier || d.supplier || 'Supplier'} by Cost Control Office`,
              }
            : d
        ),
        auditLog: appendAudit(
          prev,
          p.branchId || target?.branchId || 'all',
          `Cost Control Office resent ${issueId} (${p.refDoc || target?.refDoc} · Invoice ${p.deliveryNoteNo || target?.deliveryNoteNo || 'attached'}) to Supplier via WhatsApp`
        ),
      }
    })
    notify(`Claim + Invoice sent to supplier via WhatsApp`)
  }

  const handleUpdateNearbyPrice = (itemId, price) => {
    setState((prev) => ({
      ...prev,
      nearbyPrices: {
        ...(prev.nearbyPrices || {}),
        [itemId]: price,
      },
    }))
  }

  const handleResolveDiscrepancy = (issueId, { outcome, docRef, note }) => {
    const summary = `${outcome} (Ref: ${docRef}) — ${note}`
    const nextStatus = outcome === 'Later delivery scheduled' ? 'Awaiting supplier' : 'Closed'
    setState((prev) => ({
      ...prev,
      discrepancies: prev.discrepancies.map((d) =>
        d.id === issueId ? { ...d, status: nextStatus, nextAction: summary } : d
      ),
      auditLog: appendAudit(prev, 'all', `${issueId} updated [${nextStatus}]: ${summary}`),
    }))
    notify(`${issueId} -> ${nextStatus}`)
  }

  const handleCreateTransfer = ({ sourceBranchId, destBranchId, type, itemName, qty, unit, autoReceive = false }) => {
    const trfId = `TRF-${303 + state.transfers.length}`
    setState((prev) => ({
      ...prev,
      transfers: [
        {
          id: trfId,
          type,
          sourceBranchId,
          destBranchId,
          itemName,
          emoji: '📦',
          dispatchedQty: qty,
          receivedQty: autoReceive ? qty : 0,
          unit,
          returnDueDate: type === 'Loan' ? '2026-11-25' : null,
          owner: role.actorName,
          status: autoReceive ? 'Received' : 'Dispatched',
          notes: autoReceive ? 'Logged & received by destination branch' : 'Dispatched from source custodian',
        },
        ...prev.transfers,
      ],
      auditLog: appendAudit(
        prev,
        autoReceive ? destBranchId : sourceBranchId,
        autoReceive
          ? `${trfId} received ${qty} ${unit} ${itemName} from ${sourceBranchId}`
          : `${trfId} dispatched ${qty} ${unit} ${itemName} -> ${destBranchId}`
      ),
      notifications: appendNotifications(prev, [
        {
          branchId: destBranchId,
          targetRoles: ['cost_control', 'manager'],
          titleEn: `Transfer ${trfId} · ${branchLabel(sourceBranchId)} → ${branchLabel(destBranchId)}`,
          titleAr: `تحويل ${trfId} · ${branchLabel(sourceBranchId)} ← ${branchLabel(destBranchId)}`,
          bodyEn: `${qty} ${unit} ${itemName} (${autoReceive ? 'Received' : 'Dispatched'})`,
          bodyAr: `${qty} ${unit} ${itemName}`,
          tab: 'transfers',
        },
      ]),
    }))
    notify(autoReceive ? `${trfId} received` : `${trfId} dispatched`)
  }

  const handleAcceptTransfer = (trfId) => {
    setState((prev) => ({
      ...prev,
      transfers: prev.transfers.map((tr) =>
        tr.id === trfId ? { ...tr, receivedQty: tr.dispatchedQty, status: 'Received' } : tr
      ),
      auditLog: appendAudit(prev, 'all', `${trfId} destination arrival confirmed`),
      notifications: appendNotifications(prev, [
        {
          branchId: 'all',
          targetRoles: ['cost_control'],
          titleEn: `Transfer Received · ${trfId}`,
          titleAr: `تم استلام التحويل · ${trfId}`,
          bodyEn: `${role.actorName} confirmed arrival of ${trfId}`,
          bodyAr: `${role.actorName} أكد استلام ${trfId}`,
          tab: 'transfers',
        },
      ]),
    }))
    notify(`${trfId} arrival confirmed`)
  }

  const handleMarkPosted = (poId) => {
    const supplyId = `SUP-${Math.floor(90500 + Math.random() * 900)}`
    setState((prev) => ({
      ...prev,
      pos: prev.pos.map((p) =>
        p.id === poId ? { ...p, postingStatus: 'Posted', posterSupplyId: supplyId } : p
      ),
      auditLog: appendAudit(prev, 'all', `${poId} reconciled to Poster Supply ID ${supplyId}`),
    }))
    notify(`${poId} reconciled (${supplyId})`)
  }

  const handleRequestReport = (prId, branchId, note) => {
    setState((prev) => ({
      ...prev,
      discrepancies: [
        {
          id: `RPT-${410 + prev.discrepancies.length}`,
          branchId,
          type: 'Owner Report Request',
          refDoc: prId,
          itemName: `${prId} Verification`,
          expectedQty: 0,
          actualQty: 0,
          unit: '',
          unmatchedEgp: 0,
          owner: 'Cost Control Office · Manager',
          due: 'Today 18:00',
          nextAction: note,
          status: 'Open',
        },
        ...prev.discrepancies,
      ],
      auditLog: appendAudit(prev, branchId, `Owner requested report on ${prId}: ${note}`),
    }))
    notify(`Report request sent for ${prId}`)
  }

  const handleResolveCheck = (checkId) => {
    setState((prev) => ({
      ...prev,
      stockChecks: prev.stockChecks.map((c) => (c.id === checkId ? { ...c, status: 'Resolved' } : c)),
      auditLog: appendAudit(prev, 'all', `Stock check ${checkId} reviewed and resolved`),
    }))
    notify(`Stock check ${checkId} marked resolved`)
  }

  const handleAskForUpdate = (orderId, itemName) => {
    setState((prev) => ({
      ...prev,
      auditLog: appendAudit(prev, branchFilter, `Update requested from Cost Control Office on ${orderId} (${itemName})`),
    }))
    notify(`Update request sent to Cost Control Office for ${itemName}`)
  }

  const handleApproveFoodBatch = (prId, lineIds) => {
    setState((prev) => {
      const targetPr = prev.prs.find((p) => p.id === prId)
      const branchId = targetPr?.branchId || branchFilter
      const requesterTargets = Array.from(
        new Set([targetPr?.requesterRole, 'manager', 'chef', 'bartender', 'butchery', 'staff'].filter(Boolean))
      )
      return {
        ...prev,
        prs: prev.prs.map((pr) =>
          pr.id !== prId
            ? pr
            : {
                ...pr,
                lines: pr.lines.map((l) =>
                  lineIds.includes(l.lineId)
                    ? { ...l, needApproved: true, stage: 'Need approved', owner: 'Cost Control Office' }
                    : l
                ),
              }
        ),
        auditLog: appendAudit(prev, branchId, `${prId}: Approved ${lineIds.length} food line(s) & routed to Receiving/Purchasing`),
        notifications: appendNotifications(prev, [
          {
            branchId,
            targetRoles: requesterTargets,
            titleEn: `Order Approved · ${prId}`,
            titleAr: `تمت الموافقة على الطلب · ${prId}`,
            bodyEn: `${role.actorName} approved ${lineIds.length} item(s)`,
            bodyAr: `${role.actorName} وافق على ${lineIds.length} صنف`,
            tab: 'my_requests',
          },
        ]),
      }
    })
    notify(`Approved ${lineIds.length} food item(s)`)
  }

  const handleReturnPRForClarification = (prId, note) => {
    setState((prev) => ({
      ...prev,
      prs: prev.prs.map((pr) =>
        pr.id !== prId
          ? pr
          : {
              ...pr,
              lines: pr.lines.map((l) =>
                !l.needApproved ? { ...l, stage: 'Returned for clarification', owner: pr.requester } : l
              ),
            }
      ),
      auditLog: appendAudit(prev, branchFilter, `${prId} returned for clarification: ${note}`),
    }))
    notify(`${prId} returned for clarification`)
  }

  const handleAddOrderNote = (orderId, noteText) => {
    setState((prev) => ({
      ...prev,
      pos: prev.pos.map((p) =>
        p.id === orderId
          ? { ...p, extraNotes: [...(p.extraNotes || []), { time: nowStr(), text: noteText }] }
          : p
      ),
      auditLog: appendAudit(prev, branchFilter, `Note/photo added on ${orderId}: ${noteText}`),
    }))
    notify(`Note added to ${orderId}`)
  }

  // =====================================================
  // AUTH / ROLE ENTRY SCREEN (when no active session)
  // =====================================================
  if (!authSession) {
    const selectedPendingRole = ROLES.find((r) => r.id === pendingRoleId)
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--bg)',
          paddingTop: 'max(16px, env(safe-area-inset-top))',
          paddingRight: '14px',
          paddingBottom: 'max(20px, env(safe-area-inset-bottom))',
          paddingLeft: '14px',
        }}
      >
        <div className="auth-screen">
          <div
            style={{
              background: 'var(--sidebar-bg)',
              color: '#fff',
              padding: '22px 24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.01em' }}>
                L&amp;C Purchasing
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {installPrompt && (
                <button
                  type="button"
                  className="btn"
                  style={{ background: '#ffffff', color: 'var(--sidebar-bg)', fontWeight: 700, minHeight: 34, fontSize: 12.5 }}
                  onClick={handleInstallPwa}
                >
                  📲 {lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}
                </button>
              )}
              <div className="lang-toggle" style={{ background: 'rgba(255,255,255,0.12)' }}>
              <button
                className={lang === 'en' ? 'active' : ''}
                style={lang !== 'en' ? { color: '#fff' } : {}}
                onClick={() => setLang('en')}
              >
                EN
              </button>
              <button
                className={lang === 'ar' ? 'active' : ''}
                style={lang !== 'ar' ? { color: '#fff' } : {}}
                onClick={() => setLang('ar')}
              >
                مصري
              </button>
            </div>
            </div>
          </div>

          <div className="auth-body">
            {!selectedPendingRole ? (
              <div key="step-role" className="auth-step-panel">
                <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 6 }}>
                  {lang === 'ar' ? 'اختر دورك' : 'Select your role'}
                </h2>

                <div className="auth-grid">
                  {ROLES.map((r) => {
                    const meta = ROLE_ICON_META[r.id] || ROLE_ICON_META.manager
                    const RoleIcon = meta.Icon
                    return (
                      <button
                        key={r.id}
                        type="button"
                        className={`auth-role-card ${r.id === 'owner' ? 'owner-card' : ''}`}
                        onClick={() => handleSelectEntryRole(r)}
                      >
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 10 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <span
                                style={{
                                  width: 42,
                                  height: 42,
                                  borderRadius: 12,
                                  background: meta.bg,
                                  color: meta.color,
                                  border: `1px solid ${meta.border}`,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                <RoleIcon size={21} strokeWidth={2.2} />
                              </span>
                              <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-main)' }}>
                                {lang === 'ar' ? r.labelAr : r.labelEn}
                              </span>
                            </div>
                            <Lock size={15} color={r.id === 'owner' ? '#16a34a' : 'var(--text-muted)'} />
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                            {lang === 'ar' ? r.scopeNoteAr : r.scopeNoteEn}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div key={pinVerified ? 'step-branch' : 'step-pin'} className="auth-step-panel">
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ minHeight: 34, fontSize: 12.5, marginBottom: 14 }}
                  onClick={() => {
                    if (pinVerified && selectedPendingRole.pin) {
                      setPinVerified(false)
                      setPinInput('')
                      setPinError('')
                      return
                    }
                    setPendingRoleId(null)
                    setPinVerified(false)
                    setPinInput('')
                    setPinError('')
                  }}
                >
                  <ArrowLeft size={14} />{' '}
                  {pinVerified && selectedPendingRole.pin
                    ? lang === 'ar'
                      ? 'رجوع لإدخال الرقم السري'
                      : 'Back to PIN entry'
                    : lang === 'ar'
                    ? 'رجوع لاختيار الدور'
                    : 'Back to role list'}
                </button>

                {!pinVerified && selectedPendingRole.pin ? (
                  /* SCREEN 2: CENTERED DEDICATED PASSWORD / PIN SCREEN */
                  <form onSubmit={handleVerifyPinOnly} className="auth-pin-box">
                    {(() => {
                      const meta = ROLE_ICON_META[selectedPendingRole.id] || ROLE_ICON_META.manager
                      const RoleIcon = meta.Icon
                      return (
                        <div
                          className="auth-pin-icon"
                          style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.border}` }}
                        >
                          <RoleIcon size={24} strokeWidth={2.2} />
                        </div>
                      )
                    })()}
                    <div className="auth-pin-badge">
                      {lang === 'ar' ? 'الخطوة ٢ من ٣ · التحقق الأمني' : 'Step 2 of 3 · Security Verification'}
                    </div>
                    <h2 style={{ fontSize: 21, fontWeight: 800, marginBottom: 6, color: 'var(--text-main)' }}>
                      {lang === 'ar' ? selectedPendingRole.labelAr : selectedPendingRole.labelEn}
                    </h2>
                    <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginBottom: 20 }}>
                      {lang === 'ar'
                        ? 'أدخل الرمز السري المكون من ٤ أرقام'
                        : 'Enter your 4-digit PIN'}
                    </p>
                    <div className="auth-pin-controls">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        className="input auth-pin-input"
                        placeholder=""
                        value={pinInput}
                        onChange={(e) => {
                          setPinInput(e.target.value)
                          setPinError('')
                        }}
                        autoFocus
                      />
                      <button type="submit" className="btn btn-primary auth-pin-submit">
                        {lang === 'ar' ? 'تحقق ومتابعة ←' : 'Verify & Choose Restaurant →'}
                      </button>
                    </div>
                    {pinError && (
                      <div style={{ marginTop: 12, color: 'var(--red-text)', fontSize: 13, fontWeight: 600 }}>
                        {pinError}
                      </div>
                    )}
                  </form>
                ) : (
                  /* SCREEN 3: DEDICATED ACCESSIBLE RESTAURANTS SCREEN AFTER PIN */
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--green-text)', textTransform: 'uppercase', marginBottom: 4 }}>
                      {selectedPendingRole.pin
                        ? lang === 'ar'
                          ? 'الخطوة ٣ من ٣ · تم التحقق'
                          : 'Step 3 of 3 · Access Verified'
                        : lang === 'ar'
                        ? 'الخطوة ٢ من ٢ · صلاحية المالكة'
                        : 'Step 2 of 2 · Owner / Admin Access'}
                    </div>
                    <h2 style={{ fontSize: 19, fontWeight: 800 }}>
                      {lang === 'ar'
                        ? `اختر المطعم للعمل عليه (${selectedPendingRole.labelAr})`
                        : `Choose Restaurant · ${selectedPendingRole.labelEn}`}
                    </h2>
                    <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {lang === 'ar'
                        ? 'هذه هي المطاعم المتاحة لصلاحيتك — اختر المطعم الذي تريد تنفيذ العمليات فيه الآن:'
                        : 'Select which restaurant you want to work in now from the locations linked to your access:'}
                    </p>

                    <div className="branch-pick-grid">
                      {BRANCHES.filter((b) => !verifiedBranchIds || verifiedBranchIds.includes(b.id)).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => completeLogin(selectedPendingRole, b.id)}
                          className="inv-branch-card"
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <strong style={{ fontSize: 15, color: 'var(--text-main)' }}>
                              🏪 {lang === 'ar' ? b.nameAr : b.name} {b.pilot ? '★' : ''}
                            </strong>
                            <span style={{ fontWeight: 800, color: 'var(--primary)' }}>
                              {lang === 'ar' ? 'دخول ←' : 'Open →'}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{b.entity} · {b.city}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // =====================================================
  // MAIN LOGGED-IN V2 WORKSPACE
  // =====================================================
  const openClaimsCount = state.discrepancies.filter(
    (d) => (branchFilter === 'all' || d.branchId === branchFilter) && d.status !== 'Closed'
  ).length

  const pendingRequestsCount = state.prs.reduce(
    (sum, pr) =>
      sum +
      (pr.lines || []).filter(
        (l) => !l.needApproved && !l.rejected && l.stage !== 'Rejected' && l.stage !== 'PO Sent (WhatsApp)'
      ).length,
    0
  )

  const allNavItems = [
    { id: 'overview', label: t.overview, icon: Home },
    { id: 'new_request', label: t.newRequest, icon: PlusSquare },
    {
      id: 'inventory',
      label:
        role.id === 'chef' || role.id === 'bartender' || role.id === 'butchery' || Boolean(role.allowedCategories?.length)
          ? lang === 'ar'
            ? 'المخزون'
            : 'Stock'
          : lang === 'ar'
          ? 'المخزون'
          : 'Inventory',
      icon: Package,
    },
    {
      id: 'breakage',
      label: lang === 'ar' ? 'التوالف والكسر' : 'Breakage',
      icon: AlertTriangle,
    },
    {
      id: 'my_requests',
      label:
        role.id === 'receiving' || role.id === 'cost_control'
          ? lang === 'ar'
            ? 'الطلبات الواردة'
            : 'Requests'
          : role.id === 'owner'
          ? lang === 'ar'
            ? 'الطلبات والأوامر'
            : 'Requests & Orders'
          : t.myRequests,
      icon: FileText,
      badge: (role.id === 'receiving' || role.id === 'cost_control') && pendingRequestsCount > 0 ? pendingRequestsCount : 0,
    },
    { id: 'purchasing', label: t.purchasing, icon: ShoppingCart },
    {
      id: 'claims',
      label: lang === 'ar' ? 'الطلبات المتضررة' : 'Issues & Claims',
      icon: AlertTriangle,
      badge: openClaimsCount > 0 ? openClaimsCount : 0,
    },
    { id: 'price_review', label: t.priceReview, icon: Tag },
    { id: 'price_compare', label: lang === 'ar' ? 'مقارنة الأسعار' : 'Price Compare', icon: Scale },
    { id: 'transfers', label: t.transfers, icon: ArrowRightLeft },
    {
      id: 'deliveries',
      label:
        role.id === 'receiving' || role.id === 'cost_control'
          ? lang === 'ar'
            ? 'الاستلام والمخالفات'
            : 'Receive Deliveries'
          : role.id === 'chef' || role.id === 'bartender' || role.id === 'manager' || role.id === 'butchery'
          ? lang === 'ar'
            ? 'الاستلام'
            : 'Receiving'
          : t.deliveries,
      icon: Truck,
    },
    { id: 'stock_checks', label: t.stockChecks, icon: ClipboardList },
    { id: 'accounting', label: t.accounting, icon: Calculator },
    { id: 'integrations', label: t.integrations, icon: Database },
    { id: 'history', label: t.history, icon: History },
  ]
  const navItems = allNavItems.filter((item) => role.navTabs.includes(item.id))
  const bottomNavOrder =
    role.id === 'owner'
      ? ['overview', 'inventory', 'my_requests', 'purchasing', 'history']
      : role.id === 'cost_control'
      ? ['overview', 'my_requests', 'inventory', 'purchasing', 'transfers']
      : role.id === 'receiving'
      ? ['my_requests', 'claims', 'transfers', 'deliveries', 'inventory']
      : ['new_request', 'inventory', 'my_requests', 'transfers', 'deliveries']
  const bottomNavItems = bottomNavOrder
    .map((id) => navItems.find((item) => item.id === id))
    .filter(Boolean)

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>{t.brand}</span>
            <span style={{ background: 'var(--accent-soft)', color: '#b5381e', fontSize: 12, padding: '2px 8px', borderRadius: 999 }}>
              V2.3
            </span>
          </div>
          <span style={{ fontSize: 11.5, fontWeight: 500, color: 'rgba(255,255,255,0.72)' }}>{t.brandSub}</span>
        </div>
        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => handleNavigate(item.id)}
              >
                <Icon size={18} />
                <span style={{ flex: 1 }}>{item.label}</span>
                {item.badge > 0 && (
                  <span style={{ background: '#dc2626', color: '#fff', fontSize: 11, fontWeight: 800, padding: '1px 7px', borderRadius: 999 }}>
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
        <div className="sidebar-footer">
          <div style={{ fontWeight: 700, color: '#ffffff', marginBottom: 3 }}>
            {lang === 'ar' ? role.labelAr : role.labelEn}
          </div>
          <div style={{ opacity: 0.85 }}>{lang === 'ar' ? role.scopeNoteAr : role.scopeNoteEn}</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setSidebarOpen((v) => !v)}>
              <Menu size={20} />
            </button>
            {(() => {
              const allowedBranchList = authSession?.allowedBranches
                ? BRANCHES.filter((b) => authSession.allowedBranches.includes(b.id))
                : BRANCHES
              if (isOwnerSession || allowedBranchList.length > 1) {
                return (
                  <div className="select-pill" title="Switch accessible restaurant">
                    <Store size={15} color="var(--primary)" />
                    <span className="hide-mobile">{t.restaurant}:</span>
                    <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
                      {allowedBranchList.map((b) => (
                        <option key={b.id} value={b.id}>
                          {lang === 'ar' ? b.nameAr : b.name} {b.pilot ? '★' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              }
              const b = BRANCHES.find((x) => x.id === branchFilter) || allowedBranchList[0] || BRANCHES[0]
              return (
                <div className="select-pill" style={{ background: '#f5f7f5' }} title="Locked to signed-in restaurant">
                  <Lock size={13} color="var(--text-muted)" />
                  <span className="hide-mobile">{t.restaurant}:</span>
                  <strong>{lang === 'ar' ? b.nameAr : b.name}</strong>
                </div>
              )
            })()}

            {isOwnerSession ? (
              <div className="role-pill" title="Owner can inspect any role view">
                <UserCircle size={14} style={{ flexShrink: 0 }} />
                <select value={role.id} onChange={(e) => handleOwnerSwitchRole(e.target.value)}>
                  {ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {lang === 'ar' ? r.labelAr : r.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="role-pill">
                <UserCircle size={14} style={{ flexShrink: 0 }} />
                <span>{lang === 'ar' ? role.labelAr : (authSession?.actorName || role.labelEn)}</span>
              </div>
            )}
          </div>

          <div className="topbar-right">
            {canReceiveNotifications && (
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ minHeight: 38, padding: '0 10px', position: 'relative' }}
                onClick={() => setNotifOpen((o) => !o)}
                title={lang === 'ar' ? 'الإشعارات' : 'Notifications'}
              >
                <Bell size={16} />
                {unreadNotifications.length > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -5,
                      right: -5,
                      background: '#dc2626',
                      color: '#fff',
                      fontSize: 10.5,
                      fontWeight: 800,
                      borderRadius: 999,
                      minWidth: 18,
                      height: 18,
                      padding: '0 5px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {unreadNotifications.length > 99 ? '99+' : unreadNotifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div
                  style={{
                    position: 'fixed',
                    top: 62,
                    right: 14,
                    width: 'min(360px, calc(100vw - 28px))',
                    maxHeight: '70vh',
                    overflowY: 'auto',
                    background: '#fff',
                    border: '1px solid var(--border)',
                    borderRadius: 14,
                    boxShadow: '0 14px 36px rgba(0,0,0,0.16)',
                    zIndex: 999,
                    padding: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
                    <strong style={{ fontSize: 14 }}>
                      🔔 {lang === 'ar' ? 'الإشعارات' : 'Notifications'} ({unreadNotifications.length})
                    </strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {unreadNotifications.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ minHeight: 26, fontSize: 11, padding: '2px 8px' }}
                          onClick={markAllNotificationsRead}
                        >
                          {lang === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all read'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ minHeight: 26, fontSize: 11, padding: '2px 8px' }}
                        onClick={() => setNotifOpen(false)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  {notifPerm === 'default' && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ width: '100%', justifyContent: 'center', minHeight: 32, fontSize: 12, marginBottom: 8 }}
                      onClick={requestBrowserNotifications}
                    >
                      📲 {lang === 'ar' ? 'تفعيل إشعارات الهاتف / المتصفح' : 'Enable Phone / Browser Alerts'}
                    </button>
                  )}
                  {myNotifications.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: 18, color: 'var(--text-muted)', fontSize: 13 }}>
                      {lang === 'ar' ? 'لا توجد إشعارات بعد.' : 'No notifications yet.'}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {myNotifications.slice(0, 25).map((ntf) => {
                        const isUnread = !(ntf.readBy || []).includes(notifReadKey)
                        return (
                          <button
                            key={ntf.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(ntf.id)
                              setNotifOpen(false)
                              if (ntf.tab) handleNavigate(ntf.tab)
                            }}
                            style={{
                              textAlign: 'start',
                              padding: '8px 10px',
                              borderRadius: 10,
                              border: `1px solid ${isUnread ? '#86efac' : 'var(--border)'}`,
                              background: isUnread ? '#f0fdf4' : '#fafafa',
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                              <span>{lang === 'ar' ? ntf.titleAr || ntf.titleEn : ntf.titleEn}</span>
                              {isUnread && <span style={{ color: '#15803d', fontSize: 10 }}>●</span>}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                              {lang === 'ar' ? ntf.bodyAr || ntf.bodyEn : ntf.bodyEn}
                            </div>
                            <div style={{ fontSize: 10.5, color: 'var(--text-light)', marginTop: 3 }}>
                              {ntf.createdAt}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
            )}
            <div className="lang-toggle">
              <button className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>EN</button>
              <button className={lang === 'ar' ? 'active' : ''} onClick={() => setLang('ar')}>مصري</button>
            </div>

            <button className="btn btn-outline topbar-switch-btn" style={{ minHeight: 38 }} onClick={handleLockSession} title="Exit role">
              <LogOut size={14} /> {lang === 'ar' ? 'خروج' : 'Exit'}
            </button>
            {installPrompt && (
              <button
                type="button"
                className="btn btn-primary"
                style={{ minHeight: 38, fontSize: 12.5 }}
                onClick={handleInstallPwa}
              >
                📲 {lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}
              </button>
            )}
          </div>
        </header>

        <main className="page-body">
          {navHistory.length > 0 && !role.navTabs.includes(activeTab) && (
            <div style={{ marginBottom: 14 }}>
              <button className="btn btn-outline" style={{ minHeight: 36, fontSize: 13 }} onClick={handleBack}>
                ← {lang === 'ar' ? 'رجوع للشاشة اللي فاتت' : 'Back to previous screen'}
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              t={t}
              onNavigate={handleNavigate}
              onApproveOwnerLine={handleApproveOwnerLine}
              onRejectNeed={handleRejectNeed}
              onResolveIssue={handleResolveDiscrepancy}
            />
          )}

          {(activeTab === 'inventory' || activeTab === 'non_food') && (
            <InventoryView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              onBranchChange={setBranchFilter}
              onLogBreakage={handleLogBreakage}
              onUpdateInitialStock={handleUpdateInitialStock}
              onRenameItem={handleRenameItem}
              onAddCustomItem={handleAddCustomItem}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'breakage' && (
            <BreakageView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              onBranchChange={setBranchFilter}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'new_request' && (
            <NewRequestView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              t={t}
              prefillOrderQty={prefillOrderQty}
              onClearPrefill={() => setPrefillOrderQty(null)}
              onSaveStockCheck={handleSaveStockCheck}
              onSubmitPR={handleSubmitPR}
              onNavigate={handleNavigate}
              onRenameItem={handleRenameItem}
              onAddCustomItem={handleAddCustomItem}
            />
          )}

          {activeTab === 'my_requests' && (
            <MyRequestsView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              onApproveNeed={handleApproveNeed}
              onRejectNeed={handleRejectNeed}
              onEscalateToOwner={handleCostControlEscalateToOwner}
              onApproveFoodBatch={handleApproveFoodBatch}
              onReturnPRForClarification={handleReturnPRForClarification}
              onRequestReport={handleRequestReport}
              onAskForUpdate={handleAskForUpdate}
              onAddOrderNote={handleAddOrderNote}
              onOrderAgain={(line, targetBranchId) => {
                if (targetBranchId && targetBranchId !== branchFilter && (!authSession?.allowedBranches || authSession.allowedBranches.includes(targetBranchId))) {
                  setBranchFilter(targetBranchId)
                }
                setPrefillOrderQty({
                  itemId: line.itemId,
                  name: line.itemName,
                  category: line.category,
                  unit: line.unit,
                  qty: line.qty,
                  emoji: line.emoji,
                  spec: line.spec,
                })
                handleNavigate('new_request')
              }}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'purchasing' && (
            <PurchasingView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              t={t}
              onSendQuoteToCostControl={handleSendQuoteToCostControl}
              onCreatePO={handleCreatePO}
              onApproveAndCreatePO={handleApproveAndCreatePO}
              onSendBatchToSupplier={handleSendBatchToSupplier}
              onUpdatePOStatus={handleUpdatePOStatus}
              onUpdatePOSupplier={handleUpdatePOSupplier}
              onResendClaimToSupplier={handleResendClaimToSupplier}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'claims' && (
            <ClaimsView
              state={state}
              branchFilter={role.id === 'receiving' || role.id === 'cost_control' ? 'all' : branchFilter}
              lang={lang}
              onResendClaimToSupplier={handleResendClaimToSupplier}
              onResolveDiscrepancy={handleResolveDiscrepancy}
            />
          )}

          {activeTab === 'price_review' && (
            <PriceReviewView
              state={state}
              branchFilter={branchFilter}
              focusedLineId={focusedLineId}
              role={role}
              lang={lang}
              t={t}
              onApprovePrice={handleApprovePrice}
              onReturnPrice={handleReturnPrice}
              onRejectPrice={handleRejectPrice}
            />
          )}

          {activeTab === 'price_compare' && (
            <PriceCompareView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              onUpdateNearbyPrice={handleUpdateNearbyPrice}
            />
          )}

          {activeTab === 'deliveries' && (
            <ReceivingView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              t={t}
              onConfirmReceipt={handleConfirmReceipt}
              onResolveDiscrepancy={handleResolveDiscrepancy}
              onResendClaimToSupplier={handleResendClaimToSupplier}
              onSaveReceivingReport={handleSaveReceivingReport}
            />
          )}

          {activeTab === 'transfers' && (
            <TransfersView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              onCreateTransfer={handleCreateTransfer}
              onAcceptTransfer={handleAcceptTransfer}
            />
          )}

          {activeTab === 'accounting' && (
            <AccountingView state={state} role={role} lang={lang} onMarkPosted={handleMarkPosted} />
          )}

          {activeTab === 'integrations' && (
            <IntegrationsView state={state} role={role} />
          )}

          {activeTab === 'history' && (
            <HistoryView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              onApproveOwnerLine={handleApproveOwnerLine}
              onRejectNeed={handleRejectNeed}
            />
          )}

          {activeTab === 'stock_checks' && (
            <StockChecksView
              state={state}
              branchFilter={branchFilter}
              role={role}
              lang={lang}
              onResolveCheck={handleResolveCheck}
              onSaveStockCheck={handleSaveStockCheck}
              onApplySuggestedOrder={(itemId, qty) => {
                setPrefillOrderQty({ itemId, qty })
                handleNavigate('new_request')
              }}
              onNavigate={handleNavigate}
            />
          )}
        </main>

        <footer className="bottom-meta">
          <span>V2.3 · L&C RESTAURANT GROUP · FOOD, PACKAGING & INVENTORY</span>
          <span className="pill pill-green">
            <ClipboardList size={13} /> Poster snapshot · {state.posterSnapshot?.fetched_at_utc} (4 accounts)
          </span>
        </footer>
      </div>

      {/* Mobile Monobank-style Bottom Nav */}
      <nav className="mobile-bottom-nav">
        {bottomNavItems.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              className={`mobile-bottom-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => handleNavigate(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {showScrollTop && activeTab !== 'new_request' && (
        <button
          type="button"
          className="scroll-top-fab"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={lang === 'ar' ? 'العودة للأعلى' : 'Back to top'}
        >
          <ArrowUp size={16} />
          <span>{lang === 'ar' ? 'العودة للأعلى' : 'Back to top'}</span>
        </button>
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 22,
            insetInlineEnd: 22,
            background: '#0e3a2a',
            color: '#fff',
            padding: '11px 16px',
            borderRadius: 10,
            boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            zIndex: 100,
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}
