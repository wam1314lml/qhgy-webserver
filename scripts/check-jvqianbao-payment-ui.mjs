import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

function compileSfc(relPath) {
  const fullPath = path.join(ROOT, relPath)
  const source = fs.readFileSync(fullPath, 'utf8')
  const { descriptor, errors } = parse(source, { filename: fullPath })
  assert.equal(errors.length, 0, `${relPath} SFC parse errors: ${errors.map((e) => e.message).join('; ')}`)

  const script = compileScript(descriptor, { id: relPath })
  const tpl = compileTemplate({
    source: descriptor.template.content,
    filename: fullPath,
    id: relPath,
    compilerOptions: {
      bindingMetadata: script.bindings,
    },
  })
  assert.equal(tpl.errors.length, 0, `${relPath} template compile errors: ${tpl.errors.join('; ')}`)
  return { source, descriptor, script, tpl }
}

// 1. AdminPaymentSettings.vue
{
  const { source } = compileSfc('src/components/AdminPaymentSettings.vue')
  assert.ok(source.includes("editingMerchant.payment_method === 'jvqianbaopay'"), '管理面板商户表单应包含聚钱吧分支')
  for (const field of [
    'editingMerchant.config.pid',
    'editingMerchant.config.sign_type',
    'editingMerchant.config.pay_type',
    'editingMerchant.config.method',
    'editingMerchant.config.device',
    'editingMerchant.config.private_key',
    'editingMerchant.config.platform_public_key',
    'editingMerchant.config.md5_key',
    'editingMerchant.config.api_url',
    'editingMerchant.config.notify_url',
    'editingMerchant.config.return_url',
    'editingMerchant.config.channel_id',
    'editingMerchant.config.merchant_id',
  ]) {
    assert.ok(source.includes(field), `AdminPaymentSettings 缺少聚钱吧字段: ${field}`)
  }
  assert.ok(source.includes("if (pm === 'jvqianbaopay')"), 'emptyConfig 应支持 jvqianbaopay')
  assert.ok(source.includes('value="both">微信+支付宝'), 'AdminPaymentSettings 应支持微信+支付宝双通道')
  assert.ok(source.includes('value="cashier">聚合收银台'), 'AdminPaymentSettings 应支持聚合收银台模式')
  assert.ok(source.includes('jvqianbaoDefaults'), 'AdminPaymentSettings 应展示自动推导的回调/跳转地址')
  assert.ok(source.includes("case 'jvqianbaopay':"), 'getPaymentIcon 应支持 jvqianbaopay')
  assert.ok(source.includes("method.payment_method === 'jvqianbaopay'"), 'getMethodDesc 应支持 jvqianbaopay')
  console.log('PASS 1: AdminPaymentSettings.vue 聚钱吧渠道配置与 SFC 编译校验通过')
}

// 2. RechargeModal.vue
{
  const { source } = compileSfc('src/components/RechargeModal.vue')
  assert.ok(source.includes("method.payment_method === 'jvqianbaopay'"), 'RechargeModal 支付方式按钮应支持 jvqianbaopay')
  assert.ok(source.includes("paymentMethod.value === 'jvqianbaopay'"), 'RechargeModal 下单响应应处理 jvqianbaopay')
  assert.ok(source.includes('jvqianbaoPayType'), 'RechargeModal 应按 pay_type 区分 qrcode / jump / urlscheme / html')
  assert.ok(source.includes('showJvqianbaoSubPayType'), 'RechargeModal 应支持聚钱吧微信/支付宝子方式选择')
  assert.ok(
    /jvqianbaoSupportedPayTypes\.value\.length\s*>\s*0\b/.test(source),
    'RechargeModal 仅启用微信或仅启用支付宝时也应显示付款渠道'
  )
  assert.ok(source.includes('orderPayload.pay_type = jvqianbaoSubPayType.value'), 'RechargeModal 下单应透传 pay_type')
  assert.ok(source.includes('PENDING_ORDER_EXISTS'), 'RechargeModal 409 待支付拦截应提供一键取消旧订单')
  assert.ok(source.includes('window.open(response.data.qr_code'), 'RechargeModal PC 端跳转支付应优先新标签页打开')
  assert.ok(source.includes('前往支付页面'), 'RechargeModal 跳转模式应提供重新打开支付页面按钮')
  console.log('PASS 2: RechargeModal.vue 聚钱吧支付交互与 SFC 编译校验通过')
}

// 3. RechargeStatistics.vue
{
  const { source } = compileSfc('src/components/RechargeStatistics.vue')
  assert.ok(source.includes('overview.today.channels.jvqianbaopay'), 'RechargeStatistics 概览应展示聚钱吧渠道统计')
  assert.ok(source.includes("jvqianbaopay: '聚钱吧'"), 'RechargeStatistics 文本映射应包含聚钱吧')
  assert.ok(source.includes("jvqianbaopay: 'gold'"), 'RechargeStatistics 标签颜色应包含聚钱吧')
  console.log('PASS 3: RechargeStatistics.vue 聚钱吧统计展示与 SFC 编译校验通过')
}

// 4. PointTransactionHistory.vue & PaymentMethodSelector.vue
{
  const { source: histSrc } = compileSfc('src/components/PointTransactionHistory.vue')
  assert.ok(histSrc.includes("jvqianbaopay: '聚钱吧'"), 'PointTransactionHistory 应包含聚钱吧名称映射')

  const { source: selSrc } = compileSfc('src/components/PaymentMethodSelector.vue')
  assert.ok(selSrc.includes("case 'jvqianbaopay':"), 'PaymentMethodSelector 应包含聚钱吧图标映射')
  console.log('PASS 4: PointTransactionHistory.vue 与 PaymentMethodSelector.vue 校验通过')
}

console.log('\n✅ 全部聚钱吧前端支付 UI 回归测试通过 (4/4)')
