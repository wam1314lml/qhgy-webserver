<template>
  <div class="restock-panel">
    <p v-if="error" class="market-error" role="alert">{{ error }}</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>

    <section class="panel restock-intro">
      <div class="market-heading">
        <div>
          <h2>自动补库存</h2>
          <p class="muted">
            设置目标库存与最高单价后，系统按需去果市自动采购，交易期间不中断日常挂机。
            每用户最多 {{ limits.maxPlansPerUser }} 个计划、单计划最多选 {{ limits.maxFlowersPerPlan }} 种水果；
            每轮单果最多买 {{ limits.maxGroupsPerFlowerPerRound }} 组、每次下单最多 {{ limits.maxFlowersPerOrder }} 种水果（单轮最多 {{ limits.maxSellersPerRound }} 位卖家，买家最高支持同时与 {{ BUYER_MAX_CONCURRENT_ORDERS }} 位卖家并发加好友交割）。
            支付宝渠道独立撮合，微信/抖音/账密/手机验证码互通撮合。全部补到目标库存或果贸币余额不足时将自动停止，不会反复报价。
          </p>
        </div>
        <div class="restock-header-actions">
          <button type="button" class="button" :disabled="loading || writing" @click="loadPlans">
            刷新计划
          </button>
          <button
            v-if="!editing && plans.length < limits.maxPlansPerUser"
            type="button"
            class="button primary"
            :disabled="writing || !tradingEnabled || !accounts.length"
            @click="openCreate"
          >
            创建补库存计划
          </button>
        </div>
      </div>
    </section>

    <p v-if="loading && !plans.length && !editing" class="muted">正在读取自动补库存计划…</p>

    <section v-if="!loading && !plans.length && !editing" class="panel restock-empty">
      <strong>还没有自动补库存计划</strong>
      <p class="muted">
        选择一个买家果园，挑出需要补充的水果，设置目标库存（个）与最高允许单价（果贸币/组），系统将在后台按限价分批自动采购，不影响手动买果与日常挂机。
      </p>
      <button
        type="button"
        class="button primary"
        :disabled="writing || !tradingEnabled || !accounts.length"
        @click="openCreate"
      >
        {{
          !tradingEnabled
            ? '果市未开放，暂不可创建'
            : !accounts.length
              ? '暂无可用果园账号'
              : '创建我的自动补库存计划'
        }}
      </button>
    </section>

    <section v-for="plan in plans" :key="plan.id" class="panel restock-plan-card">
      <div class="restock-plan-head">
        <div>
          <div class="restock-plan-title">
            <strong>{{ accountTitle(plan) }}</strong>
            <span class="restock-badge" :class="'status-' + plan.status">{{
              planStatusLabel(plan.status)
            }}</span>
            <span v-if="plan.currentRoundId" class="restock-badge status-running">本轮执行中</span>
          </div>
          <small class="muted">
            已选 {{ plan.items.length }} 种水果 · 累计已补 {{ plan.totalBoughtGroups }} 组 · 累计花费
            {{ coinText(plan.totalSpentCoins) }} 果贸币
            <template v-if="plan.lastStockAt"> · 最近核验 {{ formatTime(plan.lastStockAt) }}</template>
          </small>
        </div>
        <div class="restock-plan-actions">
          <button
            v-if="plan.status === 'active'"
            type="button"
            class="button"
            :disabled="writing"
            @click="pausePlan(plan)"
          >
            暂停
          </button>
          <button
            v-else-if="plan.status === 'paused'"
            type="button"
            class="button primary"
            :disabled="writing || !tradingEnabled"
            @click="resumePlan(plan)"
          >
            恢复运行
          </button>
          <button
            type="button"
            class="button"
            :disabled="writing || !tradingEnabled"
            @click="openEdit(plan)"
          >
            修改水果与限价
          </button>
          <button
            type="button"
            class="button restock-danger"
            :disabled="writing"
            @click="removePlan(plan)"
          >
            删除计划
          </button>
        </div>
      </div>

      <p
        v-if="plan.stopReason && plan.status === 'paused'"
        class="market-error restock-plan-alert"
        role="alert"
      >
        已自动暂停：{{ plan.stopReason }}
      </p>
      <p
        v-else-if="plan.stopReason && plan.status === 'completed'"
        class="notice restock-plan-alert"
        role="status"
      >
        {{ plan.stopReason }}
      </p>
      <p v-else-if="plan.lastError" class="notice restock-plan-alert" role="status">
        当前提示：{{ plan.lastError }}
      </p>

      <div v-if="plan.items.length > PLAN_ITEMS_PAGE_SIZE" class="restock-list-toolbar">
        <input
          v-model="planSearch"
          type="search"
          placeholder="搜索计划内水果名或编号"
          aria-label="搜索计划内水果"
          @input="planPage = 1"
        />
        <div class="restock-filter-chips">
          <button
            type="button"
            class="quality-filter"
            :aria-pressed="planStatusFilter === ''"
            @click="
              planStatusFilter = '';
              planPage = 1;
            "
          >
            全部 ({{ plan.items.length }})
          </button>
          <button
            type="button"
            class="quality-filter"
            :aria-pressed="planStatusFilter === 'pending'"
            @click="
              planStatusFilter = 'pending';
              planPage = 1;
            "
          >
            待补货 ({{ countPlanStatus(plan, 'pending') }})
          </button>
          <button
            type="button"
            class="quality-filter"
            :aria-pressed="planStatusFilter === 'waiting_price'"
            @click="
              planStatusFilter = 'waiting_price';
              planPage = 1;
            "
          >
            等待低价 ({{ countPlanStatus(plan, 'waiting_price') }})
          </button>
          <button
            type="button"
            class="quality-filter"
            :aria-pressed="planStatusFilter === 'reached'"
            @click="
              planStatusFilter = 'reached';
              planPage = 1;
            "
          >
            已达标 ({{ countPlanStatus(plan, 'reached') }})
          </button>
        </div>
      </div>

      <p
        v-if="plan.items.length > PLAN_ITEMS_PAGE_SIZE && !filteredPlanItems(plan).length"
        class="muted"
      >
        没有匹配的水果。
      </p>
      <div v-else class="restock-items-grid">
        <article
          v-for="item in pagedPlanItems(plan)"
          :key="item.flowerId"
          class="restock-item-card"
          :class="'item-' + item.itemStatus"
        >
          <div class="restock-item-top">
            <FruitImage :fruit-id="item.flowerId" :size="36" />
            <div class="restock-item-info">
              <b>{{ name(item.flowerId, planPlatform(plan)) }}</b>
              <small
                >最高限价 <em>{{ coinText(item.maxPricePerGroup) }}</em> 果贸币/组 · 已补
                {{ item.boughtGroups }} 组</small
              >
            </div>
            <div class="restock-item-top-actions">
              <span class="restock-item-tag" :class="'tag-' + item.itemStatus">{{
                itemStatusLabel(item.itemStatus)
              }}</span>
              <button
                type="button"
                class="button restock-card-remove-btn"
                :disabled="writing || (plan.items.length > 1 && !tradingEnabled)"
                @click="removePlanFlower(plan, item.flowerId)"
              >
                移除
              </button>
            </div>
          </div>
          <div class="restock-progress-wrap">
            <div class="restock-progress-bar">
              <div
                class="restock-progress-fill"
                :style="{ width: progressPercent(item) + '%' }"
              ></div>
            </div>
            <small>
              当前 {{ item.lastStockCount === null ? '待同步' : item.lastStockCount + ' 个' }} / 目标
              {{ item.targetCount }} 个
              <template v-if="item.lastStockCount !== null && item.lastStockCount < item.targetCount">
                （约还需 {{ Math.ceil((item.targetCount - item.lastStockCount) / groupSize) }} 组）
              </template>
            </small>
          </div>
        </article>
      </div>
      <div v-if="planPageCount(plan) > 1" class="market-pagination">
        <button
          type="button"
          class="button"
          :disabled="Math.min(planPage, planPageCount(plan)) <= 1"
          @click="planPage = Math.max(1, Math.min(planPage, planPageCount(plan)) - 1)"
        >
          上一页
        </button>
        <span
          >第 {{ Math.min(planPage, planPageCount(plan)) }} / {{ planPageCount(plan) }} 页（共
          {{ filteredPlanItems(plan).length }} 种）</span
        >
        <button
          type="button"
          class="button"
          :disabled="Math.min(planPage, planPageCount(plan)) >= planPageCount(plan)"
          @click="
            planPage = Math.min(planPageCount(plan), Math.min(planPage, planPageCount(plan)) + 1)
          "
        >
          下一页
        </button>
      </div>

      <div v-if="roundsFor(plan.id).length" class="restock-rounds">
        <h3>最近补货轮次</h3>
        <div v-for="round in roundsFor(plan.id)" :key="round.id" class="restock-round-row">
          <div class="restock-round-main">
            <strong>
              {{ roundStatusLabel(round.status) }}
              <small>· {{ accountDate(round.createdAt) }}</small>
            </strong>
            <p class="muted">
              {{
                round.items
                  .map(
                    (i) =>
                      `${shortName(i.flowerId, planPlatform(plan))}×${i.requestedGroups}组(≤${coinText(i.maxPricePerGroup)})`,
                  )
                  .join('、')
              }}
            </p>
            <small v-if="round.resultMessage" class="restock-round-msg">{{
              round.resultMessage
            }}</small>
          </div>
          <div class="restock-round-right">
            <span v-if="round.boughtGroups > 0"
              >成交 {{ round.boughtGroups }} 组 · {{ coinText(round.spentCoins) }} 果贸币</span
            >
            <button
              v-if="round.checkoutId"
              type="button"
              class="button"
              @click="emit('view-checkout', round.checkoutId)"
            >
              查看交割进度 ›
            </button>
          </div>
        </div>
      </div>
    </section>

    <section v-if="editing" class="panel restock-editor">
      <div class="market-heading">
        <h2>{{ editingPlanId ? '修改自动补库存计划' : '创建自动补库存计划' }}</h2>
        <button type="button" class="button" :disabled="writing" @click="cancelEdit">取消</button>
      </div>

      <div class="restock-editor-account">
        <MarketAccountSelect
          v-model="draftAccountId"
          :accounts="accounts"
          label="买家果园"
          placeholder="选择需要自动补库存的买家果园"
          :disabled="writing || !!editingPlanId"
        />
        <TradeEligibilityChecks
          v-if="draftAccountId"
          :account-id="draftAccountId"
          role="买家"
          :read="readEligibility"
          :active="active"
          :disabled="writing"
          @eligibility="onDraftEligibility"
        />
        <p
          v-if="draftAccountId && draftBuyerGold !== null"
          class="restock-gold-strip"
          :class="{ 'is-short': unpayableDraftCount > 0 }"
          role="status"
        >
          当前游戏金币余量：<b>{{ coinText(String(draftBuyerGold)) }}</b>
          <template v-if="unpayableDraftCount > 0">
            · 有 <b>{{ unpayableDraftCount }}</b> 种已选水果单组金币已超当前余量，自动补仓时将按余量封顶或暂停</template
          >
        </p>
      </div>

      <div class="restock-selected-box">
        <div class="market-heading">
          <h3>已选补货水果（{{ draftItems.length }} / {{ limits.maxFlowersPerPlan }} 种）</h3>
          <div v-if="draftItems.length" class="restock-batch-tools">
            <label>
              批量目标数量
              <input
                v-model.number="batchTarget"
                type="number"
                min="25"
                max="10000000"
                step="25"
                placeholder="如 500"
              />
            </label>
            <button
              type="button"
              class="button"
              :disabled="writing || !isPositiveInt(batchTarget, 10000000)"
              @click="applyBatchTarget"
            >
              应用
            </button>
            <label>
              批量设置单价
              <input
                v-model.number="batchFixedPrice"
                type="number"
                min="1"
                max="50000000000"
                step="1"
                placeholder="如 1"
              />
            </label>
            <button
              type="button"
              class="button"
              :disabled="writing || !isPositiveInt(batchFixedPrice, 50000000000)"
              @click="applyBatchFixedPrice"
            >
              应用
            </button>
            <label>
              批量限价加价
              <input
                v-model.number="batchPriceExtra"
                type="number"
                min="0"
                max="100000"
                step="1"
                placeholder="最低价+N"
              />
            </label>
            <button type="button" class="button" :disabled="writing" @click="applyBatchPrice">
              按参考价填充
            </button>
            <button
              type="button"
              class="button restock-danger"
              :disabled="writing"
              @click="clearDraftItems"
            >
              批量清空
            </button>
          </div>
        </div>

        <p v-if="!draftItems.length" class="muted">
          请从下方选择要自动补库存的水果（最多 {{ limits.maxFlowersPerPlan }} 种）。
        </p>

        <template v-else>
          <div v-if="draftItems.length > DRAFT_PAGE_SIZE" class="restock-list-toolbar">
            <input
              v-model="draftSearch"
              type="search"
              placeholder="搜索已选水果名或编号"
              aria-label="搜索已选水果"
              @input="draftPage = 1"
            />
            <small class="muted"
              >批量目标数量、单价设置与参考价填充对全部 {{ draftItems.length }} 种已选水果生效</small
            >
          </div>

          <p v-if="!filteredDraftItems.length" class="muted">没有匹配的已选水果。</p>
          <div v-else class="restock-draft-list">
            <div v-for="item in pagedDraftItems" :key="item.flowerId" class="restock-draft-row">
              <div class="restock-draft-flower">
                <FruitImage :fruit-id="item.flowerId" :size="36" />
                <div>
                  <b>{{ name(item.flowerId, draftPlatform) }}</b>
                  <small class="muted">
                    当前库存：{{ stockDisplay(item.flowerId) }}
                    · 目录最低：{{ catalogPriceDisplay(item.flowerId) }}
                    <template v-if="groupGoldDisplay(item.flowerId)">
                      · 需金币 {{ groupGoldDisplay(item.flowerId) }}</template
                    >
                  </small>
                </div>
              </div>
              <div class="restock-draft-inputs">
                <label>
                  <span>目标库存（个）</span>
                  <input
                    v-model.number="item.targetCount"
                    type="number"
                    min="1"
                    max="10000000"
                    step="25"
                    :disabled="writing"
                  />
                  <small class="muted">{{ needHint(item) }}</small>
                </label>
                <label>
                  <span>最高单价（果贸币/组）</span>
                  <input
                    v-model.number="item.maxPricePerGroup"
                    type="number"
                    min="1"
                    max="50000000000"
                    step="1"
                    :disabled="writing"
                  />
                  <small class="muted">高于此价绝不买入，且仅按当前最低价买</small>
                </label>
                <button
                  type="button"
                  class="button restock-remove-btn"
                  :disabled="writing"
                  @click="removeDraftItem(item.flowerId)"
                >
                  移除
                </button>
              </div>
            </div>
          </div>

          <div v-if="draftPageCount > 1" class="market-pagination">
            <button
              type="button"
              class="button"
              :disabled="Math.min(draftPage, draftPageCount) <= 1"
              @click="draftPage = Math.max(1, Math.min(draftPage, draftPageCount) - 1)"
            >
              上一页
            </button>
            <span
              >第 {{ Math.min(draftPage, draftPageCount) }} / {{ draftPageCount }} 页（共
              {{ filteredDraftItems.length }} 种）</span
            >
            <button
              type="button"
              class="button"
              :disabled="Math.min(draftPage, draftPageCount) >= draftPageCount"
              @click="
                draftPage = Math.min(draftPageCount, Math.min(draftPage, draftPageCount) + 1)
              "
            >
              下一页
            </button>
          </div>
        </template>

        <div class="restock-editor-submit">
          <div class="restock-editor-submit-info">
            <p class="muted">
              按每组 {{ groupSize }} 个向上凑整购买；每轮每种水果最多
              {{ limits.maxGroupsPerFlowerPerRound }} 组，每次下单最多
              {{ limits.maxFlowersPerOrder }} 种水果，不中断日常挂机。 当前可用余额
              <b>{{ coinText(wallet?.availableCoins) }}</b> 果贸币。
            </p>
            <p v-if="invalidDraftReason" class="market-error restock-inline-warn" role="alert">
              {{ invalidDraftReason }}
            </p>
          </div>
          <div class="restock-editor-submit-actions">
            <button
              v-if="editingPlan && !draftItems.length"
              type="button"
              class="button restock-danger"
              :disabled="writing"
              @click="removePlan(editingPlan)"
            >
              删除当前计划
            </button>
            <button
              type="button"
              class="button primary"
              :disabled="writing || !canSaveDraft"
              @click="savePlan"
            >
              {{ writing ? '保存中…' : editingPlanId ? '保存修改' : '创建并开启自动补库存' }}
            </button>
          </div>
        </div>
      </div>

      <div class="restock-picker-box">
        <div class="market-heading">
          <h3>选择水果加入计划</h3>
          <div class="restock-picker-actions">
            <button
              type="button"
              class="button primary"
              :disabled="
                writing ||
                !draftAccountId ||
                !filteredPickerFlowers.length ||
                draftItems.length >= limits.maxFlowersPerPlan
              "
              @click="addAllFilteredFlowers"
            >
              一键全选（{{ filteredPickerFlowers.length }} 种）
            </button>
            <button
              type="button"
              class="button restock-danger"
              :disabled="writing || !draftItems.length"
              @click="clearDraftItems"
            >
              批量清空
            </button>
            <button
              type="button"
              class="button"
              :disabled="!draftAccountId || loadingContext"
              @click="loadAccountContext"
            >
              {{ loadingContext ? '同步中…' : '刷新库存与参考价' }}
            </button>
          </div>
        </div>
        <div class="restock-picker-filters">
          <input
            v-model="search"
            type="search"
            placeholder="搜索水果名或编号"
            aria-label="搜索补库存水果"
            @input="pickerPage = 1"
          />
          <div class="restock-filter-chips">
            <button
              type="button"
              class="quality-filter"
              :aria-pressed="pickerMode === 'catalog'"
              @click="
                pickerMode = 'catalog';
                pickerPage = 1;
              "
            >
              果市在售
            </button>
            <button
              type="button"
              class="quality-filter"
              :aria-pressed="pickerMode === 'low_stock'"
              :disabled="!inventoryReady"
              @click="
                pickerMode = 'low_stock';
                pickerPage = 1;
              "
            >
              低库存优先
            </button>
            <button
              type="button"
              class="quality-filter"
              :aria-pressed="pickerMode === 'cultivated'"
              :disabled="!cultivationReady"
              @click="
                pickerMode = 'cultivated';
                pickerPage = 1;
              "
            >
              已培育低库存
            </button>
            <button
              type="button"
              class="quality-filter"
              :aria-pressed="pickerMode === 'all'"
              @click="
                pickerMode = 'all';
                pickerPage = 1;
              "
            >
              全部水果
            </button>
            <label
              class="restock-stock-filter"
              :title="inventoryReady ? '只显示当前库存严格少于该数量的水果' : '等待同步买家库存后可用'"
            >
              <span>库存少于</span>
              <input
                v-model.number="stockBelow"
                type="number"
                min="1"
                max="10000000"
                step="25"
                placeholder="如 500"
                aria-label="筛选库存少于指定个数"
                :disabled="!inventoryReady"
                @input="pickerPage = 1"
              />
              <span>个</span>
              <button
                v-if="hasStockBelowFilter"
                type="button"
                class="quality-filter"
                @click="
                  stockBelow = undefined;
                  pickerPage = 1;
                "
              >
                清除
              </button>
            </label>
          </div>
          <div class="restock-filter-chips">
            <button
              type="button"
              class="quality-filter"
              :aria-pressed="origin === ''"
              @click="
                origin = '';
                pickerPage = 1;
              "
            >
              全部来源
            </button>
            <button
              v-for="o in FRUIT_ORIGINS"
              :key="o.value"
              type="button"
              class="quality-filter"
              :aria-pressed="origin === o.value"
              @click="
                origin = o.value;
                pickerPage = 1;
              "
            >
              {{ o.label }}
            </button>
            <select v-model.number="quality" aria-label="水果品质筛选" @change="pickerPage = 1">
              <option :value="0">全部品质</option>
              <option v-for="q in FRUIT_QUALITIES" :key="q.value" :value="q.value">
                {{ q.label }}
              </option>
            </select>
          </div>
        </div>

        <p v-if="!draftAccountId" class="muted">
          请先在上方选择买家果园，即可同步库存与同渠道果市在售参考价。
        </p>
        <p v-else-if="!pagedPickerFlowers.length" class="muted">没有符合条件的水果。</p>
        <div v-else class="restock-picker-list">
          <article
            v-for="f in pagedPickerFlowers"
            :key="f.flowerId"
            class="restock-picker-row"
            :class="{ selected: isDraftSelected(f.flowerId) }"
          >
            <div class="restock-picker-flower">
              <FruitImage :fruit-id="f.flowerId" :size="36" />
              <div>
                <b>{{ f.label }}</b>
                <small class="muted">
                  {{ fruitQualityLabel(f.quality) }} · 库存
                  {{ f.stock === null ? '待同步' : f.stock + ' 个' }}
                  <template v-if="f.minPrice !== null">
                    · 在售最低 <em>{{ coinText(String(f.minPrice)) }}</em> 果贸币/组（{{
                      f.availableGroups
                    }}
                    组）</template
                  >
                  <template v-else> · 暂无在售</template>
                  <template v-if="groupGoldDisplay(f.flowerId)">
                    · 需金币 {{ groupGoldDisplay(f.flowerId) }}</template
                  >
                </small>
              </div>
            </div>
            <button
              type="button"
              class="button"
              :class="{ primary: !isDraftSelected(f.flowerId) }"
              :disabled="
                writing ||
                (!isDraftSelected(f.flowerId) && draftItems.length >= limits.maxFlowersPerPlan)
              "
              @click="toggleDraftFlower(f)"
            >
              {{ isDraftSelected(f.flowerId) ? '已选 ✓' : '+ 加入' }}
            </button>
          </article>
        </div>

        <div v-if="pickerPageCount > 1" class="market-pagination">
          <button
            type="button"
            class="button"
            :disabled="pickerPage <= 1"
            @click="pickerPage--"
          >
            上一页
          </button>
          <span
            >第 {{ pickerPage }} / {{ pickerPageCount }} 页（共
            {{ filteredPickerFlowers.length }} 种）</span
          >
          <button
            type="button"
            class="button"
            :disabled="pickerPage >= pickerPageCount"
            @click="pickerPage++"
          >
            下一页
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Modal } from 'ant-design-vue'
import FruitImage from './FruitImage.vue'
import MarketAccountSelect from './MarketAccountSelect.vue'
import TradeEligibilityChecks from './TradeEligibilityChecks.vue'
import { accountDate } from '../features/flower-market/useMarketSession'
import {
  ALL_MARKET_FRUIT_IDS,
  FRUIT_ORIGINS,
  FRUIT_QUALITIES,
  fruitCatalogMetadata,
  fruitGoldPerGroup,
  fruitQualityLabel,
  matchesFruitOrigin,
  type FruitOriginFilter,
} from '../utils/fruitCatalog'
import {
  BUYER_MAX_CONCURRENT_ORDERS,
  GROUP_SIZE,
  coinText,
  marketCultivatedIds,
  marketData,
  marketError,
  marketPlatformName,
  marketTradingEnabled,
  type MarketAccount,
  type MarketInventory,
  type MarketSettings,
  type MarketWallet,
  type TradeEligibility,
} from '../utils/flowerMarket'
import type { CatalogFlower, FlowerCatalog, MarketClient } from '../utils/flowerQuote'

type RestockLimits = {
  maxPlansPerUser: number
  maxFlowersPerPlan: number
  maxGroupsPerFlowerPerRound: number
  maxFlowersPerOrder: number
  maxSellersPerRound: number
  maxGlobalActiveRounds: number
  maxNewRoundsPerTick: number
  roundIntervalMs: number
}

type RestockPlanItem = {
  flowerId: number
  targetCount: number
  maxPricePerGroup: string
  boughtGroups: number
  lastStockCount: number | null
  lastStockAt: number
  itemStatus: 'pending' | 'reached' | 'waiting_price' | 'insufficient_coins'
}

type RestockPlan = {
  id: string
  accountId: number
  accountLabel?: string
  serverId?: number
  platform?: number
  status: 'active' | 'paused' | 'completed' | 'stopped'
  stopReason: string | null
  lastError: string | null
  version: number
  currentRoundId: string | null
  totalBoughtGroups: number
  totalSpentCoins: string
  nextRunAt: number
  lastStockAt: number
  items: RestockPlanItem[]
  createdAt: string
  updatedAt: string
}

type RestockRound = {
  id: string
  planId: string
  accountId: number
  status: string
  quoteId: string | null
  checkoutId: string | null
  boughtGroups: number
  spentCoins: string
  resultMessage: string | null
  items: {
    flowerId: number
    requestedGroups: number
    maxPricePerGroup: string
    targetCount: number
    stockBefore: number
  }[]
  finishedAt: number
  createdAt: string
  updatedAt: string
}

type DraftItem = {
  flowerId: number
  targetCount: number
  maxPricePerGroup: number
}

const props = defineProps<{
  api: MarketClient
  active: () => boolean
  accounts: MarketAccount[]
  settings: MarketSettings | null
  wallet: MarketWallet | null
  name: (id: number, platform?: number) => string
  visible: boolean
}>()

const emit = defineEmits<{ 'view-checkout': [id: string]; changed: [] }>()

const DEFAULT_LIMITS: RestockLimits = {
  maxPlansPerUser: 1,
  maxFlowersPerPlan: 500,
  maxGroupsPerFlowerPerRound: 10,
  maxFlowersPerOrder: 10,
  maxSellersPerRound: BUYER_MAX_CONCURRENT_ORDERS,
  maxGlobalActiveRounds: 50,
  maxNewRoundsPerTick: 3,
  roundIntervalMs: 60_000,
}

const limits = ref<RestockLimits>({ ...DEFAULT_LIMITS })
const plans = ref<RestockPlan[]>([])
const rounds = ref<RestockRound[]>([])
const loading = ref(false)
const writing = ref(false)
const error = ref('')
const notice = ref('')

const editing = ref(false)
const editingPlanId = ref<string | null>(null)
const draftAccountId = ref(0)
const draftItems = ref<DraftItem[]>([])
const batchTarget = ref<number | undefined>(500)
const batchFixedPrice = ref<number | undefined>(undefined)
const batchPriceExtra = ref<number>(0)

const loadingContext = ref(false)
const buyerInventory = ref<MarketInventory | null>(null)
const catalogRows = ref<CatalogFlower[]>([])
const draftEligibility = ref<TradeEligibility | null>(null)
function onDraftEligibility(id: number, value: TradeEligibility | null) {
  if (id === draftAccountId.value) draftEligibility.value = value
}
watch(
  draftAccountId,
  () => {
    draftEligibility.value = null
  },
  { flush: 'sync' },
)

const search = ref('')
const pickerMode = ref<'catalog' | 'low_stock' | 'cultivated' | 'all'>('catalog')
const origin = ref<FruitOriginFilter>('')
const quality = ref(0)
const stockBelow = ref<number | undefined>(undefined)
const pickerPage = ref(1)
const PICKER_PAGE_SIZE = 20
const DRAFT_PAGE_SIZE = 20
const PLAN_ITEMS_PAGE_SIZE = 24
const draftSearch = ref('')
const draftPage = ref(1)
const planSearch = ref('')
const planStatusFilter = ref<'' | RestockPlanItem['itemStatus']>('')
const planPage = ref(1)

const tradingEnabled = computed(() => marketTradingEnabled(props.settings))
const groupSize = computed(() => props.settings?.groupSize || GROUP_SIZE)
const draftBuyerGold = computed<number | null>(() => {
  const gold =
    draftEligibility.value?.accountId === draftAccountId.value
      ? draftEligibility.value.resources?.gold
      : null
  return typeof gold === 'number' && Number.isSafeInteger(gold) && gold >= 0 ? gold : null
})
function groupGoldDisplay(flowerId: number) {
  const cost = fruitGoldPerGroup(flowerId, groupSize.value)
  return cost !== null ? `${coinText(String(cost))}/组` : ''
}
const unpayableDraftCount = computed(() => {
  if (draftBuyerGold.value === null) return 0
  return draftItems.value.filter((item) => {
    const cost = fruitGoldPerGroup(item.flowerId, groupSize.value)
    return cost !== null && cost > draftBuyerGold.value!
  }).length
})
const draftPlatform = computed(
  () => props.accounts.find((a) => a.id === draftAccountId.value)?.platform,
)

function planPlatform(plan: RestockPlan) {
  return plan.platform ?? props.accounts.find((a) => a.id === plan.accountId)?.platform
}

const inventoryMap = computed(() => {
  const m = new Map<number, number>()
  for (const f of buyerInventory.value?.flowers ?? []) m.set(Number(f.id), Number(f.count))
  return m
})
const inventoryReady = computed(() => buyerInventory.value !== null)
const cultivatedSet = computed(() => marketCultivatedIds(buyerInventory.value))
const cultivationReady = computed(() => inventoryReady.value && cultivatedSet.value !== null)

const catalogMap = computed(() => {
  const m = new Map<number, CatalogFlower>()
  for (const row of catalogRows.value) m.set(Number(row.flowerId), row)
  return m
})

const readEligibility = (id: number) =>
  props.api.get(`/api/flower-market/accounts/${id}/eligibility`, { handleErrorLocally: true })

function isPositiveInt(v: unknown, max = 50_000_000_000) {
  const n = Number(v)
  return Number.isSafeInteger(n) && n >= 1 && n <= max
}

const editingPlan = computed(() =>
  editingPlanId.value ? (plans.value.find((p) => p.id === editingPlanId.value) ?? null) : null,
)

const invalidDraftReason = computed(() => {
  if (!editing.value) return ''
  if (!draftAccountId.value) return '请先选择买家果园。'
  if (!draftItems.value.length) {
    return editingPlanId.value
      ? '已清空所有水果：计划至少保留 1 种水果，如需停止并清除请点击右侧「删除当前计划」。'
      : ''
  }
  if (draftItems.value.length > limits.value.maxFlowersPerPlan) {
    return `已选 ${draftItems.value.length} 种水果，超过上限 ${limits.value.maxFlowersPerPlan} 种，请先移除多余水果。`
  }
  for (const item of draftItems.value) {
    if (!isPositiveInt(item.targetCount, 10_000_000)) {
      return `「${shortName(item.flowerId, draftPlatform.value)}」的目标库存必须为 1–10,000,000 的整数。`
    }
    if (!isPositiveInt(item.maxPricePerGroup, 50_000_000_000)) {
      return `「${shortName(item.flowerId, draftPlatform.value)}」的最高单价必须为正整数。`
    }
  }
  return ''
})

const canSaveDraft = computed(() => {
  if (
    !draftAccountId.value ||
    draftItems.value.length < 1 ||
    draftItems.value.length > limits.value.maxFlowersPerPlan
  ) {
    return false
  }
  return draftItems.value.every(
    (item) =>
      isPositiveInt(item.targetCount, 10_000_000) &&
      isPositiveInt(item.maxPricePerGroup, 50_000_000_000),
  )
})

type PickerEntry = {
  flowerId: number
  label: string
  quality: number | null
  stock: number | null
  minPrice: number | null
  availableGroups: number
}

const pickerUniverse = computed<PickerEntry[]>(() => {
  const map = new Map<number, PickerEntry>()
  const platform = draftPlatform.value
  for (const id of ALL_MARKET_FRUIT_IDS) {
    const meta = fruitCatalogMetadata(id)
    const cat = catalogMap.value.get(id)
    map.set(id, {
      flowerId: id,
      label: props.name(id, platform),
      quality: meta.quality,
      stock: inventoryReady.value ? (inventoryMap.value.get(id) ?? 0) : null,
      minPrice: cat ? Number(cat.minPricePerGroup) : null,
      availableGroups: cat ? Number(cat.availableGroups) : 0,
    })
  }
  for (const row of catalogRows.value) {
    const id = Number(row.flowerId)
    if (!map.has(id)) {
      const meta = fruitCatalogMetadata(id)
      map.set(id, {
        flowerId: id,
        label: props.name(id, platform),
        quality: meta.quality,
        stock: inventoryReady.value ? (inventoryMap.value.get(id) ?? 0) : null,
        minPrice: Number(row.minPricePerGroup),
        availableGroups: Number(row.availableGroups),
      })
    }
  }
  return [...map.values()]
})

const hasStockBelowFilter = computed(() => {
  const n = Number(stockBelow.value)
  return Number.isFinite(n) && n > 0
})

const filteredPickerFlowers = computed(() => {
  const q = search.value.trim().toLocaleLowerCase()
  const maxStock = Number(stockBelow.value)
  const filterByStock = inventoryReady.value && Number.isFinite(maxStock) && maxStock > 0
  const rowsList = pickerUniverse.value.filter((item) => {
    if (pickerMode.value === 'catalog' && item.minPrice === null) return false
    if (
      pickerMode.value === 'cultivated' &&
      (!cultivationReady.value || !cultivatedSet.value?.has(item.flowerId))
    ) {
      return false
    }
    if (filterByStock && (item.stock === null || item.stock >= maxStock)) return false
    if (!matchesFruitOrigin(item.flowerId, origin.value)) return false
    if (quality.value && item.quality !== quality.value) return false
    if (q && !`${item.label} ${item.flowerId}`.toLocaleLowerCase().includes(q)) return false
    return true
  })
  if (pickerMode.value === 'low_stock' || pickerMode.value === 'cultivated') {
    return rowsList.sort(
      (a, b) =>
        (a.stock ?? 9e9) - (b.stock ?? 9e9) ||
        (a.minPrice ?? 9e9) - (b.minPrice ?? 9e9) ||
        a.flowerId - b.flowerId,
    )
  }
  return rowsList.sort(
    (a, b) => (a.minPrice ?? 9e9) - (b.minPrice ?? 9e9) || a.flowerId - b.flowerId,
  )
})

const pickerPageCount = computed(() =>
  Math.max(1, Math.ceil(filteredPickerFlowers.value.length / PICKER_PAGE_SIZE)),
)
const pagedPickerFlowers = computed(() => {
  const page = Math.min(pickerPage.value, pickerPageCount.value)
  const start = (page - 1) * PICKER_PAGE_SIZE
  return filteredPickerFlowers.value.slice(start, start + PICKER_PAGE_SIZE)
})

function shortName(flowerId: number, platform?: number) {
  return props.name(flowerId, platform).replace(/\s*#\d+$/, '')
}

function accountTitle(plan: RestockPlan) {
  const acc = props.accounts.find((a) => a.id === plan.accountId)
  const label = plan.accountLabel || acc?.label || `果园 #${plan.accountId}`
  const server = plan.serverId ?? acc?.serverId
  const plat = plan.platform ?? acc?.platform
  return `${label}${server ? ` · ${server}区` : ''}${plat != null ? ` · ${marketPlatformName(plat)}` : ''}`
}

function planStatusLabel(status: RestockPlan['status']) {
  return status === 'active'
    ? '自动补货中'
    : status === 'paused'
      ? '已暂停'
      : status === 'completed'
        ? '已完成'
        : '已删除'
}

function itemStatusLabel(status: RestockPlanItem['itemStatus']) {
  if (status === 'reached') return '已达标'
  if (status === 'waiting_price') return '等待低价'
  if (status === 'insufficient_coins') return '果贸币不足'
  return '待补货'
}

function roundStatusLabel(status: string) {
  const map: Record<string, string> = {
    quoting: '发起报价',
    holding: '核对库存中',
    confirming: '确认下单中',
    delivering: '交割中',
    completed: '本轮已完成',
    cancelled: '本轮已取消',
    failed: '本轮未成交',
  }
  return map[status] || status
}

function progressPercent(item: RestockPlanItem) {
  if (item.lastStockCount === null || item.targetCount <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((item.lastStockCount / item.targetCount) * 100)))
}

function formatTime(ms: number) {
  return new Date(ms).toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })
}

function roundsFor(planId: string) {
  return rounds.value.filter((r) => r.planId === planId).slice(0, 8)
}

const draftSelectedSet = computed(() => new Set(draftItems.value.map((i) => Number(i.flowerId))))
const filteredDraftItems = computed(() => {
  const q = draftSearch.value.trim().toLocaleLowerCase()
  if (!q) return draftItems.value
  return draftItems.value.filter((i) =>
    `${props.name(i.flowerId, draftPlatform.value)} ${i.flowerId}`.toLocaleLowerCase().includes(q),
  )
})
const draftPageCount = computed(() =>
  Math.max(1, Math.ceil(filteredDraftItems.value.length / DRAFT_PAGE_SIZE)),
)
const pagedDraftItems = computed(() => {
  if (draftItems.value.length <= DRAFT_PAGE_SIZE) return filteredDraftItems.value
  const page = Math.min(draftPage.value, draftPageCount.value)
  const start = (page - 1) * DRAFT_PAGE_SIZE
  return filteredDraftItems.value.slice(start, start + DRAFT_PAGE_SIZE)
})

function countPlanStatus(plan: RestockPlan, status: RestockPlanItem['itemStatus']) {
  let n = 0
  for (const item of plan.items) if (item.itemStatus === status) n++
  return n
}

function filteredPlanItems(plan: RestockPlan) {
  if (plan.items.length <= PLAN_ITEMS_PAGE_SIZE) return plan.items
  const q = planSearch.value.trim().toLocaleLowerCase()
  const platform = planPlatform(plan)
  return plan.items.filter((item) => {
    if (planStatusFilter.value && item.itemStatus !== planStatusFilter.value) return false
    if (q && !`${props.name(item.flowerId, platform)} ${item.flowerId}`.toLocaleLowerCase().includes(q)) {
      return false
    }
    return true
  })
}

function planPageCount(plan: RestockPlan) {
  if (plan.items.length <= PLAN_ITEMS_PAGE_SIZE) return 1
  return Math.max(1, Math.ceil(filteredPlanItems(plan).length / PLAN_ITEMS_PAGE_SIZE))
}

function pagedPlanItems(plan: RestockPlan) {
  const list = filteredPlanItems(plan)
  if (plan.items.length <= PLAN_ITEMS_PAGE_SIZE) return list
  const page = Math.min(planPage.value, planPageCount(plan))
  const start = (page - 1) * PLAN_ITEMS_PAGE_SIZE
  return list.slice(start, start + PLAN_ITEMS_PAGE_SIZE)
}

function isDraftSelected(flowerId: number) {
  return draftSelectedSet.value.has(flowerId)
}

function stockDisplay(flowerId: number) {
  if (!inventoryReady.value) return '待同步'
  return `${inventoryMap.value.get(flowerId) ?? 0} 个`
}

function catalogPriceDisplay(flowerId: number) {
  const cat = catalogMap.value.get(flowerId)
  return cat ? `${coinText(cat.minPricePerGroup)} 果贸币/组` : '暂无在售'
}

function needHint(item: DraftItem) {
  if (!inventoryReady.value) return '保存后由后台核验实际库存'
  const cur = inventoryMap.value.get(item.flowerId) ?? 0
  const gap = (Number(item.targetCount) || 0) - cur
  if (gap <= 0) return '当前库存已达标'
  return `约还需补 ${Math.ceil(gap / groupSize.value)} 组（+${Math.ceil(gap / groupSize.value) * groupSize.value} 个）`
}

function makeDefaultDraftItem(f: PickerEntry): DraftItem {
  const cur = f.stock ?? 0
  const stockThreshold = Number(stockBelow.value)
  const defaultTarget =
    inventoryReady.value &&
    Number.isSafeInteger(stockThreshold) &&
    stockThreshold >= 1 &&
    stockThreshold <= 10_000_000
      ? stockThreshold
      : Math.max(100, Math.ceil((cur + 125) / groupSize.value) * groupSize.value)
  const defaultPrice = 1
  return { flowerId: f.flowerId, targetCount: defaultTarget, maxPricePerGroup: defaultPrice }
}

function toggleDraftFlower(f: PickerEntry) {
  const targetId = Number(f.flowerId)
  const idx = draftItems.value.findIndex((i) => Number(i.flowerId) === targetId)
  if (idx >= 0) {
    draftItems.value.splice(idx, 1)
    if (draftPage.value > draftPageCount.value) draftPage.value = draftPageCount.value
    return
  }
  if (draftItems.value.length >= limits.value.maxFlowersPerPlan) {
    notice.value = `单计划最多选择 ${limits.value.maxFlowersPerPlan} 种水果`
    return
  }
  draftItems.value.push(makeDefaultDraftItem(f))
}

function addAllFilteredFlowers() {
  const max = limits.value.maxFlowersPerPlan
  const existing = new Set(draftItems.value.map((i) => Number(i.flowerId)))
  let added = 0
  for (const f of filteredPickerFlowers.value) {
    if (draftItems.value.length >= max) break
    const fid = Number(f.flowerId)
    if (existing.has(fid)) continue
    existing.add(fid)
    draftItems.value.push(makeDefaultDraftItem(f))
    added++
  }
  if (added > 0) {
    notice.value =
      draftItems.value.length >= max
        ? `已批量加入 ${added} 种水果（已达上限 ${max} 种）。`
        : `已批量加入 ${added} 种水果。`
  } else {
    notice.value =
      draftItems.value.length >= max ? `已达上限 ${max} 种水果。` : '当前筛选水果均已在计划中。'
  }
}

function clearDraftItems() {
  const prevCount = draftItems.value.length
  draftItems.value = []
  draftSearch.value = ''
  draftPage.value = 1
  if (prevCount > 0) notice.value = `已批量清空 ${prevCount} 种已选水果。`
}

function removeDraftItem(flowerId: number) {
  const targetId = Number(flowerId)
  draftItems.value = draftItems.value.filter((i) => Number(i.flowerId) !== targetId)
  if (draftPage.value > draftPageCount.value) draftPage.value = draftPageCount.value
}

function applyBatchTarget() {
  const v = Number(batchTarget.value)
  if (!isPositiveInt(v, 10_000_000)) return
  for (const item of draftItems.value) item.targetCount = v
  notice.value = `已将 ${draftItems.value.length} 种已选水果的目标库存统一设为 ${v} 个。`
}

function applyBatchFixedPrice() {
  const v = Number(batchFixedPrice.value)
  if (!isPositiveInt(v, 50_000_000_000)) return
  for (const item of draftItems.value) item.maxPricePerGroup = v
  notice.value = `已将 ${draftItems.value.length} 种已选水果的最高单价统一设为 ${v} 果贸币/组。`
}

function applyBatchPrice() {
  const extra =
    Number.isSafeInteger(Number(batchPriceExtra.value)) && Number(batchPriceExtra.value) >= 0
      ? Number(batchPriceExtra.value)
      : 0
  let updated = 0
  let skipped = 0
  for (const item of draftItems.value) {
    const cat = catalogMap.value.get(item.flowerId)
    if (cat && Number(cat.minPricePerGroup) > 0) {
      item.maxPricePerGroup = Number(cat.minPricePerGroup) + extra
      updated++
    } else {
      skipped++
    }
  }
  notice.value =
    updated > 0
      ? `已按目录参考价${extra > 0 ? `+${extra}` : ''}更新 ${updated} 种水果的最高单价${skipped > 0 ? `；另有 ${skipped} 种暂无在售未更新` : ''}。`
      : '当前已选水果暂无果市参考价可填充。'
}

async function loadPlans() {
  if (!props.active()) return
  loading.value = true
  error.value = ''
  try {
    const data = marketData<{
      limits: RestockLimits
      plans: RestockPlan[]
      rounds: RestockRound[]
    }>(await props.api.get('/api/flower-market/restock/plans', { handleErrorLocally: true }))
    if (!props.active()) return
    if (data.limits) limits.value = data.limits
    plans.value = Array.isArray(data.plans) ? data.plans : []
    rounds.value = Array.isArray(data.rounds) ? data.rounds : []
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) loading.value = false
  }
}

async function loadAccountContext() {
  const aid = draftAccountId.value
  buyerInventory.value = null
  catalogRows.value = []
  if (!aid || !props.active()) return
  loadingContext.value = true
  try {
    const [invRes, catRes] = await Promise.allSettled([
      props.api.get(`/api/flower-market/accounts/${aid}/inventory`, { handleErrorLocally: true }),
      props.api.get('/api/flower-market/catalog', {
        params: { accountId: aid },
        handleErrorLocally: true,
      }),
    ])
    if (!props.active() || draftAccountId.value !== aid) return
    if (invRes.status === 'fulfilled') {
      const inv = marketData<MarketInventory>(invRes.value)
      if (inv.accountId === aid && Array.isArray(inv.flowers)) buyerInventory.value = inv
    }
    if (catRes.status === 'fulfilled') {
      const cat = marketData<FlowerCatalog>(catRes.value)
      if (cat.accountId === aid && Array.isArray(cat.items)) catalogRows.value = cat.items
    }
  } finally {
    if (props.active() && draftAccountId.value === aid) loadingContext.value = false
  }
}

function openCreate() {
  error.value = ''
  notice.value = ''
  editingPlanId.value = null
  draftItems.value = []
  draftSearch.value = ''
  draftPage.value = 1
  stockBelow.value = undefined
  pickerPage.value = 1
  draftAccountId.value = props.accounts.find((a) => a.online)?.id ?? props.accounts[0]?.id ?? 0
  editing.value = true
  void loadAccountContext()
}

function openEdit(plan: RestockPlan) {
  error.value = ''
  notice.value = ''
  editingPlanId.value = plan.id
  draftAccountId.value = plan.accountId
  draftSearch.value = ''
  draftPage.value = 1
  stockBelow.value = undefined
  pickerPage.value = 1
  draftItems.value = plan.items.map((i) => ({
    flowerId: i.flowerId,
    targetCount: i.targetCount,
    maxPricePerGroup: Number(i.maxPricePerGroup),
  }))
  editing.value = true
  void loadAccountContext()
}

function cancelEdit() {
  editing.value = false
  editingPlanId.value = null
}

async function savePlan() {
  if (writing.value || !canSaveDraft.value) return
  writing.value = true
  error.value = ''
  notice.value = ''
  try {
    const payload = {
      accountId: draftAccountId.value,
      items: draftItems.value.map((i) => ({
        flowerId: i.flowerId,
        targetCount: Number(i.targetCount),
        maxPricePerGroup: Number(i.maxPricePerGroup),
      })),
    }
    if (editingPlanId.value) {
      await props.api.put(`/api/flower-market/restock/plans/${editingPlanId.value}`, payload, {
        handleErrorLocally: true,
      })
      notice.value = '自动补库存计划已更新。'
    } else {
      await props.api.post('/api/flower-market/restock/plans', payload, {
        handleErrorLocally: true,
      })
      notice.value = '自动补库存计划已创建并开启，系统将在后台按限价分批采购。'
    }
    editing.value = false
    editingPlanId.value = null
    await loadPlans()
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) writing.value = false
  }
}

async function pausePlan(plan: RestockPlan) {
  if (writing.value) return
  writing.value = true
  error.value = ''
  notice.value = ''
  try {
    await props.api.post(
      `/api/flower-market/restock/plans/${plan.id}/pause`,
      {},
      { handleErrorLocally: true },
    )
    notice.value = '计划已暂停。未确认的报价已释放，已确认的交割会安全完成。'
    await loadPlans()
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) writing.value = false
  }
}

async function resumePlan(plan: RestockPlan) {
  if (writing.value) return
  writing.value = true
  error.value = ''
  notice.value = ''
  try {
    await props.api.post(
      `/api/flower-market/restock/plans/${plan.id}/resume`,
      {},
      { handleErrorLocally: true },
    )
    notice.value = '计划已恢复自动运行。'
    await loadPlans()
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) writing.value = false
  }
}

async function removePlanFlower(plan: RestockPlan, flowerId: number) {
  if (writing.value) return
  const targetId = Number(flowerId)
  const remaining = plan.items.filter((i) => Number(i.flowerId) !== targetId)
  if (!remaining.length) {
    removePlan(plan)
    return
  }
  writing.value = true
  error.value = ''
  notice.value = ''
  try {
    await props.api.put(
      `/api/flower-market/restock/plans/${plan.id}`,
      {
        accountId: plan.accountId,
        items: remaining.map((i) => ({
          flowerId: Number(i.flowerId),
          targetCount: Number(i.targetCount),
          maxPricePerGroup: Number(i.maxPricePerGroup),
        })),
      },
      { handleErrorLocally: true },
    )
    if (editingPlanId.value === plan.id) {
      draftItems.value = draftItems.value.filter((i) => Number(i.flowerId) !== targetId)
      if (draftPage.value > draftPageCount.value) draftPage.value = draftPageCount.value
    }
    notice.value = `已从计划移除「${shortName(targetId, planPlatform(plan))}」。`
    await loadPlans()
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) writing.value = false
  }
}

function removePlan(plan: RestockPlan) {
  Modal.confirm({
    title: '删除自动补库存计划',
    content: '删除后将停止后续自动补货；已确认交割中的订单仍会正常完成。确定删除吗？',
    okText: '确认删除',
    cancelText: '取消',
    onOk: async () => {
      if (writing.value) return
      writing.value = true
      error.value = ''
      notice.value = ''
      try {
        await props.api.delete(`/api/flower-market/restock/plans/${plan.id}`, {
          handleErrorLocally: true,
        })
        if (editingPlanId.value === plan.id) {
          editing.value = false
          editingPlanId.value = null
          draftItems.value = []
        }
        notice.value = '自动补库存计划已删除。'
        await loadPlans()
        emit('changed')
      } catch (e) {
        if (props.active()) error.value = marketError(e)
      } finally {
        if (props.active()) writing.value = false
      }
    },
  })
}

watch(draftAccountId, (next, prev) => {
  if (editing.value && next && next !== prev) void loadAccountContext()
})

let pollTimer: ReturnType<typeof setInterval> | undefined
watch(
  () => props.visible,
  (visible) => {
    if (visible) void loadPlans()
  },
)

onMounted(() => {
  if (props.visible) void loadPlans()
  pollTimer = setInterval(() => {
    if (!props.visible || document.hidden || loading.value || writing.value || editing.value) return
    if (plans.value.some((p) => p.status === 'active' || p.currentRoundId)) void loadPlans()
  }, 8000)
})

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
})

defineExpose({ refresh: loadPlans })
</script>

<style scoped>
.restock-panel { display: grid; gap: 16px; min-width: 0; }
.restock-header-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.restock-empty { text-align: center; padding: 36px 20px; display: grid; gap: 10px; justify-items: center; }
.restock-empty strong { font-size: 16px; }
.restock-plan-card { display: grid; gap: 14px; }
.restock-plan-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.restock-plan-title { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px; }
.restock-plan-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.restock-danger { color: #a13643; border-color: #e6bfc5; }
.restock-gold-strip { margin: 8px 0 0; padding: 7px 12px; border-radius: 8px; background: #eef6f0; color: #24503d; font-size: 12px; font-variant-numeric: tabular-nums; }
.restock-gold-strip.is-short { background: #fff3f0; color: #9c2b21; }
.restock-badge { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 999px; font-size: 11px; font-weight: 600; }
.restock-badge.status-active { background: #e3f7ec; color: #0a7b53; }
.restock-badge.status-paused { background: #fff3e0; color: #a85c00; }
.restock-badge.status-completed { background: #e8f0fe; color: #1d57a8; }
.restock-badge.status-running { background: #e6f4ff; color: #0958d9; }
.restock-plan-alert { margin: 0; }
.restock-items-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; }
.restock-item-card { border: 1px solid var(--market-line); border-radius: 10px; padding: 12px; background: #fafdfb; display: grid; gap: 10px; }
.restock-item-card.item-reached { border-color: #b7e2cc; background: #f4fbf7; }
.restock-item-top { display: flex; align-items: center; gap: 10px; }
.restock-item-info { flex: 1; min-width: 0; display: grid; gap: 2px; }
.restock-item-info b { font-size: 13px; overflow-wrap: anywhere; }
.restock-item-info small { font-size: 11px; color: var(--market-muted); }
.restock-item-info em { font-style: normal; color: #c77c14; font-weight: 650; }
.restock-item-top-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.restock-card-remove-btn { padding: 2px 8px; min-height: 24px; font-size: 11px; color: #a13643; border-color: #e6bfc5; }
.restock-item-tag { font-size: 11px; padding: 2px 7px; border-radius: 6px; white-space: nowrap; }
.restock-item-tag.tag-reached { background: #dff5e8; color: #0a7b53; }
.restock-item-tag.tag-pending { background: #eef4f1; color: #486358; }
.restock-item-tag.tag-waiting_price { background: #fff6e5; color: #9a6000; }
.restock-item-tag.tag-insufficient_coins { background: #ffecef; color: #b52f3d; }
.restock-progress-wrap { display: grid; gap: 4px; }
.restock-progress-wrap small { font-size: 11px; color: var(--market-muted); }
.restock-progress-bar { height: 6px; border-radius: 999px; background: #e3ece7; overflow: hidden; }
.restock-progress-fill { height: 100%; border-radius: 999px; background: var(--market-jade); transition: width .25s ease; }
.restock-rounds { border-top: 1px solid var(--market-line); padding-top: 14px; display: grid; gap: 8px; }
.restock-rounds h3 { margin: 0; font-size: 14px; }
.restock-round-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid var(--market-line); border-radius: 9px; background: #fff; flex-wrap: wrap; }
.restock-round-main { flex: 1; min-width: 0; display: grid; gap: 3px; }
.restock-round-main p { margin: 0; }
.restock-round-msg { color: #546e61; font-size: 12px; }
.restock-round-right { display: flex; align-items: center; gap: 10px; font-size: 12px; flex-wrap: wrap; }
.restock-editor { display: grid; gap: 18px; }
.restock-editor-account { display: grid; gap: 12px; }
.restock-selected-box, .restock-picker-box { border-top: 1px solid var(--market-line); padding-top: 16px; display: grid; gap: 12px; }
.restock-selected-box h3, .restock-picker-box h3 { margin: 0; font-size: 15px; }
.restock-batch-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; }
.restock-batch-tools label { display: inline-flex; align-items: center; gap: 6px; }
.restock-batch-tools input { width: 88px; padding: 5px 8px; }
.restock-list-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.restock-list-toolbar input { min-width: 200px; flex: 1; max-width: 320px; }
.restock-picker-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.restock-draft-list { display: grid; gap: 10px; }
.restock-draft-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px; border: 1px solid var(--market-line); border-radius: 10px; background: #f8fcfa; flex-wrap: wrap; }
.restock-draft-flower { display: flex; align-items: center; gap: 10px; min-width: 190px; flex: 1; }
.restock-draft-flower b { display: block; font-size: 14px; }
.restock-draft-inputs { display: flex; align-items: flex-start; gap: 10px; flex-wrap: wrap; }
.restock-draft-inputs label { display: grid; gap: 4px; width: 145px; font-size: 12px; }
.restock-draft-inputs input { padding: 7px 9px; }
.restock-remove-btn { align-self: center; color: #a13643; }
.restock-editor-submit { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding-top: 8px; }
.restock-editor-submit-info { flex: 1; min-width: 220px; display: grid; gap: 6px; }
.restock-editor-submit-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.restock-inline-warn { margin: 0; font-size: 12px; padding: 6px 10px; }
.restock-editor-submit p { margin: 0; }
.restock-picker-filters { display: grid; gap: 10px; }
.restock-filter-chips { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.restock-filter-chips select { width: auto; padding: 5px 10px; font-size: 12px; }
.restock-stock-filter { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--market-forest); margin-left: 4px; }
.restock-stock-filter input { width: 88px; padding: 4px 8px; font-size: 12px; }
.quality-filter { min-height: 30px; padding: 4px 10px; border: 1px solid var(--market-line); border-radius: 7px; background: #fff; color: var(--market-forest); font: inherit; font-size: 12px; cursor: pointer; }
.quality-filter[aria-pressed="true"] { background: var(--market-forest); color: #fff; border-color: var(--market-forest); font-weight: 600; }
.restock-picker-list { display: grid; gap: 8px; }
.restock-picker-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 12px; border: 1px solid var(--market-line); border-radius: 10px; background: #fff; }
.restock-picker-row.selected { background: var(--market-mint); border-color: #9dd4b8; }
.restock-picker-flower { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
.restock-picker-flower b { display: block; font-size: 13px; overflow-wrap: anywhere; }
.restock-picker-flower em { font-style: normal; color: #c77c14; font-weight: 650; }
@media (max-width: 640px) {
  .restock-draft-inputs label { width: 100%; }
  .restock-items-grid { grid-template-columns: 1fr; }
}
</style>
