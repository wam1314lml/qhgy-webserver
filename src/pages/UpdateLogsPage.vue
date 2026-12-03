<template>
  <div class="changelog-page">
    <div class="changelog-bg" aria-hidden="true"></div>
    <div class="changelog-shell">
      <div class="changelog-topbar">
        <button type="button" class="changelog-back-btn" @click="goBack">
          <ArrowLeftOutlined />
          <span>返回首页</span>
        </button>
      </div>

      <header class="changelog-header">
        <div class="changelog-eyebrow">奇幻果园 · 更新记</div>
        <h1 class="changelog-title">更新记录</h1>
        <p class="changelog-subtitle">记录每次功能新增、玩法优化与问题修复；有新内容时首页入口会提醒你。</p>
      </header>

      <div v-if="loading" class="changelog-state-card">
        <a-spin tip="正在加载更新记录..." />
      </div>

      <div v-else-if="loadError" class="changelog-state-card changelog-state-card--error">
        <p>{{ loadError }}</p>
        <a-button type="primary" size="small" @click="fetchUpdateLogs">重新加载</a-button>
      </div>

      <div v-else-if="logs.length === 0" class="changelog-state-card">
        <p class="changelog-empty-title">暂无更新记录</p>
        <p class="changelog-empty-desc">后续功能调整与修复记录会第一时间展示在这里。</p>
      </div>

      <main v-else class="changelog-list">
        <article v-for="entry in logs" :key="entry.id" class="changelog-card">
          <div class="changelog-card-head">
            <h2 class="changelog-card-title">{{ entry.title }}</h2>
            <span v-if="formatUpdateLogMeta(entry)" class="changelog-card-meta">
              {{ formatUpdateLogMeta(entry) }}
            </span>
          </div>

          <div
            v-for="(section, secIdx) in entry.sections"
            :key="`${entry.id}-${secIdx}`"
            class="changelog-section"
          >
            <h3 v-if="section.heading" class="changelog-section-heading">
              <span>{{ section.heading }}</span>
            </h3>
            <ul class="changelog-items">
              <li
                v-for="(line, lineIdx) in section.items"
                :key="`${entry.id}-${secIdx}-${lineIdx}`"
                class="changelog-item"
              >
                <span class="changelog-bullet" aria-hidden="true">❖</span>
                <span class="changelog-item-text">{{ line }}</span>
              </li>
            </ul>
          </div>
        </article>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeftOutlined } from '@ant-design/icons-vue'
import axios from '../utils/axios'
import {
  formatUpdateLogMeta,
  markUpdateLogRead,
  type UpdateLogEntry,
} from '../utils/updateLogs'

const router = useRouter()
const logs = ref<UpdateLogEntry[]>([])
const loading = ref(false)
const loadError = ref('')

const goBack = () => {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.push('/')
  }
}

const fetchUpdateLogs = async () => {
  loading.value = true
  loadError.value = ''
  try {
    const response = await axios.get('/api/update-logs')
    if (response.data?.success) {
      const items = Array.isArray(response.data?.data?.items) ? response.data.data.items : []
      logs.value = items
      const latestId = Number(response.data?.data?.latestId || items[0]?.id || 0)
      if (latestId > 0) {
        markUpdateLogRead(latestId)
      }
    } else {
      loadError.value = response.data?.message || '读取更新记录失败'
    }
  } catch (error: any) {
    loadError.value = error?.response?.data?.message || '网络异常，请稍后重试'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void fetchUpdateLogs()
})
</script>

<style scoped>
.changelog-page {
  position: relative;
  min-height: 100vh;
  padding: 24px 16px 64px;
  background: linear-gradient(165deg, #edf4fb 0%, #f5f8fc 42%, #eef5fb 100%);
  color: #243042;
  overflow-x: hidden;
}

.changelog-bg {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(640px 360px at 88% 8%, rgba(154, 198, 240, 0.28), transparent 72%),
    radial-gradient(520px 320px at 10% 18%, rgba(214, 232, 248, 0.45), transparent 70%),
    radial-gradient(580px 360px at 82% 85%, rgba(198, 222, 245, 0.24), transparent 70%);
}

.changelog-shell {
  position: relative;
  z-index: 1;
  max-width: 880px;
  margin: 0 auto;
}

.changelog-topbar {
  margin-bottom: 18px;
}

.changelog-back-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: 1px solid rgba(74, 108, 152, 0.22);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.78);
  color: #355075;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
}

.changelog-back-btn:hover {
  background: #ffffff;
  border-color: rgba(53, 80, 117, 0.4);
  transform: translateY(-1px);
}

.changelog-header {
  margin-bottom: 24px;
  padding: 0 4px;
}

.changelog-eyebrow {
  font-size: 12px;
  letter-spacing: 0.12em;
  color: #6b7f99;
  margin-bottom: 6px;
}

.changelog-title {
  margin: 0 0 10px;
  font-size: 30px;
  line-height: 1.25;
  font-weight: 700;
  color: #1f2b3d;
  font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", serif;
}

.changelog-subtitle {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: #5b6d85;
}

.changelog-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.changelog-card {
  padding: 24px 28px;
  border-radius: 16px;
  background: rgba(252, 252, 248, 0.94);
  border: 1px solid rgba(186, 198, 214, 0.55);
  box-shadow: 0 8px 24px rgba(34, 59, 96, 0.06);
  backdrop-filter: blur(6px);
}

.changelog-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.changelog-card-title {
  margin: 0;
  font-size: 19px;
  line-height: 1.45;
  font-weight: 700;
  color: #1e293b;
}

.changelog-card-meta {
  font-size: 13px;
  color: #7c8da3;
  white-space: nowrap;
}

.changelog-section + .changelog-section {
  margin-top: 18px;
}

.changelog-section-heading {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: #39557c;
  line-height: 1.4;
}

.changelog-section-heading span {
  display: inline-block;
  padding-bottom: 6px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='6' viewBox='0 0 20 6'%3E%3Cpath d='M0 3 Q 5 0, 10 3 T 20 3' fill='none' stroke='%235b7ea8' stroke-width='1.4' stroke-linecap='round'/%3E%3C/svg%3E");
  background-repeat: repeat-x;
  background-position: left bottom;
  background-size: 18px 6px;
}

.changelog-items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.changelog-item {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  font-size: 14px;
  line-height: 1.7;
  color: #334155;
}

.changelog-bullet {
  flex-shrink: 0;
  margin-top: 1px;
  font-size: 12px;
  color: #6b88ad;
}

.changelog-item-text {
  word-break: break-word;
  white-space: pre-wrap;
}

.changelog-state-card {
  padding: 48px 24px;
  text-align: center;
  border-radius: 16px;
  background: rgba(252, 252, 248, 0.92);
  border: 1px solid rgba(186, 198, 214, 0.5);
  box-shadow: 0 8px 24px rgba(34, 59, 96, 0.05);
}

.changelog-state-card--error p {
  margin-bottom: 12px;
  color: #cf1322;
}

.changelog-empty-title {
  margin: 0 0 6px;
  font-size: 16px;
  font-weight: 600;
  color: #334155;
}

.changelog-empty-desc {
  margin: 0;
  font-size: 13px;
  color: #7c8da3;
}

@media (max-width: 640px) {
  .changelog-page {
    padding: 16px 12px 48px;
  }

  .changelog-title {
    font-size: 24px;
  }

  .changelog-card {
    padding: 18px 16px;
    border-radius: 14px;
  }

  .changelog-card-title {
    font-size: 17px;
  }

  .changelog-card-meta {
    font-size: 12px;
  }
}
</style>
