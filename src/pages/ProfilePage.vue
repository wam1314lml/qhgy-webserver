<template>
  <div v-if="user" class="profile-wrapper">
    <!-- 顶部导航栏 -->
    <a-affix :offset-top="0">
      <TopNavBar title="个人中心" :showBackButton="true" @back="handleBackToDashboard" @personal-center="() => { }" />
    </a-affix>

    <!-- 个人中心内容 -->
    <div class="profile-container">
      <div class="profile-content">
        <!-- 用户信息卡片 - 所有用户都显示 -->
        <div class="user-info-card">
          <!-- 用户基本信息区域 -->
          <div class="user-info-content">
            <!-- 左侧头像 -->
            <UserAvatar :username="user?.username" size="large" />

            <!-- 右侧用户信息 -->
            <div class="user-details">
              <div class="user-details-row">
                <span class="username-display">{{ user?.username }}</span>
              </div>
              <!-- 邀请码显示 - 仅有邀请权限的用户显示 -->
              <div class="user-details-row">
                <span class="invite-code-display">{{ inviteInfo?.invite_code || 'N/A' }}</span>
                <a-button type="text" size="small" class="help-button" @click="showHelpMessage">
                  <template #icon>
                    <QuestionCircleOutlined />
                  </template>
                </a-button>
                <a-button type="text" size="small" class="copy-link-button" @click="copyInviteLink">
                  <template #icon>
                    <CopyOutlined />
                  </template>
                </a-button>
              </div>
            </div>
          </div>

          <!-- 统计信息区域 -->
          <div class="stats-section">
            <!-- 推广人数 - 仅有邀请权限的用户显示 -->
            <div class="stat-item">
              <span class="stat-value">{{ inviteInfo?.total_invites || 0 }}</span>
              <span class="stat-label">推广人数</span>
            </div>
            <!-- 我的点数 - 所有用户都显示 -->
            <div class="stat-item">
              <span class="stat-value">{{ formatAmount(currentPoints) }}</span>
              <span class="stat-label">我的点数</span>
            </div>
          </div>

          <!-- 邀请相关功能 - 仅有邀请权限的用户显示 -->
          <div v-if="inviteInfo" class="invite-features">
            <div class="invite-link-section">
              <label>邀请链接：</label>
              <div class="invite-link-container">
                <a-input-group compact>
                  <a-input type="text" :value="`${baseUrl}/login?invite=${inviteInfo.invite_code}`" readonly
                    class="invite-link-input" style="width: calc(100% - 64px)" />
                  <a-button class="copy-button" type="primary" @click="copyInviteLink">
                    复制
                  </a-button>
                </a-input-group>
              </div>
            </div>

            <InviteRewardRules />

            <div class="invited-users" :aria-busy="inviteLoading">
              <div class="invited-users-heading">
                <h4>邀请的用户</h4>
                <span v-if="inviteInfo.pagination">共 {{ inviteInfo.pagination.total }} 人</span>
                <span v-else>已加载 {{ inviteInfo.invited_users.length }} 人</span>
              </div>
              <div class="invited-list profile-invited-list">
                <div
                  v-for="invitedUser in inviteInfo.invited_users"
                  :key="invitedUser.id"
                  class="invited-user"
                >
                  <span class="invited-username">{{ invitedUser.username }}</span>
                  <span class="invited-date">
                    {{ formatDate(invitedUser.created_at) }}
                  </span>
                </div>
                <p v-if="!inviteInfo.invited_users.length" class="invite-empty">暂无邀请用户</p>
              </div>
              <div v-if="inviteInfo.pagination" class="invite-pagination">
                <span class="invite-page-status" role="status">{{ inviteLoading ? '加载中…' : `每页 ${inviteInfo.pagination.pageSize} 人` }}</span>
                <a-pagination
                  v-if="inviteInfo.pagination.total > inviteInfo.pagination.pageSize"
                  simple
                  size="small"
                  :current="inviteInfo.pagination.page"
                  :page-size="inviteInfo.pagination.pageSize"
                  :total="inviteInfo.pagination.total"
                  :show-size-changer="false"
                  :disabled="inviteLoading"
                  @change="fetchInviteInfo"
                />
              </div>
              <p v-else-if="inviteInfo.invited_users.length" class="invite-page-status">显示最近的邀请用户</p>
            </div>
          </div>
          <div v-else-if="inviteLoading" class="loading h-[80px] flex items-center justify-center" role="status">
            加载邀请信息中...
          </div>
          <div v-if="inviteError" class="invite-error" role="alert">
            <span>{{ inviteError }}</span>
            <a-button size="small" :loading="inviteLoading" @click="fetchInviteInfo(inviteRequestedPage)">重试</a-button>
          </div>
        </div>

        <!-- 服务中心 -->
        <div class="service-card">
          <div class="service-content">
            <div class="service-grid">
              <div class="service-item" @click="showCustomerService">
                <div class="service-icon">
                  <WechatOutlined />
                </div>
                <div class="service-text">售后群</div>
              </div>
              <div class="service-item" @click="showChangePasswordModal">
                <div class="service-icon">
                  <LockFilled />
                </div>
                <div class="service-text">修改密码</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 卡密兑换 -->
        <div class="transactions-card">
          <div class="transactions-header">
            <h3>卡密兑换</h3>
          </div>
          <div style="padding: 12px 0;">
            <a-input-search v-model:value="redeemCode" placeholder="请输入16位卡密（区分大小写）" enter-button="立即兑换"
              :loading="redeeming" size="large" @search="handleRedeem" />
            <p class="text-gray-400 text-xs mt-2">兑换成功后配额将立即到账，每张卡密只能兑换一次。</p>
            <a-alert
              v-if="lastWelfareCard && lastWelfareCard.code"
              type="success"
              show-icon
              closable
              style="margin-top: 12px;"
              :message="`主卡兑换成功！获赠附属福利卡（${lastWelfareCard.points} 配额）`"
              @close="lastWelfareCard = null"
            >
              <template #description>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-mono font-bold select-all">{{ lastWelfareCard.code }}</span>
                  <span>{{ welfarePolicyText(lastWelfareCard.use_policy, lastWelfareCard.transfer_fee) }}</span>
                  <span v-if="Number(lastWelfareCard.use_policy) === 4 && lastWelfareCard.transfer_fee_reason" class="text-gray-500">
                    （{{ lastWelfareCard.transfer_fee_reason }}）
                  </span>
                  <a-button size="small" type="primary" @click="copyWelfareCode(lastWelfareCard.code)">
                    复制福利卡密
                  </a-button>
                </div>
              </template>
            </a-alert>
            <a-alert
              v-if="lastLotteryGift && lastLotteryGift.tickets > 0"
              type="success"
              show-icon
              closable
              style="margin-top: 12px;"
              :message="`兑换成功！额外赠送 ${lastLotteryGift.tickets} 次充值转盘抽奖机会`"
              @close="lastLotteryGift = null"
            >
              <template #description>
                <div class="flex flex-wrap items-center gap-2">
                  <span>抽奖路径：请前往上方「福利」→「充值福利（限时）」充值转盘中抽奖。</span>
                  <a-button type="primary" size="small" @click="goRechargeLottery">
                    前往充值转盘抽奖
                  </a-button>
                </div>
              </template>
            </a-alert>
          </div>
        </div>

        <!-- 福利卡 -->
        <div class="transactions-card">
          <div class="transactions-header">
            <h3>福利卡</h3>
            <a-button class="refresh-button" type="primary" @click="fetchWelfareCards">刷新</a-button>
          </div>
          <div class="transactions-list">
            <template v-if="welfareCards.length > 0">
              <div v-for="card in welfareCards" :key="card.id" class="transaction-item">
                <div class="transaction-info">
                  <div class="transaction-type font-mono font-bold text-sm select-all">{{ card.code }}</div>
                  <div class="transaction-description text-gray-500">{{ card.label }} · {{ card.points }} 配额</div>
                  <div class="transaction-meta">
                    {{ welfarePolicyText(card.use_policy, card.transfer_fee) }}
                    <span v-if="Number(card.use_policy) === 4 && card.transfer_fee_reason">（{{ card.transfer_fee_reason }}）</span>
                  </div>
                  <div class="transaction-meta">获得于 {{ formatDate(card.created_at) }}</div>
                </div>
                <div class="transaction-amount flex flex-wrap items-center justify-end gap-2">
                  <a-tag :color="card.status === 'used' ? 'default' : 'green'">
                    {{ card.status === 'used' ? '已兑换' : '未兑换' }}
                  </a-tag>
                  <template v-if="card.status !== 'used'">
                    <a-button size="small" @click="copyWelfareCode(card.code)">复制卡密</a-button>
                    <a-button v-if="Number(card.use_policy) !== 3" size="small" type="primary" :disabled="redeeming" @click="handleRedeem(card.code)">立即兑换</a-button>
                  </template>
                </div>
              </div>
            </template>
            <div v-else class="no-transactions">暂无福利卡</div>
          </div>
        </div>



        <!-- 交易历史（与管理员查询共用分页组件） -->
        <PointTransactionHistory ref="transactionHistory" />

        <!-- 操作历史 -->
        <div class="transactions-card" style="margin-top:24px">
          <div class="transactions-header">
            <h3>操作历史</h3>
            <a-button class="refresh-button" type="primary" @click="fetchOperationLogs">
              刷新
            </a-button>
          </div>
          <div class="transactions-list">
            <template v-if="operationLogs.length > 0">
              <div
                v-for="log in operationLogs"
                :key="log.id"
                class="transaction-item"
                :class="{ 'is-admin-deduct-log': log.operation_type === 'admin_time_deduct' }"
              >
                <div class="transaction-info">
                  <div class="transaction-type" :style="{ color: operationTypeColor(log.operation_type) }">
                    {{ operationTypeLabel(log.operation_type) }}
                  </div>
                  <div class="transaction-description">
                    {{ stripOperationReason(log.description) || `${log.username}（${log.server_name}）` }}
                  </div>
                  <div
                    v-if="extractOperationReason(log.description)"
                    class="operation-reason-callout"
                    :class="log.operation_type === 'admin_time_deduct' ? 'is-deduct' : 'is-adjust'"
                  >
                    <strong>原因：</strong>{{ extractOperationReason(log.description) }}
                  </div>
                  <div class="transaction-meta" v-if="log.expire_time">
                    卡片到期：{{ formatDate(log.expire_time) }}
                  </div>
                  <div class="transaction-meta">
                    {{ formatDate(log.created_at) }}
                  </div>
                </div>
              </div>
            </template>
            <div v-else class="no-transactions">暂无操作记录</div>
            <div v-if="operationLogs.length > 0" style="text-align:center;padding:12px 0">
              <a-button
                v-if="operationLogsHasMore"
                :loading="operationLogsLoading"
                @click="loadMoreOperationLogs"
                size="small"
              >加载更多</a-button>
              <span v-else style="color:#999;font-size:12px">共 {{ operationLogsTotal }} 条，已全部加载</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 修改密码模态框 -->
    <ForgotPasswordModal v-model:open="changePasswordModalVisible" :username="user?.username" title="修改密码"
      :hideUsername="true" @success="handleChangePasswordSuccess" />

    <!-- 获赠闺蜜福利卡庆祝弹窗 -->
    <GiftCardRewardModal
      :open="giftModalOpen"
      :card="giftModalCard"
      unit="配额"
      location-text="福利卡"
      theme-preset="dynamic"
      :lottery-tickets="giftModalLotteryTickets"
      @close="giftModalOpen = false"
      @go-lottery="goRechargeLottery"
    />
  </div>
</template>

<script setup lang="ts">
import PointTransactionHistory from '../components/PointTransactionHistory.vue'
import { ref, computed, onMounted, onBeforeUnmount, h } from 'vue'
import { useRouter } from 'vue-router'
import { useClipboard } from '@vueuse/core'
import { message, Modal } from 'ant-design-vue'
import { QuestionCircleOutlined, CopyOutlined, LockFilled, WechatOutlined } from '@ant-design/icons-vue'
import UserAvatar from '../components/UserAvatar.vue'
import TopNavBar from '../components/TopNavBar.vue'
import InviteRewardRules from '../components/InviteRewardRules.vue'
import ForgotPasswordModal from '../components/ForgotPasswordModal.vue'
import GiftCardRewardModal, { type IssuedWelfareCard } from '../components/GiftCardRewardModal.vue'
import axios from '../utils/axios'

interface User {
  id: number
  username: string
  email: string
  role: string
  points: number
  invite_code: string
  total_invites: number
  permissions?: any
}



interface InviteInfo {
  invite_code: string
  invite_url: string
  total_invites: number
  invited_users: Array<{
    id: number
    username: string
    email: string
    created_at: string
  }>
  pagination?: { page: number; pageSize: number; total: number; totalPages: number }
}

const router = useRouter()
const { copy, isSupported } = useClipboard()

// 用户状态管理
const user = ref<User | null>(null)
const token = ref<string>('')

// 响应式数据
const currentPoints = ref(0)
const transactionHistory = ref<InstanceType<typeof PointTransactionHistory> | null>(null)
const inviteInfo = ref<InviteInfo | null>(null)
const inviteLoading = ref(false)
const inviteError = ref('')
const inviteRequestedPage = ref(1)
let inviteRequestSequence = 0

// 福利卡 & 卡密兑换
const welfareCards = ref<any[]>([])
const redeemCode = ref('')
const redeeming = ref(false)
const lastWelfareCard = ref<any>(null)
const lastLotteryGift = ref<{ tickets: number } | null>(null)
const giftModalOpen = ref(false)
const giftModalCard = ref<IssuedWelfareCard | null>(null)
const giftModalLotteryTickets = ref(0)

const goRechargeLottery = () => {
  router.push({ path: '/', query: { view: 'welfare', tab: 'recharge' } })
}

const welfarePolicyText = (policy: unknown, fee: unknown, feeReason?: unknown) => {
  const reason = typeof feeReason === 'string' && feeReason.trim() ? `（${feeReason.trim()}）` : ''
  return ({
    1: '无绑定，任何人均可使用',
    2: '仅限本人使用（收卡人）',
    3: '仅限他人使用，可赠送他人',
    4: `本人使用扣 ${Number(fee || 0)} 配额手续费${reason}，他人免费`,
  }[Number(policy)] || '无绑定，任何人均可使用')
}

const copyWelfareCode = async (code: string) => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code)
    } else {
      await copy(code)
    }
    message.success('福利卡卡密已复制')
  } catch {
    message.warning('复制失败，请长按卡密手动复制')
  }
}

// 客服信息
const customerServiceInfo = ref<{
  qq_group_number: string | null
  qq_group_name: string | null
  enabled: boolean
} | null>(null)

// 模态框状态
const changePasswordModalVisible = ref(false)

// 初始化用户状态
const initUserState = () => {
  const savedToken = localStorage.getItem('token')
  const savedUser = localStorage.getItem('user')

  if (!savedToken || !savedUser) {
    console.log('未找到登录信息，重定向到登录页面')
    router.replace('/login')
    return false
  }

  try {
    const userData = JSON.parse(savedUser)
    user.value = userData
    token.value = savedToken
    currentPoints.value = userData?.points || 0

    console.log('Profile页面加载，用户数据:', userData)
    return true
  } catch (error) {
    console.error('解析用户数据失败:', error)
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    router.replace('/login')
    return false
  }
}

// 计算属性
const baseUrl = computed(() => window.location.origin)

// 返回主页
const handleBackToDashboard = () => {
  router.push('/')
}

// 获取点数余额
const fetchBalance = async () => {
  try {
    const response = await axios.get('/api/points/balance')
    currentPoints.value = response.data.points
  } catch (error) {
    console.error('获取余额失败:', error)
  }
}

// 获取交易历史
const fetchTransactions = () => transactionHistory.value?.refresh()

// 获取邀请信息
const fetchInviteInfo = async (page: number = 1) => {
  const sequence = ++inviteRequestSequence
  inviteRequestedPage.value = page
  inviteLoading.value = true
  inviteError.value = ''
  try {
    const response = await axios.get('/api/invite/info', {
      params: new URLSearchParams({ page: String(page), pageSize: '5' }),
    })
    if (sequence !== inviteRequestSequence) return
    if (!Array.isArray(response.data?.invited_users)) {
      throw new Error('邀请列表数据不完整')
    }
    // 旧接口只有最近20位名单，不含pagination；仍展示邀请码及名单，不伪造完整分页。
    inviteInfo.value = response.data
  } catch (error) {
    if (sequence !== inviteRequestSequence) return
    inviteError.value = '邀请用户加载失败，请重试'
    console.error('获取邀请信息失败:', error)
  } finally {
    if (sequence === inviteRequestSequence) inviteLoading.value = false
  }
}
onBeforeUnmount(() => { inviteRequestSequence++ })

// 获取客服信息
const fetchCustomerServiceInfo = async () => {
  try {
    console.log('开始获取客服信息...')
    const response = await axios.get('/api/admin/customer-service-info')
    console.log('客服信息获取成功:', response.data)
    customerServiceInfo.value = response.data.data
  } catch (error) {
    console.error('获取客服信息失败:', error)
    customerServiceInfo.value = {
      qq_group_number: null,
      qq_group_name: null,
      enabled: false,
    }
  }
}

// 格式化日期
const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleString('zh-CN')
}

// 安全格式化数字
const formatAmount = (amount: any): number => {
  const num = typeof amount === 'number' ? amount : parseFloat(amount) || 0
  return num
}

// 显示帮助信息
const showHelpMessage = () => {
  message.info('邀请人成功充值后，您将获得额外配额奖励！')
}

// 复制邀请链接
const copyInviteLink = async () => {
  if (!inviteInfo.value) return

  const inviteLink = `${baseUrl.value}/login?invite=${inviteInfo.value.invite_code}`

  if (!isSupported) {
    message.error('您的浏览器不支持复制功能，请手动复制')
    return
  }

  try {
    await copy(inviteLink)
    message.success('邀请链接已复制到剪贴板！')
  } catch (error) {
    console.error('复制失败:', error)
    message.error('复制失败，请手动复制')
  }
}

// 复制售后群号
const showCustomerService = async () => {
  // 检查客服信息是否可用
  if (
    !customerServiceInfo.value ||
    !customerServiceInfo.value.enabled ||
    !customerServiceInfo.value.qq_group_number
  ) {
    message.warning('暂未设置，请联系客服获取帮助')
    return
  }

  const groupNumber = customerServiceInfo.value.qq_group_number
  const groupName = customerServiceInfo.value.qq_group_name// || '售后群'

  if (!isSupported) {
    message.error(`您的浏览器不支持复制功能，请手动复制：${groupNumber}`)
    return
  }

  try {
    await copy(groupNumber)
    message.success(`"${groupName}" 已复制到剪贴板：${groupNumber}`)
  } catch (error) {
    console.error('复制失败:', error)
    message.error(`复制失败，请手动复制：${groupNumber}`)
  }
}

// 显示修改密码模态框
const showChangePasswordModal = () => {
  changePasswordModalVisible.value = true
}

// 处理修改密码成功
const handleChangePasswordSuccess = () => {
  message.success('密码修改成功！')
}

// 获取福利卡列表
const fetchWelfareCards = async () => {
  try {
    const resp = await axios.get('/api/card-key/user/welfare-cards')
    if (resp.data.success) welfareCards.value = resp.data.data
  } catch (err) {
    console.error('获取福利卡失败:', err)
  }
}

// 实际执行兑换
const doRedeem = async (code: string) => {
  try {
    const resp = await axios.post('/api/card-key/user/redeem', { code })
    if (resp.data.success) {
      message.success(resp.data.message)
      redeemCode.value = ''
      currentPoints.value = resp.data.data.balance_after
      const issuedCard = resp.data?.data?.welfare_card
      const hasIssuedCard = !!(issuedCard && typeof issuedCard.code === 'string' && issuedCard.code)
      const lotteryTicketsAdded = Number(resp.data?.data?.lottery_tickets_added || 0)
      const hasLotteryGift = Number.isFinite(lotteryTicketsAdded) && lotteryTicketsAdded > 0
      if (hasIssuedCard) {
        lastWelfareCard.value = issuedCard
        giftModalCard.value = issuedCard
        giftModalLotteryTickets.value = hasLotteryGift ? lotteryTicketsAdded : 0
        giftModalOpen.value = true
      }
      if (hasLotteryGift) {
        lastLotteryGift.value = { tickets: lotteryTicketsAdded }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('activitiesChanged'))
        }
        if (!hasIssuedCard && typeof Modal.success === 'function') {
          const tipModal = Modal.success({
            title: '已赠送充值转盘抽奖次数',
            content: h('div', { style: 'line-height: 1.8;' }, [
              h('p', { style: 'margin-bottom: 8px;' }, `本次兑换卡密额外赠送 ${lotteryTicketsAdded} 次充值转盘抽奖机会！`),
              h('p', { style: 'margin-bottom: 12px; color: #334155;' }, '抽奖路径：点击上方「福利」→「充值福利（限时）」进入充值转盘中抽奖。'),
              h('a', {
                style: 'color: #1677ff; font-weight: 600; cursor: pointer;',
                onClick: (ev: Event) => {
                  ev.preventDefault()
                  tipModal?.destroy?.()
                  goRechargeLottery()
                },
              }, '立即前往充值转盘 →'),
            ]),
            okText: '我知道了',
            centered: true,
            zIndex: 3100,
          })
        }
      }
      fetchTransactions()
      fetchWelfareCards()
    } else {
      const errCode = resp.data.error_code
      if (errCode === 'POLICY_OWNER_ONLY' || errCode === 'POLICY_OTHERS_ONLY') {
        Modal.warning({ title: '该卡密您无法使用', content: resp.data.message, okText: '我知道了' })
      } else {
        message.error(resp.data.message || '兑换失败')
      }
    }
  } catch (err: any) {
    const errCode = err?.response?.data?.error_code
    const errMsg = err?.response?.data?.message || '兑换失败，请稍后重试'
    if (errCode === 'POLICY_OWNER_ONLY' || errCode === 'POLICY_OTHERS_ONLY') {
      Modal.warning({ title: '该卡密您无法使用', content: errMsg, okText: '我知道了' })
    } else {
      message.error(errMsg)
    }
  }
}

// 兑换卡密（先预览，统一弹确认弹窗）
const handleRedeem = async (code: string) => {
  const trimmed = code.trim().toUpperCase()
  if (!trimmed) { message.warning('请输入卡密'); return }
  redeeming.value = true
  try {
    // 第一步：预览卡密信息
    const preview = await axios.post('/api/card-key/user/preview', { code: trimmed })
    if (!preview.data.success) {
      const errCode = preview.data.error_code
      if (errCode === 'POLICY_OWNER_ONLY' || errCode === 'POLICY_OTHERS_ONLY') {
        Modal.warning({ title: '该卡密您无法使用', content: preview.data.message, okText: '我知道了' })
      } else {
        message.error(preview.data.message || '卡密无效')
      }
      return
    }

    const { fee, fee_reason, points, points_to_add, gift_card, lottery_tickets } = preview.data.data

    // 统一弹确认弹窗
    const reasonText = fee > 0 && fee_reason ? `（原因：${fee_reason}）` : ''
    const feeDesc = fee > 0
      ? `需扣除 ${fee} 配额手续费${reasonText}，实际到账 ${points_to_add} 配额`
      : `将到账${points_to_add}配额`
    const hasGiftCard = !!(gift_card && Number(gift_card.points) > 0)
    const mainLine = hasGiftCard
      ? (fee > 0
          ? `该卡密面值${points}配额，兑换后${feeDesc}，并赠送一张福利卡（${gift_card.points}配额）`
          : `该卡密面值${points}配额，兑换后将到账${points_to_add}配额跟赠送一张福利卡（${gift_card.points}配额）`)
      : `该卡密面值${points}配额，兑换后${feeDesc}。`
    const giftPolicyDesc = hasGiftCard
      ? welfarePolicyText(gift_card.use_policy, gift_card.transfer_fee, gift_card.transfer_fee_reason)
      : ''
    const previewLotteryTickets = Number(lottery_tickets || 0)
    const hasLotteryPreview = Number.isFinite(previewLotteryTickets) && previewLotteryTickets > 0

    const confirmNodes = [
      h('div', { style: 'color: #1f2937; line-height: 1.65;' }, mainLine),
    ]
    if (hasGiftCard) {
      confirmNodes.push(
        h(
          'div',
          {
            style:
              'margin-top: 10px; padding: 8px 10px; border-radius: 6px; background: #fff7ed; border-left: 3px solid #ea580c; color: #c2410c; font-weight: 600; line-height: 1.6;',
          },
          `福利卡需再次前往个人中心兑换（${giftPolicyDesc}）`
        )
      )
    }
    if (hasLotteryPreview) {
      confirmNodes.push(
        h(
          'div',
          {
            style:
              'margin-top: 8px; padding: 6px 10px; border-radius: 6px; background: #fffbeb; color: #b45309; font-weight: 500; line-height: 1.55;',
          },
          `赠送抽奖：${previewLotteryTickets} 次（充值转盘）`
        )
      )
    }
    confirmNodes.push(
      h('div', { style: 'margin-top: 12px; color: #475569;' }, '确认兑换？')
    )

    Modal.confirm({
      title: '确认兑换',
      content: h('div', { style: 'overflow-wrap: anywhere;' }, confirmNodes),
      okText: '确认兑换',
      cancelText: '取消',
      onOk: async () => {
        redeeming.value = true
        try {
          await doRedeem(trimmed)
        } finally {
          redeeming.value = false
        }
      },
    })
  } catch (err: any) {
    const errCode = err?.response?.data?.error_code
    const errMsg = err?.response?.data?.message || '兑换失败，请稍后重试'
    if (errCode === 'POLICY_OWNER_ONLY' || errCode === 'POLICY_OTHERS_ONLY') {
      Modal.warning({ title: '该卡密您无法使用', content: errMsg, okText: '我知道了' })
    } else {
      message.error(errMsg)
    }
  } finally {
    redeeming.value = false
  }
}

// 组件挂载时初始化
onMounted(() => {
  if (!initUserState()) {
    return
  }

  // 获取个人中心数据
  fetchBalance()
  fetchTransactions()
  fetchInviteInfo()
  fetchCustomerServiceInfo()
  fetchWelfareCards()
  fetchOperationLogs()
})
// ===================== 操作历史 =====================
const operationLogs = ref<any[]>([])
const operationLogsLoading = ref(false)
const operationLogsPage = ref(1)
const operationLogsTotal = ref(0)
const operationLogsHasMore = ref(false)

const operationTypeLabel = (type: string) =>
  ({
    add: '添加角色',
    delete: '删除角色',
    admin_time_deduct: '管理员扣时',
    admin_time_add: '管理员加时',
    admin_time_set: '管理员调整时长',
  }[type] || '账号变动')

const operationTypeColor = (type: string) =>
  ({
    add: '#52c41a',
    delete: '#ff4d4f',
    admin_time_deduct: '#dc2626',
    admin_time_add: '#16a34a',
    admin_time_set: '#d97706',
  }[type] || '#475569')

const extractOperationReason = (desc?: string | null): string => {
  if (!desc) return ''
  const idx = String(desc).indexOf('｜原因：')
  return idx >= 0 ? String(desc).slice(idx + '｜原因：'.length).trim() : ''
}

const stripOperationReason = (desc?: string | null): string => {
  if (!desc) return ''
  const idx = String(desc).indexOf('｜原因：')
  return idx >= 0 ? String(desc).slice(0, idx).trim() : String(desc)
}

const fetchOperationLogs = async () => {
  operationLogsLoading.value = true
  try {
    const response = await axios.get('/api/points/operation-logs?limit=20&page=1')
    operationLogs.value = response.data.list || []
    operationLogsPage.value = 1
    operationLogsTotal.value = response.data.pagination?.total || operationLogs.value.length
    operationLogsHasMore.value = response.data.pagination?.hasMore ?? false
  } catch (error) {
    console.error('获取操作历史失败:', error)
  } finally {
    operationLogsLoading.value = false
  }
}

const loadMoreOperationLogs = async () => {
  if (operationLogsLoading.value || !operationLogsHasMore.value) return
  operationLogsLoading.value = true
  try {
    const nextPage = operationLogsPage.value + 1
    const response = await axios.get(`/api/points/operation-logs?limit=20&page=${nextPage}`)
    operationLogs.value = [...operationLogs.value, ...(response.data.list || [])]
    operationLogsPage.value = nextPage
    operationLogsTotal.value = response.data.pagination?.total || operationLogsTotal.value
    operationLogsHasMore.value = response.data.pagination?.hasMore ?? false
  } catch (error) {
    console.error('加载更多操作历史失败:', error)
  } finally {
    operationLogsLoading.value = false
  }
}
</script>

<style scoped>
@import '../components/Dashboard.css';

.invited-users-heading, .invite-pagination, .invite-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.invited-users-heading { margin-bottom: 8px; }
.invited-users-heading h4 { margin: 0; }
.invited-users-heading > span, .invite-page-status { font-size: 12px; color: #666; }
.profile-invited-list { max-height: none; overflow: visible; }
.profile-invited-list .invited-user { gap: 8px; flex-wrap: wrap; }
.profile-invited-list .invited-username { min-width: 0; overflow-wrap: anywhere; }
.profile-invited-list .invited-date { flex-shrink: 0; }
.invite-pagination { margin-top: 12px; }
.invite-empty { padding: 12px 0; margin: 0; color: #888; }
.invite-error { justify-content: flex-start; margin-top: 12px; color: #b45309; font-size: 13px; }
.operation-reason-callout {
  margin: 6px 0;
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.operation-reason-callout.is-deduct {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
}
.operation-reason-callout.is-adjust {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #166534;
}

.profile-wrapper {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 0;
  margin: 0;
}

.profile-container {
  padding: 24px;
  max-width: 1200px;
  margin: 0 auto;
}

.profile-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* 服务中心面板样式 */
.service-card {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.service-content {
  width: 100%;
}

.service-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.service-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: linear-gradient(135deg, #f8f9ff 0%, #e8f4f8 100%);
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.3s ease;
  border: 1px solid rgba(102, 126, 234, 0.1);
  min-height: 100px;
}

.service-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(102, 126, 234, 0.2);
  background: linear-gradient(135deg, #f0f4ff 0%, #e0f0f6 100%);
}

.service-icon {
  font-size: 32px;
  color: #667eea;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.service-text {
  font-size: 14px;
  font-weight: 500;
  color: #2c3e50;
  text-align: center;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .service-grid {
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  .service-item {
    padding: 16px;
    min-height: 80px;
  }

  .service-icon {
    font-size: 28px;
  }
}
</style>
