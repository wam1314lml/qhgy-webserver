<template>
  <button type="button" class="account-position-fab" :disabled="disabled"
    aria-label="卡片位置" title="卡片位置" aria-haspopup="dialog" :aria-expanded="open"
    @click="$emit('click')"><span>卡片</span><span>位置</span></button>
</template>
<script setup lang="ts">
defineProps<{ disabled?: boolean; open?: boolean }>()
defineEmits<{ click: [] }>()
</script>
<style scoped>
.account-position-fab {
  position: fixed;
  z-index: 98;
  left: max(24px, env(safe-area-inset-left));
  bottom: calc(158px + env(safe-area-inset-bottom));
  width: 48px; height: 48px; box-sizing: border-box;
  padding: 8px 0; border: 0; border-radius: 8px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  background: var(--theme-primary, #1677ff); color: white;
  box-shadow: 0 4px 12px rgba(0,0,0,.18);
  font: inherit; font-size: 12px; font-weight: 600; line-height: 15px;
  cursor: pointer;
}
.account-position-fab:hover:not(:disabled) { filter: brightness(1.08); }
.account-position-fab:focus-visible { outline: 2px solid var(--theme-primary, #1677ff); outline-offset: 3px; }
.account-position-fab:disabled { opacity: .5; cursor: not-allowed; }
</style>
<style>
/* The expanding batch menu occupies this column; do not leave an active button underneath. */
.script-config-container:has(.account-batch-fab .ant-float-btn-group-wrap:not([style*="display: none"])) .account-position-fab { visibility: hidden; }
</style>
