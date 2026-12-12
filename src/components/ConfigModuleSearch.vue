<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { Select } from 'ant-design-vue'

type Section = { id: string; tab: string; title: string; keywords?: string }
const props = defineProps<{
  sections: Section[]
  active: string
  disabled?: boolean
  tabs?: readonly (string | { key: string; label: string })[]
}>()
const emit = defineEmits<{ (event: 'jump', section: Section): void }>()
const bar = ref<HTMLElement>()
const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\s·/（）()]+/g, '')
const options = computed(() => {
  const tabs = props.tabs?.map(tab => typeof tab === 'string' ? { key: tab, label: tab } : tab)
  const groups = tabs ?? [...new Set(props.sections.map(item => item.tab))].map(key => ({ key, label: key }))
  return groups.flatMap(tab => props.sections.filter(item => item.tab === tab.key && item.title).map(item => {
    const label = tab.label + ' · ' + item.title
    return { label, value: item.id, text: normalize(label + ' ' + (item.keywords || '')) }
  }))
})
function matches(input: string, option?: Record<string, unknown>) {
  const text = typeof option?.text === "string" ? option.text : ''
  return input.trim().split(/\s+/).every(word => text.includes(normalize(word)))
}

let navigation = 0
let highlight: HTMLElement | undefined
let timer: ReturnType<typeof setTimeout> | undefined
function clearHighlight() {
  clearTimeout(timer)
  highlight?.removeAttribute('data-module-focus')
  highlight = undefined
}
onBeforeUnmount(() => { navigation++; clearHighlight() })
async function jump(value: unknown) {
  const ticket = ++navigation
  const section = props.sections.find(item => item.id === value)
  if (!section || props.disabled) return
  // Navigation only: never use the missing-field acknowledgement or edit the configuration.
  emit('jump', section)
  await nextTick()
  if (ticket !== navigation || props.disabled || props.active !== section.tab || !bar.value) return
  const root = bar.value.closest('.game-config-page, .config-shell')
  const target = Array.from(root?.querySelectorAll<HTMLElement>('[data-config-module]') || [])
    .find(node => node.dataset.configModule === section.id && node.getClientRects().length)
  if (!target) return
  clearHighlight()
  const details = target.closest('details')
  if (details) details.open = true
  highlight = target
  target.dataset.moduleFocus = ''
  timer = setTimeout(clearHighlight, 2000)
  target.tabIndex = -1
  target.focus({ preventScroll: true })
  const offset = 56 + (bar.value.closest('.tabs-container')?.getBoundingClientRect().height || 0) + 12
  window.scrollTo({ top: Math.max(0, window.scrollY + target.getBoundingClientRect().top - offset),
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}
</script>
<template>
  <div ref="bar" class="config-module-search">
    <Select :value="[]" show-search allow-clear :disabled="disabled"
      :options="options" :filter-option="matches" :list-height="280"
      placeholder="搜索全部页签模块，选择后跳转" aria-label="搜索全部页签模块"
      not-found-content="无匹配结果" style="width: 100%" @change="jump" />
  </div>
</template>
<style scoped>
.config-module-search { width: 100%; min-width: 0; padding: 4px 0 12px; box-sizing: border-box; }
:global([data-config-module][data-module-focus]) { outline: 2px solid #1677ff; outline-offset: 2px; border-radius: 4px; }
@media (max-width: 600px) {
  .config-module-search :deep(.ant-select-selector) { min-height: 40px; align-items: center; }
  .config-module-search :deep(.ant-select-selection-search-input) { height: 100%; font-size: 16px; }
  .config-module-search :deep(.ant-select-single) { height: 40px; }
}
</style>
