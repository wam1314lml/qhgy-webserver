import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc'

function loadModeModule() {
  const source = readFileSync(new URL('../src/utils/accountCardMode.ts', import.meta.url), 'utf8')
    .replace(/^export /gm, '')
  const combined = `${source}\nreturn {
    ACCOUNT_CARD_MODE_STORAGE_KEY,
    DEFAULT_ACCOUNT_CARD_MODE,
    normalizeAccountCardMode,
    readAccountCardMode,
    saveAccountCardMode,
  };`
  const compiled = ts.transpileModule(combined, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText
  return new Function(compiled)()
}

function createMemoryStorage() {
  const map = new Map()
  return {
    map,
    getItem(key) { return map.has(key) ? map.get(key) : null },
    setItem(key, value) { map.set(key, String(value)) },
    removeItem(key) { map.delete(key) },
  }
}

const api = loadModeModule()

// 1. 默认值与合法化
assert.equal(api.DEFAULT_ACCOUNT_CARD_MODE, 'normal')
assert.equal(api.normalizeAccountCardMode(undefined), 'normal')
assert.equal(api.normalizeAccountCardMode(null), 'normal')
assert.equal(api.normalizeAccountCardMode(''), 'normal')
assert.equal(api.normalizeAccountCardMode('invalid'), 'normal')
assert.equal(api.normalizeAccountCardMode('normal'), 'normal')
assert.equal(api.normalizeAccountCardMode('compact'), 'compact')

// 2. 持久化读写：首次默认普通，切换简洁后写入并可恢复，退出登录不丢失
const storage = createMemoryStorage()
assert.equal(api.readAccountCardMode(storage), 'normal')
assert.equal(api.saveAccountCardMode('compact', storage), true)
assert.equal(storage.getItem(api.ACCOUNT_CARD_MODE_STORAGE_KEY), 'compact')
assert.equal(api.readAccountCardMode(storage), 'compact')

storage.setItem('token', 'fake-token')
storage.removeItem('token')
assert.equal(api.readAccountCardMode(storage), 'compact')

assert.equal(api.saveAccountCardMode('normal', storage), true)
assert.equal(api.readAccountCardMode(storage), 'normal')

// 3. 异常缓存与禁用 storage 安全回退到默认普通模式
storage.setItem(api.ACCOUNT_CARD_MODE_STORAGE_KEY, 'corrupted-value')
assert.equal(api.readAccountCardMode(storage), 'normal')

const brokenStorage = {
  getItem() { throw new Error('blocked') },
  setItem() { throw new Error('quota') },
}
assert.equal(api.readAccountCardMode(brokenStorage), 'normal')
assert.equal(api.saveAccountCardMode('compact', brokenStorage), false)
assert.equal(api.readAccountCardMode(null), 'normal')
assert.equal(api.saveAccountCardMode('compact', null), false)

// 4. Vue 组件编译与关键接线检查
for (const name of ['Dashboard', 'TopNavBar', 'ScriptConfig', 'AccountGuildSummary']) {
  const source = readFileSync(new URL(`../src/components/${name}.vue`, import.meta.url), 'utf8')
  const { descriptor, errors } = parse(source)
  assert.deepEqual(errors, [], `${name}.vue SFC parse`)
  const script = compileScript(descriptor, { id: `card-mode-${name}` })
  const template = compileTemplate({
    source: descriptor.template.content,
    filename: `${name}.vue`,
    id: `card-mode-${name}`,
    compilerOptions: { bindingMetadata: script.bindings },
  })
  assert.deepEqual(template.errors, [], `${name}.vue template compile`)
}

const dashboardSrc = readFileSync(new URL('../src/components/Dashboard.vue', import.meta.url), 'utf8')
assert.match(dashboardSrc, /#right-prefix/)
assert.match(dashboardSrc, /卡片显示：/)
assert.match(dashboardSrc, /setCardMode\('normal'\)/)
assert.match(dashboardSrc, /setCardMode\('compact'\)/)

const scriptConfigSrc = readFileSync(new URL('../src/components/ScriptConfig.vue', import.meta.url), 'utf8')
assert.match(scriptConfigSrc, /useAccountCardMode/)
assert.match(scriptConfigSrc, /isCompactCardMode/)
assert.match(scriptConfigSrc, /<AccountGuildSummary[\s\S]*compact\s*\/>/)

console.log('PASS check-account-card-mode (defaults, localStorage persistence, error fallback, SFC wiring)')
