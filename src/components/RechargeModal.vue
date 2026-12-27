<template>
  <a-modal
    :open="visible"
    @cancel="handleClose"
    :footer="null"
    :width="600"
    class="recharge-modal"
    zIndex="2000"
    centered
  >
    <template #title>
      <div style="display: flex; align-items: center; gap: 8px">
        <CreditCardOutlined />
        <span>{{ config?.name || '充值点数' }}</span>
      </div>
    </template>
    <div class="recharge-modal-content">
      <!-- 配置加载状态 -->
      <div v-if="configLoading" style="text-align: center; padding: 40px">
        <a-spin size="large" />
        <div style="margin-top: 16px">加载充值配置中...</div>
      </div>

      <!-- 配置加载失败 -->
      <div v-else-if="!configLoadSuccess" style="text-align: center; padding: 40px">
        <div>充值配置加载失败，请稍后重试</div>
        <a-button @click="$emit('close')" style="margin-top: 16px">关闭</a-button>
      </div>

      <!-- 卡密在外部商城选购，不展示站内套餐、扫码步骤或下单按钮。 -->
      <template v-else-if="showCardKeyPurchase">
        <div class="payment-method-section card-key-purchase-section">
          <h4>支付方式</h4>
          <a
            class="card-key-purchase"
            :href="cardPurchaseSettings?.purchase_url"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="卡密购买（新窗口打开）"
          >
            <img :src="cardPurchaseSettings?.icon_data_url || yunmaoIcon" alt="" width="28" height="28" />
            <span>卡密购买</span>
            <ExportOutlined aria-hidden="true" />
          </a>
        </div>
        <a-alert
          type="info"
          show-icon
          role="status"
          message="购买卡密后，请前往「个人中心 → 卡密兑换」进行兑换。"
        />
        <div class="modal-actions">
          <a-button @click="handleClose" size="large">关闭</a-button>
        </div>
      </template>

      <!-- 主要内容 -->
      <template v-else>
        <!-- 步骤指示器 -->
        <a-steps :current="currentStep" :items="stepItems" size="small" />

        <!-- 步骤1: 选择套餐和支付方式 -->
        <template v-if="currentStep === 0">
           <!-- 赠配额套餐（gift_card_enabled === 1） -->
          <div v-if="giftCardPackages.length > 0" class="packages-section gift-card-section">
            <h4 class="gift-card-title">
              <span class="gift-card-icon">🎁</span>
              <span class="gift-card-text">赠配额套餐</span>
              <span class="gift-card-sparkle">✨</span>
            </h4>
            <div class="packages-grid">
              <a-card
                v-for="pkg in giftCardPackages"
                :key="pkg.id"
                :class="[
                  'package-card',
                  'gift-card-package1',
                  { selected: selectedPackage === pkg.id },
                  { popular: pkg.popular },
                ]"
                class="relative"
                @click="pkg.can_purchase ? handlePackageSelect(pkg) : null"
                :hoverable="pkg.can_purchase"
                size="small"
              >
                <div
                  v-if="getDiscountBadge(pkg)"
                  :class="['popular-badge', `badge-${getDiscountBadge(pkg)}`]"
                >
                  {{ getDiscountBadge(pkg) }}
                </div>
                <div v-if="selectedPackage === pkg.id" class="selected-badge">✓</div>
                <div
                  v-if="getLotteryTicketsText(pkg)"
                  :class="['package-lottery-tip', { 'with-corner-badge': !!getDiscountBadge(pkg) }]"
                >
                  限时送{{ getLotteryTicketsText(pkg) }}连
                </div>
                <div class="package-quantity">
                  ¥{{ parseFloat(pkg.price || 0).toFixed(2) }}
                  <span v-if="getDiscountPercentage(pkg) < 100" class="discount-tag"
                    >{{ getDiscountPercentage(pkg) / 10 }}折</span
                  >
                </div>
                <div class="package-price font-bold">{{ pkg.points }} 点配额</div>
                <div v-if="pkg.bonus_points > 0" class="package-bonus">
                  <GiftOutlined /> +{{ pkg.bonus_points }} 赠送
                </div>
                <div v-if="pkg.gift_card_points > 0" class="package-bonus">
                  <GiftOutlined /> 赠福利卡 {{ pkg.gift_card_points }} 配额
                </div>

                <!-- 购买次数限制信息 -->
                <div v-if="hasPurchaseLimit(pkg)" class="pt-1 border-t border-gray-100 text-xs">
                  <div v-if="pkg.can_purchase" class="text-yellow-500 font-medium">
                    限购{{ pkg.max_purchase_count }}次，已购买{{ pkg.user_purchased_count }}次
                  </div>
                  <div v-else class="text-red-500 font-semibold">
                    已达购买上限 ({{ pkg.max_purchase_count }}/{{ pkg.max_purchase_count }})
                  </div>
                </div>
                <div v-else class="pt-1 border-t border-gray-100 text-xs">
                  <div class="text-green-500 font-medium break-words">{{ getUnlimitedPurchaseLabel(pkg) }}</div>
                </div>

                <!-- 不可购买时的遮罩 -->
                <div
                  v-if="!pkg.can_purchase"
                  class="ban absolute inset-0 bg-white/80 flex items-center justify-center text-xs font-semibold text-red-500 rounded-lg"
                >
                  已达购买上限
                </div>
              </a-card>
            </div>
          </div>
          
          <!-- 推荐套餐（gift_card_enabled === 0） -->
          <div v-if="recommendedPackages.length > 0" class="packages-section">
            <h4>推荐套餐</h4>
            <div class="packages-grid">
              <a-card
                v-for="pkg in recommendedPackages"
                :key="pkg.id"
                :class="[
                  'package-card',
                  { selected: selectedPackage === pkg.id },
                  { popular: pkg.popular },
                ]"
                class="relative"
                @click="pkg.can_purchase ? handlePackageSelect(pkg) : null"
                :hoverable="pkg.can_purchase"
                size="small"
              >
                <div
                  v-if="getDiscountBadge(pkg)"
                  :class="['popular-badge', `badge-${getDiscountBadge(pkg)}`]"
                >
                  {{ getDiscountBadge(pkg) }}
                </div>
                <div v-if="selectedPackage === pkg.id" class="selected-badge">✓</div>
                <div
                  v-if="getLotteryTicketsText(pkg)"
                  :class="['package-lottery-tip', { 'with-corner-badge': !!getDiscountBadge(pkg) }]"
                >
                  限时送{{ getLotteryTicketsText(pkg) }}连
                </div>
                <div class="package-quantity">
                  ¥{{ parseFloat(pkg.price || 0).toFixed(2) }}
                  <span v-if="getDiscountPercentage(pkg) < 100" class="discount-tag"
                    >{{ getDiscountPercentage(pkg) / 10 }}折</span
                  >
                </div>
                <div class="package-price font-bold">{{ pkg.points }} 点配额</div>
                <div v-if="pkg.bonus_points > 0" class="package-bonus">
                  <GiftOutlined /> +{{ pkg.bonus_points }} 赠送
                </div>

                <!-- 购买次数限制信息 -->
                <div v-if="hasPurchaseLimit(pkg)" class="pt-1 border-t border-gray-100 text-xs">
                  <div v-if="pkg.can_purchase" class="text-yellow-500 font-medium">
                    限购{{ pkg.max_purchase_count }}次，已购买{{ pkg.user_purchased_count }}次
                  </div>
                  <div v-else class="text-red-500 font-semibold">
                    已达购买上限 ({{ pkg.max_purchase_count }}/{{ pkg.max_purchase_count }})
                  </div>
                </div>
                <div v-else class="pt-1 border-t border-gray-100 text-xs">
                  <div class="text-green-500 font-medium break-words">{{ getUnlimitedPurchaseLabel(pkg) }}</div>
                </div>

                <!-- 不可购买时的遮罩 -->
                <div
                  v-if="!pkg.can_purchase"
                  class="ban absolute inset-0 bg-white/80 flex items-center justify-center text-xs font-semibold text-red-500 rounded-lg"
                >
                  已达购买上限
                </div>
              </a-card>
            </div>
          </div>

         

          <!-- 自定义数量（当未配置套餐时显示） -->
          <div v-if="packages.length === 0" class="custom-section">
            <h4>自定义数量</h4>
            <div class="custom-input-group">
              <a-input-number
                :min="config?.min_quantity"
                :max="config?.max_quantity"
                v-model:value="quantity"
                placeholder="输入点数"
                style="width: 200px"
                addon-after="点"
              />
              <div class="quantity-range">
                范围: {{ config?.min_quantity }} - {{ config?.max_quantity }} 点
              </div>
            </div>
          </div>

          <!-- 支付方式选择 -->
          <div class="payment-method-section flex justify-between items-center">
            <h4>支付方式</h4>
            <div
              v-if="availablePaymentMethods.length === 0"
              style="text-align: center; padding: 20px; color: #999"
            >
              暂无可用的支付方式
            </div>
            <a-radio-group v-else v-model:value="paymentMethod" class="payment-methods">
              <a-radio-button
                v-for="method in availablePaymentMethods"
                :key="method.payment_method"
                :value="method.payment_method"
                class="payment-method-btn"
              >
                <WechatOutlined v-if="method.payment_method === 'wechat'" style="color: #07c160" />
                <AlipayOutlined v-if="method.payment_method === 'alipay'" style="color: #1677ff" />
                <template v-if="method.payment_method === 'shengpay'">
                  <!-- 根据 display_name 判断显示哪个图标 -->
                  <template
                    v-if="
                      method.display_name &&
                      method.display_name.includes('支付宝') &&
                      !method.display_name.includes('微信')
                    "
                  >
                    <AlipayOutlined style="color: #ff6600" />
                  </template>
                  <template
                    v-else-if="
                      method.display_name &&
                      method.display_name.includes('微信') &&
                      !method.display_name.includes('支付宝')
                    "
                  >
                    <WechatOutlined style="color: #ff6600" />
                  </template>
                  <template v-else>
                    <WechatOutlined style="color: #ff6600" />
                    <AlipayOutlined style="color: #ff6600; margin-left: 2px" />
                  </template>
                </template>
                <template v-if="method.payment_method === 'lakalapay'">
                  <!-- 拉卡拉：支持微信/支付宝/云闪付，统一显示双图标 -->
                  <WechatOutlined style="color: #07c160" />
                  <AlipayOutlined style="color: #1677ff; margin-left: 2px" />
                </template>
                                <template v-if="method.payment_method === 'jvqianbaopay'">
                  <!-- 聚钱吧：保持微信+支付宝双图标（单通道配置时按实际通道显示对应单图标） -->
                  <template
                    v-if="
                      (Array.isArray(method.jvqianbao_pay_types) &&
                        method.jvqianbao_pay_types.length === 1 &&
                        method.jvqianbao_pay_types[0] === 'alipay') ||
                      (!Array.isArray(method.jvqianbao_pay_types) &&
                        method.display_name &&
                        method.display_name.includes('支付宝') &&
                        !method.display_name.includes('微信'))
                    "
                  >
                    <AlipayOutlined style="color: #1677ff" />
                  </template>
                  <template
                    v-else-if="
                      (Array.isArray(method.jvqianbao_pay_types) &&
                        method.jvqianbao_pay_types.length === 1 &&
                        method.jvqianbao_pay_types[0] === 'wxpay') ||
                      (!Array.isArray(method.jvqianbao_pay_types) &&
                        method.display_name &&
                        method.display_name.includes('微信') &&
                        !method.display_name.includes('支付宝'))
                    "
                  >
                    <WechatOutlined style="color: #07c160" />
                  </template>
                  <template v-else>
                    <WechatOutlined style="color: #07c160" />
                    <AlipayOutlined style="color: #1677ff; margin-left: 2px" />
                  </template>
                </template>
                <template v-if="method.payment_method === 'allinpay'">
                  <!-- 通联支付 CNP：按可用子通道展示微信/支付宝图标 -->
                  <template
                    v-if="
                      Array.isArray(method.allinpay_pay_types) &&
                      method.allinpay_pay_types.length === 1 &&
                      method.allinpay_pay_types[0] === 'alipay'
                    "
                  >
                    <AlipayOutlined style="color: #1677ff" />
                  </template>
                  <template
                    v-else-if="
                      Array.isArray(method.allinpay_pay_types) &&
                      method.allinpay_pay_types.length === 1 &&
                      method.allinpay_pay_types[0] === 'wxpay'
                    "
                  >
                    <WechatOutlined style="color: #07c160" />
                  </template>
                  <template v-else>
                    <WechatOutlined style="color: #07c160" />
                    <AlipayOutlined style="color: #1677ff; margin-left: 2px" />
                  </template>
                </template>
                <span class="ml-1">{{ method.display_name }}</span>
              </a-radio-button>
            </a-radio-group>
          </div>

          <!-- 聚钱吧付款渠道选择（启用微信/支付宝任一渠道且非聚合收银台直跳时显示） -->
          <div
            v-if="showJvqianbaoSubPayType"
            class="payment-method-section flex justify-between items-center"
            style="margin-top: 10px"
          >
            <h4>付款渠道</h4>
            <a-radio-group v-model:value="jvqianbaoSubPayType" class="payment-methods">
              <a-radio-button
                v-if="jvqianbaoSupportedPayTypes.includes('wxpay')"
                value="wxpay"
                class="payment-method-btn"
              >
                <WechatOutlined style="color: #07c160" />
                <span class="ml-1">微信支付</span>
              </a-radio-button>
              <a-radio-button
                v-if="jvqianbaoSupportedPayTypes.includes('alipay')"
                value="alipay"
                class="payment-method-btn"
              >
                <AlipayOutlined style="color: #1677ff" />
                <span class="ml-1">支付宝</span>
              </a-radio-button>
            </a-radio-group>
          </div>

          <!-- 通联支付双通道子方式选择（配置为微信+支付宝时显示） -->
          <div
            v-if="showAllinpaySubPayType"
            class="payment-method-section flex justify-between items-center"
            style="margin-top: 10px"
          >
            <h4>付款渠道</h4>
            <a-radio-group v-model:value="allinpaySubPayType" class="payment-methods">
              <a-radio-button
                v-if="allinpaySupportedPayTypes.includes('wxpay')"
                value="wxpay"
                class="payment-method-btn"
              >
                <WechatOutlined style="color: #07c160" />
                <span class="ml-1">微信支付</span>
              </a-radio-button>
              <a-radio-button
                v-if="allinpaySupportedPayTypes.includes('alipay')"
                value="alipay"
                class="payment-method-btn"
              >
                <AlipayOutlined style="color: #1677ff" />
                <span class="ml-1">支付宝</span>
              </a-radio-button>
            </a-radio-group>
          </div>

          <!-- 支付方式说明 -->
          <!-- <div v-if="paymentMethod && availablePaymentMethods.length > 0">
            <div v-if="paymentMethod === 'wechat'" style="color: #666; font-size: 14px">
              <a-alert
                message="购买既认可服务，不支持退款"
                type="warning"
                show-icon
              />
            </div>
            <div v-if="paymentMethod === 'alipay'" style="color: #666; font-size: 14px">
              <a-alert message="可直接手机打开支付宝支付" type="info" show-icon />
            </div>
            <div v-if="paymentMethod === 'shengpay'" style="color: #666; font-size: 14px">
              <a-alert
                :message="`电脑端使用${
                  availablePaymentMethods.find((m) => m.payment_method === paymentMethod)
                    ?.display_name || ''
                }扫码付款，手机端可以保存二维码使用${
                  availablePaymentMethods.find((m) => m.payment_method === paymentMethod)
                    ?.display_name || ''
                }扫码付款`"
                type="info"
                show-icon
              />
            </div>
            <div v-if="paymentMethod === 'lakalapay'" style="color: #666; font-size: 14px">
              <a-alert
                message="点击付款后将跳转到拉卡拉收银台，支持微信、支付宝、云闪付扫码支付"
                type="info"
                show-icon
              />
            </div>
          </div> -->

          <!-- 操作按钮 -->
          <div class="modal-actions">
            <a-button @click="handleClose" size="large"> 取消 </a-button>
            <a-button
              type="primary"
              size="large"
              :loading="loading"
              @click="handleRecharge"
              :disabled="
                !config?.enabled ||
                quantity < (config?.min_quantity ?? 0) ||
                quantity > (config?.max_quantity ?? 0) ||
                !paymentMethod ||
                availablePaymentMethods.length === 0 ||
                !canPurchaseSelectedPackage
              "
            >
              {{ purchaseButtonText }}
            </a-button>
          </div>
        </template>

        <!-- 步骤2: 支付 -->
        <div v-if="currentStep === 1" class="payment-step">
          <div class="payment-info">
            <h3 class="text-lg!">
              {{ paymentStepTitle }}
            </h3>
            <p style="font-weight: bold; color: red">
              购买既认可服务，不支持退款
            </p>
            <div class="order-info">
              <p>订单号: {{ orderId }}</p>
              <p>
                支付金额: ¥{{ cost.toFixed(2) }}&nbsp;&nbsp;&nbsp;&nbsp;获得点数: {{ total }} 点
              </p>
            </div>
          </div>

          <a-qrcode :value="paymentQRCode" :size="200" style="margin: 0 auto" />
          <div class="payment-status">
            <p>
              <a-spin
                :spinning="paymentStatus === 'pending'"
                class="mr-4"
              />等待支付中，请勿关闭页面...
            </p>
          </div>

          <div
            v-if="
              (paymentMethod === 'jvqianbaopay' &&
                (jvqianbaoPayType === 'jump' || jvqianbaoPayType === 'urlscheme') &&
                paymentQRCode) ||
              (paymentMethod === 'allinpay' &&
                (allinpayPayType === 'jump' || allinpayPayType === 'urlscheme') &&
                paymentQRCode)
            "
            class="alipay-payment-container"
          >
            <div class="alipay-payment-info">
              <p class="text-sm!">如未自动跳转，可点击下方按钮打开支付页面或扫码付款</p>
              <div style="display: flex; gap: 12px; margin-top: 12px; justify-content: center">
                <a-button type="primary" size="large" @click="reopenPaymentWindow">
                  前往支付页面
                </a-button>
              </div>
            </div>
          </div>

          <div v-if="paymentMethod === 'alipay' && paymentQRCode" class="alipay-payment-container">
            <div class="alipay-payment-info">
              <p class="text-sm!" v-if="isMobileDevice">
                {{ isIOSDevice ? '即将打开支付宝APP进行支付' : '已自动跳转到支付宝支付页面' }}
              </p>
              <p class="text-sm!" v-else>支付页已在新窗口打开，请在新窗口中完成支付</p>
              <div style="display: flex; gap: 12px; margin-top: 16px; justify-content: center">
                <a-button type="primary" size="large" @click="reopenPaymentWindow">
                  {{ isMobileDevice ? '重新打开支付宝' : '重新打开支付页面' }}
                </a-button>
                <a-button
                  type="default"
                  size="large"
                  :loading="loading"
                  @click="handleManualCheckAlipay"
                  style="background-color: #52c41a; border-color: #52c41a; color: white"
                >
                  我已支付完成
                </a-button>
              </div>
            </div>
          </div>

          <div class="modal-actions">
            <a-button @click="handleClose" size="large"> 取消支付 </a-button>
          </div>
        </div>

        <!-- 步骤3: 支付完成 -->
        <div v-if="currentStep === 2" class="payment-success">
            <!-- 福利卡展示区 -->
          <div v-if="welfareCard" class="welfare-card-section">
            <a-divider style="margin:12px 0">🎁 恭喜获得福利卡</a-divider>
            <a-alert type="error">
              <template #description>
                <div class="welfare-card-content">
                  <div class="welfare-card-info">
                    <div class="welfare-card-code">
                      {{ welfareCard.code }}
                      <CopyOutlined class="welfare-card-copy-icon" @click="copyWelfareCode" />
                    </div>
                    <div class="welfare-card-label">
                      {{ welfareCard.label }} · {{ welfareCard.points }} 配额
                    </div>
                    <div class="welfare-card-policy">
                      <a-tag :color="policyColor(welfareCard.use_policy)">
                        {{ policyDesc(welfareCard.use_policy, welfareCard.transfer_fee) }}
                      </a-tag>
                    </div>
                    <div v-if="welfareCard.transfer_fee_reason" class="welfare-card-fee-reason">
                      手续费原因：{{ welfareCard.transfer_fee_reason }}
                    </div>
                  </div>
                  <div class="welfare-card-actions">
                    <a-button size="small" @click="copyWelfareCode">复制卡密</a-button>
                    <a-button
                      v-if="canSelfRedeem(welfareCard.use_policy)"
                      type="primary"
                      size="small"
                      :loading="redeemingWelfare"
                      @click="redeemWelfareCard"
                    >立即兑换</a-button>
                  </div>
                </div>
                <div v-if="welfareCard.status === 'used'" class="welfare-card-redeemed">✅ 已兑换</div>
              </template>
            </a-alert>
          </div>
          <a-alert type="success">
            <template #message>
              <b style="color: green">🎉 支付成功</b>
            </template>
            <template #description>
              <p>
                已成功购买配额，可在游戏卡片右上角点击「…」，选<b>「增加配额」</b>就可以分配时间了。
              </p>
            </template>
          </a-alert>
          <div class="success-info">
            <p>订单号: {{ orderId }}</p>
            <p>支付金额: ¥{{ cost.toFixed(2) }}</p>
            <p>获得点数: {{ total }} 点配额</p>
            <p>当前余额: {{ user?.points || 0 }} 点</p>
          </div>

        

          <div class="modal-actions" style="margin-top:16px">
            <a-button type="primary" @click="handleSuccessClose">关闭</a-button>
          </div>
        </div>
      </template>
    </div>
  </a-modal>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, h } from 'vue'
import {
  CreditCardOutlined,
  GiftOutlined,
  WechatOutlined,
  AlipayOutlined,
  CheckCircleOutlined,
  CopyOutlined,
  ExportOutlined,
} from '@ant-design/icons-vue'
import yunmaoIcon from '../assets/yunmao-icon.jpg'
import { readCardPurchaseSettings, type CardPurchaseSettings } from '../utils/cardPurchase'
import axios from '../utils/axios'
import { message, Modal } from 'ant-design-vue'
import { updateUserBalance } from '../utils/userUtils'
import { getUnlimitedPurchaseLabel, hasPurchaseLimit } from '../utils/rechargePackageLabel'

interface RechargeConfig {
  id: number
  name: string
  unit_price: number
  bonus_rate: number
  min_quantity: number
  max_quantity: number
  enabled: boolean
}

interface Props {
  visible?: boolean
  user: any
}

const props = defineProps<Props>()
const emit = defineEmits(['close'])

const loading = ref(false)
const configLoading = ref(false)
const configLoadSuccess = ref(false) // 标记配置是否加载成功
const config = ref<RechargeConfig | null>(null)
const quantity = ref<number>(1)
const selectedPackage = ref<number | null>(null) // 存储套餐ID而非points

// 充值套餐数据
const packages = ref<any[]>([])

// 支付相关状态
const paymentMethod = ref<string>('')
const availablePaymentMethods = ref<any[]>([])
const cardPurchaseSettings = ref<CardPurchaseSettings | null>(null)
const showCardKeyPurchase = computed(() =>
  availablePaymentMethods.value.length === 0 && cardPurchaseSettings.value?.enabled === true
)
let paymentGeneration = 0

const currentStep = ref(0) // 0: 选择套餐, 1: 支付中, 2: 支付完成
const paymentQRCode = ref<string>('')
const jvqianbaoPayType = ref<string>('qrcode')
const jvqianbaoSubPayType = ref<'wxpay' | 'alipay'>('wxpay')
const jvqianbaoChannelPayType = ref<string>('')
const allinpayPayType = ref<string>('qrcode')
const allinpaySubPayType = ref<'wxpay' | 'alipay' | 'unionpay'>('wxpay')
const allinpayChannelPayType = ref<string>('')
const orderId = ref<string>('')
const paymentStatus = ref<'pending' | 'success' | 'failed'>('pending')
const pollingTimer = ref<ReturnType<typeof setInterval> | null>(null)
const timeoutTimer = ref<ReturnType<typeof setTimeout> | null>(null)

// 福利卡相关
const welfareCard = ref<any>(null)
const redeemingWelfare = ref(false)

// 合并的充值数据获取函数，避免竞态问题
const fetchRechargeData = async (): Promise<boolean> => {
  const generation = paymentGeneration
  try {
    // 使用 Promise.all 同时请求套餐和配置数据
    const [packagesResponse, configResponse] = await Promise.all([
      axios.get('/api/payment/recharge-packages', {}),
      axios.get('/api/payment/recharge-config', {}),
    ])

    if (generation !== paymentGeneration) return false
    // 处理配置数据
    if (configResponse.data && configResponse.data.config) {
      config.value = configResponse.data.config
    } else {
      console.warn('充值配置响应格式不正确，使用默认配置')
      setDefaultConfig()
    }

    // 处理套餐数据
    let hasPackages = false
    if (packagesResponse.data && packagesResponse.data.packages) {
      // 兼容 enabled / is_active，并规范化字段
      const enabledPackages = packagesResponse.data.packages
        .filter((pkg: any) => {
          const enabled = pkg.enabled === 1 || pkg.enabled === true
          const isActive = pkg.is_active === 1 || pkg.is_active === true
          return enabled || isActive
        })
        .map((p: any) => ({
          ...p,
          price: Number(p.price),
          points: Number(p.points),
          bonus_points: Number(p.bonus_points || 0),
          popular: Boolean(p.is_recommended) || Boolean(p.popular),
          max_purchase_count: p.max_purchase_count,
          user_purchased_count: Number(p.user_purchased_count || 0),
          can_purchase: Boolean(p.can_purchase !== false),
          gift_card_enabled: Number(p.gift_card_enabled || 0),
          gift_card_points: Number(p.gift_card_points || 0),
          gift_card_use_policy: Number(p.gift_card_use_policy || 1),
          gift_card_transfer_fee: Number(p.gift_card_transfer_fee || 0),
        }))

      // 按 sort_order 排序（无则置后）
      enabledPackages.sort((a: any, b: any) => (a.sort_order ?? 999) - (b.sort_order ?? 999))
      packages.value = enabledPackages
      hasPackages = enabledPackages.length > 0

      // 如果有套餐，默认选中第一个可购买的套餐
      if (hasPackages && !selectedPackage.value) {
        const firstAvailable = enabledPackages.find((pkg: any) => pkg.can_purchase)
        if (firstAvailable) {
          // 避免竞态，直接设置而不通过 handlePackageSelect
          selectedPackage.value = firstAvailable.id
          quantity.value = firstAvailable.points
        }
      }
    } else {
      packages.value = []
    }

    // 如果没有套餐，设置为配置的最小值
    if (!hasPackages && config.value) {
      quantity.value = config.value.min_quantity || 1
      selectedPackage.value = null
    }
    return true
  } catch {
    if (generation === paymentGeneration) message.error('获取充值套餐失败，请稍后重试')
    return false
  }
}

// 单独获取充值套餐数据（用于刷新套餐状态）
const fetchRechargePackages = async () => {
  try {
    const response = await axios.get('/api/payment/recharge-packages', {})

    if (response.data && response.data.packages) {
      // 兼容 enabled / is_active，并规范化字段
      const enabledPackages = response.data.packages
        .filter((pkg: any) => {
          const enabled = pkg.enabled === 1 || pkg.enabled === true
          const isActive = pkg.is_active === 1 || pkg.is_active === true
          return enabled || isActive
        })
        .map((p: any) => ({
          ...p,
          price: Number(p.price),
          points: Number(p.points),
          bonus_points: Number(p.bonus_points || 0),
          popular: Boolean(p.is_recommended) || Boolean(p.popular),
          max_purchase_count: p.max_purchase_count,
          user_purchased_count: Number(p.user_purchased_count || 0),
          can_purchase: Boolean(p.can_purchase !== false),
          gift_card_enabled: Number(p.gift_card_enabled || 0),
          gift_card_points: Number(p.gift_card_points || 0),
          gift_card_use_policy: Number(p.gift_card_use_policy || 1),
          gift_card_transfer_fee: Number(p.gift_card_transfer_fee || 0),
        }))

      // 按 sort_order 排序（无则置后）
      enabledPackages.sort((a: any, b: any) => (a.sort_order ?? 999) - (b.sort_order ?? 999))
      packages.value = enabledPackages
    }
  } catch (error) {
    console.error('获取充值套餐失败:', error)
    packages.value = []
  }
}

const fetchPaymentMethods = async (): Promise<boolean> => {
  const generation = paymentGeneration
  cardPurchaseSettings.value = null
  try {
    const response = await axios.get('/api/payment/payment-methods', {})

    if (generation !== paymentGeneration) return false
    if (response.data?.success && Array.isArray(response.data.data)) {
      const methods = response.data.data
      // 只有在线渠道查询成功且为空时才允许跳转，失败时不沿用旧链接。
      if (methods.length === 0) {
        const { data } = await axios.get('/api/payment/card-purchase-settings', { handleErrorLocally: true })
        if (generation !== paymentGeneration || !data?.success) return false
        cardPurchaseSettings.value = readCardPurchaseSettings(data.data)
      }
      availablePaymentMethods.value = methods

      // 默认选中微信，没有微信则选第一个
      if (!paymentMethod.value && methods.length > 0) {
        const wechat = methods.find((m: any) => m.payment_method === 'wechat')
        paymentMethod.value = wechat ? wechat.payment_method : methods[0].payment_method
      }
      return true
    }
    return false
  } catch {
    if (generation !== paymentGeneration) return false
    availablePaymentMethods.value = []
    return false
  }
}

// 设置默认配置的辅助函数
const setDefaultConfig = () => {
  config.value = {
    id: 1,
    name: '点数充值',
    unit_price: 0.01,
    bonus_rate: 0.1,
    min_quantity: 1,
    max_quantity: 99999,
    enabled: true,
  }
  quantity.value = 1
}

const calculateTotal = (qty: number) => {
  if (!config.value) return { cost: 0, bonus: 0, total: qty }

  const cost = qty * config.value.unit_price
  const bonus = Math.floor(qty * config.value.bonus_rate)
  const total = qty + bonus

  return { cost, bonus, total }
}

const handleRecharge = async () => {
  if (loading.value || !paymentMethod.value || !availablePaymentMethods.value.length) return
  if (
    !config.value ||
    quantity.value < config.value.min_quantity ||
    quantity.value > config.value.max_quantity
  ) {
    message.error(
      `充值数量必须在 ${config.value?.min_quantity || 1} - ${
        config.value?.max_quantity || 99999
      } 之间`
    )
    return
  }

  loading.value = true
  try {
    // 检查是否选择了套餐
    const selectedPkg = packages.value.find((pkg) => pkg.id === selectedPackage.value)

    if (!selectedPkg && packages.value.length > 0) {
      message.error('请选择充值套餐')
      loading.value = false
      return
    }

    // 创建支付订单
    const orderPayload: Record<string, any> = {
      package_id: selectedPkg?.id || null,
      quantity: quantity.value,
      payment_method: paymentMethod.value,
    }
    if (paymentMethod.value === 'jvqianbaopay' && jvqianbaoMode.value !== 'cashier') {
      orderPayload.pay_type = jvqianbaoSubPayType.value
    }
    else if (paymentMethod.value === 'allinpay') {
      orderPayload.pay_type = allinpaySubPayType.value
    }
    const response = await axios.post(
      '/api/payment/create-order',
      orderPayload,
      {
        headers: {
          'Content-Type': 'application/json',
        },
      }
    )

    if (response.data && response.data.success) {
      // 设置支付信息
      orderId.value = response.data.order_id
      paymentQRCode.value = response.data.qr_code
      currentStep.value = 1

      // 如果是支付宝支付，直接跳转到中间页面
      if (paymentMethod.value === 'alipay' && response.data.qr_code) {
        console.log('支付宝支付中间页面URL:', response.data.qr_code)
        // 直接在当前标签页打开中间页面
        // 中间页面会根据User-Agent自动提交相应的表单（移动端WAP支付，PC端网页支付）
        window.location.href = response.data.qr_code
        message.success('正在跳转到支付宝...')
      } else if (paymentMethod.value === 'shengpay' && response.data.qr_code) {
        // 盛付通支付：统一显示二维码，不跳转
        message.success('支付订单创建成功，请扫码支付')
      } else if (paymentMethod.value === 'lakalapay' && response.data.qr_code) {
        // 拉卡拉支付：跳转到收银台 URL
        // 使用 location.href 而非 window.open，避免 iOS Safari 弹窗拦截
        message.success('正在跳转到拉卡拉收银台...')
        window.location.href = response.data.qr_code
      } else if (paymentMethod.value === 'jvqianbaopay' && (response.data.qr_code || response.data.pay_html)) {
        const returnedPayType = String(response.data.pay_type || 'qrcode')
        jvqianbaoPayType.value = returnedPayType
        jvqianbaoChannelPayType.value = String(
          response.data.jvqianbao_pay_type ||
            (jvqianbaoMode.value === 'cashier' ? 'cashier' : jvqianbaoSubPayType.value)
        )
        if (returnedPayType === 'html' && response.data.pay_html) {
          message.success('正在跳转到支付页面...')
          const blob = new Blob([String(response.data.pay_html)], { type: 'text/html;charset=utf-8' })
          const blobUrl = URL.createObjectURL(blob)
          window.location.href = blobUrl
        } else if (returnedPayType === 'jump' || returnedPayType === 'urlscheme') {
          if (!isMobileDevice.value) {
            const popup = window.open(response.data.qr_code, '_blank')
            if (!popup) {
              window.location.href = response.data.qr_code
            }
            message.success('支付页已在新窗口打开，请完成支付')
          } else {
            message.success('正在跳转到支付页面...')
            window.location.href = response.data.qr_code
          }
        } else {
          message.success('支付订单创建成功，请扫码支付')
        }
      } else if (paymentMethod.value === 'allinpay' && (response.data.qr_code || response.data.pay_html)) {
        const returnedPayType = String(response.data.pay_type || 'qrcode')
        allinpayPayType.value = returnedPayType
        allinpayChannelPayType.value = String(response.data.allinpay_pay_type || allinpaySubPayType.value)
        if (returnedPayType === 'html' && response.data.pay_html) {
          message.success('正在跳转到支付页面...')
          const blob = new Blob([String(response.data.pay_html)], { type: 'text/html;charset=utf-8' })
          const blobUrl = URL.createObjectURL(blob)
          if (!isMobileDevice.value) {
            const popup = window.open(blobUrl, '_blank')
            if (!popup) window.location.href = blobUrl
          } else {
            window.location.href = blobUrl
          }
        } else if (returnedPayType === 'jump' || returnedPayType === 'urlscheme') {
          if (!isMobileDevice.value) {
            const popup = window.open(response.data.qr_code, '_blank')
            if (!popup) {
              window.location.href = response.data.qr_code
            }
            message.success('支付页已在新窗口打开，请完成支付')
          } else {
            message.success('正在跳转到支付页面...')
            window.location.href = response.data.qr_code
          }
        } else {
          message.success('支付订单创建成功，请扫码支付')
        }
      } else {
        message.success('支付订单创建成功，请扫码支付')
      }

      // 开始轮询支付状态
      startPaymentPolling(response.data.order_id)
    } else {
      message.error(response.data?.message || '创建支付订单失败')
    }
  } catch (error: any) {
    console.error('创建支付订单失败:', error)

    // 处理购买限制错误
    const errorMessage = error.response?.data?.message || '创建支付订单失败，请稍后重试'
    const pendingOrderId = error.response?.data?.data?.orderId
    if (
      error.response?.status === 409 &&
      error.response?.data?.code === 'PENDING_ORDER_EXISTS' &&
      pendingOrderId
    ) {
      Modal.confirm({
        title: '存在未支付订单',
        content: `${errorMessage}
订单号：${pendingOrderId}
如确认未付款，可点击下方按钮立即取消旧订单后重新发起支付。`,
        okText: '取消旧订单',
        cancelText: '暂不取消',
        okType: 'danger',
        centered: true,
        zIndex: 2100,
        onOk: async () => {
          try {
            await axios.post(`/api/payment/cancel-order/${pendingOrderId}`, {})
            message.success('旧订单已取消，请重新点击支付')
          } catch (cancelErr: any) {
            message.error(cancelErr?.response?.data?.message || '取消旧订单失败，请稍后重试')
          }
        },
      })
    } else if (errorMessage.includes('限购') || errorMessage.includes('购买上限')) {
      message.error(errorMessage)
      // 刷新套餐列表以更新购买状态
      fetchRechargePackages()
    } else {
      message.error(errorMessage)
    }
  } finally {
    loading.value = false
  }
}

// 所有支付成功入口统一刷新余额，并先停止轮询，避免重复处理成功结果。
const handlePaymentSuccess = async (card: typeof welfareCard.value) => {
  if (paymentStatus.value === 'success') return
  paymentStatus.value = 'success'
  if (pollingTimer.value) {
    clearInterval(pollingTimer.value)
    pollingTimer.value = null
  }
  if (timeoutTimer.value) {
    clearTimeout(timeoutTimer.value)
    timeoutTimer.value = null
  }

  await updateUserBalance()
  currentStep.value = 2
  welfareCard.value = card || null
  message.success('支付成功！点数已到账')

  // 有福利卡：不自动关闭，让用户手动关闭。
  if (!welfareCard.value) {
    setTimeout(() => {
      emit('close')
      resetModal()
    }, 3000)
  }
}

// 开始轮询支付状态
const startPaymentPolling = (orderIdToCheck: string) => {
  const timer = setInterval(async () => {
    try {
      const response = await axios.get(`/api/payment/check-status/${orderIdToCheck}`, {})

      if (response.data.status === 'success') {
        await handlePaymentSuccess(response.data.welfare_card)
      } else if (response.data.status === 'failed') {
        // 支付失败
        paymentStatus.value = 'failed'
        clearInterval(timer)

        // 清除超时定时器
        if (timeoutTimer.value) {
          clearTimeout(timeoutTimer.value)
          timeoutTimer.value = null
        }

        message.error('支付失败，请重试')
      }
    } catch (error) {
      console.error('检查支付状态失败:', error)
    }
  }, 2000) // 每2秒检查一次

  pollingTimer.value = timer

  // 5分钟后停止轮询
  const timeout = setTimeout(() => {
    clearInterval(timer)
    if (paymentStatus.value === 'pending') {
      message.warning('支付超时，请重新发起支付')
    }
    timeoutTimer.value = null
  }, 180000)

  timeoutTimer.value = timeout
}

// 手动检查支付宝订单状态
const handleManualCheckAlipay = async () => {
  if (!orderId.value) {
    message.error('订单ID不存在')
    return
  }

  loading.value = true
  try {
    const response = await axios.post(`/api/payment/manual-check-alipay/${orderId.value}`, {}, {})

    if (response.data.success) {
      await handlePaymentSuccess(response.data.welfare_card)
    } else {
      message.info(response.data.message || '订单尚未支付成功')
    }
  } catch (error: any) {
    console.error('手动检查支付状态失败:', error)
    message.error(error.response?.data?.message || '检查支付状态失败')
  } finally {
    loading.value = false
  }
}

// 重置弹窗状态
const resetModal = () => {
  paymentGeneration++
  currentStep.value = 0
  paymentQRCode.value = ''
  jvqianbaoPayType.value = 'qrcode'
  jvqianbaoSubPayType.value = 'wxpay'
  jvqianbaoChannelPayType.value = ''
  allinpayPayType.value = 'qrcode'
  allinpaySubPayType.value = 'wxpay'
  allinpayChannelPayType.value = ''
  orderId.value = ''
  paymentStatus.value = 'pending'
  quantity.value = config.value?.min_quantity || 1
  selectedPackage.value = null
  paymentMethod.value = ''
  availablePaymentMethods.value = []
  cardPurchaseSettings.value = null
  welfareCard.value = null
  redeemingWelfare.value = false
  if (pollingTimer.value) {
    clearInterval(pollingTimer.value)
    pollingTimer.value = null
  }
  if (timeoutTimer.value) {
    clearTimeout(timeoutTimer.value)
    timeoutTimer.value = null
  }
}

// 支付成功手动关闭
const handleSuccessClose = () => {
  emit('close')
  resetModal()
}

// 福利卡策略描述
const policyDesc = (policy: number, fee: number) => {
  const map: Record<number, string> = {
    1: '无绑定，任意用户可使用',
    2: '仅限本人使用',
    3: '仅限他人使用，建议赠送他人',
    4: `本人使用扣 ${fee} 配额手续费，他人使用不扣（建议赠送他人）`,
  }
  return map[policy] || '无绑定'
}
const policyColor = (policy: number) => {
  return { 1: 'blue', 2: 'green', 3: 'orange', 4: 'gold' }[policy] || 'blue'
}
const canSelfRedeem = (policy: number) => policy !== 3 // 策略3（仅限他人）本人不能兑换

// 复制卡密
const copyWelfareCode = () => {
  if (welfareCard.value?.code) {
    navigator.clipboard.writeText(welfareCard.value.code)
    message.success('卡密已复制')
  }
}

// 立即兑换福利卡
const redeemWelfareCard = async () => {
  if (!welfareCard.value?.code) return
  redeemingWelfare.value = true
  try {
    const resp = await axios.post('/api/card-key/user/preview', { code: welfareCard.value.code })
    if (!resp.data.success) {
      message.error(resp.data.message || '无法兑换')
      return
    }
    const { fee, fee_reason, points, points_to_add } = resp.data.data
    const doRedeem = async () => {
      const r = await axios.post('/api/card-key/user/redeem', { code: welfareCard.value.code })
      if (r.data.success) {
        message.success(r.data.message)
        welfareCard.value = { ...welfareCard.value, status: 'used' }
        await updateUserBalance()
      } else {
        message.error(r.data.message || '兑换失败')
      }
    }
    // 统一弹确认弹窗
    const reasonText = fee > 0 && fee_reason ? `\n原因：${fee_reason}` : ''
    const feeDesc = fee > 0
      ? `需扣除 ${fee} 配额手续费${reasonText}，实际到账 ${points_to_add} 配额`
      : `将到账 ${points_to_add} 配额`
    const contentText = `该福利卡面值 ${points} 配额，${feeDesc}。\n\n确认兑换？`
    Modal.confirm({
      title: '确认兑换',
      content: h('div', { style: 'white-space: pre-wrap; word-break: break-word;' }, contentText),
      okText: '确认兑换',
      cancelText: '取消',
      zIndex: 2000,
      onOk: async () => { await doRedeem() },
    })
  } catch (e: any) {
    message.error(e?.response?.data?.message || '兑换失败')
  } finally {
    redeemingWelfare.value = false
  }
}

// 关闭弹窗时清理定时器
const handleClose = async () => {
  // 如果当前在支付步骤且有订单ID，需要确认是否取消订单
  if (currentStep.value === 1 && orderId.value) {
    Modal.confirm({
      title: '确认取消订单',
      content:
        '您确定要取消当前订单吗？如果您已经完成支付，取消订单可能会导致充值不到账。建议等待支付完成后再关闭页面。',
      okText: '确定取消',
      cancelText: '继续支付',
      okType: 'danger',
      centered: true,
      zIndex: 2000,
      onOk: async () => {
        try {
          await axios.post(`/api/payment/cancel-order/${orderId.value}`, {})
          message.info('订单已取消')
        } catch (error: any) {
          console.error('取消订单失败:', error)
          message.error('取消订单失败，请稍后重试')
        }

        // 清理定时器并关闭弹窗
        if (pollingTimer.value) {
          clearInterval(pollingTimer.value)
          pollingTimer.value = null
        }
        if (timeoutTimer.value) {
          clearTimeout(timeoutTimer.value)
          timeoutTimer.value = null
        }
        resetModal()
        emit('close')
      },
      onCancel: () => {
        // 用户选择继续支付，不做任何操作
      },
    })
    return
  }

  // 非支付步骤，直接关闭
  if (pollingTimer.value) {
    clearInterval(pollingTimer.value)
    pollingTimer.value = null
  }
  if (timeoutTimer.value) {
    clearTimeout(timeoutTimer.value)
    timeoutTimer.value = null
  }
  resetModal()
  emit('close')
}

const handlePackageSelect = (pkg: any) => {
  selectedPackage.value = pkg.id
  quantity.value = pkg.points
}

// 重新打开支付窗口
const reopenPaymentWindow = () => {
  if (paymentQRCode.value) {
    // 检测是否为移动设备
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    )

    if (isMobile) {
      // 移动设备：直接在当前标签页打开
      window.location.href = paymentQRCode.value
    } else {
      // PC端：在新窗口打开
      window.open(paymentQRCode.value, '_blank')
    }
  }
}

// 聚钱吧子支付方式与模式
const selectedPaymentMethodObj = computed(() =>
  availablePaymentMethods.value.find((m) => m.payment_method === paymentMethod.value)
)

const jvqianbaoSupportedPayTypes = computed<Array<'wxpay' | 'alipay'>>(() => {
  const raw = selectedPaymentMethodObj.value?.jvqianbao_pay_types
  if (Array.isArray(raw) && raw.length > 0) {
    const filtered = raw.filter((t: any): t is 'wxpay' | 'alipay' => t === 'wxpay' || t === 'alipay')
    if (filtered.length > 0) return filtered
  }
  return ['wxpay', 'alipay']
})

const jvqianbaoMode = computed<string>(() => {
  return String(selectedPaymentMethodObj.value?.jvqianbao_mode || 'direct')
})

const showJvqianbaoSubPayType = computed(() => {
  return (
    paymentMethod.value === 'jvqianbaopay' &&
    jvqianbaoMode.value !== 'cashier' &&
    jvqianbaoSupportedPayTypes.value.length > 0
  )
})

const allinpaySupportedPayTypes = computed<Array<'wxpay' | 'alipay' | 'unionpay'>>(() => {
  const raw = selectedPaymentMethodObj.value?.allinpay_pay_types
  if (Array.isArray(raw) && raw.length > 0) {
    const filtered = raw.filter(
      (t: any): t is 'wxpay' | 'alipay' | 'unionpay' => t === 'wxpay' || t === 'alipay' || t === 'unionpay'
    )
    if (filtered.length > 0) return filtered
  }
  return ['wxpay']
})

const showAllinpaySubPayType = computed(() => {
  return paymentMethod.value === 'allinpay' && allinpaySupportedPayTypes.value.length > 1
})

const paymentStepTitle = computed(() => {
  if (paymentMethod.value === 'jvqianbaopay') {
    if (jvqianbaoChannelPayType.value === 'wxpay') return '请使用微信支付扫码支付'
    if (jvqianbaoChannelPayType.value === 'alipay') return '请使用支付宝扫码支付'
    if (jvqianbaoChannelPayType.value === 'cashier') return '请在聚钱吧收银台完成支付'
  }
  if (paymentMethod.value === 'allinpay') {
    if (allinpayChannelPayType.value === 'wxpay') return '请使用微信支付扫码支付'
    if (allinpayChannelPayType.value === 'alipay') return '请使用支付宝完成支付'
    if (allinpayChannelPayType.value === 'unionpay') return '请使用银联云闪付扫码支付'
  }
  return `请使用${selectedPaymentMethodObj.value?.display_name || ''}扫码支付`
})

watch(
  [paymentMethod, jvqianbaoSupportedPayTypes, allinpaySupportedPayTypes],
  ([method, jqbSupported, allinSupported]) => {
    if (method === 'jvqianbaopay' && jqbSupported.length > 0 && !jqbSupported.includes(jvqianbaoSubPayType.value)) {
      jvqianbaoSubPayType.value = jqbSupported[0]
    }
    if (method === 'allinpay' && allinSupported.length > 0 && !allinSupported.includes(allinpaySubPayType.value)) {
      allinpaySubPayType.value = allinSupported[0]
    }
  },
  { immediate: true }
)

// 计算显示的费用信息
const selectedPkg = computed(() => packages.value.find((pkg) => pkg.id === selectedPackage.value))

// 推荐套餐：gift_card_enabled === 0 或未设置
const recommendedPackages = computed(() =>
  packages.value.filter((pkg) => Number(pkg.gift_card_enabled || 0) !== 1)
)

// 赠配额套餐：gift_card_enabled === 1
const giftCardPackages = computed(() =>
  packages.value.filter((pkg) => Number(pkg.gift_card_enabled || 0) === 1)
)

// 设备检测
const isMobileDevice = computed(() => {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
})

const isIOSDevice = computed(() => {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)
})

const cost = computed(() => {
  if (selectedPkg.value) {
    return Number(selectedPkg.value.price ?? 0)
  } else {
    const calc = calculateTotal(quantity.value)
    return Number(calc.cost ?? 0)
  }
})

const bonus = computed(() => {
  if (selectedPkg.value) {
    return Number(selectedPkg.value.bonus_points ?? 0)
  } else {
    const calc = calculateTotal(quantity.value)
    return Math.floor(Number(calc.bonus ?? 0))
  }
})

const total = computed(() => {
  if (selectedPkg.value) {
    return Number(selectedPkg.value.points ?? 0) + bonus.value
  } else {
    const calc = calculateTotal(quantity.value)
    return Number(calc.total ?? 0)
  }
})

// 检查当前选中的套餐是否可以购买
const canPurchaseSelectedPackage = computed(() => {
  const selectedPkg = packages.value.find((pkg) => pkg.id === selectedPackage.value)
  if (!selectedPkg) return true // 自定义数量时默认允许
  return selectedPkg.can_purchase
})

// 购买按钮文本
const purchaseButtonText = computed(() => {
  if (loading.value) return '创建订单中...'

  const selectedPkg = packages.value.find((pkg) => pkg.id === selectedPackage.value)

  // 检查是否已达购买限制
  if (selectedPkg && !selectedPkg.can_purchase) {
    return '已达购买上限'
  }

  // 显示剩余购买次数
  if (selectedPkg && selectedPkg.max_purchase_count && selectedPkg.user_purchased_count > 0) {
    const remaining = selectedPkg.max_purchase_count - selectedPkg.user_purchased_count
    return `立即支付 ¥${cost.value.toFixed(2)} (还可购买${remaining}次)`
  }

  return `立即支付 ¥${cost.value.toFixed(2)}`
})

const stepItems = computed(() => [
  {
    title: '选择套餐',
    icon: h(CreditCardOutlined),
  },
  {
    title: '扫码支付',
    icon:
      paymentMethod.value === 'wechat'
        ? h(WechatOutlined)
        : paymentMethod.value === 'alipay'
        ? h(AlipayOutlined)
        : h(CreditCardOutlined),
  },
  {
    title: '支付完成',
    icon: h(CheckCircleOutlined),
  },
])

// 推荐套餐仅与推荐套餐比较；赠配额套餐保持原有计算范围。
const getBaseUnitPrice = (pkg: any) => {
  const comparisonPackages = Number(pkg.gift_card_enabled || 0) === 1
    ? packages.value
    : recommendedPackages.value
  if (comparisonPackages.length === 0) return 0

  // 计算每个套餐的单价，找出最高的
  const unitPrices = comparisonPackages.map((pkg) => {
    const price = parseFloat(pkg.price || 0)
    const points = parseFloat(pkg.points || 1)
    return price / points
  })

  return Math.max(...unitPrices)
}

// 计算折扣百分比（返回整数，如 89 表示 8.9折）
const getDiscountPercentage = (pkg: any) => {
  if (!pkg.points || !pkg.price) return 100

  // 如果套餐明确提供了折扣字段，优先使用
  if (pkg.discount_rate && pkg.discount_rate < 1) {
    return Math.round(pkg.discount_rate * 100)
  }
  if (pkg.discount && pkg.discount < 100) {
    return Math.round(pkg.discount)
  }

  // 计算当前套餐的单价
  const currentUnitPrice = parseFloat(pkg.price) / parseFloat(pkg.points)

  // 获取基准单价（原价）
  const baseUnitPrice = getBaseUnitPrice(pkg)

  if (baseUnitPrice === 0) return 100

  // 计算折扣百分比
  const discountPercentage = (currentUnitPrice / baseUnitPrice) * 100

  return Math.round(discountPercentage)
}

// 根据折扣返回徽章文本
const getDiscountBadge = (pkg: any) => {
  const discount = getDiscountPercentage(pkg)

  if (discount <= 80) return '超值'
  if (discount <= 90) return '热门'
  // 9折及以上（包括原价）都显示优惠
  return ''
}

const getLotteryTicketsText = (pkg: any): string => {
  if (!pkg) return ''
  const tickets = pkg.lottery_tickets
  if (tickets === null || tickets === undefined) return ''
  const text = String(tickets).trim()
  if (!text) return ''
  const count = Number(text)
  if (!Number.isFinite(count) || count <= 0) return ''
  return text
}

// 重新打开或切换用户时丢弃旧支付信息，迟到的响应不应改写新弹窗。
watch(
  [() => props.visible, () => props.user?.id],
  async ([visible]) => {
    resetModal()
    if (visible) {
      const generation = paymentGeneration
      // 如果没有配置，先设置默认配置确保界面可用
      if (!config.value) {
        setDefaultConfig()
      }
      // 同时加载充值数据和支付方式，两个都成功后才显示内容
      configLoading.value = true
      configLoadSuccess.value = false
      for (let attempt = 0; attempt < 2; attempt++) {
        const [rechargeSuccess, paymentSuccess] = await Promise.all([
          fetchRechargeData(),
          fetchPaymentMethods(),
        ])
        if (generation !== paymentGeneration) return
        configLoadSuccess.value = rechargeSuccess && paymentSuccess
        if (configLoadSuccess.value) break
      }

      configLoading.value = false
    }
  },
  { immediate: true }
)

// 组件初始化时确保有默认配置
onMounted(() => {
  if (!config.value) {
    setDefaultConfig()
  }
})

onUnmounted(() => {
  paymentGeneration++
  if (pollingTimer.value) {
    clearInterval(pollingTimer.value)
  }
  if (timeoutTimer.value) {
    clearTimeout(timeoutTimer.value)
  }
})
</script>

<style scoped>
@import './RechargeModal.css';
</style>
