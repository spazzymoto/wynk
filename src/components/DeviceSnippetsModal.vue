<script setup lang="ts">
import { computed, ref } from 'vue'
import { getApiBaseUrl } from '@/lib/pb'
import { buildDeviceSnippets, type SnippetTab } from '@/lib/snippets'
import type { DeviceRecord } from '@/lib/types'

const props = defineProps<{
  open: boolean
  device: DeviceRecord
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const activeTab = ref<SnippetTab['id']>('curl')
const copiedId = ref<string | null>(null)

const apiBase = computed(() => getApiBaseUrl())
const snippets = computed(() => buildDeviceSnippets(apiBase.value, props.device.token || ''))
const currentSnippet = computed(() => snippets.value.find((s) => s.id === activeTab.value) || snippets.value[0])

const simCommand = computed(
  () => `npm run sim -- --token=${props.device.token || 'YOUR_TOKEN'} --url=${apiBase.value}`
)

async function copyText(text: string, id: string) {
  try {
    await navigator.clipboard.writeText(text)
    copiedId.value = id
    setTimeout(() => {
      if (copiedId.value === id) copiedId.value = null
    }, 1800)
  } catch {
    // ignore clipboard failure
  }
}
</script>

<template>
  <UModal
    :open="open"
    title="Connect Device"
    :description="`Send telemetry to Wynk from ${device.name} over simple HTTP POST.`"
    :ui="{ content: 'max-w-2xl' }"
    @update:open="emit('update:open', $event)"
  >
    <template #body>
      <div class="space-y-4">
        <!-- Language selector tabs -->
        <div class="flex flex-wrap gap-1.5 border-b border-zinc-200 dark:border-zinc-800 pb-3">
          <UButton
            v-for="tab in snippets"
            :key="tab.id"
            size="xs"
            :color="activeTab === tab.id ? 'primary' : 'neutral'"
            :variant="activeTab === tab.id ? 'solid' : 'soft'"
            @click="activeTab = tab.id"
          >
            {{ tab.label }}
          </UButton>
        </div>

        <!-- Code block -->
        <div class="relative rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 overflow-hidden">
          <div class="flex items-center justify-between px-3 py-2 border-b border-zinc-800 text-xs text-zinc-400">
            <span>{{ currentSnippet.label }} — POST /api/wynk/sync</span>
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              :icon="copiedId === currentSnippet.id ? 'i-lucide-check' : 'i-lucide-copy'"
              @click="copyText(currentSnippet.code, currentSnippet.id)"
            >
              {{ copiedId === currentSnippet.id ? 'Copied' : 'Copy' }}
            </UButton>
          </div>
          <pre class="p-4 text-xs leading-relaxed overflow-x-auto font-mono"><code>{{ currentSnippet.code }}</code></pre>
        </div>

        <!-- Mock simulator box -->
        <div class="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <UIcon name="i-lucide-terminal" class="w-4 h-4" />
              <span>Test immediately with the local simulator</span>
            </div>
            <UButton
              size="xs"
              color="primary"
              variant="soft"
              :icon="copiedId === 'sim' ? 'i-lucide-check' : 'i-lucide-copy'"
              @click="copyText(simCommand, 'sim')"
            >
              {{ copiedId === 'sim' ? 'Copied' : 'Copy' }}
            </UButton>
          </div>
          <code class="block text-xs font-mono text-zinc-700 dark:text-zinc-300 break-all">
            {{ simCommand }}
          </code>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex justify-end w-full">
        <UButton color="neutral" variant="soft" @click="emit('update:open', false)">Done</UButton>
      </div>
    </template>
  </UModal>
</template>
