/** 交易租约状态由 Web 数据库确认；奇幻果园交易不中断日常挂机。 */
export function tradeLeaseFields(record: any) {
  if (
    record &&
    Object.prototype.hasOwnProperty.call(record, 'busyReason') &&
    (record.busyReason === null || record.busyReason === 'trade')
  ) {
    return {
      busyReason: record.busyReason,
      tradeOrderId: record.tradeOrderId ?? null,
      tradeCanStop: record.tradeCanStop !== false && record.tradeCanStop !== 0,
    }
  }
  return {}
}

export function tradeBusy(account: any) {
  if (account && Object.prototype.hasOwnProperty.call(account, 'busyReason')) {
    return account.busyReason === 'trade'
  }
  if (account?.record && Object.prototype.hasOwnProperty.call(account.record, 'busyReason')) {
    return account.record.busyReason === 'trade'
  }
  return account?.record?.record?.busyReason === 'trade'
}

/** 买家已确认交割时，单个/批量停止共用此门禁；后台仍作最终校验。 */
export function tradeStopBlocked(account: any) {
  const state =
    account && Object.prototype.hasOwnProperty.call(account, 'busyReason')
      ? account
      : account?.record && Object.prototype.hasOwnProperty.call(account.record, 'busyReason')
        ? account.record
        : account?.record?.record
  return tradeBusy(account) && (state?.tradeCanStop === false || state?.tradeCanStop === 0)
}
