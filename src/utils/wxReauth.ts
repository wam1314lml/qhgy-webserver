// 微信游戏凭据过期不等于网站登录过期；交给账号页面的重认证流程处理。
export const isWxReauthRequired = (body: unknown): boolean =>
  typeof body === 'object' && body !== null &&
  (body as { code?: unknown }).code === 'WX_REAUTH_REQUIRED'

const SECRET_TEXT_PATTERN =
  /https?:\/\/|\bBearer\s+(?!\[hidden\])|\beyJ[A-Za-z0-9_-]+\.|(?:access_?token|refresh_?token|login_?buffer|bind_?token|openid|open_id|opid|uin|username|session_?id|cookie|authorization|password|passwd|secret|rebind_generation)\s*["']?\s*[:=]\s*["']?(?!\[(?:hidden|redacted|id)\])|(?:\bcode\s*["']?\s*[:=]\s*["']?[A-Za-z0-9_-]{12,})/i

const REDACTED_JSON_KEYS = new Set([
  'token',
  'access_token',
  'accesstoken',
  'refresh_token',
  'refreshtoken',
  'login_buffer',
  'bind_token',
  'bindtoken',
  'openid',
  'open_id',
  'opid',
  'uin',
  'cookie',
  'authorization',
  'password',
  'passwd',
  'secret',
  'rebind_generation',
  'wx_session_id',
  'wxsessionid',
  'session_id',
  'sessionid',
])

const sanitizeJsonValue = (value: unknown, depth = 0): unknown => {
  if (depth > 4) return '[depth-limit]'
  if (value === null || value === undefined) return value
  if (typeof value === 'boolean' || typeof value === 'number') return value
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) return '[image_base64 omitted]'
    return value.length > 500 ? `${value.slice(0, 500)}...` : value
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeJsonValue(item, depth + 1))
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      const lower = key.toLowerCase()
      if (lower === 'image_base64' || lower === 'qrcodeimage' || lower === 'qrcode_image') {
        out[key] = '[omitted]'
      } else if (REDACTED_JSON_KEYS.has(lower)) {
        out[key] = '[hidden]'
      } else {
        out[key] = sanitizeJsonValue(item, depth + 1)
      }
    }
    return out
  }
  return String(value)
}

// 认证上游可能把请求正文或认证 URL 放入错误消息，不能原样展示或写入浏览器日志。
export const getSafeWxReauthError = (body: any, fallback: string): string => {
  const data = body?.data && typeof body.data === 'object' ? body.data : {}
  const candidate =
    body?.error ??
    body?.message ??
    body?.msg ??
    data.error ??
    data.message ??
    data.msg
  const isSafe = (value: unknown): value is string =>
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= 500 &&
    !SECRET_TEXT_PATTERN.test(value)
  if (isSafe(candidate)) return candidate.trim()
  return isSafe(fallback) ? fallback : '微信认证失败，请重新获取二维码后重试'
}

export const formatWxFailureJson = (
  payload: unknown,
  httpStatus?: number,
  fallbackError?: string,
): string => {
  let obj: unknown
  if (payload && typeof payload === 'object') {
    const sanitized = sanitizeJsonValue(payload) as Record<string, unknown>
    obj = httpStatus !== undefined ? { httpStatus, ...sanitized } : sanitized
  } else if (typeof payload === 'string' && payload.trim()) {
    try {
      const parsed = JSON.parse(payload)
      const sanitized = sanitizeJsonValue(parsed)
      obj =
        httpStatus !== undefined && sanitized && typeof sanitized === 'object' && !Array.isArray(sanitized)
          ? { httpStatus, ...(sanitized as Record<string, unknown>) }
          : { httpStatus: httpStatus ?? null, body: sanitized }
    } catch {
      obj = {
        ...(httpStatus !== undefined ? { httpStatus } : {}),
        raw: sanitizeJsonValue(payload),
      }
    }
  } else if (fallbackError || httpStatus !== undefined) {
    obj = {
      ...(httpStatus !== undefined ? { httpStatus } : {}),
      ...(fallbackError ? { error: sanitizeJsonValue(fallbackError) } : {}),
    }
  } else {
    return ''
  }

  try {
    return JSON.stringify(obj, null, 2)
  } catch {
    return ''
  }
}
