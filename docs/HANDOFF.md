## 2026-12-31 角色卡片新增「果卡」显示（实体水果礼盒卡，Git 交付，未部署）

- 配套脚本端 `QhgyPlayerRecordSyncMgr` 上报的 `playerAttrs.fruitCard` / `playerAttrs.fruitCards`（未过期可兑换实体水果礼盒的果卡总数与明细，`qhgy-web` 原接口已透传，无新增接口或定时器），在角色卡片普通模式与简洁模式新增「果卡」展示：
  - 新增 `src/utils/accountFruitCard.ts`：`resolveAccountFruitCardState(attrs, now)` 复用页面 60 秒时钟 `alipayTokenNow` 实时剔除已过期的 `fruitCards` 条目，生成卡种数量与剩余时间悬浮/点击明细；旧脚本尚未同步时展示 `—` 与「果卡数量待脚本同步」，不伪造 `0`。
  - 新增微信 `1.0.71` 官方 `item/993` 果卡图标 `public/game-items/qhgy/993.png`。
  - `src/components/ScriptConfig.vue` & `src/components/ScriptConfig.css`：普通模式道具微矩阵调整为首行 3 列（`加速卡/雇佣书/珍珠`）+ 次行 4 列（`果园币/果卡/果灵/偷果灵`），保持原有卡片高度与 `312px` 列宽不变，有有效果卡时数值高亮（`#d9480f`）；简洁模式在 `果园币` 与 `喵币` 之间加入 `果卡`（同步高亮及悬浮/点击明细）。
  - `scripts/check-account-card-level-bar.mjs`：补充 `resolveAccountFruitCardState`（多卡合并、实时过期过滤、全过期归零、标量兼容、旧脚本待同步）及 `993.png` 图标与接线断言。
- **验证**：在基于最新 `origin/main` 的干净交付工作树及主工作区通过 `npx vue-tsc --noEmit`（0 错误）、`check-account-card-level-bar.mjs`、`check-account-card-mode.mjs`、`test-account-card-position.mjs`、`test-account-card-privacy.mjs`、`test-channel-database.mjs`（14/14）、`test-elf-plant-selection.mjs`（19/19）、`test-config-share.mjs`（18/18）、`sync-config-share.mjs --check --server-root`，以及临时 `target: 'esnext'` 构建 + 无头 Edge 合成渲染（普通模式 `1280px`/`360px` 零溢出、悬浮明细、`993.png` 图标加载、简洁模式 `1280px` 截图目视核对）全部通过，推送至 `origin/main`（保留原工作区未提交内容，未部署）。

## 2026-12-31 微信 1.0.71 热更同步：`51155` 由「金橘」更名为「发财果」（Git 交付，未部署）

- 配套脚本端重导微信 **1.0.71** 热更静态库，同源刷新微信配置选项 `src/pages/game-config/flowerOptions.ts`（`51155` 改为「发财果」）、`src/pages/game-config/specifiedArtsFullOptions.ts`（`544701`～`544703` 同步为「发财果」）与 `src/data/fruit-market-metadata.json`（379 种水果、379/379 图标，`51155` 主名改为「发财果」并移除 `zfbName`，支付宝渠道异名由 15 项回落为 **14** 项）。
- 验证：在基于最新 `origin/main` 的干净交付工作树及主工作区通过 `test-channel-database.mjs`（14/14）、`test-elf-plant-selection.mjs`（19/19）、`test-config-share.mjs`（18/18）、`test-fruit-inventory-evt.mjs`、`test-fruit-market-upgrades.mjs`、`sync-config-share.mjs --check --server-root` 与 `npx vue-tsc --noEmit`（0 错误），推送至 `origin/main`（保留原工作区未提交内容，未部署）。

## 2026-12-31 新增「添金进岁」活动设置（HD6008 岁岁聚宝 / HD6009 七日福利，Git 交付，未部署）

- 配套脚本端 `HdRewardMgr` 同步在 `activity.hdReward` 下新增四个默认关闭、严格布尔开关：`hd6009SignEnabled`（添金七日福利签到）、`hd6008TaskRewardEnabled`（岁岁聚宝每日任务与 68/198/520 进度领奖，展示期仅领进度奖）、`hd6008DrawEnabled`（自动聚宝，50/10/1 消耗聚宝袋，达 520 继续消耗已有库存）、`hd6008GiftEnabled`（自动购买聚宝勾玉礼包，依赖自动聚宝并接入勾玉消费确认弹窗，聚宝值达 520 立即停止购买）。
- 改动：`src/pages/game-config/types.ts`、`src/pages/game-config/defaultConfig.ts`、`src/pages/game-config/normalizeConfigSelects.ts`、`src/pages/GameConfigPage.vue`（「活动」页卡册活动下方置顶「添金进岁」分组及 `DiamondCostSwitchPath` 联合类型）与 `src/features/config-share/project.schema.json`；Web 后端通用存储无需改动。
- 验证：在基于最新 `origin/main` 的干净交付工作树及主工作区通过 `scripts/sync-config-share.mjs --check --server-root`、`scripts/test-newyear-gold-activities.mjs`（32 开关组合×双渠道保存/分享往返、旧码保值、脏值拦截、模板与勾玉弹窗校验）、`test-thanksgiving-activities.mjs`、`test-winter-legend.mjs`、`test-config-share.mjs`（18 组）及 `npx vue-tsc --noEmit`（0 错误），推送至 `origin/main`（保留原工作区未提交内容，未部署）。

## 2026-12-31 微信 1.0.71 与支付宝 0.1.23 双渠道选项与果市元数据同步（Git 交付，未部署）

- 分别从微信 **1.0.71** 与支付宝 **0.1.23** 的可读数据库同源重新生成双渠道配置选项，两端均对齐 **379 种水果、65 个花瓶/果篮、866 条果艺配方、71 项百果园兑换、96 完整果灵 / 60 组可种组合**：
  - **微信**：补齐 14 种新果（`51155` 金橘、`52007` 梦幻泡泡、`52043` 啾啾闹钟、`52044` 心愿礼车、`52146`～`52148` 梦系列、`53017`～`53019`、`53125`～`53127`、`54048` 盈财望宝）、新果篮 `5447` 锦运藏金与 3 条配方（`544701`～`544703`）。
  - **支付宝**：同步 `51155` 由「金橘」改名为「发财果」（及关联配方文案）与 `544102`/`544103` 配方材料互换（`53112`↔`53123`）。
- 14 张微信新果原图经逐张比对均与前端既有 379 张 110×110 PNG 逐字节 SHA256 一致，沿用现有共享文件与来源记录（379 张全量校验通过，沿用 `52102`～`52104` 占位）。
- 使用 `scripts/generate-qhgy-market-metadata.mjs` 同步更新 `src/data/fruit-market-metadata.json`（379 种水果、379/379 图标、支付宝渠道异名由 14 增至 **15** 项，新增 `51155` `zfbName: "发财果"`）。
- 验证：双渠道与果市元数据一致性回归（14 组）、果灵种植回归（19 组）、配置分享回归（18 组）、水果库存事件回归、果市升级回归、`sync-config-share --check`、`vue-tsc --noEmit` 及生产构建均通过；独立交付工作区基于最新 origin/main 整理后推送，保留原工作区未提交改动；未部署。

## 2026-12-30 果市前端升级：全号共用卖果控制台、买家金币提示与多项体验优化（Git 交付，未部署）

- 配套 `qhgy-web` 与 `qhgy-assistant-master` 同步落地花园花市最新前端能力，并完整贴合奇幻果园术语（果市/水果/果贸币/勾玉/25 个/不中断日常挂机）、5 平台 2 撮合池（微信/抖音/账密/手机互通 + 支付宝独立）与支付宝渠道异名搜索：
  1. **共享多号卖果控制台（新增 `src/utils/flowerSellProfile.ts`、`src/components/FlowerSellConsole.vue`、`src/components/FlowerSellRuleModal.vue`，集成至 `src/components/FlowerMarket.vue`）**：
     - 「出售水果」页新增「全号共用 / 单号管理」模式切换（默认进入全号共用，点击账号明细「单号›」可直跳该账号单号管理）；
     - 顶部多号总控台展示状态、共用范围、在线数、总开关与免费架/已买/配置可卖三列汇总，支持展开多号明细表与单号开关；支持首次引导新建配置或从已有单号一键导入；
     - 下方工作区提供「水果价格」规则卡片、「最终价格」全果搜索+品质/培育/有库存筛选+原地步进调价、「出售配置」共用范围与勾玉密码/补购策略；规则弹窗支持按全号有货/全部水果/已选、品质、来源、已培育/未培育、生效角色范围及支付宝异名双语搜索批量定价。
  2. **买家游戏金币余量提示与超额拦截（`src/utils/fruitCatalog.ts`、`src/utils/flowerMarket.ts`、`src/components/TradeEligibilityChecks.vue`、`src/components/FlowerQuoteShop.vue`、`src/components/FlowerAutoRestock.vue`）**：
     - `fruitCatalog.ts` 导出 `fruitGoldPerGroup(id, groupSize = 25)` 读取 `fruit-market-metadata.json` 全部 379 种水果 `marketPrice[0]`；`TradeEligibilityChecks.vue` 透出 `eligibility` 事件；
     - 购买页与购物车展示当前游戏金币余量、每组及总需金币、不足提示，超额时自动封顶选组并阻止去结算/获取报价；自动补仓编辑页展示买家金币余量、超余量果种告警与每组金币消耗。
  3. **自动补仓、单号选果器与后台管理优化**：
     - `FlowerAutoRestock.vue`：默认限价改为 `1`（占位符 `如 1`）、补充「且仅按当前最低价买」提示、按参考价填充时汇报暂无在售跳过数量，同时完整保留奇幻果园 10×10 补仓上限；
     - `FlowerInventoryPicker.vue`：单号卖家选果器新增品质筛选行、品质标签徽标、按品质排序与当前筛选总数显示；
     - `FlowerMarketAdmin.vue`：解耦 `loadSettings`、`loadStats`、`loadOrders` 独立加载、独立报错与独立刷新按钮，翻页仅刷新订单表。
- **验证**：在基于最新 `origin/main` 的干净交付工作树及主工作区通过 `npx vue-tsc --noEmit`（0 错误）、Vite 生产打包（含代码混淆与 terser，`target: 'esnext'` 规避 Windows 下 esbuild 临时文件锁）、`scripts/test-fruit-market-upgrades.mjs`（379 水果金币、`flowerSellProfile` 纯逻辑与 8 个 Vue 组件模板编译及术语契约）以及既有 `scripts/test-channel-database.mjs`（14 组）、`scripts/test-fruit-inventory-evt.mjs`、`scripts/check-market-friend-filter.mjs`（18 组）。需与后端 `qhgy-web` 与脚本 `log_server.js` 配套发布。

## 2026-12-29 微信 1.0.70 与支付宝 0.1.20 双渠道选项、图标与果市元数据同步（Git 交付，未部署）

- 分别从微信 **1.0.70** 与支付宝 **0.1.20** 的可读数据库同源重新生成双渠道配置选项：
  - **微信**：**365 种水果**（+1：`50061` 橙木瓜）、**64 个花瓶**、**863 条果艺配方**、71 项百果园兑换、96 完整果灵 / 60 组可种组合。
  - **支付宝**：**379 种水果**（+15：含共有 `50061` 橙木瓜及支付宝独有 14 个新果 `51155` 金橘、`52007` 梦幻泡泡、`52043` 啾啾闹钟、`52044` 心愿礼车、`52146` 柔花叙梦、`52147` 芳辰赴梦、`52148` 星澜入梦、`53017` 绮梦星驹、`53018` 兔趣宝盒、`53019` 甜心列车、`53125` 福运喵来、`53126` 如意花绽、`53127` 金枝垂愿、`54048` 盈财望宝）、**65 个花瓶**（+1：`5447` 锦运藏金）、**866 条果艺配方**（+3：`544701`～`544703`）、71 项百果园兑换、96 完整果灵 / 60 组可种组合。
- 新增 15 张 110×110 PNG 原图（`50061` 双端哈希一致复用微信源，其余 14 张支付宝独有新果取自支付宝官方 `subAsync` 并已完成目视核对）；旧 364 张原图与来源记录保持不变，全 379 张路径/尺寸/字节/哈希校验通过，沿用 `52102`～`52104` 既有缺图占位。
- 使用 `scripts/generate-qhgy-market-metadata.mjs` 同步更新 `src/data/fruit-market-metadata.json` 至双渠道并集 **379** 种水果、匹配 **379/379** 张图标，保留 14 项支付宝渠道异名覆盖（`zfbOverrideCount: 14`）；同步修正 `scripts/test-channel-database.mjs` 果市元数据校验按双渠道并集比对。
- 验证：双渠道与果市元数据一致性回归（14 组）、果灵种植回归（19 组）、配置分享回归（18 组）、水果库存事件回归、`sync-config-share --check`、`vue-tsc --noEmit` 及生产构建均通过；独立交付工作区基于最新 origin/main 整理后推送，保留原工作区未提交改动；未部署。

## 2026-12-21 柠檬云舍等冬日新果、双渠道选项与果市元数据同步（Git 交付，未部署）

- 分别从微信 1.0.68 与支付宝 0.1.14 的可读数据库同源生成双渠道配置选项。两端各新增 23 种水果（含 `52116` 柠檬云舍、`52117` 芭菲甜颂、`52118` 百香星愿、`54021` 雪夜逐星等）、4 个新花瓶（`5310` 曲奇茶会、`5316` 雪韵琼篮、`5398` 围炉煮茶、`5421` 冬夜一梦）及 39 条果艺配方，现有 **364 种水果、863 个配方、64 个花瓶、71 项百果园兑换**；果灵本期无新增（仍 96 完整果灵 / 60 组可种组合）。
- 支付宝 0.1.14 官方恢复 14 个渠道专用水果译名（如 `50006` 南果梨、`52046` 蛋白石莓、`51021` 博洋72号 等）及关联 8 个果灵译名，已同步刷新 `zfb/` 全部配置选项。
- 新增 23 张 110×110 PNG 原图（双端逐张 SHA256 一致并已目视核对）；旧 341 张原图与来源记录保持不变，全 364 张路径/尺寸/字节/哈希校验通过，沿用 `52102`～`52104` 既有缺图占位。
- 使用 `scripts/generate-qhgy-market-metadata.mjs` 同步更新 `src/data/fruit-market-metadata.json` 至 **364** 种水果、匹配 **364/364** 张图标，并同步 14 项支付宝渠道译名覆盖（`zfbOverrideCount: 14`）。
- 独立交付工作区基于最新 `origin/main` 整理，保留原工作区未提交改动；双渠道与果市元数据一致性回归、果灵种植回归、配置分享回归、`vue-tsc` 及生产构建均通过，未部署。

## 2026-12-20 顾客订单新增限时只做3果园币与限时时段（Git 交付，未部署）

- 参照花园在「订单 → 顾客订单」同步新增限时果园币设置（Web 后端通用存储无需改动）：
  - `src/pages/GameConfigPage.vue`：在「果园币」下方新增「限时只做3果园币」（`order.customer.floralCoinTimedEnabled`，依赖 `enabled && floralCoinEnabled`）及「限时时段」（`order.customer.floralCoinStartTime` / `floralCoinEndTime`，开始/结束时分下拉，北京时间，支持跨午夜，隐藏保留玩家设置）。
  - `src/pages/game-config/types.ts`、`defaultConfig.ts`、`normalizeConfigSelects.ts` 与 `src/features/config-share/project.schema.json`：补齐字段类型、默认值（`false` / `'00:00'` / `'09:00'`）、严格布尔与 `normalizeTimeHM` 归一化及分享白名单。
- 验证：在基于最新 `origin/main` 的独立交付工作区验证 `scripts/check-customer-coin-time-ui.mjs`、`scripts/test-customer-reject-plantable.mjs`、`sync-config-share.mjs --check --server-root`、`npm run test:config-share`（20/20）及 `npx vue-tsc --noEmit` 全通过；原工作区保持不变，未操作真实账号或部署。

## 2026-12-18 果市水果元数据补齐至 341 种（Git 交付，未部署）

- 排查果市搜索 `53990`（寻梦风标）显示「水果 #53990 / 品质待补充 / 竞赛分待补充」：原 `src/data/fruit-market-metadata.json` 仍停留在 12-15 前的 330 种水果（支付宝异名 14 种），遗漏 12-15 与 12-17 新增的 11 种水果。
- 使用 `scripts/generate-qhgy-market-metadata.mjs` 对齐最新双渠道静态库（`qhgy-database.json` 与 `qhgy-database-zfb.json`）与 `src/data/fruit-artwork.json` 重新生成 `src/data/fruit-market-metadata.json`：补齐全部 11 种新果（`51117` 蝶梦果、`51132` 机会盒子、`52127` 露果仙筵、`52128` 虹心蜜饮、`53090` 蝶卷寻芳、`53100` 幸运浣浣、`53101` 幻术奇游、`53990` 寻梦风标、`54018` 茶茶星旅记、`54036` 山海·芳蝶叙、`54039` 金翼巡旅），共 **341** 种水果、匹配 **341/341** 张图标，并同步清除支付宝 0.1.8 已统一命名的 14 项旧 `zfbName` 覆盖（`zfbOverrideCount: 0`）。
- 在 `scripts/test-channel-database.mjs` 增加果市元数据与双渠道水果目录及图标白名单一致性校验，防止后续数据库更新再次漏同步。脚本端与 Web 后端无需改动。

## 2026-12-17 茶茶星旅记与星旅茶台（Git 交付，未部署）

- 分别从微信 1.0.67 与支付宝 0.1.8 的可读数据库同源生成双渠道配置选项。两端各新增 4 种水果（52127 露果仙筵、52128 虹心蜜饮、53990 寻梦风标、54018 茶茶星旅记）、新花瓶 5420 星旅茶台（配方 542001）并扩展花瓶 5403 鸾鸣九霄中槽（新增配方 503604～503606），现有 341 种水果、824 个配方、60 个花瓶、71 项百果园兑换。
- 果灵种植目录新增第 5 期「茶茶星旅记」12 组组合（200501～200512，主果 54018），可种组合由 48 增至 60，完整 96 个果灵 ID 保持；210502 同步为【茶茶星旅记】龙眼果灵（ID：210502）。支付宝 0.1.8 官方将 14 个异名水果及关联果灵/百果园商品译名统一为微信词典名称，200304 副果仍保留支付宝 51017 暖橙小菊与微信 51039 绿叶奎尔特夫人差异。
- 新增 4 张 110×110 PNG（52127/52128/53990/54018），双端来源哈希一致并已目视核对；旧 337 张原图与来源记录保持不变，全 341 张路径/尺寸/字节/哈希校验通过，沿用 52102～52104 既有缺图占位。同步更新 `test-channel-database.mjs` 与 `test-elf-plant-selection.mjs` 中过期断言（48→60 及 52046 译名动态对齐导出）。
- 独立交付工作区基于最新 `origin/main` 整理，保留原工作区未提交改动；离线双渠道 13 组、果灵种植 19 组、配置分享 20 组、`sync-config-share --check`、`vue-tsc` 及生产构建均通过，未部署。

## 2026-12-15 公会竞赛购买次数/前置加速与果灵定时种植/延迟收获时间可修改（Git 交付，未部署）

- 参照花园在「公会 → 公会竞赛」与「种植 → 果灵」同步交付两项前端配置（保留远端全页签搜索与红点提示，Web 后端通用存储无需改动）：
  1. **公会竞赛「购买任务次数」与「前置加速」**：
     - `GameConfigPage.vue`、`types.ts`、`defaultConfig.ts`、`normalizeConfigSelects.ts`、`project.schema.json` 新增 `union.fmlRace.autoBuyTaskCount`（含勾玉消耗二次确认弹窗）、`buyTaskLimit`（0～1000）、`buyTaskDiamondReserve`（0～1000000000）与 `preSpeedUpTicketInTask`。
  2. **果灵「定时种植」与「延迟收获时间可修改（1～999 分钟）」**：
     - `GameConfigPage.vue` 在「指定果灵」下、「延迟收获」上新增「几点开始种（时分）」（`plant.elves.plantStartTime`，北京时间 `00:00`～`23:59`，默认 `00:00` 全天）；果灵「延迟时间（分）」（`plant.elves.delayedHarvestMinutes`）下限由 `10` 放开至 `1`（1～999，新增 `handleElvesDelayedHarvestMinutesBlur` 失焦校验及低于 5 分钟风险提示）。
     - `types.ts`、`defaultConfig.ts`、`normalizeConfigSelects.ts`、`project.schema.json` 同步 `plantStartTime` 及 `delayedHarvestMinutes` 下限（10 → 1，非法回退 10）。
- 独立交付工作区 `J:/CodeBuddy/.codex-work/qhgy-race-elves-20261215-front` 基于最新 `origin/main` 整理，保留原工作区未提交改动；未部署或重启线上服务。

## 2026-12-15 蝶梦花境与冒险启航（Git 交付，未部署）

- 分别从微信 1.0.65 与支付宝 0.1.5 的可读数据库生成配置选项。两端各新增蝶梦果、机会盒子、蝶卷寻芳、幸运浣浣、幻术奇游、山海·芳蝶叙、金翼巡旅，新增蝶梦花境 5435（543501）和冒险启航 5438（543801、543802）。现有 337 种水果、820 个配方、59 个花瓶。百果园 57 种水果和 14 个赏味拍档逐项不变。
- 两端各有 11 个果灵展示标签更新，保留原 ID 与各自译名。210501 和 210503～210512 的描述指向茶茶星旅记，210502 仍按金牛・丰穰星绘展示。96 个果灵与 48 个可种组合的 ID 未变，未按旧描述新增种植选项。新增 7 张 110×110 PNG，双端来源哈希一致，337 张图标路径、尺寸、字节数和哈希通过，沿用 52102～52104 原占位图。
- 远端基线合入后通过渠道目录 13 组、果灵种植 19 组、配置分享 18 组、库存图片与分享字段检查。独立的缺失配置导入测试 10 项通过、1 项失败，原版 83be299 同样失败，原因是测试模拟只提供 GET/PUT，缺少批量导入使用的 POST。本次未改导入功能及该测试。完整原表与渠道差异见脚本仓库 `docs/QHGY_DATABASE_DUMP.md` 同日节。
- 前端生产构建和 Playwright 本机模拟账号验收通过。两端各保存重载两次，验证新水果、3 条配方、2 个花瓶与果灵身份，7 张图标均可加载，1100、390、320 像素宽度无横向溢出，页面异常和外网请求均为 0。Windows 下 esbuild 清理临时文件报错，改用仅本次进程生效的内存传输和 Vite 构建入口，未改项目构建配置。

## 2026-12-13 果市挂单最低单价回调为 1 果贸币/组

- 配套 `qhgy-web` 将 `src/utils/flowerMarket.ts` 中 `MIN_LISTING_UNIT_PRICE` 从 `5` 改回 `1`，`FlowerSellerGroups.vue` 统一设价与逐果改价的最小值、默认单价、校验及提示同步恢复为允许最低 `1` 果贸币/组。
- 验证：前端类型检查与生产构建通过；需与后端 `MIN_LISTING_UNIT_PRICE = 1` 配套发布。

## 2026-12-12 微信扫码与重认证弹窗新增授权渠道选择

- 配套 `qhgy-web` 与新版 `wxcode-go` 的双授权渠道：
  - `src/utils/wxReauth.ts`：新增 `WX_SCAN_CHANNEL_OPTIONS`（跟随服务端默认 / 应用宝 `appstore` / QQ 浏览器 `qbbrowser`）及 `localStorage` 持久化读写。
  - `src/components/AddAccountModal.vue`：微信新增账号扫码弹窗新增「授权渠道」下拉框，与「代理地区」并列展示；已出码时切换渠道自动重拉二维码并向 `/api/game-accounts/wx/qrcode` 传 `channel`。
  - `src/components/WxReauthModal.vue` 与 `src/components/ScriptConfig.vue`：微信重新认证弹窗同步加入「授权渠道」下拉框，扫码中切换渠道自动重拉二维码并透传 `channel` 至 `/api/game-accounts/wx/reauth/start`。
- 验证：`vue-tsc` 及 `npm run build` 生产构建通过；需与 `qhgy-web` 后端及新版 `wxcode-go` 配套发布。

## 2026-12-12 微信扫码与重认证弹窗新增代理地区选择

- 配套 `qhgy-web` 与新版 `wxcode-go` 的短效代理地区选择：
  - `src/utils/wxReauth.ts`：新增 31 省标准 6 位地区编码选项 `WX_SCAN_AREA_OPTIONS`（含「跟随服务端默认地区」）、`localStorage` 持久化读写及 `formatWxProxyLabel` 出口归属地展示。
  - `src/components/AddAccountModal.vue`：微信新增账号扫码弹窗新增可搜索「代理地区」下拉框与当前代理出口展示；切换地区时自动刷新二维码并向 `/api/game-accounts/wx/qrcode` 传 `area`。
  - `src/components/WxReauthModal.vue` 与 `src/components/ScriptConfig.vue`：微信重新认证弹窗同样加入「代理地区」选择与出口展示，切换地区时在扫码中自动重拉二维码并透传 `area` 至 `/api/game-accounts/wx/reauth/start`。
- 验证：`vue-tsc` 及 `npm run build` 生产构建通过；需与 `qhgy-web` 后端及新版 `wxcode-go` 配套发布。

## 2026-12-12 微信扫码与重认证失败原因及返回 JSON 展示

- 配套 `qhgy-web` 微信扫码上游失败详情：
  - `src/utils/wxReauth.ts`：放宽 `getSafeWxReauthError` 对后端已脱敏占位符（`[hidden]`/`[redacted]`/`[id]`）及短数字错误码（如 `code=-101`）的展示兼容，同时保持敏感凭据拦截；新增 `formatWxFailureJson` 将失败响应整理为脱敏后的格式化 JSON（自动省略 `image_base64` 与敏感键）。
  - `src/components/AddAccountModal.vue`：微信新增账号在取码、轮询、绑定失败时，弹窗内直接展示失败 `error/message` 及「失败返回 JSON」代码块。
  - `src/components/ScriptConfig.vue` 与 `src/components/WxReauthModal.vue`：微信重认证失败时同样展示具体失败原因及「失败返回 JSON」代码块。
- 验证：`vue-tsc`、`npm run build` 及脱敏单元测试通过；需与 `qhgy-web` 后端配套发布。

## 2026-12-10 同步自动补库存默认展示上限为每轮 10 种 × 每种 10 组

- `src/components/FlowerAutoRestock.vue` 更新 `DEFAULT_LIMITS` 初始展示回退值为 `maxFlowersPerOrder: 10`、`maxGroupsPerFlowerPerRound: 10`（接口返回后以服务端 `limits` 为准）。

## 2026-12-10 角色卡首屏非阻塞渲染优化

- `src/components/ScriptConfig.vue` 的 `fetchGameAccounts` 在 `/api/game-accounts/list` 返回后立即渲染角色卡并解除 `isLoading`，不再阻塞等待 `/api/game-accounts/player_records` 返回；随后通过 `isRefreshingAccounts` 互斥并按版本号安全回填实时运行状态与昵称，显著降低首屏等待感。

## 2026-12-10 顶部导航栏对齐花园：果贸钱包收进果市、转移配额改为「转💰」

- `src/components/TopNavBar.vue`：移除顶栏「果贸钱包」独立菜单项（保留果市页面右上角钱包入口与内部跳转）；将「果市」提升至「转💰」右侧的主导航项；将「转移配额」显示文案改为与花园一致的 `转💰`（保留 `aria-label="转移配额"` / `title="转移配额"`）。
- `src/components/Dashboard.vue`：在果市内进入果贸钱包时顶栏保持高亮「果市」，支持直接从果市右上角钱包按钮进入钱包并点「果市 →」返回。

## 2026-12-10 果市卖家挂单保底单价调整为 5 果贸币/组

- `src/utils/flowerMarket.ts` 新增 `MIN_LISTING_UNIT_PRICE = 5`。
- `src/components/FlowerSellerGroups.vue` 将统一价格与逐果价格默认值、重置值、输入框 `:min`、`validPrice` 校验及提示文案同步提升为保底 `5` 果贸币/组，低于 5 禁止应用与提交。
- `src/components/FlowerMarket.vue` 将两处可选调用（`failed?.()`、`options.afterClose?.()`）改为显式判空调用，规避生产混淆插件（`javascript-obfuscator`）改写可选调用导致 `TypeError: e is not a function` 的问题。

## 2026-12-10 修复果市/果贸钱包在生产混淆构建下异步分块白屏

- 根因：`build.config.js` 开启 `ENABLE_OBFUSCATION: true`（`rollup-plugin-obfuscator`）时，动态 `defineAsyncComponent(() => import(...))` 与路由懒加载 `() => import(...)` 会导致异步分块在混淆后请求 404 回退 `text/html`，点击「果市 / 果贸钱包」后主内容区白屏。
- 修复：将 `src/components/Dashboard.vue` 与 `src/router/index.ts` 中的 `FlowerMarket` / `FlowerWallet` 改为与花园及本仓库其他页面一致的静态导入，并为 `Dashboard.vue` 中的组件补齐 `:key="`${user.id}:${token}`"`。
- 验证：`npx vue-tsc --noEmit` 通过；保留 `low` 混淆与 `REMOVE_CONSOLE` 的生产构建通过；Playwright 对生产 `dist` 实测点击「果市」「果贸钱包」及直访 `/market` 均正常渲染且 0 报错。

## 2026-12-10 奇幻果园果市（Fruit Market）前端接入（已推送 `6217a9d`）

- 依据 `QHGY_MARKET_CONTRACT.md` 完成奇幻果园果市全量前端组件、工具与入口接入（API 路径保持 `/api/flower-market/*`，用户可见文案统一使用「果市 / 水果 / 个 / 果贸币 / 勾玉 / 果园」）：
  - 补全并适配 3 个核心业务组件：`src/components/FlowerAutoRestock.vue`（保留 500 种水果上限、计划/草稿搜索分页、一键全选、批量清空、筛选库存少于 X 个、批量目标数量、批量设置单价、按参考价填充、卡片快捷移除与删空删除计划）、`src/components/FlowerQuoteShop.vue`（展示每组 25 个、支付宝独立 / 其余互通渠道分组提示、交易不中断日常挂机提示、最多同时与 10 位卖家并发加好友交割提示）、`src/components/FlowerMarket.vue`（支持 `buyer_concurrent` 多卖家并发交割展示与独立路由/仪表盘双模式切换）。全部使用 `FruitImage.vue` 与 `src/utils/fruitCatalog.ts`（含 330 水果元数据与支付宝渠道异名解析）。
  - 完善独立路由兼容与导航接入：`src/router/index.ts` 新增懒加载 `/market` 与 `/flower-wallet`（别名 `/fruit-wallet`）；`src/components/TopNavBar.vue` 与 `src/components/Dashboard.vue` 通过 `useFlowerMarketEntries` 严格按 `marketEntryVisible` / `walletEntryVisible` 控制「果市 / 果贸钱包」入口；`src/components/AdminPanel.vue` 新增受 `hasModuleAccess('flower_market')` 控制的「果市管理」页签（内置 `FlowerMarketAdmin.vue` / `FlowerMarketModeration.vue` / `FlowerMarketAutoBanRule.vue`）；`src/components/FlowerWallet.vue` 兼容独立路由跳转；修复 `src/utils/useFlowerMarketEntries.ts` `TS2454` 类型诊断。
- 验证：
  - `npx vue-tsc --noEmit` 退出码 0；`npx vue-tsc -p tsconfig.app.json --noEmit` 对所有果市新增与改动文件 0 诊断。
  - 生产 Vite 构建（`node scripts/sync-config-share.mjs` + `vue-tsc` + 保留 `low` 混淆与 `REMOVE_CONSOLE` 的生产构建，独立工作区 Junction 依赖临时传 `resolve.preserveSymlinks=true`，未改生产配置）：3652 模块转换通过，50.95 秒完成，退出码 0。
  - 离线校验：术语审计 0 残留花园专属文案；离线单元测试覆盖渠道分组、330 水果元数据/支付宝异名、库存校验、报价分组、10 卖家并发排队提示及路由/导航/管理面板接线，全部通过。本轮未执行 `git push` 或线上部署。

## 2026-12-07 抖音小程序扫码二维码显示与重认证适配（授权 Git 交付，未部署）

- 配套果园 Web 后端内置抖音小程序 OAuth 扫码与 uid 校验/命名改造：
  - `src/components/AddAccountModal.vue`：`handleDouyinLogin` 直接消费 `/api/douyin/scan/start` 返回的 `qr_png_b64`（同时兼容 `/poll` 补图），重置 `douyinBindingInProgress` 防卡死，在 `/api/douyin/scan/bind` 与 `/api/douyin/scan/bind_confirm` 透传 `sid`，以服务端核验的果园 SDK `uid` 作为 `douyinUid`。
  - `src/components/ScriptConfig.vue`：抖音账号菜单新增手动「抖音小程序重新扫码」入口（与启动触发的自动重认证区分 `autoStart`），轮询处理补齐 `uid_mismatch` 与 4xx 错误提示并停止轮询。
  - `src/components/DouyinReauthModal.vue`：提示文案更新为抖音小程序授权扫码引导。
- 验证：`vue-tsc` 及 `npm run build`（含 `prebuild` 分享 schema 同步及 low 混淆）通过；需与脚本端、Web 后端配套发布。

## 2026-12-05 百日庆典与新水果（用户授权Git交付，未部署）

- 活动页新增百日庆典当天免费签到、任务领奖、自动放气球、庆典进度/图鉴、庆典商店兑换五个独立开关，默认关闭；兑换顺序多选默认空，关闭商店保留顺序，首件余额不足时存币等待。对接脚本activity.centenary，不自动购买付费礼包或勾玉补签。
- 微信1.0.61/支付宝0.0.95各自重新生成330水果、57花瓶、817果艺等选项，新增车厘子/庆典糖果/庆典礼盒/云航欢庆/鸣鼓欢奏和庆典舞台4配方，并同步面包果/星糖蜜语及云隅星虹3配方；新增7张110×110原版图标，原有图标与果灵身份保持。
- 类型/默认/严格布尔与物品顺序归一化/分享schema配套。test-centenary-activities双渠道64种组合、渠道13组、果灵19组通过；交付版本npm run build含vue-tsc和远端既有low混淆通过（49.21秒，使用独立node_modules避免Junction将第三方依赖误纳入混淆）。tools/check-centenary-ui.py和--zfb使用实际dist及合成API验证默认值、兑换顺序、两轮保存重载、关闭保值和1100/390/320布局，页面异常/外网请求0。截图artifacts/centenary-*.png。
- 协议与双库证据见脚本仓库docs/QHGY_CENTENARY_HANDOFF.md。交付基于origin/main f26ef98整理，保留远端未设置项提示、批量脚本管理等现有功能。无需Web API字段迁移；原工作区分支不重置，未部署。

## 2026-12-04 公会竞赛 EVT 任务接取/提交汇总表（用户授权Git交付，已推送 origin/main，未部署）

- 按用户需求在 `奇幻果园公会竞赛` 卡片的「事件记录」上方新增独立折叠区「任务接取/提交汇总」表格（`时间 / 动作 / 任务 / 分数`），展示接取/提交汇总计数与 `全部 / 接取 / 提交` 快捷筛选；原完整「事件记录」时间线保持不变。
- 新增 `src/utils/fmlRaceTaskHistory.ts`（`buildRaceTaskSummary`），从 `奇幻果园公会竞赛` 的 `status === 'success'` 历史事件中严格按 `meta.action === 'accept' | 'finish'`（兼容无 `meta.action` 时的 `接取任务` / `提交任务` 标题）筛选，优先读取 `meta.task.{taskName, score, slotId, progress}` 并兼容旧 `desc` 文本回退，支持 `元宝` 模式标签、按事件 ID 去重与倒序排列。
- `EvtClient` 新增有界连续分页方法 `loadAllOlder(module, { limit: 500, maxPages: 10 })`，展开汇总表时自动覆盖 24 小时历史并保留代次取消与超出上限后的手动「加载更早的记录」入口；接入 `EventCardView.vue` 与 `LogViewModal.vue`。
- 验证：`node scripts/test-race-task-summary.mjs` 全部通过；`vue-tsc -p tsconfig.app.json --noEmit` 对改动文件无新增诊断；`npm.cmd run build`（含 `prebuild` / low 混淆）通过。纯前端改动，无需修改脚本、log_server 或 Web API，发布前端 dist 即可生效。

## 2026-12-02 星蜜吐司、仙人掌果与云隅星虹（Git交付）

- 两渠道选项分别从当前微信1.0.60、支付宝0.0.94静态库生成，现各323水果、810果艺、56花瓶、71百果园商品。新增53054星蜜吐司、51081仙人掌果；指定花瓶5313云隅星虹，完整配方531309为星蜜吐司/仙人掌果/金煌芒。96完整果灵/48有效组合及title/真实ID保持，未按同名迁移配置。
- 双方当前subAsync的两张原生PNG均110×110且SHA256一致，共享微信来源文件；旧321张字节/来源保持，全323张路径/字节/哈希通过，原3项缺图占位保留。水果、花瓶、完整配方和百果园共8份渠道选项更新，其他生成目录无差异。
- 渠道13组、果灵19组、分享19组通过；生产npm run build在low混淆/移除Console开启下53.73秒通过，仅既有大包提示。实际dist与合成API验证两渠道新水果/果艺/花瓶选择、各2次保存重载、渠道原名/果灵身份、2图标和1100/390/320布局，页面异常及外部请求0；手机及桌面截图已目视核对。
- 本机验收脚本修正多选框点击位置，避免中心点击误删已选标签，产品组件未改。证据为脚本仓库sourcecode/runtime-2026-12-02-db中的check-production.py、production-validation.json、前端更新前快照、双渠道资源来源及截图。数据库完整来源和渠道差异见脚本docs/QHGY_DATABASE_DUMP同日节。
- Git交付基于前端07ea6f2、脚本f0ec755独立工作区；交付前端渠道13组、果灵19组、远端已有分享17组、分享schema检查及vue-tsc通过，上方分享19组为原工作区验证。保留low混淆/移除Console的生产构建51.69秒完成（3626模块），临时preserveSymlinks仅用于联接依赖、不改生产配置。以实际交付JS资源名核对的生产页面双渠道4次合成保存/重载、新水果/果艺/花瓶、图标及1100/390/320布局通过，页面异常/外网请求0；证据在脚本忽略目录同日delivery及delivery-build.log。
- 用户已授权本轮Git推送；基于各仓库当前origin/main在独立工作区交付，保留远端已有功能和原工作区其他未提交改动。生效需发布前端、更新脚本双库并重启账号子进程；本轮不部署、不改真实账号、不写Vault，Web API无需改动。

## 2026-12-01 果趣横生 Git 交付（用户授权，未部署）

- 最终交付验证：vue-tsc和生产low混淆Vite构建通过，3626模块、Vite 2分11秒，仅既有大包提示；11张dist图片SHA256一致。tools/check-qhgy-2048-ui.py及--zfb基于本次dist验证3次保存/重载、关闭保值和1100/390/320布局，页面异常/外部请求0。
- 共享依赖通过目录联接复用，构建临时设置resolve.preserveSymlinks=true；首次--input-type=module -e调用出现terser的require模块错误，改为临时.mjs入口后通过。未修改生产构建配置，临时入口已移除。
- 交付目录为J:/CodeBuddy/.codex-work/qhgy-2048-20261201-front，基于origin/main的036c3bb；仅新增2048配置/分享字段、EVT棋盘与11张原图、专项及交接。保留远端配置红点、保存快照和签到历史更新，未纳入原工作区其他改动。
- 交付版本42组配置、17组原分享、19组EVT历史与真实Vue浏览器回归通过，覆盖全部等级、状态清空/恢复、404回退、传统网格和1280/390/320屏宽。配套脚本双渠道各25组及AI/路由11组通过。
- 用户授权提交并推送两仓库main；未部署、重启或实号游戏。需配套发布前端和脚本，Web后端无需变更。下方实施阶段的未提交状态为历史记录。

## 2026-12-01 果趣横生 EVT 原版图片盘面（本地完成，未提交/部署）

- EventCardView新增board分支，EvtBoard显示固定4×4、默认展开、可点击/键盘查询等级和坐标。11张原版特调PNG（共69890字节）由当前客户端feat_smallgame/c09b0下载，public/evt-assets/qhgy-2048/sources.json记录来源/尺寸/哈希；复现入口scripts/sync-2048-artwork.mjs。只接受本地白名单路径，404保留文字，不改变普通网格。
- 脚本同步、移动、结算和等待状态带完整盘面；未确认/日切等显式清空，下一次同步恢复。无新Web API或账号配置，需配套更新前端和脚本、重启账号进程。没有实号游戏、部署或重启，保留其他工作区改动。
- 脚本双渠道各25组通过；test-evt-history共19组、test-evt-browser真实Vue/状态快照/原版PNG通过，覆盖11级、16格行列、移动/结算/清空/恢复、折叠保留、外部图片拒绝、真实404降级及1280/390/320宽度，浏览器异常0。原有万条虚拟滚动与水果库存用例同时通过。首次404验证受浏览器图片缓存影响，禁用并清缓存后通过，未更改产品逻辑。
- 浏览器命令：`node scripts/test-evt-browser.mjs --2048-preview J:/CodeBuddy/qhgy-assistant-master/sourcecode/2048-evt-preview.json --2048-screenshot artifacts/qhgy-2048/evt-board.png`；输入由脚本`check-qhgy-2048 --preview`生成，是合成数据，不是真实账号。320及1280截图已目视核对。
- `npm.cmd run build`通过（vue-tsc与生产low混淆Vite，3622模块，Vite 1分44秒），仅既有大包提示；dist包含全部11张图片。尚未提交或发布，后端无需修改。

## 2026-12-01 果趣横生2048配置（本地完成，未提交/部署）

- 活动页新增“果趣横生（2048）”：AI自动特调、自动领取任务体力/进度、1/4/8/16倍上限及独立特调商店清仓。activity.actGame2048.enabled和shop.enabled默认false，领取默认true、上限16；商店可选百果券1101/加速卡1010，默认最终截止前5分钟。类型、默认、严格归一化、商品目录和生成分享schema同步，旧分享缺字段保留接收方选择。
- 配套脚本使用果园HD61，AI接口与花园ai2048配置一致，游戏截止前60秒结算、商店按showTime最终截止。前端不发游戏请求、不添加Web API，用户须保持账号在线；协议、auth路由与实号验证边界见脚本docs/QHGY_2048_HANDOFF.md。
- test-qhgy-2048双渠道42组、原分享19组及生成schema检查通过；npm.cmd run build的vue-tsc和正式low混淆Vite通过，仅既有大包提示。tools/check-qhgy-2048-ui.py及--zfb使用生产dist/真实Vue组件和合成API，通过默认关闭、切8倍、独立商店、3次保存重载、关闭保值及1100/390/320布局；页面异常/外部请求0，截图已目视。首轮自动化误点击Select隐藏输入，被显示文字拦截，改为真实selector后通过，产品代码未为测试修改。
- 保留原有工作区修改，未提交、推送、部署、修改真实账号或写Vault。需要更新前端dist并配套脚本、重启账号子进程，在“活动→果趣横生（2048）”开启；auth路由需在目标机以相应权限重启检查。

## 2026-11-28 缀果成糕（用户授权Git交付，未部署）

- 活动→卡册活动新增“自动缀果成糕”，默认关闭，保存字段activity.actCardCollect.enabledFruitCake。自动使用已有果酱制作、领取普通及已解锁豪华进度奖励，不购买特权；消耗及次数以当期活动为准，与卡册任务/开包/礼包/扦插开关独立。
- 同步types/defaultConfig/normalizeConfigSelects及生成分享schema。test-card-album-extras扩展32组合的保存/分享/旧码保值，通用分享19组、schema检查及生产构建53.12秒通过，仅既有大包提示；未将构建的vue-tsc步骤描述为显式全量应用类型检查。
- `python tools/check-fruit-cake-ui.py`及`--zfb`基于生产dist/真实Vue与Ant组件、合成API通过：默认关闭、与旧领奖开关独立、保存重载、关闭保存、1100/390/320布局；每渠道3次合成保存，页面异常/外部请求0。截图在artifacts/fruit-cake，320及1100已目视核对。首轮同名礼包控件导致测试定位不唯一，已改用卡册字段ID；无对应产品故障。
- 配套脚本已核对微信1.0.59 HD40源码，未取得真实HD40写包。当前仅本地代码及合成API验证，未改真实账号或部署，用户已授权Git推送，原工作区其他修改保留。生效需配套发布前端/更新脚本、重启账号子进程并开启新开关；后端通用存储无需改动。

- Git交付使用最新origin/main独立工作区，仅取本次活动、配置、专项及文档；原目录和其他任务保留。实际推送状态以远端读回为准。
- 交付基线532dd16，保留远端配置红点与保存快照；32组卡册组合、远端原17组分享回归及schema检查通过。共享node_modules的junction直跑构建出现内存不足，已按既有交接通过Vite API临时设置resolve.preserveSymlinks=true恢复依赖排除范围；保留混淆及移除Console配置，生产构建49.52秒通过，仅既有大包提示，未修改发布配置。交付dist微信/支付宝页面复验均通过，每渠道3次合成保存，1100/390/320无横向溢出，页面异常/外部请求0，320及1100截图已目视核对。

## 2026-11-27 御前献珍免费广告刷新（用户授权Git交付，未部署）

- 活动→御前献珍新增“免费广告刷新”与“广告刷新品质”五色复选框；缺字段默认开启/红色，保持旧行为。关闭广告隐藏选择但保值，关闭水果进贡禁用广告子项但保值，显式空选不使用广告。文案说明高品质优先、共享每日三次机会及广告/勾玉两套选择独立。
- `adRefreshEnabled/adRefreshQualities`同步类型、默认、归一化及生成分享schema；加载、复制、高级JSON和分享先处理显式坏值，避免null因深度合并恢复开启/红色。旧分享码无新字段保留接收方当前配置，false/空数组可明确覆盖。脚本按当前服务器is_ad和可再次进贡库存执行，Web API通用存储无需改动。
- `node scripts/test-imperial-tribute.mjs`146组、通用`test-config-share.mjs`19组通过；生成schema检查和diff检查通过。`npm run build`完成（46.46秒，仅既有大包提示），未将项目vue-tsc步骤描述为显式全量app类型检查。
- `python tools/check-imperial-tribute-ui.py`用生产dist、真实Vue/Ant组件及合成API验证默认/开关/绿紫多选/空选/关闭保值/保存重载、原勾玉确认与保留数量、1100/390/320布局；页面异常和外部请求均0。`artifacts/imperial-tribute-320.png`及1100截图已目视核对，无横向溢出或控件裁切。
- 用户已授权提交推送，未部署、修改真实账号或执行游戏广告；需前端和脚本配套发布并重启账号子进程。既有未提交修改保留，未写Vault；后续Git交付须按现有交接基于远端最新版本隔离本轮改动。

- 交付使用最新origin/main的独立工作区，仅纳入本次功能、专项与文档；原工作区其他任务及修改保留。脚本交付复验51/20/57组通过；前端交付146组专项与远端原17组分享回归通过，生成schema一致。实际推送结果以远端读回记录为准。 交付版vue-tsc及Vite生产构建48.76秒通过，仅原大包提示；独立工作区以resolve.preserveSymlinks=true保留共享依赖的排除范围，未改生产配置。 交付dist真实页面再次通过全部开关/多选/保存与三种宽度检查，320截图已目视核对，页面异常/外部请求0。

## 2026-11-26 双渠道新水果与感恩乐颂（用户授权Git交付，未部署）

- 微信MCP1.0.58、Playwright wanyiwan.top支付宝0.0.93的数据库分别读取并导出；两渠道前端现321水果、55花瓶、809果艺、70百果园商品。新增10水果、30配方、2花瓶，完整果灵96/有效种植组合48不变，保留真实ID和title，不按同名改配置。
- 新果51045/51046/51047/51136/53022/53024/53111/53112/53123/54042的十张原生110×110 PNG已同步，双渠道下载逐图SHA256一致；旧311张文件字节/来源不变，全321张校验通过，既有3个缺图占位保留。资源和前后对照位于脚本忽略目录sourcecode/runtime-2026-11-26-db，图标已目视核对。
- 感恩乐颂新增独立默认关闭的签到、任务/进度领奖、庆祝和勾玉礼包四开关。复用统一购买确认，购买依赖庆祝，520后停购，已有钢琴仍可消耗。默认/类型/归一化/分享schema已同步，Web后端不变，协议见HD_REWARD_HANDOFF和脚本对应文档。
- test-thanksgiving-activities的32组合保存/分享、旧码保值/旧开关隔离通过；test-channel-database13组、test-elf-plant-selection19组、test-config-share19组通过。npm run build生产构建50.90秒通过，仅既有大包提示，无CSS导入顺序或EPIPE错误；未将项目vue-tsc步骤描述为显式全量app类型检查。
- tools/check-thanksgiving-ui.py及--zfb均通过：合成账号API、真实Vue/Ant组件，默认关闭、庆祝依赖、购买确认取消、保存重载、关闭保值、1100/390/320布局；页面异常/外部请求0，320截图已目视核对。新测试补齐旧测试模板缺少的账号权威platform，未修改产品加载逻辑。
- 需发布网页前端并更新脚本、重启账号子进程。本轮按用户授权提交交付，未部署，未实号领奖/抽取/购买，保留既有未提交修改。使用远端最新main独立工作区交付，仅加入本节改动，保留远端已有红点提示及其他功能。
- 交付工作区基于a67959c：实际页面仅插入本次活动，保留远端红点统计、保存快照及原开材料说明。双渠道测试补齐红点加载代次替身，页面专项兼容tab附带未设置数量，并支持QHGY_TEST_BASE指定本地地址。交付版本活动32组合、渠道13组、远端分享17组通过；生产构建51.73秒通过，使用Vite API的resolve.preserveSymlinks临时适配共享依赖目录，不修改发布配置。脚本同步交付基于f8b0844，两个渠道各57组活动回归及双库检查通过。

## 2026-11-25 个人中心 CSS 导入告警与生产构建排查（授权Git交付，未部署）

- ProfilePage 原有两个 scoped 样式块，公共部分逐字相同，第一块的 Dashboard.css 导入位于普通规则后，引发 PostCSS 导入顺序警告。现合并为一个样式块并将导入放到首行，保留邀请列表覆盖样式及原服务区样式；没有修改 useTheme.ts 或生产混淆/压缩配置。
- `python tools/check-profile-invite-ui.py` 六组真实页面专项通过：旧接口空列表/最近20人、新接口完整分页、翻页失败重试、错误恢复、1280/390/320布局，页面异常及外部请求0。320截图已目视核对，全部返回名单可正常展开。
- 用户报告的真正失败是 esbuild service 写管道 EPIPE。已核对本地 esbuild 0.25.9 的子进程与 afterClose 实现，该堆栈不能单独定位为 useTheme.ts 语法错误，也不能证明 OOM；服务器内存、Node 版本及内核退出记录尚待补充。修正 CSS 告警不代表已解决服务器进程退出。
- Node 22.20.0 / Vite 7.1.4 下，prebuild/schema 与项目 build 中的 vue-tsc 步骤通过（不等同于显式全量 app 类型检查）；保留远端混淆/移除Console参数的 Vite 生产构建47.56秒通过，仅余既有大包提示，CSS导入告警消失，未复现 EPIPE。独立工作区共享 node_modules 的 junction 会使原混淆插件的 node_modules 排除规则失配，已终止该次验证；后续通过 Vite API 临时设置 resolve.preserveSymlinks=true 还原排除范围，不写入发布配置。验证调用不得使用 node --input-type=module，以免该参数传递给 Terser 的 CommonJS eval worker。

## 2026-11-25 邀请码与名单不显示（授权Git交付，未部署）

- 用户截图的邀请请求HTTP200且有邀请码/名单，但没有pagination；新版个人中心把分页字段设为必需，主动抛出“邀请列表分页数据不完整”，导致整块inviteInfo未赋值，邀请码显示N/A。已与本地旧接口实现核对，不属于脚本EVT/CPU优化。
- ProfilePage将分页改为可选。旧接口正常显示邀请码、邀请链接、推广人数及实际返回名单，以“已加载N人/显示最近的邀请用户”说明范围，不伪造完整分页；新接口仍每页5人，失败保留旧页并可重试。保留此前分页及其他未提交修改，后端未修改。
- `python tools/check-profile-invite-ui.py`定向构建实际ProfilePage及Vue/Ant组件，以合成API和无关子组件替身验证6组：旧格式空名单、旧接口最近20人、新格式27人完整分页、翻页失败重试、HTTP/畸形响应恢复、1280/390/320布局；页面异常及外部请求0。320截图已目视核对。保留原CSS import顺序告警，未声称完整应用生产构建或线上部署完成。
- 恢复基础展示只需发布此兼容前端；要查看20人以外的完整名单，仍须部署已有后端分页接口并重启Web API。用户已授权本轮提交推送origin/main，最终以远端提交记录为准。未使用截图中的认证信息、未访问真实账号、修改数据库或部署。

## 2026-11-25 果漾糖衣与御前献珍 Git 交付

- 用户已明确授权推送这两项功能至前端及脚本origin/main。前端在J:/CodeBuddy/.codex-work/qhgy-activities-20261125-front独立工作区基于f8f3a4a交付，保留远端分享导入、未设置提示和个人中心等5个提交；配套脚本已推送a4002ef。
- 本次仅包含果漾糖衣自动领奖/结束前兑换、御前献珍保留勾玉及配套配置、分享schema、文档和回归。原工作区其他未提交修改保持原样，不纳入本次提交。
- 交付工作区御前82组、活动配置、远端17组通用分享及11组缺失字段导入回归通过。沿用远端生产混淆配置，npm run build通过（5分57秒），保留CSS导入顺序、依赖sourcemap及chunk体积告警。
- 两项生产dist合成页面回归通过：独立开关、保留数量/商品/分钟选择、保存重载、关闭保值及1100/390/320布局；桌面与320截图已目视检查，页面异常与外部请求均为0。测试定位兼容远端未设置数量徽标，并等待初始提示关闭。
- 下方“本地未推送”描述为实施时状态，本节与Git远端记录优先。本轮仅交付Git，未部署或操作真实账号；需要更新前端与脚本并重启账号子进程，Web API无需变更。

## 2026-11-25 御前献珍保留勾玉（授权Git交付，未部署）

- 用户确认只加保留数量，在勾玉刷新品质下新增“保留勾玉”。每笔刷新后至少保留该数量，0不额外保留；关闭刷新隐藏保值、关闭进贡禁用保值。activity.imperialTribute.jadeReserve的类型/默认/归一化及分享schema同步；旧分享码保值，显式0可覆盖。
- 82组御前设置/品质/预留/分享回归及19组通用分享通过。配套脚本逐笔及POST前余额复核，不新增每日次数上限，Web API无需变更；需要同时发布前端与脚本并重启账号子进程。
- npm run build通过（47.95秒，保留原CSS导入顺序/chunk告警）；tools/check-imperial-tribute-ui.py验证默认0、500保存重载、关闭隐藏/禁用保值及1100/390/320布局，页面异常/外部请求0，桌面和320截图已目视核对。未另行声明全量应用类型检查通过。
- 本地修改未提交推送或部署，未读写真实账号、未实号消费；原果漾糖衣及其他工作区修改保留。执行协议和离线回归详见脚本QHGY_IMPERIAL_TRIBUTE_HANDOFF同日节。

## 2026-11-25 果漾糖衣参考穿丝绣锦（授权Git交付，未部署）

- 活动页新增独立的自动领奖及结束前兑换，默认关闭、提前5分钟兑水滴，可选加速卡/水滴/百果券/金币。旧账号默认、保存归一化、商品目录及分享schema同步；余量转金币说明沿用活动商店组件。共享控件增加容器最大宽度约束。
- 活动设置回归新增16种果露配置保存/分享往返、旧码保值与输入边界通过，原19组分享通过；生产构建通过。合成账号浏览器验证开关独立、选择商品和分钟、保存重载及1100/390/320布局，真实外部请求0。保留既有CSS导入顺序及chunk体积告警，未声称全量应用类型检查通过。
- 果园脚本同步HD21接口和本期状态判断；需要一起更新脚本并重启账号子进程，Web API无需更新。本轮未提交推送、发布、操作真实账号或兑换游戏资源；原分享导入等工作区改动保留。

## 2026-11-22 分享/导入与多账号覆盖（Git 交付，未部署）

同步修正配置扫描插件的 Windows 文件 URL 路径解析，使用 `fileURLToPath`，避免盘符重复导致构建失败；不改变配置字段或扫描规则。

顶部合并为“分享/导入”，原“保存”按钮保留。默认进入“不同网页账号分享/导入”，可切换原“同网页账号导入”。导入分享码支持当前网页账号下全部游戏账号多选、默认当前号、每页最多50个账号，提供“全选所有账号”“全选本页”和“清空”；搜索覆盖全部账号，翻页或搜索均保留已选项，跨页可累计选择全部账号；用户已明确确认“导入并保存到所选账号”立即保存，不再只应用到编辑器。本节覆盖旧手册中分享导入必须另点保存的说明；普通手动编辑仍需点保存。

每个目标先读取自己的已保存配置，再通过本项目分享适配器合并，只覆盖码中存在且仍支持的字段，保留未分享设置。当前页未保存草稿不作为批量基准，界面提示先保存需要保留的修改。串行写入但不再人为等待11秒；部分失败保留失败项并显示原因，写请求不自动重试，切号/关闭后不继续发送。当前号成功后在关闭弹窗时回读配置；不会自动启停账号。

分享及同号导入使用 `PUT /api/game-accounts/:accountId/setting/import`；原保存仍使用 `/setting`。必须先发布配套后端，再发布前端。无数据库迁移。验证入口：原配置分享回归、`node scripts/test-share-import.mjs`、正式构建；真实Vue/Ant合成页面覆盖320/390/1280px的多选、全选、失败重试和模式切换。未操作真实账号、本次仅交付Git，未部署。

## 2026-11-21 兑换码开始时间与整点重试（授权Git交付，未部署）

- 上传框增加全天和0至23点选择，明确北京时间及当天起兑换；失败后每小时重试。提交startHour，断线pending恢复原小时；重复不改原码时间，默认全天。管理员列表增加北京时间开始时间列，手动清理提示同步自动重试规则。
- 正式构建49.47秒通过；完整首页合成API验证全天提交、16点提交、23点pending恢复、重复/冷却/异常恢复及1100/390/320布局，管理页验证时间列和原单发/批发/清理流程通过，真实发奖与外网请求0。显式tsconfig.app检查仍52项既有错误，兑换相关文件无报错；保留原chunk体积告警。
- 后端上传28组、审计27组、清理16组和实际脚本小时重试14组通过。需要前后端及脚本配套发布，脚本子进程重启一次加载新逻辑；之后每小时重试无需人工重启。用户已授权本轮提交推送origin/main，最终以远端记录为准；原试用/构建及其他文档改动保持本地，未部署或操作生产存储。

## 2026-11-21 指定码失败账号重新尝试（授权Git交付，未部署）

- 管理员兑换码列表逐行新增“清理失败”，只作用选中码/渠道当天明确失败的账号；弹窗显示码、渠道及范围。已成功或已奖励的码仍可有其他失败账号，不禁用整行入口。用户脚本保持运行，后端清理后原30秒检查读取变化。
- 一次POST /api/admin/redeem-codes/:id/retry-failed，只提交requestId；防连点，503或畸形响应沿用原编号核对，零结果正常展示。页面说明成功、未知、其他码和SQL保持，原失败审计由后续实际结果更新；不发送奖励请求。
- 正式构建51.05秒通过，合成API页面回归覆盖指定行目标、取消无请求、重复点击、503/畸形结果同编号重试、零清理、已奖励码仍可清其他失败、320宽弹窗和单/批量发奖原流程。外网和真实发奖0；后端16组专项、27组审计及鉴权通过，脚本同实例30秒重新尝试验证通过。
- 用户已授权本轮提交推送origin/main，最终以远端记录为准；未部署或清理线上记录。需要配套后端接口，脚本生产代码无需修改/重启。原试用/构建配置等未提交修改保留，不纳入本轮提交。

## 2026-11-21 兑换码大小写一致（授权Git交付，未部署）

- 用户已授权提交推送本轮大小写去重相关界面与说明至origin/main，最终以远端记录为准；保留原试用、构建及其他业务文档改动，未部署。

- 上传弹窗与管理列表说明同渠道英文大小写不区分，重复不扣次数，旧重复由后端合并并归最早收录者；SQL奖励详情新增实际受奖userid，保留历史实际收款人，避免把合并归属误当已支付对象。尝试记录key增加原文code区分旧别名。
- 正式构建46.29秒通过；该dist的上传/管理员两套合成API界面回归通过，覆盖新增大小写说明、历史SQL实际受奖人、单条/批量、异常重试及桌面/390/320宽度；详情与320上传截图已目视，页面异常/外网/真实发奖0。后端25组上传、27组审计及495次HTTP/223次模块鉴权断言通过；SQL为隔离替身，非生产实库验证。
- 配套后端通过规范化协调与SQL码锁处理并发/重复，不能由页面去重或禁用按钮代替。原30秒脚本检查、单次批量API保持，未部署或发奖，保留工作区原试用及构建配置修改。

## 2026-11-21 兑换码批量发奖（授权Git交付，未部署）

- 管理页新增“批量发放奖励”，统一每码点数/原因；弹窗明确全部渠道/分页、不受查询限制、同用户多个码按码累计。仅发一次POST /api/admin/redeem-codes/batch-reward，不循环调用单码接口；允许当前查询无结果时处理后台全部可奖码。
- 批量结果展示确认新增/点数、已发跳过、不符合、失败待核对和镜像待同步；可展开失败明细。防连点、取消不发请求、503及畸形回包保留输入；部分失败可重新批量处理，后端SQL防重。原单码发奖、SQL记录抽屉保持。
- 正式构建48.43秒通过；显式应用类型检查仍52项既有错误，兑换码模块0项。实际dist合成API验证单条回归、单次批量调用、空查询跨页、输入校验、取消/连点、503/畸形响应重试、部分失败/零新增/镜像状态及1280/390/320宽度通过；外网和真实发奖0。后端21组审计与495次鉴权HTTP/223次模块断言通过。
- 需配套发布前后端；用户已授权提交推送origin/main，最终以Git远端记录为准；未部署或操作真实配额。脚本和更新器无改动，无数据库迁移。原构建、试用资格、其他页面及历史文档改动保留。

## 2026-11-21 兑换码贡献奖励管理（授权Git交付，未部署）

- Git交付前从实际暂存内容导出独立快照（排除其他试用/构建修改）：正式构建46.31秒通过，该dist的上传与管理员奖励合成API交互及桌面/390/320布局检查通过，外网和真实发奖0；逐文件哈希确认测试源码与暂存一致。
- 用户于2026-11-21授权将本轮兑换码上传、审计及手动奖励功能提交推送origin/main，最终以Git远端记录为准；此前“未推送”仅描述开发验证时状态。保留工作区其他未提交改动，未部署或操作线上兑换/发奖。
- 管理面板新增“兑换码奖励”（redeem_codes权限），展示网站上传userid/管理员来源、码、渠道、是否成功、游戏奖励明细、SQL奖励状态。详情显示兑换周期/结果及管理员、发放点数、SQL流水编号、原因和时间；符合条件才可手动奖励。
- 已接列表/查码/分页/详情/发奖API。奖励弹窗要求正整数点数和原因，防连点，503保留输入同码核对。页面不传接收者或管理员身份；多管理员/重试幂等由后端SQL保证。
- 生产构建通过（low混淆和移除Console沿用工作区配置）。显式vue-tsc -p tsconfig.app.json仍52项旧错误，新模块无错误。正式dist合成API的来源/成功门禁、双击、503恢复、SQL流水和1280/390/320页面截图通过，详情与桌面/手机截图已目视，外网及真实发奖0。复现tools/check-redeem-admin-ui.py。
- 未部署；需配套后端SQL初始化和脚本实际结果上报，详见Web后端docs/REDEEM_AUDIT.md。原试用资格、构建配置与其他未提交内容保留。

## 2026-11-21 兑换码上传：微信抖音合并、支付宝独立（本地完成）

- 账号首页悬浮菜单新增“上传兑换码”，两个渠道微信／抖音、支付宝；一个输入框，每次一条限时码。每用户30分钟可新增一个、两渠道共用，重复不占次数；后端兼容旧official/douyin双写，支付宝独立。
- 复用统一axios身份/HMAC和页面单次错误提示；冷却显示剩余时间但允许重复码提交，重新打开读取服务器状态，未确认提交可填回原码重试。按钮防重复点击，成功/重复/429/503/未知回包分开处理，不在浏览器自行扣次数或写Redis。
- 正式npm run build通过（Vite45.04秒，原low混淆/移除Console）；显式应用类型检查仍52项既有错误，新模块无错误。tools/check-redeem-upload-ui.py在实际dist完整首页验证两个渠道、新增/重复、跨渠道限额、断线重试、待确认恢复、畸形回包、关闭重开及1100/390/320宽度，页面异常/外网请求0；桌面与320截图已目视。
- 后端21组Redis协议/Lua专项、16组分享、鉴权安全回归和构建通过。配置比较确认网站与参考上传器使用同一Cluster节点；未连接业务Redis。需发布前后端后生效，脚本及参考工具无需修改。
- 本次未提交推送、部署或实际上传兑换码。保留原有构建配置、试用资格、GameConfigPage及历史文档修改；本轮ScriptConfig仅增加弹窗、入口和状态。

## 2026-11-20 御前献珍勾玉刷新品质多选（授权Git交付，未部署）

- 开启勾玉刷新后显示绿、蓝、紫、金、红复选框；只选红就只刷新红色，选金红就只刷新两者，空选不消耗勾玉。默认全选兼容旧配置，免费广告继续只用于红色，关闭开关保留选择。
- jadeRefreshQualities完整接入类型、默认、严格归一化、保存/账号复制与生成分享schema。显式null/非数组在默认合并前归空，旧分享缺字段保持接收方选择；Web API通用存储无需更改，脚本ConfigMgr与ActImperialTributeMgr已同步。
- scripts/test-imperial-tribute.mjs共67组及17组通用分享通过；正式npm run build通过（原low混淆/移除Console，仅既有大包提示）。显式vue-tsc -p tsconfig.app.json --noEmit前后同为52项既有错误，去掉行号后逐项一致，无新增。脚本44组品质检查及原92组回归通过，真实游戏网络0。
- tools/check-imperial-tribute-ui.py已改为自建本地静态服务测试正式dist，合成API覆盖勾玉确认/取消、只红/金红/空选、关闭隐藏/禁用保值、保存重载及1100/390/320布局；页面异常/外网请求0。artifacts/imperial-tribute-1100.png与320.png已目视，选项完整可见；最终Vite构建44.27秒。
- 保留原有工作区修改，用户于2026-11-21授权提交推送本次功能至两仓库origin/main，最终以Git远端记录为准；未部署。需同时发布前端与脚本，再停止账号→勾选品质→保存→启动；只更新前端不能限制旧脚本的勾玉消费。
- 2026-11-21提交前仅导出实际暂存内容，使用独立依赖副本完成67组专项、17组分享、schema检查及正式构建（46.40秒）；该dist的只红/金红/空选、保存重载与1100/390/320页面检查通过，外网请求0。确认不依赖本地未提交的构建、试用资格或开材料提示改动。

## 2026-11-20 勾玉礼包与扦插育果（授权Git交付，未部署）

- 用户最新要求仅保留购买开关，已回退礼包多选、奖励列表、刷新入口和目录读取请求；开启后逐档领免费档并购买勾玉档，售罄或余额不足停止。扦插育果保留，页面专项增加无刷新按钮/无礼包复选框断言。
- 活动 → 卡册活动新增“自动购买勾玉礼包”和“自动扦插育果”，字段为activity.actCardCollect.enabledJadeGift/enabledCuttingFruit。默认关闭、严格布尔，保存/分享支持所有true/false组合，旧分享码不覆盖当前新字段；与既有卡册领奖、开包独立。后端沿用通用存储，无新增API。
- 按用户选择实现勾选后全部购买：开启时弹窗说明领取免费档并依次购买全部可买勾玉档，直至售罄或余额不足，取消不启用。扦插育果说明领取普通浇水任务培养液（最多20份）、浇活动地、补领进度及已解锁豪华奖励，不额外买水/豪华特权。
- 新 `node scripts/test-card-album-extras.mjs` 覆盖默认值、畸形输入及四个卡册开关16种组合的保存重载/分享，原分享17组也通过。正式npm run build通过（Vite44.48秒，沿用low混淆/移除Console，仅既有大包提示）。`python tools/check-card-album-extras-ui.py` 对实际dist和合成API验证默认关闭、消费弹窗取消/确认、独立开关、开启/关闭保存重载及1100/390/320宽度；页面异常/外网请求0，桌面和320截图已目视。
- 显式应用类型检查 `node node_modules/vue-tsc/bin/vue-tsc.js -p tsconfig.app.json --noEmit` 未通过；与恢复本轮修改前文件的隔离副本比较，均为相同52项已有错误，无新增。原根tsconfig只有空files和项目引用，构建中的普通vue-tsc调用不能证明应用类型通过。本轮不扩大修改这些既有类型问题。
- 配套脚本新增55组协议/流程专项通过，具体HD33/HD39路由与回包确认见其QHGY_WELFARE_LOGIC_HANDOFF。只读核对当前客户端方法，未取得当前角色Info状态，未操作真实账号购买/领奖。证据在artifacts/card-album-extras及对应build/typecheck日志。
- 用户已授权将本轮两个开关、配置/分享契约、专项测试和对应说明提交推送origin/main，最终以Git远端记录为准；原有构建、ScriptConfig、GameConfigPage既有提示、试用资格及文档历史修改保留。未部署，需发布前端并更新/重启配套脚本，再按需开启。

## 2026-11-20 卡册自动开启卡包（授权Git交付，未部署）

- 活动 → 卡册活动新增“自动开启卡包”，字段activity.actCardCollect.enabledOpenCardPack，默认false；独立于“领取卡册任务奖励”。提示说明只开已有1～5星普通卡包，保留自选卡、不购买。类型、默认值、严格布尔归一化和生成分享schema同步，后端沿用通用配置存储，无新增API。
- test-config-share新增默认关闭、畸形输入、与领奖四种组合、保存重载/分享导入和旧码保留用例，17组全部通过。正式npm run build通过（vue-tsc、low混淆/移除Console，Vite46.91秒，仅既有大包提示）。真实生产dist以合成API验证旧账号默认关闭、领奖关闭时独立开启、开启/关闭保存重载、1100/390/320宽度，无页面异常与外网请求；桌面/320截图目视通过。
- 配套脚本WelfareMgr的27组开包专项及原福利回归通过，实际协议规则和无实包限制见脚本QHGY_WELFARE_LOGIC_HANDOFF同日节。UI证据在脚本sourcecode/runtime-2026-11-20-card/ui。用户随后授权提交推送本轮开包配置、专项测试及对应说明至origin/main，最终以Git远端记录为准；既有构建/页面/试用资格/历史文档本地改动不纳入本轮。未部署或修改真实账号开关，发布配套前端并重启账号脚本后生效。

## 2026-11-19 双渠道山海·红鲤谣数据与图片（授权Git交付，未部署）

- 同源读取脚本独立微信1.0.56与支付宝0.0.91导出，分别生成水果/花瓶/配方三份选项：新增海星贝壳51110、橘音泡泡53075、山海·红鲤谣54029，红鲤听澜花瓶5428及配方542801。两渠道均311水果/53花瓶/779果艺，96完整果灵/48有效组合及title/真实ID保持；210304副果与既有渠道译名差异不变。
- 新增三张官方原生PNG；两渠道对应图片SHA256完全相同，共享微信来源文件。旧308张内容/来源记录保留，全311张路径、大小、尺寸及SHA256通过，新图已目视；52102/52103/52104仍沿用原缺图占位。没有业务配置字段、API、组件或分享协议改动。
- 修改前pull --ff-only确认已最新，保留原有构建、页面、试用资格与文档修改。渠道13组、果灵19组、分享16组通过；正式npm run build通过（vue-tsc/Vite51.53秒，low混淆/移除Console，仅既有大包提示）。实际dist与合成API验证两渠道新果/配方/花瓶的选择、原ID保存重载、果灵身份与渠道隔离、新图访问及1100/390/320布局；页面异常/外网请求0，桌面与320截图已目视。
- 推送前从实际暂存树导出独立目录，构建配置及业务页面均取已提交基线；正式生产构建52.73秒通过，独立dist再次通过上述双渠道选择/保存重载、图片及三种宽度页面检查，异常和外网请求0，不依赖工作区原有未提交修改。既有文件及文档历史段落哈希保持一致。
- 来源/哈希/原始分片验证见脚本docs/QHGY_DATABASE_DUMP的同日节；本机证据在qhgy-assistant-master/sourcecode/runtime-2026-11-19-db。用户随后授权将本轮六份选项、三张图片及清单、对应文档说明提交推送origin/main；原有构建、页面、试用资格和历史文档修改不纳入本次提交。最终交付以Git远端记录为准，未部署，需发布前端构建并更新/重启配套脚本后线上生效。

## 2026-11-17 微信1.0.55水果与星棱观曜果灵（授权Git交付，未部署）

- 由脚本当前微信1.0.55独立导出生成水果、花瓶、果艺、完整果灵和种植组合五份目录。新增星海寄愿52119、杨桃星灯52120、星棱观曜54015，天仪观星花瓶5416/配方541601；现308水果/52花瓶/778配方、96完整果灵/48有效组合。星棱观曜新增12组当前图鉴，210411/210412同步山竹小屋果灵/杨桃飞机果灵，保留title、真实ID及旧选择。
- 修改前pull --ff-only确认已最新，保留已有构建、页面、试用资格及文档改动。支付宝zfb目录与原字节一致，210304等渠道差异保持；三张新果微信官方PNG与已有共享文件哈希一致，直接复用并保留原来源记录。全部308图文件、大小、尺寸和哈希通过，既有缺图占位不变。
- 渠道13组、果灵选择19组、分享16组回归通过；既有果灵专项的36组静态断言更新为48组，并按同源数量验证组件候选及无效旧项追加。工作区正式npm run build通过（vue-tsc/Vite55.92秒，low混淆/移除Console，仅既有大包提示）。
- 实际dist与合成API验证三种新果、天仪观星配方/花瓶及210401/210411/210412选择、原ID保存重载、两渠道210304名称隔离和1100/390/320布局；页面异常和外网请求0，桌面与320截图已目视。
- 从实际暂存树导出独立目录，业务组件和构建配置取已提交版本；完整生产构建54.41秒通过，独立dist重复上述页面验证通过，不依赖其他本地改动。保留正常low混淆和移除Console。
- 用户已授权本轮更新推送origin/main，只纳入五份目录、果灵专项对应断言和本节/AI_CONTEXT说明；未改配置字段、API、业务组件或分享协议。静态来源与引用校验见脚本QHGY_DATABASE_DUMP同日节，本机证据在脚本sourcecode/runtime-2026-11-17-wx-db。未部署，需发布配套前端并更新/重启脚本生效。

## 2026-11-16 支付宝0.0.88两只果灵更新（授权Git交付，未部署）

- 脚本从当前wanyiwan支付宝0.0.88客户端独立导出，只有item六行与图鉴两行变化。同源生成zfb/elfOptions.ts与elfPlantOptions.ts：210411显示【星棱观曜】山竹小屋果灵，副果53011；210412显示【星棱观曜】杨桃飞机果灵，副果53032。主果均54015，ID和用户选择保留，仍96完整果灵/48有效组合；微信选项、图片及其余目录不变。
- 修改前按约定pull --ff-only至bb1afc8，保留原有构建、试用资格、页面和文档本地修改；本次没有改动业务组件、配置字段、接口或分享协议。下方0.0.87同ID的旧名称为历史快照，当前以本节及脚本QHGY_DATABASE_DUMP同日节为准。
- 渠道13组、果灵选择19组、分享16组回归通过，正式npm run build包含vue-tsc/low混淆/移除Console，Vite49.24秒完成。实际dist配合合成API验证两项新标签选择、原ID保存重载、微信不可种隔离和1100/390/320布局，无页面异常或外网请求；桌面及320宽度截图已目视。沿用既有页面专项同时复核前期水果、果艺、花瓶和图片。
- 本地证据在qhgy-assistant-master/sourcecode/runtime-2026-11-16-zfb-db。用户随后授权将本轮两份支付宝果灵目录及对应说明提交推送至origin/main，最终结果以远端Git记录为准；其他构建、业务和历史文档修改保留本地，不纳入提交。未部署、写长期记忆或操作真实游戏业务；需发布前端dist并更新/重启配套脚本后生效。

## 2026-11-14 支付宝0.0.87数据库与三张新图片（授权Git交付，未部署）

- 配套脚本从wanyiwan当前支付宝TableMgr独立导出132表、2931物品，前端只生成zfb目录308水果/52花瓶/778配方、96果灵/48可种组合、69兑换/13竞赛类型。新增8水果、4配方、2花瓶，星棱观曜12组以新图鉴为准；210411显示【星棱观曜】蜜了个猴果灵（ID：210411）。微信目录及支付宝特有名称、210304副果51017保持。
- Playwright按用户要求重新打开，脚本侧确认支付宝0.0.87开始游戏页，并读取subAsync索引；新增52119星海寄愿、52120杨桃星灯、54015星棱观曜三张官方支付宝PNG，总308图。全部大小/尺寸/哈希通过，旧305图内容和来源完全不变，新图目视通过；52102/52103/52104仍为上游缺图占位。
- scripts/test-channel-database.mjs的13组、test-elf-plant-selection.mjs的19组、test-config-share.mjs的16组通过。正式npm run build包含vue-tsc、low混淆/移除Console，最终Vite48.06秒完成，仅既有大包提示。实际dist配合合成API验证支付宝8水果/新果艺/新花瓶/新果灵选择、保存重载、微信渠道名称与图鉴隔离、三张图片访问及1100/390/320布局；页面异常与外网请求0。
- 本机验证及截图在qhgy-assistant-master/sourcecode/runtime-2026-11-14-zfb-db，静态库来源/引用校验详见其docs/QHGY_DATABASE_DUMP。无新增配置字段或接口；wanyiwan跨域处理仅作用于当前调试浏览器，未修改网站服务器。未操作真实游戏业务。
- 用户随后授权将本轮支付宝目录、三张图片/清单和对应说明提交推送至origin/main，最终结果以远端Git记录为准。保留现有试用资格、构建和其他业务/文档改动，未部署或写长期记忆；生效需发布配套前端dist并更新/重启脚本。本节更新下方历史记录中支付宝300/50/774、36组合的状态。

## 2026-11-14 种植设置自动买水（授权Git交付，未部署）

- 参考花园，在种植设置新增自动买水、优先百果券、使用勾玉、勾玉保留量、水滴购买门槛。默认买水/勾玉关闭，保留500勾玉、水量0不限；关闭自动种植停止买水，关闭开关保留子项。仅有效VIP常规水滴，暂不含每日特惠。类型/默认/归一化和自动生成分享schema已同步，无Web API变化。
- 修改前按项目要求pull --ff-only，远端已最新；保留既有GameConfigPage、ScriptConfig、构建配置及文档改动。scripts/test-buy-water.mjs通过16种开关保存/分享组合、布尔/数值边界及旧码保值，原16组分享回归通过；npm run build通过（42.88秒，既有low混淆与大包提示）。提交前从实际暂存树导出独立目录并复制依赖，买水/分享/schema与完整构建再次通过（43.54秒），不依赖其他本地改动。
- 正式dist配合合成API验证默认关闭、独立开关、保存重载、关闭及隐藏保值、1100/390/320布局；桌面和320截图已目视检查，页面异常/外网请求0。脚本31组买水专项及原商店/百果园回归通过。页面验证与截图位于qhgy-assistant-master/test/buy-water，未访问真实账号或消费。用户随后授权将本次功能提交推送至origin/main；仅纳入买水相关变更，其他未提交内容保留本地，最终结果以Git记录为准，未部署。上线需要发布前端dist、更新并重启脚本，用户再按需开启。

## 2026-11-14 梦入仙洲三个领奖开关（授权Git交付，未部署）

- 已按项目规则pull --ff-only核对origin/main（已最新），保留既有工作区改动。在活动页新增梦入仙洲：活动任务领奖、登录福利、仙洲基金领奖，均默认关闭且独立；基金只领取免费或已购买档位，不提供购买解锁行为。配套类型/默认/归一化与自动生成分享schema已更新，后端通用配置无需改动。
- scripts/test-xianzhou-activities.mjs验证16种设置保存/分享组合、严格布尔及旧码保值；原万圣和16组通用分享回归通过。正式npm run build通过（vue-tsc/Vite52.51秒，沿用low混淆/移除Console，仅既有大包提示）。实际dist和合成API验证默认关闭、独立开启、保存重载及关闭、1100/390/320布局，页面异常/外网请求0；手机和桌面截图已目视核查。
- 脚本通过当前MiniApp MCP只读核对HD104分档任务、HD100签到、HD96基金及HD99积分，17组新活动与五类旧活动回归通过。全库重新导出与正式微信库逐字节一致（132表/305水果/777果艺/51花瓶），支付宝库未覆盖，因此本前端水果/果灵选项和图片保持。来源及协议见脚本项目docs/QHGY_XIANZHOU_HANDOFF.md、QHGY_DATABASE_DUMP.md；本机验证/截图在脚本sourcecode/runtime-2026-11-14-db。
- 用户随后授权仅将本次功能和说明提交推送至两仓库origin/main，最终结果以Git记录为准；提交前按暂存区生成独立快照，16种活动开关组合、schema检查及完整生产构建再次通过（沿用low混淆/移除Console），不依赖其他本地修改；未操作真实账号领奖或消费、未部署。发布前端dist并更新/重启脚本，再按需开启三个开关。现有构建配置、ScriptConfig、GameConfigPage其他修改及历史文档完整保留。

## 2026-11-12 账号密码登录展示具体错误且只弹一次（授权Git交付，未部署）

- 根据用户截图，账密login未设置handleErrorLocally，HTTP错误同时由全局拦截器和页面提示；现登录也使用本地处理，精确login/bind路径的ACCOUNT_PASSWORD_游戏401交给页面。网站认证过期仍全局处理，页面不重复提示网站401；失败保留登录表单、清密码和票据、关闭/换轮后的旧响应仍忽略。
- getSafeAccountPasswordError上限由200改为400字符，匹配Web诊断长度，过滤URL/凭据/JSON/HTML/堆栈等敏感文本。具体auth消息保留8秒供阅读；浏览器网络断开/超时有明确提示。配套Web按实际阶段保留SDK/CDN/取服/代理最后原因及网站存储/连接故障；不从前端假造截图中的真实原因。
- 密码专项增加实际拦截器的400/401/403/429/502/503单次提示、超时/断网和长诊断/敏感过滤；原成功、票据绑定、密码清理、取消/并发隔离与网站令牌失效回归通过，四渠道专项通过。完整生产构建通过（46.42秒，既有low混淆/移除Console，仅大包提示）。新增scripts/test-account-password-errors-browser.py使用实际dist、Edge与合成API，6场景验证502长诊断、游戏401、200业务失败、敏感过滤、单次提示、密码清理及1100/390/320布局；无页面异常或外网请求，截图存artifacts/password-login-errors，320宽度已目视检查。
- 用户随后授权提交推送本次修复、专项与说明至origin/main；先快进合入远端b0130f2的配置分页分享更新，再验证本次账密专项与构建。已有试用资格、开材料说明、固定构建种子和历史文档修改保留，不纳入提交，结果以Git记录为准。未部署或访问真实账号/认证服务；上线需重启配套Web API、发布前端，脚本auth_server同步更新可获得更细的SDK网络类型诊断。

## 2026-11-11 MCP同步微信1.0.53新水果（授权Git交付，未部署）

- 由脚本项目本期MCP静态库同源导出重新生成微信选项，新增51097丹木果、52144风狸杖果、52145玉兔琼实、52996黄金榴莲、53074凤引扶桑；现305水果、51花瓶、777果艺。新增5317灵境朝辉及505102/531701/531702三配方，完整材料名与真实ID保留。96果灵、36有效组合保持，210401～210412的官方系列说明更新为星棱观曜，生成身份同步；不补造旧组合。
- 从MCP的subAsync资源索引同步5张官方PNG，现305张；旧300张的内容、路径及来源完全相同。全部图片尺寸/大小/SHA256验证通过，新增图目视通过；52102/52103/52104仍为既有上游缺资源。支付宝本期没有独立新来源，zfb目录与更新前逐字节一致，保留300水果/774配方/50花瓶及独立名称、果灵组合。
- 渠道13组、果灵19组、分享16组、库存/避让54组通过。完整npm run build（prebuild、vue-tsc、low混淆/移除Console）通过，Vite47.57秒，仅既有大包提示。实际dist配合合成API验证5水果/3配方/1花瓶选择、保存重载、渠道隔离、5图标和1100/390/320布局；无页面异常或外网请求。
- 备份/图片/生产验证位于node_modules/.cache/qhgy-db-20261111；脚本取证详见其QHGY_DATABASE_DUMP同日节。生产构建基于当前工作区；用户随后授权提交并推送本轮生成选项、图标及说明至origin/main，已有构建、业务与历史文档修改完整保留且不纳入提交，最终结果以Git记录为准。未部署；上线需发布前端并更新、重启配套脚本以加载新库。

## 2026-11-11 普通补库存避开果灵图鉴（授权Git交付，未部署）

- 个人土地“种植→库存模式”新增“避开果灵图鉴”，`plant.flower.lowStockAvoidElves` 默认false、仅true开启，其他模式隐藏保值。提示覆盖已种主果/副果双向避让、同轮候选互斥、继续后续优先级水果及无安全候选留空；移动端标签沿用整行布局。脚本按账号渠道当前图鉴执行，只影响普通补库存。
- 类型、默认、归一化及生成分享schema同步；保存、复制、分享沿原路径，旧分享缺字段保留接收方当前开关，不添加公会土地字段。后端通用配置存储无需改动。配套脚本与13组避让测试记录见qhgy-assistant-master的HANDOFF和土地专项。
- 扩展 `scripts/test-low-stock-priority.mjs` 为54组（含严格布尔、开关真假保存/分享、旧码保值、跨渠道复制），原分享16组和渠道13组通过。正式 `npm run build`（prebuild/schema、vue-tsc、生产low混淆及移除Console）通过，仅既有大包提示。提交前另从实际暂存树导出独立目录、使用独立依赖副本，54组专项及完整生产构建再次通过（Vite45.79秒），确认不依赖本地其他未提交改动。
- 扩展 `tools/check-low-stock-priority-ui.py`，在正式dist和合成API验证默认关闭、开关真假保存、重载、切换模式保值、实际跨渠道导入及1100/390/320布局；无页面异常和外网请求，不操作真实账号。初次构建基于现有工作区；用户随后授权提交推送本次功能至origin/main，原有开材料说明、试用资格、固定混淆种子、构建及历史文档修改保留本地，不纳入本轮提交。最终结果以Git记录为准，未部署；需配套发布前端、更新并重启脚本，再由用户开启。

## 2026-11-07 水果库存品质筛选和数量排序（Git 交付，未部署）

- 用户要求果园同步花园的库存交互。水果库存保留六分类，“按品质”增加全部/红/金/紫/蓝/绿单选及从少到多/从多到少排序，默认全部、从多到少；全部固定红→金→紫→蓝→绿分组，各组按库存排序，同库存按ID/名字稳定，零库存保留、未知品质末组。原生图片与完整复制保持。
- 搜索与品质取交集、匹配数分母为当前品质；空结果可直接切回。搜索/清空/刷新/切页保留选择，换账号随原组件key重置。页签和独立折叠模式共用FruitInventoryGrid，映射/选项静态提取fruitInventoryQuality；原500库存↓培育交集、其他分类和兼容花卉模块保持，无后端或脚本改动。
- test-fruit-inventory-evt与test-evt-browser通过，覆盖五品质、数值字符串/同数/零库存、未知末组、双排序、搜索、空结果、完整复制、刷新/切页、旧模块隔离、独立折叠及原万条历史虚拟列表。vue-tsc及正式low混淆/REMOVE_CONSOLE构建通过（Vite50.99秒，仅既有大包提示）。
- 正式构建在只含HEAD+本次代码的独立快照执行，排除原工作区试用资格等改动；验证目录为J:/CodeBuddy/.codex-work/qhgy-inventory-quality-20261107。tools/check-inventory-quality-ui.py使用合成API检查真实dist，桌面/390/320布局、全部/红品质、排序、搜索、刷新、角色切换重置和空品质恢复通过，截图已目视。无页面异常、外域请求或业务写入，既有/vite.svg图标404单独记录，库存资源正常。
- 沿本功能Git交付要求提交推送果园前端origin/main；发布新的完整前端dist后生效，未部署或写Vault。原试用资格、开材料说明、历史文档、artifacts和test-trial-eligibility保留，不纳入本次提交。

## 2026-11-07 仲夏夜之梦七日签到与520停购礼包（Git交付，未部署）

- 用户明确要求脚本和前端都增加功能，MCP用于核对游戏接口。活动页“仲夏夜之梦 · 萤夜蝶舞”新增七日福利签到、自动购买勾玉礼包；activity.hdReward.hd3013SignEnabled/hd3013GiftEnabled均默认false、严格布尔。签到独立可开，购买需原任务领奖和活动抽奖同时开启，复用既有勾玉消耗确认弹窗；取消不勾选。关闭依赖时保留选值但禁用，脚本同时复核。
- 提示说明先用已有蝶舞瓶，再逐包买礼包，放飞进度到520停止购买，余道具仍会放飞；实际价格/限购来自游戏。类型、默认值、归一化、自动生成分享schema均同步；通用setting API无需新路由。
- 新增scripts/test-midsummer-activities.mjs验证16种开关保存/分享往返、旧码缺字段保留及严格布尔；原万圣32组合和分享16组通过。npm run build启用生产混淆成功，只有现有大包提示。tools/check-midsummer-ui.py使用真实dist、合成账号/API验证默认、签到独立、购买依赖、确认/取消、保存重载以及1100/390/320布局，零页面错误和外网请求。
- 脚本侧75组新回归及261组原活动回归通过。本地客户端已核实接口；MCP当前会话没有可读游戏上下文，已请求用户重连，实时活动配置尚待核对。未操作实号、购买或签到，未部署；详细协议与限制见脚本仓库docs/QHGY_HD_REWARD_HANDOFF.md。
- 用户随后明确要求Git推送，本次只提交仲夏夜表单、类型/默认/归一化、分享schema、专项测试及对应说明到origin/main；原试用资格、随机能量瓶说明和其他历史改动保留本地。提交前核对远端与实际暂存版本，最终提交/推送结果以远端Git为准，不部署或改动真实账号配置。

## 2026-11-06 双渠道新花花艺与图标 Git 交付（未部署）

- 用户明确要求本轮全部推送，纳入微信1.0.51与支付宝0.0.80独立目录选项、12张新增水果图标、图片清单及相关说明，配套脚本仓库的新数据库与网页兼容工具。下方“未推送”是本轮各阶段记录，本节覆盖其交付状态，最终提交与推送结果以远端Git记录为准。
- 提交前fetch确认与origin/main一致，沿用下方已通过的双渠道专项、生产混淆构建及实际dist页面验证。原试用资格、随机能量瓶说明和其他历史改动保留本地；没有部署或操作真实账号，生效需发布前端构建并配套更新脚本、重启账号。

## 2026-11-06 支付宝0.0.80新花与花艺同步（未推送）

- 用户继续要求打开wanyiwan处理加载问题；脚本侧已修复本次浏览器静态CORS/文本响应兼容，并从支付宝0.0.80独立TableMgr导出新库。前端zfb目录由其可读导出生成300水果、50花瓶、774配方、96果灵、36组合、69兑换商品及13竞赛类型，新增12水果/59配方/3花瓶/2商品和210707官方新名。
- 支付宝蛋白石莓、南果梨等67项渠道名称差异保留，210304仍为【甜苹华舞】暖橙小菊果灵及副果51017；其他服仍为此前微信库，不合并来源。新增物品图标沿用本日已验证的共同ID图片，本次不改共享图标。没有新增配置或接口。
- 双库13组、果灵19组、分享16组通过；正常生产混淆/移除Console构建51秒完成，仅既有大包提示。check-production-zfb.py使用实际dist与合成API，验证两渠道新水果/新配方/三花瓶选择、保存重载、原渠道名称/果灵身份、12图片及1100/390/320布局，页面异常与外网访问0；记录在node_modules/.cache/qhgy-db-20261106/production-zfb-validation.json。
- 本节补齐下方同日“支付宝保持旧库”的后续工作；未推送或部署，保留原无关改动。浏览器加载工具与长期记忆位于脚本仓库/Vault，未将调试兼容代码放入本前端生产页面。

## 2026-11-06 MCP新花与新花艺数据（本地完成，未推送）

- 使用脚本从当前微信果园1.0.51导出的独立来源，生成300水果、50花瓶、774配方、96果灵、36有效组合、69兑换商品及13竞赛类型。新增12水果、59配方，花瓶为小熊软包/蓝湾吐司/星月环游；椰风漫曲也新增5配方。全部旧ID保留，210707显示官方新名【巨蟹・汐浪星徊】曦光星瓣果果灵（ID：210707），未补造旧系列种植组合。支付宝仍使用原独立快照，其生成目录无差异。
- 当前MCP subAsync索引新增12张PNG，现300张；旧288张内容和来源保持。全部资源路径、尺寸、大小及SHA256验证通过，新图目视核对；52102/52103/52104仍为上游缺图并保留占位。备份与本次检查位于node_modules/.cache/qhgy-db-20261106。
- 双渠道13组（全量目录逐项匹配导出）、果灵19组、分享16组、水果库存专项均通过；vue-tsc/Vite生产构建保持ENABLE_OBFUSCATION=true、low及REMOVE_CONSOLE=true，48秒完成，仅已有大包提示。真实生产dist通过合成API验证新水果/新配方/三花瓶选择、保存重载、官方果灵新名、支付宝独立旧库、12图片加载及1100/390/320布局，页面异常和外网请求均0；桌面/320截图已检查。
- 修改前pull --ff-only确认最新；原试用资格、随机能量瓶说明等工作区改动保留。无新配置字段或Web API变更，未提交、推送、部署或操作真实账号；前端需发布本次构建，脚本需配套更新并重启账号。

## 2026-11-02 VIP3 二级代理界面适配（Git 交付，未部署）

- 配套果园后端 VIP3 继承 VIP2 二级代理能力，新增 `src/utils/agentRoles.ts` 统一 vip1/vip2/vip3 判断。同步代理后台导航/路由守卫、招纳候选保护/标签、业绩二级身份卡，以及管理面板旗下提现/报表按钮、上级选择说明；原页面布局和请求接口保持。
- 管理员模块仍按原服务端有效授权显示，VIP3 身份不会自动打开管理面板；前端缓存不能替代后端实时权限。分成和 40 人上限由后端原规则控制，不修改角色配置或真实账号。
- 新增 `node scripts/test-agent-vip3.mjs` 5 组，执行实际导航/路由/组件声明并编译 5 个相关 SFC，覆盖 VIP3 入口、低权/自定义角色拒绝、损坏缓存、管理员菜单边界、候选保护及旗下操作。原报表专项 12 组、`npm run build` 的 vue-tsc/Vite 均通过，仅既有大包提示；配套后端实际接口、鉴权和构建也通过。测试不访问外部接口，没有操作真实账号。
- 修改前 `git pull --ff-only` 确认最新；用户要求继续后，本轮提交并推送 VIP3 界面修复、专项测试及对应文档，结果以 Git 记录为准。提交前 fetch 确认远端无新增，沿用已通过的验证；原试用资格、随机能量瓶说明、文档及 artifacts 改动保留，不纳入本次提交。未部署或写入 Vault。需先更新并重启果园 API，再发布前端；旧用户缓存刷新或重新登录后查看入口。

## 2026-11-02 土地库存模式补充优先级（未部署）

- 个人土地库存模式在最低库存目标下新增“补库存优先级”：优先补最低库存 / 优先补快满库存。快满指最接近已配置目标且仍不足目标的水果；已达标、排除项跳过。其他种植模式隐藏保值，公会土地不加此设置。
- 配置合同 `plant.flower.lowStockPriority: 'lowest' | 'closest'`，缺失或非法值回退 `lowest`，保持旧账号行为；类型、默认、归一化、选项和生成分享 schema 配套。现有保存、复制到/从其他角色、支付宝/其他服切换和分享共用归一化；旧分享码缺字段保留接收方当前选择。Web API 通用存储无需改动。
- 新增 `scripts/test-low-stock-priority.mjs` 28 组覆盖双渠道、缺失/非法值、保存重载、分享、旧码保值、隐藏保值、跨渠道复制及公会隔离；原分享16组、渠道13组均通过。vue-tsc/Vite生产构建通过（Vite 3分31秒，仅既有大包提示）。
- `tools/check-low-stock-priority-ui.py` 在生产dist和合成API上通过默认值、两种选择、保存重载、隐藏保值、支付宝来源复制到微信角色及1100/390/320布局；没有浏览器异常或外网/真实账号访问。新控件标签和已选值无截断、页面无横向溢出，桌面和320截图已目视核对，保存在 `artifacts/low-stock-priority-*.png`。使用独立18135 preview并设 `QHGY_STOCK_UI_PRODUCTION=1`，可通过 `QHGY_STOCK_UI_BASE` 指定地址；开发态首次转换超时后改用已构建产物验证，测试服务与浏览器已关闭。
- 修改前 pull --ff-only 确认最新，保留原试用资格、随机能量瓶说明、文档和 artifacts 改动。用户已授权本次功能提交并推送，交付结果以 Git 记录为准；未部署或写入 Vault。需要配套发布前端与果园脚本，保存后停止再启动账号生效。

## 2026-11-02 抖音重认证短信错误提示修复（授权 Git 交付，未部署）

- 用户反馈短信提交弹出两条“扫码会话不存在或无权访问”。后端已修复 verify 错查普通扫码会话的问题；本前端同步传当前目标 accountId，并用已有 Axios 局部错误选项避免全局与组件重复提示，保留业务 err/msg 和统一 401 处理。
- 取消后清理 sid/账号，关闭、换码、换号或完成后的旧短信结果不再提示；子弹窗按 sid 重建并拦截重复回车。失败保留验证码输入，成功仅清空原提交值，避免请求期间新输入被清除。
- 新增 `scripts/test-douyin-reauth-sms.mjs`，8 组离线回归通过，执行实际 Vue 处理函数及全局 Axios 拦截器，覆盖单次提示、成功/业务失败/HTTP 失败/网络失败/401、旧响应、取消、重复提交及输入保留。原普通扫码轮询专项、配置分享 16 组及生产构建（vue-tsc/Vite，仅现有大包提示）均通过。全部使用合成数据，未操作真实账号。需先发布配套 qhgy-web 后端，再更新前端并重新获取已失效二维码；用户已授权本次修复提交并推送，未部署，原试用资格等无关改动保留，不纳入提交。

## 2026-11-02 支付宝与其他服静态数据库分离（未部署）

- 根据用户最终口径，只区分支付宝（platform严格数字1/字符串'1'）与其他服（沿用微信）。新 channelCatalog 统一七种选项/身份目录，支付宝独立生成288水果、47花瓶、715配方、96果灵、36有效组合、67兑换商品及13竞赛类型；微信目录原文不变。52046正确显示支付宝“蛋白石莓”、微信“柔粉紫荆花”；200304/210304副果分别51017暖橙小菊与51039绿叶奎尔特夫人。
- GameConfigPage与64地页先确认当前账号渠道再加载/归一化/显示；所有水果选择、好友果灵、果灵种植提示、花瓶/配方、百果园和竞赛使用对应目录。保存/分享/从他号复制使用接收账号渠道，批量复制逐目标归一化。旧果灵原ID与未知选择保留，不按同名迁移；业务配置和分享不增加platform。
- 配套Web API的setting顶层platform来自账号表；旧API缺字段时查/list按ID匹配，列表失败或不存在账号拒绝打开表单。A→B→A及离开页面版本保护阻止旧响应回填；分享弹窗切号卸载并清除旧预览，保存返回也校验版本。公会商店club_shop与其36物品已核对相同，现有活动商店名称无渠道差异，沿用共用目录；原图片资源不在本次数据库变更范围。
- 双库专项13组（全量导出一致、15种渠道输入、组合/身份、64地与旧无效ID、两渠道真实分享适配器、旧API回退、版本守卫及两页真实fetchConfig的晚到setting/list/离开页）、原果灵19组（网络调用0）、配置分享16组通过。最终稳定源码生产构建（vue-tsc/Vite，2分18秒，仅原有大包提示）通过。真实Playwright全mock验证1/3/'1'/2四账号自由种植SPA切换、支付宝210304标签/副果，以及两页延迟支付宝setting、切到其他服后放行旧响应仍保持微信库。全部使用本地静态/合成数据，未操作真实账号或游戏。
- 修改前按规则拉取，因已有开材料说明/HANDOFF未提交改动拦截，局部暂存后快进4458669再无冲突恢复；保留其11-01偷花模式布局及所有原试用资格/开材料/历史文档改动。用户已授权本次渠道改动提交并推送，结果以Git记录为准；未部署或写入Vault；需配套发布脚本、Web API及前端，再重启账号进程。

## 2026-11-01 本轮界面调整提交授权

- 用户明确要求“网页版提交并推送，小程序提交体验版”。本网页仅提交本轮已验收功能、相关回归和说明，原有无关改动保留；不部署。
- 验收与备份：/Users/apple/.openclaw/tmp/multi-update-20261101-130205；提交前再次核对全部文件一致，备份：/Users/apple/.openclaw/tmp/multi-release-20261101-133328。

## 2026-11-01 共享文档界面调整（本地未提交）

- 基线由a96ea49快进至1bc573c（23个提交）。远端既有目录/活动更新属于拉取基线，本轮没有运行数据生成器或另行修改数据目录。
- 共享文档红框的plant.friendSteal.stealMode改为整项横排，手机标签独占一行、四个模式按两列显示，不再把汉字挤成竖排；桌面整项换行。
- 四个原枚举/条件显隐/默认值/保存字段不变。生产构建、分享检查及1280/390/320实际控件选择检查通过，无横向溢出。

本轮按用户要求本地修改，未提交、推送、上传或部署；所有原文件及拉取后的基线已备份于 /Users/apple/.openclaw/tmp/multi-update-20261101-130205。所有页面/扣款/启停测试均为合成数据，未操作真实账号。

## 2026-10-31 结算报表导出修复（未部署）

- 奇幻果园管理面板报表由 URL 携带 Token 的直接链接，改为现有 Axios 携带当前管理员 Bearer 获取 Blob；保留原 HMAC/权限门禁。支持选中批次逐个下载和全部历史，保留 UTF-8 BOM、中文文件名，及时释放临时下载 URL。
- 导出期间防重复点击；关闭弹窗、切换报表目标或用户后停止后续下载。403、网关 HTML、非 CSV 成功响应和网络失败显示明确错误，失败保留弹窗；401 继续执行项目统一退出登录，不绕过会话失效处理。
- 验证：node scripts/test-commission-report.mjs 12组；python scripts/test-commission-report-browser.py 对生产 dist 检查全部/选中真实下载字节与文件名、Bearer且无query token、403/502/非CSV不下载及401退出；桌面/390px手机截图检查通过。配置分享 16 组和 npm run build 通过，仅原有大包提示。全部接口使用本机合成数据并阻断外网。
- 需与对应后端完整批次导出修复一起发布。本次只修报表，未迁移花园平账/提现逻辑，未部署、未修改线上数据；既有其他工作区修改保留。三个项目分别交付自己的前后端仓库。

## 2026-10-31 万圣节水果与果艺数据（未部署）

- 根据脚本当前MCP1.0.50全库导出生成288水果、47花瓶、715果艺配方。新增恶魔之吻、提灯伴游、诡园夜笑、幽夜奇遇，万圣幻夜花瓶及两套配方；西瓜萌主官方新名及九条关联配方标签同步。全部旧选项ID保留，96完整果灵/36有效种植组合继续保留系列title/真实ID，兑换/竞赛目录未改变。
- 从同一实例subAsync资源索引同步4张原生PNG，现288张；旧284张未替换。1050选项逐项匹配可读导出、全部资源路径/尺寸/大小/SHA256验证通过，新图逐张目视检查；52102/52103/52104仍为官方缺图，保留占位。
- 果灵19组、分享16组、水果库存专项和vue-tsc/Vite生产构建通过（仅既有大包提示），无新配置字段或Web API改动。备份与数据校验在node_modules/.cache/qhgy-db-20261031；用户已授权将本次静态数据及配套脚本提交并推送origin/main，结果以远端记录为准。未部署或修改真实账号，前端需发布配套构建，脚本需重启加载数据库；原试用资格、能量瓶说明等无关改动保留。

## 2026-10-31 万圣狂想活动设置（未部署）

- 新增“万圣狂想”配置组：万圣七日福利签到、讨糖闹趣任务领奖、自动捣蛋、自动购买捣蛋礼包，全部默认关闭，独立于筑翼与旧活动。购买复用勾玉确认、依赖捣蛋，关闭捣蛋保留购买值。说明包含68/198/520奖励、50/10/1捣蛋、520停购但继续用已有桶、当前50勾玉10桶及每日10包。
- 配套类型/默认/严格归一化/生成分享schema，旧分享码缺字段保留接收方当前值；Web API通用存储无改动。脚本HD1002路由和直属确认详见脚本QHGY_HD_REWARD_HANDOFF，不使用幽夜奇遇的Draw接口。
- test-halloween-activities.mjs的32种保存/分享组合、原筑翼32种及分享16组通过。vue-tsc/Vite生产构建通过（原有大包提示）；check-halloween-ui.py在真实Edge+合成API下验证默认关闭、购买依赖/确认/取消、保存重载、关闭保值以及1100/390/320布局，无浏览器异常或外网请求，artifacts/halloween-*.png已生成并检查手机截图。
- 用户已授权将本次活动配置及配套脚本提交并推送origin/main，结果以远端记录为准；未部署或修改真实账号。需配套发布脚本与前端，网页开启相应选项并保存后停止再启动账号。原试用资格、仓库材料说明等无关改动保留。

## 2026-10-29 subadmin 全模块授权（未部署）

- 用户要求所有管理员模块都能授权。全部29个管理页签改用服务端有效模块权限；原仅admin可见的服务器、跨服迁移、域名跳转、福利活动、玩家交易配额已接入独立授权。玩家记录、IP封锁和卡密拆出独立键，旧授权兼容由qhgy-web后端统一处理；配额组件不再用username/status硬编码拒绝subadmin。
- 权限加载后自动选择首个允许的页签，避免隐藏默认用户页仍发请求；授权保存后刷新当前权限并切离已撤权页签。充值统计允许统计/充值记录/月报任一模块，自定义角色有admin_panel时显示导航。权限配置显示后端30项目录，subadmin固定公告禁改，admin/user角色禁止配置。
- 后端完整读写/依赖接口授权、实时撤权和未知路由拒绝验证见其HANDOFF；需要同步发布API并重启、发布前端后刷新管理页。用户已授权本轮提交并推送至origin/main，提交前fetch确认远端无新增，沿用已通过验证；未部署或操作真实用户权限、数据库、游戏。原试用资格、开材料说明及微信撤回文档等其它改动不纳入本次提交。
- vue-tsc/Vite生产构建通过（仅既有大包提示）。新增scripts/test-admin-permissions-browser.py在真实Edge加载生产dist，以合成API覆盖玩家操作/交易查询、独立配额授权、配额到活动页跳转、自定义角色导航、全部29页签、30项全选保存重读、全不选保留固定公告；浏览器异常及外部接口请求均为0。截图artifacts/admin-permissions/authorization.png已目视检查。

## 2026-10-29 御前献珍追加金币与特选优先（未部署）

- 新增独立“筹办贡运金币提交”，goldTributeEnabled默认关闭，按服务器档位提交，当前四档合计300万金币，余额不足或全部完成停止。水果进贡说明改为当期特选库存足够时优先、同组最高库存，否则普通最高库存；红色免费广告及勾玉依赖不变。无需后端Web API变化。
- 类型/默认/严格归一化及生成分享schema同步，金币不依赖水果开关，旧分享码缺金币字段保值。26组专项、原分享16组、真实Vue合成接口保存重载及1100/390/320px布局通过，三张截图已目视检查，无浏览器异常或外网请求；vue-tsc/Vite构建通过，仅原大包提示。
- 修改前pull --ff-only确认最新，沿本会话既有授权同步提交推送，结果以远端记录为准。未部署或改真实账号，脚本金币/特选提交仍待实际写回包核验；需配套发布脚本并重启账号，使用金币功能需开启新开关。原试用资格等工作区改动保留。

## 2026-10-29 新水果和果艺数据（未部署）

- 使用脚本最新静态库分类导出全量生成配置选项：284水果、46花瓶、713果艺配方。新增9水果及荔满琼筵/华清醉晚两套果艺；广佛手和关联九配方材料标签同步。全部旧ID保留，果灵96完整项/36有效组合内容不变，继续保留系列title/真实ID及旧指定。
- 当前MCP资源索引同步9张新图，总计284张官方PNG，图片清单/来源文件同步；全部路径/尺寸/大小/SHA256验证通过，新图逐张目视检查。旧275张未替换，52102/52103/52104仍为上游缺图，保留文字占位。
- 1043个选项逐项匹配来源；果灵19组、配置分享16组、水果库存测试及vue-tsc/Vite构建通过，仅既有大包提示。修改前pull --ff-only确认最新；本地备份和数据核验在node_modules/.cache/qhgy-db-20261029。没有改Web API、真实账号或执行游戏写操作。
- 2026-10-29用户授权提交并推送origin/main，结果以远端记录为准；未部署，本地dist已更新；需发布前端构建并配套重启脚本加载新库。原试用资格、御前献珍、缤纷果趣及其他工作区改动均保留。

## 2026-10-29 缤纷果趣及活动商店（未部署）

- 新增合成、任务/进度领奖、自动升倍上限1/5/10/25/100及独立临期清仓设置。执行开关默认false，领奖子项默认true，倍率默认100，商店默认提前5分钟兑换百果券。支持百果券/加速卡/随机培育材料，尾款转百果券，本期不足20币保留。
- 类型、默认、严格归一化、生成分享schema和商品目录同步；旧码缺字段保值，关闭合成不影响商店。通用商店提示由目录决定尾款名称，其他商店仍为金币。脚本配套ActBfgqMgr，Web API使用原通用存储，无新接口。
- scripts/test-bfgq.mjs的136组、分享16组、vue-tsc/Vite构建通过，仅既有大包提示。真实Vue/Ant页面使用合成API验证升倍选择、开关依赖、独立清仓及保存；1100/390/320px活动区域无横向溢出，artifacts/bfgq-*截图已检查，无pageerror。初次浏览器检查受Vite热更新与初始提示弹窗干扰，重新打开隔离页面后完整通过。
- 2026-10-29用户授权将本活动及配套脚本提交推送origin/main，结果以Git远端记录为准。本次提交仅纳入缤纷果趣；御前献珍及新水果/果艺资源由另一独立任务提交，试用资格等其余本地改动保留。未改真实账号、未兑换或部署；活动真实写回包及合成几何模拟效果仍待运行核验，详见脚本docs/QHGY_BFGQ_HANDOFF。配套发布后重启账号子进程生效。

## 2026-10-29 御前献珍设置（未部署）

- 活动页新增宫廷委托领奖、自动进贡珍果和勾玉刷新进贡冷却，三项默认关闭。进贡各品质选择已培育最高库存水果，前三次优先红色并串行广告刷新；勾玉关闭则等待自然冷却（当前6小时）。领奖独立，勾玉需进贡开启并复用确认弹窗，关闭进贡保留其值。
- 类型、默认、严格归一化及生成分享schema同步，旧分享码缺字段保留接收方当前配置；Web API通用存储无需改动。脚本已配套ActImperialTributeMgr，真实写动作仍待运行验收，详见脚本QHGY_IMPERIAL_TRIBUTE_HANDOFF。
- scripts/test-imperial-tribute.mjs的16组专项、原配置分享16组和vue-tsc/Vite构建通过，仅原大包提示。tools/check-imperial-tribute-ui.py使用真实Vue/Ant控件及合成API核对独立领奖、勾玉确认/取消、配置保值与保存重载；1100/390/320px无横向溢出，截图artifacts/imperial-tribute-*已目视检查，无浏览器异常或外网请求。
- 工作区并行编辑触发Vite热更新曾中断两次浏览器验证，已在本次测试Vite配置禁用HMR和文件监听后完整通过，并非业务交互断言失败。前端修改前已pull --ff-only确认最新；原试用资格及其他活动改动保留。2026-10-29用户授权提交并推送origin/main，结果以远端记录为准；未部署，需配套发布前端和脚本并重启使用功能的账号。

## 2026-10-28 悦果序曲及序曲商店（未部署）

- 新活动设置：自动交单和积分领奖、勾玉清订单冷却、停止交单积分、序曲商店独立临期清仓。均沿用actCyclicStory配置，执行开关默认false；商店支持四种奖励物品，动态价格、不足一组转兑金币。勾玉复用确认，关闭总开关保留子项。
- 种植页原隐藏“莳花纪闻”优先级恢复并显示“悦果序曲”，底层旧键/旧值保留，0有效；脚本LandMgr已配套接入。默认、类型、严格归一化和生成分享schema同步，旧码缺新字段保值；Web API通用存储无需改动。
- 专项47组、原配置分享16组、真实Vue/Ant组件合成API检查通过，覆盖单独商店、勾玉确认/取消、保存重载、关闭保值和旧优先级7→0。1100/390/320px无横向溢出；新活动手机标签整行，商品完整显示，已目视检查截图artifacts/cyclic-story-*。生产构建通过，仅既有大包提示；测试未接触真实账号。
- 修改前pull --ff-only确认最新。用户随后授权本次活动提交并推送origin/main，结果以Git远端记录为准；原ScriptConfig试用资格、既有文档及artifacts保留本地，不纳入本次提交。未部署。需配套更新脚本并重启使用活动的账号；实号只验证Info，写响应边界见脚本docs/QHGY_CYCLIC_STORY_HANDOFF.md。

## 2026-10-27 福利活动跨项目迁移（前端，未部署）

- 接入独立 activities 模块：公会集结与分步配额、签到日历、三类可选奖励、管理员活动/背景图、到期软删除、按进行中活动显示选项卡及福利 new。
- 角色表统一 unionId/unionName；初始化先查缺失再建，不改已有定义/数据。补足整套配额才计参与，幂等重试、归属与新鲜度校验保留。
- 详情、接线、验证命令与上线验收边界见 [ACTIVITIES](ACTIVITIES.md)；运行适配状态：QhgyPlayerRecordSyncMgr → record.guild，club.my/club.clubInfo 入站时间。
- 活动专项、配置分享与构建已验证；不等同于生产MySQL/Redis/真实账号联调。无生产部署；原有无关改动保留。

## 2026-10-27 重新开放微信扫码新增账号（未部署）

- 用户要求解除果园前端微信扫码限制。`AddAccountModal` 恢复微信二维码展示及状态提示，转换渠道条件从2/3收窄到仅2，原下一步、登录、二维码和绑定处理器同时放行微信；获取中主按钮显示加载文案。默认仍为账号密码，抖音继续仅提供转换教程。
- 沿用已有服务端短期flow流程、轮询、取消、选服及绑定接口，未改Web API或脚本。浏览器不接收游戏认证凭据，微信绑定只发送flow_id/server_id；旧账号重认证逻辑不变。
- 渠道、账号密码专项及真实Vue/Ant组件浏览器回归通过：微信获取失败重试、等待/已扫码状态、过期重扫、选服绑定、返回取消、重开默认、抖音零请求、支付宝扫码与1280/390/320布局。截图在 `artifacts/wechat-reopen-20261027/`，已目视检查320px扫码页；全部使用合成接口，未进行真实微信扫码。
- 原微信重认证测试夹具遗漏当前账号启动函数的批量互斥、页面生命周期及状态版本依赖，初跑报batchBusy未定义；已补充提取实际状态和已运行判断工具，状态查询替身明确返回成功，原重认证回归全通过，没有改ScriptConfig业务代码。`npm run build`（vue-tsc/Vite）通过，仅已有大包提示。
- 修改前pull --ff-only确认最新；用户随后授权将本次微信扫码恢复、对应回归及文档提交推送origin/main，结果以Git远端记录为准。原ScriptConfig试用资格、相关文档与artifacts改动保留本地，不纳入本次提交。未部署，本地dist已更新，发布前端构建后入口生效。

## 2026-10-27 所有果灵展示补系列title与ID（未部署）

- 用户确认实际选中的是旧210111，要求区分系列，并将“以后database和前端更新都保留title/ID”记为持续规则。现在种植与好友完整96项都按`【系列title】名称（ID）`显示，旧210111为摩羯·汐月星帘，新210311为甜苹华舞；已选tag、下拉、常驻说明和title信息一致。旧项保留其物品说明的主副果并提示当前图鉴未收录，配置ID不自动替换。
- 生成器消费配套脚本title/titleSource/displayName，缺身份字段或图鉴title不匹配即拒绝；新增--only-elves同时更新两份果灵目录，其他选项不写。业务仍为36个有效种植组合和96个可筛选果灵，无效指定不改种周双倍的防护保持。好友长标签在手机可换行显示完整系列和ID。
- 19组专项、16组分享、1100/390/320真实Vue种植/好友标签与保存验证通过，已目视检查截图artifacts/elf-friend-titles-390.png和elf-plant-invalid-390.png；外网访问0，生产构建通过，仅既有大包提示。规则已加AI_CONTEXT及脚本数据库更新文档与授权项目记忆，后续更新必须按同源导出再生成。
- 用户随后授权本次果灵修复及展示改动提交推送origin/main，结果以远端记录为准；既有试用资格、原有文档段落及artifacts内容保留本地。未部署或操作真实账号，需发布前端并更新脚本、重启账号后生效。

## 2026-10-27 指定果灵种植选项修正（未部署）

- 用户反馈指定汀南暖熹果灵却出现其他果灵。本地确认物品210111/210311同名，但当前图鉴只支持210311；原选项从完整物品导出，旧210111仍可选且旧归一化不能区分。截图只有名称无法确定已保存ID，不据此断言现场根因。
- 前端新增elfPlantOptions有效种植目录（36项），由现有生成器读取bookEntries的主副果和隐藏标记生成；完整96项elfOptions保持给好友偷取，其他静态选项不改。标签展示主果、副果和ID，同名不能自动迁移。仅执行--only-elf-plants写新目录。
- 指定为空时常驻说明按本周双倍选择；非空全无效提示暂停果灵种植、恢复原土地策略，不自动改双倍；混合指定标明无效项并使用首个有效项。旧/未知和异常非ID指定保留到加载、保存、复制与分享，无效对象只显示固定占位；旧图鉴行ID仍兼容。控件允许真正清空，不再自动补首项；无效旧标签橙色显示、禁止新选并可逐项主动移除。自动种果灵关闭时隐藏但保值。
- 新专项19组、原分享16组及真实Vue页面通过，包含旧210111保留/重选210311、未知/全非法不滤空、混合顺序、空选保存重载、真实分享往返、CustomSelect和标签移除交互。真实页面使用合成API，验证派遣配置保持、关闭保值及1100/390/320宽度无溢出，浏览器异常与外网访问均0；截图artifacts/elf-plant-invalid-*.png、elf-plant-valid-*.png已目视抽查。vue-tsc/Vite生产构建通过，仅原有大包提示。
- 修改前按文档pull --ff-only确认最新，原ScriptConfig试用资格、既有文档段落、试用专项及artifacts内容保留。未提交、推送、部署或操作真实账号；须配套更新脚本无效指定诊断与停止双倍回退逻辑，再发布前端。原配置字段、Web API与分享schema不变。

## 2026-10-25 绮梦云游新果与果艺同步（未部署）

- 从配套脚本当前MCP完整静态库生成：新增阳光青提51118、莓飞色舞53091、火热鱼艇53092、绮梦星铃53093、在逃公主54037，花瓶云屿仙堡5436及配方543601/543602/543603。水果275、花瓶44、配方711，全部旧ID保留；53014当前名称悠然一夏，引用它的九条配方标签同步。
- 先pull确认最新，用原生成器在node_modules/.cache/qhgy-db-20261025隔离生成与备份，仅写回三类变化文件；果灵、百果园、竞赛选项无差异。复用原图同步器读取当前subAsync资源索引，新增五张并更新悠然一夏图，白名单现275项；原三个缺图水果仍保留文字占位。
- 1030项选项逐项与导出一致，275张PNG来源路径/大小/尺寸/SHA256通过，五张新图和替换图已目视核对。库存专项、16组配置分享回归及vue-tsc/Vite生产构建通过，仅既有大包提示；没有修改页面交互或真实账号配置。
- 延续本次新活动Git交付要求，仅提交新数据/图片及对应文档段落，原ScriptConfig、试用资格专项与文档改动保留。无Web API迁移，未部署；发布前端并更新脚本、重启账号后使用新库。

## 2026-10-25 绮梦云游活动设置（未部署）

- 活动页新增七日福利签到、莓光筑翼每日任务领奖、自动筑翼、自动购买筑翼礼包四开关，默认关闭；任务项包含广告、全部任务奖和68/198/520进度奖。筑翼按已有晶核50/10/1次，满520仍可耗库存；购买需同时开启筑翼，先用库存再按日限逐包买，到520停购。
- 使用现有勾玉确认流程，关闭筑翼时禁用购买但保留其设置；配套类型/默认/归一化及生成分享schema，旧码缺新字段保留当前值。脚本HdRewardMgr接入HD3009/3010，Web API通用存储无需改动。
- 新活动32种开关组合、旧码保留/严格布尔及购买依赖检查通过；王国庆典512组合、月照团圆32组合与配置分享16组通过。修正王国庆典测试的完整对象期待以兼容新增默认字段，原字段断言仍保留。vue-tsc/Vite生产构建通过，只有既有大包提示。
- `tools/check-wing-ui.py`使用真实Vue页面及合成API，验证旧配置默认关闭、购买确认/取消、筑翼开关禁用但保留购买值、保存/重载和再次开启恢复；1100/390/320px无横向溢出，标签可换行，无浏览器异常/外网访问，截图在`artifacts/wing-*.png`。没有连接真实账号。
- 修改前pull确认最新；用户后续明确授权本次前端与配套脚本提交推送到各自origin/main，只提交新活动和相应文档段落。原ScriptConfig、试用资格专项、既有文档与artifacts改动保留。本轮未部署、未改真实账号，需发布前端及配套脚本，保存配置后停止再启动账号生效。

## 2026-10-24 500库存以下切换培育状态（授权Git交付，未部署）

- 用户要求果园同步花园本次库存改动：水果库存“500库存↓”下新增“全部 / 已培育 / 未培育”，默认全部，与少于500库存、名称搜索取交集，保留零库存和数量升序。两种折叠/页签模式共用；原六分类及完整复制保持。
- 沿果园每行 cultivated:boolean 分类，缺字段或部分未知显示待同步，已同步空分类显示无符合条件水果。搜索/清空/刷新/切页保留筛选，缓存包含选择，搜索分母与当前低库存子集一致；兼容旧花卉模块不受影响。复用 FruitInventoryGrid，无新增接口、脚本或API改动。
- 库存专项和真实浏览器验证通过：0/499/500边界、零库存、缓存切换、已培育/未培育交集、搜索/清空/刷新/切页保留、完整复制、旧/部分/空数据、两种布局；1280/390/320px无溢出，原图鉴及万条历史回归通过，浏览器异常0。artifacts/evt-low-stock-cultivation-mobile.png为合成数据手机截图。
- 手机截图已目视检查；vue-tsc/Vite生产构建（52.74秒）及差异检查通过，仅既有大包提示。构建在当前工作区完成，提交时仅纳入本次库存功能、专项及文档段落。
- 用户授权花园和果园两仓本次功能提交推送；原试用资格 ScriptConfig、专项及相关文档改动保留，不纳入本次提交。未部署、未写Vault。

## 2026-10-23 水果库存六分类全部显示图片（未部署）

- 按用户补充要求，按数量、按品质、500库存↑、500库存↓、已培育、未培育全部复用FruitInventoryGrid；页签和独立折叠区都显示原图、名称、品质与库存。图片列表的无障碍名称跟随当前分类，不再固定称为已培育。
- 只替换渲染方式，沿用各分类原排序、500边界、搜索和全量复制；旧快照的原四视图也显示图片，培育状态未知仍提示待同步。复用既有270张资源，不改脚本、数据库或API。
- 库存专项和真实Edge回归通过：六分类图片及原排序/500边界、六个独立折叠区、旧快照、搜索/复制、真实404占位、1280/390/320布局和原10000条历史滚动。已查看390px按数量截图；vue-tsc/Vite生产构建通过。延续本轮Git交付授权，未部署；发布新版前端即可生效，仍需上次配套脚本提供培育字段。

## 2026-10-23 水果库存原生图片图鉴（未部署）

- EventCardView新增“已培育”图片卡片和“未培育”库存分类，名称搜索/清空不切换当前分类；已有四种排序及复制完整库存保留。FruitImage/FruitInventoryGrid显示原图、名称、品质与数量，按红金紫蓝绿及ID稳定排序，已培育零库存保留，未知品质最后；手机390px四列、320px三列。
- 脚本QhgyInventoryEvtMgr每行cultivated:boolean来自flower.info.flowerList，前端仅认明确布尔值。旧快照缺字段时提示等待库存同步，不能从库存或静态表猜已培育；未培育页只展示当前库存清单中明确未培育的水果。
- 从当前果园MCP导出270张原生PNG（约3.49MB），包括杨柳/湖畔灵塔/山海·青蛇缘；fruit-artwork.json只允许本地ID映射，文件名带内容哈希，sources.json保留官方URL/尺寸/SHA256。52102/52103/52104无图和未知ID/404保留文字占位。更新工具scripts/sync-fruit-artwork.mjs，不复用花园图片。
- test-fruit-inventory-evt、test-evt-browser（20张真实图、品质/零库存/搜索/刷新/完整复制/旧快照/404/独立折叠，1280/390/320宽度）、270张资源完整性、vue-tsc/Vite构建通过；10000条历史滚动旧回归通过，浏览器异常0。已查看桌面/手机截图；只使用合成账号数据。未部署，需同步更新脚本并重启取得新库存快照、发布前端，无Web API迁移。原ScriptConfig及试用资格改动保留。

## 2026-10-23 MCP 新水果配置选项同步（未部署）

- 来源为果园脚本当前MCP全库与export/qhgy-database导出。新增杨柳51089、湖畔灵塔53061、山海·青蛇缘54023，花瓶青蛇灵踪5423及完整配方542301；水果267→270、花瓶42→43、配方707→708，均保留全部旧选项和ID。
- 复用generate-qhgy-game-config-options.mjs在node_modules/.cache/qhgy-db-20261023隔离生成并备份，只写回flowerOptions.ts、flowerArtOptions.ts、specifiedArtsFullOptions.ts，共5项新增。果灵、百果园、竞赛目录和默认/归一化/schema未变；原ScriptConfig试用资格及文档改动保留。
- 三类1021项唯一ID及逐项来源一致性、16组配置分享与真实Vue模板/交互、vue-tsc/Vite生产构建通过，仅既有大包提示。未改变页面布局，未做新的浏览器视觉检查或真实账号配置写入。脚本数据库及导出已同步；发布对应前端后选项可见，无Web API迁移，未部署。

## 2026-10-22 首页角色卡空白修复（授权Git交付，未部署）

- 原因：同步公会框时，ScriptConfig模板引用本项目未定义的getAccountOnlineStatus；账号列表返回后渲染抛出TypeError，主内容变空。改为复用已有getAccountGameData(account).isOnline，沿用顶层及内层记录的在线状态口径。
- 新增scripts/test-account-home-browser.py，运行真实首页入口、Dashboard、ScriptConfig及公会组件，全部API由合成数据拦截。覆盖7个角色、两种在线字段、离线快照、未入会、缺公会/record:null旧记录、未知图标和称号、图片404回退、空列表及1280/390/320宽度；不启动/停止或写入真实账号。
- 从Git HEAD导出的隔离源码仅叠加本次修复，保留原生产混淆配置，npm run build及生产dist完整首页回归通过。此前单独公会组件预览未覆盖父级模板调用，本轮已补齐集成验证；产物见J:/CodeBuddy/garden-assistant-master/work/qhgy-card-regression-20261022/。
- 沿用本轮Git交付授权，修复同步果园及花开，其他本地任务保留；未部署。

## 2026-10-22 公会原生徽章与称号资源（授权Git交付，未部署）

- 通过当前 MiniApp MCP 对应的游戏 Runtime 读取 club_icon、club_chenghao、subAsync 资源路径和原生组装函数；从已确认的官方资源地址下载19张徽章分层原图、10张称号底图。icon 使用颜色ID_形状ID_图案ID，必须先查club_icon，不能按数字直接拼图名。当前界面3_8_12对应红底樱桃，标题2为丙级公会。颜色134×134、形状166×166、樱桃88×91，按原生尺寸比例居中，不能把各图层全部拉成同样大小。
- 新增src/data/guild-artwork.json和public/guild-overview/qhgy-wechat-40/，共29张PNG；sources.json逐项记录原始资源地址、版本、尺寸与SHA256，花开另含源纹理MD5。AccountGuildSummary经accountGuild白名单目录加载同源静态资源，不新增游戏请求、Web API或账号字段。
- 当前club_chenghao列出的10种称号均有对应底图；称号文字叠加使用原名称、颜色和描边。
- 未知/错位编号、未入会和未知状态不猜图；任一徽章图层（含CSS遮罩）加载失败回退“会”，切换公会/徽章后可恢复；称号底图失败保留文字。保持在线/上次同步、公会计数及原角色卡布局。
- scripts/test-guild-artwork.mjs通过112种徽章组合、称号映射、非法编号、缺图回退和全部PNG的SHA256/尺寸校验。真实Vue/Ant组件与本地资源在1100/390/320宽度通过布局、图片加载、遮罩/称号404和切换恢复检查，截图已复看；npm run build通过（既有大包提示）。果园首次并行构建进程异常退出，单独重跑通过。
- 用户已授权将本轮公会原生资源、展示代码及验证文档提交并推送至origin/main；其他本地改动保留，未部署。资源导出与浏览器验收位于J:/CodeBuddy/garden-assistant-master/work/guild-artwork-20261022/，未更改模拟器文件或执行游戏业务动作。

## 2026-10-22 扫货好友独立开关及跨项目同步（授权Git交付，未部署）

两个开关移到策略及其商品选项之后、最小上架时长之前；启用任一自动关闭另一个，共用原好友名单。保存、载入、分享导入均支持旧模式迁移，旧分享缺少新字段时保留当前值。

同步角色公会框，原竞赛计数移入框内，不重复展示；原生徽章暂用通用回退。

`check-market-friend-filter.mjs` 与原 `test-config-share.mjs` 通过，schema生成与Vue类型检查通过。三端真实页面使用合成API在1100/390/320像素通过开关互斥、保存重载和布局检查；生产构建通过（仅既有大包提示）。未连接真实游戏或写入真实账号配置。验收日志及截图在 `J:/CodeBuddy/garden-assistant-master/work/settings-sync-20261022/`。

用户已授权本轮功能提交并推送至各仓库origin/main；仅纳入本轮功能及验证文档，原有及并行产生的其它改动保留。沿用已通过的构建、界面及离线回归，推送前按独立提交内容复核；未部署或重启账号，通用Web后端无需新增接口或迁移。

## 2026-10-22 好友处理与开材料推送复核（未部署）

用户已授权将本对话的好友处理与开材料提交推送。16组配置分享及真实Vue交互、schema、vue-tsc/Vite生产构建全部通过，仅原有大包提示。先前花市旧断言问题已由后续花市提交修正；本次不再保留“全量分享失败”作为当前结论。配套脚本另修复单好友偷取失败终止全轮，指定果灵好友优先；该修复沿用现有配置，无本次新增页面字段。仅提交本任务范围，原试用资格及其文档/测试保留本地，未部署；远端提交结果以Git记录为准。

## 2026-10-22 参考花园添加仓库开材料（未部署）

- 基础页新增“仓库道具 → 开材料”，basic.bag.openMaterials沿用花园入口，默认false且只认布尔true。提示随机药剂、随机肥料、随机土壤、随机培育材料、日常宝箱五类；每60秒每类最多99个，余量后续继续。配套果园BagMgr使用item.useItem，详见脚本QHGY_BAG_LOGIC_HANDOFF。
- types/defaultConfig/normalize及生成分享schema同步，旧账号安全补齐、保存重载和旧分享码缺字段保值；不需要修改Web API通用存储。修改前git pull --ff-only为最新，保留工作区好友、花市、公会信息及试用资格等其他改动。
- 新增开材料分享用例、schema检查、vue-tsc/Vite生产构建通过（仅原大包提示）。全量分享脚本在旧花市断言失败：期待buyMode=friend，工作区另有修改将其迁移为all及独立好友开关，本次保留原花市行为和旧断言，未宣称全量通过。
- tools/check-bag-ui.py通过真实Vue页面与合成API验证旧配置默认关闭、开/关保存重载及1100/390/320宽度，截图已复看；artifacts/bag-*本地忽略。脚本13组开材料专项和25组好友回归通过，无实号网络或材料消耗。
- 尚未提交/推送/部署。上线需更新果园脚本及本前端、重启账号子进程后开启开材料；无数据库迁移。

## 2026-10-22 参考花园添加好友处理（未部署）

- 用户要求果园增加截图中的好友设置。在种植页好友偷花前新增“好友处理”：好友通过、启动时拒绝全部申请、好友数上限、自动删除分钟、自动删除未上线天数。沿用花园字段plant.friend，默认全部关闭/0，数字0~999，隐藏保值；提示原有好友不计时、闺蜜保留、0仍受游戏上限、失败清理次日检查。
- 类型/defaultConfig/normalize及生成分享schema同步，旧配置安全补齐、旧码缺字段保留。Web API通用JSON存储无需修改；执行逻辑在果园脚本FriendMgr及PlayerRecordMgr，详见脚本QHGY_FRIEND_LOGIC_HANDOFF。
- 开发前pull因原HANDOFF未提交修改被Git拦截；仅暂存该文档后快进a96ea49，再完整无冲突恢复。既有ScriptConfig试用资格、测试及文档保持，未混入该功能修改。
- 15组分享及Vue交互、schema检查、vue-tsc/Vite生产构建通过，仅已有大包提示。tools/check-friend-ui.py通过本地Vite与合成API验证旧配置、五项控件、保存重载、关闭隐藏保值及1100/390/320布局。截图已复看；手机长标签独占一行，数值与单位同行，产物artifacts/friend-*忽略。
- 未调用真实账号API、修改用户设置、提交、推送或部署。上线需配套发布前端dist及果园脚本，用户保存配置后停止再启动账号；脚本25组专项通过，但好友写动作尚无实机成功验证。

## 2026-10-18 五类数据包 Git 交付（用户授权，不部署）

- 用户明确要求提交并推送；fetch确认main/origin/main仍为fc1c43e，远端无新增。232份跟踪文件指纹核对，本轮仅五类选项及交接说明变化，共6文件；数据与已验收版本一致。
- 沿用已通过的1179条来源一致性、8组保存/分享、14组分享回归、果艺库存检查及生产构建，不重复未变化的测试。竞赛目录、字段和默认配置不变；原始数据包与更新前文件备份继续保留在下节所列目录。
- 下节“本地/未发布”为修改阶段记录，本轮仅Git交付，不部署，真实接口与真机仍未联调。

## 2026-10-18 五类数据包更新（本地，未发布）

- 用户提供 QQ 闪传 https://qfile.qq.com/q/TQgLHRJsoS 的 `qhgy-database.rar`，要求果园按资料更新。原包56835字节，MD5 `2f24f2349515980381c58eb42afaae13` 与分享元数据一致，SHA-256 `c8e26e7ceb6f6c35bea580508679dbbbe84a99f3cd0eb515f33d55fbe3149cde`；已读取七个JSON，无另附说明文档。遵循工作区PROJECT_CONTEXT_QHGY的五类范围，竞赛类型仅只读核对。
- 开始6d6a512且工作区干净；按规则fetch/pull快进至fc1c43e，保留三个远端宠物/好友市场更新，未触碰其他项目。原文件、原包、生成结果、对比和验证日志保存在仓库外 `/Users/apple/remoteWork/fujian_game/qhgy/backups/qhgy-data-20261018-vlr1no_w`，可据replacement-manifest.json核对原版并还原。
- 复用既有生成器在隔离目录生成，仅写回五类选项。花264→267：52111苹果乐章、52112檬檬之声、54011甜苹华舞；同ID改名52113琥光山莓、52114玫胭山莓、52115蜜霞山莓、53009梅绒甜羔。花瓶41→42新增5412甜苹圆舞曲；花艺706→707新增541201甜苹圆舞曲配方，并按上述材料更名更新36项显示标签。
- 花灵仍96项，同ID改名210311汀南暖熹果灵、210312苹果小屋果灵。花坊兑换65→67新增10047花漾清芳（百果券×450）、10150柔紫携芳（百果券×500）。五类所有旧ID保留，无删除，不改编号、字段、默认配置、目录迁移版本或分享协议。
- 五类共1179项与来源逐项一致、唯一ID/清单数量和707项配方的花瓶/原料引用检查通过；8组数字/字符串、花瓶/完整配方模式、开关组合覆盖11条配置路径的全量选择、JSON保存重载、实际页面分享适配器往返及旧码缺字段保值通过。原14组分享及实际Vue模板/交互、果艺库存配置检查与生产构建（vue-tsc/Vite）通过，仅既有大包提示。
- 竞赛目录fmlRaceTaskTypes.ts、默认/归一化/schema及其余跟踪文件保持拉取后的版本；本轮未改变布局，未做浏览器视觉、真实接口或真机联调。仅本地更新，未提交、未推送、未部署。

## 2026-10-15 好友市场补充可见填写说明（未部署）

- 用户补充要求前端显示描述。在“好友昵称 / ID”输入框下通过现有Form.Item extra显示常驻说明：支持ID与完整昵称混填、回车添加、纯数字按ID、昵称含区服前缀，以及指定只买名单好友/排除跳过名单好友。与原输入项同条件显示，保留问号提示；无配置、保存或脚本逻辑改动。
- vue-tsc/Vite生产构建和差异检查通过，仅有原大包提示；schema无变化。复用现有表单说明样式，本次未做浏览器视觉验收。
- 修改前pull --ff-only已最新，沿用本任务推送授权，仅提交这次界面说明和交接；原试用资格改动继续保留本地。未部署或操作真实账号。

## 2026-10-15 好友市场指定/排除好友支持ID（未部署）

- 配套脚本支持好友UID后，扫货的指定/排除好友输入项改为“好友昵称 / ID”，提示完整昵称与ID混填、回车添加、纯数字按ID及昵称含区服前缀。沿用buyFriendNames字符串数组，未新增开关、字段或Web API；已有非数字昵称规则保留，旧纯数字昵称需替换为该好友实际ID。
- 修改前pull --ff-only已最新，保留原有ScriptConfig试用资格代码、测试及文档修改。扩展既有分享回归，验证数字/字符串混合输入、去重/点号归一化、JSON保存重载、两种模式分享往返及旧码缺名单不覆盖；14组配置分享及原Vue交互回归通过。
- 分享schema检查、vue-tsc/Vite生产构建及差异检查通过，仅有原大包提示；schema生成内容无变化。
- 配套脚本已验证按ID购买、排除全部货架、改名/缺昵称、数字昵称歧义及排队期间修改名单取消付款。只用合成状态和替代网络，未实号购买或部署；用户随后授权本次前端及脚本提交推送至各自origin/main，结果以Git远端记录为准，原试用资格代码、测试及文档保留本地。需更新前端及脚本，保存配置后停止再启动账号。无新布局或浏览器视觉验收。

## 2026-10-15 果园宠物设置（未部署）

- 用户明确要求与果园脚本宠物修复一起更新网页设置。基础页“喂猫撸猫”改为“宠物狗狗”，增加首次宠物指引与查看外出记录；找回、购买、喂食和抚摸文案改为当前果园规则。提示25级/60秒、普通粮100金币/日限30、10格食盆、心情85/CD及普通外出等待自然返回，手机宠物标签单独调整宽度。
- 配置仍为basic.feedCat，旧5项默认false不变；新autoGuide/autoReadLog默认true，显式false保留。类型/默认值/归一化/分享schema同步，关闭总开关隐藏但保留子项，旧分享码缺字段保留接收方值。沿用Web API通用存储，无后端改动。
- 修改前pull --ff-only确认已是最新，保留工作区原有ScriptConfig试用资格、相关文档及test-trial-eligibility修改。只补宠物配置，未改真实账号设置。
- 验证：13组配置分享及真实Vue交互回归、schema检查、vue-tsc/Vite生产构建通过（仅既有大包提示）。tools/check-pet-ui.py以本地Vite/合成API验证真实页面的旧配置、新默认、保存重载和隐藏保值；1100/390/320宽度无横向溢出，标签完整，截图已复看。artifacts/pet-*沿新忽略项本地保留。
- 配套脚本新增PetMgr并接入QhgyBusinessBootstrap，独立60秒调度和首次教学保存，21组宠物专项及登录/日切回归通过。MCP实际保存131、购买并投放1份普通狗粮，共100金币；抚摸/走失处理/清记录尚无实机成功验证。详见脚本docs/QHGY_PET_LOGIC_HANDOFF.md。
- 用户随后授权提交推送本次宠物配置，结果以Git远端记录为准；未部署。正式生效需发布本前端dist，同时更新果园脚本并重启相关账号子进程，开启“宠物总开关”和所需子项后观察“宠物管理”日志。本次宠物改动无数据库迁移要求；原有试用资格代码及相关文档保留本地，不随本次提交。

## 2026-10-12 公会商店购买配置

- 参考登记的花园FmlShopSettings增加公会商店，36种商品由果园club_shop/item生成，公会币为iid12；全部默认关闭。支持五种库存/折扣条件、拖拽及上下排序、最低余额保留、解锁和免费/付费刷新，隐藏保留已填选项。
- 类型、默认值、归一化和生成分享schema同步，旧分享码不覆盖当前商店设置。修改前git pull --ff-only为最新；后端通用配置存储无须修改。两端规则/目录用果园scripts/sync-fml-shop.mjs维护，不手改副本。
- 配置分享12组、vue-tsc/Vite构建通过，仅既有大包提示；tools/check-fml-shop-ui.py验证真实Vue页面36商品、五种条件、排序、保存重载、隐藏保值及1100/390/320宽度，已看截图。全部使用合成接口，无真实账号。用户随后授权将本次前端及配套脚本提交推送到各自origin/main；未部署，需配套发布脚本并重启账号加载。

## 2026-10-12 满500友情币停止延迟收获

- 用户确认按当前余额判断。普通水果、果灵各自延迟选项下新增独立开关，默认关闭；当前余额达到500时正常收获，跌破500恢复延迟，文案明确不是当天累计所得。配套字段delayedHarvestStopAt500FriendCoin由脚本LandMgr执行。
- 更新类型、默认值、严格布尔归一化及生成的配置分享schema；旧配置默认关闭，保存与分享往返保留真假，旧码不覆盖当前新开关。前端修改前git pull --ff-only已为最新，未改网站API。
- scripts/test-config-share.mjs共11组含实际Vue模板/交互通过；npm run build（vue-tsc/Vite及schema生成）通过，仅既有大包提示。用户随后授权将本次前端及配套脚本提交并推送到各自origin/main。未部署，需与脚本更新配套发布。

## 2026-10-09 密码绑定失败原因与重复弹窗

- 用户要求绑定失败显示具体原因、脚本已有文件可绑定。配套脚本放开旧文件身份/归属限制，网站API保留安全具体原因并区分文件/Redis/网络/数据库失败；前端绑定请求加handleErrorLocally:true，页面显示一次，保留失败后的票据和选服状态，过期才回登录。
- 修改前工作区干净，按项目规则pull --ff-only至3267509，保留最新微信/抖音新增账号转换教程与处理器守卫。账号密码专项接入真实Axios响应失败处理器，验证三类具体原因只有一个toast；原账号密码、渠道回归及npm run build通过，构建仅已有大包提示。跨仓真实脚本绑定→Web→前端解析5组也通过，无真实账号或外网认证。
- 需配套发布网站API、脚本auth_server和前端构建，未部署。没有改页面布局、配置分享字段或现有账号重新验证入口。

## 2026-10-08 在线文档：新增账号渠道转换提示

- 来源《网页-小程序端》https://www.kdocs.cn/l/crvsFVHkJmqi ，已读取五页正文及截图。果园渠道顺序改为账号密码、支付宝、抖音、微信，默认和重开复位均为账号密码。
- 新增账号的微信/抖音登录步骤不再展示扫码控件，只显示对应渠道取消扫码说明和账号密码转换教程 https://www.kdocs.cn/l/cglzU54HkUHa ，底部仅“上一步”。界面及下一步、登录、扫码、绑定处理器均拦截停用渠道，不影响已有账号的独立重新验证流程；支付宝和账号密码原接口保持。
- 手机步骤标题调整为上图标下文字，避免320px裁切。未调用真实扫码/登录/绑定接口。
- 验证：渠道导航/停用门禁、账号密码登录与关闭迟到回包专项通过；真实Vue+Ant组件离线浏览器1280/390/320px渠道切换、教程链接、仅返回、支付宝模拟扫码和无横向溢出通过，已查看截图；npm run build（vue-tsc、生产打包）通过，仅既有大包提示。
- 机主随后授权提交推送，本次仅纳入渠道转换界面、回归及说明；提交前远端无新增提交，沿用刚通过的构建与桌面/手机验证。未部署，真实登录及真机未联调。验证产物：/Users/apple/.openclaw/tmp/online-doc-20261008。

# 奇幻果园配置分享交接

## 2026-10-02 五类数据包更新（未部署）

- 机主提供 QQ 闪传 `https://qfile.qq.com/q/GpBcbApsae` 的 `qhgy-database.rar`；首次显示处理中，重试后下载成功。56084 字节，MD5 `fff714d1e24ac62e704163b98c9ff18c` 与分享元数据一致，SHA-256 `139061c7f6c03418bfacb443c6786db46b74a648e1dba7c478007090948c865a`。
- 按既定映射核对花艺、花灵、花、花瓶、花坊兑换五类，复用原生成器在临时目录生成，仅拷回变化的四类选项文件。公会竞赛类型及其他类别未写入，未修改默认配置、字段、目录迁移标记或接口。
- 花由 261 增至 264：51079 相思果、53053 赤狐幻莲、54020 山海·灵狐引；花瓶由 38 增至 41：5211 盎然浮花、5414 鎏廷花座、5419 青丘画轴。
- 花艺由 666 增至 706：盎然浮花 27 项、椰风漫曲 3 项、鎏廷花座 9 项、青丘画轴 1 项。花坊兑换由 63 增至 65：10169 盎然浮花（百果券×450）、10045 荷风载露（百果券×500）。花灵 96 项与现有选项完全一致，无需修改。旧 ID 与名称全部保留，无删除或改名。
- 修改前工作区干净，网页已快进至 `bd72b10`，保留公会红包 30 秒查询说明及此前折扣修复。五类清单数量、唯一 ID、生成内容一致性及 706 项配方的花瓶/原料引用核对通过。
- 验证通过：48 个新增选项可用；8 组数字/字符串输入、花瓶/配方模式、开关组合的真实归一化、序列化回读及页面分享适配器往返，旧分享缺失字段不覆盖当前选择；原 10 组配置分享/Vue 交互、`npm run build`（含 `vue-tsc`）及 `git diff --check` 通过，仅原有大包提示。花灵与竞赛文件校验保持不变。
- 机主随后授权提交并推送本次四类选项更新及说明；提交前核对远端无新增提交，内容与刚通过验证的版本一致。不部署；未做浏览器视觉及真实游戏联调。

## 2026-10-01 推荐套餐折扣排除赠配额套餐

- 按机主要求参照花园的 `RechargeModal.vue`：推荐套餐只使用推荐套餐中的最高单价作为折扣基准，不再把 `gift_card_enabled=1`（含字符串“1”）的赠配额套餐加入推荐套餐比较，避免赠配额套餐抬高基准造成虚高折扣/徽章。
- 赠配额套餐本身保持花园同款原有计算范围；套餐价格、配额、赠额、购买限制、选择和下单/支付逻辑未改。接口显式discount_rate/discount优先、四舍五入、空值保护和徽章规则保持不变；只改正在引用的RechargeModal，不动未使用的历史备份组件。
- 修改前拉取确认仍为 `ea18589`，工作区干净。新增4项实际组件计算回归，连同原5项套餐展示/购买限制检查共9项通过；只用合成套餐，不创建真实订单或支付。折扣及徽章函数已逐字核对与花园一致；生产构建及git diff --check通过，仅既有大包提示。
- 机主随后明确要求提交并推送本次代码、回归和说明；发布状态以Git远端记录为准。本次未部署，未操作真实充值。

## 2026-09-30 果实字典更新与导入入口文案

- 机主提供 QQ 闪传 `qhgy-database.rar`，本轮明确为“果实”；按固定映射只将 `fruits.json` 更新到 `src/pages/game-config/flowerOptions.ts`，未运行会附带生成其他类别的全量生成器。花艺、果灵、花瓶、兑换及公会竞赛类型均保持不变。
- 数据包 SHA-256：`f2a7db4bd385a9681f891ac281e26c9e20c6bf74131f38b8e264f7b6efb46f61`；清单果实261项，与正文及生成后的选项逐条一致，无重复ID。原243项ID与名称均未改变、没有删除，新增18项：51054 黑豆、51055 红豆、51056 黄豆、51057 新疆冬枣、51058 牛奶枣、51059 酸枣、51060 川佛手、51061 光佛手、51062 金佛手、51998 橙肉菠萝蜜、52113 光果悬钩子、52114 北极悬钩子、52115 东南悬钩子、53036 柠趣气球、53037 苹苹无敌、53038 马克菠萝、53998 蓝星钓辰、54013 昭华礼赞。
- 修改前工作区干净，`git pull --ff-only origin main` 快进至 `e6e54b3`，保留远端王国庆典与公会红包更新。未新增业务配置字段、未改默认值，也不迁移用户已保存配置。
- 验证通过：261项来源一致性、18项新选项的现有搜索/选择函数、15个使用果实字典的配置路径各按数字/字符串输入共30组保存回读与真实页面分享适配器往返、64块地兼容、原10组配置分享/Vue交互、生产构建及diff检查；仅原有大包提示。
- 按后续要求将修改配置顶部按钮由“复制”改回“导入”，与花园一致；仅改文案，点击绑定、导入及“复制到其他号”功能均保留。Vue模板编译、复制流程回归及差异检查通过。
- 用户随后授权将果实更新、导入入口文案及交接记录提交推送；不部署。未做真实游戏及真机联调，本轮未变更页面布局，未做浏览器视觉验收。

## 2026-09-30 王国庆典与公会红包

- 活动页新增“王国庆典”：登录有礼签到领奖、果骑集结每日任务领奖（含视频/全部任务/集结进度奖）、购买集结礼包。字段activity.hdReward.hd42SignEnabled/hd44TaskRewardEnabled/hd44GiftEnabled，各自独立、默认false。购买接既有勾玉开启确认，说明先用号角、勾玉逐包购买、本期60换12、520领柠趣气球后停购及已有目标停止。
- 公会→公会新增“公会红包 / 抢红包”，union.redBag.enabled默认false，说明每5秒查询并抢取。脚本为独立FmlRedBagMgr，可单独调整轮询常量，不共用活动领奖周期。
- 同步GameConfig、默认值、严格布尔归一化及生成分享schema；旧配置补关闭，旧分享码缺字段保留接收方原值，通用Web API无需改动。test-kingdom-celebration覆盖512种保存/重载/分享组合、旧码兼容、非法值、勾玉确认接线及Vue编译；原月照团圆32种、分享10组和生产构建通过，构建仅既有大包提示。
- 配套脚本55组专项和原活动/登录生命周期回归通过，真实网络0。红包已按源码补齐本人领取详情及稀疏回包后的列表确认，成功实包可后续核验。用户随后明确要求将网页与脚本分别提交推送到各自origin/main，发布结果以Git远端记录为准；前端整合远端2f69b69的批量进度更新后重新检查。本次未部署或操作真实账号，网页与脚本需配套更新，保存后停止再启动账号。

## 2026-09-29 文档四项补齐

- 基于已拉取的 792371f；果香绘色 activity.flowerEmbroidery.refreshEnabled 增加“勾玉”开启确认，不改变原字段/默认值。
- 配置复制增加“复制到其他号”：多选目标、排除自己、读取来源已保存配置、使用本项目迁移/归一化、11秒间隔、失败项保留；离开页面/切号停止剩余保存。
- 新增 BatchAccountActions.vue，批量启动/停止及全部配额复用现有单号接口。队列复用花园 accountBatch/quotaBatch，补微信认证失败提示；配额首个立即、后续完成后3.5秒，不自动重试未知扣款结果。
- 保留取消剩余、成功/失败角色名单、白色结果手动关闭、黑色提示3秒消失；不追加延期前后时间。与单号操作/状态轮询互斥，切页切号不继续写请求。
- 角色卡多列布局：1366px 4列、1920px 5列，320/390px 手机单列。
- 配置复制、确认、分享及批量/单号状态回归、生产构建通过；严格类型检查与 HEAD 同为47项既有问题，无新增。窄屏弹窗已检查，未做真实配额/渠道联调。
- 用户已授权提交推送本轮相关代码；未部署。

## 2026-09-29 顾客新增可种也拒绝

- 顾客订单自动拒绝下新增“可种也拒绝”开关order.customer.rejectPlantable，默认false，enabled与rejectEnabled都开启时显示，隐藏保留设置。说明明确两项同时开启才生效；库存判断为成品不足且制作原料不足，材料充足仍正常制作交付。
- 同步GameConfig、默认值、严格布尔归一化及生成分享schema，通用Web API存储无需修改。脚本由OrderCustomerMgr判断拒单与排除补种需求，保持原已确认的拒单协议。
- 修改前git pull --ff-only已最新。test-customer-reject-plantable覆盖8种开关保存/分享组合、隐藏保留、旧码缺字段保留、非法值和实际Vue控件；专项、原10组分享回归及生产构建通过，构建仅有既有大包提示。用户随后要求将前端与配套脚本分别提交推送至各自origin/main，发布状态以Git远端记录为准；未部署，保存后停止再启动账号加载配套脚本。

## 2026-09-28 果香绘色与订单/花艺守护

- 活动页新增果香绘色（HD17），activity.flowerEmbroidery包含任务/进度领奖、勾玉更换任务、任务栏解锁unlockSlot、居民/顾客/花艺守护和独立花绣商店清仓。所有新开关默认false；解锁按当期道具费用及余额逐栏执行。守护时段默认北京时间00:00～21:00，支持跨午夜。用户最终取消土地活动种植接入，不加优先级。
- 二次对齐花园：任务期间居民放开三类子开关但保留总开关，顾客放开两级执行开关，均绕过用户次数，品质/奖励/到店规则保留；达到本期最后进度目标恢复普通。果艺守护只暂停上架，不挡原有备货/首做/收取；任务单独触发4分钟下架，上架仍需autoSellArt。刷新保留已有进度、任意种收和开启守护的任务，每栏每轮一次，不付费立即完成。
- 清仓独立开关；目标物品1010/5/1101/2映射当期服务器商品ID和价格。catalog允许省略未知的数量/价格，保留原穿丝绣锦静态标签，通用组件币种文案随目录变化。缺所选商品保留余额，尾款可按当期金币商品兑换。
- 默认/类型/归一化/生成schema同步；修改前pull已最新。test-flower-embroidery覆盖128种保存/实际页面分享往返、旧码兼容、非法值、时段及目录；原256种活动配置、10组分享和生产构建通过（既有大包提示）。用户已要求将前端与脚本分别提交推送，发布状态以Git远端记录为准；未部署或重启，后端ActFlowerEmbroideryMgr需配套更新。当前小程序账号未开放HD17，后端仅源码+离线验证，实际活动回包待开放确认。

## 2026-09-24 月照团圆活动配置

- 活动页新增“月照团圆”三个独立开关：酥饴寄月每日任务领奖、酥饴寄月制作、七日签到；对应activity.hdReward.hd90TaskRewardEnabled/hd90DrawEnabled/hd91SignEnabled，均默认false，不依赖仲夏夜enabled。
- 每日领奖含普通、广告与全部任务奖；制作使用已有印模，按库存50/10/1；签到领取达到天数的未领奖励。后端复用HdRewardMgr，本仓库同步类型、默认值、加载归一化与生成分享schema，通用Web API无需改字段白名单。
- 修改前git pull --ff-only确认最新。新增test-moon-reunion-activities.mjs覆盖32种新旧开关保存/分享往返、旧码保留新字段、非法布尔值、独立控件；既有卡册/仲夏夜、256种其他活动、10组分享回归及生产构建。脚本与前端需配套更新，保存后停止再启动账号。本次未部署。
- 用户随后授权将本次前端配置与配套后端功能分别提交推送到各自origin/main，未部署或操作真实账号。

## 2026-09-24 手机导航三个常用入口

- TopNavBar调整顺序为“首页、福利、转移配额”；手机端≤768px固定三个主入口同排显示，管理/业绩/代理入口统一进入“更多”。福利和管理入口沿用现有权限，桌面继续横向展示。
- 缩小手机Logo与余额间距，≤374px进一步压缩菜单边距；超长余额省略显示并保留完整title，避免挤占主入口。
- 三项目真实Vue/Ant Design/UnoCSS在Edge检查320/360/390/430/768/1280px、入口点击、更多菜单、权限、长余额及标题页通过；既有配额浏览器回归和三项目前端生产构建通过。仅调整前端导航，未部署。

## 2026-09-24 配额点数转移

- 奇幻果园顶部新增“转移配额”，显示整数起转、动态费率和向上取整规则；弹窗确认转移/到账/手续费/实付/当前/剩余六项。默认关闭由管理员开启，网络结果不明保留原请求，切页恢复不重复扣点。
- 新增严格管理员“玩家交易配额”，包含开关/费率、七项统计和完整账号历史搜索。个人中心共用20条分页交易组件，保留原流水和支付方式，增加转入/转出明细。
- 真实Edge、实际Vue/AntDesign、合成API通过关停/金额/丢失应答恢复/余额不足/分页/管理操作及390px窄屏校验；生产构建通过。未操作真实配额或部署。先部署Web API并自动迁移，再更新前端，详见[QUOTA_TRANSFER.md](QUOTA_TRANSFER.md)。

## 2026-09-24 果园五类选项数据更新

- 收到七份 JSON，按 manifest 核对：果艺 666、果实 243、花瓶 38、果灵 96、兑换物品 63、竞赛类型 13，均无重复 ID；果艺的水果/花瓶引用、花瓶配方及兑换商品关联完整。
- 仅更新已确认的五类静态选项：新增果实 13、花瓶 2（柔紫携芳、仙姝揽月）、果艺配方 30、兑换物品 2（粉穗油菜花、妃子笑）；果灵 210104/210508 更名为粉穗油菜花果灵/橙穗油菜花果灵，保留 ID。没有删除已有选项。
- 生成器在临时目录执行，只将上述五类结果写入本仓库；竞赛类型仅只读核对，未修改 fmlRaceTaskTypes.ts。未变更配置字段、默认值、归一化或分享协议。
- 修改前 pull --ff-only 快进至 2886421，工作区干净。五类数据与附件逐项一致性、40 组选项保存回读/真实页面分享适配器往返（全量新旧 ID，数字/字符串输入）、原 10 组分享及果艺库存回归、Vue 编译、生产构建和差异检查均通过；构建仅有既有大包提示。
- 本次按机主后续要求提交推送；合并远端配额转移更新时保留双方交接记录。未部署，未连接真实账号/游戏服务。

## 2026-09-23：EVT v2 迁移

保留原业务卡片和紧凑时间线，改为分页与虚拟滚动。19 项状态/历史/组件检查、生产构建和真实浏览器万条事件测试通过；阅读旧记录时新增事件不抢滚动位置。详见 [EVT-MIGRATION.md](EVT-MIGRATION.md)。

## 2026-09-23 百果争鲜支持对象改为左/右

- 支付宝和官服水果不同，页面改用selectIndex=0/1（左/右），默认左、自动选择默认关。脚本按当前区服活动配置解析ID，已有选择不切换。
- 同步类型/默认/归一化/schema；旧5301/5302按原顺序迁移，显式新字段优先、非法值关闭选择。加载/跨账号复制在补默认值前迁移，分享适配器增加可选补丁迁移回调，在过滤和合并前转换旧字段；缺字段保留接收方现值，不修改原分享对象。
- 修改前pull确认最新；256种保存加载、旧账号/新旧分享、Vue编译、10组分享回归、schema检查及生产构建通过，仅原有大包提示。与配套脚本31组活动专项共同验证跨区服和顺序变化。Web API无需改动；详见HD_REWARD_HANDOFF，需配套更新网页和脚本，保存后重启账号；未部署。用户随后授权将本次前端和脚本改动分别提交推送至各自origin/main。

## 2026-09-22 抖音添加账号扫码成功仍弹连接失败

- 提示来自 Web API 的 `/api/douyin/scan/poll` 异常响应（HTTP 502），由前端 Axios 全局错误拦截器弹出；组件本身捕获异常后仍继续轮询，因此后续成功与先前错误提示可以同时出现。Web API 查询 Python 的超时为 15 秒；本次未获得实际失败请求日志，不能确定该次异常是超时、连接故障还是上游非成功状态。
- 原添加账号页每 2 秒启动异步查询，没有在途检查；停止定时器也不会使已发请求失效，且停止函数会立即清除刚设置的绑定防重标志。离线测试已复现慢查询时同时发出三个轮询请求。
- `AddAccountModal.vue` 的抖音轮询新增每轮独立的在途检查和定时器身份校验，关闭、重新扫码及成功后的旧响应不再处理。复用现有 `handleErrorLocally`，暂时的网络/408/429/5xx 错误静默重试，连续三次失败后停止并提示一次；其他 HTTP 错误立即反馈，网站 401 仍走全局登录失效处理。
- 保留 `confirmed && game_ok` 判断和既有 `/bind` → 3001 → 选服流程；本次无需修改 Python 或 Web API。此次修复针对添加账号，已有账号重新认证流程未改动。
- 新增 `scripts/test-douyin-scan-polling.mjs`，执行实际 Vue 轮询/绑定函数与实际 Axios 全局拦截器，覆盖短暂失败恢复、慢请求、防重复绑定、连续失败、旧响应、短信和认证错误；HTTP、定时器和存储均为内存替身。
- 修改前 `git pull --ff-only` 已确认最新。扫码轮询专项、添加账号渠道回归及 `npm run build` 均通过，只有原有大包提示；本地 `dist` 已更新。用户已授权提交并推送本轮前端修复、回归脚本及交接说明；发布需更新前端构建产物，未操作真实账号，未部署。

## 2026-09-21 收获配置层级调整

- 普通水果延迟收获移动到自动收获下方并缩进；自动收获关闭时收起，分钟仅两个开关同时开启时显示，隐藏值保留。果灵独立延迟配置不变。
- 已更新现有界面回归，验证显示条件、位置、缩进、保存回读及旧分享兼容。


## 2026-09-21 普通水果延迟收获与果灵额度说明

- 修改前pull --ff-only确认最新，直接复用花园的普通延迟收获控件与失焦校验，放在自动种植下方；分钟项仅延迟开启显示。新增plant.flower.delayedHarvestEnabled=false、delayedHarvestMinutes=10，严格布尔、1-999整数，类型/默认/归一化及分享schema同步，旧配置/旧码兼容；与果灵原有延迟独立，隐藏不清空。
- 自动种果灵说明改为“今日已收获与地里已生成待收获的果灵合计达到上限时恢复原模式”。配套果园LandMgr按elRes>1统计已生成待收数量，28+2/30不再继续组合补种；普通水果和果灵各按自身延迟，不叠加，任务收获也遵守。
- 复制花园scripts/check-flower-delay-ui.mjs，改接果园现有分享适配器；真实Vue显隐/输入/失焦、保存加载、旧配置/新旧分享码和边界通过。原果灵策略专项、10组分享、schema检查及npm run build通过，仅原有大包提示；脚本13组延迟/33组果灵及土地/免费加速/竞赛回归通过，真实网络0。
- 通用Web API无需修改。按用户后续要求提交并推送本次前端与脚本改动，未部署，无实号操作；需配套更新前端及脚本，保存配置后停止再启动账号。

## 2026-09-21 公会竞赛不删有进度任务

- 修改前 `git pull --ff-only origin main` 已最新。在“删除低分任务”的子配置中新增“不删有进度的任务”，字段 `union.fmlRace.keepProgressTask`，默认false；仅删除开启时显示，隐藏保留值。与原“不接有进度”独立，不改快速设置或本人弃单策略。
- 同步GameConfig类型、默认值、严格布尔归一化及生成分享schema。旧配置默认关闭，新码保留true/false，旧码缺字段保留接收方值；Web API已通用存储，无需更新。
- 复用竞赛Vue宿主专项验证真实显隐/开关/保存加载/隐藏保留，10组分享、原竞赛配置回归、schema检查及npm run build通过（仅原有大包提示）；配套脚本以num>0在自动删除候选及POST前复核，隔离整体/接取/动作回归通过。未连接真实账号或线上服务。
- 按用户后续要求提交并推送本次前端和脚本改动，未部署；需配套更新前端及脚本，保存配置后停止再启动账号。

## 2026-09-21 适配花园种植策略与保留友情币

- 修改前 pull --ff-only，远端已最新，保留此前果灵配置待提交内容。在该基础上复用花园控件，将 clearBeforePlant 改为“全部铲完种/等待收获完成种”圆点单选，默认true，仅自动种果灵开启时显示。提示明确原铲除保护范围，等待模式按已有主果数量补空地，不等全场收完。
- 购买偷取次数下新增“保留友情币”，plant.friendSteal.friendCoinReserve默认0，范围0-9999整数，购买关闭时隐藏但保留值；示例余额205保留200最多买5次。类型/默认/归一化及分享schema同步，旧配置补0，新旧分享码按已有兼容规则导入。
- 直接复用花园 check-elves-friend-reserve-ui.mjs 并接入果园已有配置适配器，验证真实Vue显隐/双向绑定、页面保存加载、两策略、0/200/9999、非法值、旧配置默认及新旧分享码。该专项、9组分享、schema检查和npm run build通过，仅已有大包提示；脚本配套购买/土地及好友回归通过，没有实号/线上操作。
- 配套果园脚本每次及POST前读取当前权威币数与保留值，沿用num=1兑换及失败下轮重试。Web API已是通用存储，无需更新后端schema或API。需配套更新前端及脚本，保存后停止再启动账号；本次按用户要求一并提交并推送果园脚本与前端，不部署。

## 2026-09-19 修复支付宝下一步被旧白名单拦截

- 用户截图反馈选择支付宝仍提示“请选择账号密码、抖音或微信渠道”。原因是上次只恢复单选入口，handleNextStep 的 channel 分支仍只允许 0/2/3；已补充 platform=1，错误提示同步包含支付宝。修改前 pull --ff-only 确认最新，保留其他待提交果灵配置。
- 复用 scripts/test-add-account-channels.mjs，删除已过期的“支付宝隐藏”断言，执行实际页面按钮/步骤/登录/二维码函数；旧代码可复现渠道1停留在channel，修复后四个可见渠道均能进入login，非法渠道仍拒绝。验证支付宝请求二维码、成功开始轮询、失败清理loading以及扫码后转入server且不重复请求。HTTP为内存替身，没有实号扫码。
- 渠道专项、原账号密码专项及生产构建通过（仅既有大包提示）；不涉及后端或脚本改动。用户已授权将本次修复提交并推送；未部署。

## 2026-09-19 开放支付宝扫码

- 修改前 pull --ff-only，远端已最新；AddAccountModal 恢复 platform=1 支付宝入口，复用原二维码、选服和绑定流程。区服 ID 兼容 serverId/sid/id，移除包含扫码凭据的调试输出。既有 ScriptConfig/AlipayReauthModal 负责授权过期提示及重新扫码。
- 配套 qhgy-web 两处扫码授权 appId 改为 2021006190692125，果园脚本提供独立 /bind_zfb 与果园 HTTP 登录；三端需配套发布。没有新增页面配置字段或 schema。
- npm run build（vue-tsc + Vite）通过，仅已有大包提示；API 模拟绑定/重扫及脚本隔离测试通过，未实号扫码。保留此前果灵配置待提交内容；用户已授权本次支付宝改动提交并推送，未部署。

## 2026-09-19 未指定果灵的自动选择说明

- 修改前再次pull --ff-only确认最新；自动种果灵提示明确“未指定则从当期双倍名单选择主果/副果均已培育的一款”，保留默认8主其余副、自动种植/收获及每日上限说明。无可种组合回普通模式。仅文案变更，无新增字段或API；配套脚本已实现跳过未培育候选。
- 与现有铲除开关修改一并通过npm run build（vue-tsc + Vite），仅原有大包提示；差异检查通过。未提交、推送或部署。

## 2026-09-18 果灵铲除后种植开关

- 修改前工作区干净，先 pull --ff-only 快进至 f33a568，保留远端竞赛说明及选项更新。果灵的延迟收获设置下新增“铲除后种植”，字段 plant.elves.clearBeforePlant；默认 true，只有显式 false 关闭。
- 开启时由配套脚本铲除可铲除的非目标作物后补种主果和副果组合；成熟及已有果灵的地块仍按收获规则处理。关闭时等待收获，按现有主果数量补足目标，其余空地补副果。仅在自动种果灵开启时显示，关闭总开关保留原值；沿用原保存与导入流程。
- 类型、默认值、归一化和前端分享 schema 同步；通用 Web API 无改动。旧配置补默认 true，新分享可保留 false，旧码没有字段时保留接收方选择。
- 实际 Vue 开关显隐/位置/双向绑定、真实页面保存/加载函数（内存 Axios）、旧配置默认、9 组分享回归、schema --check、生产构建及 diff --check 通过；构建仅有原大包提示。未调用实号/线上 API，未提交、推送或部署。

## 2026-09-17 晚间文档：竞赛任务说明与位置

- 修改前快进至 `6fba151`，保留百果争鲜、穿丝绣锦及选择对象等远程更新。
- 将普通模式 `union.fmlRace.upgradeTask` 从任务优先级之后移到“完成已接任务”之前，名称改为“勾玉升级任务”；原消耗确认、保存字段及小号专属升级功能不变。
- `selfUpgrade` 显示名改为“自己升级过的任务”，四类接取说明同步常规页及快速设置，保留 28+1 → 57、29–99/57–99 示例并同步新选项名。文档果园段复用了花园“元宝”字样，按果园明确的“勾玉升级任务”及既有约定保留勾玉文案。
- 无配置字段、默认值、分数归一化或分享协议变化；开发完成后用户授权本次网页提交推送，不额外部署。
- 验证：竞赛规则与小号界面专项、分享 schema 检查及生产构建通过。确认移动前后的升级开关绑定与消耗确认完全一致；未做页面视觉实测。

## 2026-09-17 百果争鲜自动选择与累计点赞奖

- 修改前已pull且工作区干净。在百果争鲜新增autoSelect开关及selectFlowerId下拉：5301甜喵软憩、5302云畔萌啾。默认关闭/5301，非法值关闭自动选择，字符串数字归一化；已有游戏选择不切换。
- 原autoClaimRewards标签和说明补充累计点赞领奖（当期20/40/60/80）；不新增累计奖开关。自动点赞说明补充可手动或自动选择、缺对象/道具跳过。
- 类型、默认值、归一化及前端分享schema同步；旧码仅有autoLike/autoClaimRewards时保留接收方选择设置。复用fkssj通用schema脚本，--server-root只读校验项目元信息，不再写Web API schema/core。
- 256种开关/对象/商品组合、异常ID/false/保存重载/新旧分享码、Vue编译、8组分享、原活动回归和生产构建通过（原大包提示）。配套脚本29组隔离专项及原活动回归通过；用户随后授权本轮前端、脚本及脚本数据库更新一起提交推送至各自origin/main。未启动实号、修改Web API或部署。

## 2026-09-17 百果争鲜与穿丝绣锦

- 修改前pull快进到84caefc。活动页新增百果争鲜自动点赞/领取免费及任务奖励，穿丝绣锦自动领奖及“配合花艺上架功能就可快速完成任务”说明，全部默认关闭。字段分别为activity.flowerCompete和activity.silkEmbroidery。
- 直接复制花园ActivityShopSettings.vue/activityShop.ts，替换绣锦商店目录与勾玉文案；兑换可单独开启，默认提前5分钟（1～1440），商品加速卡/水滴/百果券/金币，余额不足所选一组转兑金币。前端价格用于展示，脚本读取当期服务器cfg。
- 复用既有默认值、类型、加载归一化、保存和分享适配器；分享schema已生成并同步qhgy-web Web API。旧码缺少新增字段时保留当前值，未修改通用分享协议或真实账号。
- scripts/test-seasonal-activities.mjs覆盖64种开关/商品组合、分钟/异常值、实际分享适配器新旧码和Vue编译；原活动/配置分享回归、两端schema一致性、Web API分享10组及生产构建通过。脚本HD13依据9月17日实包，HD23目前只有Info实包，领奖/兑换按源码模型实现；完整证据见脚本QHGY_HD_REWARD_HANDOFF。用户随后授权本轮提交推送，未部署上线。

## 2026-09-15 小号模式暂停完成已接任务

- 修改前按规范拉取，快进到 `0917705`；保留该版本已有的充值标签及配置页改动。
- 小号勾玉升级或刷新任一开启时，“完成已接任务”禁用并显示不生效说明，保留原勾选；关闭两项后恢复可编辑和普通模式保护。常规表单与快速设置复用同一模式判断和说明，修正小号总开关和两子开关中“完成已接任务优先”的旧提示。
- 仅调整现有配置页交互，无配置字段、默认值、归一化或分享协议变化；运行行为需配套更新游戏脚本。新增 `scripts/test-fml-race-small-account-ui.mjs`，与花园前端共用同一用例，直接执行各自真实页面的保存、加载和快速设置函数及 Vue 表单绑定。
- 专项界面回归、原竞赛配置回归及 `npm run build` 通过（仅既有大包提示），覆盖两开关四种组合、勾选真/假、禁用显示、保存重载、快速设置保留、逐项关闭及总开关关闭后的恢复；schema 无差异。按用户后续要求将本节界面、测试及文档提交至main并推送，配套两游戏脚本与花园前端；无账号/线上请求，未部署。

## 2026-09-15 福利配置增加平台奖励开关

- 修改前已执行 `git -c http.version=HTTP/1.1 pull --ff-only origin main`，前端已是最新。
- “基础 → 福利配置”新增“平台奖励”，字段 `basic.benefit.platformRwd` 默认 true，缺字段的旧配置保持开启；显式 false 在加载、保存及导入时保留。脚本的六项平台奖励按该开关执行，不影响其他福利。
- 复用现有 Switch、默认配置、归一化和保存接口；更新 GameConfig 类型并生成分享 schema，同步到 `qhgy-web` 的 Web API。新码支持此字段，旧码缺字段时保留当前值。
- 配置分享8组回归、`npm run build`、两端 schema 一致性及差异检查通过，包含默认值、false 保存/导入往返与旧码兼容。无真实账号或线上调用，未做浏览器截图验收。用户已授权本次提交并推送。

## 2026-09-14 复制花园分享模块

- 前端修改前已 pull --ff-only，服务端也已同步；原工作区干净。
- 新增分享入口、24小时短码、预览导入、必须确认的成功弹窗，无重新生成按钮。复用原登录、Redis/Cluster及花园现有限流，没有额外CC模块。
- 复用 normalizeGameConfigSelects 与竞赛分数校验；花市上架密码排除。
- 新增模块和协议同步脚本，文档见 CONFIG_SHARE_MANUAL.md。
- 验证：本项目前端 7 组回归（含真实页面适配器与 Vue 弹窗交互）、服务端 10 组回归、两端常规构建通过；共享代码及 core/schema 一致性检查通过。未连接线上账号/Cluster，未做真实浏览器截图验收。本次按用户要求提交并推送到 Git，未部署。


## 2026-09-30 果园批量进度与入口同步（提交推送）
- 参照花园 `7f4facd` 的全部配额主题进度弹窗，将同样展示用于批量启动、停止；展示当前真实角色、预检/提交阶段、已处理数量与进度。
- 运行期间禁用误关闭，允许取消尚未处理角色，当前在途请求仍等待真实结果；仅运行时挂载 `beforeunload` 提示，结束/卸载后移除。结果可关闭、回看，回看不会重新提交。
- 启停保留成功、跳过、失败、取消的全部角色明细；配额保留成功、失败、取消、待核对，不自动重试不确定提交，不追加延期时间。
- 批量浮动入口统一花园样式：左下48px方形主按钮，启动全部/停止全部/全部配额三个完整文本操作；花开新增完整入口，寻道新增全部配额。
- 沿用既有单账号接口与队列：先查状态/有效期再启动，停止不检查配额；配额首个立即请求、其余在上一请求结束后等3.5秒，切号/取消/离页停止剩余。无新增后端配置字段。
- 网页相关回归、生产构建及真实组件模拟接口浏览器1280/390/320px验证；严格类型检查与HEAD基线对比无新增问题。无真实启停、扣配额联调。
- 本轮按机主要求提交并推送网页版；保留无关本地改动，不部署网页。花园/寻道小程序另行上传并记录实际回执，上传与设为体验版分别核实。


## 2026-11-23 分享导入支持未配置字段

- 账号读取接口明确返回成功且 `data` 为 `{}` 时，视为尚未配置，可以导入；接口失败、非对象数据及错误对象仍拒绝保存。
- 有红点或缺少父节点不应阻止分享覆盖。默认配置只用于临时校验/归一化，最终仍按分享字段投影合并到账号原始配置；未分享字段、未知字段和私有字段保留。
- 分享里的 `false`、`0`、空列表即使与页面默认值相同，也必须写入原先缺失的字段。保留现有字段校验、旧码迁移、关联冲突检查和批量失败处理。
- 回归入口：`npm run test:config-share` 已包含 `scripts/test-share-missing-config.mjs`，使用本项目真实适配器和模拟 HTTP 验证缺失节点及实际保存。
- 本次验证：分享模型、批量导入及页签回归通过（部分项目由本项目模型专项覆盖页签）；类型检查、正式混淆/压缩构建通过。生产 dist 使用合成接口验证完整/局部分享分别保存两个缺失配置账号，并确认回读后仅消除已补齐字段的红点。隔离工作树仅调整依赖链接解析，不修改发布配置；未操作真实账号或部署。

## 2026-11-25 邀请用户每页5条（本地完成，未部署）

个人中心改用服务端分页，显式请求 pageSize=5，显示完整名单与实际总数，去掉前5条截断和“还有N人”。保留原邀请码、奖励规则、认证及其他页面。失败保留旧页并支持重试，请求期间禁用翻页，卸载使迟到响应失效。

实际入口：`src/pages/ProfilePage.vue`。本项目真实Vue个人中心已定向构建，并在320/390/1280px验证27人完整遍历、每页5条、末页、失败重试、空列表、卸载隔离及无横向溢出；全部使用本地合成数据。先部署对应后端分页接口，再发布前端。本次已整理为Git更新，未部署。
