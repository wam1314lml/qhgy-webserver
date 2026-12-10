export type PriceHistoryTarget = {
  accountId: number
  flowers: { id: number; name: string }[]
}
export type PriceHistoryDay = {
  date: string
  groups: number
  average: string | null
  lowest: string | null
  highest: string | null
}
export type FlowerPriceHistory = {
  flowerId: number
  channel: number
  groupSize: number
  generatedAt: number
  expiresAt: number
  from: number
  to: number
  groups: number
  average: string | null
  lowest: string | null
  highest: string | null
  latest: { price: string; confirmedAt: number } | null
  days: PriceHistoryDay[]
}

export function historyPrice(value: string | null | undefined) {
  if (!value || !/^\d+(\.\d{1,2})?$/.test(value)) return '—'
  const [integer, decimals = ''] = value.split('.')
  const fraction = decimals.replace(/0+$/, '')
  return BigInt(integer).toLocaleString('zh-CN') + (fraction ? '.' + fraction : '')
}

export function historyChart(days: PriceHistoryDay[]) {
  const values = days.filter((d) => d.groups > 0 && d.average !== null).map((d) => Number(d.average))
  const min = values.length ? Math.min(...values) : 0
  const max = values.length ? Math.max(...values) : 0
  const points = days.map((d, i) => ({
    x: 24 + (i * 472) / 6,
    y: max === min ? 70 : 120 - ((Number(d.average) - min) / (max - min)) * 100,
    visible: d.groups > 0 && d.average !== null,
    day: d,
  }))
  let segment = ''
  const paths: string[] = []
  for (const p of points) {
    if (!p.visible) {
      if (segment) paths.push(segment)
      segment = ''
      continue
    }
    segment += `${segment ? ' L' : 'M'}${p.x},${p.y}`
  }
  if (segment) paths.push(segment)
  return { points, paths, min, max }
}
