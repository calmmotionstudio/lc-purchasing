import express from 'express'
import cors from 'cors'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const PORT = Number(process.env.PORT || 3020)
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data')
const STATE_FILE = path.join(DATA_DIR, 'state.json')
const POSTER_SNAPSHOT_FILE = path.join(DATA_DIR, 'poster_snapshot.json')
const DIST_DIR = process.env.DIST_DIR || path.resolve(__dirname, '../dist')

fs.mkdirSync(DATA_DIR, { recursive: true })

function readDiskState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf8')
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        return {
          version: Number(parsed.version || 1),
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          state: parsed.state && typeof parsed.state === 'object' ? parsed.state : null,
        }
      }
    }
  } catch (err) {
    console.error('Failed to read state file:', err)
  }
  return {
    version: 0,
    updatedAt: null,
    state: null,
  }
}

let store = readDiskState()

function writeDiskState(nextStore) {
  const tmpFile = `${STATE_FILE}.tmp`
  fs.writeFileSync(tmpFile, JSON.stringify(nextStore), 'utf8')
  fs.renameSync(tmpFile, STATE_FILE)
}

const app = express()

app.use(
  cors({
    origin: [
      'https://lcpurchasing.duckdns.org',
      'https://calmmotionstudio.github.io',
      'https://centralwarehouse.duckdns.org',
      /^http:\/\/localhost(:\d+)?$/,
      /^http:\/\/127\.0\.0\.1(:\d+)?$/,
    ],
    methods: ['GET', 'PUT', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  }),
)

app.use(express.json({ limit: '15mb' }))

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    version: store.version,
    updatedAt: store.updatedAt,
    hasState: Boolean(store.state),
    hasPosterSnapshot: fs.existsSync(POSTER_SNAPSHOT_FILE),
  })
})

app.get('/api/poster-snapshot', (_req, res) => {
  try {
    if (!fs.existsSync(POSTER_SNAPSHOT_FILE)) {
      return res.status(404).json({ ok: false, error: 'Snapshot not found' })
    }
    res.setHeader('Cache-Control', 'no-store')
    res.sendFile(POSTER_SNAPSHOT_FILE)
  } catch (err) {
    console.error('Failed to read poster_snapshot.json:', err)
    res.status(500).json({ ok: false, error: 'Failed to read snapshot' })
  }
})

app.get('/api/state', (_req, res) => {
  res.json({
    ok: true,
    version: store.version,
    updatedAt: store.updatedAt,
    state: store.state,
  })
})

const STAGE_RANK = {
  'Need review': 1,
  'Returned for clarification': 1,
  'Need approved': 2,
  'Price review': 3,
  'Price approved': 4,
  'PO Created': 5,
  'PO Sent (WhatsApp)': 6,
}

const PO_STATUS_RANK = {
  'Not sent': 1,
  Sent: 2,
  'Part received': 3,
  'On hold (Tech)': 3,
  'Claim Sent to Mohamed Noman': 4,
  Received: 5,
}

function mergeArrayById(prevArr = [], nextArr = [], mergeSame) {
  const prevList = Array.isArray(prevArr) ? prevArr : []
  const nextList = Array.isArray(nextArr) ? nextArr : []
  const prevMap = new Map()
  for (const item of prevList) {
    if (item && item.id) prevMap.set(item.id, item)
  }
  const merged = []
  const seen = new Set()
  for (const item of nextList) {
    if (!item || !item.id) continue
    seen.add(item.id)
    const oldItem = prevMap.get(item.id)
    merged.push(oldItem && mergeSame ? mergeSame(oldItem, item) : item)
  }
  for (const item of prevList) {
    if (item && item.id && !seen.has(item.id)) {
      merged.push(item)
    }
  }
  return merged
}

function mergePR(oldPr, newPr) {
  const oldLines = Array.isArray(oldPr.lines) ? oldPr.lines : []
  const newLines = Array.isArray(newPr.lines) ? newPr.lines : []
  const oldMap = new Map(oldLines.map((l) => [l.lineId, l]))
  const mergedLines = []
  const seen = new Set()
  for (const nl of newLines) {
    seen.add(nl.lineId)
    const ol = oldMap.get(nl.lineId)
    if (!ol) {
      mergedLines.push(nl)
      continue
    }
    const oRank = STAGE_RANK[ol.stage] || 0
    const nRank = STAGE_RANK[nl.stage] || 0
    const oRev = Number(ol.revision || 1)
    const nRev = Number(nl.revision || 1)
    if (oRank > nRank || (oRank === nRank && oRev > nRev)) {
      mergedLines.push(ol)
    } else {
      mergedLines.push(nl)
    }
  }
  for (const ol of oldLines) {
    if (!seen.has(ol.lineId)) mergedLines.push(ol)
  }
  return { ...oldPr, ...newPr, lines: mergedLines }
}

function mergePO(oldPo, newPo) {
  const oRank = PO_STATUS_RANK[oldPo.status] || 0
  const nRank = PO_STATUS_RANK[newPo.status] || 0
  const oRecv = Number(oldPo.receivedQty || 0)
  const nRecv = Number(newPo.receivedQty || 0)
  const oRev = Number(oldPo.revision || 1)
  const nRev = Number(newPo.revision || 1)
  if (oRank > nRank || (oRank === nRank && (oRecv > nRecv || oRev > nRev))) {
    return oldPo
  }
  return newPo
}

function mergeAuditLog(prevLog = [], nextLog = []) {
  const seen = new Set()
  const out = []
  for (const entry of [...(Array.isArray(nextLog) ? nextLog : []), ...(Array.isArray(prevLog) ? prevLog : [])]) {
    if (!entry) continue
    const key = entry.id || `${entry.time || ''}|${entry.branchId || ''}|${entry.action || ''}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(entry)
    if (out.length >= 400) break
  }
  return out
}

function mergeInventoryRecords(prevRecs = {}, nextRecs = {}) {
  const branches = new Set([...Object.keys(prevRecs || {}), ...Object.keys(nextRecs || {})])
  const out = {}
  for (const b of branches) {
    out[b] = { ...(prevRecs?.[b] || {}), ...(nextRecs?.[b] || {}) }
  }
  return out
}

function mergeConcurrentState(prev, incoming) {
  if (!prev || typeof prev !== 'object') return incoming
  return {
    ...prev,
    ...incoming,
    prs: mergeArrayById(prev.prs, incoming.prs, mergePR),
    pos: mergeArrayById(prev.pos, incoming.pos, mergePO),
    discrepancies: mergeArrayById(prev.discrepancies, incoming.discrepancies, (a, b) =>
      a.status === 'Closed' && b.status !== 'Closed' ? a : b
    ),
    stockChecks: mergeArrayById(prev.stockChecks, incoming.stockChecks),
    transfers: mergeArrayById(prev.transfers, incoming.transfers),
    nonFoodRegister: mergeArrayById(prev.nonFoodRegister, incoming.nonFoodRegister),
    breakageLog: mergeArrayById(prev.breakageLog, incoming.breakageLog),
    customItems: mergeArrayById(prev.customItems, incoming.customItems),
    receivingReports: mergeArrayById(prev.receivingReports, incoming.receivingReports),
    dailyRequests: mergeArrayById(prev.dailyRequests, incoming.dailyRequests),
    periodicRequests: mergeArrayById(prev.periodicRequests, incoming.periodicRequests),
    notifications: mergeArrayById(prev.notifications, incoming.notifications, (a, b) => ({
      ...a,
      ...b,
      readBy: Array.from(new Set([...(Array.isArray(a.readBy) ? a.readBy : []), ...(Array.isArray(b.readBy) ? b.readBy : [])])),
    })).slice(0, 150),
    auditLog: mergeAuditLog(prev.auditLog, incoming.auditLog),
    itemOverrides: { ...(prev.itemOverrides || {}), ...(incoming.itemOverrides || {}) },
    nearbyPrices: { ...(prev.nearbyPrices || {}), ...(incoming.nearbyPrices || {}) },
    inventoryRecords: mergeInventoryRecords(prev.inventoryRecords, incoming.inventoryRecords),
  }
}

app.put('/api/state', (req, res) => {
  const incoming = req.body?.state
  if (!incoming || typeof incoming !== 'object') {
    return res.status(400).json({ ok: false, error: 'Missing state object' })
  }

  // Never store posterSnapshot on server to keep payload light
  const { posterSnapshot: _ignored, ...cleanState } = incoming
  const baseVersion = Number(req.body?.baseVersion)
  const needsMerge = Boolean(store.state) && (!Number.isFinite(baseVersion) || baseVersion < store.version)
  const finalState = needsMerge ? mergeConcurrentState(store.state, cleanState) : cleanState

  const nextStore = {
    version: store.version + 1,
    updatedAt: new Date().toISOString(),
    state: finalState,
  }

  try {
    writeDiskState(nextStore)
    store = nextStore
    res.json({
      ok: true,
      version: store.version,
      updatedAt: store.updatedAt,
      state: store.state,
    })
  } catch (err) {
    console.error('Failed to persist state:', err)
    res.status(500).json({ ok: false, error: 'Failed to persist state' })
  }
})

app.post('/api/reset', (req, res) => {
  const freshState = req.body?.state
  if (!freshState || typeof freshState !== 'object') {
    return res.status(400).json({ ok: false, error: 'Missing reset state object' })
  }

  const { posterSnapshot: _ignored, ...cleanState } = freshState
  const prev = store.state || {}

  // Double-protect manager-entered names, custom items, and price benchmarks on server
  const mergedReset = {
    ...cleanState,
    itemOverrides: { ...(prev.itemOverrides || {}), ...(cleanState.itemOverrides || {}) },
    customItems:
      Array.isArray(cleanState.customItems) && cleanState.customItems.length > 0
        ? cleanState.customItems
        : prev.customItems || [],
    nearbyPrices: { ...(prev.nearbyPrices || {}), ...(cleanState.nearbyPrices || {}) },
  }

  const nextStore = {
    version: store.version + 1,
    updatedAt: new Date().toISOString(),
    state: mergedReset,
  }

  try {
    writeDiskState(nextStore)
    store = nextStore
    res.json({
      ok: true,
      version: store.version,
      updatedAt: store.updatedAt,
      state: store.state,
    })
  } catch (err) {
    console.error('Failed to reset state:', err)
    res.status(500).json({ ok: false, error: 'Failed to reset state' })
  }
})

app.post('/api/ocr-list', async (req, res) => {
  try {
    const { imageDataUrl } = req.body || {}
    if (!imageDataUrl || typeof imageDataUrl !== 'string') {
      return res.status(400).json({ ok: false, error: 'Missing imageDataUrl' })
    }
    const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/)
    if (!match) {
      return res.status(400).json({ ok: false, error: 'Invalid image data URL' })
    }
    const mediaType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1]
    const base64Data = match[2]

    const prompt = [
      'Read this handwritten or printed restaurant order / stock list photo carefully.',
      'Extract EVERY item and its quantity.',
      'Output ONLY one item per line in the format: "<quantity> <item name>" (keep unit if written, e.g. "5 kg tomato", "2 كرتونة مياه", "3 milk").',
      'Convert Arabic-Indic numerals (٠١٢٣٤٥٦٧٨٩) to standard digits (0-9).',
      'Keep item names in the original language (Arabic or English). Do NOT add bullet points, numbering, explanations, or markdown.',
    ].join(' ')

    const anthropicKey = (process.env.ANTHROPIC_API_KEY || '').trim()
    const openaiKey = (process.env.OPENAI_API_KEY || '').trim()

    if (anthropicKey) {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 25000)
      try {
        const apiRes = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          signal: ctrl.signal,
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': anthropicKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: 'claude-haiku-4-5-20251001',
            max_tokens: 1024,
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64Data } },
                  { type: 'text', text: prompt },
                ],
              },
            ],
          }),
        })
        const data = await apiRes.json()
        if (apiRes.ok) {
          const text = (data?.content || []).map((c) => c?.text || '').join('\n').trim()
          if (text) return res.json({ ok: true, text })
        }
        if (!openaiKey) {
          return res.status(502).json({ ok: false, error: data?.error?.message || 'Anthropic OCR failed' })
        }
      } finally {
        clearTimeout(timer)
      }
    }

    if (openaiKey) {
      const apiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          max_tokens: 1024,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: prompt },
                { type: 'image_url', image_url: { url: imageDataUrl } },
              ],
            },
          ],
        }),
      })
      const data = await apiRes.json()
      if (!apiRes.ok) {
        return res.status(502).json({ ok: false, error: data?.error?.message || 'OpenAI OCR failed' })
      }
      const text = String(data?.choices?.[0]?.message?.content || '').trim()
      return res.json({ ok: true, text })
    }

    return res.status(500).json({ ok: false, error: 'No Vision API key configured on server' })
  } catch (err) {
    console.error('OCR failed:', err)
    res.status(500).json({ ok: false, error: 'OCR processing failed' })
  }
})

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR))
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'))
  })
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`L&C Purchasing server listening on http://127.0.0.1:${PORT}`)
})
