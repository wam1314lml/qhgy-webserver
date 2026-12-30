<template>
  <div class="flower-market-surface market-page">
    <header class="market-brand-header">
      <div class="market-brand">
        <span class="market-brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M12 9C7 2 2 6 6 11c-7 2-3 9 3 5 0 7 8 7 7 0 6 3 10-4 3-6 3-6-4-9-7-1Z" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
        </span>
        <div>
          <h1>果市</h1>
          <p>把鲜果，带回果园。</p>
        </div>
      </div>
      <button
        type="button"
        class="market-wallet-link"
        aria-label="果贸钱包与兑换"
        @click="navigateToWallet"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 8H5a2 2 0 0 1 0-4h13v4M3 6v13a1 1 0 0 0 1 1h16V8M20 12h-6v4h6" />
        </svg>
        <span>
          <small>可用果贸币</small>
          <b>{{ coinText(wallet?.availableCoins) }}<small> 果贸币</small></b>
        </span>
        <span class="wallet-chevron" aria-hidden="true">›</span>
      </button>
    </header>
    <section class="market-heading market-summary-strip">
      <p class="muted market-summary-caption">
        每组 {{ settings?.groupSize ?? GROUP_SIZE }} 个；卖方手续费
        {{ settings ? settings.feeBasisPoints / 100 + '%' : '待同步' }} ·
        同渠道池可跨区交易（支付宝独立 / 其余互通） · 交易不中断日常挂机 · 买家最多同时与
        {{ BUYER_MAX_CONCURRENT_ORDERS }} 位卖家并发加好友交割
      </p>
      <div class="market-summary-actions">
        <button class="button market-refresh" :disabled="loading || writing" @click="refreshMarket">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 7v5h-5M4 17v-5h5M5.5 7a8 8 0 0 1 13.8 1M4.7 16A8 8 0 0 0 18.5 17" />
          </svg>
          刷新果市
        </button>
      </div>
    </section>
    <p v-if="error" class="market-error" role="alert">{{ error }}</p>
    <p v-if="tradeRefreshError" class="market-error" role="alert">{{ tradeRefreshError }}</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <p v-if="!settings || settingsReadFailed" class="notice" role="status">
      正在核对果市开放状态；未获取有效设置前不可发起交易。
    </p>
    <p v-else-if="!marketVisible" class="notice" role="status">
      果市入口已关闭，暂不能进入选购或出售。已受理的购买继续交割，可在我的买单和交易记录中查看。
    </p>
    <template v-if="settings">
      <nav class="chip-row market-tabs" aria-label="果市导航">
        <template v-for="item in visibleTabs" :key="item.key">
          <span
            v-if="item.key === 'mine'"
            class="chip seller-tab-chip"
            :class="{ active: tab === item.key, 'has-warning': sellerTabWarning }"
          >
            <button
              type="button"
              class="seller-tab-label"
              :aria-label="item.label"
              :aria-current="tab === item.key ? 'page' : undefined"
              @click="selectTab(item.key)"
            >
              {{ item.label }}
            </button>
            <a-popover
              v-if="sellerTabWarning"
              v-model:open="sellerWarningOpen"
              trigger="click"
              placement="bottom"
              overlay-class-name="seller-capacity-popover"
            >
              <template #content>
                <div class="seller-capacity-explanation" role="status">
                  <strong>挂单暂不展示</strong>
                  <small>{{ marketAccounts.find((account) => account.id === sellerAccount)?.label }}</small>
                  <p>{{ sellerTabWarning }}</p>
                </div>
              </template>
              <button
                type="button"
                class="seller-tab-warning"
                aria-label="出售水果挂单提示"
                :aria-expanded="sellerWarningOpen"
                @keydown.esc="sellerWarningOpen = false"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path
                    fill="#f7bd35"
                    stroke="#996400"
                    stroke-width="1.3"
                    d="M10.3 3.8a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3Z"
                  />
                  <path stroke="#684500" stroke-width="2" stroke-linecap="round" d="M12 8v5m0 3.5v.1" />
                </svg>
              </button>
            </a-popover>
          </span>
          <button
            v-else
            type="button"
            class="chip"
            :class="{ active: tab === item.key }"
            :aria-label="item.label"
            :aria-current="tab === item.key ? 'page' : undefined"
            :aria-describedby="item.key === 'buyer' && pendingBuyerCount ? 'pending-buyer-count' : undefined"
            :title="item.key === 'buyer' && pendingBuyerCount === null ? '未完结买单数量待同步' : undefined"
            @click="selectTab(item.key)"
          >
            {{ item.label }}
            <span
              v-if="item.key === 'buyer' && pendingBuyerCount !== null && pendingBuyerCount > 0"
              id="pending-buyer-count"
              class="buyer-order-count"
              role="status"
              :aria-label="pendingBuyerCount + ' 笔未完结买单'"
              >{{ pendingBuyerCount }}</span
            >
          </button>
        </template>
      </nav>
      <FlowerPriceHistory
        :target="priceHistoryTarget"
        :api="api"
        :active="active"
        @close="priceHistoryTarget = null"
      />
      <FlowerQuoteShop
        ref="quoteShop"
        v-show="marketVisible && tab === 'market'"
        :visible="marketVisible && tab === 'market'"
        :blocked="pending !== null"
        :api="api"
        :active="active"
        :owner-id="ownerId"
        :accounts="marketAccounts"
        :settings="operationSettings"
        :wallet="wallet"
        :name="flowerLabel"
        @checkout-open="openCheckoutDelivery"
        @checkout-updated="receiveCheckoutUpdate"
        @changed="scheduleTradeRefresh"
        @history="priceHistoryTarget = $event"
      />
      <FlowerAutoRestock
        ref="autoRestock"
        v-show="tab === 'restock'"
        :visible="tab === 'restock'"
        :api="api"
        :active="active"
        :accounts="marketAccounts"
        :settings="operationSettings"
        :wallet="wallet"
        :name="flowerLabel"
        @view-checkout="viewRestockCheckout"
        @changed="scheduleTradeRefresh"
      />
      <section
        v-if="marketVisible && tab === 'mine'"
        ref="myListingsPanel"
        class="panel market-form seller-management"
        aria-label="出售水果"
      >
        <div class="seller-mode-header">
          <div class="seller-mode-title">
            <h2 ref="myListingsHeading" tabindex="-1">
              {{ sellViewMode === 'shared' ? '卖果配置（全号共用）' : '单号卖单管理' }}
            </h2>
            <p class="muted">
              {{
                sellViewMode === 'shared'
                  ? '创建一套共享水果价格与出售配置，所有账号同步共用，改一次全号生效；交易期间不中断日常挂机。'
                  : '按单个卖家果园管理指定组数卖单、独立设置与历史挂单；交易期间不中断日常挂机。'
              }}
            </p>
          </div>
          <div class="seller-view-switch" role="tablist" aria-label="卖果管理模式">
            <button
              type="button"
              role="tab"
              :aria-selected="sellViewMode === 'shared'"
              class="view-switch-btn"
              @click="sellViewMode = 'shared'"
            >
              全号共用
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="sellViewMode === 'single'"
              class="view-switch-btn"
              @click="sellViewMode = 'single'"
            >
              单号管理
            </button>
          </div>
        </div>

        <FlowerSellConsole
          v-show="sellViewMode === 'shared'"
          ref="sellConsole"
          :api="api"
          :active="active"
          :visible="marketVisible && tab === 'mine' && sellViewMode === 'shared'"
          :trading-enabled="tradingEnabled"
          :name="flowerLabel"
          @changed="load"
          @open-single="openSingleSellerAccount"
        />

        <template v-if="sellViewMode === 'single'">
        <form @submit.prevent>
          <MarketAccountSelect
            v-model="sellerAccount"
            :accounts="marketAccounts"
            label="卖家果园"
            placeholder="选择果园，查看我的卖单"
            :disabled="writing || sellerDirty"
          />
          <TradeEligibilityChecks
            ref="sellerChecks"
            show-resources
            :seller-settings="sellerOptions"
            :account-id="sellerAccount"
            role="卖家"
            :read="readEligibility"
            :active="active"
            :disabled="writing"
            @ready="sellerReady = $event"
            @resource-warning="acceptSellerWarning"
          />
          <FlowerSellerGroups
            ref="sellerGroups"
            :account-id="sellerAccount"
            :platform="sellerAccountPlatform"
            :api="api"
            :active="active"
            :ready="sellerReady"
            :market-enabled="tradingEnabled"
            :settings="sellerOptions"
            :disabled="writing || sellerDirty"
            :check="checkSeller"
            :name="flowerLabel"
            @busy="writing = $event"
            @changed="load"
            @existing="showMyListings"
            @listed="acceptSellerListings"
            @history="priceHistoryTarget = $event"
          >
            <template #after-list>
              <section v-if="mineTotal > 0 || mine.length || minePage > 1" class="legacy-listings">
                <div class="market-heading">
                  <h3>其他卖单</h3>
                  <label class="market-search">
                    搜索本页卖单
                    <input v-model="search" aria-label="搜索水果" placeholder="水果名或编号" />
                  </label>
                </div>
                <p class="muted">
                  单独发布或原价格组已失效的旧挂单。下架后可重新发布；预留和交割中的挂单须等待处理完成。
                </p>
                <p v-if="!filteredListings.length && !loading" class="muted">
                  本页暂无匹配的卖单。
                </p>
                <div class="market-listings">
                  <article v-for="row in filteredListings" :key="row.id" class="market-listing">
                    <strong>{{ flowerLabel(row.flowerId, row.platform, row.flowerName) }}</strong>
                    <small>
                      卖单 #{{ row.id }} · {{ marketPlatformName(row.platform) }} ·
                      {{ row.serverId }}区 · {{ row.sellerDisplayName }}
                    </small>
                    <p>
                      <b>{{ coinText(row.pricePerGroup) }} 果贸币 / 组</b>
                      <button
                        type="button"
                        class="market-price-link"
                        @click="
                          priceHistoryTarget = {
                            accountId: row.accountId,
                            flowers: [
                              {
                                id: row.flowerId,
                                name: flowerLabel(row.flowerId, row.platform, row.flowerName),
                              },
                            ],
                          }
                        "
                      >
                        ▥ 成交行情
                      </button>
                    </p>
                    <p>
                      可售 {{ row.remainingGroups }} 组 · 预留 {{ row.reservedGroups }} 组 ·
                      {{ marketStatus(row.status) }}
                    </p>
                    <button
                      class="button"
                      :disabled="writing || row.status === 'closed' || row.reservedGroups > 0"
                      @click="unlist(row)"
                    >
                      下架卖单
                    </button>
                    <p v-if="row.reservedGroups > 0" class="muted">
                      已有 {{ row.reservedGroups }} 组被预留或正在交割，待处理结束后可撤销剩余挂单。
                    </p>
                  </article>
                </div>
                <div class="market-pagination">
                  <button
                    class="button"
                    :disabled="currentListingPage <= 1 || loading || writing"
                    @click="pageListings(-1)"
                  >
                    上一页
                  </button>
                  <span>第 {{ currentListingPage }} 页 · 共 {{ currentListingTotal }} 笔</span>
                  <button
                    class="button"
                    :disabled="currentListingPage * 20 >= currentListingTotal || loading || writing"
                    @click="pageListings(1)"
                  >
                    下一页
                  </button>
                </div>
              </section>
            </template>
            <template #before-editor>
              <FlowerSellerSettings
                ref="sellerSettings"
                :account-id="sellerAccount"
                :api="api"
                :active="active"
                :disabled="writing"
                :operations-allowed="marketAllowed"
                @state="acceptSellerSettings"
                @dirty="sellerDirty = $event"
                @saved="refreshSellerGroups"
              />
            </template>
          </FlowerSellerGroups>
        </form>
        <p>
          实际交割按本角色已保存的出售设置执行，交易期间不中断日常挂机。密码上架（1 勾玉 / 组）和购买上架次数消耗卖家勾玉；买家另付游戏金币，果贸币不抵扣游戏费用。
        </p>
        </template>
      </section>
      <section v-if="tab === 'buyer' || tab === 'seller' || tab === 'history'" class="panel market-records">
        <h2>
          {{ tab === 'buyer' ? '我的买单' : tab === 'seller' ? '我的成交卖单' : '交易记录' }}
        </h2>
        <p class="muted market-records-intro">
          {{
            tab === 'buyer'
              ? '关掉进度窗口，也可以随时从这里找回来。'
              : tab === 'seller'
                ? '每一笔交付，都有迹可循。'
                : '成交与退款，各有清楚的记录。'
          }}
        </p>
        <p v-if="!shownOrders.length && !loading" class="muted">暂无订单。</p>
        <div v-for="row in shownOrders" :key="row.id" class="market-history-item">
          <button class="market-order-row" @click="viewOrder(row.id)">
            <FruitImage :fruit-id="row.flowerId" :size="48" />
            <span class="market-record-copy">
              <strong>{{ flowerLabel(row.flowerId, orderPlatform(row)) }}</strong>
              <small
                v-if="tab === 'seller' || (tab === 'history' && row.viewerRole === 'seller')"
                class="market-record-role"
                >卖果角色：{{ orderSellerLabel(row) }}</small
              >
              <small
                >{{ accountDate(row.createdAt) }} · 成交 {{ row.completedGroups }}/{{ row.groups }} 组</small
              >
              <small v-if="marketOrderQueue(row)" class="market-queue-summary">
                {{ marketOrderQueue(row)?.title }}<br />{{ marketOrderQueue(row)?.progress }}
              </small>
              <small class="market-record-id">订单 #{{ row.id }}</small>
            </span>
            <span class="market-record-state">
              <FlowerOrderSeal
                v-if="orderSeal(row.status)"
                :order-id="row.id"
                :status="row.status"
                compact
              />
              <b v-else>{{ marketStatus(row.status) }}</b>
              <span class="market-record-amount"
                >{{ coinText(row.totalCoins) }} <small>果贸币</small></span
              >
              <span aria-hidden="true">›</span>
            </span>
          </button>
          <button
            v-if="row.checkoutId && marketAccounts.some((a) => a.id === row.buyerAccountId)"
            class="button"
            :disabled="writing"
            @click="viewCheckout(row)"
          >
            查看整笔购买
          </button>
        </div>
        <div class="market-pagination">
          <button
            class="button"
            :disabled="orderPage <= 1 || loading || writing"
            @click="
              orderPage--;
              load();
            "
          >
            上一页
          </button>
          <span>第 {{ orderPage }} 页 · 共 {{ orderCount }} 笔</span>
          <button
            class="button"
            :disabled="orderPage * 20 >= orderCount || loading || writing"
            @click="
              orderPage++;
              load();
            "
          >
            下一页
          </button>
        </div>
      </section>
      <section v-if="pending" class="panel">
        <p>
          有一笔买果结果待核对：{{ pending.summary }}。请求标识 {{ pending.requestId }}。请先核对这笔订单。
        </p>
        <button class="button primary" :disabled="writing" @click="checkPending">
          核对订单结果
        </button>
        <button class="button" :disabled="writing" @click="resumeBuy">查看原购买请求</button>
      </section>
      <a-modal
        class="flower-market-surface"
        :open="buyOpen"
        title="确认购买水果"
        :confirm-loading="writing"
        :closable="!writing"
        :keyboard="!writing"
        :mask-closable="false"
        :cancel-button-props="{ disabled: writing }"
        :ok-button-props="{ disabled: !tradingEnabled || (!pending && (!buyerReady || !buyerAccount)) }"
        ok-text="确认托管并下单"
        @ok="buy"
        @cancel="buyOpen = false"
      >
        <template v-if="buying">
          <p>{{ flowerLabel(buying.flowerId, buying.platform, buying.flowerName) }} · {{ buying.serverId }}区</p>
          <label class="market-field">
            买家果园
            <select aria-label="买家果园" v-model.number="buyerAccount" :disabled="!!pending || writing">
              <option :value="0">选择同渠道在线果园（可跨区）</option>
              <option
                v-for="a in buyerAccounts"
                :key="a.id"
                :value="a.id"
                :disabled="a.id === buying.accountId"
              >
                {{ a.label }} · {{ a.serverId }}区 · {{ marketPlatformName(a.platform) }}
              </option>
            </select>
          </label>
          <TradeEligibilityChecks
            ref="buyerChecks"
            :account-id="buyerAccount"
            role="买家"
            :read="readEligibility"
            :active="active"
            :disabled="writing"
            :auto-refresh="buyOpen && !pending"
            @ready="buyerReady = $event"
          />
          <label class="market-field">
            购买组数
            <input
              aria-label="购买组数"
              type="number"
              min="1"
              :max="Math.min(20, buying.remainingGroups)"
              step="1"
              v-model.number="buyGroups"
              :disabled="!!pending || writing"
            />
          </label>
          <dl class="market-quote">
            <div>
              <dt>每组平台价格</dt>
              <dd>{{ coinText(buying.pricePerGroup) }} 果贸币</dd>
            </div>
            <div>
              <dt>托管总额</dt>
              <dd>{{ coinText(buyTotal) }} 果贸币</dd>
            </div>
            <div>
              <dt>剩余挂单数量</dt>
              <dd>{{ buying.remainingGroups }} 组</dd>
            </div>
          </dl>
          <p>
            卖方密码上架每架授权上限 {{ buying.maxAppointCost ?? '—' }} 勾玉，本次卖方最多消耗
            {{ buying.maxAppointCost == null ? '—' : buyGroups * buying.maxAppointCost }} 勾玉。
          </p>
          <p>
            买家还需支付游戏金币，卖家加密上架会消耗勾玉（1 勾玉 / 组）；执行前核验当前游戏成本及余额。果贸币为平台交易对价。
          </p>
          <p class="muted">
            双方须空着好友位且在线；交易期间不中断日常挂机，买家最多同时与
            {{ BUYER_MAX_CONCURRENT_ORDERS }} 位卖家并发加好友交割。正常交易按双边成交凭据结算；顶号后核对30秒仍无法确认的本轮款项，买家顶号付卖家，卖家顶号退买家。双方均顶号时，以系统最先检测到的顶号方为准。卖家已成功上架后若买家游戏金币不足，同样按本轮单价向卖家赔付果贸币，未上架部分退款。
          </p>
        </template>
        <p v-if="submitError" class="market-error" role="alert">{{ submitError }}</p>
      </a-modal>
      <a-modal
        class="flower-market-surface delivery-detail-modal"
        :open="detailOpen"
        :footer="null"
        :width="680"
        title="订单进度"
        centered
        @cancel="closeDetail"
      >
        <div
          ref="deliveryScroll"
          class="delivery-detail-scroll"
          @wheel.passive="manualDeliveryView = true"
          @touchmove.passive="manualDeliveryView = true"
        >
          <section
            v-if="detailCheckout && detailCheckout.orders.length > 1"
            class="delivery-checkout-summary"
            aria-label="整笔购买进度"
          >
            <div class="market-heading">
              <div>
                <strong>本次购买 · {{ marketStatus(detailCheckout.status) }}</strong>
                <p class="muted">
                  {{ deliverySellerNumbers.size }} 位卖家 · {{ deliveryModeSummary }}，交易不中断日常挂机，各单结果单独记录
                </p>
              </div>
              <button
                type="button"
                class="button"
                :disabled="detailCheckoutBusy"
                @click="readDetailCheckout(detailCheckout.id)"
              >
                刷新整笔进度
              </button>
            </div>
            <div class="delivery-summary-figures">
              <span>托管 <b>{{ coinText(detailCheckout.totalCoins) }}</b></span>
              <span>已付 <b>{{ coinText(detailCheckout.paidCoins) }}</b></span>
              <span>已退 <b>{{ coinText(detailCheckout.refundCoins) }}</b> 果贸币</span>
              <span>成交 {{ detailCheckout.completedGroups }}/{{ detailCheckout.groups }} 组</span>
            </div>
            <p v-if="!terminalOrder(detailCheckout.status)" class="muted">
              已确认购买，不能主动取消。{{
                detailCheckout.deliveryMode === 'buyer_concurrent'
                  ? `当前 ${activeConcurrentCount} 笔并发交割中（买家最多同时与 ${detailCheckout.buyerConcurrency || BUYER_MAX_CONCURRENT_ORDERS} 位卖家并发加好友交割），交易不中断日常挂机。`
                  : detailCheckout.deliveryMode === 'seller_pipeline'
                    ? '卖家可提前准备，各单分别核对结算。'
                    : '各卖家依次交割；'
              }}卖家失败只结束该卖家的未成交部分，其他卖家继续。
            </p>
          </section>
          <p
            v-if="
              manualDeliveryView &&
              detailCheckout &&
              detailCheckout.orders.length > 1 &&
              currentDeliveryOrder(detailCheckout)
            "
            class="delivery-follow-note"
          >
            正在查看手动选择的交割记录。
            <button type="button" class="market-text-button" @click="resumeDeliveryFollow">
              跟随当前交割
            </button>
          </p>
          <span class="market-visually-hidden" role="status" aria-live="polite">{{
            completionAnnouncement
          }}</span>
          <p v-if="detailCheckoutError" class="market-error" role="alert">
            {{ detailCheckoutError }}
          </p>
          <section
            v-for="seller in deliverySellerGroups"
            :key="seller.key"
            :class="{ 'delivery-seller-group': seller.orders.length > 1 }"
            :data-seller-group="seller.key"
          >
            <div v-if="seller.orders.length > 1" class="delivery-seller-heading">
              <div>
                <strong>卖家 {{ seller.number }} · 多订单购买</strong>
                <small
                  >{{ seller.orders.length }} 笔交割 · 成交 {{ seller.completedGroups }}/{{
                    seller.groups
                  }}
                  组</small
                >
              </div>
              <div>
                <span>已付 {{ coinText(seller.paidCoins) }} 果贸币</span>
                <small
                  >托管 {{ coinText(seller.totalCoins) }} · 已退
                  {{ coinText(seller.refundCoins) }}</small
                >
              </div>
            </div>
            <section
              v-for="order in seller.orders"
              :key="order?.id || 'single'"
              :data-order-id="order?.id"
              :class="{ 'delivery-order-card': !!order, expanded: order && detailId === order.id }"
            >
              <button
                v-if="order"
                type="button"
                class="delivery-order-toggle"
                :aria-expanded="detailId === order.id"
                :aria-controls="'delivery-panel-' + order.id"
                @click="toggleCheckoutOrder(order.id)"
              >
                <FruitImage :fruit-id="order.flowerId" :size="38" />
                <span class="delivery-order-summary">
                  <small
                    >卖家 {{ deliverySellerNumbers.get(order.sellerAccountId) }} · 订单 #{{
                      order.id.slice(0, 8)
                    }}</small
                  >
                  <b>{{ flowerLabel(order.flowerId, orderPlatform(order)) }}</b>
                  <small>上架方式：{{ marketListingMode(order.listingMode) }}</small>
                  <small>成交 {{ order.completedGroups }}/{{ order.groups }} 组</small>
                  <small v-if="marketOrderQueue(order)">{{ marketOrderQueue(order)?.title }}</small>
                </span>
                <span class="delivery-order-state">
                  <FlowerOrderSeal
                    :order-id="order.id"
                    :status="order.status"
                    compact
                    :pulse="completionPulses[order.id] || 0"
                    :animate="detailId !== order.id && !playedCompletions[order.id]"
                    @played="rememberCompletion"
                  />
                  <b v-if="!orderSeal(order.status)">{{ deliveryOrderPhase(order) }}</b>
                  <span>
                    {{ detailId === order.id ? '收起' : '展开' }}
                    <span aria-hidden="true">{{ detailId === order.id ? '⌃' : '⌄' }}</span>
                  </span>
                </span>
              </button>
              <div
                v-if="!order || detailId === order.id"
                :id="order ? 'delivery-panel-' + order.id : undefined"
                :class="{ 'delivery-order-body': !!order }"
                @focusin="manualDeliveryView = true"
              >
                <p v-if="detailBusy && !detail" class="muted" role="status">正在读取订单进度…</p>
                <p v-if="detailError" class="market-error" role="alert">{{ detailError }}</p>
                <p v-if="detailReadError" class="market-error" role="alert">
                  {{ detailReadError }}
                </p>
                <template v-if="detail">
                  <div class="market-heading delivery-receipt-tools">
                    <small class="delivery-receipt-id"
                      >订单 #{{ detail.id }} · {{ marketStatus(detail.status) }}</small
                    >
                    <button class="button" :disabled="detailBusy" @click="readOrderDetail()">
                      刷新
                    </button>
                  </div>
                  <div class="delivery-receipt-heading" :data-receipt-id="detail.id">
                    <div class="delivery-receipt-title">
                      <p class="delivery-order-flower">
                        {{ flowerLabel(detail.flowerId, orderPlatform(detail)) }}
                      </p>
                      <h3>
                        {{
                          detail.status === 'completed'
                            ? '这份鲜果，已送达'
                            : ['partial', 'partially_completed'].includes(detail.status)
                              ? '已成交部分完成结算'
                              : detail.status === 'cancelled'
                                ? '本次订单已取消'
                                : detail.status === 'failed'
                                  ? '本次交割已结束'
                                  : ['seller_prepare', 'seller_wait'].includes(detail.phase)
                                    ? deliveryOrderPhase(detail)
                                    : detail.status === 'queued'
                                      ? '等待交割安排'
                                      : detail.deliveryRole === 'seller_cleanup' ||
                                          detail.phase === 'release'
                                        ? '成交正在安全收尾'
                                        : '水果正在交割'
                        }}
                      </h3>
                      <span class="delivery-shelf-chip"
                        >上架方式：{{ marketListingMode(detail.listingMode) }}</span
                      >
                    </div>
                    <FlowerOrderSeal
                      :key="detail.id"
                      :order-id="detail.id"
                      :status="detail.status"
                      :date="accountDate(detail.updatedAt).split(' ')[0]"
                      :pulse="completionPulses[detail.id] || 0"
                      :animate="detailOpen && detailId === detail.id && !playedCompletions[detail.id]"
                      @played="rememberCompletion"
                    />
                  </div>
                  <div class="market-steps delivery-phase-track" aria-label="交易阶段">
                    <span
                      v-for="phase in ['seller_prepare', 'seller_wait'].includes(detail.phase)
                        ? ['seller_prepare', 'seller_wait', ...phases]
                        : phases"
                      :key="phase"
                      :class="{
                        active: !terminalOrder(detail.status) && detail.phase === phase,
                        completed: detail.status === 'completed' && phase === 'finished',
                      }"
                      >{{ marketPhase(phase) }}</span
                    >
                  </div>
                  <p class="delivery-current-phase">
                    当前{{ terminalOrder(detail.status) ? '状态' : '阶段' }}：{{
                      terminalOrder(detail.status)
                        ? marketStatus(detail.status)
                        : deliveryOrderPhase(detail)
                    }}；成交 {{ detail.completedGroups }}/{{ detail.groups }} 组。
                  </p>
                  <aside
                    v-if="marketOrderQueue(detail)"
                    class="delivery-queue-note"
                    aria-label="买家交割排队进度"
                  >
                    <strong>{{ marketOrderQueue(detail)?.title }}</strong>
                    <p>{{ marketOrderQueue(detail)?.progress }}</p>
                    <p>等待时长暂无法估计；排位随订单刷新更新。同一卖家的不同水果可能分为多笔。</p>
                  </aside>
                  <p v-if="detail.failureReason" class="market-error" role="alert">
                    {{ detail.liabilitySettlement ? '责任结算' : '失败原因' }}：{{
                      detail.failureReason
                    }}
                  </p>
                  <p v-if="detail.liabilitySettlement" class="muted">
                    第 {{ detail.liabilitySettlement.round }} 组{{
                      detail.liabilitySettlement.reason === 'buyer_insufficient_gold'
                        ? '因买家游戏金币不足按责任'
                        : '按顶号责任'
                    }}{{ detail.liabilitySettlement.recipient === 'seller' ? '付款' : '退款' }}
                    {{ coinText(detail.liabilitySettlement.amount) }} 果贸币，已包含在下方账单；不增加确认成交组数。
                  </p>
                  <dl class="market-quote delivery-receipt-bill">
                    <div>
                      <dt>托管总额</dt>
                      <dd>{{ coinText(detail.totalCoins) }} 果贸币</dd>
                    </div>
                    <div>
                      <dt>已付款额</dt>
                      <dd>{{ coinText(detail.paidCoins) }} 果贸币</dd>
                    </div>
                    <div>
                      <dt>退款额</dt>
                      <dd>{{ coinText(detail.refundCoins) }} 果贸币</dd>
                    </div>
                    <div>
                      <dt>交易手续费</dt>
                      <dd>{{ coinText(detail.feeCoins) }} 果贸币</dd>
                    </div>
                  </dl>
                  <p
                    v-if="terminalOrder(detail.status)"
                    class="delivery-result-note"
                    :class="{ 'is-partial': detail.status !== 'completed' }"
                  >
                    {{
                      detail.status === 'completed'
                        ? '本单成交已结算，完整交割记录保留在下方。'
                        : '本次交割已结束，成交与退款金额以账单为准。'
                    }}
                  </p>
                  <p class="muted delivery-updated">
                    更新于 {{ accountDate(detail.updatedAt) }}。关闭窗口不会取消后台交易，且交易不中断日常挂机。
                  </p>
                  <div class="delivery-log-heading">
                    <h4>交割记录</h4>
                    <span>北京时间 UTC+8</span>
                  </div>
                  <ol
                    class="market-events delivery-event-timeline"
                    @pointerdown="manualDeliveryView = true"
                  >
                    <li v-for="evt in displayedDeliveryEvents" :key="evt.id">
                      <time>{{ accountDate(evt.at) }}</time>
                      <span>{{
                        evt.message === '交易阶段：' + evt.phase
                          ? '交易阶段：' + marketPhase(evt.phase)
                          : evt.message
                      }}</span>
                    </li>
                  </ol>
                  <button
                    v-if="detail.events.length > 3"
                    type="button"
                    class="market-text-button delivery-log-toggle"
                    :aria-expanded="showAllDeliveryEvents"
                    @click="toggleDeliveryEvents"
                  >
                    {{
                      showAllDeliveryEvents
                        ? '收起交割记录'
                        : '查看全部 ' + detail.events.length + ' 条记录'
                    }}
                  </button>
                  <p v-if="!terminalOrder(detail.status) && !sellerCanCancel(detail)" class="muted">
                    购买已受理，不能主动取消或停止交割；异常订单由系统核对后退款。
                  </p>
                  <div class="market-actions">
                    <button
                      v-if="sellerCanCancel(detail)"
                      class="button"
                      :disabled="writing"
                      @click="cancelOrder"
                    >
                      结束我的剩余交割
                    </button>
                    <button
                      v-if="sellerCanCancel(detail)"
                      class="button"
                      :disabled="writing"
                      @click="safeStop"
                    >
                      取消交易并安全停止我的果园
                    </button>
                  </div>
                </template>
              </div>
            </section>
          </section>
        </div>
        <div class="delivery-modal-footer">
          <p>关闭窗口不会取消交易。<br />可从「我的买单」再次查看。</p>
          <button type="button" class="button primary" @click="closeDetail">
            {{
              detailCheckout
                ? terminalOrder(detailCheckout.status)
                  ? '收好结单'
                  : '继续逛果市'
                : detail && terminalOrder(detail.status)
                  ? '收好结单'
                  : '继续逛果市'
            }}
          </button>
        </div>
      </a-modal>
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  ref,
  computed,
  watch,
  nextTick,
  onMounted,
  onBeforeUnmount,
  getCurrentInstance,
} from 'vue'
import { useRouter } from 'vue-router'
import { Modal } from 'ant-design-vue'
import FlowerSellerGroups from './FlowerSellerGroups.vue'
import FlowerSellConsole from './FlowerSellConsole.vue'
import TradeEligibilityChecks from './TradeEligibilityChecks.vue'
import FlowerQuoteShop from './FlowerQuoteShop.vue'
import FlowerAutoRestock from './FlowerAutoRestock.vue'
import FlowerSellerSettings from './FlowerSellerSettings.vue'
import MarketAccountSelect from './MarketAccountSelect.vue'
import FlowerPriceHistory from './FlowerPriceHistory.vue'
import FruitImage from './FruitImage.vue'
import FlowerOrderSeal from './FlowerOrderSeal.vue'
import { isLiveOrderCompletion, orderSeal } from '../utils/flowerOrderPresentation'
import type { PriceHistoryTarget } from '../utils/flowerPriceHistory'
import {
  groupCheckoutSellers,
  type SellerMarketSettings,
  type FlowerCheckout,
} from '../utils/flowerQuote'
import { useMarketSession, accountDate } from '../features/flower-market/useMarketSession'
import { fruitLabelByChannel } from '../utils/fruitCatalog'
import { getCurrentUser } from '../utils/userUtils'
import '../features/flower-market/market.css'
import {
  BUYER_MAX_CONCURRENT_ORDERS,
  GROUP_SIZE,
  coinText,
  marketTradingEnabled,
  marketPlatformName,
  sameMarketChannel,
  integerInput,
  orderTotal,
  confirmedPrice,
  marketData,
  marketError,
  isUnknownWrite,
  marketStatus,
  marketPhase,
  marketListingMode,
  marketOrderQueue,
  terminalOrder,
  isMarketId,
  pendingKey,
  readPending,
  persistPending,
  type MarketSettings,
  type MarketWallet,
  type MarketAccount,
  type Listing,
  type MarketOrder,
  type MarketOrderSummary,
  type PendingMarketWrite,
} from '../utils/flowerMarket'
import { useFlowerMarketSettingsRefresh } from '../utils/useFlowerMarketEntries'

const props = defineProps<{ userId?: number }>()
const emit = defineEmits<{
  navigate: [view: 'flower-wallet' | 'flower-market']
  'refresh-accounts': []
}>()

const router = useRouter()
const instance = getCurrentInstance()
const resolvedUserId = computed(() => props.userId || getCurrentUser()?.id || 0)
const { active, api, ownerId } = useMarketSession(() => resolvedUserId.value)

function navigateToWallet() {
  if (instance?.vnode.props?.onNavigate) {
    emit('navigate', 'flower-wallet')
  } else {
    void router.push('/flower-wallet')
  }
}

const priceHistoryTarget = ref<PriceHistoryTarget | null>(null)
const dialogs = new Set<ReturnType<typeof Modal.confirm>>()
function confirm(options: Parameters<typeof Modal.confirm>[0]) {
  const handle = Modal.confirm({
    ...options,
    afterClose: () => {
      dialogs.delete(handle)
      if (options.afterClose) options.afterClose()
    },
  })
  dialogs.add(handle)
}

const settings = ref<MarketSettings | null>(null)
const wallet = ref<MarketWallet | null>(null)
const marketAccounts = ref<MarketAccount[]>([])
const listings = ref<Listing[]>([])
const mine = ref<Listing[]>([])
const orders = ref<MarketOrder[]>([])
const settingsReadFailed = ref(false)
const loading = ref(false)
const writing = ref(false)
const error = ref('')
const notice = ref('')
const search = ref('')
const tab = ref('market')

// 开市状态只决定本次页面准入；后台数据刷新不能打断已经进入的买卖。
// 新进入/浏览器刷新会重新挂载，显式“刷新果市”也会重新检查。
const entryAllowed = ref<boolean | null>(null)
const operationSettings = computed(() =>
  loading.value || settingsReadFailed.value || !settings.value
    ? null
    : {
        ...settings.value,
        marketEntryVisible: entryAllowed.value === true,
        enabled: entryAllowed.value === true,
      },
)
const marketVisible = computed(() => entryAllowed.value === true)
const marketAllowed = computed(() => operationSettings.value?.marketEntryVisible === true)
const tradingEnabled = computed(() => marketTradingEnabled(operationSettings.value))
useFlowerMarketSettingsRefresh(load)

let switchingTab = false
const sellerSaveNotice = '出售设置保存结果待核对，请先在出售设置中重新读取。'
async function selectTab(next: string) {
  if (switchingTab || next === tab.value) return
  if (sellerDirty.value && next !== tab.value) {
    switchingTab = true
    let result: 'saved' | 'draft' | 'error'
    try {
      result = (await sellerSettings.value?.flush()) ?? 'draft'
    } finally {
      switchingTab = false
    }
    if (!active()) return
    if (result === 'saved') {
      tab.value = next
      return
    }
    if (result === 'error') {
      notice.value = sellerSaveNotice
      return
    }
    confirm({
      title: '出售设置尚未保存',
      content: '是否放弃未保存的修改并切换？',
      okText: '放弃并切换',
      cancelText: '继续修改',
      onOk: () => {
        if (active()) {
          sellerDirty.value = false
          tab.value = next
        }
      },
    })
  } else {
    tab.value = next
  }
}

const tabs = [
  { key: 'market', label: '购买水果' },
  { key: 'mine', label: '出售水果' },
  { key: 'buyer', label: '我的买单' },
  { key: 'seller', label: '成交卖单' },
  { key: 'history', label: '交易记录' },
  { key: 'restock', label: '自动补库存' },
]
const phases = [
  'prepare',
  'friends',
  'apply',
  'accept',
  'friends_verify',
  'put',
  'buy',
  'proof',
  'cancel',
  'release',
  'finished',
]

const myListingsPanel = ref<HTMLElement | null>(null)
const myListingsHeading = ref<HTMLElement | null>(null)
const sellViewMode = ref<'shared' | 'single'>('shared')
const sellConsole = ref<InstanceType<typeof FlowerSellConsole> | null>(null)
const sellerGroups = ref<InstanceType<typeof FlowerSellerGroups> | null>(null)
function openSingleSellerAccount(accountId: number) {
  sellerAccount.value = accountId
  sellViewMode.value = 'single'
}
const checkSeller = async () => {
  const checks = sellerChecks.value
  if (!checks) return false
  if (await checks.refresh()) return true
  throw new Error(checks.getFailureMessage())
}

const visibleTabs = computed(() =>
  marketVisible.value ? tabs : tabs.filter((item) => !['market', 'mine'].includes(item.key)),
)
const listingPage = ref(1)
const minePage = ref(1)
const orderPage = ref(1)
const listingTotal = ref(0)
const mineTotal = ref(0)
const orderCount = ref(0)
const currentListingPage = computed(() => (tab.value === 'mine' ? minePage.value : listingPage.value))
const currentListingTotal = computed(() =>
  tab.value === 'mine' ? mineTotal.value : listingTotal.value,
)
function pageListings(delta: number) {
  if (tab.value === 'mine') minePage.value += delta
  else listingPage.value += delta
  void load()
}

let version = 0
let detailVersion = 0
let timer: ReturnType<typeof setInterval> | undefined

function flowerLabel(id: number | undefined, platform?: number, fallbackName?: string) {
  return fruitLabelByChannel(id, platform, fallbackName)
}

function orderPlatform(order: MarketOrder) {
  return (
    orderSellerAccounts.value.get(order.buyerAccountId)?.platform ??
    orderSellerAccounts.value.get(order.sellerAccountId)?.platform
  )
}

const readEligibility = (accountId: number) =>
  api.get(`/api/flower-market/accounts/${accountId}/eligibility`, { handleErrorLocally: true })
const sellerChecks = ref<InstanceType<typeof TradeEligibilityChecks> | null>(null)
const buyerChecks = ref<InstanceType<typeof TradeEligibilityChecks> | null>(null)
const sellerReady = ref(false)
const buyerReady = ref(false)
const sellerOptions = ref<SellerMarketSettings | null>(null)
const sellerDirty = ref(false)
const sellerSettings = ref<InstanceType<typeof FlowerSellerSettings> | null>(null)
function acceptSellerSettings(value: SellerMarketSettings | null) {
  sellerOptions.value = value
  if (value && notice.value === sellerSaveNotice) notice.value = ''
}

const quoteShop = ref<InstanceType<typeof FlowerQuoteShop> | null>(null)
const autoRestock = ref<InstanceType<typeof FlowerAutoRestock> | null>(null)
const detailCheckout = ref<FlowerCheckout | null>(null)
const detailCheckoutId = ref('')
const detailCheckoutBusy = ref(false)
const detailCheckoutError = ref('')
const deliveryScroll = ref<HTMLElement | null>(null)
const manualDeliveryView = ref(false)
const showAllDeliveryEvents = ref(false)
const completionPulses = ref<Record<string, number>>({})
const playedCompletions = ref<Record<string, boolean>>({})
const completionAnnouncement = ref('')

function rememberCompletion(id: string) {
  playedCompletions.value = { ...playedCompletions.value, [id]: true }
}

const displayedDeliveryEvents = computed(() =>
  showAllDeliveryEvents.value ? (detail.value?.events ?? []) : (detail.value?.events ?? []).slice(-3),
)

function observeOrderCompletion(
  previous: { id: string; status: string } | undefined | null,
  next: { id: string; status: string; flowerId: number; buyerAccountId?: number; sellerAccountId?: number },
) {
  if (!previous || previous.id !== next.id) return
  const container = deliveryScroll.value
  const row = container?.querySelector<HTMLElement>(
    `[data-order-id="${next.id}"], [data-receipt-id="${next.id}"]`,
  )
  const rect = row?.getBoundingClientRect()
  const bounds = container?.getBoundingClientRect()
  const visible = Boolean(
    detailOpen.value &&
      !document.hidden &&
      rect &&
      bounds &&
      rect.height > 0 &&
      rect.width > 0 &&
      rect.bottom > Math.max(0, bounds.top) &&
      rect.top < Math.min(window.innerHeight, bounds.bottom),
  )
  if (!isLiveOrderCompletion(previous.status, next.status, visible, Boolean(completionPulses.value[next.id]))) {
    return
  }
  completionPulses.value = { ...completionPulses.value, [next.id]: 1 }
  completionAnnouncement.value =
    flowerLabel(
      next.flowerId,
      next.buyerAccountId
        ? orderSellerAccounts.value.get(next.buyerAccountId)?.platform
        : undefined,
    ) + '，已结单。'
}

function toggleDeliveryEvents() {
  manualDeliveryView.value = true
  showAllDeliveryEvents.value = !showAllDeliveryEvents.value
}

function resumeDeliveryFollow() {
  manualDeliveryView.value = false
  const current = currentDeliveryOrder(detailCheckout.value)
  if (current) followDeliveryOrder(current.id)
}

let checkoutDetailVersion = 0
let checkoutCountSignature = ''

const activeConcurrentCount = computed(() => {
  const data = detailCheckout.value
  if (!data) return 0
  if (Array.isArray(data.activeBuyerOrderIds) && data.activeBuyerOrderIds.length) {
    return data.activeBuyerOrderIds.length
  }
  return data.orders.filter((order) => !terminalOrder(order.status) && order.status !== 'queued')
    .length
})

const deliveryModeSummary = computed(() => {
  const data = detailCheckout.value
  if (!data) return '按顺序交割'
  if (data.deliveryMode === 'buyer_concurrent') {
    const concurrency = data.buyerConcurrency || BUYER_MAX_CONCURRENT_ORDERS
    return `最多同时与 ${concurrency} 位卖家并发加好友交割`
  }
  if (data.deliveryMode === 'seller_pipeline') {
    return '卖家提前准备，买家依次交割'
  }
  return '按顺序交割'
})

const currentDeliveryOrder = (data: FlowerCheckout | null) => {
  if (!data) return undefined
  if (data.deliveryMode === 'buyer_concurrent') {
    if (Array.isArray(data.activeBuyerOrderIds) && data.activeBuyerOrderIds.length) {
      const activeIdSet = new Set(data.activeBuyerOrderIds)
      const matched = data.orders.find(
        (order) => activeIdSet.has(order.id) && !terminalOrder(order.status),
      )
      if (matched) return matched
    }
    return data.orders.find((order) => !terminalOrder(order.status) && order.status !== 'queued')
  }
  if (data.deliveryMode === 'seller_pipeline') {
    // 卖家准备/收尾可并行；只跟随服务端明确持有买家执行权的子单。
    return data.orders.find(
      (order) =>
        order.id === data.activeBuyerOrderId &&
        order.deliveryRole === 'buyer_active' &&
        !terminalOrder(order.status) &&
        order.status !== 'queued',
    )
  }
  return data.orders.find((order) => !terminalOrder(order.status) && order.status !== 'queued')
}

function deliveryOrderPhase(order: MarketOrder) {
  if (terminalOrder(order.status)) return marketStatus(order.status)
  if (order.deliveryRole === 'seller_preparing') return '卖家提前准备'
  if (order.deliveryRole === 'seller_ready') return '准备就绪，等待买家'
  if (order.deliveryRole === 'seller_cleanup') return '卖家安全收尾'
  if (order.status === 'queued') {
    return detailCheckout.value?.deliveryMode === 'buyer_concurrent'
      ? '等待并发槽位接入'
      : detailCheckout.value?.deliveryMode === 'seller_pipeline'
        ? '等待交割安排'
        : '排队等待前序交割'
  }
  return marketPhase(order.phase)
}

function collapseOrderDetail() {
  const focused = document.activeElement
  const panel = deliveryScroll.value?.querySelector<HTMLElement>('.delivery-order-card.expanded')
  if (focused && panel?.querySelector('.delivery-order-body')?.contains(focused)) {
    panel.querySelector<HTMLButtonElement>('.delivery-order-toggle')?.focus({ preventScroll: true })
  }
  showAllDeliveryEvents.value = false
  detailVersion++
  detailId.value = ''
  detail.value = null
  detailBusy.value = false
  detailError.value = detailReadError.value = ''
}

function followDeliveryOrder(id: string) {
  void viewOrder(id, true)
  void nextTick(() => {
    if (!detailOpen.value || detailId.value !== id) return
    const container = deliveryScroll.value
    const heading = container?.querySelector<HTMLElement>(
      '.delivery-order-card.expanded .delivery-order-toggle',
    )
    if (container && heading) {
      container.scrollTop +=
        heading.getBoundingClientRect().top - container.getBoundingClientRect().top
    }
  })
}

function clearCheckoutDetail() {
  checkoutDetailVersion++
  detailCheckoutId.value = ''
  detailCheckout.value = null
  detailCheckoutBusy.value = false
  detailCheckoutError.value = ''
  manualDeliveryView.value = false
}

function updateCheckoutDetail(data: FlowerCheckout) {
  if (!detailOpen.value || detailCheckoutId.value !== data.id) return
  if (detailCheckout.value && terminalOrder(detailCheckout.value.status) && !terminalOrder(data.status)) {
    return
  }
  const previous = detailCheckout.value
  const before = currentDeliveryOrder(previous)
  const current = currentDeliveryOrder(data)
  const previousSelected = previous?.orders.find((order) => order.id === detailId.value)
  const selected = data.orders.find((order) => order.id === detailId.value)
  const selectedFinished =
    previousSelected && !terminalOrder(previousSelected.status) && selected && terminalOrder(selected.status)
  for (const order of data.orders) {
    observeOrderCompletion(
      previous?.orders.find((row) => row.id === order.id),
      order,
    )
  }
  detailCheckout.value = data
  // 子组件成功同步也能恢复读错误；已接受的新进度使旧父请求的迟到失败失效。
  checkoutDetailVersion++
  detailCheckoutBusy.value = false
  detailCheckoutError.value = ''
  if (data.orders.length <= 1) return
  // 自动模式跟随交割；用户展开历史、读记录或滚动后保留视图，直至主动恢复跟随。
  if (!manualDeliveryView.value && (!previous || before?.id !== current?.id || selectedFinished)) {
    if (current) followDeliveryOrder(current.id)
    else collapseOrderDetail()
  }
}

function receiveCheckoutUpdate(data: FlowerCheckout) {
  if (!active() || !validCheckoutProgress(data)) return
  checkoutActive.value = !terminalOrder(data.status)
  updateCheckoutDetail(data)
  const signature = data.id + ':' + data.orders.map((order) => order.id + ':' + order.status).join('|')
  if (checkoutCountSignature !== signature) {
    checkoutCountSignature = signature
    void refreshBuyerCount()
  }
}

function openCheckoutDelivery(data: FlowerCheckout) {
  if (!active() || !marketVisible.value || !data.orders.length) return
  clearCheckoutDetail()
  detailCheckoutId.value = data.id
  detailCheckout.value = data
  const current = currentDeliveryOrder(data)
  if (data.orders.length > 1) {
    detailOpen.value = true
    if (current) followDeliveryOrder(current.id)
    else collapseOrderDetail()
  } else {
    void viewOrder(data.orders[0].id, true)
  }
}

const deliverySellerNumbers = computed(
  () =>
    new Map(
      [...new Set(detailCheckout.value?.orders.map((order) => order.sellerAccountId) ?? [])].map(
        (id, index) => [id, index + 1],
      ),
    ),
)
const deliverySellerGroups = computed(() =>
  detailCheckout.value && detailCheckout.value.orders.length > 1
    ? groupCheckoutSellers(detailCheckout.value)
    : [
        {
          key: 'single',
          number: 1,
          orders: [null] as (MarketOrder | null)[],
          groups: 0,
          completedGroups: 0,
          totalCoins: '0',
          paidCoins: '0',
          refundCoins: '0',
        },
      ],
)

function toggleCheckoutOrder(id: string) {
  if (!detailCheckout.value?.orders.some((order) => order.id === id)) return
  manualDeliveryView.value = true
  if (detailId.value === id) {
    collapseOrderDetail()
  } else {
    void viewOrder(id, true)
  }
}

async function viewCheckout(row: MarketOrder) {
  if (!row.checkoutId || !marketAccounts.value.some((a) => a.id === row.buyerAccountId) || !active()) {
    return
  }
  clearCheckoutDetail()
  detailCheckoutId.value = row.checkoutId
  manualDeliveryView.value = true
  await Promise.all([viewOrder(row.id, true), readDetailCheckout(row.checkoutId)])
}

async function viewRestockCheckout(checkoutId: string) {
  if (!checkoutId || !active()) return
  clearCheckoutDetail()
  detailCheckoutId.value = checkoutId
  detailOpen.value = true
  manualDeliveryView.value = false
  await readDetailCheckout(checkoutId)
}

async function readDetailCheckout(id: string) {
  if (!active() || !detailOpen.value || detailCheckoutId.value !== id || detailCheckoutBusy.value) {
    return
  }
  const request = ++checkoutDetailVersion
  const owner = resolvedUserId.value
  const current = () =>
    active() &&
    resolvedUserId.value === owner &&
    detailOpen.value &&
    request === checkoutDetailVersion &&
    detailCheckoutId.value === id
  detailCheckoutBusy.value = true
  try {
    const data = marketData<FlowerCheckout>(
      await api.get('/api/flower-market/checkouts/' + id, { handleErrorLocally: true }),
    )
    if (!current()) return
    if (data.id !== id || !validCheckoutProgress(data)) {
      throw new Error('整笔购买数据异常，请刷新核对')
    }
    receiveCheckoutUpdate(data)
  } catch (e) {
    if (current()) detailCheckoutError.value = progressReadFailure(e, !!detailCheckout.value)
  } finally {
    if (current()) detailCheckoutBusy.value = false
  }
}

function validCheckoutProgress(data: FlowerCheckout) {
  return (
    !!data &&
    isMarketId(data.id) &&
    Array.isArray(data.orders) &&
    data.orders.length > 0 &&
    data.orders.every((order) => !!order && isMarketId(order.id)) &&
    ['executing', 'completed', 'partial', 'cancelled'].includes(data.status) &&
    (!terminalOrder(data.status) || data.orders.every((order) => terminalOrder(order.status)))
  )
}

function progressReadFailure(cause: unknown, hasSnapshot: boolean) {
  return `进度暂时读取失败：${marketError(cause)}；${hasSnapshot ? '当前显示上次读取结果；' : ''}后台交易状态待核对，请勿重复下单。`
}

const sellerAccount = ref(0)
const sellerAccountPlatform = computed(
  () => marketAccounts.value.find((a) => a.id === sellerAccount.value)?.platform,
)
const sellerCapacityWarning = ref('')
const sellerHasListings = ref(false)
const sellerWarningOpen = ref(false)
const sellerTabWarning = computed(() => (sellerHasListings.value ? sellerCapacityWarning.value : ''))
let sellerWarningExpiry: ReturnType<typeof setTimeout> | undefined

function clearSellerWarning() {
  if (sellerWarningExpiry) clearTimeout(sellerWarningExpiry)
  sellerCapacityWarning.value = ''
  sellerWarningOpen.value = false
}

function acceptSellerWarning(accountId: number, message: string, validForMs: number) {
  if (!active() || accountId !== sellerAccount.value) return
  clearSellerWarning()
  if (!message || !Number.isFinite(validForMs) || validForMs <= 0) return
  sellerCapacityWarning.value = message
  sellerWarningExpiry = setTimeout(clearSellerWarning, Math.min(validForMs, 2_147_483_647))
}

function acceptSellerListings(accountId: number, value: boolean) {
  if (active() && accountId === sellerAccount.value) sellerHasListings.value = value
}

watch(sellerTabWarning, () => {
  sellerWarningOpen.value = false
})
watch(
  sellerAccount,
  () => {
    clearSellerWarning()
    sellerHasListings.value = false
    mine.value = []
    mineTotal.value = 0
    minePage.value = 1
    void load()
  },
  { flush: 'sync' },
)
watch(resolvedUserId, () => {
  clearSellerWarning()
  sellerHasListings.value = false
})
watch(marketVisible, (visible) => {
  if (!visible) {
    clearSellerWarning()
    sellerHasListings.value = false
  }
})

const buying = ref<Listing | null>(null)
const buyerAccount = ref(0)
const buyGroups = ref(1)
const buyOpen = ref(false)
const pending = ref<PendingMarketWrite | null>(null)
const submitError = ref('')
const detail = ref<MarketOrder | null>(null)
const detailId = ref('')
const detailOpen = ref(false)
const detailBusy = ref(false)
const detailError = ref('')
const detailReadError = ref('')
const pendingBuyerCount = ref<number | null>(null)
const checkoutActive = ref(false)

let buyerSummaryVersion = 0
let buyerSummaryRun = 0
let buyerSummaryAt = -Infinity
let buyerSummaryQueued = false
let buyerSummaryFlight: Promise<void> | null = null

function invalidateBuyerSummary() {
  buyerSummaryVersion++
  buyerSummaryRun++
  buyerSummaryQueued = false
  buyerSummaryFlight = null
  buyerSummaryAt = -Infinity
}

function refreshBuyerCount(force = false): Promise<void> {
  if (!active() || !settings.value || document.hidden) return Promise.resolve()
  if (buyerSummaryFlight) {
    if (force) {
      buyerSummaryVersion++
      buyerSummaryQueued = true
    }
    return buyerSummaryFlight
  }
  if (
    !force &&
    performance.now() - buyerSummaryAt <
      (pendingBuyerCount.value === 0 &&
      !pending.value &&
      !checkoutActive.value &&
      (!detailCheckout.value || terminalOrder(detailCheckout.value.status))
        ? 60_000
        : 15_000)
  ) {
    return Promise.resolve()
  }
  const request = buyerSummaryVersion
  const run = ++buyerSummaryRun
  buyerSummaryAt = performance.now()
  const task = Promise.resolve().then(async () => {
    try {
      const data = marketData<MarketOrderSummary>(
        await api.get('/api/flower-market/orders/summary', { handleErrorLocally: true }),
      )
      if (!active() || !settings.value || document.hidden || request !== buyerSummaryVersion) return
      if (!Number.isSafeInteger(data.pendingBuyerCount) || data.pendingBuyerCount < 0) return
      pendingBuyerCount.value = data.pendingBuyerCount
    } catch {
      /* 数量暂不可读时保留最后一次成功值，不把当前页或错误当成零。 */
    } finally {
      if (run === buyerSummaryRun) {
        buyerSummaryFlight = null
        if (buyerSummaryQueued) {
          buyerSummaryQueued = false
          void refreshBuyerCount(true)
        }
      }
    }
  })
  buyerSummaryFlight = task
  return task
}

function onMarketVisibility() {
  if (document.hidden) {
    buyerSummaryVersion++
    buyerSummaryRun++
    buyerSummaryQueued = false
    buyerSummaryFlight = null
    return
  }
  void refreshBuyerCount()
  void flushTradeRefresh()
}

watch(
  () => settings.value !== null,
  (ready) => {
    if (ready) void refreshBuyerCount(true)
    else invalidateBuyerSummary()
  },
)
watch(
  resolvedUserId,
  () => {
    version++
    tradeResourceVersion++
    entryAllowed.value = null
    settings.value = null
    settingsReadFailed.value = false
    wallet.value = null
    marketAccounts.value = []
    mine.value = []
    orders.value = []
    mineTotal.value = orderCount.value = 0
    pending.value = null
    error.value = notice.value = tradeRefreshError.value = ''
    tradeRefreshPending = tradeRefreshUrgent = false
    invalidateBuyerSummary()
    pendingBuyerCount.value = null
    checkoutActive.value = false
    completionPulses.value = {}
    playedCompletions.value = {}
    completionAnnouncement.value = ''
    closeDetail()
  },
  { flush: 'sync' },
)

const filteredListings = computed(() =>
  (tab.value === 'mine' ? mine.value : listings.value).filter(
    (row) =>
      !row.sellGroupId &&
      (flowerLabel(row.flowerId, row.platform, row.flowerName) + ' ' + row.flowerId).includes(
        search.value.trim(),
      ),
  ),
)
const shownOrders = computed(() => orders.value)

// 只用本网站用户已加载的角色卡，按订单卖家 ID 对应，不能取当前下拉框或买家角色。
const orderSellerAccounts = computed(
  () => new Map(marketAccounts.value.map((account) => [account.id, account])),
)
function orderSellerLabel(row: MarketOrder) {
  const id = row.sellerAccountId
  if (!Number.isSafeInteger(id) || id <= 0) return '角色信息暂不可用'
  const account = orderSellerAccounts.value.get(id)
  if (!account) return `角色卡 #${id}（当前角色列表未找到）`
  const name = account.label?.trim() || `角色卡 #${id}`
  return Number.isSafeInteger(account.serverId) && account.serverId > 0
    ? `${name} · ${account.serverId}区`
    : name
}

const buyerAccounts = computed(() =>
  marketAccounts.value.filter(
    (a) => buying.value?.platform != null && sameMarketChannel(a.platform, buying.value.platform),
  ),
)
const buyTotal = computed(() => orderTotal(buying.value?.pricePerGroup, buyGroups.value))

// 成交中的每组成交只合并刷新必要资源；不反复读设置、账号和隐藏的卖单。
const tradeRefreshError = ref('')
let tradeRefreshPending = false
let tradeRefreshUrgent = false
let tradeRefreshAt = -Infinity
let tradeRefreshFlight = false
let tradeResourceVersion = 0

function scheduleTradeRefresh(urgent = false) {
  tradeRefreshPending = true
  tradeRefreshUrgent ||= urgent === true
  void flushTradeRefresh()
}

async function flushTradeRefresh() {
  if (
    !active() ||
    document.hidden ||
    loading.value ||
    tradeRefreshFlight ||
    !tradeRefreshPending ||
    (!tradeRefreshUrgent && performance.now() - tradeRefreshAt < 15_000)
  ) {
    return
  }
  const urgent = tradeRefreshUrgent
  const request = ++tradeResourceVersion
  const owner = resolvedUserId.value
  const role =
    tab.value === 'buyer'
      ? 'buyer'
      : tab.value === 'seller'
        ? 'seller'
        : tab.value === 'history'
          ? 'all'
          : null
  const page = orderPage.value
  const currentTab = tab.value
  tradeRefreshPending = tradeRefreshUrgent = false
  tradeRefreshFlight = true
  tradeRefreshAt = performance.now()
  const current = () =>
    active() && request === tradeResourceVersion && owner === resolvedUserId.value
  try {
    const responses = await Promise.allSettled([
      api.get('/api/flower-market/wallet', { handleErrorLocally: true }),
      urgent
        ? api.get('/api/flower-market/accounts', { handleErrorLocally: true })
        : Promise.resolve(null),
      role
        ? api.get('/api/flower-market/orders', {
            params: { role, page, limit: 20 },
            handleErrorLocally: true,
          })
        : Promise.resolve(null),
    ])
    if (!current()) return
    const failures: string[] = []
    function accept<T>(result: PromiseSettledResult<any>, apply: (data: T) => void) {
      try {
        if (result.status === 'rejected') throw result.reason
        if (result.value) apply(marketData<T>(result.value))
      } catch (cause) {
        failures.push(marketError(cause))
      }
    }
    accept<MarketWallet>(responses[0]!, (data) => {
      wallet.value = data
    })
    accept<MarketAccount[]>(responses[1]!, (data) => {
      if (!Array.isArray(data)) throw new Error('角色列表格式异常')
      marketAccounts.value = data
    })
    if (currentTab === tab.value && page === orderPage.value) {
      accept<any>(responses[2]!, (data) => {
        if (!Array.isArray(data.orders)) throw new Error('订单列表格式异常')
        orders.value = data.orders
        orderCount.value = Number(data.pagination.total)
      })
    }
    tradeRefreshError.value = failures.length
      ? '交易资源刷新失败，保留上次数据：' + failures.join('；')
      : ''
    void refreshBuyerCount(urgent)
  } finally {
    tradeRefreshFlight = false
    if (current() && tradeRefreshPending && tradeRefreshUrgent) void flushTradeRefresh()
  }
}

async function load(recheckEntry = false) {
  if (!active()) return
  const request = ++version
  const owner = resolvedUserId.value
  const current = () => active() && request === version && owner === resolvedUserId.value
  tradeResourceVersion++
  loading.value = true
  error.value = ''
  const failures: string[] = []
  // 各资源分别接收，局部失败不能清除刚成功读取的设置、余额或其他列表。
  function accept<T>(
    result: PromiseSettledResult<any>,
    apply: (data: T) => void,
    failed?: () => void,
  ) {
    try {
      if (result.status === 'rejected') throw result.reason
      if (result.value) apply(marketData<T>(result.value))
    } catch (cause) {
      if (failed) failed()
      failures.push(marketError(cause))
    }
  }
  try {
    const [settingsResult, walletResult] = await Promise.allSettled([
      api.get('/api/flower-market/settings', { handleErrorLocally: true }),
      api.get('/api/flower-market/wallet', { handleErrorLocally: true }),
    ])
    if (!current()) return
    accept<MarketSettings>(
      settingsResult!,
      (data) => {
        settings.value = data
        settingsReadFailed.value = false
        if (entryAllowed.value === null || recheckEntry === true) {
          entryAllowed.value = marketTradingEnabled(data)
        }
      },
      () => {
        settingsReadFailed.value = true
      },
    )
    accept<MarketWallet>(walletResult!, (data) => {
      wallet.value = data
    })
    if (settings.value && !marketVisible.value && ['market', 'mine'].includes(tab.value)) {
      tab.value = 'buyer'
      priceHistoryTarget.value = null
    }
    const orderRole =
      tab.value === 'buyer'
        ? 'buyer'
        : tab.value === 'seller'
          ? 'seller'
          : tab.value === 'history'
            ? 'all'
            : null
    const responses = await Promise.allSettled([
      api.get('/api/flower-market/accounts', { handleErrorLocally: true }),
      marketVisible.value
        ? api.get('/api/flower-market/listings', {
            params: {
              mine: 1,
              legacyOnly: 1,
              accountId: sellerAccount.value,
              page: minePage.value,
              limit: 20,
            },
            handleErrorLocally: true,
          })
        : Promise.resolve(null),
      orderRole
        ? api.get('/api/flower-market/orders', {
            params: { role: orderRole, page: orderPage.value, limit: 20 },
            handleErrorLocally: true,
          })
        : Promise.resolve(null),
    ])
    if (!current()) return
    accept<MarketAccount[]>(responses[0]!, (data) => {
      if (!Array.isArray(data)) throw new Error('角色列表格式异常')
      marketAccounts.value = data
    })
    accept<any>(responses[1]!, (data) => {
      if (!Array.isArray(data.listings)) throw new Error('果市列表格式异常')
      mine.value = data.listings
      mineTotal.value = Number(data.pagination.total)
    })
    accept<any>(responses[2]!, (data) => {
      if (!Array.isArray(data.orders)) throw new Error('订单列表格式异常')
      orders.value = data.orders
      orderCount.value = Number(data.pagination.total)
    })
    error.value = failures.join('；')
    if (!failures.length) tradeRefreshError.value = ''
  } finally {
    if (current()) loading.value = false
  }
}

async function refreshSellerGroups() {
  await load()
  if (active() && marketVisible.value) sellerGroups.value?.refresh()
}

async function refreshMarket() {
  await load(true)
  if (active()) {
    if (marketVisible.value) {
      void refreshBuyerCount(true)
      quoteShop.value?.refresh()
      sellerGroups.value?.refresh()
      if (tab.value === 'mine' && sellViewMode.value === 'shared') {
        void sellConsole.value?.refresh()
      }
    }
    if (tab.value === 'restock') void autoRestock.value?.refresh()
  }
}

async function showMyListings() {
  if (!active() || writing.value || loading.value) return
  sellViewMode.value = 'single'
  search.value = ''
  minePage.value = 1
  await load()
  await nextTick()
  if (active() && tab.value === 'mine') {
    myListingsHeading.value?.focus({ preventScroll: true })
    myListingsPanel.value?.scrollIntoView({ block: 'start' })
  }
}

function unlist(row: Listing) {
  confirm({
    title: '下架卖单 #' + row.id + '？',
    content: '已进入交割的订单继续处理，未售部分停止接单。',
    okText: '下架',
    onOk: async () => {
      if (writing.value || !active()) return
      writing.value = true
      try {
        marketData(
          await api.delete('/api/flower-market/listings/' + row.id, {
            handleErrorLocally: true,
          }),
        )
        if (active()) {
          notice.value = '卖单已下架。'
          await load()
        }
      } catch (e) {
        if (active()) error.value = marketError(e)
      } finally {
        if (active()) writing.value = false
      }
    },
  })
}

function clearPending() {
  pending.value = null
  try {
    sessionStorage.removeItem(pendingKey(ownerId, 'order'))
  } catch {
    notice.value = '订单已核对，但会话存储无法清除；刷新后可再次核对原请求。'
  }
}

function resumeBuy() {
  if (!pending.value) return
  const p = pending.value.body
  buying.value = {
    id: String(p.listingId),
    flowerId: Number(p.flowerId),
    maxAppointCost: Number(p.maxAppointCost),
    pricePerGroup: String(p.expectedPricePerGroup),
    flowerName: pending.value.summary,
    serverId: Number(p.serverId),
    platform: Number(p.platform),
    remainingGroups: Number(p.groups),
    accountId: Number(p.sellerAccountId),
  } as Listing
  buyerAccount.value = Number(p.accountId)
  buyGroups.value = Number(p.groups)
  buyOpen.value = true
  submitError.value = '原请求将使用相同标识提交，服务器负责去重。'
}

async function finishOrder(row: MarketOrder) {
  clearPending()
  buyOpen.value = false
  notice.value = '订单 #' + row.id + '已由服务器受理。'
  void refreshBuyerCount(true)
  await load()
  if (active()) emit('refresh-accounts')
  await viewOrder(row.id)
}

async function buy() {
  if (writing.value || !buying.value || !active()) return
  if (!tradingEnabled.value) {
    submitError.value = '果市暂未开放新交易，请先核对原请求或等待管理员开启。'
    return
  }
  const a = buyerAccounts.value.find((a) => a.id === buyerAccount.value)
  if (
    !pending.value &&
    (!tradingEnabled.value ||
      !buyerReady.value ||
      !a ||
      a.id === buying.value.accountId ||
      !integerInput(buyGroups.value) ||
      buyGroups.value > 20 ||
      buyGroups.value > buying.value.remainingGroups ||
      buyTotal.value === null ||
      confirmedPrice(buying.value.pricePerGroup) === null)
  ) {
    submitError.value = '请选择同渠道在线果园（可跨区），并核对购买组数。'
    return
  }
  writing.value = true
  submitError.value = ''
  try {
    if (!pending.value) {
      if (!(await buyerChecks.value?.refresh()) || !active()) {
        submitError.value = '买家交易条件未通过，请查看检查结果。'
        return
      }
      if (!tradingEnabled.value) {
        submitError.value = '果市暂未开放新交易'
        return
      }
      const candidate: PendingMarketWrite = {
        ownerId,
        requestId: crypto.randomUUID(),
        kind: 'order',
        body: {
          listingId: buying.value.id,
          accountId: buyerAccount.value,
          groups: buyGroups.value,
          expectedPricePerGroup: confirmedPrice(buying.value.pricePerGroup),
          settingsVersion: settings.value!.version,
          serverId: buying.value.serverId,
          platform: buying.value.platform,
          sellerAccountId: buying.value.accountId,
          flowerId: buying.value.flowerId,
          maxAppointCost: buying.value.maxAppointCost,
        },
        summary: `${flowerLabel(buying.value.flowerId, buying.value.platform, buying.value.flowerName)} × ${buyGroups.value}组，托管${coinText(buyTotal.value)}果贸币`,
      }
      persistPending(sessionStorage, candidate)
      pending.value = candidate
    }
    const p = pending.value
    const {
      serverId: _s,
      platform: _p,
      sellerAccountId: _sa,
      flowerId: _f,
      maxAppointCost: _m,
      ...body
    } = p.body
    void _s
    void _p
    void _sa
    void _f
    void _m
    const row = marketData<MarketOrder>(
      await api.post(
        '/api/flower-market/orders',
        { ...body, requestId: p.requestId },
        { handleErrorLocally: true },
      ),
    )
    if (active()) await finishOrder(row)
  } catch (e) {
    if (active()) {
      submitError.value = marketError(e)
      if (!isUnknownWrite(e)) {
        clearPending()
        if ((e as any).response?.data?.code === 'TRADE_REQUIREMENTS_NOT_MET') {
          await buyerChecks.value?.refresh()
        } else {
          buyOpen.value = false
          error.value = submitError.value
        }
      } else {
        error.value = '下单结果待核对，请核对原订单，不要重复创建。'
      }
    }
  } finally {
    if (active()) writing.value = false
  }
}

async function checkPending() {
  if (writing.value || !pending.value || !active()) return
  writing.value = true
  try {
    const row = marketData<MarketOrder>(
      await api.get('/api/flower-market/orders/requests/' + pending.value.requestId, {
        handleErrorLocally: true,
      }),
    )
    if (active()) await finishOrder(row)
  } catch (e) {
    if (active()) error.value = marketError(e) + '；原购买请求仍保留。'
  } finally {
    if (active()) writing.value = false
  }
}

async function viewOrder(id: string, keepCheckout = false) {
  if (!active() || !isMarketId(id)) return
  if (!keepCheckout) clearCheckoutDetail()
  detailOpen.value = true
  if (detailId.value !== id) {
    showAllDeliveryEvents.value = false
    detailVersion++
    detailId.value = id
    detail.value = null
    detailBusy.value = false
    detailError.value = detailReadError.value = ''
  }
  await readOrderDetail()
}

async function readOrderDetail() {
  const id = detailId.value
  if (!active() || !detailOpen.value || !id || detailBusy.value) return
  const request = ++detailVersion
  const owner = resolvedUserId.value
  const current = () =>
    active() &&
    resolvedUserId.value === owner &&
    detailOpen.value &&
    detailId.value === id &&
    request === detailVersion
  detailBusy.value = true
  try {
    const row = marketData<MarketOrder>(
      await api.get('/api/flower-market/orders/' + id, { handleErrorLocally: true }),
    )
    if (!current()) return
    if (row.id !== id || !Array.isArray(row.events)) throw new Error('订单数据异常，请刷新核对')
    const newlyFinished = terminalOrder(row.status) && detail.value?.status !== row.status
    if (detail.value && terminalOrder(detail.value.status) && !terminalOrder(row.status)) return
    observeOrderCompletion(detail.value, row)
    detail.value = row
    detailReadError.value = ''
    if (terminalOrder(row.status)) detailError.value = ''
    if (newlyFinished) void refreshBuyerCount(true)
  } catch (e) {
    if (current()) detailReadError.value = progressReadFailure(e, !!detail.value)
  } finally {
    if (current()) detailBusy.value = false
  }
}

function closeDetail() {
  detailOpen.value = false
  detailVersion++
  showAllDeliveryEvents.value = false
  completionAnnouncement.value = ''
  detailId.value = ''
  detail.value = null
  detailBusy.value = false
  detailError.value = detailReadError.value = ''
  clearCheckoutDetail()
}

function sellerCanCancel(row: MarketOrder) {
  return (
    row.cancelAllowed &&
    row.viewerRole !== 'buyer' &&
    !marketAccounts.value.some((a) => a.id === row.buyerAccountId) &&
    marketAccounts.value.some((a) => a.id === row.sellerAccountId)
  )
}

function cancelOrder() {
  const id = detail.value?.id
  if (!id || !detail.value || !sellerCanCancel(detail.value)) return
  confirm({
    title: '结束我的剩余交割？',
    content: '只结束本果园在本次购买中的未完成交割；已成交部分结算，其余退款，其他卖家继续。',
    okText: '取消剩余',
    onOk: async () => {
      if (writing.value || !active()) return
      writing.value = true
      try {
        marketData(
          await api.post('/api/flower-market/orders/' + id + '/cancel', {}, { handleErrorLocally: true }),
        )
        if (active()) {
          if (detailOpen.value && detailId.value === id) {
            detailError.value = ''
            await readOrderDetail()
          }
          void refreshBuyerCount(true)
        }
      } catch (e) {
        if (active() && detailOpen.value && detailId.value === id) {
          detailError.value =
            marketError(e) +
            (isUnknownWrite(e) ? '；取消结果待核对，请读取原订单确认，勿重复操作。' : '')
        }
      } finally {
        if (active()) writing.value = false
      }
    },
  })
}

function safeStop() {
  const row = detail.value
  if (!row || !sellerCanCancel(row)) return
  const id = [row.sellerAccountId].find((accountId) =>
    marketAccounts.value.some((a) => a.id === accountId),
  )
  if (!id) {
    detailError.value = '该订单不包含当前登录用户的果园。'
    return
  }
  confirm({
    title: '取消交易并安全停止果园？',
    content:
      '只结束本果园的剩余交割并停止果园，其他卖家继续。当前轮次会先核对，未确认成交部分退款。',
    okText: '安全停止',
    onOk: async () => {
      if (writing.value || !active()) return
      writing.value = true
      try {
        const data = marketData<any>(
          await api.post(`/api/game-accounts/${id}/stop`, {}, { handleErrorLocally: true }),
        )
        if (active()) {
          if (detailOpen.value && detailId.value === row.id) detailError.value = ''
          notice.value = data.pendingStop
            ? '正在核对并安全停止，请等待订单状态同步。'
            : '停止请求已由服务器受理。'
          await Promise.all([
            detailOpen.value && detailId.value === row.id ? readOrderDetail() : Promise.resolve(),
            load(),
          ])
          void refreshBuyerCount(true)
          if (active()) emit('refresh-accounts')
        }
      } catch (e) {
        if (active() && detailOpen.value && detailId.value === row.id) {
          detailError.value =
            marketError(e) +
            (isUnknownWrite(e) ? '；安全停止结果待核对，请读取原订单确认，勿重复操作。' : '')
        }
      } finally {
        if (active()) writing.value = false
      }
    },
  })
}

watch(tab, () => {
  sellerWarningOpen.value = false
  priceHistoryTarget.value = null
  orderPage.value = 1
  if (tab.value === 'buyer') void refreshBuyerCount(true)
  void load()
})

onMounted(() => {
  try {
    pending.value = readPending(sessionStorage, ownerId, 'order')
  } catch (e) {
    notice.value = marketError(e)
  }
  void load()
  document.addEventListener('visibilitychange', onMarketVisibility)
  timer = setInterval(() => {
    if (document.hidden || !active()) return
    void refreshBuyerCount()
    void flushTradeRefresh()
    if (
      detailOpen.value &&
      detailId.value &&
      (!detail.value || !terminalOrder(detail.value.status)) &&
      !detailBusy.value
    ) {
      void readOrderDetail()
    }
    const purchase = detailCheckout.value
    // 购物页自身正在读该总单时，沿 checkout-updated 同步，避免再发相同轮询。
    if (
      detailOpen.value &&
      purchase &&
      !terminalOrder(purchase.status) &&
      !detailCheckoutBusy.value &&
      !quoteShop.value?.pollsCheckout(purchase.id)
    ) {
      void readDetailCheckout(purchase.id)
    }
  }, 3000)
})

onBeforeUnmount(() => {
  clearSellerWarning()
  version++
  tradeResourceVersion++
  tradeRefreshPending = false
  detailVersion++
  checkoutDetailVersion++
  invalidateBuyerSummary()
  document.removeEventListener('visibilitychange', onMarketVisibility)
  if (timer) clearInterval(timer)
  for (const dialog of dialogs) dialog.destroy()
  dialogs.clear()
})
</script>

<style scoped>
.seller-mode-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px}
.seller-mode-title{min-width:0;flex:1 1 240px}
.seller-mode-title h2{margin:0 0 4px}
.seller-mode-title p{margin:0}
.seller-view-switch{display:inline-flex;gap:3px;padding:3px;border-radius:10px;background:#e8f2ec;border:1px solid rgba(23,62,51,.1);flex:none}
.view-switch-btn{min-height:32px;padding:4px 13px;border:0;border-radius:7px;background:transparent;color:var(--market-muted,#62786c);font:inherit;font-size:12px;font-weight:500;cursor:pointer;transition:background-color 150ms cubic-bezier(.23,1,.32,1),color 150ms}
.view-switch-btn[aria-selected="true"]{background:#fff;color:var(--market-forest,#173e33);font-weight:650;box-shadow:0 1px 3px rgba(23,62,51,.1)}
.delivery-queue-note{margin:12px 0;padding:12px 14px;border:1px solid var(--market-line,#dce9e1);border-radius:10px;background:var(--market-soft,#f2f8f4);font-size:12px;line-height:1.7;overflow-wrap:anywhere}
.delivery-queue-note strong,.market-record-copy .market-queue-summary{color:var(--market-jade,#007f58)}
.delivery-queue-note p{margin:5px 0 0}.delivery-queue-note p:last-child{color:var(--market-muted,#62786c)}
.market-brand-header{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:3px 0 0;min-width:0}
.market-brand{display:flex;align-items:center;gap:12px}.market-brand-mark{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:#d7edde;color:var(--market-jade,#007f58);flex:none}
.market-brand-mark svg{width:29px;height:29px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.market-brand h1{font-family:"Songti SC",STSong,SimSun,serif;letter-spacing:4px;font-size:31px;font-weight:700;line-height:1.25}.market-brand p{font-size:11px;color:var(--market-muted,#62786c);margin:4px 0 0}
.market-wallet-link{display:flex;align-items:center;gap:12px;border:0;background:transparent;color:var(--market-forest,#173e33);font:inherit;text-align:left;cursor:pointer;min-width:0;padding:4px}
.market-wallet-link>svg{width:25px;height:25px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;flex:none}.market-wallet-link>span{min-width:0}.market-wallet-link small{display:block;color:var(--market-muted,#62786c);font-size:10px;line-height:1.4}.market-wallet-link b{display:block;font-size:23px;font-weight:650;line-height:1.5;overflow-wrap:anywhere}.market-wallet-link b small{display:inline;font-size:10px}.wallet-chevron{color:#82a08c;font-size:25px}
.market-summary-strip{gap:10px;padding:0 0 2px}.market-summary-strip .market-summary-caption{margin:0;font-size:11px}.market-summary-strip .market-refresh{padding:4px 0;border:0;background:transparent;font-size:12px;min-height:30px}.market-refresh svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.market-tabs .seller-tab-label{padding:0;line-height:1.5}.market-tabs .seller-tab-chip{gap:0;padding:9px 0 13px}.market-tabs .seller-tab-warning{width:25px;height:26px;margin:0 0 0 2px;padding:3px}.market-tabs .seller-tab-warning svg{height:17px;width:17px}
.market-records h2{margin-bottom:4px}.market-records-intro{margin:0 0 12px}.market-history-item{position:relative}.market-history-item>.button{margin:0 0 10px 64px;min-height:29px;padding:4px 8px;font-size:11px}
.market-record-copy{min-width:0;flex:1}.market-record-copy strong{font-size:14px;font-weight:600}.market-record-copy .market-record-id{font-size:10px;color:#82978a;overflow-wrap:anywhere}.market-order-row .market-record-state{display:flex;align-items:center;gap:11px;flex:none;font-size:12px;text-align:right}.market-record-state>b{font-size:11px;font-weight:550;color:var(--market-jade,#007f58)}.market-record-state .market-record-amount{font-size:15px;white-space:nowrap}.market-record-state .market-record-amount small{display:inline;font-size:10px;margin:0}.market-record-state>span:last-child{font-size:22px;color:#849c8d}
.market-text-button{border:0;background:transparent;color:var(--market-jade,#007f58);font:inherit;font-size:12px;padding:4px 0;cursor:pointer}.market-visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
.market-tabs .chip{display:inline-flex;align-items:center;gap:6px}
.market-tabs .seller-tab-chip{padding:0;gap:0;cursor:default}
.seller-tab-label,.seller-tab-warning{border:0;background:transparent;color:inherit;font:inherit;cursor:pointer}
.seller-tab-label{padding:8px 14px;border-radius:8px;line-height:1.5}
.has-warning .seller-tab-label{padding-right:3px}
.seller-tab-warning{display:inline-flex;align-items:center;justify-content:center;width:32px;height:34px;margin-right:4px;padding:5px;border-radius:6px}
.seller-tab-warning svg{width:20px;height:20px}
.seller-tab-warning:hover{background:#ffffff35}
.seller-tab-label:focus-visible,.seller-tab-warning:focus-visible{outline:2px solid #996400;outline-offset:-2px}
.seller-capacity-explanation{width:min(280px,calc(100vw - 48px));font-size:12px;line-height:1.6;color:#76500b;overflow-wrap:anywhere}
.seller-capacity-explanation strong{font-size:13px}
.seller-capacity-explanation small{display:block;color:#7e8275;margin-top:3px}
.seller-capacity-explanation p{margin:5px 0 0}
.buyer-order-count{display:inline-flex;align-items:center;justify-content:center;min-width:18px;min-height:18px;padding:0 5px;border-radius:12px;background:#df4354;color:#fff;font-size:11px;line-height:18px;font-weight:700;font-variant-numeric:tabular-nums}
:global(.delivery-detail-modal){max-width:calc(100% - 20px);padding-bottom:0}
:global(.delivery-detail-modal .ant-modal-content){padding:16px;border-radius:14px}
:global(.delivery-detail-modal .ant-modal-header){margin-bottom:8px;padding-right:32px}
:global(.delivery-detail-modal .ant-modal-title){font-size:15px;line-height:24px}
:global(.delivery-detail-modal .ant-modal-close){top:10px;right:10px;width:32px;height:32px}
.delivery-detail-scroll{max-height:calc(100vh - 130px);max-height:calc(100dvh - 130px);overflow-y:auto;overscroll-behavior:contain;font-size:13px}
.delivery-detail-scroll .market-heading{gap:8px;align-items:center}
.delivery-detail-scroll .market-heading strong{min-width:0;overflow-wrap:anywhere;font-size:12px}
.delivery-order-flower{font-weight:600;overflow-wrap:anywhere}
.delivery-detail-scroll .button{padding:6px 9px;min-height:32px;font-size:12px}
.delivery-detail-scroll .market-steps{gap:5px;margin:10px 0}
.delivery-detail-scroll .market-steps span{padding:5px 7px;font-size:12px}
.delivery-detail-scroll p{margin:8px 0}
.delivery-detail-scroll .market-quote{margin:8px 0}
.delivery-detail-scroll .market-quote>div{padding:8px 0}
.delivery-detail-scroll .market-events{font-size:12px;max-height:none;margin:8px 0}
.delivery-detail-scroll .market-actions{gap:6px;flex-wrap:wrap}
.delivery-checkout-summary{padding:10px;margin:0 0 12px;border:1px solid #dce9e1;border-radius:9px;background:#f7fbf8}
.delivery-order-card{margin:8px 0;border:1px solid #dce9e1;border-radius:9px;overflow:hidden}
.delivery-order-card.expanded{border-color:var(--theme-primary,#10b981)}
.delivery-seller-group{border:1px solid #dce9e1;border-radius:10px;padding:8px;margin:10px 0}
.delivery-seller-heading{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 14px;padding:4px 3px 8px;font-size:12px;overflow-wrap:anywhere}
.delivery-seller-heading small{display:block;margin-top:4px;color:var(--market-muted,#62786c);font-size:11px}
.delivery-seller-group .delivery-order-card{margin:6px 0}
.delivery-order-toggle{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:10px 12px;border:0;background:#f7fbf8;text-align:left;font:inherit;color:inherit;cursor:pointer}
.delivery-order-toggle:focus-visible{outline:2px solid var(--theme-primary,#10b981);outline-offset:-3px}
.delivery-order-summary{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere}
.delivery-order-summary small{font-size:11px;color:#738279}
.delivery-order-state{display:grid;gap:5px;flex:none;max-width:40%;text-align:right;font-size:11px;overflow-wrap:anywhere}
.delivery-order-state>span{color:var(--theme-primary,#16895e)}
.delivery-order-body{padding:8px 12px;border-top:1px solid #e1ebe5}
.delivery-detail-scroll{max-height:calc(100dvh - 210px);padding-right:3px;font-size:13px}
:global(.delivery-detail-modal .ant-modal-content){padding:20px;border-radius:18px;background:var(--market-paper,#fcfffd)}
:global(.delivery-detail-modal .ant-modal-header){padding-bottom:13px;margin-bottom:16px;border-bottom:1px solid var(--market-line,#dce9e1);background:transparent}
:global(.delivery-detail-modal .ant-modal-title){font-size:18px;font-weight:650;color:var(--market-forest,#173e33)}
.delivery-checkout-summary{padding:0 0 14px;border:0;background:transparent;margin:0 0 4px;border-radius:0}.delivery-checkout-summary .market-heading strong{font-size:16px;font-weight:650}.delivery-checkout-summary .market-heading p{font-size:11px;margin:4px 0 0}.delivery-checkout-summary>p{font-size:10px;line-height:1.7;color:var(--market-muted,#62786c);margin-top:9px}
.delivery-summary-figures{display:flex;align-items:center;gap:15px;flex-wrap:wrap;background:var(--market-soft,#f3f8f5);padding:11px 13px;border-radius:8px;margin-top:13px;font-size:11px}.delivery-summary-figures b{font-size:15px;font-weight:650}.delivery-summary-figures>span:last-child{margin-left:auto;color:var(--market-muted,#62786c)}
.delivery-follow-note{font-size:11px;padding:7px 10px;background:#f0f6f2;border-radius:6px;display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}.delivery-follow-note button{font-size:11px}
.delivery-order-card{margin:9px 0;border-radius:10px;border-color:var(--market-line,#dce9e1)}.delivery-order-card.expanded{border-color:#8bb8a0;box-shadow:0 0 0 1px #8bb8a010}
.delivery-order-toggle{padding:13px 14px;gap:11px;background:#f5faf7}.delivery-order-summary{flex:1;gap:2px}.delivery-order-summary b{font-size:13px;font-weight:600}.delivery-order-summary small{font-size:10px}.delivery-order-state{max-width:38%;font-size:11px;gap:5px}.delivery-order-state>b{font-size:11px;font-weight:600}.delivery-order-state>span{font-size:10px}.delivery-order-body{padding:14px 17px 18px;background:var(--market-paper,#fcfffd)}
.delivery-receipt-tools{flex-wrap:nowrap;align-items:flex-start;margin-bottom:5px}.delivery-receipt-id{color:var(--market-muted,#62786c);font-size:10px;overflow-wrap:anywhere;min-width:0}.delivery-detail-scroll .delivery-receipt-tools .button{min-height:29px;padding:4px 9px;font-size:11px;flex:none}
.delivery-receipt-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:87px;margin:4px 0 11px}.delivery-receipt-title{min-width:0}.delivery-receipt-title .delivery-order-flower{font-size:14px;font-weight:650;margin:0 0 4px}.delivery-receipt-title h3{font-size:12px;font-weight:400;color:var(--market-muted,#62786c);margin:0;line-height:1.6}.delivery-shelf-chip{display:inline-block;margin-top:7px;padding:2px 6px;border-radius:5px;background:#edf5ef;color:#688173;font-size:10px}
.delivery-detail-scroll .delivery-phase-track{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 12px}.delivery-detail-scroll .delivery-phase-track>span{border-radius:5px;padding:4px 6px;font-size:10px;color:#769180;background:#edf3ef}.delivery-detail-scroll .delivery-phase-track>span.active{background:var(--market-jade,#007f58);color:#fff;font-weight:650}.delivery-detail-scroll .delivery-phase-track>span.completed{color:var(--market-jade,#007f58);background:#e2f1e7;font-weight:650}.delivery-current-phase{font-size:11px;color:var(--market-muted,#62786c)}
.delivery-detail-scroll .delivery-receipt-bill{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:13px 0;border-radius:9px;background:var(--market-soft,#f3f8f5);margin:14px 0}.delivery-detail-scroll .delivery-receipt-bill>div{display:block;min-width:0;padding:0 12px;border-bottom:0;border-right:1px solid var(--market-line,#dce9e1)}.delivery-detail-scroll .delivery-receipt-bill>div:last-child{border:0}.delivery-detail-scroll .delivery-receipt-bill dt{font-size:10px;color:var(--market-muted,#62786c);margin-bottom:5px}.delivery-detail-scroll .delivery-receipt-bill dd{font-size:15px;font-weight:600;text-align:left;margin:0;line-height:1.5}
.delivery-result-note{font-size:11px;color:var(--market-jade,#007f58)}.delivery-result-note.is-partial{color:#93711f}.delivery-detail-scroll .delivery-updated{font-size:10px;line-height:1.6;margin:12px 0}.delivery-log-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:14px 0 10px}.delivery-log-heading h4{font-size:12px;font-weight:600;margin:0}.delivery-log-heading>span{font-size:10px;color:var(--market-muted,#62786c)}
.delivery-detail-scroll .delivery-event-timeline{list-style:none;max-height:none;overflow:visible;padding:0;margin:0}.delivery-detail-scroll .delivery-event-timeline li{position:relative;display:flex;gap:10px;padding:0 0 13px 16px;line-height:1.7;font-size:11px;min-width:0}.delivery-event-timeline li:before{content:"";position:absolute;left:2px;top:7px;width:5px;height:5px;border-radius:50%;background:#adcbb9;z-index:1}.delivery-event-timeline li:after{content:"";position:absolute;left:4px;top:12px;bottom:-4px;width:1px;background:#dce8df}.delivery-event-timeline li:last-child:after{display:none}.delivery-event-timeline li:last-child:before{background:var(--market-jade,#007f58)}.delivery-event-timeline time{font-size:10px;flex:none;color:#799484}.delivery-event-timeline li>span{min-width:0;color:#4d6b5b;overflow-wrap:anywhere}.delivery-log-toggle{margin-top:1px;font-size:11px}
.delivery-modal-footer{display:flex;align-items:center;justify-content:space-between;gap:14px;border-top:1px solid var(--market-line,#dce9e1);padding-top:14px;margin-top:14px}.delivery-modal-footer p{font-size:11px;line-height:1.6;color:var(--market-muted,#62786c);margin:0}.delivery-modal-footer .button{min-height:38px;flex:none}
@media(max-width:480px){
 .market-brand-header{gap:10px}.market-brand{gap:9px}.market-brand-mark{width:36px;height:36px;border-radius:12px}.market-brand-mark svg{width:24px;height:24px}.market-brand h1{font-size:26px;letter-spacing:3px}.market-brand p{font-size:9px}.market-wallet-link{gap:7px;max-width:57%}.market-wallet-link>svg{width:20px;height:20px}.market-wallet-link small{font-size:9px}.market-wallet-link b{font-size:18px}.market-wallet-link b small{font-size:9px}.wallet-chevron{display:none}.market-summary-strip{gap:5px}.market-summary-strip .market-summary-caption{font-size:10px}.market-summary-strip .market-refresh{font-size:10px}.market-tabs .seller-tab-chip{padding:9px 0 13px}
 .market-records-intro{font-size:10px}.market-records .market-order-row{gap:9px;flex-wrap:nowrap}.market-record-copy strong{font-size:12px}.market-record-copy .market-record-id{font-size:9px}.market-record-copy small{font-size:10px}.market-order-row .market-record-state{gap:5px;flex-wrap:wrap;justify-content:flex-end;max-width:110px}.market-record-state .market-record-amount{font-size:12px}.market-history-item>.button{margin-left:57px;font-size:10px}
 :global(.delivery-detail-modal .ant-modal-content){padding:14px;border-radius:14px}
 :global(.delivery-detail-modal .ant-modal-header){margin-bottom:12px;padding-bottom:11px}:global(.delivery-detail-modal .ant-modal-title){font-size:16px}
 .delivery-detail-scroll{max-height:calc(100dvh - 180px);padding-right:0}.delivery-checkout-summary{padding:0 0 8px}.delivery-checkout-summary .market-heading strong{font-size:14px}.delivery-checkout-summary .market-heading p{font-size:10px}.delivery-detail-scroll .button{font-size:10px;padding:5px 7px}.delivery-summary-figures{gap:8px 12px;padding:9px 10px;font-size:10px;margin-top:10px}.delivery-summary-figures b{font-size:13px}.delivery-summary-figures>span:last-child{margin-left:0}.delivery-checkout-summary>p{font-size:10px}
 .delivery-order-toggle{padding:11px 9px;gap:8px}.delivery-order-summary b{font-size:12px}.delivery-order-summary small{font-size:9px}.delivery-order-state{max-width:37%;font-size:10px}.delivery-order-state>b{font-size:10px}.delivery-order-body{padding:11px 10px 14px}.delivery-receipt-heading{gap:8px;min-height:74px}.delivery-receipt-title .delivery-order-flower{font-size:13px}.delivery-receipt-title h3{font-size:10px}.delivery-shelf-chip{font-size:9px}.delivery-detail-scroll .delivery-phase-track{gap:4px}.delivery-detail-scroll .delivery-phase-track>span{font-size:9px;padding:4px 5px}.delivery-current-phase{font-size:10px}
 .delivery-detail-scroll .delivery-receipt-bill{padding:10px 0}.delivery-detail-scroll .delivery-receipt-bill>div{padding:0 7px}.delivery-detail-scroll .delivery-receipt-bill dt{font-size:9px}.delivery-detail-scroll .delivery-receipt-bill dd{font-size:12px}.delivery-result-note{font-size:10px}.delivery-log-heading h4{font-size:11px}.delivery-log-heading>span{font-size:9px}.delivery-detail-scroll .delivery-event-timeline li{font-size:10px;display:block;padding-left:13px}.delivery-event-timeline time{font-size:9px;display:block;margin-bottom:2px}.delivery-follow-note{font-size:10px}.delivery-follow-note button{font-size:10px}.delivery-modal-footer{padding-top:12px;margin-top:12px;gap:9px}.delivery-modal-footer p{font-size:10px}.delivery-modal-footer .button{font-size:11px;min-height:36px;padding:8px 11px}
 .delivery-detail-scroll .delivery-checkout-summary .market-heading p,.delivery-detail-scroll .delivery-checkout-summary>p,.delivery-order-summary small,.delivery-order-state>b,.delivery-order-state>span,.delivery-receipt-id,.delivery-receipt-title h3,.delivery-shelf-chip,.delivery-current-phase,.delivery-detail-scroll .delivery-updated,.delivery-log-heading>span,.delivery-event-timeline time,.delivery-follow-note,.delivery-follow-note button,.delivery-modal-footer p{font-size:11px}
 .delivery-order-summary b,.delivery-detail-scroll .delivery-event-timeline li,.delivery-result-note{font-size:12px}
 .delivery-detail-scroll .delivery-phase-track>span,.delivery-detail-scroll .delivery-receipt-bill dt{font-size:10px}
 .delivery-detail-scroll .delivery-receipt-bill dd{font-size:13px}
}
</style>
