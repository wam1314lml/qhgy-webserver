## 2026-12-30 果市共享卖单、买家金币提示与后台独立加载

- `FlowerSellConsole.vue` / `FlowerSellRuleModal.vue` / `flowerSellProfile.ts` 为奇幻果园多号共用卖果控制台，必须使用 `FruitImage`、`ALL_MARKET_FRUIT_IDS`、`FRUIT_QUALITIES`、`FRUIT_ORIGINS`、`fruitCatalogMetadata` 与 `fruitLabelByChannel`（按全支付宝范围自动切支付宝异名，搜索同时匹配微信标准名与 `zfbName`），平台短标覆盖 5 平台（`0` 密、`1` 支、`2` 抖、`3` 微、`4` 机），文案统一使用「果市/水果/果贸币/勾玉/25 个」。
- `fruitGoldPerGroup(id, groupSize = 25)` 读取 `fruit-market-metadata.json` 中 `marketPrice[0]` 计算每组游戏金币；`TradeEligibilityChecks.vue` 透出 `eligibility` 事件供 `FlowerQuoteShop.vue` 与 `FlowerAutoRestock.vue` 展示并拦截金币不足。`FlowerAutoRestock.vue` 默认限价 `1` 并保留奇幻果园 `10×10` 补仓上限。
- `FlowerMarketAdmin.vue` 的 `loadSettings` / `loadStats` / `loadOrders` 各自维护独立加载态、错误态与请求代次，互不阻塞；验证入口 `scripts/test-fruit-market-upgrades.mjs`。

## 2026-12-20 顾客订单限时果园币

`order.customer.floralCoinTimedEnabled` 默认 `false`、严格布尔，依赖 `order.customer.floralCoinEnabled`；`floralCoinStartTime` / `floralCoinEndTime` 默认 `'00:00'` / `'09:00'`，走 `normalizeTimeHM` 归一化与分享白名单。关闭「果园币数量」或「限时只做3果园币」仅隐藏子控件、保留原值；旧分享码缺字段保留接收方设置。验证入口 `scripts/check-customer-coin-time-ui.mjs`。

## 2026-12-05 百日庆典

activity.centenary五项开关默认false，shopItemIds默认空且按选择顺序保留，仅允许33107/32186/31134/5321；关闭商店不清空选择，旧分享码缺字段保留接收方设置。免费签到只领当天，补签需勾玉不自动处理；放飞按10/5/1，不沿用其他活动50次/520上限。价格提示来自本次当期，实际成本及限购由脚本读取各账号配置；任务广告分支继续走真实广告完成/免广告权益门禁。两渠道选项各从对应脚本导出生成，果灵名称title/真实ID保持。

## 2026-12-04 公会竞赛任务接取/提交汇总表

- `奇幻果园公会竞赛` 卡片独立折叠区「任务接取/提交汇总」由 `src/utils/fmlRaceTaskHistory.ts` 的 `buildRaceTaskSummary` 从 `奇幻果园公会竞赛` 的 `status === 'success'` 事件筛选，按 `meta.action`（`accept`/`finish`）或无 `meta.action` 时的 `接取任务`/`提交任务` 标题识别，优先取 `meta.task` 并兼容 `desc` 回退，按事件 ID 去重倒序展示 `时间 / 动作 / 任务 / 分数`；失败、待确认、刷新、升级、放弃、删除均不计入。
- `EvtClient.loadAllOlder` 按 `limit=500` 最多连续加载 10 页覆盖 24 小时，沿用 `pendingModules` 与 `generation` 取消守卫，不改变普通时间线 `loadOlder`；维护 `scripts/test-race-task-summary.mjs`。

## 2026-12-01 EVT 特调图片盘面

EventCardView的`grid.mode='board'`由EvtBoard渲染，默认展开、按columns固定列数，不受普通网格手机规则影响；其他网格沿原折叠行为。只允许`/evt-assets/qhgy-2048/drink-1.png`～`drink-11.png`，图片失败显示等级文字，不能接受任意事件URL。服务端null grid必须清除旧盘，更新不重置用户手动折叠。原版素材由sync-2048-artwork下载并记录来源哈希，无需后端图片代理。

## 2026-12-01 果趣横生2048

activity.actGame2048独立于旧fishFun和actBfgq；enabled/shop.enabled默认false、autoClaimEnergy默认true、maxMultiple默认16且仅1/4/8/16。类型/默认/normalize/商品目录/分享schema须同步，旧码缺字段保值；关闭自动游戏不关闭独立商店，也不清空倍率和领取选择。商店只选1101百果券/1010加速卡，最终截止取showTime，前端不硬编码服务器门槛和商品批次ID。AI与auth网络配置仅属于脚本服务，不进入账号分享。验证入口test-qhgy-2048.mjs和check-qhgy-2048-ui.py。

## 2026-11-28 卡册缀果成糕

活动→卡册活动新增“自动缀果成糕”，`activity.actCardCollect.enabledFruitCake`默认false、严格布尔，独立于其他卡册开关。类型、默认、归一化及生成分享schema均须同步，旧分享无字段保留当前选择。脚本HD40按已有果酱制作并补领普通及已解锁豪华进度，费用/次数由当期服务器配置决定；前端不固定120/20、不购买特权。Web API通用存储保持，发布需配套脚本并重启账号。验证入口test-card-album-extras及check-fruit-cake-ui.py，协议与实号验证边界见脚本QHGY_WELFARE_LOGIC_HANDOFF。

## 2026-11-27 御前献珍免费广告品质

`activity.imperialTribute.adRefreshEnabled/adRefreshQualities`默认true/[5]兼容旧版；显式开关只接受布尔true，品质数字1～5可多选、空选不广告。两字段与勾玉刷新独立，广告关闭隐藏品质但保值，进贡关闭禁用广告及品质但保值。默认深度合并前须用prepareImperialTributeQualities处理两套数组及显式广告开关，防止null回退开启/红色；加载、复制、高级JSON及分享均共用，旧分享码缺字段保留接收方值。脚本优先已选广告品质并在组内高品质优先，共享每日三次机会，实际服务端资格为准；前端不维护次数。该规则覆盖历史“广告固定只刷红色”。类型、默认、归一化、分享schema和两端必须配套发布。

## 2026-11-26 双渠道新果与感恩乐颂

两渠道选项分别由脚本当前微信1.0.58/支付宝0.0.93导出生成，均321水果、55花瓶、809果艺、70百果园商品；96果灵/48可种组合与各自旧库一致，不能按同名迁移。10张新增图片两端PNG哈希相同，共享微信来源；旧311张及混合来源清单保持，不能全量跑微信图标同步器覆盖支付宝来源。

感恩乐颂四项hd4812SignEnabled/hd4811TaskRewardEnabled/hd4811DrawEnabled/hd4811GiftEnabled均独立默认false，覆盖类型、默认、normalize和分享schema。购买沿用勾玉确认并依赖庆祝；关闭庆祝保留购买值。测试与协议边界见HD_REWARD_HANDOFF同日节。

## 2026-11-25 个人中心兼容旧邀请接口

`/api/invite/info`旧接口只返回邀请码、推广人数和最近20位`invited_users`，没有`pagination`。ProfilePage不得因缺少分页字段丢弃有效邀请信息；分页为可选，有分页时沿用每页5人及实际总数，无分页时仅显示已返回名单/已加载人数并隐藏翻页，不拿`total_invites`伪造可翻页总数。缺少或非数组名单、HTTP失败仍提示重试并保留旧页。展示恢复只需更新前端；完整名单仍须先部署后端分页。专项为`python tools/check-profile-invite-ui.py`，真实Vue/Ant组件，API及无关子组件隔离。

## 2026-11-25 御前献珍保留勾玉

activity.imperialTribute.jadeReserve默认0（不额外保留），前后端统一0～9999999整数，数字字符串可接受，有限数向下取整并截断，非数值回退0。刷新开启时显示输入，进贡关闭时禁用但保值；仅限制该活动每笔勾玉刷新后的余额。类型、默认、归一化、分享schema同步，旧码无字段保留接收方值，显式0允许覆盖；不能用本地每日计数替代余额门槛。

## 2026-11-25 果漾糖衣

activity.fruitCandy与silkEmbroidery结构一致，领奖/商店开关独立默认false；shop默认提前5分钟、水滴ID2。商品目录以商店行ID1～4表示，不能改成物品ID；HD21协议实际由脚本处理。新增活动字段必须覆盖类型、默认、归一化、activityShopCatalogs和生成的分享schema。ActivityShopSettings固定宽度控件同时限制max-width:100%，避免手机被页面overflow隐藏截断。

## 2026-11-22 分享/导入与多账号覆盖（Git 交付，未部署）

同步修正配置扫描插件的 Windows 文件 URL 路径解析，使用 `fileURLToPath`，避免盘符重复导致构建失败；不改变配置字段或扫描规则。

顶部合并为“分享/导入”，原“保存”按钮保留。默认进入“不同网页账号分享/导入”，可切换原“同网页账号导入”。导入分享码支持当前网页账号下全部游戏账号多选、默认当前号、每页最多50个账号，提供“全选所有账号”“全选本页”和“清空”；搜索覆盖全部账号，翻页或搜索均保留已选项，跨页可累计选择全部账号；用户已明确确认“导入并保存到所选账号”立即保存，不再只应用到编辑器。本节覆盖旧手册中分享导入必须另点保存的说明；普通手动编辑仍需点保存。

每个目标先读取自己的已保存配置，再通过本项目分享适配器合并，只覆盖码中存在且仍支持的字段，保留未分享设置。当前页未保存草稿不作为批量基准，界面提示先保存需要保留的修改。串行写入但不再人为等待11秒；部分失败保留失败项并显示原因，写请求不自动重试，切号/关闭后不继续发送。当前号成功后在关闭弹窗时回读配置；不会自动启停账号。

分享及同号导入使用 `PUT /api/game-accounts/:accountId/setting/import`；原保存仍使用 `/setting`。必须先发布配套后端，再发布前端。无数据库迁移。验证入口：原配置分享回归、`node scripts/test-share-import.mjs`、正式构建；真实Vue/Ant合成页面覆盖320/390/1280px的多选、全选、失败重试和模式切换。未操作真实账号、本次仅交付Git，未部署。

## 2026-11-21 上传兑换码选择开始时间

RedeemUploadDialog增加北京时间开始时间Select，全天=-1，00..23点=0..23，可搜索，默认全天；提交startHour，pending恢复原选择。含义为上传当天该时刻起尝试，过时立即允许，失败后每个下一整点重试，不是每天重复时段；重复不改原时间。管理员列表显示北京时间startAt或全天；手动清理说明更新为自动整点重试之外可提前放行，仍遵守开始时间。脚本每30秒检查保持，发布需三端配套升级、账号子进程重启一次。用户限额、大小写去重、SQL发奖流程不变。

## 2026-11-21 管理员指定码清理失败

RedeemCodeAdmin每条限时码提供“清理失败”，即使该码已有其他成功账号或已奖励也可操作，是否有可清失败由服务端判定。弹窗说明当天明确失败、渠道/大小写范围和无需重启，显示指定码；只POST该行/:id/retry-failed及requestId。每次打开生成新编号，503/超时/畸形结果保留弹窗及同编号，防连点；不能自动创建新编号重试。校验返回目标/编号和汇总计数，正常响应展示已放行/跳过/标记不存在，结果为零也如实显示。不调用发奖API，SQL奖励流水保留，原审计不删除；后续重试结果仍按原日周期更新。

## 2026-11-21 兑换码大小写一致

上传弹窗说明同渠道英文字母大小写不区分、重复不扣次，权威判定在后端。管理员列表由API合并旧大小写记录、归属最早收录者；前端不重新分组或更改来源。SQL奖励详情必须显示实际受奖uploader_user_id，历史奖励人可能与当前组归属不同，不能推断补发；合并尝试的表格key包含原文code，避免同账号/周期的旧大小写记录渲染冲突。单条/批量防重以服务端规范化码锁及全部旧别名SQL为准。

## 2026-11-21 兑换码批量发奖

RedeemCodeAdmin的“批量发放奖励”由一个POST /api/admin/redeem-codes/batch-reward完成，不得在浏览器循环逐码请求或只取当前分页。正文只含每码amount和reason；弹窗明确全部渠道/分页、不受查询限制，同用户多个码累计。已发与资格由后端SQL/审计复核，结果分别展示确认新增/已发跳过/不符合/失败待核对与镜像待同步。批量失败或畸形响应保留输入，不能显示成功；部分失败列出明细，重试由SQL防重。180秒等待不表示服务端取消，不能自动重复发奖。单码入口与原金额冲突语义保留。

## 2026-11-21 兑换码贡献奖励管理

AdminPanel通过redeem_codes模块权限显示RedeemCodeAdmin；只读分页、详情与奖励状态以Web API/SQL为准。前端不自报上传userid/接收userid/管理员id，发奖正文仅amount/reason；后端从持久归属和认证身份确定。游戏奖励明细与网站配额奖励分开展示，失败/未知或管理员来源不能发奖。按钮防连点和禁用仅辅助，SQL码ID唯一约束才是防重依据；503保留原码与金额重试，不能当作未发奖换请求。

## 2026-11-21 用户上传限时兑换码

账号首页悬浮菜单的RedeemUploadDialog提供wechat_douyin（微信／抖音）和alipay（支付宝），每次一个限时码；两渠道共用网站用户30分钟新增额度，重复不占次数。前端冷却仅展示，不禁用重复提交；后端负责权威去重、并发和计次。每次打开读取本用户状态，未完成操作填回原渠道/码；失败保留输入且只由弹窗提示一次，不能将未知回包当成功。沿用统一axios身份/HMAC，正文只含channel/code，不传用户ID或Redis key。后端同步原official/douyin两集合，脚本无需变更；详见后端REDEEM_UPLOAD.md。修改验证tools/check-redeem-upload-ui.py及生产构建，不连接业务Redis。

## 2026-11-20 御前献珍勾玉刷新品质

`activity.imperialTribute.jadeRefreshQualities`为number[]，1绿/2蓝/3紫/4金/5红；默认/缺字段全选兼容旧版，空数组表示不花勾玉，null/非数组归空，合法数字字符串可归一化，去重升序。刷新开关下方复选框可多选，关闭刷新隐藏保值，关闭进贡禁用保值；仅限制付费清冷却，红色免费广告与自然到期提交保持。类型、默认、归一化、分享schema必须同步。加载/账号导入/批量复制先prepareImperialTributeQualities再deepMerge，防止显式坏值回落全选；分享预处理只处理码中存在的字段，旧码缺字段不覆盖接收方当前选择。执行端ActImperialTributeMgr同步过滤并在POST前复核，无新Web API。前后端须配套发布，保存后重启账号。

## 2026-11-20 勾玉礼包与扦插育果

活动 → 卡册活动增加 `activity.actCardCollect.enabledJadeGift/enabledCuttingFruit` 两个独立开关，默认 false、严格布尔，完整接入类型/默认值/归一化/分享schema。礼包采用用户确认的“开启后全部购买”方案，开启弹窗明确按顺序领免费档并购买全部可买勾玉档，直到售罄或余额不足；取消保持关闭。扦插育果领取培养液（最多20份）、浇未完成土地、补领进度及已解锁豪华奖励，默认不额外买水/豪华特权。两项由脚本 WelfareMgr 执行，旧卡册领奖/开包开关独立，无新后端API。

验证类型时需显式执行 `node node_modules/vue-tsc/bin/vue-tsc.js -p tsconfig.app.json --noEmit`。根 tsconfig 为 files:[]/references，现有构建中的普通 vue-tsc 调用不等于检查应用源文件。本轮实际应用检查与修改前隔离副本均为相同52项错误，无新增；正常生产构建和专项/页面验证通过。不得将已有构建成功记录当作全量类型检查通过。

## 2026-11-20 卡册自动开启卡包

活动页卡册增加独立enabledOpenCardPack，路径activity.actCardCollect.enabledOpenCardPack，默认false、严格布尔；旧账号缺字段关闭，保存/分享保留true和false，旧分享码不覆盖当前新字段。现有enabledCardCollect仍只授权任务领奖。自动开启已有1～5星普通卡包，不使用自选卡、不购买。由配套脚本WelfareMgr执行，无新前端API；完整规则见脚本QHGY_WELFARE_LOGIC_HANDOFF同日节。

## 2026-11-19 双渠道水果与配方目录

微信1.0.56、支付宝0.0.91分别同源生成311水果/53花瓶/779果艺，新增海星贝壳51110、橘音泡泡53075、山海·红鲤谣54029及红鲤听澜花瓶5428/配方542801；96果灵/48有效组合的身份与图鉴未变，保持各渠道名称、副果和真实ID。三张新图经两端原生资源哈希相同后共享微信来源，总311图，旧来源清单及三个缺图占位保持。生成和验证沿用既有流程，详见HANDOFF及脚本QHGY_DATABASE_DUMP同日节。

## 2026-11-17 微信1.0.55水果与果灵目录

微信目录由独立TableMgr导出更新为308水果/52花瓶/778果艺、96完整果灵/48有效种植组合。新增星海寄愿52119、杨桃星灯52120、星棱观曜54015、天仪观星花瓶5416与配方541601；星棱观曜12组按当前图鉴生成，210411/210412更新为山竹小屋果灵/杨桃飞机果灵，保留系列title、真实ID与旧选择。支付宝zfb目录保持原字节及210304等渠道差异；三张新水果图与现有共享官方图片哈希一致，复用原图并保留原来源。旧36组测试断言已同步48组；详见HANDOFF及脚本QHGY_DATABASE_DUMP同日节。

## 2026-11-16 支付宝0.0.88果灵目录

同源生成zfb/elfOptions.ts与elfPlantOptions.ts：210411现为【星棱观曜】山竹小屋果灵（副果53011），210412现为【星棱观曜】杨桃飞机果灵（副果53032），两者主果均54015。保留原ID及用户选择，仅跟随官方名称与图鉴更新；完整96果灵、48有效组合不变。微信目录、图片及其余选项保持，下方0.0.87中对应两项名称属于历史快照。来源及原始分片校验见脚本QHGY_DATABASE_DUMP的2026-11-16节。

## 2026-11-14 支付宝0.0.87静态选项与图片

支付宝zfb目录已从独立TableMgr导出更新为308水果/52花瓶/778配方、96完整果灵/48有效种植组合；微信目录仍为305/51/777、36组合，不能混用。当前图鉴新增星棱观曜12组，210411官方名称改为蜜了个猴果灵，所有展示保留【星棱观曜】及真实ID；210304副果51017、蛋白石莓等支付宝渠道差异保持。只按当前图鉴生成可种组合，旧说明不补造。

共享图片仅新增支付宝原生52119/52120/54015，总308张，原305张字节和来源不变；52102/52103/52104保留既有占位。sources.json现同时包含微信与支付宝官方来源，不使用硬编码微信源的同步脚本覆盖支付宝新图。wanyiwan加载兼容只在调试浏览器，本前端无新增字段/API；同日旧“支付宝保持旧库”的记录由本节更新。来源及验证详见HANDOFF和脚本QHGY_DATABASE_DUMP。

## 2026-11-14 种植设置自动买水（授权Git交付，未部署）

种植配置plant.flower新增autoBuyWater=false、buyWaterPreferVoucher=true、buyWaterWithDiamond=false、buyWaterDiamondReserve=500、buyWaterBelow=0；布尔严格归一、数量0～9999999。仅自动种植开启时展示，买水关闭隐藏子项但保留值。百果券优先、勾玉独立授权，购买后保留勾玉，水滴严格低于门槛才买，0不限；需要VIP，仅常规水滴，不含每日特惠。同步类型/默认/归一化/生成分享schema，旧码缺字段保值；Web API通用存储无需变化。脚本ShopMgr独立于商店总开关按300秒检查、POST前复核及直属状态确认，详见脚本docs/QHGY_SHOP_LOGIC_HANDOFF.md。

## 2026-11-14 梦入仙洲领奖开关

活动页新增“梦入仙洲”，activity.hdReward.hd104TaskRewardEnabled/hd100SignEnabled/hd96FundRewardEnabled均默认false、严格布尔、独立于仲夏夜enabled。任务按游戏实际进度领取多档奖励，20006仅领已完成视频次数对应奖励；登录福利按当期天数补领；基金按仙洲积分领取免费及已解锁付费档，不购买或解锁基金。类型/默认/normalize/生成分享schema同步，旧码缺字段保留当前值；Web API通用存储不变。脚本协议、直属确认与MCP来源见qhgy-assistant-master/docs/QHGY_XIANZHOU_HANDOFF.md。本期静态库与11月11日一致，水果/果灵选项及图片无更新。

## 2026-11-12 账密登录具体失败原因与单次提示

AddAccountModal的账号密码login和bind均用handleErrorLocally；全局拦截器仅对精确login/bind路径且ACCOUNT_PASSWORD_业务码的游戏401交给页面，其余网站401继续原处理，网站令牌失效优先判断。页面catch跳过已全局处理的网站401，具体auth原因保留8秒；密码清理、失败不进选服和关闭/换轮隔离保持。安全提示上限400字符，与Web对齐过滤URL/凭据/原包/堆栈；本地网络断开/等待超时有单独文案，不能伪造auth最终结果。配套Web必须更新才能摆脱通用“登录未完成”。验证scripts/test-account-password-login.mjs、test-add-account-channels.mjs及test-account-password-errors-browser.py。

## 2026-11-11 微信1.0.53选项与资源

微信目录已由MCP同源导出更新为305水果/51花瓶/777果艺、305张原生PNG；支付宝仍为独立300/50/774快照，zfb目录不变，不能跨渠道补齐数量。96果灵与36有效种植组合保持；官方旧系列210401～210412展示title同步星棱观曜，保留真实ID与来源，不补造图鉴。生成流程及渠道检查沿用既有脚本，本期新增与验证详见HANDOFF。

## 2026-11-11 普通补库存避开果灵图鉴

个人土地库存模式新增“避开果灵图鉴”，字段 `plant.flower.lowStockAvoidElves` 默认false、仅布尔true开启，其他模式隐藏保值；类型、默认、归一化和生成分享schema保持同步。提示说明主副果双向避让、本轮候选互斥、按原库存优先级继续后续水果、无合适候选暂留空地，实际执行由配套脚本按账号渠道图鉴与当前占地判断。只限普通补库存，不扩展公会土地或主动果灵策略。保存、复制、分享沿原路径；旧分享无字段保留接收方开关。Web API通用存储无需改动。验证扩展原 `scripts/test-low-stock-priority.mjs` 与 `tools/check-low-stock-priority-ui.py`，另跑分享/渠道回归和正式构建。

## 2026-11-07 水果库存品质筛选与组内库存排序

“按品质”增加全部/红/金/紫/蓝/绿单选，默认全部；组内库存从少到多/从多到少，默认从多到少。全部始终按5红→4金→3紫→2蓝→1绿分组，未知品质归0放末组，同库存按itemId/名字稳定排列，零库存保留。仅水果品质页采用新规则，原已培育编号排序、500库存↓培育交集及兼容旧花卉模块保持。

搜索与品质取交集、匹配分母使用当前品质；空结果也保留品质/排序控件。库存更新、搜索清空及切页保留选择，日志换账号沿原组件key重置；复制全部仍取完整快照。EventCardView缓存键包含品质/排序，FruitInventoryGrid复用页签和独立折叠控件/品质标题；映射与选项统一在utils/fruitInventoryQuality.ts并静态导入，不能改变脚本上报或渠道名称。维护库存逻辑/EVT浏览器专项及tools/check-inventory-quality-ui.py正式混淆dist检查。

## 2026-11-07 仲夏夜之梦签到与礼包开关

activity.hdReward.hd3013SignEnabled与hd3013GiftEnabled默认false、严格布尔，必须同时维护defaultConfig/types/normalize和分享schema。七日签到独立于原enabled；勾玉礼包需要enabled与hd3013DrawEnabled，沿用handleDiamondCostSwitchChange确认弹窗，依赖关闭仅禁用不清勾选，后端亦复核。520为放飞进度停购目标，不是清道具或停止放飞；提示不能承诺硬编码价格/每日包数。新增逻辑属于现有配置页与通用setting，MCP是协议取证工具，不新增“MCP配置入口”。本轮实时MCP待重连，脚本协议/配置限制见其活动领奖专项。

## 2026-11-06 支付宝0.0.80独立静态库同步

用户打开wanyiwan果园、完成浏览器加载兼容后，已从支付宝独立TableMgr取得0.0.80新库；zfb目录也更新为300水果、50花瓶、774配方、96果灵、36组合、69兑换及13竞赛类型。仍保留67项渠道名称差异，以及210304副果为暖橙小菊；不能因两库条数相同就合并来源。补齐下方同日“支付宝保持原库”的后续工作，图片沿用当日已验证的共同ID资源，无新API或配置字段。

## 2026-11-06 微信1.0.51静态数据库刷新

其他服目录同源生成300水果、50花瓶、774配方、96果灵、36有效组合、69兑换商品及13竞赛类型。新增12水果/59配方/3花瓶，果灵210707同步官方名称曦光星瓣果果灵，继续显示【巨蟹・汐浪星徊】及真实ID，不补造已退出当前图鉴的种植组合。支付宝未取得新版来源，其独立目录保持不变；双渠道条数可不同，不得拿微信新库覆盖支付宝。

原生图标300张，新增12张来自同一MCP实例subAsync，旧288张内容未变；52102/52103/52104仍用占位。生产混淆/移除console保持开启，实际dist与合成API已验证新选项选择、保存重载、果灵身份、渠道隔离、新图片和1100/390/320布局。没有新增配置字段、接口或业务行为；来源和验证见HANDOFF本日节及脚本QHGY_DATABASE_DUMP。

## 2026-11-02 VIP3 二级代理入口

`src/utils/agentRoles.ts` 与后端明确角色集合保持一致：vip1/vip2/vip3 均属二级代理。导航、`/agent` 路由守卫、代理标签/招纳目标保护、业绩身份卡及管理员旗下提现/报表操作复用判断，不能按角色等级推断或在各页面重新硬编码 vip1/vip2。前端只控制展示，实际权限仍由后端每请求查库验证；VIP3 不自动获得管理员模块，分成仍由后端读取 VIP3 自身配置。专项 `scripts/test-agent-vip3.mjs` 执行实际组件/路由函数并编译相关 SFC，配套后端先发布。

## 2026-11-02 个人土地库存补充优先级

`plant.flower.lowStockPriority` 只接受 `lowest` / `closest`，旧配置缺失及非法值归 `lowest`；只在个人土地库存模式显示，其他模式隐藏保值，不扩展到 `union.land`。`lowest` 先补最低库存，`closest` 仅在库存低于 `lowStockThreshold` 的可种、未排除候选里先补最接近目标者；“快满”指配置的库存目标，不能写成仓库容量。类型、默认值、归一化和生成分享 schema 同步，保存、跨渠道复制与分享复用原路径，旧分享码缺此字段必须保留接收方选择。验证 `scripts/test-low-stock-priority.mjs`、原分享/渠道专项、`tools/check-low-stock-priority-ui.py` 及生产构建；浏览器只使用合成接口。需配套更新果园脚本，无新增 Web API。

## 2026-11-02 抖音重认证短信提交

重认证短信仍调用 `/api/douyin/scan/verify`，同时提交当前弹窗的 sid、code、accountId；后端按重认证 Redis 元数据验证账号，不能靠前端传值授权。该请求使用已有 `handleErrorLocally: true`，错误只由当前弹窗提示，401 保留全局处理；返回前后检查弹窗、sid、账号和完成状态，忽略取消/换码/换号后的旧结果。取消清理会话，子弹窗按 sid 重建，提交中防重复回车，失败保留输入，成功只清空本次提交值。专项 `node scripts/test-douyin-reauth-sms.mjs` 执行实际组件处理函数及 Axios 拦截器，禁止使用真实验证码或认证服务。

## 2026-11-02 支付宝与其他服静态库分离

渠道只认账号表的 platform 数字 1 或字符串 '1' 为支付宝；其余值全部兼容微信库。GameConfigPage/FreeStylePlantingPage 先读 setting 响应顶层 platform，旧API缺字段时按账号ID查询 /list；不得从可编辑/可分享的 setting 推断渠道，也不能沿用上一个账号。渠道确认后才展示表单；切账号、离开页面及旧异步响应由 accountPlatform.ts 版本守卫隔离，分享弹窗随账号重建。

channelCatalog.ts 为水果/花瓶/完整配方/完整果灵/有效种植组合/百果园/竞赛目录的统一入口，支付宝文件在 game-config/zfb/，其他服沿用原文件。options picker、elfPlantRules、normalizeGameConfigSelects 均显式接收 platform；保存、复制到目标角色、分享导入及64地页面使用接收方渠道。保持原始ID、旧无效果灵、顺序、title+ID显示，不按名称迁移。公会商店 club_shop 及36项物品数据相同，现有活动商店显示名也未命中渠道改名，沿用共用目录。

更新库后先运行脚本 npm run export:qhgy-db 和 npm run export:qhgy-db -- --db src/game/config/db/qhgy-database-zfb.json --out export/qhgy-database-zfb，再分别运行前端 node scripts/generate-qhgy-game-config-options.mjs 和带 --channel zfb 的命令；--only-elves/--only-elf-plants 可与渠道合用，禁止把支付宝导出覆盖微信目录。验证 scripts/test-channel-database.mjs、test-elf-plant-selection.mjs、test-config-share.mjs 与生产构建。渠道不写入业务配置或分享schema。库存名称由脚本EVT提供，本次未替换原生图片资源，也未添加动态活动数据抓取。

## 2026-10-31 结算报表下载

管理报表使用现有 Axios、当前管理员 Bearer 和 Blob 下载，禁止把 Token 放入链接或为下载放宽服务端认证。先核验 text/csv 再下载，保留 BOM/服务端文件名并释放对象 URL；批量逐个处理，失败/弹窗关闭/身份或目标变化时停止，保持统一401退出。修改需运行 scripts/test-commission-report.mjs、生产构建和 scripts/test-commission-report-browser.py；浏览器测试只用合成接口。

## 2026-10-31 万圣节水果与果艺静态数据

由脚本当前MCP1.0.50同源导出全量生成288水果、47花瓶、715完整果艺选项。新增恶魔之吻51096、提灯伴游53069、诡园夜笑53070、幽夜奇遇54026，万圣幻夜5426及542601/542602两配方；53014官方新名西瓜萌主及九条关联配方材料名同步，全部旧ID保留。原生图片白名单288项，新增4张来自当前subAsync索引，旧284张内容不变；52102/52103/52104仍为上游缺图并使用占位。1050选项逐项匹配来源、288图片路径/尺寸/大小/SHA256通过，新图已目视检查；96完整果灵及36有效组合保留title/ID和原内容。无新配置字段或Web API变化。

## 2026-10-31 万圣狂想

activity.hdReward新增hd1002SignEnabled/hd1002TaskRewardEnabled/hd1002DrawEnabled/hd1002GiftEnabled，独立默认false、仅接受true。四项为七日福利、任务及68/198/520进度领奖、糖果桶自动捣蛋、勾玉礼包。购买依赖捣蛋并复用勾玉确认，关闭捣蛋保留购买值；用户确认520前依开关购买，达到后停购，已有桶继续使用。当前50勾玉10桶、每日10包，执行端按Info校验。默认/类型/归一化/生成分享schema同步，旧码缺字段保留当前值。配套脚本复用HdRewardMgr的HD1002、Draw2和signRwd，不自动操作幽夜奇遇；无需新增Web API。

## 2026-10-29 全部管理模块授权

用户要求所有管理模块可向subadmin等角色授权；AdminPanel全部页签使用my-admin-panel-permissions返回值，不再对服务器/迁移/域名/活动/配额转移写死isAdminRole。新增独立player_records/login_lock/card_keys等键，旧权限展开由后端负责；前端不能自行给subadmin全量权限。配额设置通过moduleAuthorized传入服务端权限，禁止用username/status判断管理员。

管理页先读取权限，再选择首个允许的页签并加载；保存配置后重取当前权限，撤权时切到剩余页签。管理模块目录由API提供30项，subadmin固定公告在表单禁改，普通user不可选。自定义角色有admin_panel才显示导航。充值统计依赖的总览/月统计由后端兼容statistics/recharge_records/monthly_report三种授权。与qhgy-web API配套发布；回归scripts/test-admin-permissions-browser.py使用生产dist和合成接口。

## 2026-10-29 御前献珍金币与特选优先

activity.imperialTribute新增goldTributeEnabled默认false，只接受true，独立于水果进贡和勾玉刷新。界面为“筹办贡运金币提交”，说明当前30/60/90/120万四档共300万，余额不足或末档完成停止，金额以服务器为准；不使用广告/勾玉/CD。水果提示改为每品质优先足够库存的当期特选，再普通最高库存，红色广告规则不变，旧配置开启tributeEnabled即用新优先级，无额外策略开关。默认/类型/normalize/分享schema同步，旧分享码含御前献珍但无金币键仍保留接收方当前金币开关。26组专项、16组分享、真实页面独立金币保存重载及1100/390/320布局、生产构建通过；执行端细节和真实写响应边界见脚本QHGY_IMPERIAL_TRIBUTE_HANDOFF。

## 2026-10-29 新果、新果艺静态数据

脚本当前TableMgr同源导出生成284水果、46花瓶、713完整果艺选项。新增新绿/晨金/暮紫四叶草、油柑、虎尾兰、红绡玉露、霓裳醉乐、山河映月、贵妃醉酒，配套荔满琼筵521401和华清醉晚542401。51061官方新名广佛手及九条配方材料名同步；全部旧选项ID保留。原生水果图片白名单284项，新增9张取当前MCP subAsync索引，旧275张未变；52102/52103/52104仍缺官方资源并使用占位。全量生成执行果灵title/ID校验，96完整果灵/36种植组合保持原内容，不能因更新回退裸名称或替换旧指定。1043选项逐项来源核对、284图片哈希及新图目视检查通过，无配置字段或Web API变化。

## 2026-10-29 缤纷果趣

activity.actBfgq为独立活动配置：enabled默认false、autoClaimReward默认true、maxMultiple默认100，支持1/5/10/25/100；自动选择已解锁且不超过上限的档位，积分门槛取本期配置。shop独立默认false，提前5分钟、默认百果券1101，可选加速卡1010/随机培育材料1004，尾款转百果券（本期不足20币保留），没有金币商品。ActivityShopSettings尾款提示从目录读取商品名，原其他商店仍显示金币。关闭合成保留倍率/领奖子项并禁用控件，商店仍可开。类型/默认/normalize/schema及保存分享同步，Web API无需改动。手机bfgq-settings标签整行，宽文本选择器复用现有能力。脚本为ActBfgqMgr，真实写回包及物理模拟边界见脚本QHGY_BFGQ_HANDOFF，不能将合成API浏览器测试视作实号验证。

## 2026-10-29 御前献珍

activity.imperialTribute新增taskRewardEnabled/tributeEnabled/jadeRefreshEnabled，均默认false且严格布尔。宫廷委托领奖独立，进贡按品质取已培育最高库存，前三次优先红色并使用服务器广告；勾玉默认关闭，需进贡开启，沿用付费确认，关闭进贡保留子项。免费广告用完后按服务器6小时冷却等待，不能把金币筹办贡运或每日御贡混入该设置。类型/默认/normalize/生成schema同步，旧分享码缺字段保值。手机标签整行；配套ActImperialTributeMgr和协议边界见脚本QHGY_IMPERIAL_TRIBUTE_HANDOFF，Web API无需改动。验证test-imperial-tribute.mjs与tools/check-imperial-tribute-ui.py。

## 2026-10-28 悦果序曲

activity.actCyclicStory沿用旧配置路径，总开关/refreshEnabled/shop.enabled默认false且严格布尔。maxFinshCntPerBatch显示“停止交单积分”，0不限、0–9999999整数，按累计积分而非订单数；达标仍领奖及独立临期兑换。shop默认提前5分钟/水滴5，选项1010/5/1101/2是奖励物品ID，服务端本期决定商品行ID与价格；旧码缺shop保留当前值。种植优先级显示悦果序曲但保留旧键莳花纪闻和原值，0不补种，默认3与脚本对齐。勾玉刷新清CD不换水果，复用确认弹窗；关闭自动交单保留子项，商店独立。新组手机标签整行，ActivityShopSettings可选wide沿用CustomSelect宽文本能力，其余商店默认样式不变。验证scripts/test-cyclic-story.mjs、tools/check-cyclic-story-ui.py与原分享/构建；脚本协议和实号边界见对应QHGY_CYCLIC_STORY_HANDOFF。

## 2026-10-27 重新开放新增账号微信扫码

当前用户要求恢复 `AddAccountModal` 的微信渠道（platform=3）扫码：展示二维码、等待/已扫码/过期/失败状态，复用原 `/wx/qrcode`、`/wx/poll`、`/wx/cancel`、`/bind_wx` 流程。转换教程及处理器守卫仅限抖音（platform=2），覆盖2026-10-08对微信的禁用约定；默认账号密码、0/1/2/3顺序与已有账号重认证保持。浏览器只持短期flow_id，绑定仅传flow_id/server_id，不恢复客户端游戏凭据。渠道及密码专项从实际组件提取转换条件，避免模拟条件仍拦截微信；真实Vue浏览器专项覆盖获取失败重试、过期重扫、选服绑定、返回取消和1280/390/320布局。

## 2026-10-27 果灵系列title/ID必须持续保留

用户要求所有果灵展示统一`【系列title】名称（ID：真实物品ID）`，以区分旧210111摩羯·汐月星帘与新210311甜苹华舞。完整elfOptions（好友）、有效elfPlantOptions（种植）、已选标签、警告和title提示都必须携带身份，不能只改种植下拉。配置值仍只存原ID，不能按同名迁移。旧项明确“当前图鉴未收录有效种植组合”，描述只用于显示旧主副果，不恢复为可种。

后续每次database/前端更新先在脚本执行export-qhgy-database，再执行本仓`node scripts/generate-qhgy-game-config-options.mjs --only-elves`（全量生成也可）；同步两个果灵目录。导出必须有title/titleSource/displayName、bookEntries.title，缺字段或不匹配的title/ID会使生成失败。完整ELVES现在是带身份的显示名，ELF_IDENTITIES保留系列及来源；勿手改生成文件或恢复裸名称。此前同日“完整elfOptions不改”仅保留ID集合与业务范围，标签以本节为准。验证19组指定/16组分享、真实种植及好友页面的1100/390/320布局和生产构建。

## 2026-10-27 指定果灵必须区分有效种植组合

种植选择使用独立elfPlantOptions，由fruit-elves.json的非隐藏、主副果ID完整bookEntries生成；完整96项elfOptions仍供好友偷取，不能用物品存在代替可种图鉴。当前36个有效组合，标签包含主副果和ID；210111与210311虽同名汀南暖熹果灵，当前只有210311可种，不能按同名自动迁移。

normalizeSelectedElvesIds用于加载、保存、复制和分享，保持选择顺序及旧/未知指定；非ID对象只转固定无效占位，不暴露原文。全无效不能删成空数组；空选才启用本周双倍，有指定时只用首个有效项，全无效暂停果灵模式并按原土地策略种植。CustomSelect仅本控件allowEmpty，旧无效项展示警告、禁新选且允许用户主动移除；当前有效旧图鉴ID兼容。页面常驻解释空选/混合/全无效，不把派遣模式当种植规则。配套脚本需同步无效指定诊断；前端本身不判断账号培育状态。

生成器--only-elf-plants只写种植目录，避免重写其他选项；更新静态库后用同源导出重新生成。验证scripts/test-elf-plant-selection.mjs、test-config-share.mjs及tools/check-elf-plant-ui.py；无新字段、分享schema或Web API，原派遣配置不变。

## 2026-10-25 新果与果艺数据同步

配置选项以果园当前静态库分类导出为源：275水果、44花瓶、711完整配方。新增阳光青提/莓飞色舞/火热鱼艇/绮梦星铃/在逃公主与云屿仙堡三配方；53014已改名悠然一夏，相关九配方材料名同步。原生图片白名单现275项，五张新增及53014换图均从当前MCP subAsync索引获取并校验SHA256；52102/52103/52104仍用缺图占位。水果/果艺旧ID、果灵/兑换/竞赛选项不变，无新配置字段或Web API迁移。

## 2026-10-25 绮梦云游活动配置

活动页activity.hdReward新增hd3010SignEnabled、hd3009TaskRewardEnabled、hd3009DrawEnabled、hd3009GiftEnabled，均默认false/严格true，与往期enabled独立。任务项包括每日/广告/总任务奖及68/198/520进度奖；购买复用勾玉确认并依赖筑翼，关闭筑翼只禁用控件、不清购买值。520停止购买，已有晶核仍可筑翼；日限价格以游戏为准。默认/类型/normalize/生成schema同步，旧分享缺字段保留当前值。验证test-wing-activities、check-wing-ui及既有活动/分享回归；后端通用配置无需新增接口。

## 2026-10-24 500库存以下培育切换

水果库存“500库存↓”下增加“全部 / 已培育 / 未培育”二级筛选，默认全部，与库存 < 500、搜索取交集，保留零库存和库存升序；页签及独立折叠模式共用。培育仍仅认原快照的 cultivated:boolean，旧/部分缺失数据提示待同步，不由数量推断。搜索/清空/刷新/切分类保留选择，切账号随组件重建；分类缓存纳入筛选值，搜索分母按当前子集，复制全部保持完整。原六分类和兼容的旧花卉模块不受子筛选影响。维护 test-fruit-inventory-evt、test-evt-browser 的阈值/状态/窄屏验证，无新增接口或轮询。

## 2026-10-23 水果库存全部分类使用图片

最新用户要求覆盖此前“只有已培育显示图片”的范围：水果库存六个分类及独立折叠区全部使用FruitInventoryGrid，传入对应分类label作为无障碍名称；组件按传入items顺序渲染，不统一重排。数量/品质/500上下四视图、培育分类、搜索与全量复制各自沿用既有数据规则，缺cultivated字段的旧快照仍可看四种图片视图；其他模块和旧花卉库存继续原样。验证现有test-fruit-inventory-evt和test-evt-browser。

## 2026-10-23 水果图鉴与培育字段

水果库存的已培育图片图鉴只消费脚本明确的cultivated:boolean，旧/部分快照缺字段则分类待同步；不能从正库存、种子或静态目录猜培育。FruitImage通过src/data/fruit-artwork.json解析同源PNG，使用BASE_URL、懒加载及失败占位，名称和数量始终保留；未知ID不拼URL。图鉴按品质5→1再itemId升序，搜索与复制分别使用筛选结果及完整原始清单；按数量等原四视图仍保持旧排序。资源更新用scripts/sync-fruit-artwork.mjs读取果园MCP静态bundle索引及正式数据库，核对sources.json。验证库存专项及test-evt-browser；其他模块和旧花卉库存不套用果园图片。

## 2026-10-22 角色卡整页回归

角色卡接入公共组件时，模板只能引用本项目实际定义的方法；公会在线状态复用getAccountGameData(account).isOnline。修改需运行scripts/test-account-home-browser.py检查真实首页及生产dist中的账号列表，覆盖在线/离线、缺记录和空列表；构建成功或公共组件独立预览不能替代父组件集成验证。测试只用合成API并拦截外网。

## 2026-10-22 公会原生资源维护

公会图片只由src/data/guild-artwork.json白名单解析；更新需核对本游戏原始配置、图片尺寸、透明遮罩及sources.json校验和，不能从账号字段拼任意URL。果园icon按下划线分隔的三个club_icon行ID解码。图层按原生尺寸相对边框缩放；称号底图须叠加原生名称。缺图保留文字，未知状态不推断入会；资源变更运行test-guild-artwork.mjs并检查手机布局。细节见HANDOFF本日原生资源条目。

## 2026-10-22 扫货好友过滤与公会同步约定

`plant.market.buyFriendEnabled` / `excludeFriendEnabled` 为互斥布尔值，默认均关闭；指定优先处理异常的双开配置。所有扫货策略先叠加好友过滤，两个开关均关闭时仅按商品策略。旧 `buyMode=friend/excludeFriend` 迁到 `all` 加对应开关，原名单保留，不直接改写脚本账号对象。

两个开关移到策略及其商品选项之后、最小上架时长之前；启用任一自动关闭另一个，共用原好友名单。保存、载入、分享导入均支持旧模式迁移，旧分享缺少新字段时保留当前值。

角色卡接入 `AccountGuildSummary.vue` 与 `accountGuild.ts`，展示原生公会名称/编号/等级/称号、人数/容量、财富、公会币和原竞赛次数。未知与未入会单独显示，离线显示“上次同步”；徽章和称号使用本项目guild-artwork静态目录，未知编号或缺图才回退，不套用花园资源编号。复用原账号记录轮询。

## 仓库开材料（2026-10-22）

基础页“仓库道具 → 开材料”沿用花园basic.bag.openMaterials，仅布尔true开启，默认false/旧账号关闭。范围仅随机药剂、肥料、土壤、培育材料和日常宝箱，每60秒每类最多99个，余量后续处理。类型/默认/normalize/生成schema同步，旧分享码缺字段保留接收方值；由果园BagMgr执行，Web API通用JSON存储无需字段更新。页面用tools/check-bag-ui.py合成API回归，不连接真实账号。

## 好友处理（2026-10-22）

种植页plant.friend对应enabled/rejectOnStart/maxFriends/deleteAfterMinutes/deleteOfflineDays，布尔严格true且默认false、数字默认0并归一0~999整数。总开关关闭隐藏但不清子项，旧分享码缺字段保值；类型、默认、normalize和生成schema同步。定时删除仅脚本通过好友，离线清理每日一次，闺蜜保留；文案不能暗示0绕过游戏上限或原有好友也计时。手机组标签独占一行，输入与单位同行。执行端为果园FriendMgr，Web API通用存储无需字段更新。验证test-config-share、tools/check-friend-ui.py及生产构建，界面测试只用合成API。

## 好友市场昵称或ID（2026-10-15）

好友市场friend/excludeFriend共用plant.market.buyFriendNames字符串数组，不另建ID字段；页面标签“好友昵称 / ID”，tags回车添加，可混填完整昵称和好友ID。纯数字由脚本只按UID匹配，非数字按完整昵称（含区服前缀），不要提示数字昵称也能匹配。原归一化、保存/分享schema及Web API通用存储保持；scripts/test-config-share.mjs覆盖混填保存重载/分享和旧码缺字段保值。

## 果园宠物设置（2026-10-15）

宠物继续用basic.feedCat，不能因狗狗文案改字段名或迁移已保存值。原enabled/autoRecall/autoBuyFood/autoFeed/autoStroke默认false保持；新增autoGuide/autoReadLog默认true但显式false保留，受总开关约束，隐藏不清子项。类型、默认、normalize及生成分享schema须同步，旧码缺字段保留接收方当前值。后端通用配置存储无需字段更新。

页面规则以果园脚本PetMgr为准：25级/60秒，1117金币粮100/份日限30、10格缺口，喂食关闭不购粮；心情<85且CD结束才摸，睡眠/外出等待。普通外出不召回，仅处理走失/特殊事件免费分支；清已结算记录不重复领奖。首次教学保存131，无单独saveGuide132。验证scripts/test-config-share.mjs、tools/check-pet-ui.py（本地合成API）及生产构建；仅宠物组移动布局调整，不修改公共表单组件。

## 公会商店（2026-10-12）

union.fmlShop默认关闭，FmlShopSettings复用花园配置交互但目录仅取果园club_shop/item的36种商品。fmlShopRules.js/fmlShopCatalog.json由果园脚本scripts/sync-fml-shop.mjs --frontend-root生成，不能手改为花园币种/商品。商品数组顺序即优先级，库存按道具个数且整组购买；隐藏不清子项，保存/分享/旧码保值复用原通道。五种条件、公会币保留、自动解锁及none/free/paid刷新类型配套维护；真实页面回归tools/check-fml-shop-ui.py只使用本地Vite和合成接口，产物在artifacts/fml-shop-*。

## 延迟收获按当前友情币余额跳过（2026-10-12）

plant.flower和plant.elves分别新增delayedHarvestStopAt500FriendCoin，默认false、归一化仅接受true。普通种植/果灵各自延迟选项下显示“满500友情币停止延迟”：当前余额>=500正常收获，跌破500恢复延迟，不能写成当天累计所得。类型、默认值、归一化、表单和sync-config-share生成schema必须同时维护；旧分享码缺字段保留当前开关，后端通用存储无须改白名单。脚本LandMgr负责实际余额及发送前复核。

## 密码绑定具体原因只提示一次（2026-10-09）

AddAccountModal的账号密码绑定请求使用handleErrorLocally:true，HTTP失败只由页面getSafeAccountPasswordError显示，避免全局Axios拦截器再弹一次。保留后端已归一原因；未知敏感文本继续过滤，普通失败保留票据/选服可重试，BIND_EXPIRED回到登录。网站负责重复绑定校验，脚本已有文件可以更新，不在前端增加本地文件判断。账号密码登录/渠道转换守卫保持。验证test-account-password-login.mjs含实际响应拦截器链和单次错误提示，及渠道专项/生产构建。

## 果园新增账号扫码入口取消（2026-10-08）

历史决定：当时 `AddAccountModal` 的2/3渠道仅展示转换教程并允许返回。2026-10-27用户要求重新开放微信，现只有抖音（2）保留转换教程和处理器守卫，微信（3）以本文件最新约定为准。默认平台0，顺序0/1/2/3；已有账号重验、支付宝与账号密码逻辑保持。离线验证入口 `scripts/test-add-account-channels.mjs`、`test-account-password-login.mjs`、`test-channel-conversion-browser.mjs`，后者可传 `--screenshots DIR`。

# 配置分享维护规范

## 顾客可种也拒绝（2026-09-29）

order.customer.rejectPlantable默认false、严格布尔true，显示为“可种也拒绝”，仅顾客订单enabled及rejectEnabled都开启时显示，隐藏不清空。它依赖自动拒绝：成品不足且制作原料也不足才拒绝，原料够制作仍完成；tooltip须说明两开关关系。复用原默认/类型/归一化/分享schema；旧码缺字段保留当前值。验证scripts/test-customer-reject-plantable.mjs及原分享回归。

## 果香绘色（2026-09-28）

activity.flowerEmbroidery的新开关全部默认false，含unlockSlot，旧cyclicNote不迁移授权。三个守护为orderGuard/customerOrderGuard/artSellGuard，timeRanges首段默认00:00～21:00且严格HH:mm归一；北京时间支持跨午夜。说明须保持：居民任务绕过三类子开关但保留总开关，顾客任务绕过两级执行开关；果艺守护只挡上架，任务独立触发4分钟下架，重新上架仍需autoSellArt。shop独立于enabled，目标为物品ID而非固定商品行，当前售价/数量不在前端猜测。商品目录允许省略amount/price并显示以本期为准；保持丝绣旧标签。用户已取消土地活动优先级，不要加入。改动验证scripts/test-flower-embroidery.mjs和原活动/分享回归。

## 月照团圆（2026-09-24）

`activity.hdReward.hd90TaskRewardEnabled`、`hd90DrawEnabled`、`hd91SignEnabled`三开关默认false，严格布尔归一化且互不依赖；仲夏夜enabled不得禁用它们。同步默认值/类型/normalize及生成分享schema，旧分享码缺字段保留当前值。制作文案按已有印模50/10/1，不能把520次写成制作上限；验证使用scripts/test-moon-reunion-activities.mjs及原活动/分享测试。

## 配额转移（2026-09-24）

- 开关/费率来自服务端，默认关闭，确认金额取preview结果。结果不明保留原UUID，不能换号重发；待确认内容和登录用户隔离。
- 转入/转出方向和分页历史复用PointTransactionHistory，管理查询与个人中心使用同一口径。修改运行test-quota-transfer-browser.mjs，覆盖真实表单提交、断网恢复、窄屏。


## 2026-09-23：EVT v2 迁移

全部 EVT 模块按滚动 24 小时保留，不按 300/2500 条截断。普通文本日志仍保留既有条数限制。不要全量 v-for、JSON 复制整天数据或重读旧浏览器 EVT 缓存。详见 [EVT-MIGRATION.md](EVT-MIGRATION.md)。

- 普通水果延迟收获在自动收获下作为子项，仅自动收获开启时显示，plant.flower.delayedHarvestEnabled默认false、delayedHarvestMinutes默认10（1-999整数），与elves独立，生成果灵的地块只用elves设置。数字输入失焦/保存归一化；新增类型及分享schema同步，旧码缺字段保留当前值。果灵模式达限说明须包含已生成待收数量，不将其混为实际已收获。

- 竞赛 `union.fmlRace.keepProgressTask` 默认false、严格布尔归一化，仅deleteTask开启时显示，隐藏保留；与avoidProgressTask独立，保护公共任务自动删除，不控制本人任务放弃。新增字段同步类型及生成前端分享schema，旧码保留接收方值。

- 果园支付宝 platform=1 已开放，复用 AddAccountModal 扫码及 ScriptConfig/AlipayReauthModal 续期；对应 Web API 使用果园 appId=2021006190692125。不得在控制台打印扫码凭据/完整绑定请求；普通配置 schema 不包含登录认证字段。
- 渠道入口变更须同步 handleNextStep 白名单，并运行 scripts/test-add-account-channels.mjs 验证实际按钮→登录页→二维码请求；不能仅凭选项显示或构建通过认定渠道可用。

- 花/果灵 `plant.elves.clearBeforePlant` 默认 true，仅显式布尔 false 保留等待模式；显示为延迟收获设置下方的“全部铲完种/等待收获完成种”圆点单选，仅自动种果灵开启时显示。文案不能扩大原铲除范围，等待模式按空地逐块补种。沿用原保存/分享归一化，旧码不得改写当前值。
- `plant.friendSteal.friendCoinReserve` 默认0、0-9999整数，仅购买偷取次数开启时显示，隐藏不清空；前后端归一化一致。余额减保留额才可用于购买，配套果园脚本每笔POST前复查；修改运行 check-elves-friend-reserve-ui.mjs 验证真实控件、保存加载及分享兼容。
- 竞赛小号升级或刷新任一开启时，`completeTakenTask` 只在界面禁用，保留原勾选和保存值；两项关闭后恢复普通模式。常规表单和快速设置复用同一模式判断及说明，勿通过清空配置制造互斥。
- 先读 [功能手册](CONFIG_SHARE_MANUAL.md)。前端修改前先拉取。
- 复用现有分享模块、页面配置类型和归一化，禁止复制另一套默认值。
- 前端 core.ts 是本项目协议来源，服务端副本不得单独手改。
- 新增字段同步 GameConfig 类型，特殊类型在 project.json 中明确描述；生成并检查前端 schema。后端已采用通用存储，不再同步其字段白名单；--server-root 只读核对项目元信息，core 协议变化才需要协调后端。
- 百果争鲜autoSelect默认false、selectIndex默认0，0=左侧第一个、1=右侧第二个；实际ID由脚本读取当期区服flower1/flower2。旧selectFlowerId=5301/5302只用于迁移，加载/复制须在deepMerge前执行，分享须在过滤/合并前迁移且不补码中缺失字段。显式新值优先，非法值关闭自动选择，已有选择不切换；保存/新分享清除旧ID。累计点赞奖继续复用autoClaimRewards。此条覆盖09-17固定ID约定。
- 旧码只覆盖存在字段；导入确认后仍由用户核对保存。


## 2026-11-23 分享导入支持未配置字段

- 账号读取接口明确返回成功且 `data` 为 `{}` 时，视为尚未配置，可以导入；接口失败、非对象数据及错误对象仍拒绝保存。
- 有红点或缺少父节点不应阻止分享覆盖。默认配置只用于临时校验/归一化，最终仍按分享字段投影合并到账号原始配置；未分享字段、未知字段和私有字段保留。
- 分享里的 `false`、`0`、空列表即使与页面默认值相同，也必须写入原先缺失的字段。保留现有字段校验、旧码迁移、关联冲突检查和批量失败处理。
- 回归入口：`npm run test:config-share` 已包含 `scripts/test-share-missing-config.mjs`，使用本项目真实适配器和模拟 HTTP 验证缺失节点及实际保存。
