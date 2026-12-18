<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions
} from 'chart.js'
import { fetchPinHistory, fetchPublicPinHistory } from '@/lib/pb'
import { useTheme } from '@/composables/useTheme'
import type { ChartWidgetConfig, HistoryPoint, HistoryRange, PinRecord } from '@/lib/types'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler)

const props = defineProps<{
  config: ChartWidgetConfig
  pinLookup: Map<string, PinRecord>
  shareToken?: string
}>()

const { theme } = useTheme()

const ranges: HistoryRange[] = ['1h', '6h', '24h', '7d', '30d']
const selectedRange = ref<HistoryRange>(props.config.range || '24h')
const loading = ref(false)
const seriesPoints = ref<Record<string, HistoryPoint[]>>({})

const activeSeries = computed(() =>
  (props.config.series || []).filter((s) => s.deviceId && s.pinKey).slice(0, 4)
)

const seriesKey = (deviceId: string, pinKey: string) => `${deviceId}::${pinKey}`

async function loadHistory() {
  if (activeSeries.value.length === 0) {
    seriesPoints.value = {}
    return
  }
  loading.value = true
  try {
    const entries = await Promise.all(
      activeSeries.value.map(async (s) => {
        const res = props.shareToken
          ? await fetchPublicPinHistory(props.shareToken, s.deviceId, s.pinKey, selectedRange.value)
          : await fetchPinHistory(s.deviceId, s.pinKey, selectedRange.value)
        return [seriesKey(s.deviceId, s.pinKey), res.points] as const
      })
    )
    const next: Record<string, HistoryPoint[]> = {}
    for (const [k, pts] of entries) next[k] = pts
    seriesPoints.value = next
  } catch (err) {
    console.warn('Chart history load error:', err)
  } finally {
    loading.value = false
  }
}

onMounted(loadHistory)

watch(
  () => [selectedRange.value, JSON.stringify(activeSeries.value), props.shareToken],
  () => {
    loadHistory()
  }
)

watch(
  () => props.config.range,
  (newRange) => {
    if (newRange && newRange !== selectedRange.value) {
      selectedRange.value = newRange
    }
  }
)

// Live-append latest realtime pin updates onto the chart when viewing short windows
const liveSignature = computed(() =>
  activeSeries.value
    .map((s) => {
      const pin = props.pinLookup.get(seriesKey(s.deviceId, s.pinKey))
      return `${pin?.reported_at || ''}:${JSON.stringify(pin?.reported_value)}`
    })
    .join('|')
)

watch(liveSignature, () => {
  if (selectedRange.value !== '1h' && selectedRange.value !== '6h') return
  for (const s of activeSeries.value) {
    const k = seriesKey(s.deviceId, s.pinKey)
    const pin = props.pinLookup.get(k)
    if (!pin || !pin.reported_at) continue
    const num =
      typeof pin.reported_value === 'number'
        ? pin.reported_value
        : typeof pin.reported_value === 'boolean'
          ? pin.reported_value
            ? 1
            : 0
          : Number(pin.reported_value)
    if (Number.isNaN(num)) continue

    const list = seriesPoints.value[k] ? seriesPoints.value[k].slice() : []
    const last = list[list.length - 1]
    if (!last || last.ts !== pin.reported_at) {
      list.push({ ts: pin.reported_at, avg: num, min: num, max: num, count: 1 })
      if (list.length > 360) list.shift()
      seriesPoints.value = { ...seriesPoints.value, [k]: list }
    }
  }
})

function formatAxisLabel(ts: string): string {
  const normalized = ts.includes('T') ? ts : ts.replace(' ', 'T')
  const d = new Date(normalized)
  if (Number.isNaN(d.getTime())) return ts
  if (selectedRange.value === '1h' || selectedRange.value === '6h' || selectedRange.value === '24h') {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit' })
}

// Merge timestamps across all series into a sorted shared timeline
const chartData = computed(() => {
  const tsSet = new Set<string>()
  for (const s of activeSeries.value) {
    const pts = seriesPoints.value[seriesKey(s.deviceId, s.pinKey)] || []
    for (const p of pts) tsSet.add(p.ts)
  }
  const sortedTs = Array.from(tsSet).sort()
  const labels = sortedTs.map(formatAxisLabel)

  const datasets = activeSeries.value.map((s) => {
    const k = seriesKey(s.deviceId, s.pinKey)
    const map = new Map<string, number>()
    for (const p of seriesPoints.value[k] || []) {
      map.set(p.ts, p.avg)
    }
    const color = s.color || '#10b981'
    return {
      label: s.label || s.pinKey,
      data: sortedTs.map((ts) => (map.has(ts) ? map.get(ts)! : null)),
      borderColor: color,
      backgroundColor: `${color}22`,
      borderWidth: 2,
      pointRadius: sortedTs.length > 40 ? 0 : 2.5,
      pointHoverRadius: 4,
      tension: 0.3,
      spanGaps: true,
      fill: props.config.fillArea ?? activeSeries.value.length === 1
    }
  })

  return { labels, datasets }
})

const hasAnyPoints = computed(() =>
  Object.values(seriesPoints.value).some((pts) => pts && pts.length > 0)
)

const chartOptions = computed<ChartOptions<'line'>>(() => {
  const dark = theme.value === 'dark'
  const gridColor = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'
  const tickColor = dark ? '#a1a1aa' : '#71717a'

  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false
    },
    plugins: {
      legend: {
        display: props.config.showLegend ?? activeSeries.value.length > 1,
        position: 'top',
        align: 'start',
        labels: {
          color: tickColor,
          boxWidth: 10,
          boxHeight: 10,
          usePointStyle: true,
          pointStyle: 'circle',
          font: { size: 11 }
        }
      },
      tooltip: {
        backgroundColor: dark ? '#18181b' : '#ffffff',
        titleColor: dark ? '#f4f4f5' : '#18181b',
        bodyColor: dark ? '#d4d4d8' : '#3f3f46',
        borderColor: dark ? '#27272a' : '#e4e4e7',
        borderWidth: 1,
        callbacks: {
          label(ctx) {
            const v = ctx.parsed.y
            const unit = props.config.unit ? ` ${props.config.unit}` : ''
            return ` ${ctx.dataset.label}: ${v !== null && v !== undefined ? v : '—'}${unit}`
          }
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: tickColor,
          maxTicksLimit: 6,
          font: { size: 10 }
        }
      },
      y: {
        grid: { color: gridColor },
        ticks: {
          color: tickColor,
          maxTicksLimit: 5,
          font: { size: 10 },
          callback(value) {
            return props.config.unit ? `${value}${props.config.unit}` : value
          }
        }
      }
    }
  }
})
</script>

<template>
  <div class="flex flex-col h-full gap-2">
    <!-- Time range bar -->
    <div class="flex items-center justify-between gap-2">
      <div class="inline-flex items-center rounded-lg bg-zinc-100 dark:bg-zinc-950 p-0.5 border border-zinc-200 dark:border-zinc-800">
        <button
          v-for="r in ranges"
          :key="r"
          type="button"
          class="px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer"
          :class="
            selectedRange === r
              ? 'bg-white dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
              : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
          "
          @click="selectedRange = r"
        >
          {{ r }}
        </button>
      </div>

      <button
        type="button"
        class="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 p-1 rounded cursor-pointer"
        title="Refresh chart"
        @click="loadHistory"
      >
        <UIcon name="i-lucide-refresh-cw" class="w-3.5 h-3.5" :class="loading ? 'animate-spin' : ''" />
      </button>
    </div>

    <!-- Chart canvas -->
    <div class="relative flex-1 min-h-[190px] w-full">
      <div
        v-if="activeSeries.length === 0"
        class="absolute inset-0 flex items-center justify-center text-xs text-zinc-500"
      >
        No series configured. Edit widget to bind 1–4 pins.
      </div>
      <div
        v-else-if="!loading && !hasAnyPoints"
        class="absolute inset-0 flex items-center justify-center text-xs text-zinc-500"
      >
        No telemetry data in the last {{ selectedRange }}.
      </div>
      <Line v-else :data="chartData" :options="chartOptions" />
    </div>
  </div>
</template>
