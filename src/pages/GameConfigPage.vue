<template>
  <div class="game-config-page">
    <!-- 导航栏 -->
    <a-affix :offset-top="0" class="z-20">
      <TopNavBar
        title="游戏配置"
        :showBackButton="true"
        :showBalance="false"
        @back="$router.push('/')"
      >
        <template #right-prefix>
          <Space>
            <a-button :disabled="loading || !configLoaded" @click="openConfigShare">分享/导入</a-button>
            <a-button
              @click="onSave"
              class="save-button"
              :disabled="loading || !configLoaded || importConfigLoading"
              type="primary"
            >
              保存
            </a-button>
          </Space>
        </template>
      </TopNavBar>
    </a-affix>

    <!-- 配置容器 -->
    <div class="config-container">
      <!-- 标签页导航 -->
      <a-affix :offset-top="56">
        <div class="tabs-container bg-white pt-2!">
          <a-tabs v-model:activeKey="activeTab">
            <a-tab-pane v-for="tab in tabs" :key="tab"><template #tab><span>{{ tab }}<button v-if="missingTabCounts[tab]" type="button" class="config-missing-tab-count" :aria-label="'未设置 ' + missingTabCounts[tab] + ' 项，点击定位'" :disabled="loading || importConfigLoading" @click.stop="goToFirstMissingConfig(tab)">{{ missingTabCounts[tab] }}</button></span></template></a-tab-pane>
          </a-tabs>
          <ConfigModuleSearch :key="accountId" :sections="configFieldSections" :active="activeTab" :disabled="loading || importConfigLoading" :tabs="tabs"
            @jump="activeTab = $event.tab" />
        </div>
      </a-affix>

      <!-- 配置内容 -->

      <div v-if="missingConfigFields.length" class="config-missing-summary">
        <button type="button" :disabled="loading || importConfigLoading" @click="goToFirstMissingConfig()">未设置 {{ missingConfigFields.length }} 项 · 点击定位</button>
        <span>红点项当前显示默认值，修改后红点消失，需保存才生效。</span>
      </div>
<div class="config-main">
        <!-- 加载状态 -->
        <div
          v-if="loading"
          class="loading-container"
          @touchmove.stop.prevent
          @mousewheel.stop.prevent
        >
          <a-spin size="large">
            <template #indicator>
              <div class="loading-indicator">
                <div class="loading-spinner"></div>
              </div>
            </template>
          </a-spin>
        </div>

        <!-- 配置表单 -->
        <Form
          v-if="configLoaded"
          ref="formRef"
          :model="config"
          :rules="formRules"
          layout="horizontal"
          :label-col="{ span: 8 }"
          :wrapper-col="{ span: 16 }"
        >
          <!-- 基础设置 -->
          <div v-if="activeTab === '基础'" class="config-section">
            <Divider orientation="left">基础设置</Divider>
            <CustomFormItem
              label="礼仪分监控"
              name="basic.reputation.enabled"
              tooltip="每10分钟检查礼仪分，低于阈值时自动停止所有任务"
            >
              <Switch v-model:checked="config.basic.reputation.enabled" />
            </CustomFormItem>
            <CustomFormItem
              label="礼仪分阈值"
              name="basic.reputation.threshold"
              tooltip="礼仪分低于此值时停止所有任务"
              v-if="config.basic.reputation.enabled"
            >
              <custom-input-number
                v-model:value="config.basic.reputation.threshold"
                :min="0"
                :max="100"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>
            <CustomFormItem
              label="道具日志"
              name="basic.debug"
              tooltip="开启后显示背包道具的增加和消耗详情"
            >
              <Switch v-model:checked="config.basic.debug" />
            </CustomFormItem>
            <CustomFormItem
              label="重连间隔"
              name="basic.reconnectInterval"
              tooltip="自动顶号间隔，建议设置为 5 分钟"
            >
              <CustomInputNumber
                :value="Math.round(config.basic.reconnectInterval / 60000)"
                @change="
                  (value: number) =>
                    (config.basic.reconnectInterval =
                      (typeof value === 'number' ? value : 5) * 60000)
                "
                :min="1"
                :step="1"
                suffix="分钟"
                class="w-42! sm:w-48!"
              >
                <template #addonAfter>分钟</template>
              </CustomInputNumber>
            </CustomFormItem>
            <Divider orientation="left">任务配置</Divider>

            <CustomFormItem
              label="每日任务"
              name="basic.task.daily"
              tooltip="自动领取每日任务完成奖励，阶段宝箱奖励"
            >
              <Switch v-model:checked="config.basic.task.daily" />
            </CustomFormItem>

            <CustomFormItem
              label="每周任务"
              name="basic.task.weekly"
              tooltip="自动领取每周任务完成奖励"
            >
              <Switch v-model:checked="config.basic.task.weekly" />
            </CustomFormItem>

            <CustomFormItem
              label="主线任务"
              name="basic.task.main"
              tooltip="自动领取主线任务完成奖励"
            >
              <Switch v-model:checked="config.basic.task.main" />
            </CustomFormItem>
            <CustomFormItem label="主线剧情" name="basic.task.story" tooltip="自动解锁主线剧情">
              <Switch v-model:checked="config.basic.task.story" />
            </CustomFormItem>
            <CustomFormItem
              label="花坊悬赏"
              name="basic.task.achieve"
              tooltip="自动领取花坊悬赏完成奖励"
            >
              <Switch v-model:checked="config.basic.task.achieve" />
            </CustomFormItem>
            <Divider orientation="left">仓库道具</Divider>
            <CustomFormItem
              label="开材料"
              name="basic.bag.openMaterials"
              tooltip="自动打开随机药剂、随机肥料、随机土壤、随机培育材料和日常宝箱。每60秒检查，每类每轮最多99个，余量后续继续开启。"
            >
              <Switch v-model:checked="config.basic.bag.openMaterials" />
            </CustomFormItem>

            <Divider orientation="left">邮件配置</Divider>
            <CustomFormItem label="自动领取" name="basic.mail" tooltip="自动领取邮件奖励">
              <Switch v-model:checked="config.basic.mail" />
            </CustomFormItem>

            <Divider orientation="left">福利配置</Divider>
            <CustomFormItem
              label="平台奖励"
              name="basic.benefit.platformRwd"
              tooltip="自动领取抖音关注、侧边栏、桌面及快手、淘宝平台奖励，并汇总获得的物品"
            >
              <Switch v-model:checked="config.basic.benefit.platformRwd" />
            </CustomFormItem>
            <CustomFormItem
              label="双倍金币"
              name="basic.benefit.buff"
              tooltip="每4小时自动看视频领取双倍金币福利"
            >
              <Switch v-model:checked="config.basic.benefit.buff" />
            </CustomFormItem>
            <CustomFormItem
              label="福利宝箱"
              name="basic.benefit.box"
              tooltip="每1小时自动开启福利宝箱"
            >
              <Switch v-model:checked="config.basic.benefit.box" />
            </CustomFormItem>
            <CustomFormItem
              label="分享奖励"
              name="basic.benefit.shareRwd"
              tooltip="当制作了新果艺、培育了新水果或升级时自动分享，领取分享奖励"
            >
              <Switch v-model:checked="config.basic.benefit.shareRwd" />
            </CustomFormItem>
            <CustomFormItem
              label="防骗宝箱"
              name="basic.benefit.antiScamBox"
              tooltip="每天自动签到并领取防骗宝箱奖励"
            >
              <Switch v-model:checked="config.basic.benefit.antiScamBox" />
            </CustomFormItem>

            <Divider orientation="left">每日祈愿</Divider>
            <CustomFormItem label="自动祈愿" name="basic.sign.daily">
              <Switch v-model:checked="config.basic.sign.daily" />
            </CustomFormItem>
            <CustomFormItem label="自动补签" name="basic.sign.patch">
              <Switch v-model:checked="config.basic.sign.patch" />
            </CustomFormItem>
            <Divider orientation="left">珍珠配置</Divider>

            <CustomFormItem
              label="免费珍珠"
              name="basic.pearl.freePearl"
              tooltip="自动看视频领取免费珍珠"
            >
              <Switch v-model:checked="config.basic.pearl.freePearl" />
            </CustomFormItem>
            <CustomFormItem label="雇佣劳工" name="basic.pearl.autoHire" tooltip="自动雇佣劳工">
              <Switch v-model:checked="config.basic.pearl.autoHire" />
            </CustomFormItem>

            <CustomFormItem
              label="等级限制"
              name="basic.pearl.maxHireLevel"
              tooltip="只雇佣等级<=此值的用户，0表示不限制"
              v-if="config.basic.pearl.autoHire"
            >
              <CustomInputNumber
                v-model:value="config.basic.pearl.maxHireLevel"
                :min="0"
                :max="100"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>
            <CustomFormItem
              label="雇佣券上限"
              name="basic.pearl.maxHireTicketUsage"
              tooltip="当日最大可以使用的雇佣券数量, 比如设置10张，则今天用了10张后就不会再用了。为0则不限制，看不懂的请无脑填0。"
              v-if="config.basic.pearl.autoHire"
            >
              <CustomInputNumber
                v-model:value="config.basic.pearl.maxHireTicketUsage"
                :min="0"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>
            <CustomFormItem label="自动开珍珠" name="basic.pearl.autoPearlDraw">
              <Switch v-model:checked="config.basic.pearl.autoPearlDraw" />
            </CustomFormItem>
            <CustomFormItem
              label="开启防身"
              name="basic.pearl.protectEnabled"
              tooltip="开启后别人雇佣自己会消耗防身符"
            >
              <Switch v-model:checked="config.basic.pearl.protectEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="买雇佣书"
              name="basic.pearl.autoBuyHireTicket"
              tooltip="雇佣书不足时自动购买"
            >
              <Switch
                :checked="config.basic.pearl.autoBuyHireTicket"
                @change="
                  (enabled: boolean) =>
                    handleDiamondCostSwitchChange('basic.pearl.autoBuyHireTicket', enabled)
                "
              />
            </CustomFormItem>
            <CustomFormItem
              label="勾玉上限"
              name="basic.pearl.maxSpendDmd"
              tooltip="购买雇佣书消耗最大勾玉"
              v-if="config.basic.pearl.autoBuyHireTicket"
            >
              <CustomInputNumber
                v-model:value="config.basic.pearl.maxSpendDmd"
                :min="0"
                :step="25"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>

            <Divider orientation="left">商城购买</Divider>
            <CustomFormItem
              label="视频礼包"
              name="basic.shop.videoFreeGift"
              tooltip="自动观看视频领取礼包商城免费礼包"
            >
              <Switch v-model:checked="config.basic.shop.videoFreeGift" />
            </CustomFormItem>
            <CustomFormItem
              label="材料商店"
              name="basic.shop.cultivateShop.autoBuy"
              tooltip="自动买光材料商店所有耗材，自动刷新"
            >
              <Switch v-model:checked="config.basic.shop.cultivateShop.autoBuy" />
            </CustomFormItem>
            <CustomFormItem
              label="金币上限"
              name="basic.shop.cultivateShop.maxSpendGold"
              tooltip="材料商店花费金币上限，0则不限制"
              v-if="config.basic.shop.cultivateShop.autoBuy"
            >
              <CustomInputNumber
                v-model:value="config.basic.shop.cultivateShop.maxSpendGold"
                :min="0"
                :step="100000"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>

            <Divider orientation="left">百果园</Divider>
            <CustomFormItem
              label="百果园"
              name="basic.shop.floralShop.enabled"
              tooltip="开启后自动领取已完成的百果园悬赏，并按设置兑换水果或赏味拍档"
            >
              <Switch v-model:checked="config.basic.shop.floralShop.enabled" />
            </CustomFormItem>
            <template v-if="config.basic.shop.floralShop.enabled">
              <CustomFormItem
                label="领取悬赏"
                name="basic.shop.floralShop.claimTasks"
                tooltip="自动领取所有已经达成的百果园悬赏奖励"
              >
                <Switch v-model:checked="config.basic.shop.floralShop.claimTasks" />
              </CustomFormItem>
              <CustomFormItem
                label="兑换商品"
                name="basic.shop.floralShop.itemIds"
                tooltip="选择要用百果券兑换的水果或赏味拍档，已经兑换过的商品自动跳过"
              >
                <a-select
                  v-model:value="config.basic.shop.floralShop.itemIds"
                  mode="multiple"
                  :options="floralShopAllOptions"
                  placeholder="请选择要兑换的商品"
                  allow-clear
                  class="w-72! sm:w-96!"
                  :max-tag-count="5"
                />
              </CustomFormItem>
            </template>

            <Divider orientation="left">随机事件</Divider>
            <CustomFormItem label="自动处理" name="basic.randomEvent" tooltip="自动处理随机事件">
              <Switch v-model:checked="config.basic.randomEvent" />
            </CustomFormItem>

            <div class="pet-settings">
              <Divider orientation="left">宠物狗狗</Divider>
              <CustomFormItem label="宠物总开关" name="basic.feedCat.enabled" tooltip="25级解锁；每60秒检查一次宠物状态">
                <Switch v-model:checked="config.basic.feedCat.enabled" />
              </CustomFormItem>

              <template v-if="config.basic.feedCat.enabled">
                <CustomFormItem label="首次宠物指引" name="basic.feedCat.autoGuide" tooltip="自动保存首次宠物教学，避免每次上线重复出现指引">
                  <Switch v-model:checked="config.basic.feedCat.autoGuide" />
                </CustomFormItem>
                <CustomFormItem label="自动找回与处理事件" name="basic.feedCat.autoRecall" tooltip="免费处理走失和特殊事件；普通外出等待自然返回，不花勾玉召回">
                  <Switch v-model:checked="config.basic.feedCat.autoRecall" />
                </CustomFormItem>
                <CustomFormItem label="自动购买狗粮" name="basic.feedCat.autoBuyFood" tooltip="自动喂食开启时，按食盆缺口购买普通狗粮，每份100金币，每天最多30份；不买勾玉粮">
                  <Switch v-model:checked="config.basic.feedCat.autoBuyFood" />
                </CustomFormItem>
                <CustomFormItem label="自动喂狗狗" name="basic.feedCat.autoFeed" tooltip="用普通狗粮补满10格食盆，外出时也可提前备粮">
                  <Switch v-model:checked="config.basic.feedCat.autoFeed" />
                </CustomFormItem>
                <CustomFormItem label="自动摸狗狗" name="basic.feedCat.autoStroke" tooltip="心情低于85且冷却结束时抚摸；睡眠或外出时等待">
                  <Switch v-model:checked="config.basic.feedCat.autoStroke" />
                </CustomFormItem>
                <CustomFormItem label="查看外出记录" name="basic.feedCat.autoReadLog" tooltip="查看并清理已结算的外出记录；待处理事件会保留">
                  <Switch v-model:checked="config.basic.feedCat.autoReadLog" />
                </CustomFormItem>
              </template>
            </div>
          </div>
          <!-- 种植设置 -->
          <div v-if="activeTab === '种植'" class="config-section">
            <Divider orientation="left">培育配置</Divider>
            <CustomFormItem
              label="自动培育"
              name="plant.cultivate.enabled"
              tooltip="自动培育可培育花种"
            >
              <Switch
                v-model:checked="config.plant.cultivate.enabled"
                @change="handleCultivateEnabledChange"
              />
            </CustomFormItem>
            <CustomFormItem
              label="指定品质"
              name="plant.cultivate.cultivateQualityEnabled"
              tooltip="开启后仅开始培育指定品质的水果，不影响已开始培育的收获、加速和水果升级"
              v-if="config.plant.cultivate.enabled"
            >
              <Switch v-model:checked="config.plant.cultivate.cultivateQualityEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="选择品质"
              name="plant.cultivate.cultivateQualities"
              tooltip="选择要开始培育的水果品质，可多选；未选择时不开始新的培育"
              v-if="
                config.plant.cultivate.enabled &&
                config.plant.cultivate.cultivateQualityEnabled
              "
            >
              <CustomSelect
                v-model:value="config.plant.cultivate.cultivateQualities"
                mode="multiple"
                :options="flowerQualityOptions"
                :allow-empty="true"
                placeholder="未选择品质时不开始新培育"
                style="width: 100%"
              />
            </CustomFormItem>
            <CustomFormItem
              label="自动收获"
              name="plant.cultivate.autoHarvestEnabled"
              tooltip="开启后培育完成后会自动收获"
              v-if="config.plant.cultivate.enabled"
            >
              <Switch v-model:checked="config.plant.cultivate.autoHarvestEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="视频加速"
              name="plant.cultivate.videoSpeedUp"
              tooltip="自动观看视频加速培育正在培育的花种，培育时间减半"
            >
              <Switch v-model:checked="config.plant.cultivate.videoSpeedUp" />
            </CustomFormItem>

            <CustomFormItem
              label="水果升级"
              name="plant.cultivate.upgradeEnabled"
              tooltip="自动花费金币进行水果升级"
            >
              <Switch v-model:checked="config.plant.cultivate.upgradeEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="指定品质"
              name="plant.cultivate.upgradeQualityEnabled"
              tooltip="开启后就只会升级指定颜色的花到指定等级了"
              v-if="config.plant.cultivate.upgradeEnabled"
            >
              <Switch v-model:checked="config.plant.cultivate.upgradeQualityEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="选择品质"
              name="plant.cultivate.upgradeQualities"
              tooltip="选择要升级的水果品质，可多选"
              v-if="
                config.plant.cultivate.upgradeEnabled &&
                config.plant.cultivate.upgradeQualityEnabled
              "
            >
              <CustomSelect
                v-model:value="config.plant.cultivate.upgradeQualities"
                mode="multiple"
                :options="flowerQualityOptions"
                style="width: 100%"
              />
            </CustomFormItem>
            <CustomFormItem
              label="目标等级"
              name="plant.cultivate.tagetLevel"
              tooltip="水果升级到目标等级"
              v-if="config.plant.cultivate.upgradeEnabled"
            >
              <CustomInputNumber
                v-model:value="config.plant.cultivate.tagetLevel"
                :min="1"
                :max="20"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>

            <Divider orientation="left">水滴配置</Divider>
            <CustomFormItem
              label="水车水滴"
              name="plant.water.enabled"
              tooltip="3分钟领取一次水滴，这样才能最大化暴击，所以领取会略慢。"
            >
              <Switch v-model:checked="config.plant.water.enabled" />
            </CustomFormItem>
            <template v-if="config.plant.water.enabled">
              <CustomFormItem
                label="限时水滴"
                name="plant.water.timedEnabled"
                tooltip="自动领取限时水滴"
              >
                <Switch v-model:checked="config.plant.water.timedEnabled" />
              </CustomFormItem>
              <CustomFormItem
                label="水滴阈值"
                name="plant.water.minWaterThreshold"
                tooltip="若设置100，你的水滴低于100点才会领取，0代表不限制，设置0才会及时领水哦，不理解的建议无脑设置0"
              >
                <CustomInputNumber
                  v-model:value="config.plant.water.minWaterThreshold"
                  :min="0"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="无视阈值直接领"
                name="plant.water.forceCollectEnabled"
                tooltip="会根据设置好的时间段，到时间点后就无视水滴阈值且每次领水不等待3分钟直接领取"
              >
                <Switch v-model:checked="config.plant.water.forceCollectEnabled" />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.plant.water.forceCollectEnabled"
                label="领取时间"
                name="plant.water.forceCollectTime"
                tooltip="到该时间点后将无视水滴阈值并直接领取，时只能设置 16-23"
              >
                <Space>
                  <Select v-model:value="forceCollectHour" class="w-24!">
                    <Select.Option v-for="h in forceCollectHourOptions" :key="h" :value="h">
                      {{ h }}时
                    </Select.Option>
                  </Select>
                  <Select v-model:value="forceCollectMinute" class="w-24!">
                    <Select.Option v-for="m in forceCollectMinuteOptions" :key="m" :value="m">
                      {{ String(m).padStart(2, '0') }}分
                    </Select.Option>
                  </Select>
                </Space>
              </CustomFormItem>
            </template>

            <Divider orientation="left">种花配置</Divider>
            <CustomFormItem
              label="解锁土地"
              name="plant.flower.autoUnlockLand"
              tooltip="自动花费金币解锁可解锁的土地"
            >
              <Switch v-model:checked="config.plant.flower.autoUnlockLand" />
            </CustomFormItem>
            <CustomFormItem
              label="自动收获"
              name="plant.flower.harvestEnabled"
              tooltip="自动完成土地收获"
            >
              <Switch v-model:checked="config.plant.flower.harvestEnabled" />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.plant.flower.harvestEnabled"
              class="config-sub-item"
              label="延迟收获"
              name="plant.flower.delayedHarvestEnabled"
              tooltip="普通作物成熟后等待指定分钟数再收获，需要开启自动收获。已生成果灵的地块使用果灵自己的延迟收获设置。"
            >
              <Switch v-model:checked="config.plant.flower.delayedHarvestEnabled" />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.plant.flower.harvestEnabled && config.plant.flower.delayedHarvestEnabled"
              class="config-sub-item config-sub-item--deep"
              label="延迟时间（分）"
              name="plant.flower.delayedHarvestMinutes"
            >
              <CustomInputNumber
                v-model:value="config.plant.flower.delayedHarvestMinutes"
                :min="1"
                :max="999"
                :step="1"
                @blur="handleFlowerDelayedHarvestMinutesBlur"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.plant.flower.harvestEnabled && config.plant.flower.delayedHarvestEnabled"
              class="config-sub-item config-sub-item--deep"
              label="满500友情币停止延迟"
              name="plant.flower.delayedHarvestStopAt500FriendCoin"
              tooltip="当前友情币余额达到500时，成熟后正常收获；余额低于500时恢复延迟。按当前余额判断，不按当天累计所得。"
            >
              <Switch v-model:checked="config.plant.flower.delayedHarvestStopAt500FriendCoin" />
            </CustomFormItem>
            <CustomFormItem
              label="自动种植"
              name="plant.flower.plantEnabled"
              tooltip="自动完成土地浇水，加速，种植"
            >
              <Switch v-model:checked="config.plant.flower.plantEnabled" />
            </CustomFormItem>
            <template v-if="config.plant.flower.plantEnabled">
              <CustomFormItem
                label="视频加速"
                name="plant.flower.videoSpeedUp"
                tooltip="自动观看视频加速收获，当所有土地种了花且可加速才会使用，避免浪费视频加速次数"
              >
                <Switch v-model:checked="config.plant.flower.videoSpeedUp" />
              </CustomFormItem>
              <CustomFormItem
                label="使用加速"
                name="plant.flower.useSpeedUpTicket"
                tooltip="使用加速券加速收获"
              >
                <Switch v-model:checked="config.plant.flower.useSpeedUpTicket" />
              </CustomFormItem>
              <CustomFormItem
                label="使用场景"
                name="plant.flower.speedUpTicketScenes"
                v-if="config.plant.flower.useSpeedUpTicket"
              >
                <Checkbox.Group v-model:value="config.plant.flower.speedUpTicketScenes">
                  <Space direction="vertical">
                    <Checkbox value="normal">普通种花</Checkbox>
                    <Checkbox value="elves">种植果灵</Checkbox>
                  </Space>
                </Checkbox.Group>
              </CustomFormItem>
              <CustomFormItem
                label="加速模式"
                name="plant.flower.speedUpTicketMode"
                v-if="config.plant.flower.useSpeedUpTicket"
              >
                <Radio.Group v-model:value="config.plant.flower.speedUpTicketMode">
                  <Space direction="vertical">
                    <Radio value="dailyLimit">每天使用多少张加速卡</Radio>
                    <Radio value="remainingMinutes">收获时间大于多少分钟使用</Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <CustomFormItem
                label="加速上限"
                name="plant.flower.speedUpTicketMax"
                tooltip="若设置100，则今日使用到100张就不使用了"
                v-if="
                  config.plant.flower.useSpeedUpTicket &&
                  config.plant.flower.speedUpTicketMode === 'dailyLimit'
                "
              >
                <CustomInputNumber
                  v-model:value="config.plant.flower.speedUpTicketMax"
                  :min="0"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="大于多少分钟"
                name="plant.flower.speedUpTicketMinMinutes"
                tooltip="仅当剩余成熟时间严格大于该分钟数时才会使用加速卡"
                v-if="
                  config.plant.flower.useSpeedUpTicket &&
                  config.plant.flower.speedUpTicketMode === 'remainingMinutes'
                "
              >
                <CustomInputNumber
                  v-model:value="config.plant.flower.speedUpTicketMinMinutes"
                  :min="0"
                  :max="99"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="保留加速卡"
                name="plant.flower.speedUpTicketReserve"
                tooltip="当加速卡库存小于等于该值时不使用加速卡"
                v-if="
                  config.plant.flower.useSpeedUpTicket &&
                  config.plant.flower.speedUpTicketMode === 'remainingMinutes'
                "
              >
                <CustomInputNumber
                  v-model:value="config.plant.flower.speedUpTicketReserve"
                  :min="0"
                  :max="99999"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="自动买水"
                name="plant.flower.autoBuyWater"
                tooltip="自动种植开启且VIP有效时，按下方设置购买VIP商店常规水滴。默认关闭，与加速设置独立。"
              >
                <Switch v-model:checked="config.plant.flower.autoBuyWater" />
              </CustomFormItem>
              <template v-if="config.plant.flower.autoBuyWater">
                <CustomFormItem
                  label="优先使用百果券买水"
                  name="plant.flower.buyWaterPreferVoucher"
                  class="form-item--stack-mobile"
                  tooltip="先用百果券买水；余额不足或限购用完后，只有开启勾玉买水才会继续。关闭此项则不使用百果券。"
                >
                  <Switch v-model:checked="config.plant.flower.buyWaterPreferVoucher" />
                </CustomFormItem>
                <CustomFormItem
                  label="使用勾玉买水"
                  name="plant.flower.buyWaterWithDiamond"
                  class="form-item--stack-mobile"
                  tooltip="允许用勾玉购买VIP商店常规水滴，默认关闭；不包含每日特惠。"
                >
                  <Switch v-model:checked="config.plant.flower.buyWaterWithDiamond" />
                </CustomFormItem>
                <CustomFormItem
                  label="勾玉低于多少停止买水"
                  name="plant.flower.buyWaterDiamondReserve"
                  class="form-item--stack-mobile"
                  tooltip="每笔购买后至少保留此数量的勾玉。0表示不保留，仍需余额足够。"
                >
                  <CustomInputNumber v-model:value="config.plant.flower.buyWaterDiamondReserve" :min="0" :max="9999999" :precision="0" class="w-42! sm:w-48!" />
                </CustomFormItem>
                <CustomFormItem
                  label="水滴低于多少才买水"
                  name="plant.flower.buyWaterBelow"
                  class="form-item--stack-mobile"
                  tooltip="实时水滴严格低于此值才买，每买一份重新检查；达到门槛停止。0表示不限水滴库存，按余额与商店限购购买。"
                >
                  <CustomInputNumber v-model:value="config.plant.flower.buyWaterBelow" :min="0" :max="9999999" :precision="0" class="w-42! sm:w-48!" />
                </CustomFormItem>
              </template>
              <CustomFormItem
                label="保留水滴"
                name="plant.flower.waterThreshold"
                tooltip="保留多少水滴不用于浇花"
              >
                <CustomInputNumber
                  v-model:value="config.plant.flower.waterThreshold"
                  :min="0"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="严格模式"
                name="plant.flower.strictLayout"
                tooltip="严格按照单花占地数量种植，地块不足时等待满足条件再种，美观但效率较低，效率低体现在做任务方面，如居民订单，顾客订单之类的。生效的模式：指定品质-指定水果-指定库存"
              >
                <Switch v-model:checked="config.plant.flower.strictLayout" />
              </CustomFormItem>
              <CustomFormItem
                label="单花占地数量"
                name="plant.flower.landGroupSize"
                tooltip="指一种花占几块地，可实现土地规整，若选择了指定种类，则单花占地数量不生效，跟着设置了多少种进行种植"
                v-if="config.plant.flower.strictLayout"
              >
                <Radio.Group v-model:value="config.plant.flower.landGroupSize">
                  <Space>
                    <Radio
                      v-for="option in landGroupSizeOptions"
                      :key="option.value"
                      :value="option.value"
                    >
                      {{ option.label }}
                    </Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <CustomFormItem
                label="分组浇水"
                name="plant.flower.groupWaterEnabled"
                tooltip="为了保持美观，4个1组，满4个水滴浇一组，若保留水滴设置了5，那么就是满9个水滴才会浇一组"
              >
                <Switch v-model:checked="config.plant.flower.groupWaterEnabled" />
              </CustomFormItem>
              <CustomFormItem
                label="任务优先"
                name="plant.flower.taskMode"
                tooltip="开启后：如果订单里缺花，系统会先种订单需要的花；发现有空地时，会直接插队用来种这些花；花种完以后，会自动恢复到原来设置的模式（指定品质 / 指定种类 / 指定水果）"
              >
                <Switch v-model:checked="config.plant.flower.taskMode" />
              </CustomFormItem>
              <CustomFormItem
                label="任务日志"
                name="plant.flower.taskLogEnabled"
                tooltip="是否显示种植任务队列日志"
                v-if="config.plant.flower.taskMode"
              >
                <Switch v-model:checked="config.plant.flower.taskLogEnabled" />
              </CustomFormItem>
              <CustomFormItem
                label="任务优先级"
                name="plant.flower.taskPriorityConfig"
                tooltip="配置订单任务的优先级，数字越小优先级越高，0是不做此任务（公会竞赛最低为1，不能设置0），可以几个任务设置一样的数字，就会一起做这几个任务。有些玩家说居民订单不做、果艺不做，都跟您设置的数字有关，数字最大就会把任务排到最后，让您产生不做的错觉"
                v-if="config.plant.flower.taskMode"
              >
                <div class="w-full max-w-[420px] flex flex-col gap-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm">顾客订单</span>
                    <CustomInputNumber
                      v-model:value="config.plant.flower.taskPriorityConfig['顾客订单']"
                      :min="0"
                      :max="10"
                      class="w-24!"
                    />
                  </div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm">居民订单</span>
                    <CustomInputNumber
                      v-model:value="config.plant.flower.taskPriorityConfig['居民订单']"
                      :min="0"
                      :max="10"
                      class="w-24!"
                    />
                  </div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm">果艺售卖</span>
                    <CustomInputNumber
                      v-model:value="config.plant.flower.taskPriorityConfig['花艺售卖']"
                      :min="0"
                      :max="10"
                      class="w-24!"
                    />
                  </div>
                  <!-- 悦果序曲沿用旧配置键，保留已保存优先级。 -->
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm">悦果序曲</span>
                    <CustomInputNumber
                      v-model:value="config.plant.flower.taskPriorityConfig['莳花纪闻']"
                      :min="0"
                      :max="10"
                      class="w-24!"
                    />
                  </div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm">特供订单</span>
                    <CustomInputNumber
                      v-model:value="config.plant.flower.taskPriorityConfig['宫廷订单']"
                      :min="0"
                      :max="10"
                      class="w-24!"
                    />
                  </div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm">公会竞赛</span>
                    <CustomInputNumber
                      v-model:value="config.plant.flower.taskPriorityConfig['公会竞赛']"
                      :min="1"
                      :max="10"
                      class="w-24!"
                    />
                  </div>
                </div>
              </CustomFormItem>
              <CustomFormItem
                label="种植模式"
                name="plant.flower.plantingMode"
                tooltip="选择种植模式，只能启用一种模式。需要保持种植整洁的玩家请自行清空所有土地"
              >
                <Radio.Group v-model:value="config.plant.flower.plantingMode">
                  <Space direction="vertical">
                    <Radio value="quality">指定品质 </Radio>
                    <Radio value="count">指定种类 </Radio>
                    <Radio value="specific">指定水果 </Radio>
                    <Radio value="lowStock">库存模式 </Radio>
                    <Radio value="freeStyle">64块地模式 </Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <!-- 指定品质模式 -->
              <CustomFormItem
                label="选择品质"
                name="plant.flower.qualities"
                tooltip="选择要种植的水果品质，可多选，库存少的优先种植。"
                v-if="config.plant.flower.plantingMode === 'quality'"
              >
                <CustomSelect
                  v-model:value="config.plant.flower.qualities"
                  mode="multiple"
                  :options="flowerQualityOptions"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="排除水果"
                name="plant.flower.qualityExcludeEnabled"
                tooltip="设置了排除的水果就算库存0也不会种"
                v-if="config.plant.flower.plantingMode === 'quality'"
              >
                <Switch v-model:checked="config.plant.flower.qualityExcludeEnabled" />
              </CustomFormItem>
              <CustomFormItem
                label="排除水果"
                name="plant.flower.qualityExcludeFlowerIds"
                v-if="
                  config.plant.flower.plantingMode === 'quality' &&
                  config.plant.flower.qualityExcludeEnabled
                "
              >
                <CustomSelect
                  v-model:value="config.plant.flower.qualityExcludeFlowerIds"
                  mode="multiple"
                  allow-empty
                  placeholder="请选择排除水果"
                  :options="getFlowerPickerOptions(config.plant.flower.qualityExcludeFlowerIds)"
                  show-search
                  option-filter-prop="label"
                  style="width: 100%"
                />
              </CustomFormItem>
              <!-- 指定种类模式 -->
              <CustomFormItem
                label="选择数量"
                name="plant.flower.flowerCount"
                tooltip="选择要种植几种花，库存少的优先种植。"
                v-if="config.plant.flower.plantingMode === 'count'"
              >
                <CustomSelect
                  v-model:value="config.plant.flower.flowerCount"
                  :options="flowerCountOptions"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="排除水果"
                name="plant.flower.countExcludeEnabled"
                tooltip="设置了排除的水果就算库存0也不会种"
                v-if="config.plant.flower.plantingMode === 'count'"
              >
                <Switch v-model:checked="config.plant.flower.countExcludeEnabled" />
              </CustomFormItem>
              <CustomFormItem
                label="排除水果"
                name="plant.flower.countExcludeFlowerIds"
                v-if="
                  config.plant.flower.plantingMode === 'count' &&
                  config.plant.flower.countExcludeEnabled
                "
              >
                <CustomSelect
                  v-model:value="config.plant.flower.countExcludeFlowerIds"
                  mode="multiple"
                  allow-empty
                  placeholder="请选择排除水果"
                  :options="getFlowerPickerOptions(config.plant.flower.countExcludeFlowerIds)"
                  show-search
                  option-filter-prop="label"
                  style="width: 100%"
                />
              </CustomFormItem>
              <!-- 指定水果模式 -->
              <CustomFormItem
                label="选择水果"
                name="plant.flower.specificFlowerIds"
                tooltip="选择要种植的水果，可多选，库存少的优先种植。"
                v-if="config.plant.flower.plantingMode === 'specific'"
              >
                <CustomSelect
                  v-model:value="config.plant.flower.specificFlowerIds"
                  mode="multiple"
                  placeholder="请选择水果"
                  :options="getFlowerPickerOptions(config.plant.flower.specificFlowerIds)"
                  style="width: 100%"
                />
              </CustomFormItem>
              <!-- 库存模式 -->
              <CustomFormItem
                label="最低库存"
                name="plant.flower.lowStockThreshold"
                tooltip="库存补充目标。例如设为500，只种库存不足500的水果；达到目标即跳过，全部达标后停止补种。此模式无视限制水果等级。"
                v-if="config.plant.flower.plantingMode === 'lowStock'"
              >
                <CustomInputNumber
                  v-model:value="config.plant.flower.lowStockThreshold"
                  :min="1"
                  :max="999999"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="补库存优先级"
                name="plant.flower.lowStockPriority"
                class="form-item--stack-mobile"
                tooltip="仅比较库存未达目标的水果。优先补最低库存：先补库存最少的；优先补快满库存：先补最接近上方库存目标的。已达标和已排除的水果均跳过。"
                v-if="config.plant.flower.plantingMode === 'lowStock'"
              >
                <CustomSelect
                  v-model:value="config.plant.flower.lowStockPriority"
                  :options="lowStockPriorityOptions"
                  wide
                />
              </CustomFormItem>
              <CustomFormItem
                label="避开果灵图鉴"
                name="plant.flower.lowStockAvoidElves"
                class="form-item--stack-mobile"
                tooltip="仅普通补库存生效。按当前果灵图鉴，已种主果时暂不种对应副果，已种副果时暂不种主果；本轮选种也互相避让，按补库存优先级继续尝试后面的水果。没有合适候选时暂留空地，收获后重新判断。"
                v-if="config.plant.flower.plantingMode === 'lowStock'"
              >
                <Switch v-model:checked="config.plant.flower.lowStockAvoidElves" />
              </CustomFormItem>
              <CustomFormItem
                label="排除水果"
                name="plant.flower.lowStockExcludeEnabled"
                tooltip="设置了排除的水果就算库存0也不会种"
                v-if="config.plant.flower.plantingMode === 'lowStock'"
              >
                <Switch v-model:checked="config.plant.flower.lowStockExcludeEnabled" />
              </CustomFormItem>
              <CustomFormItem
                label="排除水果"
                name="plant.flower.lowStockExcludeFlowerIds"
                v-if="
                  config.plant.flower.plantingMode === 'lowStock' &&
                  config.plant.flower.lowStockExcludeEnabled
                "
              >
                <CustomSelect
                  v-model:value="config.plant.flower.lowStockExcludeFlowerIds"
                  mode="multiple"
                  allow-empty
                  placeholder="请选择排除水果"
                  :options="getFlowerPickerOptions(config.plant.flower.lowStockExcludeFlowerIds)"
                  show-search
                  option-filter-prop="label"
                  style="width: 100%"
                />
              </CustomFormItem>
              <!-- 64块地模式 -->
              <CustomFormItem
                label="设置每块土地"
                name="plant.flower.freeStyleList"
                tooltip="这个模式可以设置每块土地种什么花，无视限制水果等级，所有任务做完才会进入这个种植模式。设置好后需要点保存才生效哦"
                v-if="config.plant.flower.plantingMode === 'freeStyle'"
              >
                <a-button type="primary" @click="openFreeStylePage"> 设置每块土地 </a-button>
              </CustomFormItem>
              <CustomFormItem
                label="限制水果等级"
                name="plant.flower.minFlowerLevel"
                tooltip="限制种植的最低水果等级，0则不限制，此项的设置只针对补库存，做订单和公会竞赛之类的不受此设置影响"
                v-if="!['lowStock', 'freeStyle'].includes(config.plant.flower.plantingMode)"
              >
                <CustomInputNumber
                  v-model:value="config.plant.flower.minFlowerLevel"
                  :min="0"
                  :max="21"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
            </template>

            <Divider orientation="left">好友处理</Divider>
            <div class="friend-settings-group">
              <CustomFormItem label="好友通过" name="plant.friend.enabled" tooltip="每30秒自动处理好友申请；关闭后同时停止本组的拒绝和删除操作">
                <Switch v-model:checked="config.plant.friend.enabled" />
              </CustomFormItem>
              <template v-if="config.plant.friend.enabled">
                <CustomFormItem label="启动时拒绝全部申请" name="plant.friend.rejectOnStart" tooltip="每次辅助启动时，拒绝启动快照中已有的申请，每项尝试一次；启动后新收到的申请仍会自动通过">
                  <Switch v-model:checked="config.plant.friend.rejectOnStart" />
                </CustomFormItem>
                <CustomFormItem label="好友数上限" name="plant.friend.maxFriends" tooltip="当前好友数低于此值才通过申请；0表示不额外限制，仍受游戏好友位上限约束">
                  <CustomInputNumber v-model:value="config.plant.friend.maxFriends" :min="0" :max="999" :precision="0" class="w-42! sm:w-48!" />
                  <span class="ml-2">人</span>
                </CustomFormItem>
                <CustomFormItem label="自动删除" name="plant.friend.deleteAfterMinutes" tooltip="脚本自动通过的好友，达到指定分钟后删除；原有好友不计时，闺蜜保留。0表示关闭；删除失败次日再检查">
                  <CustomInputNumber v-model:value="config.plant.friend.deleteAfterMinutes" :min="0" :max="999" :precision="0" class="w-42! sm:w-48!" />
                  <span class="ml-2">分钟</span>
                </CustomFormItem>
                <CustomFormItem label="自动删除未上线好友" name="plant.friend.deleteOfflineDays" tooltip="每天首次检查时，清理超过指定天数未上线的好友，以头像下的最后在线时间为准；闺蜜保留，0表示关闭。当日失败不重试，次日再检查">
                  <CustomInputNumber v-model:value="config.plant.friend.deleteOfflineDays" :min="0" :max="999" :precision="0" class="w-42! sm:w-48!" />
                  <span class="ml-2">天</span>
                </CustomFormItem>
              </template>
            </div>

            <Divider orientation="left">好友偷花</Divider>
            <CustomFormItem
              label="自动偷花"
              name="plant.friendSteal.enabled"
              tooltip="默认不会偷取果灵，但在好友种植果灵时会偷取水果，需要在偷花模式里设置排除水果，排除果灵主花"
            >
              <Switch v-model:checked="config.plant.friendSteal.enabled" />
            </CustomFormItem>
            <template v-if="config.plant.friendSteal.enabled">
              <CustomFormItem
                label="不摸果灵"
                tooltip="若好友地块中某水果是果灵书册的副花品种、且该好友同时种了对应主花，则判定为果灵副花并跳过不偷，需偷果灵请把偷取果灵开关打开即可"
              >
                <Switch :checked="true" disabled class="locked-on-switch" />
              </CustomFormItem>
              <CustomFormItem
                label="偷取果灵"
                name="plant.friendSteal.stealElves"
                tooltip="开启后偷取有果灵的地块，关闭则跳过有果灵的地块"
              >
                <Switch v-model:checked="config.plant.friendSteal.stealElves" />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.plant.friendSteal.stealElves"
                label="只偷指定好友"
                name="plant.friendSteal.onlyStealSpecifiedFriends"
                tooltip="开启后，去设置的好友的地里就只会偷取果灵，就算设置的好友的地里有普通花，每天没偷完4次果灵之前也不会偷取"
              >
                <Switch v-model:checked="config.plant.friendSteal.onlyStealSpecifiedFriends" />
              </CustomFormItem>
              <CustomFormItem
                v-if="
                  config.plant.friendSteal.stealElves &&
                  config.plant.friendSteal.onlyStealSpecifiedFriends
                "
                label="好友名字"
                name="plant.friendSteal.specifiedFriendNames"
                tooltip="可填多个好友名字，回车隔开，例如：曼东"
              >
                <CustomSelect
                  v-model:value="config.plant.friendSteal.specifiedFriendNames"
                  mode="tags"
                  placeholder="例如：曼东"
                  :token-separators="[',', '，']"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.plant.friendSteal.stealElves"
                label="只偷指定果灵"
                name="plant.friendSteal.onlyStealSpecifiedElves"
                tooltip="开启后只偷选中的果灵ID；同名果灵按【主果系列】名称和ID区分"
              >
                <Switch v-model:checked="config.plant.friendSteal.onlyStealSpecifiedElves" />
              </CustomFormItem>
              <CustomFormItem
                v-if="
                  config.plant.friendSteal.stealElves &&
                  config.plant.friendSteal.onlyStealSpecifiedElves
                "
                label="指定果灵"
                name="plant.friendSteal.specifiedElvesIds"
              >
                <CustomSelect
                  v-model:value="config.plant.friendSteal.specifiedElvesIds"
                  mode="multiple"
                  placeholder="请选择果灵"
                  :options="elfOptions"
                  class="elf-identity-select"
                  wide
                  show-search
                  option-filter-prop="label"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="偷花模式"
                class="friend-steal-mode form-item--stack-mobile"
                name="plant.friendSteal.stealMode"
                tooltip="排除已有种子：选择此项就会不偷自己可以种的水果，只偷不能种的"
              >
                <Radio.Group class="friend-steal-mode-options" v-model:value="config.plant.friendSteal.stealMode">
                    <Radio value="quality">指定品质 </Radio>
                    <Radio value="specific">指定水果 </Radio>
                    <Radio value="exclude">排除水果 </Radio>
                    <Radio value="excludeCultivating">排除已有种子</Radio>
                </Radio.Group>
              </CustomFormItem>
              <CustomFormItem
                label="指定品质"
                name="plant.friendSteal.stealQualities"
                tooltip="只偷取指定品质的水果"
                v-if="config.plant.friendSteal.stealMode === 'quality'"
              >
                <CustomSelect
                  v-model:value="config.plant.friendSteal.stealQualities"
                  mode="multiple"
                  :options="flowerQualityOptions"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="指定水果"
                name="plant.friendSteal.stealFlowerIds"
                tooltip="只偷取指定的水果"
                v-if="config.plant.friendSteal.stealMode === 'specific'"
              >
                <CustomSelect
                  v-model:value="config.plant.friendSteal.stealFlowerIds"
                  mode="multiple"
                  placeholder="请选择水果"
                  :options="getFlowerPickerOptions(config.plant.friendSteal.stealFlowerIds)"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="排除水果"
                name="plant.friendSteal.excludeFlowerIds"
                tooltip="不偷取指定的水果，不想影响好友种植果灵的话，建议把所有果灵主花设置上，排除掉"
                v-if="config.plant.friendSteal.stealMode === 'exclude'"
              >
                <CustomSelect
                  v-model:value="config.plant.friendSteal.excludeFlowerIds"
                  mode="multiple"
                  placeholder="请选择要排除的水果"
                  :options="getFlowerPickerOptions(config.plant.friendSteal.excludeFlowerIds)"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="购买偷取次数"
                name="plant.friendSteal.buyStealEnabled"
                tooltip="花费好友币购买偷取次数"
              >
                <Switch v-model:checked="config.plant.friendSteal.buyStealEnabled" />
              </CustomFormItem>
              <CustomFormItem
                label="购买次数"
                name="plant.friendSteal.buyStealCount"
                tooltip="每个好友购买多少次偷取次数"
                v-if="config.plant.friendSteal.buyStealEnabled"
              >
                <CustomInputNumber
                  v-model:value="config.plant.friendSteal.buyStealCount"
                  :min="1"
                  :max="99"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.plant.friendSteal.buyStealEnabled"
                label="保留友情币"
                name="plant.friendSteal.friendCoinReserve"
                tooltip="填0则不保留友情币。购买后余额不会低于保留值，例如余额205、保留200，最多购买5次；余额等于或低于保留值时不再购买。"
              >
                <CustomInputNumber
                  v-model:value="config.plant.friendSteal.friendCoinReserve"
                  :min="0"
                  :max="9999"
                  :step="1"
                  :precision="0"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="禁止偷花时段"
                name="plant.friendSteal.noStealEnabled"
                tooltip="开启后，在设置的时间段内不执行偷花，建议半夜别偷"
              >
                <Switch v-model:checked="config.plant.friendSteal.noStealEnabled" />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.plant.friendSteal.noStealEnabled"
                label="禁止时段"
                name="plant.friendSteal.noStealStart"
                tooltip="格式 HH:mm，前面时间需小于后面时间时为白天段；前大于后为跨午夜夜间段（推荐 22:00 至 07:00）"
              >
                <Space align="center">
                  <Input
                    v-model:value="config.plant.friendSteal.noStealStart"
                    placeholder="开始时间"
                    style="width: 100px"
                    maxlength="5"
                  />
                  <span class="text-gray-400">至</span>
                  <Input
                    v-model:value="config.plant.friendSteal.noStealEnd"
                    placeholder="结束时间"
                    style="width: 100px"
                    maxlength="5"
                  />
                </Space>
              </CustomFormItem>
              <CustomFormItem
                label="晚上用完剩余次数"
                name="plant.friendSteal.lateNightConsumeEnabled"
                tooltip="23:00 后忽略所有偷花筛选条件（品质、指定水果、排除水果等），直接偷任何普通花耗光免费次数，不自动购买；注意：避开果灵土地此配置仍然生效"
              >
                <Switch v-model:checked="config.plant.friendSteal.lateNightConsumeEnabled" />
              </CustomFormItem>
              <CustomFormItem
                label="排除好友"
                name="plant.friendSteal.excludeFriendsEnabled"
                tooltip="开启后，就不会再偷设置的好友地里的任意水果，若在偷取果灵里设置了好友A，又在排除好友里设置了好友A，也是不会去偷好友A的"
              >
                <Switch v-model:checked="config.plant.friendSteal.excludeFriendsEnabled" />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.plant.friendSteal.excludeFriendsEnabled"
                label="好友名字"
                name="plant.friendSteal.excludedFriendNames"
                tooltip="可填多个好友名字，回车隔开，例如：曼东"
              >
                <CustomSelect
                  v-model:value="config.plant.friendSteal.excludedFriendNames"
                  mode="tags"
                  placeholder="例如：曼东"
                  :token-separators="[',', '，']"
                  style="width: 100%"
                />
              </CustomFormItem>
            </template>

            <Divider orientation="left">果灵</Divider>
            <CustomFormItem
              label="自动种果灵"
              name="plant.elves.enabled"
              tooltip="有指定时按选择顺序使用首个有效组合；指定项全部无效时暂停果灵种植，不自动改选双倍。只有未指定时，才按本周双倍名单选择主果和副果都已培育的一款（默认8块主果，其余副果）。需要开启自动收获和自动种植；无可种组合或今日已收获与地里待收果灵合计达限时，按原土地策略种植。"
            >
              <Switch v-model:checked="config.plant.elves.enabled" />
            </CustomFormItem>
            <CustomFormItem
              label="指定果灵"
              name="plant.elves.selectedElvesIds"
              v-if="config.plant.elves.enabled"
              class="elf-plant-selection"
              :extra="elfPlantSelectionNotice.text"
              :validate-status="elfPlantSelectionNotice.type === 'warning' ? 'warning' : undefined"
              tooltip="按【主果系列】名称和ID区分同名果灵，旧系列不会自动替换为同名新系列。此选择决定种植组合；清空选择后才启用本周双倍自动选择。"
            >
              <CustomSelect
                v-model:value="config.plant.elves.selectedElvesIds"
                mode="multiple"
                placeholder="留空：按本周双倍自动选择"
                :options="elfPlantPickerOptions"
                :tag-render="renderElfPlantTag"
                allow-empty
                allow-clear
                wide
                show-search
                option-filter-prop="label"
                style="width: 100%"
              />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.plant.elves.enabled"
              label="几点开始种（时分）"
              name="plant.elves.plantStartTime"
              tooltip="每天到达该时间（北京时间，00:00-23:59，精确到分，不跨天）后才开始种植果灵；未到时间不种植新果灵；默认00:00即全天"
            >
              <Space align="center" wrap>
                <Select v-model:value="elvesPlantStartHour" class="w-24!">
                  <Select.Option
                    v-for="h in residentOrderHourOptions"
                    :key="`elves-start-h-${h}`"
                    :value="h"
                  >
                    {{ String(h).padStart(2, '0') }}时
                  </Select.Option>
                </Select>
                <Select v-model:value="elvesPlantStartMinute" class="w-24!">
                  <Select.Option
                    v-for="m in residentOrderMinuteOptions"
                    :key="`elves-start-m-${m}`"
                    :value="m"
                  >
                    {{ String(m).padStart(2, '0') }}分
                  </Select.Option>
                </Select>
              </Space>
            </CustomFormItem>
            <CustomFormItem
              v-if="config.plant.elves.enabled"
              label="延迟收获"
              name="plant.elves.delayedHarvestEnabled"
              tooltip="浇水/加速后等待指定分钟数再收获，让果灵在地里待一会儿供好友偷取（最低可设1分钟；低于5分钟存在好友摸不到的情况）"
            >
              <Switch v-model:checked="config.plant.elves.delayedHarvestEnabled" />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.plant.elves.enabled && config.plant.elves.delayedHarvestEnabled"
              label="延迟时间（分）"
              name="plant.elves.delayedHarvestMinutes"
              tooltip="最低可设1分钟；低于5分钟存在好友摸不到的情况"
            >
              <CustomInputNumber
                v-model:value="config.plant.elves.delayedHarvestMinutes"
                :min="1"
                :max="999"
                :step="1"
                @blur="handleElvesDelayedHarvestMinutesBlur"
                class="w-42! sm:w-48!"
              />
              <div
                v-if="Number(config.plant.elves.delayedHarvestMinutes) > 0 && Number(config.plant.elves.delayedHarvestMinutes) < 5"
                role="status"
                class="mt-2 text-xs text-amber-700 leading-relaxed"
              >
                注意：当前低于5分钟，存在好友摸不到的情况。
              </div>
              <div v-else class="mt-1.5 text-xs text-slate-500 leading-relaxed">
                最低可设1分钟，低于5分钟存在好友摸不到的情况。
              </div>
            </CustomFormItem>
            <CustomFormItem
              v-if="config.plant.elves.enabled && config.plant.elves.delayedHarvestEnabled"
              label="满500友情币停止延迟"
              name="plant.elves.delayedHarvestStopAt500FriendCoin"
              tooltip="当前友情币余额达到500时，成熟果灵正常收获；余额低于500时恢复延迟。按当前余额判断，不按当天累计所得。"
            >
              <Switch v-model:checked="config.plant.elves.delayedHarvestStopAt500FriendCoin" />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.plant.elves.enabled"
              label="种植策略"
              name="plant.elves.clearBeforePlant"
              tooltip="全部铲完种：先铲除可铲除的非目标普通作物，保留目标主副果、成熟地块、已生成果灵和竞赛需求作物，再补种组合。等待收获完成种：不铲除现有作物，空地出现后按已有主果数量补足，其余种副果。默认选择全部铲完种。"
            >
              <Radio.Group v-model:value="config.plant.elves.clearBeforePlant">
                <Space wrap>
                  <Radio :value="true">全部铲完种</Radio>
                  <Radio :value="false">等待收获完成种</Radio>
                </Space>
              </Radio.Group>
            </CustomFormItem>
            <CustomFormItem label="自动申请协助" name="plant.elves.requestAid">
              <Switch v-model:checked="config.plant.elves.requestAid" />
            </CustomFormItem>
            <CustomFormItem
              label="自动领取协助加成"
              name="plant.elves.recvAid"
              tooltip="当协助人数达到5人时自动领取协助加成"
            >
              <Switch v-model:checked="config.plant.elves.recvAid" />
            </CustomFormItem>
            <CustomFormItem
              label="自动协助好友"
              name="plant.elves.helpFrd"
              tooltip="只协助3次，协助完3次完成协助任务后就不会协助了，因官方限制问题。不能一直协助"
            >
              <Switch v-model:checked="config.plant.elves.helpFrd" />
            </CustomFormItem>
            <CustomFormItem
              label="自动派遣果灵"
              name="plant.elves.dispatch"
              tooltip="自动将背包中的果灵派遣到空闲位置"
            >
              <Switch v-model:checked="config.plant.elves.dispatch" />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.plant.elves.dispatch"
              label="派遣模式"
              name="plant.elves.dispatchMode"
              tooltip="先双倍后普通：优先派遣双倍果灵，无双倍果灵时派遣普通果灵；只派遣双倍：无双倍果灵时跳过派遣"
            >
              <Radio.Group v-model:value="config.plant.elves.dispatchMode">
                <Space direction="vertical">
                  <Radio value="doubleFirst">先双倍后普通</Radio>
                  <Radio value="doubleOnly">只派遣双倍</Radio>
                </Space>
              </Radio.Group>
            </CustomFormItem>
            <CustomFormItem
              v-if="config.plant.elves.dispatch"
              label="派遣数量"
              name="plant.elves.dispatchCount"
              tooltip="每个槽位每次派遣几个果灵（1-12）"
            >
              <CustomInputNumber
                v-model:value="config.plant.elves.dispatchCount"
                :min="1"
                :max="12"
              />
            </CustomFormItem>
            <CustomFormItem
              label="自动加速派遣"
              name="plant.elves.speedUpDispatch"
              tooltip="花费勾玉加速派遣中的果灵"
            >
              <Switch
                :checked="config.plant.elves.speedUpDispatch"
                @change="
                  (checked) => handleDiamondCostSwitchChange('plant.elves.speedUpDispatch', checked)
                "
              />
            </CustomFormItem>
            <CustomFormItem
              label="自动领取派遣奖励"
              name="plant.elves.recvDispatch"
              tooltip="派遣完成后自动领取星辰币奖励"
            >
              <Switch v-model:checked="config.plant.elves.recvDispatch" />
            </CustomFormItem>

            <Divider orientation="left">果灵密令</Divider>
            <CustomFormItem
              label="等级奖励"
              name="plant.elves.recvPass"
              tooltip="自动领取果灵密令等级奖励，不会做针对性做果灵密令任务哦，日常做其他任务会有顺带做到果灵密令的部分任务，做完了就会顺便领取"
            >
              <Switch v-model:checked="config.plant.elves.recvPass" />
            </CustomFormItem>
            <CustomFormItem
              label="任务奖励"
              name="plant.elves.recvPassTask"
              tooltip="自动领取果灵密令任务奖励，不会做针对性做果灵密令任务哦，日常做其他任务会有顺带做到果灵密令的部分任务，做完了就会顺便领取"
            >
              <Switch v-model:checked="config.plant.elves.recvPassTask" />
            </CustomFormItem>

            <Divider orientation="left">水果密令</Divider>
            <CustomFormItem
              label="等级奖励"
              name="plant.elves.recvFlowerPass"
              tooltip="自动领取水果密令等级奖励"
            >
              <Switch v-model:checked="config.plant.elves.recvFlowerPass" />
            </CustomFormItem>
            <CustomFormItem
              label="任务奖励"
              name="plant.elves.recvFlowerPassTask"
              tooltip="自动领取水果密令任务奖励"
            >
              <Switch v-model:checked="config.plant.elves.recvFlowerPassTask" />
            </CustomFormItem>

            <Divider orientation="left">果艺上架</Divider>
            <CustomFormItem
              label="自动解锁花架"
              name="plant.artSell.autoUnlockStand"
              tooltip="自动解锁花架"
            >
              <Switch v-model:checked="config.plant.artSell.autoUnlockStand" />
            </CustomFormItem>

            <CustomFormItem
              label="自动上架"
              name="plant.artSell.autoSellArt"
              tooltip="自动上架果艺，自动领取金币收益"
            >
              <Switch v-model:checked="config.plant.artSell.autoSellArt" />
            </CustomFormItem>
            <template v-if="config.plant.artSell.autoSellArt">
              <CustomFormItem
                label="库存不足时制作果艺"
                name="plant.artSell.makeWhenInsufficient"
                tooltip="开启后，常规自动上架会按指定花瓶或果艺补做不足的成品；关闭后只用已有成品进行常规上架，不再为上架补做或补种。果艺首做及顾客、公会任务制作仍由各自开关控制。"
              >
                <Switch v-model:checked="config.plant.artSell.makeWhenInsufficient" />
              </CustomFormItem>
              <CustomFormItem label="上架模式" name="plant.artSell.artSellMode">
                <Radio.Group v-model:value="config.plant.artSell.artSellMode">
                  <Space direction="vertical">
                    <Radio value="vase">指定花瓶</Radio>
                    <Radio value="full">指定果艺</Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <CustomFormItem
                label="指定花瓶"
                name="plant.artSell.specifiedArts"
                tooltip="按指定花瓶选择果艺，优先上架已有成品；库存不足时，仅在开启「库存不足时制作果艺」后补做。水果不足时可配合种植任务优先。"
                v-if="config.plant.artSell.artSellMode === 'vase'"
              >
                <CustomSelect
                  v-model:value="config.plant.artSell.specifiedArts"
                  mode="multiple"
                  :options="flowerArtOptions"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                class="form-item--stack-mobile"
                label="指定果艺"
                name="plant.artSell.specifiedArtsFull"
                tooltip="按指定果艺选择配方，优先上架已有成品；库存不足时，仅在开启「库存不足时制作果艺」后补做。水果不足时可配合种植任务优先。"
                v-if="config.plant.artSell.artSellMode === 'full'"
              >
                <CustomSelect
                  v-model:value="config.plant.artSell.specifiedArtsFull"
                  mode="multiple"
                  wide
                  placeholder="请选择果艺"
                  :options="
                    getSpecifiedArtsFullPickerOptions(config.plant.artSell.specifiedArtsFull)
                  "
                />
              </CustomFormItem>
              <CustomFormItem
                label="上架数量"
                name="plant.artSell.flowerArtPerRack"
                tooltip="每个花架上架多少果艺"
              >
                <CustomInputNumber
                  v-model:value="config.plant.artSell.flowerArtPerRack"
                  :min="0"
                  :max="12"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="果艺4分钟下架"
                name="plant.artSell.rackAutoRefresh"
                tooltip="上架后4分钟能下架了马上下架，适合做一些任务"
              >
                <Switch v-model:checked="config.plant.artSell.rackAutoRefresh" />
              </CustomFormItem>
              <CustomFormItem
                label="库存优先"
                name="plant.artSell.stockFirst"
                tooltip="自动上架开启时，先一次性清理全部已有果艺，不限指定花瓶或果艺，按库存从多到少、同款售完再换。清仓期间暂停常规补做，每架最多12份，不受上架数量限制，尾数也会上架；清完后恢复指定模式。关闭再开启或重启脚本会重新清仓。"
              >
                <Switch v-model:checked="config.plant.artSell.stockFirst" />
              </CustomFormItem>
            </template>
            <CustomFormItem
              label="果艺经验"
              name="plant.artSell.recvArtCreateRwd"
              tooltip="自动领取果艺制作经验"
            >
              <Switch v-model:checked="config.plant.artSell.recvArtCreateRwd" />
            </CustomFormItem>
            <CustomFormItem
              label="图鉴奖励"
              name="plant.artSell.recvCollectRwd"
              tooltip="自动领取水果收藏，花瓶收藏，果艺收藏奖励"
            >
              <Switch v-model:checked="config.plant.artSell.recvCollectRwd" />
            </CustomFormItem>
            <CustomFormItem
              label="果艺首做"
              name="plant.artSell.artFirstMake"
              tooltip="自动制作所有未首次制作过的果艺，制作效率和任务优先级里的果艺售卖优先级挂钩。此开关独立于「库存不足时制作果艺」，关闭常规补做不会关闭首做。"
            >
              <Switch v-model:checked="config.plant.artSell.artFirstMake" />
            </CustomFormItem>

            <Divider orientation="left">花贸市场</Divider>
            <CustomFormItem
              label="解锁货架"
              name="plant.market.autoUnlockShelf"
              tooltip="自动花费勾玉解锁花贸市场货架"
            >
              <Switch v-model:checked="config.plant.market.autoUnlockShelf" />
            </CustomFormItem>
            <CustomFormItem
              label="自动上架"
              name="plant.market.putEnabled"
              tooltip="自动领取花贸市场收益并上架水果，注意上架会消耗勾玉，请谨慎开启！"
            >
              <Switch v-model:checked="config.plant.market.putEnabled" />
            </CustomFormItem>
            <template v-if="config.plant.market.putEnabled">
              <CustomFormItem label="上架策略" name="plant.market.putMode">
                <Radio.Group v-model:value="config.plant.market.putMode">
                  <Space>
                    <Radio value="inventory">库存最多</Radio>
                    <Radio value="specific">指定水果</Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <CustomFormItem
                label="选择水果"
                name="plant.market.specificFlowerIds"
                tooltip="选择要上架的水果，可多选，库存多的优先上架"
                v-if="config.plant.market.putMode === 'specific'"
              >
                <CustomSelect
                  v-model:value="config.plant.market.specificFlowerIds"
                  mode="multiple"
                  placeholder="请选择水果"
                  :options="getFlowerPickerOptions(config.plant.market.specificFlowerIds)"
                  show-search
                  option-filter-prop="label"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem label="上架价格" name="plant.market.priceIndex">
                <Radio.Group v-model:value="config.plant.market.priceIndex">
                  <Space>
                    <Radio :value="0">最低</Radio>
                    <Radio :value="1">中等</Radio>
                    <Radio :value="2">最高</Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <CustomFormItem label="上架数量" name="plant.market.maxSell">
                <CustomInputNumber
                  v-model:value="config.plant.market.maxSell"
                  :min="1"
                  :max="25"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="上架密码"
                name="plant.market.putFlowerPassword"
                tooltip="保护自己上架的水果，防止被他人购买（4位数字）"
              >
                <Input.Password
                  v-model:value="config.plant.market.putFlowerPassword"
                  placeholder="请输入上架密码"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="购买上架次数"
                name="plant.market.autoBuyPutCount"
                tooltip="当免费上架次数用完时，自动花费勾玉购买上架次数"
              >
                <Switch
                  :checked="config.plant.market.autoBuyPutCount"
                  @change="handleDiamondCostSwitchChange('plant.market.autoBuyPutCount', $event)"
                />
              </CustomFormItem>
              <CustomFormItem
                label="购买次数"
                name="plant.market.buyPutCount"
                tooltip="购买多少上架次数"
                v-if="config.plant.market.autoBuyPutCount"
              >
                <CustomInputNumber
                  v-model:value="config.plant.market.buyPutCount"
                  :min="1"
                  :max="99"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
            </template>
            <CustomFormItem
              label="好友摊位扫货"
              name="plant.market.autoBuyFromFriend"
              tooltip="自动购买好友货架的水果"
            >
              <Switch v-model:checked="config.plant.market.autoBuyFromFriend" />
            </CustomFormItem>
            <template v-if="config.plant.market.autoBuyFromFriend">
              <CustomFormItem label="扫货策略" name="plant.market.buyMode">
                <Radio.Group v-model:value="config.plant.market.buyMode">
                  <Space direction="vertical">
                    <Radio value="all">全部</Radio>
                    <Radio value="specific">指定水果</Radio>
                    <Radio value="quality">指定品质</Radio>
                    <Radio value="exclude">排除水果</Radio>
                    <Radio value="uncultivated">只扫没有的种子</Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>

              <CustomFormItem
                label="指定水果"
                name="plant.market.buySpecificFlowerIds"
                tooltip="选择要从好友处购买的水果，可多选"
                v-if="config.plant.market.buyMode === 'specific'"
              >
                <CustomSelect
                  v-model:value="config.plant.market.buySpecificFlowerIds"
                  mode="multiple"
                  placeholder="请选择水果"
                  :options="getFlowerPickerOptions(config.plant.market.buySpecificFlowerIds)"
                  show-search
                  option-filter-prop="label"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="指定品质"
                name="plant.market.buyQualities"
                tooltip="选择要从好友处购买的水果品质，可多选"
                v-if="config.plant.market.buyMode === 'quality'"
              >
                <CustomSelect
                  v-model:value="config.plant.market.buyQualities"
                  mode="multiple"
                  :options="flowerQualityOptions"
                  placeholder="请选择品质"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="排除水果"
                name="plant.market.excludeFlowerIds"
                tooltip="选择不要购买的水果，可多选"
                v-if="config.plant.market.buyMode === 'exclude'"
              >
                <CustomSelect
                  v-model:value="config.plant.market.excludeFlowerIds"
                  mode="multiple"
                  placeholder="请选择不要购买的水果"
                  :options="getFlowerPickerOptions(config.plant.market.excludeFlowerIds)"
                  show-search
                  option-filter-prop="label"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem label="指定好友" name="plant.market.buyFriendEnabled" tooltip="仅购买名单中的好友，与当前扫货策略同时生效；开启后自动关闭排除好友。名单为空时不购买。">
                <Switch v-model:checked="config.plant.market.buyFriendEnabled" @change="checked => { if (checked) config.plant.market.excludeFriendEnabled = false }" />
              </CustomFormItem>
              <CustomFormItem label="排除好友" name="plant.market.excludeFriendEnabled" tooltip="跳过名单中的好友，与当前扫货策略同时生效；开启后自动关闭指定好友。">
                <Switch v-model:checked="config.plant.market.excludeFriendEnabled" @change="checked => { if (checked) config.plant.market.buyFriendEnabled = false }" />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.plant.market.buyFriendEnabled || config.plant.market.excludeFriendEnabled"
                label="好友昵称 / ID"
                name="plant.market.buyFriendNames"
                tooltip="支持完整昵称或好友ID，可混填，输入后按回车添加；纯数字按ID匹配，昵称需包含区服前缀（如有）"
                extra="支持好友ID或完整昵称，可混填，每项输入后按回车添加。纯数字按ID匹配，昵称需包含区服前缀（如有）。指定好友仅购买名单中的好友，排除好友跳过名单中的好友。"
              >
                <CustomSelect
                  v-model:value="config.plant.market.buyFriendNames"
                  mode="tags"
                  placeholder="例如：s1047.曼冬 或 12345678"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="最小上架时长"
                name="plant.market.minPutTimeDiff"
                tooltip="只购买上架时间超过此时长的水果，0表示不限制。单位：秒"
              >
                <CustomInputNumber
                  v-model:value="config.plant.market.minPutTimeDiff"
                  :min="0"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
            </template>
          </div>
          <!-- 订单配置 -->
          <div v-if="activeTab === '订单'" class="config-section">
            <Divider orientation="left">居民订单</Divider>
            <CustomFormItem
              label="居民订单"
              name="order.resident.normalEnabled"
              tooltip="自动提交居民订单，不包括建材和绸缎订单，如果花库存不足，需要配合种植开启任务优先使用"
            >
              <Switch v-model:checked="config.order.resident.normalEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="居民订单上限"
              name="order.resident.normalMaxNum"
              tooltip="居民订单单日最大完成次数"
              v-if="config.order.resident.normalEnabled"
            >
              <CustomInputNumber
                v-model:value="config.order.resident.normalMaxNum"
                :min="0"
                :max="1200"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>
            <CustomFormItem
              label="绸缎订单"
              name="order.resident.satinEnabled"
              tooltip="自动提交绸缎订单，如果花库存不足，需要配合种植开启任务优先使用"
            >
              <Switch v-model:checked="config.order.resident.satinEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="绸缎订单上限"
              name="order.resident.satinMaxNum"
              tooltip="绸缎订单单日最大完成次数"
              v-if="config.order.resident.satinEnabled"
            >
              <CustomInputNumber
                v-model:value="config.order.resident.satinMaxNum"
                :min="0"
                :max="120"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>
            <CustomFormItem
              label="建材订单"
              name="order.resident.decorateEnabled"
              tooltip="自动提交建材订单，如果花库存不足，需要配合种植开启任务优先使用"
            >
              <Switch v-model:checked="config.order.resident.decorateEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="建材订单上限"
              name="order.resident.decorateMaxNum"
              tooltip="建材订单单日最大完成次数"
              v-if="config.order.resident.decorateEnabled"
            >
              <CustomInputNumber
                v-model:value="config.order.resident.decorateMaxNum"
                :min="0"
                :max="120"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>
            <CustomFormItem
              label="自定义订单时间"
              name="order.resident.timedEnabled"
              tooltip="开启后，居民、绸缎和建材订单仅在设置的每日时段内执行；支持跨午夜，开始与结束相同则视为全天"
            >
              <Switch v-model:checked="config.order.resident.timedEnabled" />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.order.resident.timedEnabled"
              label="设置时间"
              name="order.resident.startTime"
              tooltip="每日允许执行居民、绸缎和建材订单的开始与结束时间"
            >
              <Space align="center" wrap>
                <Select v-model:value="residentOrderStartHour" class="w-24!">
                  <Select.Option
                    v-for="h in residentOrderHourOptions"
                    :key="`start-${h}`"
                    :value="h"
                  >
                    {{ h }}时
                  </Select.Option>
                </Select>
                <Select v-model:value="residentOrderStartMinute" class="w-24!">
                  <Select.Option
                    v-for="m in residentOrderMinuteOptions"
                    :key="`start-${m}`"
                    :value="m"
                  >
                    {{ String(m).padStart(2, '0') }}分
                  </Select.Option>
                </Select>
                <span class="text-gray-400">至</span>
                <Select v-model:value="residentOrderEndHour" class="w-24!">
                  <Select.Option v-for="h in residentOrderHourOptions" :key="`end-${h}`" :value="h">
                    {{ h }}时
                  </Select.Option>
                </Select>
                <Select v-model:value="residentOrderEndMinute" class="w-24!">
                  <Select.Option
                    v-for="m in residentOrderMinuteOptions"
                    :key="`end-${m}`"
                    :value="m"
                  >
                    {{ String(m).padStart(2, '0') }}分
                  </Select.Option>
                </Select>
              </Space>
            </CustomFormItem>
            <!-- <CustomFormItem
             label="仅已培育"
             name="basic.hasSeparation"
              tooltip="仅提交已培育的水果"
           >
             <Switch v-model:checked="config.basic.hasSeparation" />
            </CustomFormItem> -->
            <CustomFormItem
              label="品质限定"
              name="order.resident.qualities"
              tooltip="仅提交指定品质的水果到居民订单"
              v-if="
                config.order.resident.normalEnabled ||
                config.order.resident.satinEnabled ||
                config.order.resident.decorateEnabled
              "
            >
              <CustomSelect
                v-model:value="config.order.resident.qualities"
                mode="multiple"
                :options="flowerQualityOptions"
                style="width: 100%"
              />
            </CustomFormItem>

            <Divider orientation="left">顾客订单</Divider>
            <CustomFormItem
              label="自动完成"
              name="order.customer.enabled"
              tooltip="自动完成顾客订单"
            >
              <Switch v-model:checked="config.order.customer.enabled" />
            </CustomFormItem>
            <CustomFormItem
              label="果园币数量"
              name="order.customer.floralCoinEnabled"
              tooltip="开启后会按设置达到果园币的数量才接，否则都拒绝，若设置3个果园币可能会导致顾客订单偏少，谨慎设置"
              v-if="config.order.customer.enabled"
            >
              <Switch
                :checked="config.order.customer.floralCoinEnabled"
                @change="handleCustomerFloralCoinEnabledChange"
              />
            </CustomFormItem>
            <CustomFormItem
              label="果园币"
              name="order.customer.floralCoinCount"
              v-if="config.order.customer.enabled && config.order.customer.floralCoinEnabled"
            >
              <Radio.Group
                v-model:value="config.order.customer.floralCoinCount"
                button-style="solid"
              >
                <Radio.Button :value="1">1</Radio.Button>
                <Radio.Button :value="2">2</Radio.Button>
                <Radio.Button :value="3">3</Radio.Button>
              </Radio.Group>
            </CustomFormItem>
            <CustomFormItem
              label="限时只做3果园币"
              name="order.customer.floralCoinTimedEnabled"
              tooltip="开启后，自定义时段内只做奖励至少3果园币的顾客订单，其他订单自动拒绝；时段外恢复上方设置的最低果园币数量"
              v-if="config.order.customer.enabled && config.order.customer.floralCoinEnabled"
            >
              <Switch v-model:checked="config.order.customer.floralCoinTimedEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="限时时段"
              name="order.customer.floralCoinStartTime"
              tooltip="每天按北京时间执行，可自定义开始和结束时间；支持跨午夜，开始与结束相同视为全天。到结束时间立即恢复原果园币数量设置"
              v-if="
                config.order.customer.enabled &&
                config.order.customer.floralCoinEnabled &&
                config.order.customer.floralCoinTimedEnabled
              "
            >
              <Space align="center" wrap>
                <Select v-model:value="customerCoinStartHour" class="w-24!" aria-label="限时开始小时">
                  <Select.Option v-for="h in residentOrderHourOptions" :key="h" :value="h">
                    {{ h }}时
                  </Select.Option>
                </Select>
                <Select
                  v-model:value="customerCoinStartMinute"
                  class="w-24!"
                  aria-label="限时开始分钟"
                >
                  <Select.Option v-for="m in residentOrderMinuteOptions" :key="m" :value="m">
                    {{ String(m).padStart(2, '0') }}分
                  </Select.Option>
                </Select>
                <span class="text-gray-400">至</span>
                <Select v-model:value="customerCoinEndHour" class="w-24!" aria-label="限时结束小时">
                  <Select.Option v-for="h in residentOrderHourOptions" :key="h" :value="h">
                    {{ h }}时
                  </Select.Option>
                </Select>
                <Select
                  v-model:value="customerCoinEndMinute"
                  class="w-24!"
                  aria-label="限时结束分钟"
                >
                  <Select.Option v-for="m in residentOrderMinuteOptions" :key="m" :value="m">
                    {{ String(m).padStart(2, '0') }}分
                  </Select.Option>
                </Select>
              </Space>
            </CustomFormItem>
            <CustomFormItem
              label="自动拒绝"
              name="order.customer.rejectEnabled"
              tooltip="自动拒绝无法培育且库存不足的订单"
              v-if="config.order.customer.enabled"
            >
              <Switch v-model:checked="config.order.customer.rejectEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="可种也拒绝"
              name="order.customer.rejectPlantable"
              tooltip="需同时开启自动拒绝。开启后，即使所需水果可以种植，成品不足且制作原料库存不足时也会拒绝该订单；原料足够直接制作的订单仍正常完成。"
              v-if="config.order.customer.enabled && config.order.customer.rejectEnabled"
            >
              <Switch v-model:checked="config.order.customer.rejectPlantable" />
            </CustomFormItem>
            <CustomFormItem
              label="金券顾客订单不拒绝"
              name="order.customer.keepGoldTicketOrder"
              tooltip="开启后，黄金榴莲活动进行期间带榴莲金券的顾客单将：1. 绕过果园币门槛和限时只做3果园币，正常制作与交付；2. 绕过自动拒绝及可种也拒绝；3. 缺可种植原料时正常参与土地补种（即使同单混有不可种/没种子原料，仍会提前补种其余可种原料；缺花瓶仍跳过）；4. 在低奖拒单、缺料拒单、制作与交付发包前均实时复核最新金券状态与活动时间（展示期或结束后恢复普通规则）。注意：遇到不能做的金券订单会导致卡订单，可配合下方子选项处理。"
              v-if="config.order.customer.enabled"
            >
              <Switch
                :checked="config.order.customer.keepGoldTicketOrder"
                @change="handleCustomerKeepGoldTicketChange"
              />
            </CustomFormItem>
            <CustomFormItem
              label="不能做的金券订单也拒绝"
              name="order.customer.rejectUnmakeableGoldTicketOrder"
              tooltip="仅在开启「金券顾客订单不拒绝」时生效。开启后，仅对缺少花瓶的金券顾客订单自动拒绝，避免卡订单；水果库存不足或未培育/没种子的金券订单不会拒绝（同单混有不可种原料时也会先提前补种其余可种原料，没种子的可自行去收）。"
              v-if="config.order.customer.enabled && config.order.customer.keepGoldTicketOrder"
            >
              <Switch v-model:checked="config.order.customer.rejectUnmakeableGoldTicketOrder" />
            </CustomFormItem>
            <CustomFormItem
              label="顾客订单上限"
              name="order.customer.customerMaxNum"
              tooltip="今日累计完成顾客订单达到此数量后停止完成，且不再为顾客订单种植花卉（1-9999）"
              v-if="config.order.customer.enabled"
            >
              <CustomInputNumber
                v-model:value="config.order.customer.customerMaxNum"
                :min="1"
                :max="9999"
              />
            </CustomFormItem>

            <Divider orientation="left">特供订单</Divider>
            <CustomFormItem label="自动完成" name="order.palace.enabled">
              <Switch v-model:checked="config.order.palace.enabled" />
            </CustomFormItem>
            <CustomFormItem
              label="品质限定"
              name="order.palace.qualities"
              tooltip="仅接受指定品质的特供订单，不符合时自动免费刷新一次（每天限1次），刷新后仍不符合则跳过"
              v-if="config.order.palace.enabled"
            >
              <CustomSelect
                v-model:value="config.order.palace.qualities"
                mode="multiple"
                :options="flowerQualityOptions"
                style="width: 100%"
              />
            </CustomFormItem>
            <CustomFormItem
              label="不论品质"
              name="order.palace.ignoreQuality"
              tooltip="开启后，若没有用户设置的品质，且没有免费刷新了，则会无视品质做完这个特供订单"
              v-if="config.order.palace.enabled"
            >
              <Switch v-model:checked="palaceIgnoreQuality" />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.order.palace.enabled"
              label="持续勾玉刷新"
              name="order.palace.diamondRefresh"
              tooltip="开启后，品质不符合时先使用免费刷新；免费次数耗尽后继续消耗勾玉刷新，直到出现已选品质"
            >
              <Switch
                :checked="palaceDiamondRefresh"
                @change="
                  (checked) => handleDiamondCostSwitchChange('order.palace.diamondRefresh', checked)
                "
                checked-children="已开启"
                un-checked-children="已关闭"
              />
            </CustomFormItem>
            <Alert
              v-if="config.order.palace.enabled && config.order.palace.diamondRefresh"
              type="warning"
              show-icon
              message="已开启持续勾玉刷新"
              description="免费刷新次数耗尽后仍会持续消耗勾玉，直到刷出符合品质限定的特供订单；开启后将自动关闭“不论品质”。"
              class="mb-6"
            />

            <Divider orientation="left">组团订单</Divider>
            <CustomFormItem label="自动完成" name="order.team.enabled" tooltip="自动完成团单">
              <Switch v-model:checked="config.order.team.enabled" />
            </CustomFormItem>
            <template v-if="config.order.team.enabled">
              <CustomFormItem label="再来一单" name="order.team.oneMore" tooltip="花费勾玉再来一单">
                <Switch
                  :checked="config.order.team.oneMore"
                  @change="
                    (checked) => handleDiamondCostSwitchChange('order.team.oneMore', checked)
                  "
                />
              </CustomFormItem>
              <CustomFormItem
                label="仅已培育"
                name="order.team.submitOnlyCultivatedFlowers"
                tooltip="仅提交已培育的水果"
              >
                <Switch v-model:checked="config.order.team.submitOnlyCultivatedFlowers" />
              </CustomFormItem>
              <CustomFormItem
                label="保留库存"
                name="order.team.reserveStock"
                tooltip="每种花提交团单后至少保留的库存；库存不足以同时支付订单消耗并满足保留数量时将刷新订单，填0则不额外保留"
              >
                <CustomInputNumber
                  v-model:value="config.order.team.reserveStock"
                  :min="0"
                  :max="9999999"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="团单模式"
                name="order.team.teamMode"
                tooltip="品质限定：只提交指定品质的水果；排除水果：碰到排除的水果就刷新，其余水果均可提交"
              >
                <Radio.Group v-model:value="config.order.team.teamMode">
                  <Space>
                    <Radio value="quality">品质限定</Radio>
                    <Radio value="exclude">排除水果</Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <!-- 品质限定模式 -->
              <CustomFormItem
                label="选择品质"
                name="order.team.qualities"
                tooltip="仅提交指定品质的水果到团单"
                v-if="config.order.team.teamMode === 'quality'"
              >
                <CustomSelect
                  v-model:value="config.order.team.qualities"
                  mode="multiple"
                  :options="flowerQualityOptions"
                  style="width: 100%"
                />
              </CustomFormItem>
              <!-- 排除水果模式 -->
              <CustomFormItem
                label="排除水果"
                name="order.team.excludeFlowerIds"
                tooltip="请选择排除的水果，团单碰到排除的水果就会跳过（刷新）"
                v-if="config.order.team.teamMode === 'exclude'"
              >
                <CustomSelect
                  v-model:value="config.order.team.excludeFlowerIds"
                  mode="multiple"
                  placeholder="请选择排除的水果"
                  :options="getFlowerPickerOptions(config.order.team.excludeFlowerIds)"
                  style="width: 100%"
                />
              </CustomFormItem>
            </template>
          </div>
          <!-- 公会配置 -->
          <div v-if="activeTab === '公会'" class="config-section">
            <Divider orientation="left">公会土地</Divider>
            <CustomFormItem label="自动收获" name="union.land.harvest">
              <Switch v-model:checked="config.union.land.harvest" />
            </CustomFormItem>
            <CustomFormItem
              label="自动种植"
              name="union.land.autoPlant"
              tooltip="自动种植空闲土地，自动将不符合限定条件的已种土地替换为目标水果"
            >
              <Switch v-model:checked="config.union.land.autoPlant" />
            </CustomFormItem>
            <template v-if="config.union.land.autoPlant">
              <CustomFormItem
                label="种植策略"
                name="union.land.plantMode"
                tooltip="指定品质（等级模式）和指定水果按培育等级优先选择最低等级水果，升级后自动重新选择；库存模式默认按库存不足轮流分配地块，开启种一地或指定水果后集中补足一种再换下一种"
              >
                <Radio.Group v-model:value="config.union.land.plantMode">
                  <Space direction="vertical">
                    <Radio value="quality">指定品质</Radio>
                    <Radio value="specific">指定水果</Radio>
                    <Radio value="lowStock">库存模式</Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <CustomFormItem
                label="指定品质"
                name="union.land.flowers"
                tooltip="留空则不限制品质"
                v-if="config.union.land.plantMode === 'quality'"
              >
                <CustomSelect
                  v-model:value="config.union.land.flowers"
                  mode="multiple"
                  :options="flowerQualityOptions"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="种植策略"
                name="union.land.qualityStrategy"
                v-if="config.union.land.plantMode === 'quality'"
              >
                <Radio.Group v-model:value="config.union.land.qualityStrategy">
                  <Space direction="vertical">
                    <Radio value="lowStock">库存模式</Radio>
                    <Radio value="level">等级模式</Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <CustomFormItem
                label="最低库存"
                name="union.land.qualityLowStockThreshold"
                tooltip="比如设置了500，那么就种植库存不足500的指定品质的水果，无视限制水果等级，指定品质的水果库存都有500了就不会种植了，请注意设置"
                v-if="config.union.land.plantMode === 'quality' && config.union.land.qualityStrategy === 'lowStock'"
              >
                <CustomInputNumber
                  v-model:value="config.union.land.qualityLowStockThreshold"
                  :min="1"
                  :max="99999"
                  :precision="0"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="指定水果"
                name="union.land.specificFlowerIds"
                tooltip="会种植指定的水果"
                v-if="config.union.land.plantMode === 'specific'"
              >
                <CustomSelect
                  v-model:value="config.union.land.specificFlowerIds"
                  mode="multiple"
                  placeholder="请选择水果"
                  :options="getFlowerPickerOptions(config.union.land.specificFlowerIds)"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="最低库存"
                name="union.land.lowStockThreshold"
                tooltip="比如设置了500，那么就种植库存不足500的水果，无视限制水果等级，所有水果库存都有500了就不会种植了，请注意设置"
                v-if="config.union.land.plantMode === 'lowStock'"
              >
                <CustomInputNumber
                  v-model:value="config.union.land.lowStockThreshold"
                  :min="1"
                  :max="9999999"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="种一地"
                name="union.land.lowStockPlantAllSame"
                tooltip="开启后，补库存时就会直接种一地一样的，在种的水果库存量达到了则会全部换种下一个没达到库存量的水果，此功能与临近收获不换果互斥"
                v-if="config.union.land.plantMode === 'lowStock'"
              >
                <Switch
                  v-model:checked="config.union.land.lowStockPlantAllSame"
                  @change="(checked) => { if (checked) config.union.land.lowStockWaitHarvest = false }"
                />
              </CustomFormItem>
              <CustomFormItem
                label="临近收获不换果"
                name="union.land.lowStockWaitHarvest"
                class="form-item--stack-mobile"
                tooltip="库存模式会随库存数量变化重新选果，容易频繁换种。开启后，距离下一次可收获的剩余时间小于设定分钟数时，保留当前水果，等收获成功后再按库存选择水果。仅库存模式生效，建议同时开启自动收获。"
                v-if="config.union.land.plantMode === 'lowStock'"
              >
                <Switch
                  v-model:checked="config.union.land.lowStockWaitHarvest"
                  @change="(checked) => { if (checked) config.union.land.lowStockPlantAllSame = false }"
                />
              </CustomFormItem>
              <CustomFormItem
                label="等待收获阈值（分钟）"
                name="union.land.lowStockWaitMinutes"
                class="form-item--stack-mobile"
                tooltip="例如设为5，剩余不足5分钟可收获的地块不换果，收获成功后再换种；剩余时间大于或等于5分钟时仍可按库存换种。空地正常种植。"
                v-if="config.union.land.plantMode === 'lowStock' && config.union.land.lowStockWaitHarvest"
              >
                <CustomInputNumber
                  v-model:value="config.union.land.lowStockWaitMinutes"
                  :min="1"
                  :max="999"
                  :precision="0"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="最高等级限制"
                name="union.land.maxFlowerLevel"
                tooltip="水果等级高于该值的不种，0表示不限制，比如设置了13，就会种植低于13级且为你所有水果里最低等级的水果"
                v-if="config.union.land.plantMode === 'quality' && config.union.land.qualityStrategy !== 'lowStock'"
              >
                <CustomInputNumber
                  v-model:value="config.union.land.maxFlowerLevel"
                  :min="0"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="排除水果"
                name="union.land.excludeEnabled"
                tooltip="设置了排除的水果就算库存0也不会种"
                v-if="['quality', 'lowStock'].includes(config.union.land.plantMode)"
              >
                <Switch
                  v-model:checked="config.union.land.excludeEnabled"
                  @change="(checked) => { if (checked) config.union.land.lowStockSpecificEnabled = false }"
                />
              </CustomFormItem>
              <CustomFormItem
                label="排除水果"
                name="union.land.excludeFlowerIds"
                v-if="['quality', 'lowStock'].includes(config.union.land.plantMode) && config.union.land.excludeEnabled"
              >
                <CustomSelect
                  v-model:value="config.union.land.excludeFlowerIds"
                  mode="multiple"
                  allow-empty
                  placeholder="请选择排除水果"
                  :options="getFlowerPickerOptions(config.union.land.excludeFlowerIds)"
                  show-search
                  option-filter-prop="label"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="指定水果"
                name="union.land.lowStockSpecificEnabled"
                tooltip="若设置了多种水果，只会种植这几种水果里库存最少的那种，种植达到指定库存了就会换一个水果继续种。与排除水果互斥；未选择水果时不种植。"
                v-if="config.union.land.plantMode === 'lowStock'"
              >
                <Switch
                  v-model:checked="config.union.land.lowStockSpecificEnabled"
                  @change="(checked) => { if (checked) config.union.land.excludeEnabled = false }"
                />
              </CustomFormItem>
              <CustomFormItem
                label="指定水果"
                name="union.land.lowStockSpecificFlowerIds"
                v-if="config.union.land.plantMode === 'lowStock' && config.union.land.lowStockSpecificEnabled"
              >
                <CustomSelect
                  v-model:value="config.union.land.lowStockSpecificFlowerIds"
                  mode="multiple"
                  allow-empty
                  placeholder="请选择水果"
                  :options="getFlowerPickerOptions(config.union.land.lowStockSpecificFlowerIds)"
                  show-search
                  option-filter-prop="label"
                  style="width: 100%"
                />
              </CustomFormItem>
            </template>

            <Divider orientation="left">公会商店</Divider>
            <FmlShopSettings v-model="config.union.fmlShop" />

            <Divider orientation="left">公会红包</Divider>
            <CustomFormItem label="抢红包" name="union.redBag.enabled"
              tooltip="默认关闭。活动期间每30秒查询一次本公会可抢红包，并自动抢取。">
              <Switch v-model:checked="config.union.redBag.enabled" />
            </CustomFormItem>
            <Divider orientation="left">公会建设</Divider>
            <CustomFormItem
              label="视频建设"
              name="union.build.free"
              tooltip="自动观看视频进行公会建设"
            >
              <Switch v-model:checked="config.union.build.free" />
            </CustomFormItem>
            <CustomFormItem
              label="金币建设"
              name="union.build.gld"
              tooltip="自动花费金币进行公会建设"
            >
              <Switch v-model:checked="config.union.build.gld" />
            </CustomFormItem>
            <CustomFormItem
              label="勾玉建设"
              name="union.build.dmd"
              tooltip="自动花费勾玉进行公会建设"
            >
              <Switch
                :checked="config.union.build.dmd"
                @change="(checked) => handleDiamondCostSwitchChange('union.build.dmd', checked)"
              />
            </CustomFormItem>

            <Divider orientation="left">公会分享</Divider>
            <CustomFormItem
              label="自动分享"
              name="union.flower.share"
              tooltip="自动分享花到公会分享栏"
            >
              <Switch v-model:checked="config.union.flower.share" />
            </CustomFormItem>
            <template v-if="config.union.flower.share">
              <CustomFormItem
                label="分享模式"
                name="union.flower.shareMode"
                tooltip="选择分享模式：品质模式或指定花模式"
              >
                <Radio.Group v-model:value="config.union.flower.shareMode">
                  <Space>
                    <Radio value="quality">指定品质</Radio>
                    <Radio value="specific">指定水果</Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <CustomFormItem
                label="品质限定"
                name="union.flower.shareQualities"
                tooltip="限定要分享到公会的水果品质"
                v-if="config.union.flower.shareMode === 'quality'"
              >
                <CustomSelect
                  v-model:value="config.union.flower.shareQualities"
                  mode="multiple"
                  :options="flowerQualityOptions"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="指定水果"
                name="union.flower.shareFlowerIds"
                tooltip="选择要分享到公会的具体水果"
                v-if="config.union.flower.shareMode === 'specific'"
              >
                <CustomSelect
                  v-model:value="config.union.flower.shareFlowerIds"
                  mode="multiple"
                  placeholder="选择要分享的水果"
                  :options="getFlowerPickerOptions(config.union.flower.shareFlowerIds)"
                  style="width: 100%"
                />
              </CustomFormItem>
            </template>

            <Divider orientation="left">公会摸花</Divider>
            <CustomFormItem
              label="自动摸花"
              name="union.flower.take"
              tooltip="自动摸取别人分享的花"
            >
              <Switch v-model:checked="config.union.flower.take" />
            </CustomFormItem>
            <template v-if="config.union.flower.take">
              <CustomFormItem
                label="摸花模式"
                name="union.flower.takeMode"
                tooltip="选择摸花模式：品质模式或指定花模式"
              >
                <Radio.Group v-model:value="config.union.flower.takeMode">
                  <Space>
                    <Radio value="quality">指定品质</Radio>
                    <Radio value="specific">指定水果</Radio>
                  </Space>
                </Radio.Group>
              </CustomFormItem>
              <CustomFormItem
                label="品质限定"
                name="union.flower.takeQualities"
                tooltip="限定要从公会拿取的水果品质"
                v-if="config.union.flower.takeMode === 'quality'"
              >
                <CustomSelect
                  v-model:value="config.union.flower.takeQualities"
                  mode="multiple"
                  :options="flowerQualityOptions"
                  style="width: 100%"
                />
              </CustomFormItem>
              <CustomFormItem
                label="指定水果"
                name="union.flower.takeFlowerIds"
                tooltip="选择要从公会摸取的具体水果"
                v-if="config.union.flower.takeMode === 'specific'"
              >
                <CustomSelect
                  v-model:value="config.union.flower.takeFlowerIds"
                  mode="multiple"
                  placeholder="选择要摸取的水果"
                  :options="getFlowerPickerOptions(config.union.flower.takeFlowerIds)"
                  style="width: 100%"
                />
              </CustomFormItem>
            </template>

            <Divider orientation="left">公会竞赛</Divider>
            <div class="preset-button-container mb-4">
              <a-button type="primary" @click="openFmlRaceQuickSetup">快速设置</a-button>
            </div>
            <CustomFormItem
              label="自动完成"
              name="union.fmlRace.enabled"
              tooltip="自动领取，完成公会竞赛任务"
            >
              <Switch v-model:checked="config.union.fmlRace.enabled" />
            </CustomFormItem>
            <CustomFormItem
              label="购买任务次数"
              name="union.fmlRace.autoBuyTaskCount"
              tooltip="开启自动完成且本期次数用尽并存在合格可接任务时，每次补买1次。不会超过下方本期上限、游戏限购或勾玉保留量。"
            >
              <Switch
                :checked="config.union.fmlRace.autoBuyTaskCount"
                @change="
                  (checked) =>
                    handleDiamondCostSwitchChange('union.fmlRace.autoBuyTaskCount', checked)
                "
              />
            </CustomFormItem>
            <template v-if="config.union.fmlRace.autoBuyTaskCount">
              <CustomFormItem
                label="本期最多购买次数"
                name="union.fmlRace.buyTaskLimit"
                tooltip="包含本期在游戏内已购买的次数，填0不购买；不是每天重新购买。"
              >
                <CustomInputNumber
                  v-model:value="config.union.fmlRace.buyTaskLimit"
                  :min="0"
                  :max="1000"
                  :precision="0"
                />
              </CustomFormItem>
              <CustomFormItem
                label="购买次数保留勾玉"
                name="union.fmlRace.buyTaskDiamondReserve"
                tooltip="购买后勾玉余额不得低于此数，填0不额外保留。"
              >
                <CustomInputNumber
                  v-model:value="config.union.fmlRace.buyTaskDiamondReserve"
                  :min="0"
                  :max="1000000000"
                  :precision="0"
                />
              </CustomFormItem>
            </template>
            <CustomFormItem
              label="自动启用模块"
              name="union.fmlRace.autoEnableModules"
              tooltip="根据任务类型自动启用相关模块，任务完成后自动恢复原始配置"
            >
              <Switch v-model:checked="config.union.fmlRace.autoEnableModules" />
            </CustomFormItem>
            <CustomFormItem
              label="种植任务用加速卡"
              name="union.fmlRace.useSpeedUpTicketInTask"
              tooltip="公会竞赛种植任务期间临时开启加速卡，忽略加速卡上限（任务结束后自动恢复原始配置）"
            >
              <Switch v-model:checked="config.union.fmlRace.useSpeedUpTicketInTask" />
            </CustomFormItem>
            <CustomFormItem
              label="前置加速"
              name="union.fmlRace.preSpeedUpTicketInTask"
              tooltip="默认关闭。已接且未完成的指定收获任务期间，按剩余收获需求计算地块数，计入已有竞赛水果的剩余波次、进阶增产和现有空地，只用加速卡逐茬腾出还缺的非竞赛地块并按需补种；背包库存不抵扣，其他旧作物保留。竞赛确认种够后，多余空地释放给其他订单与普通种植方案；期间竞赛优先，忽略其他订单优先级、种植模板和整组等待，暂停新种果灵及普通水果延迟收获；已有果灵及其延迟保留，不铲地腾位。前置加速不受每日上限、成熟时间和保留张数限制，多茬作物可能消耗多张卡。竞赛水果自身加速仍由原开关控制。取消后保存并停止、重新启动账号任务，即恢复原逻辑。"
            >
              <Switch v-model:checked="config.union.fmlRace.preSpeedUpTicketInTask" />
            </CustomFormItem>
            <Divider orientation="left" :orientation-margin="0">接取规则</Divider>
            <p class="fml-race-rule-help">
              只接取最低分 ≤ 任务分数 ≤ 最高分的任务；未开启的类型不接取。
              自己升级过的任务最低分超过普通任务未升级最低分的 2 倍时，自动调整为 2 倍；未超过则保持不变。
            </p>
            <CustomFormItem
              v-for="rule in fmlRaceAcceptRuleOptions"
              :key="rule.key"
              :label="rule.label"
              :name="`union.fmlRace.acceptRules.${rule.key}`"
              :tooltip="rule.tooltip"
              class="fml-race-accept-rule-item"
              :validate-status="getFmlRaceScoreRangeError(config.union.fmlRace.acceptRules[rule.key]) ? 'error' : undefined"
              :help="getFmlRaceScoreRangeError(config.union.fmlRace.acceptRules[rule.key]) || undefined"
            >
              <div class="fml-race-accept-rule-controls">
                <Switch v-model:checked="config.union.fmlRace.acceptRules[rule.key].enabled" />
                <label class="fml-race-score-field">
                  <span>最低分</span>
                <CustomInputNumber
                  v-model:value="config.union.fmlRace.acceptRules[rule.key].minScore"
                  :disabled="!config.union.fmlRace.acceptRules[rule.key].enabled"
                  :min="1"
                  :max="rule.key === 'selfUpgrade' ? getFmlRaceSelfUpgradeMinScoreLimit(config.union.fmlRace.acceptRules.normal.minScore) : 99"
                  @blur="clampFmlRaceSelfUpgradeMinScore(config.union.fmlRace.acceptRules)"
                  :precision="0"
                  :aria-label="`${rule.label}最低分数`"
                  class="fml-race-rule-score"
                />
                </label>
                <span class="fml-race-range-separator" aria-hidden="true">—</span>
                <label class="fml-race-score-field">
                  <span>最高分</span>
                  <CustomInputNumber
                    v-model:value="config.union.fmlRace.acceptRules[rule.key].maxScore"
                    :disabled="!config.union.fmlRace.acceptRules[rule.key].enabled"
                    :min="1"
                    :max="99"
                    :precision="0"
                    :aria-label="`${rule.label}最高分数`"
                    class="fml-race-rule-score"
                  />
                </label>
              </div>
            </CustomFormItem>
            <CustomFormItem
              v-if="config.union.fmlRace.acceptRules.otherUpgrade.enabled"
              label="他人升级任务成员"
              name="union.fmlRace.acceptRules.otherUpgrade.memberMode"
            >
              <Radio.Group v-model:value="config.union.fmlRace.acceptRules.otherUpgrade.memberMode">
                <Space>
                  <Radio value="all">全部成员</Radio>
                  <Radio value="specified">指定成员</Radio>
                </Space>
              </Radio.Group>
            </CustomFormItem>
            <CustomFormItem
              v-if="showSpecifiedUpgradeMembers"
              label="指定成员名称"
              name="union.fmlRace.specifiedUpgradePlayers"
              tooltip="可填写多个成员名称，按回车添加下一个；只接这些成员升级的任务"
            >
              <CustomSelect
                v-model:value="config.union.fmlRace.specifiedUpgradePlayers"
                mode="tags"
                placeholder="输入成员名称后按回车"
                :token-separators="[',', '，']"
                style="width: 100%"
              />
            </CustomFormItem>
            <CustomFormItem
              v-if="showSpecifiedUpgradeMembers"
              label="公会玩家"
              tooltip="点一下读取公会所有玩家名字，支持输入名字搜索；选择名字后会自动添加到指定成员里"
            >
              <div class="w-full max-w-[480px] flex flex-col gap-2">
                <a-button
                  :loading="guildMembersLoading"
                  :disabled="guildMembersLoading"
                  @click="fetchGuildMemberNames"
                >
                  读取公会所有玩家名字
                </a-button>
                <Select
                  v-if="guildMemberOptions.length"
                  v-model:value="selectedGuildMember"
                  :options="guildMemberOptions"
                  placeholder="输入玩家名搜索，选择后自动添加"
                  show-search
                  allow-clear
                  :filter-option="filterGuildMemberOption"
                  @select="addSpecifiedUpgradePlayer"
                />
              </div>
            </CustomFormItem>
            <CustomFormItem
              label="勾玉升级任务"
              name="union.fmlRace.upgradeTask"
              tooltip="领取任务后花费勾玉自动升级。"
            >
              <Switch
                :checked="config.union.fmlRace.upgradeTask"
                @change="
                  (checked) => handleDiamondCostSwitchChange('union.fmlRace.upgradeTask', checked)
                "
              />
            </CustomFormItem>
            <CustomFormItem
              label="完成已接任务"
              name="union.fmlRace.completeTakenTask"
              tooltip="仅普通模式生效：开启后会完成已接取的任务，不判断优先级和分数；目标水果未培育或指定果艺无法制作时，会先输出事件再放弃。果艺缺少的水果已培育时，会安排补种。小号升级或刷新开启时，此项不生效，原勾选保留。"
            >
              <Switch
                v-model:checked="config.union.fmlRace.completeTakenTask"
                :disabled="fmlRaceSmallAccountMode"
              />
              <p v-if="fmlRaceSmallAccountMode" class="fml-race-taken-task-help">
                {{ fmlRaceCompleteTakenTaskInactiveNotice }}
              </p>
              <p v-else class="fml-race-taken-task-help">
                开启后会完成已接取的任务，不判断优先级和分数；未培育所需水果、无法完成时会放弃。
              </p>
            </CustomFormItem>
            <CustomFormItem
              label="避开有进度任务"
              name="union.fmlRace.avoidProgressTask"
              tooltip="开启后，只要任务已有进度（别人做了一半后放弃的任务），即使满足其他接取条件也不会接取。"
            >
              <Switch v-model:checked="config.union.fmlRace.avoidProgressTask" />
            </CustomFormItem>
            <CustomFormItem
              label="接指定水果"
              name="union.fmlRace.harvestTaskFlowerFilterEnabled"
              tooltip="开启后，只接指定水果的种植收获任务；仍须满足对应接取规则的开关、分数区间和任务优先级。"
            >
              <Switch v-model:checked="config.union.fmlRace.harvestTaskFlowerFilterEnabled" />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.union.fmlRace.harvestTaskFlowerFilterEnabled"
              label="指定水果"
              name="union.fmlRace.harvestTaskFlowerIds"
            >
              <CustomSelect
                v-model:value="config.union.fmlRace.harvestTaskFlowerIds"
                mode="multiple"
                placeholder="请选择水果"
                :options="getFlowerPickerOptions(config.union.fmlRace.harvestTaskFlowerIds)"
                style="width: 100%"
              />
            </CustomFormItem>
            <CustomFormItem
              label="任务优先级"
              name="union.fmlRace.taskTypePriority"
              tooltip="设置每种任务类型的接取优先级。数字越小越优先；填 0 表示不接此类任务。优先级相同时分数高优先。"
            >
              <div class="w-full max-w-[420px] flex flex-col gap-2">
                <div
                  v-for="item in fmlRaceTaskTypes"
                  :key="item.key"
                  class="flex items-center justify-between gap-2"
                >
                  <span class="text-sm min-w-[100px]">{{ item.label }}</span>
                  <CustomInputNumber
                    v-model:value="config.union.fmlRace.taskTypePriority[item.key]"
                    :min="0"
                    :max="99"
                    class="w-20!"
                  />
                </div>
              </div>
            </CustomFormItem>
            <CustomFormItem
              label="删除低分任务"
              name="union.fmlRace.deleteTask"
              tooltip="会长/副会长专属：开启后可执行低分删除、超时无人认领删除和删除指定种植水果任务"
            >
              <Switch v-model:checked="config.union.fmlRace.deleteTask" />
            </CustomFormItem>
            <CustomFormItem
              label="删除分数上限"
              name="union.fmlRace.deleteTaskMaxScore"
              tooltip="低于此分数的未领取任务将被自动删除"
              v-if="config.union.fmlRace.deleteTask"
            >
              <CustomInputNumber
                v-model:value="config.union.fmlRace.deleteTaskMaxScore"
                :min="0"
                :max="60"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>
            <CustomFormItem
              label="不删有进度的任务"
              name="union.fmlRace.keepProgressTask"
              tooltip="开启后，服务器记录已有进度的公共任务不会被自动删除（适用于低分、超时无人认领和删除指定种植水果任务）；进度为0的任务仍按原删除规则判断。与“不接有进度的任务”独立设置。"
              v-if="config.union.fmlRace.deleteTask"
            >
              <Switch v-model:checked="config.union.fmlRace.keepProgressTask" />
            </CustomFormItem>
            <CustomFormItem
              label="保留原金"
              name="union.fmlRace.keepSystemUpgrade"
              tooltip="开启后会保留系统自动出的原金任务，不判断分数（对删除指定种植水果任务不生效）"
              v-if="config.union.fmlRace.deleteTask"
            >
              <Switch v-model:checked="config.union.fmlRace.keepSystemUpgrade" />
            </CustomFormItem>
            <CustomFormItem
              label="保留已升级"
              name="union.fmlRace.keepPlayerUpgrade"
              tooltip="开启后会保留玩家用勾玉升级过的任务，不判断分数（对删除指定种植水果任务不生效）"
              v-if="config.union.fmlRace.deleteTask"
            >
              <Switch v-model:checked="config.union.fmlRace.keepPlayerUpgrade" />
            </CustomFormItem>
            <CustomFormItem
              label="多少分钟无人认领删除"
              name="union.fmlRace.deleteUnclaimedTask"
              tooltip="会根据设置删除多少分钟内无人领取的任务，不判断分数。保留原金、保留已升级开启则这两种就不删除，删除其他的。"
              v-if="config.union.fmlRace.deleteTask"
            >
              <Switch v-model:checked="config.union.fmlRace.deleteUnclaimedTask" />
            </CustomFormItem>
            <CustomFormItem
              label="分钟"
              name="union.fmlRace.deleteUnclaimedMinutes"
              v-if="config.union.fmlRace.deleteTask && config.union.fmlRace.deleteUnclaimedTask"
            >
              <CustomInputNumber
                v-model:value="config.union.fmlRace.deleteUnclaimedMinutes"
                :min="1"
                :max="999"
                class="w-42! sm:w-48!"
              />
            </CustomFormItem>
            <CustomFormItem
              label="删除指定种植水果任务"
              name="union.fmlRace.deleteSpecifiedFlowerTask"
              tooltip="开启后，会删除名单内水果的无人接取种植收获任务，不判断分数，不受删除分数上限、保留原金和保留已升级影响（系统升级和玩家升级也会删除）；仍受“不删有进度的任务”保护。冷却中的任务不删，未选择水果时不执行此规则。"
              v-if="config.union.fmlRace.deleteTask"
            >
              <Switch v-model:checked="config.union.fmlRace.deleteSpecifiedFlowerTask" />
            </CustomFormItem>
            <CustomFormItem
              label="删除指定种植水果任务"
              name="union.fmlRace.deleteSpecifiedFlowerIds"
              tooltip="选择要删除其种植收获任务的水果，可多选；与种植、接取和升级水果列表独立。"
              v-if="config.union.fmlRace.deleteTask && config.union.fmlRace.deleteSpecifiedFlowerTask"
            >
              <CustomSelect
                v-model:value="config.union.fmlRace.deleteSpecifiedFlowerIds"
                mode="multiple"
                allow-empty
                show-search
                option-filter-prop="label"
                placeholder="请选择水果"
                :options="getFlowerPickerOptions(config.union.fmlRace.deleteSpecifiedFlowerIds)"
                style="width: 100%"
              />
            </CustomFormItem>
            <CustomFormItem
              label="小号专属"
              name="union.fmlRace.smallAccountExclusiveEnabled"
              tooltip="本功能为小号专用，会消耗勾玉。新接取任务仍需满足上方四类接取规则，再按下方条件刷新或升级后放弃；升级或刷新任一开启时，“完成已接任务”不生效，原勾选保留，关闭两项后恢复。"
            >
              <Switch
                :checked="config.union.fmlRace.smallAccountExclusiveEnabled"
                @change="handleSmallAccountExclusiveChange"
              />
            </CustomFormItem>
            <template v-if="config.union.fmlRace.smallAccountExclusiveEnabled">
              <CustomFormItem
                label="勾玉升级任务"
                name="union.fmlRace.onlyDiamondUpgradeTask"
                tooltip="付费模式：仍需满足上方四类接取规则，再按升级最低积分及任务优先级判断；执行勾玉升级后放弃。可与勾玉刷新同时开启；此模式下“完成已接任务”不生效。"
              >
                <Switch
                  :checked="config.union.fmlRace.onlyDiamondUpgradeTask"
                  @change="
                    (checked) =>
                      handleDiamondCostSwitchChange('union.fmlRace.onlyDiamondUpgradeTask', checked)
                  "
                />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.union.fmlRace.onlyDiamondUpgradeTask"
                label="升级最低积分"
                name="union.fmlRace.minDiamondUpgradeScore"
                tooltip="只升级达到该分数且任务优先级大于等于1的任务，默认24，范围1-99。"
              >
                <CustomInputNumber
                  v-model:value="config.union.fmlRace.minDiamondUpgradeScore"
                  :min="1"
                  :max="99"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="勾玉刷新任务"
                name="union.fmlRace.diamondRefreshTask"
                tooltip="付费模式：仍需满足上方四类接取规则，再接取积分小于等于低分阈值的任务进行刷新，达到目标后放弃；同时开启勾玉升级且达到条件时才升级。此模式下“完成已接任务”不生效。"
              >
                <Switch
                  :checked="config.union.fmlRace.diamondRefreshTask"
                  @change="
                    (checked) =>
                      handleDiamondCostSwitchChange('union.fmlRace.diamondRefreshTask', checked)
                  "
                />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.union.fmlRace.diamondRefreshTask"
                label="勾玉刷新档位"
                name="union.fmlRace.diamondRefreshType"
                tooltip="对应游戏内三档勾玉刷新：1档消耗2勾玉（保底1分）、2档消耗8勾玉（保底14分）、3档消耗16勾玉（保底21分）。"
              >
                <CustomSelect
                  v-model:value="config.union.fmlRace.diamondRefreshType"
                  :options="fmlRaceDiamondRefreshTypeOptions"
                  wide
                />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.union.fmlRace.diamondRefreshTask"
                label="接取低分阈值"
                name="union.fmlRace.diamondRefreshBelowScore"
                tooltip="仅接取积分小于等于该分数的未升级任务进行勾玉刷新，默认14，范围1-99。"
              >
                <CustomInputNumber
                  v-model:value="config.union.fmlRace.diamondRefreshBelowScore"
                  :min="1"
                  :max="99"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.union.fmlRace.diamondRefreshTask"
                label="刷新目标积分"
                name="union.fmlRace.diamondRefreshTargetScore"
                tooltip="刷新达到该分数后停止并放弃；若同时开启勾玉升级任务，只有达到独立升级最低分且优先级大于等于1时才升级。默认24，范围1-99。"
              >
                <CustomInputNumber
                  v-model:value="config.union.fmlRace.diamondRefreshTargetScore"
                  :min="1"
                  :max="99"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
              <CustomFormItem
                label="种植收获细化"
                name="union.fmlRace.harvestUpgradeRefine"
                tooltip="仅约束勾玉升级条件：种植收获任务只有包含指定水果、达到升级最低积分且优先级大于等于1时才升级；不影响独立的刷新目标判断。"
              >
                <Switch v-model:checked="config.union.fmlRace.harvestUpgradeRefine" />
              </CustomFormItem>
              <CustomFormItem
                v-if="config.union.fmlRace.harvestUpgradeRefine"
                label="指定水果"
                name="union.fmlRace.harvestUpgradeFlowerIds"
                tooltip="未选择水果时，不会升级任何种植收获任务。"
              >
                <CustomSelect
                  v-model:value="config.union.fmlRace.harvestUpgradeFlowerIds"
                  mode="multiple"
                  show-search
                  option-filter-prop="label"
                  :options="getFlowerPickerOptions(config.union.fmlRace.harvestUpgradeFlowerIds)"
                  class="w-full sm:w-80"
                  placeholder="请选择指定水果"
                />
              </CustomFormItem>
              <CustomFormItem
                label="保留勾玉"
                name="union.fmlRace.diamondUpgradeReserve"
                tooltip="刷新和升级共用该保留值，任一步操作后勾玉低于此值都将停止；填0则不保留。"
              >
                <CustomInputNumber
                  v-model:value="config.union.fmlRace.diamondUpgradeReserve"
                  :min="0"
                  :max="9999999"
                  class="w-42! sm:w-48!"
                />
              </CustomFormItem>
            </template>
            <Divider orientation="left">公会竞赛积分兑换</Divider>
            <CustomFormItem
              label="自动领取"
              name="union.redPacket.enabled"
              tooltip="开启后会自动领取公会竞赛奖励，并且兑换材料，不想自动领取的勿开"
            >
              <Switch v-model:checked="config.union.redPacket.enabled" />
            </CustomFormItem>

            <Divider orientation="left">能量森林</Divider>
            <CustomFormItem label="自动收集能量" name="union.fmlForest.enabled">
              <Switch v-model:checked="config.union.fmlForest.enabled" />
            </CustomFormItem>
          </div>

          <!-- 活动设置：奇幻果园卡册与限时活动。 -->
          <div v-if="activeTab === '活动'" class="config-section">
            <Divider orientation="left">卡册活动</Divider>
            <CustomFormItem
              label="领取卡册任务奖励"
              name="activity.actCardCollect.enabledCardCollect"
              tooltip="领取已完成的卡册任务奖励和已达标的进度奖励，不自动开卡包。"
            >
              <Switch v-model:checked="config.activity.actCardCollect.enabledCardCollect" />
            </CustomFormItem>
            <CustomFormItem
              label="自动开启卡包"
              name="activity.actCardCollect.enabledOpenCardPack"
              tooltip="默认关闭。自动逐个开启已有的1～5星普通卡包，不使用自选卡、不购买卡包；可独立开启。"
            >
              <Switch v-model:checked="config.activity.actCardCollect.enabledOpenCardPack" />
            </CustomFormItem>
            <CustomFormItem label="自动购买勾玉礼包" name="activity.actCardCollect.enabledJadeGift"
              tooltip="默认关闭。开启后按顺序领取免费档并购买全部可购买的勾玉档位，直到售罄或勾玉不足；会持续消耗勾玉，价格以当期活动为准。">
              <Switch :checked="config.activity.actCardCollect.enabledJadeGift"
                @change="(checked) => handleDiamondCostSwitchChange('activity.actCardCollect.enabledJadeGift', checked === true)" />
            </CustomFormItem>
            <CustomFormItem label="自动扦插育果" name="activity.actCardCollect.enabledCuttingFruit"
              tooltip="默认关闭。领取平时浇水累计任务获得的培养液（最多20份），依次浇灌未完成的活动土地，补领进度回馈及已解锁的豪华奖励。不额外买水，不购买豪华特权。">
              <Switch v-model:checked="config.activity.actCardCollect.enabledCuttingFruit" />
            </CustomFormItem>
            <CustomFormItem label="自动缀果成糕" name="activity.actCardCollect.enabledFruitCake"
              tooltip="默认关闭。使用收获水果获得的已有果酱逐次制作蛋糕，补领普通进度回馈及已解锁的豪华奖励；消耗和次数上限以当期活动为准，不购买豪华特权。">
              <Switch v-model:checked="config.activity.actCardCollect.enabledFruitCake" />
            </CustomFormItem>
            <Divider orientation="left">添金进岁</Divider>
            <CustomFormItem label="添金七日福利签到" name="activity.hdReward.hd6009SignEnabled"
              tooltip="默认关闭。领取添金进岁中已达到登录天数、尚未领取的七日福利，可补领已解锁奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd6009SignEnabled" />
            </CustomFormItem>
            <CustomFormItem label="岁岁聚宝每日任务与进度领奖" name="activity.hdReward.hd6008TaskRewardEnabled"
              tooltip="默认关闭。领取每日任务、广告任务、全部任务奖励，以及68、198、520聚宝值的进度奖励（展示期仅领进度奖励）。">
              <Switch v-model:checked="config.activity.hdReward.hd6008TaskRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动聚宝" name="activity.hdReward.hd6008DrawEnabled"
              tooltip="默认关闭。有聚宝袋时按50、10、1次自动聚宝；达到520后仍会使用已有聚宝袋领取道具奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd6008DrawEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动购买聚宝勾玉礼包" name="activity.hdReward.hd6008GiftEnabled"
              tooltip="需开启自动聚宝。先用已有聚宝袋，用完后用勾玉逐包购买并继续聚宝；聚宝值达到520立即停止购买。本期每包50勾玉换10个聚宝袋，每日限购10次，不购买现金礼包，实际以游戏为准。">
              <Switch :checked="config.activity.hdReward.hd6008GiftEnabled"
                :disabled="!config.activity.hdReward.hd6008DrawEnabled"
                @change="(checked) => handleDiamondCostSwitchChange('activity.hdReward.hd6008GiftEnabled', checked === true)" />
            </CustomFormItem>
            <Divider orientation="left">冬夜传说</Divider>
            <CustomFormItem label="自动领取每日登录奖励" name="activity.winterLegend.signEnabled"
              tooltip="默认关闭。领取冬夜传说「登录有礼」中已达到登录天数、尚未领取的每日登录奖励，可补领已解锁天数。">
              <Switch v-model:checked="config.activity.winterLegend.signEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动领取暖冬礼愿每日任务奖励" name="activity.winterLegend.taskRewardEnabled"
              tooltip="默认关闭。领取暖冬礼愿已达标的每日任务、视频广告任务、完成今日所有任务奖励（赠送雪夜之星），以及已达标的心愿值进度宝箱（68/198/520）。">
              <Switch v-model:checked="config.activity.winterLegend.taskRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动打开心愿袜子" name="activity.winterLegend.openSockEnabled"
              tooltip="默认关闭。有心愿礼袜时按50、10、1次自动打开，并领取已达标的心愿值进度宝箱；达到520后仍会使用已有心愿礼袜领取奖励。">
              <Switch v-model:checked="config.activity.winterLegend.openSockEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动购买暖冬礼包" name="activity.winterLegend.buyGiftEnabled"
              tooltip="需开启自动打开心愿袜子。先用已有心愿礼袜，用完且心愿值未达520时用勾玉逐包购买已解锁的暖冬勾玉礼包（60勾玉/12礼袜，限购与解锁时间以游戏当期配置为准；不购买现金礼包），心愿值达到520立即停止购买。">
              <Switch :checked="config.activity.winterLegend.buyGiftEnabled"
                :disabled="!config.activity.winterLegend.openSockEnabled"
                @change="(checked) => handleDiamondCostSwitchChange('activity.winterLegend.buyGiftEnabled', checked === true)" />
            </CustomFormItem>
            <CustomFormItem label="自动雪夜逐星抽奖" name="activity.winterLegend.starDrawEnabled"
              tooltip="默认关闭。自动消耗已有雪夜之星（含暖冬礼愿每日全任务赠送）按10、1次进行雪夜逐星抽奖，并领取已达标的累计逐星进度奖励（45/90/180/270/360次）；不购买逐星礼包。">
              <Switch v-model:checked="config.activity.winterLegend.starDrawEnabled" />
            </CustomFormItem>
            <Divider orientation="left">甜韵果园</Divider>
            <CustomFormItem label="自动采摘" name="activity.sweetOrchard.pickEnabled"
              tooltip="默认关闭。活动期间自动执行一键采摘（每日上限20次，以游戏当期配置为准），获得水果与采摘积分。">
              <Switch v-model:checked="config.activity.sweetOrchard.pickEnabled" />
            </CustomFormItem>
            <CustomFormItem label="领取积分达标奖励" name="activity.sweetOrchard.rewardEnabled"
              tooltip="默认关闭。累计采摘积分达标后自动领取进度宝箱（头像框、专属称号等），活动期与展示期均可领取。">
              <Switch v-model:checked="config.activity.sweetOrchard.rewardEnabled" />
            </CustomFormItem>
            <Divider orientation="left">红包雨</Divider>
            <CustomFormItem label="自动领红包雨" name="activity.redPacketRain.enabled"
              tooltip="默认关闭。在每日红包雨指定时段内（按服务端配置时段自动判断，如08:00-08:30、12:00-12:30、21:00-21:30）自动抢取当日剩余红包。">
              <Switch v-model:checked="config.activity.redPacketRain.enabled" />
            </CustomFormItem>
            <CustomFormItem label="自动分享增加次数" name="activity.redPacketRain.shareEnabled"
              tooltip="默认关闭。每日自动触发活动分享增加1次抢红包次数（基础5次+分享1次共6次），不消耗勾玉与广告；不含外部社媒发帖。">
              <Switch v-model:checked="config.activity.redPacketRain.shareEnabled" />
            </CustomFormItem>
            <Divider orientation="left">好韵相伴</Divider>
            <CustomFormItem label="自动使用星光棒" name="activity.goodLuckCall.playEnabled"
              tooltip="默认关闭。每日自动进入活动领取赠送星光棒，并按10/5/1次自动消耗已有星光棒获取松果币。">
              <Switch v-model:checked="config.activity.goodLuckCall.playEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动签到" name="activity.goodLuckCall.signEnabled"
              tooltip="默认关闭。仅领取当天免费签到奖励，不消耗勾玉进行历史补签。">
              <Switch v-model:checked="config.activity.goodLuckCall.signEnabled" />
            </CustomFormItem>
            <CustomFormItem label="领取全服次数达标奖励" name="activity.goodLuckCall.boxRewardEnabled"
              tooltip="默认关闭。全服好韵相伴次数达标后自动领取各档进度奖励，活动期与展示期均可领取。">
              <Switch v-model:checked="config.activity.goodLuckCall.boxRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="松果小铺兑换" name="activity.goodLuckCall.shopEnabled"
              tooltip="默认关闭。活动期与展示期使用松果币按下方顺序兑换商品；已拥有或达限购自动跳至下一件。">
              <Switch v-model:checked="config.activity.goodLuckCall.shopEnabled" />
            </CustomFormItem>
            <CustomFormItem label="松果小铺兑换顺序" name="activity.goodLuckCall.shopItemIds"
              tooltip="按选择顺序优先兑换；平时首件松果币不足时存币等待，进入下方临期清仓窗口后顺延兑换后续可买商品。留空不兑换，价格与限购以当期游戏为准。">
              <Select v-model:value="config.activity.goodLuckCall.shopItemIds" mode="multiple"
                :disabled="!config.activity.goodLuckCall.shopEnabled" placeholder="按优先顺序选择商品"
                style="width: 100%; max-width: 440px" option-filter-prop="label"
                :options="[
                  { value: 33996, label: '松雪衔韵（种子） · 20000松果币 · 限购1' },
                  { value: 32143, label: '星璃瓷浆果（种子） · 5000松果币 · 限购1' },
                  { value: 31095, label: '雾汐满天星（种子） · 4000松果币 · 限购1' },
                  { value: 5316, label: '雪韵琼篮（花瓶） · 3000松果币 · 限购1' },
                  { value: 13050, label: '好韵相伴（头像框） · 4000松果币 · 限购1' },
                  { value: 12028, label: '好韵相伴（称号） · 2500松果币 · 限购1' },
                  { value: 15015, label: '好韵相伴（聊天框） · 2500松果币 · 限购1' },
                  { value: 4001210, label: '垂云发髻（装扮） · 3000松果币 · 限购1' },
                  { value: 4001211, label: '春意盈盈（装扮） · 限购1' },
                  { value: 4001212, label: '花间春色（装扮） · 限购1' },
                  { value: 4001213, label: '拈花寄韵（装扮） · 限购1' },
                  { value: 4001214, label: '花簪凝露（装扮） · 限购1' },
                  { value: 4001215, label: '垂珠听春（装扮） · 限购1' },
                  { value: 4001217, label: '踏春绣鞋（装扮） · 限购1' },
                  { value: 32142, label: '晴羽雏菊（种子） · 限购1' },
                  { value: 1, label: '勾玉' },
                  { value: 1101, label: '百果券' },
                  { value: 1010, label: '加速卡' },
                  { value: 5, label: '水滴' },
                  { value: 1017, label: '珍果炼露' },
                  { value: 1004, label: '随机培育材料' },
                  { value: 2, label: '金币' },
                ]" />
            </CustomFormItem>
            <CustomFormItem v-if="config.activity.goodLuckCall.shopEnabled"
              label="小铺临期清仓（分钟）" name="activity.goodLuckCall.shopClearBeforeEndMinutes"
              tooltip="在最终展示截止前N分钟内，若高优先级商品仍买不起则顺延兑换后续可买商品避免松果币过期；设为0则始终严格存币不跳过。">
              <CustomInputNumber v-model:value="config.activity.goodLuckCall.shopClearBeforeEndMinutes"
                :min="0" :max="1440" :precision="0" class="w-42! sm:w-48!" style="max-width: 100%" />
            </CustomFormItem>
            <Divider orientation="left">缤纷冒险</Divider>
            <CustomFormItem label="冒险七日福利签到" name="activity.actMonopoly.signEnabled"
              tooltip="默认关闭。按累计登录天数顺序领取缤纷冒险七日福利，可补领已解锁的免费奖励。">
              <Switch v-model:checked="config.activity.actMonopoly.signEnabled" />
            </CustomFormItem>
            <CustomFormItem label="冒险每日任务领奖" name="activity.actMonopoly.taskRewardEnabled"
              tooltip="默认关闭。领取已达标的每日任务与今日全部任务完成奖励；视频广告任务仅在免广告权益有效或广告会话已完成时领取。">
              <Switch v-model:checked="config.activity.actMonopoly.taskRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="好友互助赠礼与收礼" name="activity.actMonopoly.friendHelpEnabled"
              tooltip="默认关闭。自动一键领取好友赠送礼物（每日上限4次）、领取每日收礼成就奖励，并向好友赠送礼物（优先回赠给我送礼的好友，每日上限4次）。">
              <Switch v-model:checked="config.activity.actMonopoly.friendHelpEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动摇幸运骰子" name="activity.actMonopoly.diceEnabled"
              tooltip="默认关闭。优先使用免费骰子事件（活力满满），再使用已有幸运骰子；遇到问答格自动查题库答对，遇到祝福格优先选有祝福吊坠的好友（无则随机选好友）；其余普通、转盘、宝箱、吊坠、事件与委托格均由服务端自动结算。">
              <Switch v-model:checked="config.activity.actMonopoly.diceEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动使用彩虹骰子" name="activity.actMonopoly.rainbowDiceEnabled"
              tooltip="默认关闭。当前方1～6步存在下方选择的优先落点格子时，使用彩虹骰子精准跳转（若触发开箱妙招且包含宝箱格，优先踩宝箱）；无目标落点时保留彩虹骰子，交由幸运骰子前进或等待。">
              <Switch v-model:checked="config.activity.actMonopoly.rainbowDiceEnabled" />
            </CustomFormItem>
            <CustomFormItem v-if="config.activity.actMonopoly.rainbowDiceEnabled"
              label="彩虹骰子优先落点" name="activity.actMonopoly.rainbowTargetTypes"
              tooltip="按选择顺序优先踩中前方1～6步内的目标格子，同优先级取更远步数；留空则不自动使用彩虹骰子。">
              <Select v-model:value="config.activity.actMonopoly.rainbowTargetTypes" mode="multiple"
                placeholder="按优先顺序选择目标格子" style="width: 100%; max-width: 440px" option-filter-prop="label"
                :options="[
                  { value: 6, label: '宝箱格（银/金宝箱）' },
                  { value: 9, label: '祝福格（好友祝福）' },
                  { value: 7, label: '委托格（水果委托）' },
                  { value: 5, label: '转盘格（转盘抽奖）' },
                  { value: 4, label: '事件格（翻倍/免钥匙/免费骰）' },
                  { value: 8, label: '问答格（答题领奖）' },
                  { value: 3, label: '吊坠格（祝福吊坠）' },
                  { value: 1, label: '起点格（完成圈数）' },
                  { value: 2, label: '普通格（金果核与勋章）' },
                ]" />
            </CustomFormItem>
            <CustomFormItem label="水果委托自动提交" name="activity.actMonopoly.donateEnabled"
              tooltip="默认关闭。有待办水果委托时自动触发并按要求品质挑选背包库存最多的水果提交；不消耗广告刷新，水果不足时等待下次检查。">
              <Switch v-model:checked="config.activity.actMonopoly.donateEnabled" />
            </CustomFormItem>
            <CustomFormItem label="完成圈数奖励领取" name="activity.actMonopoly.roundRewardEnabled"
              tooltip="默认关闭。自动领取已达标的完成圈数奖励，活动期与展示期均可领取。">
              <Switch v-model:checked="config.activity.actMonopoly.roundRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="冒险基金奖励领取" name="activity.actMonopoly.fundRewardEnabled"
              tooltip="默认关闭。按紫葡信物进度领取免费基金及已解锁的中/高级基金奖励；不会自动购买或充值基金。活动期与展示期均可领取。">
              <Switch v-model:checked="config.activity.actMonopoly.fundRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动开金宝箱" name="activity.actMonopoly.openGoldBoxEnabled"
              tooltip="默认关闭。有金宝箱且拥有活动金钥匙时自动开启，不消耗勾玉。">
              <Switch v-model:checked="config.activity.actMonopoly.openGoldBoxEnabled" />
            </CustomFormItem>
            <CustomFormItem label="勾玉开银宝箱" name="activity.actMonopoly.openSilverBoxEnabled"
              tooltip="默认关闭。有银宝箱时消耗勾玉自动开启（本期每个50勾玉，以游戏为准）；每次开启后勾玉余额须不少于下方保留勾玉。">
              <Switch :checked="config.activity.actMonopoly.openSilverBoxEnabled"
                @change="(checked) => handleDiamondCostSwitchChange('activity.actMonopoly.openSilverBoxEnabled', checked === true)" />
            </CustomFormItem>
            <CustomFormItem v-if="config.activity.actMonopoly.openSilverBoxEnabled"
              label="开银宝箱保留勾玉" name="activity.actMonopoly.silverBoxJadeReserve"
              tooltip="每次消耗勾玉开银宝箱后至少保留此数量的勾玉，不足则暂停开启；0表示不额外保留。">
              <CustomInputNumber v-model:value="config.activity.actMonopoly.silverBoxJadeReserve"
                :min="0" :max="9999999" :precision="0" class="w-42! sm:w-48!" style="max-width: 100%" />
            </CustomFormItem>
            <CustomFormItem label="冒险商店兑换" name="activity.actMonopoly.shopEnabled"
              tooltip="默认关闭。活动期与展示期使用金果核按下方顺序兑换商品；已拥有或达限购自动跳至下一件。">
              <Switch v-model:checked="config.activity.actMonopoly.shopEnabled" />
            </CustomFormItem>
            <CustomFormItem label="冒险商店兑换顺序" name="activity.actMonopoly.shopItemIds"
              tooltip="按选择顺序优先兑换；平时首件不足时存币等待，进入下方临期清仓窗口后顺延兑换后续可买商品。留空不兑换，价格与限购以当期游戏为准。">
              <Select v-model:value="config.activity.actMonopoly.shopItemIds" mode="multiple"
                :disabled="!config.activity.actMonopoly.shopEnabled" placeholder="按优先顺序选择商品"
                style="width: 100%; max-width: 440px" option-filter-prop="label"
                :options="[
                  { value: 5438, label: '冒险启航（花瓶） · 10000金果核 · 限购1' },
                  { value: 1, label: '勾玉×100 · 2000金果核 · 限购5' },
                  { value: 1101, label: '百果券×20 · 200金果核' },
                  { value: 5, label: '水滴×20 · 200金果核' },
                  { value: 1010, label: '加速卡×20 · 200金果核' },
                  { value: 1017, label: '珍果炼露×20 · 200金果核' },
                  { value: 1004, label: '随机培育材料×2 · 200金果核' },
                  { value: 2, label: '金币×1000 · 40金果核' },
                ]" />
            </CustomFormItem>
            <CustomFormItem v-if="config.activity.actMonopoly.shopEnabled"
              label="商店临期清仓（分钟）" name="activity.actMonopoly.shopClearBeforeEndMinutes"
              tooltip="在最终展示截止前N分钟内，若高优先级商品仍买不起则顺延兑换后续可买商品避免金果核过期；设为0则始终严格存币不跳过。">
              <CustomInputNumber v-model:value="config.activity.actMonopoly.shopClearBeforeEndMinutes"
                :min="0" :max="1440" :precision="0" class="w-42! sm:w-48!" style="max-width: 100%" />
            </CustomFormItem>
            <Divider orientation="left">梦入仙洲</Divider>
            <CustomFormItem label="仙洲活动任务领奖" name="activity.hdReward.hd104TaskRewardEnabled"
              tooltip="默认关闭。按当前任务进度连续领取已达标的奖励档位；观看视频任务按游戏中已完成的次数领取。">
              <Switch v-model:checked="config.activity.hdReward.hd104TaskRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="仙洲登录福利" name="activity.hdReward.hd100SignEnabled"
              tooltip="默认关闭。补领已达到登录天数、尚未领取的福利，天数以当期活动为准。">
              <Switch v-model:checked="config.activity.hdReward.hd100SignEnabled" />
            </CustomFormItem>
            <CustomFormItem label="仙洲基金领奖" name="activity.hdReward.hd96FundRewardEnabled"
              tooltip="默认关闭。按仙洲积分领取已达标的免费奖励，以及已购买基金的付费奖励；此开关不会购买或解锁基金。">
              <Switch v-model:checked="config.activity.hdReward.hd96FundRewardEnabled" />
            </CustomFormItem>
            <Divider orientation="left">仲夏夜之梦 · 萤夜蝶舞</Divider>
            <CustomFormItem label="七日福利签到" name="activity.hdReward.hd3013SignEnabled"
              tooltip="默认关闭。领取仲夏夜之梦中已达到登录天数、尚未领取的七日福利，可补领已解锁奖励；可独立开启。">
              <Switch v-model:checked="config.activity.hdReward.hd3013SignEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="自动领取任务奖励"
              name="activity.hdReward.enabled"
              tooltip="默认开启。自动领取已达标任务、广告任务及全部任务完成奖励；活动结束后停止。"
            >
              <Switch v-model:checked="config.activity.hdReward.enabled" />
            </CustomFormItem>
            <CustomFormItem
              label="活动抽奖"
              name="activity.hdReward.hd3013DrawEnabled"
              tooltip="默认关闭。使用活动内已有蝶舞瓶逐次放飞；满520后仍会使用已有蝶舞瓶，不消耗幻梦蝴蝶。需开启自动领取任务奖励，购买礼包需另行开启。"
            >
              <Switch
                v-model:checked="config.activity.hdReward.hd3013DrawEnabled"
                :disabled="!config.activity.hdReward.enabled"
              />
            </CustomFormItem>
            <CustomFormItem label="自动购买勾玉礼包" name="activity.hdReward.hd3013GiftEnabled"
              tooltip="默认关闭，需开启自动领取任务奖励和活动抽奖。先用已有蝶舞瓶，用完后用勾玉逐包购买并继续放飞；放飞进度达到520立即停止购买。价格和限购次数以游戏当期礼包配置为准。">
              <Switch :checked="config.activity.hdReward.hd3013GiftEnabled"
                :disabled="!config.activity.hdReward.enabled || !config.activity.hdReward.hd3013DrawEnabled"
                @change="(checked) => handleDiamondCostSwitchChange('activity.hdReward.hd3013GiftEnabled', checked === true)" />
            </CustomFormItem>
            <Divider orientation="left">万圣狂想</Divider>
            <CustomFormItem label="万圣七日福利签到" name="activity.hdReward.hd1002SignEnabled"
              tooltip="默认关闭。领取万圣狂想中已达到登录天数、尚未领取的七日福利，可补领已解锁奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd1002SignEnabled" />
            </CustomFormItem>
            <CustomFormItem label="讨糖闹趣任务领奖" name="activity.hdReward.hd1002TaskRewardEnabled"
              tooltip="默认关闭。领取每日任务、广告任务、全部任务奖励，以及68、198、520捣蛋分数的进度奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd1002TaskRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动捣蛋" name="activity.hdReward.hd1002DrawEnabled"
              tooltip="默认关闭。有糖果桶时按50、10、1次自动捣蛋；达到520后仍会使用已有糖果桶领取道具奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd1002DrawEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动购买捣蛋礼包" name="activity.hdReward.hd1002GiftEnabled"
              tooltip="需开启自动捣蛋。先用已有糖果桶，用完后用勾玉逐包购买并继续捣蛋；捣蛋分数达到520立即停止购买。本期每包50勾玉换10个糖果桶，每日限购10次，实际以游戏为准。">
              <Switch :checked="config.activity.hdReward.hd1002GiftEnabled"
                :disabled="!config.activity.hdReward.hd1002DrawEnabled"
                @change="(checked) => handleDiamondCostSwitchChange('activity.hdReward.hd1002GiftEnabled', checked === true)" />
            </CustomFormItem>
            <Divider orientation="left">绮梦云游</Divider>
            <CustomFormItem label="七日福利签到" name="activity.hdReward.hd3010SignEnabled"
              tooltip="默认关闭。领取登录有礼中已达到登录天数、尚未领取的七日福利，可补领已解锁奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd3010SignEnabled" />
            </CustomFormItem>
            <CustomFormItem label="莓光筑翼每日任务领奖" name="activity.hdReward.hd3009TaskRewardEnabled"
              tooltip="默认关闭。领取每日任务、广告任务、全部任务奖励，以及68、198、520筑翼值的进度奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd3009TaskRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动筑翼" name="activity.hdReward.hd3009DrawEnabled"
              tooltip="默认关闭。有云翼晶核时按50、10、1次自动筑翼；达到520后仍会使用已有晶核领取道具奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd3009DrawEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动购买筑翼礼包" name="activity.hdReward.hd3009GiftEnabled"
              tooltip="需开启自动筑翼。先用已有晶核，用完后用勾玉逐包购买并继续筑翼；筑翼值达到520立即停止购买。本期每包50勾玉换10个晶核，每日限购10次，实际以游戏为准。">
              <Switch :checked="config.activity.hdReward.hd3009GiftEnabled"
                :disabled="!config.activity.hdReward.hd3009DrawEnabled"
                @change="(checked) => handleDiamondCostSwitchChange('activity.hdReward.hd3009GiftEnabled', checked === true)" />
            </CustomFormItem>
            <Divider orientation="left">百日庆典</Divider>
            <CustomFormItem label="庆典七日福利签到" name="activity.centenary.signEnabled"
              tooltip="默认关闭。领取当天免费签到奖励；错过的天数需花勾玉补签，请在游戏内手动处理。">
              <Switch v-model:checked="config.activity.centenary.signEnabled" />
            </CustomFormItem>
            <CustomFormItem label="庆典任务领奖" name="activity.centenary.taskRewardEnabled"
              tooltip="默认关闭。领取已达标任务及今日任务进度奖励；广告任务仅在免广告权益有效或广告会话已完成时领取。">
              <Switch v-model:checked="config.activity.centenary.taskRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动放气球" name="activity.centenary.drawEnabled"
              tooltip="默认关闭。使用已有气球，按10次、5次、1次自动放飞；数量不足时等待。">
              <Switch v-model:checked="config.activity.centenary.drawEnabled" />
            </CustomFormItem>
            <CustomFormItem label="庆典进度与图鉴领奖" name="activity.centenary.rewardEnabled"
              tooltip="默认关闭。领取已达到庆典值的进度奖励，以及已集齐气球的图鉴奖励；可独立开启。">
              <Switch v-model:checked="config.activity.centenary.rewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="庆典商店兑换" name="activity.centenary.shopEnabled"
              tooltip="默认关闭。活动期间使用庆典币兑换所选商品，达到限购后继续下一件。">
              <Switch v-model:checked="config.activity.centenary.shopEnabled" />
            </CustomFormItem>
            <CustomFormItem label="庆典兑换顺序" name="activity.centenary.shopItemIds"
              tooltip="按选择顺序兑换；首件余额不足时存币等待。留空不兑换，可删除后重选调整顺序。价格与限购以当期游戏为准。">
              <Select v-model:value="config.activity.centenary.shopItemIds" mode="multiple"
                :disabled="!config.activity.centenary.shopEnabled" placeholder="按优先顺序选择商品"
                style="width: 100%; max-width: 440px" option-filter-prop="label"
                :options="[
                  { value: 33107, label: '云航欢庆种子 · 5800庆典币' },
                  { value: 32186, label: '庆典糖果种子 · 2100庆典币' },
                  { value: 31134, label: '车厘子种子 · 1200庆典币' },
                  { value: 5321, label: '庆典舞台 · 500庆典币' },
                ]" />
            </CustomFormItem>
            <Divider orientation="left">感恩乐颂</Divider>
            <CustomFormItem label="感恩七日福利签到" name="activity.hdReward.hd4812SignEnabled"
              tooltip="默认关闭。领取感恩乐颂中已达到登录天数、尚未领取的七日福利，可补领已解锁奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd4812SignEnabled" />
            </CustomFormItem>
            <CustomFormItem label="庆贺乐会每日任务领奖" name="activity.hdReward.hd4811TaskRewardEnabled"
              tooltip="默认关闭。领取每日任务、广告任务、全部任务奖励，以及68、198、520庆贺音符的进度奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd4811TaskRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动庆祝" name="activity.hdReward.hd4811DrawEnabled"
              tooltip="默认关闭。有乐会钢琴时按50、10、1次自动庆祝；达到520后仍会使用已有钢琴领取道具奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd4811DrawEnabled" />
            </CustomFormItem>
            <CustomFormItem label="自动购买乐会礼包" name="activity.hdReward.hd4811GiftEnabled"
              tooltip="需开启自动庆祝。先用已有钢琴，用完后用勾玉逐包购买并继续庆祝；庆贺音符达到520立即停止购买。本期每包50勾玉换10个钢琴，每日限购10次，实际以游戏为准。">
              <Switch :checked="config.activity.hdReward.hd4811GiftEnabled"
                :disabled="!config.activity.hdReward.hd4811DrawEnabled"
                @change="(checked) => handleDiamondCostSwitchChange('activity.hdReward.hd4811GiftEnabled', checked === true)" />
            </CustomFormItem>
            <Divider orientation="left">王国庆典</Divider>
            <CustomFormItem label="登录有礼签到领奖" name="activity.hdReward.hd42SignEnabled"
              tooltip="默认关闭。领取王国庆典中已达到登录天数、尚未领取的签到奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd42SignEnabled" />
            </CustomFormItem>
            <CustomFormItem label="果骑集结每日任务领奖" name="activity.hdReward.hd44TaskRewardEnabled"
              tooltip="默认关闭。领取已达标的每日任务、观看视频任务奖励、完成今日所有任务奖励，以及已达标的集结进度奖励。">
              <Switch v-model:checked="config.activity.hdReward.hd44TaskRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem label="购买集结礼包" name="activity.hdReward.hd44GiftEnabled"
              tooltip="默认关闭。先使用已有星愿号角自动集结，不足时用勾玉逐包购买已解锁的集结礼包并继续集结。本期礼包为60勾玉换12个号角，实际价格与限购以游戏为准。达到520集结值后领取柠趣气球并停止购买；已持有其种子或已解锁该水果也会停止。">
              <Switch :checked="config.activity.hdReward.hd44GiftEnabled"
                @change="(checked) => handleDiamondCostSwitchChange('activity.hdReward.hd44GiftEnabled', checked === true)" />
            </CustomFormItem>
            <Divider orientation="left">月照团圆</Divider>
            <CustomFormItem
              label="酥饴寄月每日任务领奖"
              name="activity.hdReward.hd90TaskRewardEnabled"
              tooltip="默认关闭。领取已达标的每日任务、广告任务奖励，以及全部每日任务完成奖励。"
            >
              <Switch v-model:checked="config.activity.hdReward.hd90TaskRewardEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="酥饴寄月制作"
              name="activity.hdReward.hd90DrawEnabled"
              tooltip="默认关闭。使用已有酥饴印模制作月饼，按库存优先制作50次、10次或1次；可与每日任务领奖独立开启。"
            >
              <Switch v-model:checked="config.activity.hdReward.hd90DrawEnabled" />
            </CustomFormItem>
            <CustomFormItem
              label="七日签到"
              name="activity.hdReward.hd91SignEnabled"
              tooltip="默认关闭。领取月照团圆活动中已达到登录天数、尚未领取的七日签到奖励。"
            >
              <Switch v-model:checked="config.activity.hdReward.hd91SignEnabled" />
            </CustomFormItem>
            <Divider orientation="left">百果争鲜</Divider>
            <CustomFormItem
              label="自动选择支持对象"
              name="activity.flowerCompete.autoSelect"
              tooltip="开启后，按左侧或右侧选择本区服当前活动的支持对象；已有选择不会切换。自动点赞需单独开启。"
            >
              <Switch v-model:checked="config.activity.flowerCompete.autoSelect" />
            </CustomFormItem>
            <CustomFormItem
              v-if="config.activity.flowerCompete.autoSelect"
              label="支持对象"
              name="activity.flowerCompete.selectIndex"
            >
              <Select v-model:value="config.activity.flowerCompete.selectIndex" style="width: 240px">
                <Select.Option :value="0">左侧（第一个）</Select.Option>
                <Select.Option :value="1">右侧（第二个）</Select.Option>
              </Select>
            </CustomFormItem>
            <CustomFormItem
              label="自动点赞"
              name="activity.flowerCompete.autoLike"
              tooltip="活动开放且已选择支持对象后，使用已有点赞道具自动点赞。可在游戏内手动选择，或开启上方自动选择；未选择或没有道具时跳过。"
            >
              <Switch v-model:checked="config.activity.flowerCompete.autoLike" />
            </CustomFormItem>
            <CustomFormItem
              label="领取免费、任务及累计点赞奖励"
              name="activity.flowerCompete.autoClaimRewards"
              tooltip="按顺序领取已解锁的免费礼包、已完成任务奖励，以及累计点赞达标奖励（当前为20、40、60、80次，以本期活动为准）；已领取的不会重复领取。"
            >
              <Switch v-model:checked="config.activity.flowerCompete.autoClaimRewards" />
            </CustomFormItem>

            <div class="imperial-tribute-settings">
              <Divider orientation="left">御前献珍</Divider>
              <CustomFormItem label="委托、进度与基金奖励自动领取" name="activity.imperialTribute.taskRewardEnabled"
                tooltip="自动领取已达标的宫廷委托、顶部积分进度（含满档溢出宝箱）与底部进贡基金免费及已购买解锁档奖励（绝不自动充值），活动展示期也可继续领奖，可独立开启。">
                <Switch v-model:checked="config.activity.imperialTribute.taskRewardEnabled" />
              </CustomFormItem>
              <CustomFormItem label="自动进贡珍果" name="activity.imperialTribute.tributeEnabled"
                tooltip="每个品质优先提交库存足够的当期特选水果，获取双倍奖励；多个特选中选库存最多的，没有可提交的特选时选该品质库存最多的水果。免费广告与勾玉刷新分别按下方开关和所选品质执行。">
                <Switch v-model:checked="config.activity.imperialTribute.tributeEnabled" />
              </CustomFormItem>
              <CustomFormItem label="筹办贡运金币提交" name="activity.imperialTribute.goldTributeEnabled"
                tooltip="独立开启后，按服务器档位依次提交金币。当前四档分别消耗30万、60万、90万、120万金币，共300万；余额不足或全部完成时停止，不使用广告或勾玉刷新。">
                <Switch v-model:checked="config.activity.imperialTribute.goldTributeEnabled" />
              </CustomFormItem>
              <CustomFormItem label="免费广告刷新" name="activity.imperialTribute.adRefreshEnabled"
                tooltip="开启后，每日仅前3次提交的水果可看免费广告；今日3次广告机会未用完前，会优先提交并刷新下方所选品质（有当期双倍特选水果优先，同组按红到绿优先；隔天冷却未结束时先等待冷却），用完后再提交其他品质。默认开启并只选红色。">
                <Switch v-model:checked="config.activity.imperialTribute.adRefreshEnabled"
                  :disabled="!config.activity.imperialTribute.tributeEnabled" />
              </CustomFormItem>
              <CustomFormItem v-if="config.activity.imperialTribute.adRefreshEnabled"
                label="广告刷新品质" name="activity.imperialTribute.adRefreshQualities"
                tooltip="可多选，默认只选红色。今日3次免费广告未用完前，优先所选品质中有双倍特选水果的品质，其次按红到绿顺序，隔天冷却未结束时先等待再占前3次提交并刷新；全部取消则不使用广告，也不延迟其他品质提交。">
                <Checkbox.Group v-model:value="config.activity.imperialTribute.adRefreshQualities"
                  class="imperial-refresh-qualities" :disabled="!config.activity.imperialTribute.tributeEnabled">
                  <Checkbox :value="1">绿</Checkbox>
                  <Checkbox :value="2">蓝</Checkbox>
                  <Checkbox :value="3">紫</Checkbox>
                  <Checkbox :value="4">金</Checkbox>
                  <Checkbox :value="5">红</Checkbox>
                </Checkbox.Group>
              </CustomFormItem>
              <CustomFormItem label="勾玉刷新进贡冷却" name="activity.imperialTribute.jadeRefreshEnabled"
                tooltip="开启后，在有足够水果可再次提交时，仅使用勾玉刷新下方勾选品质的冷却。每次刷新后必须满足保留勾玉数量，费用随剩余冷却变化。默认关闭。">
                <Switch :checked="config.activity.imperialTribute.jadeRefreshEnabled"
                  @change="(checked) => handleDiamondCostSwitchChange('activity.imperialTribute.jadeRefreshEnabled', checked === true)"
                  :disabled="!config.activity.imperialTribute.tributeEnabled" />
              </CustomFormItem>
              <CustomFormItem v-if="config.activity.imperialTribute.jadeRefreshEnabled"
                label="勾玉刷新品质" name="activity.imperialTribute.jadeRefreshQualities"
                tooltip="可多选，默认全选。只选红就只用勾玉刷新红色，选金和红就只刷新金色、红色。全部取消则不消耗勾玉；免费广告不受此选择限制。">
                <Checkbox.Group v-model:value="config.activity.imperialTribute.jadeRefreshQualities"
                  class="imperial-refresh-qualities" :disabled="!config.activity.imperialTribute.tributeEnabled">
                  <Checkbox :value="1">绿</Checkbox>
                  <Checkbox :value="2">蓝</Checkbox>
                  <Checkbox :value="3">紫</Checkbox>
                  <Checkbox :value="4">金</Checkbox>
                  <Checkbox :value="5">红</Checkbox>
                </Checkbox.Group>
              </CustomFormItem>
              <CustomFormItem v-if="config.activity.imperialTribute.jadeRefreshEnabled"
                label="保留勾玉" name="activity.imperialTribute.jadeReserve"
                tooltip="每次付费刷新后至少保留此数量的勾玉，不足则等待自然冷却。0表示不额外保留；免费广告刷新不受影响。此限制仅用于御前献珍刷新。">
                <CustomInputNumber v-model:value="config.activity.imperialTribute.jadeReserve"
                  :min="0" :max="9999999" :precision="0" class="w-42! sm:w-48!" style="max-width: 100%"
                  :disabled="!config.activity.imperialTribute.tributeEnabled" />
              </CustomFormItem>
              <p class="activity-task-help">同品质优先库存足够的当期特选水果，其次选择库存最多的。每日仅前3次水果提交可看免费广告：开启免费广告并勾选品质后，今日3次广告机会用完前优先已选品质（有当期双倍特选优先，同组从红到绿），隔天冷却未结束先等待再提交其他品质；空选不执行对应刷新。勾玉刷新后不少于保留数量，其余等待自然冷却，当前为6小时。</p>
            </div>

            <div class="bfgq-settings">
              <Divider orientation="left">果趣横生（2048）</Divider>
              <CustomFormItem label="AI自动特调" name="activity.actGame2048.enabled"
                help="使用脚本config/config.json中的AI接口选步，游戏结束前1分钟结算本局并停止移动。">
                <Switch v-model:checked="config.activity.actGame2048.enabled" />
              </CustomFormItem>
              <CustomFormItem label="领取任务体力及进度奖励" name="activity.actGame2048.autoClaimEnergy">
                <Switch v-model:checked="config.activity.actGame2048.autoClaimEnergy" :disabled="!config.activity.actGame2048.enabled" />
              </CustomFormItem>
              <CustomFormItem label="自动切换倍数上限" name="activity.actGame2048.maxMultiple"
                help="自动使用不超过指定上限的已解锁倍数，体力不足时等待任务奖励。">
                <Select v-model:value="config.activity.actGame2048.maxMultiple"
                  :options="[1,4,8,16].map(value => ({ value, label: `${value}倍` }))"
                  :disabled="!config.activity.actGame2048.enabled" style="width: 100%" />
              </CustomFormItem>
              <ActivityShopSettings v-model="config.activity.actGame2048.shop" wide
                :catalog="activityShopCatalogs.actGame2048" config-path="activity.actGame2048.shop" />
              <p class="text-gray-500 text-sm mb-4">特调商店按最终展示截止时间清仓，独立于自动游戏开关；请保持账号运行至兑换完成。</p>

              <Divider orientation="left">缤纷果趣</Divider>
              <CustomFormItem label="自动合成水果" name="activity.actBfgq.enabled"
                tooltip="自动投放并优先合成同级水果，满盘结算后继续；中断时先恢复未完成的结算。">
                <Switch v-model:checked="config.activity.actBfgq.enabled" />
              </CustomFormItem>
              <CustomFormItem label="自动领取任务及进度奖励" name="activity.actBfgq.autoClaimReward">
                <Switch v-model:checked="config.activity.actBfgq.autoClaimReward" :disabled="!config.activity.actBfgq.enabled" />
              </CustomFormItem>
              <CustomFormItem label="自动升倍上限" name="activity.actBfgq.maxMultiple"
                tooltip="按本期积分门槛自动使用已解锁且不超过上限的倍率；体力不足时等待。">
                <Select v-model:value="config.activity.actBfgq.maxMultiple"
                  :options="[1, 5, 10, 25, 100].map(value => ({ value, label: `${value}倍` }))"
                  :disabled="!config.activity.actBfgq.enabled" style="width: 100%" />
              </CustomFormItem>
              <ActivityShopSettings v-model="config.activity.actBfgq.shop" wide
                :catalog="activityShopCatalogs.actBfgq" config-path="activity.actBfgq.shop" />
              <p class="activity-task-help">商店可独立清仓。先兑换所选商品，再将余额兑换百果券；本期不足20活动币的余额会保留，价格以活动实际配置为准。</p>
            </div>
            <div class="cyclic-story-settings">
              <Divider orientation="left">悦果序曲</Divider>
              <CustomFormItem label="自动提交订单及领取积分奖励" name="activity.actCyclicStory.enabled">
                <Switch v-model:checked="config.activity.actCyclicStory.enabled" />
              </CustomFormItem>
              <CustomFormItem label="勾玉刷新订单冷却" name="activity.actCyclicStory.refreshEnabled"
                tooltip="使用勾玉清除冷却中的订单，不更换水果。费用随剩余冷却时间变化，每槽每轮最多刷新一次；达到下方积分上限后停止。默认关闭。">
                <Switch :checked="config.activity.actCyclicStory.refreshEnabled"
                  @change="(checked) => handleDiamondCostSwitchChange('activity.actCyclicStory.refreshEnabled', checked === true)"
                  :disabled="!config.activity.actCyclicStory.enabled" />
              </CustomFormItem>
              <CustomFormItem label="停止交单积分" name="activity.actCyclicStory.maxFinshCntPerBatch"
                tooltip="本期累计积分达到此值后，停止交单、勾玉刷新和任务补种；0为不限。按积分判断，不是订单次数，最后一单可能超过设置值。已达标积分奖励和临期商店继续处理。">
                <CustomInputNumber v-model:value="config.activity.actCyclicStory.maxFinshCntPerBatch"
                  :min="0" :max="9999999" :precision="0" class="w-42! sm:w-48!" />
              </CustomFormItem>
              <p class="activity-task-help">补种需同时开启自动种植、任务模式，并在种植优先级中设置“悦果序曲”大于0。按库存与在途产量补足已结束冷却的订单，积分达标后停止补种。经验订单额度以本期活动为准，达到经验额度仍可获得积分。</p>
              <p class="activity-task-help">序曲商店：活动结束前兑换已有积分，可单独开启，不受停止交单积分限制。</p>
              <ActivityShopSettings v-model="config.activity.actCyclicStory.shop" wide
                :catalog="activityShopCatalogs.actCyclicStory" config-path="activity.actCyclicStory.shop" />
            </div>

            <Divider orientation="left">果香绘色</Divider>
            <CustomFormItem label="自动领取任务及进度奖励" name="activity.flowerEmbroidery.enabled">
              <Switch v-model:checked="config.activity.flowerEmbroidery.enabled" />
            </CustomFormItem>
            <CustomFormItem label="勾玉刷新任务" name="activity.flowerEmbroidery.refreshEnabled"
              tooltip="使用勾玉（元宝）更换尚无进度的任务，保留任意种植、收获任务和已开启守护的任务。每栏每轮最多一次，费用以本期活动为准；余额不足时跳过。">
              <Switch :checked="config.activity.flowerEmbroidery.refreshEnabled" @change="(checked) => handleDiamondCostSwitchChange('activity.flowerEmbroidery.refreshEnabled', checked === true)" :disabled="!config.activity.flowerEmbroidery.enabled" />
            </CustomFormItem>
            <CustomFormItem label="自动解锁任务栏" name="activity.flowerEmbroidery.unlockSlot"
              tooltip="使用本期活动要求的勾玉或道具解锁尚未开放的任务栏；按当期价格扣费，余额不足时跳过。默认关闭。">
              <Switch v-model:checked="config.activity.flowerEmbroidery.unlockSlot" :disabled="!config.activity.flowerEmbroidery.enabled" />
            </CustomFormItem>
            <template v-for="guard in ([{ key: 'orderGuard', label: '居民订单守护' }, { key: 'customerOrderGuard', label: '顾客订单守护' }, { key: 'artSellGuard', label: '花艺守护' }] as const)" :key="guard.key">
              <CustomFormItem :label="guard.label" :name="`activity.flowerEmbroidery.${guard.key}.enabled`">
                <Switch v-model:checked="config.activity.flowerEmbroidery[guard.key].enabled" :disabled="!config.activity.flowerEmbroidery.enabled" />
              </CustomFormItem>
              <CustomFormItem v-if="config.activity.flowerEmbroidery[guard.key].enabled" label="守护时段（北京时间）">
                <Space>
                  <Input v-model:value="config.activity.flowerEmbroidery[guard.key].timeRanges[0].start" type="time" aria-label="守护开始时间" style="width: 120px" />
                  <span>至</span>
                  <Input v-model:value="config.activity.flowerEmbroidery[guard.key].timeRanges[0].end" type="time" aria-label="守护结束时间" style="width: 120px" />
                </Space>
              </CustomFormItem>
            </template>
            <p class="activity-task-help">守护时段内，等待对应任务出现才放行；完成后暂停，等待领奖和下一项任务。居民任务临时放开普通、绸缎、建材子开关及用户次数限制，仍需开启自动居民订单；顾客任务临时放开自动顾客订单及其次数限制。品质、奖励筛选和顾客到店设置仍生效；顾客守护同时暂停到店和拒单。订单达到本期最后一档进度目标后恢复普通模式。</p>
            <p class="activity-task-help">花艺守护仅暂停上架，备货、首做和已售完货架收取沿用原设置。花艺任务进行中自动启用4分钟超时下架，重新上架仍需开启自动上架。种植、收获任意水果由土地原有设置完成。</p>
            <p class="activity-task-help">花绣商店：活动结束前兑换已有时花绣，可单独开启。</p>
            <ActivityShopSettings v-model="config.activity.flowerEmbroidery.shop"
              :catalog="activityShopCatalogs.flowerEmbroidery" config-path="activity.flowerEmbroidery.shop" />

            <Divider orientation="left">穿丝绣锦</Divider>
            <!-- 配合花艺上架功能就可快速完成任务。 -->
            <p class="activity-task-help">配合花艺上架功能就可快速完成任务。</p>
            <CustomFormItem label="自动领取奖励" name="activity.silkEmbroidery.enabled">
              <Switch v-model:checked="config.activity.silkEmbroidery.enabled" />
            </CustomFormItem>
            <p class="activity-task-help">绣锦商店：活动结束前自动兑换，可单独开启。</p>
            <ActivityShopSettings
              v-model="config.activity.silkEmbroidery.shop"
              :catalog="activityShopCatalogs.silkEmbroidery"
              config-path="activity.silkEmbroidery.shop"
            />

            <Divider orientation="left">果漾糖衣</Divider>
            <p class="activity-task-help">收获水果有概率获得果露，累计果露达标后自动领取进度奖励。</p>
            <CustomFormItem label="自动领取奖励" name="activity.fruitCandy.enabled">
              <Switch v-model:checked="config.activity.fruitCandy.enabled" />
            </CustomFormItem>
            <p class="activity-task-help">果露商店：活动结束前自动兑换，可单独开启。</p>
            <ActivityShopSettings
              v-model="config.activity.fruitCandy.shop"
              :catalog="activityShopCatalogs.fruitCandy"
              config-path="activity.fruitCandy.shop"
            />

            <Divider orientation="left">甘之如饴</Divider>
            <CustomFormItem label="自动参与" name="activity.actElim.enabled">
              <Switch v-model:checked="config.activity.actElim.enabled" />
            </CustomFormItem>
            <CustomFormItem
              label="体力领取"
              name="activity.actElim.autoClaimEnergy"
              tooltip="自动领取每日任务完成后的体力奖励，以及已耗体力达标的进度奖励，默认关闭。"
            >
              <Switch
                v-model:checked="config.activity.actElim.autoClaimEnergy"
                :disabled="!config.activity.actElim.enabled"
              />
            </CustomFormItem>
            <CustomFormItem
              label="分数策略"
              name="activity.actElim.scoreMode"
              tooltip="仅在脚本切换为分数模式后生效，任务模式仍优先完成NPC任务。"
            >
              <CustomSelect
                v-model:value="config.activity.actElim.scoreMode"
                :options="[{ value: 'extreme', label: '高分策略' }, { value: 'normal', label: '普通策略' }]"
                :disabled="!config.activity.actElim.enabled"
              />
            </CustomFormItem>
            <CustomFormItem
              label="最高倍率"
              name="activity.actElim.speed"
              tooltip="任务模式固定使用1倍，优先完成NPC任务并领取箱子；此设置仅供脚本切换分数模式后使用，按解锁积分与内部策略自动降档。倍率越高，单步消耗体力越多。"
            >
              <CustomSelect
                v-model:value="config.activity.actElim.speed"
                :options="actElimSpeedOptions"
                :disabled="!config.activity.actElim.enabled"
              />
            </CustomFormItem>
          </div>
        </Form>
      </div>
    </div>

    <Modal
      :open="fmlRaceQuickSetupVisible"
      :title="fmlRaceQuickSetupTitle"
      :confirm-loading="fmlRaceQuickSetupSaving"
      okText="确认"
      cancelText="取消"
      centered
      :mask-closable="false"
      @ok="handleFmlRaceQuickSetupConfirm"
      @cancel="cancelFmlRaceQuickSetup"
    >
      <p v-if="fmlRaceSmallAccountMode" class="fml-race-taken-task-help">
        {{ fmlRaceCompleteTakenTaskInactiveNotice }}
      </p>
      <div v-if="fmlRaceQuickSetupStep === 1" class="fml-race-quick-setup">
        <p class="fml-race-rule-help">
          只接已开启且分数位于最低分至最高分之间的任务（含上下限）。
          自己升级过的任务最低分超过普通任务未升级最低分的 2 倍时，自动调整为 2 倍；未超过则保持不变。
        </p>
        <div
          v-for="rule in fmlRaceAcceptRuleOptions"
          :key="rule.key"
          class="fml-race-quick-setup-field"
        >
          <span>{{ rule.label }}</span>
          <div class="fml-race-accept-rule-controls">
            <Switch v-model:checked="fmlRaceQuickSetupRules[rule.key].enabled" />
            <label class="fml-race-score-field">
              <span>最低分</span>
            <CustomInputNumber
              v-model:value="fmlRaceQuickSetupRules[rule.key].minScore"
              :disabled="!fmlRaceQuickSetupRules[rule.key].enabled"
              :min="1"
              :max="rule.key === 'selfUpgrade' ? getFmlRaceSelfUpgradeMinScoreLimit(fmlRaceQuickSetupRules.normal.minScore) : 99"
              @blur="clampFmlRaceSelfUpgradeMinScore(fmlRaceQuickSetupRules)"
              :precision="0"
              :aria-label="`${rule.label}最低分数`"
              class="fml-race-rule-score"
            />
            </label>
            <span class="fml-race-range-separator" aria-hidden="true">—</span>
            <label class="fml-race-score-field">
              <span>最高分</span>
              <CustomInputNumber
                v-model:value="fmlRaceQuickSetupRules[rule.key].maxScore"
                :disabled="!fmlRaceQuickSetupRules[rule.key].enabled"
                :min="1"
                :max="99"
                :precision="0"
                :aria-label="`${rule.label}最高分数`"
                class="fml-race-rule-score"
              />
            </label>
          </div>
          <p class="fml-race-rule-help">
            {{ rule.tooltip }}
          </p>
        </div>
        <p v-if="validateFmlRaceScoreRanges(fmlRaceQuickSetupRules)" class="fml-race-range-error" role="alert">
          {{ validateFmlRaceScoreRanges(fmlRaceQuickSetupRules) }}
        </p>
        <template v-if="fmlRaceQuickSetupRules.otherUpgrade.enabled">
          <Radio.Group v-model:value="fmlRaceQuickSetupRules.otherUpgrade.memberMode">
            <Space>
              <Radio value="all">全部成员</Radio>
              <Radio value="specified">指定成员</Radio>
            </Space>
          </Radio.Group>
          <CustomSelect
            v-if="fmlRaceQuickSetupRules.otherUpgrade.memberMode === 'specified'"
            v-model:value="fmlRaceQuickSetupMembers"
            mode="tags"
            placeholder="输入成员名称后按回车"
            :token-separators="[',', '，']"
            style="width: 100%"
          />
        </template>
      </div>
      <div v-else class="fml-race-quick-setup">
        <div class="fml-race-quick-setup-question">是否使用勾玉升级</div>
        <Radio.Group v-model:value="fmlRaceQuickSetupUseDiamondUpgrade">
          <Space>
            <Radio :value="true">是</Radio>
            <Radio :value="false">否</Radio>
          </Space>
        </Radio.Group>
        <Alert type="warning" show-icon message="注意！开启此项会消耗勾玉" />
      </div>
    </Modal>

    <Modal
      v-model:open="importConfigModalVisible"
      title="分享/导入"
      :confirm-loading="importConfigLoading"
      :okText="configCopyMode === 'out' ? '复制' : '导入'"
      :closable="!importConfigLoading"
      :maskClosable="!importConfigLoading"
      :keyboard="!importConfigLoading"
      :cancelButtonProps="{ disabled: importConfigLoading }"
      :okButtonProps="{ disabled: importAccountListLoading || !importAccountOptions.length || (configCopyMode === 'out' && !copyTargetAccountIds.length) }"
      cancelText="取消"
      centered
      @ok="configCopyMode === 'out' ? copyConfigToSelectedAccounts() : importConfigFromSelectedAccount()"
    >
      <TransferModeTabs value="same" :disabled="importConfigLoading" @change="mode => { if (mode === 'share') { importConfigModalVisible = false; configShareVisible = true } }" />
      <div class="import-config-modal">
        <Radio.Group v-model:value="configCopyMode" button-style="solid" :disabled="importConfigLoading" class="config-copy-tabs">
          <Radio.Button value="in">从其他号导入</Radio.Button>
          <Radio.Button value="out">复制到其他号</Radio.Button>
        </Radio.Group>
        <template v-if="configCopyMode === 'in'">
          <p>从哪个账号复制配置过来？</p>
          <p class="import-config-warning">当前配置将被覆盖，操作不可撤销。</p>
          <Select v-model:value="importSourceAccountId" class="w-full" placeholder="请选择账号"
            :options="importAccountOptions" :disabled="importConfigLoading" :loading="importAccountListLoading"
            show-search :filter-option="filterImportAccountOption" />
        </template>
        <template v-else>
          <p>将当前账号配置复制到哪些账号？</p>
          <p class="import-config-warning">选中账号的已保存配置将被覆盖；如有未保存修改请先保存。</p>
          <Select v-model:value="copyTargetAccountIds" mode="multiple" class="w-full"
            placeholder="请选择目标账号（可多选）" :options="importAccountOptions"
            :disabled="importConfigLoading" :loading="importAccountListLoading"
            show-search :filter-option="filterImportAccountOption" />
          <p v-if="copyConfigProgress" role="status">{{ copyConfigProgress }}</p>
        </template>
      </div>
    </Modal>
    <ConfigShareDialog
      v-if="configLoaded"
      :key="accountId"
      v-model:open="configShareVisible"
      :current="config"
      :adapter="configShareAdapter"
      :api="configShareApi"
      :account-id="accountId"
      :account-api="accountImportApi"
      @same-account="openImportConfigModal"
      @imported="fetchConfig"
      @apply="applySharedConfig"
    />
  </div>
</template>

<script setup lang="ts">
import ConfigModuleSearch from '../components/ConfigModuleSearch.vue'
import { configFieldRows, configFieldSections } from 'virtual:game-config-fields'
import { vConfigMissing } from '../utils/configMissing'
import { useConfigMissing } from '../utils/useConfigMissing'
import '../utils/config-missing.css'

import { ref, computed, onMounted, onBeforeUnmount, watch, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Form,
  Input,
  Switch,
  Divider,
  Alert,
  message,
  Select,
  Radio,
  Checkbox,
  Space,
  Modal,
  Tag,
} from 'ant-design-vue'
import axios from '../utils/axios'
import ConfigShareDialog from '../features/config-share/ConfigShareDialog.vue'
import TransferModeTabs from '../features/config-share/TransferModeTabs.vue'
import { accountImportApi } from '../features/config-share/accountImportApi'
import { runBatchImportJob } from '../features/config-share/accountImport'
import ActivityShopSettings from './game-config/ActivityShopSettings.vue'
import FmlShopSettings from './game-config/FmlShopSettings.vue'
import { activityShopCatalogs } from './game-config/activityShop'
import { createProjectShareAdapter } from '../features/config-share/projectAdapter'
import { createConfigShareApi } from '../features/config-share/api'
import TopNavBar from '../components/TopNavBar.vue'
import CustomFormItem from '../components/CustomFormItem.vue'
import CustomSelect from '../components/CustomSelect.vue'
import CustomInputNumber from '../components/CustomInputNumber.vue'
import { createDefaultGameConfig } from './game-config/defaultConfig'
import { getGameCatalog } from './game-config/channelCatalog'
import { resolveAccountPlatform, createAccountLoadGuard } from './game-config/accountPlatform'
import { getElfPlantOptions, getElfPlantSelectionNotice } from './game-config/elfPlantRules'
import {
  actElimSpeedOptions,
  flowerCountOptions,
  lowStockPriorityOptions,
  flowerQualityOptions,
  fmlRaceDiamondRefreshTypeOptions,
  getFlowerPickerOptions as getChannelFlowerPickerOptions,
  getSpecifiedArtsFullPickerOptions as getChannelArtPickerOptions,
  landGroupSizeOptions,
  tabs,
} from './game-config/options'
import { deepMerge } from './game-config/utils'
import {
  migrateLegacyFloralShopCatalog,
  migrateLegacyFlowerCompeteSelection,
  migrateLegacyFmlRaceTaskPriority,
  normalizeGameConfigSelects,
  prepareImperialTributeQualities,
} from './game-config/normalizeConfigSelects'
import type { GameConfig } from './game-config/types'
import {
  createDefaultFmlRaceAcceptRules,
  fmlRaceAcceptRuleOptions,
  normalizeFmlRaceAcceptRules,
  getFmlRaceSelfUpgradeMinScoreLimit,
  clampFmlRaceSelfUpgradeMinScore,
  getFmlRaceScoreRangeError,
  validateFmlRaceScoreRanges,
} from './game-config/fmlRaceAcceptRules'

// 路由相关
const route = useRoute()
const router = useRouter()

// 从路由参数获取数据
const accountId = computed(() => Number(route.params.accountId))

const accountPlatform = ref<unknown>(undefined)
const configLoaded = ref(false)
const loadGuard = createAccountLoadGuard()
const catalog = computed(() => getGameCatalog(accountPlatform.value))
const elfOptions = computed(() => catalog.value.elfOptions)
const flowerArtOptions = computed(() => catalog.value.flowerArtOptions)
const floralShopAllOptions = computed(() => catalog.value.floralShopAllOptions)
const fmlRaceTaskTypes = computed(() => catalog.value.fmlRaceTaskTypes)
const getFlowerPickerOptions = (ids?: Array<string | number> | null) => getChannelFlowerPickerOptions(ids, accountPlatform.value)
const getSpecifiedArtsFullPickerOptions = (ids?: Array<string | number> | null) => getChannelArtPickerOptions(ids, accountPlatform.value)
const loadAccounts = async () => {
  const response = await axios.get('/api/game-accounts/list')
  if (!response.data?.success || !Array.isArray(response.data.data)) throw new Error('获取账号渠道失败')
  return response.data.data
}
const loading = ref(false)
let configCopyDisposed = false
onBeforeUnmount(() => { configCopyDisposed = true; loadGuard.invalidate() })
const configCopyMode = ref<'in' | 'out'>('in')
const copyTargetAccountIds = ref<number[]>([])
const copyConfigProgress = ref('')
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const importConfigLoading = ref(false)
const importConfigModalVisible = ref(false)
const importAccountListLoading = ref(false)
const importSourceAccountId = ref<number | undefined>()
const importAccountOptions = ref<Array<{ value: number; label: string; platform?: unknown }>>([])
const guildMembersLoading = ref(false)
const guildMemberOptions = ref<Array<{ value: string; label: string }>>([])
const selectedGuildMember = ref<string | undefined>()
const activeTab = ref('基础')
const formRef = ref()
const fmlRaceQuickSetupVisible = ref(false)
const fmlRaceQuickSetupSaving = ref(false)
const fmlRaceQuickSetupStep = ref<1 | 2>(1)
const fmlRaceQuickSetupRules = ref(createDefaultFmlRaceAcceptRules())
const fmlRaceQuickSetupMembers = ref<string[]>([])
const fmlRaceQuickSetupUseDiamondUpgrade = ref(true)
const fmlRaceQuickSetupTitle = computed(() => {
  if (fmlRaceQuickSetupStep.value === 1) return '接取规则'
  return '使用勾玉升级任务'
})

// 表单验证规则
const formRules = {
  reconnectInterval: [{ required: true, message: '请输入重连间隔' }],
  nickName: [{ required: true, message: '请输入角色昵称' }],
}

const config = ref<GameConfig>(createDefaultGameConfig())
const missingConfig = useConfigMissing(config, createDefaultGameConfig(), configFieldRows, () => accountId.value, () => loading.value || importConfigLoading.value)
const missingConfigFields = missingConfig.fields
const missingConfigMarkers = missingConfig.markers
const missingTabCounts = missingConfig.tabCounts
const goToFirstMissingConfig = (tab?: string) => missingConfig.locate(activeTab, tab)

normalizeGameConfigSelects(config.value, accountPlatform.value)

const elfPlantPickerOptions = computed(() => getElfPlantOptions(config.value.plant.elves.selectedElvesIds, accountPlatform.value))
const elfPlantSelectionNotice = computed(() => getElfPlantSelectionNotice(config.value.plant.elves.selectedElvesIds, accountPlatform.value))
// 无效项不能在下拉框重新选择，但已保存的标签仍允许用户主动移除。
const renderElfPlantTag = ({ label, value }: { label: string; value: string | number }) => h(Tag, {
  class: 'elf-plant-tag',
  title: elfPlantPickerOptions.value.find(option => option.value === String(value))?.title ?? label,
  color: elfPlantPickerOptions.value.find(option => option.value === String(value))?.disabled ? 'orange' : undefined,
  closable: true,
  onMousedown: (event: MouseEvent) => { event.preventDefault(); event.stopPropagation() },
  onClose: (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    config.value.plant.elves.selectedElvesIds = config.value.plant.elves.selectedElvesIds
      .filter(id => String(id) !== String(value))
  },
}, () => label)

// 只改变当前可用状态，保留原勾选供关闭小号升级/刷新后恢复。
const fmlRaceSmallAccountMode = computed(() => {
  const fmlRace = config.value.union.fmlRace
  return fmlRace.onlyDiamondUpgradeTask === true || fmlRace.diamondRefreshTask === true
})
const fmlRaceCompleteTakenTaskInactiveNotice =
  '小号升级/刷新开启时，“完成已接任务”不生效；原勾选保留，关闭两项后恢复。'

const clampInteger = (value: unknown, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.floor(Number(value) || 0)))

// 移动端数字键盘会先产生一位数的中间值；输入期间允许该状态，失焦后再校验实际下限。
const handleFlowerDelayedHarvestMinutesBlur = () => {
  config.value.plant.flower.delayedHarvestMinutes = clampInteger(
    config.value.plant.flower.delayedHarvestMinutes,
    1,
    999,
  )
}

const handleElvesDelayedHarvestMinutesBlur = () => {
  config.value.plant.elves.delayedHarvestMinutes = clampInteger(
    config.value.plant.elves.delayedHarvestMinutes,
    1,
    999,
  )
}

const handleCultivateEnabledChange = (enabled: boolean) => {
  config.value.plant.cultivate.autoHarvestEnabled = enabled
}

const palaceIgnoreQuality = computed({
  get: () => config.value.order.palace.ignoreQuality,
  set: (enabled: boolean) => {
    config.value.order.palace.ignoreQuality = enabled
    if (enabled) config.value.order.palace.diamondRefresh = false
  },
})

const palaceDiamondRefresh = computed({
  get: () => config.value.order.palace.diamondRefresh,
  set: (enabled: boolean) => {
    config.value.order.palace.diamondRefresh = enabled
    if (enabled) config.value.order.palace.ignoreQuality = false
  },
})

const DIAMOND_COST_WARNING = '开启此项会消耗勾玉，请谨慎开启，谢谢'

type DiamondCostSwitchPath =
  | 'basic.pearl.autoBuyHireTicket'
  | 'plant.elves.speedUpDispatch'
  | 'plant.market.autoBuyPutCount'
  | 'order.palace.diamondRefresh'
  | 'order.team.oneMore'
  | 'union.build.dmd'
  | 'union.fmlRace.autoBuyTaskCount'
  | 'union.fmlRace.upgradeTask'
  | 'union.fmlRace.onlyDiamondUpgradeTask'
  | 'union.fmlRace.diamondRefreshTask'
  | 'activity.flowerEmbroidery.refreshEnabled'
  | 'activity.actCyclicStory.refreshEnabled'
  | 'activity.imperialTribute.jadeRefreshEnabled'
  | 'activity.hdReward.hd44GiftEnabled'
  | 'activity.hdReward.hd3009GiftEnabled'
  | 'activity.hdReward.hd4811GiftEnabled'
  | 'activity.hdReward.hd6008GiftEnabled'
  | 'activity.hdReward.hd1002GiftEnabled'
  | 'activity.hdReward.hd3013GiftEnabled'
  | 'activity.actCardCollect.enabledJadeGift'
  | 'activity.actMonopoly.openSilverBoxEnabled'
  | 'activity.winterLegend.buyGiftEnabled'

const applyDiamondCostSwitchValue = (path: DiamondCostSwitchPath, enabled: boolean) => {
  if (path === 'order.palace.diamondRefresh') {
    palaceDiamondRefresh.value = enabled
    return
  }

  const keys = path.split('.')
  let target = config.value as unknown as Record<string, any>
  for (let index = 0; index < keys.length - 1; index += 1) {
    target = target[keys[index]] as Record<string, any>
  }
  target[keys[keys.length - 1]] = enabled
}

const handleDiamondCostSwitchChange = (path: DiamondCostSwitchPath, enabled: boolean) => {
  if (!enabled) {
    applyDiamondCostSwitchValue(path, false)
    return
  }

  Modal.confirm({
    title: '开启确认',
    content: path === 'activity.actCardCollect.enabledJadeGift'
      ? '开启后将领取免费档，并按顺序购买本期全部可购买的勾玉礼包，直到售罄或勾玉不足，会持续消耗勾玉。是否确认开启？'
      : DIAMOND_COST_WARNING,
    okText: '确认开启',
    cancelText: '取消',
    centered: true,
    onOk() {
      applyDiamondCostSwitchValue(path, true)
    },
  })
}

const handleCustomerFloralCoinEnabledChange = (enabled: boolean) => {
  if (!enabled) {
    config.value.order.customer.floralCoinEnabled = false
    return
  }

  Modal.confirm({
    title: '注意！',
    content: '开启此项可能造成每天做的顾客订单偏少，请谨慎开启',
    okText: '确认开启',
    cancelText: '取消',
    centered: true,
    onOk() {
      config.value.order.customer.floralCoinEnabled = true
    },
  })
}

const handleCustomerKeepGoldTicketChange = (enabled: boolean | string | number) => {
  if (!enabled) {
    config.value.order.customer.keepGoldTicketOrder = false
    return
  }

  Modal.confirm({
    title: '注意！',
    content: '开启后，遇到缺少花瓶等不能做的金券顾客订单会导致卡订单；如需避免卡单，可在开启后勾选下方「不能做的金券订单也拒绝」（仅拒绝缺花瓶的订单，库存不足或没种子的可自行去收，不会拒绝）。是否确认开启？',
    okText: '确认开启',
    cancelText: '取消',
    centered: true,
    onOk() {
      config.value.order.customer.keepGoldTicketOrder = true
    },
  })
}

const handleSmallAccountExclusiveChange = (enabled: boolean) => {
  const fmlRace = config.value.union.fmlRace
  fmlRace.smallAccountExclusiveEnabled = enabled
  if (enabled) {
    fmlRace.taskTypePriority['20046'] = 1
  }
  if (!enabled) {
    fmlRace.onlyDiamondUpgradeTask = false
    fmlRace.diamondRefreshTask = false
  }
}

const resetFmlRaceQuickSetup = () => {
  fmlRaceQuickSetupStep.value = 1
  fmlRaceQuickSetupRules.value = createDefaultFmlRaceAcceptRules()
  fmlRaceQuickSetupMembers.value = [...config.value.union.fmlRace.specifiedUpgradePlayers]
  fmlRaceQuickSetupUseDiamondUpgrade.value = true
}

const openFmlRaceQuickSetup = () => {
  resetFmlRaceQuickSetup()
  fmlRaceQuickSetupVisible.value = true
}

const cancelFmlRaceQuickSetup = () => {
  if (fmlRaceQuickSetupSaving.value) return
  fmlRaceQuickSetupVisible.value = false
  resetFmlRaceQuickSetup()
}

const applyFmlRaceQuickSetup = async () => {
  const fmlRace = config.value.union.fmlRace

  fmlRace.enabled = true
  fmlRace.autoEnableModules = true
  fmlRace.useSpeedUpTicketInTask = true
  fmlRace.acceptRules = normalizeFmlRaceAcceptRules(fmlRaceQuickSetupRules.value)
  fmlRace.specifiedUpgradePlayers = [...fmlRaceQuickSetupMembers.value]
  fmlRace.avoidProgressTask = true
  fmlRace.taskTypePriority = { ...catalog.value.defaultFmlRaceTaskTypePriority }
  fmlRace.upgradeTask = fmlRaceQuickSetupUseDiamondUpgrade.value

  const flower = config.value.plant.flower
  flower.harvestEnabled = true
  flower.plantEnabled = true
  flower.videoSpeedUp = true
  flower.waterThreshold = 1
  flower.taskMode = true
  flower.taskPriorityConfig['公会竞赛'] = 1

  fmlRaceQuickSetupVisible.value = false
  await saveConfig()
  resetFmlRaceQuickSetup()
}

const handleFmlRaceQuickSetupConfirm = async () => {
  clampFmlRaceSelfUpgradeMinScore(fmlRaceQuickSetupRules.value)
  const rangeError = validateFmlRaceScoreRanges(fmlRaceQuickSetupRules.value)
  if (rangeError) {
    message.warning(rangeError)
    return
  }
  if (fmlRaceQuickSetupStep.value === 1) {
    if (!Object.values(fmlRaceQuickSetupRules.value).some((rule) => rule.enabled)) {
      message.warning('请至少开启一种需要接取的任务类型')
      return
    }
    const other = fmlRaceQuickSetupRules.value.otherUpgrade
    if (
      other.enabled && other.memberMode === 'specified' &&
      !fmlRaceQuickSetupMembers.value.some((name) => name.trim())
    ) {
      message.warning('请填写指定成员名称，或选择全部成员')
      return
    }
    fmlRaceQuickSetupStep.value = 2
    return
  }

  fmlRaceQuickSetupSaving.value = true
  try {
    await applyFmlRaceQuickSetup()
  } finally {
    fmlRaceQuickSetupSaving.value = false
  }
}

const showSpecifiedUpgradeMembers = computed(() =>
  config.value.union.fmlRace.acceptRules.otherUpgrade.enabled &&
  config.value.union.fmlRace.acceptRules.otherUpgrade.memberMode === 'specified',
)

const getGuildMemberName = (member: unknown): string => {
  if (typeof member === 'string') return member.trim()
  if (!member || typeof member !== 'object') return ''

  const data = member as Record<string, unknown>
  const nameKeys = [
    'nickName',
    'nickname',
    'name',
    'playerName',
    'memberName',
    'roleName',
    'userName',
    'username',
    'nick',
    'displayName',
  ]
  for (const key of nameKeys) {
    if (typeof data[key] === 'string' && data[key].trim()) return data[key].trim()
  }

  const nestedKeys = ['player', 'member', 'user', 'profile']
  for (const key of nestedKeys) {
    const nestedName = getGuildMemberName(data[key])
    if (nestedName) return nestedName
  }
  return ''
}

const normalizeGuildMembers = (value: unknown): string[] => {
  let members: unknown[] = []
  if (Array.isArray(value)) {
    members = value
  } else if (value && typeof value === 'object') {
    const data = value as Record<string, unknown>
    const nestedList =
      data.names ??
      data.members ??
      data.memberList ??
      data.list ??
      data.items ??
      data.results ??
      data.data
    members = Array.isArray(nestedList)
      ? nestedList
      : nestedList && typeof nestedList === 'object'
        ? Object.values(nestedList)
        : Object.values(data)
  }

  return Array.from(new Set(members.map(getGuildMemberName).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, 'zh-CN'),
  )
}

const fetchGuildMemberNames = async () => {
  if (!accountId.value) {
    message.error('缺少账号参数')
    return
  }

  guildMembersLoading.value = true
  guildMemberOptions.value = []
  selectedGuildMember.value = undefined
  try {
    const response = await axios.get(`/api/game-accounts/player_records?ids=${accountId.value}`)
    const results = response.data?.data?.results
    const records = Array.isArray(results) ? results : []
    const playerRecord =
      records.find((item: { id?: string | number }) => Number(item?.id) === accountId.value) ??
      records[0]
    const record = playerRecord?.record ?? playerRecord
    const names = normalizeGuildMembers(record?.fmlMembers)

    if (!names.length) {
      message.warning('未读取到公会成员名字，请确认账号已启动并加入公会')
      return
    }

    guildMemberOptions.value = names.map((name) => ({ value: name, label: name }))
    message.success(`已读取 ${names.length} 名公会玩家`)
  } catch (error) {
    console.error('读取公会玩家失败:', error)
    message.error('读取公会玩家失败，请稍后重试')
  } finally {
    guildMembersLoading.value = false
  }
}

const filterGuildMemberOption = (input: string, option?: { label?: string }) =>
  (option?.label ?? '').toLowerCase().includes(input.trim().toLowerCase())

const addSpecifiedUpgradePlayer = (name: string) => {
  const normalizedName = String(name || '').trim()
  selectedGuildMember.value = undefined
  if (!normalizedName) return

  const players = config.value.union.fmlRace.specifiedUpgradePlayers
  if (players.includes(normalizedName)) {
    message.info(`${normalizedName} 已在指定用户名中`)
    return
  }

  config.value.union.fmlRace.specifiedUpgradePlayers = [...players, normalizedName]
  message.success(`已添加 ${normalizedName}`)
}

const forceCollectHourOptions = Array.from({ length: 8 }, (_, i) => i + 16)
const forceCollectMinuteOptions = Array.from({ length: 60 }, (_, i) => i)

const residentOrderHourOptions = Array.from({ length: 24 }, (_, i) => i)
const residentOrderMinuteOptions = Array.from({ length: 60 }, (_, i) => i)

const parseResidentOrderTime = (time?: string) => {
  const [hRaw, mRaw] = (time || '00:00').split(':')
  let hour = Number(hRaw)
  let minute = Number(mRaw)
  if (!Number.isFinite(hour)) hour = 0
  if (!Number.isFinite(minute)) minute = 0
  return {
    hour: Math.min(23, Math.max(0, Math.floor(hour))),
    minute: Math.min(59, Math.max(0, Math.floor(minute))),
  }
}

const residentOrderStartHour = computed({
  get: () => parseResidentOrderTime(config.value.order.resident.startTime).hour,
  set: (hour: number) => {
    const { minute } = parseResidentOrderTime(config.value.order.resident.startTime)
    config.value.order.resident.startTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  },
})

const residentOrderStartMinute = computed({
  get: () => parseResidentOrderTime(config.value.order.resident.startTime).minute,
  set: (minute: number) => {
    const { hour } = parseResidentOrderTime(config.value.order.resident.startTime)
    config.value.order.resident.startTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  },
})

const residentOrderEndHour = computed({
  get: () => parseResidentOrderTime(config.value.order.resident.endTime).hour,
  set: (hour: number) => {
    const { minute } = parseResidentOrderTime(config.value.order.resident.endTime)
    config.value.order.resident.endTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  },
})

const residentOrderEndMinute = computed({
  get: () => parseResidentOrderTime(config.value.order.resident.endTime).minute,
  set: (minute: number) => {
    const { hour } = parseResidentOrderTime(config.value.order.resident.endTime)
    config.value.order.resident.endTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  },
})

const customerCoinTimePart = (
  field: 'floralCoinStartTime' | 'floralCoinEndTime',
  part: 'hour' | 'minute',
) =>
  computed({
    get: () => parseResidentOrderTime(config.value.order.customer[field])[part],
    set: (value: number) => {
      const time = parseResidentOrderTime(config.value.order.customer[field])
      time[part] = value
      config.value.order.customer[field] = `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`
    },
  })
const customerCoinStartHour = customerCoinTimePart('floralCoinStartTime', 'hour')
const customerCoinStartMinute = customerCoinTimePart('floralCoinStartTime', 'minute')
const customerCoinEndHour = customerCoinTimePart('floralCoinEndTime', 'hour')
const customerCoinEndMinute = customerCoinTimePart('floralCoinEndTime', 'minute')

const elvesPlantStartTimePart = (part: 'hour' | 'minute') =>
  computed({
    get: () => parseResidentOrderTime(config.value.plant.elves.plantStartTime)[part],
    set: (value: number) => {
      const time = parseResidentOrderTime(config.value.plant.elves.plantStartTime)
      time[part] = value
      config.value.plant.elves.plantStartTime = `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`
    },
  })
const elvesPlantStartHour = elvesPlantStartTimePart('hour')
const elvesPlantStartMinute = elvesPlantStartTimePart('minute')


const parseForceCollectTime = (time?: string) => {
  const [hRaw, mRaw] = (time || '23:30').split(':')
  let hour = Number(hRaw)
  let minute = Number(mRaw)
  if (!Number.isFinite(hour)) hour = 23
  if (!Number.isFinite(minute)) minute = 30
  hour = Math.min(23, Math.max(16, Math.floor(hour)))
  minute = Math.min(59, Math.max(0, Math.floor(minute)))
  return { hour, minute }
}

const forceCollectHour = computed({
  get: () => parseForceCollectTime(config.value.plant.water.forceCollectTime).hour,
  set: (hour: number) => {
    const { minute } = parseForceCollectTime(config.value.plant.water.forceCollectTime)
    config.value.plant.water.forceCollectTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  },
})

const forceCollectMinute = computed({
  get: () => parseForceCollectTime(config.value.plant.water.forceCollectTime).minute,
  set: (minute: number) => {
    const { hour } = parseForceCollectTime(config.value.plant.water.forceCollectTime)
    config.value.plant.water.forceCollectTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  },
})

// 获取配置
const fetchConfig = async () => {
  const requestedId = accountId.value
  const requestVersion = loadGuard.begin()
  const current = () => loadGuard.isCurrent(requestVersion) && requestedId === accountId.value
  configLoaded.value = false
  accountPlatform.value = undefined
  configShareVisible.value = false
  importConfigModalVisible.value = false
  if (!accountId.value) {
    console.error('缺少必要参数:', { accountId: accountId.value })
    return
  }

  const missingToken = missingConfig.begin()
  loading.value = true
  try {
    const response = await axios.get(`/api/game-accounts/${requestedId}/setting`)
    if (!current()) return

    if (response.status === 200) {
      if (response.data && !response.data['未找到账号']) {
        const platform = await resolveAccountPlatform(requestedId, response.data, loadAccounts)
        if (!current()) return
        accountPlatform.value = platform
        // 使用账号所属渠道归一化，不能从分享数据或上一账号继承渠道。
        if (!missingConfig.current(missingToken)) return
        missingConfig.record(response.data.data, missingToken)
        migrateLegacyFmlRaceTaskPriority(response.data.data)
        migrateLegacyFloralShopCatalog(response.data.data)
        migrateLegacyFlowerCompeteSelection(response.data.data)
        prepareImperialTributeQualities(response.data.data)
        const mergedConfig = deepMerge(createDefaultGameConfig(), response.data.data)
        normalizeGameConfigSelects(mergedConfig, accountPlatform.value)
        config.value = mergedConfig
        configLoaded.value = true
        console.log('✅ 配置加载成功')
      } else {
        console.log('⚠️ 未找到账号配置，使用默认配置')

        // 使用 Modal 弹窗提示错误
        Modal.error({
          title: '获取配置失败',
          content: '正在更新辅助服务器，请稍等10分钟再进行设置',
          okText: '返回上一页',
          centered: true,
          onOk() {
            router.push('/')
          },
        })
      }
    }
  } catch (error) {
    if (!current()) return
    console.error('获取配置失败:', error)

    // 使用 Modal 弹窗提示错误
    Modal.error({
      title: '获取配置失败',
      content: '正在更新辅助服务器，请稍等10分钟再进行设置',
      okText: '返回上一页',
      centered: true,
      onOk() {
        router.push('/')
      },
    })
  } finally {
    if (current()) loading.value = false
  }
}

// 配置提示弹窗（需点击确定后才能继续）
function showConfigNoticeModal(title: string, contentHtml: string, okText = '确定') {
  Modal.info({
    title,
    content: h('div', { innerHTML: contentHtml }),
    centered: true,
    okText,
  })
}

// 保存配置
const saveConfig = async () => {
  if (!configLoaded.value || loading.value) return
  const targetId = accountId.value
  const version = loadGuard.capture()
  const current = () => loadGuard.isCurrent(version) && targetId === accountId.value
  clampFmlRaceSelfUpgradeMinScore(config.value.union.fmlRace.acceptRules)
  const rangeError = validateFmlRaceScoreRanges(config.value.union.fmlRace.acceptRules)
  if (rangeError) {
    message.warning(rangeError)
    return
  }
  loading.value = true
  try {
    console.log('🔄 开始保存配置:', {
      accountId: accountId.value,
      configSize: JSON.stringify(config.value).length,
    })

    normalizeGameConfigSelects(config.value, accountPlatform.value)

    const missingToken = missingConfig.capture()
    const submittedConfig = JSON.parse(JSON.stringify(config.value))
    const response = await axios.put(`/api/game-accounts/${targetId}/setting`, submittedConfig)
    if (!current()) return

    console.log('📨 服务器响应:', response.data)

    if (response.data.success) {
      missingConfig.record(submittedConfig, missingToken)
      showConfigNoticeModal('配置保存成功', '请注意：保存配置后，需要先停止再启动才能生效。')
    } else {
      console.error('❌ 保存失败 - 服务器返回:', response.data)
      message.error(response.data.message || '保存失败')
    }
  } finally {
    if (current()) loading.value = false
  }
}

const formatImportAccountLabel = (account: {
  id: number
  nickname?: string
  account_name?: string
  username?: string
  server_name?: string
  server_id?: string
}) => {
  const name = account.nickname || account.account_name || account.username || `账号${account.id}`
  const server = account.server_name || account.server_id
  return server ? `${name}（${server}）` : name
}

const fetchImportAccountOptions = async () => {
  importAccountListLoading.value = true
  try {
    const response = await axios.get('/api/game-accounts/list')

    if (!response.data?.success || !Array.isArray(response.data.data)) {
      message.error('获取账号列表失败')
      return
    }

    importAccountOptions.value = response.data.data
      .filter((account: { id?: number }) => account.id !== accountId.value)
      .map(
        (account: {
          id: number
          nickname?: string
          account_name?: string
          username?: string
          server_name?: string
          server_id?: string
          platform?: unknown
        }) => ({
          value: account.id,
          label: formatImportAccountLabel(account),
          platform: account.platform,
        }),
      )
  } catch (error) {
    console.error('获取账号列表失败:', error)
    message.error('获取账号列表失败')
  } finally {
    importAccountListLoading.value = false
  }
}

const openImportConfigModal = () => {
  if (importConfigLoading.value) return
  configCopyMode.value = 'in'
  copyTargetAccountIds.value = []
  copyConfigProgress.value = ''
  importSourceAccountId.value = undefined
  importConfigModalVisible.value = true
  fetchImportAccountOptions()
}

const filterImportAccountOption = (input: string, option?: { label?: string }) => {
  return (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
}

const openFreeStylePage = () => {
  router.push(`/game-config/${accountId.value}/free-style`)
}

const importConfigFromSelectedAccount = async () => {
  if (!configLoaded.value) return
  const targetId = accountId.value
  const version = loadGuard.capture()
  const current = () => !configCopyDisposed && loadGuard.isCurrent(version) && targetId === accountId.value
  if (importConfigLoading.value || importAccountListLoading.value) return
  if (!importSourceAccountId.value) {
    message.warning('请选择要复制配置的账号')
    return Promise.reject()
  }

  importConfigLoading.value = true
  try {
    const sourceResponse = await axios.get(
      `/api/game-accounts/${importSourceAccountId.value}/setting`,
    )

    if (
      sourceResponse.status !== 200 ||
      !sourceResponse.data ||
      sourceResponse.data['未找到账号']
    ) {
      message.error('读取来源账号配置失败')
      return
    }

    if (!current()) return
    migrateLegacyFmlRaceTaskPriority(sourceResponse.data.data)
    migrateLegacyFloralShopCatalog(sourceResponse.data.data)
    migrateLegacyFlowerCompeteSelection(sourceResponse.data.data)
    prepareImperialTributeQualities(sourceResponse.data.data)
    const payload = deepMerge(createDefaultGameConfig(), sourceResponse.data.data)
    normalizeGameConfigSelects(payload, accountPlatform.value)
    const rangeError = validateFmlRaceScoreRanges(payload.union.fmlRace.acceptRules)
    if (rangeError) {
      message.warning(rangeError)
      return
    }
    const missingToken = missingConfig.capture()
    const saveResponse = await axios.put(`/api/game-accounts/${accountId.value}/setting/import`, payload)

    if (!saveResponse.data?.success) {
      message.error(saveResponse.data?.message || '导入配置失败')
      return
    }

    if (!current()) return
    missingConfig.record(payload, missingToken)
    config.value = payload
    normalizeGameConfigSelects(config.value, accountPlatform.value)
    importConfigModalVisible.value = false
    showConfigNoticeModal('配置导入成功', '请注意：导入配置后，需要先停止再启动才能生效。')
  } catch (error) {
    console.error('导入配置失败:', error)
    message.error('导入配置失败')
  } finally {
    importConfigLoading.value = false
  }
}

const copyConfigToSelectedAccounts = async () => {
  if (!configLoaded.value) return
  if (importConfigLoading.value || importAccountListLoading.value) return
  const sourceId = accountId.value
  const version = loadGuard.capture()
  const owner = localStorage.getItem('token')
  const current = () => !configCopyDisposed && loadGuard.isCurrent(version) && sourceId === accountId.value && owner === localStorage.getItem('token')
  const allowed = new Set(importAccountOptions.value.map((option) => option.value))
  const ids = [...new Set(copyTargetAccountIds.value)].filter(
    (id) => id !== sourceId && allowed.has(id),
  )
  if (!ids.length) {
    message.warning('请选择要复制到的角色')
    return
  }
  importConfigLoading.value = true
  copyConfigProgress.value = '正在读取当前角色已保存配置…'
  try {
    const response = await axios.get(`/api/game-accounts/${sourceId}/setting`)
    const raw = response.data?.data
    if (
      response.status !== 200 ||
      response.data?.success === false ||
      response.data?.['未找到账号'] ||
      !raw ||
      typeof raw !== 'object' ||
      Array.isArray(raw) ||
      !raw.basic ||
      typeof raw.basic !== 'object' ||
      Array.isArray(raw.basic) ||
      raw.basic.reconnectInterval == null
    ) {
      throw new Error('当前角色已保存配置无效，请先保存后重试')
    }
    migrateLegacyFmlRaceTaskPriority(raw)
    migrateLegacyFloralShopCatalog(raw)
    migrateLegacyFlowerCompeteSelection(raw)
    prepareImperialTributeQualities(raw)
    const payload = deepMerge(createDefaultGameConfig(), raw)
    normalizeGameConfigSelects(payload, accountPlatform.value)
    const rangeError = validateFmlRaceScoreRanges(payload.union.fmlRace.acceptRules)
    if (rangeError) throw new Error(rangeError)
    const platformGroups = new Map<string, { platform: unknown; ids: number[] }>()
    for (const id of ids) {
      const targetPlatform = importAccountOptions.value.find(option => option.value === id)?.platform
      const key = String(targetPlatform ?? '')
      const group = platformGroups.get(key) || { platform: targetPlatform, ids: [] }
      group.ids.push(id)
      platformGroups.set(key, group)
    }
    const failed: number[] = []
    let finishedCount = 0
    for (const group of platformGroups.values()) {
      if (!current()) return
      const targetPayload = JSON.parse(JSON.stringify(payload))
      normalizeGameConfigSelects(targetPayload, group.platform as any)
      const baseCompleted = finishedCount
      const results = await runBatchImportJob({
        ids: group.ids,
        request: { mode: 'replace', patch: targetPayload },
        api: accountImportApi,
        isCurrent: current,
        onProgress: (completed) => { copyConfigProgress.value = `正在复制 ${baseCompleted + completed}/${ids.length}` },
      })
      if (!current()) return
      finishedCount += group.ids.length
      for (const item of results) {
        if (!item.success) failed.push(item.id)
      }
    }
    copyTargetAccountIds.value = failed
    const succeeded = ids.length - failed.length
    copyConfigProgress.value = failed.length
      ? `成功 ${succeeded} 个，失败 ${failed.length} 个；已保留失败项，可重试。`
      : `已复制到 ${succeeded} 个角色`
    if (failed.length) message.warning(copyConfigProgress.value)
    else {
      importConfigModalVisible.value = false
      message.success(copyConfigProgress.value)
    }
    if (succeeded) message.warning('复制后，目标角色需要先停止再启动才能生效。')
  } catch (error) {
    if (!current()) return
    copyConfigProgress.value = error instanceof Error ? error.message : '复制失败，请重试'
    message.error(copyConfigProgress.value)
  } finally {
    importConfigLoading.value = false
  }
}

// 保存按钮点击
const onSave = async () => {
  try {
    await formRef.value?.validate()
    await saveConfig()
  } catch (error) {
    console.error('表单验证失败:', error)
  }
}

watch(accountId, () => { void fetchConfig() })

onMounted(() => {
  if (accountId.value) {
    fetchConfig()
  } else {
    message.error('缺少必要参数')
  }
  showConfigNoticeModal(
    '配置修改流程',
    `操作步骤： 停止程序 → 修改配置 → 保存配置 → 启动程序<br/><br/>修改后务必点击"保存"按钮`,
    '我知道了',
  )
})

// 分享模块复用花园实现，只接入本页已有配置归一化与保存规则。
const configShareVisible = ref(false)
const configShareAdapter = createProjectShareAdapter<GameConfig>((value) => {
  // 原始账号配置可能缺少节点；默认值只供校验，保存仍按分享字段投影。
  const prepared = deepMerge(createDefaultGameConfig(), value)
  const error = validateFmlRaceScoreRanges(prepared.union.fmlRace.acceptRules)
  if (error) throw new Error(error)
  normalizeGameConfigSelects(prepared, accountPlatform.value)
  return prepared
}, (value) => {
  migrateLegacyFlowerCompeteSelection(value)
  prepareImperialTributeQualities(value)
})
const configShareApi = createConfigShareApi(configShareAdapter.project.id)
const openConfigShare = () => {
  if (!configLoaded.value || loading.value) return
  configShareVisible.value = true
}
const applySharedConfig = (value: GameConfig) => {
  if (!configLoaded.value || !configShareVisible.value) return
  normalizeGameConfigSelects(value, accountPlatform.value)
  config.value = value
  Modal.success({
    title: '分享配置已应用',
    content: '分享配置已应用到页面，请核对后点击“保存”。',
    okText: '确定', centered: true, maskClosable: false, keyboard: false, closable: false,
  })
}

</script>

<style lang="scss" scoped>
.imperial-refresh-qualities {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;

  :deep(.ant-checkbox-wrapper) {
    margin-inline-start: 0;
    margin-inline-end: 0;
  }
}

.elf-identity-select :deep(.ant-select-selection-item) {
  height: auto;
  white-space: normal;
}

.elf-identity-select :deep(.ant-select-selection-item-content) {
  white-space: normal;
  overflow-wrap: anywhere;
}

.elf-plant-selection :deep(.elf-plant-tag) {
  max-width: 100%;
  margin-block: 2px;
  white-space: normal;
  overflow-wrap: anywhere;
}

.elf-plant-selection :deep(.ant-form-item-extra) {
  margin-top: 6px;
  overflow-wrap: anywhere;
}

.elf-plant-selection.ant-form-item-has-warning :deep(.ant-form-item-extra) {
  color: #ad6800;
}

.activity-task-help {
  margin: 0 0 16px;
  padding-left: 24px;
  color: var(--text-secondary, #666);
  font-size: 13px;
}

.ant-tabs {
  :deep(.ant-tabs-tab + .ant-tabs-tab) {
    margin: 0 0 0 18px;
  }
}
.config-copy-tabs { margin-bottom: 16px; }
.import-config-modal {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.import-config-modal p {
  margin: 0;
}

.import-config-warning {
  color: #cf1322;
}

.game-config-page {
  display: flex;
  flex-direction: column;
  background-color: #f0f2f5;
}

.config-container {
  flex: 1;
  background: white;
  overflow-y: auto;
  max-width: 1100px;
  margin: 0 auto;
  width: 100%;
}

.tabs-container {
  padding: 0 20px;
}

.config-main {
  padding: 0 20px 0 20px;
}

.config-section {
  width: 100%;
}

/* 自动收获下的延迟收获设置，作为同一组的子项显示 */
.config-section :deep(.config-sub-item) {
  margin-left: 24px;
  padding-left: 12px;
  border-left: 2px solid #f0f0f0;
}

.config-section :deep(.config-sub-item--deep) {
  margin-left: 48px;
}

.wish-pets-container {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.coming-soon {
  text-align: center;
  color: #999;
  font-size: 16px;
  padding: 60px 0;
}

/* 配置项样式 */
.config-item {
  margin-bottom: 16px;
}

.level-input-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.attribute-selector {
  margin-bottom: 16px;
}

.attribute-group {
  margin-bottom: 12px;
}

.attribute-label {
  font-weight: 500;
  color: #262626;
  margin-bottom: 8px;
  display: block;
}

.attribute-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.attribute-tag {
  cursor: pointer;
  transition: all 0.2s;
  user-select: none;
}

.attribute-tag.selected {
  background: #1890ff;
  color: white;
  border-color: #1890ff;
}

.attribute-tag:hover {
  border-color: #40a9ff;
}

/* 时间段规则样式 */
.time-rule-section {
  border: 1px solid #d9d9d9;
  border-radius: 6px;
  padding: 16px;
  margin-bottom: 16px;
  background: #fafafa;
}

.time-rule-section.disabled {
  opacity: 0.6;
  pointer-events: none;
}

.time-rule-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.time-rule-header h4 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.time-range-config {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}

.time-input-group {
  flex: 1;
}

.time-input-group label {
  display: block;
  margin-bottom: 4px;
  font-weight: 500;
  color: #262626;
}

.time-input-group :deep(.ant-picker) {
  width: 100% !important;
}

.steal-rules {
  margin-top: 16px;
}

.steal-rules h5 {
  margin: 0 0 12px 0;
  font-size: 14px;
  font-weight: 600;
  color: #262626;
}

.steal-rule-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid #f0f0f0;
}

.steal-rule-item:last-child {
  border-bottom: none;
}

.rule-checkbox {
  flex: 1;
}

.rule-level {
  width: 120px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.rule-level label {
  font-size: 12px;
  color: #666;
  white-space: nowrap;
}

.exclusive-mode-notice {
  background: #fff7e6;
  border: 1px solid #ffd591;
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 16px;
  color: #d46b08;
  font-size: 14px;
}

.preset-button-container {
  display: flex;
  justify-content: flex-start;
  align-items: center;
}

.fml-race-quick-setup {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 4px 0;
}

.fml-race-quick-setup-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.fml-race-rule-help {
  margin: 0 0 16px;
  color: #666;
  font-size: 13px;
}

.fml-race-taken-task-help {
  margin: 8px 0 0;
  color: #666;
  font-size: 12px;
}

.fml-race-accept-rule-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}

.fml-race-score-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: #666;
  font-size: 12px;
}

.fml-race-range-separator {
  align-self: flex-end;
  line-height: 32px;
  color: #999;
}

.fml-race-range-error {
  margin: 0;
  color: #ff4d4f;
  font-size: 12px;
}

.fml-race-accept-rule-controls .fml-race-rule-score {
  width: 80px !important;
  min-width: 68px;
  flex-shrink: 1;
}

.fml-race-accept-rule-item :deep(.ant-form-item-row) {
  flex-wrap: nowrap;
  align-items: center;
}

// 桌面继承父表单的 8/16 标签列，不能给规则单独固定 145px。
@media (max-width: 575px) {
  .friend-settings-group :deep(.ant-form-item .ant-form-item-row .ant-form-item-label),
  .friend-settings-group :deep(.ant-form-item .ant-form-item-row .ant-form-item-control) {
    flex: 0 0 100%;
    max-width: 100%;
    text-align: left;
  }

  .friend-settings-group :deep(.ant-form-item-control-input-content) {
    display: flex;
    align-items: center;
  }

  .fml-race-accept-rule-item :deep(.ant-form-item-label) {
    flex: 0 0 110px;
    max-width: 110px;
    padding: 0 8px 0 0;
    text-align: right;
  }

  .fml-race-accept-rule-item :deep(.ant-form-item-control) {
    flex: 1 1 0;
    min-width: 0;
    max-width: calc(100% - 110px);
  }

  .fml-race-accept-rule-controls {
    gap: 4px;
  }

  .fml-race-accept-rule-controls .fml-race-rule-score {
    width: 48px !important;
    min-width: 48px;
  }

  .fml-race-quick-setup-field {
    gap: 4px;
  }

  .fml-race-quick-setup-field > span {
    flex-shrink: 0;
    font-size: 12px;
  }
}

.fml-race-quick-setup-question {
  font-weight: 500;
  color: #262626;
}

.exclusive-mode-description {
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 16px;
  color: #0369a1;
  font-size: 14px;
}

.mode-detail {
  margin-bottom: 8px;
}

.mode-detail:last-child {
  margin-bottom: 0;
}

.mode-detail strong {
  color: #0c4a6e;
}

.locked-on-switch.ant-switch-checked {
  background-color: #bfbfbf;
}

/* Loading 样式 */
.loading-container {
  display: flex;
  justify-content: center;
  align-items: center;
  position: fixed;
  left: 0;
  top: 55px;
  right: 0;
  bottom: 0;
  z-index: 1000;
  background-color: rgba(255, 255, 255, 0.8);
}

.loading-indicator {
  display: inline-block;
  width: 40px;
  height: 40px;
  margin-bottom: 16px;
}

.loading-spinner {
  width: 100%;
  height: 100%;
  border: 3px solid #f0f0f0;
  border-top: 3px solid #1890ff;
  border-radius: 50%;
  animation: loading-spin 1s linear infinite;
}

@keyframes loading-spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

/* 移动端适配 */
@media (max-width: 768px) {
  .bfgq-settings :deep(.ant-form-item .ant-form-item-row .ant-form-item-label),
  .bfgq-settings :deep(.ant-form-item .ant-form-item-row .ant-form-item-control),
  .imperial-tribute-settings :deep(.ant-form-item .ant-form-item-row .ant-form-item-label),
  .imperial-tribute-settings :deep(.ant-form-item .ant-form-item-row .ant-form-item-control),
  .cyclic-story-settings :deep(.ant-form-item .ant-form-item-row .ant-form-item-label),
  .cyclic-story-settings :deep(.ant-form-item .ant-form-item-row .ant-form-item-control) {
    flex: 0 0 100%;
    max-width: 100%;
    text-align: left;
  }

  .bfgq-settings :deep(.ant-form-item-label > label),
  .imperial-tribute-settings :deep(.ant-form-item-label > label),
  .cyclic-story-settings :deep(.ant-form-item-label > label) {
    height: auto;
    min-height: 32px;
  }

  .bfgq-settings .activity-task-help,
  .bfgq-settings :deep(.activity-shop-help),
  .imperial-tribute-settings .activity-task-help,
  .cyclic-story-settings .activity-task-help,
  .cyclic-story-settings :deep(.activity-shop-help) {
    padding-left: 0;
  }

  .pet-settings :deep(.ant-form-item .ant-form-item-row .ant-form-item-label) {
    flex: 0 0 170px;
    max-width: 170px;
    text-align: left;
  }

  .pet-settings :deep(.ant-form-item .ant-form-item-row .ant-form-item-control) {
    flex: 1;
  }

  .config-container {
    max-width: 100%;
  }

  .tabs-container {
    padding: 0 16px;
  }

  .config-main {
    padding: 0 16px 16 16px;
  }

  :deep(.ant-form-item) {
    margin-bottom: 12px;
  }

  :deep(.ant-form-item-control),
  :deep(.ant-form-item-control-input),
  :deep(.ant-form-item-control-input-content) {
    max-width: 100%;
    min-width: 0;
  }

  .form-item--stack-mobile :deep(.ant-form-item-row) {
    flex-direction: column;
  }

  .form-item--stack-mobile :deep(.ant-form-item-label),
  .form-item--stack-mobile :deep(.ant-form-item-control) {
    flex: 0 0 100%;
    max-width: 100%;
  }

  .form-item--stack-mobile :deep(.ant-form-item-label) {
    padding-bottom: 4px;
  }
}
/* 手机模式选项整项换行，昵称式纵排不会出现；保留原值与互斥行为。 */
.friend-steal-mode-options {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
}
.friend-steal-mode-options :deep(.ant-radio-wrapper) {
  white-space: nowrap;
  margin-inline-end: 0;
  flex: 0 0 auto;
}
@media (max-width: 768px) {
  .friend-steal-mode-options {
    display: grid;
    grid-template-columns: repeat(2, max-content);
    gap: 10px 12px;
  }
}
</style>
