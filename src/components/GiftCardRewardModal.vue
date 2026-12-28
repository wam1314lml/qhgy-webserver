<template>
  <a-modal
    :open="open && !!card"
    :footer="null"
    centered
    :width="440"
    :z-index="3200"
    :body-style="{ padding: 0 }"
    wrap-class-name="gift-card-reward-modal-wrap"
    @cancel="emit('close')"
  >
    <div v-if="card" class="gift-modal-shell" :class="themeClass">
      <div class="gift-modal-hero">
        <div class="gift-hero-ring gift-hero-ring-a" aria-hidden="true" />
        <div class="gift-hero-ring gift-hero-ring-b" aria-hidden="true" />
        <div class="gift-hero-badge">🎁 主卡兑换成功 · 额外赠礼</div>
        <h3 class="gift-hero-title">恭喜获赠一张闺蜜福利卡</h3>
        <p class="gift-hero-sub">主卡{{ unit === '点' ? '点数' : unit }}已到账，专属附属副卡已自动发放到您的账户</p>
      </div>

      <div class="gift-modal-body">
        <div class="gift-voucher">
          <div class="gift-voucher-top">
            <span class="gift-voucher-label">{{ displayLabel }}</span>
            <span class="gift-voucher-points">+{{ card.points }} {{ unit }}</span>
          </div>

          <div class="gift-code-box">
            <code class="gift-code-value">{{ card.code }}</code>
            <button
              type="button"
              class="gift-code-copy"
              :class="{ copied }"
              @click="handleCopy"
            >
              {{ copied ? '已复制 ✓' : '复制' }}
            </button>
          </div>

          <div class="gift-policy-row">
            <span class="gift-policy-pill">{{ policyText }}</span>
          </div>
          <p v-if="Number(card.use_policy) === 4 && card.transfer_fee_reason" class="gift-fee-reason">
            手续费说明：{{ card.transfer_fee_reason }}
          </p>
        </div>

        <div v-if="lotteryTickets > 0" class="gift-lottery-strip">
          <div class="gift-lottery-text">
            <strong>同时获赠 {{ lotteryTickets }} 次充值转盘抽奖机会</strong>
            <span>前往上方「福利」→「充值福利（限时）」即可参与抽奖</span>
          </div>
          <button type="button" class="gift-lottery-btn" @click="handleGoLottery">
            去抽奖 →
          </button>
        </div>

        <div class="gift-profile-tip" role="note">
          <span class="gift-tip-dot" aria-hidden="true">i</span>
          <div class="gift-tip-copy">
            <strong>卡密已保存至个人中心</strong>
            <p>关闭弹窗后，可随时在「个人中心 → {{ locationText }}」查看并复制这张卡密。</p>
          </div>
        </div>

        <div class="gift-modal-actions">
          <button type="button" class="gift-btn-primary" @click="handleCopy">
            {{ copied ? '卡密已复制 ✓' : '复制副卡卡密' }}
          </button>
          <button type="button" class="gift-btn-secondary" @click="emit('close')">
            我知道了
          </button>
        </div>
      </div>
    </div>
  </a-modal>
</template>

<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { message } from 'ant-design-vue'

export interface IssuedWelfareCard {
  id?: number
  code: string
  label?: string
  points: number
  use_policy?: number
  transfer_fee?: number
  transfer_fee_reason?: string | null
}

const props = withDefaults(
  defineProps<{
    open: boolean
    card: IssuedWelfareCard | null
    unit?: string
    locationText?: string
    themePreset?: 'sea-salt' | 'jade' | 'purple' | 'dynamic'
    lotteryTickets?: number
  }>(),
  {
    unit: '配额',
    locationText: '福利卡与卡密兑换',
    themePreset: 'sea-salt',
    lotteryTickets: 0,
  },
)

const emit = defineEmits<{
  close: []
  'go-lottery': []
}>()

const copied = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | undefined

const themeClass = computed(() => `theme-${props.themePreset}`)

const displayLabel = computed(() => {
  const raw = String(props.card?.label || '闺蜜福利卡').trim()
  return props.unit === '配额' ? raw.replace(/点数/g, '配额') : raw
})

const policyText = computed(() => {
  const policy = Number(props.card?.use_policy || 1)
  const fee = Number(props.card?.transfer_fee || 0)
  return (
    {
      1: '无绑定 · 任何人均可使用',
      2: '仅限本人使用（收卡人）',
      3: '仅限他人使用 · 可发给闺蜜/好友兑换',
      4: `本人使用扣 ${fee} ${props.unit}手续费 · 他人免费兑换`,
    }[policy] || '无绑定 · 任何人均可使用'
  )
})

async function handleCopy() {
  const code = props.card?.code
  if (!code) return
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(code)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = code
      textarea.style.position = 'fixed'
      textarea.style.left = '-9999px'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    copied.value = true
    message.success('福利卡密已复制，可发给好友或稍后使用')
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copied.value = false
    }, 2400)
  } catch {
    message.warning('复制失败，请长按卡密手动复制')
  }
}

function handleGoLottery() {
  emit('close')
  emit('go-lottery')
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) copied.value = false
  },
)

onBeforeUnmount(() => {
  if (copyTimer) clearTimeout(copyTimer)
})
</script>

<style scoped>
.gift-modal-shell {
  --gm-primary: var(--theme-primary, #287eae);
  --gm-primary-dark: var(--theme-primary-dark, #1c5f86);
  --gm-primary-rgb: var(--theme-primary-rgb, 40, 126, 174);
  --gm-gradient: var(--theme-btn-gradient, linear-gradient(135deg, #287eae 0%, #1d5d84 100%));
  --gm-surface: #ffffff;
  --gm-ink: #1e293b;
  --gm-muted: #64748b;
  overflow: hidden;
  border-radius: 14px;
  background: var(--gm-surface);
  color: var(--gm-ink);
}

.gift-modal-shell.theme-sea-salt {
  --gm-primary: #287eae;
  --gm-primary-dark: #1d5d84;
  --gm-primary-rgb: 40, 126, 174;
  --gm-gradient: linear-gradient(135deg, #2b89bc 0%, #236a95 55%, #1d5478 100%);
  --gm-ink: #263d4b;
  --gm-muted: #5d7482;
}

.gift-modal-shell.theme-jade {
  --gm-primary: var(--theme-primary, #15776c);
  --gm-primary-dark: var(--theme-primary-dark, #114f49);
  --gm-primary-rgb: var(--theme-primary-rgb, 18, 103, 93);
  --gm-gradient: linear-gradient(135deg, #178074 0%, #12675d 55%, #114f49 100%);
  --gm-surface: var(--paper, #fffefa);
  --gm-ink: var(--ink, #173e40);
  --gm-muted: var(--muted, #617674);
}

.gift-modal-shell.theme-purple {
  --gm-primary: var(--theme-primary, #667eea);
  --gm-primary-dark: var(--theme-primary-dark, #764ba2);
  --gm-primary-rgb: var(--theme-primary-rgb, 102, 126, 234);
  --gm-gradient: var(--theme-btn-gradient, linear-gradient(135deg, #667eea 0%, #764ba2 100%));
}

.gift-modal-shell.theme-dynamic {
  --gm-primary: var(--theme-primary, #667eea);
  --gm-primary-dark: var(--theme-primary-dark, #764ba2);
  --gm-primary-rgb: var(--theme-primary-rgb, 102, 126, 234);
  --gm-gradient: var(--theme-btn-gradient, linear-gradient(135deg, var(--theme-primary, #667eea) 0%, var(--theme-primary-dark, #764ba2) 100%));
}

.gift-modal-hero {
  position: relative;
  overflow: hidden;
  padding: 26px 24px 22px;
  background: var(--gm-gradient);
  color: #ffffff;
  text-align: center;
}

.gift-hero-ring {
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
  pointer-events: none;
}

.gift-hero-ring-a {
  width: 140px;
  height: 140px;
  top: -54px;
  right: -36px;
}

.gift-hero-ring-b {
  width: 96px;
  height: 96px;
  bottom: -42px;
  left: -24px;
}

.gift-hero-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.28);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.gift-hero-title {
  position: relative;
  margin: 12px 0 6px;
  font-size: 21px;
  font-weight: 700;
  line-height: 1.3;
  color: #ffffff;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.14);
}

.theme-jade .gift-hero-title {
  font-family: var(--title, 'STSong', 'Songti SC', 'SimSun', serif);
  letter-spacing: 0.04em;
}

.gift-hero-sub {
  position: relative;
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.88);
}

.gift-modal-body {
  padding: 20px 22px 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.gift-voucher {
  position: relative;
  padding: 16px;
  border-radius: 12px;
  background: rgba(var(--gm-primary-rgb), 0.05);
  border: 1.5px dashed rgba(var(--gm-primary-rgb), 0.36);
}

.gift-voucher-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.gift-voucher-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--gm-ink);
  min-width: 0;
  overflow-wrap: anywhere;
}

.gift-voucher-points {
  flex-shrink: 0;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--gm-primary);
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.14);
}

.gift-code-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid rgba(var(--gm-primary-rgb), 0.22);
  box-shadow: 0 2px 8px rgba(var(--gm-primary-rgb), 0.06);
}

.gift-code-value {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--gm-primary-dark);
  user-select: all;
  word-break: break-all;
}

.gift-code-copy {
  flex-shrink: 0;
  padding: 5px 12px;
  border-radius: 7px;
  border: 1px solid rgba(var(--gm-primary-rgb), 0.35);
  background: rgba(var(--gm-primary-rgb), 0.08);
  color: var(--gm-primary-dark);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.gift-code-copy:hover {
  background: rgba(var(--gm-primary-rgb), 0.16);
}

.gift-code-copy.copied {
  border-color: #16a34a;
  background: #dcfce7;
  color: #15803d;
}

.gift-policy-row {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.gift-policy-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 6px;
  background: rgba(var(--gm-primary-rgb), 0.1);
  color: var(--gm-primary-dark);
  font-size: 12px;
  font-weight: 500;
}

.gift-fee-reason {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--gm-muted);
  line-height: 1.5;
}

.gift-lottery-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fffbeb;
  border: 1px solid #fde68a;
}

.gift-lottery-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.gift-lottery-text strong {
  font-size: 13px;
  color: #92400e;
}

.gift-lottery-text span {
  font-size: 12px;
  color: #b45309;
  line-height: 1.45;
}

.gift-lottery-btn {
  flex-shrink: 0;
  padding: 5px 10px;
  border-radius: 7px;
  border: none;
  background: #d97706;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.gift-lottery-btn:hover {
  background: #b45309;
}

.gift-profile-tip {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 13px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.theme-jade .gift-profile-tip {
  background: var(--jade, #e7f4ee);
  border-color: var(--line, #d8e5df);
}

.gift-tip-dot {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  border-radius: 50%;
  background: var(--gm-primary);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.gift-tip-copy strong {
  display: block;
  font-size: 13px;
  color: var(--gm-ink);
  margin-bottom: 2px;
}

.gift-tip-copy p {
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--gm-muted);
}

.gift-modal-actions {
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: 10px;
  margin-top: 2px;
}

.gift-btn-primary,
.gift-btn-secondary {
  height: 40px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.gift-btn-primary {
  border: none;
  background: var(--gm-gradient);
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(var(--gm-primary-rgb), 0.28);
}

.gift-btn-primary:hover {
  filter: brightness(1.05);
  transform: translateY(-1px);
}

.gift-btn-secondary {
  border: 1px solid rgba(var(--gm-primary-rgb), 0.25);
  background: transparent;
  color: var(--gm-ink);
}

.gift-btn-secondary:hover {
  background: rgba(var(--gm-primary-rgb), 0.06);
}

@media (max-width: 480px) {
  .gift-modal-hero {
    padding: 22px 18px 18px;
  }
  .gift-hero-title {
    font-size: 19px;
  }
  .gift-modal-body {
    padding: 16px;
  }
  .gift-code-value {
    font-size: 14px;
    letter-spacing: 0.04em;
  }
  .gift-modal-actions {
    grid-template-columns: 1fr;
  }
}
</style>

<style>
.gift-card-reward-modal-wrap .ant-modal-content {
  padding: 0;
  overflow: hidden;
  border-radius: 14px;
}

.gift-card-reward-modal-wrap .ant-modal-close {
  top: 14px;
  right: 14px;
  color: rgba(255, 255, 255, 0.88);
  border-radius: 50%;
  transition: background 0.2s ease, color 0.2s ease;
}

.gift-card-reward-modal-wrap .ant-modal-close:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.18);
}
</style>
