<template>
  <div class="evt-board">
    <div class="evt-board-cells" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
      :aria-label="grid.label || '棋盘'">
      <button v-for="cell in cells" :key="cell.id" type="button" class="evt-board-cell"
        :class="{ 'is-occupied': cell.status === 'taken', 'is-selected': selectedId === cell.id }"
        :title="cell.tip" :aria-label="cell.tip || cell.title || '空位'" :aria-pressed="selectedId === cell.id"
        @click="selectedId = selectedId === cell.id ? null : cell.id" @keydown.esc="selectedId = null">
        <img v-if="imageSrc(cell) && !failedImages.has(imageSrc(cell))" :src="imageSrc(cell)" alt=""
          class="evt-board-cell-image" draggable="false" @error="failedImages.add(imageSrc(cell))" />
        <span v-else-if="cell.title" class="evt-board-cell-title">{{ cell.title }}</span>
        <small v-if="cell.subtitle">{{ cell.subtitle }}</small>
      </button>
    </div>
    <div class="evt-board-detail" aria-live="polite">{{ selected?.tip || '点击格子查看等级与位置' }}</div>
  </div>
</template>

<script setup lang="ts">
// 沿用寻道 EVT 的 mode=board 协议；资源限定为随网页发布的原版特调图片。
import { computed, ref } from 'vue'

interface BoardCell {
  id: string | number
  title: string
  subtitle?: string
  status?: string
  tip?: string
  image?: string
}
const props = defineProps<{ grid: { label?: string; columns?: number; items: BoardCell[] } }>()
const columns = computed(() => {
  const value = Number(props.grid.columns)
  return Number.isInteger(value) && value >= 1 && value <= 12 ? value : 4
})
const cells = computed(() => (Array.isArray(props.grid.items) ? props.grid.items : []).slice(0, 144))
const selectedId = ref<string | number | null>(null)
const selected = computed(() => cells.value.find(cell => cell.id === selectedId.value))
const imageSrc = (cell: BoardCell) => /^\/evt-assets\/qhgy-2048\/drink-(?:[1-9]|10|11)\.png$/.test(cell.image || '') ? cell.image! : ''
const failedImages = ref(new Set<string>())
</script>

<style scoped>
.evt-board { width: 100%; max-width: 340px; margin-top: 10px; min-width: 0; }
.evt-board-cells { display: grid; gap: 6px; width: 100%; padding: 8px; box-sizing: border-box; border-radius: 10px; background: #f5dd9e; border: 1px solid #deb466; }
.evt-board-cell {
  position: relative; box-sizing: border-box; width: 100%; min-width: 0; aspect-ratio: 1; padding: 3px;
  display: flex; flex-direction: column; justify-content: center; align-items: center;
  border: 1px solid #ebd49b; border-radius: 7px; background: #fff7d6;
  color: #99641e; font: inherit; cursor: pointer; overflow: hidden;
}
.evt-board-cell.is-occupied { background: #fffbeb; }
.evt-board-cell-image { width: 100%; height: 100%; object-fit: contain; min-height: 0; pointer-events: none; }
.evt-board-cell small { position: absolute; right: 2px; bottom: 2px; border-radius: 4px; padding: 1px 3px; background: #fffbebed; color: #94621c; font-size: 10px; line-height: 1.3; font-weight: 700; font-variant-numeric: tabular-nums; }
.evt-board-cell-title { font-size: clamp(10px, 3vw, 13px); font-weight: 700; max-width: 100%; line-height: 1.3; padding-bottom: 14px; overflow-wrap: anywhere; }
.evt-board-cell:active { transform: scale(.97); }
.evt-board-cell.is-selected { box-shadow: inset 0 0 0 2px #b87922; }
.evt-board-cell:focus-visible { outline: 2px solid #2563eb; outline-offset: 1px; z-index: 1; }
.evt-board-detail { min-height: 18px; padding-top: 6px; color: #748094; font-size: 11px; line-height: 1.6; overflow-wrap: anywhere; }
</style>
