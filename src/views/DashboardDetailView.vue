<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Sortable from 'sortablejs'
import AppShell from '@/components/AppShell.vue'
import WidgetCard from '@/components/WidgetCard.vue'
import WidgetConfigModal from '@/components/WidgetConfigModal.vue'
import { useDashboards } from '@/composables/useDashboards'
import { useDevices } from '@/composables/useDevices'
import type { DashboardRecord, WidgetRecord, WidgetSize, WidgetType } from '@/lib/types'

const route = useRoute()
const router = useRouter()

const {
  fetchDashboard,
  updateDashboard,
  deleteDashboard,
  fetchWidgets,
  createWidget,
  updateWidget,
  deleteWidget,
  persistWidgetOrder
} = useDashboards()

const { devices, deviceMap, pinLookup, nowMs, fetchAll, getPinsForDevice } = useDevices()

const dashboardId = computed(() => String(route.params.id))
const dashboard = ref<DashboardRecord | null>(null)
const widgets = ref<WidgetRecord[]>([])
const loading = ref(true)
const editing = ref(false)

// Modals
const widgetModalOpen = ref(false)
const editingWidget = ref<WidgetRecord | null>(null)
const shareModalOpen = ref(false)
const settingsModalOpen = ref(false)
const deleteModalOpen = ref(false)

// Settings state
const editName = ref('')
const editDesc = ref('')
const savingSettings = ref(false)
const shareCopied = ref(false)
const shareBusy = ref(false)

// Drag-to-reorder grid
const gridEl = ref<HTMLElement | null>(null)
let sortableInstance: Sortable | null = null

const shareUrl = computed(() => {
  if (!dashboard.value?.share_token || typeof window === 'undefined') return ''
  return `${window.location.origin}/share/${dashboard.value.share_token}`
})

async function loadAll() {
  loading.value = true
  try {
    await fetchAll()
    const [dash, wList] = await Promise.all([
      fetchDashboard(dashboardId.value),
      fetchWidgets(dashboardId.value)
    ])
    dashboard.value = dash
    widgets.value = wList
    editName.value = dash.name
    editDesc.value = dash.description || ''
  } catch {
    dashboard.value = null
  } finally {
    loading.value = false
  }
}

function setupSortable() {
  if (sortableInstance) {
    sortableInstance.destroy()
    sortableInstance = null
  }
  if (!editing.value || !gridEl.value) return

  sortableInstance = Sortable.create(gridEl.value, {
    animation: 180,
    handle: '.wynk-drag-handle',
    ghostClass: 'wynk-grid-ghost',
    async onEnd(evt) {
      if (evt.oldIndex === undefined || evt.newIndex === undefined || evt.oldIndex === evt.newIndex) {
        return
      }
      const list = widgets.value.slice()
      const [moved] = list.splice(evt.oldIndex, 1)
      list.splice(evt.newIndex, 0, moved)
      widgets.value = list.map((w, i) => ({ ...w, order: i }))
      await persistWidgetOrder(widgets.value)
    }
  })
}

onMounted(loadAll)

watch(dashboardId, loadAll)

watch([editing, () => widgets.value.length], async () => {
  await nextTick()
  setupSortable()
})

onBeforeUnmount(() => {
  sortableInstance?.destroy()
})

function openAddWidget() {
  editingWidget.value = null
  widgetModalOpen.value = true
}

function openEditWidget(w: WidgetRecord) {
  editingWidget.value = w
  widgetModalOpen.value = true
}

async function onSaveWidget(payload: {
  id?: string
  type: WidgetType
  title: string
  size: WidgetSize
  config: Record<string, any>
}) {
  if (!dashboard.value) return
  if (payload.id) {
    const updated = await updateWidget(payload.id, {
      type: payload.type,
      title: payload.title,
      size: payload.size,
      config: payload.config
    })
    widgets.value = widgets.value.map((w) => (w.id === updated.id ? updated : w))
  } else {
    const created = await createWidget({
      dashboard: dashboard.value.id,
      type: payload.type,
      title: payload.title,
      size: payload.size,
      order: widgets.value.length,
      config: payload.config
    })
    widgets.value = [...widgets.value, created]
  }
  widgetModalOpen.value = false
}

async function onResizeWidget(w: WidgetRecord, nextSize: WidgetSize) {
  const updated = await updateWidget(w.id, { size: nextSize })
  widgets.value = widgets.value.map((item) => (item.id === updated.id ? updated : item))
}

async function onDeleteWidget(w: WidgetRecord) {
  await deleteWidget(w.id)
  widgets.value = widgets.value.filter((item) => item.id !== w.id)
}

async function onSaveSettings() {
  if (!dashboard.value || !editName.value.trim()) return
  savingSettings.value = true
  try {
    dashboard.value = await updateDashboard(dashboard.value.id, {
      name: editName.value.trim(),
      description: editDesc.value.trim()
    })
    settingsModalOpen.value = false
  } finally {
    savingSettings.value = false
  }
}

async function onToggleShare(enabled: boolean) {
  if (!dashboard.value) return
  shareBusy.value = true
  try {
    dashboard.value = await updateDashboard(dashboard.value.id, {
      share_enabled: enabled
    })
  } finally {
    shareBusy.value = false
  }
}

async function onRotateShareToken() {
  if (!dashboard.value) return
  shareBusy.value = true
  try {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    const bytes = new Uint8Array(24)
    crypto.getRandomValues(bytes)
    let tok = ''
    for (const b of bytes) tok += chars[b % chars.length]
    dashboard.value = await updateDashboard(dashboard.value.id, {
      share_token: tok,
      share_enabled: true
    })
  } finally {
    shareBusy.value = false
  }
}

async function copyShareUrl() {
  if (!shareUrl.value) return
  await navigator.clipboard.writeText(shareUrl.value)
  shareCopied.value = true
  setTimeout(() => (shareCopied.value = false), 1600)
}

async function onDeleteDashboard() {
  if (!dashboard.value) return
  await deleteDashboard(dashboard.value.id)
  router.replace('/dashboards')
}
</script>

<template>
  <AppShell>
    <div v-if="loading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
      <div
        v-for="n in 4"
        :key="n"
        class="h-36 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 animate-pulse"
      />
    </div>

    <div v-else-if="!dashboard" class="py-16 text-center space-y-3">
      <p class="text-zinc-500">Dashboard not found.</p>
      <UButton to="/dashboards" color="neutral" variant="soft" icon="i-lucide-arrow-left">
        Back to Dashboards
      </UButton>
    </div>

    <div v-else class="space-y-5">
      <!-- Top Bar -->
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <RouterLink
            to="/dashboards"
            class="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 mb-1.5"
          >
            <UIcon name="i-lucide-arrow-left" class="w-3.5 h-3.5" />
            <span>Dashboards</span>
          </RouterLink>
          <div class="flex items-center gap-2.5 flex-wrap">
            <h1 class="text-2xl font-bold tracking-tight">{{ dashboard.name }}</h1>
            <UBadge v-if="dashboard.share_enabled" color="info" variant="subtle" size="xs">
              <UIcon name="i-lucide-globe" class="w-3 h-3 mr-1" />
              Public Link On
            </UBadge>
          </div>
          <p v-if="dashboard.description" class="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            {{ dashboard.description }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <UButton
            v-if="editing"
            color="primary"
            icon="i-lucide-plus"
            @click="openAddWidget"
          >
            Add Widget
          </UButton>

          <UButton
            :color="editing ? 'success' : 'neutral'"
            :variant="editing ? 'soft' : 'soft'"
            :icon="editing ? 'i-lucide-check' : 'i-lucide-pencil'"
            @click="editing = !editing"
          >
            {{ editing ? 'Done Editing' : 'Edit Layout' }}
          </UButton>

          <UButton
            color="neutral"
            variant="soft"
            icon="i-lucide-share-2"
            @click="shareModalOpen = true"
          >
            Share
          </UButton>

          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-settings"
            title="Dashboard settings"
            @click="settingsModalOpen = true"
          />

          <UButton
            color="error"
            variant="ghost"
            icon="i-lucide-trash-2"
            title="Delete dashboard"
            @click="deleteModalOpen = true"
          />
        </div>
      </div>

      <!-- Edit helper banner -->
      <div
        v-if="editing"
        class="rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2"
      >
        <span class="flex items-center gap-2">
          <UIcon name="i-lucide-grip-vertical" class="w-4 h-4" />
          Drag widget handles to reorder, click <strong>S / M / W / Full</strong> to resize, or click the pencil to configure.
        </span>
      </div>

      <!-- Empty widgets state -->
      <UCard v-if="widgets.length === 0" class="text-center py-12">
        <div class="flex flex-col items-center gap-3 max-w-md mx-auto">
          <div class="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
            <UIcon name="i-lucide-layout-grid" class="w-6 h-6" />
          </div>
          <h2 class="text-lg font-semibold">This dashboard is empty</h2>
          <p class="text-sm text-zinc-500 dark:text-zinc-400">
            Add Value displays, Gauges, Status LEDs, or multi-series Line Charts bound to any of your devices.
          </p>
          <div class="flex items-center gap-2 mt-2">
            <UButton color="primary" icon="i-lucide-plus" @click="openAddWidget">
              Add First Widget
            </UButton>
            <UButton v-if="devices.length === 0" to="/devices" color="neutral" variant="soft" icon="i-lucide-cpu">
              Add a Device First
            </UButton>
          </div>
        </div>
      </UCard>

      <!-- Responsive CSS Grid -->
      <div
        v-else
        ref="gridEl"
        class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch"
      >
        <WidgetCard
          v-for="w in widgets"
          :key="w.id"
          :widget="w"
          :device-map="deviceMap"
          :pin-lookup="pinLookup"
          :now-ms="nowMs"
          :editing="editing"
          @edit="openEditWidget"
          @delete="onDeleteWidget"
          @resize="onResizeWidget"
        />
      </div>

      <!-- Widget Config Modal -->
      <WidgetConfigModal
        v-model:open="widgetModalOpen"
        :widget="editingWidget"
        :devices="devices"
        :get-pins-for-device="getPinsForDevice"
        @save="onSaveWidget"
      />

      <!-- Share Modal -->
      <UModal
        v-model:open="shareModalOpen"
        title="Share Read-Only Dashboard"
        description="Anyone with this link can view this dashboard and its bound widgets. Device auth tokens and unbound pins are never exposed."
      >
        <template #body>
          <div class="space-y-4">
            <div class="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 dark:border-zinc-800 p-3">
              <div>
                <p class="text-sm font-medium">Public read-only link</p>
                <p class="text-xs text-zinc-500">Toggle off at any time to revoke access.</p>
              </div>
              <USwitch
                :model-value="dashboard.share_enabled"
                :disabled="shareBusy"
                @update:model-value="onToggleShare"
              />
            </div>

            <div v-if="dashboard.share_enabled && shareUrl" class="space-y-2">
              <label class="text-xs font-medium text-zinc-500">Shareable URL</label>
              <div class="flex items-center gap-2">
                <UInput :model-value="shareUrl" readonly class="flex-1 font-mono text-xs" />
                <UButton
                  color="primary"
                  variant="soft"
                  :icon="shareCopied ? 'i-lucide-check' : 'i-lucide-copy'"
                  @click="copyShareUrl"
                >
                  {{ shareCopied ? 'Copied' : 'Copy' }}
                </UButton>
              </div>
              <div class="flex items-center justify-between pt-1">
                <a
                  :href="shareUrl"
                  target="_blank"
                  class="text-xs text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                >
                  Open public view
                  <UIcon name="i-lucide-external-link" class="w-3 h-3" />
                </a>
                <UButton
                  size="xs"
                  color="neutral"
                  variant="ghost"
                  icon="i-lucide-refresh-cw"
                  :loading="shareBusy"
                  @click="onRotateShareToken"
                >
                  Regenerate Link
                </UButton>
              </div>
            </div>
          </div>
        </template>
        <template #footer>
          <div class="flex justify-end w-full">
            <UButton color="neutral" variant="soft" @click="shareModalOpen = false">Done</UButton>
          </div>
        </template>
      </UModal>

      <!-- Settings Modal -->
      <UModal v-model:open="settingsModalOpen" title="Dashboard Settings">
        <template #body>
          <form id="dash-settings-form" class="space-y-4" @submit.prevent="onSaveSettings">
            <UFormField label="Name" required>
              <UInput v-model="editName" class="w-full" required />
            </UFormField>
            <UFormField label="Description">
              <UTextarea v-model="editDesc" class="w-full" :rows="2" />
            </UFormField>
          </form>
        </template>
        <template #footer>
          <div class="flex justify-end gap-2 w-full">
            <UButton color="neutral" variant="ghost" @click="settingsModalOpen = false">Cancel</UButton>
            <UButton type="submit" form="dash-settings-form" color="primary" :loading="savingSettings">
              Save
            </UButton>
          </div>
        </template>
      </UModal>

      <!-- Delete Confirmation Modal -->
      <UModal
        v-model:open="deleteModalOpen"
        title="Delete Dashboard"
        :description="`Delete '${dashboard.name}' and all of its widgets? Your devices and telemetry history will not be affected.`"
      >
        <template #footer>
          <div class="flex justify-end gap-2 w-full">
            <UButton color="neutral" variant="ghost" @click="deleteModalOpen = false">Cancel</UButton>
            <UButton color="error" @click="onDeleteDashboard">Delete Dashboard</UButton>
          </div>
        </template>
      </UModal>
    </div>
  </AppShell>
</template>
