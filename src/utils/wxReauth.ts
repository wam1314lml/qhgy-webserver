// 微信游戏凭据过期不等于网站登录过期；交给账号页面的重认证流程处理。
export const isWxReauthRequired = (body: unknown): boolean =>
  typeof body === 'object' && body !== null &&
  (body as { code?: unknown }).code === 'WX_REAUTH_REQUIRED'

export interface WxScanAreaOption {
  value: string
  label: string
}

export interface WxScanChannelOption {
  value: '' | 'appstore' | 'qbbrowser'
  label: string
}

// 微信扫码授权渠道选项；空值表示跟随 wxcode-go resource/scan-channel.txt（未配置时默认应用宝）。
export const WX_SCAN_CHANNEL_OPTIONS: WxScanChannelOption[] = [
  { value: '', label: '跟随服务端默认' },
  { value: 'appstore', label: '应用宝' },
  { value: 'qbbrowser', label: 'QQ 浏览器' },
]

const WX_SCAN_CHANNEL_STORAGE_KEY = 'qhgy_wx_scan_channel'

export const loadSavedWxScanChannel = (): '' | 'appstore' | 'qbbrowser' => {
  try {
    const raw = String(localStorage.getItem(WX_SCAN_CHANNEL_STORAGE_KEY) || '').trim().toLowerCase()
    return raw === 'appstore' || raw === 'qbbrowser' ? raw : ''
  } catch {
    return ''
  }
}

export const saveWxScanChannel = (channel: string): void => {
  try {
    const normalized = String(channel || '').trim().toLowerCase()
    if (normalized === 'appstore' || normalized === 'qbbrowser') {
      localStorage.setItem(WX_SCAN_CHANNEL_STORAGE_KEY, normalized)
    } else {
      localStorage.removeItem(WX_SCAN_CHANNEL_STORAGE_KEY)
    }
  } catch {
    // 隐私模式或存储受限时忽略持久化
  }
}

// 神龙代理标准 6 位省级行政区划编码；空值表示跟随 wxcode-go proxy.json 的 default_area。
export const WX_SCAN_AREA_OPTIONS: WxScanAreaOption[] = [
  { value: '', label: '跟随服务端默认地区' },
  { value: '110000', label: '北京 (110000)' },
  { value: '120000', label: '天津 (120000)' },
  { value: '130000', label: '河北 (130000)' },
  { value: '140000', label: '山西 (140000)' },
  { value: '150000', label: '内蒙古 (150000)' },
  { value: '210000', label: '辽宁 (210000)' },
  { value: '220000', label: '吉林 (220000)' },
  { value: '230000', label: '黑龙江 (230000)' },
  { value: '310000', label: '上海 (310000)' },
  { value: '320000', label: '江苏 (320000)' },
  { value: '330000', label: '浙江 (330000)' },
  { value: '340000', label: '安徽 (340000)' },
  { value: '350000', label: '福建 (350000)' },
  { value: '360000', label: '江西 (360000)' },
  { value: '370000', label: '山东 (370000)' },
  { value: '410000', label: '河南 (410000)' },
  { value: '420000', label: '湖北 (420000)' },
  { value: '430000', label: '湖南 (430000)' },
  { value: '440000', label: '广东 (440000)' },
  { value: '450000', label: '广西 (450000)' },
  { value: '460000', label: '海南 (460000)' },
  { value: '500000', label: '重庆 (500000)' },
  { value: '510000', label: '四川 (510000)' },
  { value: '520000', label: '贵州 (520000)' },
  { value: '530000', label: '云南 (530000)' },
  { value: '540000', label: '西藏 (540000)' },
  { value: '610000', label: '陕西 (610000)' },
  { value: '620000', label: '甘肃 (620000)' },
  { value: '630000', label: '青海 (630000)' },
  { value: '640000', label: '宁夏 (640000)' },
  { value: '650000', label: '新疆 (650000)' },
]

const WX_SCAN_AREA_STORAGE_KEY = 'qhgy_wx_scan_area'

export const loadSavedWxScanArea = (): string => {
  try {
    const raw = String(localStorage.getItem(WX_SCAN_AREA_STORAGE_KEY) || '').trim()
    return /^\d{6}$/.test(raw) ? raw : ''
  } catch {
    return ''
  }
}

export const saveWxScanArea = (area: string): void => {
  try {
    const normalized = String(area || '').trim()
    if (/^\d{6}$/.test(normalized)) {
      localStorage.setItem(WX_SCAN_AREA_STORAGE_KEY, normalized)
    } else {
      localStorage.removeItem(WX_SCAN_AREA_STORAGE_KEY)
    }
  } catch {
    // 隐私模式或存储受限时忽略持久化
  }
}

export const filterWxScanAreaOption = (input: string, option?: WxScanAreaOption): boolean => {
  const keyword = String(input || '').trim().toLowerCase()
  if (!keyword) return true
  const label = String(option?.label || '').toLowerCase()
  const value = String(option?.value || '').toLowerCase()
  return label.includes(keyword) || value.includes(keyword)
}

export const formatWxProxyLabel = (proxy: unknown): string => {
  if (!proxy || typeof proxy !== 'object') return ''
  const raw = proxy as Record<string, unknown>
  const city = typeof raw.city === 'string' ? raw.city.trim() : ''
  const area = typeof raw.area === 'string' ? raw.area.trim() : ''
  const isp = typeof raw.isp === 'string' ? raw.isp.trim() : ''
  const areaOption = area ? WX_SCAN_AREA_OPTIONS.find((item) => item.value === area) : undefined
  const location = city || (areaOption ? areaOption.label : area)
  if (!location && !isp) return ''
  if (location && isp) return `${location}（${isp}）`
  return location || isp
}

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
