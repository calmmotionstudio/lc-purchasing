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

app.put('/api/state', (req, res) => {
  const incoming = req.body?.state
  if (!incoming || typeof incoming !== 'object') {
    return res.status(400).json({ ok: false, error: 'Missing state object' })
  }

  // Never store posterSnapshot on server to keep payload light
  const { posterSnapshot: _ignored, ...cleanState } = incoming

  const nextStore = {
    version: store.version + 1,
    updatedAt: new Date().toISOString(),
    state: cleanState,
  }

  try {
    writeDiskState(nextStore)
    store = nextStore
    res.json({
      ok: true,
      version: store.version,
      updatedAt: store.updatedAt,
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

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR))
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'))
  })
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`L&C Purchasing server listening on http://127.0.0.1:${PORT}`)
})
