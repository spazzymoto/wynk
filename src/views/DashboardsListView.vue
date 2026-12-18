<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import { useDashboards } from '@/composables/useDashboards'
import { formatRelativeTime } from '@/lib/pb'

const router = useRouter()
const { dashboards, loadingDashboards, fetchDashboards, createDashboard } = useDashboards()

const createOpen = ref(false)
const name = ref('')
const description = ref('')
const saving = ref(false)
const formError = ref('')

onMounted(() => {
  fetchDashboards()
})

async function onCreate() {
  formError.value = ''
  if (!name.value.trim()) {
    formError.value = 'Dashboard name is required.'
    return
  }
  saving.value = true
  try {
    const dash = await createDashboard({
      name: name.value,
      description: description.value
    })
    createOpen.value = false
    name.value = ''
    description.value = ''
    router.push(`/dashboards/${dash.id}`)
  } catch (err: any) {
    formError.value = err?.message || 'Could not create dashboard.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AppShell>
    <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Dashboards</h1>
        <p class="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Combine live widgets and multi-series charts across any of your devices.
        </p>
      </div>
      <UButton color="primary" icon="i-lucide-plus" @click="createOpen = true">
        New Dashboard
      </UButton>
    </div>

    <div
      v-if="loadingDashboards && dashboards.length === 0"
      class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
    >
      <div
        v-for="n in 3"
        :key="n"
        class="h-36 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 animate-pulse"
      />
    </div>

    <UCard v-else-if="dashboards.length === 0" class="text-center py-12">
      <div class="flex flex-col items-center gap-3 max-w-md mx-auto">
        <div class="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
          <UIcon name="i-lucide-layout-dashboard" class="w-6 h-6" />
        </div>
        <h2 class="text-lg font-semibold">No dashboards yet</h2>
        <p class="text-sm text-zinc-500 dark:text-zinc-400">
          Create a dashboard to arrange live stat cards, gauges, status LEDs, and multi-pin line charts.
        </p>
        <UButton color="primary" icon="i-lucide-plus" class="mt-2" @click="createOpen = true">
          Create first dashboard
        </UButton>
      </div>
    </UCard>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <RouterLink
        v-for="dash in dashboards"
        :key="dash.id"
        :to="`/dashboards/${dash.id}`"
        class="group block rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 hover:border-emerald-500/50 transition-all shadow-sm hover:shadow-md"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 class="font-semibold text-base truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
              {{ dash.name }}
            </h3>
            <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2 min-h-[2rem]">
              {{ dash.description || 'No description' }}
            </p>
          </div>
          <UBadge v-if="dash.share_enabled" color="info" variant="subtle" size="xs" class="shrink-0">
            <UIcon name="i-lucide-globe" class="w-3 h-3 mr-1" />
            Shared
          </UBadge>
        </div>

        <div class="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>Updated {{ formatRelativeTime(dash.updated) }}</span>
          <span class="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
            Open
            <UIcon name="i-lucide-arrow-right" class="w-3.5 h-3.5" />
          </span>
        </div>
      </RouterLink>
    </div>

    <!-- Create Dashboard Modal -->
    <UModal v-model:open="createOpen" title="New Dashboard">
      <template #body>
        <form id="create-dash-form" class="space-y-4" @submit.prevent="onCreate">
          <UFormField label="Dashboard Name" required>
            <UInput v-model="name" placeholder="e.g. Home Overview" class="w-full" autofocus required />
          </UFormField>
          <UFormField label="Description">
            <UTextarea v-model="description" placeholder="Optional summary" class="w-full" :rows="2" />
          </UFormField>
          <p v-if="formError" class="text-xs text-rose-500">{{ formError }}</p>
        </form>
      </template>
      <template #footer>
        <div class="flex justify-end gap-2 w-full">
          <UButton color="neutral" variant="ghost" @click="createOpen = false">Cancel</UButton>
          <UButton type="submit" form="create-dash-form" color="primary" :loading="saving">
            Create Dashboard
          </UButton>
        </div>
      </template>
    </UModal>
  </AppShell>
</template>
