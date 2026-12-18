import { computed, ref } from 'vue'
import { pb } from '@/lib/pb'
import type { DeviceRecord, PinRecord } from '@/lib/types'

const devices = ref<DeviceRecord[]>([])
const pins = ref<PinRecord[]>([])
const loading = ref(false)
const loaded = ref(false)
const nowMs = ref(Date.now())

let subscribed = false
let clockTimer: ReturnType<typeof setInterval> | null = null

function startClock() {
  if (clockTimer) return
  clockTimer = setInterval(() => {
    nowMs.value = Date.now()
  }, 5000)
}

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id)
  if (idx === -1) return [...list, item]
  const copy = list.slice()
  copy[idx] = item
  return copy
}

export function useDevices() {
  startClock()

  const deviceMap = computed(() => {
    const map = new Map<string, DeviceRecord>()
    for (const d of devices.value) map.set(d.id, d)
    return map
  })

  const pinLookup = computed(() => {
    const map = new Map<string, PinRecord>()
    for (const p of pins.value) {
      map.set(`${p.device}::${p.key}`, p)
    }
    return map
  })

  function getPinsForDevice(deviceId: string): PinRecord[] {
    return pins.value
      .filter((p) => p.device === deviceId)
      .sort((a, b) => a.key.localeCompare(b.key))
  }

  function getPin(deviceId: string, key: string): PinRecord | undefined {
    return pinLookup.value.get(`${deviceId}::${key}`)
  }

  async function fetchAll(force = false) {
    if (loaded.value && !force) return
    loading.value = true
    try {
      const [devList, pinList] = await Promise.all([
        pb.collection('devices').getFullList<DeviceRecord>({ sort: 'name' }),
        pb.collection('pins').getFullList<PinRecord>({ sort: 'key' })
      ])
      devices.value = devList
      pins.value = pinList
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function subscribeRealtime() {
    if (subscribed || !pb.authStore.isValid) return
    subscribed = true
    try {
      await pb.collection('devices').subscribe<DeviceRecord>('*', (e) => {
        if (e.action === 'delete') {
          devices.value = devices.value.filter((d) => d.id !== e.record.id)
          pins.value = pins.value.filter((p) => p.device !== e.record.id)
        } else {
          devices.value = upsertById(devices.value, e.record)
        }
      })
      await pb.collection('pins').subscribe<PinRecord>('*', (e) => {
        if (e.action === 'delete') {
          pins.value = pins.value.filter((p) => p.id !== e.record.id)
        } else {
          pins.value = upsertById(pins.value, e.record)
        }
      })
    } catch (err) {
      subscribed = false
      console.warn('Realtime subscription warning:', err)
    }
  }

  async function unsubscribeRealtime() {
    if (!subscribed) return
    subscribed = false
    try {
      await pb.collection('devices').unsubscribe('*')
      await pb.collection('pins').unsubscribe('*')
    } catch {
      // ignore cleanup errors
    }
  }

  function resetStore() {
    devices.value = []
    pins.value = []
    loaded.value = false
  }

  async function createDevice(payload: { name: string; description?: string; offline_timeout_seconds?: number }) {
    const owner = pb.authStore.record?.id
    if (!owner) throw new Error('Not authenticated')
    const rec = await pb.collection('devices').create<DeviceRecord>({
      owner,
      name: payload.name.trim(),
      description: payload.description?.trim() || '',
      offline_timeout_seconds: payload.offline_timeout_seconds || 300
    })
    devices.value = upsertById(devices.value, rec)
    return rec
  }

  async function updateDevice(
    id: string,
    payload: Partial<Pick<DeviceRecord, 'name' | 'description' | 'offline_timeout_seconds' | 'token'>>
  ) {
    const rec = await pb.collection('devices').update<DeviceRecord>(id, payload)
    devices.value = upsertById(devices.value, rec)
    return rec
  }

  async function regenerateToken(id: string) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    const bytes = new Uint8Array(32)
    crypto.getRandomValues(bytes)
    let rand = ''
    for (const b of bytes) rand += chars[b % chars.length]
    return updateDevice(id, { token: `wynk_${rand}` })
  }

  async function deleteDevice(id: string) {
    await pb.collection('devices').delete(id)
    devices.value = devices.value.filter((d) => d.id !== id)
    pins.value = pins.value.filter((p) => p.device !== id)
  }

  async function setDesiredValue(deviceId: string, key: string, value: unknown) {
    const existing = getPin(deviceId, key)
    const nowIso = new Date().toISOString()
    if (existing) {
      const rec = await pb.collection('pins').update<PinRecord>(existing.id, {
        desired_value: value,
        desired_at: value === null ? '' : nowIso
      })
      pins.value = upsertById(pins.value, rec)
      return rec
    } else {
      const rec = await pb.collection('pins').create<PinRecord>({
        device: deviceId,
        key: key.trim(),
        desired_value: value,
        desired_at: value === null ? '' : nowIso
      })
      pins.value = upsertById(pins.value, rec)
      return rec
    }
  }

  async function deletePin(pinId: string) {
    await pb.collection('pins').delete(pinId)
    pins.value = pins.value.filter((p) => p.id !== pinId)
  }

  return {
    devices,
    pins,
    deviceMap,
    pinLookup,
    loading,
    loaded,
    nowMs,
    getPinsForDevice,
    getPin,
    fetchAll,
    subscribeRealtime,
    unsubscribeRealtime,
    resetStore,
    createDevice,
    updateDevice,
    regenerateToken,
    deleteDevice,
    setDesiredValue,
    deletePin
  }
}
