import type { BatchSharePatch, ConfigShareAdapter } from './adapter'
import { isObject, projectPatch, type ConfigObject, type Schema, type ShareResult } from './core'

export type ImportAccount = { value: number; label: string }
export type ImportResult = { id: number; success: boolean; message: string }
export type BatchImportMode = 'patch' | 'replace'
export interface BatchImportRequest {
  accountIds: number[]
  mode?: BatchImportMode
  patch: ConfigObject
  replacePaths?: string[]
  deletePaths?: string[]
  expiresAt?: number
  waitMs?: number
}
export interface BatchImportJob {
  jobId: string
  status: 'running' | 'completed'
  total: number
  completed: number
  succeeded: number
  failed: number
  results: ImportResult[]
}
export interface AccountImportApi {
  list(): Promise<ImportAccount[]>
  read(id: number): Promise<ConfigObject>
  save(id: number, config: ConfigObject): Promise<void>
  importBatch?(request: BatchImportRequest): Promise<BatchImportJob>
  pollImportBatch?(jobId: string): Promise<BatchImportJob>
}

export function importError(error: unknown): string {
  const body = (error as any)?.response?.data
  const detail = body?.message || body?.msg || body?.data?.error
  return typeof detail === 'string' && detail ? detail : (error as Error)?.message || '操作失败，请刷新核对后重试'
}

/** 收集 patch 中按 schema 需要整体替换的动态对象路径（record / json），避免后端深合并残留目标号旧键。 */
export function collectReplacePaths(patch: ConfigObject, schema?: Schema, exclude: ReadonlySet<string> = new Set()): string[] {
  if (!schema || schema.type !== 'object') return []
  const paths: string[] = []
  function visit(node: ConfigObject, rule: Schema, prefix: string): void {
    if (rule.type !== 'object') return
    for (const [key, value] of Object.entries(node)) {
      const childRule = rule.properties[key]
      if (!childRule || !isObject(value)) continue
      const fullPath = prefix ? `${prefix}.${key}` : key
      if (childRule.type === 'record' || childRule.type === 'json') {
        if (!exclude.has(fullPath)) paths.push(fullPath)
      } else if (childRule.type === 'object') {
        visit(value, childRule, fullPath)
      }
    }
  }
  visit(patch, schema, '')
  return paths
}

function resolveBatchPatch<T>(adapter: ConfigShareAdapter<T>, current: T | undefined, share: ShareResult): BatchSharePatch {
  if (adapter.prepareBatchPatch && current !== undefined) {
    const prepared = adapter.prepareBatchPatch(current, share)
    return {
      patch: prepared.patch,
      replacePaths: prepared.replacePaths ?? collectReplacePaths(prepared.patch, adapter.project?.schema),
      deletePaths: prepared.deletePaths,
    }
  }
  if (current !== undefined) {
    const previewed = adapter.preview(current, share)
    if (previewed.batchPatch) {
      return {
        patch: previewed.batchPatch.patch,
        replacePaths: previewed.batchPatch.replacePaths ?? collectReplacePaths(previewed.batchPatch.patch, adapter.project?.schema),
        deletePaths: previewed.batchPatch.deletePaths,
      }
    }
    if (adapter.project?.schema && isObject(previewed.config)) {
      const patch = projectPatch(share.config, previewed.config as ConfigObject, adapter.project.schema)
      return {
        patch,
        replacePaths: collectReplacePaths(patch, adapter.project.schema),
      }
    }
  }
  return {
    patch: share.config,
    replacePaths: collectReplacePaths(share.config, adapter.project?.schema),
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function normalizeJobResults(ids: readonly number[], results: readonly ImportResult[], fallbackMessage: string): ImportResult[] {
  const byId = new Map<number, ImportResult>()
  for (const item of results) {
    if (item && Number.isSafeInteger(item.id)) byId.set(item.id, item)
  }
  return ids.map(id => byId.get(id) || { id, success: false, message: fallbackMessage })
}

/** 单次提交批量任务并在未完成时低频轮询进度，避免多号导入高频触发 CDN 风控。 */
export async function runBatchImportJob(options: {
  ids: readonly number[]
  request: Omit<BatchImportRequest, 'accountIds'>
  api: Pick<AccountImportApi, 'importBatch' | 'pollImportBatch'>
  isCurrent: () => boolean
  onProgress: (completed: number, total: number) => void
  pollIntervalMs?: number
}): Promise<ImportResult[]> {
  const ids = [...new Set(options.ids)]
  const pollIntervalMs = Math.max(50, options.pollIntervalMs ?? 2000)
  if (!options.api.importBatch) throw new Error('当前客户端未配置批量导入接口')
  if (!options.isCurrent()) return []

  options.onProgress(0, ids.length)
  let job = await options.api.importBatch({ ...options.request, accountIds: ids })
  if (!options.isCurrent()) return []
  options.onProgress(job.completed, job.total || ids.length)

  if (job.status === 'completed') {
    return normalizeJobResults(ids, job.results || [], '操作失败，请刷新核对后重试')
  }
  if (!options.api.pollImportBatch) {
    throw new Error('当前客户端未配置批量导入进度查询接口')
  }

  let transientErrors = 0
  while (job.status !== 'completed') {
    await sleep(pollIntervalMs)
    if (!options.isCurrent()) return []
    try {
      job = await options.api.pollImportBatch(job.jobId)
      transientErrors = 0
      if (!options.isCurrent()) return []
      options.onProgress(job.completed, job.total || ids.length)
    } catch (error) {
      const status = (error as any)?.response?.status
      if (status === 401) {
        return normalizeJobResults(ids, job.results || [], '登录已失效，剩余账号未导入')
      }
      if (status === 404 || ++transientErrors >= 3) {
        return normalizeJobResults(ids, job.results || [], importError(error))
      }
    }
  }
  return normalizeJobResults(ids, job.results || [], '操作失败，请刷新核对后重试')
}

/** 优先走后端单请求批量导入；仅在未提供批量接口（如旧适配器/测试）时回退逐号读取并合并。 */
export async function importShareToAccounts<T>(options: {
  ids: readonly number[]
  accounts: readonly ImportAccount[]
  share: ShareResult
  adapter: ConfigShareAdapter<T>
  api: AccountImportApi
  current?: T
  isCurrent: () => boolean
  onProgress: (completed: number, total: number) => void
  pollIntervalMs?: number
}): Promise<ImportResult[]> {
  const allowed = new Set(options.accounts.map(account => account.value))
  const ids = [...new Set(options.ids)]
  if (!ids.length || ids.some(id => !Number.isSafeInteger(id) || id <= 0 || !allowed.has(id))) {
    throw new Error('请选择当前网页账号下的游戏账号')
  }

  if (options.api.importBatch && options.api.pollImportBatch) {
    if (!options.isCurrent()) return []
    if (Date.now() >= options.share.expiresAt) {
      return ids.map(id => ({ id, success: false, message: '分享码已过期，请重新生成后导入剩余账号' }))
    }
    const batch = resolveBatchPatch(options.adapter, options.current, options.share)
    return runBatchImportJob({
      ids,
      request: {
        mode: 'patch',
        patch: batch.patch,
        replacePaths: batch.replacePaths,
        deletePaths: batch.deletePaths,
        expiresAt: options.share.expiresAt,
      },
      api: options.api,
      isCurrent: options.isCurrent,
      onProgress: options.onProgress,
      pollIntervalMs: options.pollIntervalMs,
    })
  }

  const results: ImportResult[] = []
  let stopReason = ''
  for (const id of ids) {
    if (!options.isCurrent()) break
    options.onProgress(results.length, ids.length)
    try {
      if (stopReason) throw new Error(stopReason)
      if (Date.now() >= options.share.expiresAt) throw new Error('分享码已过期，请重新生成后导入剩余账号')
      const raw = await options.api.read(id)
      if (!options.isCurrent()) break
      const config = options.adapter.mergeStored
        ? options.adapter.mergeStored(raw, options.share)
        : options.adapter.preview(raw as unknown as T, options.share).config as unknown as ConfigObject
      if (Date.now() >= options.share.expiresAt) throw new Error('分享码已过期，请重新生成后导入剩余账号')
      await options.api.save(id, config)
      results.push({ id, success: true, message: '已导入并保存' })
    } catch (error) {
      const status = (error as any)?.response?.status
      // 403只代表本次请求被拒绝，记录该号失败后继续；401明确登录失效才停止整批。
      if (status === 401) stopReason = '登录已失效，剩余账号未导入'
      results.push({ id, success: false, message: importError(error) })
    }
    if (options.isCurrent()) options.onProgress(results.length, ids.length)
  }
  return results
}
