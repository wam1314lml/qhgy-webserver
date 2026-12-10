<template>
  <div class="flower-market-surface market-page wallet-page">
    <div class="page-heading compact wallet-heading">
      <div class="wallet-brand">
        <span class="wallet-mark" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.4"
            stroke-linejoin="round"
          >
            <path d="M20 8H5a2 2 0 0 1 0-4h13v4M3 6v13a1 1 0 0 0 1 1h16V8M20 12h-6v4h6" />
          </svg>
        </span>
        <div>
          <h1>果贸钱包</h1>
          <p>配额与果贸币双向兑换，逐笔核对到账。</p>
        </div>
      </div>
      <button class="button" @click="navigateToMarket">果市 →</button>
    </div>
    <p v-if="error" class="market-error" role="alert">{{ error }}</p>
    <p v-if="success" class="notice" role="status">{{ success }}</p>
    <div class="market-wallet-grid">
      <section class="panel">
        <span class="muted">可用果贸币</span>
        <strong class="market-number">{{ coinText(wallet?.availableCoins) }}</strong>
        <small>可用于果市购买水果</small>
      </section>
      <section class="panel">
        <span class="muted">托管果贸币</span>
        <strong class="market-number">{{ coinText(wallet?.frozenCoins) }}</strong>
        <small>交割后结算，未成交部分按确认结果退还</small>
      </section>
      <section class="panel">
        <span class="muted">可用配额</span>
        <strong class="market-number">{{ wallet?.points ?? '—' }}</strong>
        <small>点</small>
      </section>
    </div>
    <section class="panel market-form wallet-exchange">
      <div class="market-heading">
        <h2>双向兑换</h2>
        <button class="button" :disabled="busy || writing" @click="load">刷新余额与比例</button>
      </div>
      <p v-if="!settings" class="muted">正在读取管理员设置；读取失败可重新刷新。</p>
      <template v-else>
        <p>
          每份：{{ settings.pointsPerLot }} 点配额 ↔ {{ coinText(settings.coinsPerLot) }}
          果贸币。实际扣除与到账以服务器预览为准。
        </p>
        <p class="muted">
          果贸币独立于游戏金币、勾玉及果贸市场内游戏货币。卖方交易手续费
          {{ settings.feeBasisPoints / 100 }}%。
        </p>
        <div class="chip-row">
          <button
            class="chip"
            :class="{ active: direction === 'points_to_coins' }"
            :disabled="!!pending || writing || !walletAllowed"
            @click="
              direction = 'points_to_coins';
              quote = null;
            "
          >
            配额换果贸币
          </button>
          <button
            class="chip"
            :class="{ active: direction === 'coins_to_points' }"
            :disabled="!!pending || writing || !walletAllowed"
            @click="
              direction = 'coins_to_points';
              quote = null;
            "
          >
            果贸币换配额
          </button>
        </div>
        <p v-if="!directionEnabled" class="notice">管理员尚未开放此方向兑换。</p>
        <p v-if="pending" class="notice" role="status">
          有一笔兑换结果待核对：{{ pending.summary }}。请求标识 {{ pending.requestId }}。请核对原请求后继续。
        </p>
        <form @submit.prevent="preview">
          <label>
            兑换份数
            <input
              aria-label="兑换份数"
              type="number"
              min="1"
              step="1"
              v-model.number="lots"
              :disabled="!!pending || writing || !walletAllowed"
            />
          </label>
          <button
            class="button primary"
            :disabled="
              !directionEnabled || !integerInput(lots) || busy || writing || !!pending
            "
          >
            预览兑换
          </button>
        </form>
        <div v-if="pending" class="market-actions">
          <button class="button primary" :disabled="writing" @click="checkPending">
            核对兑换结果
          </button>
          <button class="button" :disabled="writing" @click="showPending">查看原请求</button>
        </div>
      </template>
    </section>
    <section class="panel wallet-ledger">
      <div class="market-heading">
        <h2>果贸币流水</h2>
        <button class="button" :disabled="historyBusy" @click="loadHistory">刷新</button>
      </div>
      <p v-if="historyError" class="market-error" role="alert">{{ historyError }}</p>
      <p v-if="!history.length && !historyBusy" class="muted">暂无果贸币流水。</p>
      <div v-for="row in history" :key="row.id" class="market-history-row">
        <div>
          <strong>{{ historyLabel(row.type ?? row.transactionType) }}</strong>
          <p>{{ row.description }}</p>
          <small>
            {{ accountDate(row.createdAt) }} ·
            {{ row.orderId ? '订单 #' + row.orderId : '兑换流水' }}
          </small>
        </div>
        <div>
          <b>{{ row.amount }}</b>
          <small>
            可用 {{ coinText(row.availableAfter) }} · 托管 {{ coinText(row.frozenAfter) }}
          </small>
        </div>
      </div>
      <div class="market-pagination">
        <button
          class="button"
          :disabled="page === 1 || historyBusy"
          @click="
            page--;
            loadHistory();
          "
        >
          上一页
        </button>
        <span>第 {{ page }} 页</span>
        <button
          class="button"
          :disabled="page * 20 >= total || historyBusy"
          @click="
            page++;
            loadHistory();
          "
        >
          下一页
        </button>
      </div>
    </section>
    <a-modal
      class="flower-market-surface"
      :open="modal"
      title="确认兑换"
      :confirm-loading="writing"
      :closable="!writing"
      :keyboard="!writing"
      :mask-closable="false"
      :cancel-button-props="{ disabled: writing }"
      :ok-button-props="{ disabled: !quoteDirectionEnabled }"
      :ok-text="pending ? '使用原请求继续确认' : '确认兑换'"
      @ok="submit"
      @cancel="modal = false"
    >
      <template v-if="quote">
        <p>
          {{
            quote.direction === 'points_to_coins'
              ? '扣除配额，到账果贸币'
              : '扣除果贸币，到账配额'
          }}
        </p>
        <dl class="market-quote">
          <div>
            <dt>兑换份数</dt>
            <dd>{{ quote.lots }}</dd>
          </div>
          <div>
            <dt>配额</dt>
            <dd>{{ quote.points }} 点</dd>
          </div>
          <div>
            <dt>果贸币</dt>
            <dd>{{ coinText(quote.coins) }}</dd>
          </div>
          <div v-if="quote.pointsAfter != null">
            <dt>兑换后配额</dt>
            <dd>{{ quote.pointsAfter }} 点</dd>
          </div>
          <div v-if="quote.availableCoinsAfter != null">
            <dt>兑换后可用果贸币</dt>
            <dd>{{ coinText(quote.availableCoinsAfter) }}</dd>
          </div>
          <div>
            <dt>比例版本</dt>
            <dd>{{ quote.settingsVersion }}</dd>
          </div>
        </dl>
        <p class="muted">确认后由服务器重新核对余额与比例；结果未知时保留同一请求。</p>
      </template>
      <p v-if="submitError" class="market-error" role="alert">{{ submitError }}</p>
    </a-modal>
  </div>
</template>
<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, getCurrentInstance } from 'vue'
import { useRouter } from 'vue-router'
import { useMarketSession, accountDate } from '../features/flower-market/useMarketSession'
import { getCurrentUser, updateUserBalance } from '../utils/userUtils'
import '../features/flower-market/market.css'
import {
  coinText,
  walletExchangeEnabled,
  integerInput,
  marketData,
  marketError,
  isUnknownWrite,
  pendingKey,
  readPending,
  persistPending,
  type MarketSettings,
  type MarketWallet,
  type ExchangeDirection,
  type ExchangeQuote,
  type PendingMarketWrite,
} from '../utils/flowerMarket'
import { useFlowerMarketSettingsRefresh } from '../utils/useFlowerMarketEntries'

const props = defineProps<{ userId?: number }>()
const emit = defineEmits<{ navigate: [view: 'flower-market' | 'flower-wallet'] }>()
const router = useRouter()
const instance = getCurrentInstance()
const resolvedUserId = computed(() => props.userId || getCurrentUser()?.id || 0)
const { active, api, ownerId } = useMarketSession(() => resolvedUserId.value)

function navigateToMarket() {
  if (instance?.vnode.props?.onNavigate) {
    emit('navigate', 'flower-market')
  } else {
    void router.push('/market')
  }
}

const settings = ref<MarketSettings | null>(null)
const wallet = ref<MarketWallet | null>(null)
const busy = ref(false)
const writing = ref(false)
const error = ref('')
const success = ref('')
const direction = ref<ExchangeDirection>('points_to_coins')
const lots = ref(1)
const quote = ref<ExchangeQuote | null>(null)
const pending = ref<PendingMarketWrite | null>(null)
const modal = ref(false)
const submitError = ref('')
const page = ref(1)
const total = ref(0)
const history = ref<any[]>([])
const historyError = ref('')
const historyBusy = ref(false)
let readVersion = 0
let historyVersion = 0

const walletAllowed = computed(() => !busy.value && settings.value?.walletEntryVisible === true)
const directionEnabled = computed(
  () => !busy.value && walletExchangeEnabled(settings.value, direction.value),
)
const quoteDirectionEnabled = computed(
  () => !busy.value && !!quote.value && walletExchangeEnabled(settings.value, quote.value.direction),
)
useFlowerMarketSettingsRefresh(load)

async function load() {
  if (!active()) return
  const version = ++readVersion
  busy.value = true
  error.value = ''
  try {
    const [s, w] = await Promise.all([
      api.get('/api/flower-market/settings', { handleErrorLocally: true }),
      api.get('/api/flower-market/wallet', { handleErrorLocally: true }),
    ])
    if (active() && version === readVersion) {
      settings.value = marketData(s)
      wallet.value = marketData(w)
    }
  } catch (e) {
    if (active() && version === readVersion) {
      settings.value = null
      error.value = marketError(e)
    }
  } finally {
    if (active() && version === readVersion) busy.value = false
  }
}

async function loadHistory() {
  if (!active()) return
  const version = ++historyVersion
  historyBusy.value = true
  historyError.value = ''
  try {
    const data = marketData<any>(
      await api.get('/api/flower-market/wallet/history', {
        params: { page: page.value, limit: 20 },
        handleErrorLocally: true,
      }),
    )
    if (active() && version === historyVersion) {
      if (!Array.isArray(data.items)) throw new Error('果贸币流水格式异常')
      history.value = data.items
      total.value = data.pagination.total
    }
  } catch (e) {
    if (active() && version === historyVersion) historyError.value = marketError(e)
  } finally {
    if (active() && version === historyVersion) historyBusy.value = false
  }
}

async function preview() {
  if (
    !active() ||
    writing.value ||
    pending.value ||
    !directionEnabled.value ||
    !integerInput(lots.value)
  ) {
    return
  }
  writing.value = true
  error.value = ''
  const input = { direction: direction.value, lots: lots.value }
  try {
    const data = marketData<ExchangeQuote>(
      await api.post('/api/flower-market/exchange/preview', input, { handleErrorLocally: true }),
    )
    if (active()) {
      quote.value = data
      submitError.value = ''
      modal.value = true
    }
  } catch (e) {
    if (active()) error.value = marketError(e)
  } finally {
    if (active()) writing.value = false
  }
}

function showPending() {
  if (!pending.value) return
  quote.value = pending.value.body as unknown as ExchangeQuote
  modal.value = true
}

function clearPending() {
  pending.value = null
  try {
    sessionStorage.removeItem(pendingKey(ownerId, 'exchange'))
  } catch {
    success.value = '兑换已核对，但会话存储无法清除；刷新后可再次核对原请求。'
  }
}

async function finish() {
  clearPending()
  modal.value = false
  success.value = '兑换已由服务器确认。'
  await Promise.all([
    load(),
    loadHistory(),
    active() ? updateUserBalance() : Promise.resolve(false),
  ])
}

async function submit() {
  if (writing.value || !quote.value || !active()) return
  if (!quoteDirectionEnabled.value) {
    submitError.value = '当前兑换暂未开放，请等待管理员开启；原请求仍可核对。'
    return
  }
  writing.value = true
  submitError.value = ''
  try {
    if (!pending.value) {
      const q = quote.value
      const candidate: PendingMarketWrite = {
        ownerId,
        requestId: crypto.randomUUID(),
        kind: 'exchange',
        body: {
          direction: q.direction,
          lots: q.lots,
          settingsVersion: q.settingsVersion,
          points: q.points,
          coins: q.coins,
          pointsAfter: q.pointsAfter,
          availableCoinsAfter: q.availableCoinsAfter,
        },
        summary: `${q.points}点配额 ↔ ${coinText(q.coins)}果贸币`,
      }
      persistPending(sessionStorage, candidate)
      pending.value = candidate
    }
    const p = pending.value
    marketData(
      await api.post(
        '/api/flower-market/exchange',
        {
          direction: p.body.direction,
          lots: p.body.lots,
          settingsVersion: p.body.settingsVersion,
          requestId: p.requestId,
        },
        { handleErrorLocally: true },
      ),
    )
    if (active()) await finish()
  } catch (e) {
    if (active()) {
      submitError.value = marketError(e)
      if (!isUnknownWrite(e)) {
        clearPending()
        modal.value = false
        error.value = submitError.value
      } else {
        error.value = '兑换结果待核对，请核对原请求，不要重复创建。'
      }
    }
  } finally {
    if (active()) writing.value = false
  }
}

async function checkPending() {
  if (!pending.value || writing.value || !active()) return
  writing.value = true
  error.value = ''
  try {
    marketData(
      await api.get(`/api/flower-market/exchange/requests/${pending.value.requestId}`, {
        handleErrorLocally: true,
      }),
    )
    if (active()) await finish()
  } catch (e) {
    if (active()) error.value = marketError(e) + '；原请求仍保留，可稍后核对或查看原请求。'
  } finally {
    if (active()) writing.value = false
  }
}

const historyLabel = (type: string) =>
  (
    ({
      exchange_in: '配额兑换果贸币',
      exchange_out: '果贸币兑回配额',
      escrow: '订单额度托管',
      refund: '订单款项退还',
      purchase: '购果支出',
      sale: '售果收入',
      kick_payment: '顶号责任付款',
      kick_income: '顶号责任结算收入',
      liability_payment: '责任结算付款',
      liability_income: '责任结算收入',
      platform_fee: '交易手续费',
    }) as Record<string, string>
  )[type] ||
  type ||
  '余额变动'

onMounted(() => {
  try {
    pending.value = readPending(sessionStorage, ownerId, 'exchange')
  } catch (e) {
    success.value = marketError(e)
  }
  void load()
  void loadHistory()
})
onBeforeUnmount(() => {
  readVersion++
  historyVersion++
})
</script>
<style scoped>
.wallet-brand{display:flex;align-items:center;gap:13px}.wallet-brand h1{font-size:26px;font-weight:650;letter-spacing:.02em}.wallet-mark{display:grid;place-items:center;width:44px;height:44px;border-radius:13px;background:var(--market-forest,#173e33);color:#d7f3db;transform:rotate(-5deg);flex-shrink:0}.wallet-mark svg{width:26px;height:26px}.wallet-exchange>p{max-width:72ch;margin:13px 0;font-size:13px}.wallet-exchange .chip-row{padding:3px;border-radius:9px;background:#e7f0e9;width:fit-content;gap:3px}.wallet-exchange .chip{border:0;background:transparent;font-size:13px}.wallet-exchange .chip.active{background:#fff;color:var(--market-jade,#007f58);box-shadow:0 1px 4px #173e3310}.wallet-exchange form{max-width:600px}.wallet-ledger .market-history-row>div:first-child{flex:1;min-width:0}.wallet-ledger .market-history-row>div:last-child{flex-shrink:0}.wallet-ledger .market-history-row b{font-size:19px;font-weight:600;color:var(--market-jade,#007f58)}.wallet-ledger .market-history-row p{color:var(--market-muted,#62786c)}
@media(max-width:500px){.wallet-brand{gap:10px}.wallet-mark{width:36px;height:36px;border-radius:11px}.wallet-mark svg{width:23px;height:23px}.wallet-brand h1{font-size:23px}.wallet-brand p{max-width:20em}.wallet-heading{align-items:center}.wallet-heading>.button{font-size:11px}.wallet-exchange>p{font-size:12px}.wallet-ledger .market-history-row>div:last-child{width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px}.wallet-ledger .market-history-row>div:last-child small{margin:0;text-align:right}.wallet-ledger .market-history-row b{font-size:17px}}
@media(max-width:500px){
.wallet-page.flower-market-surface .market-wallet-grid{grid-template-columns:1fr;padding:0 12px}
.wallet-page.flower-market-surface .market-wallet-grid>.panel{display:grid;grid-template-columns:max-content minmax(0,1fr);align-items:center;gap:2px 12px;padding:12px 0;border-right:0;border-bottom:1px solid var(--market-line,#d6e5dc)}
.wallet-page.flower-market-surface .market-wallet-grid>.panel:last-child{border-bottom:0}
.wallet-page.flower-market-surface .market-wallet-grid .market-number{min-width:0;margin:0;text-align:right;font-size:21px;font-variant-numeric:tabular-nums}
.wallet-page.flower-market-surface .market-wallet-grid small{grid-column:1 / -1;font-size:10px}
.wallet-ledger .market-history-row>div:last-child{flex-wrap:wrap}
.wallet-ledger .market-history-row>div:last-child b{flex-shrink:0;white-space:nowrap}
.wallet-ledger .market-history-row>div:last-child small{flex:1;min-width:140px}
}
</style>
