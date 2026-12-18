<script setup lang="ts">
import { computed } from 'vue'
import { formatPinValue, formatRelativeTime } from '@/lib/pb'
import type { PinRecord, ValueWidgetConfig } from '@/lib/types'

const props = defineProps<{
  config: ValueWidgetConfig
  pin?: PinRecord
  nowMs: number
}>()

const rawVal = computed(() => props.pin?.reported_value)

const numericVal = computed<number | null>(() => {
  const v = rawVal.value
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v)
  return null
})

const formatted = computed(() => formatPinValue(rawVal.value, props.config.decimals))

const accentClass = computed(() => {
  const rules = props.config.thresholds || []
  const n = numericVal.value
  if (n === null || rules.length === 0) return 'text-zinc-900 dark:text-zinc-50'

  const colorMap: Record<string, string> = {
    emerald: 'text-emerald-600 dark:text-emerald-400',
    sky: 'text-sky-600 dark:text-sky-400',
    amber: 'text-amber-600 dark:text-amber-400',
    rose: 'text-rose-600 dark:text-rose-400',
    violet: 'text-violet-600 dark:text-violet-400'
  }

  for (const r of rules) {
    const match =
      (r.op === 'gt' && n > r.value) ||
      (r.op === 'gte' && n >= r.value) ||
      (r.op === 'lt' && n < r.value) ||
      (r.op === 'lte' && n <= r.value)
    if (match && colorMap[r.color]) return colorMap[r.color]
  }
  return 'text-zinc-900 dark:text-zinc-50'
})
</script>

<template>
  <div class="flex flex-col justify-between h-full min-h-[5.5rem]">
    <div class="flex items-baseline gap-1.5 my-auto py-2">
      <span v-if="config.prefix" class="text-lg font-medium text-zinc-500 dark:text-zinc-400">
        {{ config.prefix }}
      </span>
      <span class="text-4xl font-bold tracking-tight font-mono truncate" :class="accentClass">
        {{ formatted }}
      </span>
      <span v-if="config.unit" class="text-base font-medium text-zinc-500 dark:text-zinc-400">
        {{ config.unit }}
      </span>
    </div>

    <div class="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-500 pt-1">
      <span class="font-mono truncate">{{ config.pinKey || 'unbound' }}</span>
      <span>{{ formatRelativeTime(pin?.reported_at, nowMs) }}</span>
    </div>
  </div>
</template>
