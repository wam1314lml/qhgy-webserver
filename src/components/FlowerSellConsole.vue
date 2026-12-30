<template>
  <div class="sell-console" :aria-busy="loading || saving">
    <p v-if="error" class="market-error" role="alert">{{ error }}</p>
    <p v-if="notice" class="console-notice" role="status">{{ notice }}</p>

    <!-- 一、顶部多号总控台 -->
    <section class="console-deck" aria-label="多号卖果总控">
      <div class="deck-header">
        <div class="deck-status-group">
          <span
            class="deck-live-dot"
            :class="{
              live: !!activeProfile && activeProfile.enabled && displayTotals.sellingAccounts > 0,
              paused: !!activeProfile && !activeProfile.enabled,
            }"
            aria-hidden="true"
          />
          <strong class="deck-state-title">
            {{ !activeProfile ? '多号卖果总览' : activeProfile.enabled ? '出售中' : '已暂停' }}
          </strong>
          <span
            v-if="activeProfile"
            class="deck-scope-pill"
            :class="{ shared: activeProfile.autoBindAll }"
          >
            {{
              activeProfile.autoBindAll ? '全号共用' : `${activeProfile.boundAccountIds.length}号共用`
            }}
          </span>
          <span class="deck-online-meta">
            {{ displayTotals.onlineAccounts }}号在线<template
              v-if="displayTotals.totalAccounts > displayTotals.onlineAccounts"
            >
              / 共{{ displayTotals.totalAccounts }}号</template
            >
          </span>
        </div>

        <div class="deck-controls">
          <button
            type="button"
            class="icon-refresh-btn"
            :disabled="loading || saving"
            aria-label="刷新多号资源与库存"
            title="刷新多号资源与库存"
            @click="loadOverview(true)"
          >
            <svg viewBox="0 0 24 24" :class="{ spinning: loading }" aria-hidden="true">
              <path
                d="M20 7v5h-5M4 17v-5h5M5.5 7a8 8 0 0 1 13.8 1M4.7 16A8 8 0 0 0 18.5 17"
              />
            </svg>
          </button>
          <button
            v-if="activeProfile"
            type="button"
            role="switch"
            class="master-switch"
            :aria-checked="activeProfile.enabled"
            :aria-label="activeProfile.enabled ? '暂停全号出售' : '开启全号出售'"
            :disabled="saving || (!activeProfile.enabled && !tradingEnabled)"
            @click="toggleMaster"
          >
            <span class="switch-thumb" />
          </button>
        </div>
      </div>

      <!-- 三列核心容量汇总卡 -->
      <dl class="deck-kpis">
        <div class="kpi-cell">
          <dt>免费架</dt>
          <dd class="kpi-jade">
            {{ loading && !overview ? '—' : coinText(String(displayTotals.totalRemainingPuts))
            }}<small>次</small>
          </dd>
        </div>
        <div class="kpi-cell">
          <dt>已买</dt>
          <dd :class="{ 'kpi-muted': displayTotals.totalBoughtPutsToday === 0 }">
            {{ loading && !overview ? '—' : coinText(String(displayTotals.totalBoughtPutsToday))
            }}<small>次</small>
          </dd>
        </div>
        <div class="kpi-cell">
          <dt>{{ activeProfile && activeProfile.activeFlowerCount > 0 ? '配置可卖' : '全号库存' }}</dt>
          <dd class="kpi-forest">
            {{ loading && !overview ? '—' : coinText(String(displayTotals.totalSellableGroups))
            }}<small>组</small>
          </dd>
        </div>
      </dl>

      <!-- 待同步提醒条 -->
      <div v-if="pendingSyncAccounts.length" class="deck-pending-bar" role="status">
        <span
          >有 <b>{{ pendingSyncAccounts.length }}</b> 个账号正在报价或交割中，结束后自动同步最新配置。</span
        >
        <button type="button" class="mini-link-btn" :disabled="saving" @click="syncActiveProfile">
          立即重检
        </button>
      </div>

      <!-- 展开 / 收起明细按钮 -->
      <button
        type="button"
        class="deck-expand-toggle"
        :aria-expanded="detailsExpanded"
        @click="detailsExpanded = !detailsExpanded"
      >
        <span>{{ detailsExpanded ? '收起明细' : `展开明细（${filteredAccounts.length} 个账号）` }}</span>
        <svg viewBox="0 0 20 20" :class="{ rotated: detailsExpanded }" aria-hidden="true">
          <path d="M5.5 7.5 10 12l4.5-4.5" />
        </svg>
      </button>

      <!-- 账号明细表格 -->
      <div v-show="detailsExpanded" class="deck-table-region">
        <div v-if="channelFilters.length > 2" class="deck-channel-bar" role="group" aria-label="账号渠道筛选">
          <button
            v-for="ch in channelFilters"
            :key="String(ch.value)"
            type="button"
            class="ch-pill"
            :aria-pressed="accountChannel === ch.value"
            @click="accountChannel = ch.value"
          >
            {{ ch.label }} <span>{{ ch.count }}</span>
          </button>
        </div>

        <p v-if="!filteredAccounts.length && !loading" class="deck-empty-accounts">
          暂无符合条件的果园账号。
        </p>
        <div v-else class="deck-table-scroll">
          <table class="ledger-table">
            <thead>
              <tr>
                <th class="col-account">账号</th>
                <th class="col-num">免费</th>
                <th class="col-num">已买</th>
                <th class="col-num">可卖组</th>
                <th class="col-num">好友</th>
                <th v-if="activeProfile" class="col-act">共用</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="acc in filteredAccounts"
                :key="acc.id"
                :class="{
                  'is-offline': !acc.online,
                  'is-unbound': !!activeProfile && acc.profileId !== activeProfile.id,
                }"
              >
                <td class="col-account">
                  <div class="acc-cell">
                    <span
                      class="ch-badge"
                      :class="'tone-' + channelBadge(acc.platform).tone"
                      :title="marketPlatformName(acc.platform)"
                    >
                      {{ channelBadge(acc.platform).text }}
                    </span>
                    <div class="acc-meta">
                      <div class="acc-name-line">
                        <b class="acc-name">{{ acc.label }}</b>
                        <span class="acc-server">{{ acc.serverId }}</span>
                      </div>
                      <div class="acc-tags">
                        <span v-if="!acc.online" class="acc-tag tag-off">离线</span>
                        <span
                          v-else-if="acc.quotaExpired || acc.quotaUnderOneHour"
                          class="acc-tag tag-warn"
                        >
                          {{ acc.quotaExpired ? '已到期' : '不足1h' }}
                        </span>
                        <span v-else-if="acc.busyReason === 'trade'" class="acc-tag tag-busy"
                          >交割中</span
                        >
                        <span
                          v-if="acc.profileId === activeProfile?.id && acc.syncStatus === 'pending'"
                          class="acc-tag tag-warn"
                          :title="acc.syncMessage || ''"
                          >待同步</span
                        >
                        <span
                          v-else-if="
                            acc.profileId === activeProfile?.id && acc.syncStatus === 'blocked'
                          "
                          class="acc-tag tag-warn"
                          :title="acc.syncMessage || ''"
                          >未上架</span
                        >
                        <span
                          v-else-if="
                            acc.profileId && activeProfile && acc.profileId !== activeProfile.id
                          "
                          class="acc-tag tag-other"
                          >其他配置</span
                        >
                        <button
                          type="button"
                          class="acc-single-link"
                          title="切换到单号管理查看该账号的独立卖单"
                          @click="emit('open-single', acc.id)"
                        >
                          单号›
                        </button>
                      </div>
                    </div>
                  </div>
                </td>
                <td class="col-num num-jade">
                  {{
                    acc.online && acc.resources.remainingPuts !== null
                      ? acc.resources.remainingPuts
                      : '—'
                  }}
                </td>
                <td class="col-num num-soft">
                  {{
                    acc.online && acc.resources.boughtPutsToday !== null
                      ? acc.resources.boughtPutsToday > 0
                        ? acc.resources.boughtPutsToday
                        : '—'
                      : '—'
                  }}
                </td>
                <td class="col-num num-strong">
                  {{
                    acc.online && acc.hasInventorySnapshot
                      ? coinText(String(acc.matchedSellableGroups))
                      : '—'
                  }}
                </td>
                <td
                  class="col-num num-soft"
                  :title="
                    acc.resources.freeFriendSlots !== null
                      ? `剩余 ${acc.resources.freeFriendSlots} 空位（${acc.resources.friendCount}/${acc.resources.friendLimit}）`
                      : '好友数待同步'
                  "
                >
                  {{
                    acc.online && acc.resources.friendCount !== null
                      ? acc.resources.friendCount
                      : '—'
                  }}
                </td>
                <td v-if="activeProfile" class="col-act">
                  <button
                    type="button"
                    role="switch"
                    class="mini-switch"
                    :aria-checked="acc.profileId === activeProfile.id && acc.accountEnabled"
                    :aria-label="
                      acc.label +
                      (acc.profileId === activeProfile.id && acc.accountEnabled
                        ? '暂停共用出售'
                        : '启用共用出售')
                    "
                    :disabled="saving || acc.quotaExpired || acc.quotaUnderOneHour"
                    @click="toggleSingleAccount(acc)"
                  >
                    <span class="mini-thumb" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- 二、首次引导（尚未创建共享卖果配置时） -->
    <section v-if="!loading && overview && !profiles.length" class="onboarding-card">
      <div class="onboarding-copy">
        <h3>创建一套卖果配置，所有账号同步共用</h3>
        <p>
          只需选一次果种、定一次果贸币单价和出售策略，你的
          {{ overview.totals.totalAccounts }}
          个果园账号会自动按各自库存上架（交易期间不中断日常挂机）。以后调价、加果或一键暂停，改一次全部生效。
        </p>
      </div>
      <div class="onboarding-actions">
        <button
          type="button"
          class="button primary"
          :disabled="saving || !tradingEnabled"
          @click="quickCreateDefaultProfile"
        >
          {{ saving ? '正在创建…' : '新建全号共用配置' }}
        </button>
        <div v-if="importableAccounts.length" class="onboarding-import">
          <select v-model.number="importSourceId" aria-label="选择导入来源账号" :disabled="saving">
            <option v-for="acc in importableAccounts" :key="acc.id" :value="acc.id">
              从「{{ acc.label }}」导入（{{ acc.manualGroupCount }} 笔卖单）
            </option>
          </select>
          <button
            type="button"
            class="button"
            :disabled="saving || !tradingEnabled || !importSourceId"
            @click="importFromSelectedAccount"
          >
            一键导入全号共用
          </button>
        </div>
      </div>
    </section>

    <!-- 三、共享配置工作区（水果价格 / 最终价格 / 出售配置） -->
    <section v-else-if="activeProfile" class="workspace-shell">
      <div class="workspace-bar">
        <div class="workspace-tabs" role="tablist" aria-label="卖果配置视图">
          <button
            type="button"
            role="tab"
            class="ws-tab"
            :aria-selected="subTab === 'rules'"
            @click="subTab = 'rules'"
          >
            水果价格<em>{{ activeProfile.rules.length }}</em>
          </button>
          <button
            type="button"
            role="tab"
            class="ws-tab"
            :aria-selected="subTab === 'final'"
            @click="subTab = 'final'"
          >
            最终价格<em>{{ finalPriceRows.length }}</em>
          </button>
          <button
            type="button"
            role="tab"
            class="ws-tab"
            :aria-selected="subTab === 'settings'"
            @click="subTab = 'settings'"
          >
            出售配置
          </button>
        </div>

        <div class="workspace-tools">
          <div class="profile-switcher">
            <select
              :value="activeProfile.id"
              aria-label="切换卖果配置"
              :disabled="saving"
              @change="onProfileSelect(($event.target as HTMLSelectElement).value)"
            >
              <option v-for="p in profiles" :key="p.id" :value="p.id">
                配置：{{ p.name }}
              </option>
              <option value="__new__">+ 新建一套配置…</option>
            </select>
          </div>
          <button
            type="button"
            class="button primary add-price-btn"
            :disabled="saving || !tradingEnabled"
            @click="openAddRule"
          >
            + 添加价格
          </button>
        </div>
      </div>

      <!-- Tab 1: 水果价格（价格规则卡片流） -->
      <div v-show="subTab === 'rules'" class="ws-panel" role="tabpanel">
        <div v-if="!activeProfile.rules.length" class="empty-rules-box">
          <p>当前配置还没有水果价格规则。点击「添加价格」即可按品质或全号库存批量选果并定价。</p>
          <button
            type="button"
            class="button primary"
            :disabled="saving || !tradingEnabled"
            @click="openAddRule"
          >
            + 添加第一组水果价格
          </button>
        </div>
        <div v-else class="rule-cards">
          <article
            v-for="(rule, index) in activeProfile.rules"
            :key="rule.id"
            class="rule-card"
            :class="{ 'is-disabled': !rule.enabled }"
          >
            <div class="rule-card-top">
              <div class="rule-card-title">
                <span class="rule-index-badge">#{{ index + 1 }}</span>
                <b>{{ rule.name || `${rule.flowers.length}种水果` }}</b>
                <span v-if="rule.name" class="rule-count-pill">{{ rule.flowers.length }}种水果</span>
                <span
                  class="rule-scope-pill"
                  :class="{ scoped: !!rule.accountIds?.length }"
                  :title="ruleScopeTitle(rule)"
                >
                  {{ ruleScopeLabel(rule) }}
                </span>
                <span v-if="!rule.enabled" class="rule-paused-pill">已暂停</span>
              </div>
              <div class="rule-card-price">
                <strong>{{ rulePriceRangeText(rule) }}</strong>
                <small>果贸币 / 25个</small>
              </div>
            </div>

            <div class="rule-flower-chips">
              <span
                v-for="f in expandedRules[rule.id] ? rule.flowers : rule.flowers.slice(0, 6)"
                :key="f.flowerId"
                class="flower-chip"
                :title="flowerLabel(f.flowerId, f.flowerName)"
              >
                <span
                  class="chip-dot"
                  :class="'q-' + (fruitCatalogMetadata(f.flowerId).quality || 0)"
                />
                <span>{{ shortFlowerName(f.flowerId, f.flowerName) }}</span>
                <em v-if="f.pricePerGroup !== undefined && f.pricePerGroup !== rule.pricePerGroup"
                  >{{ f.pricePerGroup }}币</em
                >
              </span>
              <button
                v-if="rule.flowers.length > 6"
                type="button"
                class="flower-chip chip-more"
                @click="expandedRules[rule.id] = !expandedRules[rule.id]"
              >
                {{ expandedRules[rule.id] ? '收起' : `+${rule.flowers.length - 6}种` }}
              </button>
            </div>

            <div class="rule-card-foot">
              <span class="rule-stock-meta">
                全号在库 <b>{{ coinText(String(ruleStockSummary(rule).groups)) }}</b> 组
                <template v-if="ruleStockSummary(rule).flowersInStock > 0">
                  · {{ ruleStockSummary(rule).flowersInStock }} 种有货
                </template>
              </span>
              <div class="rule-card-actions">
                <button
                  type="button"
                  role="switch"
                  class="mini-switch"
                  :aria-checked="rule.enabled"
                  :aria-label="(rule.enabled ? '暂停' : '启用') + (rule.name || `规则#${index + 1}`)"
                  :disabled="saving"
                  @click="toggleRuleEnabled(rule)"
                >
                  <span class="mini-thumb" />
                </button>
                <button
                  type="button"
                  class="text-action-btn"
                  :disabled="saving"
                  @click="openEditRule(rule)"
                >
                  编辑
                </button>
                <button
                  type="button"
                  class="text-action-btn danger"
                  :disabled="saving"
                  @click="confirmDeleteRule(rule, index)"
                >
                  删除
                </button>
              </div>
            </div>
          </article>
        </div>
      </div>

      <!-- Tab 2: 最终价格（全果汇总结算价目表 + 原地快改） -->
      <div v-show="subTab === 'final'" class="ws-panel" role="tabpanel">
        <div class="final-toolbar">
          <div class="final-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              v-model="finalSearch"
              type="search"
              aria-label="搜索已配置水果名或编号"
              placeholder="搜已配置水果名或编号…"
              @input="finalPage = 1"
            />
          </div>
          <select
            v-model.number="finalQuality"
            aria-label="按品质筛选最终价格"
            @change="finalPage = 1"
          >
            <option :value="0">全部品质</option>
            <option v-for="q in FRUIT_QUALITIES" :key="q.value" :value="q.value">
              {{ q.label }}
            </option>
          </select>
          <select
            v-model="finalCultivation"
            aria-label="按培育状态筛选最终价格"
            :disabled="!profileCultivatedSet"
            :title="profileCultivatedSet ? '按培育状态筛选' : '培育数据待同步'"
            @change="finalPage = 1"
          >
            <option value="all">全部培育</option>
            <option value="cultivated">已培育</option>
            <option value="uncultivated">未培育</option>
          </select>
          <label class="final-stock-only">
            <input v-model="finalOnlyInStock" type="checkbox" @change="finalPage = 1" />
            <span>仅看有库存</span>
          </label>
        </div>

        <div v-if="inlineDirtyCount > 0" class="inline-save-bar" role="status">
          <span>已调整 <b>{{ inlineDirtyCount }}</b> 种水果的最终单价</span>
          <div class="inline-save-actions">
            <button type="button" class="button" :disabled="saving" @click="inlineEdits = {}">
              撤销
            </button>
            <button
              type="button"
              class="button primary"
              :disabled="saving || !tradingEnabled"
              @click="saveInlinePriceEdits"
            >
              {{ saving ? '正在同步全号…' : '保存并同步全号' }}
            </button>
          </div>
        </div>

        <p v-if="!filteredFinalRows.length" class="ws-empty">暂无匹配的已配置水果。</p>
        <div v-else class="final-list">
          <div
            v-for="row in pagedFinalRows"
            :key="row.rowKey"
            class="final-row"
            :class="{
              'is-paused': !row.ruleEnabled,
              'is-edited': inlineEdits[row.rowKey] !== undefined,
            }"
          >
            <div class="final-flower-info">
              <FruitImage :fruit-id="row.flowerId" :size="32" />
              <div class="final-flower-copy">
                <div class="final-flower-title">
                  <b>{{ shortFlowerName(row.flowerId, row.flowerName) }}</b>
                  <span
                    class="quality-tag"
                    :class="'q-' + (fruitCatalogMetadata(row.flowerId).quality || 0)"
                  >
                    {{ fruitQualityLabel(fruitCatalogMetadata(row.flowerId).quality) }}
                  </span>
                  <span class="rule-ref-tag">#{{ row.ruleIndex }}</span>
                  <span
                    v-if="row.ruleAccountIds?.length"
                    class="rule-scope-mini"
                    :title="accountNamesTooltip(row.ruleAccountIds)"
                  >
                    仅{{ row.ruleAccountIds.length }}角色
                  </span>
                  <span v-if="!row.ruleEnabled" class="rule-paused-pill">规则已停</span>
                </div>
                <small class="final-stock-line">
                  <template v-if="inventoryByFlower.get(row.flowerId)">
                    {{ inventoryByFlower.get(row.flowerId)!.accountCount }}号共
                    <b>{{ coinText(String(inventoryByFlower.get(row.flowerId)!.groups)) }}</b> 组
                  </template>
                  <template v-else>暂无在库（收获后自动开卖）</template>
                </small>
              </div>
            </div>

            <div class="final-price-stepper">
              <button
                type="button"
                class="step-btn"
                :aria-label="'降低' + shortFlowerName(row.flowerId, row.flowerName) + '单价'"
                :disabled="saving || effectiveInlinePrice(row) <= MIN_LISTING_UNIT_PRICE"
                @click="stepInlinePrice(row, -1)"
              >
                −
              </button>
              <input
                type="number"
                inputmode="numeric"
                :min="MIN_LISTING_UNIT_PRICE"
                max="50000000000"
                step="1"
                :aria-label="shortFlowerName(row.flowerId, row.flowerName) + '每组果贸币'"
                :value="effectiveInlinePrice(row)"
                :disabled="saving"
                @change="setInlinePrice(row, Number(($event.target as HTMLInputElement).value))"
              />
              <button
                type="button"
                class="step-btn"
                :aria-label="'提高' + shortFlowerName(row.flowerId, row.flowerName) + '单价'"
                :disabled="saving"
                @click="stepInlinePrice(row, 1)"
              >
                ＋
              </button>
              <span class="step-unit">果贸币/组</span>
            </div>
          </div>
        </div>

        <nav v-if="finalPageCount > 1" class="ws-pager" aria-label="最终价格分页">
          <button type="button" class="mini-btn" :disabled="finalPage <= 1" @click="finalPage--">
            上一页
          </button>
          <span
            >第 {{ finalPage }} / {{ finalPageCount }} 页（共
            {{ filteredFinalRows.length }} 种）</span
          >
          <button
            type="button"
            class="mini-btn"
            :disabled="finalPage >= finalPageCount"
            @click="finalPage++"
          >
            下一页
          </button>
        </nav>
      </div>

      <!-- Tab 3: 出售配置（全号共享出售策略 + 共用账号范围） -->
      <div v-show="subTab === 'settings'" class="ws-panel settings-panel" role="tabpanel">
        <div class="settings-block">
          <h4>配置名称与共用范围</h4>
          <label class="setting-row-field">
            <span>配置名称</span>
            <input
              v-model="draftName"
              type="text"
              maxlength="60"
              placeholder="如：默认全号卖果"
              :disabled="saving"
            />
          </label>
          <label class="setting-toggle-row">
            <span>
              <b>全部账号自动共用（推荐）</b>
              <small
                >开启后，当前全部账号以及以后新添加的账号都会自动套用此卖果配置，无需逐号重复设置。</small
              >
            </span>
            <input v-model="draftAutoBindAll" type="checkbox" :disabled="saving" />
          </label>

          <div v-if="!draftAutoBindAll" class="bind-accounts-picker">
            <div class="bind-picker-head">
              <span
                >选择共用此配置的账号（已选 <b>{{ draftBoundIds.length }}</b> /
                {{ allAccounts.length }}）</span
              >
              <div class="bind-quick-btns">
                <button
                  type="button"
                  class="mini-btn"
                  :disabled="saving"
                  @click="selectBindPreset('all')"
                >
                  全选
                </button>
                <button
                  type="button"
                  class="mini-btn"
                  :disabled="saving"
                  @click="selectBindPreset('online')"
                >
                  仅在线
                </button>
                <button
                  v-for="ch in channelFilters.filter((c) => c.value !== 'all')"
                  :key="String(ch.value)"
                  type="button"
                  class="mini-btn"
                  :disabled="saving"
                  @click="selectBindPreset(ch.value)"
                >
                  {{ ch.label }}
                </button>
                <button
                  type="button"
                  class="mini-btn"
                  :disabled="saving"
                  @click="draftBoundIds = []"
                >
                  清空
                </button>
              </div>
            </div>
            <div class="bind-account-chips">
              <button
                v-for="acc in allAccounts"
                :key="acc.id"
                type="button"
                class="bind-chip"
                :aria-pressed="draftBoundIds.includes(acc.id)"
                :disabled="saving"
                @click="toggleDraftBound(acc.id)"
              >
                <span class="ch-badge tiny" :class="'tone-' + channelBadge(acc.platform).tone">{{
                  channelBadge(acc.platform).text
                }}</span>
                <span>{{ acc.label }}</span>
                <small>{{ acc.serverId }}</small>
                <em
                  v-if="acc.profileId && activeProfile && acc.profileId !== activeProfile.id"
                  class="bind-other-tag"
                >
                  原:{{ profileNameById.get(acc.profileId) || '其他' }}
                </em>
              </button>
            </div>
          </div>
        </div>

        <div class="settings-block">
          <h4>共享出售策略（自动同步到所有共用账号）</h4>
          <label class="setting-toggle-row">
            <span>
              <b>使用密码上架</b>
              <small
                >推荐开启。每次密码上架消耗卖家勾玉（按游戏当前配置，目前每架 1 勾玉），可防止被其他玩家截单。</small
              >
            </span>
            <input v-model="draftSettings.usePassword" type="checkbox" :disabled="saving" />
          </label>
          <p v-if="!draftSettings.usePassword" class="risk-banner">
            关闭密码上架后，其他玩家可能直接用金币截走货架水果导致无法收到果贸币，请谨慎关闭。
          </p>
          <label v-if="draftSettings.usePassword" class="setting-number-row">
            <span>
              <b>密码价格下限（果贸币/组）</b>
              <small>达到此单价才使用密码上架；填 0 表示全部订单都使用密码。</small>
            </span>
            <input
              v-model.number="draftSettings.passwordMinPrice"
              type="number"
              min="0"
              max="50000000000"
              step="1"
              :disabled="saving"
            />
          </label>
          <p
            v-if="draftSettings.usePassword && draftSettings.passwordMinPrice > 0"
            class="risk-banner"
          >
            低于 {{ coinText(String(draftSettings.passwordMinPrice)) }} 果贸币/组的订单将不使用密码上架，存在被截单风险。
          </p>

          <label class="setting-toggle-row">
            <span>
              <b>自动购买上架次数</b>
              <small
                >当日免费上架次数用完后自动消耗勾玉补充上架次数，按游戏阶梯价计费，每日 0 点重置。</small
              >
            </span>
            <input v-model="draftSettings.buyPutEnabled" type="checkbox" :disabled="saving" />
          </label>
          <label v-if="draftSettings.buyPutEnabled" class="setting-number-row">
            <span>
              <b>每日最多购买次数</b>
              <small>填 0 表示不购买额外次数。</small>
            </span>
            <input
              v-model.number="draftSettings.buyPutDailyLimit"
              type="number"
              min="0"
              max="10000"
              step="1"
              :disabled="saving"
            />
          </label>

          <label v-if="settingsHasRisk" class="risk-ack-row">
            <input v-model="draftRiskAck" type="checkbox" :disabled="saving" />
            <span>我已了解不使用密码的订单可能被其他玩家截单，并愿意承担相关损失。</span>
          </label>
        </div>

        <div class="settings-footer-actions">
          <button
            type="button"
            class="button primary"
            :disabled="saving || !canSaveSettings"
            @click="saveSettingsPanel"
          >
            {{ saving ? '正在保存并同步全号…' : '保存出售配置并同步全号' }}
          </button>
          <button
            type="button"
            class="button"
            :disabled="saving || !settingsDirty"
            @click="resetSettingsDraft"
          >
            撤销修改
          </button>
          <button type="button" class="button" :disabled="saving" @click="syncActiveProfile">
            立即全号重新同步
          </button>
          <button
            type="button"
            class="button danger-outline"
            :disabled="saving"
            @click="confirmDeleteProfile"
          >
            删除此配置
          </button>
        </div>
      </div>
    </section>

    <!-- 新建配置弹窗 -->
    <a-modal
      :open="createModalOpen"
      title="新建共享卖果配置"
      :footer="null"
      :width="460"
      centered
      :closable="!saving"
      :mask-closable="false"
      class="flower-market-surface"
      @cancel="createModalOpen = false"
    >
      <div class="create-profile-form">
        <label class="rule-field">
          <span>配置名称</span>
          <input
            v-model="newProfileName"
            type="text"
            maxlength="60"
            placeholder="如：微信互通卖果 / 支付宝高价方案"
            :disabled="saving"
          />
        </label>
        <label class="setting-toggle-row">
          <span>
            <b>全部账号自动共用</b>
            <small>勾选后所有账号统一切换到此配置；不勾选可在下方直接挑选共用角色。</small>
          </span>
          <input v-model="newProfileAutoBind" type="checkbox" :disabled="saving" />
        </label>
        <div v-if="!newProfileAutoBind && allAccounts.length" class="bind-accounts-picker">
          <div class="bind-picker-head">
            <span
              >选择共用此配置的角色（已选 <b>{{ newProfileBoundIds.length }}</b> /
              {{ allAccounts.length }}）</span
            >
            <div class="bind-quick-btns">
              <button
                type="button"
                class="mini-btn"
                :disabled="saving"
                @click="selectNewBindPreset('all')"
              >
                全选
              </button>
              <button
                type="button"
                class="mini-btn"
                :disabled="saving"
                @click="selectNewBindPreset('online')"
              >
                仅在线
              </button>
              <button
                v-for="ch in channelFilters.filter((c) => c.value !== 'all')"
                :key="'new-' + String(ch.value)"
                type="button"
                class="mini-btn"
                :disabled="saving"
                @click="selectNewBindPreset(ch.value)"
              >
                {{ ch.label }}
              </button>
              <button
                type="button"
                class="mini-btn"
                :disabled="saving"
                @click="newProfileBoundIds = []"
              >
                清空
              </button>
            </div>
          </div>
          <div class="bind-account-chips">
            <button
              v-for="acc in allAccounts"
              :key="'new-acc-' + acc.id"
              type="button"
              class="bind-chip"
              :aria-pressed="newProfileBoundIds.includes(acc.id)"
              :disabled="saving"
              @click="toggleNewBound(acc.id)"
            >
              <span class="ch-badge tiny" :class="'tone-' + channelBadge(acc.platform).tone">{{
                channelBadge(acc.platform).text
              }}</span>
              <span>{{ acc.label }}</span>
              <small>{{ acc.serverId }}</small>
              <em v-if="acc.profileId" class="bind-other-tag"
                >原:{{ profileNameById.get(acc.profileId) || '已绑' }}</em
              >
            </button>
          </div>
        </div>
        <div class="create-modal-actions">
          <button type="button" class="button" :disabled="saving" @click="createModalOpen = false">
            取消
          </button>
          <button
            type="button"
            class="button primary"
            :disabled="saving || !newProfileName.trim()"
            @click="submitCreateProfile"
          >
            {{ saving ? '正在创建…' : '创建并开始添加价格' }}
          </button>
        </div>
      </div>
    </a-modal>

    <!-- 添加 / 编辑水果价格规则弹窗 -->
    <FlowerSellRuleModal
      :open="ruleModalOpen"
      :editing-rule="editingRule"
      :other-rules="otherRulesForModal"
      :accounts="ruleModalAccounts"
      :overview-cultivated-ids="overview?.cultivatedFlowerIds ?? null"
      :aggregated-inventory="overview?.aggregatedInventory ?? []"
      :name="name"
      :saving="saving"
      @close="ruleModalOpen = false"
      @save="handleSaveRule"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Modal } from 'ant-design-vue'
import FruitImage from './FruitImage.vue'
import FlowerSellRuleModal from './FlowerSellRuleModal.vue'
import { FRUIT_QUALITIES, fruitCatalogMetadata, fruitQualityLabel } from '../utils/fruitCatalog'
import {
  coinText,
  MARKET_CHANNELS,
  marketChannel,
  marketData,
  marketError,
  marketPlatformName,
  MIN_LISTING_UNIT_PRICE,
} from '../utils/flowerMarket'
import type { MarketClient } from '../utils/flowerQuote'
import {
  channelBadge,
  resolveCultivatedSet,
  resolveProfileFinalPrices,
  rulePriceRangeText,
  ruleScopesOverlap,
  syncSummaryText,
  type AggregatedInventoryFlower,
  type CultivationFilter,
  type FinalFlowerPriceRow,
  type SellProfile,
  type SellProfileAccountSummary,
  type SellProfileOverview,
  type SellProfileRule,
  type SellProfileSettings,
  type SellProfileSyncResult,
} from '../utils/flowerSellProfile'

const props = defineProps<{
  api: MarketClient
  active: () => boolean
  visible: boolean
  tradingEnabled: boolean
  name: (id: number, platform?: number, fallbackName?: string) => string
}>()

const emit = defineEmits<{
  changed: []
  'open-single': [accountId: number]
}>()

const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const overview = ref<SellProfileOverview | null>(null)
const selectedProfileId = ref('')
const detailsExpanded = ref(true)
const accountChannel = ref<number | 'all'>('all')
const subTab = ref<'rules' | 'final' | 'settings'>('rules')
const expandedRules = ref<Record<string, boolean>>({})

// 最终价格页状态
const finalSearch = ref('')
const finalQuality = ref(0)
const finalCultivation = ref<CultivationFilter>('all')
const finalOnlyInStock = ref(false)
const finalPage = ref(1)
const FINAL_PAGE_SIZE = 30
const inlineEdits = ref<Record<string, number>>({})

// 价格规则弹窗
const ruleModalOpen = ref(false)
const editingRule = ref<SellProfileRule | null>(null)

// 新建配置 / 导入
const createModalOpen = ref(false)
const newProfileName = ref('')
const newProfileAutoBind = ref(false)
const newProfileBoundIds = ref<number[]>([])
const importSourceId = ref(0)

// 出售配置表单草稿
const draftName = ref('')
const draftAutoBindAll = ref(true)
const draftBoundIds = ref<number[]>([])
const draftSettings = ref<SellProfileSettings>({
  usePassword: true,
  passwordMinPrice: 0,
  buyPutEnabled: false,
  buyPutDailyLimit: 0,
})
const draftRiskAck = ref(false)

const profiles = computed(() => overview.value?.profiles ?? [])
const allAccounts = computed(() => overview.value?.accounts ?? [])
const profileNameById = computed(() => new Map(profiles.value.map((p) => [p.id, p.name])))
const accountById = computed(() => new Map(allAccounts.value.map((a) => [a.id, a])))

const activeProfile = computed<SellProfile | null>(() => {
  if (!profiles.value.length) return null
  return profiles.value.find((p) => p.id === selectedProfileId.value) ?? profiles.value[0]
})

const ruleModalAccounts = computed(() => {
  const p = activeProfile.value
  if (!p || p.autoBindAll || !p.boundAccountIds.length) return allAccounts.value
  const boundSet = new Set(p.boundAccountIds)
  const subset = allAccounts.value.filter((a) => boundSet.has(a.id))
  return subset.length ? subset : allAccounts.value
})

const preferredPlatform = computed<number | undefined>(() => {
  const list = ruleModalAccounts.value
  return list.length > 0 && list.every((a) => a.platform === 1) ? 1 : undefined
})

const importableAccounts = computed(() => allAccounts.value.filter((a) => a.manualGroupCount > 0))
watch(
  importableAccounts,
  (list) => {
    if (list.length && !list.some((a) => a.id === importSourceId.value)) {
      importSourceId.value = list[0].id
    }
  },
  { immediate: true },
)

const channelFilters = computed(() => {
  const accs = allAccounts.value
  const list: { value: number | 'all'; label: string; count: number }[] = [
    { value: 'all', label: '全部', count: accs.length },
  ]
  for (const ch of MARKET_CHANNELS) {
    const count = accs.filter((a) => marketChannel(a.platform) === ch.value).length
    if (count > 0) {
      list.push({
        value: ch.value,
        label: ch.label,
        count,
      })
    }
  }
  return list
})

const filteredAccounts = computed(() => {
  const list = allAccounts.value.filter(
    (a) => accountChannel.value === 'all' || marketChannel(a.platform) === accountChannel.value,
  )
  // 排序：绑定且在线优先 -> 在线 -> 离线
  return [...list].sort((a, b) => {
    const aBound = activeProfile.value && a.profileId === activeProfile.value.id ? 1 : 0
    const bBound = activeProfile.value && b.profileId === activeProfile.value.id ? 1 : 0
    return Number(b.online) - Number(a.online) || bBound - aBound || a.id - b.id
  })
})

// 顶部汇总数据按当前激活配置绑定的账号计算（无配置时统计全部账号）
const displayTotals = computed(() => {
  const scopeAccounts = activeProfile.value
    ? allAccounts.value.filter((a) => a.profileId === activeProfile.value!.id && a.accountEnabled)
    : allAccounts.value
  const list = scopeAccounts.length ? scopeAccounts : allAccounts.value
  let onlineAccounts = 0
  let sellingAccounts = 0
  let totalRemainingPuts = 0
  let totalBoughtPutsToday = 0
  let totalSellableGroups = 0
  for (const a of list) {
    if (a.online) {
      onlineAccounts++
      if (
        !a.quotaExpired &&
        !a.quotaUnderOneHour &&
        activeProfile.value?.enabled &&
        a.profileId === activeProfile.value.id &&
        a.accountEnabled
      ) {
        sellingAccounts++
      }
      if (typeof a.resources.remainingPuts === 'number') {
        totalRemainingPuts += a.resources.remainingPuts
      }
      if (typeof a.resources.boughtPutsToday === 'number') {
        totalBoughtPutsToday += a.resources.boughtPutsToday
      }
      totalSellableGroups +=
        activeProfile.value && activeProfile.value.activeFlowerCount > 0
          ? a.matchedSellableGroups
          : a.totalInventoryGroups
    }
  }
  return {
    totalAccounts: list.length,
    onlineAccounts,
    sellingAccounts,
    totalRemainingPuts,
    totalBoughtPutsToday,
    totalSellableGroups,
  }
})

const pendingSyncAccounts = computed(() =>
  allAccounts.value.filter(
    (a) => activeProfile.value && a.profileId === activeProfile.value.id && a.syncStatus === 'pending',
  ),
)

const inventoryByFlower = computed(() => {
  const m = new Map<number, AggregatedInventoryFlower>()
  for (const row of overview.value?.aggregatedInventory ?? []) m.set(row.flowerId, row)
  return m
})

const otherRulesForModal = computed(() => {
  if (!activeProfile.value) return []
  return editingRule.value
    ? activeProfile.value.rules.filter((r) => r.id !== editingRule.value!.id)
    : activeProfile.value.rules
})

const profileCultivatedSet = computed(() =>
  resolveCultivatedSet(ruleModalAccounts.value, overview.value?.cultivatedFlowerIds ?? null),
)

const finalPriceRows = computed(() => resolveProfileFinalPrices(activeProfile.value))
const filteredFinalRows = computed(() => {
  const q = finalSearch.value.trim().toLocaleLowerCase()
  const cultivated = profileCultivatedSet.value
  return finalPriceRows.value.filter((row) => {
    const meta = fruitCatalogMetadata(row.flowerId)
    if (finalQuality.value && meta.quality !== finalQuality.value) return false
    if (finalCultivation.value === 'cultivated' && (!cultivated || !cultivated.has(row.flowerId))) {
      return false
    }
    if (finalCultivation.value === 'uncultivated' && (!cultivated || cultivated.has(row.flowerId))) {
      return false
    }
    if (finalOnlyInStock.value && !inventoryByFlower.value.get(row.flowerId)?.groups) return false
    if (
      q &&
      !`${flowerLabel(row.flowerId, row.flowerName)} ${meta.name} ${meta.zfbName || ''} ${row.flowerId}`
        .toLocaleLowerCase()
        .includes(q)
    ) {
      return false
    }
    return true
  })
})
const finalPageCount = computed(() =>
  Math.max(1, Math.ceil(filteredFinalRows.value.length / FINAL_PAGE_SIZE)),
)
const pagedFinalRows = computed(() => {
  const p = Math.min(finalPage.value, finalPageCount.value)
  const start = (p - 1) * FINAL_PAGE_SIZE
  return filteredFinalRows.value.slice(start, start + FINAL_PAGE_SIZE)
})
const inlineDirtyCount = computed(() => Object.keys(inlineEdits.value).length)

function syncSettingsDraftFromProfile(p: SellProfile | null) {
  if (!p) return
  draftName.value = p.name
  draftAutoBindAll.value = p.autoBindAll
  draftBoundIds.value = [...p.boundAccountIds]
  draftSettings.value = { ...p.settings }
  draftRiskAck.value = !p.enabled || (p.settings.usePassword && p.settings.passwordMinPrice === 0)
}

watch(
  activeProfile,
  (p) => {
    syncSettingsDraftFromProfile(p)
    inlineEdits.value = {}
  },
  { immediate: true },
)

watch(
  () => [draftSettings.value.usePassword, draftSettings.value.passwordMinPrice],
  () => {
    if (settingsHasRisk.value) draftRiskAck.value = false
  },
)

const settingsHasRisk = computed(
  () =>
    !!activeProfile.value?.enabled &&
    (!draftSettings.value.usePassword || draftSettings.value.passwordMinPrice > 0),
)

const settingsDirty = computed(() => {
  const p = activeProfile.value
  if (!p) return false
  if (draftName.value.trim() !== p.name) return true
  if (draftAutoBindAll.value !== p.autoBindAll) return true
  if (!draftAutoBindAll.value) {
    const a = [...draftBoundIds.value].sort((x, y) => x - y)
    const b = [...p.boundAccountIds].sort((x, y) => x - y)
    if (a.length !== b.length || a.some((v, i) => v !== b[i])) return true
  }
  return JSON.stringify(draftSettings.value) !== JSON.stringify(p.settings)
})

const settingsValid = computed(() => {
  if (!draftName.value.trim()) return false
  const s = draftSettings.value
  return (
    Number.isSafeInteger(s.passwordMinPrice) &&
    s.passwordMinPrice >= 0 &&
    s.passwordMinPrice <= 50_000_000_000 &&
    Number.isSafeInteger(s.buyPutDailyLimit) &&
    s.buyPutDailyLimit >= 0 &&
    s.buyPutDailyLimit <= 10000
  )
})

const canSaveSettings = computed(
  () =>
    settingsValid.value &&
    (!settingsHasRisk.value || draftRiskAck.value) &&
    (settingsDirty.value || !activeProfile.value?.boundAccountIds.length),
)

function flowerLabel(id: number, fallback?: string) {
  const base = props.name(id, preferredPlatform.value, fallback)
  return base && !/^(水果|花卉)\s*#\d+$/.test(base) ? base : fallback || `水果 #${id}`
}
function shortFlowerName(id: number, fallback?: string) {
  return flowerLabel(id, fallback).replace(/\s*#\d+$/, '')
}
function ruleStockSummary(rule: SellProfileRule) {
  let groups = 0
  let flowersInStock = 0
  for (const f of rule.flowers) {
    const inv = inventoryByFlower.value.get(f.flowerId)
    if (inv && inv.groups > 0) {
      groups += inv.groups
      flowersInStock++
    }
  }
  return { groups, flowersInStock }
}

function effectiveInlinePrice(row: FinalFlowerPriceRow) {
  return inlineEdits.value[row.rowKey] ?? row.pricePerGroup
}
function setInlinePrice(row: FinalFlowerPriceRow, val: number) {
  if (!Number.isSafeInteger(val) || val < MIN_LISTING_UNIT_PRICE || val > 50_000_000_000) return
  const next = { ...inlineEdits.value }
  if (val === row.pricePerGroup) delete next[row.rowKey]
  else next[row.rowKey] = val
  inlineEdits.value = next
}
function stepInlinePrice(row: FinalFlowerPriceRow, delta: number) {
  const nextVal = Math.max(MIN_LISTING_UNIT_PRICE, effectiveInlinePrice(row) + delta)
  setInlinePrice(row, nextVal)
}

function accountNamesTooltip(ids?: number[]) {
  if (!ids?.length) return ''
  return ids
    .map((id) => {
      const acc = accountById.value.get(id)
      return acc ? `${acc.label}(${acc.serverId})` : `角色#${id}`
    })
    .join('、')
}

function ruleScopeLabel(rule: SellProfileRule) {
  if (rule.accountIds?.length) {
    const names = rule.accountIds
      .slice(0, 2)
      .map((id) => accountById.value.get(id)?.label || `#${id}`)
    return rule.accountIds.length > 2
      ? `仅${rule.accountIds.length}角色：${names.join('、')}等`
      : `仅：${names.join('、')}`
  }
  const p = activeProfile.value
  return p?.autoBindAll ? '全号共用' : `${p?.boundAccountIds.length ?? 0}号共用`
}

function ruleScopeTitle(rule: SellProfileRule) {
  if (rule.accountIds?.length) return `仅对以下角色生效：${accountNamesTooltip(rule.accountIds)}`
  return '对当前配置内所有共用角色生效'
}

async function loadOverview(includeInventory = false) {
  if (!props.active() || loading.value) return
  loading.value = true
  error.value = ''
  try {
    const data = marketData<SellProfileOverview>(
      await props.api.get('/api/flower-market/sell-profiles/overview', {
        params: includeInventory ? { includeInventory: '1' } : undefined,
        handleErrorLocally: true,
      }),
    )
    if (!props.active()) return
    overview.value = data
    if (!selectedProfileId.value || !data.profiles.some((p) => p.id === selectedProfileId.value)) {
      selectedProfileId.value = data.profiles[0]?.id ?? ''
    }
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) loading.value = false
  }
}

async function quickCreateDefaultProfile() {
  if (saving.value || !props.tradingEnabled) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    const res = marketData<{ profile: SellProfile; sync: SellProfileSyncResult }>(
      await props.api.post(
        '/api/flower-market/sell-profiles',
        {
          name: '默认全号卖果',
          enabled: true,
          autoBindAll: true,
          rules: [],
          settings: {
            usePassword: true,
            passwordMinPrice: 0,
            buyPutEnabled: false,
            buyPutDailyLimit: 0,
          },
        },
        { handleErrorLocally: true },
      ),
    )
    if (!props.active()) return
    selectedProfileId.value = res.profile.id
    notice.value = '已创建「默认全号卖果」配置，现在可以直接添加水果价格！'
    await loadOverview(true)
    openAddRule()
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) saving.value = false
  }
}

async function importFromSelectedAccount() {
  if (saving.value || !importSourceId.value || !props.tradingEnabled) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    const res = marketData<{ profile: SellProfile; sync: SellProfileSyncResult }>(
      await props.api.post(
        '/api/flower-market/sell-profiles/import-from-account',
        {
          sourceAccountId: importSourceId.value,
          autoBindAll: true,
        },
        { handleErrorLocally: true },
      ),
    )
    if (!props.active()) return
    selectedProfileId.value = res.profile.id
    notice.value = syncSummaryText(res.sync, `已导入并创建「${res.profile.name}」`)
    await loadOverview(true)
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) saving.value = false
  }
}

function onProfileSelect(val: string) {
  if (val === '__new__') {
    newProfileName.value = `卖果配置 #${profiles.value.length + 1}`
    newProfileAutoBind.value = false
    newProfileBoundIds.value = []
    createModalOpen.value = true
    return
  }
  selectedProfileId.value = val
}

function toggleNewBound(accountId: number) {
  if (newProfileBoundIds.value.includes(accountId)) {
    newProfileBoundIds.value = newProfileBoundIds.value.filter((id) => id !== accountId)
  } else {
    newProfileBoundIds.value = [...newProfileBoundIds.value, accountId]
  }
}

function selectNewBindPreset(preset: 'all' | 'online' | number) {
  if (preset === 'all') newProfileBoundIds.value = allAccounts.value.map((a) => a.id)
  else if (preset === 'online') {
    newProfileBoundIds.value = allAccounts.value.filter((a) => a.online).map((a) => a.id)
  } else {
    newProfileBoundIds.value = allAccounts.value
      .filter((a) => marketChannel(a.platform) === preset)
      .map((a) => a.id)
  }
}

async function submitCreateProfile() {
  const title = newProfileName.value.trim()
  if (!title || saving.value) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    const res = marketData<{ profile: SellProfile; sync: SellProfileSyncResult }>(
      await props.api.post(
        '/api/flower-market/sell-profiles',
        {
          name: title,
          enabled: true,
          autoBindAll: newProfileAutoBind.value,
          bindAccountIds: newProfileAutoBind.value ? undefined : newProfileBoundIds.value,
          rules: [],
          settings: {
            usePassword: true,
            passwordMinPrice: 0,
            buyPutEnabled: false,
            buyPutDailyLimit: 0,
          },
        },
        { handleErrorLocally: true },
      ),
    )
    if (!props.active()) return
    createModalOpen.value = false
    selectedProfileId.value = res.profile.id
    subTab.value = 'rules'
    notice.value = syncSummaryText(res.sync, `已新建「${res.profile.name}」`)
    await loadOverview(true)
    openAddRule()
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) saving.value = false
  }
}

async function executeToggleMaster(nextEnabled: boolean, ackRisk = false) {
  if (!activeProfile.value || saving.value) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    const res = marketData<{ profile: SellProfile; sync: SellProfileSyncResult }>(
      await props.api.post(
        `/api/flower-market/sell-profiles/${activeProfile.value.id}/toggle`,
        {
          enabled: nextEnabled,
          version: activeProfile.value.version,
          ackUnprotectedRisk: ackRisk,
        },
        { handleErrorLocally: true },
      ),
    )
    if (!props.active()) return
    notice.value = syncSummaryText(res.sync, nextEnabled ? '已开启全号出售' : '已暂停全号出售')
    await loadOverview(false)
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) saving.value = false
  }
}

function toggleMaster() {
  const p = activeProfile.value
  if (!p || saving.value) return
  const nextEnabled = !p.enabled
  if (nextEnabled && (!p.settings.usePassword || p.settings.passwordMinPrice > 0)) {
    Modal.confirm({
      title: '确认开启无密码 / 低阈值出售',
      content:
        '当前配置允许部分或全部订单不使用密码上架，存在被其他玩家截单的风险。确定要开启全号出售吗？',
      okText: '确认开启',
      cancelText: '取消',
      onOk: () => executeToggleMaster(true, true),
    })
    return
  }
  void executeToggleMaster(nextEnabled, false)
}

async function toggleSingleAccount(acc: SellProfileAccountSummary) {
  const p = activeProfile.value
  if (!p || saving.value) return
  const isBoundHere = acc.profileId === p.id
  const nextEnabled = isBoundHere ? !acc.accountEnabled : true
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    const res = marketData<{ status: string; message?: string }>(
      await props.api.post(
        `/api/flower-market/sell-profiles/${p.id}/accounts/${acc.id}/toggle`,
        {
          enabled: nextEnabled,
          bind: !isBoundHere,
        },
        { handleErrorLocally: true },
      ),
    )
    if (!props.active()) return
    notice.value =
      res.status === 'synced'
        ? `「${acc.label}」已${nextEnabled ? '开启共用出售' : '暂停出售'}。`
        : `「${acc.label}」${res.message || '已更新，交割结束后自动同步'}。`
    await loadOverview(false)
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) saving.value = false
  }
}

function openAddRule() {
  editingRule.value = null
  ruleModalOpen.value = true
  if (!overview.value?.aggregatedInventory.length || overview.value.cultivatedFlowerIds == null) {
    void loadOverview(true)
  }
}

function openEditRule(rule: SellProfileRule) {
  editingRule.value = rule
  ruleModalOpen.value = true
  if (!overview.value?.aggregatedInventory.length || overview.value.cultivatedFlowerIds == null) {
    void loadOverview(true)
  }
}

async function saveProfileRules(nextRules: SellProfileRule[], actionLabel: string) {
  const p = activeProfile.value
  if (!p || saving.value) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    const needsRiskAck = p.enabled && (!p.settings.usePassword || p.settings.passwordMinPrice > 0)
    const res = marketData<{ profile: SellProfile; sync: SellProfileSyncResult }>(
      await props.api.put(
        `/api/flower-market/sell-profiles/${p.id}`,
        {
          name: p.name,
          enabled: p.enabled,
          autoBindAll: p.autoBindAll,
          bindAccountIds: p.boundAccountIds,
          rules: nextRules,
          settings: p.settings,
          version: p.version,
          ackUnprotectedRisk: needsRiskAck,
        },
        { handleErrorLocally: true },
      ),
    )
    if (!props.active()) return
    ruleModalOpen.value = false
    inlineEdits.value = {}
    notice.value = syncSummaryText(res.sync, actionLabel)
    await loadOverview(false)
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) saving.value = false
  }
}

async function handleSaveRule(payload: { rule: SellProfileRule; reassignIds: number[] }) {
  const p = activeProfile.value
  if (!p) return
  const moveSet = new Set(payload.reassignIds)
  const cleanedRules: SellProfileRule[] = []
  for (const r of p.rules) {
    if (editingRule.value && r.id === editingRule.value.id) {
      cleanedRules.push(payload.rule)
      continue
    }
    const shouldStrip = moveSet.size > 0 && ruleScopesOverlap(r.accountIds, payload.rule.accountIds)
    const remaining = shouldStrip
      ? r.flowers.filter((f) => !moveSet.has(f.flowerId))
      : r.flowers
    if (remaining.length) cleanedRules.push({ ...r, flowers: remaining })
  }
  if (!editingRule.value) cleanedRules.push(payload.rule)
  await saveProfileRules(cleanedRules, editingRule.value ? '价格规则已更新' : '已添加价格规则')
}

async function toggleRuleEnabled(rule: SellProfileRule) {
  const p = activeProfile.value
  if (!p) return
  const nextRules = p.rules.map((r) => (r.id === rule.id ? { ...r, enabled: !r.enabled } : r))
  await saveProfileRules(nextRules, rule.enabled ? '已暂停该价格规则' : '已启用该价格规则')
}

function confirmDeleteRule(rule: SellProfileRule, index: number) {
  Modal.confirm({
    title: '删除水果价格规则',
    content: `确定删除「${rule.name || `规则 #${index + 1}`}」（含 ${rule.flowers.length} 种水果）吗？保存后将从所有共用账号下架这些水果的托管报价。`,
    okText: '确认删除',
    cancelText: '取消',
    onOk: async () => {
      const p = activeProfile.value
      if (!p) return
      const nextRules = p.rules.filter((r) => r.id !== rule.id)
      await saveProfileRules(nextRules, '已删除价格规则')
    },
  })
}

async function saveInlinePriceEdits() {
  const p = activeProfile.value
  if (!p || !inlineDirtyCount.value) return
  const edits = inlineEdits.value
  const nextRules = p.rules.map((rule) => ({
    ...rule,
    flowers: rule.flowers.map((f) => {
      const edited = edits[`${rule.id}:${f.flowerId}`]
      if (edited === undefined) return f
      if (edited === rule.pricePerGroup) {
        const rest = { ...f }
        delete rest.pricePerGroup
        return rest
      }
      return { ...f, pricePerGroup: edited }
    }),
  }))
  await saveProfileRules(nextRules, `已更新 ${inlineDirtyCount.value} 项果价`)
}

function toggleDraftBound(accountId: number) {
  if (draftBoundIds.value.includes(accountId)) {
    draftBoundIds.value = draftBoundIds.value.filter((id) => id !== accountId)
  } else {
    draftBoundIds.value = [...draftBoundIds.value, accountId]
  }
}

function selectBindPreset(preset: 'all' | 'online' | number) {
  if (preset === 'all') draftBoundIds.value = allAccounts.value.map((a) => a.id)
  else if (preset === 'online') {
    draftBoundIds.value = allAccounts.value.filter((a) => a.online).map((a) => a.id)
  } else {
    draftBoundIds.value = allAccounts.value
      .filter((a) => marketChannel(a.platform) === preset)
      .map((a) => a.id)
  }
}

function resetSettingsDraft() {
  syncSettingsDraftFromProfile(activeProfile.value)
}

async function saveSettingsPanel() {
  const p = activeProfile.value
  if (!p || !canSaveSettings.value || saving.value) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    const res = marketData<{ profile: SellProfile; sync: SellProfileSyncResult }>(
      await props.api.put(
        `/api/flower-market/sell-profiles/${p.id}`,
        {
          name: draftName.value.trim(),
          enabled: p.enabled,
          autoBindAll: draftAutoBindAll.value,
          bindAccountIds: draftAutoBindAll.value ? undefined : draftBoundIds.value,
          rules: p.rules,
          settings: draftSettings.value,
          version: p.version,
          ackUnprotectedRisk: settingsHasRisk.value && draftRiskAck.value,
        },
        { handleErrorLocally: true },
      ),
    )
    if (!props.active()) return
    notice.value = syncSummaryText(res.sync, '出售配置已保存')
    await loadOverview(false)
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) saving.value = false
  }
}

async function syncActiveProfile() {
  const p = activeProfile.value
  if (!p || saving.value) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    const sync = marketData<SellProfileSyncResult>(
      await props.api.post(
        `/api/flower-market/sell-profiles/${p.id}/sync`,
        {},
        { handleErrorLocally: true },
      ),
    )
    if (!props.active()) return
    notice.value = syncSummaryText(sync, '已完成全号同步检查')
    await loadOverview(false)
    emit('changed')
  } catch (e) {
    if (props.active()) error.value = marketError(e)
  } finally {
    if (props.active()) saving.value = false
  }
}

function confirmDeleteProfile() {
  const p = activeProfile.value
  if (!p) return
  Modal.confirm({
    title: '删除共享卖果配置',
    content: `确定删除「${p.name}」吗？删除后将解除所有已绑账号的共用关系并下架该配置管理的托管卖单（不影响手动指定组数卖单与交割中订单）。`,
    okText: '确认删除',
    cancelText: '取消',
    onOk: async () => {
      if (saving.value) return
      saving.value = true
      error.value = ''
      notice.value = ''
      try {
        await props.api.delete(`/api/flower-market/sell-profiles/${p.id}`, {
          handleErrorLocally: true,
        })
        if (!props.active()) return
        selectedProfileId.value = ''
        notice.value = `已删除「${p.name}」并下架其托管卖单。`
        await loadOverview(false)
        emit('changed')
      } catch (e) {
        if (props.active()) error.value = marketError(e)
      } finally {
        if (props.active()) saving.value = false
      }
    },
  })
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) void loadOverview(false)
  },
)

onMounted(() => {
  if (props.visible) void loadOverview(false)
})

defineExpose({ refresh: () => loadOverview(true) })
</script>

<style scoped>
.sell-console { display: grid; gap: 16px; min-width: 0; color: var(--market-forest, #173e33); }
.console-notice { margin: 0; padding: 9px 13px; border-radius: 9px; background: #e6f6ec; border: 1px solid #bde0cb; color: #165c42; font-size: 12px; line-height: 1.6; }

/* 一、顶部多号总控台 */
.console-deck { border: 1px solid rgba(23, 62, 51, 0.14); border-radius: 16px; background: #fcfffd; overflow: hidden; }
.deck-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 15px 16px 12px; }
.deck-status-group { display: flex; align-items: center; flex-wrap: wrap; gap: 7px 9px; min-width: 0; }
.deck-live-dot { width: 9px; height: 9px; border-radius: 50%; background: #9db0a6; flex: none; }
.deck-live-dot.live { background: #16a34a; box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.18); }
.deck-live-dot.paused { background: #d97706; }
.deck-state-title { font-size: 16px; font-weight: 700; color: var(--market-forest, #173e33); letter-spacing: -0.01em; }
.deck-scope-pill { padding: 2px 8px; border-radius: 999px; background: #edf5ef; color: #2b644b; font-size: 11px; font-weight: 600; }
.deck-scope-pill.shared { background: #dcf5e6; color: #007f58; }
.deck-online-meta { font-size: 12px; color: var(--market-muted, #62786c); font-variant-numeric: tabular-nums; }

.deck-controls { display: flex; align-items: center; gap: 10px; flex: none; }
.icon-refresh-btn { width: 34px; height: 34px; display: grid; place-items: center; border: 1px solid rgba(23, 62, 51, 0.14); border-radius: 9px; background: #fff; color: var(--market-jade, #007f58); cursor: pointer; transition: background-color 140ms, transform 120ms; }
.icon-refresh-btn:hover:not(:disabled) { background: #eef8f2; }
.icon-refresh-btn:active:not(:disabled) { transform: scale(0.94); }
.icon-refresh-btn svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.icon-refresh-btn svg.spinning { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* 质感主开关 */
.master-switch { position: relative; width: 52px; height: 30px; padding: 3px; border: 0; border-radius: 999px; background: #cfdcd4; cursor: pointer; transition: background-color 180ms cubic-bezier(0.23, 1, 0.32, 1); flex: none; }
.master-switch[aria-checked="true"] { background: #008a5f; }
.master-switch:disabled { opacity: 0.5; cursor: not-allowed; }
.switch-thumb { display: block; width: 24px; height: 24px; border-radius: 50%; background: #fff; box-shadow: 0 1px 4px rgba(16, 46, 36, 0.24); transition: transform 180ms cubic-bezier(0.23, 1, 0.32, 1); }
.master-switch[aria-checked="true"] .switch-thumb { transform: translateX(22px); }

.mini-switch { position: relative; width: 36px; height: 20px; padding: 2px; border: 0; border-radius: 999px; background: #cfdcd4; cursor: pointer; transition: background-color 160ms cubic-bezier(0.23, 1, 0.32, 1); flex: none; vertical-align: middle; }
.mini-switch[aria-checked="true"] { background: #008a5f; }
.mini-switch:disabled { opacity: 0.4; cursor: not-allowed; }
.mini-thumb { display: block; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(16, 46, 36, 0.22); transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
.mini-switch[aria-checked="true"] .mini-thumb { transform: translateX(16px); }

/* 三列核心 KPI 槽 */
.deck-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0 16px; padding: 12px 6px; border-radius: 12px; background: #f2f8f4; border: 1px solid rgba(23, 62, 51, 0.08); }
.kpi-cell { text-align: center; padding: 2px 8px; border-right: 1px solid rgba(23, 62, 51, 0.1); min-width: 0; }
.kpi-cell:last-child { border-right: 0; }
.kpi-cell dt { font-size: 11px; color: var(--market-muted, #62786c); margin-bottom: 3px; }
.kpi-cell dd { margin: 0; font-size: 22px; font-weight: 700; line-height: 1.25; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.kpi-cell dd small { font-size: 11px; font-weight: 500; margin-left: 2px; color: var(--market-muted, #62786c); }
.kpi-jade { color: var(--market-jade, #007f58); }
.kpi-forest { color: var(--market-forest, #173e33); }
.kpi-muted { color: #8da096; }

.deck-pending-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 10px 16px 0; padding: 8px 12px; border-radius: 9px; background: #fff8ea; border: 1px solid #ebd7aa; color: #875914; font-size: 12px; flex-wrap: wrap; }
.mini-link-btn { border: 0; background: transparent; color: var(--market-jade, #007f58); font: inherit; font-weight: 600; cursor: pointer; padding: 2px 4px; }

.deck-expand-toggle { width: 100%; display: flex; align-items: center; justify-content: center; gap: 5px; padding: 10px 16px; border: 0; background: transparent; color: var(--market-muted, #62786c); font: inherit; font-size: 12px; cursor: pointer; transition: color 140ms; }
.deck-expand-toggle:hover { color: var(--market-jade, #007f58); }
.deck-expand-toggle svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: transform 180ms cubic-bezier(0.23, 1, 0.32, 1); }
.deck-expand-toggle svg.rotated { transform: rotate(180deg); }

.deck-table-region { border-top: 1px solid rgba(23, 62, 51, 0.1); padding: 10px 16px 14px; background: #fbfefc; }
.deck-channel-bar { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 10px; }
.ch-pill { padding: 3px 10px; border: 1px solid transparent; border-radius: 999px; background: #edf5ef; color: #4d6a5b; font: inherit; font-size: 11px; cursor: pointer; }
.ch-pill span { opacity: 0.7; margin-left: 2px; font-variant-numeric: tabular-nums; }
.ch-pill[aria-pressed="true"] { background: var(--market-forest, #173e33); color: #fff; font-weight: 600; }
.deck-empty-accounts { margin: 8px 0; text-align: center; font-size: 12px; color: var(--market-muted, #62786c); }

.deck-table-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
.ledger-table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }
.ledger-table th { padding: 6px 6px 8px; font-weight: 500; font-size: 11px; color: var(--market-muted, #62786c); border-bottom: 1px solid rgba(23, 62, 51, 0.1); white-space: nowrap; }
.ledger-table td { padding: 9px 6px; border-bottom: 1px solid rgba(23, 62, 51, 0.06); vertical-align: middle; }
.ledger-table tr:last-child td { border-bottom: 0; }
.ledger-table tr.is-offline td { opacity: 0.62; }
.col-account { text-align: left; }
.col-num { text-align: right; white-space: nowrap; }
.col-act { text-align: right; white-space: nowrap; padding-left: 8px; }
.num-jade { color: var(--market-jade, #007f58); font-weight: 650; }
.num-strong { color: var(--market-forest, #173e33); font-weight: 600; }
.num-soft { color: var(--market-muted, #62786c); }

.acc-cell { display: flex; align-items: center; gap: 8px; min-width: 136px; }
.ch-badge { width: 20px; height: 20px; border-radius: 5px; display: inline-grid; place-items: center; flex: none; font-size: 11px; font-weight: 700; color: #fff; background: #007f58; }
.ch-badge.tiny { width: 17px; height: 17px; font-size: 10px; border-radius: 4px; }
.ch-badge.tone-official { background: #1e8755; }
.ch-badge.tone-douyin { background: #364fc7; }
.ch-badge.tone-channel { background: #b46914; }
.ch-badge.tone-alipay { background: #1971c2; }
.ch-badge.tone-other { background: #5c7065; }

.acc-meta { min-width: 0; display: grid; gap: 2px; }
.acc-name-line { display: flex; align-items: baseline; gap: 5px; min-width: 0; }
.acc-name { font-size: 13px; font-weight: 600; color: var(--market-forest, #173e33); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 120px; }
.acc-server { font-size: 11px; color: #7e9387; flex: none; }
.acc-tags { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
.acc-tag { padding: 0 5px; border-radius: 4px; font-size: 10px; line-height: 16px; }
.tag-off { background: #edf1ef; color: #6e7f76; }
.tag-warn { background: #fff3df; color: #9c5b0c; }
.tag-busy { background: #e7f3ff; color: #1967b2; }
.tag-other { background: #f2eef9; color: #6c4a9c; }
.acc-single-link { border: 0; background: transparent; padding: 0 2px; color: #6e8d7c; font: inherit; font-size: 10px; cursor: pointer; }
.acc-single-link:hover { color: var(--market-jade, #007f58); text-decoration: underline; }

/* 二、首次引导 */
.onboarding-card { display: grid; gap: 14px; padding: 20px; border: 1px dashed rgba(0, 127, 88, 0.35); border-radius: 14px; background: linear-gradient(180deg, #f5fbf7 0%, #fcfffd 100%); }
.onboarding-copy h3 { margin: 0 0 6px; font-size: 16px; font-weight: 700; }
.onboarding-copy p { margin: 0; font-size: 13px; color: var(--market-muted, #62786c); line-height: 1.65; }
.onboarding-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.onboarding-import { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.onboarding-import select { min-height: 38px; padding: 6px 10px; border: 1px solid #c9dcd0; border-radius: 8px; background: #fff; color: var(--market-forest, #173e33); font: inherit; font-size: 12px; }

/* 三、共享配置工作区 */
.workspace-shell { display: grid; gap: 12px; min-width: 0; }
.workspace-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding-bottom: 10px; border-bottom: 1px solid rgba(23, 62, 51, 0.12); }
.workspace-tabs { display: flex; align-items: center; gap: 18px; }
.ws-tab { position: relative; padding: 6px 0 8px; border: 0; background: transparent; color: var(--market-muted, #62786c); font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; white-space: nowrap; }
.ws-tab em { font-style: normal; margin-left: 4px; padding: 1px 6px; border-radius: 999px; background: #eaf3ed; color: #4d6a5b; font-size: 11px; font-variant-numeric: tabular-nums; }
.ws-tab[aria-selected="true"] { color: var(--market-forest, #173e33); font-weight: 700; }
.ws-tab[aria-selected="true"]::after { content: ""; position: absolute; left: 0; right: 0; bottom: -11px; height: 3px; border-radius: 3px 3px 0 0; background: var(--market-jade, #007f58); }
.ws-tab[aria-selected="true"] em { background: #d9f3e4; color: #007f58; }

.workspace-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.profile-switcher select { min-height: 36px; max-width: 190px; padding: 5px 10px; border: 1px solid #c7dbd0; border-radius: 8px; background: #fff; color: var(--market-forest, #173e33); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.add-price-btn { min-height: 36px; padding: 6px 14px; font-size: 13px; font-weight: 600; }

/* 水果价格卡片流 */
.empty-rules-box { padding: 26px 18px; text-align: center; border: 1px dashed rgba(23, 62, 51, 0.2); border-radius: 14px; background: #fafdfb; display: grid; gap: 12px; justify-items: center; }
.empty-rules-box p { margin: 0; font-size: 13px; color: var(--market-muted, #62786c); }
.rule-cards { display: grid; gap: 10px; }
.rule-card { padding: 14px 16px; border: 1px solid rgba(23, 62, 51, 0.13); border-radius: 14px; background: #fcfffd; display: grid; gap: 10px; transition: border-color 150ms; }
.rule-card:hover { border-color: rgba(0, 127, 88, 0.35); }
.rule-card.is-disabled { opacity: 0.72; background: #f8faf9; }
.rule-card-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.rule-card-title { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.rule-index-badge { padding: 1px 7px; border-radius: 6px; background: #dff5e8; color: #007f58; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; }
.rule-card-title b { font-size: 15px; font-weight: 700; color: var(--market-forest, #173e33); }
.rule-count-pill { padding: 1px 7px; border-radius: 999px; background: #eef5f0; color: #456b58; font-size: 11px; }
.rule-scope-pill { padding: 1px 7px; border-radius: 6px; background: #e8f1fb; color: #2463a6; font-size: 11px; font-weight: 600; }
.rule-scope-pill.scoped { background: #fff1db; color: #9c5b0c; }
.rule-scope-mini { padding: 0 5px; border-radius: 4px; background: #fff1db; color: #9c5b0c; font-size: 10px; font-weight: 600; }
.rule-paused-pill { padding: 1px 6px; border-radius: 5px; background: #fff3df; color: #9c5b0c; font-size: 10px; font-weight: 600; }
.rule-card-price { text-align: right; flex: none; color: #a15c0e; font-variant-numeric: tabular-nums; }
.rule-card-price strong { font-size: 20px; font-weight: 700; line-height: 1.1; }
.rule-card-price small { display: block; font-size: 11px; color: #8c6a38; }

.rule-flower-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.flower-chip { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px; background: #f2f7f4; border: 1px solid rgba(23, 62, 51, 0.08); font-size: 12px; color: var(--market-forest, #173e33); }
.flower-chip em { font-style: normal; font-size: 10px; font-weight: 600; color: #9b6010; }
.chip-dot { width: 7px; height: 7px; border-radius: 50%; background: #8da096; flex: none; }
.chip-dot.q-1 { background: #5a8e3a; }
.chip-dot.q-2 { background: #2d87ba; }
.chip-dot.q-3 { background: #8960b0; }
.chip-dot.q-4 { background: #c5841d; }
.chip-dot.q-5 { background: #cf4a7b; }
.chip-more { background: #fff; border-color: #c5dacd; color: var(--market-jade, #007f58); font-weight: 600; cursor: pointer; }

.rule-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding-top: 8px; border-top: 1px solid rgba(23, 62, 51, 0.07); }
.rule-stock-meta { font-size: 12px; color: var(--market-muted, #62786c); font-variant-numeric: tabular-nums; }
.rule-stock-meta b { color: var(--market-forest, #173e33); }
.rule-card-actions { display: flex; align-items: center; gap: 10px; }
.text-action-btn { border: 0; background: transparent; padding: 4px 6px; color: var(--market-jade, #007f58); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.text-action-btn.danger { color: #b84061; }
.text-action-btn:disabled { opacity: 0.45; cursor: not-allowed; }

/* Tab 2: 最终价格 */
.final-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
.final-search { flex: 1 1 180px; display: flex; align-items: center; gap: 6px; padding: 0 10px; height: 36px; border: 1px solid #c9dcd0; border-radius: 8px; background: #fff; }
.final-search svg { width: 15px; height: 15px; flex: none; fill: none; stroke: #6e8a7c; stroke-width: 1.8; }
.final-search input { width: 100%; border: 0; background: transparent; outline: none; font: inherit; font-size: 13px; padding: 0; }
.final-toolbar select { height: 36px; padding: 4px 10px; border: 1px solid #c9dcd0; border-radius: 8px; background: #fff; font: inherit; font-size: 12px; }
.final-stock-only { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--market-muted, #62786c); cursor: pointer; }
.final-stock-only input { width: 15px; height: 15px; accent-color: var(--market-jade, #007f58); margin: 0; }

.inline-save-bar { position: sticky; top: 8px; z-index: 6; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; padding: 10px 14px; border-radius: 11px; background: #173e33; color: #f4fff8; box-shadow: 0 6px 20px rgba(23, 62, 51, 0.2); font-size: 13px; }
.inline-save-actions { display: flex; gap: 8px; }
.inline-save-bar .button:not(.primary) { background: rgba(255, 255, 255, 0.14); border-color: rgba(255, 255, 255, 0.25); color: #fff; }

.ws-empty { text-align: center; padding: 24px 0; font-size: 13px; color: var(--market-muted, #62786c); }
.final-list { display: grid; border: 1px solid rgba(23, 62, 51, 0.12); border-radius: 12px; background: #fcfffd; overflow: hidden; }
.final-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; border-bottom: 1px solid rgba(23, 62, 51, 0.07); }
.final-row:last-child { border-bottom: 0; }
.final-row.is-paused { opacity: 0.65; }
.final-row.is-edited { background: #fffbf0; }
.final-flower-info { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
.final-flower-copy { min-width: 0; display: grid; gap: 2px; }
.final-flower-title { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; }
.final-flower-title b { font-size: 13px; font-weight: 650; }
.quality-tag { padding: 0 5px; border-radius: 4px; font-size: 10px; background: #edf3ee; color: #567060; }
.quality-tag.q-1 { background: #edf5e5; color: #48752d; }
.quality-tag.q-2 { background: #eaf3fb; color: #226d99; }
.quality-tag.q-3 { background: #f2edf9; color: #765299; }
.quality-tag.q-4 { background: #fff3de; color: #966313; }
.quality-tag.q-5 { background: #f9edf3; color: #ad3f67; }
.rule-ref-tag { font-size: 10px; color: var(--market-jade, #007f58); background: #e6f6ec; padding: 0 5px; border-radius: 4px; font-weight: 600; }
.final-stock-line { font-size: 11px; color: var(--market-muted, #62786c); font-variant-numeric: tabular-nums; }
.final-stock-line b { color: var(--market-forest, #173e33); }

.final-price-stepper { display: flex; align-items: center; gap: 4px; flex: none; }
.step-btn { width: 28px; height: 30px; border: 1px solid #c9dcd0; border-radius: 7px; background: #fff; color: var(--market-forest, #173e33); font-size: 15px; cursor: pointer; }
.step-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.final-price-stepper input { width: 60px; height: 30px; padding: 2px 6px; border: 1px solid #c9dcd0; border-radius: 7px; background: #fff; text-align: center; font-weight: 700; color: #9b6010; font-variant-numeric: tabular-nums; font-size: 13px; }
.step-unit { font-size: 11px; color: var(--market-muted, #62786c); margin-left: 2px; }
.ws-pager { display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 12px; font-size: 12px; color: var(--market-muted, #62786c); }

/* Tab 3: 出售配置 */
.settings-panel { display: grid; gap: 16px; }
.settings-block { padding: 16px; border: 1px solid rgba(23, 62, 51, 0.12); border-radius: 14px; background: #fcfffd; display: grid; gap: 12px; }
.settings-block h4 { margin: 0; font-size: 14px; font-weight: 700; color: var(--market-forest, #173e33); }
.setting-row-field { display: grid; gap: 5px; font-size: 12px; color: var(--market-muted, #62786c); }
.setting-row-field input { max-width: 340px; min-height: 38px; padding: 7px 11px; border: 1px solid #c9dcd0; border-radius: 8px; background: #fff; font: inherit; font-size: 13px; color: var(--market-forest, #173e33); }
.setting-toggle-row, .setting-number-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 10px 0; border-top: 1px solid rgba(23, 62, 51, 0.08); }
.setting-toggle-row span, .setting-number-row span { flex: 1; min-width: 0; }
.setting-toggle-row b, .setting-number-row b { display: block; font-size: 13px; font-weight: 650; }
.setting-toggle-row small, .setting-number-row small { display: block; margin-top: 3px; font-size: 12px; color: var(--market-muted, #62786c); line-height: 1.55; }
.setting-toggle-row input[type="checkbox"] { width: 19px; height: 19px; accent-color: var(--market-jade, #007f58); flex: none; cursor: pointer; }
.setting-number-row input[type="number"] { width: 104px; min-height: 36px; padding: 6px 9px; border: 1px solid #c9dcd0; border-radius: 8px; text-align: right; font-variant-numeric: tabular-nums; font-size: 14px; flex: none; }
.risk-banner { margin: 0; padding: 8px 11px; border-left: 3px solid #c48a28; border-radius: 0 8px 8px 0; background: #fff7e8; color: #855b1d; font-size: 12px; line-height: 1.6; }
.risk-ack-row { display: flex; align-items: flex-start; gap: 8px; font-size: 12px; color: #855b1d; padding-top: 4px; }
.risk-ack-row input { width: 17px; height: 17px; margin-top: 2px; accent-color: var(--market-jade, #007f58); flex: none; }

.bind-accounts-picker { display: grid; gap: 10px; padding: 12px; border-radius: 10px; background: #f4faf6; border: 1px solid rgba(23, 62, 51, 0.09); }
.bind-picker-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-size: 12px; color: var(--market-muted, #62786c); }
.bind-picker-head b { color: var(--market-forest, #173e33); }
.bind-quick-btns { display: flex; flex-wrap: wrap; gap: 5px; }
.bind-account-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.bind-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border: 1px solid #cadcd1; border-radius: 8px; background: #fff; color: var(--market-forest, #173e33); font: inherit; font-size: 12px; cursor: pointer; transition: background-color 140ms, border-color 140ms; }
.bind-chip small { font-size: 10px; color: #7e9387; }
.bind-other-tag { font-style: normal; padding: 0 4px; border-radius: 4px; background: #f2eef9; color: #6c4a9c; font-size: 10px; max-width: 78px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bind-chip[aria-pressed="true"] { background: #e3f7ec; border-color: var(--market-jade, #007f58); font-weight: 600; }

.settings-footer-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; }
.danger-outline { color: #b84061 !important; border-color: #e9c1cd !important; }
.mini-btn { min-height: 28px; padding: 3px 9px; border: 1px solid #c5dacd; border-radius: 7px; background: #fff; color: var(--market-forest, #173e33); font: inherit; font-size: 11px; cursor: pointer; }
.mini-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.create-profile-form { display: grid; gap: 14px; }
.create-modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }

@media (max-width: 640px) {
  .deck-header { padding: 13px 12px 10px; }
  .deck-kpis { margin: 0 12px; padding: 10px 4px; }
  .kpi-cell dd { font-size: 19px; }
  .deck-table-region { padding: 8px 10px 12px; }
  .ledger-table { font-size: 11px; }
  .ledger-table th { padding: 5px 3px 7px; font-size: 10.5px; }
  .ledger-table td { padding: 7px 3px; }
  .col-act { padding-left: 4px; }
  .acc-cell { min-width: 102px; gap: 5px; }
  .ch-badge { width: 18px; height: 18px; font-size: 10px; border-radius: 4px; }
  .acc-name { max-width: 66px; font-size: 12px; }
  .acc-server { font-size: 10px; }
  .mini-switch { width: 32px; height: 18px; padding: 2px; }
  .mini-thumb { width: 14px; height: 14px; }
  .mini-switch[aria-checked="true"] .mini-thumb { transform: translateX(14px); }
  .workspace-bar { flex-direction: column; align-items: stretch; gap: 10px; padding-bottom: 0; border-bottom: 0; }
  .workspace-tabs { justify-content: space-between; gap: 10px; border-bottom: 1px solid rgba(23, 62, 51, 0.12); }
  .ws-tab { padding: 6px 0 10px; }
  .ws-tab[aria-selected="true"]::after { bottom: -1px; }
  .workspace-tools { justify-content: space-between; }
  .profile-switcher { flex: 1; }
  .profile-switcher select { width: 100%; max-width: none; }
  .rule-card { padding: 12px; }
  .rule-card-price strong { font-size: 18px; }
  .final-row { flex-direction: column; align-items: stretch; gap: 8px; }
  .final-price-stepper { justify-content: flex-end; }
}
@media (prefers-reduced-motion: reduce) {
  .master-switch, .switch-thumb, .mini-switch, .mini-thumb, .deck-expand-toggle svg, .icon-refresh-btn svg { transition: none; animation: none; }
}
</style>
