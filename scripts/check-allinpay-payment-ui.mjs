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
    compilerOptions: { bindingMetadata: script.bindings },
  })
  assert.equal(tpl.errors.length, 0, `${relPath} template compile errors: ${tpl.errors.join('; ')}`)
  return { source }
}

// 1. AdminPaymentSettings.vue
{
  const { source } = compileSfc('src/components/AdminPaymentSettings.vue')
  assert.ok(source.includes("editingMerchant.payment_method === 'allinpay'"), '管理面板表单应包含通联支付分支')
  for (const field of [
    'editingMerchant.config.inst_no',
    'editingMerchant.config.mcht_id',
    'editingMerchant.config.trans_type',
    'editingMerchant.config.currency',
    'editingMerchant.config.big_product_type',
    'editingMerchant.config.payment_institution',
    'editingMerchant.config.private_key',
    'editingMerchant.config.platform_public_key',
    'editingMerchant.config.gateway',
    'editingMerchant.config.notify_url',
    'editingMerchant.config.return_url',
  ]) {
    assert.ok(source.includes(field), `AdminPaymentSettings 缺少通联支付字段: ${field}`)
  }
  assert.ok(source.includes("if (pm === 'allinpay')"), 'emptyConfig 应支持 allinpay')
  assert.ok(source.includes('allinpayDefaults'), 'AdminPaymentSettings 应展示自动推导的通联回调/跳转地址')
  assert.ok(source.includes("case 'allinpay':"), 'getPaymentIcon 应支持 allinpay')
  console.log('PASS 1: AdminPaymentSettings.vue 通联支付配置与 SFC 编译校验通过')
}

// 2. RechargeModal.vue
{
  const { source } = compileSfc('src/components/RechargeModal.vue')
  assert.ok(source.includes("method.payment_method === 'allinpay'"), 'RechargeModal 支付方式按钮应支持 allinpay')
  assert.ok(source.includes("paymentMethod.value === 'allinpay'"), 'RechargeModal 下单响应应处理 allinpay')
  assert.ok(source.includes('showAllinpaySubPayType'), 'RechargeModal 应支持通联微信+支付宝子方式选择')
  assert.ok(source.includes('orderPayload.pay_type = allinpaySubPayType.value'), 'RechargeModal 下单应透传 allinpay pay_type')
  console.log('PASS 2: RechargeModal.vue 通联支付交互与 SFC 编译校验通过')
}

// 3. RechargeStatistics.vue
{
  const { source } = compileSfc('src/components/RechargeStatistics.vue')
  assert.ok(source.includes('overview.today.channels.allinpay'), 'RechargeStatistics 概览应展示通联支付统计')
  assert.ok(source.includes("allinpay: '通联支付'"), 'RechargeStatistics 文本映射应包含通联支付')
  assert.ok(source.includes("allinpay: 'geekblue'"), 'RechargeStatistics 标签颜色应包含通联支付')
  console.log('PASS 3: RechargeStatistics.vue 通联支付统计展示与 SFC 编译校验通过')
}

// 4. PointTransactionHistory.vue & PaymentMethodSelector.vue
{
  const { source: histSrc } = compileSfc('src/components/PointTransactionHistory.vue')
  assert.ok(histSrc.includes("allinpay: '通联支付'"), 'PointTransactionHistory 应包含通联支付名称映射')

  const { source: selSrc } = compileSfc('src/components/PaymentMethodSelector.vue')
  assert.ok(selSrc.includes("case 'allinpay':"), 'PaymentMethodSelector 应包含通联支付图标映射')
  console.log('PASS 4: PointTransactionHistory.vue 与 PaymentMethodSelector.vue 校验通过')
}

console.log('\n✅ 全部通联支付(CNP)前端支付 UI 回归测试通过 (4/4)')
