<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import { useDevices } from '@/composables/useDevices'
import { formatRelativeTime, isDeviceOnline } from '@/lib/pb'

const router = useRouter()
const { devices, loading, nowMs, fetchAll, getPinsForDevice, createDevice } = useDevices()

const createOpen = ref(false)
const name = ref('')
const description = ref('')
const offlineTimeout = ref(300)
const saving = ref(false)
const formError = ref('')

onMounted(() => {
  fetchAll()
})

async function onCreateDevice() {
  formError.value = ''
  if (!name.value.trim()) {
    formError.value = 'Device name is required.'
    return
  }
  saving.value = true
  try {
    const dev = await createDevice({
      name: name.value,
      description: description.value,
      offline_timeout_seconds: Math.max(5, Number(offlineTimeout.value) || 300)
    })
    createOpen.value = false
    name.value = ''
    description.value = ''
    offlineTimeout.value = 300
    router.push(`/devices/${dev.id}`)
  } catch (err: any) {
    formError.value = err?.message || 'Could not create device.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AppShell>
    <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Devices</h1>
        <p class="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Add hardware nodes, inspect auto-discovered pins, and grab connection snippets.
        </p>
      </div>
      <UButton color="primary" icon="i-lucide-plus" @click="createOpen = true">
        Add Device
      </UButton>
    </div>

    <!-- Loading -->
    <div v-if="loading && devices.length === 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="n in 3"
        :key="n"
        class="h-36 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 animate-pulse"
      />
    </div>

    <!-- Empty state -->
    <UCard v-else-if="devices.length === 0" class="text-center py-12">
      <div class="flex flex-col items-center gap-3 max-w-md mx-auto">
        <div class="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
          <UIcon name="i-lucide-cpu" class="w-6 h-6" />
        </div>
        <h2 class="text-lg font-semibold">No devices yet</h2>
        <p class="text-sm text-zinc-500 dark:text-zinc-400">
          Create your first device to get an auth token. Any JSON keys it pushes to
          <code class="font-mono text-xs">/api/wynk/sync</code> appear automatically as pins.
        </p>
        <UButton color="primary" icon="i-lucide-plus" class="mt-2" @click="createOpen = true">
          Create first device
        </UButton>
      </div>
    </UCard>

    <!-- Device cards -->
    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <RouterLink
        v-for="dev in devices"
        :key="dev.id"
        :to="`/devices/${dev.id}`"
        class="group block rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 hover:border-emerald-500/50 transition-all shadow-sm hover:shadow-md"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 class="font-semibold text-base truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
              {{ dev.name }}
            </h3>
            <p class="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-2 min-h-[2rem]">
              {{ dev.description || 'No description' }}
            </p>
          </div>
          <UBadge
            :color="isDeviceOnline(dev, nowMs) ? 'success' : 'neutral'"
            variant="subtle"
            size="sm"
            class="shrink-0"
          >
            <span
              class="w-1.5 h-1.5 rounded-full mr-1"
              :class="isDeviceOnline(dev, nowMs) ? 'bg-emerald-500' : 'bg-zinc-400'"
            />
            {{ isDeviceOnline(dev, nowMs) ? 'Online' : 'Offline' }}
          </UBadge>
        </div>

        <div class="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span class="flex items-center gap-1.5">
            <UIcon name="i-lucide-radio" class="w-3.5 h-3.5" />
            {{ getPinsForDevice(dev.id).length }} pins
          </span>
          <span class="flex items-center gap-1.5">
            <UIcon name="i-lucide-clock" class="w-3.5 h-3.5" />
            {{ formatRelativeTime(dev.last_seen, nowMs) }}
          </span>
        </div>
      </RouterLink>
    </div>

    <!-- Create Device Modal -->
    <UModal v-model:open="createOpen" title="Add Device" description="A unique auth token will be generated automatically.">
      <template #body>
        <form id="create-device-form" class="space-y-4" @submit.prevent="onCreateDevice">
          <UFormField label="Device Name" required>
            <UInput v-model="name" placeholder="e.g. Greenhouse ESP32" class="w-full" autofocus required />
          </UFormField>

          <UFormField label="Description">
            <UTextarea v-model="description" placeholder="Optional notes or location" class="w-full" :rows="2" />
          </UFormField>

          <UFormField
            label="Offline Timeout (seconds)"
            description="Mark offline if no sync arrives within this window (e.g. 300s = 5 min, 3600s for deep-sleep nodes)."
          >
            <UInput v-model.number="offlineTimeout" type="number" min="5" max="604800" class="w-full" />
          </UFormField>

          <p v-if="formError" class="text-xs text-rose-500">{{ formError }}</p>
        </form>
      </template>

      <template #footer>
        <div class="flex justify-end gap-2 w-full">
          <UButton color="neutral" variant="ghost" @click="createOpen = false">Cancel</UButton>
          <UButton type="submit" form="create-device-form" color="primary" :loading="saving">
            Create Device
          </UButton>
        </div>
      </template>
    </UModal>
  </AppShell>
</template>
