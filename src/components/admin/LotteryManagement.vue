<template>
  <a-card>
    <div class="lottery-management">
      <!-- 系统设置 -->
      <a-card title="系统设置" style="margin-bottom: 20px">
        <a-form layout="vertical">
          <a-row :gutter="16">
            <a-col :span="12">
              <a-form-item label="日常福利">
                <a-switch
                  v-model:checked="settings.daily_enabled"
                  @change="handleSaveSettings"
                  checked-children="启用"
                  un-checked-children="禁用"
                />
              </a-form-item>
            </a-col>
            <a-col :span="12">
              <a-form-item label="充值福利">
                <a-switch
                  v-model:checked="settings.recharge_enabled"
                  @change="handleSaveSettings"
                  checked-children="启用"
                  un-checked-children="禁用"
                />
              </a-form-item>
            </a-col>
          </a-row>
        </a-form>
      </a-card>

      <!-- 奖池管理 -->
      <a-tabs v-model:activeKey="activeTab">
        <a-tab-pane key="daily" tab="日常奖池">
          <div class="prize-section">
            <div class="section-header">
              <a-button
                type="primary"
                @click="handleAddPrize('daily')"
                :disabled="dailyPrizes.length >= 12"
              >
                <PlusOutlined />
                添加奖品
              </a-button>
              <span v-if="dailyPrizes.length >= 12" style="color: #ff4d4f; margin-left: 10px">
                最多12个奖品
              </span>
            </div>

            <a-table
              :columns="prizeColumns"
              :data-source="dailyPrizes"
              :loading="loading"
              row-key="id"
              :pagination="false"
            >
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'reward'">
                  <span v-if="record.reward_type === 'time'"
                    >时长 {{ record.reward_value }}小时</span
                  >
                  <span v-else-if="record.reward_type === 'points'"
                    >点数 {{ record.reward_value }}</span
                  >
                  <span v-else>{{ record.reward_value }}</span>
                </template>
                <template v-if="column.key === 'is_active'">
                  <a-switch :checked="record.is_active" @change="handleToggleActive(record)" />
                </template>
                <template v-if="column.key === 'action'">
                  <a-space>
                    <a-button type="link" size="small" @click="handleEditPrize(record)">
                      编辑
                    </a-button>
                    <a-popconfirm
                      title="确定删除这个奖品吗？"
                      @confirm="handleDeletePrize(record.id)"
                    >
                      <a-button type="link" danger size="small">删除</a-button>
                    </a-popconfirm>
                  </a-space>
                </template>
              </template>
            </a-table>
          </div>
        </a-tab-pane>

        <a-tab-pane key="recharge" tab="充值奖池">
          <div class="prize-section">
            <div class="section-header">
              <a-button
                type="primary"
                @click="handleAddPrize('recharge')"
                :disabled="rechargePrizes.length >= 12"
              >
                <PlusOutlined />
                添加奖品
              </a-button>
              <span v-if="rechargePrizes.length >= 12" style="color: #ff4d4f; margin-left: 10px">
                最多12个奖品
              </span>
            </div>

            <a-table
              :columns="prizeColumns"
              :data-source="rechargePrizes"
              :loading="loading"
              row-key="id"
              :pagination="false"
            >
              <template #bodyCell="{ column, record }">
                <template v-if="column.key === 'reward'">
                  <span v-if="record.reward_type === 'time'"
                    >时长 {{ record.reward_value }}小时</span
                  >
                  <span v-else-if="record.reward_type === 'points'"
                    >点数 {{ record.reward_value }}</span
                  >
                  <span v-else>{{ record.reward_value }}</span>
                </template>
                <template v-if="column.key === 'is_active'">
                  <a-switch :checked="record.is_active" @change="handleToggleActive(record)" />
                </template>
                <template v-if="column.key === 'action'">
                  <a-space>
                    <a-button type="link" size="small" @click="handleEditPrize(record)">
                      编辑
                    </a-button>
                    <a-popconfirm
                      title="确定删除这个奖品吗？"
                      @confirm="handleDeletePrize(record.id)"
                    >
                      <a-button type="link" danger size="small">删除</a-button>
                    </a-popconfirm>
                  </a-space>
                </template>
              </template>
            </a-table>
          </div>
        </a-tab-pane>

        <!-- 卡密赠送设置 -->
        <a-tab-pane key="card-key-gift" tab="卡密赠送设置">
          <div class="extension-section">
            <a-alert
              v-if="!settings.recharge_enabled"
              type="warning"
              show-icon
              style="margin-bottom: 16px"
              message="当前「充值福利」总开关未开启"
              description="开启上方「充值福利」开关后，用户兑换付费充值卡密才会按以下规则赠送充值转盘抽奖次数。"
            />
            <a-alert
              type="info"
              show-icon
              style="margin-bottom: 20px"
              message="兑换卡密赠送抽奖规则说明"
              description="仅在开启「充值福利」且本设置启用时，用户兑换非福利卡且面值大于 0 的充值卡密（按实际到账配额）自动赠送充值转盘抽奖次数；福利卡与 0 元卡不参与赠送。基础赠送设为 0 且未配置额外策略时不赠送。"
            />

            <a-spin :spinning="cardKeyGiftLoading">
              <a-form layout="vertical" class="extension-form">
                <a-form-item label="卡密兑换赠送抽奖">
                  <a-switch
                    v-model:checked="cardKeyGiftForm.enabled"
                    checked-children="启用"
                    un-checked-children="关闭"
                  />
                </a-form-item>

                <a-row :gutter="16">
                  <a-col :xs="24" :sm="12">
                    <a-form-item label="每多少配额赠送" required>
                      <a-input-number
                        v-model:value="cardKeyGiftForm.quota_unit"
                        :min="1"
                        :max="1000000"
                        :precision="0"
                        addon-after="配额"
                        style="width: 100%"
                        placeholder="例如：30"
                      />
                    </a-form-item>
                  </a-col>
                  <a-col :xs="24" :sm="12">
                    <a-form-item
                      label="每档赠送抽奖次数"
                      required
                      extra="设为 0 次表示不赠送基础次数；例如每 30 配额卡密赠送 1 次"
                    >
                      <a-input-number
                        v-model:value="cardKeyGiftForm.base_tickets"
                        :min="0"
                        :max="1000"
                        :precision="0"
                        addon-after="次"
                        style="width: 100%"
                        placeholder="0 表示不赠送"
                      />
                    </a-form-item>
                  </a-col>
                </a-row>

                <a-form-item
                  label="单次兑换满额额外赠送策略（可多策略）"
                  extra="单次兑换达到指定配额时额外赠送对应次数；同时满足多条策略时仅按最高达标档位计算，不累加低档位。例如：每30配额送1次 + 满90配额额外+1次(共4次) + 满120配额额外+2次(共6次)。"
                >
                  <div class="tier-list">
                    <div
                      v-for="(tier, idx) in cardKeyGiftForm.bonus_tiers"
                      :key="idx"
                      class="tier-row"
                    >
                      <span class="tier-text">单次兑换满</span>
                      <a-input-number
                        v-model:value="tier.min_points"
                        :min="1"
                        :max="1000000"
                        :precision="0"
                        addon-after="配额"
                        style="width: 160px"
                        placeholder="门槛配额"
                      />
                      <span class="tier-text">额外赠送</span>
                      <a-input-number
                        v-model:value="tier.extra_tickets"
                        :min="1"
                        :max="1000"
                        :precision="0"
                        addon-after="次"
                        style="width: 140px"
                        placeholder="额外次数"
                      />
                      <a-button type="link" danger @click="handleRemoveBonusTier(idx)">
                        删除
                      </a-button>
                    </div>
                    <a-button
                      type="dashed"
                      @click="handleAddBonusTier"
                      :disabled="cardKeyGiftForm.bonus_tiers.length >= 20"
                    >
                      <PlusOutlined />
                      添加额外策略
                    </a-button>
                  </div>
                </a-form-item>

                <!-- 实时试算预览 -->
                <div class="calc-preview-box">
                  <div class="calc-preview-header">
                    <h4>赠送次数实时试算</h4>
                    <div class="calc-custom-input">
                      <span>输入配额试算：</span>
                      <a-input-number
                        v-model:value="previewPointsInput"
                        :min="1"
                        :max="1000000"
                        :precision="0"
                        size="small"
                        addon-after="配额"
                        style="width: 140px"
                      />
                      <span class="calc-custom-result">
                        ⇒ 赠送 <strong>{{ customPreviewCalc.total }}</strong> 次
                        <template v-if="customPreviewCalc.total > 0">
                          （基础 {{ customPreviewCalc.base }} 次 + 额外 {{ customPreviewCalc.extra }} 次）
                        </template>
                      </span>
                    </div>
                  </div>
                  <div class="calc-examples">
                    <div
                      v-for="sample in sampleCardKeyCalcs"
                      :key="sample.points"
                      class="calc-chip"
                    >
                      <span class="calc-chip-points">{{ sample.points }} 配额卡密</span>
                      <span class="calc-chip-tickets">
                        送 <strong>{{ sample.total }}</strong> 次
                      </span>
                      <span v-if="sample.extra > 0" class="calc-chip-detail">
                        ({{ sample.base }}+{{ sample.extra }})
                      </span>
                    </div>
                  </div>
                </div>

                <a-space style="margin-top: 20px">
                  <a-button
                    type="primary"
                    :loading="cardKeyGiftSaving"
                    @click="handleSaveCardKeyGiftSettings"
                  >
                    保存卡密赠送设置
                  </a-button>
                  <a-button :loading="cardKeyGiftLoading" @click="loadCardKeyGiftSettings">
                    刷新
                  </a-button>
                </a-space>
              </a-form>
            </a-spin>
          </div>
        </a-tab-pane>

        <!-- 好运播报设置 -->
        <a-tab-pane key="broadcast" tab="好运播报设置">
          <div class="extension-section">
            <!-- 播报显示设置 -->
            <a-card size="small" title="播报显示规则" style="margin-bottom: 20px">
              <a-spin :spinning="broadcastSettingsLoading">
                <a-form layout="vertical">
                  <a-form-item label="充值转盘右侧显示好运播报">
                    <a-switch
                      v-model:checked="broadcastForm.enabled"
                      checked-children="开启"
                      un-checked-children="关闭"
                    />
                  </a-form-item>

                  <a-row :gutter="16">
                    <a-col :xs="24" :sm="12" :md="6">
                      <a-form-item
                        label="好运大奖配额阈值"
                        required
                        extra="中奖配额 ≥ 该值展示「好运大奖」标签；0 为不按配额标记"
                      >
                        <a-input-number
                          v-model:value="broadcastForm.grand_prize_points_threshold"
                          :min="0"
                          :max="1000000"
                          :precision="0"
                          addon-after="配额"
                          style="width: 100%"
                        />
                      </a-form-item>
                    </a-col>
                    <a-col :xs="24" :sm="12" :md="6">
                      <a-form-item
                        label="好运大奖时长阈值（可选）"
                        extra="中奖时长 ≥ 该值展示「好运大奖」标签；0 为不按时长标记"
                      >
                        <a-input-number
                          v-model:value="broadcastForm.grand_prize_hours_threshold"
                          :min="0"
                          :max="100000"
                          :precision="0"
                          addon-after="小时"
                          style="width: 100%"
                        />
                      </a-form-item>
                    </a-col>
                    <a-col :xs="24" :sm="12" :md="6">
                      <a-form-item
                        label="显示近期中奖记录时长"
                        required
                        extra="仅展示最近 N 小时内的真实与虚拟中奖记录"
                      >
                        <a-input-number
                          v-model:value="broadcastForm.recent_hours"
                          :min="1"
                          :max="720"
                          :precision="0"
                          addon-after="小时"
                          style="width: 100%"
                        />
                      </a-form-item>
                    </a-col>
                    <a-col :xs="24" :sm="12" :md="6">
                      <a-form-item
                        label="最多展示条数"
                        required
                        extra="按中奖时间倒序展示上限（1 ~ 100）"
                      >
                        <a-input-number
                          v-model:value="broadcastForm.max_items"
                          :min="1"
                          :max="100"
                          :precision="0"
                          addon-after="条"
                          style="width: 100%"
                        />
                      </a-form-item>
                    </a-col>
                  </a-row>

                  <a-space>
                    <a-button
                      type="primary"
                      :loading="broadcastSettingsSaving"
                      @click="handleSaveBroadcastSettings"
                    >
                      保存播报设置
                    </a-button>
                    <a-button :loading="broadcastSettingsLoading" @click="loadBroadcastSettings">
                      刷新
                    </a-button>
                  </a-space>
                </a-form>
              </a-spin>
            </a-card>

            <!-- 虚拟中奖数据管理 -->
            <a-card size="small" title="虚拟中奖数据管理">
              <template #extra>
                <a-space>
                  <a-button type="primary" size="small" @click="handleOpenAddVirtual">
                    <PlusOutlined />
                    插入虚拟中奖数据
                  </a-button>
                  <a-button
                    size="small"
                    :loading="virtualLoading"
                    @click="loadVirtualRecords(virtualPage)"
                  >
                    刷新
                  </a-button>
                </a-space>
              </template>

              <a-alert
                type="info"
                show-icon
                style="margin-bottom: 16px"
                message="虚拟中奖数据仅用于充值转盘「近期好运播报」展示，与真实中奖记录按时间混排并自动脱敏，不会发放实际奖励或污染真实福利记录。"
              />

              <a-table
                :columns="virtualColumns"
                :data-source="virtualRecords"
                :loading="virtualLoading"
                row-key="id"
                size="small"
                :pagination="{
                  current: virtualPage,
                  pageSize: virtualPageSize,
                  total: virtualTotal,
                  showTotal: (total: number) => `共 ${total} 条虚拟记录`,
                  onChange: (page: number) => loadVirtualRecords(page),
                }"
              >
                <template #bodyCell="{ column, record }">
                  <template v-if="column.key === 'username'">
                    <span>{{ record.display_username }}</span>
                    <a-tag style="margin-left: 6px">{{ record.masked_username }}</a-tag>
                  </template>
                  <template v-if="column.key === 'reward'">
                    <span class="virtual-reward-val">{{ formatVirtualReward(record) }}</span>
                    <span v-if="record.prize_name" class="virtual-prize-sub">
                      （{{ record.prize_name }}）
                    </span>
                  </template>
                  <template v-if="column.key === 'grand_prize'">
                    <a-tag v-if="record.computed_is_grand_prize" color="gold">好运大奖</a-tag>
                    <a-tag v-else>普通</a-tag>
                    <span class="grand-mode-note">
                      {{
                        record.is_grand_prize === null
                          ? '自动'
                          : record.is_grand_prize
                            ? '强制大奖'
                            : '强制普通'
                      }}
                    </span>
                  </template>
                  <template v-if="column.key === 'display_time'">
                    <span>{{ record.display_time }}</span>
                    <a-tag
                      v-if="record.window_status === 'active'"
                      color="green"
                      style="margin-left: 6px"
                    >
                      展示中
                    </a-tag>
                    <a-tag
                      v-else-if="record.window_status === 'scheduled'"
                      color="blue"
                      style="margin-left: 6px"
                    >
                      未到时间
                    </a-tag>
                    <a-tag v-else style="margin-left: 6px">超出近{{ broadcastForm.recent_hours }}h</a-tag>
                  </template>
                  <template v-if="column.key === 'enabled'">
                    <a-switch
                      :checked="record.enabled"
                      size="small"
                      @change="handleToggleVirtualEnabled(record)"
                    />
                  </template>
                  <template v-if="column.key === 'action'">
                    <a-space>
                      <a-button type="link" size="small" @click="handleEditVirtual(record)">
                        编辑
                      </a-button>
                      <a-popconfirm
                        title="确定删除这条虚拟中奖数据吗？"
                        @confirm="handleDeleteVirtual(record.id)"
                      >
                        <a-button type="link" danger size="small">删除</a-button>
                      </a-popconfirm>
                    </a-space>
                  </template>
                </template>
              </a-table>
            </a-card>
          </div>
        </a-tab-pane>
      </a-tabs>

      <!-- 福利记录 -->
      <a-card title="福利记录" style="margin-top: 20px">
        <!-- 搜索表单 -->
        <a-form layout="inline" style="margin-bottom: 16px">
          <a-form-item label="用户名">
            <a-input
              v-model:value="searchForm.username"
              placeholder="输入用户名搜索"
              style="width: 180px"
              @pressEnter="handleSearch"
            />
          </a-form-item>

          <a-form-item label="福利类型">
            <a-select
              v-model:value="searchForm.type"
              placeholder="全部"
              style="width: 120px"
              allowClear
            >
              <a-select-option value="daily">日常福利</a-select-option>
              <a-select-option value="recharge">充值福利</a-select-option>
            </a-select>
          </a-form-item>

          <a-form-item label="奖励类型">
            <a-select
              v-model:value="searchForm.rewardType"
              placeholder="全部"
              style="width: 120px"
              allowClear
            >
              <a-select-option value="time">时间</a-select-option>
              <a-select-option value="points">点数</a-select-option>
              <a-select-option value="text">文本</a-select-option>
            </a-select>
          </a-form-item>

          <a-form-item label="奖励值">
            <a-input
              v-model:value="searchForm.rewardValue"
              placeholder="如: 100"
              style="width: 120px"
              @pressEnter="handleSearch"
            />
          </a-form-item>

          <a-form-item label="日期范围">
            <a-range-picker
              v-model:value="searchForm.dateRange"
              style="width: 240px"
              :show-time="false"
              format="YYYY-MM-DD"
            />
          </a-form-item>

          <a-form-item>
            <a-space>
              <a-button type="primary" @click="handleSearch" :loading="recordsLoading">
                搜索
              </a-button>
              <a-button @click="handleResetSearch"> 重置 </a-button>
            </a-space>
          </a-form-item>
        </a-form>

        <!-- 操作按钮 -->
        <a-space style="margin-bottom: 16px">
          <a-button @click="handleCleanOldRecords" :loading="cleaning" danger>
            清理2个月前的记录
          </a-button>
          <a-button @click="handleRefreshRecords" :loading="recordsLoading"> 刷新 </a-button>
          <a-alert
            message="提示：默认只显示最近的记录，请使用搜索功能查找特定记录"
            type="info"
            show-icon
            closable
          />
        </a-space>

        <a-table
          :columns="recordColumns"
          :data-source="records"
          :loading="recordsLoading"
          row-key="id"
          :pagination="{
            current: recordPage,
            pageSize: recordPageSize,
            total: recordTotal,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total: number) => `共 ${total} 条记录`,
            pageSizeOptions: ['20', '50', '100'],
            onChange: handleRecordPageChange,
            onShowSizeChange: handleRecordPageSizeChange,
          }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'lottery_type'">
              <a-tag :color="record.lottery_type === 'daily' ? 'blue' : 'purple'">
                {{ record.lottery_type === 'daily' ? '日常' : '充值' }}
              </a-tag>
            </template>
            <template v-if="column.key === 'reward'">
              <span v-if="record.reward_type === 'time'">时长 +{{ record.reward_value }}h</span>
              <span v-else-if="record.reward_type === 'points'"
                >点数 +{{ record.reward_value }}</span
              >
              <span v-else>{{ record.reward_value }}</span>
            </template>
          </template>
        </a-table>
      </a-card>
    </div>

    <!-- 奖品编辑弹窗 -->
    <a-modal
      v-model:open="prizeModalOpen"
      :title="editingPrize ? '编辑奖品' : '添加奖品'"
      @ok="handleSavePrize"
      @cancel="prizeModalOpen = false"
    >
      <a-form :model="prizeForm" layout="vertical">
        <a-form-item label="奖品名称" required>
          <a-input v-model:value="prizeForm.prize_name" placeholder="例如：48小时游戏时长" />
        </a-form-item>

        <a-form-item label="奖励类型" required>
          <a-select v-model:value="prizeForm.reward_type">
            <a-select-option value="time">时间延长</a-select-option>
            <a-select-option value="points">点数</a-select-option>
            <a-select-option value="text">纯文本</a-select-option>
          </a-select>
        </a-form-item>

        <a-form-item label="奖励值" required>
          <a-input
            v-model:value="prizeForm.reward_value"
            :placeholder="getRewardValuePlaceholder()"
          />
          <div style="color: #999; font-size: 12px; margin-top: 4px">
            {{ getRewardValueHint() }}
          </div>
        </a-form-item>

        <a-form-item label="中奖权重" required>
          <a-input-number
            v-model:value="prizeForm.probability"
            :min="0.01"
            :step="0.1"
            :precision="2"
            style="width: 100%"
            placeholder="数字越大中奖概率越高"
          />
        </a-form-item>

        <a-form-item label="排序">
          <a-input-number
            v-model:value="prizeForm.sort_order"
            :min="0"
            style="width: 100%"
            placeholder="数字越小越靠前"
          />
        </a-form-item>

        <a-form-item label="状态">
          <a-switch v-model:checked="prizeForm.is_active" />
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 插入/编辑虚拟中奖数据弹窗 -->
    <a-modal
      v-model:open="virtualModalOpen"
      :title="editingVirtual ? '编辑虚拟中奖数据' : '插入虚拟中奖数据'"
      :confirm-loading="virtualSaving"
      @ok="handleSaveVirtual"
      @cancel="virtualModalOpen = false"
    >
      <a-form :model="virtualForm" layout="vertical">
        <a-form-item v-if="rechargePrizes.length > 0" label="快捷套用充值奖池奖品（可选）">
          <a-select
            v-model:value="selectedPresetPrizeId"
            placeholder="选择现有充值奖品快速填充"
            allow-clear
            @change="handleApplyPresetPrize"
          >
            <a-select-option v-for="p in rechargePrizes" :key="p.id" :value="p.id">
              {{ p.prize_name }}（{{
                p.reward_type === 'points'
                  ? `${p.reward_value}配额`
                  : p.reward_type === 'time'
                    ? `${p.reward_value}小时`
                    : p.reward_value
              }}）
            </a-select-option>
          </a-select>
        </a-form-item>

        <a-form-item label="中奖用户名" required>
          <a-input-group compact style="display: flex">
            <a-input
              v-model:value="virtualForm.display_username"
              placeholder="例如：mingchen 或 m**n"
              style="flex: 1"
            />
            <a-button @click="handleRandomVirtualUsername">随机生成</a-button>
          </a-input-group>
          <div style="color: #8c8c8c; font-size: 12px; margin-top: 4px">
            前台脱敏展示效果：<strong>{{ maskPreviewUsername(virtualForm.display_username) }}</strong>
          </div>
        </a-form-item>

        <a-row :gutter="12">
          <a-col :span="12">
            <a-form-item label="奖励类型" required>
              <a-select v-model:value="virtualForm.reward_type">
                <a-select-option value="points">配额</a-select-option>
                <a-select-option value="time">辅助时长（小时）</a-select-option>
                <a-select-option value="text">纯文本</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="奖励值" required>
              <a-input
                v-model:value="virtualForm.reward_value"
                :placeholder="
                  virtualForm.reward_type === 'points'
                    ? '例如：100'
                    : virtualForm.reward_type === 'time'
                      ? '例如：168'
                      : '例如：限定礼包'
                "
              />
            </a-form-item>
          </a-col>
        </a-row>

        <a-form-item label="奖品名称" extra="留空将根据奖励类型与奖励值自动生成">
          <a-input
            v-model:value="virtualForm.prize_name"
            placeholder="例如：100配额 或 168小时辅助时长"
          />
        </a-form-item>

        <a-form-item label="好运大奖标记">
          <a-radio-group v-model:value="virtualForm.grand_mode">
            <a-radio value="auto">按阈值自动判断</a-radio>
            <a-radio value="force_yes">强制标为好运大奖</a-radio>
            <a-radio value="force_no">不标大奖</a-radio>
          </a-radio-group>
        </a-form-item>

        <a-form-item label="中奖展示时间" extra="留空默认使用当前时间，可微调到近期几小时内">
          <a-date-picker
            v-model:value="virtualForm.display_time"
            show-time
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="留空默认当前时间"
            style="width: 100%"
          />
          <a-space size="small" style="margin-top: 8px; flex-wrap: wrap">
            <a-button size="small" @click="setVirtualTimeOffsetMinutes(0)">当前时间</a-button>
            <a-button size="small" @click="setVirtualTimeOffsetMinutes(10)">10分钟前</a-button>
            <a-button size="small" @click="setVirtualTimeOffsetMinutes(30)">30分钟前</a-button>
            <a-button size="small" @click="setVirtualTimeOffsetMinutes(60)">1小时前</a-button>
            <a-button size="small" @click="setVirtualTimeOffsetMinutes(180)">3小时前</a-button>
          </a-space>
        </a-form-item>

        <a-form-item label="启用展示">
          <a-switch v-model:checked="virtualForm.enabled" />
        </a-form-item>
      </a-form>
    </a-modal>
  </a-card>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { message } from 'ant-design-vue'
import { PlusOutlined } from '@ant-design/icons-vue'
import axios from '@/utils/axios'

interface Props {
  token: string
}

interface BonusTier {
  min_points: number | null
  extra_tickets: number | null
}

const props = defineProps<Props>()

const authConfig = () =>
  props.token ? { headers: { Authorization: `Bearer ${props.token}` } } : {}

const activeTab = ref('daily')
const loading = ref(false)
const cleaning = ref(false)
const recordsLoading = ref(false)

// 系统设置
const settings = ref({
  daily_enabled: false,
  recharge_enabled: false,
})

// 奖品列表
const dailyPrizes = ref<any[]>([])
const rechargePrizes = ref<any[]>([])

// 奖品编辑
const prizeModalOpen = ref(false)
const editingPrize = ref<any>(null)
const prizeForm = ref({
  type: 'daily',
  prize_name: '',
  reward_type: 'time',
  reward_value: '',
  probability: 10,
  sort_order: 0,
  is_active: true,
})

// ==================== 卡密赠送抽奖设置 ====================
const cardKeyGiftLoading = ref(false)
const cardKeyGiftSaving = ref(false)
const cardKeyGiftForm = ref<{
  enabled: boolean
  quota_unit: number | null
  base_tickets: number | null
  bonus_tiers: BonusTier[]
}>({
  enabled: true,
  quota_unit: 30,
  base_tickets: 0,
  bonus_tiers: [],
})
const previewPointsInput = ref<number | null>(120)

const calcCardKeyPreview = (points: number) => {
  if (!cardKeyGiftForm.value.enabled || !Number.isFinite(points) || points <= 0) {
    return { base: 0, extra: 0, total: 0 }
  }
  const unit = Number(cardKeyGiftForm.value.quota_unit || 0)
  const basePerUnit = Number(cardKeyGiftForm.value.base_tickets || 0)
  const base = unit > 0 && basePerUnit > 0 ? Math.floor(points / unit) * basePerUnit : 0
  let bestThreshold = -1
  let extra = 0
  for (const tier of cardKeyGiftForm.value.bonus_tiers) {
    const minPts = Number(tier.min_points || 0)
    const ext = Number(tier.extra_tickets || 0)
    if (minPts > 0 && ext > 0 && points >= minPts && minPts > bestThreshold) {
      bestThreshold = minPts
      extra = ext
    }
  }
  return { base, extra, total: base + extra }
}

const customPreviewCalc = computed(() =>
  calcCardKeyPreview(Number(previewPointsInput.value || 0)),
)

const sampleCardKeyCalcs = computed(() => {
  const unit = Math.max(1, Number(cardKeyGiftForm.value.quota_unit || 30))
  const candidates = new Set<number>([unit, unit * 2, unit * 3, unit * 4])
  for (const tier of cardKeyGiftForm.value.bonus_tiers) {
    const minPts = Number(tier.min_points || 0)
    if (minPts > 0) candidates.add(minPts)
  }
  return Array.from(candidates)
    .sort((a, b) => a - b)
    .slice(0, 8)
    .map((points) => ({
      points,
      ...calcCardKeyPreview(points),
    }))
})

const loadCardKeyGiftSettings = async () => {
  try {
    cardKeyGiftLoading.value = true
    const response = await axios.get('/api/lottery/admin/card-key-gift-settings', authConfig())
    const cfg = response.data?.settings
    if (cfg) {
      cardKeyGiftForm.value = {
        enabled: Boolean(cfg.enabled),
        quota_unit: Number(cfg.quota_unit ?? 30),
        base_tickets: Number(cfg.base_tickets ?? 0),
        bonus_tiers: Array.isArray(cfg.bonus_tiers)
          ? cfg.bonus_tiers.map((t: any) => ({
              min_points: Number(t.min_points),
              extra_tickets: Number(t.extra_tickets),
            }))
          : [],
      }
    }
  } catch (error: any) {
    message.error(error.response?.data?.message || '加载卡密赠送设置失败')
  } finally {
    cardKeyGiftLoading.value = false
  }
}

const handleAddBonusTier = () => {
  const existing = cardKeyGiftForm.value.bonus_tiers
  const lastMin = existing.length ? Number(existing[existing.length - 1].min_points || 0) : 60
  const step = Math.max(1, Number(cardKeyGiftForm.value.quota_unit || 30))
  existing.push({
    min_points: lastMin + step,
    extra_tickets: existing.length + 1,
  })
}

const handleRemoveBonusTier = (idx: number) => {
  cardKeyGiftForm.value.bonus_tiers.splice(idx, 1)
}

const handleSaveCardKeyGiftSettings = async () => {
  const unit = cardKeyGiftForm.value.quota_unit
  const baseTickets = cardKeyGiftForm.value.base_tickets
  if (!Number.isInteger(unit) || !unit || unit < 1 || unit > 1000000) {
    message.warning('每档配额请输入 1 至 1000000 的整数')
    return
  }
  if (!Number.isInteger(baseTickets) || baseTickets === null || baseTickets < 0 || baseTickets > 1000) {
    message.warning('每档赠送次数请输入 0 至 1000 的整数')
    return
  }
  const seen = new Set<number>()
  const normalizedTiers: Array<{ min_points: number; extra_tickets: number }> = []
  for (let i = 0; i < cardKeyGiftForm.value.bonus_tiers.length; i++) {
    const t = cardKeyGiftForm.value.bonus_tiers[i]
    if (!Number.isInteger(t.min_points) || !t.min_points || t.min_points < 1) {
      message.warning(`第 ${i + 1} 条额外策略的门槛配额须为正整数`)
      return
    }
    if (!Number.isInteger(t.extra_tickets) || !t.extra_tickets || t.extra_tickets < 1) {
      message.warning(`第 ${i + 1} 条额外策略的赠送次数须为正整数`)
      return
    }
    if (seen.has(t.min_points)) {
      message.warning(`额外策略存在重复的门槛配额：${t.min_points} 配额`)
      return
    }
    seen.add(t.min_points)
    normalizedTiers.push({ min_points: t.min_points, extra_tickets: t.extra_tickets })
  }

  try {
    cardKeyGiftSaving.value = true
    const response = await axios.put(
      '/api/lottery/admin/card-key-gift-settings',
      {
        enabled: cardKeyGiftForm.value.enabled,
        quota_unit: unit,
        base_tickets: baseTickets,
        bonus_tiers: normalizedTiers,
      },
      authConfig(),
    )
    const saved = response.data?.settings
    if (saved) {
      cardKeyGiftForm.value = {
        enabled: Boolean(saved.enabled),
        quota_unit: saved.quota_unit,
        base_tickets: saved.base_tickets,
        bonus_tiers: saved.bonus_tiers || [],
      }
    }
    message.success('卡密赠送设置已保存')
  } catch (error: any) {
    message.error(error.response?.data?.message || '保存卡密赠送设置失败')
  } finally {
    cardKeyGiftSaving.value = false
  }
}

// ==================== 好运播报设置与虚拟数据 ====================
const broadcastSettingsLoading = ref(false)
const broadcastSettingsSaving = ref(false)
const broadcastForm = ref<{
  enabled: boolean
  recent_hours: number | null
  grand_prize_points_threshold: number | null
  grand_prize_hours_threshold: number | null
  max_items: number | null
}>({
  enabled: true,
  recent_hours: 24,
  grand_prize_points_threshold: 100,
  grand_prize_hours_threshold: 0,
  max_items: 30,
})

const virtualLoading = ref(false)
const virtualSaving = ref(false)
const virtualRecords = ref<any[]>([])
const virtualPage = ref(1)
const virtualPageSize = ref(20)
const virtualTotal = ref(0)

const virtualModalOpen = ref(false)
const editingVirtual = ref<any>(null)
const selectedPresetPrizeId = ref<number | undefined>(undefined)
const virtualForm = ref<{
  display_username: string
  prize_name: string
  reward_type: 'points' | 'time' | 'text'
  reward_value: string
  grand_mode: 'auto' | 'force_yes' | 'force_no'
  display_time: string | undefined
  enabled: boolean
}>({
  display_username: '',
  prize_name: '',
  reward_type: 'points',
  reward_value: '100',
  grand_mode: 'auto',
  display_time: undefined,
  enabled: true,
})

const virtualColumns = [
  { title: '用户名（脱敏预览）', key: 'username', width: 200 },
  { title: '中奖内容', key: 'reward', width: 200 },
  { title: '好运大奖', key: 'grand_prize', width: 140 },
  { title: '中奖展示时间', key: 'display_time', width: 240 },
  { title: '状态', key: 'enabled', width: 80 },
  { title: '操作', key: 'action', width: 120 },
]

const formatLocalDateTime = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

const maskPreviewUsername = (name: string) => {
  const s = String(name || '').trim()
  if (!s) return '***'
  if (s.includes('*')) return s
  const chars = Array.from(s)
  if (chars.length === 1) return `${chars[0]}**`
  return `${chars[0]}**${chars[chars.length - 1]}`
}

const formatVirtualReward = (record: any) => {
  if (record.reward_type === 'points') return `+${record.reward_value} 配额`
  if (record.reward_type === 'time') return `+${record.reward_value} 小时`
  return record.reward_value || record.prize_name
}

const loadBroadcastSettings = async () => {
  try {
    broadcastSettingsLoading.value = true
    const response = await axios.get('/api/lottery/admin/broadcast-settings', authConfig())
    const cfg = response.data?.settings
    if (cfg) {
      broadcastForm.value = {
        enabled: Boolean(cfg.enabled),
        recent_hours: Number(cfg.recent_hours ?? 24),
        grand_prize_points_threshold: Number(cfg.grand_prize_points_threshold ?? 100),
        grand_prize_hours_threshold: Number(cfg.grand_prize_hours_threshold ?? 0),
        max_items: Number(cfg.max_items ?? 30),
      }
    }
  } catch (error: any) {
    message.error(error.response?.data?.message || '加载好运播报设置失败')
  } finally {
    broadcastSettingsLoading.value = false
  }
}

const handleSaveBroadcastSettings = async () => {
  const { enabled, recent_hours, grand_prize_points_threshold, grand_prize_hours_threshold, max_items } =
    broadcastForm.value
  if (!Number.isInteger(recent_hours) || !recent_hours || recent_hours < 1 || recent_hours > 720) {
    message.warning('显示近期时长请输入 1 至 720 小时的整数')
    return
  }
  if (
    !Number.isInteger(grand_prize_points_threshold) ||
    grand_prize_points_threshold === null ||
    grand_prize_points_threshold < 0
  ) {
    message.warning('好运大奖配额阈值请输入非负整数')
    return
  }
  if (
    !Number.isInteger(grand_prize_hours_threshold) ||
    grand_prize_hours_threshold === null ||
    grand_prize_hours_threshold < 0
  ) {
    message.warning('好运大奖时长阈值请输入非负整数')
    return
  }
  if (!Number.isInteger(max_items) || !max_items || max_items < 1 || max_items > 100) {
    message.warning('最多显示条数请输入 1 至 100 的整数')
    return
  }

  try {
    broadcastSettingsSaving.value = true
    await axios.put(
      '/api/lottery/admin/broadcast-settings',
      {
        enabled,
        recent_hours,
        grand_prize_points_threshold,
        grand_prize_hours_threshold,
        max_items,
      },
      authConfig(),
    )
    message.success('好运播报设置已保存')
    await loadVirtualRecords(virtualPage.value)
  } catch (error: any) {
    message.error(error.response?.data?.message || '保存好运播报设置失败')
  } finally {
    broadcastSettingsSaving.value = false
  }
}

const loadVirtualRecords = async (page = 1) => {
  try {
    virtualLoading.value = true
    const response = await axios.get('/api/lottery/admin/broadcast-virtual-records', {
      ...authConfig(),
      params: { page, pageSize: virtualPageSize.value, type: 'recharge' },
    })
    virtualRecords.value = response.data?.records || []
    virtualTotal.value = response.data?.total || 0
    virtualPage.value = page
  } catch (error: any) {
    message.error(error.response?.data?.message || '加载虚拟中奖记录失败')
  } finally {
    virtualLoading.value = false
  }
}

const handleRandomVirtualUsername = () => {
  const letters = 'abcdefghjkmnpqrstuvwxyz'
  const first = letters[Math.floor(Math.random() * letters.length)]
  const last = letters[Math.floor(Math.random() * letters.length)]
  const midLen = 2 + Math.floor(Math.random() * 4)
  let mid = ''
  for (let i = 0; i < midLen; i++) {
    mid += letters[Math.floor(Math.random() * letters.length)]
  }
  virtualForm.value.display_username = `${first}${mid}${last}`
}

const setVirtualTimeOffsetMinutes = (minutesAgo: number) => {
  const target = new Date(Date.now() - minutesAgo * 60 * 1000)
  virtualForm.value.display_time = formatLocalDateTime(target)
}

const handleApplyPresetPrize = (prizeId: number | undefined) => {
  if (!prizeId) return
  const found = rechargePrizes.value.find((p: any) => p.id === prizeId)
  if (!found) return
  virtualForm.value.prize_name = found.prize_name
  virtualForm.value.reward_type = found.reward_type
  virtualForm.value.reward_value = String(found.reward_value)
}

const handleOpenAddVirtual = () => {
  editingVirtual.value = null
  selectedPresetPrizeId.value = undefined
  virtualForm.value = {
    display_username: '',
    prize_name: '',
    reward_type: 'points',
    reward_value: '100',
    grand_mode: 'auto',
    display_time: formatLocalDateTime(new Date()),
    enabled: true,
  }
  handleRandomVirtualUsername()
  virtualModalOpen.value = true
}

const handleEditVirtual = (record: any) => {
  editingVirtual.value = record
  selectedPresetPrizeId.value = undefined
  virtualForm.value = {
    display_username: record.display_username,
    prize_name: record.prize_name,
    reward_type: record.reward_type,
    reward_value: String(record.reward_value),
    grand_mode:
      record.is_grand_prize === null
        ? 'auto'
        : record.is_grand_prize
          ? 'force_yes'
          : 'force_no',
    display_time: record.display_time || undefined,
    enabled: Boolean(record.enabled),
  }
  virtualModalOpen.value = true
}

const handleSaveVirtual = async () => {
  if (!virtualForm.value.display_username.trim() || !virtualForm.value.reward_value.trim()) {
    message.warning('请填写中奖用户名与奖励值')
    return
  }
  const payload = {
    lottery_type: 'recharge',
    display_username: virtualForm.value.display_username.trim(),
    prize_name: virtualForm.value.prize_name.trim(),
    reward_type: virtualForm.value.reward_type,
    reward_value: virtualForm.value.reward_value.trim(),
    is_grand_prize:
      virtualForm.value.grand_mode === 'auto'
        ? null
        : virtualForm.value.grand_mode === 'force_yes',
    display_time: virtualForm.value.display_time || null,
    enabled: virtualForm.value.enabled,
  }
  try {
    virtualSaving.value = true
    if (editingVirtual.value) {
      await axios.put(
        `/api/lottery/admin/broadcast-virtual-records/${editingVirtual.value.id}`,
        payload,
        authConfig(),
      )
      message.success('虚拟中奖数据已更新')
    } else {
      await axios.post('/api/lottery/admin/broadcast-virtual-records', payload, authConfig())
      message.success('虚拟中奖数据已添加')
    }
    virtualModalOpen.value = false
    await loadVirtualRecords(editingVirtual.value ? virtualPage.value : 1)
  } catch (error: any) {
    message.error(error.response?.data?.message || '保存虚拟中奖数据失败')
  } finally {
    virtualSaving.value = false
  }
}

const handleToggleVirtualEnabled = async (record: any) => {
  try {
    await axios.put(
      `/api/lottery/admin/broadcast-virtual-records/${record.id}`,
      { enabled: !record.enabled },
      authConfig(),
    )
    message.success(!record.enabled ? '已启用' : '已隐藏')
    await loadVirtualRecords(virtualPage.value)
  } catch (error: any) {
    message.error(error.response?.data?.message || '状态更新失败')
  }
}

const handleDeleteVirtual = async (id: number) => {
  try {
    await axios.delete(`/api/lottery/admin/broadcast-virtual-records/${id}`, authConfig())
    message.success('删除成功')
    await loadVirtualRecords(virtualPage.value)
  } catch (error: any) {
    message.error(error.response?.data?.message || '删除失败')
  }
}

// 福利记录
const records = ref<any[]>([])
const recordPage = ref(1)
const recordPageSize = ref(20)
const recordTotal = ref(0)

// 搜索表单
const searchForm = ref({
  username: '',
  type: undefined,
  rewardType: undefined,
  rewardValue: '',
  dateRange: undefined as any,
})

const prizeColumns = [
  { title: '奖品名称', dataIndex: 'prize_name', key: 'prize_name' },
  { title: '奖励', key: 'reward' },
  { title: '权重', dataIndex: 'probability', key: 'probability' },
  { title: '排序', dataIndex: 'sort_order', key: 'sort_order', width: 80 },
  { title: '状态', key: 'is_active', width: 100 },
  { title: '操作', key: 'action', width: 150 },
]

const recordColumns = [
  { title: 'ID', dataIndex: 'id', key: 'id', width: 80 },
  { title: '用户', dataIndex: 'username', key: 'username' },
  { title: '类型', key: 'lottery_type', width: 100 },
  { title: '奖品', dataIndex: 'prize_name', key: 'prize_name' },
  { title: '奖励', key: 'reward' },
  { title: '游戏账号', dataIndex: 'account_nickname', key: 'account_nickname' },
  { title: '时间', dataIndex: 'created_at', key: 'created_at', width: 180 },
]

// 加载系统设置
const loadSettings = async () => {
  try {
    const response = await axios.get('/api/lottery/admin/settings', authConfig())
    settings.value = response.data
  } catch (error) {
    console.error('加载系统设置失败:', error)
  }
}

// 保存系统设置
const handleSaveSettings = async () => {
  try {
    await axios.put('/api/lottery/admin/settings', settings.value, authConfig())
    message.success('设置已保存')
  } catch (error: any) {
    message.error(error.response?.data?.message || '保存失败')
  }
}

// 加载奖品列表
const loadPrizes = async () => {
  try {
    loading.value = true
    const response = await axios.get('/api/lottery/admin/prizes', authConfig())
    const prizes = response.data.prizes || []
    dailyPrizes.value = prizes.filter((p: any) => p.type === 'daily')
    rechargePrizes.value = prizes.filter((p: any) => p.type === 'recharge')
  } catch (error) {
    message.error('加载奖品列表失败')
  } finally {
    loading.value = false
  }
}

// 添加奖品
const handleAddPrize = (type: string) => {
  editingPrize.value = null
  prizeForm.value = {
    type,
    prize_name: '',
    reward_type: 'time',
    reward_value: '',
    probability: 10,
    sort_order: 0,
    is_active: true,
  }
  prizeModalOpen.value = true
}

// 编辑奖品
const handleEditPrize = (prize: any) => {
  editingPrize.value = prize
  prizeForm.value = {
    type: prize.type,
    prize_name: prize.prize_name,
    reward_type: prize.reward_type,
    reward_value: prize.reward_value,
    probability: parseFloat(prize.probability),
    sort_order: prize.sort_order,
    is_active: prize.is_active,
  }
  prizeModalOpen.value = true
}

// 保存奖品
const handleSavePrize = async () => {
  if (
    !prizeForm.value.prize_name ||
    !prizeForm.value.reward_value ||
    !prizeForm.value.probability
  ) {
    message.warning('请填写完整信息')
    return
  }

  try {
    if (editingPrize.value) {
      await axios.put(`/api/lottery/admin/prizes/${editingPrize.value.id}`, prizeForm.value, authConfig())
      message.success('更新成功')
    } else {
      await axios.post('/api/lottery/admin/prizes', prizeForm.value, authConfig())
      message.success('添加成功')
    }

    prizeModalOpen.value = false
    await loadPrizes()
  } catch (error: any) {
    message.error(error.response?.data?.message || '操作失败')
  }
}

// 删除奖品
const handleDeletePrize = async (id: number) => {
  try {
    await axios.delete(`/api/lottery/admin/prizes/${id}`, authConfig())
    message.success('删除成功')
    await loadPrizes()
  } catch (error: any) {
    message.error(error.response?.data?.message || '删除失败')
  }
}

// 切换启用状态
const handleToggleActive = async (prize: any) => {
  try {
    const newStatus = !prize.is_active
    await axios.put(
      `/api/lottery/admin/prizes/${prize.id}`,
      {
        is_active: newStatus,
      },
      authConfig(),
    )
    message.success(newStatus ? '已启用' : '已禁用')
    await loadPrizes()
  } catch (error: any) {
    message.error(error.response?.data?.message || '操作失败')
    // 重新加载数据以恢复状态
    await loadPrizes()
  }
}

// 加载福利记录
const loadRecords = async (page = 1) => {
  try {
    recordsLoading.value = true

    // 构建查询参数
    const params: any = {
      page,
      pageSize: recordPageSize.value,
    }

    // 添加搜索条件
    if (searchForm.value.username) {
      params.username = searchForm.value.username
    }
    if (searchForm.value.type) {
      params.type = searchForm.value.type
    }
    if (searchForm.value.rewardType) {
      params.rewardType = searchForm.value.rewardType
    }
    if (searchForm.value.rewardValue) {
      params.rewardValue = searchForm.value.rewardValue
    }
    if (searchForm.value.dateRange && searchForm.value.dateRange.length === 2) {
      params.startDate = searchForm.value.dateRange[0].format('YYYY-MM-DD 00:00:00')
      params.endDate = searchForm.value.dateRange[1].format('YYYY-MM-DD 23:59:59')
    }

    const response = await axios.get('/api/lottery/admin/records', { ...authConfig(), params })
    records.value = response.data.records || []
    recordTotal.value = response.data.total || 0
    recordPage.value = page
  } catch (error) {
    message.error('加载福利记录失败')
  } finally {
    recordsLoading.value = false
  }
}

// 搜索
const handleSearch = () => {
  recordPage.value = 1
  loadRecords(1)
}

// 重置搜索
const handleResetSearch = () => {
  searchForm.value = {
    username: '',
    type: undefined,
    rewardType: undefined,
    rewardValue: '',
    dateRange: undefined,
  }
  recordPage.value = 1
  loadRecords(1)
}

// 刷新当前页
const handleRefreshRecords = () => {
  loadRecords(recordPage.value)
}

// 清理旧记录
const handleCleanOldRecords = async () => {
  try {
    cleaning.value = true
    const response = await axios.post('/api/lottery/admin/clean-old', {}, authConfig())
    message.success(`已清理 ${response.data.deletedCount} 条记录`)
    // 清理后重置到第1页
    recordPage.value = 1
    await loadRecords(1)
  } catch (error: any) {
    message.error(error.response?.data?.message || '清理失败')
  } finally {
    cleaning.value = false
  }
}

// 分页切换
const handleRecordPageChange = (page: number) => {
  loadRecords(page)
}

// 分页大小切换
const handleRecordPageSizeChange = (current: number, size: number) => {
  recordPageSize.value = size
  recordPage.value = 1
  loadRecords(1)
}

// 获取奖励值占位符
const getRewardValuePlaceholder = () => {
  switch (prizeForm.value.reward_type) {
    case 'time':
      return '例如：48'
    case 'points':
      return '例如：100'
    case 'text':
      return '例如：谢谢参与'
    default:
      return ''
  }
}

// 获取奖励值提示
const getRewardValueHint = () => {
  switch (prizeForm.value.reward_type) {
    case 'time':
      return '单位：小时'
    case 'points':
      return '单位：点数'
    case 'text':
      return '纯文本，不发放实际奖励'
    default:
      return ''
  }
}

onMounted(async () => {
  await Promise.all([
    loadSettings(),
    loadPrizes(),
    loadRecords(),
    loadCardKeyGiftSettings(),
    loadBroadcastSettings(),
    loadVirtualRecords(1),
  ])
})
</script>

<style scoped>
.lottery-management {
  padding: 20px 0;
}

.section-header {
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.prize-section {
  padding: 20px 0;
}

.extension-section {
  padding: 16px 0;
}

.extension-form {
  max-width: 780px;
}

.tier-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tier-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 12px;
  background: #f8fafc;
  border: 1px solid #e8edf3;
  border-radius: 8px;
}

.tier-text {
  color: #475569;
  font-size: 13px;
}

.calc-preview-box {
  padding: 16px 18px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
}

.calc-preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}

.calc-preview-header h4 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
}

.calc-custom-input {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  color: #475569;
}

.calc-custom-result strong {
  color: #1677ff;
  font-size: 15px;
}

.calc-examples {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.calc-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 13px;
}

.calc-chip-points {
  color: #64748b;
}

.calc-chip-tickets {
  color: #0f172a;
}

.calc-chip-tickets strong {
  color: #16a34a;
}

.calc-chip-detail {
  color: #94a3b8;
  font-size: 12px;
}

.virtual-reward-val {
  font-weight: 600;
  color: #16a34a;
}

.virtual-prize-sub {
  color: #64748b;
  font-size: 12px;
}

.grand-mode-note {
  color: #8c8c8c;
  font-size: 12px;
  margin-left: 4px;
}
</style>
