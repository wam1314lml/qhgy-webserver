import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { parse } from '@vue/compiler-sfc'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/ScriptConfig.vue', import.meta.url), 'utf8')
const { descriptor, errors } = parse(source)
assert.deepEqual(errors, [])
const ast = ts.createSourceFile('card.ts', descriptor.scriptSetup.content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
const names = ['formatGameAccountName', 'formatAccountCardTitle']
const functions = ast.statements.filter(s => ts.isVariableStatement(s) && s.declarationList.declarations.some(d => names.includes(d.name.getText(ast)))).map(s => s.getText(ast)).join('\n')
assert.equal(functions.match(/const format/g)?.length, 2)
const js = ts.transpileModule(functions + '\nthis.format = formatGameAccountName; this.title = formatAccountCardTitle;', { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText
const ctx = {}; vm.runInNewContext(js, ctx)
const passwordPlatforms = ['0']
let checks = 0
for (const platform of [...Array.from({ length: 12 }, (_, i) => i), null, undefined, '', 'unknown']) {
  for (const value of [platform, typeof platform === 'number' ? String(platform) : platform]) {
    for (const [username, masked] of [['test12345678', 'test1234****'], ['a仙🍑b1', 'a****'], ['1234', '****'], ['桃🍑', '**'], ['', '--']]) {
      const input = Object.freeze({ platform: value, username, nickname: username })
      const expected = !username ? '--' : passwordPlatforms.includes(String(value)) ? masked : username
      assert.equal(ctx.format(input), expected, `platform=${value}`)
      assert.equal(ctx.title(input), expected, '标题回退不泄露原账号')
      assert.equal(ctx.title({ ...input, nickname: '角色名字' }), '角色名字', '独立昵称不遮挡')
      assert.equal(ctx.title({ platform: value, username }), expected, '无昵称回退')
      checks++
    }
  }
}
assert.match(descriptor.template.content, /游戏账号：[\s\S]*?formatGameAccountName\(account\)/)
assert.match(descriptor.template.content, /formatAccountCardTitle\(account\)/)
console.log(`PASS ${checks} channel/name scenarios; raw values unchanged, title and account line connected`)
