<script setup lang="ts">
import { computed } from 'vue'
import { formatPinValue, formatRelativeTime } from '@/lib/pb'
import type { GaugeWidgetConfig, PinRecord } from '@/lib/types'

const props = defineProps<{
  config: GaugeWidgetConfig
  pin?: PinRecord
  nowMs: number
}>()

const minVal = computed(() => (Number.isFinite(Number(props.config.min)) ? Number(props.config.min) : 0))
const maxVal = computed(() => {
  const m = Number(props.config.max)
  return Number.isFinite(m) && m > minVal.value ? m : minVal.value + 100
})

const numVal = computed<number | null>(() => {
  const v = props.pin?.reported_value
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v)
  return null
})

const clampedRatio = computed(() => {
  if (numVal.value === null) return 0
  const ratio = (numVal.value - minVal.value) / (maxVal.value - minVal.value)
  return Math.max(0, Math.min(1, ratio))
})

const strokeColor = computed(() => {
  const v = numVal.value
  if (v === null) return '#52525b'
  const zones = (props.config.zones || []).slice().sort((a, b) => a.upTo - b.upTo)
  if (zones.length > 0) {
    for (const z of zones) {
      if (v <= z.upTo) return z.color
    }
    return zones[zones.length - 1].color
  }
  // Default green -> amber -> rose gradient zones
  if (clampedRatio.value >= 0.85) return '#f43f5e'
  if (clampedRatio.value >= 0.65) return '#f59e0b'
  return '#10b981'
})

// Semicircle arc geometry (radius 72, center 90, 92)
const radius = 72
const circumference = Math.PI * radius
const dashOffset = computed(() => circumference * (1 - clampedRatio.value))

const displayValue = computed(() =>
  numVal.value === null ? '—' : formatPinValue(numVal.value, props.config.decimals ?? 1)
)
</script>

<template>
  <div class="flex flex-col items-center justify-between h-full">
    <div class="relative w-full max-w-[210px] aspect-[18/11] flex items-center justify-center">
      <svg viewBox="0 0 180 110" class="w-full h-full overflow-visible">
        <!-- Track arc -->
        <path
          d="M 18 92 A 72 72 0 0 1 162 92"
          fill="none"
          class="stroke-zinc-200 dark:stroke-zinc-800"
          stroke-width="14"
          stroke-linecap="round"
        />
        <!-- Value arc -->
        <path
          d="M 18 92 A 72 72 0 0 1 162 92"
          fill="none"
          :stroke="strokeColor"
          stroke-width="14"
          stroke-linecap="round"
          :stroke-dasharray="circumference"
          :stroke-dashoffset="dashOffset"
          class="transition-all duration-500 ease-out"
        />
        <!-- Min & Max labels -->
        <text x="18" y="108" text-anchor="middle" class="fill-zinc-400 text-[10px] font-mono">
          {{ minVal }}
        </text>
        <text x="162" y="108" text-anchor="middle" class="fill-zinc-400 text-[10px] font-mono">
          {{ maxVal }}
        </text>
      </svg>

      <!-- Centered value -->
      <div class="absolute inset-x-0 bottom-3 flex flex-col items-center pointer-events-none">
        <div class="flex items-baseline gap-1">
          <span class="text-2xl font-bold font-mono tracking-tight text-zinc-900 dark:text-zinc-50">
            {{ displayValue }}
          </span>
          <span v-if="config.unit" class="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {{ config.unit }}
          </span>
        </div>
      </div>
    </div>

    <div class="w-full flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-500 pt-1">
      <span class="font-mono truncate">{{ config.pinKey || 'unbound' }}</span>
      <span>{{ formatRelativeTime(pin?.reported_at, nowMs) }}</span>
    </div>
  </div>
</template>
