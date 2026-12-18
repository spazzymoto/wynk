<script setup lang="ts">
import { computed } from 'vue'
import { isDeviceOnline } from '@/lib/pb'
import ValueWidget from './widgets/ValueWidget.vue'
import GaugeWidget from './widgets/GaugeWidget.vue'
import LineChartWidget from './widgets/LineChartWidget.vue'
import StatusLedWidget from './widgets/StatusLedWidget.vue'
import type {
  ChartWidgetConfig,
  DeviceRecord,
  GaugeWidgetConfig,
  LedWidgetConfig,
  PinRecord,
  ValueWidgetConfig,
  WidgetRecord,
  WidgetSize
} from '@/lib/types'

const props = defineProps<{
  widget: WidgetRecord
  deviceMap: Map<string, DeviceRecord>
  pinLookup: Map<string, PinRecord>
  nowMs: number
  editing?: boolean
  shareToken?: string
}>()

const emit = defineEmits<{
  edit: [widget: WidgetRecord]
  delete: [widget: WidgetRecord]
  resize: [widget: WidgetRecord, size: WidgetSize]
}>()

const sizeClass = computed(() => {
  switch (props.widget.size) {
    case 'full':
      return 'col-span-1 md:col-span-2 lg:col-span-4'
    case 'lg':
      return 'col-span-1 md:col-span-2 lg:col-span-3'
    case 'md':
      return 'col-span-1 md:col-span-2'
    default:
      return 'col-span-1'
  }
})

const sizeLabels: Record<WidgetSize, string> = {
  sm: 'S',
  md: 'M',
  lg: 'W',
  full: 'Full'
}

const nextSizeOrder: WidgetSize[] = ['sm', 'md', 'lg', 'full']

function cycleSize() {
  const idx = nextSizeOrder.indexOf(props.widget.size)
  const next = nextSizeOrder[(idx + 1) % nextSizeOrder.length]
  emit('resize', props.widget, next)
}

const primaryDeviceId = computed(() => {
  const cfg = props.widget.config || {}
  if (props.widget.type === 'chart' && Array.isArray(cfg.series) && cfg.series[0]?.deviceId) {
    return cfg.series[0].deviceId
  }
  return cfg.deviceId || ''
})

const primaryDevice = computed(() =>
  primaryDeviceId.value ? props.deviceMap.get(primaryDeviceId.value) : undefined
)

const primaryOnline = computed(() =>
  primaryDevice.value ? isDeviceOnline(primaryDevice.value, props.nowMs) : false
)

const boundPin = computed(() => {
  const cfg = props.widget.config || {}
  if (!cfg.deviceId || !cfg.pinKey) return undefined
  return props.pinLookup.get(`${cfg.deviceId}::${cfg.pinKey}`)
})

const chartDeviceLabel = computed(() => {
  if (props.widget.type !== 'chart') return primaryDevice.value?.name || ''
  const series = (props.widget.config?.series || []) as Array<{ deviceId?: string }>
  const names = Array.from(
    new Set(
      series
        .map((s) => (s.deviceId ? props.deviceMap.get(s.deviceId)?.name : ''))
        .filter(Boolean)
    )
  )
  if (names.length === 0) return ''
  if (names.length === 1) return names[0]
  return `${names.length} devices`
})
</script>

<template>
  <div
    :data-widget-id="widget.id"
    :class="[
      sizeClass,
      'rounded-xl border bg-white dark:bg-zinc-900/70 p-4 flex flex-col transition-all shadow-sm',
      editing
        ? 'border-dashed border-emerald-500/60 dark:border-emerald-500/50 ring-1 ring-emerald-500/15'
        : 'border-zinc-200/90 dark:border-zinc-800/90'
    ]"
  >
    <!-- Header -->
    <div class="flex items-center justify-between gap-2 mb-3">
      <div class="flex items-center gap-2 min-w-0">
        <button
          v-if="editing"
          type="button"
          class="wynk-drag-handle cursor-grab active:cursor-grabbing text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-0.5 -ml-1"
          title="Drag to reorder"
        >
          <UIcon name="i-lucide-grip-vertical" class="w-4 h-4" />
        </button>

        <div class="min-w-0">
          <h3 class="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
            {{ widget.title }}
          </h3>
          <div v-if="chartDeviceLabel" class="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span
              v-if="primaryDevice"
              class="w-1.5 h-1.5 rounded-full shrink-0"
              :class="primaryOnline ? 'bg-emerald-500' : 'bg-zinc-400 dark:bg-zinc-600'"
            />
            <span class="truncate">{{ chartDeviceLabel }}</span>
          </div>
        </div>
      </div>

      <!-- Edit controls -->
      <div v-if="editing" class="flex items-center gap-1 shrink-0">
        <UButton
          size="xs"
          color="neutral"
          variant="soft"
          title="Cycle widget width (Small / Medium / Wide / Full)"
          @click="cycleSize"
        >
          {{ sizeLabels[widget.size] }}
        </UButton>
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          icon="i-lucide-pencil"
          title="Configure widget"
          @click="emit('edit', widget)"
        />
        <UButton
          size="xs"
          color="error"
          variant="ghost"
          icon="i-lucide-trash-2"
          title="Remove widget"
          @click="emit('delete', widget)"
        />
      </div>
    </div>

    <!-- Widget body -->
    <div class="flex-1 min-h-0">
      <ValueWidget
        v-if="widget.type === 'value'"
        :config="(widget.config as ValueWidgetConfig)"
        :pin="boundPin"
        :now-ms="nowMs"
      />
      <GaugeWidget
        v-else-if="widget.type === 'gauge'"
        :config="(widget.config as GaugeWidgetConfig)"
        :pin="boundPin"
        :now-ms="nowMs"
      />
      <LineChartWidget
        v-else-if="widget.type === 'chart'"
        :config="(widget.config as ChartWidgetConfig)"
        :pin-lookup="pinLookup"
        :share-token="shareToken"
      />
      <StatusLedWidget
        v-else-if="widget.type === 'led'"
        :config="(widget.config as LedWidgetConfig)"
        :pin="boundPin"
        :now-ms="nowMs"
      />
    </div>
  </div>
</template>
