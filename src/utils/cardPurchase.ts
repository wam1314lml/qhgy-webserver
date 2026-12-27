export interface CardPurchaseSettings {
  enabled: boolean
  purchase_url: string
  icon_data_url: string | null
}

export function normalizePurchaseUrl(value: string, enabled: boolean): string {
  if (value.length > 2048 || /[\u0000-\u001f\u007f]/.test(value)) throw new Error('卡密购买链接格式不正确')
  const link = value.trim()
  if (!enabled && !link) return ''
  const url = new URL(link)
  if (!/^https?:\/\//i.test(link) || !['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password || url.href.length > 2048)
    throw new Error('请输入有效的 HTTP 或 HTTPS 购买链接（不能包含账号密码）')
  return url.href
}

export function readCardPurchaseSettings(value: unknown): CardPurchaseSettings {
  if (!value || typeof value !== 'object') throw new Error('卡密购买设置格式不正确')
  const settings = value as CardPurchaseSettings
  const { enabled } = settings
  if (typeof enabled !== 'boolean') throw new Error('卡密购买开关格式不正确')
  if (typeof settings.purchase_url !== 'string') throw new Error('卡密购买链接格式不正确')
  const icon = settings.icon_data_url
  if (icon !== null && (typeof icon !== 'string' || icon.length > 55000 || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(icon)))
    throw new Error('卡密购买图标格式不正确')
  return { enabled, purchase_url: normalizePurchaseUrl(settings.purchase_url, enabled), icon_data_url: icon }
}
