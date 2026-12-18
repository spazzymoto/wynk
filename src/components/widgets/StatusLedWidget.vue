<script setup lang="ts">
import { computed } from 'vue'
import { formatPinValue, formatRelativeTime } from '@/lib/pb'
import type { LedWidgetConfig, PinRecord } from '@/lib/types'

const props = defineProps<{
  config: LedWidgetConfig
  pin?: PinRecord
  nowMs: number
}>()

const isOn = computed(() => {
  const v = props.pin?.reported_value
  if (v === null || v === undefined) return false

  const mode = props.config.mode || 'boolean'
  if (mode === 'boolean') {
    if (typeof v === 'boolean') return v
    if (typeof v === 'number') return v !== 0
    const str = String(v).toLowerCase().trim()
    return str === 'true' || str === '1' || str === 'on' || str === 'high' || str === 'active'
  }

  if (mode === 'equals') {
    return String(v) === String(props.config.matchValue ?? '')
  }

  // threshold mode
  const n = typeof v === 'number' ? v : Number(v)
  const target = Number(props.config.thresholdValue ?? 0)
  if (Number.isNaN(n)) return false
  const op = props.config.thresholdOp || 'gt'
  if (op === 'gt') return n > target
  if (op === 'gte') return n >= target
  if (op === 'lt') return n < target
  if (op === 'lte') return n <= target
  return false
})

const palette: Record<string, { dot: string; glow: string; badge: string }> = {
  emerald: {
    dot: 'bg-emerald-500',
    glow: 'shadow-[0_0_18px_rgba(16,185,129,0.65)]',
    badge: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 border-emerald-500/25'
  },
  sky: {
    dot: 'bg-sky-500',
    glow: 'shadow-[0_0_18px_rgba(14,165,233,0.65)]',
    badge: 'text-sky-600 dark:text-sky-400 bg-sky-500/15 border-sky-500/25'
  },
  amber: {
    dot: 'bg-amber-500',
    glow: 'shadow-[0_0_18px_rgba(245,158,11,0.65)]',
    badge: 'text-amber-600 dark:text-amber-400 bg-amber-500/15 border-amber-500/25'
  },
  rose: {
    dot: 'bg-rose-500',
    glow: 'shadow-[0_0_18px_rgba(244,63,94,0.65)]',
    badge: 'text-rose-600 dark:text-rose-400 bg-rose-500/15 border-rose-500/25'
  },
  violet: {
    dot: 'bg-violet-500',
    glow: 'shadow-[0_0_18px_rgba(139,92,246,0.65)]',
    badge: 'text-violet-600 dark:text-violet-400 bg-violet-500/15 border-violet-500/25'
  },
  zinc: {
    dot: 'bg-zinc-400 dark:bg-zinc-600',
    glow: '',
    badge: 'text-zinc-600 dark:text-zinc-400 bg-zinc-500/10 border-zinc-500/20'
  }
}

const activeStyle = computed(() => {
  const key = isOn.value ? props.config.onColor || 'emerald' : props.config.offColor || 'zinc'
  return palette[key] || palette.zinc
})

const labelText = computed(() =>
  isOn.value ? props.config.onLabel || 'ACTIVE' : props.config.offLabel || 'INACTIVE'
)
</script>

<template>
  <div class="flex flex-col justify-between h-full min-h-[5.5rem]">
    <div class="flex items-center gap-4 my-auto py-2">
      <div
        class="w-11 h-11 rounded-full flex items-center justify-center border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 shrink-0"
      >
        <span
          class="w-5 h-5 rounded-full transition-all duration-300"
          :class="[activeStyle.dot, isOn ? activeStyle.glow : '']"
        />
      </div>

      <div class="min-w-0">
        <span
          class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border"
          :class="activeStyle.badge"
        >
          {{ labelText }}
        </span>
        <div class="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-1 truncate">
          raw: {{ formatPinValue(pin?.reported_value) }}
        </div>
      </div>
    </div>

    <div class="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-500 pt-1">
      <span class="font-mono truncate">{{ config.pinKey || 'unbound' }}</span>
      <span>{{ formatRelativeTime(pin?.reported_at, nowMs) }}</span>
    </div>
  </div>
</template>
