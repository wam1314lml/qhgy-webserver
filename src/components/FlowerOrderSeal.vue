<template>
  <span ref="slot" class="order-seal-slot" :class="{ compact }">
    <span
      v-if="seal"
      class="order-seal"
      :class="[seal.tone, { stamping }]"
      role="img"
      :aria-label="seal.label + '，订单已结束'"
      @animationend="stamping = false"
    >
      <span class="seal-inside"
        ><strong>{{ seal.label }}</strong
        ><small v-if="!compact">{{ date || '交割记录' }}</small></span
      >
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { orderSeal } from '../utils/flowerOrderPresentation'

const props = withDefaults(
  defineProps<{
    orderId: string
    status: string
    date?: string
    compact?: boolean
    pulse?: number
    animate?: boolean
  }>(),
  { date: '', compact: false, pulse: 0, animate: false },
)
const emit = defineEmits<{ played: [orderId: string] }>()
const seal = computed(() => orderSeal(props.status))
const slot = ref<HTMLElement | null>(null)
const stamping = ref(false)
let motion: MediaQueryList | undefined
const stopAnimation = () => {
  if (document.hidden || motion?.matches) stamping.value = false
}
watch(
  () => [props.orderId, props.pulse, props.status] as const,
  ([id, pulse], [oldId]) => {
    stamping.value = false
    if (id !== oldId || !pulse || !props.animate || props.status !== 'completed') return
    emit('played', id)
    if (document.hidden || motion?.matches) return
    const rect = slot.value?.getBoundingClientRect()
    const clip = slot.value?.closest('.delivery-detail-scroll')?.getBoundingClientRect()
    if (
      rect &&
      rect.bottom > Math.max(0, clip?.top ?? 0) &&
      rect.top < Math.min(window.innerHeight, clip?.bottom ?? window.innerHeight) &&
      rect.right > 0 &&
      rect.left < window.innerWidth
    ) {
      stamping.value = true
    }
  },
  { flush: 'post' },
)
onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', stopAnimation)
  document.addEventListener('visibilitychange', stopAnimation)
})
onBeforeUnmount(() => {
  motion?.removeEventListener('change', stopAnimation)
  document.removeEventListener('visibilitychange', stopAnimation)
})
</script>

<style scoped>
.order-seal-slot{display:inline-flex;align-items:center;justify-content:center;width:116px;min-height:84px;flex:none;padding:5px}
.order-seal{position:relative;display:inline-flex;justify-content:center;color:var(--market-seal,#b84061);border:2px solid currentColor;border-radius:5px;padding:3px;width:100px;opacity:.91;transform:rotate(-9deg);transform-origin:50% 50%;flex:none}
.order-seal::before{content:"";position:absolute;inset:5px;border:1px solid currentColor;border-radius:2px;pointer-events:none}
.seal-inside{display:flex;min-height:54px;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:5px 2px;line-height:1.4}
.seal-inside strong{font-family:"Songti SC",STSong,SimSun,serif;font-size:23px;font-weight:900;letter-spacing:3px;white-space:nowrap;margin-left:3px}
.seal-inside small{font-size:8px;font-weight:600;letter-spacing:1px;white-space:nowrap}
.order-seal.partial{color:#9c741f}.order-seal.partial strong{font-size:17px;letter-spacing:2px}.order-seal.neutral{color:#74867b}.order-seal.neutral strong{font-size:21px}
.compact{width:auto;min-height:0;padding:3px 4px}.compact .order-seal{width:auto;border-width:1px;padding:2px 7px;border-radius:3px;transform:rotate(-5deg)}
.compact:empty{display:none}
.compact .order-seal::before{display:none}.compact .seal-inside{min-height:0;padding:0;line-height:1.55}.compact .seal-inside strong{font-family:inherit;font-size:11px;font-weight:650;letter-spacing:1px;margin:0}
.stamping{animation:market-receipt-stamp 420ms both}.compact .stamping{animation-name:market-receipt-stamp-compact}
@keyframes market-receipt-stamp{0%{opacity:0;transform:translateY(-14px) scale(1.48) rotate(-18deg);animation-timing-function:cubic-bezier(.55,.06,.68,.19)}52%{opacity:.96;transform:translateY(1px) scale(.96) rotate(-8deg);animation-timing-function:cubic-bezier(.22,1,.36,1)}100%{opacity:.91;transform:translateY(0) scale(1) rotate(-9deg)}}
@keyframes market-receipt-stamp-compact{0%{opacity:0;transform:translateY(-7px) scale(1.32) rotate(-12deg);animation-timing-function:cubic-bezier(.55,.06,.68,.19)}52%{opacity:.96;transform:translateY(1px) scale(.96) rotate(-4deg);animation-timing-function:cubic-bezier(.22,1,.36,1)}100%{opacity:.91;transform:translateY(0) scale(1) rotate(-5deg)}}
@media(max-width:480px){.order-seal-slot:not(.compact){width:98px;min-height:74px}.order-seal{width:85px}.seal-inside{min-height:49px}.seal-inside strong{font-size:20px;letter-spacing:2px}.order-seal.partial strong{font-size:15px}.order-seal.neutral strong{font-size:18px}.seal-inside small{font-size:7px}.compact .seal-inside strong{font-size:10px}}
@media(prefers-reduced-motion:reduce){.stamping{animation:none!important}}
</style>
