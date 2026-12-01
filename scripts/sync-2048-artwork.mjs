// 从客户端已核实的 feat_smallgame 分包原样下载特调 PNG，不裁切或重绘。
import { mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const base = 'https://qihuan.jinzewenhua.com/mini/res/remote/feat_smallgame/'
const configUrl = `${base}config.c09b0.json`
const out = new URL('../public/evt-assets/qhgy-2048/', import.meta.url)
const bytes = async url => {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw new Error(`资源下载失败 ${res.status}: ${url}`)
  return Buffer.from(await res.arrayBuffer())
}
function decodeUuid(value) {
  if (value.length !== 22) throw new Error('未知 UUID 格式')
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let hex = value.slice(0, 2)
  for (let i = 2; i < 22; i += 2) {
    const a = chars.indexOf(value[i]), b = chars.indexOf(value[i + 1])
    if (a < 0 || b < 0) throw new Error('非法 UUID')
    hex += ((a << 6) | b).toString(16).padStart(3, '0')
  }
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
const configBytes = await bytes(configUrl), config = JSON.parse(configBytes)
const versions = new Map()
for (let i = 0; i < config.versions.native.length; i += 2) versions.set(String(config.versions.native[i]), config.versions.native[i + 1])
const assets = []
for (let level = 1; level <= 11; level++) {
  const assetPath = `asImg/2048_icon/${level}`
  const entry = Object.entries(config.paths).find(([, row]) => row[0] === assetPath && config.types[row[1]] === 'cc.ImageAsset')
  if (!entry || !versions.has(entry[0])) throw new Error(`缺少 Lv.${level} 原版图片`)
  const uuid = decodeUuid(config.uuids[entry[0]])
  const url = `${base}native/${uuid.slice(0, 2)}/${uuid}.${versions.get(entry[0])}.png`
  const data = await bytes(url)
  if (data.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error(`Lv.${level} 不是 PNG`)
  assets.push({ level, file: `drink-${level}.png`, assetPath, url, sha256: createHash('sha256').update(data).digest('hex'),
    width: data.readUInt32BE(16), height: data.readUInt32BE(20), data })
}
// 全部资源验证成功后才写入本地静态目录。
await mkdir(out, { recursive: true })
for (const asset of assets) await writeFile(new URL(asset.file, out), asset.data)
await writeFile(new URL('sources.json', out), JSON.stringify({
  source: 'smallgameProxy.get2048Img(level) → eRes asImg/2048_icon/level，bundle 38 = feat_smallgame；MCP 只读核实于 2026-12-01',
  configUrl, configSha256: createHash('sha256').update(configBytes).digest('hex'),
  assets: assets.map(({ data, ...asset }) => asset),
}, null, 2) + '\n')
console.log(`原样下载 ${assets.length} 张特调图片，共 ${assets.reduce((n, a) => n + a.data.length, 0)} 字节`)
