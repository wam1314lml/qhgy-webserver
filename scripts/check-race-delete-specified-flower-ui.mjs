import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { parse } from '@vue/compiler-sfc'
import { compile, createSSRApp, h, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { loadSharePageModel } from './config-share-page-model.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const bundle = await build({
  stdin: {
    contents: `
export * from './src/pages/game-config/defaultConfig';
export * from './src/pages/game-config/normalizeConfigSelects';
export * from './src/pages/game-config/options';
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

const load = (value, platform = 3) => {
  const config = helpers.deepMerge(helpers.createDefaultGameConfig(), structuredClone(value))
  helpers.normalizeGameConfigSelects(config, platform)
  return config
}

// 1. 默认值
const defaults = load({})
assert.equal(defaults.union.fmlRace.deleteSpecifiedFlowerTask, false)
assert.deepEqual(defaults.union.fmlRace.deleteSpecifiedFlowerIds, [])

// 2. 严格布尔校验
for (const bad of ['true', 'false', 0, 1, null, [], {}]) {
  const parsed = load({
    union: {
      fmlRace: {
        deleteSpecifiedFlowerTask: bad,
      },
    },
  }).union.fmlRace
  assert.equal(parsed.deleteSpecifiedFlowerTask, false)
}
assert.equal(
  load({ union: { fmlRace: { deleteSpecifiedFlowerTask: true } } }).union.fmlRace.deleteSpecifiedFlowerTask,
  true,
)

// 3. 双渠道（微信 platform=3 / 支付宝 platform=1）水果 ID 校验、去重与允许空数组
for (const platform of [3, 1]) {
  const normalized = load({
    union: {
      fmlRace: {
        deleteSpecifiedFlowerTask: true,
        deleteSpecifiedFlowerIds: [50001, '50001', '50002', '9999999', 'bad', '', null],
      },
    },
  }, platform).union.fmlRace
  assert.deepEqual(normalized.deleteSpecifiedFlowerIds, ['50001', '50002'])

  const empty = load({
    union: {
      fmlRace: {
        deleteSpecifiedFlowerTask: true,
        deleteSpecifiedFlowerIds: [],
      },
    },
  }, platform).union.fmlRace
  assert.deepEqual(empty.deleteSpecifiedFlowerIds, [])
}

// 4. 配置分享往返与旧分享兼容（旧分享缺字段保留接收方原设置）
const custom = load({
  union: {
    fmlRace: {
      deleteTask: true,
      deleteTaskMaxScore: 0,
      keepSystemUpgrade: true,
      keepPlayerUpgrade: true,
      deleteSpecifiedFlowerTask: true,
      deleteSpecifiedFlowerIds: ['50001', '50002'],
    },
  },
})
const exported = shareAdapter.exportConfig(custom)
const imported = shareAdapter.preview(defaults, exported).config.union.fmlRace
assert.equal(imported.deleteSpecifiedFlowerTask, true)
assert.deepEqual(imported.deleteSpecifiedFlowerIds, ['50001', '50002'])

const oldShare = {
  format: 1,
  project: 'qhgy',
  schemaVersion: 1,
  config: {
    union: {
      fmlRace: {
        deleteTask: true,
        deleteTaskMaxScore: 15,
      },
    },
  },
}
const mergedOld = shareAdapter.preview(custom, oldShare).config.union.fmlRace
assert.equal(mergedOld.deleteTaskMaxScore, 15)
assert.equal(mergedOld.deleteSpecifiedFlowerTask, true)
assert.deepEqual(mergedOld.deleteSpecifiedFlowerIds, ['50001', '50002'])

// 5. Vue SFC 模板结构、位置顺序、渲染显隐与双向绑定检查
const source = await readFile(new URL('../src/pages/GameConfigPage.vue', import.meta.url), 'utf8')
const parsed = parse(source, { filename: 'GameConfigPage.vue' })
assert.deepEqual(parsed.errors, [])
const tpl = parsed.descriptor.template?.content ?? ''

const unclaimedIndex = tpl.indexOf('name="union.fmlRace.deleteUnclaimedMinutes"')
const switchIndex = tpl.indexOf('name="union.fmlRace.deleteSpecifiedFlowerTask"')
const selectIndex = tpl.indexOf('name="union.fmlRace.deleteSpecifiedFlowerIds"')
const smallAccountIndex = tpl.indexOf('name="union.fmlRace.smallAccountExclusiveEnabled"')
assert.ok(unclaimedIndex > 0 && switchIndex > unclaimedIndex && selectIndex > switchIndex && smallAccountIndex > selectIndex,
  '删除指定种植水果任务控件应位于无人认领删除之后、小号专属之前')

const switchForm = tpl.match(/<CustomFormItem\b[^>]*name="union\.fmlRace\.deleteSpecifiedFlowerTask"[\s\S]*?<\/CustomFormItem>/)?.[0]
const selectForm = tpl.match(/<CustomFormItem\b[^>]*name="union\.fmlRace\.deleteSpecifiedFlowerIds"[\s\S]*?<\/CustomFormItem>/)?.[0]
assert.ok(switchForm && selectForm, '缺少删除指定种植水果任务开关或多选表单项')
assert.ok(switchForm.includes('label="删除指定种植水果任务"'))
assert.ok(selectForm.includes('label="删除指定种植水果任务"'))
assert.ok(selectForm.includes('mode="multiple"'))
assert.ok(selectForm.includes('allow-empty'))
assert.ok(selectForm.includes('show-search'))
assert.ok(selectForm.includes('getFlowerPickerOptions(config.union.fmlRace.deleteSpecifiedFlowerIds)'))

const config = ref(helpers.createDefaultGameConfig())
let emitSwitch
let emitSelect
async function renderForms() {
  const app = createSSRApp({
    setup: () => ({
      config,
      getFlowerPickerOptions: (ids) => helpers.getFlowerPickerOptions(ids, 3),
    }),
    render: compile(`<div>${switchForm}${selectForm}</div>`),
  })
  app.component('CustomFormItem', {
    props: ['label', 'name', 'tooltip'],
    setup: (props, { slots }) => () => h('section', { 'data-name': props.name }, [h('label', props.label), slots.default?.()]),
  })
  app.component('Switch', {
    props: ['checked'],
    emits: ['update:checked'],
    setup(props, { emit }) {
      emitSwitch = (v) => emit('update:checked', v)
      return () => h('button', { 'data-switch': '1', 'aria-checked': String(props.checked) })
    },
  })
  app.component('CustomSelect', {
    props: {
      value: { default: undefined },
      options: { type: Array, default: () => [] },
      allowEmpty: { type: Boolean, default: false },
    },
    emits: ['update:value'],
    setup(props, { emit }) {
      emitSelect = (v) => emit('update:value', v)
      return () => h('select', {
        'data-select': '1',
        'data-allow-empty': String(props.allowEmpty),
        'data-count': String(Array.isArray(props.options) ? props.options.length : 0),
        'data-val': JSON.stringify(props.value),
      })
    },
  })
  return renderToString(app)
}

// deleteTask=false 时两项均隐藏
let html = await renderForms()
assert.equal(html.includes('data-switch="1"'), false)
assert.equal(html.includes('data-select="1"'), false)

// deleteTask=true、deleteSpecifiedFlowerTask=false 时仅显示开关
config.value.union.fmlRace.deleteTask = true
html = await renderForms()
assert.equal(html.includes('data-switch="1"'), true)
assert.equal(html.includes('aria-checked="false"'), true)
assert.equal(html.includes('data-select="1"'), false)

// 开启开关并选择多种水果
emitSwitch(true)
assert.equal(config.value.union.fmlRace.deleteSpecifiedFlowerTask, true)
html = await renderForms()
assert.equal(html.includes('data-select="1"'), true)
assert.equal(html.includes('data-allow-empty="true"'), true)
emitSelect(['50001', '50002'])
assert.deepEqual(config.value.union.fmlRace.deleteSpecifiedFlowerIds, ['50001', '50002'])

// 关闭 deleteTask 隐藏时不清空已选开关与水果列表
config.value.union.fmlRace.deleteTask = false
html = await renderForms()
assert.equal(html.includes('data-switch="1"'), false)
assert.equal(html.includes('data-select="1"'), false)
assert.equal(config.value.union.fmlRace.deleteSpecifiedFlowerTask, true)
assert.deepEqual(config.value.union.fmlRace.deleteSpecifiedFlowerIds, ['50001', '50002'])

console.log('qhgy race deleteSpecifiedFlower UI & config-share checks passed')
