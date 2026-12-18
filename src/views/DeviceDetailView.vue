<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import DeviceSnippetsModal from '@/components/DeviceSnippetsModal.vue'
import { useDevices } from '@/composables/useDevices'
import { formatPinValue, formatRelativeTime, isDeviceOnline } from '@/lib/pb'
import type { PinRecord } from '@/lib/types'

const route = useRoute()
const router = useRouter()
const {
  deviceMap,
  nowMs,
  fetchAll,
  getPinsForDevice,
  updateDevice,
  regenerateToken,
  deleteDevice,
  setDesiredValue,
  deletePin
} = useDevices()

const deviceId = computed(() => String(route.params.id))
const device = computed(() => deviceMap.value.get(deviceId.value))
const devicePins = computed(() => getPinsForDevice(deviceId.value))
const online = computed(() => (device.value ? isDeviceOnline(device.value, nowMs.value) : false))

const showToken = ref(false)
const tokenCopied = ref(false)
const snippetsOpen = ref(false)
const settingsOpen = ref(false)
const deleteOpen = ref(false)

// Settings modal fields
const editName = ref('')
const editDesc = ref('')
const editTimeout = ref(300)
const savingSettings = ref(false)
const regenBusy = ref(false)

// Desired command editing
const commandModalOpen = ref(false)
const cmdPinKey = ref('')
const cmdValueStr = ref('')
const cmdPinLocked = ref(false)
const savingCmd = ref(false)

onMounted(() => {
  fetchAll()
})

watch(
  device,
  (d) => {
    if (d) {
      editName.value = d.name
      editDesc.value = d.description || ''
      editTimeout.value = d.offline_timeout_seconds || 300
    }
  },
  { immediate: true }
)

const maskedToken = computed(() => {
  const t = device.value?.token || ''
  if (!t) return '—'
  if (showToken.value) return t
  return t.slice(0, 8) + '•'.repeat(Math.max(8, t.length - 12)) + t.slice(-4)
})

async function copyToken() {
  if (!device.value?.token) return
  await navigator.clipboard.writeText(device.value.token)
  tokenCopied.value = true
  setTimeout(() => (tokenCopied.value = false), 1600)
}

async function onRegenerateToken() {
  if (!device.value) return
  regenBusy.value = true
  try {
    await regenerateToken(device.value.id)
  } finally {
    regenBusy.value = false
  }
}

async function onSaveSettings() {
  if (!device.value || !editName.value.trim()) return
  savingSettings.value = true
  try {
    await updateDevice(device.value.id, {
      name: editName.value.trim(),
      description: editDesc.value.trim(),
      offline_timeout_seconds: Math.max(5, Number(editTimeout.value) || 300)
    })
    settingsOpen.value = false
  } finally {
    savingSettings.value = false
  }
}

async function onDeleteDevice() {
  if (!device.value) return
  await deleteDevice(device.value.id)
  router.replace('/devices')
}

function parseCommandInput(raw: string): unknown {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (trimmed === 'null') return null
  const num = Number(trimmed)
  if (!Number.isNaN(num) && trimmed !== '') return num
  try {
    return JSON.parse(trimmed)
  } catch {
    return trimmed
  }
}

function openSetCommand(pin?: PinRecord) {
  if (pin) {
    cmdPinKey.value = pin.key
    cmdPinLocked.value = true
    cmdValueStr.value =
      pin.desired_value !== null && pin.desired_value !== undefined
        ? formatPinValue(pin.desired_value)
        : ''
  } else {
    cmdPinKey.value = ''
    cmdPinLocked.value = false
    cmdValueStr.value = ''
  }
  commandModalOpen.value = true
}

async function onSaveCommand() {
  if (!device.value || !cmdPinKey.value.trim()) return
  savingCmd.value = true
  try {
    await setDesiredValue(device.value.id, cmdPinKey.value.trim(), parseCommandInput(cmdValueStr.value))
    commandModalOpen.value = false
  } finally {
    savingCmd.value = false
  }
}

async function onClearDesired(pin: PinRecord) {
  if (!device.value) return
  await setDesiredValue(device.value.id, pin.key, null)
}

async function onRemovePin(pin: PinRecord) {
  await deletePin(pin.id)
}

function isPendingSync(pin: PinRecord): boolean {
  if (pin.desired_value === null || pin.desired_value === undefined) return false
  return JSON.stringify(pin.desired_value) !== JSON.stringify(pin.reported_value)
}
</script>

<template>
  <AppShell>
    <div v-if="!device" class="py-16 text-center space-y-3">
      <p class="text-zinc-500 dark:text-zinc-400">Device not found.</p>
      <UButton to="/devices" color="neutral" variant="soft" icon="i-lucide-arrow-left">
        Back to Devices
      </UButton>
    </div>

    <div v-else class="space-y-6">
      <!-- Breadcrumb + Header -->
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <RouterLink
            to="/devices"
            class="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 mb-2"
          >
            <UIcon name="i-lucide-arrow-left" class="w-3.5 h-3.5" />
            <span>All Devices</span>
          </RouterLink>
          <div class="flex items-center gap-3 flex-wrap">
            <h1 class="text-2xl font-bold tracking-tight">{{ device.name }}</h1>
            <UBadge :color="online ? 'success' : 'neutral'" variant="subtle">
              <span
                class="w-2 h-2 rounded-full mr-1.5"
                :class="online ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'"
              />
              {{ online ? 'Online' : 'Offline' }}
            </UBadge>
          </div>
          <p v-if="device.description" class="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {{ device.description }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <UButton color="primary" icon="i-lucide-code-2" @click="snippetsOpen = true">
            Connect Snippets
          </UButton>
          <UButton color="neutral" variant="soft" icon="i-lucide-settings" @click="settingsOpen = true">
            Settings
          </UButton>
          <UButton color="error" variant="ghost" icon="i-lucide-trash-2" @click="deleteOpen = true" />
        </div>
      </div>

      <!-- Auth Token & Status strip -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <UCard class="lg:col-span-2">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span class="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Device Auth Token
            </span>
            <div class="flex items-center gap-1">
              <UButton
                size="xs"
                color="neutral"
                variant="ghost"
                :icon="showToken ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                @click="showToken = !showToken"
              >
                {{ showToken ? 'Hide' : 'Reveal' }}
              </UButton>
              <UButton
                size="xs"
                color="primary"
                variant="soft"
                :icon="tokenCopied ? 'i-lucide-check' : 'i-lucide-copy'"
                @click="copyToken"
              >
                {{ tokenCopied ? 'Copied' : 'Copy' }}
              </UButton>
              <UButton
                size="xs"
                color="neutral"
                variant="ghost"
                icon="i-lucide-refresh-cw"
                :loading="regenBusy"
                title="Rotate token"
                @click="onRegenerateToken"
              />
            </div>
          </div>
          <code class="block text-sm font-mono bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2 break-all">
            {{ maskedToken }}
          </code>
        </UCard>

        <UCard>
          <div class="space-y-2 text-sm">
            <div class="flex items-center justify-between">
              <span class="text-zinc-500 dark:text-zinc-400">Last Sync</span>
              <span class="font-medium">{{ formatRelativeTime(device.last_seen, nowMs) }}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-zinc-500 dark:text-zinc-400">Offline Timeout</span>
              <span class="font-medium">{{ device.offline_timeout_seconds || 300 }}s</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-zinc-500 dark:text-zinc-400">Discovered Pins</span>
              <span class="font-medium">{{ devicePins.length }}</span>
            </div>
          </div>
        </UCard>
      </div>

      <!-- Raw Pin Inspector -->
      <UCard>
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-semibold">Raw Pin Inspector</h2>
              <p class="text-xs text-zinc-500 dark:text-zinc-400">
                Pins appear automatically on sync. Set a desired value to send a command on the device's next poll.
              </p>
            </div>
            <UButton size="xs" color="neutral" variant="soft" icon="i-lucide-plus" @click="openSetCommand()">
              Add Command Pin
            </UButton>
          </div>
        </template>

        <div v-if="devicePins.length === 0" class="py-10 text-center space-y-3">
          <UIcon name="i-lucide-radio" class="w-8 h-8 text-zinc-400 mx-auto" />
          <p class="text-sm text-zinc-500 dark:text-zinc-400">
            Waiting for first sync from this device.
          </p>
          <UButton size="sm" color="primary" variant="soft" icon="i-lucide-code-2" @click="snippetsOpen = true">
            View cURL / ESP32 / Simulator Snippet
          </UButton>
        </div>

        <div v-else class="overflow-x-auto -mx-4 sm:mx-0">
          <table class="w-full text-sm text-left">
            <thead>
              <tr class="border-b border-zinc-200 dark:border-zinc-800 text-xs uppercase tracking-wider text-zinc-500">
                <th class="py-2.5 px-4">Pin Key</th>
                <th class="py-2.5 px-4">Reported Value</th>
                <th class="py-2.5 px-4">Desired Command</th>
                <th class="py-2.5 px-4">Updated</th>
                <th class="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              <tr
                v-for="pin in devicePins"
                :key="pin.id"
                class="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40"
              >
                <td class="py-3 px-4 font-mono font-medium text-emerald-600 dark:text-emerald-400">
                  {{ pin.key }}
                </td>
                <td class="py-3 px-4 font-mono">
                  {{ formatPinValue(pin.reported_value) }}
                </td>
                <td class="py-3 px-4">
                  <div class="flex items-center gap-2">
                    <span
                      v-if="pin.desired_value !== null && pin.desired_value !== undefined"
                      class="font-mono text-xs px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-300"
                    >
                      {{ formatPinValue(pin.desired_value) }}
                    </span>
                    <span v-else class="text-xs text-zinc-400">—</span>
                    <UBadge v-if="isPendingSync(pin)" color="warning" variant="subtle" size="xs">
                      Pending sync
                    </UBadge>
                  </div>
                </td>
                <td class="py-3 px-4 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                  {{ formatRelativeTime(pin.reported_at || pin.updated, nowMs) }}
                </td>
                <td class="py-3 px-4 text-right whitespace-nowrap">
                  <div class="inline-flex items-center gap-1">
                    <UButton
                      size="xs"
                      color="neutral"
                      variant="soft"
                      icon="i-lucide-send"
                      @click="openSetCommand(pin)"
                    >
                      Set Desired
                    </UButton>
                    <UButton
                      v-if="pin.desired_value !== null && pin.desired_value !== undefined"
                      size="xs"
                      color="neutral"
                      variant="ghost"
                      icon="i-lucide-x"
                      title="Clear desired state"
                      @click="onClearDesired(pin)"
                    />
                    <UButton
                      size="xs"
                      color="error"
                      variant="ghost"
                      icon="i-lucide-trash-2"
                      title="Delete pin"
                      @click="onRemovePin(pin)"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </UCard>

      <!-- Snippets Modal -->
      <DeviceSnippetsModal v-model:open="snippetsOpen" :device="device" />

      <!-- Set Desired Command Modal -->
      <UModal
        v-model:open="commandModalOpen"
        title="Set Desired Pin State"
        description="Returned to the device inside response.desired on its next /api/wynk/sync call."
      >
        <template #body>
          <form id="cmd-form" class="space-y-4" @submit.prevent="onSaveCommand">
            <UFormField label="Pin Key" required>
              <UInput
                v-model="cmdPinKey"
                :disabled="cmdPinLocked"
                placeholder="e.g. relay, fan_speed, V1"
                class="w-full font-mono"
                required
              />
            </UFormField>
            <UFormField
              label="Desired Value"
              description="Accepts booleans (true/false), numbers (42), strings, or leave blank to clear."
            >
              <UInput v-model="cmdValueStr" placeholder="e.g. true or 75" class="w-full font-mono" autofocus />
            </UFormField>
          </form>
        </template>
        <template #footer>
          <div class="flex justify-end gap-2 w-full">
            <UButton color="neutral" variant="ghost" @click="commandModalOpen = false">Cancel</UButton>
            <UButton type="submit" form="cmd-form" color="primary" :loading="savingCmd">
              Save Desired State
            </UButton>
          </div>
        </template>
      </UModal>

      <!-- Edit Device Settings Modal -->
      <UModal v-model:open="settingsOpen" title="Device Settings">
        <template #body>
          <form id="edit-device-form" class="space-y-4" @submit.prevent="onSaveSettings">
            <UFormField label="Name" required>
              <UInput v-model="editName" class="w-full" required />
            </UFormField>
            <UFormField label="Description">
              <UTextarea v-model="editDesc" class="w-full" :rows="2" />
            </UFormField>
            <UFormField label="Offline Timeout (seconds)">
              <UInput v-model.number="editTimeout" type="number" min="5" max="604800" class="w-full" />
            </UFormField>
          </form>
        </template>
        <template #footer>
          <div class="flex justify-end gap-2 w-full">
            <UButton color="neutral" variant="ghost" @click="settingsOpen = false">Cancel</UButton>
            <UButton type="submit" form="edit-device-form" color="primary" :loading="savingSettings">
              Save Changes
            </UButton>
          </div>
        </template>
      </UModal>

      <!-- Delete Confirmation Modal -->
      <UModal
        v-model:open="deleteOpen"
        title="Delete Device"
        :description="`Delete ${device.name}? All discovered pins and telemetry history for this device will be permanently removed.`"
      >
        <template #footer>
          <div class="flex justify-end gap-2 w-full">
            <UButton color="neutral" variant="ghost" @click="deleteOpen = false">Cancel</UButton>
            <UButton color="error" @click="onDeleteDevice">Delete permanently</UButton>
          </div>
        </template>
      </UModal>
    </div>
  </AppShell>
</template>
