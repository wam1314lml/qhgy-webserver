<template>
  <a-drawer
    :open="open"
    :width="drawerWidth"
    placement="right"
    :destroy-on-close="false"
    :title="drawerTitle"
    @close="emit('close')"
  >
    <template #extra>
      <a-button size="small" :loading="loading" :disabled="!activeCardId" @click="loadRedeemer">
        <ReloadOutlined /> 刷新
      </a-button>
    </template>

    <a-spin :spinning="loading">
      <a-alert
        v-if="loadError"
        type="error"
        show-icon
        :message="loadError"
        style="margin-bottom: 14px"
      />

      <!-- 1. 卡密摘要 -->
      <div v-if="cardInfo" class="cr-section cr-card-summary">
        <div class="cr-summary-row">
          <div class="cr-code-wrap">
            <span class="cr-code-label">卡密</span>
            <code class="cr-code-text">{{ cardInfo.code }}</code>
            <a-tag :color="cardInfo.type === 'welfare' ? 'green' : 'blue'">
              {{ cardInfo.type === 'welfare' ? '福利卡' : '管理员卡' }}
            </a-tag>
          </div>
          <div class="cr-summary-meta">
            <span>{{ cardInfo.label || '未命名' }}</span>
            <span>·</span>
            <span>{{ cardInfo.points }} 点</span>
            <template v-if="cardInfo.used_at">
              <span>·</span>
              <span>兑换于 {{ cardInfo.used_at }}</span>
            </template>
          </div>
        </div>
      </div>

      <!-- 来源主卡（当前查看的是闺蜜副卡时，支持一键返回操作主卡兑换人） -->
      <div v-if="parentMainCard" class="cr-section cr-parent-box">
        <div class="cr-linked-item">
          <div class="cr-linked-left">
            <a-tag color="blue">来源闺蜜主卡</a-tag>
            <code class="cr-mini-code">{{ parentMainCard.code }}</code>
            <span>{{ parentMainCard.points }} 点</span>
            <span v-if="parentMainCard.used_by_username" class="cr-linked-user">
              主卡兑换人：<strong>{{ parentMainCard.used_by_username }}</strong>
              <a-tag
                v-if="parentMainCard.used_by_status && parentMainCard.used_by_status !== 'active'"
                color="red"
                style="margin-left: 4px"
              >
                已封禁
              </a-tag>
            </span>
          </div>
          <a-button
            size="small"
            type="primary"
            ghost
            @click="switchCard(parentMainCard.id)"
          >
            ← 返回操作主卡兑换人
          </a-button>
        </div>
      </div>

      <!-- 关联附属福利卡（闺蜜副卡溯源：查看是否兑换、兑换人，并支持直接销毁未兑副卡或切换操作副卡兑换人） -->
      <div v-if="linkedWelfareCards.length > 0" class="cr-section cr-linked-box">
        <div class="cr-linked-title">关联闺蜜副卡（主卡兑换自动生成）</div>
        <div
          v-for="wc in linkedWelfareCards"
          :key="wc.id"
          class="cr-linked-item"
        >
          <div class="cr-linked-left">
            <code class="cr-mini-code">{{ wc.code }}</code>
            <a-tag color="purple">{{ wc.points }} 点</a-tag>
            <a-tag :color="wc.status === 'used' ? 'blue' : wc.status === 'unused' ? 'green' : 'red'">
              {{ wc.status === 'used' ? '已兑换' : wc.status === 'unused' ? '未兑换' : '已销毁' }}
            </a-tag>
            <span v-if="wc.used_by_username" class="cr-linked-user">
              副卡兑换人：<strong>{{ wc.used_by_username }}</strong>
              <span v-if="redeemer && Number(wc.used_by_user_id) === redeemer.id" class="cr-same-tag">（同主卡兑换人）</span>
              <a-tag v-if="wc.used_by_status && wc.used_by_status !== 'active'" color="red" style="margin-left: 4px">
                已封禁
              </a-tag>
              <span v-if="wc.used_at" class="cr-linked-time">· {{ wc.used_at }}</span>
            </span>
            <span v-else-if="wc.status === 'unused'" class="cr-linked-user">尚未兑换（可立即销毁防继续使用）</span>
          </div>
          <div class="cr-linked-actions">
            <a-button
              v-if="wc.used_by_user_id"
              size="small"
              type="primary"
              ghost
              @click="switchCard(wc.id)"
            >
              操作副卡兑换人 →
            </a-button>
            <a-popconfirm
              v-else-if="wc.status === 'unused'"
              title="确定立即销毁该未兑换的闺蜜副卡？销毁后无法再被任何人兑换。"
              ok-text="确定销毁"
              cancel-text="取消"
              ok-type="danger"
              :disabled="!!destroyingWelfareIds[wc.id]"
              @confirm="destroyWelfareCard(wc)"
            >
              <a-button
                size="small"
                danger
                :loading="!!destroyingWelfareIds[wc.id]"
                :disabled="!!destroyingWelfareIds[wc.id]"
              >
                销毁副卡
              </a-button>
            </a-popconfirm>
          </div>
        </div>
      </div>

      <!-- 尚未兑换 -->
      <a-empty
        v-if="!loading && cardInfo && !redeemer"
        description="该卡密尚未被兑换，暂无兑换人信息"
        style="margin: 40px 0"
      />

      <template v-if="redeemer">
        <!-- 2. 兑换网页账户信息 & 封禁操作 -->
        <div class="cr-section cr-user-box" :class="{ 'is-banned': redeemer.is_banned }">
          <div class="cr-user-head">
            <div class="cr-user-identity">
              <div class="cr-user-name-line">
                <span class="cr-user-name">{{ redeemer.username }}</span>
                <a-tag :color="redeemer.is_banned ? 'error' : 'success'">
                  {{ redeemer.is_banned ? '已封禁' : '正常' }}
                </a-tag>
                <a-tag color="default">{{ redeemer.role }}</a-tag>
                <span class="cr-user-id">ID: {{ redeemer.id }}</span>
              </div>
              <div class="cr-user-sub">
                <span>邮箱：{{ redeemer.email || '-' }}</span>
                <span>余额：<strong>{{ redeemer.points }}</strong></span>
                <span v-if="redeemer.last_login">最近登录：{{ redeemer.last_login }}</span>
              </div>
            </div>

            <div class="cr-user-actions">
              <a-button
                danger
                :loading="pointsBusy"
                @click="openPointsModal"
              >
                扣配额
              </a-button>
              <a-button
                v-if="!redeemer.is_banned"
                danger
                type="primary"
                :disabled="!redeemer.can_ban"
                :loading="banBusy"
                @click="openBanModal(true)"
              >
                封禁网站用户
              </a-button>
              <a-popconfirm
                v-else
                :title="`确定解封网站用户「${redeemer.username}」并恢复登录？`"
                ok-text="确定解封"
                cancel-text="取消"
                @confirm="submitBanStatus(false)"
              >
                <a-button
                  type="primary"
                  :disabled="!redeemer.can_ban"
                  :loading="banBusy"
                >
                  解封网站用户
                </a-button>
              </a-popconfirm>
            </div>
          </div>
          <div v-if="!redeemer.can_ban" class="cr-ban-note">
            管理员 / 协管或当前登录账号不可在此封禁
          </div>
        </div>

        <!-- 3. 网页账户下的游戏账号（绿色卡片） -->
        <div class="cr-accounts-header">
          <div class="cr-accounts-title">
            <span>网页账户下游戏账号</span>
            <a-tag color="green">有效绿卡 {{ validAccountCount }} / {{ gameAccounts.length }}</a-tag>
          </div>
          <span class="cr-accounts-tip">增删时间立即生效，扣时原因将展示在用户个人中心</span>
        </div>

        <!-- 调时原因（写入用户个人中心操作历史） -->
        <div v-if="gameAccounts.length > 0" class="cr-section cr-reason-box">
          <div class="cr-reason-header">
            <span class="cr-reason-label">本次调时原因（扣除/缩短时间必填，将展示在用户个人中心「操作历史」）</span>
          </div>
          <a-input
            v-model:value="adjustReason"
            :maxlength="120"
            allow-clear
            placeholder="例如：卡密退款追回、异常订单扣除、售后补发时长"
          />
          <div class="cr-reason-chips">
            <button
              v-for="preset in quickReasonPresets"
              :key="preset"
              type="button"
              class="cr-reason-chip"
              :class="{ active: adjustReason === preset }"
              @click="adjustReason = preset"
            >
              {{ preset }}
            </button>
          </div>
        </div>

        <a-empty
          v-if="gameAccounts.length === 0"
          description="该网站用户暂未绑定任何游戏账号"
          style="margin: 28px 0"
        />

        <div v-else class="cr-green-cards">
          <div
            v-for="acc in gameAccounts"
            :key="acc.id"
            class="cr-green-card"
            :class="{ 'is-valid': acc.is_valid, 'is-expired': !acc.is_valid }"
          >
            <div class="cr-gc-top">
              <div class="cr-gc-title-wrap">
                <div class="cr-gc-name-line">
                  <span class="cr-gc-status-dot" />
                  <strong class="cr-gc-nickname">{{ acc.nickname || acc.username || `账号 #${acc.id}` }}</strong>
                  <a-tag v-if="acc.server_name" color="cyan" class="cr-gc-tag">{{ acc.server_name }}</a-tag>
                  <a-tag v-if="acc.slot_id !== null && acc.slot_id !== undefined" color="default" class="cr-gc-tag">
                    槽位 {{ acc.slot_id }}
                  </a-tag>
                </div>
                <div class="cr-gc-sub">
                  <span v-if="acc.username">账号：{{ acc.username }}</span>
                  <span v-if="acc.uid">UID：{{ acc.uid }}</span>
                  <span v-if="acc.script_id">脚本ID：{{ acc.script_id }}</span>
                  <span>ID：{{ acc.id }}</span>
                </div>
              </div>
              <a-tag :color="acc.is_valid ? 'success' : 'error'" class="cr-gc-state-badge">
                {{ acc.is_valid ? '有效绿卡' : (acc.expire_time ? '已过期' : '未激活') }}
              </a-tag>
            </div>

            <div class="cr-gc-expire-bar">
              <div>
                <span class="cr-gc-expire-label">到期时间：</span>
                <strong class="cr-gc-expire-value">{{ acc.expire_time || '未分配' }}</strong>
              </div>
              <span class="cr-gc-remaining" :class="{ 'is-valid': acc.is_valid }">
                {{ formatRemaining(acc) }}
              </span>
            </div>

            <!-- 快捷增删时间 -->
            <div class="cr-gc-quick-row">
              <span class="cr-op-label">快捷增删：</span>
              <div class="cr-op-buttons">
                <a-button
                  v-for="btn in quickAddButtons"
                  :key="btn.label"
                  size="small"
                  class="cr-btn-add"
                  :loading="isAccountBusy(acc.id)"
                  :disabled="isAccountBusy(acc.id)"
                  @click="adjustDelta(acc, btn.hours)"
                >
                  {{ btn.label }}
                </a-button>
                <a-button
                  v-for="btn in quickSubButtons"
                  :key="btn.label"
                  size="small"
                  danger
                  :loading="isAccountBusy(acc.id)"
                  :disabled="isAccountBusy(acc.id)"
                  @click="adjustDelta(acc, btn.hours)"
                >
                  {{ btn.label }}
                </a-button>
              </div>
            </div>

            <!-- 自定义增删时间 -->
            <div class="cr-gc-custom-row">
              <a-select
                v-model:value="getDraft(acc).direction"
                size="small"
                style="width: 74px"
                :disabled="isAccountBusy(acc.id)"
              >
                <a-select-option value="add">增加</a-select-option>
                <a-select-option value="sub">减少</a-select-option>
              </a-select>
              <a-input-number
                v-model:value="getDraft(acc).amount"
                size="small"
                :min="1"
                :max="3650"
                :precision="0"
                style="width: 82px"
                :disabled="isAccountBusy(acc.id)"
              />
              <a-select
                v-model:value="getDraft(acc).unit"
                size="small"
                style="width: 68px"
                :disabled="isAccountBusy(acc.id)"
              >
                <a-select-option value="hours">小时</a-select-option>
                <a-select-option value="days">天</a-select-option>
              </a-select>
              <a-button
                size="small"
                type="primary"
                :loading="isAccountBusy(acc.id)"
                :disabled="isAccountBusy(acc.id)"
                @click="applyCustomDelta(acc)"
              >
                应用
              </a-button>

              <span class="cr-divider-dot" />

              <a-button
                size="small"
                :disabled="isAccountBusy(acc.id)"
                @click="openExactModal(acc)"
              >
                指定时间
              </a-button>
              <a-popconfirm
                title="确定将该游戏账号设为立即过期？脚本将停止运行。"
                ok-text="确定过期"
                cancel-text="取消"
                ok-type="danger"
                :disabled="isAccountBusy(acc.id)"
                @confirm="expireNow(acc)"
              >
                <a-button
                  size="small"
                  danger
                  type="dashed"
                  :loading="isAccountBusy(acc.id)"
                  :disabled="isAccountBusy(acc.id)"
                >
                  立即过期
                </a-button>
              </a-popconfirm>
            </div>
          </div>
        </div>
      </template>
    </a-spin>

    <!-- 指定精确到期时间 Modal -->
    <a-modal
      v-model:open="exactModalOpen"
      title="指定精确到期时间"
      :confirm-loading="exactTarget ? isAccountBusy(exactTarget.id) : false"
      ok-text="确认修改"
      cancel-text="取消"
      @ok="submitExactTime"
    >
      <div v-if="exactTarget" class="cr-modal-hint">
        游戏账号：<strong>{{ exactTarget.nickname || exactTarget.username || `#${exactTarget.id}` }}</strong>
        <span v-if="exactTarget.server_name">（{{ exactTarget.server_name }}）</span>
      </div>
      <a-form layout="vertical">
        <a-form-item label="新的到期时间（格式：YYYY-MM-DD HH:mm:ss）" required>
          <a-input
            v-model:value="exactTimeInput"
            placeholder="例如：2027-01-31 23:59:59"
          />
          <div class="cr-modal-subhint">支持直接修改日期与时分秒（2000~2037 年）。</div>
        </a-form-item>
        <a-form-item label="调整原因（缩短时间时必填，将展示在用户个人中心）">
          <a-input
            v-model:value="adjustReason"
            :maxlength="120"
            allow-clear
            placeholder="例如：卡密退款追回、人工核对调整"
          />
          <div class="cr-reason-chips" style="margin-top: 8px">
            <button
              v-for="preset in quickReasonPresets"
              :key="preset"
              type="button"
              class="cr-reason-chip"
              :class="{ active: adjustReason === preset }"
              @click="adjustReason = preset"
            >
              {{ preset }}
            </button>
          </div>
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 扣时原因必填弹窗（未提前填写原因时自动弹出） -->
    <a-modal
      v-model:open="deductReasonModalOpen"
      title="请填写扣时原因（将展示在用户个人中心）"
      ok-text="确认扣除"
      cancel-text="取消"
      :ok-button-props="{ danger: true }"
      :confirm-loading="pendingDeduct ? isAccountBusy(pendingDeduct.acc.id) : false"
      @ok="confirmPendingDeduct"
      @cancel="pendingDeduct = null"
    >
      <a-alert
        type="warning"
        show-icon
        style="margin-bottom: 12px"
        :message="pendingDeduct ? `即将对「${pendingDeduct.acc.nickname || pendingDeduct.acc.username || `#${pendingDeduct.acc.id}`}」执行：${pendingDeduct.label}` : ''"
        description="填写的原因会同步记录到该用户的「个人中心 → 操作历史」中，方便用户知晓变动原因。"
      />
      <a-form layout="vertical">
        <a-form-item label="扣时原因" required>
          <a-input
            v-model:value="deductReasonDraft"
            :maxlength="120"
            allow-clear
            placeholder="请输入扣时原因，例如：卡密退款追回"
            @pressEnter="confirmPendingDeduct"
          />
          <div class="cr-reason-chips" style="margin-top: 8px">
            <button
              v-for="preset in quickReasonPresets"
              :key="preset"
              type="button"
              class="cr-reason-chip"
              :class="{ active: deductReasonDraft === preset }"
              @click="deductReasonDraft = preset"
            >
              {{ preset }}
            </button>
          </div>
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 扣除 / 补发兑换人配额 Modal -->
    <a-modal
      v-model:open="pointsModalOpen"
      :title="pointsForm.operation === 'add' ? '补发兑换人配额' : '扣除兑换人配额'"
      :ok-text="pointsForm.operation === 'add' ? '确认补发' : '确认扣除'"
      cancel-text="取消"
      :ok-button-props="{ danger: pointsForm.operation === 'deduct' }"
      :confirm-loading="pointsBusy"
      @ok="submitPointsAdjust"
    >
      <div v-if="redeemer" class="cr-points-summary">
        <span>用户：<strong>{{ redeemer.username }}</strong>（ID: {{ redeemer.id }}）</span>
        <span>当前余额：<strong class="cr-points-balance">{{ redeemer.points }}</strong></span>
        <span v-if="cardInfo">本卡面值：<strong>{{ cardInfo.points }}</strong></span>
      </div>
      <a-form layout="vertical">
        <a-form-item label="操作类型">
          <a-radio-group v-model:value="pointsForm.operation" button-style="solid">
            <a-radio-button value="deduct">扣除配额</a-radio-button>
            <a-radio-button value="add">补发配额</a-radio-button>
          </a-radio-group>
        </a-form-item>
        <a-form-item :label="pointsForm.operation === 'add' ? '补发配额数量' : '扣除配额数量'" required>
          <a-input-number
            v-model:value="pointsForm.points"
            :min="0.01"
            :max="1000000"
            :precision="2"
            :step="1"
            style="width: 100%"
            placeholder="请输入配额数量（最多两位小数）"
          />
          <div class="cr-points-quick-row">
            <a-button
              v-if="Number(cardInfo?.points) > 0"
              size="small"
              @click="pointsForm.points = Number(cardInfo.points)"
            >
              填入本卡额度（{{ cardInfo.points }}）
            </a-button>
            <a-button
              v-if="pointsForm.operation === 'deduct' && redeemer && Number(redeemer.points) > 0"
              size="small"
              danger
              @click="pointsForm.points = Number(redeemer.points)"
            >
              扣除全部余额（{{ redeemer.points }}）
            </a-button>
          </div>
          <div v-if="pointsPreviewText" class="cr-points-preview" :class="{ 'is-error': pointsExceedsBalance }">
            {{ pointsPreviewText }}
          </div>
        </a-form-item>
        <a-form-item label="调整原因（必填，将写入用户个人中心流水及后台日志）" required>
          <a-input
            v-model:value="pointsForm.reason"
            :maxlength="120"
            allow-clear
            placeholder="例如：卡密退款追回、副卡退款追回、异常卡密扣除"
            @pressEnter="submitPointsAdjust"
          />
          <div class="cr-reason-chips" style="margin-top: 8px">
            <button
              v-for="preset in pointsReasonPresets"
              :key="preset"
              type="button"
              class="cr-reason-chip"
              :class="{ active: pointsForm.reason === preset }"
              @click="pointsForm.reason = preset"
            >
              {{ preset }}
            </button>
          </div>
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 封禁网站用户二次确认 Modal -->
    <a-modal
      v-model:open="banModalOpen"
      title="确认封禁网站用户"
      ok-text="确认封禁"
      cancel-text="取消"
      :ok-button-props="{ danger: true }"
      :confirm-loading="banBusy"
      @ok="submitBanStatus(true)"
    >
      <a-alert
        type="warning"
        show-icon
        style="margin-bottom: 14px"
        :message="`封禁后，网站用户「${redeemer?.username || ''}」将立即无法登录和调用任何接口。`"
      />
      <a-form layout="vertical">
        <a-form-item label="封禁原因（选填，写入操作日志）">
          <a-input
            v-model:value="banReason"
            :maxlength="120"
            placeholder="例如：卡密退款追回、异常刷卡等"
          />
        </a-form-item>
      </a-form>
    </a-modal>
  </a-drawer>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue'
import { message } from 'ant-design-vue'
import { ReloadOutlined } from '@ant-design/icons-vue'
import axios from '../../utils/axios'

interface RedeemerUser {
  id: number
  username: string
  email: string
  role: string
  points: number
  status: string
  is_banned: boolean
  can_ban: boolean
  created_at: string | null
  last_login: string | null
}

interface RedeemerGameAccount {
  id: number
  user_id: number
  slot_id?: number | null
  username?: string
  nickname?: string
  server_id?: string
  server_name?: string
  uid?: string
  script_id?: string
  expire_time: string | null
  is_valid: boolean
  remaining_seconds: number | null
}

interface LinkedWelfareCard {
  id: number
  code: string
  label: string
  points: number
  status: string
  used_by_user_id: number | null
  used_by_username: string | null
  used_by_status?: string | null
  used_at: string | null
}

interface AccountDraft {
  direction: 'add' | 'sub'
  amount: number | null
  unit: 'hours' | 'days'
}

const props = defineProps<{
  open: boolean
  cardId: number | null
  token: string
}>()

const emit = defineEmits<{
  close: []
  'status-changed': [payload: { userId: number; status: string; isBanned: boolean }]
  'points-changed': [payload: { userId: number; oldPoints: number; newPoints: number }]
  'card-destroyed': [payload: { cardId: number }]
}>()

const quickAddButtons = [
  { label: '+1天', hours: 24 },
  { label: '+7天', hours: 24 * 7 },
  { label: '+30天', hours: 24 * 30 },
]
const quickSubButtons = [
  { label: '-1天', hours: -24 },
  { label: '-7天', hours: -24 * 7 },
  { label: '-30天', hours: -24 * 30 },
]
const quickReasonPresets = [
  '卡密退款追回',
  '异常订单扣除',
  '售后补发时长',
  '人工核对调整',
]
const pointsReasonPresets = [
  '卡密退款追回',
  '副卡退款追回',
  '异常卡密扣除',
  '人工核对调整',
]

const activeCardId = ref<number | null>(null)
const loading = ref(false)
const loadError = ref('')
const cardInfo = ref<any>(null)
const redeemer = ref<RedeemerUser | null>(null)
const gameAccounts = ref<RedeemerGameAccount[]>([])
const linkedWelfareCards = ref<LinkedWelfareCard[]>([])
const parentMainCard = ref<LinkedWelfareCard | null>(null)
const busyAccountIds = reactive<Record<number, boolean>>({})
const destroyingWelfareIds = reactive<Record<number, boolean>>({})
const drafts = reactive<Record<number, AccountDraft>>({})

const adjustReason = ref('')
const deductReasonModalOpen = ref(false)
const deductReasonDraft = ref('')
const pendingDeduct = ref<{
  acc: RedeemerGameAccount
  payload: { mode: 'delta' | 'set' | 'expire_now'; delta_hours?: number; expire_time?: string }
  label: string
} | null>(null)

const banModalOpen = ref(false)
const banReason = ref('')
const banBusy = ref(false)

const pointsModalOpen = ref(false)
const pointsBusy = ref(false)
const pointsForm = reactive<{
  operation: 'deduct' | 'add'
  points: number | null
  reason: string
}>({
  operation: 'deduct',
  points: null,
  reason: '',
})

const exactModalOpen = ref(false)
const exactTarget = ref<RedeemerGameAccount | null>(null)
const exactTimeInput = ref('')

let requestSeq = 0

const drawerWidth = computed(() => {
  if (typeof window !== 'undefined' && window.innerWidth < 760) return '100%'
  return 680
})

const drawerTitle = computed(() => {
  if (redeemer.value) return `兑换人账户管理 · ${redeemer.value.username}`
  if (cardInfo.value?.code) return `卡密定位 · ${cardInfo.value.code}`
  return '卡密兑换人定位与操作'
})

const validAccountCount = computed(() => gameAccounts.value.filter((a) => a.is_valid).length)

const pointsExceedsBalance = computed(() => {
  if (!redeemer.value || pointsForm.operation !== 'deduct') return false
  const val = Number(pointsForm.points)
  if (!Number.isFinite(val) || val <= 0) return false
  return Math.round(val * 100) > Math.round(Number(redeemer.value.points || 0) * 100)
})

const pointsPreviewText = computed(() => {
  if (!redeemer.value) return ''
  const val = Number(pointsForm.points)
  if (!Number.isFinite(val) || val <= 0) return ''
  const curCents = Math.round(Number(redeemer.value.points || 0) * 100)
  const deltaCents = Math.round(val * 100)
  if (pointsForm.operation === 'deduct') {
    if (deltaCents > curCents) {
      return `超出当前余额（剩余 ${redeemer.value.points}），无法扣除 ${val}`
    }
    return `扣除后预计余额：${Number(((curCents - deltaCents) / 100).toFixed(2))}`
  }
  return `补发后预计余额：${Number(((curCents + deltaCents) / 100).toFixed(2))}`
})

const authOptions = () => ({
  headers: { Authorization: `Bearer ${props.token}` },
  handleErrorLocally: true,
})

function isAccountBusy(id: number) {
  return Boolean(busyAccountIds[id])
}

function getDraft(acc: RedeemerGameAccount): AccountDraft {
  if (!drafts[acc.id]) {
    drafts[acc.id] = { direction: 'add', amount: 24, unit: 'hours' }
  }
  return drafts[acc.id]
}

function formatRemaining(acc: RedeemerGameAccount): string {
  if (!acc.expire_time) return '未分配时长'
  const sec = acc.remaining_seconds
  if (sec === null || !Number.isFinite(sec)) return acc.is_valid ? '有效中' : '已过期'
  if (sec <= 0) {
    const overdueDays = Math.floor(Math.abs(sec) / 86400)
    const overdueHours = Math.floor((Math.abs(sec) % 86400) / 3600)
    if (overdueDays > 0) return `已过期 ${overdueDays} 天`
    if (overdueHours > 0) return `已过期 ${overdueHours} 小时`
    return '刚刚过期'
  }
  const days = Math.floor(sec / 86400)
  const hours = Math.floor((sec % 86400) / 3600)
  const mins = Math.floor((sec % 3600) / 60)
  if (days > 0) return `剩余 ${days} 天 ${hours} 小时`
  if (hours > 0) return `剩余 ${hours} 小时 ${mins} 分钟`
  return `剩余 ${Math.max(1, mins)} 分钟`
}

async function loadRedeemer() {
  const id = activeCardId.value
  if (!id || !props.token) return
  const seq = ++requestSeq
  loading.value = true
  loadError.value = ''
  try {
    const { data } = await axios.get(`/api/card-key/admin/cards/${id}/redeemer`, authOptions())
    if (seq !== requestSeq) return
    if (!data?.success) throw new Error(data?.message || '定位兑换人失败')
    cardInfo.value = data.data?.card || null
    redeemer.value = data.data?.redeemer || null
    gameAccounts.value = Array.isArray(data.data?.game_accounts) ? data.data.game_accounts : []
    linkedWelfareCards.value = Array.isArray(data.data?.linked_welfare_cards) ? data.data.linked_welfare_cards : []
    parentMainCard.value = data.data?.parent_main_card || null
  } catch (err: any) {
    if (seq !== requestSeq) return
    loadError.value = err?.response?.data?.message || err?.message || '定位兑换人失败，请稍后重试'
    cardInfo.value = null
    redeemer.value = null
    gameAccounts.value = []
    linkedWelfareCards.value = []
    parentMainCard.value = null
  } finally {
    if (seq === requestSeq) loading.value = false
  }
}

function switchCard(nextCardId: number) {
  pointsModalOpen.value = false
  activeCardId.value = nextCardId
  void loadRedeemer()
}

async function destroyWelfareCard(wc: LinkedWelfareCard) {
  if (!wc?.id || destroyingWelfareIds[wc.id]) return
  destroyingWelfareIds[wc.id] = true
  try {
    const { data } = await axios.post(`/api/card-key/admin/destroy/${wc.id}`, {}, authOptions())
    if (!data?.success) throw new Error(data?.message || '销毁副卡失败')
    wc.status = 'destroyed'
    message.success(data.message || `已销毁闺蜜副卡 ${wc.code}`)
    emit('card-destroyed', { cardId: wc.id })
  } catch (err: any) {
    message.error(err?.response?.data?.message || err?.message || '销毁副卡失败')
    void loadRedeemer()
  } finally {
    delete destroyingWelfareIds[wc.id]
  }
}

async function postAdjustTime(
  acc: RedeemerGameAccount,
  payload: { mode: 'delta' | 'set' | 'expire_now'; delta_hours?: number; expire_time?: string; reason?: string }
) {
  const id = activeCardId.value
  if (!id || isAccountBusy(acc.id)) return false
  const finalReason = (payload.reason ?? adjustReason.value).trim()
  busyAccountIds[acc.id] = true
  try {
    const { data } = await axios.post(
      `/api/card-key/admin/cards/${id}/game-accounts/${acc.id}/adjust-time`,
      { ...payload, reason: finalReason },
      authOptions()
    )
    if (!data?.success) throw new Error(data?.message || '调整时间失败')
    acc.expire_time = data.data?.expire_time ?? acc.expire_time
    acc.is_valid = Boolean(data.data?.is_valid)
    acc.remaining_seconds = data.data?.remaining_seconds ?? acc.remaining_seconds
    const syncNote = data.data?.user_log_recorded ? '，原因已写入用户个人中心' : ''
    message.success(`${data.message || '时间调整成功'}${syncNote}`)
    return true
  } catch (err: any) {
    message.error(err?.response?.data?.message || err?.message || '调整时间失败')
    return false
  } finally {
    delete busyAccountIds[acc.id]
  }
}

function requestDeductOrRun(
  acc: RedeemerGameAccount,
  payload: { mode: 'delta' | 'set' | 'expire_now'; delta_hours?: number; expire_time?: string },
  label: string
) {
  if (adjustReason.value.trim()) {
    void postAdjustTime(acc, { ...payload, reason: adjustReason.value.trim() })
    return
  }
  deductReasonDraft.value = ''
  pendingDeduct.value = { acc, payload, label }
  deductReasonModalOpen.value = true
}

async function confirmPendingDeduct() {
  if (!pendingDeduct.value) return
  const reasonText = deductReasonDraft.value.trim()
  if (!reasonText) {
    message.warning('请填写扣时原因，将展示在用户个人中心')
    return
  }
  adjustReason.value = reasonText
  const { acc, payload } = pendingDeduct.value
  const ok = await postAdjustTime(acc, { ...payload, reason: reasonText })
  if (ok) {
    deductReasonModalOpen.value = false
    pendingDeduct.value = null
  }
}

function adjustDelta(acc: RedeemerGameAccount, deltaHours: number) {
  if (deltaHours < 0) {
    const absH = Math.abs(deltaHours)
    const label = absH % 24 === 0 ? `减少 ${absH / 24} 天` : `减少 ${absH} 小时`
    requestDeductOrRun(acc, { mode: 'delta', delta_hours: deltaHours }, label)
    return
  }
  void postAdjustTime(acc, { mode: 'delta', delta_hours: deltaHours })
}

function applyCustomDelta(acc: RedeemerGameAccount) {
  const draft = getDraft(acc)
  const amount = Number(draft.amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    message.warning('请输入大于 0 的时长数值')
    return
  }
  const baseHours = draft.unit === 'days' ? amount * 24 : amount
  const deltaHours = draft.direction === 'sub' ? -baseHours : baseHours
  if (deltaHours < 0) {
    const label = `减少 ${amount} ${draft.unit === 'days' ? '天' : '小时'}`
    requestDeductOrRun(acc, { mode: 'delta', delta_hours: deltaHours }, label)
    return
  }
  void postAdjustTime(acc, { mode: 'delta', delta_hours: deltaHours })
}

function openExactModal(acc: RedeemerGameAccount) {
  exactTarget.value = acc
  if (acc.expire_time) {
    exactTimeInput.value = acc.expire_time
  } else {
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    exactTimeInput.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`
  }
  exactModalOpen.value = true
}

async function submitExactTime() {
  if (!exactTarget.value) return
  const val = exactTimeInput.value.trim()
  if (!/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(?::\d{2})?$/.test(val)) {
    message.warning('请输入正确的时间格式：YYYY-MM-DD HH:mm:ss')
    return
  }
  const normalizedVal = val.length === 16 ? `${val}:00` : val
  const isShortening = Boolean(exactTarget.value.expire_time && normalizedVal < exactTarget.value.expire_time)
  if (isShortening && !adjustReason.value.trim()) {
    message.warning('缩短到期时间时请填写调整原因，将展示在用户个人中心')
    return
  }
  const ok = await postAdjustTime(exactTarget.value, {
    mode: 'set',
    expire_time: normalizedVal,
    reason: adjustReason.value.trim(),
  })
  if (ok) exactModalOpen.value = false
}

function expireNow(acc: RedeemerGameAccount) {
  requestDeductOrRun(acc, { mode: 'expire_now' }, '设为立即过期')
}

function openPointsModal() {
  if (!redeemer.value) return
  pointsForm.operation = 'deduct'
  const cardPts = Number(cardInfo.value?.points || 0)
  const userPts = Number(redeemer.value.points || 0)
  if (cardPts > 0 && userPts > 0) {
    pointsForm.points = Number(Math.min(cardPts, userPts).toFixed(2))
  } else {
    pointsForm.points = null
  }
  pointsForm.reason = ''
  pointsModalOpen.value = true
}

async function submitPointsAdjust() {
  const id = activeCardId.value
  if (!id || !redeemer.value || pointsBusy.value) return
  const amount = Number(pointsForm.points)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
    message.warning('请输入大于 0 的配额数量')
    return
  }
  if (pointsExceedsBalance.value) {
    message.warning(`用户当前余额不足（剩余 ${redeemer.value.points}），无法扣除 ${amount}`)
    return
  }
  const reason = pointsForm.reason.trim()
  if (!reason) {
    message.warning('请填写调整原因，将写入用户流水和后台日志')
    return
  }
  pointsBusy.value = true
  try {
    const { data } = await axios.post(
      `/api/card-key/admin/cards/${id}/redeemer/adjust-points`,
      {
        operation: pointsForm.operation,
        points: amount,
        reason,
      },
      authOptions()
    )
    if (!data?.success) throw new Error(data?.message || '调整配额失败')
    const oldPoints = Number(data.data?.old_points ?? redeemer.value.points)
    const newPoints = Number(data.data?.new_points ?? redeemer.value.points)
    redeemer.value.points = newPoints
    pointsModalOpen.value = false
    message.success(data.message || '配额调整成功')
    emit('points-changed', {
      userId: redeemer.value.id,
      oldPoints,
      newPoints,
    })
  } catch (err: any) {
    message.error(err?.response?.data?.message || err?.message || '调整配额失败')
  } finally {
    pointsBusy.value = false
  }
}

function openBanModal(wantBan: boolean) {
  if (!wantBan) {
    void submitBanStatus(false)
    return
  }
  banReason.value = ''
  banModalOpen.value = true
}

async function submitBanStatus(banned: boolean) {
  const id = activeCardId.value
  if (!id || !redeemer.value || banBusy.value) return
  banBusy.value = true
  try {
    const { data } = await axios.put(
      `/api/card-key/admin/cards/${id}/redeemer/status`,
      { banned, reason: banReason.value.trim() },
      authOptions()
    )
    if (!data?.success) throw new Error(data?.message || '操作失败')
    redeemer.value.status = data.data?.status ?? (banned ? 'banned' : 'active')
    redeemer.value.is_banned = Boolean(data.data?.is_banned)
    banModalOpen.value = false
    message.success(data.message || (banned ? '已封禁该网站用户' : '已解封该网站用户'))
    emit('status-changed', {
      userId: redeemer.value.id,
      status: redeemer.value.status,
      isBanned: redeemer.value.is_banned,
    })
  } catch (err: any) {
    message.error(err?.response?.data?.message || err?.message || '更新用户状态失败')
  } finally {
    banBusy.value = false
  }
}

watch(
  () => [props.open, props.cardId] as const,
  ([isOpen, cid]) => {
    if (isOpen && cid) {
      activeCardId.value = cid
      void loadRedeemer()
    } else if (!isOpen) {
      requestSeq++
      banModalOpen.value = false
      pointsModalOpen.value = false
      exactModalOpen.value = false
      deductReasonModalOpen.value = false
      pendingDeduct.value = null
      adjustReason.value = ''
    }
  },
  { immediate: true }
)
</script>

<style scoped>
.cr-section {
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 14px;
}

.cr-card-summary {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.cr-summary-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cr-code-wrap {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.cr-code-label {
  font-size: 12px;
  color: #64748b;
}

.cr-code-text {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 700;
  font-size: 14px;
  color: #0f172a;
  user-select: all;
}

.cr-summary-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: #64748b;
}

.cr-parent-box {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
}

.cr-linked-box {
  background: #faf5ff;
  border: 1px solid #e9d5ff;
}

.cr-linked-title {
  font-size: 12px;
  font-weight: 600;
  color: #6b21a8;
  margin-bottom: 8px;
}

.cr-linked-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.cr-linked-item + .cr-linked-item {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed #e9d5ff;
}

.cr-linked-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.cr-same-tag {
  color: #7c3aed;
  font-size: 12px;
}

.cr-linked-time {
  color: #94a3b8;
  font-size: 11px;
  margin-left: 4px;
}

.cr-linked-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.cr-mini-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  color: #581c87;
}

.cr-linked-user {
  font-size: 12px;
  color: #475569;
}

.cr-user-box {
  background: #ffffff;
  border: 1px solid #d9e2ec;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.cr-user-box.is-banned {
  background: #fff5f5;
  border-color: #fecaca;
}

.cr-user-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.cr-user-name-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}

.cr-user-name {
  font-size: 17px;
  font-weight: 700;
  color: #0f172a;
}

.cr-user-id {
  font-size: 12px;
  color: #64748b;
}

.cr-user-sub {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: #475569;
}

.cr-user-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.cr-points-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 14px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 13px;
  color: #334155;
}

.cr-points-balance {
  color: #0f766e;
}

.cr-points-quick-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.cr-points-preview {
  margin-top: 6px;
  font-size: 12px;
  color: #0f766e;
}

.cr-points-preview.is-error {
  color: #dc2626;
  font-weight: 600;
}

.cr-ban-note {
  margin-top: 8px;
  font-size: 12px;
  color: #94a3b8;
}

.cr-accounts-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin: 18px 0 10px;
}

.cr-accounts-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}

.cr-accounts-tip {
  font-size: 12px;
  color: #64748b;
}

.cr-reason-box {
  background: #fffbeb;
  border: 1px solid #fde68a;
}

.cr-reason-header {
  margin-bottom: 6px;
}

.cr-reason-label {
  font-size: 12px;
  font-weight: 600;
  color: #92400e;
}

.cr-reason-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.cr-reason-chip {
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid #fcd34d;
  background: #ffffff;
  color: #92400e;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.18s ease;
}

.cr-reason-chip:hover,
.cr-reason-chip.active {
  border-color: #d97706;
  background: #fef3c7;
  color: #78350f;
  font-weight: 600;
}

.cr-green-cards {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cr-green-card {
  border-radius: 12px;
  padding: 14px;
  border: 1px solid #e2e8f0;
  border-left: 4px solid #94a3b8;
  background: #f8fafc;
  transition: box-shadow 0.2s ease;
}

.cr-green-card.is-valid {
  background: linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%);
  border-color: #86efac;
  border-left-color: #16a34a;
  box-shadow: 0 3px 12px rgba(22, 163, 74, 0.08);
}

.cr-green-card.is-expired {
  background: linear-gradient(180deg, #fff7f7 0%, #ffffff 100%);
  border-color: #fecaca;
  border-left-color: #ef4444;
}

.cr-gc-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.cr-gc-name-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.cr-gc-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ef4444;
  flex-shrink: 0;
}

.cr-green-card.is-valid .cr-gc-status-dot {
  background: #16a34a;
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.18);
}

.cr-gc-nickname {
  font-size: 15px;
  color: #0f172a;
}

.cr-gc-tag {
  margin-inline-end: 0;
}

.cr-gc-sub {
  margin-top: 4px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: #64748b;
}

.cr-gc-state-badge {
  flex-shrink: 0;
  margin-inline-end: 0;
}

.cr-gc-expire-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(15, 23, 42, 0.08);
  margin-bottom: 10px;
}

.cr-gc-expire-label {
  font-size: 12px;
  color: #64748b;
}

.cr-gc-expire-value {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: #1e293b;
}

.cr-gc-remaining {
  font-size: 12px;
  font-weight: 600;
  color: #dc2626;
}

.cr-gc-remaining.is-valid {
  color: #15803d;
}

.cr-gc-quick-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.cr-op-label {
  font-size: 12px;
  color: #64748b;
}

.cr-op-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.cr-btn-add {
  border-color: #16a34a;
  color: #15803d;
  background: #f0fdf4;
}

.cr-btn-add:hover {
  border-color: #15803d;
  color: #ffffff;
  background: #16a34a;
}

.cr-gc-custom-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px dashed rgba(15, 23, 42, 0.1);
}

.cr-divider-dot {
  width: 1px;
  height: 16px;
  background: #e2e8f0;
  margin: 0 2px;
}

.cr-modal-hint {
  margin-bottom: 12px;
  color: #334155;
}

.cr-modal-subhint {
  margin-top: 6px;
  font-size: 12px;
  color: #64748b;
}
</style>
