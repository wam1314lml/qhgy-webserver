<template>
  <div class="evt-view">
    <div class="evt-toolbar">
      <span class="evt-toolbar-info">已加载 {{ totalEventCount }} 条事件。{{ historyNotice }}</span>
      <button class="evt-clear-btn" @click="$emit('refresh')" title="重新读取当前状态与最近事件">重新读取</button>
    </div>
    <div v-if="cards.length === 0" class="evt-empty">
      <div class="evt-empty-icon">📭</div>
      <p>暂无事件数据</p>
      <p class="evt-empty-hint">状态与事件记录读取后将在此显示</p>
    </div>

    <div v-else class="evt-cards">
      <div
        v-for="card in cards"
        :key="card.module"
        class="evt-card"
        :class="`evt-card--${card.latestStatus}`"
      >
        <!-- ══ 卡片头部 ══ -->
        <div class="evt-card-header">

          <!-- 标题行 + 右侧统计 -->
          <div class="evt-card-title-row">
            <div class="evt-card-title-left">
              <span class="evt-card-module">{{ card.module }}</span>
              <!-- 副标题 -->
              <span v-if="card.layout?.subtitle" class="evt-card-subtitle">{{ card.layout.subtitle }}</span>
              <button
                v-if="isInventoryModule(card.module)"
                type="button"
                class="evt-copy-inventory-btn"
                :title="`复制全部${card.module}`"
                @click="copyFlowerInventory(card)"
              >复制全部</button>
              <div v-if="card.module === '水果库存'" class="evt-inventory-search-group">
                <input v-model="fruitInventorySearch" type="search" class="evt-inventory-search"
                  placeholder="搜索水果名称" aria-label="搜索水果库存" @input="expandFruitInventory(card)" />
                <button v-if="fruitInventorySearch" type="button" class="evt-inventory-clear"
                  @click="clearFruitInventorySearch(card)">清空</button>
                <span v-if="fruitInventorySearch.trim()" class="evt-inventory-matches" role="status">
                  找到 {{ activeRankTab(card)?.items.length || 0 }} / {{ inventoryCategoryItems(card, activeRankTab(card)?.key).length }} 种
                </span>
              </div>
            </div>
            <!-- headerStats：右上角徽标 -->
            <div v-if="card.layout?.headerStats?.length" class="evt-header-stats">
              <span
                v-for="stat in card.layout.headerStats"
                :key="stat.label"
                class="evt-stat-badge"
                :style="statStyle(stat.color)"
                :title="stat.tip"
              >{{ stat.label }} {{ stat.value }}</span>
            </div>
            <!-- 降级：显示成功/失败/警告计数 -->
            <div v-else class="evt-card-badges">
              <span v-if="card.successCount > 0" class="evt-badge evt-badge--success">✓ {{ card.successCount }}</span>
              <span v-if="card.failedCount  > 0" class="evt-badge evt-badge--failed">✗ {{ card.failedCount }}</span>
              <span v-if="card.warningCount > 0" class="evt-badge evt-badge--warning">⚠ {{ card.warningCount }}</span>
              <span v-if="card.infoCount    > 0" class="evt-badge evt-badge--info">i {{ card.infoCount }}</span>
            </div>
          </div>

          <!-- 最近事件摘要行 -->
          <div v-if="card.latest" class="evt-card-summary">
            <span class="evt-card-time">{{ formatTime(card.latest.ts) }}</span>
            <span class="evt-card-latest-title">{{ card.latest.title }}</span>
            <span v-if="card.latest.desc" class="evt-card-latest-desc">{{ card.latest.desc }}</span>
          </div>

          <!-- ┌─ 组件区 1: tags 标签行 ─┐ -->
          <div v-if="card.layout?.tags?.length" class="evt-tags">
            <span
              v-for="(tag, i) in card.layout.tags"
              :key="i"
              class="evt-tag"
              :style="statStyle(tag.color)"
              :title="tag.tip"
            >{{ tag.icon ? tag.icon + ' ' : '' }}{{ tag.label }}</span>
          </div>
          <!-- 降级：显示最近事件 gains -->
          <div v-else-if="card.latest?.gains?.length" class="evt-tags">
            <span v-for="g in card.latest.gains" :key="g.name" class="evt-tag evt-tag--blue">
              {{ g.icon || '' }} {{ g.name }} x{{ g.count }}
            </span>
          </div>

          <!-- ┌─ 组件区 2: progress 进度条 ─┐ -->
          <div v-if="card.layout?.progress" class="evt-progress-wrap">
            <div class="evt-progress-label">
              <span>{{ card.layout.progress.label }}</span>
              <span class="evt-progress-value">{{ card.layout.progress.current }}/{{ card.layout.progress.total }}</span>
            </div>
            <div class="evt-progress-bar">
              <div
                class="evt-progress-fill"
                :style="{
                  width: progressPct(card.layout.progress) + '%',
                  background: progressColor(card.layout.progress)
                }"
              ></div>
            </div>
          </div>

          <!-- ┌─ 组件区 3: 多进度条 multiProgress ─┐ -->
          <div v-if="card.layout?.multiProgress?.length" class="evt-multi-progress">
            <div v-for="(p, i) in card.layout.multiProgress" :key="i" class="evt-progress-wrap">
              <div class="evt-progress-label">
                <span>{{ p.label }}</span>
                <span class="evt-progress-value">{{ p.current }}/{{ p.total }}</span>
              </div>
              <div class="evt-progress-bar">
                <div class="evt-progress-fill" :style="{ width: progressPct(p) + '%', background: progressColor(p) }"></div>
              </div>
            </div>
          </div>

          <!-- ┌─ 组件区 4: 键值对列表 kvList ─┐ -->
          <div v-if="card.layout?.kvList?.length" class="evt-kv-list">
            <div v-for="(kv, i) in card.layout.kvList" :key="i" class="evt-kv-item">
              <span class="evt-kv-label">{{ kv.label }}</span>
              <span class="evt-kv-value" :style="kv.color ? { color: colorText(kv.color) } : {}">{{ kv.value }}</span>
            </div>
          </div>

          <!-- ┌─ 组件区 5: 告警横幅 alert ─┐ -->
          <div
            v-if="card.layout?.alert"
            class="evt-alert"
            :class="`evt-alert--${card.layout.alert.type || 'info'}`"
          >
            <span class="evt-alert-icon">{{ alertIcon(card.layout.alert.type) }}</span>
            <span>{{ card.layout.alert.message }}</span>
          </div>

        </div><!-- /evt-card-header -->

        <!-- ══ 可折叠区块 ══ -->

        <!-- ┌─ 组件区 6: grid 格子网格 ─┐ -->
        <template v-if="card.layout?.grid">
          <div class="evt-section-toggle" @click="toggleGrid(card)">
            <span>{{ card.layout.grid.label || '格子列表' }}（{{ card.layout.grid.items.length }} 个）</span>
            <span class="evt-toggle-arrow">{{ gridExpanded(card) ? '▲ 收起' : '▼ 展开' }}</span>
          </div>
          <EvtBoard v-if="gridExpanded(card) && card.layout.grid.mode === 'board'" :grid="card.layout.grid" />
          <div
            v-else-if="gridExpanded(card)"
            class="evt-grid"
            :class="{ 'evt-grid--guild-tasks': isGuildTaskModule(card.module) }"
            :style="gridStyle(card.layout.grid.columns)"
          >
            <div
              v-for="item in card.layout.grid.items"
              :key="item.id"
              class="evt-grid-item"
              :class="gridItemClass(item)"
              :title="item.tip"
            >
              <!-- 左上角编号 -->
              <span v-if="item.index != null" class="evt-grid-index">{{ item.index }}</span>
              <!-- 右上角角标 -->
              <span v-if="item.badge" class="evt-grid-badge" :style="statStyle(item.badgeColor)">{{ item.badge }}</span>
              <div class="evt-grid-title">{{ item.title }}</div>
              <div v-if="item.subtitle" class="evt-grid-subtitle">{{ item.subtitle }}</div>
              <!-- 分数 / 升级 -->
              <div v-if="item.isUpgrade" class="evt-grid-score">
                <span class="score-before">{{ item.score }}分</span>
                <span class="score-arrow">→</span>
                <span class="score-after">{{ item.scoreAfter }}分↑</span>
              </div>
              <div v-else-if="item.score != null" class="evt-grid-score">
                <span>{{ item.score }}分</span>
              </div>
              <!-- 额外数据行：tags -->
              <div v-if="item.tags?.length" class="evt-grid-tags">
                <span v-for="(t, ti) in item.tags" :key="ti" class="evt-tag evt-tag--xs" :style="statStyle(t.color)">{{ t.label }}</span>
              </div>
              <!-- 接取人 / 升级人 / 倒计时 / 进度 -->
              <div v-if="item.takenBy" class="evt-grid-taken">👤接: {{ item.takenBy }}</div>
              <div v-if="item.upgradeBy" class="evt-grid-upgrade-by">⬆️升: {{ item.upgradeBy }}</div>
              <div v-if="!item.takenBy && item.countdown" class="evt-grid-countdown" :class="{ 'evt-grid-countdown--locked': item.status === 'locked' }">⏳ {{ item.countdown }}</div>
              <div v-if="item.progress" class="evt-grid-progress">
                <div class="evt-grid-progress-bar">
                  <div class="evt-grid-progress-fill" :style="{ width: progressPct(item.progress) + '%' }"></div>
                </div>
                <span class="evt-grid-progress-text">{{ item.progress.current }}/{{ item.progress.total }}</span>
              </div>
            </div>
          </div>
        </template>

        <!-- ┌─ 组件区 7: table 表格（支持 tables 数组 / 向下兼容 table 单对象）─┐ -->
        <template v-for="(tbl, tblIdx) in resolvedTables(card)" :key="tblIdx">
          <div class="evt-section-toggle" @click="toggleSection(card.module, 'table_' + tblIdx)">
            <span>{{ tbl.label || '数据表格' }}（{{ tbl.rows.length }} 行）</span>
            <span class="evt-toggle-arrow">{{ expanded(card.module, 'table_' + tblIdx) ? '▲ 收起' : '▼ 展开' }}</span>
          </div>
          <div v-if="expanded(card.module, 'table_' + tblIdx)" class="evt-table-wrap">
            <table class="evt-table">
              <thead>
                <tr>
                  <th v-for="col in tbl.columns" :key="col.key">{{ col.label }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, ri) in tbl.rows"
                  :key="ri"
                  :class="row._rowClass"
                >
                  <td v-for="col in tbl.columns" :key="col.key">
                    <span :style="row[col.colorKey] ? { color: colorText(row[col.colorKey]) } : {}">
                      {{ row[col.key] ?? '—' }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <!-- ┌─ 组件区 8: rankTabs 可切换/独立折叠排行榜 ─┐ -->
        <template v-if="rankTabsFor(card).length">
          <template v-if="card.layout?.rankTabsMode === 'sections'">
            <template v-for="tab in rankTabsFor(card)" :key="tab.key">
              <div class="evt-section-toggle" @click="toggleSection(card.module, 'rankTab_' + tab.key)">
                <span>{{ tab.label }}（{{ tab.items.length }} {{ isInventoryModule(card.module) ? '种' : '名' }}）</span>
                <span class="evt-toggle-arrow">{{ expanded(card.module, 'rankTab_' + tab.key) ? '▲ 收起' : '▼ 展开' }}</span>
              </div>
              <div v-if="expanded(card.module, 'rankTab_' + tab.key) && card.module === '水果库存' && tab.key === 'stockLow'"
                class="evt-inventory-cultivation" role="group" aria-label="500库存以下培育状态">
                <span>培育状态</span>
                <button v-for="option in inventoryCultivationOptions" :key="option.key" type="button"
                  class="evt-inventory-cultivation-option" :aria-pressed="lowStockCultivation === option.key"
                  @click="lowStockCultivation = option.key">{{ option.label }}</button>
              </div>
              <FruitInventoryGrid v-if="expanded(card.module, 'rankTab_' + tab.key) && card.module === '水果库存' && (tab.items.length || tab.key === 'quality')"
                :items="tab.items" :label="`水果库存 · ${tab.label}`" :show-quality-controls="tab.key === 'quality'"
                v-model:quality="inventoryQualityFilter" v-model:stock-sort="inventoryQualitySort"
                :empty-text="rankEmptyText(card, tab.key)" />
              <div v-else-if="expanded(card.module, 'rankTab_' + tab.key)" class="evt-rank-list evt-rank-list--tabs">
                <template v-for="(item, i) in tab.items" :key="`${tab.key}-${item.key ?? i}`">
                  <div v-if="item.dividerBefore" class="evt-rank-divider"><span>{{ item.dividerBefore }}</span></div>
                  <div
                    class="evt-rank-item"
                    :class="{
                      'evt-rank-item--highlight': item.highlight,
                      'evt-rank-item--demoted': item.demoted,
                      'evt-rank-item--expandable': item.expandable,
                    }"
                    @click="item.expandable && toggleRankItem(card.module, tab.key, item, i)"
                  >
                    <span class="evt-rank-pos" :class="`evt-rank-pos--${i + 1}`">{{ i + 1 }}</span>
                    <span class="evt-rank-name">{{ item.name }}</span>
                    <span v-if="item.badge" class="evt-tag evt-tag--xs" :style="statStyle(item.badgeColor)">{{ item.badge }}</span>
                    <span class="evt-rank-value">{{ item.value }}</span>
                    <span v-if="item.expandable" class="evt-rank-chevron">{{ rankItemExpanded(card.module, tab.key, item, i) ? '▲' : '▼' }}</span>
                  </div>
                  <div v-if="item.expandable && rankItemExpanded(card.module, tab.key, item, i)" class="evt-rank-detail" :class="{ 'evt-rank-detail--demoted': item.demoted }">
                    <span>公会等级 <b>{{ item.level ?? '—' }}</b></span>
                    <span>成员 <b>{{ item.memberCount ?? '—' }}<template v-if="item.memberLimit">/{{ item.memberLimit }}</template></b></span>
                    <span>距前一名 <b>{{ item.gapToPrevious == null ? '已是榜首' : `${item.gapToPrevious}分` }}</b></span>
                    <span>领先后一名 <b>{{ item.gapToNext == null ? '已是末位' : `${item.gapToNext}分` }}</b></span>
                  </div>
                </template>
                <div v-if="!tab.items.length" class="evt-rank-empty">{{ rankEmptyText(card, tab.key) }}</div>
              </div>
            </template>
          </template>
          <template v-else>
            <div class="evt-section-toggle" @click="toggleSection(card.module, 'rankTabs')">
              <span>{{ card.layout.rankListLabel || '排行榜' }}（{{ activeRankTab(card)?.items?.length || 0 }} {{ isInventoryModule(card.module) ? '种' : '名' }}）</span>
              <span class="evt-toggle-arrow">{{ expanded(card.module, 'rankTabs') ? '▲ 收起' : '▼ 展开' }}</span>
            </div>
            <template v-if="expanded(card.module, 'rankTabs')">
              <div class="evt-rank-tabs">
                <button
                  v-for="tab in rankTabsFor(card)"
                  :key="tab.key"
                  type="button"
                  class="evt-rank-tab"
                  :class="{ 'evt-rank-tab--active': activeRankTab(card)?.key === tab.key }"
                  @click="setActiveRankTab(card.module, tab.key)"
                >
                  {{ tab.label }}
                </button>
              </div>
              <div v-if="card.module === '水果库存' && activeRankTab(card)?.key === 'stockLow'"
                class="evt-inventory-cultivation" role="group" aria-label="500库存以下培育状态">
                <span>培育状态</span>
                <button v-for="option in inventoryCultivationOptions" :key="option.key" type="button"
                  class="evt-inventory-cultivation-option" :aria-pressed="lowStockCultivation === option.key"
                  @click="lowStockCultivation = option.key">{{ option.label }}</button>
              </div>
              <FruitInventoryGrid v-if="card.module === '水果库存' && (activeRankTab(card)?.items.length || activeRankTab(card)?.key === 'quality')"
                :items="activeRankTab(card)?.items || []" :label="`水果库存 · ${activeRankTab(card)?.label || '明细'}`"
                :show-quality-controls="activeRankTab(card)?.key === 'quality'"
                v-model:quality="inventoryQualityFilter" v-model:stock-sort="inventoryQualitySort"
                :empty-text="rankEmptyText(card, activeRankTab(card)?.key)" />
              <div v-else class="evt-rank-list evt-rank-list--tabs">
                <div
                  v-for="(item, i) in activeRankTab(card)?.items || []"
                  :key="`${activeRankTab(card)?.key}-${i}`"
                  class="evt-rank-item"
                  :class="{ 'evt-rank-item--highlight': item.highlight }"
                >
                  <span class="evt-rank-pos" :class="`evt-rank-pos--${i + 1}`">{{ i + 1 }}</span>
                  <span class="evt-rank-name">{{ item.name }}</span>
                  <span v-if="item.badge" class="evt-tag evt-tag--xs" :style="statStyle(item.badgeColor)">{{ item.badge }}</span>
                  <span class="evt-rank-value">{{ item.value }}</span>
                </div>
                <div v-if="!(activeRankTab(card)?.items?.length)" class="evt-rank-empty">{{ rankEmptyText(card, activeRankTab(card)?.key) }}</div>
              </div>
            </template>
          </template>
        </template>

        <!-- ┌─ 组件区 8: rankList 排行榜 ─┐ -->
        <template v-if="card.layout?.rankList?.length && !rankTabsFor(card).length">
          <div class="evt-section-toggle" @click="toggleSection(card.module, 'rankList')">
            <span>{{ card.layout.rankListLabel || '排行榜' }}</span>
            <span class="evt-toggle-arrow">{{ expanded(card.module, 'rankList') ? '▲ 收起' : '▼ 展开' }}</span>
          </div>
          <div v-if="expanded(card.module, 'rankList')" class="evt-rank-list">
            <div
              v-for="(item, i) in card.layout.rankList"
              :key="i"
              class="evt-rank-item"
              :class="{ 'evt-rank-item--highlight': item.highlight }"
            >
              <span class="evt-rank-no" :class="rankNoClass(i)">{{ i + 1 }}</span>
              <span class="evt-rank-name">{{ item.name }}</span>
              <span class="evt-rank-value">{{ item.value }}</span>
              <span v-if="item.badge" class="evt-tag evt-tag--xs" :style="statStyle(item.badgeColor)">{{ item.badge }}</span>
            </div>
          </div>
        </template>

        <!-- ┌─ 组件区 9: statGrid 数字仪表格 ─┐ -->
        <template v-if="card.layout?.statGrid?.length">
          <div class="evt-section-toggle" @click="toggleSection(card.module, 'statGrid')">
            <span>{{ card.layout.statGridLabel || '数据面板' }}</span>
            <span class="evt-toggle-arrow">{{ expanded(card.module, 'statGrid') ? '▲ 收起' : '▼ 展开' }}</span>
          </div>
          <div v-if="expanded(card.module, 'statGrid')" class="evt-stat-grid">
            <div
              v-for="(s, i) in card.layout.statGrid"
              :key="i"
              class="evt-stat-cell"
              :style="statStyle(s.color)"
            >
              <div class="evt-stat-cell-value">{{ s.value }}</div>
              <div class="evt-stat-cell-label">{{ s.label }}</div>
              <div v-if="s.sub" class="evt-stat-cell-sub">{{ s.sub }}</div>
            </div>
          </div>
        </template>

        <template v-if="card.module === '奇幻果园公会竞赛'">
          <div class="evt-section-toggle" @click="toggleSection(card.module, 'raceTasks')">
            <span>任务接取/提交汇总（接取 {{ raceSummary.acceptCount }} · 提交 {{ raceSummary.finishCount }}）</span>
            <span class="evt-toggle-arrow">{{ expanded(card.module, 'raceTasks') ? '▲ 收起' : '▼ 展开' }}</span>
          </div>
          <div v-if="expanded(card.module, 'raceTasks')" class="evt-race-summary">
            <div class="evt-race-summary-bar">
              <div class="evt-race-summary-filters" role="group" aria-label="任务动作筛选">
                <button type="button" class="evt-race-filter-btn" :aria-pressed="raceTaskFilter === 'all'" @click="raceTaskFilter = 'all'">
                  全部 ({{ raceSummary.rows.length }})
                </button>
                <button type="button" class="evt-race-filter-btn" :aria-pressed="raceTaskFilter === 'accept'" @click="raceTaskFilter = 'accept'">
                  接取 ({{ raceSummary.acceptCount }})
                </button>
                <button type="button" class="evt-race-filter-btn" :aria-pressed="raceTaskFilter === 'finish'" @click="raceTaskFilter = 'finish'">
                  提交 ({{ raceSummary.finishCount }})
                </button>
              </div>
              <span v-if="raceHistoryLoading" class="evt-race-summary-status">正在扫描24小时记录…</span>
              <span v-else-if="raceHistoryAllLoaded" class="evt-race-summary-status">已覆盖24小时记录</span>
            </div>
            <div v-if="filteredRaceRows.length" class="evt-table-wrap evt-race-summary-wrap">
              <table class="evt-table evt-race-summary-table">
                <thead>
                  <tr>
                    <th class="evt-race-col-time">时间</th>
                    <th class="evt-race-col-action">动作</th>
                    <th>任务</th>
                    <th class="evt-race-col-score">分数</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in filteredRaceRows" :key="row.id">
                    <td class="evt-race-cell-time" :title="row.fullTime">{{ row.time }}</td>
                    <td class="evt-race-cell-action">
                      <span class="evt-race-action" :class="`evt-race-action--${row.action}`">{{ row.actionLabel }}</span>
                      <span v-if="row.tag" class="evt-race-action-tag">{{ row.tag }}</span>
                    </td>
                    <td class="evt-race-cell-task" :title="row.taskTip">{{ row.task }}</td>
                    <td class="evt-race-cell-score">{{ row.score }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="evt-race-summary-empty">
              {{ raceHistoryLoading ? '正在扫描24小时任务记录…' : raceSummary.rows.length ? '当前筛选暂无记录' : '最近24小时暂无接取/提交任务记录' }}
            </p>
            <p v-if="raceHistoryError" class="evt-race-summary-error">{{ raceHistoryError }}</p>
            <button v-if="raceHistoryHasMore || raceHistoryError" type="button" class="evt-race-summary-more" :disabled="raceHistoryLoading" @click="loadRaceHistory">
              {{ raceHistoryLoading ? '正在读取…' : raceHistoryError ? '重试读取' : '加载更早的记录' }}
            </button>
          </div>
        </template>

        <!-- ┌─ 组件区 10: 时间线 timeline ─┐ -->
        <template v-if="card.events.length || pages[card.module]?.count || card.layout?.timeline !== false">
          <div class="evt-section-toggle" @click="toggleSection(card.module, 'timeline')">
            <span>事件记录（已加载 {{ card.events.length }} 条{{ pages[card.module]?.count != null ? ` / ${pages[card.module]?.count} 条` : '' }}）</span>
            <span class="evt-toggle-arrow">{{ expanded(card.module, 'timeline') ? '▲ 收起' : '▼ 展开' }}</span>
          </div>
          <EvtTimeline
            v-if="expanded(card.module, 'timeline')"
            :events="card.events"
            :loading="pages[card.module]?.loading"
            :has-more="pages[card.module]?.hasMore"
            :error="pages[card.module]?.error"
            @load-more="$emit('load-history', card.module)"
          />
        </template>

      </div><!-- /evt-card -->
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import type { EvtModuleView, EvtHistoryPage } from '../utils/evtHistoryStorage'
import EvtTimeline from './EvtTimeline.vue'
import EvtBoard from './EvtBoard.vue'
import { buildRaceTaskSummary, raceHistoryModules } from '../utils/fmlRaceTaskHistory'
import FruitInventoryGrid from './FruitInventoryGrid.vue'
import { inventoryQualityOf, inventoryQualityNames, type InventoryQualityFilter, type InventoryQualitySort } from '../utils/fruitInventoryQuality'

// ── 类型定义 ────────────────────────────────────────────────────────────────

type Color = 'green' | 'red' | 'yellow' | 'blue' | 'gray' | 'purple' | 'orange' | 'teal' | 'pink' | string

interface EvtGain { name: string; count: number; icon?: string }

/** 头部右上角统计徽标 */
interface LayoutStat  { label: string; value: string; color?: Color; tip?: string }

/** 标签行单个标签 */
interface LayoutTag   { label: string; color?: Color; icon?: string; tip?: string }

/** 进度条 */
interface LayoutProgress {
  label?:   string
  current:  number
  total:    number
  color?:   Color   // 覆盖默认颜色
  warn?:    number  // current >= warn 时变黄
  danger?:  number  // current >= danger 时变红
}

/** 键值对列表单行 */
interface LayoutKvItem { label: string; value: string; color?: Color }

/** 告警横幅 */
interface LayoutAlert { message: string; type?: 'info' | 'success' | 'warning' | 'error' }

/** 格子网格单元 */
interface LayoutGridItem {
  id:          string | number
  index?:      number
  title:       string
  subtitle?:   string
  image?:      string     // 仅限本地特调静态资源
  badge?:      string     // 右上角角标文字
  badgeColor?: Color
  score?:      number
  scoreAfter?: number
  isUpgrade?:  boolean
  status?:     'available' | 'taken' | 'pending' | 'locked'
  takenBy?:    string
  upgradeBy?:  string
  countdown?:  string
  tip?:        string
  tags?:       { label: string; color?: Color }[]
  progress?:   { current: number; total: number }
}

/** 格子网格 */
interface LayoutGrid {
  label?:   string
  mode?:    'board'
  columns?: number
  items:    LayoutGridItem[]
}

/** 表格列定义 */
interface LayoutTableCol { key: string; label: string; colorKey?: string }

/** 表格 */
interface LayoutTable {
  label?:   string
  columns:  LayoutTableCol[]
  rows:     Record<string, any>[]
}

/** 排行榜单行 */
interface LayoutRankItem {
  key?: string
  fid?: string
  name: string
  value: string | number
  badge?: string
  badgeColor?: Color
  highlight?: boolean
  quality?: number
  itemId?: number
  cultivated?: boolean
  expandable?: boolean
  level?: number
  memberCount?: number
  memberLimit?: number
  gapToPrevious?: number | null
  gapToNext?: number | null
  demoted?: boolean
  dividerBefore?: string
}
interface LayoutRankTab { key: string; label: string; items: LayoutRankItem[] }

/** 数字仪表格单格 */
interface LayoutStatCell { label: string; value: string; sub?: string; color?: Color }

/** 完整 Layout 协议 */
interface Layout {
  subtitle?:       string             // 卡片副标题（在模块名旁）
  headerStats?:    LayoutStat[]       // 右上角统计徽标
  tags?:           LayoutTag[]        // 卡片头部标签行
  progress?:       LayoutProgress     // 单条进度条
  multiProgress?:  LayoutProgress[]   // 多条进度条
  kvList?:         LayoutKvItem[]     // 键值对列表
  alert?:          LayoutAlert        // 告警横幅
  grid?:           LayoutGrid         // 格子网格（可折叠）
  table?:          LayoutTable        // 表格（可折叠，向下兼容单对象）
  tables?:         LayoutTable[]      // 多个表格（可折叠，优先于 table）
  rankList?:       LayoutRankItem[]   // 排行榜（可折叠）
  rankListLabel?:  string
  rankTabs?:       LayoutRankTab[]    // 多个可切换或独立折叠排行榜
  rankTabDefault?: string
  rankTabsMode?:   'tabs' | 'sections'
  statGrid?:       LayoutStatCell[]   // 数字仪表格（可折叠）
  statGridLabel?:  string
  timeline?:       boolean            // 默认 true；false 时隐藏时间线
}

interface EvtCard extends Omit<EvtModuleView, 'layout'> { layout: Layout | null }
interface ModuleCategory { name: string; count: number; color: string }

const props = defineProps<{
  modules: EvtModuleView[]
  pages: Record<string, EvtHistoryPage>
  historyNotice: string
  filterCategory?: string
}>()
const emit = defineEmits<{
  (event: 'refresh'): void
  (event: 'load-history', module: string): void
  (event: 'load-history-all', module: string): void
  (event: 'categories-change', categories: ModuleCategory[]): void
}>()

// ── 折叠状态 ────────────────────────────────────────────────────────────────

// 图片棋盘默认展开；普通任务网格保持原折叠行为。
const collapsedBoards = ref<Set<string>>(new Set())
const gridExpanded = (card: EvtCard) => card.layout?.grid?.mode === 'board'
  ? !collapsedBoards.value.has(card.module) : expanded(card.module, 'grid')
const toggleGrid = (card: EvtCard) => {
  if (card.layout?.grid?.mode !== 'board') { toggleSection(card.module, 'grid'); return }
  if (collapsedBoards.value.has(card.module)) collapsedBoards.value.delete(card.module)
  else collapsedBoards.value.add(card.module)
}
const expandedSet = ref<Set<string>>(new Set())
const raceTaskFilter = ref<'all' | 'accept' | 'finish'>('all')
const raceSummary = computed(() => buildRaceTaskSummary(props.modules))
const filteredRaceRows = computed(() => raceTaskFilter.value === 'all'
  ? raceSummary.value.rows
  : raceSummary.value.rows.filter(row => row.action === raceTaskFilter.value))
const raceHistoryLoading = computed(() => raceHistoryModules.some(module => props.pages[module]?.loading))
const raceHistoryHasMore = computed(() => raceHistoryModules.some(module => props.pages[module]?.hasMore))
const raceHistoryError = computed(() => raceHistoryModules.map(module => props.pages[module]?.error).filter(Boolean).join('；'))
const raceHistoryAllLoaded = computed(() => raceHistoryModules.length > 0
  && raceHistoryModules.every(module => props.pages[module]?.loaded && !props.pages[module]?.hasMore && !props.pages[module]?.error))
const loadRaceHistory = () => {
  for (const module of raceHistoryModules) {
    const page = props.pages[module]
    if (!page?.loading && (!page?.loaded || page.hasMore || page.error)) emit('load-history-all', module)
  }
}
watch(() => props.pages, pages => {
  if (!expanded('奇幻果园公会竞赛', 'raceTasks')) return
  for (const module of raceHistoryModules) {
    const page = pages[module]
    if (page && !page.loaded && !page.loading && !page.error) emit('load-history-all', module)
  }
})
const expanded    = (module: string, section: string) => expandedSet.value.has(`${module}:${section}`)
const toggleSection = (module: string, section: string) => {
  const key = `${module}:${section}`
  if (expandedSet.value.has(key)) { expandedSet.value.delete(key) } else {
    expandedSet.value.add(key)
    if (section === 'raceTasks') loadRaceHistory()
    if (section === 'timeline' && !props.pages[module]?.loaded) emit('load-history', module)
  }
}

// ── 双排行榜切换状态 ─────────────────────────────────────────────────────────

const activeRankTabs = ref<Record<string, string>>({})
const isInventoryModule = (module: string) => module === '水果库存' || module === '花卉库存'
const fruitInventorySearch = ref('')
const inventoryQualityFilter = ref<InventoryQualityFilter>('all')
const inventoryQualitySort = ref<InventoryQualitySort>('stockDesc')
const inventoryCultivationOptions = [
  { key: 'all', label: '全部' },
  { key: 'cultivated', label: '已培育' },
  { key: 'uncultivated', label: '未培育' },
] as const
type InventoryCultivation = typeof inventoryCultivationOptions[number]['key']
const lowStockCultivation = ref<InventoryCultivation>('all')
const expandFruitInventory = (card: EvtCard) => {
  expandedSet.value.add(`${card.module}:rankTabs`)
  rankTabsFor(card).forEach(tab => expandedSet.value.add(`${card.module}:rankTab_${tab.key}`))
}
const clearFruitInventorySearch = (card: EvtCard) => {
  fruitInventorySearch.value = ''
  expandFruitInventory(card)
}
const inventoryItems = (card: EvtCard): LayoutRankItem[] => {
  const tabs = card.layout?.rankTabs ?? []
  const source = tabs.find(tab => tab.key === 'count') ?? tabs.reduce<LayoutRankTab | null>((selected, tab) =>
    (tab.items?.length ?? 0) > (selected?.items?.length ?? -1) ? tab : selected, null)
  return source?.items ?? card.layout?.rankList ?? []
}
// 培育状态只认脚本从 flowerList 写出的布尔字段，旧快照缺失时不从数量或静态表猜测。
const inventoryCultivationKnown = (card: EvtCard) => inventoryItems(card).every(item => typeof item.cultivated === 'boolean')
const inventoryCategoryItems = (card: EvtCard, key?: string): LayoutRankItem[] => {
  let items = inventoryItems(card)
  const category = key === 'stockLow' && card.module === '水果库存' ? lowStockCultivation.value : key
  if (category === 'cultivated' || category === 'uncultivated') {
    items = inventoryCultivationKnown(card) ? items.filter(item => item.cultivated === (category === 'cultivated')) : []
  }
  if (key === 'stockLow') return items.filter(item => Number(item.value) < 500)
  if (key === 'quality' && card.module === '水果库存' && inventoryQualityFilter.value !== 'all') {
    return items.filter(item => inventoryQualityOf(item) === inventoryQualityFilter.value)
  }
  return items
}
const rankEmptyText = (card: EvtCard, key?: string): string => {
  if (!isInventoryModule(card.module)) return '暂无排名数据'
  if (key === 'quality' && card.module === '水果库存' && inventoryQualityFilter.value !== 'all') {
    return `${fruitInventorySearch.value.trim() ? '未找到匹配的' : '暂无'}${inventoryQualityNames[inventoryQualityFilter.value]}水果`
  }
  const categoryKey = key === 'stockLow' && card.module === '水果库存' ? lowStockCultivation.value : key
  const category = categoryKey === 'cultivated' ? '已培育' : categoryKey === 'uncultivated' ? '未培育' : ''
  if (category && !inventoryCultivationKnown(card)) return '培育数据尚未同步，请等待库存更新'
  if (key === 'stockLow' && card.module === '水果库存') return `${fruitInventorySearch.value.trim() ? '未找到匹配的' : '暂无'}库存不足 500 的${category}水果`
  if (card.module === '水果库存' && fruitInventorySearch.value.trim()) return `未找到匹配的${category}水果`
  return category ? `暂无${category}水果库存` : '暂无库存数据'
}
const inventoryTabsCache = new WeakMap<Layout, { query: string; cultivation: InventoryCultivation; quality: InventoryQualityFilter; qualitySort: InventoryQualitySort; tabs: LayoutRankTab[] }>()
const rankTabsFor = (card: EvtCard): LayoutRankTab[] => {
  const tabs = card.layout?.rankTabs ?? []
  if (!isInventoryModule(card.module)) return tabs
  if (!tabs.length && !Array.isArray(card.layout?.rankList)) return []
  const query = card.module === '水果库存' ? fruitInventorySearch.value.trim().toLocaleLowerCase() : ''
  const cultivation = card.module === '水果库存' ? lowStockCultivation.value : 'all'
  const quality = card.module === '水果库存' ? inventoryQualityFilter.value : 'all'
  const qualitySort = card.module === '水果库存' ? inventoryQualitySort.value : 'stockDesc'
  const cached = card.layout ? inventoryTabsCache.get(card.layout) : undefined
  if (cached?.query === query && cached.cultivation === cultivation
    && cached.quality === quality && cached.qualitySort === qualitySort) return cached.tabs
  const matches = (item: LayoutRankItem) => !query || String(item.name ?? '').toLocaleLowerCase().includes(query)
  const byCount = inventoryItems(card).filter(matches).sort((a, b) => Number(b.value) - Number(a.value))
  const items = byCount
  const byQuality = card.module === '水果库存'
    ? inventoryCategoryItems(card, 'quality').filter(matches).sort((a, b) =>
      inventoryQualityOf(b) - inventoryQualityOf(a) ||
      (qualitySort === 'stockAsc' ? Number(a.value) - Number(b.value) : Number(b.value) - Number(a.value)) ||
      Number(a.itemId ?? Number.MAX_SAFE_INTEGER) - Number(b.itemId ?? Number.MAX_SAFE_INTEGER) || String(a.name).localeCompare(String(b.name), 'zh-CN'))
    : [...items].sort((a, b) => {
    const qualityDiff = Number(b.quality ?? 0) - Number(a.quality ?? 0)
    return qualityDiff || Number(b.value) - Number(a.value)
  })

  const result = [
    { key: 'count', label: '按数量', items: byCount },
    { key: 'quality', label: '按品质', items: byQuality },
    { key: 'stockHigh', label: '500库存↑', items: byCount.filter(item => Number(item.value) >= 500) },
    { key: 'stockLow', label: '500库存↓', items: inventoryCategoryItems(card, 'stockLow').filter(matches).sort((a, b) => Number(b.value) - Number(a.value)).reverse() },
  ]
  if (card.module === '水果库存') {
    // 图鉴同品质按编号稳定排列，库存变化不改变图片位置。
    const cultivated = inventoryCategoryItems(card, 'cultivated').filter(matches).sort((a, b) =>
      inventoryQualityOf(b) - inventoryQualityOf(a) || Number(a.itemId ?? Number.MAX_SAFE_INTEGER) - Number(b.itemId ?? Number.MAX_SAFE_INTEGER) || String(a.name).localeCompare(String(b.name), 'zh-CN'))
    result.push({ key: 'cultivated', label: '已培育', items: cultivated },
      { key: 'uncultivated', label: '未培育', items: inventoryCategoryItems(card, 'uncultivated').filter(matches).sort((a, b) => Number(b.value) - Number(a.value)) })
  }
  if (card.layout) inventoryTabsCache.set(card.layout, { query, cultivation, quality, qualitySort, tabs: result })
  return result
}
const activeRankTab = (card: EvtCard): LayoutRankTab | null => {
  const tabs = rankTabsFor(card)
  if (!tabs.length) return null
  const activeKey = activeRankTabs.value[card.module] ?? card.layout?.rankTabDefault ?? tabs[0].key
  return tabs.find(tab => String(tab.key) === String(activeKey)) ?? tabs[0]
}
const setActiveRankTab = (module: string, tabKey: string) => {
  activeRankTabs.value = { ...activeRankTabs.value, [module]: tabKey }
}

const expandedRankItems = ref<Set<string>>(new Set())
const rankItemKey = (module: string, tabKey: string, item: LayoutRankItem, index: number) =>
  `${module}:${tabKey}:${item.key ?? item.fid ?? index}`
const rankItemExpanded = (module: string, tabKey: string, item: LayoutRankItem, index: number) =>
  expandedRankItems.value.has(rankItemKey(module, tabKey, item, index))
const toggleRankItem = (module: string, tabKey: string, item: LayoutRankItem, index: number) => {
  const key = rankItemKey(module, tabKey, item, index)
  if (expandedRankItems.value.has(key)) expandedRankItems.value.delete(key)
  else expandedRankItems.value.add(key)
}

// 状态与历史由父组件按增量维护，这里只投影当前需要显示的卡片。
const MODULE_CATEGORY_COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#f97316', '#84cc16']
const cards = computed<EvtCard[]>(() => {
  const filter = props.filterCategory
  return (!filter || filter === '全部' ? props.modules : props.modules.filter(card => card.module === filter)) as EvtCard[]
})
const totalEventCount = computed(() => props.modules.reduce((sum, card) => sum + card.events.length, 0))
watch([() => props.modules, () => props.pages], () => {
  const categories = props.modules.map((card, index) => ({
    name: card.module,
    count: props.pages[card.module]?.count ?? card.events.length,
    color: MODULE_CATEGORY_COLORS[index % MODULE_CATEGORY_COLORS.length],
  }))
  emit('categories-change', [{ name: '全部', count: categories.reduce((sum, category) => sum + category.count, 0), color: '#6b7280' }, ...categories])
}, { immediate: true })

async function writeClipboardText(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return
  }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  textarea.style.pointerEvents = 'none'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  document.body.removeChild(textarea)
  if (!copied) throw new Error('clipboard unavailable')
}

async function copyFlowerInventory(card: EvtCard) {
  const items = inventoryItems(card)
  if (!items.length) {
    message.warning('暂无库存数据')
    return
  }

  const headerStats = (card.layout?.headerStats ?? [])
    .map(stat => `${stat.label}${stat.value == null ? '' : ` ${stat.value}`}`)
    .filter(Boolean)
    .join('，')
  const lines = items.map((item, index) => {
    const parts = [`${index + 1}. ${item.name ?? ''}`]
    if (item.badge) parts.push(String(item.badge))
    if (item.value != null && item.value !== '') parts.push(String(item.value))
    return parts.join(' | ')
  })
  const text = [card.module, headerStats, ...lines].filter(Boolean).join('\n')

  try {
    await writeClipboardText(text)
    message.success(`已复制${items.length}条库存`)
  } catch {
    message.error('复制失败，请重试')
  }
}

// ── 工具函数 ────────────────────────────────────────────────────────────────

const COLOR_MAP: Record<string, { bg: string; text: string }> = {
  green:  { bg: '#d1fae5', text: '#065f46' },
  red:    { bg: '#fee2e2', text: '#991b1b' },
  yellow: { bg: '#fef3c7', text: '#92400e' },
  blue:   { bg: '#dbeafe', text: '#1e40af' },
  gray:   { bg: '#f3f4f6', text: '#374151' },
  purple: { bg: '#ede9fe', text: '#5b21b6' },
  orange: { bg: '#ffedd5', text: '#9a3412' },
  teal:   { bg: '#ccfbf1', text: '#0f766e' },
  pink:   { bg: '#fce7f3', text: '#9d174d' },
}

const statStyle  = (c?: Color) => {
  const m = COLOR_MAP[c ?? 'gray'] ?? COLOR_MAP.gray
  return { background: m.bg, color: m.text }
}
const colorText  = (c?: Color) => (COLOR_MAP[c ?? 'gray'] ?? COLOR_MAP.gray).text

/** 兼容 tables 数组和旧的单 table 字段，统一返回数组 */
const resolvedTables = (card: EvtCard): LayoutTable[] => {
  const layout = card.layout as Layout | null
  if (!layout) return []
  if (layout.tables && layout.tables.length > 0) return layout.tables
  if (layout.table) return [layout.table]
  return []
}

const progressPct = (p: LayoutProgress) =>
  p.total > 0 ? Math.min(Math.round((p.current / p.total) * 100), 100) : 0

const progressColor = (p: LayoutProgress) => {
  if (p.color) return colorText(p.color)
  if (p.danger != null && p.current >= p.danger) return '#ef4444'
  if (p.warn   != null && p.current >= p.warn)   return '#f59e0b'
  return '#10b981'
}

const gridStyle = (columns?: number) =>
  ({ gridTemplateColumns: `repeat(${columns ?? 3}, 1fr)` })

const isGuildTaskModule = (module: string) =>
  module.includes('公会') || /fml/i.test(module)

const gridItemClass = (item: LayoutGridItem) => ({
  'evt-grid-item--available': item.status === 'available',
  'evt-grid-item--taken':     item.status === 'taken',
  'evt-grid-item--pending':   item.status === 'pending',
  'evt-grid-item--locked':    item.status === 'locked',
})

const rankNoClass = (i: number) => ({
  'rank-gold':   i === 0,
  'rank-silver': i === 1,
  'rank-bronze': i === 2,
})

const alertIcon = (type?: string) =>
  ({ success: '✅', warning: '⚠️', error: '❌', info: 'ℹ️' }[type ?? 'info'] ?? 'ℹ️')

const formatTime = (ts: number) => {
  const d = new Date(ts)
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map(n => String(n).padStart(2, '0')).join(':')
}
</script>

<style scoped>
.evt-view { padding: 12px; overflow-y: auto; overflow-x:hidden; height: 100%; box-sizing: border-box; }

/* ── 空状态 ── */
.evt-empty { display:flex; flex-direction:column; align-items:center; justify-content:center; height:200px; color:#9ca3af; gap:8px; }
.evt-empty-icon { font-size:48px; }
.evt-empty-hint { font-size:12px; color:#d1d5db; }

/* ── 工具栏 ── */
.evt-toolbar { display:flex; align-items:center; justify-content:space-between; padding:6px 10px; background:#f0f9ff; border:1px solid #bae6fd; border-radius:6px; font-size:12px; color:#0369a1; }
.evt-toolbar-info { flex:1; }
.evt-clear-btn { background:none; border:1px solid #93c5fd; border-radius:4px; padding:2px 10px; font-size:11px; color:#1d4ed8; cursor:pointer; transition:background .15s; }
.evt-clear-btn:hover { background:#dbeafe; }

/* ── 卡片容器 ── */
.evt-cards { display:flex; flex-direction:column; gap:12px; }

/* ── 单张卡片 ── */
.evt-card { border:1px solid #e5e7eb; border-radius:8px; overflow:hidden; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,.06); }
.evt-card--success { border-left:4px solid #10b981; }
.evt-card--failed  { border-left:4px solid #ef4444; }
.evt-card--warning { border-left:4px solid #f59e0b; }
.evt-card--info    { border-left:4px solid #3b82f6; }

/* ── 卡片头部 ── */
.evt-card-header { padding:10px 14px 8px; background:#f9fafb; border-bottom:1px solid #f3f4f6; display:flex; flex-direction:column; gap:6px; }
.evt-card-title-row { display:flex; align-items:flex-start; justify-content:space-between; flex-wrap:wrap; gap:4px; }
.evt-card-title-left { display:flex; align-items:baseline; gap:6px; }
.evt-card-module { font-size:14px; font-weight:700; color:#1f2937; }
.evt-card-subtitle { font-size:11px; color:#9ca3af; }
.evt-copy-inventory-btn { border:1px solid #93c5fd; border-radius:4px; padding:1px 8px; background:#eff6ff; color:#2563eb; font-size:11px; line-height:18px; cursor:pointer; transition:background .15s,border-color .15s; }
.evt-copy-inventory-btn:hover { background:#dbeafe; border-color:#60a5fa; }

/* headerStats */
.evt-header-stats { display:flex; gap:4px; flex-wrap:wrap; }
.evt-stat-badge { padding:2px 8px; border-radius:10px; font-size:11px; font-weight:600; cursor:default; }

/* 降级 badges */
.evt-card-badges { display:flex; gap:4px; flex-wrap:wrap; }
.evt-badge { padding:1px 7px; border-radius:10px; font-size:11px; font-weight:600; }
.evt-badge--success { background:#d1fae5; color:#065f46; }
.evt-badge--failed  { background:#fee2e2; color:#991b1b; }
.evt-badge--warning { background:#fef3c7; color:#92400e; }
.evt-badge--info    { background:#dbeafe; color:#1e40af; }

/* 摘要行 */
.evt-card-summary { display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; font-size:12px; color:#6b7280; }
.evt-card-time { color:#9ca3af; font-size:11px; flex-shrink:0; }
.evt-card-latest-title { font-weight:600; color:#374151; }
.evt-card-latest-desc { color:#6b7280; }

/* ── tags 标签行 ── */
.evt-tags { display:flex; gap:4px; flex-wrap:wrap; }
.evt-tag { padding:2px 8px; border-radius:10px; font-size:11px; font-weight:500; }
.evt-tag--blue { background:#e0f2fe; color:#0369a1; }
.evt-tag--xs { font-size:10px; padding:1px 5px; }

/* ── 进度条 ── */
.evt-progress-wrap { }
.evt-progress-label { display:flex; justify-content:space-between; font-size:11px; color:#6b7280; margin-bottom:3px; }
.evt-progress-value { font-weight:600; color:#374151; }
.evt-progress-bar { height:6px; background:#e5e7eb; border-radius:3px; overflow:hidden; }
.evt-progress-fill { height:100%; border-radius:3px; transition:width .3s; }

/* 多进度条 */
.evt-multi-progress { display:flex; flex-direction:column; gap:6px; }

/* ── 键值对列表 ── */
.evt-kv-list { display:flex; flex-direction:column; gap:2px; }
.evt-kv-item { display:flex; justify-content:space-between; font-size:12px; padding:1px 0; }
.evt-kv-label { color:#6b7280; }
.evt-kv-value { font-weight:600; color:#1f2937; }

/* ── 告警横幅 ── */
.evt-alert { display:flex; align-items:center; gap:6px; padding:5px 10px; border-radius:6px; font-size:12px; font-weight:500; margin-top:2px; }
.evt-alert--info    { background:#dbeafe; color:#1e40af; }
.evt-alert--success { background:#d1fae5; color:#065f46; }
.evt-alert--warning { background:#fef3c7; color:#92400e; }
.evt-alert--error   { background:#fee2e2; color:#991b1b; }
.evt-alert-icon { font-size:14px; }

/* ── 折叠切换条 ── */
.evt-section-toggle { display:flex; justify-content:space-between; align-items:center; padding:7px 14px; cursor:pointer; font-size:12px; color:#6b7280; background:#f3f4f6; border-top:1px solid #e5e7eb; user-select:none; }
.evt-section-toggle:hover { background:#e9ecef; }
.evt-toggle-arrow { font-size:11px; color:#9ca3af; }

/* ── 格子网格 ── */
.evt-grid { display:grid; gap:6px; padding:10px 12px; background:#fafafa; max-width:100%; overflow-x:auto; box-sizing:border-box; -webkit-overflow-scrolling:touch; }
.evt-grid-item { position:relative; border:1px solid #e5e7eb; border-radius:6px; padding:6px 8px; font-size:11px; background:#fff; display:flex; flex-direction:column; gap:2px; }
.evt-grid-item--available { border-color:#10b981; background:#f0fdf4; }
.evt-grid-item--taken     { border-color:#f59e0b; background:#fffbeb; }
.evt-grid-item--pending   { border-color:#d1d5db; background:#f9fafb; }
.evt-grid-item--locked    { border-color:#e5e7eb; background:#f3f4f6; opacity:.65; }

.evt-grid-index { position:absolute; top:3px; left:4px; font-size:9px; font-weight:700; color:#6b7280; background:#e5e7eb; padding:1px 5px; border-radius:8px; line-height:1.4; }
.evt-grid-badge { position:absolute; top:3px; right:4px; font-size:9px; font-weight:700; padding:1px 4px; border-radius:8px; }
.evt-grid-title    { font-weight:600; color:#1f2937; line-height:1.3; padding-right:24px; padding-left:20px; }
.evt-grid-subtitle { color:#6b7280; font-size:10px; }
.evt-grid-score    { display:flex; align-items:center; gap:3px; font-size:11px; }
.score-before { color:#9ca3af; text-decoration:line-through; }
.score-arrow  { color:#f59e0b; }
.score-after  { color:#10b981; font-weight:600; }
.evt-grid-tags { display:flex; gap:2px; flex-wrap:wrap; margin-top:1px; }
.evt-grid-taken      { color:#d97706; font-size:10px; font-weight:600; }
.evt-grid-upgrade-by { color:#8b5cf6; font-size:10px; font-weight:600; }
.evt-grid-countdown  { color:#9ca3af; font-size:10px; }
.evt-grid-countdown--locked { color:#f59e0b; font-weight:600; }
.evt-grid-progress { display:flex; align-items:center; gap:4px; margin-top:2px; }
.evt-grid-progress-bar { flex:1; height:4px; background:#e5e7eb; border-radius:2px; overflow:hidden; }
.evt-grid-progress-fill { height:100%; background:#10b981; }
.evt-grid-progress-text { font-size:9px; color:#6b7280; flex-shrink:0; }

/* ── 表格 ── */
.evt-table-wrap { overflow-x:auto; padding:0 12px 10px; }
.evt-table { width:100%; border-collapse:collapse; font-size:12px; }
.evt-table th { background:#f3f4f6; color:#6b7280; font-weight:600; padding:5px 8px; text-align:left; border-bottom:1px solid #e5e7eb; }
.evt-table td { padding:4px 8px; border-bottom:1px solid #f3f4f6; color:#374151; }
.evt-table tr:last-child td { border-bottom:none; }
.evt-table tr:hover td { background:#f9fafb; }
.evt-table tr.evt-table-row--gold td { background:#fffbeb; font-weight:600; border-bottom-color:#fde68a; }
.evt-table tr.evt-table-row--gold:hover td { background:#fef3c7; }

/* ── 公会竞赛任务接取/提交汇总表 ── */
.evt-race-summary { padding:8px 0 10px; background:#fff; }
.evt-race-summary-bar { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px 10px; padding:0 12px 8px; }
.evt-race-summary-filters { display:flex; align-items:center; flex-wrap:wrap; gap:6px; }
.evt-race-filter-btn { border:1px solid #e5e7eb; border-radius:12px; padding:3px 10px; background:#fff; color:#6b7280; font-size:11px; cursor:pointer; white-space:nowrap; }
.evt-race-filter-btn[aria-pressed="true"] { border-color:#93c5fd; background:#eff6ff; color:#1d4ed8; font-weight:600; }
.evt-race-summary-status { font-size:11px; color:#9ca3af; }
.evt-race-summary-wrap { max-height:min(55vh, 420px); overflow:auto; padding-bottom:0; }
.evt-race-summary-table thead th { position:sticky; top:0; z-index:1; white-space:nowrap; }
.evt-race-col-time, .evt-race-cell-time { white-space:nowrap; color:#6b7280; font-variant-numeric:tabular-nums; }
.evt-race-col-action, .evt-race-cell-action { white-space:nowrap; }
.evt-race-col-score, .evt-race-cell-score { white-space:nowrap; text-align:right; font-weight:600; }
.evt-race-cell-task { word-break:break-word; min-width:120px; }
.evt-race-action { display:inline-block; padding:1px 6px; border-radius:9px; font-size:11px; font-weight:600; }
.evt-race-action--accept { background:#dbeafe; color:#1e40af; }
.evt-race-action--finish { background:#d1fae5; color:#065f46; }
.evt-race-action-tag { display:inline-block; margin-left:4px; padding:1px 5px; border-radius:8px; font-size:10px; font-weight:600; background:#fef3c7; color:#92400e; }
.evt-race-summary-empty, .evt-race-summary-error { margin:0; padding:8px 14px 2px; font-size:12px; color:#6b7280; }
.evt-race-summary-error { color:#b91c1c; }
.evt-race-summary-more { display:block; margin:8px auto 0; padding:5px 16px; border:1px solid #93c5fd; border-radius:5px; color:#1d4ed8; background:#eff6ff; font-size:12px; cursor:pointer; }
.evt-race-summary-more:disabled { opacity:.6; cursor:not-allowed; }

/* ── 排行榜 ── */
.evt-rank-tabs { display:flex; flex-wrap:wrap; gap:6px; padding:10px 14px 2px; }
.evt-rank-tab { border:0; border-radius:14px; padding:5px 16px; background:#f3f4f6; color:#6b7280; font-size:12px; font-weight:600; cursor:pointer; }
.evt-rank-tab--active { background:linear-gradient(135deg,#9333ea,#c026d3); color:#fff; box-shadow:0 2px 6px rgba(147,51,234,.25); }
.evt-inventory-cultivation { display:flex; flex-wrap:wrap; align-items:center; gap:6px; padding:8px 14px 2px; color:#6b7280; font-size:12px; }
.evt-inventory-cultivation > span { margin-right:2px; }
.evt-inventory-cultivation-option { border:1px solid #e5e7eb; border-radius:12px; padding:4px 12px; background:#fff; color:#6b7280; font-size:12px; cursor:pointer; white-space:nowrap; }
.evt-inventory-cultivation-option[aria-pressed="true"] { border-color:#c084fc; background:#f3e8ff; color:#7e22ce; font-weight:600; }
.evt-inventory-cultivation-option:focus-visible { outline:2px solid #9333ea; outline-offset:2px; }
.evt-rank-list { padding:8px 14px 10px; display:flex; flex-direction:column; gap:3px; }
.evt-rank-list--tabs { gap:0; }
.evt-rank-item { display:flex; align-items:center; gap:8px; padding:4px 6px; border-radius:6px; font-size:12px; }
.evt-rank-list--tabs .evt-rank-item { min-height:34px; padding:5px 10px; border-radius:0; border-bottom:1px solid #f3e8ff; background:#fff; }
.evt-rank-list--tabs .evt-rank-item:nth-child(even) { background:#fdf4ff; }
.evt-rank-item--highlight { background:#fef9c3 !important; }
.evt-rank-item--expandable { cursor:pointer; }
.evt-rank-item--expandable:hover { background:#faf5ff; }
.evt-rank-list--tabs .evt-rank-item--demoted { background:#fff1f2; border-bottom-color:#fecdd3; }
.evt-rank-divider { display:flex; align-items:center; gap:8px; color:#dc2626; font-size:10px; font-weight:700; padding:4px 8px; background:#fff7ed; }
.evt-rank-divider::before,.evt-rank-divider::after { content:''; height:1px; flex:1; background:#f87171; }
.evt-rank-detail { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; padding:8px 42px 9px; color:#6b7280; font-size:11px; background:#faf5ff; border-bottom:1px solid #f3e8ff; }
.evt-rank-detail span { min-width:0; }
.evt-rank-detail b { color:#374151; margin-left:3px; }
.evt-rank-detail--demoted { background:#fff7f7; border-bottom-color:#fecdd3; }
.evt-rank-chevron { color:#9ca3af; font-size:9px; flex-shrink:0; }
.evt-rank-no { width:20px; height:20px; border-radius:50%; background:#e5e7eb; color:#6b7280; font-size:11px; font-weight:700; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.evt-rank-pos { width:24px; color:#9ca3af; font-weight:700; text-align:center; flex-shrink:0; }
.evt-rank-pos--1 { color:#d97706; font-size:15px; }
.evt-rank-pos--2 { color:#6b7280; font-size:14px; }
.evt-rank-pos--3 { color:#b45309; font-size:14px; }
.rank-gold   { background:#fbbf24; color:#fff; }
.rank-silver { background:#9ca3af; color:#fff; }
.rank-bronze { background:#ca8a04; color:#fff; }
.evt-rank-name  { flex:1; color:#374151; font-weight:500; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.evt-rank-value { color:#a8557a; font-weight:700; }
.evt-rank-empty { padding:14px; color:#9ca3af; text-align:center; font-size:12px; }

/* ── 数字仪表格 ── */
.evt-stat-grid { display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; padding:10px 12px; }
.evt-stat-cell { border-radius:8px; padding:8px 10px; text-align:center; display:flex; flex-direction:column; gap:2px; }
.evt-stat-cell-value { font-size:18px; font-weight:700; }
.evt-stat-cell-label { font-size:11px; font-weight:500; opacity:.75; }
.evt-stat-cell-sub   { font-size:10px; opacity:.55; }

/* ── 时间线 ── */
.evt-timeline { padding:8px 14px 10px; display:flex; flex-direction:column; gap:1px; }
.evt-tl-item { display:flex; gap:10px; padding:4px 0; }
.evt-tl-dot { width:10px; height:10px; border-radius:50%; background:#d1d5db; flex-shrink:0; margin-top:3px; }
.evt-tl-item--success .evt-tl-dot { background:#10b981; }
.evt-tl-item--failed  .evt-tl-dot { background:#ef4444; }
.evt-tl-item--warning .evt-tl-dot { background:#f59e0b; }
.evt-tl-item--info    .evt-tl-dot { background:#3b82f6; }
.evt-tl-body  { flex:1; display:flex; flex-wrap:wrap; align-items:baseline; gap:6px; }
.evt-tl-time  { font-size:10px; color:#9ca3af; flex-shrink:0; }
.evt-tl-title { font-size:12px; font-weight:600; color:#374151; }
.evt-tl-desc  { font-size:11px; color:#6b7280; }
.evt-tl-gains { display:flex; gap:3px; flex-wrap:wrap; width:100%; margin-top:2px; }

@media (max-width: 640px) {
  .evt-view {
    padding: 8px 6px;
  }

  .evt-toolbar {
    align-items: stretch;
    flex-direction: column;
    gap: 6px;
  }

  .evt-card {
    max-width: 100%;
  }

  .evt-card-header {
    padding: 9px 10px 8px;
  }

  .evt-section-toggle {
    padding: 7px 10px;
  }

  .evt-rank-detail {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 8px 12px 9px 42px;
  }

  .evt-grid {
    grid-template-columns: repeat(2, minmax(118px, 1fr)) !important;
    gap: 6px;
    padding: 8px 8px 10px;
    overflow-x: hidden;
  }

  .evt-grid.evt-grid--guild-tasks {
    grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
    gap: 4px;
    padding: 8px 6px 10px;
  }

  .evt-grid-item {
    min-width: 0;
    padding: 6px;
    font-size: 10px;
  }

  .evt-grid--guild-tasks .evt-grid-item {
    padding: 4px 3px;
    font-size: 9px;
  }

  .evt-grid-title {
    padding-right: 18px;
    font-size: 10px;
    line-height: 1.35;
    word-break: break-word;
  }

  .evt-grid--guild-tasks .evt-grid-title {
    padding-right: 12px;
    font-size: 9px;
    line-height: 1.25;
  }

  .evt-grid-score {
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 2px;
    font-size: 10px;
  }

  .evt-grid--guild-tasks .evt-grid-score {
    font-size: 9px;
  }

  .evt-grid-badge {
    max-width: 46px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .evt-race-summary-bar {
    padding: 0 8px 6px;
  }

  .evt-race-summary-wrap {
    padding: 0 6px;
  }

  .evt-race-summary-table th,
  .evt-race-summary-table td {
    padding: 4px 5px;
    font-size: 11px;
  }

  .evt-race-cell-task {
    min-width: 96px;
  }
}
.evt-inventory-search-group { display:flex; align-items:center; flex-wrap:wrap; gap:6px; min-width:0; max-width:100%; }
.evt-inventory-search { width:160px; max-width:100%; min-width:0; border:1px solid #d1d5db; border-radius:4px; padding:4px 8px; font-size:12px; background:#fff; color:#111827; box-sizing:border-box; }
.evt-inventory-search:focus { outline:2px solid #bfdbfe; border-color:#3b82f6; }
.evt-inventory-clear { border:0; background:transparent; color:#2563eb; padding:4px; font-size:12px; cursor:pointer; }
.evt-inventory-matches { font-size:12px; color:#6b7280; }
</style>
