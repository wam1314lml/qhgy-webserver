#!/usr/bin/env node
/**
 * 从奇幻果园静态数据库（qhgy-database.json & qhgy-database-zfb.json）
 * 与现有水果图标白名单（src/data/fruit-artwork.json）生成果市水果元数据。
 *
 * 用法：
 *   node scripts/generate-qhgy-market-metadata.mjs \
 *     [--db <path/to/qhgy-database.json>] \
 *     [--zfb <path/to/qhgy-database-zfb.json>] \
 *     [--out <path/to/fruit-market-metadata.json>]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const repoRoot = path.resolve(__dirname, '..')

function parseArg(flag, fallback) {
  const index = process.argv.indexOf(flag)
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback
}

function resolveFirstExisting(candidates) {
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate
  }
  return candidates[0]
}

const defaultDbPath = parseArg(
  '--db',
  resolveFirstExisting([
    path.resolve(repoRoot, '../qhgy-market-script/src/game/config/db/qhgy-database.json'),
    path.resolve(repoRoot, '../../qhgy-assistant-master/src/game/config/db/qhgy-database.json'),
  ]),
)
const zfbDbPath = parseArg(
  '--zfb',
  resolveFirstExisting([
    path.resolve(repoRoot, '../qhgy-market-script/src/game/config/db/qhgy-database-zfb.json'),
    path.resolve(repoRoot, '../../qhgy-assistant-master/src/game/config/db/qhgy-database-zfb.json'),
  ]),
)
const artworkPath = path.resolve(repoRoot, 'src/data/fruit-artwork.json')
const outPath = parseArg('--out', path.resolve(repoRoot, 'src/data/fruit-market-metadata.json'))

function readJson(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`找不到数据文件：${filePath}`)
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

function parseMarketPrice(raw) {
  if (Array.isArray(raw)) {
    return raw.map((v) => Number(v)).filter((n) => Number.isFinite(n) && n > 0)
  }
  if (typeof raw !== 'string') return []
  return raw
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
}

function classifyOrigins(sourceText) {
  const text = String(sourceText || '').trim()
  if (!text) return []
  if (text === '培育' || /^等级\d+解锁$/.test(text)) return ['cultivate']
  if (text.includes('百果园')) return ['orchard']
  if (text.includes('果圃')) return ['nursery']
  if (
    text.includes('商店') ||
    text.includes('百货') ||
    text.includes('圣域') ||
    text === '宠物'
  ) {
    return ['shop']
  }
  return ['activity']
}

const defaultDb = readJson(defaultDbPath)
const zfbDb = readJson(zfbDbPath)
const artwork = readJson(artworkPath)

const defaultFoster = defaultDb.flower_foster || {}
const zfbFoster = zfbDb.flower_foster || {}
const defaultItems = defaultDb.item || {}
const zfbItems = zfbDb.item || {}

const allIds = [
  ...new Set([...Object.keys(defaultFoster), ...Object.keys(zfbFoster)]),
]
  .map((id) => Number(id))
  .filter((id) => Number.isSafeInteger(id) && id > 0)
  .sort((a, b) => a - b)

const fruits = {}
let zfbOverrideCount = 0
let iconMappedCount = 0

for (const id of allIds) {
  const key = String(id)
  const foster = defaultFoster[key] || zfbFoster[key]
  const item = defaultItems[key] || zfbItems[key]
  const zfbItem = zfbItems[key]

  const color = Number(item?.color)
  const quality = Number.isInteger(color) && color >= 1 && color <= 5 ? color : null
  const clubscore = Number(foster?.clubscore)
  const raceScore = Number.isFinite(clubscore) && clubscore > 0 ? clubscore : null
  const sourceText = String(foster?.sourceText || '').trim()
  const origins = classifyOrigins(sourceText)
  const name = String(item?.name || '').trim() || `水果 #${id}`
  const zfbNameRaw = String(zfbItem?.name || '').trim()
  const marketPrice = parseMarketPrice(foster?.marketPrice)
  const icon = typeof artwork[key] === 'string' && artwork[key] ? artwork[key] : null

  if (icon) iconMappedCount++

  const entry = {
    name,
    quality,
    raceScore,
    origins,
    sourceText,
    marketPrice,
    icon,
  }
  if (zfbNameRaw && zfbNameRaw !== name) {
    entry.zfbName = zfbNameRaw
    zfbOverrideCount++
  }

  fruits[key] = entry
}

const output = {
  source: 'qhgy-database.json & qhgy-database-zfb.json (flower_foster + item + fruit-artwork.json)',
  count: allIds.length,
  zfbOverrideCount,
  fruits,
}

fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8')

console.log(
  `已生成果市元数据：${outPath}（共 ${allIds.length} 种水果，支付宝渠道异名 ${zfbOverrideCount} 种，已匹配图标 ${iconMappedCount} 张）`,
)
