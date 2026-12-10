<template>
  <section class="seller-overview" aria-label="卖家角色概览" :aria-busy="loading">
    <div class="overview-heading">
      <b>角色出售概览</b>
      <span class="overview-state" :class="state">{{ loading ? '正在同步状态…' : statusLabel }}</span>
    </div>
    <dl class="overview-metrics">
      <div v-for="metric in metrics" :key="metric.key" class="overview-metric" :data-metric="metric.key">
        <dd>{{ !loading && usable ? metric.value ?? '—' : '—' }}</dd>
        <dt>
          <span>{{ metric.label }}</span>
          <details v-if="metric.help" class="metric-help">
            <summary :aria-label="metric.label + '说明'" :title="metric.help">ⓘ</summary>
            <p>{{ metric.help }}</p>
          </details>
        </dt>
      </div>
    </dl>
    <p v-if="warning && usable && !loading" class="overview-warning" role="status">⚠ {{ warning }}</p>
    <p v-else-if="message && !loading" class="overview-message">{{ message }}</p>
    <small v-if="sampledAtText && !loading" class="overview-sampled">脚本状态更新于 {{ sampledAtText }}</small>
  </section>
</template>
<script setup lang="ts">
defineProps<{
  metrics: { key: string; label: string; value: string | null; help?: string }[]
  state: 'ready' | 'pending' | 'offline' | 'stale' | 'error'
  statusLabel: string
  usable: boolean
  loading: boolean
  message?: string
  warning?: string
  sampledAtText?: string
}>()
</script>
<style scoped>
.seller-overview{grid-column:1/-1;width:100%;min-width:0;border:1px solid var(--market-line,#d5e7de);background:var(--market-paper,#fcfffd);border-radius:11px;padding:13px 15px;margin:0 0 9px}
.overview-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 0 12px;font-size:12px}
.overview-state{font-size:11px;color:var(--market-muted,#62786c);text-align:right}.overview-state.ready{color:var(--market-jade,#007f58)}.overview-state.offline,.overview-state.stale,.overview-state.error{color:#9c6a22}
.overview-metrics{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:0;margin:0}
.overview-metric{min-width:0;text-align:center;padding:3px 9px;border-right:1px solid var(--market-line,#d9e7df)}.overview-metric:last-child{border:0}
.overview-metric dd{font-size:23px;line-height:1.4;font-weight:600;font-variant-numeric:tabular-nums;color:var(--market-jade,#007f58);margin:0 0 4px;overflow-wrap:anywhere}
.overview-metric dt{font-size:11px;font-weight:400;color:var(--market-muted,#62786c);display:flex;align-items:center;justify-content:center;gap:3px;flex-wrap:wrap}
.overview-message{font-size:11px;color:var(--market-muted,#62786c);line-height:1.65;margin:12px 0 0}.overview-sampled{display:block;font-size:10px;color:#7a9082;margin:4px 0 0}
.overview-warning{margin:12px 0 0;padding:8px 10px;border:1px solid #edd7ae;border-radius:7px;background:#fff8e9;color:#875b16;font-size:12px;line-height:1.65;overflow-wrap:anywhere}
.metric-help{position:relative}.metric-help summary{list-style:none;cursor:pointer;font-size:12px;color:#6c8978;padding:0 2px}.metric-help summary::-webkit-details-marker{display:none}
.metric-help p{position:absolute;z-index:5;right:-10px;top:18px;width:min(260px,70vw);margin:0;padding:11px 13px;background:#fff;border:1px solid #cfdfd5;border-radius:8px;box-shadow:0 5px 18px #19462b1a;color:#466656;font-size:12px;line-height:1.75;text-align:left}
.metric-help summary:focus-visible{outline:2px solid var(--market-jade,#007f58);outline-offset:2px;border-radius:3px}
@media(max-width:640px){.seller-overview{padding:12px 10px}.overview-heading{font-size:11px;padding-bottom:10px}.overview-state{font-size:10px}.overview-metric{padding:2px 5px}.overview-metric dd{font-size:18px;line-height:1.5}.overview-metric dt{font-size:10px}.metric-help p{position:fixed;left:16px;right:16px;top:auto;bottom:84px;width:auto;max-width:none;z-index:1200}.overview-metric[data-metric="friends"] dd{font-size:16px}.overview-warning{font-size:11px}}
@media(max-width:380px){.overview-metric{padding:2px 3px}.overview-metric dd{font-size:16px}.overview-metric dt{font-size:9px;gap:0}.overview-metric[data-metric="friends"] dd{font-size:14px}.overview-heading{align-items:flex-start}.overview-message,.overview-sampled{font-size:10px}}
</style>
