/** 仅用于展示印章，不参与交易终态判断。 */
export function orderSeal(
  status: string,
): { label: string; tone: 'success' | 'partial' | 'neutral' } | null {
  if (status === 'completed') return { label: '已结单', tone: 'success' }
  if (status === 'partial' || status === 'partially_completed') {
    return { label: '部分成交', tone: 'partial' }
  }
  if (status === 'cancelled') return { label: '已取消', tone: 'neutral' }
  if (status === 'failed') return { label: '已结束', tone: 'neutral' }
  return null
}

export function isLiveOrderCompletion(
  previous: string | undefined,
  next: string,
  visible: boolean,
  shown: boolean,
): boolean {
  return Boolean(previous && !orderSeal(previous) && next === 'completed' && visible && !shown)
}
