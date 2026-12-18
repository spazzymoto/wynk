#!/usr/bin/env node
/**
 * Wynk mock IoT device simulator.
 *
 * Usage:
 *   npm run sim -- --token=<DEVICE_TOKEN> [--url=http://127.0.0.1:8090] [--interval=3000] [--name=greenhouse]
 *
 * Environment variables also supported:
 *   WYNK_URL, WYNK_TOKEN, WYNK_INTERVAL
 */

function parseArgs(argv) {
  const out = {}
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=')
      if (eq !== -1) {
        out[arg.slice(2, eq)] = arg.slice(eq + 1)
      } else {
        out[arg.slice(2)] = 'true'
      }
    }
  }
  return out
}

const args = parseArgs(process.argv.slice(2))
const baseUrl = (args.url || process.env.WYNK_URL || 'http://127.0.0.1:8090').replace(/\/$/, '')
const token = args.token || process.env.WYNK_TOKEN
const intervalMs = Math.max(500, Number(args.interval || process.env.WYNK_INTERVAL || 3000))
const profile = args.profile || 'env'
const count = args.count ? Number(args.count) : Infinity

if (!token) {
  console.error('Missing device token.')
  console.error('Usage: npm run sim -- --token=<DEVICE_TOKEN> [--url=http://127.0.0.1:8090] [--interval=3000]')
  process.exit(1)
}

let step = 0
let relay = false
let fanSpeed = 40
let battery = 96.4

function nextPayload() {
  step += 1
  const t = step * 0.25

  if (profile === 'power') {
    const voltage = +(230 + Math.sin(t) * 2.4 + (Math.random() - 0.5) * 0.6).toFixed(2)
    const current = +(2.1 + Math.abs(Math.cos(t * 0.7)) * 3.8 + (Math.random() - 0.5) * 0.2).toFixed(2)
    const watts = +(voltage * current).toFixed(1)
    return {
      voltage,
      current,
      watts,
      breaker_ok: true,
      relay
    }
  }

  // Default: environmental sensor node
  const temp = +(22.5 + Math.sin(t) * 3.2 + (Math.random() - 0.5) * 0.4).toFixed(2)
  const humidity = +(54 + Math.cos(t * 0.6) * 11 + (Math.random() - 0.5) * 1.2).toFixed(1)
  const pressure = +(1013.2 + Math.sin(t * 0.15) * 4.5).toFixed(1)
  const rssi = Math.round(-58 + Math.sin(t * 0.4) * 8 + (Math.random() - 0.5) * 4)
  battery = Math.max(15, +(battery - 0.03).toFixed(2))
  const motion = Math.random() < 0.2

  return {
    temp,
    humidity,
    pressure,
    battery,
    rssi,
    motion,
    relay,
    fan_speed: fanSpeed
  }
}

async function tick() {
  const reported = nextPayload()
  const url = `${baseUrl}/api/wynk/sync`
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Token': token
      },
      body: JSON.stringify({ reported })
    })

    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      console.error(`[sim] Sync failed (${res.status}):`, data)
      return
    }

    // Apply any desired state commands returned by Wynk
    if (data.desired && typeof data.desired === 'object') {
      if ('relay' in data.desired) {
        const nextRelay = Boolean(data.desired.relay && data.desired.relay !== 'false' && data.desired.relay !== 0)
        if (nextRelay !== relay) {
          relay = nextRelay
          console.log(`[sim] Applied desired command: relay -> ${relay}`)
        }
      }
      if ('fan_speed' in data.desired && !Number.isNaN(Number(data.desired.fan_speed))) {
        const nextFan = Number(data.desired.fan_speed)
        if (nextFan !== fanSpeed) {
          fanSpeed = nextFan
          console.log(`[sim] Applied desired command: fan_speed -> ${fanSpeed}`)
        }
      }
    }

    console.log(
      `[sim #${step}] synced -> temp=${reported.temp ?? '-'} hum=${reported.humidity ?? '-'} bat=${reported.battery ?? '-'}% desired=${JSON.stringify(data.desired || {})}`
    )
  } catch (err) {
    console.error(`[sim] Network error: ${err.message}`)
  }
}

console.log(`Starting Wynk device simulator -> ${baseUrl}/api/wynk/sync (interval=${intervalMs}ms, profile=${profile})`)

async function run() {
  let sent = 0
  while (sent < count) {
    await tick()
    sent += 1
    if (sent >= count) break
    await new Promise((r) => setTimeout(r, intervalMs))
  }
}

run()
