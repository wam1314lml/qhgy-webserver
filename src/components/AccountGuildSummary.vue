<template>
  <section
    v-if="props.compact"
    class="account-guild is-compact"
    aria-label="公会信息"
  >
    <template v-if="guild.status === 'joined'">
      <div class="guild-header">
        <div class="guild-avatar" role="img" aria-label="公会徽章">
          <template v-if="art.avatar && !avatarFailed">
            <img class="guild-avatar-bg" :src="art.avatar.background" :style="art.avatar.backgroundStyle" alt="" @error="avatarFailed = true" />
            <img :src="art.avatar.texture" :style="art.avatar.textureStyle" alt="" @error="avatarFailed = true" />
            <img :src="art.avatar.icon" :style="art.avatar.iconStyle" alt="" @error="avatarFailed = true" />
            <img class="guild-avatar-mask-check" :src="art.avatar.mask" alt="" @error="avatarFailed = true" />
          </template>
          <span v-else class="guild-avatar-fallback">会</span>
        </div>
        <div class="guild-identity">
          <div class="guild-name-row">
            <a-tooltip :title="guild.name || '名称待同步'" :trigger="['hover', 'click']">
              <strong class="guild-name" tabindex="0">{{ guild.name || '名称待同步' }}</strong>
            </a-tooltip>
            <span v-if="guild.level !== null" class="guild-level" :aria-label="`公会${guild.level}级`">
              <b>{{ guild.level }}</b>
            </span>
            <span v-if="art.title?.src && !titleFailed" class="guild-title-badge" :aria-label="art.title.name" :title="art.title.name">
              <img :src="art.title.src" alt="" @error="titleFailed = true" />
              <span :style="{ color: art.title.color, textShadow: `0 1px 1px ${art.title.outline}, 1px 0 1px ${art.title.outline}, -1px 0 1px ${art.title.outline}, 0 -1px 1px ${art.title.outline}` }">{{ art.title.name }}</span>
            </span>
            <span v-else-if="art.title?.name || guild.titleName" class="guild-title-text">{{ art.title?.name || guild.titleName }}</span>
          </div>
          <div class="guild-id">ID {{ guild.id || '—' }}<span v-if="!online" class="guild-snapshot">上次同步</span></div>
        </div>
      </div>
    </template>
    <div v-else class="guild-empty"><span class="guild-empty-mark">会</span>{{ guild.status === 'not_joined' ? '尚未加入公会' : '公会信息待同步' }}</div>
    <div class="guild-stats">
      <template v-if="guild.status === 'joined'">
        <a-tooltip :title="`成员人数 / 容量：${guildNumber(guild.members)} / ${guildNumber(guild.capacity)}`" :trigger="['hover', 'click']">
          <span tabindex="0" aria-label="成员人数"><small>人数</small>{{ guildNumber(guild.members) }}/{{ guildNumber(guild.capacity) }}</span>
        </a-tooltip>
        <a-tooltip :title="`公会财富：${guildNumber(guild.wealth)}`" :trigger="['hover', 'click']">
          <span tabindex="0" aria-label="公会财富"><small>财富</small>{{ guildWealth(guild.wealth) }}</span>
        </a-tooltip>
        <a-tooltip :title="`公会币：${guildNumber(guild.guildCoin)}`" :trigger="['hover', 'click']">
          <span tabindex="0" aria-label="公会币"><small>公会币</small>{{ guildNumber(guild.guildCoin) }}</span>
        </a-tooltip>
      </template>
      <a-tooltip :title="`公会竞赛：${raceCount}`" :trigger="['hover', 'click']">
        <span class="guild-race" tabindex="0" aria-label="公会竞赛"><small>竞赛</small><b>{{ raceCount }}</b></span>
      </a-tooltip>
    </div>
  </section>

  <section v-else class="account-guild" :class="{ 'is-empty': guild.status !== 'joined' }" aria-label="公会信息">
    <div class="guild-avatar" role="img" aria-label="公会徽章">
      <template v-if="guild.status === 'joined' && art.avatar && !avatarFailed">
        <img class="guild-avatar-bg" :src="art.avatar.background" :style="art.avatar.backgroundStyle" alt="" @error="avatarFailed = true" />
        <img :src="art.avatar.texture" :style="art.avatar.textureStyle" alt="" @error="avatarFailed = true" />
        <img :src="art.avatar.icon" :style="art.avatar.iconStyle" alt="" @error="avatarFailed = true" />
        <img class="guild-avatar-mask-check" :src="art.avatar.mask" alt="" @error="avatarFailed = true" />
      </template>
      <span v-else class="guild-avatar-fallback">会</span>
    </div>

    <div class="guild-main">
      <template v-if="guild.status === 'joined'">
        <div class="guild-name-row">
          <a-tooltip :title="`${guild.name || '名称待同步'}${guild.id ? ` · ID ${guild.id}` : ''}`" :trigger="['hover', 'click']">
            <strong class="guild-name" tabindex="0">{{ guild.name || '名称待同步' }}</strong>
          </a-tooltip>
          <span v-if="guild.level !== null" class="guild-level" :aria-label="`公会${guild.level}级`">
            <b>{{ guild.level }}</b>
          </span>
          <span v-if="art.title?.src && !titleFailed" class="guild-title-badge" :aria-label="art.title.name" :title="art.title.name">
            <img :src="art.title.src" alt="" @error="titleFailed = true" />
            <span :style="{ color: art.title.color, textShadow: `0 1px 1px ${art.title.outline}, 1px 0 1px ${art.title.outline}, -1px 0 1px ${art.title.outline}, 0 -1px 1px ${art.title.outline}` }">{{ art.title.name }}</span>
          </span>
          <span v-else-if="art.title?.name || guild.titleName" class="guild-title-text">{{ art.title?.name || guild.titleName }}</span>
          <span v-if="!online" class="guild-snapshot">上次同步</span>
        </div>
        <div class="guild-metrics">
          <a-tooltip :title="`成员人数 / 容量：${guildNumber(guild.members)} / ${guildNumber(guild.capacity)}`" :trigger="['hover', 'click']">
            <span tabindex="0" aria-label="成员人数">
              <svg class="guild-member-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="5.2" r="2.7" stroke="currentColor" stroke-width="1.35" />
                <path d="M3.2 13.3c.6-2.4 2.3-3.7 4.8-3.7s4.2 1.3 4.8 3.7" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
              </svg>
              <span>{{ guildNumber(guild.members) }}/{{ guildNumber(guild.capacity) }}</span>
            </span>
          </a-tooltip>
          <a-tooltip :title="`公会财富：${guildNumber(guild.wealth)}`" :trigger="['hover', 'click']">
            <span tabindex="0" aria-label="公会财富">
              <img v-if="!broken.has(wealthIcon)" :src="wealthIcon" alt="" @error="broken.add(wealthIcon)" />
              <small v-else>财富</small>
              <span>{{ guildWealth(guild.wealth) }}</span>
            </span>
          </a-tooltip>
          <a-tooltip :title="`公会币：${guildNumber(guild.guildCoin)}`" :trigger="['hover', 'click']">
            <span tabindex="0" aria-label="公会币">
              <img v-if="!broken.has(coinIcon)" :src="coinIcon" alt="" @error="broken.add(coinIcon)" />
              <small v-else>公会币</small>
              <span>{{ guildNumber(guild.guildCoin) }}</span>
            </span>
          </a-tooltip>
        </div>
      </template>

      <div v-else class="guild-empty-text">
        <span>{{ guild.status === 'not_joined' ? '尚未加入公会' : '公会信息待同步' }}</span>
      </div>
    </div>

    <a-tooltip :title="`公会竞赛：${raceCount}`" :trigger="['hover', 'click']">
      <span class="guild-race" tabindex="0" aria-label="公会竞赛"><small>竞赛</small><b>{{ raceCount }}</b></span>
    </a-tooltip>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { accountGuild, guildArtwork, guildNumber, guildWealth } from '../utils/accountGuild'

const props = defineProps<{
  record?: unknown
  online?: boolean
  race?: { usedTaskNum?: number; totalTaskNum?: number }
  compact?: boolean
}>()
const guild = computed(() => accountGuild(props.record))
const raceCount = computed(() => `${props.race?.usedTaskNum ?? 0}/${props.race?.totalTaskNum ?? 0}`)
const art = computed(() => guildArtwork(guild.value))
const wealthIcon = '/game-items/qhgy/11.png'
const coinIcon = '/game-items/qhgy/12.png'
const avatarFailed = ref(false)
const titleFailed = ref(false)
const broken = reactive(new Set<string>())

watch(() => [guild.value.id, guild.value.icon], () => { avatarFailed.value = false })
watch(() => [guild.value.id, guild.value.titleId], () => { titleFailed.value = false })
</script>

<style scoped>
.account-guild{container-type:inline-size;display:flex;align-items:center;gap:8px;min-width:0;min-height:52px;box-sizing:border-box;margin:0 0 7px;padding:7px 9px;border:1px solid rgba(188,170,138,.28);border-radius:12px;background:linear-gradient(120deg,#f3f9f6 0%,#fbf9f4 100%);color:#243e36}
.guild-avatar{position:relative;flex:none;width:30px;height:30px;display:grid;place-items:center}
.guild-avatar img{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);object-fit:contain}
.guild-avatar-bg{mask-size:contain;mask-position:center;mask-repeat:no-repeat;mask-mode:alpha}
.guild-avatar-mask-check{visibility:hidden}
.guild-avatar-fallback{width:28px;height:28px;display:grid;place-items:center;font-size:12.5px;font-weight:700;color:#9c7a45;background:#f4ebd8;border-radius:8px}
.guild-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2.5px}
.guild-name-row{display:flex;align-items:center;gap:4px;min-width:0}
.guild-name{font-size:13px;line-height:18px;font-weight:700;color:#243e36;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;cursor:default}
.guild-level{display:inline-grid;place-items:center;flex:none;min-width:17px;height:17px;padding:0 4px;border-radius:6px;background:linear-gradient(180deg,#fff3c4 0%,#f8d477 100%);border:1px solid #e2ae42;color:#9a5d10;font-size:10px;line-height:1;font-variant-numeric:tabular-nums}
.guild-level b{font-weight:700}
.guild-title-badge{position:relative;display:inline-grid;place-items:center;width:68px;height:22px;flex:none}
.guild-title-badge img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.guild-title-badge>span{position:relative;margin-left:16%;max-width:78%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:9px;font-weight:700;line-height:13px}
.guild-title-text{flex:none;font-size:10px;padding:1px 5px;border-radius:4px;background:#efe5fa;color:#76569d;white-space:nowrap}
.guild-snapshot{flex:none;font-size:10.5px;line-height:15px;color:#8395a4;white-space:nowrap}
.guild-metrics{display:flex;align-items:center;gap:7px;min-width:0;font-variant-numeric:tabular-nums;overflow:hidden}
.guild-metrics>span{display:inline-flex;align-items:center;gap:3px;font-size:11.5px;line-height:16px;color:#556e66;white-space:nowrap;min-width:0;cursor:default}
.guild-metrics img{width:14px;height:14px;object-fit:contain;flex:none}
.guild-member-icon{width:13.5px;height:13.5px;color:#d08a38;flex:none}
.guild-metrics small{font-size:10.5px;color:#6e857d}
.guild-race{flex:none;margin-left:auto;display:inline-flex;align-items:center;gap:2.5px;padding:2.5px 8px;border-radius:999px;background:rgba(255,255,255,.9);border:1px solid rgba(59,139,104,.24);font-size:11px;line-height:16px;color:#226d4e;white-space:nowrap;font-variant-numeric:tabular-nums;cursor:default}
.guild-race small{font-size:10.5px;color:#3c7e62}
.guild-race b{font-weight:700;color:#1b6346}
.guild-empty-text{font-size:12px;line-height:18px;color:#6e857d;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@container (max-width: 292px) {
  .account-guild:not(.is-compact){gap:6px;min-height:48px;padding:6px 8px}
  .account-guild:not(.is-compact) .guild-avatar{width:26px;height:26px}
  .account-guild:not(.is-compact) .guild-avatar-fallback{width:24px;height:24px;font-size:11.5px}
  .account-guild:not(.is-compact) .guild-name{font-size:12px;line-height:16px}
  .account-guild:not(.is-compact) .guild-level{min-width:15px;height:15px;font-size:9.5px}
  .account-guild:not(.is-compact) .guild-title-badge{width:56px;height:18px}
  .account-guild:not(.is-compact) .guild-title-badge>span{font-size:8px}
  .account-guild:not(.is-compact) .guild-metrics{gap:5px}
  .account-guild:not(.is-compact) .guild-metrics>span{font-size:10.5px;gap:2px}
  .account-guild:not(.is-compact) .guild-metrics img{width:12.5px;height:12.5px}
  .account-guild:not(.is-compact) .guild-member-icon{width:12px;height:12px}
  .account-guild:not(.is-compact) .guild-race{padding:2px 6.5px;font-size:10.5px}
}

/* 简洁模式：还原旧版公会卡片样式 */
.account-guild.is-compact{container-type:normal;display:block;min-width:0;min-height:0;margin:8px 0 6px;padding:7px 9px;border:1px solid #e4dfce;border-radius:10px;background:linear-gradient(110deg,#edf7ff,#f7fbfe);color:#19375c}
.account-guild.is-compact .guild-header{display:flex;align-items:center;gap:8px;width:fit-content;max-width:100%;margin:0 auto}
.account-guild.is-compact .guild-identity{min-width:0;flex:0 1 auto}
.account-guild.is-compact .guild-name-row{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:3px}
.account-guild.is-compact .guild-name{font-size:12px;line-height:20px;font-weight:650;color:#19375c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;max-width:100%;cursor:default}
.account-guild.is-compact .guild-id{font-size:10px;line-height:15px;color:#6b8297;overflow-wrap:anywhere}
.account-guild.is-compact .guild-snapshot{margin-left:8px;font-size:10px;line-height:15px;color:#8395a4}
.account-guild.is-compact .guild-avatar{position:relative;flex:none;width:36px;height:36px;display:grid;place-items:center}
.account-guild.is-compact .guild-avatar img{position:absolute;inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);object-fit:contain}
.account-guild.is-compact .guild-avatar-fallback{width:auto;height:auto;font-size:18px;font-weight:400;color:#a48b61;background:#f5efde;border-radius:10px;padding:2px 7px}
.account-guild.is-compact .guild-level{position:relative;display:inline-grid;place-items:center;flex:none;min-width:18px;width:18px;height:21px;padding:0;border:0;border-radius:0;background:transparent;color:#a26718;font-size:10px}
.account-guild.is-compact .guild-level b{position:relative}
.account-guild.is-compact .guild-title-badge{position:relative;display:inline-grid;place-items:center;width:100px;height:38px;flex:none}
.account-guild.is-compact .guild-title-badge img{position:absolute;width:100%;height:100%;object-fit:contain}
.account-guild.is-compact .guild-title-badge>span{position:relative;margin-left:18%;max-width:78%;white-space:nowrap;font-size:10px;font-weight:600;line-height:16px}
.account-guild.is-compact .guild-title-text{font-size:10px;padding:1px 5px;border-radius:4px;background:#efe5fa;color:#76569d}
.account-guild.is-compact .guild-stats{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:5px 8px;margin-top:5px;font-variant-numeric:tabular-nums}
.account-guild.is-compact .guild-stats>span{display:inline-flex;align-items:center;gap:4px;font-size:11px;line-height:18px;min-width:0;overflow-wrap:anywhere;cursor:default}
.account-guild.is-compact .guild-stats small{font-size:10px;color:#708698}
.account-guild.is-compact .guild-race{margin-left:auto;padding:0;border:0;border-radius:0;background:transparent;color:#19375c;font-size:11px;line-height:18px;gap:4px}
.account-guild.is-compact .guild-race small{font-size:10px;color:#708698}
.account-guild.is-compact .guild-race b{font-weight:600;color:#19375c}
.account-guild.is-compact .guild-empty{display:flex;align-items:center;gap:6px;color:#708698;font-size:11px;line-height:20px}
.account-guild.is-compact .guild-empty-mark{font-size:10px;color:#9a8567;border:1px solid #dbc9ae;border-radius:5px;padding:0 3px;line-height:15px}
</style>
