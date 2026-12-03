<template>
  <a-card title="更新日志管理">
    <template #extra>
      <a-space>
        <a-button @click="fetchLogs" :loading="loading">刷新</a-button>
        <a-button type="primary" @click="openCreateModal">新增更新日志</a-button>
      </a-space>
    </template>

    <a-table
      :columns="columns"
      :data-source="logs"
      :loading="loading"
      row-key="id"
      :pagination="{ pageSize: 10 }"
      :scroll="{ x: 760 }"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'title'">
          <div style="font-weight: 600">{{ record.title }}</div>
          <div style="font-size: 12px; color: #8c8c8c">
            {{ formatUpdateLogMeta(record) || '按发布时间显示' }}
          </div>
        </template>
        <template v-else-if="column.key === 'summary'">
          <div v-for="(sec, idx) in record.sections" :key="idx" style="margin-bottom: 4px">
            <a-tag color="blue">{{ sec.heading || '这次更新' }}</a-tag>
            <span style="font-size: 12px; color: #595959">{{ sec.items.length }} 条</span>
          </div>
        </template>
        <template v-else-if="column.key === 'is_published'">
          <a-tag :color="record.is_published ? 'green' : 'default'">
            {{ record.is_published ? '已发布' : '草稿' }}
          </a-tag>
        </template>
        <template v-else-if="column.key === 'action'">
          <a-space>
            <a-button size="small" @click="openEditModal(record)">编辑</a-button>
            <a-popconfirm title="确认删除这条更新日志吗？" ok-text="删除" cancel-text="取消" @confirm="deleteLog(record.id)">
              <a-button size="small" danger>删除</a-button>
            </a-popconfirm>
          </a-space>
        </template>
      </template>
    </a-table>

    <a-modal
      v-model:open="modalOpen"
      :title="editingId ? '编辑更新日志' : '新增更新日志'"
      :width="720"
      :confirm-loading="saving"
      ok-text="保存"
      cancel-text="取消"
      @ok="handleSave"
    >
      <a-form layout="vertical">
        <a-form-item label="更新标题" required>
          <a-input v-model:value="form.title" placeholder="例如：新增更新日志、奇幻果园功能与体验优化" :maxlength="200" />
        </a-form-item>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px">
          <a-form-item label="展示日期文案（可选，留空自动按发布时间生成中文日期）">
            <a-input v-model:value="form.date_label" placeholder="例如：二〇二六年十二月二日" :maxlength="100" />
          </a-form-item>
          <a-form-item label="更新期次文案（可选）">
            <a-input v-model:value="form.update_no" placeholder="例如：第一次更新" :maxlength="100" />
          </a-form-item>
        </div>

        <a-form-item label="公开状态">
          <a-switch v-model:checked="form.is_published" checked-children="已发布" un-checked-children="草稿" />
          <span style="margin-left: 10px; font-size: 12px; color: #8c8c8c">
            发布新增内容后，首页左下角「更新日志」按钮会自动闪烁 NEW 提醒用户查看。
          </span>
        </a-form-item>

        <a-form-item label="分组内容（每组一行一条）" required>
          <div style="display: flex; flex-direction: column; gap: 12px">
            <div
              v-for="(sec, idx) in form.sections"
              :key="idx"
              style="padding: 12px; border: 1px solid #d9d9d9; border-radius: 8px; background: #fafafa"
            >
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px">
                <a-input
                  v-model:value="sec.heading"
                  placeholder="分组标题（如：这次更新 / 变化 / 修好了）"
                  style="max-width: 260px"
                />
                <a-button
                  v-if="form.sections.length > 1"
                  size="small"
                  danger
                  type="text"
                  @click="removeSection(idx)"
                >
                  删除分组
                </a-button>
              </div>
              <a-textarea
                v-model:value="sec.itemsText"
                :rows="4"
                placeholder="每行输入一条更新说明"
              />
            </div>

            <a-space wrap>
              <a-button size="small" @click="addSection('这次更新')">+ 这次更新</a-button>
              <a-button size="small" @click="addSection('变化')">+ 变化</a-button>
              <a-button size="small" @click="addSection('修好了')">+ 修好了</a-button>
              <a-button size="small" @click="addSection('')">+ 自定义分组</a-button>
            </a-space>
          </div>
        </a-form-item>
      </a-form>
    </a-modal>
  </a-card>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import axios from '../utils/axios'
import { formatUpdateLogMeta, type UpdateLogEntry } from '../utils/updateLogs'

defineProps<{ token?: string }>()

interface EditableSection {
  heading: string
  itemsText: string
}

const logs = ref<UpdateLogEntry[]>([])
const loading = ref(false)
const saving = ref(false)
const modalOpen = ref(false)
const editingId = ref<number | null>(null)

const form = reactive<{
  title: string
  date_label: string
  update_no: string
  is_published: boolean
  sections: EditableSection[]
}>({
  title: '',
  date_label: '',
  update_no: '',
  is_published: true,
  sections: [{ heading: '这次更新', itemsText: '' }],
})

const columns = [
  { title: 'ID', dataIndex: 'id', key: 'id', width: 70 },
  { title: '更新标题', key: 'title' },
  { title: '分组概要', key: 'summary', width: 220 },
  { title: '状态', key: 'is_published', width: 90 },
  { title: '操作', key: 'action', width: 150 },
]

const fetchLogs = async () => {
  loading.value = true
  try {
    const res = await axios.get('/api/update-logs/admin/list')
    if (res.data?.success) {
      logs.value = Array.isArray(res.data?.data?.items) ? res.data.data.items : []
    } else {
      message.error(res.data?.message || '读取更新日志失败')
    }
  } catch (error: any) {
    message.error(error?.response?.data?.message || '读取更新日志失败')
  } finally {
    loading.value = false
  }
}

const addSection = (heading: string) => {
  form.sections.push({ heading, itemsText: '' })
}

const removeSection = (idx: number) => {
  form.sections.splice(idx, 1)
}

const openCreateModal = () => {
  editingId.value = null
  form.title = ''
  form.date_label = ''
  form.update_no = ''
  form.is_published = true
  form.sections = [{ heading: '这次更新', itemsText: '' }]
  modalOpen.value = true
}

const openEditModal = (record: UpdateLogEntry) => {
  editingId.value = record.id
  form.title = record.title
  form.date_label = record.date_label || ''
  form.update_no = record.update_no || ''
  form.is_published = Boolean(record.is_published)
  form.sections =
    record.sections && record.sections.length > 0
      ? record.sections.map((sec) => ({
          heading: sec.heading || '这次更新',
          itemsText: (sec.items || []).join('\n'),
        }))
      : [{ heading: '这次更新', itemsText: '' }]
  modalOpen.value = true
}

const handleSave = async () => {
  const title = form.title.trim()
  if (!title) {
    message.warning('请输入更新标题')
    return
  }
  const sections = form.sections
    .map((sec) => ({
      heading: sec.heading.trim() || '这次更新',
      items: sec.itemsText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    }))
    .filter((sec) => sec.items.length > 0)

  if (sections.length === 0) {
    message.warning('请至少填写一条更新内容')
    return
  }

  saving.value = true
  try {
    const payload = {
      title,
      date_label: form.date_label.trim(),
      update_no: form.update_no.trim(),
      is_published: form.is_published,
      sections,
    }
    const res = editingId.value
      ? await axios.put(`/api/update-logs/admin/${editingId.value}`, payload)
      : await axios.post('/api/update-logs/admin', payload)
    if (res.data?.success) {
      message.success(editingId.value ? '更新日志已保存' : '更新日志已发布')
      modalOpen.value = false
      await fetchLogs()
    } else {
      message.error(res.data?.message || '保存失败')
    }
  } catch (error: any) {
    message.error(error?.response?.data?.message || '保存失败')
  } finally {
    saving.value = false
  }
}

const deleteLog = async (id: number) => {
  try {
    const res = await axios.delete(`/api/update-logs/admin/${id}`)
    if (res.data?.success) {
      message.success('已删除')
      await fetchLogs()
    } else {
      message.error(res.data?.message || '删除失败')
    }
  } catch (error: any) {
    message.error(error?.response?.data?.message || '删除失败')
  }
}

onMounted(() => {
  void fetchLogs()
})
</script>
