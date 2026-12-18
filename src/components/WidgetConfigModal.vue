<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type {
  ChartSeriesConfig,
  DeviceRecord,
  HistoryRange,
  PinRecord,
  ThresholdRule,
  WidgetRecord,
  WidgetSize,
  WidgetType
} from '@/lib/types'

const props = defineProps<{
  open: boolean
  widget?: WidgetRecord | null
  devices: DeviceRecord[]
  getPinsForDevice: (deviceId: string) => PinRecord[]
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  save: [
    payload: {
      id?: string
      type: WidgetType
      title: string
      size: WidgetSize
      config: Record<string, any>
    }
  ]
}>()

const SERIES_COLORS = ['#10b981', '#38bdf8', '#f59e0b', '#f43f5e', '#a78bfa', '#ec4899']

const type = ref<WidgetType>('value')
const title = ref('')
const size = ref<WidgetSize>('sm')

// Shared single-pin binding (value, gauge, led)
const deviceId = ref('')
const pinKey = ref('')

// Value config
const unit = ref('')
const prefix = ref('')
const decimals = ref<number | undefined>(1)
const thresholds = ref<ThresholdRule[]>([])

// Gauge config
const gaugeMin = ref(0)
const gaugeMax = ref(100)

// LED config
const ledMode = ref<'boolean' | 'threshold' | 'equals'>('boolean')
const ledThresholdOp = ref<'gt' | 'gte' | 'lt' | 'lte'>('gt')
const ledThresholdValue = ref(0)
const ledMatchValue = ref('')
const ledOnColor = ref<'emerald' | 'sky' | 'amber' | 'rose' | 'violet'>('emerald')
const ledOffColor = ref<'zinc' | 'rose' | 'amber' | 'emerald'>('zinc')
const ledOnLabel = ref('ACTIVE')
const ledOffLabel = ref('INACTIVE')

// Chart config (1-4 series)
const chartRange = ref<HistoryRange>('24h')
const chartUnit = ref('')
const chartShowLegend = ref(true)
const chartFillArea = ref(true)
const chartSeries = ref<ChartSeriesConfig[]>([])

const formError = ref('')

const isEdit = computed(() => Boolean(props.widget?.id))

const typeOptions = [
  { value: 'value' as const, label: 'Value Display', icon: 'i-lucide-hash' },
  { value: 'gauge' as const, label: 'Gauge', icon: 'i-lucide-gauge' },
  { value: 'chart' as const, label: 'Line Chart', icon: 'i-lucide-line-chart' },
  { value: 'led' as const, label: 'Status LED', icon: 'i-lucide-circle-dot' }
]

const sizeOptions: Array<{ value: WidgetSize; label: string }> = [
  { value: 'sm', label: 'Small (1 col)' },
  { value: 'md', label: 'Medium (2 cols)' },
  { value: 'lg', label: 'Wide (3 cols)' },
  { value: 'full', label: 'Full Width' }
]

const availablePinsForSelectedDevice = computed(() =>
  deviceId.value ? props.getPinsForDevice(deviceId.value) : []
)

function resetFromWidget() {
  formError.value = ''
  const w = props.widget
  const firstDev = props.devices[0]?.id || ''

  if (!w) {
    type.value = 'value'
    title.value = ''
    size.value = 'sm'
    deviceId.value = firstDev
    pinKey.value = firstDev ? props.getPinsForDevice(firstDev)[0]?.key || '' : ''
    unit.value = ''
    prefix.value = ''
    decimals.value = 1
    thresholds.value = []
    gaugeMin.value = 0
    gaugeMax.value = 100
    ledMode.value = 'boolean'
    ledThresholdOp.value = 'gt'
    ledThresholdValue.value = 0
    ledMatchValue.value = ''
    ledOnColor.value = 'emerald'
    ledOffColor.value = 'zinc'
    ledOnLabel.value = 'ACTIVE'
    ledOffLabel.value = 'INACTIVE'
    chartRange.value = '24h'
    chartUnit.value = ''
    chartShowLegend.value = true
    chartFillArea.value = true
    chartSeries.value = [
      {
        deviceId: firstDev,
        pinKey: firstDev ? props.getPinsForDevice(firstDev)[0]?.key || '' : '',
        label: '',
        color: SERIES_COLORS[0]
      }
    ]
    return
  }

  type.value = w.type
  title.value = w.title
  size.value = w.size
  const cfg = w.config || {}

  deviceId.value = cfg.deviceId || firstDev
  pinKey.value = cfg.pinKey || ''
  unit.value = cfg.unit || ''
  prefix.value = cfg.prefix || ''
  decimals.value = typeof cfg.decimals === 'number' ? cfg.decimals : undefined
  thresholds.value = Array.isArray(cfg.thresholds) ? cfg.thresholds.map((t: ThresholdRule) => ({ ...t })) : []
  gaugeMin.value = typeof cfg.min === 'number' ? cfg.min : 0
  gaugeMax.value = typeof cfg.max === 'number' ? cfg.max : 100
  ledMode.value = cfg.mode || 'boolean'
  ledThresholdOp.value = cfg.thresholdOp || 'gt'
  ledThresholdValue.value = typeof cfg.thresholdValue === 'number' ? cfg.thresholdValue : 0
  ledMatchValue.value = cfg.matchValue || ''
  ledOnColor.value = cfg.onColor || 'emerald'
  ledOffColor.value = cfg.offColor || 'zinc'
  ledOnLabel.value = cfg.onLabel || 'ACTIVE'
  ledOffLabel.value = cfg.offLabel || 'INACTIVE'
  chartRange.value = cfg.range || '24h'
  chartUnit.value = cfg.unit || ''
  chartShowLegend.value = cfg.showLegend ?? true
  chartFillArea.value = cfg.fillArea ?? true
  chartSeries.value =
    Array.isArray(cfg.series) && cfg.series.length > 0
      ? cfg.series.map((s: ChartSeriesConfig) => ({ ...s }))
      : [{ deviceId: firstDev, pinKey: '', label: '', color: SERIES_COLORS[0] }]
}

watch(
  () => [props.open, props.widget],
  ([isOpen]) => {
    if (isOpen) resetFromWidget()
  },
  { immediate: true }
)

watch(type, (newType) => {
  if (!isEdit.value) {
    size.value = newType === 'chart' ? 'lg' : 'sm'
  }
})

function addThreshold() {
  thresholds.value.push({ op: 'gt', value: 30, color: 'rose' })
}

function removeThreshold(idx: number) {
  thresholds.value.splice(idx, 1)
}

function addSeries() {
  if (chartSeries.value.length >= 4) return
  const dev = props.devices[0]?.id || ''
  chartSeries.value.push({
    deviceId: dev,
    pinKey: '',
    label: '',
    color: SERIES_COLORS[chartSeries.value.length % SERIES_COLORS.length]
  })
}

function removeSeries(idx: number) {
  if (chartSeries.value.length <= 1) return
  chartSeries.value.splice(idx, 1)
}

function onSubmit() {
  formError.value = ''
  const finalTitle = title.value.trim() || (type.value === 'chart' ? 'Telemetry Chart' : pinKey.value.trim() || 'Widget')

  let config: Record<string, any> = {}

  if (type.value === 'chart') {
    const validSeries = chartSeries.value
      .filter((s) => s.deviceId && s.pinKey.trim())
      .map((s) => ({
        deviceId: s.deviceId,
        pinKey: s.pinKey.trim(),
        label: s.label?.trim() || s.pinKey.trim(),
        color: s.color || SERIES_COLORS[0]
      }))
    if (validSeries.length === 0) {
      formError.value = 'Add at least one device + pin series for the chart.'
      return
    }
    config = {
      range: chartRange.value,
      unit: chartUnit.value.trim(),
      showLegend: chartShowLegend.value,
      fillArea: chartFillArea.value,
      series: validSeries
    }
  } else {
    if (!deviceId.value || !pinKey.value.trim()) {
      formError.value = 'Please select a device and enter or pick a pin key.'
      return
    }

    if (type.value === 'value') {
      config = {
        deviceId: deviceId.value,
        pinKey: pinKey.value.trim(),
        unit: unit.value.trim(),
        prefix: prefix.value.trim(),
        decimals: decimals.value === undefined || String(decimals.value) === '' ? undefined : Number(decimals.value),
        thresholds: thresholds.value
      }
    } else if (type.value === 'gauge') {
      config = {
        deviceId: deviceId.value,
        pinKey: pinKey.value.trim(),
        unit: unit.value.trim(),
        min: Number(gaugeMin.value),
        max: Number(gaugeMax.value),
        decimals: decimals.value === undefined || String(decimals.value) === '' ? 1 : Number(decimals.value)
      }
    } else if (type.value === 'led') {
      config = {
        deviceId: deviceId.value,
        pinKey: pinKey.value.trim(),
        mode: ledMode.value,
        thresholdOp: ledThresholdOp.value,
        thresholdValue: Number(ledThresholdValue.value),
        matchValue: ledMatchValue.value,
        onColor: ledOnColor.value,
        offColor: ledOffColor.value,
        onLabel: ledOnLabel.value.trim() || 'ACTIVE',
        offLabel: ledOffLabel.value.trim() || 'INACTIVE'
      }
    }
  }

  emit('save', {
    id: props.widget?.id,
    type: type.value,
    title: finalTitle,
    size: size.value,
    config
  })
}
</script>

<template>
  <UModal
    :open="open"
    :title="isEdit ? 'Edit Widget' : 'Add Widget'"
    :ui="{ content: 'max-w-xl' }"
    @update:open="emit('update:open', $event)"
  >
    <template #body>
      <form id="widget-config-form" class="space-y-4" @submit.prevent="onSubmit">
        <!-- Widget type picker -->
        <UFormField label="Widget Type">
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              v-for="opt in typeOptions"
              :key="opt.value"
              type="button"
              class="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer"
              :class="
                type === opt.value
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              "
              @click="type = opt.value"
            >
              <UIcon :name="opt.icon" class="w-4 h-4" />
              <span>{{ opt.label }}</span>
            </button>
          </div>
        </UFormField>

        <!-- Title & Size -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <UFormField label="Title" required>
            <UInput v-model="title" placeholder="e.g. Living Room Temp" class="w-full" />
          </UFormField>

          <UFormField label="Card Width">
            <select
              v-model="size"
              class="w-full h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm"
            >
              <option v-for="s in sizeOptions" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
          </UFormField>
        </div>

        <!-- Single-pin binding (value / gauge / led) -->
        <template v-if="type !== 'chart'">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <UFormField label="Device" required>
              <select
                v-model="deviceId"
                class="w-full h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm"
              >
                <option value="" disabled>Select device...</option>
                <option v-for="d in devices" :key="d.id" :value="d.id">{{ d.name }}</option>
              </select>
            </UFormField>

            <UFormField label="Pin Key" required>
              <UInput
                v-model="pinKey"
                list="wynk-single-pins"
                placeholder="e.g. temp or V0"
                class="w-full font-mono"
              />
              <datalist id="wynk-single-pins">
                <option v-for="p in availablePinsForSelectedDevice" :key="p.id" :value="p.key" />
              </datalist>
            </UFormField>
          </div>

          <!-- Value options -->
          <template v-if="type === 'value'">
            <div class="grid grid-cols-3 gap-3">
              <UFormField label="Prefix">
                <UInput v-model="prefix" placeholder="e.g. $" class="w-full" />
              </UFormField>
              <UFormField label="Unit">
                <UInput v-model="unit" placeholder="e.g. °C, %" class="w-full" />
              </UFormField>
              <UFormField label="Decimals">
                <UInput v-model.number="decimals" type="number" min="0" max="6" placeholder="1" class="w-full" />
              </UFormField>
            </div>

            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-medium text-zinc-600 dark:text-zinc-400">Color Thresholds (optional)</span>
                <UButton size="xs" color="neutral" variant="soft" icon="i-lucide-plus" @click="addThreshold">
                  Add Rule
                </UButton>
              </div>
              <div v-for="(rule, idx) in thresholds" :key="idx" class="flex items-center gap-2">
                <select
                  v-model="rule.op"
                  class="h-8 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 text-xs"
                >
                  <option value="gt">&gt;</option>
                  <option value="gte">&gt;=</option>
                  <option value="lt">&lt;</option>
                  <option value="lte">&lt;=</option>
                </select>
                <UInput v-model.number="rule.value" type="number" step="any" size="xs" class="w-24" />
                <select
                  v-model="rule.color"
                  class="h-8 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 text-xs flex-1"
                >
                  <option value="emerald">Emerald</option>
                  <option value="sky">Sky</option>
                  <option value="amber">Amber</option>
                  <option value="rose">Rose</option>
                  <option value="violet">Violet</option>
                </select>
                <UButton size="xs" color="error" variant="ghost" icon="i-lucide-x" @click="removeThreshold(idx)" />
              </div>
            </div>
          </template>

          <!-- Gauge options -->
          <template v-else-if="type === 'gauge'">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <UFormField label="Min">
                <UInput v-model.number="gaugeMin" type="number" step="any" class="w-full" />
              </UFormField>
              <UFormField label="Max">
                <UInput v-model.number="gaugeMax" type="number" step="any" class="w-full" />
              </UFormField>
              <UFormField label="Unit">
                <UInput v-model="unit" placeholder="°C / %" class="w-full" />
              </UFormField>
              <UFormField label="Decimals">
                <UInput v-model.number="decimals" type="number" min="0" max="4" class="w-full" />
              </UFormField>
            </div>
          </template>

          <!-- LED options -->
          <template v-else-if="type === 'led'">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <UFormField label="Trigger Mode">
                <select
                  v-model="ledMode"
                  class="w-full h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm"
                >
                  <option value="boolean">Boolean (truthy)</option>
                  <option value="threshold">Numeric Threshold</option>
                  <option value="equals">Exact Match</option>
                </select>
              </UFormField>

              <template v-if="ledMode === 'threshold'">
                <UFormField label="Operator">
                  <select
                    v-model="ledThresholdOp"
                    class="w-full h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm"
                  >
                    <option value="gt">&gt;</option>
                    <option value="gte">&gt;=</option>
                    <option value="lt">&lt;</option>
                    <option value="lte">&lt;=</option>
                  </select>
                </UFormField>
                <UFormField label="Threshold">
                  <UInput v-model.number="ledThresholdValue" type="number" step="any" class="w-full" />
                </UFormField>
              </template>

              <UFormField v-else-if="ledMode === 'equals'" label="Match Value" class="sm:col-span-2">
                <UInput v-model="ledMatchValue" placeholder="e.g. running" class="w-full" />
              </UFormField>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <UFormField label="ON Label">
                <UInput v-model="ledOnLabel" placeholder="ACTIVE" class="w-full" />
              </UFormField>
              <UFormField label="OFF Label">
                <UInput v-model="ledOffLabel" placeholder="INACTIVE" class="w-full" />
              </UFormField>
              <UFormField label="ON Color">
                <select
                  v-model="ledOnColor"
                  class="w-full h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm"
                >
                  <option value="emerald">Emerald</option>
                  <option value="sky">Sky</option>
                  <option value="amber">Amber</option>
                  <option value="rose">Rose</option>
                  <option value="violet">Violet</option>
                </select>
              </UFormField>
              <UFormField label="OFF Color">
                <select
                  v-model="ledOffColor"
                  class="w-full h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm"
                >
                  <option value="zinc">Muted Gray</option>
                  <option value="rose">Rose</option>
                  <option value="amber">Amber</option>
                  <option value="emerald">Emerald</option>
                </select>
              </UFormField>
            </div>
          </template>
        </template>

        <!-- Multi-pin Line Chart options -->
        <template v-else>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <UFormField label="Default Range">
              <select
                v-model="chartRange"
                class="w-full h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm"
              >
                <option value="1h">1 hour</option>
                <option value="6h">6 hours</option>
                <option value="24h">24 hours</option>
                <option value="7d">7 days</option>
                <option value="30d">30 days</option>
              </select>
            </UFormField>
            <UFormField label="Y-Axis Unit">
              <UInput v-model="chartUnit" placeholder="e.g. °C" class="w-full" />
            </UFormField>
            <div class="flex items-end gap-3 pb-1.5 col-span-2 sm:col-span-1">
              <label class="flex items-center gap-1.5 text-xs cursor-pointer">
                <input v-model="chartShowLegend" type="checkbox" class="rounded" />
                Legend
              </label>
              <label class="flex items-center gap-1.5 text-xs cursor-pointer">
                <input v-model="chartFillArea" type="checkbox" class="rounded" />
                Fill
              </label>
            </div>
          </div>

          <div class="space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Series (1–4 pins, can span multiple devices)
              </span>
              <UButton
                size="xs"
                color="primary"
                variant="soft"
                icon="i-lucide-plus"
                :disabled="chartSeries.length >= 4"
                @click="addSeries"
              >
                Add Series
              </UButton>
            </div>

            <div
              v-for="(s, idx) in chartSeries"
              :key="idx"
              class="rounded-lg border border-zinc-200 dark:border-zinc-800 p-2.5 space-y-2 bg-zinc-50/50 dark:bg-zinc-950/40"
            >
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  v-model="s.deviceId"
                  class="h-8 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 text-xs"
                >
                  <option value="" disabled>Select device...</option>
                  <option v-for="d in devices" :key="d.id" :value="d.id">{{ d.name }}</option>
                </select>
                <div>
                  <input
                    v-model="s.pinKey"
                    :list="`wynk-series-pins-${idx}`"
                    placeholder="Pin key (e.g. temp)"
                    class="w-full h-8 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 text-xs font-mono"
                  />
                  <datalist :id="`wynk-series-pins-${idx}`">
                    <option v-for="p in getPinsForDevice(s.deviceId)" :key="p.id" :value="p.key" />
                  </datalist>
                </div>
              </div>

              <div class="flex items-center gap-2">
                <input
                  v-model="s.color"
                  type="color"
                  class="w-8 h-7 rounded cursor-pointer border border-zinc-300 dark:border-zinc-700 bg-transparent"
                  title="Line color"
                />
                <input
                  v-model="s.label"
                  placeholder="Legend label (optional)"
                  class="flex-1 h-7 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 text-xs"
                />
                <UButton
                  v-if="chartSeries.length > 1"
                  size="xs"
                  color="error"
                  variant="ghost"
                  icon="i-lucide-trash-2"
                  @click="removeSeries(idx)"
                />
              </div>
            </div>
          </div>
        </template>

        <p v-if="formError" class="text-xs text-rose-500">{{ formError }}</p>
      </form>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2 w-full">
        <UButton color="neutral" variant="ghost" @click="emit('update:open', false)">Cancel</UButton>
        <UButton type="submit" form="widget-config-form" color="primary">
          {{ isEdit ? 'Save Widget' : 'Add Widget' }}
        </UButton>
      </div>
    </template>
  </UModal>
</template>
