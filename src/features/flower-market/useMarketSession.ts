import { onBeforeUnmount } from 'vue'
import type { AxiosRequestConfig } from 'axios'
import axios from '../../utils/axios'
import { getCurrentUser } from '../../utils/userUtils'

/** 复用签名客户端，同时按网站登录身份隔离迟到响应与待核对写请求。 */
export function useMarketSession(currentOwner: () => number) {
  const ownerId = Number(currentOwner())
  const token = localStorage.getItem('token')
  let alive = true
  const controller = new AbortController()
  const active = () =>
    alive &&
    ownerId > 0 &&
    !!token &&
    Number(currentOwner()) === ownerId &&
    getCurrentUser()?.id === ownerId &&
    localStorage.getItem('token') === token
  const cancelIfChanged = () => {
    if (!active()) controller.abort()
  }
  window.addEventListener('storage', cancelIfChanged)
  window.addEventListener('logout', cancelIfChanged)
  window.addEventListener('userInfoUpdated', cancelIfChanged)

  async function request(method: string, url: string, data: unknown, config?: AxiosRequestConfig) {
    if (!active()) {
      throw Object.assign(new Error('登录账号已变更，请重新进入交易页面'), { localOnly: true })
    }
    const response = await axios.request({
      ...config,
      method,
      url,
      data,
      signal: controller.signal,
      headers: { ...config?.headers, Authorization: `Bearer ${token}` },
    })
    if (!active()) {
      throw Object.assign(new Error('登录账号已变更，旧结果已忽略'), { localOnly: true })
    }
    return response
  }

  const api = {
    get: (url: string, config?: AxiosRequestConfig) => request('get', url, undefined, config),
    post: (url: string, data: unknown, config?: AxiosRequestConfig) =>
      request('post', url, data, config),
    put: (url: string, data: unknown, config?: AxiosRequestConfig) =>
      request('put', url, data, config),
    delete: (url: string, config?: AxiosRequestConfig) =>
      request('delete', url, undefined, config),
  }

  onBeforeUnmount(() => {
    alive = false
    controller.abort()
    window.removeEventListener('storage', cancelIfChanged)
    window.removeEventListener('logout', cancelIfChanged)
    window.removeEventListener('userInfoUpdated', cancelIfChanged)
  })
  return { ownerId, active, api }
}

export function accountDate(value: unknown) {
  if (!value) return '—'
  const date = new Date(value as string | number)
  return Number.isFinite(date.getTime())
    ? date.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })
    : '—'
}
