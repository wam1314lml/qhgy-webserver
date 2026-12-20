import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build, transform } from 'esbuild'
import ts from 'typescript'
import { parse } from '@vue/compiler-sfc'
import { compile, createSSRApp, computed, h, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { loadSharePageModel } from './config-share-page-model.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({
  stdin: {
    contents: `
export * from './src/pages/game-config/defaultConfig';
export * from './src/pages/game-config/normalizeConfigSelects';
export * from './src/pages/game-config/utils';
`,
    resolveDir: root,
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
})
const helpers = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`
)
const { adapter: shareAdapter } = await loadSharePageModel(root)

const load = (value) => {
  const config = helpers.deepMerge(helpers.createDefaultGameConfig(), structuredClone(value))
  helpers.normalizeGameConfigSelects(config)
  return config
}

const defaults = load({})
assert.equal(defaults.order.customer.floralCoinTimedEnabled, false)
assert.equal(defaults.order.customer.floralCoinStartTime, '00:00')
assert.equal(defaults.order.customer.floralCoinEndTime, '09:00')

for (const bad of ['true', 'false', 0, 1, null, [], {}]) {
  assert.equal(
    load({ order: { customer: { floralCoinTimedEnabled: bad } } }).order.customer
      .floralCoinTimedEnabled,
    false,
  )
}
assert.equal(
  load({ order: { customer: { floralCoinStartTime: 'bad', floralCoinEndTime: 'bad' } } }).order
    .customer.floralCoinStartTime,
  '00:00',
)
assert.equal(
  load({ order: { customer: { floralCoinStartTime: 'bad', floralCoinEndTime: 'bad' } } }).order
    .customer.floralCoinEndTime,
  '09:00',
)
assert.equal(
  load({ order: { customer: { floralCoinEndTime: '99:99' } } }).order.customer.floralCoinEndTime,
  '23:59',
)

const custom = load({
  order: {
    customer: {
      enabled: true,
      floralCoinEnabled: true,
      floralCoinCount: 1,
      floralCoinTimedEnabled: true,
      floralCoinStartTime: '22:15',
      floralCoinEndTime: '09:25',
    },
  },
})
assert.equal(custom.order.customer.floralCoinTimedEnabled, true)
assert.equal(custom.order.customer.floralCoinStartTime, '22:15')
assert.equal(custom.order.customer.floralCoinEndTime, '09:25')

const exported = shareAdapter.exportConfig(custom)
assert.deepEqual(
  shareAdapter.preview(defaults, exported).config.order.customer,
  custom.order.customer,
)
const oldShare = {
  format: 1,
  project: 'qhgy',
  schemaVersion: 1,
  config: { order: { customer: { floralCoinEnabled: true, floralCoinCount: 2 } } },
}
const mergedOld = shareAdapter.preview(custom, oldShare).config.order.customer
assert.equal(mergedOld.floralCoinTimedEnabled, true)
assert.equal(mergedOld.floralCoinStartTime, '22:15')
assert.equal(mergedOld.floralCoinEndTime, '09:25')

const source = await readFile(new URL('../src/pages/GameConfigPage.vue', import.meta.url), 'utf8')
const parsed = parse(source)
assert.deepEqual(parsed.errors, [])
const ast = ts.createSourceFile(
  'page.ts',
  parsed.descriptor.scriptSetup.content,
  ts.ScriptTarget.Latest,
  true,
)
const names = [
  'residentOrderHourOptions',
  'residentOrderMinuteOptions',
  'parseResidentOrderTime',
  'customerCoinTimePart',
  'customerCoinStartHour',
  'customerCoinStartMinute',
  'customerCoinEndHour',
  'customerCoinEndMinute',
]
const declarations = names.map((name) => {
  const statement = ast.statements.find(
    (item) =>
      ts.isVariableStatement(item) &&
      item.declarationList.declarations.some((decl) => decl.name.getText(ast) === name),
  )
  assert.ok(statement, `缺少页面声明 ${name}`)
  return statement.getText(ast)
})
const executable = await transform(declarations.join('\n'), { loader: 'ts', format: 'cjs' })
const config = ref(helpers.createDefaultGameConfig())
const env = { ...helpers, computed, config }
const page = new Function(
  ...Object.keys(env),
  `${executable.code}\nreturn { ${names.join(', ')} };`,
)(...Object.values(env))

const form = (name) =>
  source.match(
    new RegExp(
      `<CustomFormItem\\b[^>]*name="${name.replaceAll('.', '\\.')}"[\\s\\S]*?<\\/CustomFormItem>`,
    ),
  )?.[0]
const timedSwitchForm = form('order.customer.floralCoinTimedEnabled')
const timedRangeForm = form('order.customer.floralCoinStartTime')
assert.ok(timedSwitchForm && timedRangeForm, '缺少限时果园币表单项')
assert.ok(timedSwitchForm.includes('label="限时只做3果园币"'))
assert.ok(timedRangeForm.includes('label="限时时段"'))

let selectHandlers = []
const renderBlock = async (template) => {
  selectHandlers = []
  const app = createSSRApp({
    setup: () => ({
      config,
      residentOrderHourOptions: page.residentOrderHourOptions,
      residentOrderMinuteOptions: page.residentOrderMinuteOptions,
      customerCoinStartHour: page.customerCoinStartHour,
      customerCoinStartMinute: page.customerCoinStartMinute,
      customerCoinEndHour: page.customerCoinEndHour,
      customerCoinEndMinute: page.customerCoinEndMinute,
    }),
    render: compile(template),
  })
  app.component('CustomFormItem', {
    props: ['label', 'name', 'tooltip'],
    render() {
      return h('div', { 'data-name': this.name }, this.$slots.default?.())
    },
  })
  app.component('Switch', {
    props: ['checked'],
    render() {
      return h('input', { type: 'checkbox', checked: this.checked })
    },
  })
  app.component('Space', {
    render() {
      return h('div', this.$slots.default?.())
    },
  })
  const SelectOption = {
    props: ['value'],
    render() {
      return h('option', { value: this.value }, this.$slots.default?.())
    },
  }
  const Select = {
    props: ['value', 'ariaLabel', 'onUpdate:value'],
    render() {
      selectHandlers.push({
        label: this.$attrs['aria-label'],
        value: this.value,
        set: this['onUpdate:value'],
      })
      return h('select', { value: this.value }, this.$slots.default?.())
    },
  }
  Select.Option = SelectOption
  app.component('Select', Select)
  return renderToString(app)
}

const block = `<div>${timedSwitchForm}${timedRangeForm}</div>`
config.value.order.customer.enabled = true
config.value.order.customer.floralCoinEnabled = false
assert.equal((await renderBlock(block)).includes('order.customer.floralCoinTimedEnabled'), false)

config.value.order.customer.floralCoinEnabled = true
assert.equal((await renderBlock(block)).includes('order.customer.floralCoinTimedEnabled'), true)
assert.equal((await renderBlock(block)).includes('order.customer.floralCoinStartTime'), false)

config.value.order.customer.floralCoinTimedEnabled = true
const html = await renderBlock(block)
assert.ok(html.includes('order.customer.floralCoinStartTime'))
assert.equal(selectHandlers.length, 4)
assert.deepEqual(
  selectHandlers.map((s) => s.value),
  [0, 0, 9, 0],
)
selectHandlers[0].set(22)
selectHandlers[1].set(15)
selectHandlers[2].set(9)
selectHandlers[3].set(25)
assert.equal(config.value.order.customer.floralCoinStartTime, '22:15')
assert.equal(config.value.order.customer.floralCoinEndTime, '09:25')

config.value.order.customer.floralCoinEnabled = false
assert.equal((await renderBlock(block)).includes('order.customer.floralCoinStartTime'), false)
assert.equal(config.value.order.customer.floralCoinTimedEnabled, true, '隐藏不清空原开关')
assert.equal(config.value.order.customer.floralCoinStartTime, '22:15', '隐藏不清空原开始时间')
assert.equal(config.value.order.customer.floralCoinEndTime, '09:25', '隐藏不清空原结束时间')

console.log('PASS 顾客限时果园币UI：默认/严格布尔、时分联动、隐藏保值、分享导入与旧码兼容全部通过')
