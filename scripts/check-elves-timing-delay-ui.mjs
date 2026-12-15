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
export * from './src/pages/game-config/fmlRaceAcceptRules';
export * from './src/pages/game-config/utils';
`,
    resolveDir: root,
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
})
const helpers = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`)
const { adapter: shareAdapter } = await loadSharePageModel(root)
const source = await readFile(new URL('../src/pages/GameConfigPage.vue', import.meta.url), 'utf8')
const parsed = parse(source)
assert.deepEqual(parsed.errors, [])
const ast = ts.createSourceFile('page.ts', parsed.descriptor.scriptSetup.content, ts.ScriptTarget.Latest, true)
const names = [
  'clampInteger',
  'handleElvesDelayedHarvestMinutesBlur',
  'residentOrderHourOptions',
  'residentOrderMinuteOptions',
  'parseResidentOrderTime',
  'elvesPlantStartTimePart',
  'elvesPlantStartHour',
  'elvesPlantStartMinute',
  'saveConfig',
  'fetchConfig',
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
let saved = {}
const fail = (text) => {
  throw new Error(String(text))
}
const env = {
  ...helpers,
  computed,
  config,
  configLoaded: ref(true),
  accountId: ref(1),
  accountPlatform: ref(0),
  configShareVisible: ref(false),
  importConfigModalVisible: ref(false),
  loading: ref(false),
  loadGuard: { begin: () => 1, capture: () => 1, isCurrent: () => true },
  missingConfig: { begin: () => 1, capture: () => 1, current: () => true, record() {} },
  resolveAccountPlatform: async () => 0,
  loadAccounts: async () => [],
  console: { log() {}, error: fail },
  message: { warning: fail, error: fail },
  Modal: { error: fail },
  router: { push: fail },
  showConfigNoticeModal() {},
  axios: {
    async put(url, value) {
      assert.equal(url, '/api/game-accounts/1/setting')
      saved = JSON.parse(JSON.stringify(value))
      return { data: { success: true } }
    },
    async get(url) {
      assert.equal(url, '/api/game-accounts/1/setting')
      return { status: 200, data: { data: structuredClone(saved) } }
    },
  },
}
const page = new Function(
  ...Object.keys(env),
  `${executable.code}\nreturn { ${names.join(', ')} };`,
)(...Object.values(env))

const form = (name) =>
  source.match(new RegExp(`<CustomFormItem\\b[^>]*name="${name.replaceAll('.', '\\.')}"[\\s\\S]*?<\\/CustomFormItem>`))?.[0]

const startForm = form('plant.elves.plantStartTime')
const delaySwitchForm = form('plant.elves.delayedHarvestEnabled')
const delayMinForm = form('plant.elves.delayedHarvestMinutes')
assert.ok(startForm && delaySwitchForm && delayMinForm, '缺少果灵定时种植或延迟收获表单')
assert.ok(source.indexOf('name="plant.elves.plantStartTime"') > source.indexOf('name="plant.elves.selectedElvesIds"'))
assert.ok(source.indexOf('name="plant.elves.plantStartTime"') < source.indexOf('name="plant.elves.delayedHarvestEnabled"'))

let selectHandlers = []
let delayMinutesInput
const renderTemplate = async (template) => {
  selectHandlers = []
  const app = createSSRApp({
    setup: () => ({
      config,
      residentOrderHourOptions: page.residentOrderHourOptions,
      residentOrderMinuteOptions: page.residentOrderMinuteOptions,
      elvesPlantStartHour: page.elvesPlantStartHour,
      elvesPlantStartMinute: page.elvesPlantStartMinute,
      handleElvesDelayedHarvestMinutesBlur: page.handleElvesDelayedHarvestMinutesBlur,
    }),
    render: compile(template),
  })
  app.component('CustomFormItem', {
    props: ['label', 'tooltip'],
    setup: (props, { slots }) => () => h('section', { title: props.tooltip }, [props.label, slots.default?.()]),
  })
  app.component('Space', { setup: (_, { slots }) => () => h('div', slots.default?.()) })
  app.component('Select', {
    props: ['value'],
    emits: ['update:value'],
    setup(props, { emit, slots }) {
      selectHandlers.push((v) => emit('update:value', v))
      return () => h('select', { 'data-value': String(props.value) }, slots.default?.())
    },
  })
  app.component('Select.Option', {
    props: ['value'],
    setup: (props, { slots }) => () => h('option', { value: String(props.value) }, slots.default?.()),
  })
  app.component('Switch', {
    props: ['checked'],
    emits: ['update:checked'],
    setup: (props) => () => h('button', { 'aria-checked': String(props.checked) }),
  })
  app.component('CustomInputNumber', {
    props: ['value', 'min', 'max', 'step'],
    emits: ['update:value', 'blur'],
    setup(props, { emit }) {
      assert.equal(props.min, 1)
      assert.equal(props.max, 999)
      delayMinutesInput = (v) => {
        emit('update:value', v)
        emit('blur')
      }
      return () => h('input', { value: props.value, min: props.min, max: props.max })
    },
  })
  return renderToString(app)
}

// 1. 默认关闭时不显示
assert.equal((await renderTemplate(startForm + delaySwitchForm + delayMinForm)).includes('几点开始种'), false)
assert.equal(config.value.plant.elves.plantStartTime, '00:00')
assert.equal(config.value.plant.elves.delayedHarvestMinutes, 10)

// 2. 开启果灵种植后显示定时种植与延迟收获，支持修改时/分及 1~999 延迟分钟和低于 5 分钟提示
config.value.plant.elves.enabled = true
config.value.plant.elves.delayedHarvestEnabled = true
let html = await renderTemplate(startForm + delaySwitchForm + delayMinForm)
assert.ok(html.includes('几点开始种（时分）'))
assert.ok(html.includes('最低可设1分钟，低于5分钟存在好友摸不到的情况。'))
assert.equal(html.includes('注意：当前低于5分钟'), false)

selectHandlers[0](8)
selectHandlers[1](35)
assert.equal(config.value.plant.elves.plantStartTime, '08:35')

delayMinutesInput(3)
assert.equal(config.value.plant.elves.delayedHarvestMinutes, 3)
html = await renderTemplate(delayMinForm)
assert.ok(html.includes('注意：当前低于5分钟，存在好友摸不到的情况。'))

delayMinutesInput(0)
assert.equal(config.value.plant.elves.delayedHarvestMinutes, 1)
delayMinutesInput(1200)
assert.equal(config.value.plant.elves.delayedHarvestMinutes, 999)
delayMinutesInput(2)
assert.equal(config.value.plant.elves.delayedHarvestMinutes, 2)

// 3. 保存与重载往返
await page.saveConfig()
assert.equal(saved.plant.elves.plantStartTime, '08:35')
assert.equal(saved.plant.elves.delayedHarvestMinutes, 2)
config.value = helpers.createDefaultGameConfig()
await page.fetchConfig()
assert.equal(config.value.plant.elves.plantStartTime, '08:35')
assert.equal(config.value.plant.elves.delayedHarvestMinutes, 2)

// 4. 归一化边界校验
for (const [raw, expected] of [
  ['00:00', '00:00'],
  ['9:05', '09:05'],
  ['23:59', '23:59'],
  ['24:00', '00:00'],
  ['12:60', '00:00'],
  ['bad', '00:00'],
  [null, '00:00'],
  [undefined, '00:00'],
]) {
  const c = helpers.createDefaultGameConfig()
  c.plant.elves.plantStartTime = raw
  helpers.normalizeGameConfigSelects(c)
  assert.equal(c.plant.elves.plantStartTime, expected, `plantStartTime=${String(raw)}`)
}
for (const [raw, expected] of [
  [1, 1],
  [3, 3],
  [5, 5],
  [10, 10],
  [999, 999],
  [1000, 999],
  [0, 1],
  [-2, 1],
  [2.8, 2],
  ['4', 4],
  ['', 10],
  [null, 10],
  [undefined, 10],
  ['bad', 10],
  [false, 10],
]) {
  const c = helpers.createDefaultGameConfig()
  c.plant.elves.delayedHarvestMinutes = raw
  helpers.normalizeGameConfigSelects(c)
  assert.equal(c.plant.elves.delayedHarvestMinutes, expected, `delayedHarvestMinutes=${String(raw)}`)
}

// 5. 分享导出/导入及旧分享码保值
const exported = shareAdapter.exportConfig(config.value)
assert.equal(exported.config.plant.elves.plantStartTime, '08:35')
assert.equal(exported.config.plant.elves.delayedHarvestMinutes, 2)
const imported = shareAdapter.preview(helpers.createDefaultGameConfig(), exported).config
assert.equal(imported.plant.elves.plantStartTime, '08:35')
assert.equal(imported.plant.elves.delayedHarvestMinutes, 2)

const legacy = shareAdapter.exportConfig(helpers.createDefaultGameConfig())
delete legacy.config.plant.elves.plantStartTime
delete legacy.config.plant.elves.delayedHarvestMinutes
const mergedLegacy = shareAdapter.preview(config.value, legacy).config
assert.equal(mergedLegacy.plant.elves.plantStartTime, '08:35')
assert.equal(mergedLegacy.plant.elves.delayedHarvestMinutes, 2)

console.log('果灵定时种植与延迟收获前端检查通过：真实 Vue 控件/提示/失焦校验、保存重载、归一化与分享往返')
