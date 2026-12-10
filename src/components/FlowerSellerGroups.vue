<template>
  <section class="seller-groups" :aria-busy="busy || loading">
    <div class="group-heading">
      <h3>当前卖单</h3>
      <button
        type="button"
        class="button primary"
        :disabled="!accountId || busy || disabled || unknown || !marketEnabled"
        @click="openAdd"
      >
        添加卖单
      </button>
      <button type="button" class="button" :disabled="!accountId || busy || loading" @click="load">
        刷新价组
      </button>
    </div>
    <p v-if="error" class="market-error" role="alert">{{ error }}</p>
    <p v-if="notice" role="status" class="muted">{{ notice }}</p>
    <div v-if="!editorOpen && (unknown || recoveryMessage)" class="write-recovery" role="status">
      <p>{{ unknown ? '上次操作结果尚未确认，请核对后继续。' : recoveryMessage }}</p>
      <p v-if="saveFailure && !recoveredSave" class="market-error">{{ saveFailure }}</p>
      <button
        v-if="recoveredSave"
        type="button"
        class="button"
        :disabled="busy || loading || unknown"
        @click="editRecoveredSave"
      >
        编辑匹配卖单
      </button>
      <button
        v-if="unknown"
        type="button"
        class="button"
        :disabled="busy || loading"
        @click="load"
      >
        {{ loading ? '正在核对…' : '核对上次操作' }}
      </button>
      <button
        v-if="retryRemoval"
        type="button"
        class="button"
        :disabled="busy || loading || unknown"
        @click="retryOriginalRemoval"
      >
        重试原删除
      </button>
    </div>
    <p v-if="!accountId" class="muted">请先选择上方卖家果园，查看已发布的批量卖单与托管水果。</p>
    <p v-else-if="loading">正在读取出售价组…</p>
    <p v-else-if="!error && !groups.length" class="muted">
      本角色暂无出售价组，点击“添加卖单”选择库存水果；旧挂单请查看下方“其他卖单”。
    </p>
    <p v-else-if="!error" class="muted">
      共 {{ groups.length }} 笔挂单，可直接编辑；水果明细按需展开。
    </p>
    <div class="seller-mode-tabs" role="tablist" aria-label="我的卖单类型">
      <button
        v-for="option in saleModes"
        :key="option.value"
        type="button"
        role="tab"
        :id="'seller-tab-' + option.value"
        aria-controls="seller-group-list"
        :aria-selected="listMode === option.value"
        class="button"
        @click="listMode = option.value"
      >
        {{ option.label }} {{ groups.filter((g) => g.mode === option.value).length }}
      </button>
    </div>
    <div v-if="listMode === 'fixed' && groups.some((g) => g.mode === 'fixed')" class="group-heading relist-toolbar">
      <small class="muted">重新读取库存，按原价格、原组数补挂已售完的水果；不足一组跳过。</small>
      <button
        type="button"
        class="button"
        :disabled="!canRelist || !relistCandidates.length"
        @click="relist(relistCandidates)"
      >
        一键重新上架
      </button>
    </div>
    <p v-if="!loading && !error && !groupSummaries.length && groups.length" class="muted">
      暂无{{ listMode === 'fixed' ? '指定组数' : '库存托管' }}卖单。
    </p>
    <div id="seller-group-list" class="compact-sell-groups" role="tabpanel" :aria-labelledby="'seller-tab-' + listMode">
      <article
        v-for="item in groupSummaries"
        :key="item.group.id"
        class="sell-group-card"
        :class="{ 'has-sold-flowers': item.group.mode === 'fixed' && needsRelist(item.group) }"
      >
        <div class="compact-group-heading">
          <div class="group-title">
            <b :title="item.group.id">挂单 #{{ item.shortId }}</b>
            <span class="group-mode">{{ item.group.mode === 'managed' ? '库存托管' : '指定组数' }}</span>
          </div>
          <span
            class="group-state"
            :class="{ paused: !item.group.enabled, 'is-sold': soldOut(item.group) }"
          >
            {{
              !item.group.enabled
                ? '已暂停'
                : soldOut(item.group)
                  ? '已售完'
                  : needsRelist(item.group)
                    ? '待核对上架'
                    : '已启用'
            }}
          </span>
        </div>
        <div class="group-overview">
          <div class="group-artwork" aria-hidden="true">
            <FruitImage
              v-for="flower in item.group.flowers.slice(0, 3)"
              :key="flower.flowerId"
              :fruit-id="flower.flowerId"
              :size="38"
            />
          </div>
          <div class="group-overview-copy">
            <p class="group-flower-preview">
              <span>{{ item.names }}</span>
              <small>共 {{ item.group.flowers.length }} 种水果</small>
            </p>
            <p class="group-brief">
              <b>{{ item.priceText }} 果贸币 / 组</b>
              <span>
                <template v-if="item.group.mode === 'fixed'">
                  剩余 {{ item.remaining === null ? '待核对' : item.remaining + ' 组' }} ·
                </template>
                可售 {{ item.available }} 组 · 预留 {{ item.reserved }} 组
              </span>
            </p>
          </div>
        </div>
        <p v-if="item.group.mode === 'fixed' && needsRelist(item.group)" class="relist-hint">
          {{
            soldOut(item.group)
              ? '已售完，可重新核对库存上架。'
              : '部分水果已停止出售或暂无可售数量，请核对库存后重新上架；未成交数量仍保留。'
          }}
        </p>
        <p v-else-if="item.group.mode === 'managed' && !item.available && !item.reserved" class="muted">
          保留托管设置，库存与上架条件恢复后自动出售。
        </p>
        <details class="group-details">
          <summary>
            <span class="details-closed">展开详情</span><span class="details-open">收起详情</span>
          </summary>
          <p class="group-full-id">挂单编号：{{ item.group.id }}</p>
          <p v-if="item.group.mode === 'fixed'" class="muted">
            原设定每种 {{ item.group.groupsPerFlower }} 组。剩余按本次挂单扣除确认成交计算，包含预留及待核对数量；实际可售以库存核对结果为准。
          </p>
          <p v-if="isMixed(item.group.id)" class="muted">
            本挂单包含不同价格的水果，编辑或删除作用于整笔挂单。
          </p>
          <ul class="group-flowers">
            <li v-for="flower in item.group.flowers" :key="flower.flowerId">
              <div class="group-flower-line">
                <b class="group-flower-name">
                  <FruitImage :fruit-id="flower.flowerId" :size="24" />
                  {{ label(flower.flowerId, flower.flowerName) }}
                </b>
                <span>{{ coinText(flower.pricePerGroup ?? item.group.pricePerGroup) }} 果贸币 / 组</span>
              </div>
              <span>
                <template v-if="item.group.mode === 'fixed'">
                  剩余 {{ remainingCount(flower) === null ? '待核对' : remainingCount(flower) + ' 组' }} ·
                </template>
                可售 {{ flower.availableGroups }} 组 · 预留 {{ flower.reservedGroups }} 组
              </span>
              <small>
                {{
                  flower.reason ||
                  (flower.availableGroups > 0
                    ? '可参与果市匹配'
                    : '暂无可售数量，等待库存或上架条件满足')
                }}
              </small>
            </li>
          </ul>
        </details>
        <div class="compact-group-actions">
          <button
            v-if="needsRelist(item.group)"
            type="button"
            class="button"
            :disabled="!canRelist || !item.group.enabled"
            @click="relist([item.group])"
          >
            重新上架
          </button>
          <button
            type="button"
            class="button"
            @click="
              emit('history', {
                accountId,
                flowers: item.group.flowers.map((f) => ({
                  id: f.flowerId,
                  name: label(f.flowerId, f.flowerName),
                })),
              })
            "
          >
            成交行情
          </button>
          <button
            type="button"
            class="button"
            :aria-label="isMixed(item.group.id) ? '编辑整批' : '编辑价组'"
            :disabled="busy || disabled || unknown"
            @click="edit(item.group)"
          >
            编辑
          </button>
          <button
            type="button"
            class="button"
            :aria-label="isMixed(item.group.id) ? '删除整批' : '删除价组'"
            :disabled="busy || disabled || unknown"
            @click="removing = item.group"
          >
            删除
          </button>
        </div>
      </article>
    </div>
    <slot name="after-list" />
    <slot name="before-editor" />
    <a-modal
      :open="addOpen"
      title="添加卖单"
      :footer="null"
      :width="440"
      class="flower-market-surface"
      @cancel="addOpen = false"
    >
      <div class="sale-modes add-sale-modes">
        <button
          v-for="option in saleModes"
          :key="option.value"
          type="button"
          class="sale-mode"
          :disabled="busy || disabled || !marketEnabled"
          @click="startAdd(option.value)"
        >
          <b>{{ option.label }}</b>
          <small>{{
            option.value === 'fixed'
              ? '选果、定价，出售指定数量；售完可按原设置重新上架。'
              : '按设定价格持续出售可用库存，库存恢复后自动继续，不中断日常挂机。'
          }}</small>
        </button>
      </div>
    </a-modal>
    <a-modal
      :open="editorOpen"
      :title="editing ? '编辑卖单' : '添加卖单'"
      :footer="null"
      :width="720"
      class="flower-market-surface seller-editor-modal"
      :mask-closable="false"
      :closable="!busy"
      :keyboard="!busy"
      :focus-trigger-after-close="!returningToListings"
      @cancel="closeEditor"
    >
      <div v-if="editorOpen" ref="editor" class="seller-groups group-editor">
        <div class="editor-heading">
          <span class="editor-kicker">出售设置</span>
          <h3>{{ editing ? '编辑出售价组' : '把你的水果带到果市' }}</h3>
          <p class="muted">选好水果，设好价格，预览确认后再发布；交易期间不中断日常挂机。</p>
        </div>
        <nav class="sell-steps" aria-label="卖果步骤">
          <button
            type="button"
            :aria-current="editorStep === 'selection' ? 'step' : undefined"
            @click="goTo('selection')"
          >
            <span>1</span>选择水果
          </button>
          <button
            type="button"
            :aria-current="editorStep === 'pricing' ? 'step' : undefined"
            :disabled="!selectedIds.length"
            @click="goTo('pricing')"
          >
            <span>2</span>设置价格
          </button>
          <button
            type="button"
            :aria-current="editorStep === 'review' ? 'step' : undefined"
            :disabled="!selectedIds.length"
            @click="goTo('review')"
          >
            <span>3</span>预览确认
          </button>
        </nav>
        <div class="sale-modes" role="group" aria-label="出售模式">
          <button
            type="button"
            class="sale-mode"
            aria-label="指定组数"
            :aria-pressed="mode === 'fixed'"
            :disabled="busy || disabled"
            @click="changeMode('fixed')"
          >
            <b>指定组数 <span aria-hidden="true">{{ mode === 'fixed' ? '✓' : '○' }}</span></b>
            <small>选果、定价，出售指定数量</small>
          </button>
          <button
            type="button"
            class="sale-mode"
            aria-label="库存托管"
            :aria-pressed="mode === 'managed'"
            :disabled="busy || disabled"
            @click="changeMode('managed')"
          >
            <b>库存托管 <span aria-hidden="true">{{ mode === 'managed' ? '✓' : '○' }}</span></b>
            <small>按设定价格，持续出售可用库存</small>
          </button>
        </div>
        <p class="muted">
          {{
            mode === 'fixed'
              ? '多选水果后，可为每种水果单独定价，也可统一设置价格。每种出售相同组数，最多 20 组，本批总组数可超过 20。'
              : '只设置水果和价格，按最新库存、今日剩余上架次数及已保存的勾玉补购授权参与匹配。某种水果缺货只暂停该果，离线不公开；条件恢复后自动恢复。'
          }}
        </p>
        <p v-if="previewError" class="market-error" role="alert">{{ previewError }}</p>
        <p v-else-if="!ready" class="muted" role="status">
          预览和发布时会自动重新检查交易条件，已选水果和价格会保留，无需关闭弹窗。
        </p>
        <p v-else-if="settings?.enabled !== true" class="muted">
          当前市场出售已关闭，请先在出售设置中开启后再发布。
        </p>
        <div v-if="unknown || recoveryMessage" class="write-recovery" role="status">
          <p>
            {{ unknown ? '上次操作结果尚未确认，已选水果和价格已保留，请核对后继续。' : recoveryMessage }}
          </p>
          <p v-if="saveFailure && !recoveredSave" class="market-error">{{ saveFailure }}</p>
          <button
            v-if="recoveredSave"
            type="button"
            class="button"
            :disabled="busy || loading || unknown"
            @click="editRecoveredSave"
          >
            编辑匹配卖单
          </button>
          <p v-if="unknown && error" class="market-error" role="alert">{{ error }}</p>
          <button
            v-if="unknown"
            type="button"
            class="button"
            :disabled="busy || loading"
            @click="load"
          >
            {{ loading ? '正在核对…' : '核对上次操作' }}
          </button>
          <button
            v-if="retryRemoval"
            type="button"
            class="button"
            :disabled="busy || loading || unknown"
            @click="retryOriginalRemoval"
          >
            重试原删除
          </button>
        </div>
        <section v-show="editorStep === 'selection'" class="editor-section">
          <h4 ref="selectionHeading" class="step-heading" tabindex="-1">
            <span>1</span>选择要出售的水果
          </h4>
          <FlowerInventoryPicker
            multiple
            v-model:selected-ids="selectedIds"
            :saved-flowers="savedFlowers"
            :allow-unavailable="mode === 'managed'"
            :account-id="accountId"
            :platform="platform"
            :read="readInventory"
            :active="active"
            :disabled="busy || disabled"
            @loaded="inventory = $event"
            :initial-selected-ids="editing?.flowers.map((f) => f.flowerId)"
          />
          <div class="selection-next">
            <span>已选 <b>{{ selectedIds.length }}</b> 种水果</span>
            <button
              type="button"
              class="button primary"
              :disabled="!selectedIds.length"
              @click="goTo('pricing')"
            >
              下一步：设置价格 ↓
            </button>
          </div>
        </section>
        <section v-show="editorStep === 'pricing'" class="editor-section pricing-section">
          <div class="group-heading">
            <h4 ref="pricingHeading" class="step-heading" tabindex="-1">
              <span>2</span>设置每种水果的价格
            </h4>
            <button type="button" class="button back-selection" @click="goTo('selection')">
              继续选果
            </button>
          </div>
          <p class="muted pricing-hint">每张卡片都可单独改价（挂单保底 {{ MIN_LISTING_UNIT_PRICE }} 果贸币/组）。相同价格的水果，也可以先统一设置。</p>
          <div class="group-fields">
            <div class="bulk-price">
              <label class="market-field">
                统一设置价格
                <input
                  aria-label="统一设置每组果贸币"
                  type="number"
                  :min="MIN_LISTING_UNIT_PRICE"
                  max="50000000000"
                  step="1"
                  v-model.number="price"
                  :disabled="busy || disabled"
                />
              </label>
              <button
                type="button"
                class="button"
                :disabled="busy || disabled || !selectedIds.length || !validPrice(price)"
                @click="applyPrice"
              >
                应用到已选水果
              </button>
              <small>点击应用才会覆盖已选价格，之后仍可单独修改。</small>
              <small v-if="!validPrice(price)" class="price-error">
                请输入 {{ MIN_LISTING_UNIT_PRICE }}–50000000000 之间的整数价格（挂单保底 {{ MIN_LISTING_UNIT_PRICE }} 果贸币/组）。
              </small>
              <small v-if="priceNotice" class="price-notice" role="status">{{ priceNotice }}</small>
            </div>
            <div v-if="mode === 'fixed'" class="quantity-setting">
              <label class="market-field">
                每种出售组数
                <input
                  aria-label="每种出售组数"
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  v-model.number="count"
                  :disabled="busy || disabled"
                />
              </label>
              <small>每组 25 个 · 每种 1–20 组</small>
              <small v-if="keepsRemaining">原有水果保留未售数量；新增水果按此组数发布。</small>
            </div>
          </div>
          <div v-if="selectedIds.length" class="selected-flowers">
            <div class="selected-heading">
              <b>已选 {{ selectedIds.length }} 种水果</b><span>逐果定价 · 果贸币 / 组</span>
            </div>
            <ul class="flower-price-list" aria-label="已选水果价格">
              <li v-for="(id, index) in selectedIds" :key="id" class="flower-price-card">
                <div class="flower-card-heading">
                  <span class="flower-order" aria-hidden="true">{{ index + 1 }}</span>
                  <FruitImage :fruit-id="id" :size="28" />
                  <div class="flower-identity">
                    <b class="selected-name">{{ selectedName(id) }}</b>
                    <small>#{{ id }} · 每组 25 个</small>
                  </div>
                  <button
                    type="button"
                    class="remove-flower"
                    :aria-label="'移除所选' + selectedName(id)"
                    :disabled="busy || disabled"
                    @click="selectedIds = selectedIds.filter((value) => value !== id)"
                  >
                    移除
                  </button>
                </div>
                <label class="selected-price">
                  <span>每组价格</span>
                  <span class="price-input-wrap">
                    <input
                      :aria-label="selectedName(id) + '每组果贸币'"
                      type="number"
                      inputmode="numeric"
                      :min="MIN_LISTING_UNIT_PRICE"
                      max="50000000000"
                      step="1"
                      v-model.number="flowerPrices[id]"
                      :aria-invalid="!validPrice(flowerPrices[id])"
                      :disabled="busy || disabled"
                    />
                    <span>果贸币</span>
                  </span>
                </label>
                <small v-if="!validPrice(flowerPrices[id])" class="price-error">
                  请输入 {{ MIN_LISTING_UNIT_PRICE }}–50000000000 之间的整数价格（挂单保底 {{ MIN_LISTING_UNIT_PRICE }} 果贸币/组）。
                </small>
              </li>
            </ul>
            <p class="price-list-end">以上为全部 {{ selectedIds.length }} 种水果，可逐一检查价格。</p>
          </div>
          <p v-else class="price-empty">还没有选择水果，先在上方勾选想出售的水果。</p>
          <div class="group-actions">
            <button type="button" class="button" @click="goTo('selection')">返回选果</button>
            <button
              type="button"
              class="button primary"
              :disabled="!selectedIds.length"
              @click="goTo('review')"
            >
              下一步：预览确认
            </button>
          </div>
        </section>
        <section v-show="editorStep === 'review'" class="editor-section review-section">
          <h4 ref="reviewHeading" class="step-heading" tabindex="-1"><span>3</span>预览并确认</h4>
          <p class="sell-summary">
            {{ mode === 'managed' ? '库存托管' : '指定组数' }} · 已选
            <b>{{ selectedIds.length }}</b> 种水果<span
              v-if="mode === 'fixed' && integerInput(count) && count <= 20"
            >
              ·
              {{
                keepsRemaining
                  ? '保留原水果未售数量'
                  : '每种 ' + count + ' 组，共 ' + selectedIds.length * count + ' 组'
              }}</span
            >
          </p>
          <p class="muted">下一步会列出全部水果和价格，确认后才会发布。</p>
          <label v-if="editing" class="group-enabled">
            <input
              type="checkbox"
              v-model="enabled"
              aria-label="启用此价组"
              :disabled="busy || disabled"
            />
            启用此价组
          </label>
          <p v-if="stockError" class="market-error">{{ stockError }}</p>
          <p v-if="priceSupportError" class="market-error">{{ priceSupportError }}</p>
          <div class="group-actions">
            <button
              type="button"
              class="button primary"
              :disabled="
                !valid ||
                !marketEnabled ||
                (settings?.enabled !== true && (!editing || enabled)) ||
                busy ||
                disabled ||
                unknown ||
                recoveredDraft
              "
              @click="preview"
            >
              {{ busy ? '正在核对交易条件…' : editing ? '预览价组修改' : '预览卖单' }}
            </button>
            <button v-if="editing" type="button" class="button" :disabled="busy" @click="reset">
              取消编辑
            </button>
          </div>
          <p class="muted">
            同一角色最多配置 100 种水果；同一种水果不能重复配置到有效卖单或价组中。密码上架（1 勾玉/组）及补购次数按已保存的出售设置执行。
          </p>
        </section>
      </div>
    </a-modal>
    <a-modal
      :open="!!relistResult"
      title="重新上架结果"
      :footer="null"
      :width="520"
      class="flower-market-surface"
      @cancel="relistResult = null"
    >
      <template v-if="relistResult">
        <p role="status">
          已重新上架 {{ relistResult.listedFlowers }} 种水果，共 {{ relistResult.listedGroups }} 组。
        </p>
        <p class="muted">库存不足的水果保留原设置；已有可售或预留数量不重复补挂。</p>
        <ul class="relist-results">
          <li v-for="row in relistResult.results" :key="row.groupId + ':' + row.flowerId">
            <b>{{ label(row.flowerId, row.flowerName) }}</b> ·
            {{ row.groups > 0 ? '上架 ' + row.groups + ' 组' : '已跳过' }}
            <small v-if="row.reason">{{ row.reason }}</small>
          </li>
        </ul>
        <button type="button" class="button primary" @click="relistResult = null">知道了</button>
      </template>
    </a-modal>
    <a-modal
      class="flower-market-surface"
      :open="confirmOpen"
      title="确认发布卖单"
      :focus-trigger-after-close="!returningToListings"
      ok-text="确认发布"
      :ok-button-props="{ disabled: !marketEnabled || disabled }"
      cancel-text="取消"
      :confirm-loading="busy"
      :closable="!busy"
      :keyboard="!busy"
      :mask-closable="false"
      :cancel-button-props="{ disabled: busy }"
      @ok="save"
      @cancel="confirmOpen = false"
    >
      <p>
        {{ selectedIds.length }} 种水果，按以下各自价格出售{{
          mode === 'fixed'
            ? keepsRemaining
              ? '。原有水果保留当前未售数量，新增水果按每种 ' + count + ' 组发布。'
              : '，每种 ' + count + ' 组，共 ' + selectedIds.length * count + ' 组。'
            : '，按库存托管出售。'
        }}
      </p>
      <ul>
        <li v-for="id in selectedIds" :key="id">
          {{ selectedName(id) }} · 每组 {{ coinText(flowerPrices[id]) }} 果贸币
        </li>
      </ul>
      <p>
        确认后按已保存的角色设置出售，交割期间不中断日常挂机。买家另付游戏金币，密码上架（1 勾玉/组）和补购次数消耗卖家勾玉；果贸币不抵扣游戏费用。
      </p>
      <p
        v-if="
          settings &&
          selectedIds.some(
            (id) => !settings!.usePassword || flowerPrices[id] < settings!.passwordMinPrice,
          )
        "
        class="market-error"
      >
        部分水果按当前价格不使用密码上架，可能被其他玩家截单购买。
      </p>
      <p v-if="submitError" class="market-error" role="alert">{{ submitError }}</p>
      <button v-if="duplicate" class="button" :disabled="busy" @click="showExisting">
        查看我的卖单
      </button>
    </a-modal>
    <a-modal
      class="flower-market-surface"
      :open="!!removing"
      :title="removing && isMixed(removing.id) ? '删除整批出售配置' : '删除出售价组'"
      ok-text="删除"
      cancel-text="取消"
      :confirm-loading="busy"
      :closable="!busy"
      :keyboard="!busy"
      :mask-closable="false"
      :cancel-button-props="{ disabled: busy }"
      @ok="remove"
      @cancel="removing = null"
    >
      <p>删除后该价组的水果停止接单，已确认交割不受影响。报价或交割占用期间需等待处理完成。</p>
      <ul>
        <li v-for="flower in removing?.flowers" :key="flower.flowerId">
          {{ label(flower.flowerId, flower.flowerName) }} · 每组
          {{ coinText(flower.pricePerGroup ?? removing!.pricePerGroup) }} 果贸币
        </li>
      </ul>
      <p v-if="submitError" class="market-error">{{ submitError }}</p>
    </a-modal>
  </section>
</template>
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import FlowerInventoryPicker from './FlowerInventoryPicker.vue'
import {
  MIN_LISTING_UNIT_PRICE,
  coinText,
  integerInput,
  marketData,
  marketError,
  isUnknownWrite,
  type MarketInventory,
} from '../utils/flowerMarket'
import type {
  FlowerSellGroup,
  FlowerRelistResult,
  MarketClient,
  SellerMarketSettings,
} from '../utils/flowerQuote'
import type { PriceHistoryTarget } from '../utils/flowerPriceHistory'
import FruitImage from './FruitImage.vue'

const props = defineProps<{
  accountId: number
  platform?: number
  api: MarketClient
  active: () => boolean
  ready: boolean
  marketEnabled: boolean
  settings: SellerMarketSettings | null
  disabled?: boolean
  check: () => Promise<boolean | undefined>
  name: (id: number, platform?: number) => string
}>()
const emit = defineEmits<{
  changed: []
  busy: [value: boolean]
  existing: []
  history: [target: PriceHistoryTarget]
  listed: [accountId: number, value: boolean]
}>()

const groups = ref<FlowerSellGroup[]>([])
const supportsIndividualPrices = ref(false)
const supportsRelist = ref(false)
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const submitError = ref('')
const previewError = ref('')
const duplicate = ref(false)
const unknown = ref(false)
const saleModes = [
  { value: 'fixed' as const, label: '指定组数' },
  { value: 'managed' as const, label: '库存托管' },
]
const listMode = ref<'fixed' | 'managed'>('fixed')
const addOpen = ref(false)
const editorOpen = ref(false)
const returningToListings = ref(false)
const recoveryMessage = ref('')
const retryRemoval = ref<FlowerSellGroup | null>(null)
type SaveIntent = {
  accountId: number
  mode: 'fixed' | 'managed'
  groupsPerFlower?: number
  enabled: boolean
  flowerPrices: { flowerId: number; pricePerGroup: number }[]
  groupId?: string
  version?: number
}
let pendingSave: SaveIntent | null = null
const recoveredSave = ref<FlowerSellGroup | null>(null)
const saveFailure = ref('')
let pendingRemoval: FlowerSellGroup | null = null
let recoveryTimer: ReturnType<typeof setTimeout> | undefined
let recoveryEpoch = 0
const recoveryDelays = [2_000, 10_000, 30_000]
const editorStep = ref<'selection' | 'pricing' | 'review'>('selection')
const relistResult = ref<FlowerRelistResult | null>(null)
const needsRelist = (group: FlowerSellGroup) =>
  group.mode === 'fixed' && group.flowers.some((f) => f.relistable === true)
const remainingCount = (flower: FlowerSellGroup['flowers'][number]) =>
  typeof flower.remainingGroups === 'number' &&
  Number.isSafeInteger(flower.remainingGroups) &&
  flower.remainingGroups >= 0
    ? flower.remainingGroups
    : null
const soldOut = (group: FlowerSellGroup) =>
  group.mode === 'fixed' &&
  group.flowers.length > 0 &&
  group.flowers.every((f) => remainingCount(f) === 0 && f.reservedGroups === 0)
const relistCandidates = computed(() => groups.value.filter((g) => g.enabled && needsRelist(g)))
const canRelist = computed(
  () =>
    supportsRelist.value &&
    props.marketEnabled &&
    props.settings?.enabled === true &&
    !busy.value &&
    !props.disabled &&
    !unknown.value &&
    !loading.value,
)

const editing = ref<FlowerSellGroup | null>(null)
const removing = ref<FlowerSellGroup | null>(null)
const mode = ref<'fixed' | 'managed'>('fixed')
const price = ref(MIN_LISTING_UNIT_PRICE)
const flowerPrices = ref<Record<number, number>>({})
const count = ref(1)
const enabled = ref(true)
const selectedIds = ref<number[]>([])
const inventory = ref<MarketInventory | null>(null)
const confirmOpen = ref(false)
const editor = ref<HTMLElement | null>(null)
const selectionHeading = ref<HTMLElement | null>(null)
const pricingHeading = ref<HTMLElement | null>(null)
const reviewHeading = ref<HTMLElement | null>(null)
const priceNotice = ref('')
let alive = true
let generation = 0
let editorGeneration = 0
const active = () => alive && props.active()

watch(busy, (value) => emit('busy', value))
watch([() => props.accountId, groups, loading, error], () => {
  emit(
    'listed',
    props.accountId,
    !loading.value &&
      !error.value &&
      groups.value.some(
        (group) =>
          group.accountId === props.accountId &&
          group.enabled &&
          group.flowers.some((flower) => flower.status !== 'closed'),
      ),
  )
})
const validPrice = (value: number) =>
  integerInput(value) && value >= MIN_LISTING_UNIT_PRICE && value <= 50_000_000_000
watch(
  selectedIds,
  (ids) => {
    priceNotice.value = ''
    flowerPrices.value = Object.fromEntries(
      ids.map((id) => [
        id,
        flowerPrices.value[id] ?? (validPrice(price.value) ? price.value : MIN_LISTING_UNIT_PRICE),
      ]),
    )
  },
  { flush: 'sync' },
)
function applyPrice() {
  if (!validPrice(price.value)) return
  flowerPrices.value = Object.fromEntries(selectedIds.value.map((id) => [id, price.value]))
  priceNotice.value = `已将 ${selectedIds.value.length} 种水果设为每组 ${coinText(price.value)} 果贸币。`
}
async function goTo(step: 'selection' | 'pricing' | 'review') {
  editorStep.value = step
  await nextTick()
  const heading = { selection: selectionHeading, pricing: pricingHeading, review: reviewHeading }[
    step
  ].value
  heading?.focus({ preventScroll: true })
  heading?.scrollIntoView({ block: 'start' })
}
const readInventory = (id: number) =>
  props.api.get('/api/flower-market/accounts/' + id + '/inventory', { handleErrorLocally: true })
const savedFlowers = computed(
  () => editing.value?.flowers.map((row) => ({ id: row.flowerId, name: row.flowerName })) ?? [],
)
const label = (id: number, name?: string) =>
  name && !/^(水果|花卉)\s*#\d+$/.test(name) ? name : props.name(id, props.platform)
const selectedName = (id: number) =>
  label(
    id,
    inventory.value?.flowers.find((row) => row.id === id)?.name ||
      savedFlowers.value.find((row) => row.id === id)?.name,
  )
const keepsRemaining = computed(
  () =>
    mode.value === 'fixed' &&
    editing.value?.mode === 'fixed' &&
    count.value === editing.value.groupsPerFlower,
)
const stockError = computed(() =>
  mode.value === 'fixed' &&
  selectedIds.value.some(
    (id) =>
      !(keepsRemaining.value && editing.value?.flowers.some((row) => row.flowerId === id)) &&
      count.value > (inventory.value?.flowers.find((row) => row.id === id)?.maxGroups ?? 0),
  )
    ? '部分所选水果库存不足，请减少每种组数或移除缺货水果。'
    : '',
)
const priceSupportError = computed(() =>
  !supportsIndividualPrices.value &&
  new Set(selectedIds.value.map((id) => flowerPrices.value[id])).size > 1
    ? '当前服务暂不支持每种水果单独定价，请更新后端后刷新价组。'
    : '',
)
const valid = computed(
  () =>
    !!props.accountId &&
    selectedIds.value.length > 0 &&
    selectedIds.value.length <= 100 &&
    selectedIds.value.every((id) => validPrice(flowerPrices.value[id])) &&
    !priceSupportError.value &&
    (mode.value === 'managed' ||
      (integerInput(count.value) && count.value <= 20 && !stockError.value)),
)
const groupSummaries = computed(() =>
  groups.value
    .filter((group) => group.mode === listMode.value)
    .map((group) => {
      const prices = group.flowers.map((flower) =>
        Number(flower.pricePerGroup ?? group.pricePerGroup),
      )
      const low = prices.length ? Math.min(...prices) : Number(group.pricePerGroup)
      const high = prices.length ? Math.max(...prices) : low
      return {
        group,
        shortId: group.id.length > 12 ? group.id.slice(0, 4) + '…' + group.id.slice(-6) : group.id,
        names:
          group.flowers
            .slice(0, 3)
            .map((flower) => label(flower.flowerId, flower.flowerName))
            .join('、') + (group.flowers.length > 3 ? '等' : ''),
        priceText: low === high ? coinText(low) : coinText(low) + '–' + coinText(high),
        available: group.flowers.reduce((sum, flower) => sum + flower.availableGroups, 0),
        reserved: group.flowers.reduce((sum, flower) => sum + flower.reservedGroups, 0),
        remaining: group.flowers.every((f) => remainingCount(f) !== null)
          ? group.flowers.reduce((sum, f) => sum + remainingCount(f)!, 0)
          : null,
      }
    }),
)
function isMixed(id: string) {
  const group = groups.value.find((row) => row.id === id)
  return (
    !!group && new Set(group.flowers.map((f) => f.pricePerGroup ?? group.pricePerGroup)).size > 1
  )
}
function reset() {
  if (!unknown.value && pendingSave) clearSaveRecovery()
  editorGeneration++
  previewError.value = ''
  editorOpen.value = false
  addOpen.value = false
  editorStep.value = 'selection'
  editing.value = null
  selectedIds.value = []
  mode.value = 'fixed'
  count.value = 1
  price.value = MIN_LISTING_UNIT_PRICE
  flowerPrices.value = {}
  enabled.value = true
  confirmOpen.value = false
  duplicate.value = false
  submitError.value = ''
}
function openAdd() {
  if (!props.accountId || busy.value || props.disabled || unknown.value || !props.marketEnabled || !active()) {
    return
  }
  reset()
  returningToListings.value = false
  addOpen.value = true
}
function startAdd(value: 'fixed' | 'managed') {
  if (busy.value || props.disabled || unknown.value || !props.marketEnabled || !active()) return
  reset()
  mode.value = value
  editorOpen.value = true
}
function closeEditor() {
  if (busy.value) return
  reset()
}
function changeMode(value: 'fixed' | 'managed') {
  if (value !== mode.value) {
    mode.value = value
    count.value = 1
    confirmOpen.value = false
  }
}
function stopRecovery() {
  recoveryEpoch++
  if (recoveryTimer !== undefined) clearTimeout(recoveryTimer)
  recoveryTimer = undefined
}
function beginWrite() {
  generation++
  loading.value = false
  stopRecovery()
  recoveryMessage.value = ''
  retryRemoval.value = null
  pendingRemoval = null
  pendingSave = null
  recoveredSave.value = null
  saveFailure.value = ''
}
function matchesSave(group: FlowerSellGroup, intent: SaveIntent) {
  if (
    group.accountId !== intent.accountId ||
    group.mode !== intent.mode ||
    group.enabled !== intent.enabled ||
    (intent.mode === 'fixed' && group.groupsPerFlower !== intent.groupsPerFlower) ||
    group.flowers.length !== intent.flowerPrices.length
  ) {
    return false
  }
  const prices = new Map(
    group.flowers.map((f) => [f.flowerId, Number(f.pricePerGroup ?? group.pricePerGroup)]),
  )
  return (
    prices.size === intent.flowerPrices.length &&
    intent.flowerPrices.every((f) => prices.get(f.flowerId) === f.pricePerGroup)
  )
}
const recoveredDraft = computed(
  () =>
    !!recoveredSave.value &&
    matchesSave(recoveredSave.value, {
      accountId: props.accountId,
      mode: mode.value,
      groupsPerFlower: count.value,
      enabled: editing.value ? enabled.value : true,
      flowerPrices: selectedIds.value.map((flowerId) => ({
        flowerId,
        pricePerGroup: flowerPrices.value[flowerId],
      })),
    }),
)
function clearSaveRecovery() {
  pendingSave = null
  recoveredSave.value = null
  saveFailure.value = ''
  recoveryMessage.value = ''
}
async function editRecoveredSave() {
  if (!recoveredSave.value || busy.value || loading.value || unknown.value || !active()) return
  const current = groups.value.find((row) => row.id === recoveredSave.value?.id)
  if (!current) return
  clearSaveRecovery()
  await edit(current)
}
function scheduleRecovery(attempt = 0) {
  if (!unknown.value || attempt >= recoveryDelays.length) return
  const epoch = recoveryEpoch
  const id = props.accountId
  recoveryTimer = setTimeout(async () => {
    recoveryTimer = undefined
    if (epoch !== recoveryEpoch || id !== props.accountId || !unknown.value || !active() || document.hidden) {
      return
    }
    if (!busy.value && !loading.value) await readGroups()
    if (epoch === recoveryEpoch && id === props.accountId && unknown.value && active()) {
      scheduleRecovery(attempt + 1)
    }
  }, recoveryDelays[attempt])
}
function markUnknown(message: string, group: FlowerSellGroup | null = null) {
  generation++
  loading.value = false
  stopRecovery()
  unknown.value = true
  error.value = message
  pendingRemoval = group
  scheduleRecovery()
}
function reconcileWrite(rows: FlowerSellGroup[]) {
  if (!unknown.value && !pendingRemoval && !pendingSave) return
  if (pendingRemoval) {
    const original = pendingRemoval
    const current = rows.find((row) => row.id === original.id)
    retryRemoval.value = current?.version === original.version ? original : null
    recoveryMessage.value = !current
      ? '原卖单已不在当前价组中，可以继续添加卖单。'
      : retryRemoval.value
        ? '原卖单仍存在且未被修改，可以重试原删除。'
        : '原卖单已发生变化，请在当前卖单中核对后操作。'
    if (!retryRemoval.value) pendingRemoval = null
  } else if (pendingSave) {
    const intent = pendingSave
    const current = intent.groupId ? rows.find((row) => row.id === intent.groupId) : null
    recoveredSave.value =
      rows.find(
        (row) =>
          (!intent.groupId || (row.id === intent.groupId && row.version > intent.version!)) &&
          matchesSave(row, intent),
      ) || null
    recoveryMessage.value = recoveredSave.value
      ? '已找到与本次提交一致的卖单，无需重复发布；如需修改，请编辑匹配卖单。'
      : current && current.version !== intent.version
        ? '原卖单已发生变化，但与本次提交不一致，请核对当前卖单；已选水果和价格已保留。'
        : '最新卖单中尚未查到本次保存结果，不能确认保存成功。已选水果和价格已保留；若再次发布仍失败，请稍后重试或联系管理员。'
  } else {
    recoveryMessage.value = '已重新读取当前卖单，请核对列表中的上架状态。'
  }
  unknown.value = false
  submitError.value = ''
  stopRecovery()
}
function retryOriginalRemoval() {
  const original = retryRemoval.value
  if (
    !original ||
    busy.value ||
    loading.value ||
    unknown.value ||
    !active() ||
    original.accountId !== props.accountId
  ) {
    return
  }
  if (!groups.value.some((row) => row.id === original.id && row.version === original.version)) return
  removing.value = original
}
async function load() {
  stopRecovery()
  await readGroups()
}
async function readGroups() {
  const run = ++generation
  const id = props.accountId
  loading.value = true
  supportsIndividualPrices.value = false
  supportsRelist.value = false
  error.value = ''
  if (!id || !active()) {
    groups.value = []
    loading.value = false
    return
  }
  try {
    const data = marketData<{
      groups: FlowerSellGroup[]
      supportsIndividualPrices?: boolean
      supportsRelist?: boolean
    }>(
      await props.api.get('/api/flower-market/sell-groups', {
        params: { accountId: id },
        handleErrorLocally: true,
        ...(unknown.value ? { timeout: 5_000 } : {}),
      }),
    )
    if (!active() || run !== generation || id !== props.accountId) return
    if (
      !Array.isArray(data.groups) ||
      data.groups.some(
        (row) =>
          row.accountId !== id ||
          typeof row.id !== 'string' ||
          !row.id ||
          !Number.isSafeInteger(row.version) ||
          row.version < 1 ||
          !Array.isArray(row.flowers),
      )
    ) {
      throw new Error('出售价组数据异常，请重新读取')
    }
    groups.value = data.groups
    supportsIndividualPrices.value = data.supportsIndividualPrices === true
    supportsRelist.value = data.supportsRelist === true
    reconcileWrite(data.groups)
  } catch (e) {
    if (active() && run === generation) error.value = marketError(e)
  } finally {
    if (active() && run === generation) loading.value = false
  }
}
async function edit(group: FlowerSellGroup) {
  if (busy.value || props.disabled || unknown.value || !active()) return
  if (pendingSave) clearSaveRecovery()
  editorGeneration++
  previewError.value = ''
  group = groups.value.find((row) => row.id === group.id) || group
  returningToListings.value = false
  editing.value = group
  mode.value = group.mode
  price.value = Number(group.pricePerGroup)
  count.value = group.groupsPerFlower ?? 1
  enabled.value = group.enabled
  flowerPrices.value = Object.fromEntries(
    group.flowers.map((row) => [row.flowerId, Number(row.pricePerGroup ?? group.pricePerGroup)]),
  )
  selectedIds.value = group.flowers.map((row) => row.flowerId)
  submitError.value = ''
  editorStep.value = 'selection'
  editorOpen.value = true
  await nextTick()
  if (active()) editor.value?.scrollIntoView({ block: 'start' })
}
async function preview() {
  if (
    !valid.value ||
    !editorOpen.value ||
    !props.marketEnabled ||
    busy.value ||
    props.disabled ||
    unknown.value ||
    recoveredDraft.value ||
    !active()
  ) {
    return
  }
  const id = props.accountId
  const run = editorGeneration
  const current = () =>
    active() && id === props.accountId && run === editorGeneration && editorOpen.value
  busy.value = true
  previewError.value = ''
  try {
    const passed = await props.check()
    if (!current()) return
    if (!passed) {
      previewError.value = '卖家交易条件暂未通过，请稍后点击预览重试，已选水果和价格已保留。'
      return
    }
    if (!valid.value || !props.marketEnabled || unknown.value || recoveredDraft.value) return
    if (props.settings?.enabled !== true && (!editing.value || enabled.value)) {
      previewError.value = '当前市场出售已关闭，请先在出售设置中开启后再发布。'
      return
    }
    submitError.value = ''
    duplicate.value = false
    confirmOpen.value = true
  } catch (e) {
    if (current()) previewError.value = marketError(e)
  } finally {
    if (active()) busy.value = false
  }
}
async function save() {
  if (
    !confirmOpen.value ||
    !valid.value ||
    !props.marketEnabled ||
    busy.value ||
    props.disabled ||
    !active() ||
    unknown.value ||
    recoveredDraft.value
  ) {
    return
  }
  const id = props.accountId
  const run = editorGeneration
  const current = () => active() && id === props.accountId && run === editorGeneration
  let writeStarted = false
  let submitted: SaveIntent | null = null
  busy.value = true
  submitError.value = ''
  duplicate.value = false
  try {
    const passed = await props.check()
    if (!current() || !confirmOpen.value) return
    if (!passed) {
      submitError.value = '卖家交易条件暂未通过，请稍后点击确认发布重试，已选水果和价格已保留。'
      return
    }
    if (!valid.value || unknown.value || recoveredDraft.value) return
    if (!props.marketEnabled) {
      submitError.value = '果市暂未开放操作，请等待管理员开启。'
      return
    }
    if (props.settings?.enabled !== true && (!editing.value || enabled.value)) {
      submitError.value = '当前市场出售已关闭，请先在出售设置中开启后再发布。'
      return
    }
    const body = {
      accountId: id,
      mode: mode.value,
      flowerIds: [...selectedIds.value],
      pricePerGroup: Math.min(...selectedIds.value.map((fid) => flowerPrices.value[fid])),
      flowerPrices: selectedIds.value.map((flowerId) => ({
        flowerId,
        pricePerGroup: flowerPrices.value[flowerId],
      })),
      ...(mode.value === 'fixed' ? { groupsPerFlower: count.value } : {}),
      ackPasswordCost: true,
      maxAppointCost: 0,
      ...(editing.value ? { version: editing.value.version, enabled: enabled.value } : {}),
    }
    writeStarted = true
    beginWrite()
    submitted = {
      accountId: id,
      mode: body.mode,
      groupsPerFlower: body.groupsPerFlower,
      enabled: body.enabled !== false,
      flowerPrices: body.flowerPrices,
      ...(editing.value ? { groupId: editing.value.id, version: editing.value.version } : {}),
    }
    marketData(
      await (editing.value
        ? props.api.put('/api/flower-market/sell-groups/' + editing.value.id, body, {
            handleErrorLocally: true,
          })
        : props.api.post('/api/flower-market/sell-groups', body, { handleErrorLocally: true })),
    )
    if (current()) {
      clearSaveRecovery()
      listMode.value = mode.value
      reset()
      notice.value = '出售价组已保存。'
      await load()
      emit('changed')
    }
  } catch (e) {
    if (current()) {
      submitError.value = marketError(e)
      duplicate.value = ['LISTING_EXISTS', 'SELL_GROUP_EXISTS', 'FLOWER_ALREADY_LISTED'].includes(
        (e as any)?.response?.data?.code,
      )
      if (writeStarted && isUnknownWrite(e)) {
        confirmOpen.value = false
        pendingSave = submitted
        saveFailure.value = '上次发布返回：' + marketError(e)
        markUnknown('保存结果未确认，正在尝试核对；也可点击“核对上次操作”。')
      } else if (writeStarted) pendingSave = null
    }
  } finally {
    if (active()) busy.value = false
  }
}
async function relist(targets: FlowerSellGroup[]) {
  if (!canRelist.value || !active() || !targets.length) return
  const id = props.accountId
  const selected = targets.map((g) => ({ id: g.id, version: g.version }))
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    beginWrite()
    const result = marketData<FlowerRelistResult>(
      await props.api.post(
        '/api/flower-market/sell-groups/relist',
        { accountId: id, groups: selected },
        { handleErrorLocally: true },
      ),
    )
    if (!active() || id !== props.accountId) return
    if (result.accountId !== id || !Array.isArray(result.results)) {
      throw new Error('重新上架结果异常，请刷新卖单核对')
    }
    relistResult.value = result
    await load()
    emit('changed')
  } catch (cause) {
    if (active() && id === props.accountId) {
      if (isUnknownWrite(cause)) markUnknown('重新上架结果未确认，请核对后继续，勿重复提交。')
      else error.value = marketError(cause)
    }
  } finally {
    if (active()) busy.value = false
  }
}
async function remove() {
  const group = removing.value
  if (!group || group.accountId !== props.accountId || busy.value || unknown.value || !active()) {
    return
  }
  const id = props.accountId
  busy.value = true
  submitError.value = ''
  try {
    beginWrite()
    marketData(
      await props.api.delete('/api/flower-market/sell-groups/' + group.id, {
        params: { version: group.version },
        handleErrorLocally: true,
      }),
    )
    if (active() && id === props.accountId) {
      removing.value = null
      if (editing.value?.id === group.id) reset()
      notice.value = '出售价组已删除。'
      await load()
      emit('changed')
    }
  } catch (e) {
    if (active() && id === props.accountId) {
      submitError.value = marketError(e)
      if (isUnknownWrite(e)) {
        removing.value = null
        markUnknown('删除结果未确认，正在尝试核对原卖单。', group)
      }
    }
  } finally {
    if (active()) busy.value = false
  }
}
async function showExisting() {
  returningToListings.value = true
  listMode.value = mode.value
  closeEditor()
  confirmOpen.value = false
  duplicate.value = false
  await load()
  if (active()) emit('existing')
}
watch(
  () => props.accountId,
  () => {
    reset()
    groups.value = []
    unknown.value = false
    stopRecovery()
    pendingRemoval = null
    pendingSave = null
    recoveredSave.value = null
    saveFailure.value = ''
    retryRemoval.value = null
    removing.value = null
    recoveryMessage.value = ''
    notice.value = ''
    relistResult.value = null
    listMode.value = 'fixed'
    void load()
  },
  { immediate: true },
)
watch(removing, () => {
  submitError.value = ''
})
onBeforeUnmount(() => {
  alive = false
  generation++
  stopRecovery()
  emit('busy', false)
})
defineExpose({ refresh: load })
</script>
<style scoped>
.seller-groups { grid-column: 1 / -1; min-width: 0; color: var(--market-forest, #173e33); font-size: 13px; line-height: 1.6; }
.group-heading, .group-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.write-recovery { margin: 12px 0; padding: 12px; border: 1px solid var(--market-jade, #007f58); border-radius: 9px; overflow-wrap: anywhere; }
.write-recovery p { margin: 0 0 8px; }
.write-recovery p:last-child { margin-bottom: 0; }
.group-heading { justify-content: space-between; margin: 0 0 10px; }
.group-heading h3 { flex: 1; min-width: 0; margin: 0; font-size: 17px; font-weight: 650; }
.seller-groups .button { min-height: 35px; padding: 7px 12px; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 15%, transparent); border-radius: 9px; background: var(--market-paper, #fcfffd); color: var(--market-jade, #007f58); box-shadow: none; font-size: 12px; line-height: 1.45; transition: background-color .14s, color .14s; }
.seller-groups .button:hover:not(:disabled) { background: var(--market-mint, #e4f8ec); }
.seller-groups .button.primary { background: var(--market-jade, #007f58); color: #fff; border-color: var(--market-jade, #007f58); box-shadow: 0 2px 0 color-mix(in srgb, var(--market-jade, #007f58) 80%, #000); }
.seller-groups .button.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--market-jade, #007f58) 90%, #000); }
.seller-groups .muted { color: var(--market-muted, #62786c); font-size: 12px; line-height: 1.65; overflow-wrap: anywhere; }
.seller-groups > .muted { margin: 0 0 12px; }
.seller-groups .market-error { font-size: 12px; line-height: 1.65; overflow-wrap: anywhere; }
.seller-mode-tabs { display: inline-flex; flex-wrap: wrap; gap: 3px; margin: 2px 0 12px; padding: 3px; border-radius: 9px; background: var(--market-mint, #e4f8ec); }
.seller-mode-tabs .button { min-height: 31px; padding: 5px 12px; border: 0; border-radius: 7px; background: transparent; color: var(--market-muted, #62786c); font-size: 12px; }
.seller-mode-tabs .button[aria-selected='true'] { color: var(--market-forest, #173e33); background: var(--market-paper, #fcfffd); box-shadow: 0 1px 4px #173e330a; font-weight: 600; }
.relist-toolbar { gap: 7px 14px; margin: 0 0 12px; }
.relist-toolbar small { flex: 1; min-width: 180px; }
.relist-toolbar .button { flex: 0 0 auto; padding-right: 0; border: 0; background: transparent; font-size: 12px; }
.compact-sell-groups { display: grid; gap: 12px; margin-bottom: 17px; }
.sell-group-card { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 12px; min-width: 0; padding: 15px 16px 11px; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 14%, transparent); border-radius: 12px; background: var(--market-paper, #fcfffd); }
.compact-group-heading { grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 12px; }
.group-title { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 8px; min-width: 0; }
.group-title > b { color: var(--market-muted, #62786c); font-size: 11px; font-weight: 500; overflow-wrap: anywhere; }
.group-mode { color: var(--market-muted, #62786c); font-size: 11px; }
.group-state { flex: 0 0 auto; padding: 2px 7px; border-radius: 5px; background: var(--market-mint, #e4f8ec); color: var(--market-jade, #007f58); font-size: 11px; white-space: nowrap; }
.group-state.is-sold { background: #fff4dd; color: #92651c; }
.group-state.paused { color: var(--market-muted, #62786c); background: #edf0ee; }
.group-overview { grid-column: 1 / -1; display: flex; align-items: center; gap: 13px; min-width: 0; padding-bottom: 11px; }
.group-artwork { display: flex; align-items: center; flex-shrink: 0; padding-left: 10px; }
.group-artwork :deep(.fruit-image) { margin-left: -10px; }
.group-overview-copy { flex: 1; min-width: 0; }
.group-flower-preview { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 7px; margin: 0 0 4px; }
.group-flower-preview > span { min-width: 0; color: var(--market-forest, #173e33); font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.group-flower-preview > small { color: var(--market-muted, #62786c); font-size: 11px; }
.group-brief { display: flex; align-items: baseline; flex-wrap: wrap; gap: 3px 13px; margin: 0; font-size: 12px; font-variant-numeric: tabular-nums; }
.group-brief > b { color: var(--market-jade, #007f58); font-size: 13px; font-weight: 600; }
.group-brief > span { color: var(--market-muted, #62786c); }
.sell-group-card > .muted, .relist-hint { grid-column: 1 / -1; margin: 0 0 10px; }
.relist-hint { padding: 7px 9px; border-radius: 6px; background: #fff8e9; color: #92651c; font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
.group-details { min-width: 0; padding-top: 8px; border-top: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 10%, transparent); }
.group-details[open] { grid-column: 1 / -1; }
.group-details > summary { width: fit-content; padding: 4px 0; color: var(--market-jade, #007f58); font-size: 12px; cursor: pointer; }
.group-details .details-open, .group-details[open] .details-closed { display: none; }
.group-details[open] .details-open { display: inline; }
.compact-group-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: start; gap: 3px 12px; padding-top: 8px; border-top: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 10%, transparent); }
.group-details[open] + .compact-group-actions { grid-column: 1 / -1; border-top: 0; }
.seller-groups .compact-group-actions .button { min-height: 29px; padding: 4px 0; border: 0; border-radius: 4px; background: transparent; font-size: 12px; }
.seller-groups .compact-group-actions .button:last-child { color: var(--market-muted, #62786c); }
.group-full-id { margin: 10px 0 5px; color: var(--market-muted, #62786c); font-size: 11px; overflow-wrap: anywhere; }
.group-flowers { margin: 10px 0 0; padding: 0; list-style: none; }
.group-flowers li { padding: 11px 0; border-top: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 10%, transparent); color: var(--market-muted, #62786c); font-size: 12px; overflow-wrap: anywhere; }
.group-flower-line { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 5px 12px; margin-bottom: 3px; }
.group-flower-name { display: inline-flex; align-items: center; gap: 7px; min-width: 0; color: var(--market-forest, #173e33); font-size: 13px; overflow-wrap: anywhere; }
.group-flower-line > span { color: var(--market-jade, #007f58); font-variant-numeric: tabular-nums; }
.group-flowers small { display: block; margin-top: 2px; line-height: 1.6; }
.group-editor { margin: 0; padding: 0; border: 0; }
.editor-heading h3 { margin: 0 0 5px; color: var(--market-forest, #173e33); font-size: 17px; }
.editor-heading p { margin: 0 0 15px; }
.editor-kicker { display: none; }
.sell-steps { display: flex; gap: 5px; margin: 0 0 15px; padding: 4px; border-radius: 9px; background: var(--market-mint, #e4f8ec); }
.sell-steps button { display: flex; flex: 1; justify-content: center; align-items: center; gap: 7px; min-width: 0; min-height: 37px; padding: 6px 8px; border: 0; border-radius: 7px; background: transparent; color: var(--market-muted, #62786c); font: inherit; font-size: 12px; cursor: pointer; }
.sell-steps button[aria-current='step'] { background: var(--market-paper, #fcfffd); color: var(--market-jade, #007f58); font-weight: 600; }
.sell-steps span, .step-heading > span { display: inline-grid; place-items: center; flex-shrink: 0; width: 21px; height: 21px; border-radius: 50%; background: #d9ebe0; color: var(--market-jade, #007f58); font-size: 11px; }
.sale-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 11px; }
.sale-mode { min-width: 0; padding: 13px 14px; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 17%, transparent); border-radius: 10px; background: var(--market-paper, #fcfffd); color: var(--market-forest, #173e33); text-align: left; font: inherit; cursor: pointer; transition: border-color .14s, background-color .14s; }
.sale-mode[aria-pressed='true'] { border-color: var(--market-jade, #007f58); background: var(--market-mint, #e4f8ec); box-shadow: inset 0 0 0 1px var(--market-jade, #007f58); }
.sale-mode b { display: flex; justify-content: space-between; gap: 5px; font-size: 14px; font-weight: 600; }
.sale-mode small { display: block; margin-top: 5px; color: var(--market-muted, #62786c); font-size: 12px; line-height: 1.6; }
.add-sale-modes { grid-template-columns: 1fr; margin: 0; }
.add-sale-modes .sale-mode { padding: 17px; }
.add-sale-modes .sale-mode:hover:not(:disabled) { border-color: var(--market-jade, #007f58); background: var(--market-mint, #e4f8ec); }
.editor-section { min-width: 0; margin-top: 17px; padding-top: 17px; border-top: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 12%, transparent); }
.step-heading { display: flex; align-items: center; gap: 8px; margin: 0 0 14px; font-size: 15px; color: var(--market-forest, #173e33); scroll-margin-top: 35px; }
.step-heading > span { background: var(--market-forest, #173e33); color: #fff; }
.selection-next { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 9px; margin: 14px 0 0; padding: 12px 13px; border-radius: 9px; background: var(--market-mint, #e4f8ec); font-size: 12px; }
.selection-next b { color: var(--market-jade, #007f58); font-size: 17px; }
.pricing-section .step-heading { margin-bottom: 0; }
.pricing-hint { margin: 8px 0 12px; }
.group-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 12px 0 17px; }
.bulk-price, .quantity-setting { min-width: 0; padding: 13px; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 10%, transparent); border-radius: 9px; background: color-mix(in srgb, var(--market-mint, #e4f8ec) 35%, var(--market-paper, #fcfffd)); }
.seller-groups .group-fields .market-field { display: grid; gap: 7px; min-width: 0; margin: 0; font-size: 12px; }
.seller-groups .group-fields input { box-sizing: border-box; width: 100%; min-width: 0; min-height: 39px; margin: 0; padding: 8px 10px; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 19%, transparent); border-radius: 9px; background: var(--market-paper, #fcfffd); color: var(--market-forest, #173e33); font-size: 15px; font-variant-numeric: tabular-nums; }
.bulk-price .button { width: 100%; margin-top: 9px; }
.group-fields small { display: block; margin-top: 7px; color: var(--market-muted, #62786c); font-size: 11px; line-height: 1.6; }
.price-notice { color: var(--market-jade, #007f58) !important; }
.selected-flowers { margin-top: 15px; }
.selected-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 5px; font-size: 13px; }
.selected-heading > span { color: var(--market-muted, #62786c); font-size: 11px; }
.flower-price-list { display: block; margin: 10px 0; padding: 0; list-style: none; border: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 14%, transparent); border-radius: 10px; background: var(--market-paper, #fcfffd); }
.flower-price-card { min-width: 0; padding: 13px 14px; border-bottom: 1px solid color-mix(in srgb, var(--market-forest, #173e33) 11%, transparent); }
.flower-price-card:last-child { border-bottom: 0; }
.flower-card-heading { display: flex; align-items: center; gap: 9px; }
.flower-order { flex: 0 0 18px; color: var(--market-muted, #62786c); font-size: 11px; font-variant-numeric: tabular-nums; text-align: center; }
.flower-identity { flex: 1; min-width: 0; }
.selected-name { display: block; color: var(--market-forest, #173e33); font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.flower-identity small { display: block; margin-top: 2px; color: var(--market-muted, #62786c); font-size: 11px; }
.remove-flower { flex-shrink: 0; padding: 6px 0 6px 8px; border: 0; background: transparent; color: var(--market-muted, #62786c); font: inherit; font-size: 12px; cursor: pointer; }
.remove-flower:hover { color: var(--market-seal, #b84061); }
.seller-groups .selected-price { display: flex; align-items: center; justify-content: flex-end; gap: 10px; min-width: 0; margin: 9px 0 0; padding: 0; font-size: 12px; }
.price-input-wrap { display: flex; align-items: center; gap: 7px; width: 159px; max-width: 100%; }
.seller-groups .price-input-wrap input { box-sizing: border-box; width: 122px; flex: 1; min-width: 0; min-height: 37px; margin: 0; padding: 7px 10px; border: 1px solid color-mix(in srgb, var(--market-jade, #007f58) 30%, transparent); border-radius: 9px; background: var(--market-paper, #fcfffd); color: var(--market-forest, #173e33); font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; }
.price-input-wrap > span { flex-shrink: 0; color: var(--market-muted, #62786c); font-size: 11px; }
.price-error { display: block; margin-top: 7px; color: var(--market-seal, #b84061); font-size: 12px; }
.price-list-end { margin: 13px 0 0; color: var(--market-muted, #62786c); font-size: 11px; text-align: center; }
.price-empty { padding: 24px 14px; border-radius: 9px; background: var(--market-mint, #e4f8ec); color: var(--market-muted, #62786c); text-align: center; }
.group-enabled { display: flex !important; align-items: center; gap: 8px !important; margin: 12px 0; font-size: 12px; }
.group-enabled input { width: 18px !important; height: 18px; accent-color: var(--market-jade, #007f58); }
.review-section { padding: 16px; border: 1px solid color-mix(in srgb, var(--market-jade, #007f58) 16%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--market-mint, #e4f8ec) 45%, var(--market-paper, #fcfffd)); }
.review-section .group-actions { margin: 14px 0; }
.review-section .button.primary { min-width: 150px; }
.sell-summary { margin: 10px 0 0; }
.group-actions .button { white-space: normal; }
.relist-results { padding-left: 20px; max-height: 50vh; overflow: auto; }
.relist-results li { padding: 8px 0; overflow-wrap: anywhere; }
.relist-results small { display: block; color: var(--market-muted, #62786c); }
.seller-groups ul { overflow-wrap: anywhere; }
.seller-groups button:disabled, .sale-mode:disabled { cursor: not-allowed; opacity: .5; }
.seller-groups :is(button, input, summary):focus-visible, .sale-mode:focus-visible, .step-heading:focus-visible { outline: 2px solid var(--market-jade, #007f58); outline-offset: 3px; }
:global(.seller-editor-modal .ant-modal-body) { max-height: calc(100dvh - 160px); overflow-y: auto; overscroll-behavior-y: contain; }
@media (max-width: 600px) {
  .group-heading { gap: 7px; }
  .group-heading h3 { font-size: 15px; }
  .seller-groups .button { padding: 6px 10px; }
  .sell-group-card { gap: 0 8px; padding: 13px 12px 10px; }
  .group-artwork { padding-left: 15px; }
  .group-artwork :deep(.fruit-image) { margin-left: -15px; }
  .group-overview { gap: 10px; }
  .group-flower-preview > span { font-size: 13px; }
  .group-brief { gap: 3px 8px; font-size: 11px; }
  .group-brief > b { font-size: 12px; }
  .compact-group-actions { gap: 3px 10px; }
  .seller-groups .compact-group-actions .button, .group-details > summary { font-size: 11px; }
  .relist-toolbar small { flex-basis: 100%; min-width: 0; font-size: 11px; }
  .relist-toolbar .button { margin-left: auto; padding: 2px 0; min-height: 29px; }
  .group-fields { grid-template-columns: 1fr; gap: 10px; }
  .bulk-price { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 9px; }
  .bulk-price .button { align-self: end; width: auto; min-height: 39px; margin: 0; padding: 6px 9px; font-size: 11px; }
  .bulk-price small { grid-column: 1 / -1; }
  .sale-mode { padding: 11px; }
  .sale-mode b { font-size: 13px; }
  .sale-mode small { font-size: 11px; }
  .flower-price-card { padding: 12px; }
}
@media (max-width: 420px) {
  .compact-group-heading { align-items: flex-start; }
  .group-title { gap: 1px 5px; }
  .group-title > b, .group-mode { font-size: 10px; }
  .group-state { font-size: 10px; }
  .sell-group-card { grid-template-columns: 1fr; }
  .compact-group-actions { grid-column: 1; justify-content: flex-start; gap: 4px 14px; padding-top: 1px; border-top: 0; }
  .seller-groups .compact-group-actions .button { min-height: 32px; font-size: 12px; }
  .group-overview { align-items: flex-start; }
  .group-artwork { padding-left: 20px; }
  .group-artwork :deep(.fruit-image) { margin-left: -20px; }
  .group-flower-preview > span { font-size: 13px; }
  .sell-steps { gap: 2px; padding: 3px; }
  .sell-steps button { gap: 4px; padding: 5px 3px; font-size: 11px; }
  .sell-steps span { width: 18px; height: 18px; font-size: 10px; }
  .sale-modes { gap: 8px; }
  .sale-mode { padding: 10px; }
  .editor-heading h3 { font-size: 16px; }
  .step-heading { font-size: 14px; }
  .selection-next { padding: 11px; }
  .selection-next .button { font-size: 12px; }
  .flower-card-heading { gap: 7px; }
  .flower-order { flex-basis: 12px; font-size: 10px; }
  .selected-name { font-size: 13px; }
  .seller-groups .selected-price { justify-content: space-between; }
  .price-input-wrap { width: 145px; }
  .review-section { padding: 13px; }
  .review-section .button.primary { flex: 1; }
  :global(.seller-editor-modal) { top: 16px; padding-bottom: 16px; }
  :global(.seller-editor-modal .ant-modal-body) { max-height: calc(100dvh - 110px); }
}
@media (prefers-reduced-motion: reduce) {
  .seller-groups .button, .sale-mode { transition: none; }
}
</style>
