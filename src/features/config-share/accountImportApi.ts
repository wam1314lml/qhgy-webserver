import axios from '../../utils/axios'
import type { ConfigObject } from './core'

import type { AccountImportApi, BatchImportJob, ImportAccount } from './accountImport'
import { importError } from './accountImport'
const isObject = (value: unknown): value is ConfigObject =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const options = { handleErrorLocally: true }

function checkResponse(response: { status: number; data: any }) {
  const body = response.data
  if (response.status !== 200 || !isObject(body) ||
      (!('success' in body) && !('code' in body)) ||
      ('success' in body && body.success !== true) || ('code' in body && body.code !== 200)) {
    throw new Error(importError({ response }))
  }
  return body
}

function checkBatchJob(data: any): BatchImportJob {
  if (!isObject(data) || typeof data.jobId !== 'string' || !Array.isArray(data.results)) {
    throw new Error('服务端未返回有效的批量导入任务状态，请刷新核对')
  }
  return data as unknown as BatchImportJob
}

export const accountImportApi: AccountImportApi = {
  async list() {
    const body = checkResponse(await axios.get('/api/game-accounts/list', options))
    if (!Array.isArray(body.data)) throw new Error('未获取到完整游戏账号列表，请重试')
    const seen = new Set<number>()
    return body.data.flatMap((row: any) => {
      const id = Number(row.id)
      if (!Number.isSafeInteger(id) || id <= 0 || seen.has(id)) return []
      seen.add(id)
      const name = row.nickname || row.account_name || row.username || `账号${id}`
      const server = row.server_name || row.server_id
      return [{ value: id, label: server ? `${name}（${server}）` : String(name) }]
    })
  },
  async read(id) {
    const body = checkResponse(await axios.get(`/api/game-accounts/${id}/setting`, options))
    // 接口明确成功时，空对象表示尚未配置，允许由分享字段创建配置。
    if (!isObject(body.data) || body.data.error) {
      throw new Error('未读取到有效的已保存配置，未覆盖该账号')
    }
    return body.data
  },
  async save(id, config) {
    const body = checkResponse(await axios.put(`/api/game-accounts/${id}/setting/import`, config, options))
    if (isObject(body.data) && body.data.updated === false) throw new Error('服务端未确认配置更新，请刷新核对')
  },
  async importBatch(request) {
    const body = checkResponse(await axios.post('/api/game-accounts/setting/import-batch', request, options))
    return checkBatchJob(body.data)
  },
  async pollImportBatch(jobId) {
    const body = checkResponse(await axios.get(`/api/game-accounts/setting/import-batch/${encodeURIComponent(jobId)}`, options))
    return checkBatchJob(body.data)
  },
}
