<template>
  <div class="script-config-container">
    <BatchAccountActions ref="batchActionsRef" v-model:menu-open="batchFloatOpen" :show-menu="quickToolsOpen" :accounts="accounts" :disabled="isLoading || operatingAccounts.size > 0 || showAddModal || showQuotaModal || addingQuota || showDeleteModal || showUpdatePasswordModal || showQuotaConfirmModal || douyinReauthVisible || wxReauthVisible || mobileSmsReauthVisible || tourOpen"
      :owner-key="String(props.user?.id || '') + ':' + props.token" :get-started="getBatchAccountStarted"
      @busy="setBatchBusy" @started="markAccountStarted" @balance="updateBatchBalance" @finished="refreshAfterBatch" @menu-open="handleBatchMenuOpen" />
    <div class="accounts-grid" :class="{ 'is-compact-mode': isCompactCardMode }">
      <div v-if="accounts.length === 0" class="add-account-card" @click="handleAddAccount">
        <div class="add-icon">+</div>
        <div class="add-text">添加游戏账号</div>
      </div>
      <template v-else>
        <div
          v-for="account in orderedAccounts"
          :key="account.id"
          class="account-card"
          :class="{
            'is-compact': isCompactCardMode,
            'is-offline': !isCompactCardMode && hasAccountRecord(account) && !getAccountOnlineStatus(account),
            'is-expired': !isCompactCardMode && isAccountExpired(account),
          }"
        >
          <template v-if="!isCompactCardMode">
          <div class="account-card-bg-layer" aria-hidden="true">
            <img
              class="account-card-watermark"
              :src="getAccountCardWatermark(account.id)"
              alt=""
              loading="lazy"
            />
          </div>

          <div class="account-header">
            <div class="account-avatar" :class="{ 'is-fallback': !getAccountAvatarUrl(account) }">
              <img
                v-if="getAccountAvatarUrl(account)"
                :src="getAccountAvatarUrl(account)"
                :alt="`${formatAccountCardTitle(account)}的头像`"
                loading="lazy"
                @error="markAvatarBroken(getAccountAvatarUrl(account))"
              />
              <span v-else class="account-avatar-fallback" aria-hidden="true">
                {{ getAccountFallbackInitial(formatAccountCardTitle(account)) }}
              </span>
            </div>

            <div class="account-name-row">
              <a-tooltip :title="formatAccountCardTitle(account)" :trigger="['hover', 'click']">
                <span class="account-name-text">{{ formatAccountCardTitle(account) }}</span>
              </a-tooltip>
              <span
                class="account-status-pill"
                :class="`is-${getAccountStatusBadge(account).tone}`"
                role="status"
                :aria-label="getAccountStatusLabel(account)"
                :title="getAccountStatusLabel(account)"
              >
                <i class="account-status-dot" aria-hidden="true"></i>
                <span>{{ getAccountStatusBadge(account).text }}</span>
              </span>
            </div>

            <div class="account-menu">
              <a-dropdown trigger="click">
                <a-tooltip
                  v-if="account.id === expiredTooltipAccountId"
                  :open="expiredTooltipOpen"
                  placement="bottomRight"
                  :overlayStyle="expiredTooltipOuterStyle"
                  :overlayInnerStyle="expiredTooltipInnerStyle"
                  :getPopupContainer="getTooltipContainer"
                  arrow-point-at-center
                  destroy-tooltip-on-hide
                  :auto-adjust-overflow="false"
                >
                  <template #title>
                    {{ expiredTooltipText }}
                    <button type="button" class="dismiss-expired-tooltip" @click.stop="dismissExpiredTooltip">
                      不再提醒
                    </button>
                  </template>
                  <a-button
                    class="menu-button"
                    shape="circle"
                    type="text"
                    :data-account-id="account.id"
                    :icon="h(MoreOutlined)"
                  >
                  </a-button>
                </a-tooltip>
                <a-button
                  v-else
                  class="menu-button"
                  shape="circle"
                  type="text"
                  :data-account-id="account.id"
                  :icon="h(MoreOutlined)"
                >
                </a-button>
                <template #overlay>
                  <a-menu @click="(e: any) => handleMenuClick(e, account)">
                    <a-menu-item key="extend">
                      <template #icon>
                        <PlusOutlined />
                      </template>
                      增加配额
                    </a-menu-item>
                    <a-menu-item
                      v-if="canActivateTrial(account)"
                      key="activateTrial"
                      class="trial-item"
                    >
                      <template #icon>
                        <GiftOutlined />
                      </template>
                      开通试用
                    </a-menu-item>
                    <a-menu-item v-if="account.platform === 1" key="alipayRescan">
                      <template #icon>
                        <SyncOutlined />
                      </template>
                      三十天扫码保持（防掉线）
                    </a-menu-item>
                    <a-menu-item v-if="account.platform === 2" key="douyinReauth">
                      <template #icon>
                        <SyncOutlined />
                      </template>
                      抖音小程序重新扫码
                    </a-menu-item>
                    <a-menu-item v-if="account.platform === 4" key="mobileSmsReauth">
                      <template #icon>
                        <SyncOutlined />
                      </template>
                      手机验证码更新Token
                    </a-menu-item>
                    <a-menu-item
                      v-if="account.platform !== 1 && account.platform !== 2 && account.platform !== 4"
                      key="updatePassword"
                    >
                      <template #icon>
                        <LockOutlined />
                      </template>
                      更新游戏密码
                    </a-menu-item>
                    <a-menu-item
                      :disabled="batchBusy || operatingAccounts.has(account.id)"
                      key="delete"
                      class="delete-item"
                    >
                      <template #icon>
                        <DeleteOutlined />
                      </template>
                      删除角色
                    </a-menu-item>
                  </a-menu>
                </template>
              </a-dropdown>
            </div>

            <div class="account-sub-row">
              <a-tooltip
                :title="`${account.server_name || account.server_id} · 游戏账号：${formatGameAccountName(account)}`"
                :trigger="['hover', 'click']"
              >
                <div class="account-sub-meta">
                  <img
                    v-if="account.platform === 1"
                    src="/icons/alipay.svg"
                    width="15"
                    height="15"
                    class="platform-ico"
                    alt="支付宝"
                  />
                  <img
                    v-if="account.platform === 2"
                    src="/icons/douyin.svg"
                    width="15"
                    height="15"
                    class="platform-ico"
                    alt="抖音"
                  />
                  <img
                    v-if="account.platform === 3"
                    src="/icons/wechat.svg"
                    width="15"
                    height="15"
                    class="platform-ico"
                    alt="微信"
                  />
                  <span
                    v-if="account.platform === 4"
                    class="mobile-sms-platform-tag"
                  >手机</span>
                  <span class="account-server-text">{{ account.server_name || account.server_id }}</span>
                  <span class="meta-sep" aria-hidden="true">·</span>
                  <span class="account-uid-text">{{ formatGameAccountName(account) }}</span>
                </div>
              </a-tooltip>
              <a-tooltip
                v-if="account.platform === 1"
                :title="
                  getAlipayTokenStatus(account)?.state === 'expired'
                    ? '支付宝授权已过期，请重扫'
                    : getAlipayTokenStatus(account)?.state === 'no_record'
                      ? '未读取到最新支付宝授权，请重扫'
                      : `支付宝码有效期剩余 ${getAlipayTokenStatus(account)?.timeLeft}`
                "
                :trigger="['hover', 'click']"
              >
                <span
                  class="alipay-token-tag"
                  :class="
                    getAlipayTokenStatus(account)?.state === 'expired'
                      ? 'alipay-token-expired'
                      : getAlipayTokenStatus(account)?.state === 'no_record'
                        ? 'alipay-token-warn'
                        : 'alipay-token-ok'
                  "
                  tabindex="0"
                >
                  <template v-if="getAlipayTokenStatus(account)?.state === 'expired'">授权已过期</template>
                  <template v-else-if="getAlipayTokenStatus(account)?.state === 'no_record'">授权待重扫</template>
                  <template v-else>有效期:{{ getAlipayTokenStatus(account)?.timeLeft }}</template>
                </span>
              </a-tooltip>
            </div>
          </div>

          <div class="account-info">
            <AccountLevelBar :attrs="account.record?.record?.playerAttrs" :now="alipayTokenNow" />

            <!-- 核心资产三格微卡：水滴 / 勾玉 / 金币 -->
            <div class="core-assets-grid" aria-label="核心资产">
              <a-tooltip
                v-for="item in getAccountCardSections(account).coreAssets"
                :key="item.label"
                :title="`${item.label}：${item.raw}`"
                :trigger="['hover', 'click']"
              >
                <div class="core-asset-tile" :class="`is-${item.tone}`" tabindex="0">
                  <span class="core-asset-label">
                    <img
                      v-if="item.icon && !brokenItemIcons.has(item.icon)"
                      class="core-asset-icon"
                      :src="item.icon"
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      @error="markItemIconBroken(item.icon)"
                    />
                    <i v-else class="core-asset-dot" aria-hidden="true"></i>
                    <span>{{ item.label }}</span>
                  </span>
                  <strong class="core-asset-value">{{ item.value }}</strong>
                </div>
              </a-tooltip>
            </div>

            <!-- 背包道具、果卡与果灵微矩阵（首行 3 项 + 次行 4 项） -->
            <div class="bag-mini-grid" aria-label="道具、果卡与果灵">
              <div class="bag-mini-row is-cols-3">
                <a-tooltip
                  v-for="item in getAccountCardSections(account).bagTopItems"
                  :key="item.label"
                  :title="item.tooltip"
                  :trigger="['hover', 'click']"
                >
                  <div class="bag-mini-cell" tabindex="0">
                    <span class="bag-mini-label">
                      <img
                        v-if="item.icon && !brokenItemIcons.has(item.icon)"
                        class="bag-mini-icon"
                        :src="item.icon"
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        @error="markItemIconBroken(item.icon)"
                      />
                      <span>{{ item.shortLabel }}</span>
                    </span>
                    <strong class="bag-mini-value" :class="{ 'is-pending': item.pending }">{{ item.value }}</strong>
                  </div>
                </a-tooltip>
              </div>
              <div class="bag-mini-row is-cols-4">
                <a-tooltip
                  v-for="item in getAccountCardSections(account).bagBottomItems"
                  :key="item.label"
                  :title="item.tooltip"
                  :trigger="['hover', 'click']"
                >
                  <div class="bag-mini-cell" tabindex="0">
                    <span class="bag-mini-label">
                      <img
                        v-if="item.icon && !brokenItemIcons.has(item.icon)"
                        class="bag-mini-icon"
                        :src="item.icon"
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        @error="markItemIconBroken(item.icon)"
                      />
                      <span>{{ item.shortLabel }}</span>
                    </span>
                    <strong
                      class="bag-mini-value"
                      :class="{ 'is-pending': item.pending, 'is-fruit-card-active': item.highlight }"
                    >{{ item.value }}</strong>
                  </div>
                </a-tooltip>
              </div>
            </div>

            <!-- 今日订单与团单进度带 -->
            <div class="today-progress-strip" aria-label="今日订单与团单进度">
              <a-tooltip
                v-for="item in getAccountCardSections(account).todayItems"
                :key="item.label"
                :title="item.tooltip"
                :trigger="['hover', 'click']"
              >
                <span class="today-progress-item" tabindex="0">
                  <span class="today-progress-label">{{ item.shortLabel }}</span>
                  <strong class="today-progress-value">{{ item.value }}</strong>
                  <em v-if="item.extra" class="today-progress-extra">{{ item.extra }}</em>
                </span>
              </a-tooltip>
            </div>

            <AccountGuildSummary :record="account.record?.record?.guild" :online="getAccountOnlineStatus(account)" :race="getAccountGameData(account)" />
            <div class="account-meta-foot">
              <span v-if="getAccountGuildId(account)" class="guild-id-foot">ID {{ getAccountGuildId(account) }}</span>
              <span class="expire-foot">
                到期：<span :class="{ 'is-expired-text': isAccountExpired(account) }">
                  {{ formatExpireTime(account.expire_time) }}
                </span>
              </span>
            </div>
          </div>

          <div class="account-actions">
            <!-- 启动按钮 -->
            <a-button
              :class="`action-button action-start ${
                !account.expire_time || new Date(account.expire_time) < new Date() ? 'disabled' : ''
              }`"
              @click="handleToggleAccount(account.id, 'inactive')"
              :disabled="
                batchBusy || operatingAccounts.has(account.id) ||
                getAccountStartedStatus(account) ||
                !hasAccountRecord(account) ||
                !account.expire_time ||
                new Date(account.expire_time) < new Date()
              "
              type="primary"
            >
              <span>启动</span>
            </a-button>
            <!-- 停止按钮 -->
            <a-button
              class="action-button action-stop"
              @click="handleToggleAccount(account.id, 'active')"
              :disabled="batchBusy || operatingAccounts.has(account.id) || !getAccountStartedStatus(account)"
              type="primary"
              danger
            >
              <span>停止</span>
            </a-button>
            <a-button
              :class="`action-button action-log ${
                !account.expire_time || new Date(account.expire_time) < new Date() ? 'disabled' : ''
              }`"
              @click="handleViewLogs(account.id)"
              :disabled="!account.expire_time || new Date(account.expire_time) < new Date()"
              type="primary"
            >
              查看日志
            </a-button>
            <a-button
              class="action-button action-config"
              @click="handleConfigAccount(account.id)"
              type="primary"
            >
              修改配置
            </a-button>
          </div>
          </template>

          <template v-else>
            <div class="account-header">
              <div class="account-name">
                {{ formatAccountCardTitle(account) }}
                <span v-if="!hasAccountRecord(account)" class="account-state-pending">状态待同步</span>
                <!-- 支付宝授权状态（platform===1） -->
                <template v-if="account.platform === 1">
                  <span
                    v-if="getAlipayTokenStatus(account)?.state === 'expired'"
                    class="alipay-token-tag alipay-token-expired"
                    >支付宝授权已过期</span
                  >
                  <span
                    v-else-if="getAlipayTokenStatus(account)?.state === 'ok'"
                    class="alipay-token-tag alipay-token-ok"
                    >支付宝码有效期剩余 {{ getAlipayTokenStatus(account)?.timeLeft }}</span
                  >
                </template>
              </div>
              <div class="account-header-right">
                <div class="server-line">
                  <img
                    v-if="account.platform === 1"
                    src="/icons/alipay.svg"
                    width="18"
                    class="v-sub"
                  />
                  <img
                    v-if="account.platform === 2"
                    src="/icons/douyin.svg"
                    width="18"
                    class="v-sub"
                  />
                  <img
                    v-if="account.platform === 3"
                    src="/icons/wechat.svg"
                    width="18"
                    class="v-sub"
                  />
                  <span
                    v-if="account.platform === 4"
                    class="mobile-sms-platform-tag"
                  >手机</span>
                  {{ account.server_name || account.server_id }}
                </div>
                <div class="account-menu">
                  <a-dropdown trigger="click">
                    <a-tooltip
                      v-if="account.id === expiredTooltipAccountId"
                      :open="expiredTooltipOpen"
                      placement="bottomRight"
                      :overlayStyle="expiredTooltipOuterStyle"
                      :overlayInnerStyle="expiredTooltipInnerStyle"
                      :getPopupContainer="getTooltipContainer"
                      arrow-point-at-center
                      destroy-tooltip-on-hide
                      :auto-adjust-overflow="false"
                    >
                      <template #title>
                        {{ expiredTooltipText }}
                        <button type="button" class="dismiss-expired-tooltip" @click.stop="dismissExpiredTooltip">
                          不再提醒
                        </button>
                      </template>
                      <a-button
                        class="menu-button"
                        shape="circle"
                        type="text"
                        :data-account-id="account.id"
                        :icon="h(MoreOutlined)"
                      >
                      </a-button>
                    </a-tooltip>
                    <a-button
                      v-else
                      class="menu-button"
                      shape="circle"
                      type="text"
                      :data-account-id="account.id"
                      :icon="h(MoreOutlined)"
                    >
                    </a-button>
                    <template #overlay>
                      <a-menu @click="(e: any) => handleMenuClick(e, account)">
                        <a-menu-item key="extend">
                          <template #icon>
                            <PlusOutlined />
                          </template>
                          增加配额
                        </a-menu-item>
                        <a-menu-item
                          v-if="canActivateTrial(account)"
                          key="activateTrial"
                          class="trial-item"
                        >
                          <template #icon>
                            <GiftOutlined />
                          </template>
                          开通试用
                        </a-menu-item>
                        <a-menu-item v-if="account.platform === 1" key="alipayRescan">
                          <template #icon>
                            <SyncOutlined />
                          </template>
                          三十天扫码保持（防掉线）
                        </a-menu-item>
                        <a-menu-item v-if="account.platform === 2" key="douyinReauth">
                          <template #icon>
                            <SyncOutlined />
                          </template>
                          抖音小程序重新扫码
                        </a-menu-item>
                        <a-menu-item v-if="account.platform === 4" key="mobileSmsReauth">
                          <template #icon>
                            <SyncOutlined />
                          </template>
                          手机验证码更新Token
                        </a-menu-item>
                        <a-menu-item
                          v-if="account.platform !== 1 && account.platform !== 2 && account.platform !== 4"
                          key="updatePassword"
                        >
                          <template #icon>
                            <LockOutlined />
                          </template>
                          更新游戏密码
                        </a-menu-item>
                        <a-menu-item
                          :disabled="batchBusy || operatingAccounts.has(account.id)"
                          key="delete"
                          class="delete-item"
                        >
                          <template #icon>
                            <DeleteOutlined />
                          </template>
                          删除角色
                        </a-menu-item>
                      </a-menu>
                    </template>
                  </a-dropdown>
                </div>
              </div>
            </div>

            <div class="game-account-line">游戏账号：{{ formatGameAccountName(account) }}</div>

            <div class="account-info">
              <div class="stats-grid resource-stats">
                <div class="stat-item compact">
                  <span class="stat-label">等级</span>
                  <span class="stat-value">{{ getAccountGameData(account).level }}</span>
                </div>
                <div class="stat-item compact">
                  <span class="stat-label">水滴</span>
                  <span class="stat-value">{{ getAccountGameData(account).water }}</span>
                </div>
                <div class="stat-item compact">
                  <span class="stat-label">勾玉</span>
                  <span class="stat-value">{{ getAccountGameData(account).diamond }}</span>
                </div>
                <div class="stat-item compact">
                  <span class="stat-label">金币</span>
                  <span class="stat-value">{{
                    formatGoldAmount(getAccountGameData(account).gold)
                  }}</span>
                </div>
              </div>
              <div class="stats-grid task-stats">
                <div class="stat-item compact">
                  <span class="stat-label">加速卡</span>
                  <span class="stat-value">{{ getAccountGameData(account).speedCard }}</span>
                </div>
                <div class="stat-item compact">
                  <span class="stat-label">雇佣书</span>
                  <span class="stat-value">{{ getAccountGameData(account).hireBook }}</span>
                </div>
                <div class="stat-item compact">
                  <span class="stat-label">珍珠</span>
                  <span class="stat-value">{{ getAccountGameData(account).pearl }}</span>
                </div>
              </div>
              <div class="stats-grid task-stats">
                <div class="stat-item compact">
                  <span class="stat-label">果园币</span>
                  <span class="stat-value">{{ getAccountGameData(account).floralCoin }}</span>
                </div>
                <a-tooltip :title="getAccountGameData(account).fruitCardTooltip" :trigger="['hover', 'click']">
                  <div class="stat-item compact" tabindex="0">
                    <span class="stat-label">果卡</span>
                    <span
                      class="stat-value"
                      :class="{
                        'is-pending': !getAccountGameData(account).hasFruitCard,
                        'is-fruit-card-active': getAccountGameData(account).hasFruitCard && getAccountGameData(account).fruitCard > 0,
                      }"
                    >{{ getAccountGameData(account).hasFruitCard ? getAccountGameData(account).fruitCard : '—' }}</span>
                  </div>
                </a-tooltip>
                <div class="stat-item compact">
                  <span class="stat-label">喵币</span>
                  <span class="stat-value">{{ getAccountGameData(account).meowCoin }}</span>
                </div>
              </div>
              <div class="stats-grid task-stats">
                <div class="stat-item compact">
                  <span class="stat-label">居民订单</span>
                  <span class="stat-value">{{ getAccountGameData(account).flowerFinish }}</span>
                </div>
                <div class="stat-item compact">
                  <span class="stat-label">绸缎订单</span>
                  <span class="stat-value">{{ getAccountGameData(account).satinFinish }}</span>
                </div>
                <div class="stat-item compact">
                  <span class="stat-label">建材订单</span>
                  <span class="stat-value">{{ getAccountGameData(account).decorateFinish }}</span>
                </div>
              </div>
              <div class="stats-grid task-stats">
                <div class="stat-item compact">
                  <span class="stat-label">顾客订单</span>
                  <span class="stat-value">{{ getAccountGameData(account).customerFinish }}</span>
                </div>
                <div class="stat-item compact">
                  <span class="stat-label">团单数量</span>
                  <span class="stat-value">{{ getAccountGameData(account).teamOrderSubmit }}</span>
                </div>
                <div class="stat-item compact">
                  <span class="stat-label">团单今日经验</span>
                  <span class="stat-value">{{
                    formatTeamOrderExp(getAccountGameData(account).teamOrderExp)
                  }}</span>
                </div>
              </div>
              <AccountGuildSummary :record="account.record?.record?.guild" :online="getAccountOnlineStatus(account)" :race="getAccountGameData(account)" compact />
              <div class="flex justify-end items-baseline info-line expire-line">
                <div>
                  到期时间：<span
                    :style="{
                      color: isAccountExpired(account) ? '#ff4d4f' : 'inherit',
                    }"
                  >
                    {{ formatExpireTime(account.expire_time) }}
                  </span>
                </div>
              </div>
            </div>

            <div class="account-actions">
              <div
                :class="`status-indicator ${!hasAccountRecord(account) ? 'unknown' : getAccountStartedStatus(account) ? 'online' : 'offline'}`"
                role="status"
                :aria-label="getAccountStatusLabel(account)"
                :title="getAccountStatusLabel(account)"
                :style="{
                  backgroundColor: hasAccountRecord(account)
                    ? getStatusColor(account.status, getAccountStartedStatus(account))
                    : '#d48806',
                }"
              ></div>
              <!-- 启动按钮 -->
              <a-button
                :class="`action-button secondary ${
                  !account.expire_time || new Date(account.expire_time) < new Date() ? 'disabled' : ''
                }`"
                @click="handleToggleAccount(account.id, 'inactive')"
                :disabled="
                  batchBusy || operatingAccounts.has(account.id) ||
                  getAccountStartedStatus(account) ||
                  !hasAccountRecord(account) ||
                  !account.expire_time ||
                  new Date(account.expire_time) < new Date()
                "
                type="primary"
              >
                启动
              </a-button>
              <!-- 停止按钮 -->
              <a-button
                class="action-button secondary"
                @click="handleToggleAccount(account.id, 'active')"
                :disabled="batchBusy || operatingAccounts.has(account.id) || !getAccountStartedStatus(account)"
                type="primary"
                danger
              >
                停止
              </a-button>
              <a-button
                :class="`action-button secondary ${
                  !account.expire_time || new Date(account.expire_time) < new Date() ? 'disabled' : ''
                }`"
                @click="handleViewLogs(account.id)"
                :disabled="!account.expire_time || new Date(account.expire_time) < new Date()"
                type="primary"
              >
                查看日志
              </a-button>
              <a-button
                class="action-button secondary"
                @click="handleConfigAccount(account.id)"
                type="primary"
              >
                修改配置
              </a-button>
            </div>
          </template>
        </div>

        <div v-if="canAddAccount" class="add-account-card" @click="handleAddAccount">
          <div class="add-icon">+</div>
          <div class="add-text">添加游戏账号</div>
        </div>
      </template>
    </div>

    <AccountCardOrderModal :open="orderModalOpen" :accounts="accountOrderItems" :default-order="serverDefaultAccountOrder"
      @close="orderModalOpen = false" @save="saveCardPosition" />

    <AddAccountModal
      :is-open="showAddModal"
      @close="showAddModal = false"
      @success="handleAccountAdded"
      :token="token"
    />

    <LogViewModal
      :is-open="logModalOpen"
      @close="
        () => {
          logModalOpen = false
          selectedAccountId = null
        }
      "
      :account-id="selectedAccountId!"
      :token="token"
    />

    <RechargeModal
      :visible="rechargeModalOpen"
      @close="rechargeModalOpen = false"
      :user="currentUser"
    />

    <!-- 配额延期弹窗 -->
    <a-modal
      v-model:open="showQuotaModal"
      :title="`延期配额 - ${currentAccountNickname}`"
      :confirmLoading="addingQuota"
      @ok="confirmExtendQuota"
      @cancel="showQuotaModal = false"
      okText="确认延期"
      cancelText="取消"
      :okButtonProps="{ disabled: !selectedQuotaDays || addingQuota }"
      width="560px"
    >
      <div class="quota-info">
        <a-alert v-if="user?.role === 'admin' || user?.permissions?.welfare_panel" type="info" show-icon style="margin-bottom:14px">
          <template #message>公会集结配额可参与活动、解锁奖励。<a-button type="link" size="small" @click="showQuotaModal = false; router.push('/welfare')">查看活动配额</a-button></template>
        </a-alert>
        <p style="display: flex; align-items: center; gap: 8px">
          当前配额: <span class="points">{{ userPoints }}</span>
          <a-button
            type="link"
            size="small"
            @click="handleOpenRecharge"
            style="padding: 0; height: auto"
          >
            <template #icon>
              <ShoppingCartOutlined />
            </template>
            充值
          </a-button>
        </p>
        <p v-if="currentAccountExpiry" style="font-size: 13px; color: #666">
          当前到期: {{ currentAccountExpiry }}
        </p>
        <p>选择延期时长:</p>
      </div>
      <div class="quota-options">
        <div v-if="quotaOptions.length === 0" class="no-options">
          <p>暂无可用的配额选项</p>
          <p>请联系管理员配置</p>
        </div>
        <div
          v-else
          v-for="option in quotaOptions"
          :key="option.id"
          :class="`quota-option ${selectedQuotaDays === option.days ? 'selected' : ''}`"
          @click="
            () => {
              selectedQuotaDays = option.days
              baseQuotaPoints = option.points
            }
          "
        >
          <div class="option-header">
            <span class="days"
              >{{ option.label }}
              <a-tag :bordered="false" color="red" v-if="isSuperValueQuotaOption(option)"
                >超值
              </a-tag></span
            >
            <span class="cost">-{{ option.points }}配额</span>
          </div>
          <div class="option-desc">
            {{ option.description || `延期${option.days}天` }}
          </div>
        </div>
      </div>

      <!-- 额外配额调整 -->
      <div
        v-if="selectedQuotaDays"
        style="margin-top: 24px; padding: 16px; background: #f9fafb; border-radius: 8px"
      >
        <div
          style="
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
          "
        >
          <span style="font-size: 14px; color: #666">调整额外配额:</span>
          <span style="font-size: 16px; font-weight: 600; color: #3b82f6">
            {{ baseQuotaPoints + additionalPoints }} 点
          </span>
        </div>
        <div style="display: flex; gap: 12px; align-items: center">
          <a-slider
            v-model:value="additionalPoints"
            :min="0"
            :max="Math.max(0, userPoints - baseQuotaPoints)"
            :marks="{ 0: '0' }"
            style="flex: 1"
          />
          <a-input-number
            v-model:value="additionalPoints"
            :min="0"
            :max="Math.max(0, userPoints - baseQuotaPoints)"
            :step="1"
            style="width: 100px"
            placeholder="额外点数"
          />
        </div>
        <div
          style="
            display: flex;
            justify-content: space-between;
            margin-top: 8px;
            font-size: 12px;
            color: #999;
          "
        >
          <span>套餐: {{ baseQuotaPoints }}点</span>
          <span>额外: {{ additionalPoints }}点</span>
        </div>
        <!-- 预计到期时间 -->
        <div
          v-if="predictedExpiryTime"
          style="margin-top: 16px; padding-top: 16px; border-top: 1px solid #e5e7eb"
        >
          <div style="font-size: 13px; color: #666; margin-bottom: 4px">预计到期时间:</div>
          <div style="font-size: 14px; font-weight: 500; color: #10b981">
            {{ predictedExpiryTime }}
          </div>
        </div>
      </div>
    </a-modal>

    <!-- 延期配额二次确认弹窗 -->
    <a-modal
      v-model:open="showQuotaConfirmModal"
      title="确认分配配额"
      :confirmLoading="addingQuota"
      @ok="executeExtendQuota"
      @cancel="showQuotaConfirmModal = false"
      okText="确认分配"
      cancelText="取消"
      :okButtonProps="{ danger: true, disabled: addingQuota }"
    >
      <div class="delete-warning quota-confirm-warning">
        <div class="warning-icon">⚠️</div>
        <p>
          您正在为 <strong>{{ currentAccountNickname }}</strong> 分配
          <strong>{{ quotaPointsToAssign }} 点配额</strong>
        </p>
        <p>
          分配后到期时间为 <strong>{{ predictedExpiryTime }}</strong>
        </p>
        <p class="warning-text">配额一旦分配便不可撤销。</p>
      </div>
    </a-modal>

    <!-- 删除确认弹窗 -->
    <a-modal
      v-model:open="showDeleteModal"
      title="确认删除账号"
      @ok="confirmDeleteAccount"
      @cancel="cancelDelete"
      :okText="canConfirmDelete ? '确认删除' : `等待 ${deleteCountdown}s`"
      cancelText="取消"
      :okButtonProps="{
        disabled: !canConfirmDelete,
        danger: true,
        loading: false,
      }"
    >
      <div class="delete-warning">
        <div class="warning-icon">⚠️</div>
        <p>
          您即将删除游戏账号：<strong>{{ deleteAccountName }}</strong>
        </p>
        <p class="warning-text">
          此操作不可撤销，该角色卡用配额分配的时间和所有配置数据将被永久删除！分配的配额不会返还，请谨慎操作，不要轻易删除角色卡片！
        </p>
        <div v-if="deleteCountdown > 0" class="countdown-info">
          <p>
            请等待
            <span class="countdown">{{ deleteCountdown }}</span> 秒后确认删除
          </p>
          <div class="countdown-bar">
            <div
              class="countdown-progress"
              :style="{ width: `${((20 - deleteCountdown) / 20) * 100}%` }"
            ></div>
          </div>
        </div>
        <div v-if="canConfirmDelete" class="ready-to-delete">
          <p class="ready-text">✅ 现在可以确认删除</p>
        </div>
      </div>
    </a-modal>

    <UpdatePasswordModal
      :is-open="showUpdatePasswordModal"
      :account-id="updatePasswordAccountId"
      :account-name="updatePasswordAccountName"
      :server-name="updateServerName"
      @close="closeUpdatePasswordModal"
      @success="handleUpdatePasswordSuccess"
    />

    <!-- 抖音重认证弹窗 -->
    <a-modal
      v-model:open="douyinReauthVisible"
      title="🎵 抖音重新认证"
      :width="400"
      ok-text="取消认证"
      :ok-button-props="{ danger: true }"
      :cancel-button-props="{ style: 'display:none' }"
      @ok="handleDouyinReauthCancel"
      @cancel="handleDouyinReauthCancel"
    >
      <DouyinReauthModal
        :key="douyinReauthSid"
        :qr-b64="douyinReauthQrB64"
        :scan-status="douyinReauthScanStatus"
        :sid="douyinReauthSid"
        :on-submit-sms="handleDouyinReauthSubmitSms"
      />
    </a-modal>

    <!-- 微信重认证弹窗 -->
    <a-modal
      v-model:open="wxReauthVisible"
      title="微信重新认证"
      :width="400"
      :footer="null"
      :closable="false"
      :keyboard="false"
      :mask-closable="false"
      @cancel="handleWxReauthCancel"
    >
      <WxReauthModal
        :phase="wxReauthPhase"
        :qr-image="wxReauthQrImage"
        :scan-status="wxReauthScanStatus"
        :error-message="wxReauthErrorMessage"
        :error-json="wxReauthErrorJson"
        :channel="wxReauthChannel"
        :area="wxReauthArea"
        :proxy-label="wxReauthProxyLabel"
        :canceling="wxReauthCanceling"
        @start="handleWxReauthStart"
        @cancel="handleWxReauthCancel"
        @change-channel="handleWxReauthChannelChange"
        @change-area="handleWxReauthAreaChange"
      />
    </a-modal>

    <!-- 手机验证码重认证弹窗 -->
    <MobileSmsReauthModal
      :open="mobileSmsReauthVisible"
      :account-id="mobileSmsReauthAccountId"
      :account-name="mobileSmsReauthAccountName"
      :server-name="mobileSmsReauthServerName"
      @cancel="handleMobileSmsReauthCancel"
      @success="handleMobileSmsReauthSuccess"
    />

    <!-- 客服模态框 -->
    <a-modal
      v-model:open="showCustomerServiceModal"
      title="加入群聊"
      @cancel="showCustomerServiceModal = false"
      :footer="null"
      centered
      width="300px"
    >
      <div class="customer-service-content">
        <a-spin :spinning="groupChatImageLoading" tip="加载中...">
          <div class="qrcode-container">
            <img
              v-if="groupChatImage && !groupChatImageLoading"
              :src="groupChatImage"
              alt="客服二维码"
              class="qrcode-image"
            />
            <div v-else-if="!groupChatImageLoading" class="no-image">
              <p>群聊二维码未配置或获取失败，请关闭后重新打开获取</p>
            </div>
          </div>
          <p v-if="groupChatImage && !groupChatImageLoading" class="service-text">
            扫描二维码加入群聊
          </p>
        </a-spin>
        <div class="service-footer">
          <a-button type="primary" size="large" block @click="showCustomerServiceModal = false">
            关闭
          </a-button>
        </div>
      </div>
    </a-modal>

    <RedeemUploadDialog v-model:open="redeemUploadOpen" />

    <AccountCardPositionButton v-show="quickToolsOpen && !batchFloatOpen" :disabled="batchBusy || isLoading || operatingAccounts.size > 0"
      :open="orderModalOpen" @click="openCardPosition" />

    <!-- 悬浮按钮组 -->
    <a-float-button-group
      class="account-fab account-menu-fab"
      trigger="click"
      type="primary"
      shape="square"
      :style="{ right: '24px', borderRadius: '8px' }"
      :open="floatButtonOpen || (tourOpen && !isFirstAccountTour)"
      @openChange="handleFloatButtonOpenChange"
      description="菜单"
    >
      <template #icon>
        <PlusOutlined v-if="canAddAccount" />
        <MoreOutlined v-else />
      </template>

      <a-float-button
        tooltip="充值点数"
        @click="
          () => {
            rechargeModalOpen = true
            floatButtonOpen = false
          }
        "
        class="tour-2 tour-recharge-btn"
      >
        <template #icon>
          <ShoppingCartOutlined />
        </template>
      </a-float-button>

      <a-float-button
        v-if="canAddAccount"
        tooltip="添加账号"
        @click="
          () => {
            handleAddAccount()
            floatButtonOpen = false
          }
        "
        class="tour-3"
      >
        <template #icon>
          <PlusOutlined />
        </template>
      </a-float-button>

      <a-float-button tooltip="上传兑换码" aria-label="上传兑换码" class="redeem-upload-button"
        @click="redeemUploadOpen = true; floatButtonOpen = false">
        <template #icon><GiftOutlined /></template>
      </a-float-button>

      <a-tooltip placement="right" :open="groupChatTooltipOpen">
        <template #title>
          <span>点它获取设置图文教程，很详细哦</span>
        </template>
        <a-float-button @click="onShowLink">
          <template #icon>
            <QuestionCircleOutlined />
          </template>
        </a-float-button>
      </a-tooltip>

      <a-tooltip placement="right" :open="groupChatTooltipOpen">
        <template #title>
          <span>点它加入官方售后群</span>
        </template>
        <a-float-button
          @click="
            () => {
              showCustomerServiceModal = true
              floatButtonOpen = false
            }
          "
          class="tour-4"
          :open="true"
        >
          <template #icon>
            <CustomerServiceOutlined />
          </template>
        </a-float-button>
      </a-tooltip>

      <a-float-button
        v-if="SHOW_WECHAT_MINI_PROGRAM_BUTTON"
        tooltip="打开小程序"
        @click="onOpenWechatMiniProgram"
      >
        <template #icon>
          <WechatOutlined />
        </template>
      </a-float-button>
    </a-float-button-group>

    <!-- 左下角更新日志入口（位于批量按钮下方，分两行显示） -->
    <button
      v-show="quickToolsOpen"
      type="button"
      class="account-changelog-fab"
      :class="{ 'account-changelog-fab--unread': hasUnreadChangelog }"
      aria-label="更新日志"
      @click="openUpdateLogs"
    >
      <span v-if="hasUnreadChangelog" class="account-changelog-new">new</span>
      <span class="account-changelog-text"><span>更新</span><span>日志</span></span>
    </button>
    <button
      type="button"
      class="account-quick-tools-fab"
      aria-label="收纳"
      :title="quickToolsOpen ? '收起快捷功能' : '展开快捷功能'"
      :aria-expanded="quickToolsOpen"
      @click="toggleQuickTools"
    >
      <span v-if="!quickToolsOpen && hasUnreadChangelog" class="account-changelog-new">new</span>
      <CloseOutlined v-if="quickToolsOpen" aria-hidden="true" />
      <PlusOutlined v-else aria-hidden="true" />
      <span>收纳</span>
    </button>

    <!-- Tour 漫游式引导 -->
    <Tour
      v-model:open="tourOpen"
      v-model:current="tourCurrentStep"
      :steps="tourSteps"
      :scrollIntoViewOptions="{ behavior: 'smooth', block: 'center' }"
      :z-index="10000"
      placement="bottom"
      @close="handleTourClose"
      @change="handleTourChange"
    />
  </div>
</template>

<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import AccountCardOrderModal, { type AccountCardOrderItem } from './AccountCardOrderModal.vue'
import { useAccountCardOrder } from '../utils/useAccountCardOrder'
import { useAccountCardMode } from '@/composables/useAccountCardMode'
import AccountCardPositionButton from './AccountCardPositionButton.vue'
import AccountGuildSummary from './AccountGuildSummary.vue'
import AccountLevelBar from './AccountLevelBar.vue'
import BatchAccountActions from './BatchAccountActions.vue'
import RedeemUploadDialog from '../features/redeem-upload/RedeemUploadDialog.vue'
import { ref, onMounted, onUnmounted, watch, onBeforeUnmount, h, computed, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { hasUnreadUpdateLog, markUpdateLogRead } from '../utils/updateLogs'
import axios from '../utils/axios'
import { message, Tour, Modal } from 'ant-design-vue'
import type { TourProps } from 'ant-design-vue'
import {
  ShoppingCartOutlined,
  PlusOutlined,
  CloseOutlined,
  QuestionCircleOutlined,
  CustomerServiceOutlined,
  WechatOutlined,
  MoreOutlined,
  DeleteOutlined,
  LockOutlined,
  GiftOutlined,
  SyncOutlined,
} from '@ant-design/icons-vue'
import AddAccountModal from './AddAccountModal.vue'
import LogViewModal from './LogViewModal.vue'
import RechargeModal from './RechargeModal.vue'
import UpdatePasswordModal from './UpdatePasswordModal.vue'
import AlipayReauthModal from './AlipayReauthModal.vue'
import DouyinReauthModal from './DouyinReauthModal.vue'
import WxReauthModal from './WxReauthModal.vue'
import MobileSmsReauthModal from './MobileSmsReauthModal.vue'
import {
  formatWxFailureJson,
  formatWxProxyLabel,
  getSafeWxReauthError,
  isWxReauthRequired,
  loadSavedWxScanArea,
  loadSavedWxScanChannel,
  saveWxScanArea,
  saveWxScanChannel,
} from '../utils/wxReauth'
import { isMobileSmsReauthRequired } from '../utils/mobileSmsLogin'
import { updateUserBalance } from '../utils/userUtils'
import { fetchPlayerRecordsWithRetry, hasPlayerRecordState, isAccountAlreadyRunning } from '../utils/playerRecordRetry'
import { getTeamOrderDay, getNextTeamOrderDayDelay, getTodayTeamOrderStats, getTodayElvesStats } from '../utils/teamOrderStats'
import { resolveAccountFruitCardState } from '../utils/accountFruitCard'
import { accountGuild } from '../utils/accountGuild'
import {
  extractAccountAvatarId,
  resolveAccountAvatarUrl,
  getAccountFallbackInitial,
  getAccountCardWatermark,
} from '../utils/accountAvatar'

// 基础账户信息接口
interface GameAccount {
  id: number
  user_id: number
  slot_id: number
  account_name: string
  nickname: string
  server_id: string
  username: string
  channel: string
  platform: number
  server_name: string
  script_server_id: string
  script_server_ip: string
  script_server_port: number
  status: 'active' | 'inactive' | 'error'
  vip_level: number
  expire_time: string | null
  is_online: boolean
  created_at: string
  updated_at: string
  // 游戏记录数据，使用 player_record 的原始格式
  record?: PlayerRecord
}

// 游戏记录详情接口
interface GameRecordDetails {
  player?: {
    nickName: string
  }
  homeland?: {
    worker?: {
      free: number
      total: number
      energy: number
      ready: boolean
    }
    lastUpdate: string
  }
  bag?: {
    xianYu: string
    peach: string
    lastUpdate: string
  }
  palace?: {
    totalCount: number
    dailyResetTime: string
    lastUpdate: string
  }
  dispatchAllWorker?: {
    lastDispatchTime: string | null
    totalCount: number
  }
  teamOrder?: {
    date?: string
    totalSubmit?: number
    totalExp?: number
  }
  isOnline: boolean
  lastOnlineUpdate: string
  // 支付宝七天授权相关字段（platform===1，ZFB_ 账号有效）
  Is7dayTokenExpire?: boolean // true = 七天码已过期
  '7dayTokenRescanTime'?: string | number | null // 上次扫码时间
  '7daytokenExpireTime'?: string | null // 七天码过期时间
  '7dayExpireReason'?: string | null // 过期原因
  [key: string]: any // 允许脚本服扩展字段
}

// 玩家记录数据接口（对应 player_record API 返回格式）
interface PlayerRecord {
  id: string
  serverId: string
  username: string
  isStarted: boolean
  isReconnect: boolean // 新增字段：是否重连状态
  isOnline: boolean
  record: GameRecordDetails | null // record可能为null（离线状态）
  status: string // 新增字段：状态信息，如 "offline", "online" 等
}

interface ScriptConfigProps {
  user: any
  token: string
  onBack?: () => void
  onUserUpdate?: (user: any) => void
}

const props = defineProps<ScriptConfigProps>()
const emit = defineEmits<{
  'expiry-banner-change': [visible: boolean]
}>()

console.log('🚀 ScriptConfig 组件加载')

// 所有状态管理
const { isCompactCardMode } = useAccountCardMode()
const accounts = ref<GameAccount[]>([])
const teamOrderDay = ref(getTeamOrderDay())
// 没有未读更新日志（无 new 标志）时默认收起；检测到 new 标志自动展开
const quickToolsOpen = ref(false)
const quickToolsUserToggled = ref(false)
const batchFloatOpen = ref(false)
const toggleQuickTools = () => {
  quickToolsUserToggled.value = true
  quickToolsOpen.value = !quickToolsOpen.value
  if (!quickToolsOpen.value) batchFloatOpen.value = false
}
let teamOrderDayTimer: number | null = null

// 只在日切时刷新日期；即使账号离线、Redis 未更新，也不会继续显示昨日团单。
const refreshTeamOrderDay = () => {
  if (teamOrderDayTimer !== null) window.clearTimeout(teamOrderDayTimer)
  const now = Date.now()
  teamOrderDay.value = getTeamOrderDay(now)
  teamOrderDayTimer = window.setTimeout(refreshTeamOrderDay, getNextTeamOrderDayDelay(now))
}

const MAX_GAME_ACCOUNTS = 50
const canAddAccount = computed(() => accounts.value.length < MAX_GAME_ACCOUNTS)
const showAddModal = ref(false)
const isLoading = ref(false)
const batchBusy = ref(false)
const operatingAccounts = ref<Set<number>>(new Set())
const accountRecordVersions = new Map<number, number>()
let isDisposed = false
let accountListRequestVersion = 0
let isRefreshingAccounts = false
const logModalOpen = ref(false)
const selectedAccountId = ref<number | null>(null)
const rechargeModalOpen = ref(false)
const currentUser = ref(props.user)
const autoRefreshEnabled = ref(true)
const EXPIRY_NOTICE_WINDOW_DAYS = 7
const EXPIRY_NOTICE_DURATION_MS = 20000
const expiringBannerVisible = ref(false)
let expiringBannerTimer: number | null = null
let expiringBannerKey: string | null = null

// 计算属性：获取账号的游戏数据
const getAccountGameData = (account: GameAccount) => {
  const empty = {
    level: 0,
    water: 0,
    diamond: 0,
    gold: 0,
    floralCoin: 0,
    meowCoin: 0,
    speedCard: 0,
    hireBook: 0,
    pearl: 0,
    hasFruitCard: false,
    fruitCard: 0,
    fruitCardTooltip: '果卡数量待脚本同步',
    usedTaskNum: 0,
    totalTaskNum: 0,
    flowerFinish: 0,
    decorateFinish: 0,
    satinFinish: 0,
    customerFinish: 0,
    teamOrderSubmit: 0,
    teamOrderExp: 0,
    hasElvesStats: false,
    elvesHarvest: 0,
    elvesHarvestMax: 0,
    elvesSteal: 0,
    elvesStealMax: 0,
    isStarted: false,
    isOnline: false,
  }

  if (!account.record) return empty

  const isStarted = account.record.isStarted || false
  const isOnline = getAccountOnlineStatus(account)

  const gameRecordDetails = account.record.record as any

  if (!gameRecordDetails) return { ...empty, isStarted, isOnline }

  const attrs = gameRecordDetails.playerAttrs || {}
  const orders = gameRecordDetails.orderStats || {}
  const fmlRace = gameRecordDetails.fmlRace || {}
  const teamOrder = gameRecordDetails.teamOrder || {}
  const elvesStats = gameRecordDetails.elvesStats || null
  const fruitCardState = resolveAccountFruitCardState(attrs, alipayTokenNow.value)

  return {
    level: attrs.level ?? 0,
    water: attrs.water ?? 0,
    diamond: attrs.diamond ?? 0,
    gold: attrs.gold ?? 0,
    floralCoin: attrs.floralCoin ?? 0,
    meowCoin: attrs.meowCoin ?? 0,
    speedCard: attrs.speedCard ?? 0,
    hireBook: attrs.hireBook ?? 0,
    pearl: attrs.pearl ?? 0,
    hasFruitCard: fruitCardState.hasFruitCard,
    fruitCard: fruitCardState.fruitCard,
    fruitCardTooltip: fruitCardState.fruitCardTooltip,
    usedTaskNum: fmlRace.usedTaskNum ?? 0,
    totalTaskNum: fmlRace.totalTaskNum ?? 0,
    flowerFinish: orders.flowerFinish ?? 0,
    decorateFinish: orders.decorateFinish ?? 0,
    satinFinish: orders.satinFinish ?? 0,
    customerFinish: orders.customerFinish ?? 0,
    ...getTodayTeamOrderStats(teamOrder, teamOrderDay.value),
    ...getTodayElvesStats(elvesStats, teamOrderDay.value),
    isStarted,
    isOnline,
  }
}

// 检查账号是否有record数据
const hasAccountRecord = (account: GameAccount): boolean => {
  return hasPlayerRecordState(account.record)
}

// 获取账号的启动状态
const getAccountStartedStatus = (account: GameAccount): boolean => {
  return account.record?.isStarted || false
}

const getAccountOnlineStatus = (account: GameAccount): boolean => {
  return (
    getAccountStartedStatus(account) &&
    account.record?.isReconnect !== true &&
    (account.record?.record?.isOnline === true || account.record?.isOnline === true)
  )
}

const getAccountStatusLabel = (account: GameAccount): string => {
  if (!hasAccountRecord(account)) return '状态待同步'
  if (!getAccountStartedStatus(account)) return '已停止'
  if (account.record?.isReconnect) return '等待重连'
  return getAccountOnlineStatus(account) ? '在线' : '已启动，等待连接或状态同步'
}

const getAccountStatusBadge = (account: GameAccount): { text: string; tone: 'online' | 'offline' | 'warn' } => {
  if (!hasAccountRecord(account)) return { text: '待同步', tone: 'warn' }
  if (!getAccountStartedStatus(account)) return { text: '已停止', tone: 'offline' }
  if (account.record?.isReconnect) return { text: '待重连', tone: 'warn' }
  return getAccountOnlineStatus(account) ? { text: '运行中', tone: 'online' } : { text: '同步中', tone: 'warn' }
}

const getAccountGuildId = (account: GameAccount): string => {
  return accountGuild(account.record?.record?.guild).id || ''
}

const brokenAvatars = ref<Set<string>>(new Set())

const getAccountAvatarUrl = (account: GameAccount): string => {
  const avatarId = extractAccountAvatarId(account.record?.record)
  const url = resolveAccountAvatarUrl(avatarId)
  if (!url || brokenAvatars.value.has(url)) return ''
  return url
}

const markAvatarBroken = (url: string) => {
  if (!url || brokenAvatars.value.has(url)) return
  brokenAvatars.value = new Set([...brokenAvatars.value, url])
}

const CARD_ITEM_ICONS = {
  water: '/game-items/qhgy/5.png',
  diamond: '/game-items/qhgy/1.png',
  gold: '/game-items/qhgy/2.png',
  speedCard: '/game-items/qhgy/1010.png',
  hireBook: '/game-items/qhgy/1014.png',
  pearl: '/game-items/qhgy/17.png',
  floralCoin: '/game-items/qhgy/1101.png',
  fruitCard: '/game-items/qhgy/993.png',
  elvesHarvest: '/game-items/qhgy/1011.png',
  elvesSteal: '/game-items/qhgy/1107.png',
} as const

const brokenItemIcons = ref<Set<string>>(new Set())

const markItemIconBroken = (url: string) => {
  if (!url || brokenItemIcons.value.has(url)) return
  brokenItemIcons.value = new Set([...brokenItemIcons.value, url])
}

const formatCompactCount = (value: number | string | null | undefined): string => {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return String(value ?? '0')
  if (num >= 100000000) return `${parseFloat((num / 100000000).toFixed(2))}亿`
  if (num >= 100000) return `${parseFloat((num / 10000).toFixed(1))}万`
  return String(Math.trunc(num))
}

const formatRawNumber = (value: number | string | null | undefined): string => {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : String(value ?? '0')
}

const getAccountCardSections = (account: GameAccount) => {
  const data = getAccountGameData(account)
  const teamExpText = formatTeamOrderExp(data.teamOrderExp)
  const elvesHarvestValue = data.hasElvesStats ? `${data.elvesHarvest}/${data.elvesHarvestMax}` : '—'
  const elvesStealValue = data.hasElvesStats ? `${data.elvesSteal}/${data.elvesStealMax}` : '—'
  const fruitCardValue = data.hasFruitCard ? formatCompactCount(data.fruitCard) : '—'
  return {
    coreAssets: [
      { label: '水滴', raw: formatRawNumber(data.water), value: formatCompactCount(data.water), tone: 'water', icon: CARD_ITEM_ICONS.water },
      { label: '勾玉', raw: formatRawNumber(data.diamond), value: formatCompactCount(data.diamond), tone: 'diamond', icon: CARD_ITEM_ICONS.diamond },
      { label: '金币', raw: formatRawNumber(data.gold), value: formatGoldAmount(data.gold), tone: 'gold', icon: CARD_ITEM_ICONS.gold },
    ],
    bagTopItems: [
      { label: '加速卡', shortLabel: '加速卡', value: formatCompactCount(data.speedCard), tooltip: `加速卡：${formatRawNumber(data.speedCard)}`, icon: CARD_ITEM_ICONS.speedCard, pending: false, highlight: false },
      { label: '雇佣书', shortLabel: '雇佣书', value: formatCompactCount(data.hireBook), tooltip: `雇佣书：${formatRawNumber(data.hireBook)}`, icon: CARD_ITEM_ICONS.hireBook, pending: false, highlight: false },
      { label: '珍珠', shortLabel: '珍珠', value: formatCompactCount(data.pearl), tooltip: `珍珠：${formatRawNumber(data.pearl)}`, icon: CARD_ITEM_ICONS.pearl, pending: false, highlight: false },
    ],
    bagBottomItems: [
      { label: '果园币', shortLabel: '果园币', value: formatCompactCount(data.floralCoin), tooltip: `果园币（百果券）：${formatRawNumber(data.floralCoin)}`, icon: CARD_ITEM_ICONS.floralCoin, pending: false, highlight: false },
      { label: '果卡', shortLabel: '果卡', value: fruitCardValue, tooltip: data.fruitCardTooltip, icon: CARD_ITEM_ICONS.fruitCard, pending: !data.hasFruitCard, highlight: data.hasFruitCard && data.fruitCard > 0 },
      { label: '果灵', shortLabel: '果灵', value: elvesHarvestValue, tooltip: data.hasElvesStats ? `今日收获果灵：${elvesHarvestValue}` : '今日果灵进度待脚本同步', icon: CARD_ITEM_ICONS.elvesHarvest, pending: !data.hasElvesStats, highlight: false },
      { label: '偷取果灵', shortLabel: '偷果灵', value: elvesStealValue, tooltip: data.hasElvesStats ? `今日偷取果灵：${elvesStealValue}` : '今日偷取果灵进度待脚本同步', icon: CARD_ITEM_ICONS.elvesSteal, pending: !data.hasElvesStats, highlight: false },
    ],
    todayItems: [
      { label: '居民订单', shortLabel: '居民', value: String(data.flowerFinish), extra: '', tooltip: `居民订单：${data.flowerFinish}` },
      { label: '绸缎订单', shortLabel: '绸缎', value: String(data.satinFinish), extra: '', tooltip: `绸缎订单：${data.satinFinish}` },
      { label: '建材订单', shortLabel: '建材', value: String(data.decorateFinish), extra: '', tooltip: `建材订单：${data.decorateFinish}` },
      { label: '顾客订单', shortLabel: '顾客', value: String(data.customerFinish), extra: '', tooltip: `顾客订单：${data.customerFinish}` },
      {
        label: '团单统计',
        shortLabel: '团单',
        value: String(data.teamOrderSubmit),
        extra: data.teamOrderExp > 0 ? `+${teamExpText}` : '',
        tooltip: `团单数量：${data.teamOrderSubmit}｜团单今日经验：${data.teamOrderExp.toLocaleString('zh-CN')}`,
      },
    ],
  }
}

const getExpiryDaysLeft = (account: GameAccount): number | null => {
  if (!account.expire_time) return null
  const expiryTime = new Date(account.expire_time).getTime()
  if (Number.isNaN(expiryTime)) return null
  const diffMs = expiryTime - Date.now()
  if (diffMs <= 0) return 0
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24))
}

/**
 * 获取支付宝授权状态（platform===1 专用）
 * 数据在 account.record.record（GameRecordDetails）层：
 *   Is7dayTokenExpire    - true = 七天码已过期
 *   7dayTokenRescanTime  - 上次扫码时间（有效期30天）
 * 返回：
 *   { state: 'expired' }          - Is7dayTokenExpire===true
 *   { state: 'no_record' }        - 没有 record 或没有 7dayTokenRescanTime
 *   { state: 'ok', daysLeft: N }  - 正常，N = 距到期剩余天数（30天有效期）
 */
const alipayTokenNow = ref(Date.now())
let alipayTokenTimer: number | null = null

const getAlipayTokenStatus = (account: GameAccount) => {
  if (account.platform !== 1) return null
  if (!account.record) return { state: 'no_record' as const }

  // 启动时：七天授权字段在 record.record（GameRecordDetails）层
  // 未启动时：后端直接把授权字段挂在 record 顶层（record.record 为 undefined）
  const gameRecord = (account.record.record as any) ?? (account.record as any)

  if (gameRecord['Is7dayTokenExpire'] === true) return { state: 'expired' as const }

  const rawTime = gameRecord['7dayTokenRescanTime']
  if (!rawTime) return { state: 'no_record' as const }

  const numericTime = typeof rawTime === 'number' ? rawTime
    : typeof rawTime === 'string' && /^\d+$/.test(rawTime) ? Number(rawTime) : NaN
  const ts = Number.isFinite(numericTime)
    ? (numericTime < 1e12 ? numericTime * 1000 : numericTime)
    : typeof rawTime === 'string' ? Date.parse(rawTime) : NaN
  if (!Number.isFinite(ts) || ts <= 0) return { state: 'no_record' as const }

  const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000
  const expireTs = ts + THIRTY_DAYS_MS
  const diffMs = expireTs - alipayTokenNow.value
  if (diffMs <= 0) return { state: 'expired' as const }
  const totalMinutes = Math.floor(diffMs / (1000 * 60))
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
  const minutes = totalMinutes % 60
  let timeLeft = ''
  if (days > 0) timeLeft += `${days}d`
  if (hours > 0) timeLeft += `${hours}h`
  timeLeft += `${minutes}m`
  return { state: 'ok' as const, timeLeft }
}

const formatGameAccountName = (account: GameAccount): string => {
  const accountName = String(account.username ?? '').trim()
  if (!accountName) return '--'

  // 仅账号密码渠道（platform 0）隐藏末4位；支付宝/抖音/微信扫码及手机验证码等渠道完整显示。
  if (String(account.platform) !== '0') return accountName
  const chars = Array.from(accountName)
  return chars.slice(0, -4).join('') + '*'.repeat(Math.min(4, chars.length))
}

const formatAccountCardTitle = (account: GameAccount): string => {
  const nickname = String(account.nickname ?? '').trim()
  const username = String(account.username ?? '').trim()
  // 后端以账号名回填昵称时，也不能在卡片标题泄露已遮挡的尾号。
  return nickname && nickname !== username ? nickname : formatGameAccountName(account)
}

const isAccountExpired = (account: GameAccount): boolean => {
  if (!account.expire_time) return true
  const expiryTime = new Date(account.expire_time).getTime()
  if (Number.isNaN(expiryTime)) return true
  return expiryTime <= Date.now()
}

const formatExpireTime = (expireTime: string | null | undefined): string => {
  if (!expireTime) return '已过期'
  const date = new Date(expireTime)
  if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) return '已过期'
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const formatGoldAmount = (value: number | null | undefined): string => {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return '0'
  if (num >= 100000000) {
    return `${parseFloat((num / 100000000).toFixed(3))}亿`
  }
  if (num >= 10000) {
    return `${parseFloat((num / 10000).toFixed(1))}万`
  }
  return String(num)
}

const formatTeamOrderExp = (value: number | null | undefined): string => {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return '0'
  if (num >= 10000) {
    return `${parseFloat((num / 10000).toFixed(1))}W`
  }
  return String(num)
}

const isExpiringSoon = (account: GameAccount): boolean => {
  const daysLeft = getExpiryDaysLeft(account)
  return daysLeft !== null && daysLeft > 0 && daysLeft <= EXPIRY_NOTICE_WINDOW_DAYS
}

const getExpiringBannerKey = (list: GameAccount[]): string => {
  return list
    .filter((account) => isExpiringSoon(account))
    .map((account) => `${account.id}:${account.expire_time || ''}`)
    .sort()
    .join('|')
}

const showExpiringBanner = () => {
  expiringBannerVisible.value = true
  if (expiringBannerTimer) {
    clearTimeout(expiringBannerTimer)
  }
  expiringBannerTimer = window.setTimeout(() => {
    expiringBannerVisible.value = false
    expiringBannerTimer = null
  }, EXPIRY_NOTICE_DURATION_MS)
}

watch(
  expiringBannerVisible,
  (visible) => {
    emit('expiry-banner-change', visible)
  },
  { immediate: true },
)

// 配额管理相关状态
const showQuotaModal = ref(false)
const showQuotaConfirmModal = ref(false)
const selectedQuotaDays = ref<number | null>(null)
const addingQuota = ref(false)
const userPoints = ref(props.user?.points || 0)

// 不能只保存 props 的初始对象：连续充值、兑换后跟随余额更新。
watch(
  () => [props.user, props.user?.points],
  ([updatedUser]) => {
    currentUser.value = updatedUser
    userPoints.value = updatedUser?.points ?? 0
  }
)

const currentQuotaAccountId = ref<number | null>(null)
const currentAccountNickname = ref<string>('') // 当前账号昵称
const currentAccountExpiry = ref<string | null>(null) // 当前账号到期时间
const additionalPoints = ref(0) // 额外配额点数
const baseQuotaPoints = ref(0) // 套餐基础点数
const quotaOptions = ref<
  Array<{
    id: number
    days: number
    points: number
    label: string
    description?: string
  }>
>([])

const quotaPointsToAssign = computed(() => baseQuotaPoints.value + additionalPoints.value)

// 计算预计到期时间
const predictedExpiryTime = computed(() => {
  if (!selectedQuotaDays.value || baseQuotaPoints.value + additionalPoints.value === 0) {
    return null
  }

  // 获取当前账号
  const account = accounts.value.find((acc: GameAccount) => acc.id === currentQuotaAccountId.value)
  if (!account) return null

  // 计算总配额
  const totalPoints = baseQuotaPoints.value + additionalPoints.value

  // 获取当前套餐配置
  const selectedOption = quotaOptions.value.find((opt) => opt.days === selectedQuotaDays.value)
  if (!selectedOption) return null

  // 计算每点配额对应的天数
  const daysPerPoint = selectedOption.days / selectedOption.points

  // 计算总延期天数
  const totalDays = Math.floor(totalPoints * daysPerPoint)

  // 计算新的到期时间
  const currentExpiry = account.expire_time ? new Date(account.expire_time) : new Date()
  const now = new Date()

  // 如果当前到期时间早于现在,从现在开始计算
  const startDate = currentExpiry > now ? currentExpiry : now

  const newExpiry = new Date(startDate)
  newExpiry.setDate(newExpiry.getDate() + totalDays)

  return newExpiry.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
})

// 删除确认弹窗相关状态
const showDeleteModal = ref(false)
const deleteAccountId = ref<number | null>(null)
const deleteAccountName = ref<string>('')
const deleteCountdown = ref<number>(20)
const canConfirmDelete = ref(false)

// 更新密码弹窗相关状态
const showUpdatePasswordModal = ref(false)
const updatePasswordAccountId = ref<number | null>(null)
const updatePasswordAccountName = ref<string>('')
const updateServerName = ref<string>('')

// 群聊图片
const groupChatImage = ref<string>('')
const groupChatImageLoading = ref(false)

// 定时器引用
let autoRefreshInterval: number | null = null
let deleteCountdownInterval: number | null = null

// 工具函数：延迟执行
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// 获取配额选项
const fetchQuotaOptions = async () => {
  try {
    const response = await axios.get('/api/quota-settings/active')

    if (response.data.success) {
      quotaOptions.value = response.data.data
    }
  } catch (error) {
    console.error('获取配额选项失败:', error)
  }
}

const isSuperValueQuotaOption = (option: { days: number; points: number }) =>
  Number(option.days) > Number(option.points)

// 获取群聊二维码图片
const fetchGroupChatImage = async () => {
  try {
    groupChatImageLoading.value = true
    groupChatImage.value = ''
    const response = await axios.get('/api/auth/group-chat-image')

    if (response.data.success && response.data.data?.image) {
      groupChatImage.value = response.data.data.image
    }
  } catch (error) {
    console.error('获取群聊二维码图片失败:', error)
  } finally {
    groupChatImageLoading.value = false
  }
}

// 通用的 player_record 数据获取函数（单个账号）- 已废弃，统一使用批量接口
// const fetchPlayerRecord = async (accountId: number) => {
//   // 此函数已废弃，请使用 fetchPlayerRecords([accountId]) 替代
// }

// 未取得有效运行状态时有限重试；不重复请求已经成功取得的账号。
const fetchPlayerRecords = (accountIds: number[], expectedStarted?: boolean, isCurrent = () => true) =>
  fetchPlayerRecordsWithRetry<PlayerRecord>(
    accountIds,
    async ids => {
      const response = await axios.get('/api/game-accounts/player_records?ids=' + ids.join(','), {
        handleErrorLocally: true,
      })
      return response.data
    },
    { expectedStarted, isCurrent: () => !isDisposed && isCurrent() },
  )

// 通用的账号 record 数据更新函数
const updateAccountRecord = (accountId: number, recordData: PlayerRecord | null) => {
  accounts.value = accounts.value.map((account: GameAccount) => {
    if (account.id === accountId) {
      const updatedAccount = { ...account, record: recordData || undefined }

      if (recordData?.record?.player?.nickName) {
        updatedAccount.nickname = recordData?.record?.player?.nickName
      }

      return updatedAccount
    }
    return account
  })
}

// 获取并更新单个账号的 player_record 数据（使用批量接口）
const fetchAndUpdateSingleAccountRecord = async (accountId: number, expectedStarted?: boolean) => {
  const version = (accountRecordVersions.get(accountId) || 0) + 1
  accountRecordVersions.set(accountId, version)
  const isCurrent = () => accountRecordVersions.get(accountId) === version
  const batchResult = await fetchPlayerRecords([accountId], expectedStarted, isCurrent)
  if (isDisposed || !isCurrent()) return false
  const record = batchResult.records.find(record => Number(record.id) === accountId)
  if (!record) return false
  updateAccountRecord(accountId, record)
  accountRecordVersions.set(accountId, version + 1)
  return true
}

// 启动/停止接口的明确结果先更新按钮，并让更早发出的状态查询失效。
const markAccountStarted = (accountId: number, isStarted: boolean) => {
  accountRecordVersions.set(accountId, (accountRecordVersions.get(accountId) || 0) + 1)
  accounts.value = accounts.value.map(account => account.id === accountId && account.record
    ? { ...account, record: { ...account.record, isStarted } }
    : account)
}

// 批量和单号操作共用互斥及状态版本，避免旧轮询覆盖操作结果。
const setBatchBusy = (busy: boolean) => {
  batchBusy.value = busy
  accountListRequestVersion++
  for (const account of accounts.value) {
    accountRecordVersions.set(account.id, (accountRecordVersions.get(account.id) || 0) + 1)
  }
}
const getBatchAccountStarted = async (id: number) => {
  const found = await fetchAndUpdateSingleAccountRecord(id)
  const account = accounts.value.find(row => row.id === id)
  return found && account ? getAccountStartedStatus(account) : undefined
}
const updateBatchBalance = (points: number) => {
  userPoints.value = points
  currentUser.value = { ...currentUser.value, points }
  props.onUserUpdate?.(currentUser.value)
}
const refreshAfterBatch = async () => {
  const owner = localStorage.getItem('token')
  await updateUserBalance()
  if (!isDisposed && owner === localStorage.getItem('token')) await fetchGameAccounts()
}

// 获取游戏账号数据（包含状态数据）。较早的列表响应不能覆盖新一轮加载。
const fetchGameAccounts = async () => {
  if (batchBusy.value || isDisposed) return
  const requestVersion = ++accountListRequestVersion
  const isCurrent = () => !isDisposed && requestVersion === accountListRequestVersion
  const versions = new Map(accountRecordVersions)
  isLoading.value = true
  try {
    const response = await axios.get('/api/game-accounts/list')
    if (!isCurrent()) return
    if (!response.data.success) {
      message.error('获取账号列表失败')
      return
    }

    const newAccounts: GameAccount[] = response.data.data
    const previousRecordById = new Map(accounts.value.map(current => [current.id, current.record]))
    // 先渲染角色卡并解除首屏 loading，再后台回填 Redis 运行状态，避免慢状态查询阻塞首屏。
    accounts.value = newAccounts.map(account => ({
      ...account,
      record: previousRecordById.get(account.id),
    }))
    isLoading.value = false

    if (newAccounts.length === 0) return

    isRefreshingAccounts = true
    let recordsResult: Awaited<ReturnType<typeof fetchPlayerRecords>>
    try {
      recordsResult = await fetchPlayerRecords(newAccounts.map(account => account.id), undefined, isCurrent)
    } finally {
      isRefreshingAccounts = false
    }
    if (!isCurrent()) return

    const recordsMap = new Map(recordsResult.records.map(record => [Number(record.id), record]))
    accounts.value = newAccounts.map(account => {
      const previousRecord = accounts.value.find(current => current.id === account.id)?.record
      const record = (versions.get(account.id) || 0) === (accountRecordVersions.get(account.id) || 0)
        ? recordsMap.get(account.id) || previousRecord
        : previousRecord

      if (isAccountExpired(account) && record?.status === 'online') {
        handleToggleAccount(account.id, 'active')
      }
      return {
        ...account,
        ...(record?.record?.player?.nickName ? { nickname: record.record.player.nickName } : {}),
        record,
      }
    })
    if (recordsResult.errorCount > 0) message.warning('部分账号运行状态暂未获取到，将自动同步')
  } catch (error: any) {
    if (isCurrent()) console.error('❌ 获取游戏账号失败:', error)
  } finally {
    if (isCurrent()) isLoading.value = false
  }
}

// 批量同步包括“未启动”和“未知”的账号；登录后的旧快照也需要重新确认。
const refreshAllAccountsData = async () => {
  if (isDisposed || batchBusy.value || isLoading.value || isRefreshingAccounts ||
    !autoRefreshEnabled.value || accounts.value.length === 0) return

  isRefreshingAccounts = true
  const listVersion = accountListRequestVersion
  const isCurrent = () => !isDisposed && listVersion === accountListRequestVersion
  const versions = new Map(accountRecordVersions)
  try {
    const accountIds = accounts.value
      .filter(account => !operatingAccounts.value.has(account.id))
      .map(account => account.id)
    const batchResult = await fetchPlayerRecords(accountIds, undefined, isCurrent)
    if (!isCurrent()) return

    for (const record of batchResult.records) {
      const accountId = Number(record.id)
      if (operatingAccounts.value.has(accountId) ||
        (versions.get(accountId) || 0) !== (accountRecordVersions.get(accountId) || 0)) continue
      updateAccountRecord(accountId, record)
    }
    // 暂时失败时保留已确认状态，下一次轮询继续同步，不清成“未启动”。
  } finally {
    isRefreshingAccounts = false
  }
}

const refreshVisibleAccountStates = () => {
  if (document.visibilityState === 'visible') void refreshAllAccountsData()
}

// 处理添加账号
const handleAddAccount = () => {
  if (batchBusy.value) return
  if (!canAddAccount.value) {
    message.warning(`最多只能绑定 ${MAX_GAME_ACCOUNTS} 个游戏账号`)
    return
  }
  showAddModal.value = true
}

const handleAccountAdded = async () => {
  // 记录添加前的账号数量
  const previousAccountCount = accounts.value.length

  // 刷新账号列表
  await fetchGameAccounts()
  showAddModal.value = false

  // 如果是首次添加账号（从0到1），启动引导
  if (previousAccountCount === 0 && accounts.value.length === 1) {
    // 延迟启动引导，确保页面渲染完成
    setTimeout(() => {
      startFirstAccountTour()
    }, 500)
  }
}

// 处理菜单点击事件
const handleMenuClick = (e: any, account: GameAccount) => {
  if (batchBusy.value) return
  const key = e.key
  const accountId: number = account.id
  console.log('🎯 菜单点击:', { key, accountId })
  if (key === 'extend') {
    handleExtendQuota(accountId)
  } else if (key === 'activateTrial') {
    handleActivateTrial(accountId)
  } else if (key === 'updatePassword') {
    handleUpdatePassword(accountId)
  } else if (key === 'alipayRescan') {
    handleAlipayRescan(account)
  } else if (key === 'douyinReauth') {
    handleDouyinReauth(account.id, false)
  } else if (key === 'mobileSmsReauth') {
    openMobileSmsReauthModal(account.id, false)
  } else if (key === 'delete') {
    if (getAccountStartedStatus(account)) {
      message.warning('请先停止账号后再删除！')
    } else {
      handleDeleteAccount(accountId)
    }
  }
}

// 判断账号是否可以开通试用
const canActivateTrial = (account: GameAccount): boolean => {
  // 检查创建时间是否在2025-12-07之后
  const createdAt = new Date(account.created_at)
  const cutoffDate = new Date('2025-12-07T00:00:00')

  // 检查是否有配额
  const hasExpireTime = account.expire_time !== null

  return createdAt >= cutoffDate && !hasExpireTime
}

// 处理开通试用
const handleActivateTrial = async (accountId: number) => {
  if (batchBusy.value) return
  console.log('🎁 开通试用:', accountId)

  try {
    Modal.confirm({
      title: '确认开通试用',
      content: '将为该账号开通24小时试用期，每个账号仅可试用一次，确认开通吗？',
      okText: '确认',
      cancelText: '取消',
      onOk: async () => {
        try {
          const response = await axios.post(`/api/game-accounts/${accountId}/activate-trial`)

          if (response.data.success) {
            message.success('试用开通成功！有效期24小时')
            // 刷新账号列表
            fetchGameAccounts()
          } else {
            message.error(response.data.message || '开通试用失败')
          }
        } catch (error: any) {
          console.error('开通试用失败:', error)
          const errorMsg = error.response?.data?.message || '开通试用失败，请稍后重试'
          message.error(errorMsg)
        }
      },
    })
  } catch (error) {
    console.error('开通试用失败:', error)
    message.error('操作失败，请稍后重试')
  }
}

// 处理延长配额
const handleExtendQuota = (accountId: number) => {
  if (batchBusy.value) return
  console.log('🎯 handleExtendQuota 被调用，accountId:', accountId)
  currentQuotaAccountId.value = accountId

  // 获取账号信息
  const account = accounts.value.find((acc: GameAccount) => acc.id === accountId)
  if (account) {
    currentAccountNickname.value = account.nickname || `账号_${accountId}`
    currentAccountExpiry.value = account.expire_time || null
    console.log('📝 账号信息:', {
      nickname: currentAccountNickname.value,
      expiry: currentAccountExpiry.value,
    })
  }

  // 在打开弹窗前先从缓存更新用户积分
  try {
    const savedUser = localStorage.getItem('user')
    if (savedUser) {
      const user = JSON.parse(savedUser)
      userPoints.value = user.points || 0
      console.log('📊 从缓存更新用户积分:', userPoints.value)
    }
  } catch (error) {
    console.error('获取缓存用户信息失败:', error)
  }

  // 重置额外配额
  additionalPoints.value = 0
  baseQuotaPoints.value = 0

  showQuotaModal.value = true
  // 默认选中第一个配额选项
  if (quotaOptions.value.length > 0) {
    selectedQuotaDays.value = quotaOptions.value[0].days
    baseQuotaPoints.value = quotaOptions.value[0].points
  } else {
    selectedQuotaDays.value = null
  }
}

// 第一次确认：校验延期信息并打开不可撤销提示
const confirmExtendQuota = () => {
  if (!currentQuotaAccountId.value || !selectedQuotaDays.value) {
    message.error('请选择延期时长')
    return
  }

  // 找到选中的配额选项
  const selectedOption = quotaOptions.value.find(
    (option: any) => option.days === selectedQuotaDays.value,
  )
  if (!selectedOption) {
    message.error('无效的配额选项')
    return
  }

  // 计算总配额
  const totalPoints = selectedOption.points + additionalPoints.value

  // 前端校验：检查积分是否足够
  if (userPoints.value < totalPoints) {
    message.error('积分不足，请先充值')
    return
  }

  // 前端校验：确保额外配额不为负数
  if (additionalPoints.value < 0) {
    message.error('额外配额不能为负数')
    return
  }

  if (!predictedExpiryTime.value) {
    message.error('无法计算预计到期时间，请重新选择延期时长')
    return
  }

  showQuotaConfirmModal.value = true
}

// 第二次确认：真正提交延期请求
const executeExtendQuota = async () => {
  if (!currentQuotaAccountId.value || !selectedQuotaDays.value) {
    message.error('延期信息已失效，请重新选择')
    showQuotaConfirmModal.value = false
    return
  }

  const selectedOption = quotaOptions.value.find(
    (option: any) => option.days === selectedQuotaDays.value,
  )
  if (!selectedOption) {
    message.error('无效的配额选项')
    showQuotaConfirmModal.value = false
    return
  }

  const totalPoints = selectedOption.points + additionalPoints.value
  if (userPoints.value < totalPoints || additionalPoints.value < 0) {
    message.error(userPoints.value < totalPoints ? '积分不足，请先充值' : '额外配额不能为负数')
    showQuotaConfirmModal.value = false
    return
  }

  addingQuota.value = true
  try {
    console.log('🚀 准备发送延期请求:', {
      accountId: currentQuotaAccountId.value,
      days: selectedQuotaDays.value,
      additionalPoints: additionalPoints.value,
      additionalPointsType: typeof additionalPoints.value,
      totalPoints,
      userPoints: userPoints.value,
    })

    const response = await axios.post(
      `/api/game-accounts/${currentQuotaAccountId.value}/extend-quota`,
      {
        days: selectedQuotaDays.value,
        additionalPoints: additionalPoints.value,
      },
      {},
    )

    console.log('📥 收到响应:', response.data)

    if (response.data.success) {
      const {
        extendedDays,
        totalPoints: usedPoints,
        basePoints,
        additionalPoints: extraPoints,
      } = response.data.data

      let successMsg = `成功延期${extendedDays}天`
      if (extraPoints > 0) {
        successMsg += ` (使用${usedPoints}点: 套餐${basePoints}点 + 额外${extraPoints}点)`
      }

      message.success(successMsg)

      // 使用后端返回的新余额更新用户积分
      const newBalance = response.data.data.newBalance
      userPoints.value = newBalance

      // 更新 localStorage 中的用户信息
      await updateUserBalance()

      // 更新用户状态
      const updatedUser = { ...currentUser.value, points: newBalance }
      currentUser.value = updatedUser

      if (props.onUserUpdate) {
        props.onUserUpdate(updatedUser)
      }

      // 刷新游戏账户列表（包含状态数据）
      await fetchGameAccounts()

      // 关闭弹窗
      showQuotaConfirmModal.value = false
      showQuotaModal.value = false
      currentQuotaAccountId.value = null
      selectedQuotaDays.value = null
      additionalPoints.value = 0
      baseQuotaPoints.value = 0
    } else {
      message.error(response.data.message || '延期失败')
    }
  } catch (error: any) {
    console.error('延期配额失败:', error)
    message.error(error.response?.data?.message || '延期失败')
  } finally {
    addingQuota.value = false
  }
}

const handleViewLogs = (accountId: number) => {
  selectedAccountId.value = accountId
  logModalOpen.value = true
}

const router = useRouter()
const latestChangelogId = ref(0)
const hasUnreadChangelog = ref(false)

const checkUnreadUpdateLogs = async () => {
  try {
    const res = await axios.get('/api/update-logs/latest')
    if (res.data?.success) {
      const latestId = Number(res.data?.data?.latestId || 0)
      latestChangelogId.value = latestId
      const unread = hasUnreadUpdateLog(latestId)
      hasUnreadChangelog.value = unread
      if (!quickToolsUserToggled.value) {
        quickToolsOpen.value = unread
        if (!unread) batchFloatOpen.value = false
      }
    }
  } catch {
    // 静默忽略，不影响账号列表主流程
  }
}

const openUpdateLogs = () => {
  if (latestChangelogId.value > 0) {
    markUpdateLogRead(latestChangelogId.value)
  }
  hasUnreadChangelog.value = false
  router.push('/changelog')
}

const SHOW_WECHAT_MINI_PROGRAM_BUTTON = false
const WECHAT_MINI_PROGRAM_URL =
  'weixin://dl/business/?appid=wx596f42a36bddba9e&path=pages/login/login'

// 客服模态框相关状态
const showCustomerServiceModal = ref(false)

// 监听客服模态框打开状态，打开时获取最新图片
watch(showCustomerServiceModal, (newVal) => {
  if (newVal) {
    fetchGroupChatImage()
  }
})

// 浮动按钮组展开状态
const floatButtonOpen = ref(false)
const batchActionsRef = ref<InstanceType<typeof BatchAccountActions> | null>(null)
const redeemUploadOpen = ref(false)

// 支付宝重新认证相关状态
const alipayReauthPolling = ref<number | null>(null)
// 支付宝七天续期扫码是否已停止
const alipayRescanStopped = ref(false)

// 抖音重认证相关状态
const douyinReauthVisible = ref(false)
const douyinReauthAccountId = ref<number>(0)
const douyinReauthSid = ref('')
const douyinReauthQrB64 = ref('')
const douyinReauthScanStatus = ref('')
let douyinReauthPollTimer: ReturnType<typeof setInterval> | null = null
let douyinReauthPollInFlight = false
const douyinReauthHandled = ref(false)
const douyinReauthAutoStart = ref(true)

// 微信重认证相关状态
type WxReauthPhase = 'prompt' | 'starting' | 'scanning' | 'expired' | 'error'
type WxReauthCancelResult =
  | { outcome: 'cancelled'; message: string }
  | { outcome: 'completed'; message: string }
  | { outcome: 'recovery'; message: string }
  | { outcome: 'failed'; message: string }
const wxReauthVisible = ref(false)
const wxReauthAccountId = ref(0)
const wxReauthFlowId = ref('')
const wxReauthQrImage = ref('')
const wxReauthScanStatus = ref('')
const wxReauthErrorMessage = ref('')
const wxReauthErrorJson = ref('')
const wxReauthChannel = ref<'' | 'appstore' | 'qbbrowser'>(loadSavedWxScanChannel())
const wxReauthArea = ref(loadSavedWxScanArea())
const wxReauthProxyLabel = ref('')
const wxReauthPhase = ref<WxReauthPhase>('prompt')
const wxReauthCanceling = ref(false)
let wxReauthPollTimer: ReturnType<typeof setInterval> | null = null
let wxReauthPollController: AbortController | null = null
let wxReauthStartController: AbortController | null = null
let wxReauthPollInFlight = false

// 手机验证码重认证弹窗状态
const mobileSmsReauthVisible = ref(false)
const mobileSmsReauthAccountId = ref(0)
const mobileSmsReauthAccountName = ref('')
const mobileSmsReauthServerName = ref('')
const mobileSmsReauthAutoStart = ref(false)

const openMobileSmsReauthModal = (accountId: number, autoStart = true) => {
  const account = accounts.value.find((item) => item.id === accountId)
  mobileSmsReauthAccountId.value = accountId
  mobileSmsReauthAccountName.value = account?.username || account?.nickname || String(accountId)
  mobileSmsReauthServerName.value = account?.server_name || account?.server_id || ''
  mobileSmsReauthAutoStart.value = autoStart
  mobileSmsReauthVisible.value = true
}

const handleMobileSmsReauthCancel = () => {
  mobileSmsReauthVisible.value = false
  mobileSmsReauthAccountId.value = 0
  mobileSmsReauthAccountName.value = ''
  mobileSmsReauthServerName.value = ''
  mobileSmsReauthAutoStart.value = false
}

const handleMobileSmsReauthSuccess = async (accountId: number) => {
  const shouldStart = mobileSmsReauthAutoStart.value
  handleMobileSmsReauthCancel()
  if (shouldStart) {
    await completeReauthAfterScan(
      accountId,
      '手机验证码',
      'MOBILE_SMS_REAUTH_REQUIRED',
      (id) => openMobileSmsReauthModal(id, true),
    )
  } else {
    await fetchAndUpdateSingleAccountRecord(accountId, true)
  }
}
let wxReauthPollErrors = 0
let wxReauthDeadlineAt = 0
let wxReauthHandled = false
const WX_REAUTH_WINDOW_MS = 5 * 60 * 1000
const WX_REAUTH_START_TIMEOUT_MS = 100 * 1000
const WX_REAUTH_REQUEST_TIMEOUT_MS = 50 * 1000
const WX_REAUTH_SCAN_STATUSES = ['SCAN_REQUIRED', 'PENDING', 'WAITING', 'SCANNED']
const WX_REAUTH_PROCESSING_STATUSES = ['PROCESSING', 'EXCHANGING', 'REBINDING', 'CONFIRMED']
const WX_REAUTH_POLL_ACTIVE_STATUSES = [
  ...WX_REAUTH_SCAN_STATUSES,
  ...WX_REAUTH_PROCESSING_STATUSES,
]

// Tour 漫游引导相关状态
const tourOpen = ref(false)
const tourCurrentStep = ref(0)
const isFirstAccountTour = ref(false)
const isFloatMenuExpanded = computed(
  () => floatButtonOpen.value || (tourOpen.value && !isFirstAccountTour.value),
)
const expiredTooltipDismissed = useLocalStorage('qhgy:expiredTooltipDismissed', false, {
  writeDefaults: false,
  flush: 'sync',
})
const expiredTooltipAccountId = ref<number | null>(null)
const expiredTooltipOpen = ref(false)
const expiredTooltipText = '如需试用、使用辅助，请点击三个点，开通试用/增加配额'
const expiredTooltipOuterStyle = {
  width: 'min(360px, calc(100vw - 50px))',
}
const expiredTooltipInnerStyle = {
  whiteSpace: 'normal',
}
const EXPIRED_TOOLTIP_SHOW_MS = 5000
const EXPIRED_TOOLTIP_HIDE_MS = 5000
let expiredTooltipTimer: number | null = null
let expiredTooltipPhase: 'show' | 'hide' = 'hide'
const groupChatTooltipOpen = ref(false)
const GROUP_CHAT_TOOLTIP_SHOW_MS = 5000
const GROUP_CHAT_TOOLTIP_HIDE_MS = 5000
const GROUP_CHAT_TOOLTIP_INITIAL_DELAY_MS = 400
let groupChatTooltipTimer: number | null = null
let groupChatTooltipPhase: 'show' | 'hide' = 'hide'

const getTooltipContainer = (triggerNode: HTMLElement) => {
  const docBody = triggerNode?.ownerDocument?.body
  if (docBody) {
    return docBody
  }
  if (typeof document !== 'undefined' && document.body) {
    return document.body
  }
  return triggerNode
}

const tourSteps = ref<TourProps['steps']>([
  {
    title: '用户中心',
    description: '点击头像可以查看个人信息、进入个人中心或退出登录',
    target: () => document.querySelector('.tour-1') as HTMLElement,
  },
  {
    title: '充值点数',
    description: '点击这里可以充值点数，用于延期游戏账号配额',
    target: () => document.querySelector('.tour-2') as HTMLElement,
  },
  {
    title: '添加账号',
    description: '点击这里可以添加新的游戏账号进行托管',
    target: () => document.querySelector('.tour-3') as HTMLElement,
  },
  {
    title: '客服支持',
    description: '遇到问题时可以点击这里加入群聊获取帮助',
    target: () => document.querySelector('.tour-4') as HTMLElement,
  },
])

// 首次添加账号的引导步骤
const firstAccountTourSteps = ref<TourProps['steps']>([
  {
    title: '展开功能菜单',
    description: '首先，点击这个悬浮按钮展开功能菜单',
    target: () =>
      document.querySelector('.ant-float-btn-group  > .ant-float-btn .anticon-plus') as HTMLElement,
    placement: 'top',
  },
  {
    title: '充值点数',
    description: '点击这里可以充值点数，用于购买游戏账号的使用配额',
    target: () => document.querySelector('.tour-recharge-btn') as HTMLElement,
    placement: 'bottom',
  },
  {
    title: '账号菜单',
    description: '点击账号卡片右上角的菜单按钮，可以管理账号配额',
    target: () => document.querySelector('.account-menu .menu-button') as HTMLElement,
    placement: 'bottom',
  },
  {
    title: '增加配额',
    description: '在下拉菜单中点击"增加配额"，即可为账号购买使用时长',
    target: () => {
      // 等待下拉菜单渲染后再查找元素
      return document.querySelector(
        '.ant-dropdown-menu .ant-dropdown-menu-item:first-child',
      ) as HTMLElement
    },
    placement: 'bottom',
  },
])

const getExpiredAccountForTooltip = (list: GameAccount[]): GameAccount | null => {
  if (expiredTooltipDismissed.value) return null
  return list.find((account) => isAccountExpired(account)) || null
}

const clearExpiredTooltipTimer = () => {
  if (expiredTooltipTimer) {
    clearTimeout(expiredTooltipTimer)
    expiredTooltipTimer = null
  }
}

const clearGroupChatTooltipTimer = () => {
  if (groupChatTooltipTimer) {
    clearTimeout(groupChatTooltipTimer)
    groupChatTooltipTimer = null
  }
}

const stopExpiredTooltipLoop = () => {
  clearExpiredTooltipTimer()
  expiredTooltipOpen.value = false
  expiredTooltipAccountId.value = null
  expiredTooltipPhase = 'hide'
}

const dismissExpiredTooltip = () => {
  expiredTooltipDismissed.value = true
}

watch(expiredTooltipDismissed, (dismissed) => {
  if (dismissed) stopExpiredTooltipLoop()
}, { flush: 'sync' })

const stopGroupChatTooltipLoop = () => {
  clearGroupChatTooltipTimer()
  groupChatTooltipOpen.value = false
  groupChatTooltipPhase = 'hide'
}

const scheduleExpiredTooltipLoop = (delayMs: number) => {
  clearExpiredTooltipTimer()
  expiredTooltipTimer = window.setTimeout(() => {
    runExpiredTooltipLoop()
  }, delayMs)
}

const scheduleGroupChatTooltipLoop = (delayMs: number) => {
  clearGroupChatTooltipTimer()
  groupChatTooltipTimer = window.setTimeout(() => {
    runGroupChatTooltipLoop()
  }, delayMs)
}

const runExpiredTooltipLoop = async () => {
  if (expiredTooltipPhase === 'show') {
    expiredTooltipOpen.value = false
    expiredTooltipPhase = 'hide'
    scheduleExpiredTooltipLoop(EXPIRED_TOOLTIP_HIDE_MS)
    return
  }

  if (tourOpen.value || isFirstAccountTour.value || orderModalOpen.value) {
    expiredTooltipOpen.value = false
    expiredTooltipAccountId.value = null
    expiredTooltipPhase = 'hide'
    scheduleExpiredTooltipLoop(EXPIRED_TOOLTIP_HIDE_MS)
    return
  }

  const targetAccount = getExpiredAccountForTooltip(accounts.value)
  if (!targetAccount) {
    stopExpiredTooltipLoop()
    return
  }

  expiredTooltipAccountId.value = targetAccount.id
  await nextTick()
  if (isDisposed || expiredTooltipDismissed.value) return

  const targetButton = document.querySelector(
    `.menu-button[data-account-id="${targetAccount.id}"]`,
  ) as HTMLElement | null
  if (!targetButton) {
    expiredTooltipAccountId.value = null
    expiredTooltipPhase = 'hide'
    scheduleExpiredTooltipLoop(EXPIRED_TOOLTIP_HIDE_MS)
    return
  }

  expiredTooltipOpen.value = true
  expiredTooltipPhase = 'show'
  scheduleExpiredTooltipLoop(EXPIRED_TOOLTIP_SHOW_MS)
}

const runGroupChatTooltipLoop = () => {
  if (groupChatTooltipPhase === 'show') {
    groupChatTooltipOpen.value = false
    groupChatTooltipPhase = 'hide'
    scheduleGroupChatTooltipLoop(GROUP_CHAT_TOOLTIP_HIDE_MS)
    return
  }

  if (!isFloatMenuExpanded.value) {
    stopGroupChatTooltipLoop()
    return
  }

  groupChatTooltipOpen.value = true
  groupChatTooltipPhase = 'show'
  scheduleGroupChatTooltipLoop(GROUP_CHAT_TOOLTIP_SHOW_MS)
}

// 处理 Tour 步骤变化
const handleTourChange = (current: number) => {
  console.log('🎯 Tour 步骤变化:', current)

  // 如果是首次账号引导
  if (isFirstAccountTour.value) {
    // 步骤0 -> 步骤1：等待400ms后显示步骤1
    if (current === 1) {
      // 先停留在步骤0
      tourCurrentStep.value = 0

      // 展开悬浮菜单
      floatButtonOpen.value = true

      // 等待400ms后进入步骤2
      setTimeout(() => {
        tourCurrentStep.value = 1
      }, 400)
    }
    // 步骤1 -> 步骤2：等待400ms后显示步骤2
    else if (current === 2) {
      // 先停留在步骤1
      tourCurrentStep.value = 1

      // 等待400ms后进入步骤3
      setTimeout(() => {
        tourCurrentStep.value = 2
      }, 400)
    }
    // 步骤2 -> 步骤3：等待400ms后显示步骤3，然后展开下拉菜单
    else if (current === 3) {
      // 先停留在步骤2
      tourCurrentStep.value = 2

      // 展开下拉菜单
      const menuButton = document.querySelector('.account-menu .menu-button') as HTMLElement
      if (menuButton) {
        menuButton.click()

        // 等待400ms下拉菜单渲染完成后，再进入步骤4
        setTimeout(() => {
          tourCurrentStep.value = 3
        }, 400)
      } else {
        // 如果找不到菜单按钮，等待400ms后直接进入步骤4
        setTimeout(() => {
          tourCurrentStep.value = 3
        }, 400)
      }
    }
    // 其他步骤正常更新
    else {
      tourCurrentStep.value = current
    }
  } else {
    tourCurrentStep.value = current
  }
}

// 处理浮动按钮组的展开状态变化
const handleFloatButtonOpenChange = (open: boolean) => {
  // 如果 Tour 正在进行，不允许收起浮动菜单
  if (tourOpen.value && !open) {
    return
  }
  if (open) {
    batchFloatOpen.value = false
  }
  // 正常情况下更新浮动菜单状态
  floatButtonOpen.value = open
}

const handleBatchMenuOpen = () => {
  if (tourOpen.value) {
    batchActionsRef.value?.closeMenu()
    return
  }
  floatButtonOpen.value = false
  batchFloatOpen.value = true
}

// Tour 关闭时的处理函数
const handleTourClose = () => {
  console.log('🚪 Tour 引导关闭')
  tourOpen.value = false
  isFirstAccountTour.value = false
  tourCurrentStep.value = 0

  // 关闭可能打开的下拉菜单
  const openDropdown = document.querySelector('.ant-dropdown:not(.ant-dropdown-hidden)')
  if (openDropdown) {
    // 点击页面其他地方关闭下拉菜单
    document.body.click()
  }
}

const handleConfigAccount = (accountId: number) => {
  console.log('🔧 点击修改配置按钮:', accountId)
  router.push({
    name: 'GameConfig',
    params: { accountId: accountId.toString() },
    query: {
      firstAccountId: accounts.value[0]?.id?.toString(),
    },
  })
}

const handleToggleAccount = async (accountId: number, currentStatus: string) => {
  if (batchBusy.value) return
  if (isDisposed) return
  if (operatingAccounts.value.has(accountId)) {
    message.warning('操作进行中，请稍等...')
    return
  }

  // 在第一次异步读取之前加锁，防止快速连点发出多个启动请求。
  operatingAccounts.value = new Set([...operatingAccounts.value, accountId])
  const action = currentStatus === 'active' ? 'stop' : 'start'
  const syncAlreadyRunning = async () => {
    markAccountStarted(accountId, true)
    message.info('账号已在运行中，无需重复启动')
    await fetchAndUpdateSingleAccountRecord(accountId, true)
  }

  try {
    if (action === 'start') {
      const hasState = await fetchAndUpdateSingleAccountRecord(accountId)
      if (isDisposed) return
      if (!hasState) {
        message.warning('暂未获取到账号运行状态，请稍后再启动')
        return
      }
      const account = accounts.value.find(account => account.id === accountId)
      if (!account) return
      if (getAccountStartedStatus(account)) {
        message.info('账号已在运行中，无需重复启动')
        return
      }
      const expiredResponse = await axios.get(`/api/game-accounts/${accountId}/expired`)
      if (isDisposed) return
      if (!expiredResponse.data.success || typeof expiredResponse.data.data?.isExpired !== 'boolean') {
        message.warning('暂未获取到账号配额状态，请稍后再试')
        return
      }
      if (expiredResponse.data.data.isExpired) {
        message.error('账号已过期，请先增加配额')
        return
      }
    }

    const response = await axios.post(`/api/game-accounts/${accountId}/${action}`, {}, { handleErrorLocally: true })
    if (isDisposed) return
    if (response.data.success) {
      markAccountStarted(accountId, action === 'start')
      message.success(`游戏账号${action === 'start' ? '启动' : '停止'}成功`)
      if (action === 'stop') await wait(1000)
      const synced = await fetchAndUpdateSingleAccountRecord(accountId, action === 'start')
      if (!isDisposed && !synced) message.warning('操作已完成，运行状态详情暂未同步，请稍后刷新')
    } else if (action === 'start' && isAccountAlreadyRunning(response.data)) {
      await syncAlreadyRunning()
    } else if (response.data?.code === 'DOUYIN_REAUTH_REQUIRED') {
      await handleDouyinReauth(accountId)
    } else if (response.data?.code === 'ALIPAY_REAUTH_REQUIRED') {
      await handleAlipayReauth(accountId)
    } else if (isWxReauthRequired(response.data)) {
      await openWxReauthPrompt(accountId)
    } else if (isMobileSmsReauthRequired(response.data)) {
      openMobileSmsReauthModal(accountId, true)
    } else {
      const detail = response.data.data?.msg
      message.error((response.data.message || '操作失败') + (detail ? `: ${detail}` : ''))
    }
  } catch (error: any) {
    if (isDisposed) return
    if (action === 'start' && isAccountAlreadyRunning(error.response?.data)) {
      await syncAlreadyRunning()
    } else if (error.response?.data?.code === 'DOUYIN_REAUTH_REQUIRED') {
      await handleDouyinReauth(accountId)
    } else if (error.response?.data?.code === 'ALIPAY_REAUTH_REQUIRED') {
      await handleAlipayReauth(accountId)
    } else if (isWxReauthRequired(error.response?.data)) {
      await openWxReauthPrompt(accountId)
    } else if (isMobileSmsReauthRequired(error.response?.data)) {
      openMobileSmsReauthModal(accountId, true)
    } else {
      const detail = error.response?.data?.data?.msg
      message.error((error.response?.data?.message || '操作失败，请稍后重试') + (detail ? `: ${detail}` : ''))
    }
  } finally {
    accountRecordVersions.set(accountId, (accountRecordVersions.get(accountId) || 0) + 1)
    const newSet = new Set(operatingAccounts.value)
    newSet.delete(accountId)
    operatingAccounts.value = newSet
  }
}

// 配额管理相关函数已整合到handleExtendQuota和confirmExtendQuota中

const handleDeleteAccount = (accountId: number) => {
  if (batchBusy.value) return
  console.log('🗑️ handleDeleteAccount 被调用，accountId:', accountId)
  const account = accounts.value.find((acc: GameAccount) => acc.id === accountId)
  if (!account) return

  deleteAccountId.value = accountId
  deleteAccountName.value = account.nickname || account.username
  showDeleteModal.value = true
  deleteCountdown.value = 20
  canConfirmDelete.value = false

  // 开始20秒倒计时
  deleteCountdownInterval = setInterval(() => {
    deleteCountdown.value--
    if (deleteCountdown.value <= 0) {
      if (deleteCountdownInterval) {
        clearInterval(deleteCountdownInterval)
      }
      canConfirmDelete.value = true
    }
  }, 1000)
}

const confirmDeleteAccount = async () => {
  if (!deleteAccountId.value || !canConfirmDelete.value) return

  try {
    const response = await axios.delete(`/api/game-accounts/${deleteAccountId.value}`)

    if (response.data.success) {
      message.success('游戏账号已删除')
      fetchGameAccounts() // 刷新列表
      showDeleteModal.value = false
      deleteAccountId.value = null
      deleteAccountName.value = ''
    } else {
      message.error(response.data.message || '删除失败')
    }
  } catch (error: any) {
    message.error(error.response?.data?.message || '删除失败')
  }
}

const cancelDelete = () => {
  showDeleteModal.value = false
  deleteAccountId.value = null
  deleteAccountName.value = ''
  deleteCountdown.value = 20
  canConfirmDelete.value = false
  if (deleteCountdownInterval) {
    clearInterval(deleteCountdownInterval)
    deleteCountdownInterval = null
  }
}

// 支付宝三十天扫码保持（防掉线）
const handleAlipayRescan = async (account: GameAccount) => {
  const accountId = account.id

  // 检查是否启动，如果启动则弹窗确认停止
  if (getAccountStartedStatus(account)) {
    const confirmed = await new Promise<boolean>((resolve) => {
      Modal.confirm({
        title: '提示',
        content: '扫码需停止辅助，是否停止？',
        onOk: () => resolve(true),
        onCancel: () => resolve(false),
      })
    })
    if (!confirmed) return

    // 停止辅助
    await handleToggleAccount(accountId, 'active')
  }

  try {
    // ① 获取二维码（accountId 传给后端用于会话绑定）
    const resp = await axios.post('/api/game-accounts/alipay_get_qrcode', {
      accountId,
    })
    if (!resp.data.success) {
      message.error(resp.data.message || '获取支付宝二维码失败')
      return
    }
    const { qrcodeUrl } = resp.data.data

    // ② 弹出二维码 Modal
    const modalInstance = Modal.info({
      title: '🔄 支付宝三十天续期（防掉线）',
      content: h(AlipayReauthModal, { qrcodeUrl, mode: 'rescan' }),
      width: 400,
      okText: '取消',
      okButtonProps: { danger: true },
      onOk() {
        alipayRescanStopped.value = true
        message.info('已取消扫码续期')
      },
    })

    // ③ 无状态短轮询，直接读 Redis（后台 Poller 在服务端跑）
    alipayRescanStopped.value = false
    const maxAttempts = 200
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (alipayRescanStopped.value) return

      await new Promise((resolve) => setTimeout(resolve, 1500))
      if (alipayRescanStopped.value) return

      try {
        const pollResp = await axios.get('/api/game-accounts/alipay/rescan_poll')
        const { code, message: msg } = pollResp.data

        if (code === 'COMPLETED') {
          alipayRescanStopped.value = true
          modalInstance.destroy()
          await fetchAndUpdateSingleAccountRecord(accountId)
          message.success('支付宝续期成功！三十天防掉线已更新')
          return
        }

        if (code === 'CANCELLED') {
          alipayRescanStopped.value = true
          modalInstance.destroy()
          return
        }

        if (code === 'EXPIRED') {
          alipayRescanStopped.value = true
          modalInstance.destroy()
          message.error(msg || '续期失败，请重试')
          return
        }
        // PENDING：继续等待
      } catch (err: any) {
        if (err.response?.status === 404) {
          // 会话不存在，稍等
        } else if (err.response?.status === 400) {
          alipayRescanStopped.value = true
          modalInstance.destroy()
          message.error(err.response?.data?.message || '续期失败，请重试')
          return
        } else if (err.response?.status === 408) {
          alipayRescanStopped.value = true
          modalInstance.destroy()
          message.error(err.response?.data?.message || '续期超时，请重试')
          return
        } else {
          console.error('[alipayRescan poll]', err.message)
        }
      }
    }

    // 超时
    alipayRescanStopped.value = true
    modalInstance.destroy()
    message.error('扫码超时，请重新操作')
  } catch (error: any) {
    console.error('支付宝扫码续期失败:', error)
    message.error(error.response?.data?.message || '支付宝扫码续期失败')
  }
}

// 支付宝重新认证（异地重扫）- 改为走七天续期流程（alipay_get_qrcode + rescan_poll）
const handleAlipayReauth = async (accountId: number) => {
  // 直接复用七天续期流程：获取二维码 → 轮询 rescan_poll → 成功后启动账号
  const account = accounts.value.find((a: GameAccount) => a.id === accountId)
  if (!account) {
    message.error('账号不存在')
    return
  }
  try {
    const resp = await axios.post('/api/game-accounts/alipay_get_qrcode', {
      accountId,
    })
    if (!resp.data.success) {
      message.error(resp.data.message || '获取支付宝二维码失败')
      return
    }
    const { qrcodeUrl } = resp.data.data

    const modalInstance = Modal.info({
      title: '🔐 支付宝重新认证（异地重扫）',
      content: h(AlipayReauthModal, { qrcodeUrl }),
      width: 400,
      okText: '取消',
      okButtonProps: { danger: true },
      onOk() {
        alipayRescanStopped.value = true
        message.info('已取消重新认证')
      },
    })

    alipayRescanStopped.value = false
    const maxAttempts = 200
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (alipayRescanStopped.value) return

      await new Promise((resolve) => setTimeout(resolve, 1500))
      if (alipayRescanStopped.value) return

      try {
        const pollResp = await axios.get('/api/game-accounts/alipay/rescan_poll')
        const { code, message: msg } = pollResp.data

        if (code === 'COMPLETED') {
          alipayRescanStopped.value = true
          modalInstance.destroy()
          await fetchAndUpdateSingleAccountRecord(accountId)
          message.success('🎉 支付宝重新认证成功！正在启动账号...')
          setTimeout(async () => {
            await handleToggleAccount(accountId, 'inactive')
          }, 500)
          return
        }

        if (code === 'CANCELLED') {
          alipayRescanStopped.value = true
          modalInstance.destroy()
          return
        }

        if (code === 'EXPIRED') {
          alipayRescanStopped.value = true
          modalInstance.destroy()
          message.error(msg || '认证失败，请重试')
          return
        }
      } catch (err: any) {
        if (err.response?.status === 404) {
          // 会话不存在
        } else if (err.response?.status === 400) {
          alipayRescanStopped.value = true
          modalInstance.destroy()
          message.error(err.response?.data?.message || '认证失败，请重试')
          return
        } else if (err.response?.status === 408) {
          alipayRescanStopped.value = true
          modalInstance.destroy()
          message.error(err.response?.data?.message || '认证超时，请重试')
          return
        } else {
          console.error('[alipayReauth poll]', err.message)
        }
      }
    }

    alipayRescanStopped.value = true
    modalInstance.destroy()
    message.error('扫码超时，请重新操作')
  } catch (error: any) {
    console.error('支付宝重新认证失败:', error)
    message.error(error.response?.data?.message || '支付宝重新认证失败')
  }
}

// ── 抖音重认证 ────────────────────────────────────────────────────
const isAccountAlreadyRunningError = (payload: any): boolean => {
  const text = [payload?.message, payload?.data?.msg, payload?.data?.message]
    .filter(Boolean)
    .join(' ')
  return /已在运行|already running/i.test(text)
}

const completeReauthAfterScan = async (
  accountId: number,
  providerLabel: string,
  reauthCode: string,
  reopenReauth: (targetAccountId: number) => void | Promise<void>,
) => {
  await fetchAndUpdateSingleAccountRecord(accountId)
  const account = accounts.value.find((a: GameAccount) => a.id === accountId)
  if (account && getAccountStartedStatus(account)) {
    message.success(`🎉 ${providerLabel}重认证成功！`)
    return
  }

  if (operatingAccounts.value.has(accountId)) {
    message.success(`🎉 ${providerLabel}重认证成功！`)
    return
  }

  message.success(`🎉 ${providerLabel}重认证成功！正在启动账号...`)
  operatingAccounts.value = new Set([...operatingAccounts.value, accountId])

  try {
    const response = await axios.post(`/api/game-accounts/${accountId}/start`, {})

    if (response.data.success) {
      message.success('游戏账号启动成功')
      accounts.value = accounts.value.map((item: GameAccount) => {
        if (item.id === accountId) {
          const updatedRecord = item.record ? { ...item.record, isStarted: true } : undefined
          return { ...item, record: updatedRecord }
        }
        return item
      })
      await fetchAndUpdateSingleAccountRecord(accountId)
      return
    }

    if (isAccountAlreadyRunningError(response.data)) {
      await fetchAndUpdateSingleAccountRecord(accountId)
      return
    }

    if (response.data.code === reauthCode) {
      await reopenReauth(accountId)
      return
    }

    let errorMsg = response.data.message || '操作失败'
    if (response.data.data?.msg) {
      errorMsg += `: ${response.data.data.msg}`
    }
    message.error(
      reauthCode === 'WX_REAUTH_REQUIRED'
        ? getSafeWxReauthError({ message: errorMsg }, '微信认证后启动失败，请重试')
        : errorMsg,
    )
  } catch (error: any) {
    if (isAccountAlreadyRunningError(error.response?.data)) {
      await fetchAndUpdateSingleAccountRecord(accountId)
      return
    }

    if (error.response?.data?.code === reauthCode) {
      await reopenReauth(accountId)
      return
    }

    let errorMsg = error.response?.data?.message || '操作失败'
    if (error.response?.data?.data?.msg) {
      errorMsg += `: ${error.response.data.data.msg}`
    }
    message.error(
      reauthCode === 'WX_REAUTH_REQUIRED'
        ? getSafeWxReauthError({ message: errorMsg }, '微信认证后启动失败，请重试')
        : errorMsg,
    )
  } finally {
    const newSet = new Set(operatingAccounts.value)
    newSet.delete(accountId)
    operatingAccounts.value = newSet
  }
}

const handleDouyinReauth = async (accountId: number, autoStart = true) => {
  try {
    douyinReauthHandled.value = false
    douyinReauthAutoStart.value = autoStart
    const resp = await axios.post('/api/douyin/scan/reauth/start', {
      accountId,
    })
    if (!resp.data.ok) {
      message.error(resp.data.err || '生成抖音二维码失败')
      return
    }
    douyinReauthAccountId.value = accountId
    douyinReauthSid.value = resp.data.sid || ''
    douyinReauthQrB64.value = resp.data.qr_png_b64 || ''
    douyinReauthScanStatus.value = 'waiting'
    douyinReauthVisible.value = true
    startDouyinReauthPolling(accountId, resp.data.sid)
  } catch (err: any) {
    message.error(err.response?.data?.err || '抖音重认证失败')
  }
}

const completeDouyinReauthAfterScan = (accountId: number) =>
  completeReauthAfterScan(accountId, '抖音', 'DOUYIN_REAUTH_REQUIRED', handleDouyinReauth)

const stopDouyinReauthPolling = () => {
  if (douyinReauthPollTimer) {
    clearInterval(douyinReauthPollTimer)
    douyinReauthPollTimer = null
  }
}

const handleDouyinReauthCancel = () => {
  douyinReauthVisible.value = false
  douyinReauthSid.value = ''
  douyinReauthAccountId.value = 0
  douyinReauthScanStatus.value = ''
  douyinReauthQrB64.value = ''
  douyinReauthHandled.value = false
  stopDouyinReauthPolling()
  message.info('已取消抖音重认证')
}

const handleDouyinReauthSubmitSms = async (
  sid: string,
  code: string,
): Promise<{ ok: boolean; msg?: string }> => {
  const accountId = douyinReauthAccountId.value
  const isCurrentSession = () => douyinReauthVisible.value && !douyinReauthHandled.value &&
    !!sid && douyinReauthSid.value === sid && douyinReauthAccountId.value === accountId && accountId > 0
  if (!isCurrentSession()) return { ok: false }
  try {
    const res = await axios.post('/api/douyin/scan/verify', { sid, code, accountId }, {
      handleErrorLocally: true,
    })
    if (!isCurrentSession()) return { ok: false }
    if (res.data.ok) {
      message.success('验证码已提交，等待确认...')
      return { ok: true }
    }
    const msg = res.data.err || res.data.msg || '验证码提交失败'
    message.error(msg)
    return { ok: false, msg }
  } catch (err: any) {
    // 关闭/更换二维码后的旧响应不再提示；401 继续由统一拦截器处理。
    if (!isCurrentSession() || err.response?.status === 401) return { ok: false }
    const msg = err.response?.data?.err || err.response?.data?.msg || '提交验证码失败'
    message.error(msg)
    return { ok: false, msg }
  }
}

const startDouyinReauthPolling = (accountId: number, sid: string) => {
  stopDouyinReauthPolling()
  douyinReauthPollInFlight = false
  douyinReauthPollTimer = setInterval(async () => {
    if (!douyinReauthVisible.value || douyinReauthHandled.value) {
      stopDouyinReauthPolling()
      return
    }
    if (douyinReauthPollInFlight) return

    douyinReauthPollInFlight = true
    try {
      const resp = await axios.get('/api/douyin/scan/reauth/poll', {
        params: { sid, accountId },
        timeout: 10000,
      })
      const d = resp.data

      if (douyinReauthHandled.value) return

      // 补充二维码（start 时可能为空）
      if (d.qr_png_b64 && !douyinReauthQrB64.value) {
        douyinReauthQrB64.value = d.qr_png_b64
      }

      // 更新扫码状态（控制短信输入框显示）
      if (d.scan_status) {
        douyinReauthScanStatus.value = d.scan_status
      }

      // 成功完成
      if (d.ok && d.scan_status === 'reauth_done') {
        const shouldAutoStart = douyinReauthAutoStart.value
        douyinReauthHandled.value = true
        stopDouyinReauthPolling()
        douyinReauthVisible.value = false
        if (shouldAutoStart) {
          await completeDouyinReauthAfterScan(accountId)
        } else {
          message.success(d.message || '抖音小程序重新扫码成功，token 已更新')
          await fetchGameAccounts()
        }
        return
      }

      // 过期、身份不匹配或出错
      if (d.scan_status === 'expired' || d.scan_status === 'error' || d.scan_status === 'uid_mismatch') {
        stopDouyinReauthPolling()
        douyinReauthVisible.value = false
        message.error(d.err || d.scan_err || '扫码失败，请重试', 5)
      }
    } catch (pollErr: any) {
      console.error('[douyinReauth] 轮询失败:', pollErr.message)
      const status = pollErr?.response?.status
      if (status && [400, 403, 404, 410].includes(status)) {
        stopDouyinReauthPolling()
        douyinReauthVisible.value = false
        message.error(pollErr.response?.data?.err || '扫码会话已失效或校验失败，请重试', 5)
      }
    } finally {
      douyinReauthPollInFlight = false
    }
  }, 2000)
}

// ── 微信重认证 ────────────────────────────────────────────────────
const getWxReauthData = (body: any): Record<string, any> =>
  body?.data && typeof body.data === 'object' ? body.data : {}

const getWxReauthStatus = (body: any): string => {
  const data = getWxReauthData(body)
  return String(data.status ?? body?.status ?? '')
    .trim()
    .toUpperCase()
}

const getWxReauthError = (body: any, fallback: string): string => {
  return getSafeWxReauthError(body, fallback)
}

const getWxReauthQrImage = (data: Record<string, any>): string =>
  String(data.image_base64 ?? data.qrcode_image ?? data.qr_image ?? data.qrcode ?? '').trim()

const cancelWxReauthRemote = async (
  flowId: string,
  accountId: number,
): Promise<WxReauthCancelResult> => {
  if (!accountId) {
    return { outcome: 'failed', message: '缺少微信重认证账号信息' }
  }
  try {
    const response = await axios.post(
      '/api/game-accounts/wx/reauth/cancel',
      { flow_id: flowId, accountId },
      { timeout: 15000 },
    )
    const body = response.data || {}
    const status = getWxReauthStatus(body)
    const resultMessage = getWxReauthError(body, '微信重认证取消结果无效')
    if (status === 'REAUTH_DONE') {
      return { outcome: 'completed', message: resultMessage }
    }
    if (body.success !== false && status === 'CANCELLED') {
      return { outcome: 'cancelled', message: resultMessage }
    }
    return { outcome: 'failed', message: resultMessage }
  } catch (error: any) {
    const body = error.response?.data || {}
    const errorCode = String(body.code ?? '')
      .trim()
      .toUpperCase()
    const errorMessage = getWxReauthError(body, error?.message || '取消微信重认证失败')
    if (errorCode === 'WX_REAUTH_RECOVERY_REQUIRED') {
      return { outcome: 'recovery', message: errorMessage }
    }
    if (error?.code !== 'ERR_CANCELED') {
      console.warn('[wxReauth] 取消远端扫码会话失败:', errorMessage)
    }
    return { outcome: 'failed', message: errorMessage }
  }
}

const resumeWxReauthRecovery = (accountId: number, flowId: string, recoveryMessage: string) => {
  wxReauthHandled = false
  wxReauthVisible.value = true
  wxReauthScanStatus.value = 'REBINDING'
  if (flowId) {
    wxReauthPhase.value = 'starting'
    wxReauthErrorMessage.value = ''
    startWxReauthPolling(accountId, flowId)
    message.warning(`${recoveryMessage}，已继续查询认证结果`, 5)
    return
  }

  wxReauthPhase.value = 'error'
  wxReauthErrorMessage.value = `${recoveryMessage}。当前会话号尚未返回，请稍后点击“重新获取”继续恢复。`
  message.warning(recoveryMessage, 5)
}

const stopWxReauthPolling = () => {
  if (wxReauthPollTimer) {
    clearInterval(wxReauthPollTimer)
    wxReauthPollTimer = null
  }
  if (wxReauthPollController) {
    wxReauthPollController.abort()
    wxReauthPollController = null
  }
  wxReauthPollInFlight = false
  wxReauthDeadlineAt = 0
}

const resetWxReauthView = () => {
  wxReauthAccountId.value = 0
  wxReauthFlowId.value = ''
  wxReauthQrImage.value = ''
  wxReauthScanStatus.value = ''
  wxReauthErrorMessage.value = ''
  wxReauthErrorJson.value = ''
  wxReauthProxyLabel.value = ''
  wxReauthPhase.value = 'prompt'
  wxReauthPollErrors = 0
}

const openWxReauthPrompt = async (accountId: number) => {
  const previousFlowId = wxReauthFlowId.value
  const previousAccountId = wxReauthAccountId.value
  wxReauthStartController?.abort()
  wxReauthStartController = null
  stopWxReauthPolling()
  if (previousFlowId && previousAccountId) {
    const cancelResult = await cancelWxReauthRemote(previousFlowId, previousAccountId)
    if (cancelResult.outcome === 'completed') {
      await completeWxReauth(previousAccountId)
      return
    }
    if (cancelResult.outcome === 'recovery') {
      resumeWxReauthRecovery(previousAccountId, previousFlowId, cancelResult.message)
      return
    }
    if (cancelResult.outcome === 'failed') {
      wxReauthVisible.value = true
      failWxReauth('error', cancelResult.message)
      message.error(cancelResult.message, 5)
      return
    }
  }
  resetWxReauthView()
  wxReauthAccountId.value = accountId
  wxReauthHandled = false
  wxReauthVisible.value = true
}

const failWxReauth = (phase: 'expired' | 'error', errorMessage: string, errorJson = '') => {
  stopWxReauthPolling()
  wxReauthPhase.value = phase
  wxReauthScanStatus.value = phase.toUpperCase()
  wxReauthErrorMessage.value = errorMessage
  wxReauthErrorJson.value = errorJson
}

const completeWxReauth = async (accountId: number) => {
  wxReauthHandled = true
  stopWxReauthPolling()
  wxReauthStartController?.abort()
  wxReauthStartController = null
  wxReauthVisible.value = false
  resetWxReauthView()
  await completeReauthAfterScan(accountId, '微信', 'WX_REAUTH_REQUIRED', openWxReauthPrompt)
}

const pollWxReauth = async (accountId: number, flowId: string) => {
  if (
    !wxReauthVisible.value ||
    wxReauthHandled ||
    wxReauthPollInFlight ||
    wxReauthFlowId.value !== flowId ||
    wxReauthAccountId.value !== accountId
  ) {
    return
  }

  const remainingMs = wxReauthDeadlineAt - Date.now()
  if (remainingMs <= 0) {
    failWxReauth('expired', '微信二维码已超时，请重新获取')
    return
  }

  const controller = new AbortController()
  wxReauthPollController = controller
  wxReauthPollInFlight = true
  try {
    const response = await axios.get('/api/game-accounts/wx/reauth/poll', {
      params: { flow_id: flowId, accountId },
      timeout: Math.max(1, Math.min(WX_REAUTH_REQUEST_TIMEOUT_MS, remainingMs)),
      signal: controller.signal,
    })
    if (
      wxReauthHandled ||
      !wxReauthVisible.value ||
      wxReauthFlowId.value !== flowId ||
      wxReauthAccountId.value !== accountId
    ) {
      return
    }

    const body = response.data || {}
    const data = getWxReauthData(body)
    const status = getWxReauthStatus(body)
    const nextQrImage = getWxReauthQrImage(data)
    const hasValidQrImage = nextQrImage.startsWith('data:image/')
    if (hasValidQrImage) {
      wxReauthQrImage.value = nextQrImage
    }
    wxReauthPollErrors = 0

    if (status === 'REAUTH_DONE') {
      await completeWxReauth(accountId)
      return
    }

    if (['EXPIRED', 'CANCELLED', 'NOT_FOUND'].includes(status)) {
      failWxReauth(
        'expired',
        getWxReauthError(body, '微信二维码已过期，请重新获取'),
        formatWxFailureJson(body, response.status),
      )
      return
    }

    if (['ERROR', 'FAILED'].includes(status)) {
      failWxReauth(
        'error',
        getWxReauthError(body, '微信扫码失败，请重新获取'),
        formatWxFailureJson(body, response.status),
      )
      return
    }

    if (body.success === false && !WX_REAUTH_POLL_ACTIVE_STATUSES.includes(status)) {
      failWxReauth(
        'error',
        getWxReauthError(body, '微信扫码失败，请重新获取'),
        formatWxFailureJson(body, response.status),
      )
      return
    }

    if (WX_REAUTH_PROCESSING_STATUSES.includes(status)) {
      wxReauthPhase.value = 'starting'
    } else if (hasValidQrImage || WX_REAUTH_SCAN_STATUSES.includes(status)) {
      wxReauthPhase.value = 'scanning'
    }

    wxReauthScanStatus.value = status || 'SCAN_REQUIRED'
    if (Date.now() >= wxReauthDeadlineAt) {
      failWxReauth('expired', '微信二维码已超时，请重新获取')
    }
  } catch (error: any) {
    if (error?.code === 'ERR_CANCELED' || controller.signal.aborted) return
    if (
      wxReauthHandled ||
      !wxReauthVisible.value ||
      wxReauthFlowId.value !== flowId ||
      wxReauthAccountId.value !== accountId
    ) {
      return
    }
    if (Date.now() >= wxReauthDeadlineAt) {
      failWxReauth('expired', '微信二维码已超时，请重新获取')
      return
    }
    wxReauthPollErrors += 1
    if (wxReauthPollErrors >= 3) {
      failWxReauth(
        'error',
        getWxReauthError(error.response?.data, error.message || '微信扫码状态查询失败，请重新获取'),
        formatWxFailureJson(error.response?.data, error.response?.status, error.message),
      )
    }
  } finally {
    if (wxReauthPollController === controller) {
      wxReauthPollController = null
      wxReauthPollInFlight = false
    }
  }
}

const startWxReauthPolling = (accountId: number, flowId: string) => {
  stopWxReauthPolling()
  wxReauthPollErrors = 0
  wxReauthDeadlineAt = Date.now() + WX_REAUTH_WINDOW_MS
  void pollWxReauth(accountId, flowId)
  wxReauthPollTimer = setInterval(() => void pollWxReauth(accountId, flowId), 2000)
}

const handleWxReauthChannelChange = (channel: '' | 'appstore' | 'qbbrowser') => {
  wxReauthChannel.value = channel
  saveWxScanChannel(channel)
  if (wxReauthVisible.value && wxReauthPhase.value === 'scanning') {
    void handleWxReauthStart()
  }
}

const handleWxReauthAreaChange = (area: string) => {
  wxReauthArea.value = area
  saveWxScanArea(area)
  if (wxReauthVisible.value && wxReauthPhase.value === 'scanning') {
    void handleWxReauthStart()
  }
}

const handleWxReauthStart = async () => {
  const accountId = wxReauthAccountId.value
  if (!accountId || wxReauthPhase.value === 'starting') return

  const previousFlowId = wxReauthFlowId.value
  wxReauthPhase.value = 'starting'
  stopWxReauthPolling()
  if (previousFlowId) {
    const cancelResult = await cancelWxReauthRemote(previousFlowId, accountId)
    if (cancelResult.outcome === 'completed') {
      await completeWxReauth(accountId)
      return
    }
    if (cancelResult.outcome === 'recovery') {
      resumeWxReauthRecovery(accountId, previousFlowId, cancelResult.message)
      return
    }
    if (cancelResult.outcome === 'failed') {
      failWxReauth('error', cancelResult.message)
      return
    }
  }
  if (!wxReauthVisible.value || wxReauthAccountId.value !== accountId) return

  wxReauthStartController?.abort()
  const controller = new AbortController()
  wxReauthStartController = controller
  wxReauthHandled = false
  wxReauthScanStatus.value = ''
  wxReauthErrorMessage.value = ''
  wxReauthErrorJson.value = ''
  wxReauthProxyLabel.value = ''
  wxReauthFlowId.value = ''
  wxReauthQrImage.value = ''

  try {
    const startPayload: { accountId: number; area?: string; channel?: 'appstore' | 'qbbrowser' } = {
      accountId,
    }
    if (wxReauthArea.value) startPayload.area = wxReauthArea.value
    if (wxReauthChannel.value) startPayload.channel = wxReauthChannel.value
    const response = await axios.post(
      '/api/game-accounts/wx/reauth/start',
      startPayload,
      { timeout: WX_REAUTH_START_TIMEOUT_MS, signal: controller.signal },
    )
    if (
      controller.signal.aborted ||
      wxReauthStartController !== controller ||
      !wxReauthVisible.value ||
      wxReauthAccountId.value !== accountId
    ) {
      return
    }

    const body = response.data || {}
    const data = getWxReauthData(body)
    const status = getWxReauthStatus(body)
    const flowId = String(data.flow_id ?? data.flowId ?? body.flow_id ?? body.flowId ?? '').trim()
    if (status === 'REAUTH_DONE') {
      await completeWxReauth(accountId)
      return
    }

    if (status === 'PROCESSING') {
      if (!flowId) {
        throw new Error('微信重认证处理中，但缺少可恢复的 flow_id')
      }
      wxReauthFlowId.value = flowId
      wxReauthScanStatus.value = status
      wxReauthPhase.value = 'starting'
      wxReauthStartController = null
      startWxReauthPolling(accountId, flowId)
      return
    }

    if (status !== 'SCAN_REQUIRED') {
      failWxReauth(
        'error',
        getWxReauthError(body, '微信重认证返回状态无效'),
        formatWxFailureJson(body, response.status),
      )
      return
    }

    const qrImage = getWxReauthQrImage(data)
    if (!flowId || !qrImage.startsWith('data:image/')) {
      failWxReauth(
        'error',
        '微信重认证二维码响应不完整',
        formatWxFailureJson(body, response.status),
      )
      return
    }

    wxReauthFlowId.value = flowId
    wxReauthQrImage.value = qrImage
    wxReauthProxyLabel.value = formatWxProxyLabel(data.proxy)
    wxReauthScanStatus.value = status
    wxReauthPhase.value = 'scanning'
    wxReauthStartController = null
    startWxReauthPolling(accountId, flowId)
  } catch (error: any) {
    if (error?.code === 'ERR_CANCELED' || controller.signal.aborted) return
    if (!wxReauthVisible.value || wxReauthAccountId.value !== accountId) return
    failWxReauth(
      'error',
      getWxReauthError(error.response?.data, error.message || '微信重认证启动失败'),
      formatWxFailureJson(error.response?.data, error.response?.status, error.message),
    )
  } finally {
    if (wxReauthStartController === controller) {
      wxReauthStartController = null
    }
  }
}

const handleWxReauthCancel = async () => {
  if (wxReauthCanceling.value) return
  const flowId = wxReauthFlowId.value
  const accountId = wxReauthAccountId.value
  if (!accountId) {
    message.error('缺少微信重认证账号信息，无法取消')
    return
  }

  wxReauthCanceling.value = true
  wxReauthStartController?.abort()
  wxReauthStartController = null
  try {
    const cancelResult = await cancelWxReauthRemote(flowId, accountId)
    if (cancelResult.outcome === 'completed') {
      await completeWxReauth(accountId)
      return
    }
    if (cancelResult.outcome === 'recovery') {
      resumeWxReauthRecovery(accountId, flowId, cancelResult.message)
      return
    }
    if (cancelResult.outcome === 'failed') {
      wxReauthVisible.value = true
      if (!flowId) {
        wxReauthPhase.value = 'error'
        wxReauthErrorMessage.value = cancelResult.message
      }
      message.error(cancelResult.message, 5)
      return
    }

    wxReauthHandled = true
    stopWxReauthPolling()
    wxReauthVisible.value = false
    resetWxReauthView()
    message.info(cancelResult.message || '已取消微信重认证')
  } finally {
    wxReauthCanceling.value = false
  }
}

// 更新密码相关函数
const handleUpdatePassword = (accountId: number) => {
  console.log('🔐 handleUpdatePassword 被调用，accountId:', accountId)
  const account = accounts.value.find((acc: GameAccount) => acc.id === accountId)
  if (!account) return

  updatePasswordAccountId.value = accountId
  updatePasswordAccountName.value = account.nickname
  updateServerName.value = account.server_name
  showUpdatePasswordModal.value = true
}

const closeUpdatePasswordModal = () => {
  showUpdatePasswordModal.value = false
  updatePasswordAccountId.value = null
  updatePasswordAccountName.value = ''
  updateServerName.value = ''
}

const handleUpdatePasswordSuccess = () => {
  console.log('✅ 密码更新成功')
  // 可以在这里添加其他成功后的逻辑，比如刷新账号列表等
}

const handleOpenRecharge = () => {
  showQuotaModal.value = false
  rechargeModalOpen.value = true
}

const getStatusColor = (status: string, isOnline: boolean) => {
  if (status === 'error') return '#ff6b6b'
  // 主要基于 isOnline 状态判断颜色
  return isOnline ? '#4ade80' : '#94a3b8'
}

const onShowTour = () => {
  // 启动 Tour，浮动菜单会通过 :open="floatButtonOpen || tourOpen" 自动展开
  setTimeout(() => {
    const tourElements = ['.tour-1', '.tour-2', '.tour-3', '.tour-4']
    const missingElements = tourElements.filter((selector) => !document.querySelector(selector))

    if (missingElements.length > 0) {
      console.warn('部分引导元素未找到:', missingElements)
      // 过滤掉缺失的步骤
      const availableSteps =
        tourSteps.value?.filter((step) => {
          if (typeof step.target === 'function') {
            const element = step.target()
            return element && element.offsetParent !== null // 检查元素是否存在且可见
          }
          return false
        }) || []

      if (availableSteps.length === 0) {
        message.warning('暂无可用的引导步骤')
        return
      }
    }

    // 启动 Tour，浮动菜单将自动保持展开状态
    tourOpen.value = true
  }, 100)
}

const onOpenWechatMiniProgram = () => {
  floatButtonOpen.value = false
  window.location.href = WECHAT_MINI_PROGRAM_URL
}

const onShowLink = () => {
  floatButtonOpen.value = false

  Modal.info({
    title: '📖 辅助教程',
    content: h('div', { style: 'padding: 16px 0;' }, [
      h(
        'p',
        { style: 'margin-bottom: 12px; font-size: 14px; color: #666;' },
        '点击下方链接查看详细的辅助教程：',
      ),
      h(
        'a',
        {
          href: 'https://www.kdocs.cn/l/cglzU54HkUHa',
          target: '_blank',
          rel: 'noopener noreferrer',
          style:
            'font-size: 15px; color: #1890ff; text-decoration: underline; word-break: break-all;',
        },
        'https://www.kdocs.cn/l/cglzU54HkUHa',
      ),
    ]),
    okText: '关闭',
    width: 500,
    centered: true,
  })
}

// 启动首次添加账号的引导
const startFirstAccountTour = () => {
  console.log('🎯 启动首次添加账号引导')

  // 标记为首次账号引导
  isFirstAccountTour.value = true

  // 使用首次添加账号的引导步骤
  const originalSteps = tourSteps.value
  tourSteps.value = firstAccountTourSteps.value

  // 重置步骤索引
  tourCurrentStep.value = 0

  // 先收起悬浮按钮组
  floatButtonOpen.value = false

  // 延迟启动引导，确保悬浮菜单收起动画完成
  setTimeout(() => {
    // 启动引导时，悬浮菜单保持收起状态，这样才能看到展开按钮
    tourOpen.value = true
  }, 300)

  // 监听引导关闭，恢复原始步骤
  const unwatchTour = watch(tourOpen, (isOpen) => {
    if (!isOpen) {
      tourSteps.value = originalSteps
      isFirstAccountTour.value = false
      unwatchTour()
    }
  })
}

// 生命周期函数
onMounted(async () => {
  document.addEventListener('visibilitychange', refreshVisibleAccountStates)
  window.addEventListener('pageshow', refreshVisibleAccountStates)
  window.addEventListener('activityAccountsUpdated', refreshVisibleAccountStates)
  refreshTeamOrderDay()
  alipayTokenNow.value = Date.now()
  alipayTokenTimer = window.setInterval(() => {
    alipayTokenNow.value = Date.now()
  }, 60_000)
  document.addEventListener('visibilitychange', refreshTeamOrderDay)
  window.addEventListener('pageshow', refreshTeamOrderDay)
  // 检测上一页是否为登录页，如果是则打开悬浮按钮组
  const previousRoute = sessionStorage.getItem('previousRoute')

  if (previousRoute === 'Login') {
    floatButtonOpen.value = true
    // 清除标记，避免下次进入时重复触发
    sessionStorage.removeItem('previousRoute')
  }

  await fetchGameAccounts()
  await fetchQuotaOptions()
  void checkUnreadUpdateLogs()

  // 如果是从登录页进入且没有任何账号，自动显示 Tour 引导
  if (previousRoute === 'Login' && accounts.value.length === 0) {
    setTimeout(() => {
      onShowTour()
    }, 50) // 延迟500ms确保页面渲染完成
  }
})

onUnmounted(() => {
  isDisposed = true
  document.removeEventListener('visibilitychange', refreshVisibleAccountStates)
  window.removeEventListener('pageshow', refreshVisibleAccountStates)
  window.removeEventListener('activityAccountsUpdated', refreshVisibleAccountStates)
  if (teamOrderDayTimer !== null) window.clearTimeout(teamOrderDayTimer)
  teamOrderDayTimer = null
  if (alipayTokenTimer !== null) window.clearInterval(alipayTokenTimer)
  alipayTokenTimer = null
  document.removeEventListener('visibilitychange', refreshTeamOrderDay)
  window.removeEventListener('pageshow', refreshTeamOrderDay)
  // 清除所有定时器
  if (autoRefreshInterval) {
    clearInterval(autoRefreshInterval)
  }
  if (deleteCountdownInterval) {
    clearInterval(deleteCountdownInterval)
  }
  if (alipayReauthPolling.value) {
    clearInterval(alipayReauthPolling.value)
  }
  const wxFlowId = wxReauthFlowId.value
  const wxAccountId = wxReauthAccountId.value
  const wxShouldCancel = wxReauthVisible.value && wxAccountId > 0
  wxReauthHandled = true
  wxReauthStartController?.abort()
  wxReauthStartController = null
  stopWxReauthPolling()
  if (wxShouldCancel) {
    void cancelWxReauthRemote(wxFlowId, wxAccountId)
  }
  if (expiringBannerTimer) {
    clearTimeout(expiringBannerTimer)
    expiringBannerTimer = null
  }
  stopExpiredTooltipLoop()
  stopGroupChatTooltipLoop()
  emit('expiry-banner-change', false)
})

watch(
  isFloatMenuExpanded,
  (isOpen) => {
    if (!isOpen) {
      stopGroupChatTooltipLoop()
      return
    }

    if (!groupChatTooltipTimer) {
      scheduleGroupChatTooltipLoop(GROUP_CHAT_TOOLTIP_INITIAL_DELAY_MS)
    }
  },
  { immediate: true },
)

// 自动刷新定时器
watch(
  [autoRefreshEnabled, () => accounts.value.length],
  ([enabled, accountsCount]) => {
    // 清除现有定时器
    if (autoRefreshInterval) {
      clearInterval(autoRefreshInterval)
      autoRefreshInterval = null
    }

    if (!enabled || accountsCount === 0) {
      return
    }

    // 首次列表加载已查询状态；之后每10秒同步，后台标签页不发起轮询。
    autoRefreshInterval = window.setInterval(refreshVisibleAccountStates, 10000)
  },
  { immediate: true },
)

watch(
  accounts,
  (list) => {
    if (expiredTooltipAccountId.value) {
      const currentAccount = list.find((account) => account.id === expiredTooltipAccountId.value)
      if (!currentAccount || !isAccountExpired(currentAccount)) {
        expiredTooltipAccountId.value = null
        expiredTooltipOpen.value = false
        expiredTooltipPhase = 'hide'
      }
    }

    const targetAccount = getExpiredAccountForTooltip(list)
    if (!targetAccount) {
      stopExpiredTooltipLoop()
      return
    }

    if (!expiredTooltipTimer) {
      scheduleExpiredTooltipLoop(0)
    }
  },
  { immediate: true, deep: true },
)

watch(
  accounts,
  (list) => {
    const key = getExpiringBannerKey(list)
    if (!key) {
      expiringBannerVisible.value = false
      expiringBannerKey = null
      if (expiringBannerTimer) {
        clearTimeout(expiringBannerTimer)
        expiringBannerTimer = null
      }
      return
    }

    if (key !== expiringBannerKey) {
      expiringBannerKey = key
      showExpiringBanner()
    }
  },
  { immediate: true, deep: true },
)

// 组件卸载时清理定时器
onBeforeUnmount(() => {
  if (autoRefreshInterval) {
    clearInterval(autoRefreshInterval)
    autoRefreshInterval = null
  }
})

// 调试信息
console.log('🔍 渲染状态:', {
  accountsCount: accounts.value.length,
})

// Local card order is independent from account data, config, and server-side operations.
const { orderedAccounts, serverDefaultAccountOrder, orderModalOpen, openOrderModal, handleSaveAccountOrder } =
  useAccountCardOrder(accounts, () => props.user, () => batchBusy.value || isLoading.value || operatingAccounts.value.size > 0)
const accountOrderItems = computed<AccountCardOrderItem[]>(() => orderedAccounts.value.map(account => ({
  id: account.id,
  nickname: formatAccountCardTitle(account) || `角色 ${account.id}`,
  serverLabel: String(account.server_name || account.server_id || '区服待同步'),
  accountMask: formatGameAccountName(account),
  platform: Number(account.platform),
  statusLabel: getAccountStatusLabel(account),
  statusColor: getStatusColor(account.status, getAccountStartedStatus(account)),
  expired: isAccountExpired(account),
})))
const saveCardPosition = (payload: { order: number[]; resetToDefault: boolean }) => {
  const saved = handleSaveAccountOrder(payload)
  if (saved) message.success(payload.resetToDefault ? '已恢复默认角色卡片顺序' : '角色卡片位置已保存到当前浏览器')
  else message.warning('浏览器本地存储不可用，当前顺序仅本次会话生效')
}
const openCardPosition = () => {
  if (orderedAccounts.value.length < 2) {
    message.info('至少需要两个角色才能调整卡片位置')
    return
  }
  openOrderModal()
}

</script>

<style scoped lang="scss">
@import './ScriptConfig.css';
.dismiss-expired-tooltip {
  display: block;
  margin-left: auto;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: #69c0ff;
  cursor: pointer;
}
.account-state-pending {
  margin-left: 6px;
  font-size: 12px;
  font-weight: normal;
  color: #ad6800;
}
.menu-button {
  font-size: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
}
/* 两侧主按钮共用主题色正方形规格，展开内容不改变主按钮尺寸。 */
.account-fab { width: 48px; bottom: calc(48px + env(safe-area-inset-bottom)); }
.account-fab :deep(> .ant-float-btn) { width: 48px; height: 48px; min-height: 48px; border-radius: 8px; }
.account-fab :deep(> .ant-float-btn .ant-float-btn-body) { height: 100%; border-radius: 8px; }
.account-fab :deep(> .ant-float-btn .ant-float-btn-content) { padding: 4px; gap: 2px; }
.account-fab :deep(> .ant-float-btn .ant-float-btn-icon) { margin: 0; height: 18px; font-size: 18px; line-height: 18px; }
.account-fab :deep(> .ant-float-btn .ant-float-btn-description) { margin: 0; font-size: 12px; line-height: 16px; white-space: nowrap; }
</style>

<style>
/* 非 scoped 样式确保"开通试用"菜单项金色样式生效 */
li.ant-dropdown-menu-item.trial-item,
.ant-dropdown-menu-item.trial-item {
  color: #d4af37 !important;
  font-weight: 700 !important;
}

li.ant-dropdown-menu-item.trial-item span,
.ant-dropdown-menu-item.trial-item span {
  color: #d4af37 !important;
  font-weight: 700 !important;
}

li.ant-dropdown-menu-item.trial-item:hover,
.ant-dropdown-menu-item.trial-item:hover {
  background: rgba(212, 175, 55, 0.1) !important;
}

li.ant-dropdown-menu-item.trial-item .anticon,
.ant-dropdown-menu-item.trial-item .anticon {
  color: #d4af37 !important;
}

/* 右下角悬浮按钮组 - 全量主题色覆盖，消除蓝色残留 */

/* 按钮组容器背景 */
.ant-float-btn-group,
.ant-float-btn-group-wrap {
  background: transparent !important;
}

/* 所有 primary 浮动按钮的 body */
.ant-float-btn-primary .ant-float-btn-body {
  background-color: var(--theme-primary, #22c55e) !important;
  box-shadow: 0 4px 16px rgba(var(--theme-primary-rgb, 34, 197, 94), 0.45) !important;
}
.ant-float-btn-primary .ant-float-btn-body:hover {
  background-color: var(--theme-primary-dark, #16a34a) !important;
  box-shadow: 0 6px 20px rgba(var(--theme-primary-rgb, 34, 197, 94), 0.6) !important;
}

/* 按钮组触发主按钮（shape=square 时也要覆盖） */
.ant-float-btn-group > .ant-float-btn-primary .ant-float-btn-body,
.ant-float-btn-group-square > .ant-float-btn-primary .ant-float-btn-body {
  background-color: var(--theme-primary, #22c55e) !important;
}

/* 按钮本身的背景（有时 Ant Design 会给 .ant-float-btn 加背景） */
.ant-float-btn-primary {
  background-color: transparent !important;
}

/* shape=square 时四个角的圆角容器 */
.ant-float-btn-group-square-shadow,
.ant-float-btn-square .ant-float-btn-body {
  background-color: var(--theme-primary, #22c55e) !important;
}

/* 图标和描述文字 */
.ant-float-btn-primary .ant-float-btn-icon,
.ant-float-btn-primary .ant-float-btn-description,
.ant-float-btn-primary .ant-float-btn-body .ant-float-btn-icon,
.ant-float-btn-primary .ant-float-btn-body .ant-float-btn-description {
  color: #fff !important;
}

/* 非 primary 的子浮动按钮（展开后的图标按钮）也跟主题走 */
.ant-float-btn-group-wrap .ant-float-btn-default .ant-float-btn-body {
  background: rgba(255, 255, 255, 0.92) !important;
  border: 1px solid rgba(var(--theme-primary-rgb, 34, 197, 94), 0.25) !important;
}
.ant-float-btn-group-wrap .ant-float-btn-default .ant-float-btn-body:hover {
  background: rgba(255, 255, 255, 1) !important;
  border-color: var(--theme-primary, #22c55e) !important;
}
.ant-float-btn-group-wrap .ant-float-btn-default .ant-float-btn-icon {
  color: var(--theme-primary, #22c55e) !important;
}

/* 账号卡片操作按钮 - 用实色确保覆盖 Ant Design */
/* 启动 / 查看日志：浅灰实色 */
/* .account-actions .ant-btn {
  background: #f0f0f0 !important;
  border: 1px solid #d0d0d0 !important;
  color: #444 !important;
  border-radius: 8px !important;
  font-size: 13px !important;
  height: 30px !important;
  transition: all 0.2s ease !important;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1) !important;
}
.account-actions .ant-btn:hover:not(:disabled) {
  background: #e6e6e6 !important;
  border-color: var(--theme-primary, #22c55e) !important;
  color: var(--theme-primary, #22c55e) !important;
  box-shadow: 0 3px 10px rgba(0,0,0,0.15) !important;
}
.account-actions .ant-btn:disabled {
  opacity: 0.4 !important;
  cursor: not-allowed !important;
} */
/* 修改配置（ant-btn-primary 非危险）：主题色实色 */
/* .account-actions .ant-btn-primary:not(.ant-btn-dangerous) {
  background: var(--theme-primary, #22c55e) !important;
  border-color: var(--theme-primary, #22c55e) !important;
  color: #fff !important;
  box-shadow: 0 2px 8px rgba(var(--theme-primary-rgb, 34,197,94), 0.4) !important;
}
.account-actions .ant-btn-primary:not(.ant-btn-dangerous):hover:not(:disabled) {
  filter: brightness(1.1) !important;
  box-shadow: 0 4px 14px rgba(var(--theme-primary-rgb, 34,197,94), 0.5) !important;
  transform: translateY(-1px) !important;
} */
/* 停止按钮：红色实色 */
/* .account-actions .ant-btn-primary.ant-btn-dangerous {
  background: #fff0f0 !important;
  border-color: #ffb3b3 !important;
  color: #e53935 !important;
  box-shadow: 0 1px 3px rgba(229,57,53,0.15) !important;
}
.account-actions .ant-btn-primary.ant-btn-dangerous:hover:not(:disabled) {
  background: #ffe0e0 !important;
  border-color: #e53935 !important;
  color: #e53935 !important;
  box-shadow: 0 3px 10px rgba(229,57,53,0.25) !important;
} */


.account-changelog-fab {
  position: fixed;
  z-index: 99;
  left: 24px;
  bottom: calc(96px + env(safe-area-inset-bottom));
  width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: #1677ff;
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(22, 119, 255, 0.34), 0 3px 6px rgba(0, 0, 0, 0.12);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.18s ease, box-shadow 0.2s ease;
}
.account-changelog-fab:hover {
  background: #4096ff;
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(22, 119, 255, 0.42), 0 3px 8px rgba(0, 0, 0, 0.14);
}
.account-changelog-fab:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}
.account-changelog-text {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: 0.04em;
}
.account-changelog-fab--unread {
  animation: changelog-fab-pulse 1.8s ease-in-out infinite;
}
.account-changelog-new {
  position: absolute;
  top: -8px;
  right: -10px;
  padding: 1px 5px;
  border-radius: 999px;
  background: linear-gradient(135deg, #ff4d4f 0%, #ff7a45 100%);
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  line-height: 14px;
  text-transform: lowercase;
  letter-spacing: 0.02em;
  box-shadow: 0 2px 8px rgba(255, 77, 79, 0.55);
  border: 1.5px solid #ffffff;
  pointer-events: none;
  animation: changelog-new-bounce 1.1s ease-in-out infinite;
}
@keyframes changelog-new-bounce {
  0%, 100% { transform: translateY(0) scale(1); opacity: 1; }
  45% { transform: translateY(-4px) scale(1.12); opacity: 0.85; }
  70% { transform: translateY(-1px) scale(1.04); opacity: 1; }
}
@keyframes changelog-fab-pulse {
  0%, 100% { box-shadow: 0 6px 16px rgba(22, 119, 255, 0.36), 0 0 0 0 rgba(255, 77, 79, 0.45); }
  50% { box-shadow: 0 6px 20px rgba(22, 119, 255, 0.48), 0 0 0 6px rgba(255, 77, 79, 0); }
}
@media (prefers-reduced-motion: reduce) {
  .account-changelog-fab--unread,
  .account-changelog-new { animation: none; }
}
.mobile-sms-platform-tag {
  display: inline-flex;
  align-items: center;
  flex: none;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 600;
  line-height: 15px;
  color: #08979c;
  background: #e6fffb;
  border: 1px solid #87e8de;
  border-radius: 4px;
}

.account-quick-tools-fab {
  position: fixed;
  z-index: 100;
  left: 24px;
  bottom: calc(36px + env(safe-area-inset-bottom));
  width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: #1677ff;
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(22, 119, 255, 0.34), 0 3px 6px rgba(0, 0, 0, 0.12);
  display: inline-flex;
  flex-direction: column;
  gap: 2px;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 16px;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.18s ease, box-shadow 0.2s ease;
}
.account-quick-tools-fab:hover {
  background: #4096ff;
  transform: translateY(-1px);
}
.account-quick-tools-fab :deep(.anticon) {
  font-size: 18px;
  line-height: 18px;
}
</style>
