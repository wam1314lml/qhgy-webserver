export type BodyAttributeGroup = { main: number[]; sub: number[] }
export type BodyAttributes = Record<string, BodyAttributeGroup>

export type FmlRaceAcceptRule = { enabled: boolean; minScore: number; maxScore: number }
export type FmlRaceAcceptRules = {
  normal: FmlRaceAcceptRule
  systemUpgrade: FmlRaceAcceptRule
  selfUpgrade: FmlRaceAcceptRule
  otherUpgrade: FmlRaceAcceptRule & { memberMode: 'all' | 'specified' }
}

export interface GameConfig {
  basic: {
    reputation: {
      enabled: boolean
      threshold: number
    }
    reconnectInterval: number
    debug: boolean
    task: {
      daily: boolean
      weekly: boolean
      main: boolean
      story: boolean
      achieve: boolean
    }
    bag: { openMaterials: boolean }
    mail: boolean
    benefit: {
      platformRwd: boolean
      buff: boolean
      box: boolean
      shareRwd: boolean
      antiScamBox: boolean
    }
    sign: {
      daily: boolean
      patch: boolean
    }
    pearl: {
      freePearl: boolean
      autoHire: boolean
      maxHireLevel: number
      maxHireTicketUsage: number
      autoPearlDraw: boolean
      protectEnabled: boolean
      autoBuyHireTicket: boolean
      maxSpendDmd: number
    }
    randomEvent: boolean
    feedCat: {
      enabled: boolean
      autoGuide: boolean
      autoRecall: boolean
      autoBuyFood: boolean
      autoFeed: boolean
      autoStroke: boolean
      autoReadLog: boolean
    }
    shop: {
      videoFreeGift: boolean
      cultivateShop: {
        autoBuy: boolean
        maxSpendGold: number
      }
      floralShop: {
        enabled: boolean
        claimTasks: boolean
        itemIds: number[]
        catalogVersion: string
      }
    }
  }

  plant: {
    cultivate: {
      enabled: boolean
      cultivateQualityEnabled: boolean
      cultivateQualities: number[]
      autoHarvestEnabled: boolean
      videoSpeedUp: boolean
      upgradeEnabled: boolean
      upgradeQualityEnabled: boolean
      upgradeQualities: number[]
      tagetLevel: number
    }
    flower: {
      autoUnlockLand: boolean
      harvestEnabled: boolean
      plantEnabled: boolean
      delayedHarvestEnabled: boolean
      delayedHarvestMinutes: number
      delayedHarvestStopAt500FriendCoin: boolean
      videoSpeedUp: boolean
      useSpeedUpTicket: boolean
      speedUpTicketScenes: Array<'normal' | 'elves'>
      speedUpTicketMode: 'dailyLimit' | 'remainingMinutes'
 | string
      speedUpTicketMinMinutes: number
      speedUpTicketReserve: number
      speedUpTicketMax: number
      autoBuyWater: boolean
      buyWaterPreferVoucher: boolean
      buyWaterWithDiamond: boolean
      buyWaterDiamondReserve: number
      buyWaterBelow: number
      waterThreshold: number
      strictLayout: boolean
      landGroupSize: number
      groupWaterEnabled: boolean
      taskMode: boolean
      taskLogEnabled: boolean
      taskPriorityConfig: Record<string, number>
      plantingMode: 'quality' | 'count' | 'specific' | 'lowStock' | 'freeStyle' | string
      lowStockThreshold: number
      lowStockPriority: 'lowest' | 'closest'
      lowStockAvoidElves: boolean
      freeStyleTemplate: string
      freeStyleList: Array<{
        name: string
        lands: Record<string, number | string>
      }>
      minFlowerLevel: number
      qualities: number[]
      flowerCount: number
      specificFlowerIds: Array<number | string>
      qualityExcludeEnabled: boolean
      qualityExcludeFlowerIds: Array<number | string>
      countExcludeEnabled: boolean
      countExcludeFlowerIds: Array<number | string>
      lowStockExcludeEnabled: boolean
      lowStockExcludeFlowerIds: Array<number | string>
      plantExcludeMigrated: boolean
      /** 兼容脚本端现有的当前模式排除列表。 */
      plantExcludeFlowerIds: Array<number | string>
    }
    friend: {
      enabled: boolean
      rejectOnStart: boolean
      maxFriends: number
      deleteAfterMinutes: number
      deleteOfflineDays: number
    }
    friendSteal: {
      enabled: boolean
      stealElves: boolean
      excludeFriendsEnabled: boolean
      excludedFriendNames: string[]
      onlyStealSpecifiedFriends: boolean
      specifiedFriendNames: string[]
      onlyStealSpecifiedElves: boolean
      specifiedElvesIds: Array<number | string>
      stealMode: 'quality' | 'specific' | 'exclude' | 'excludeCultivating' | string
      stealQualities: number[]
      stealFlowerIds: Array<number | string>
      excludeFlowerIds: Array<number | string>
      buyStealEnabled: boolean
      buyStealCount: number
      friendCoinReserve: number
      noStealEnabled: boolean
      noStealStart: string
      noStealEnd: string
      lateNightConsumeEnabled: boolean
    }
    elves: {
      enabled: boolean
      selectedElvesIds: Array<number | string>
      plantStartTime: string
      delayedHarvestEnabled: boolean
      delayedHarvestMinutes: number
      delayedHarvestStopAt500FriendCoin: boolean
      clearBeforePlant: boolean
      requestAid: boolean
      recvAid: boolean
      helpFrd: boolean
      helpFrdMode: 'limit3'
      dispatch: boolean
      dispatchMode: 'doubleFirst' | 'doubleOnly'
      dispatchCount: number
      speedUpDispatch: boolean
      recvDispatch: boolean
      recvPass: boolean
      recvPassTask: boolean
      recvFlowerPass: boolean
      recvFlowerPassTask: boolean
    }
    water: {
      enabled: boolean
      timedEnabled: boolean
      minWaterThreshold: number
      forceCollectEnabled: boolean
      forceCollectTime: string
    }
    artSell: {
      autoSellArt: boolean
      makeWhenInsufficient: boolean
      artSellMode: 'vase' | 'full' | string
      specifiedArts: Array<number | string>
      specifiedArtsFull: Array<number | string>
      flowerArtPerRack: number
      rackAutoRefresh: boolean
      autoUnlockStand: boolean
      recvArtCreateRwd: boolean
      recvCollectRwd: boolean
      artFirstMake: boolean
      stockFirst: boolean
    }
    market: {
      autoUnlockShelf: boolean
      putEnabled: boolean
      putMode: 'inventory' | 'specific' | string
      specificFlowerIds: Array<number | string>
      maxSell: number
      priceIndex: number
      putFlowerPassword: string
      autoBuyPutCount: boolean
      buyPutCount: number
      autoBuyFromFriend: boolean
      buyMode: 'all' | 'specific' | 'quality' | 'exclude' | 'friend' | 'excludeFriend' | 'uncultivated' | string
      buySpecificFlowerIds: Array<number | string>
      buyQualities: number[]
      excludeFlowerIds: Array<number | string>
      buyFriendEnabled: boolean
      excludeFriendEnabled: boolean
      buyFriendNames: string[]
      minPutTimeDiff: number
    }
  }

  order: {
    resident: {
      normalEnabled: boolean
      satinEnabled: boolean
      decorateEnabled: boolean
      normalMaxNum: number
      satinMaxNum: number
      decorateMaxNum: number
      timedEnabled: boolean
      startTime: string
      endTime: string
      qualities: number[]
    }
    customer: {
      enabled: boolean
      floralCoinEnabled: boolean
      floralCoinCount: 1 | 2 | 3
      floralCoinTimedEnabled: boolean
      floralCoinStartTime: string
      floralCoinEndTime: string
      rejectEnabled: boolean
      rejectPlantable: boolean
      keepGoldTicketOrder: boolean
      rejectUnmakeableGoldTicketOrder: boolean
      customerMaxNum: number
    }
    palace: {
      enabled: boolean
      qualities: number[]
      ignoreQuality: boolean
      diamondRefresh: boolean
    }
    team: {
      enabled: boolean
      oneMore: boolean
      submitOnlyCultivatedFlowers: boolean
      teamMode: 'quality' | 'exclude'
      qualities: number[]
      excludeFlowerIds: Array<number | string>
      reserveStock: number
    }
  }

  union: {
    fmlShop: import('./fmlShopRules').FmlShopConfig
    redBag: { enabled: boolean }
    land: {
      harvest: boolean
      autoPlant: boolean
      plantMode: 'quality' | 'specific' | 'lowStock' | string
      flowers: number[]
      qualityStrategy: 'level' | 'lowStock'
      qualityLowStockThreshold: number
      specificFlowerIds: Array<number | string>
      maxFlowerLevel: number
      lowStockThreshold: number
      lowStockPlantAllSame: boolean
      lowStockWaitHarvest: boolean
      lowStockWaitMinutes: number
      lowStockSpecificEnabled: boolean
      lowStockSpecificFlowerIds: Array<number | string>
      excludeEnabled: boolean
      excludeFlowerIds: Array<number | string>
    }
    build: {
      free: boolean
      gld: boolean
      dmd: boolean
    }
    flower: {
      share: boolean
      shareMode: 'quality' | 'specific' | string
      shareQualities: number[]
      shareFlowerIds: Array<number | string>
      take: boolean
      takeMode: 'quality' | 'specific' | string
      takeQualities: number[]
      takeFlowerIds: Array<number | string>
    }
    fmlRace: {
      enabled: boolean
      autoBuyTaskCount: boolean
      buyTaskLimit: number
      buyTaskDiamondReserve: number
      autoEnableModules: boolean
      useSpeedUpTicketInTask: boolean
      preSpeedUpTicketInTask: boolean
      acceptRules: FmlRaceAcceptRules
      completeTakenTask: boolean
      avoidProgressTask: boolean
      specifiedUpgradePlayers: string[]
      harvestTaskFlowerFilterEnabled: boolean
      harvestTaskFlowerIds: Array<number | string>
      taskTypePriority: Record<string, number>
      upgradeTask: boolean
      deleteTask: boolean
      deleteTaskMaxScore: number
      keepProgressTask: boolean
      keepSystemUpgrade: boolean
      keepPlayerUpgrade: boolean
      deleteUnclaimedTask: boolean
      deleteUnclaimedMinutes: number
      deleteSpecifiedFlowerTask: boolean
      deleteSpecifiedFlowerIds: Array<number | string>
      smallAccountExclusiveEnabled: boolean
      onlyDiamondUpgradeTask: boolean
      diamondRefreshTask: boolean
      diamondRefreshType: 1 | 2 | 3
      diamondRefreshBelowScore: number
      diamondRefreshTargetScore: number
      minDiamondUpgradeScore: number
      harvestUpgradeRefine: boolean
      harvestUpgradeFlowerIds: Array<number | string>
      diamondUpgradeReserve: number
    }
    redPacket: {
      enabled: boolean
    }
    fmlForest: {
      enabled: boolean
    }
  }

  activity: {
    fmlRace: {
      enabled: boolean
    }
    actFmlRedEnvelope: {
      enabled: boolean
    }
    cyclicNote: {
      enabled: boolean
      unlockSlot: boolean
      autoEnableModules: boolean
      orderGuard: {
        enabled: boolean
        timeRanges: Array<{ start: string; end: string }>
      }
    }
    imperialTribute: {
      taskRewardEnabled: boolean
      tributeEnabled: boolean
      goldTributeEnabled: boolean
      adRefreshEnabled: boolean
      adRefreshQualities: number[]
      jadeRefreshEnabled: boolean
      jadeRefreshQualities: number[]
      jadeReserve: number
    }
    actCyclicStory: {
      enabled: boolean
      refreshEnabled: boolean
      maxFinshCntPerBatch: number
      shop: import('./activityShop').ActivityShopConfig
    }
    actBfgq: {
      enabled: boolean
      autoClaimReward: boolean
      maxMultiple: number
      shop: import('./activityShop').ActivityShopConfig
    }
    actGame2048: {
      enabled: boolean
      autoClaimEnergy: boolean
      maxMultiple: number
      shop: import('./activityShop').ActivityShopConfig
    }
    fishMerge: {
      enabled: boolean
      showResult: boolean
      autoRestart: boolean
    }
    magicBubble: {
      enabled: boolean
    }
    fishFun: {
      enabled: boolean
      showResult: boolean
      autoRestart: boolean
      autoClaimEnergy: boolean
      speed: number
    }
    actElim: {
      enabled: boolean
      autoClaimEnergy: boolean
      customScoreEnabled: false
      scoreMode: 'normal' | 'extreme'
      speed: number
    }
    zooGameElim: {
      enabled: boolean
    }
    lanternFestival: {
      enabled: boolean
    }
    actDessert: {
      enabled: boolean
      autoClaimEnergy: boolean
      useItems: boolean
      openBox: boolean
      speed: number
    }
    actMerge2: {
      enabled: boolean
      autoClaimEnergy: boolean
      speed: number
    }
    actSpool: {
      enabled: boolean
      autoClaimReward: boolean
      openBox: boolean
      autoRestart: boolean
      speed: number
    }
    actDuanWu: {
      enabled: boolean
      autoSign: boolean
      autoOpenBox: boolean
      giftBuy: boolean
    }
    redPacket: {
      enabled: boolean
    }
    recvLuck: {
      enabled: boolean
    }
    yzCall: {
      enabled: boolean
    }
    actJYCALL: {
      enabled: boolean
      recvBoxes: boolean
    }
    moneyTree: {
      enabled: boolean
    }
    actHoney: {
      enabled: boolean
    }
    actCardCollect: {
      enabledCardCollect: boolean
      enabledOpenCardPack: boolean
      enabledJadeGift: boolean
      enabledCuttingFruit: boolean
      enabledFruitCake: boolean
      enabledSmoke: boolean
    }
    winterLegend: {
      signEnabled: boolean
      taskRewardEnabled: boolean
      openSockEnabled: boolean
      buyGiftEnabled: boolean
      starDrawEnabled: boolean
    }
    sweetOrchard: {
      pickEnabled: boolean
      rewardEnabled: boolean
    }
    redPacketRain: {
      enabled: boolean
      shareEnabled: boolean
    }
    goodLuckCall: {
      playEnabled: boolean
      signEnabled: boolean
      boxRewardEnabled: boolean
      shopEnabled: boolean
      shopItemIds: number[]
      shopClearBeforeEndMinutes: number
    }
    actMonopoly: {
      signEnabled: boolean
      taskRewardEnabled: boolean
      friendHelpEnabled: boolean
      diceEnabled: boolean
      rainbowDiceEnabled: boolean
      rainbowTargetTypes: number[]
      donateEnabled: boolean
      roundRewardEnabled: boolean
      fundRewardEnabled: boolean
      openGoldBoxEnabled: boolean
      openSilverBoxEnabled: boolean
      silverBoxJadeReserve: number
      shopEnabled: boolean
      shopItemIds: number[]
      shopClearBeforeEndMinutes: number
    }
    centenary: {
      signEnabled: boolean
      taskRewardEnabled: boolean
      drawEnabled: boolean
      rewardEnabled: boolean
      shopEnabled: boolean
      shopItemIds: number[]
    }
    hdReward: {
      enabled: boolean
      hd3013DrawEnabled: boolean
      hd3013SignEnabled: boolean
      hd3013GiftEnabled: boolean
      hd90TaskRewardEnabled: boolean
      hd90DrawEnabled: boolean
      hd91SignEnabled: boolean
      hd42SignEnabled: boolean
      hd44TaskRewardEnabled: boolean
      hd44GiftEnabled: boolean
      hd3010SignEnabled: boolean
      hd3009TaskRewardEnabled: boolean
      hd3009DrawEnabled: boolean
      hd3009GiftEnabled: boolean
      hd4812SignEnabled: boolean
      hd4811TaskRewardEnabled: boolean
      hd4811DrawEnabled: boolean
      hd4811GiftEnabled: boolean
      hd6009SignEnabled: boolean
      hd6008TaskRewardEnabled: boolean
      hd6008DrawEnabled: boolean
      hd6008GiftEnabled: boolean
      hd1002SignEnabled: boolean
      hd1002TaskRewardEnabled: boolean
      hd1002DrawEnabled: boolean
      hd1002GiftEnabled: boolean
      hd104TaskRewardEnabled: boolean
      hd100SignEnabled: boolean
      hd96FundRewardEnabled: boolean
    }
    flowerCompete: {
      autoSelect: boolean
      selectIndex: number // 0=左侧第一个，1=右侧第二个
      autoLike: boolean
      autoClaimRewards: boolean
    }
    flowerEmbroidery: {
      enabled: boolean
      refreshEnabled: boolean
      unlockSlot: boolean
      orderGuard: { enabled: boolean; timeRanges: Array<{ start: string; end: string }> }
      customerOrderGuard: { enabled: boolean; timeRanges: Array<{ start: string; end: string }> }
      artSellGuard: { enabled: boolean; timeRanges: Array<{ start: string; end: string }> }
      shop: { enabled: boolean; beforeEndMinutes: number; shopItemId: number }
    }
    silkEmbroidery: {
      enabled: boolean
      shop: { enabled: boolean; beforeEndMinutes: number; shopItemId: number }
    }
    fruitCandy: {
      enabled: boolean
      shop: { enabled: boolean; beforeEndMinutes: number; shopItemId: number }
    }
    actAnniv26Star: {
      enabled: boolean
      lightStarsEnabled: boolean
    }
    actTwinFlight: {
      enabled: boolean
    }
  }
}
