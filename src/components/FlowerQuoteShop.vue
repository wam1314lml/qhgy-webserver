<template>
  <div class="quote-shop" :class="{ 'has-cart': showCart }">
    <p v-if="displayError" class="market-error" role="alert">{{ displayError }}</p>
    <p v-if="catalogError" class="market-error" role="alert">{{ catalogError }}</p>
    <p v-if="notice" class="quote-notice" role="status">{{ notice }}</p>
    <section v-if="intent && !quote && !checkout" class="quote-panel">
      <b>有一笔报价结果待核对</b>
      <p>可查询原报价；如果不再购买，可取消本次报价后继续选果。</p>
      <button class="button primary" :disabled="busy" @click="recover">查询原报价</button>
      <button
        v-if="notFound"
        class="button"
        :disabled="busy || !tradingEnabled"
        @click="requestQuote(true)"
      >
        使用原标识重试
      </button>
      <button
        v-if="canCancelPendingRequest"
        class="button"
        :disabled="busy"
        @click="cancelPendingRequest"
      >
        取消本次报价，继续选果
      </button>
    </section>
    <section class="quote-panel catalog-panel">
      <MarketAccountSelect
        v-model="accountId"
        :accounts="accounts"
        label="买家果园"
        placeholder="选择买家角色，查看同渠道在售水果"
        :disabled="busy || !!intent || liveQuote || (!!checkout && !checkoutDone)"
      />
      <p class="muted">
        同渠道池可跨区交易；支付宝渠道独立撮合，微信、抖音、账号密码、手机验证码互通撮合。每组
        {{ settings?.groupSize || GROUP_SIZE }} 个，每种水果最多 {{ MAX_GROUPS_PER_FLOWER }} 组，一次最多
        {{ MAX_QUOTE_FLOWERS }} 种水果，可合并结算。
      </p>
      <p class="quote-concurrency-hint" role="note">
        <span>并发交割</span>
        交易期间不中断日常挂机；确认购买后，买家最多同时与
        <b>{{ BUYER_MAX_CONCURRENT_ORDERS }} 位卖家</b>并发加好友与交割，各单独立核对结算。
      </p>
      <TradeEligibilityChecks
        ref="checks"
        :account-id="accountId"
        role="买家"
        :read="readEligibility"
        :active="active"
        :disabled="busy"
        :auto-refresh="visible && !locked"
        @ready="ready = $event"
        @eligibility="onBuyerEligibility"
      />
      <p
        v-if="buyerGold !== null"
        class="buyer-gold-strip"
        :class="{ 'is-short': goldShortage > 0 }"
        role="status"
      >
        当前游戏金币余量：<b>{{ coinText(String(buyerGold)) }}</b
        ><template v-if="cartGoldCost > 0">
          · 购物车预计消耗 <b>{{ coinText(String(cartGoldCost)) }}</b> · 预计剩余
          <b>{{ coinText(String(Math.max(0, buyerGold - cartGoldCost))) }}</b
          ><span v-if="goldShortage > 0" class="gold-short-tag"
            >（不足 {{ coinText(String(goldShortage)) }}）</span
          ></template
        >
      </p>
      <div ref="catalogToolbar" class="quote-toolbar catalog-toolbar">
        <label class="quote-field">
          搜索全部在售水果
          <span class="quote-search-control">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              v-model="search"
              aria-label="搜索果市水果"
              placeholder="搜索所有页的水果名或编号"
            />
          </span>
        </label>
        <button
          class="button"
          :disabled="!accountId || catalogLoading || busy || liveQuote"
          @click="loadCatalog()"
        >
          刷新在售水果
        </button>
      </div>
      <div class="catalog-filters" aria-label="买果筛选">
        <div class="catalog-origin-filters" role="group" aria-label="水果来源">
          <span class="filter-label">来源</span>
          <button
            type="button"
            class="quality-filter"
            :aria-pressed="origin === ''"
            @click="origin = ''"
          >
            全部
          </button>
          <button
            v-for="item in FRUIT_ORIGINS"
            :key="item.value"
            type="button"
            class="quality-filter"
            :aria-pressed="origin === item.value"
            @click="origin = item.value"
          >
            {{ item.label }}
          </button>
        </div>
        <div class="catalog-quality-filters" role="group" aria-label="水果品质">
          <span class="filter-label">品质</span>
          <button
            type="button"
            class="quality-filter"
            :aria-pressed="quality === 0"
            @click="quality = 0"
          >
            全部
          </button>
          <button
            v-for="item in FRUIT_QUALITIES"
            :key="item.value"
            type="button"
            class="quality-filter"
            :class="'quality-' + item.value"
            :aria-pressed="quality === item.value"
            @click="quality = item.value"
          >
            {{ item.label }}
          </button>
        </div>
        <div class="catalog-score-filters">
          <label>
            竞赛分
            <select v-model.number="raceScore" aria-label="竞赛基础分">
              <option :value="0">全部分数</option>
              <option v-for="score in FRUIT_RACE_SCORES" :key="score" :value="score">
                {{ score }} 分
              </option>
            </select>
          </label>
          <span v-if="accountId && !catalogLoading && !catalogError" class="catalog-filter-count">
            {{ filtered.length }} / {{ catalog.length }} 种水果
          </span>
          <button
            v-if="origin || quality || raceScore || search.trim() || lowStockFirst || cultivatedLowStock"
            type="button"
            class="catalog-clear-filters"
            @click="clearFilters"
          >
            清除筛选
          </button>
        </div>
        <p class="catalog-filter-hint">竞赛分为基础分，不含任务升级及水果进阶加成。</p>
        <div class="buyer-inventory-toolbar">
          <button
            type="button"
            class="quality-filter"
            :aria-pressed="lowStockFirst"
            :disabled="!inventoryReady"
            @click="toggleInventoryFilter(false)"
          >
            低库存优先
          </button>
          <button
            type="button"
            class="quality-filter"
            :aria-pressed="cultivatedLowStock"
            :disabled="!cultivationReady && !cultivatedLowStock"
            @click="toggleInventoryFilter(true)"
          >
            已培育低库存
          </button>
          <button
            type="button"
            class="catalog-clear-filters"
            :disabled="!accountId || inventoryLoading || busy"
            @click="loadBuyerInventory"
          >
            刷新我的库存
          </button>
          <span class="buyer-inventory-status" role="status">{{ inventoryHint }}</span>
        </div>
        <p v-if="lowStockFirst" class="catalog-filter-hint">
          {{
            inventoryReady
              ? '按我的库存从少到多排列，优先查看缺少的水果；已选购物车保持不变。'
              : '库存待同步，暂按默认顺序显示。'
          }}
        </p>
        <p v-if="cultivatedLowStock" class="catalog-filter-hint" role="status">
          {{
            cultivationReady
              ? '只看已培育的在售水果，按我的库存从少到多排列，包含零库存；已选购物车保持不变。'
              : '库存或培育数据待同步，暂不显示筛选结果；可刷新我的库存或关闭筛选。'
          }}
        </p>
        <p v-else-if="inventoryReady && !cultivationReady" class="catalog-filter-hint">
          培育数据尚未同步，暂不可筛选已培育水果。
        </p>
      </div>
      <p v-if="catalogLoading" class="muted">正在查询同渠道在售水果…</p>
      <p
        v-else-if="accountId && !catalogError && !filtered.length && !(cultivatedLowStock && !cultivationReady)"
        class="muted"
      >
        当前没有匹配的在售水果。
      </p>
      <p v-if="catalog.length && (catalogLoading || catalogError)" class="catalog-stale muted" role="status">
        以下保留上次读取的列表，最新库存和价格待刷新；刷新成功后可获取报价。
      </p>
      <div class="catalog-list">
        <article
          v-for="row in pagedCatalog"
          :key="row.flowerId"
          class="catalog-row"
          :class="{ 'is-selected': !!cart[row.flowerId] }"
        >
          <div class="catalog-flower">
            <FruitImage :fruit-id="row.flowerId" :size="48" />
            <div>
              <b>{{ flowerLabel(row.flowerId, row.flowerName) }}</b>
              <button
                type="button"
                class="market-price-link"
                :aria-label="flowerLabel(row.flowerId, row.flowerName) + '成交行情'"
                @click="
                  emit('history', {
                    accountId,
                    flowers: [{ id: row.flowerId, name: flowerLabel(row.flowerId, row.flowerName) }],
                  })
                "
              >
                ▥ 行情
              </button>
              <div class="catalog-flower-meta">
                <span :class="'quality-' + row.quality">{{ fruitQualityLabel(row.quality) }}</span>
                <span>{{ row.raceScore === null ? '竞赛分待补充' : `竞赛 ${row.raceScore} 分` }}</span>
                <span v-if="flowerGroupGold(row.flowerId) !== null"
                  >需游戏金币 {{ coinText(String(flowerGroupGold(row.flowerId)!)) }}/组</span
                >
              </div>
              <small
                ><em>{{ row.sellerCount > 99 ? '99+' : row.sellerCount }} 个卖家在售</em> · 共
                {{ row.availableGroups }} 组</small
              >
            </div>
          </div>
          <div class="catalog-price">
            <span class="buyer-stock" :class="{ 'is-empty': buyerStock(row.flowerId) === 0 }">{{
              buyerStockText(row.flowerId)
            }}</span>
            <span>最低 <b>{{ coinText(row.minPricePerGroup) }}</b> 果贸币 / 组</span>
            <div class="quantity">
              <button
                :aria-label="'减少' + flowerLabel(row.flowerId, row.flowerName)"
                :disabled="locked || !cart[row.flowerId]"
                @click="setQuantity(row, (cart[row.flowerId]?.groups || 0) - 1)"
              >
                −
              </button>
              <input
                :aria-label="flowerLabel(row.flowerId, row.flowerName) + '购买组数'"
                type="number"
                min="0"
                :max="MAX_GROUPS_PER_FLOWER"
                step="1"
                :value="cart[row.flowerId]?.groups || 0"
                :disabled="locked"
                @change="setQuantity(row, Number(($event.target as HTMLInputElement).value))"
              />
              <button
                :aria-label="'增加' + flowerLabel(row.flowerId, row.flowerName)"
                :disabled="
                  locked ||
                  (cart[row.flowerId]?.groups || 0) >= MAX_GROUPS_PER_FLOWER ||
                  (!cart[row.flowerId] && cartItems.length >= MAX_QUOTE_FLOWERS)
                "
                @click="setQuantity(row, (cart[row.flowerId]?.groups || 0) + 1)"
              >
                ＋
              </button>
            </div>
          </div>
        </article>
      </div>
      <nav v-if="filtered.length > CATALOG_PAGE_SIZE" class="catalog-pagination" aria-label="买果分页">
        <button
          type="button"
          class="button"
          :disabled="catalogPage <= 1"
          @click="changeCatalogPage(catalogPage - 1)"
        >
          上一页
        </button>
        <label>
          第
          <select
            aria-label="买果页码"
            :value="catalogPage"
            @change="changeCatalogPage(Number(($event.target as HTMLSelectElement).value))"
          >
            <option v-for="page in catalogPageCount" :key="page" :value="page">{{ page }}</option>
          </select>
          / {{ catalogPageCount }} 页
        </label>
        <button
          type="button"
          class="button"
          :disabled="catalogPage >= catalogPageCount"
          @click="changeCatalogPage(catalogPage + 1)"
        >
          下一页
        </button>
        <small>共 {{ filtered.length }} 种 · 每页 {{ CATALOG_PAGE_SIZE }} 种</small>
      </nav>
    </section>
    <Teleport to="body">
      <div v-if="showCart" class="flower-market-surface cart-dock" role="region" aria-label="购物车结算">
        <div class="cart-bar">
          <button
            type="button"
            class="cart-summary cart-open-button"
            aria-label="查看购物车"
            :disabled="busy"
            @click="openCart"
          >
            <span class="cart-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="24"
                height="24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M3 3h2l2.5 12h11L21 6H6" />
                <circle cx="9" cy="20" r="1" />
                <circle cx="18" cy="20" r="1" />
              </svg>
            </span>
            <span class="cart-summary-copy">
              <b>已选 {{ requestedGroups }} 组 · {{ cartItems.length }} 种水果</b>
              <small>
                <span>预计 {{ coinText(estimate) }} 果贸币起</span>
                <span v-if="cartGoldCost > 0"
                  >需金币 {{ coinText(String(cartGoldCost))
                  }}<template v-if="buyerGold !== null">
                    / 可用 {{ coinText(String(buyerGold)) }}</template
                  ></span
                >
                <span v-if="goldShortage > 0" class="cart-gold-warn">金币不足</span>
                <span class="cart-view-label">查看购物车 <span aria-hidden="true">›</span></span>
              </small>
            </span>
          </button>
          <button
            type="button"
            class="button primary"
            :disabled="busy || locked || !settings?.enabled || !validCart || goldShortage > 0"
            @click="openCheckout"
          >
            去结算
          </button>
        </div>
      </div>
    </Teleport>
    <section v-if="quote && !checkout" class="quote-panel">
      <b>报价 {{ quoteStatus }}</b>
      <p>已匹配 {{ quote.matchedGroups }} / {{ quote.requestedGroups }} 组。</p>
      <button class="button" @click="checkoutOpen = true">查看报价</button>
    </section>
    <a-modal
      class="flower-market-surface verification-modal"
      :open="checkoutOpen && verificationOpen"
      title="核对库存并预留"
      :footer="null"
      :width="560"
      :closable="false"
      :keyboard="false"
      :mask-closable="false"
    >
      <div class="verification-heading" role="status" aria-live="polite">
        <span
          class="verification-icon"
          :class="{ success: verificationSuccess, failed: verificationFailed }"
          aria-hidden="true"
          >{{ verificationSuccess ? '✓' : verificationFailed ? '!' : '⋯' }}</span
        >
        <h3>
          {{
            verificationSuccess
              ? failedParticipants.length
                ? '部分卖家核对成功'
                : '核对成功'
              : verificationFailed
                ? '本次核对未完成'
                : '正在核对库存并预留'
          }}
        </h3>
        <p>
          {{
            verificationSuccess
              ? '库存与交易条件已核对，请查看最终报价后确认购买。'
              : verificationFailed
                ? verificationFailure
                : '正在实时核验买卖双方库存与条件（不中断日常挂机），请稍候。'
          }}
        </p>
      </div>
      <progress
        class="verification-progress"
        aria-label="库存核对进度"
        :value="verificationSuccess ? participants.length + 1 : readyParticipants"
        :max="participants.length + 1"
      />
      <p class="verification-summary">
        {{
          verificationSuccess && !failedParticipants.length
            ? '全部核对完成'
            : `${readyParticipants} / ${participants.length} 个角色已就绪`
        }}{{ failedParticipants.length ? ` · ${failedParticipants.length} 位卖家不参与交易` : '' }}
      </p>
      <ul class="verification-roles">
        <li v-for="role in participants" :key="role.key">
          <div class="verification-role-info">
            <b>{{ role.label }}</b>
            <small v-if="role.flowers?.length" class="verification-role-flowers">{{
              role.flowers.map((flower) => flowerLabel(flower.flowerId, flower.flowerName)).join('、')
            }}</small>
            <small v-else-if="role.key.startsWith('seller-')" class="verification-role-flowers"
              >果种待核对</small
            >
          </div>
          <span
            class="verification-role-status"
            :class="{
              ready: role.status !== 'failed' && (verificationSuccess || role.status === 'ready'),
              failed: role.status === 'failed',
            }"
          >
            <template v-if="role.status === 'failed'"
              >{{ role.message?.startsWith('核对超时') ? '核对超时' : '核对失败' }}，<br />不进行交易</template
            >
            <template v-else>{{
              verificationSuccess
                ? '✓ 核对通过'
                : role.status === 'ready'
                  ? '✓ 已就绪'
                  : verificationFailed
                    ? '未完成'
                    : '核对中…'
            }}</template>
          </span>
        </li>
      </ul>
      <p
        v-if="!verificationSuccess && !verificationFailed && readyParticipants === participants.length"
        class="muted"
      >
        角色已就绪，正在汇总库存并匹配最终报价…
      </p>
      <p v-if="displayError" class="market-error" role="alert">{{ displayError }}</p>
      <p v-if="!verificationSuccess && !verificationFailed" class="muted">
        完成后会显示最终数量、价格和报价有效期；此时尚未扣款，且不会中断日常挂机。
      </p>
      <p
        v-if="!verificationSuccess && !verificationFailed && quote?.verification?.sellerWaitMs"
        class="muted"
      >
        卖家核对最多等待 {{ Math.ceil(quote.verification.sellerWaitMs / 1000) }} 秒；失败的卖家不参与本次交易。
      </p>
      <p v-if="verificationSuccess" class="muted">
        报价已就绪，剩余有效时间 {{ remainingSeconds }} 秒，请及时查看。
      </p>
      <div class="quote-buttons verification-buttons">
        <button v-if="!verificationFailed" class="button" :disabled="busy" @click="cancelQuote()">
          取消核对并释放
        </button>
        <button
          class="button primary"
          :disabled="busy || (!verificationSuccess && !verificationFailed)"
          @click="finishVerification"
        >
          {{
            verificationSuccess
              ? '确定，查看报价'
              : verificationFailed
                ? '返回结算'
                : '核对中，请稍候…'
          }}
        </button>
      </div>
    </a-modal>
    <a-modal
      class="flower-market-surface quote-modal"
      :open="cartOpen || (checkoutOpen && !verificationOpen)"
      :title="cartOpen ? '购物车' : '结算'"
      :footer="null"
      :width="680"
      centered
      :closable="!busy"
      :keyboard="!busy"
      :mask-closable="false"
      :focus-trigger-after-close="!pendingCheckoutOpen"
      :after-close="openAcceptedCheckout"
      @cancel="closeCheckout"
    >
      <div class="quote-scroll">
        <p v-if="!cartOpen && displayError" class="market-error" role="alert">{{ displayError }}</p>
        <p v-if="catalogError" class="market-error" role="alert">{{ catalogError }}</p>
        <p v-if="!cartOpen && notice" class="quote-notice" role="status">{{ notice }}</p>
        <div v-if="!cartOpen && intent && !quote">
          <p>报价结果待核对，可查询或取消本次报价。</p>
          <button class="button" :disabled="busy" @click="recover">查询原报价</button>
          <button
            v-if="notFound"
            class="button"
            :disabled="busy || !tradingEnabled"
            @click="requestQuote(true)"
          >
            使用原标识重试
          </button>
          <button
            v-if="canCancelPendingRequest"
            class="button"
            :disabled="busy"
            @click="cancelPendingRequest"
          >
            取消本次报价，继续选果
          </button>
        </div>
        <p class="quote-buyer">
          买家：{{ accounts.find((a) => a.id === accountId)?.label || '原购买角色' }} ·
          {{ accounts.find((a) => a.id === accountId)?.serverId || '—' }}区
        </p>
        <template v-if="cartOpen || !quote || (!liveQuote && !intent)">
          <p v-if="!cartOpen && (quote?.status === 'expired' || locallyExpired)" class="quote-expired" role="status">
            报价已过期，请重新获取报价。
          </p>
          <section v-if="priceReview && !cartOpen" class="price-review" aria-label="核对水果价格" role="status">
            <h3>{{ priceReviewIncrease ? '原价格无法凑齐，是否接受加价？' : '价格已变化，请核对' }}</h3>
            <p>按当前可售数量从低价开始匹配，以下为预计分配，尚未预留。</p>
            <div v-for="item in priceReview.items" :key="item.flowerId" class="price-review-item">
              <b class="quote-flower-identity">
                <FruitImage :fruit-id="item.flowerId" :size="24" />
                {{ flowerLabel(item.flowerId, cart[item.flowerId]?.flowerName) }}
              </b>
              <p>
                原最低 {{ coinText(item.originalMinPrice) }} 果贸币 / 组 → 当前最低
                {{
                  item.currentMinPrice === null
                    ? '暂无在售'
                    : coinText(item.currentMinPrice) + ' 果贸币 / 组'
                }}
              </p>
              <div class="price-tiers">
                <span v-for="tier in item.tiers" :key="tier.pricePerGroup">
                  {{ tier.groups }} 组 × {{ coinText(tier.pricePerGroup) }} 果贸币
                </span>
              </div>
              <small>
                预计匹配 {{ item.matchedGroups }} / {{ item.requestedGroups }} 组；本水果最高
                {{ coinText(item.maxPricePerGroup) }} 果贸币 / 组
              </small>
              <p v-if="item.matchedGroups < item.requestedGroups" class="price-shortage">
                仍缺 {{ item.requestedGroups - item.matchedGroups }} 组，实际数量以重新报价为准。
              </p>
            </div>
            <p class="price-review-total">
              预计合计 <b>{{ coinText(priceReviewEstimate) }} 果贸币</b>；按以上单价上限，最多
              {{ coinText(priceReviewMaximum) }} 果贸币。
            </p>
            <p>确认后自动调整价格上限并重新报价；取得真实报价后，再确认是否购买。</p>
          </section>
          <div v-if="!priceReview || cartOpen">
            <div class="cart-editor-heading">
              <b>购物车 · {{ cartItems.length }} 种水果</b>
              <button
                type="button"
                class="cart-text-button"
                :disabled="locked || !cartItems.length"
                @click="clearCart"
              >
                清空购物车
              </button>
            </div>
            <p v-if="!cartItems.length" class="muted">购物车是空的，可以返回继续选果。</p>
            <div v-for="item in cartItems" :key="item.flowerId" class="checkout-item cart-editor-item">
              <div class="cart-item-info">
                <b class="quote-flower-identity">
                  <FruitImage :fruit-id="item.flowerId" :size="28" />
                  {{ flowerLabel(item.flowerId, item.flowerName) }}
                </b>
                <small>原显示最低 {{ coinText(item.basePricePerGroup) }} 果贸币 / 组</small>
                <small v-if="flowerGroupGold(item.flowerId) !== null">
                  游戏金币 {{ coinText(String(flowerGroupGold(item.flowerId)!)) }} / 组 · 共
                  {{ coinText(String(flowerGroupGold(item.flowerId)! * item.groups)) }}
                </small>
                <small v-if="item.maxPricePerGroup != null">
                  已确认最高 {{ coinText(item.maxPricePerGroup) }} 果贸币 / 组
                </small>
                <small class="buyer-stock">{{ buyerStockText(item.flowerId) }}</small>
              </div>
              <div class="cart-item-actions">
                <div class="quantity">
                  <button
                    type="button"
                    :aria-label="'购物车减少' + flowerLabel(item.flowerId, item.flowerName)"
                    :disabled="locked"
                    @click="setCartQuantity(item, item.groups - 1)"
                  >
                    −
                  </button>
                  <input
                    :aria-label="'购物车' + flowerLabel(item.flowerId, item.flowerName) + '购买组数'"
                    type="number"
                    min="0"
                    :max="MAX_GROUPS_PER_FLOWER"
                    step="1"
                    :value="item.groups"
                    :disabled="locked"
                    @change="setCartQuantity(item, Number(($event.target as HTMLInputElement).value))"
                  />
                  <button
                    type="button"
                    :aria-label="'购物车增加' + flowerLabel(item.flowerId, item.flowerName)"
                    :disabled="locked || item.groups >= MAX_GROUPS_PER_FLOWER"
                    @click="setCartQuantity(item, item.groups + 1)"
                  >
                    ＋
                  </button>
                </div>
                <button
                  type="button"
                  class="cart-text-button"
                  :aria-label="'从购物车移除' + flowerLabel(item.flowerId, item.flowerName)"
                  :disabled="locked"
                  @click="setCartQuantity(item, 0)"
                >
                  移除
                </button>
              </div>
            </div>
            <p>合计预估 {{ coinText(estimate) }} 果贸币起 · {{ requestedGroups }} 组</p>
            <p v-if="cartGoldCost > 0 || buyerGold !== null" class="muted">
              游戏金币：本单需 <b>{{ coinText(String(cartGoldCost)) }}</b>
              <template v-if="buyerGold !== null">
                · 当前可用 <b>{{ coinText(String(buyerGold)) }}</b> · 预计剩余
                <b>{{ coinText(String(Math.max(0, buyerGold - cartGoldCost))) }}</b></template
              >
              <template v-else> · 金币余量待脚本同步</template>
            </p>
            <p v-if="goldShortage > 0" class="market-error" role="alert">
              游戏金币不足：当前可用 {{ coinText(String(buyerGold ?? 0)) }} 金币，本单共需
              {{ coinText(String(cartGoldCost)) }} 金币（尚差
              {{ coinText(String(goldShortage)) }}），请减少购买组数后再报价。
            </p>
            <label v-if="!cartOpen" class="extra-price">
              <span>
                <b>最高加价 / 组</b>
                <small>
                  仅匹配单价不超过「本次最低价 + 加价」的卖家。默认 0，可接受更高报价时再调整。
                </small>
              </span>
              <input
                aria-label="最高加价每组"
                type="number"
                min="0"
                max="50000000000"
                step="1"
                v-model.number="extraPrice"
                :disabled="busy || !!intent || !tradingEnabled"
              />
            </label>
            <p v-if="!cartOpen" class="muted">
              最高合计 {{ coinText(maxEstimate) }} 果贸币，实际以真实报价为准。买家另付游戏金币，交易期间不中断日常挂机。
            </p>
          </div>
        </template>
        <template v-else-if="quote">
          <p v-if="quote.status === 'quoted'" class="muted">
            确认后进入交割，买家不能主动取消；异常未成交部分由系统退款。
          </p>
          <p v-if="quote.status === 'confirming'" class="quote-notice" role="status">
            正在确认购买，请等待服务器结果，不要重复下单。
          </p>
          <div class="real-quote-total">
            <div>
              <small>本次总费用</small>
              <strong>{{ coinText(quote.totalCoins) }} <small>果贸币</small></strong>
            </div>
            <span>实际匹配 {{ quote.matchedGroups }} 组</span>
          </div>
          <p v-if="quoteSellers.length > 1" class="quote-concurrency-hint" role="note">
            <span>并发交割</span>
            本次匹配 {{ quoteSellers.length }} 位卖家，确认后将同时与最多
            <b>{{ Math.min(quoteSellers.length, BUYER_MAX_CONCURRENT_ORDERS) }} 位卖家</b>并发加好友与交割，不中断日常挂机。
          </p>
          <ul v-if="failedParticipants.length" class="quote-failed-sellers" role="alert">
            <li v-for="role in failedParticipants" :key="role.key">
              {{ role.label }} ·
              {{
                role.flowers?.length
                  ? role.flowers
                      .map((flower) => flowerLabel(flower.flowerId, flower.flowerName))
                      .join('、')
                  : '果种待核对'
              }}：{{ role.message || '核对失败，不进行交易' }}。该卖家的水果未计入本次费用。
            </li>
          </ul>
          <div v-if="quote.status === 'quoted'" class="cart-edit-quote">
            <span>需要调整数量？修改后将重新获取报价。</span>
            <button
              type="button"
              class="button"
              :disabled="busy || !canEditQuote"
              @click="editQuotedCart"
            >
              修改购物车
            </button>
          </div>
          <p v-if="quote.matchedGroups < quote.requestedGroups" class="partial-quote" role="alert">
            您需要 {{ quote.requestedGroups }} 组，目前只有 {{ quote.matchedGroups }} 组符合报价。是否仍购买这
            {{ quote.matchedGroups }} 组？未匹配部分不会下单或扣款。
          </p>
          <div class="quote-matched-flowers">
            <div v-for="item in quote.items" :key="item.flowerId" class="quote-flower-header">
              <div>
                <span class="quote-flower-identity">
                  <FruitImage :fruit-id="item.flowerId" :size="28" />
                  <b>{{ flowerLabel(item.flowerId, item.flowerName) }}</b>
                </span>
                <small>已匹配 {{ item.matchedGroups }} / {{ item.requestedGroups }} 组</small>
              </div>
              <button
                class="button"
                :aria-label="'从报价移除' + flowerLabel(item.flowerId, item.flowerName)"
                :disabled="busy || !canEditQuote"
                @click="removeFlowers([item.flowerId])"
              >
                移除此果
              </button>
            </div>
          </div>
          <section v-for="seller in quoteSellers" :key="seller.key" class="quote-flower quote-seller-group">
            <div class="quote-flower-header">
              <div>
                <b>{{ sellerLabel(seller.serverId, seller.sellerDisplayName) }}</b>
                <small
                  >{{ seller.lines.length > 1 ? '多订单购买 · ' + seller.lines.length + ' 笔' : '1 笔交割' }}
                  · 共 {{ seller.groups }} 组</small
                >
              </div>
              <b>{{ coinText(seller.totalCoins) }} 果贸币</b>
            </div>
            <div v-for="line in seller.lines" :key="line.key" class="quote-seller">
              <span class="quote-flower-identity">
                <FruitImage :fruit-id="line.flowerId" :size="24" />
                {{ flowerLabel(line.flowerId, line.flowerName) }}
              </span>
              <span>{{ coinText(line.pricePerGroup) }} 果贸币 / 组 × {{ line.groups }} 组</span>
              <b>{{ coinText(line.totalCoins) }} 果贸币</b>
            </div>
          </section>
          <p class="muted">
            同一卖家的水果合并展示，交割与结算仍按每笔实际成交记录核对；交易期间不中断日常挂机。
          </p>
          <p v-if="quote.status === 'quoted'" class="quote-notice">
            报价有效时已预留匹配卖家。确认后果贸币暂时托管；正常交割按双边成交凭据结算。顶号后核对30秒仍无法确认的本轮款项，买家顶号付卖家，卖家顶号退买家；双方均顶号时以系统最先检测到的顶号方为准。卖家已成功上架后若买家游戏金币不足，同样按本轮单价向卖家赔付果贸币，未上架部分退款。
          </p>
        </template>
      </div>
      <div class="quote-actions">
        <div v-if="cartOpen" class="quote-buttons">
          <button type="button" class="button" @click="closeCheckout">继续选果</button>
          <button
            type="button"
            class="button primary"
            :disabled="busy || locked || !settings?.enabled || !validCart || goldShortage > 0"
            @click="openCheckout"
          >
            去结算
          </button>
        </div>
        <div v-else-if="priceReview && !intent" class="quote-buttons">
          <button type="button" class="button" :disabled="busy" @click="dismissPriceReview">
            暂不调整
          </button>
          <button
            type="button"
            class="button primary"
            :disabled="busy || !canQuote"
            @click="confirmPriceReview"
          >
            {{ priceReviewIncrease ? '同意加价并重新报价' : '按当前价格重新报价' }}
          </button>
        </div>
        <div v-else-if="!quote || (!liveQuote && !intent)" class="quote-buttons">
          <button type="button" class="button" :disabled="busy || !!intent" @click="closeCheckout">
            继续选果
          </button>
          <button
            type="button"
            class="button primary"
            :disabled="busy || !!intent || !canQuote"
            @click="requestQuote(false)"
          >
            {{ busy ? '正在匹配卖家…' : '获取真实报价' }}
          </button>
        </div>
        <template v-else-if="quote">
          <p v-if="locallyExpired" class="quote-expired">
            报价已过期，正在核对释放状态。不可确认购买。
          </p>
          <p
            v-else-if="quote.status === 'quoted'"
            class="quote-countdown"
            :class="{ urgent: remainingSeconds <= 10 }"
          >
            报价 {{ remainingSeconds }} 秒后过期{{ remainingSeconds <= 10 ? '，即将失效！' : '' }}
          </p>
          <div class="quote-buttons">
            <button
              class="button"
              :disabled="busy || confirming || !!intent?.remove"
              @click="cancelQuote()"
            >
              取消报价
            </button>
            <button
              class="button primary"
              :disabled="busy || !canConfirm"
              @click="confirmQuote(false)"
            >
              {{
                busy
                  ? '正在处理…'
                  : quote.matchedGroups < quote.requestedGroups
                    ? '确认仅购买 ' + quote.matchedGroups + ' 组'
                    : '确认购买'
              }}
            </button>
          </div>
          <div v-if="intent?.remove" class="quote-notice">
            <p>移除结果待核对，确认购买已暂停。</p>
            <button class="button" :disabled="busy" @click="recover">查询移除结果</button>
            <button
              class="button"
              :disabled="busy || locallyExpired || quote.status !== 'quoted'"
              @click="retryRemoval"
            >
              使用原标识重试移除
            </button>
          </div>
          <button v-if="confirming" class="button full-width" :disabled="busy" @click="recover">
            确认结果待核对，查询原订单
          </button>
          <button
            v-if="confirming && quote.status === 'quoted' && !locallyExpired"
            class="button full-width"
            :disabled="busy || !tradingEnabled"
            @click="confirmQuote(true)"
          >
            使用原标识继续确认
          </button>
        </template>
      </div>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import TradeEligibilityChecks from './TradeEligibilityChecks.vue'
import MarketAccountSelect from './MarketAccountSelect.vue'
import FruitImage from './FruitImage.vue'
import {
  FRUIT_ORIGINS,
  FRUIT_QUALITIES,
  FRUIT_RACE_SCORES,
  fruitCatalogMetadata,
  fruitGoldPerGroup,
  fruitQualityLabel,
  matchesFruitOrigin,
  type FruitOriginFilter,
} from '../utils/fruitCatalog'
import type { PriceHistoryTarget } from '../utils/flowerPriceHistory'
import {
  BUYER_MAX_CONCURRENT_ORDERS,
  GROUP_SIZE,
  coinText,
  marketTradingEnabled,
  integerInput,
  validateFlowerInventory,
  marketData,
  marketError,
  marketCultivatedIds,
  isUnknownWrite,
  isMarketId,
  terminalOrder,
  type MarketAccount,
  type MarketSettings,
  type MarketWallet,
  type MarketInventory,
  type TradeEligibility,
} from '../utils/flowerMarket'
import {
  MAX_QUOTE_FLOWERS,
  MAX_EXISTING_QUOTE_FLOWERS,
  MAX_GROUPS_PER_FLOWER,
  groupQuoteSellers,
  parseQuotePriceReview,
  type QuotePriceReview,
  type MarketClient,
  type FlowerCatalog,
  type CatalogFlower,
  type FlowerQuote,
  type FlowerCheckout,
} from '../utils/flowerQuote'

const props = defineProps<{
  api: MarketClient
  active: () => boolean
  ownerId: number
  accounts: MarketAccount[]
  settings: MarketSettings | null
  wallet: MarketWallet | null
  name: (id: number, platform?: number, fallbackName?: string) => string
  visible: boolean
  blocked?: boolean
}>()

const emit = defineEmits<{
  'checkout-open': [checkout: FlowerCheckout]
  'checkout-updated': [checkout: FlowerCheckout]
  changed: [urgent?: boolean]
  history: [target: PriceHistoryTarget]
}>()

type CartItem = {
  flowerId: number
  flowerName: string
  groups: number
  basePricePerGroup: number
  maxPricePerGroup?: number
}

type Intent = {
  ownerId: number
  requestId: string
  body: {
    accountId: number
    items: {
      flowerId: number
      groups: number
      basePricePerGroup: number
      maxPricePerGroup?: number
    }[]
    extraPricePerGroup: number
    settingsVersion: number
    priceReview?: boolean
  }
  quoteId?: string
  confirmRequestId?: string
  confirmVersion?: number
  checkoutId?: string
  removedFlowerIds?: number[]
  remove?: { requestId: string; flowerIds: number[]; version: number }
}

const accountId = ref(0)
const ready = ref(false)
const catalog = ref<CatalogFlower[]>([])
const catalogLoading = ref(false)
const catalogError = ref('')
const cart = ref<Record<number, CartItem>>({})
const search = ref('')
const extraPrice = ref(0)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const checkoutOpen = ref(false)
const cartOpen = ref(false)
const quote = ref<FlowerQuote | null>(null)
const checkout = ref<FlowerCheckout | null>(null)
const intent = ref<Intent | null>(null)
const notFound = ref(false)
const storageBlocked = ref(false)
const clock = ref(0)
const readingCheckout = ref(false)
const readingQuote = ref(false)
const checks = ref<InstanceType<typeof TradeEligibilityChecks> | null>(null)
const quoteReadError = ref('')
const checkoutReadError = ref('')
const priceReview = ref<(QuotePriceReview & { cartKey: string }) | null>(null)

const selectedPlatform = computed(() => props.accounts.find((a) => a.id === accountId.value)?.platform)

const priceReviewKey = () =>
  JSON.stringify({
    accountId: accountId.value,
    settingsVersion: props.settings?.version,
    extra: extraPrice.value,
    items: cartItems.value
      .map(({ flowerId, groups, basePricePerGroup, maxPricePerGroup }) => ({
        flowerId,
        groups,
        basePricePerGroup,
        maxPricePerGroup,
      }))
      .sort((a, b) => a.flowerId - b.flowerId),
  })
const priceReviewEstimate = computed(() =>
  (priceReview.value?.items ?? [])
    .reduce(
      (n, item) =>
        n + item.tiers.reduce((sum, tier) => sum + BigInt(tier.pricePerGroup) * BigInt(tier.groups), 0n),
      0n,
    )
    .toString(),
)
const priceReviewMaximum = computed(() =>
  (priceReview.value?.items ?? [])
    .reduce((n, item) => n + BigInt(item.maxPricePerGroup) * BigInt(item.requestedGroups), 0n)
    .toString(),
)
const priceReviewIncrease = computed(
  () => !!priceReview.value?.items.some((item) => item.maxPricePerGroup > item.previousMaxPrice),
)

// 只读恢复不清除确认/取消等未知写入结果，避免将尚未裁定的交易显示成成功。
const displayError = computed(() => error.value || quoteReadError.value || checkoutReadError.value)
let quoteReadGeneration = 0
let confirmationFailure: { quoteId: string; message: string } | null = null
function invalidateQuoteRead() {
  quoteReadGeneration++
  readingQuote.value = false
  quoteReadError.value = ''
}
watch(
  () => quote.value?.id,
  () => {
    invalidateQuoteRead()
    confirmationFailure = null
  },
  { flush: 'sync' },
)
watch(
  accountId,
  () => {
    invalidateQuoteRead()
    checkoutReadError.value = ''
  },
  { flush: 'sync' },
)

let alive = true
let generation = 0
let timer: ReturnType<typeof setInterval> | undefined
let expiryChecked = ''
let serverAnchor = 0
let monoAnchor = 0
let checkoutPoll = 0
let quotePoll = 0
let catalogRefreshAfter = 0
let catalogAccountId = 0
let catalogRetryAfter = 0
let catalogRetryCount = 0
let catalogRetryPreserveFeedback = false
const storeKey = `flower-market-quote:${props.ownerId}`
const verifyingQuoteId = ref('')
const pendingCheckoutOpen = ref('')
let acknowledgedCheckoutId = ''

const active = () => alive && props.active()
const readEligibility = (id: number) =>
  props.api.get(`/api/flower-market/accounts/${id}/eligibility`, { handleErrorLocally: true })
const cartItems = computed(() => Object.values(cart.value))
const requestedGroups = computed(() => cartItems.value.reduce((s, r) => s + r.groups, 0))
const estimate = computed(() =>
  cartItems.value
    .reduce((s, r) => s + BigInt(r.basePricePerGroup) * BigInt(r.groups), 0n)
    .toString(),
)
const extraValid = computed(
  () =>
    Number.isSafeInteger(extraPrice.value) &&
    extraPrice.value >= 0 &&
    extraPrice.value <= 50_000_000_000,
)
const maxEstimate = computed(() =>
  extraValid.value
    ? cartItems.value
        .reduce(
          (sum, item) =>
            sum + BigInt(item.maxPricePerGroup ?? item.basePricePerGroup + extraPrice.value) * BigInt(item.groups),
          0n,
        )
        .toString()
    : null,
)
const buyerEligibility = ref<TradeEligibility | null>(null)
function onBuyerEligibility(id: number, value: TradeEligibility | null) {
  if (id === accountId.value) buyerEligibility.value = value
}
watch(
  accountId,
  () => {
    buyerEligibility.value = null
  },
  { flush: 'sync' },
)
const groupSize = computed(() =>
  Number.isSafeInteger(props.settings?.groupSize) && props.settings!.groupSize > 0
    ? props.settings!.groupSize
    : GROUP_SIZE,
)
function flowerGroupGold(flowerId: number): number | null {
  return fruitGoldPerGroup(flowerId, groupSize.value)
}
const buyerGold = computed<number | null>(() => {
  const gold =
    buyerEligibility.value?.accountId === accountId.value
      ? buyerEligibility.value.resources?.gold
      : null
  return typeof gold === 'number' && Number.isSafeInteger(gold) && gold >= 0 ? gold : null
})
const cartGoldCost = computed(() =>
  cartItems.value.reduce(
    (sum, item) => sum + (flowerGroupGold(item.flowerId) ?? 0) * item.groups,
    0,
  ),
)
const goldShortage = computed(() =>
  buyerGold.value !== null && cartGoldCost.value > buyerGold.value
    ? cartGoldCost.value - buyerGold.value
    : 0,
)
watch(
  priceReviewKey,
  () => {
    priceReview.value = null
  },
  { flush: 'sync' },
)
watch(
  extraPrice,
  () => {
    if (!intent.value) {
      for (const item of cartItems.value) {
        const { maxPricePerGroup: _unused, ...rest } = item
        void _unused
        cart.value[item.flowerId] = rest
      }
    }
  },
  { flush: 'sync' },
)

const quality = ref(0)
const raceScore = ref(0)
const origin = ref<FruitOriginFilter>('')
const buyerInventory = ref<MarketInventory | null>(null)
const inventoryLoading = ref(false)
const inventoryError = ref('')
const lowStockFirst = ref(false)
const cultivatedLowStock = ref(false)
let inventoryGeneration = 0
let inventoryDeadline = 0
let inventoryWallDeadline = 0
const inventoryRequests = new Map<number, { started: number; promise: Promise<any> }>()

const inventoryReady = computed(
  () => buyerInventory.value?.accountId === accountId.value && !!buyerInventory.value,
)
const buyerCounts = computed(
  () => new Map(buyerInventory.value?.flowers.map((row) => [row.id, row.count]) ?? []),
)
const cultivatedIds = computed(() => marketCultivatedIds(buyerInventory.value))
const cultivationReady = computed(() => inventoryReady.value && cultivatedIds.value !== null)

function toggleInventoryFilter(cultivated: boolean) {
  if (cultivated) {
    cultivatedLowStock.value = !cultivatedLowStock.value
    lowStockFirst.value = false
  } else {
    lowStockFirst.value = !lowStockFirst.value
    cultivatedLowStock.value = false
  }
}

const inventoryHint = computed(() => {
  if (!accountId.value) return '选择买家角色后查看自己的水果库存。'
  if (inventoryLoading.value) return '正在读取我的库存…'
  if (inventoryError.value) return inventoryError.value
  if (!inventoryReady.value) return '我的库存待同步，请刷新库存。'
  const time = new Date(buyerInventory.value!.snapshotAt).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour12: false,
  })
  return `库存更新于 ${time}；脚本约每10分钟同步，实际数量可能变化。`
})

// 只有完整且有效的本角色快照中缺少的水果才是 0，读取失败不能推断为缺货。
function buyerStock(id: number): number | null {
  return inventoryReady.value ? (buyerCounts.value.get(id) ?? 0) : null
}
function buyerStockText(id: number) {
  const count = buyerStock(id)
  return count === null ? '我的库存：待同步' : `我的库存：${count.toLocaleString('zh-CN')} 个`
}
function cancelInventoryRead() {
  inventoryGeneration++
  inventoryLoading.value = false
}
function clearBuyerInventory(message = '') {
  cancelInventoryRead()
  buyerInventory.value = null
  inventoryDeadline = 0
  inventoryWallDeadline = 0
  inventoryError.value = message
}
function expireBuyerInventory() {
  if (
    buyerInventory.value &&
    (performance.now() >= inventoryDeadline || Date.now() >= inventoryWallDeadline)
  ) {
    clearBuyerInventory('库存快照已过期，请等待脚本同步后刷新库存。')
  }
}

async function loadBuyerInventory() {
  if (!active() || !props.visible || document.hidden || !accountId.value || inventoryLoading.value) {
    return
  }
  clearBuyerInventory()
  const id = accountId.value
  const run = inventoryGeneration
  inventoryLoading.value = true
  const current = () =>
    active() && props.visible && !document.hidden && accountId.value === id && run === inventoryGeneration
  try {
    // 短暂切标签/切回角色仍复用在途读取；完成即移除，不跨身份缓存库存。
    let request = inventoryRequests.get(id)
    if (!request) {
      request = {
        started: performance.now(),
        promise: props.api.get(`/api/flower-market/accounts/${id}/inventory`, {
          handleErrorLocally: true,
        }),
      }
      inventoryRequests.set(id, request)
      void request.promise.then(
        () => inventoryRequests.delete(id),
        () => inventoryRequests.delete(id),
      )
    }
    const data = marketData<MarketInventory>(await request.promise)
    if (!current()) return
    const remaining = validateFlowerInventory(data, id, performance.now() - request.started)
    inventoryDeadline = performance.now() + remaining
    inventoryWallDeadline = Date.now() + remaining
    buyerInventory.value = data
    catalogPage.value = 1
  } catch (cause) {
    if (current()) {
      inventoryError.value = '我的库存读取失败：' + marketError(cause).replace(/卖家/g, '买家')
    }
  } finally {
    if (run === inventoryGeneration) inventoryLoading.value = false
  }
}

function resumeBuyerInventory() {
  if (!props.visible || document.hidden) {
    cancelInventoryRead()
    return
  }
  expireBuyerInventory()
  if (!buyerInventory.value && !inventoryError.value) void loadBuyerInventory()
}

watch(
  accountId,
  () => {
    clearBuyerInventory()
    lowStockFirst.value = false
    cultivatedLowStock.value = false
    resumeBuyerInventory()
  },
  { flush: 'sync' },
)

const CATALOG_PAGE_SIZE = 20
const catalogPage = ref(1)
const catalogToolbar = ref<HTMLElement | null>(null)
const catalogRows = computed(() =>
  catalog.value.map((row) => ({ ...row, ...fruitCatalogMetadata(row.flowerId) })),
)
const filtered = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()
  const rows = catalogRows.value.filter(
    (row) =>
      matchesFruitOrigin(row.flowerId, origin.value) &&
      (!cultivatedLowStock.value || (cultivationReady.value && cultivatedIds.value!.has(row.flowerId))) &&
      (!quality.value || row.quality === quality.value) &&
      (!raceScore.value || row.raceScore === raceScore.value) &&
      `${flowerLabel(row.flowerId, row.flowerName)} ${row.flowerId}`
        .toLocaleLowerCase()
        .includes(query),
  )
  return (lowStockFirst.value || cultivatedLowStock.value) && inventoryReady.value
    ? rows.sort((a, b) => buyerStock(a.flowerId)! - buyerStock(b.flowerId)!)
    : rows
})
// 先对完整同渠道目录筛选，最后分页；购物车不依赖当前可见页。
const catalogPageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / CATALOG_PAGE_SIZE)))
const pagedCatalog = computed(() =>
  filtered.value.slice(
    (catalogPage.value - 1) * CATALOG_PAGE_SIZE,
    catalogPage.value * CATALOG_PAGE_SIZE,
  ),
)
watch([search, origin, quality, raceScore, accountId, lowStockFirst, cultivatedLowStock], () => {
  catalogPage.value = 1
})
watch(catalogPageCount, (count) => {
  catalogPage.value = Math.min(catalogPage.value, count)
})
async function changeCatalogPage(page: number) {
  if (!Number.isSafeInteger(page) || page < 1 || page > catalogPageCount.value) return
  catalogPage.value = page
  await nextTick()
  catalogToolbar.value?.scrollIntoView({ block: 'start', behavior: 'auto' })
}
function clearFilters() {
  origin.value = ''
  quality.value = 0
  raceScore.value = 0
  search.value = ''
  lowStockFirst.value = false
  cultivatedLowStock.value = false
}

const remainingSeconds = computed(() =>
  quote.value ? Math.max(0, Math.ceil((quote.value.expiresAt - clock.value) / 1000)) : 0,
)
const locallyExpired = computed(
  () => ['holding', 'quoted'].includes(quote.value?.status ?? '') && remainingSeconds.value === 0,
)
const liveQuote = computed(() =>
  ['holding', 'quoted', 'confirming'].includes(quote.value?.status ?? ''),
)
const confirming = computed(
  () => !!intent.value?.confirmRequestId || quote.value?.status === 'confirming',
)
const canCancelPendingRequest = computed(
  () =>
    !!intent.value &&
    !quote.value &&
    !checkout.value &&
    !intent.value.confirmRequestId &&
    !intent.value.checkoutId,
)
const tradingEnabled = computed(() => marketTradingEnabled(props.settings))
const locked = computed(
  () =>
    !tradingEnabled.value ||
    props.blocked ||
    storageBlocked.value ||
    busy.value ||
    !!intent.value ||
    liveQuote.value ||
    (!!checkout.value && !checkoutDone.value),
)
const showCart = computed(
  () =>
    props.visible &&
    active() &&
    cartItems.value.length > 0 &&
    !cartOpen.value &&
    !checkoutOpen.value &&
    !liveQuote.value &&
    !intent.value,
)
const validCart = computed(
  () =>
    cartItems.value.length > 0 &&
    cartItems.value.length <= MAX_QUOTE_FLOWERS &&
    cartItems.value.every((row) => integerInput(row.groups) && row.groups <= MAX_GROUPS_PER_FLOWER),
)
const canQuote = computed(
  () =>
    !catalogLoading.value &&
    !catalogError.value &&
    !props.blocked &&
    !storageBlocked.value &&
    tradingEnabled.value &&
    !!accountId.value &&
    validCart.value &&
    extraValid.value &&
    goldShortage.value === 0,
)
const canEditQuote = computed(
  () =>
    quote.value?.status === 'quoted' &&
    !locallyExpired.value &&
    !confirming.value &&
    !intent.value?.remove,
)
const canConfirm = computed(
  () =>
    tradingEnabled.value &&
    canEditQuote.value &&
    !verificationOpen.value &&
    quote.value!.matchedGroups > 0,
)
const verificationOpen = computed(
  () =>
    !!quote.value &&
    (quote.value.status === 'holding' || verifyingQuoteId.value === quote.value.id) &&
    !checkout.value &&
    !confirming.value,
)
const verificationSuccess = computed(
  () => quote.value?.status === 'quoted' && !locallyExpired.value,
)
const verificationFailed = computed(
  () => locallyExpired.value || ['expired', 'cancelled'].includes(quote.value?.status ?? ''),
)
const verificationFailure = computed(() =>
  locallyExpired.value || quote.value?.status === 'expired'
    ? '核对或报价已超时，无法继续购买。请重新获取报价，角色占用由后台释放。'
    : quote.value?.message || '本次核对已取消，请返回结算重新获取报价。',
)
const participants = computed<NonNullable<FlowerQuote['verification']>['participants']>(() => {
  const rows = quote.value?.verification?.participants
  return Array.isArray(rows) && rows.length
    ? rows
    : [{ key: 'all', label: '买卖双方', status: 'checking' as const }]
})
const readyParticipants = computed(
  () => participants.value.filter((role) => role.status === 'ready').length,
)
const failedParticipants = computed(() =>
  participants.value.filter((role) => role.status === 'failed'),
)

async function finishVerification() {
  if (busy.value || (!verificationSuccess.value && !verificationFailed.value)) return
  if (verificationFailed.value && liveQuote.value) {
    await cancelQuote()
    return
  }
  verifyingQuoteId.value = ''
}

const checkoutDone = computed(() => !!checkout.value && terminalOrder(checkout.value.status))
const quoteSellers = computed(() => groupQuoteSellers(quote.value))
const quoteStatus = computed(() =>
  quote.value?.status === 'expired' || locallyExpired.value
    ? '已过期'
    : quote.value?.status === 'cancelled'
      ? '已取消'
      : quote.value?.status === 'confirmed'
        ? '已确认'
        : quote.value?.status === 'holding'
          ? '正在预留'
          : quote.value?.status === 'confirming'
            ? '正在确认'
            : '待确认',
)

function flowerLabel(id: number, name?: string) {
  return props.name(id, selectedPlatform.value, name)
}

function sellerLabel(server: number, name: string) {
  const chars = Array.from(String(name || '果友'))
  if (chars[chars.length - 1] !== '*') chars[chars.length - 1] = '*'
  const masked = chars.join('')
  return /^s\d+\./i.test(masked) ? masked : `s${server}.${masked}`
}

function saveIntent(value: Intent | null, required = false) {
  try {
    if (value) sessionStorage.setItem(storeKey, JSON.stringify(value))
    else sessionStorage.removeItem(storeKey)
  } catch {
    if (required) {
      throw Object.assign(
        new Error('无法保存待核对请求，操作尚未发出。请确认浏览器会话存储可用。'),
        { localOnly: true },
      )
    }
    notice.value = '会话存储更新失败，请保留当前页面，按原请求核对结果。'
  }
  intent.value = value
}

function setQuantity(
  row: Pick<CatalogFlower, 'flowerId' | 'flowerName' | 'minPricePerGroup'>,
  groups: number,
) {
  if (locked.value) return
  const prior = cart.value[row.flowerId]?.groups || 0
  let count = Number.isSafeInteger(groups)
    ? Math.max(0, Math.min(MAX_GROUPS_PER_FLOWER, groups))
    : prior
  if (count > 0 && !prior && cartItems.value.length >= MAX_QUOTE_FLOWERS) {
    notice.value = `一次最多选择 ${MAX_QUOTE_FLOWERS} 种水果，请先结算或移除部分水果。`
    return
  }
  const price = cart.value[row.flowerId]?.basePricePerGroup ?? Number(row.minPricePerGroup)
  if (!Number.isSafeInteger(price) || price < 1) return
  const unitGold = flowerGroupGold(row.flowerId)
  if (count > prior && buyerGold.value !== null && unitGold !== null && unitGold > 0) {
    const otherGold = cartItems.value
      .filter((i) => i.flowerId !== row.flowerId)
      .reduce((sum, i) => sum + (flowerGroupGold(i.flowerId) ?? 0) * i.groups, 0)
    const maxByGold = Math.floor(Math.max(0, buyerGold.value - otherGold) / unitGold)
    if (count > maxByGold) {
      const target = Math.max(prior <= maxByGold ? maxByGold : prior, 0)
      notice.value = `游戏金币不足：${flowerLabel(row.flowerId, row.flowerName)} 每组需 ${coinText(String(unitGold))} 金币，当前可用 ${coinText(String(buyerGold.value))} 金币，本项最多可买 ${maxByGold} 组。`
      count = target <= prior && prior > maxByGold ? prior : Math.min(count, maxByGold)
      if (count === prior) return
    }
  }
  if (count === 0) delete cart.value[row.flowerId]
  else {
    cart.value[row.flowerId] = {
      flowerId: row.flowerId,
      flowerName: row.flowerName,
      groups: count,
      basePricePerGroup: price,
    }
  }
}

function setCartQuantity(item: CartItem, groups: number) {
  setQuantity(
    catalog.value.find((row) => row.flowerId === item.flowerId) ?? {
      flowerId: item.flowerId,
      flowerName: item.flowerName,
      minPricePerGroup: String(item.basePricePerGroup),
    },
    groups,
  )
}

function clearCart() {
  if (!locked.value) cart.value = {}
}

function openCart() {
  if (busy.value || !showCart.value) return
  cartOpen.value = true
}

function openCheckout() {
  if (!active() || !props.visible || locked.value || !props.settings?.enabled || !validCart.value) {
    return
  }
  if (goldShortage.value > 0) {
    notice.value = `游戏金币不足：当前可用 ${coinText(String(buyerGold.value ?? 0))} 金币，本单共需 ${coinText(String(cartGoldCost.value))} 金币，请减少购买组数后再试。`
    cartOpen.value = true
    return
  }
  cartOpen.value = false
  verifyingQuoteId.value = ''
  checkoutOpen.value = true
}

async function loadCatalog(preserveFeedback = false, retry = false) {
  catalogRefreshAfter = 0
  catalogRetryAfter = 0
  if (!retry) catalogRetryCount = 0
  const run = ++generation
  const id = accountId.value
  // 同角色刷新保留列表，切换角色清空；失败不冒充空目录，也不清购物车。
  if (catalogAccountId !== id) {
    catalog.value = []
    catalogAccountId = id
  }
  if (!preserveFeedback) error.value = ''
  catalogError.value = ''
  catalogLoading.value = false
  if (!id || !active()) return
  catalogLoading.value = true
  try {
    const data = marketData<FlowerCatalog>(
      await props.api.get('/api/flower-market/catalog', {
        params: { accountId: id },
        handleErrorLocally: true,
      }),
    )
    if (!active() || run !== generation) return
    if (data.accountId !== id || !Array.isArray(data.items)) {
      throw new Error('在售水果返回异常，请刷新')
    }
    catalog.value = data.items
    catalogPage.value = 1
    if (preserveFeedback) {
      notice.value = '在售列表已更新，已选水果仍保留在购物车中；请核对后重试。'
    }
  } catch (e) {
    if (active() && run === generation) {
      catalogError.value = '在售列表更新失败：' + marketError(e)
      if (preserveFeedback) notice.value = ''
      // 仅生成竞争有限重试两次，复用原计时器；不重发报价、不持续轮询目录。
      if ((e as any).response?.data?.code === 'CATALOG_BUSY' && catalogRetryCount < 2) {
        catalogRetryAfter = performance.now() + [2000, 5000][catalogRetryCount++]
        catalogRetryPreserveFeedback = preserveFeedback
        catalogError.value += '；正在等待目录生成后重试。'
      }
    }
  } finally {
    if (active() && run === generation) catalogLoading.value = false
  }
}

function acceptQuote(data: FlowerQuote) {
  if (
    !isMarketId(data.id) ||
    data.accountId !== accountId.value ||
    !Array.isArray(data.items) ||
    !Number.isFinite(data.serverTime) ||
    !Number.isFinite(data.expiresAt) ||
    !Number.isSafeInteger(data.version) ||
    data.version < 0 ||
    !['holding', 'quoted', 'confirming', 'expired', 'cancelled', 'confirmed', 'completed'].includes(
      data.status,
    )
  ) {
    throw new Error('报价数据异常，请查询原报价核对')
  }
  if (quote.value?.id === data.id && data.version < quote.value.version) return
  if (data.status === 'holding') verifyingQuoteId.value = data.id
  if (data.status === 'cancelled' && intent.value?.remove) {
    for (const id of intent.value.remove.flowerIds) delete cart.value[id]
  }
  quote.value = data
  serverAnchor = data.serverTime
  monoAnchor = performance.now()
  clock.value = serverAnchor
  expiryChecked = ''
  notFound.value = false
  if (['holding', 'quoted', 'confirming'].includes(data.status)) {
    if (intent.value) {
      let next = { ...intent.value, quoteId: data.id }
      if (
        next.remove &&
        data.version > next.remove.version &&
        next.remove.flowerIds.every((id) => !data.items.some((item) => item.flowerId === id))
      ) {
        for (const id of next.remove.flowerIds) delete cart.value[id]
        const { remove, ...rest } = next
        next = {
          ...rest,
          removedFlowerIds: [...new Set([...(rest.removedFlowerIds ?? []), ...remove.flowerIds])],
        }
        notice.value = '水果已从报价移除，对应预留已释放，请核对剩余数量和总额。'
      }
      saveIntent(next)
    }
    cartOpen.value = false
    checkoutOpen.value = true
  } else if (['confirmed', 'completed'].includes(data.status)) {
    if (intent.value) {
      saveIntent({ ...intent.value, quoteId: data.id, checkoutId: data.checkoutId || data.id })
    }
    void readCheckout(data.checkoutId || data.id)
  } else if (['expired', 'cancelled'].includes(data.status)) {
    // 权威终态已经解决原请求；普通 holding/quoted 读取成功不能清除未知确认/取消错误。
    saveIntent(null)
    // 权威取消结果优先展示持久原因；旧 API 无 message 时保留本报价明确的确认拒绝。
    error.value =
      typeof data.message === 'string' && data.message.trim()
        ? data.message
        : data.status === 'cancelled' && confirmationFailure?.quoteId === data.id
          ? confirmationFailure.message
          : ''
    notice.value =
      data.status === 'expired'
        ? '报价已过期，预留卖家已释放。请重新获取报价。'
        : '报价已取消，预留卖家已释放。'
  }
}

async function requestQuote(retry: boolean) {
  if (busy.value || !active() || !tradingEnabled.value || (!retry && !canQuote.value)) return
  if (!retry && priceReview.value) return
  let submitted: Intent | null = null
  busy.value = true
  invalidateQuoteRead()
  error.value = ''
  notice.value = ''
  try {
    if (!retry) {
      if (intent.value || !active()) return
      if (!(await checks.value?.refresh()) || !active()) {
        error.value = '买家交易条件未通过，请关闭结算窗口查看好友、果市和好友位检查结果。'
        return
      }
      if (goldShortage.value > 0) {
        error.value = `买家游戏金币不足：当前可用 ${coinText(String(buyerGold.value ?? 0))} 金币，本单共需 ${coinText(String(cartGoldCost.value))} 金币（差 ${coinText(String(goldShortage.value))}），请减少购买组数或补充游戏金币后再试。`
        return
      }
      if (!tradingEnabled.value) {
        error.value = '果市暂未开放新交易'
        return
      }
      quote.value = null
      checkout.value = null
      expiryChecked = ''
      saveIntent(
        {
          ownerId: props.ownerId,
          requestId: crypto.randomUUID(),
          body: {
            accountId: accountId.value,
            items: cartItems.value.map(
              ({ flowerId, groups, basePricePerGroup, maxPricePerGroup }) => ({
                flowerId,
                groups,
                basePricePerGroup,
                ...(maxPricePerGroup === undefined ? {} : { maxPricePerGroup }),
              }),
            ),
            extraPricePerGroup: extraPrice.value,
            settingsVersion: props.settings!.version,
            priceReview: true,
          },
        },
        true,
      )
    }
    const original = intent.value
    if (!original || !active() || !tradingEnabled.value) return
    submitted = original
    const data = marketData<FlowerQuote>(
      await props.api.post(
        '/api/flower-market/quotes',
        { ...original.body, requestId: original.requestId },
        { handleErrorLocally: true },
      ),
    )
    if (active() && intent.value?.requestId === original.requestId) acceptQuote(data)
  } catch (e) {
    if (
      !active() ||
      (submitted &&
        (intent.value?.requestId !== submitted.requestId ||
          accountId.value !== submitted.body.accountId))
    ) {
      return
    }
    error.value = marketError(e)
    const code = (e as any).response?.data?.code
    if ((e as any).response?.status === 409 && code === 'PRICE_REVIEW_REQUIRED' && submitted) {
      // 重试未知原请求不能证明前一次在途请求未预留。
      if (retry) {
        error.value = '本次重试发现价格变化；原请求结果仍需核对，请查询或取消原报价后再调整价格。'
        return
      }
      try {
        const proposal = parseQuotePriceReview((e as any).response.data.priceReview, submitted.body)
        saveIntent(null)
        quote.value = null
        priceReview.value = { ...proposal, cartKey: priceReviewKey() }
        catalogRefreshAfter = 0
        error.value = ''
        notice.value = ''
      } catch (invalid) {
        error.value = marketError(invalid)
      }
    } else if (!isUnknownWrite(e)) {
      saveIntent(null)
      if (['NO_MATCH', 'RATE_CHANGED'].includes(code)) {
        catalogRefreshAfter = performance.now() + 5100
        notice.value = '交易条件已变化，正在更新在售列表；已选水果仍保留在购物车中。'
      }
      if (code === 'TRADE_REQUIREMENTS_NOT_MET') await checks.value?.refresh()
    } else {
      error.value += '；报价结果待核对，请查询原请求。'
    }
  } finally {
    if (active()) busy.value = false
  }
}

async function confirmPriceReview() {
  const proposal = priceReview.value
  if (!proposal || !active() || !props.visible || busy.value || intent.value || !tradingEnabled.value) {
    return
  }
  if (proposal.cartKey !== priceReviewKey() || proposal.accountId !== accountId.value) {
    priceReview.value = null
    error.value = '购物车已变化，请重新获取报价。'
    return
  }
  const next = { ...cart.value }
  for (const item of proposal.items) {
    next[item.flowerId] = {
      ...next[item.flowerId]!,
      basePricePerGroup: item.currentMinPrice ?? item.originalMinPrice,
      maxPricePerGroup: item.maxPricePerGroup,
    }
  }
  priceReview.value = null
  cart.value = next
  await requestQuote(false)
}

function dismissPriceReview() {
  if (!busy.value) {
    priceReview.value = null
    notice.value = '已保留购物车和原价格，可调整数量或继续选果。'
  }
}

async function recover() {
  if (!intent.value || busy.value || !active()) return
  busy.value = true
  invalidateQuoteRead()
  error.value = ''
  const original = intent.value
  try {
    if (original.checkoutId) {
      await readCheckout(original.checkoutId)
    } else {
      const data = marketData<FlowerQuote>(
        await props.api.get(
          original.quoteId
            ? '/api/flower-market/quotes/' + original.quoteId
            : '/api/flower-market/quotes/requests/' + original.requestId,
          { handleErrorLocally: true },
        ),
      )
      if (active() && intent.value?.requestId === original.requestId) {
        acceptQuote(data)
        if (data.status === 'quoted' && original.confirmRequestId && intent.value) {
          saveIntent({ ...intent.value, confirmRequestId: original.confirmRequestId })
          error.value = '确认结果尚未受理，可使用原标识继续确认。'
        }
      }
    }
  } catch (e) {
    if (active()) {
      error.value = marketError(e) + '；原请求仍保留。'
      notFound.value = (e as any).response?.status === 404 && !original.quoteId
    }
  } finally {
    if (active()) busy.value = false
  }
}

async function cancelPendingRequest() {
  if (!canCancelPendingRequest.value || busy.value || !active()) return
  const original = intent.value!
  busy.value = true
  invalidateQuoteRead()
  error.value = ''
  notice.value = ''
  const current = () =>
    active() &&
    intent.value?.requestId === original.requestId &&
    accountId.value === original.body.accountId
  try {
    const data = marketData<FlowerQuote>(
      await props.api.post(
        `/api/flower-market/quotes/requests/${original.requestId}/cancel`,
        { accountId: original.body.accountId },
        { handleErrorLocally: true },
      ),
    )
    if (!current()) return
    if (data.requestId !== original.requestId || (original.quoteId && data.id !== original.quoteId)) {
      throw new Error('报价编号不一致，请继续查询原报价。')
    }
    acceptQuote(data)
    if (['cancelled', 'expired'].includes(data.status)) {
      quote.value = null
      notFound.value = false
      verifyingQuoteId.value = ''
      checkoutOpen.value = false
      cartOpen.value = false
      notice.value = '本次报价已取消，可继续选果。已选水果仍保留在购物车中。'
      void loadCatalog()
      void checks.value?.refresh()
    } else {
      notice.value = '原请求已进入购买确认，正在恢复原订单进度。'
    }
  } catch (e) {
    if (current()) error.value = marketError(e) + '；取消结果待核对，请查询原报价或再次取消。'
  } finally {
    if (active()) busy.value = false
  }
}

async function confirmQuote(retry: boolean) {
  if (!tradingEnabled.value) return
  if (
    !quote.value ||
    !intent.value ||
    busy.value ||
    !active() ||
    (!retry && !canConfirm.value) ||
    (retry &&
      (!confirming.value ||
        locallyExpired.value ||
        quote.value.status !== 'quoted' ||
        !!intent.value.remove))
  ) {
    return
  }
  const confirmingId = quote.value.id
  busy.value = true
  invalidateQuoteRead()
  error.value = ''
  confirmationFailure = null
  try {
    const original = {
      ...intent.value,
      confirmRequestId: intent.value.confirmRequestId || crypto.randomUUID(),
      confirmVersion: intent.value.confirmVersion ?? quote.value.version,
    }
    saveIntent(original, true)
    const data = marketData<FlowerCheckout | FlowerQuote>(
      await props.api.post(
        `/api/flower-market/quotes/${quote.value.id}/confirm`,
        {
          requestId: original.confirmRequestId,
          expectedQuoteVersion: original.confirmVersion,
          acceptPartial: quote.value.matchedGroups < quote.value.requestedGroups,
        },
        { handleErrorLocally: true },
      ),
    )
    if (active() && intent.value?.requestId === original.requestId) {
      if ('orders' in data) acceptCheckout(data)
      else acceptQuote(data)
    }
  } catch (e) {
    if (active() && quote.value?.id === confirmingId) {
      error.value = marketError(e)
      if (!isUnknownWrite(e)) {
        confirmationFailure = { quoteId: confirmingId, message: error.value }
        if (intent.value) {
          const { confirmRequestId: _c, confirmVersion: _v, ...rest } = intent.value
          void _c
          void _v
          saveIntent(rest)
        }
        void refreshQuote()
      } else {
        error.value += '；确认结果待核对，请查询原订单，不要重新下单。'
      }
    }
  } finally {
    if (active()) busy.value = false
  }
}

async function refreshQuote() {
  const id = quote.value?.id
  if (!id || !active() || readingQuote.value) return
  const run = ++quoteReadGeneration
  const buyer = accountId.value
  const requestId = intent.value?.requestId
  const current = () =>
    active() &&
    run === quoteReadGeneration &&
    accountId.value === buyer &&
    quote.value?.id === id &&
    intent.value?.requestId === requestId
  readingQuote.value = true
  try {
    const data = marketData<FlowerQuote>(
      await props.api.get('/api/flower-market/quotes/' + id, { handleErrorLocally: true }),
    )
    if (!current()) return
    if (data.id !== id) throw new Error('报价编号不一致，请核对原报价')
    acceptQuote(data)
    quoteReadError.value = ''
  } catch (e) {
    if (current()) quoteReadError.value = marketError(e) + '；请查询报价确认释放状态。'
  } finally {
    if (active() && run === quoteReadGeneration) readingQuote.value = false
  }
}

async function removeFlowers(flowerIds: number[], retry = false) {
  if (!quote.value || !intent.value || busy.value || !active() || (!retry && !canEditQuote.value)) {
    return
  }
  const id = quote.value.id
  busy.value = true
  invalidateQuoteRead()
  error.value = ''
  try {
    const removal = retry
      ? intent.value.remove
      : { requestId: crypto.randomUUID(), flowerIds, version: quote.value.version }
    if (!removal) return
    saveIntent({ ...intent.value, remove: removal }, true)
    const data = marketData<FlowerQuote>(
      await props.api.post('/api/flower-market/quotes/' + id + '/remove-flowers', removal, {
        handleErrorLocally: true,
      }),
    )
    if (active() && quote.value?.id === id) acceptQuote(data)
  } catch (e) {
    if (active()) {
      error.value = marketError(e)
      if (!isUnknownWrite(e) && intent.value) {
        const { remove: _r, ...rest } = intent.value
        void _r
        saveIntent(rest)
        await refreshQuote()
      } else {
        error.value += '；移除结果待核对，请查询原报价后再确认购买。'
      }
    }
  } finally {
    if (active()) busy.value = false
  }
}

function retryRemoval() {
  if (intent.value?.remove) void removeFlowers(intent.value.remove.flowerIds, true)
}

async function editQuotedCart() {
  if (canEditQuote.value) await cancelQuote(true)
}

async function cancelQuote(editCart = false) {
  const id = quote.value?.id
  if (!id || busy.value || confirming.value || intent.value?.remove || !active()) return
  busy.value = true
  invalidateQuoteRead()
  error.value = ''
  try {
    const data = marketData<FlowerQuote>(
      await props.api.delete('/api/flower-market/quotes/' + id, { handleErrorLocally: true }),
    )
    if (active() && quote.value?.id === id) {
      acceptQuote(data)
      if (['cancelled', 'expired'].includes(quote.value?.status ?? '')) {
        verifyingQuoteId.value = ''
        checkoutOpen.value = editCart
        if (editCart) notice.value = '原报价已取消，可修改数量后重新获取报价。'
        void loadCatalog()
      }
    }
  } catch (e) {
    if (active()) error.value = marketError(e) + '；取消结果待核对，原报价仍保留。'
  } finally {
    if (active()) busy.value = false
  }
}

async function closeCheckout() {
  if (cartOpen.value) {
    cartOpen.value = false
    return
  }
  if (busy.value) return
  if (liveQuote.value && !confirming.value) await cancelQuote()
  else checkoutOpen.value = false
}

async function openAcceptedCheckout() {
  const id = pendingCheckoutOpen.value
  if (!id) return
  // 先等原结算弹窗关闭，避免两个对话框同时抢焦点。
  await nextTick()
  if (pendingCheckoutOpen.value !== id) return
  if (!active() || checkout.value?.id !== id) {
    pendingCheckoutOpen.value = ''
    return
  }
  if (!props.visible || document.hidden || cartOpen.value || checkoutOpen.value) return
  pendingCheckoutOpen.value = ''
  acknowledgedCheckoutId = id
  emit('checkout-open', checkout.value)
}

function acceptCheckout(data: FlowerCheckout) {
  if (
    !isMarketId(data.id) ||
    !Array.isArray(data.orders) ||
    !data.orders.length ||
    !data.orders.every((order) => isMarketId(order.id)) ||
    !['executing', 'completed', 'partial', 'cancelled'].includes(data.status) ||
    (terminalOrder(data.status) &&
      (!data.orders.length || data.orders.some((order) => !terminalOrder(order.status))))
  ) {
    throw new Error('订单数据异常，请核对原订单')
  }
  if (checkout.value?.id === data.id && checkoutDone.value && !terminalOrder(data.status)) return
  const changed =
    !checkout.value ||
    [
      checkout.value.status,
      checkout.value.completedGroups,
      checkout.value.paidCoins,
      checkout.value.refundCoins,
    ].join('|') !==
      [data.status, data.completedGroups, data.paidCoins, data.refundCoins].join('|')
  const finished = terminalOrder(data.status)
  const newlyFinished =
    finished && (!!intent.value || checkout.value?.id !== data.id || !checkoutDone.value)
  const firstReceipt = checkout.value?.id !== data.id
  const closingModal = checkoutOpen.value || cartOpen.value
  const shouldOpen = firstReceipt && acknowledgedCheckoutId !== data.id
  if (shouldOpen) pendingCheckoutOpen.value = data.id
  checkout.value = data
  cartOpen.value = false
  checkoutOpen.value = false
  if (finished) {
    // 只接受后台整笔和全部子单的终态；成交数量达标不代表清理、退款及释放已经结束。
    if (newlyFinished) {
      saveIntent(null)
      quote.value = null
      cart.value = {}
      verifyingQuoteId.value = ''
      error.value = ''
      clearBuyerInventory('交易已结束，请等待脚本同步后刷新库存。')
      notice.value = ''
      void loadCatalog()
      void checks.value?.refresh()
    }
  } else {
    if (intent.value) saveIntent({ ...intent.value, checkoutId: data.id })
    if (quote.value) quote.value.status = 'confirmed'
    notice.value = ''
  }
  emit('checkout-updated', data)
  if (changed) emit('changed', firstReceipt || newlyFinished)
  if (shouldOpen && !closingModal) void openAcceptedCheckout()
}

async function readCheckout(id: string) {
  if (readingCheckout.value || !active()) return
  const buyer = accountId.value
  const requestId = intent.value?.requestId
  const current = () =>
    active() &&
    accountId.value === buyer &&
    intent.value?.requestId === requestId &&
    (intent.value?.checkoutId === id || checkout.value?.id === id)
  readingCheckout.value = true
  checkoutPoll = performance.now()
  try {
    const data = marketData<FlowerCheckout>(
      await props.api.get('/api/flower-market/checkouts/' + id, { handleErrorLocally: true }),
    )
    if (current()) {
      if (data.id !== id) throw new Error('订单编号不一致，请核对原订单')
      acceptCheckout(data)
      checkoutReadError.value = ''
    }
  } catch (e) {
    if (current()) checkoutReadError.value = marketError(e)
  } finally {
    if (active()) readingCheckout.value = false
  }
}

function leave() {
  if (
    ['holding', 'quoted'].includes(quote.value?.status ?? '') &&
    !confirming.value &&
    !intent.value?.remove &&
    !busy.value &&
    active()
  ) {
    void cancelQuote()
  }
}

function resumeShopping() {
  resumeBuyerInventory()
  if (!active() || !props.visible || document.hidden || busy.value) return
  if (pendingCheckoutOpen.value) void openAcceptedCheckout()
  // 返回购买页立即只读核对原请求；复用在途保护和原 3 秒进度轮询，不新建轮询。
  if (intent.value) {
    void recover()
    return
  }
  if (checkout.value && !checkoutDone.value) {
    void readCheckout(checkout.value.id)
    return
  }
  // 资格组件自行按原截止时间补读；返回页面不能绕过一分钟节流。
  if (accountId.value && !liveQuote.value) void loadCatalog()
}

watch(accountId, () => {
  cartOpen.value = false
  if (!intent.value) {
    cart.value = {}
    quote.value = null
    checkout.value = null
    notice.value = ''
  }
  ready.value = false
  void loadCatalog()
})

watch(
  () => props.visible,
  (visible) => {
    if (!visible) {
      cancelInventoryRead()
      cartOpen.value = false
      leave()
    } else {
      resumeShopping()
    }
  },
)

onMounted(() => {
  document.addEventListener('visibilitychange', resumeShopping)
  try {
    const raw = sessionStorage.getItem(storeKey)
    if (raw) {
      const value = JSON.parse(raw) as Intent
      if (
        value.ownerId !== props.ownerId ||
        !isMarketId(value.requestId) ||
        !integerInput(value.body?.accountId) ||
        !Array.isArray(value.body?.items) ||
        value.body.items.length < 1 ||
        value.body.items.length > MAX_EXISTING_QUOTE_FLOWERS ||
        !value.body.items.every(
          (r) =>
            integerInput(r.flowerId) &&
            integerInput(r.groups) &&
            r.groups <= MAX_GROUPS_PER_FLOWER &&
            integerInput(r.basePricePerGroup) &&
            r.basePricePerGroup <= 50_000_000_000 &&
            (r.maxPricePerGroup === undefined ||
              (value.body.priceReview === true &&
                integerInput(r.maxPricePerGroup) &&
                r.maxPricePerGroup <= 100_000_000_000)),
        ) ||
        new Set(value.body.items.map((r) => r.flowerId)).size !== value.body.items.length ||
        (value.body.priceReview !== undefined && typeof value.body.priceReview !== 'boolean') ||
        !Number.isSafeInteger(value.body.settingsVersion) ||
        value.body.settingsVersion < 0 ||
        !Number.isSafeInteger(value.body.extraPricePerGroup) ||
        value.body.extraPricePerGroup < 0 ||
        value.body.extraPricePerGroup > 50_000_000_000 ||
        (value.quoteId && !isMarketId(value.quoteId)) ||
        (value.checkoutId && !isMarketId(value.checkoutId)) ||
        (value.confirmRequestId && !isMarketId(value.confirmRequestId)) ||
        (value.confirmVersion != null &&
          (!Number.isSafeInteger(value.confirmVersion) || value.confirmVersion < 0)) ||
        (value.removedFlowerIds &&
          (!Array.isArray(value.removedFlowerIds) ||
            !value.removedFlowerIds.every((id) => integerInput(id)))) ||
        (value.remove &&
          (!isMarketId(value.remove.requestId) ||
            !Number.isSafeInteger(value.remove.version) ||
            value.remove.version < 0 ||
            !Array.isArray(value.remove.flowerIds) ||
            !value.remove.flowerIds.length ||
            !value.remove.flowerIds.every((id) => integerInput(id))))
      ) {
        throw new Error('原报价记录异常，请到交易记录核对')
      }
      intent.value = value
      acknowledgedCheckoutId = value.checkoutId || ''
      accountId.value = value.body.accountId
      extraPrice.value = value.body.extraPricePerGroup
      cart.value = Object.fromEntries(
        value.body.items
          .filter((r) => !value.removedFlowerIds?.includes(r.flowerId))
          .map((r) => [r.flowerId, { ...r, flowerName: '' }]),
      )
      void recover()
    }
  } catch (e) {
    error.value = marketError(e)
    storageBlocked.value = true
  }
  timer = setInterval(() => {
    if (
      active() &&
      props.visible &&
      !document.hidden &&
      !busy.value &&
      (['holding', 'confirming'].includes(quote.value?.status ?? '') || intent.value?.remove) &&
      performance.now() - quotePoll > 2000
    ) {
      quotePoll = performance.now()
      void refreshQuote()
    }
    if (!active()) {
      clearBuyerInventory()
      return
    }
    clock.value = serverAnchor + performance.now() - monoAnchor
    expireBuyerInventory()
    // 明确失败后等展示短缓存到期，只刷新一次；未知写入保留原请求，不能误当失败重下。
    if (
      catalogRefreshAfter &&
      performance.now() >= catalogRefreshAfter &&
      props.visible &&
      !document.hidden &&
      !busy.value &&
      !intent.value &&
      !liveQuote.value &&
      !catalogLoading.value
    ) {
      void loadCatalog(true)
    } else if (
      catalogRetryAfter &&
      performance.now() >= catalogRetryAfter &&
      props.visible &&
      !document.hidden &&
      !busy.value &&
      !intent.value &&
      !liveQuote.value &&
      !catalogLoading.value
    ) {
      void loadCatalog(catalogRetryPreserveFeedback, true)
    }
    if (
      props.visible &&
      !document.hidden &&
      quote.value?.status === 'quoted' &&
      remainingSeconds.value === 0 &&
      expiryChecked !== quote.value.id &&
      !busy.value
    ) {
      expiryChecked = quote.value.id
      void refreshQuote()
    }
    if (
      props.visible &&
      !document.hidden &&
      checkout.value &&
      !checkoutDone.value &&
      performance.now() - checkoutPoll >= 3000 &&
      !busy.value
    ) {
      checkoutPoll = performance.now()
      void readCheckout(checkout.value.id)
    }
  }, 250)
})

onBeforeUnmount(() => {
  leave()
  alive = false
  generation++
  clearBuyerInventory()
  if (timer) clearInterval(timer)
  document.removeEventListener('visibilitychange', resumeShopping)
})

defineExpose({
  refresh: () => {
    if (props.visible && !locked.value && accountId.value) void loadCatalog()
  },
  pollsCheckout: (id: string) =>
    props.visible && checkout.value?.id === id && !checkoutDone.value,
})
</script>

<style scoped>
.quote-concurrency-hint { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; margin: 10px 0 12px; padding: 9px 12px; border: 1px solid #cde5d6; border-radius: 9px; background: #eef9f2; color: #1d5740; font-size: 12px; line-height: 1.65; }
.quote-concurrency-hint > span { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; background: var(--market-jade, #007f58); color: #fff; font-size: 11px; font-weight: 600; flex: none; }
.quote-concurrency-hint b { color: var(--market-forest, #173e33); }
.price-review { margin: 18px 0; padding: 16px; border: 1px solid #d3b870; border-radius: 12px; background: #fffaf0; color: #493b20; }
.price-review h3 { margin: 0 0 8px; font-size: 17px; }
.price-review p { margin: 8px 0; font-size: 13px; line-height: 1.65; }
.price-review-item { padding: 12px 0; border-top: 1px solid #e9ddc2; overflow-wrap: anywhere; }
.price-review-item small { display: block; margin-top: 7px; line-height: 1.6; }
.price-tiers { display: flex; flex-wrap: wrap; gap: 6px; }
.price-tiers span { padding: 5px 9px; border-radius: 6px; background: #f0e7d3; font-size: 13px; }
.price-shortage { color: #966c1d; }
.price-review-total { border-top: 1px solid #e9ddc2; padding-top: 12px; }

.buyer-gold-strip { margin: 0 0 12px; padding: 7px 12px; border-radius: 8px; background: #eef6f0; color: #24503d; font-size: 12px; font-variant-numeric: tabular-nums; }
.buyer-gold-strip.is-short { background: #fff3f0; color: #9c2b21; }
.gold-short-tag { color: #b42318; font-weight: 600; }
.cart-gold-warn { padding: 1px 6px; border-radius: 4px; background: #b42318; color: #fff; font-weight: 600; }
.quote-shop { min-width: 0; color: var(--market-forest, #173e33); }
.quote-shop.has-cart { padding-bottom: calc(108px + env(safe-area-inset-bottom, 0px)); }
.quote-panel { margin: 16px 0; padding: 18px; border: 1px solid #d9e6dd; border-radius: 12px; background: var(--market-paper, #fcfffd); }
.quote-panel.catalog-panel { margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; }
.muted { color: var(--market-muted, #62786c); font-size: 12px; line-height: 1.7; }
.quote-toolbar { display: flex; align-items: flex-end; gap: 12px; margin: 20px 0 0; }
.quote-field { display: flex; flex: 1; flex-direction: column; gap: 7px; min-width: 0; font-size: 12px; color: var(--market-muted, #62786c); }
.quote-search-control { display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 13px; border: 1px solid #cbded1; border-radius: 10px; background: #fff; transition: border-color .15s, box-shadow .15s; }
.quote-search-control svg { width: 18px; height: 18px; flex: none; color: #708c7d; }
.quote-search-control:focus-within { border-color: var(--market-jade, #007f58); box-shadow: 0 0 0 3px #007f5812; }
.quote-field .quote-search-control input { width: 100%; min-width: 0; padding: 11px 0; border: 0; border-radius: 0; background: transparent; color: var(--market-forest, #173e33); font: inherit; font-size: 14px; outline: none; box-shadow: none; }
.quote-field .quote-search-control input::placeholder { color: #7e9387; }
.catalog-toolbar { scroll-margin-top: 80px; }
.catalog-toolbar > .button { min-height: 46px; flex: none; }
.catalog-filters { display: grid; gap: 8px; margin: 0; padding: 14px 0 18px; font-size: 12px; }
.catalog-origin-filters, .catalog-quality-filters, .catalog-score-filters { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; min-width: 0; }
.filter-label { min-width: 27px; margin-right: 4px; color: var(--market-muted, #62786c); font-size: 11px; }
.quality-filter { min-height: 30px; padding: 4px 10px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: #526e5f; font: inherit; line-height: 20px; cursor: pointer; transition: background .14s, color .14s; }
.quality-1 { --quality-color: #48752d; --quality-bg: #edf5e5; }
.quality-2 { --quality-color: #226d99; --quality-bg: #eaf3fb; }
.quality-3 { --quality-color: #765299; --quality-bg: #f2edf9; }
.quality-4 { --quality-color: #966313; --quality-bg: #fff3de; }
.quality-5 { --quality-color: #ad3f67; --quality-bg: #f9edf3; }
.quality-filter[class*="quality-"] { color: var(--quality-color, #526e5f); }
.quality-filter[aria-pressed="true"] { border-color: var(--market-forest, #173e33); background: var(--market-forest, #173e33); color: #fff; font-weight: 600; }
.catalog-score-filters { gap: 8px; }
.catalog-score-filters label { display: flex; align-items: center; gap: 8px; color: var(--market-muted, #62786c); }
.catalog-filters .catalog-score-filters select { width: auto; max-width: 145px; min-height: 30px; padding: 3px 24px 3px 8px; border: 1px solid #cdded2; border-radius: 6px; background: transparent; color: #365b48; font: inherit; }
.catalog-filter-count { color: var(--market-muted, #62786c); font-variant-numeric: tabular-nums; }
.buyer-inventory-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; padding-top: 8px; border-top: 1px solid #e3ebe5; }
.buyer-inventory-toolbar .catalog-clear-filters { margin-left: 0; }
.buyer-inventory-status { flex-basis: 100%; color: var(--market-muted, #62786c); line-height: 1.7; overflow-wrap: anywhere; }
.buyer-stock { color: var(--market-jade, #007f58); font-size: 12px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.buyer-stock.is-empty { color: #94621b; }
.buyer-inventory-toolbar button:disabled { cursor: default; opacity: .5; }
.catalog-clear-filters { margin-left: auto; padding: 5px 0; border: 0; background: none; color: var(--market-jade, #007f58); font: inherit; white-space: nowrap; cursor: pointer; }
.catalog-filters .catalog-filter-hint { margin: 0; color: #728578; font-size: 11px; line-height: 1.5; }
.catalog-list { display: grid; gap: 0; overflow: hidden; border: 1px solid #d4e2d8; border-radius: 14px; background: var(--market-paper, #fcfffd); }
.catalog-list:empty { display: none; }
.catalog-row { display: flex; align-items: center; justify-content: space-between; gap: 20px; min-height: 103px; padding: 16px 20px; border: 0; border-bottom: 1px solid #e1ebe4; border-radius: 0; background: transparent; transition: background .16s; }
.catalog-row:last-child { border-bottom: 0; }
.catalog-row.is-selected { background: #f0f9f3; }
.catalog-flower { display: flex; align-items: center; flex: 1; gap: 15px; min-width: 0; }
.catalog-flower > div { min-width: 0; overflow-wrap: anywhere; }
.catalog-flower b { color: var(--market-forest, #173e33); font-size: 15px; font-weight: 650; line-height: 1.55; }
.catalog-flower .market-price-link { margin-left: 6px; padding: 2px 5px; font-size: 11px; white-space: nowrap; }
.catalog-flower small { display: block; margin-top: 4px; color: var(--market-muted, #62786c); font-size: 11px; line-height: 1.5; }
.catalog-flower em { color: #3d7358; font-style: normal; }
.catalog-flower-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin-top: 4px; color: #6b8274; font-size: 11px; line-height: 17px; }
.catalog-flower-meta span:first-child { padding: 0 5px; border-radius: 3px; background: var(--quality-bg, #edf3ee); color: var(--quality-color, #667e6e); }
.catalog-price { display: flex; align-items: center; gap: 24px; flex: none; text-align: right; font-size: 11px; color: var(--market-muted, #62786c); }
.catalog-price > span { min-width: 115px; }
.catalog-price b { color: var(--market-forest, #173e33); font-size: 21px; font-weight: 650; font-variant-numeric: tabular-nums; }
.quantity { display: flex; justify-content: flex-end; flex: none; overflow: hidden; border: 1px solid #ccded2; border-radius: 8px; background: #fff; }
.quantity button, .quantity input[type="number"] { height: 34px; min-height: 0; margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; color: var(--market-forest, #173e33); font: inherit; }
.quantity button { width: 34px; flex: none; font-size: 17px; cursor: pointer; transition: background .12s, transform .12s; }
.quantity input[type="number"] { width: 38px; text-align: center; font-size: 13px; font-variant-numeric: tabular-nums; appearance: textfield; }
.quantity input[type="number"]::-webkit-inner-spin-button, .quantity input[type="number"]::-webkit-outer-spin-button { margin: 0; appearance: none; }
.quantity button:active:not(:disabled) { transform: scale(.88); }
.quantity button:disabled, .quantity input[type="number"]:disabled { opacity: .45; cursor: not-allowed; }
.is-selected .quantity { border-color: #8bbba0; background: #f8fffa; }
.catalog-pagination { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 10px; margin-top: 16px; font-size: 12px; color: var(--market-muted, #62786c); }
.catalog-pagination label { display: flex; align-items: center; gap: 5px; white-space: nowrap; }
.catalog-pagination select { width: auto; min-height: 34px; padding: 4px 6px; border: 1px solid #cdded2; border-radius: 6px; background: #fff; color: inherit; font: inherit; }
.catalog-pagination .button { min-height: 34px; padding: 5px 10px; font-size: 12px; }
.catalog-pagination .button:disabled { opacity: .45; cursor: not-allowed; }
.catalog-pagination small { color: #708477; }
.cart-dock { position: fixed; left: 50%; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); width: calc(100% - 32px); max-width: 1120px; z-index: 900; }
.cart-bar { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin: 0; padding: 13px 18px; border: 1px solid #315748; border-radius: 14px; background: var(--market-forest, #173e33); color: #f5fff8; box-shadow: 0 8px 28px #123e3226, inset 0 1px 0 #ffffff16; animation: cart-arrive .22s ease-out both; }
.cart-summary { display: flex; align-items: center; gap: 12px; min-width: 0; }
.cart-summary-copy { min-width: 0; overflow-wrap: anywhere; }
.cart-open-button { flex: 1; padding: 0; border: 0; border-radius: 8px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.cart-open-button:disabled { opacity: .5; cursor: not-allowed; }
.cart-summary-copy > b { display: block; color: #f5fff8; font-size: 14px; font-weight: 600; }
.cart-bar .cart-summary-copy small { display: flex; align-items: center; flex-wrap: wrap; gap: 3px 16px; margin-top: 4px; color: #bcd7c8; font-size: 11px; }
.cart-view-label { color: #e5f6e9; white-space: nowrap; }
.cart-icon { display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; flex: none; border-radius: 11px; background: #34594a; color: #ccebd7; }
.cart-dock .button.primary { min-height: 42px; min-width: 100px; flex: none; padding: 10px 20px; border: 1px solid #bee6c9; border-radius: 9px; background: #bee6c9; color: #173e33; font-weight: 650; box-shadow: none; }
.cart-dock .button:disabled { opacity: .5; cursor: not-allowed; }
:global(.flower-market-surface.quote-modal) { max-width: calc(100% - 20px); padding-bottom: 0; }
:global(.flower-market-surface.quote-modal .ant-modal-content) { padding: 20px; border-radius: 18px; background: var(--market-paper, #fcfffd); }
:global(.flower-market-surface.quote-modal .ant-modal-header) { margin-bottom: 14px; padding-right: 34px; background: transparent; }
:global(.flower-market-surface.quote-modal .ant-modal-title) { color: var(--market-forest, #173e33); font-size: 19px; font-weight: 650; line-height: 28px; }
:global(.flower-market-surface.quote-modal .ant-modal-close) { top: 17px; right: 17px; width: 32px; height: 32px; border-radius: 8px; }
:global(.flower-market-surface.quote-modal .ant-modal-body) { display: flex; flex-direction: column; max-height: calc(100vh - 115px); max-height: calc(100dvh - 115px); color: var(--market-forest, #173e33); font-size: 13px; line-height: 1.6; }
.quote-scroll { min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #bad4c3 transparent; }
.quote-scroll p { margin: 0 0 9px; }
.quote-scroll .quote-buyer { padding-bottom: 12px; margin-bottom: 10px; border-bottom: 1px solid #e0e9e2; color: var(--market-muted, #62786c); font-size: 12px; }
.cart-editor-heading, .cart-edit-quote { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 10px 0; font-size: 12px; }
.cart-edit-quote span { color: var(--market-muted, #62786c); }
.cart-edit-quote .button { flex: none; padding: 5px 8px; font-size: 12px; }
.checkout-item { display: flex; justify-content: space-between; gap: 12px; margin: 10px 0; }
.quote-scroll .cart-editor-item { align-items: center; padding: 12px 0; margin: 0; border-bottom: 1px solid #e3ece6; }
.cart-item-info { flex: 1; min-width: 0; }
.cart-item-info small { display: block; margin: 3px 0 0 34px; color: var(--market-muted, #62786c); font-size: 12px; }
.quote-flower-identity { display: inline-flex; align-items: center; gap: 8px; min-width: 0; overflow-wrap: anywhere; }
.cart-item-actions { display: flex; align-items: center; gap: 12px; flex: none; }
.cart-text-button { padding: 5px 0; border: 0; background: none; color: var(--market-jade, #007f58); font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap; }
.cart-text-button:disabled { opacity: .45; cursor: not-allowed; }
.extra-price { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 13px 14px; margin: 12px 0 8px; border: 1px solid #dfebe2; border-radius: 9px; background: #eff7f1; }
.extra-price > span { min-width: 0; }
.extra-price small { display: block; margin-top: 5px; color: var(--market-muted, #62786c); font-size: 12px; line-height: 1.6; }
.extra-price input { width: 82px; min-width: 60px; flex: none; padding: 7px 8px; border: 1px solid #ccddd1; border-radius: 7px; background: #fff; color: var(--market-forest, #173e33); font-size: 16px; }
.real-quote-total { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 18px; padding: 14px 16px; margin-bottom: 12px; border: 1px solid #cee4d5; border-radius: 11px; background: var(--market-mint, #e4f8ec); color: var(--market-forest, #173e33); }
.real-quote-total > div { display: flex; align-items: baseline; flex-wrap: wrap; gap: 7px; min-width: 0; }
.real-quote-total strong { font-size: 29px; font-weight: 650; line-height: 1.25; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.real-quote-total small, .real-quote-total > span { font-size: 12px; }
.real-quote-total strong small { font-weight: 400; }
.quote-flower { overflow: hidden; margin: 12px 0; border: 1px solid #dbe7de; border-radius: 10px; }
.quote-flower-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; }
.quote-flower-header > div { display: flex; align-items: baseline; flex-wrap: wrap; gap: 5px 10px; min-width: 0; }
.quote-flower-header b { font-size: 13px; overflow-wrap: anywhere; }
.quote-flower-header small { color: var(--market-muted, #62786c); font-size: 12px; }
.quote-flower-header .button { min-height: 32px; flex: none; padding: 5px 8px; font-size: 12px; line-height: 20px; }
.quote-seller { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 4px 12px; padding: 8px 12px; border-top: 1px solid #e4ece6; background: #f5faf6; font-size: 12px; line-height: 1.6; }
.quote-seller span { overflow-wrap: anywhere; }
.quote-seller b { text-align: right; font-variant-numeric: tabular-nums; }
.quote-notice, .partial-quote { padding: 10px 12px; border: 1px solid #ecdfbd; border-radius: 8px; background: #fff9eb; color: #825d21; font-size: 12px; line-height: 1.65; }
.quote-expired { padding: 10px 12px; border: 1px solid #ebd1cc; border-radius: 8px; background: #fff2ef; color: #a24835; font-size: 12px; line-height: 1.65; }
.quote-actions { flex: none; padding-top: 12px; margin-top: 10px; border-top: 1px solid #dbe7df; }
.quote-countdown { margin: 0 0 8px; color: var(--market-muted, #62786c); text-align: center; font-size: 12px; font-variant-numeric: tabular-nums; }
.quote-countdown.urgent { color: #b74831; font-weight: 600; }
.quote-buttons { display: flex; gap: 10px; }
.quote-buttons > button { flex: 1; min-width: 0; }
.quote-actions .button { min-height: 42px; padding: 10px 12px; font-size: 13px; line-height: 20px; }
.full-width { width: 100%; margin-top: 10px; }
.quote-actions > .full-width { margin-top: 0; }
.quote-actions .quote-notice, .quote-actions .quote-expired { margin: 8px 0; }
.quote-actions .quote-notice p { margin: 0 0 6px; }
.verification-heading { padding: 6px 0 2px; text-align: center; }
.verification-heading h3 { margin: 14px 0 8px; color: var(--market-forest, #173e33); font-size: 22px; font-weight: 650; }
.verification-heading p { margin: 0 auto 20px; max-width: 420px; color: var(--market-muted, #62786c); font-size: 13px; line-height: 1.75; }
.verification-icon { display: inline-grid; place-items: center; width: 60px; height: 60px; border: 1px solid #d4e8da; border-radius: 50%; background: #ecf6ef; color: var(--market-jade, #007f58); font-size: 30px; transition: background .16s, color .16s, transform .16s; }
.verification-icon.success { border-color: #bedfca; background: #dcf3e5; color: #007f58; transform: scale(1.04); }
.verification-icon.failed { border-color: #efcec5; background: #fff0e9; color: #ae4e34; }
.verification-progress { display: block; width: 100%; height: 8px; overflow: hidden; border: 0; border-radius: 10px; background: #e8f0ea; accent-color: var(--market-jade, #007f58); }
.verification-progress::-webkit-progress-bar { border-radius: 10px; background: #e8f0ea; }
.verification-progress::-webkit-progress-value { border-radius: 10px; background: var(--market-jade, #007f58); transition: width .18s; }
.verification-progress::-moz-progress-bar { border-radius: 10px; background: var(--market-jade, #007f58); }
.verification-summary { margin: 10px 0 14px; color: var(--market-muted, #62786c); text-align: center; font-size: 12px; }
.verification-roles { overflow-y: auto; max-height: 35vh; padding: 0; margin: 12px 0 16px; list-style: none; }
.verification-roles li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 4px; border-bottom: 1px solid #e1ebe4; font-size: 13px; }
.verification-role-info { min-width: 0; }
.verification-role-flowers { display: block; margin-top: 5px; color: var(--market-muted, #62786c); font-size: 12px; line-height: 1.65; overflow-wrap: anywhere; }
.verification-role-status { flex-shrink: 0; color: #986d25; white-space: nowrap; }
.verification-role-status.ready { color: var(--market-jade, #007f58); }
.verification-role-status.failed { max-width: 48%; color: #a44832; white-space: normal; line-height: 1.65; text-align: right; }
.quote-failed-sellers { padding: 12px 12px 12px 28px; border-radius: 8px; background: #fff5ed; color: #934a2e; font-size: 13px; line-height: 1.8; overflow-wrap: anywhere; }
.verification-buttons { margin-top: 16px; }
.verification-buttons button:disabled { border-color: #dbe4de !important; background: #eaf0ec !important; color: #718679 !important; cursor: not-allowed; box-shadow: none !important; }
.quality-filter:focus-visible, .catalog-clear-filters:focus-visible, .cart-text-button:focus-visible, .quantity button:focus-visible, .quantity input[type="number"]:focus-visible { outline: 2px solid var(--market-jade, #007f58); outline-offset: -2px; }
.cart-open-button:focus-visible { outline: 2px solid #bce6c8; outline-offset: 4px; }
@keyframes cart-arrive { from { opacity: 0; transform: translateY(9px); } to { opacity: 1; transform: translateY(0); } }
@media (hover: hover) {
  .catalog-row:hover { background: #f4faf5; }
  .catalog-row.is-selected:hover { background: #eaf6ee; }
  .quality-filter:not([aria-pressed="true"]):hover { background: #e2efe6; }
  .quantity button:hover:not(:disabled) { background: #e4f4e9; }
  .cart-dock .button.primary:hover:not(:disabled) { border-color: #d3f0d9; background: #d3f0d9; color: #173e33; }
}
@media (max-width: 720px) {
  .catalog-price { flex-direction: column; align-items: flex-end; gap: 8px; }
  .catalog-price > span { min-width: 0; }
  .catalog-row { gap: 14px; padding: 15px; }
}
@media (max-width: 480px) {
  .quote-panel { padding: 12px; }
  .quote-toolbar { flex-wrap: wrap; align-items: flex-end; gap: 8px; margin-top: 16px; }
  .quote-field { flex-basis: 100%; }
  .quote-field .quote-search-control input { font-size: 16px; }
  .catalog-toolbar > .button { margin-left: auto; min-height: 34px; padding: 6px 10px; font-size: 12px; }
  .catalog-filters { padding: 10px 0 14px; gap: 6px; }
  .quality-filter { padding: 4px 7px; }
  .catalog-quality-filters { gap: 3px; }
  .catalog-filters .catalog-score-filters select { font-size: 16px; max-width: 135px; }
  .catalog-score-filters { gap: 7px; }
  .catalog-row { min-height: 104px; gap: 10px; padding: 13px 11px; }
  .catalog-flower { gap: 9px; }
  .catalog-flower :deep(.fruit-image) { width: 40px !important; height: 40px !important; }
  .catalog-flower b { font-size: 13px; line-height: 1.5; }
  .catalog-flower .market-price-link { margin-left: 0; font-size: 10px; }
  .catalog-flower small { font-size: 10px; }
  .catalog-flower-meta { gap: 4px; font-size: 10px; }
  .catalog-price { gap: 7px; max-width: 116px; font-size: 10px; }
  .catalog-price b { font-size: 18px; }
  .quantity button { width: 31px; }
  .quantity input[type="number"] { width: 32px; font-size: 16px; }
  .catalog-pagination { gap: 8px; }
  .catalog-pagination small { flex-basis: 100%; text-align: center; }
  .catalog-pagination select { font-size: 16px; }
  .cart-dock { width: calc(100% - 16px); bottom: calc(8px + env(safe-area-inset-bottom, 0px)); }
  .cart-bar { gap: 10px; padding: 11px 12px; border-radius: 12px; }
  .cart-summary { gap: 8px; }
  .cart-icon { width: 34px; height: 34px; border-radius: 9px; }
  .cart-summary-copy > b { font-size: 12px; }
  .cart-bar .cart-summary-copy small { gap: 2px 8px; font-size: 10px; }
  .cart-dock .button.primary { min-width: 78px; min-height: 40px; padding: 9px 12px; font-size: 12px; }
  :global(.flower-market-surface.quote-modal .ant-modal-content) { padding: 14px; border-radius: 14px; }
  :global(.flower-market-surface.quote-modal .ant-modal-header) { margin-bottom: 11px; }
  :global(.flower-market-surface.quote-modal .ant-modal-title) { font-size: 18px; }
  :global(.flower-market-surface.quote-modal .ant-modal-close) { top: 12px; right: 12px; }
  .quote-scroll .cart-editor-item { align-items: stretch; flex-direction: column; gap: 9px; }
  .cart-item-actions { justify-content: flex-end; }
  .cart-item-info small { font-size: 11px; }
  .cart-item-actions .quantity input[type="number"] { font-size: 16px; }
  .extra-price { gap: 10px; padding: 11px 12px; }
  .extra-price input { width: 68px; }
  .extra-price small { font-size: 11px; }
  .real-quote-total { gap: 5px 10px; padding: 12px; }
  .real-quote-total strong { font-size: 25px; }
  .quote-flower-header { align-items: flex-start; padding: 9px; gap: 8px; }
  .quote-flower-header > div { display: block; }
  .quote-flower-header small { display: block; margin-top: 3px; }
  .quote-seller { grid-template-columns: minmax(0, 1fr) auto; gap: 2px 10px; padding: 8px 9px; }
  .quote-seller span:nth-child(2) { grid-column: 1; grid-row: 2; color: var(--market-muted, #62786c); }
  .quote-seller b { grid-column: 2; grid-row: 1 / 3; align-self: center; }
  .quote-buttons { gap: 8px; }
  .quote-actions .button { padding: 9px 8px; font-size: 12px; }
  .verification-heading h3 { font-size: 19px; }
  .verification-buttons { flex-direction: column; }
}
@media (max-width: 359px) {
  .catalog-row { gap: 7px; padding: 12px 8px; }
  .catalog-flower { gap: 6px; }
  .catalog-flower :deep(.fruit-image) { width: 32px !important; height: 32px !important; }
  .catalog-flower b { font-size: 12px; }
  .catalog-price { max-width: 101px; }
  .catalog-price b { font-size: 17px; }
  .quantity button { width: 28px; }
  .quality-filter { padding: 4px 5px; }
  .cart-icon { width: 29px; height: 29px; }
  .cart-summary { gap: 7px; }
  .cart-summary-copy > b { font-size: 11px; }
  .cart-dock .button.primary { min-width: 68px; padding: 8px 10px; }
  .quote-flower-header b { font-size: 12px; }
}
@media (prefers-reduced-motion: reduce) {
  .cart-bar { animation: none; }
  .catalog-row, .quality-filter, .quote-search-control, .quantity button, .verification-icon { transition: none; }
  .quantity button:active:not(:disabled), .verification-icon.success { transform: none; }
  .verification-progress::-webkit-progress-value { transition: none; }
}
</style>
