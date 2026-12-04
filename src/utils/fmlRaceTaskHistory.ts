import type { EvtEvent, EvtModuleView } from './evtHistoryStorage'

export const raceHistoryModules = ['奇幻果园公会竞赛']

export type RaceTaskAction = 'accept' | 'finish'

export interface RaceTaskSummaryRow {
  id: string
  ts: number
  time: string
  fullTime: string
  action: RaceTaskAction
  actionLabel: string
  tag?: string
  task: string
  taskTip?: string
  score: string
}

export interface RaceTaskSummary {
  rows: RaceTaskSummaryRow[]
  acceptCount: number
  finishCount: number
}

function formatSummaryTime(timestamp: number): string {
  const date = new Date(timestamp)
  if (!Number.isFinite(date.getTime())) return '—'
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatFullTime(timestamp: number): string {
  const date = new Date(timestamp)
  return Number.isFinite(date.getTime()) ? date.toLocaleString('zh-CN', { hour12: false }) : ''
}

function resolveAction(event: EvtEvent): RaceTaskAction | null {
  if (event.status !== 'success') return null
  const metaAction = event.meta?.action
  if (metaAction === 'accept') return 'accept'
  if (metaAction === 'finish') return 'finish'
  if (metaAction != null) return null
  if (event.title === '接取任务') return 'accept'
  if (event.title === '提交任务') return 'finish'
  return null
}

function parseDescFallback(desc: string): { task: string; score: string; slotTip?: string } {
  let text = String(desc ?? '').trim()
  text = text.replace(/^(?:普通模式|元宝模式)\s*·\s*/, '')
  let slotTip: string | undefined
  const slotMatch = text.match(/^(任务格\d+)\s+(.+)$/)
  if (slotMatch) {
    slotTip = slotMatch[1]
    text = slotMatch[2].trim()
  }
  const scoreMatch = text.match(/^(.+?)\s*[（(](\d+)分[）)]$/)
  if (scoreMatch) {
    return {
      task: scoreMatch[1].trim() || text,
      score: `${scoreMatch[2]}分`,
      slotTip,
    }
  }
  return { task: text || '—', score: '—', slotTip }
}

function extractTaskInfo(event: EvtEvent): { task: string; score: string; taskTip?: string } {
  const metaTask = event.meta?.task
  if (metaTask && typeof metaTask === 'object') {
    const taskName = typeof metaTask.taskName === 'string' ? metaTask.taskName.trim() : ''
    const numericScore = metaTask.score != null && metaTask.score !== '' ? Number(metaTask.score) : Number.NaN
    const score = Number.isFinite(numericScore) ? `${numericScore}分` : '—'
    const tips: string[] = []
    if (metaTask.slotId != null && String(metaTask.slotId).trim() !== '') tips.push(`任务格${metaTask.slotId}`)
    if (typeof metaTask.progress === 'string' && metaTask.progress.trim()) tips.push(`进度 ${metaTask.progress.trim()}`)
    if (taskName) {
      return { task: taskName, score, taskTip: tips.length ? tips.join(' · ') : undefined }
    }
  }
  const fallback = parseDescFallback(event.desc ?? '')
  return { task: fallback.task, score: fallback.score, taskTip: fallback.slotTip }
}

/** 从奇幻果园公会竞赛 EVT 历史中筛选本人成功接取/提交的任务汇总表。 */
export function buildRaceTaskSummary(modules: Pick<EvtModuleView, 'module' | 'events'>[]): RaceTaskSummary {
  const unique = new Map<string, RaceTaskSummaryRow>()
  for (const module of modules) {
    if (!raceHistoryModules.includes(module.module)) continue
    for (const event of module.events) {
      const action = resolveAction(event)
      if (!action || unique.has(event.id)) continue
      const info = extractTaskInfo(event)
      const isDiamondAccept = action === 'accept' && typeof event.desc === 'string' && event.desc.trimStart().startsWith('元宝模式')
      unique.set(event.id, {
        id: event.id,
        ts: event.ts,
        time: formatSummaryTime(event.ts),
        fullTime: formatFullTime(event.ts),
        action,
        actionLabel: action === 'accept' ? '接取任务' : '提交任务',
        tag: isDiamondAccept ? '元宝' : undefined,
        task: info.task,
        taskTip: info.taskTip,
        score: info.score,
      })
    }
  }
  const rows = [...unique.values()].sort((a, b) => b.ts - a.ts || b.id.localeCompare(a.id))
  let acceptCount = 0
  let finishCount = 0
  for (const row of rows) {
    if (row.action === 'accept') acceptCount++
    else finishCount++
  }
  return { rows, acceptCount, finishCount }
}
