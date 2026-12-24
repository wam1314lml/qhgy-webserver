<template>
  <section class="account-guild" :class="{ 'is-empty': guild.status !== 'joined' }" aria-label="公会信息">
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

const props = defineProps<{ record?: unknown; online?: boolean; race?: { usedTaskNum?: number; totalTaskNum?: number } }>()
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
  .account-guild{gap:6px;min-height:48px;padding:6px 8px}
  .guild-avatar{width:26px;height:26px}
  .guild-avatar-fallback{width:24px;height:24px;font-size:11.5px}
  .guild-name{font-size:12px;line-height:16px}
  .guild-level{min-width:15px;height:15px;font-size:9.5px}
  .guild-title-badge{width:56px;height:18px}
  .guild-title-badge>span{font-size:8px}
  .guild-metrics{gap:5px}
  .guild-metrics>span{font-size:10.5px;gap:2px}
  .guild-metrics img{width:12.5px;height:12.5px}
  .guild-member-icon{width:12px;height:12px}
  .guild-race{padding:2px 6.5px;font-size:10.5px}
}
</style>
