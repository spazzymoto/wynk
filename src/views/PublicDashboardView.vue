<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import WidgetCard from '@/components/WidgetCard.vue'
import { fetchPublicDashboard } from '@/lib/pb'
import { useTheme } from '@/composables/useTheme'
import type { DeviceRecord, PinRecord, PublicDashboardPayload } from '@/lib/types'

const route = useRoute()
const { theme, toggleTheme } = useTheme()

const shareToken = computed(() => String(route.params.token))
const payload = ref<PublicDashboardPayload | null>(null)
const loading = ref(true)
const errorMsg = ref('')
const nowMs = ref(Date.now())

let pollTimer: ReturnType<typeof setInterval> | null = null

const deviceMap = computed(() => {
  const m = new Map<string, DeviceRecord>()
  for (const d of payload.value?.devices || []) m.set(d.id, d)
  return m
})

const pinLookup = computed(() => {
  const m = new Map<string, PinRecord>()
  for (const p of payload.value?.pins || []) m.set(`${p.device}::${p.key}`, p)
  return m
})

async function refresh(initial = false) {
  if (initial) loading.value = true
  try {
    payload.value = await fetchPublicDashboard(shareToken.value)
    nowMs.value = Date.now()
    errorMsg.value = ''
  } catch (err: any) {
    if (initial) errorMsg.value = err?.message || 'Unable to load shared dashboard.'
  } finally {
    if (initial) loading.value = false
  }
}

onMounted(() => {
  refresh(true)
  pollTimer = setInterval(() => refresh(false), 10000)
})

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<template>
  <div class="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
    <header
      class="sticky top-0 z-20 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md"
    >
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div class="flex items-center gap-2.5 min-w-0">
          <img src="/icons/icon.svg" alt="Wynk" class="w-7 h-7 rounded-lg shrink-0" />
          <span class="font-semibold truncate">
            {{ payload?.dashboard.name || 'Wynk Shared Dashboard' }}
          </span>
          <UBadge color="info" variant="subtle" size="xs" class="shrink-0">Read-only</UBadge>
        </div>

        <div class="flex items-center gap-2">
          <UButton
            icon="i-lucide-refresh-cw"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Refresh"
            @click="refresh(false)"
          />
          <UButton
            :icon="theme === 'dark' ? 'i-lucide-sun' : 'i-lucide-moon'"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Toggle theme"
            @click="toggleTheme"
          />
        </div>
      </div>
    </header>

    <main class="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div v-if="loading" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          v-for="n in 4"
          :key="n"
          class="h-36 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 animate-pulse"
        />
      </div>

      <UCard v-else-if="errorMsg || !payload" class="max-w-md mx-auto text-center py-10 mt-10">
        <div class="flex flex-col items-center gap-2">
          <UIcon name="i-lucide-lock" class="w-8 h-8 text-zinc-400" />
          <h2 class="text-base font-semibold">Dashboard unavailable</h2>
          <p class="text-sm text-zinc-500">{{ errorMsg || 'This shared link is disabled or invalid.' }}</p>
        </div>
      </UCard>

      <div v-else class="space-y-4">
        <p v-if="payload.dashboard.description" class="text-sm text-zinc-500 dark:text-zinc-400">
          {{ payload.dashboard.description }}
        </p>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          <WidgetCard
            v-for="w in payload.widgets"
            :key="w.id"
            :widget="w"
            :device-map="deviceMap"
            :pin-lookup="pinLookup"
            :now-ms="nowMs"
            :share-token="shareToken"
          />
        </div>
      </div>
    </main>
  </div>
</template>
