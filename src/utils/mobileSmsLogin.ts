export const MOBILE_SMS_PLATFORM = 4

export const isMobileSmsPlatform = (platform: unknown): boolean =>
  platform === 4 || platform === '4'

export const isMobileSmsReauthRequired = (body: unknown): boolean =>
  typeof body === 'object' &&
  body !== null &&
  (body as { code?: unknown }).code === 'MOBILE_SMS_REAUTH_REQUIRED'

export interface MobileSmsMember {
  memberId: string
  username: string
  nickname?: string
  matched?: boolean
}

export interface MobileSmsServer {
  serverId: string
  serverName: string
  roleName?: string
}

export const normalizeMobileSmsMembers = (data: any): MobileSmsMember[] => {
  const rawList = Array.isArray(data?.accounts) ? data.accounts : Array.isArray(data) ? data : []
  const seen = new Set<string>()
  const result: MobileSmsMember[] = []
  for (const row of rawList) {
    const memberId = String(row?.memberId ?? row?.member_id ?? '').trim()
    const username = typeof row?.username === 'string' ? row.username.trim() : ''
    if (!/^[1-9]\d*$/.test(memberId) || !username || seen.has(memberId)) continue
    seen.add(memberId)
    result.push({
      memberId,
      username,
      nickname: typeof row?.nickname === 'string' && row.nickname.trim() ? row.nickname.trim() : undefined,
      matched: row?.matched === true,
    })
  }
  return result
}

export const normalizeMobileSmsServers = (data: any): MobileSmsServer[] => {
  if (!Array.isArray(data?.server_list?.servers)) return []
  const seen = new Set<string>()
  const servers: MobileSmsServer[] = []
  for (const row of data.server_list.servers) {
    const serverId = String(row?.serverId ?? row?.server_id ?? row?.id ?? '').trim()
    if (!/^[1-9]\d*$/.test(serverId) || seen.has(serverId)) continue
    seen.add(serverId)
    servers.push({
      serverId,
      serverName: String(row?.serverName ?? row?.server_name ?? `s${serverId}区`),
      roleName: typeof row?.roleName === 'string' ? row.roleName : undefined,
    })
  }
  return servers
}

export const getSafeMobileSmsError = (body: any, fallback = '手机验证码操作失败，请稍后重试'): string => {
  const candidate = body?.message ?? body?.msg
  const isSafe = (text: unknown): text is string =>
    typeof text === 'string' &&
    text.trim().length > 0 &&
    text.length <= 400 &&
    !/https?:\/\/|\bBearer\s+|\beyJ[A-Za-z0-9_-]+\.|[{}<>\x00-\x1f\x7f]|[A-Za-z]:[\\/]|(?:\d{1,3}\.){3}\d{1,3}|[A-Za-z0-9+/_-]{48,}={0,2}|(?:password|passwd|pwd|token|bind_?ticket|sms_?ticket|openid|open_id|opid|uid|sessionid|cookie|authorization|secret|api_?key|密码|口令|令牌)\s*["']?\s*[:=：]/i.test(
      text,
    )
  return isSafe(candidate) ? candidate.trim() : isSafe(fallback) ? fallback : '手机验证码操作失败，请稍后重试'
}
