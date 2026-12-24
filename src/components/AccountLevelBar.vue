<template>
  <div class="account-level-bar" aria-label="角色等级与特权">
    <a-tooltip :title="state.expTooltip" :trigger="['hover', 'click']">
      <div class="level-exp-cluster" tabindex="0">
        <span class="level-label">
          <span class="level-prefix">Lv.</span>
          <strong class="level-num">{{ state.level }}</strong>
        </span>
        <div class="exp-meter">
          <div
            class="exp-track"
            role="progressbar"
            :aria-label="`等级经验进度 ${state.percentText || state.expText}`"
            :aria-valuenow="Math.round(state.progressPercent)"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              class="exp-fill"
              :class="{
                'is-max': state.isMaxLevel,
                'is-minimal': state.hasMinimalFill,
              }"
              :style="{ width: `${state.progressPercent}%` }"
            ></div>
          </div>
          <div class="exp-meta" :class="{ 'is-pending': !state.hasExp }">
            <span class="exp-ratio">{{ state.expText }}</span>
            <span v-if="state.percentText" class="exp-percent" :class="{ 'is-max': state.isMaxLevel }">
              {{ state.percentText }}
            </span>
          </div>
        </div>
      </div>
    </a-tooltip>

    <div class="level-badges">
      <a-tooltip :title="state.privilegeTooltip" :trigger="['hover', 'click']">
        <span
          class="level-pill vip-pill"
          :class="`is-${state.privilegeStatus}`"
          tabindex="0"
          :aria-label="state.privilegeTooltip"
        >
          <svg class="pill-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M2.2 12.2h11.6l-.9-6.6-2.9 2.6L8 4 6 8.2 3.1 5.6l-.9 6.6Z"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          </svg>
          <span>{{ state.privilegeLabel }}</span>
        </span>
      </a-tooltip>

      <a-tooltip :title="state.adCardTooltip" :trigger="['hover', 'click']">
        <span
          class="level-pill privilege-pill"
          :class="`is-${state.adCardStatus}`"
          tabindex="0"
          :aria-label="state.adCardTooltip"
        >
          <svg class="pill-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M8 1.9 3 4v3.8c0 3.1 2.1 5.4 5 6.3 2.9-.9 5-3.2 5-6.3V4L8 1.9Z"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <path
              v-if="state.adCardStatus === 'active'"
              d="M5.7 8.1 7.3 9.7 10.5 6.5"
              stroke="currentColor"
              stroke-width="1.45"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          <span>{{ state.adCardLabel }}</span>
        </span>
      </a-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { resolveAccountLevelState } from '../utils/accountLevel'

const props = defineProps<{
  attrs?: unknown
  now?: number
}>()

const state = computed(() => resolveAccountLevelState(props.attrs, props.now ?? Date.now()))
</script>

<style scoped>
.account-level-bar {
  container-type: inline-size;
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding-top: 8px;
  margin-bottom: 9px;
  border-top: 1px solid rgba(var(--theme-primary-rgb, 4, 120, 87), 0.12);
}

.level-exp-cluster {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: 1 1 auto;
  min-width: 0;
  cursor: default;
  border-radius: 6px;
}

.level-exp-cluster:focus-visible,
.level-pill:focus-visible {
  outline: 2px solid rgba(245, 158, 11, 0.6);
  outline-offset: 1px;
}

.level-label {
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  flex: none;
  white-space: nowrap;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.level-prefix {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  letter-spacing: -0.01em;
}

.level-num {
  font-size: 15px;
  font-weight: 700;
  color: #1e293b;
}

.exp-meter {
  flex: 1 1 auto;
  min-width: 44px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-top: 1px;
}

.exp-track {
  width: 100%;
  height: 7px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.085);
  overflow: hidden;
  position: relative;
}

.exp-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%);
  transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}

.exp-fill.is-minimal {
  min-width: 4px;
}

.exp-fill.is-max {
  background: linear-gradient(90deg, #f59e0b 0%, #facc15 100%);
}

.exp-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 11px;
  line-height: 13px;
  color: #64748b;
  font-variant-numeric: tabular-nums;
  min-width: 0;
}

.exp-meta.is-pending {
  color: #94a3b8;
}

.exp-ratio {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.exp-percent {
  flex: none;
  font-weight: 600;
  color: #b45309;
  white-space: nowrap;
}

.exp-percent.is-max {
  color: #d97706;
  letter-spacing: 0.02em;
}

.level-badges {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
}

.level-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: default;
  box-sizing: border-box;
  font-variant-numeric: tabular-nums;
}

.pill-icon {
  width: 12px;
  height: 12px;
  flex: none;
}

/* VIP 特权胶囊：生效态淡金圆角徽章，未开通 / 待同步为低对比灰态 */
.vip-pill.is-active {
  background: linear-gradient(180deg, #fffbeb 0%, #fef3c7 100%);
  border: 1px solid #f0cc75;
  color: #a16207;
}

.vip-pill.is-inactive {
  background: rgba(15, 23, 42, 0.04);
  border: 1px solid rgba(15, 23, 42, 0.11);
  color: #94a3b8;
}

.vip-pill.is-unknown {
  background: rgba(15, 23, 42, 0.025);
  border: 1px dashed rgba(148, 163, 184, 0.45);
  color: #94a3b8;
}

/* 免广告卡胶囊：生效态淡绿带勾盾牌徽章，未开通 / 待同步区分展示 */
.privilege-pill.is-active {
  background: linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%);
  border: 1px solid #86efac;
  color: #15803d;
}

.privilege-pill.is-inactive {
  background: rgba(15, 23, 42, 0.04);
  border: 1px solid rgba(15, 23, 42, 0.11);
  color: #94a3b8;
}

.privilege-pill.is-unknown {
  background: rgba(15, 23, 42, 0.025);
  border: 1px dashed rgba(148, 163, 184, 0.45);
  color: #94a3b8;
}

@container (max-width: 296px) {
  .account-level-bar {
    gap: 5px;
  }

  .level-exp-cluster {
    gap: 5px;
  }

  .level-prefix {
    font-size: 11px;
  }

  .level-num {
    font-size: 13.5px;
  }

  .exp-meta {
    font-size: 10px;
    line-height: 12px;
  }

  .level-pill {
    height: 20px;
    padding: 0 6px;
    font-size: 10.5px;
    gap: 2px;
  }

  .pill-icon {
    width: 10.5px;
    height: 10.5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .exp-fill {
    transition: none;
  }
}
</style>
