/// <reference path="../pb_data/types.d.ts" />

// Auto-populate device token & default offline timeout on create
onRecordCreate((e) => {
  if (!e.record.getString("token")) {
    e.record.set("token", "wynk_" + $security.randomString(32))
  }
  if (!e.record.getInt("offline_timeout_seconds") || e.record.getInt("offline_timeout_seconds") < 5) {
    e.record.set("offline_timeout_seconds", 300)
  }
  e.next()
}, "devices")

// Auto-generate share token when sharing is enabled on a dashboard
onRecordCreate((e) => {
  if (e.record.getBool("share_enabled") && !e.record.getString("share_token")) {
    e.record.set("share_token", $security.randomString(24))
  }
  e.next()
}, "dashboards")

onRecordUpdate((e) => {
  if (e.record.getBool("share_enabled") && !e.record.getString("share_token")) {
    e.record.set("share_token", $security.randomString(24))
  }
  e.next()
}, "dashboards")

// ---------------------------------------------------------------------------
// POST /api/wynk/sync  (and GET /api/wynk/sync for simple polling / query push)
// Device reports pin values and receives all pending desired pin states.
// ---------------------------------------------------------------------------
const handleDeviceSync = (e) => {
  const helpers = require(`${__hooks}/wynk_helpers.js`)
  const info = e.requestInfo()
  const token = helpers.extractDeviceToken(e, info)

  if (!token) {
    return e.json(401, { error: "Missing device token (use X-Device-Token header or ?token= query param)" })
  }

  let device
  try {
    device = $app.findFirstRecordByData("devices", "token", token)
  } catch (_) {
    return e.json(401, { error: "Invalid device token" })
  }

  // Extract reported key/value map from either `{ reported: { ... } }`, flat JSON body, or GET query params
  let reported = {}
  const body = info.body || {}
  if (body && typeof body === "object" && body.reported && typeof body.reported === "object" && !Array.isArray(body.reported)) {
    reported = body.reported
  } else if (body && typeof body === "object" && Object.keys(body).length > 0) {
    for (const key of Object.keys(body)) {
      if (key === "token") continue
      reported[key] = body[key]
    }
  } else if (info.query && typeof info.query === "object") {
    for (const key of Object.keys(info.query)) {
      if (key === "token") continue
      const raw = info.query[key]
      if (raw === "true") reported[key] = true
      else if (raw === "false") reported[key] = false
      else if (raw !== "" && !isNaN(Number(raw))) reported[key] = Number(raw)
      else reported[key] = raw
    }
  }

  const now = new Date()
  const nowStr = helpers.formatPbUtc(now)

  // Update device heartbeat
  device.set("last_seen", nowStr)
  $app.save(device)

  const pinsCol = $app.findCollectionByNameOrId("pins")
  const telemetryCol = $app.findCollectionByNameOrId("telemetry")

  // Load existing pins for this device into a lookup map
  const existingPins = $app.findRecordsByFilter("pins", "device = {:device}", "", 500, 0, {
    device: device.id
  })
  const pinByKey = {}
  for (const p of existingPins) {
    pinByKey[p.getString("key")] = p
  }

  const updatedKeys = []
  for (const rawKey of Object.keys(reported)) {
    const key = String(rawKey).trim().slice(0, 64)
    if (!key) continue
    const val = reported[rawKey]

    let pinRecord = pinByKey[key]
    if (!pinRecord) {
      pinRecord = new Record(pinsCol)
      pinRecord.set("device", device.id)
      pinRecord.set("key", key)
    }

    pinRecord.set("reported_value", JSON.stringify(val === undefined ? null : val))
    pinRecord.set("reported_at", nowStr)
    $app.save(pinRecord)
    pinByKey[key] = pinRecord
    updatedKeys.push(key)

    // Record telemetry point
    const { hasNum, num } = helpers.toNumeric(val)
    const tRec = new Record(telemetryCol)
    tRec.set("pin", pinRecord.id)
    tRec.set("device", device.id)
    tRec.set("has_num", hasNum)
    tRec.set("value_num", hasNum ? num : 0)
    tRec.set("value_raw", JSON.stringify(val === undefined ? null : val))
    $app.save(tRec)
  }

  // Collect all desired values currently set on this device's pins
  const desired = {}
  for (const key of Object.keys(pinByKey)) {
    const dVal = helpers.parseJsonField(pinByKey[key], "desired_value")
    if (dVal !== null && dVal !== undefined) {
      desired[key] = dVal
    }
  }

  return e.json(200, {
    ok: true,
    device_id: device.id,
    server_time: now.toISOString(),
    updated: updatedKeys,
    desired
  })
}

routerAdd("POST", "/api/wynk/sync", handleDeviceSync)
routerAdd("GET", "/api/wynk/sync", handleDeviceSync)

// ---------------------------------------------------------------------------
// GET /api/wynk/history?device=<id>&key=<pinKey>&range=24h&buckets=120
// (or ?pin=<pinId>&range=24h)
// Authenticated endpoint returning downsampled telemetry for a pin.
// ---------------------------------------------------------------------------
routerAdd(
  "GET",
  "/api/wynk/history",
  (e) => {
    const helpers = require(`${__hooks}/wynk_helpers.js`)
    const info = e.requestInfo()
    const auth = info.auth

    if (!auth) {
      return e.json(401, { error: "Authentication required" })
    }

    const pinIdParam = info.query["pin"] || ""
    const deviceIdParam = info.query["device"] || ""
    const keyParam = info.query["key"] || ""
    const rangeParam = info.query["range"] || "24h"
    const bucketsParam = info.query["buckets"] || ""

    let pinRecord = null
    try {
      if (pinIdParam) {
        pinRecord = $app.findRecordById("pins", pinIdParam)
      } else if (deviceIdParam && keyParam) {
        const found = $app.findRecordsByFilter(
          "pins",
          "device = {:device} && key = {:key}",
          "",
          1,
          0,
          { device: deviceIdParam, key: keyParam }
        )
        if (found.length > 0) pinRecord = found[0]
      } else {
        return e.json(400, { error: "Provide either 'pin' or both 'device' and 'key' query params" })
      }
    } catch (_) {
      pinRecord = null
    }

    if (!pinRecord) {
      return e.json(200, { range: rangeParam, downsampled: false, points: [] })
    }

    let device
    try {
      device = $app.findRecordById("devices", pinRecord.getString("device"))
    } catch (_) {
      return e.json(404, { error: "Device not found" })
    }

    if (!auth.isSuperuser() && device.getString("owner") !== auth.id) {
      return e.json(403, { error: "Forbidden" })
    }

    try {
      const result = helpers.queryPinHistory($app, pinRecord.id, rangeParam, bucketsParam)
      return e.json(200, result)
    } catch (err) {
      console.error("[wynk] history query error:", err)
      return e.json(500, { error: String(err) })
    }
  },
  $apis.requireAuth()
)

// ---------------------------------------------------------------------------
// GET /api/wynk/public/{token}
// Safe read-only payload for a publicly shared dashboard (never exposes device tokens or unbound pins).
// ---------------------------------------------------------------------------
routerAdd("GET", "/api/wynk/public/{token}", (e) => {
  const helpers = require(`${__hooks}/wynk_helpers.js`)
  const shareToken = e.request.pathValue("token")
  if (!shareToken) {
    return e.json(404, { error: "Shared dashboard not found" })
  }

  let dashboard
  try {
    const list = $app.findRecordsByFilter(
      "dashboards",
      "share_token = {:token} && share_enabled = true",
      "",
      1,
      0,
      { token: shareToken }
    )
    if (list.length === 0) {
      return e.json(404, { error: "Shared dashboard not found or sharing disabled" })
    }
    dashboard = list[0]
  } catch (_) {
    return e.json(404, { error: "Shared dashboard not found" })
  }

  const widgets = $app.findRecordsByFilter("widgets", "dashboard = {:dash}", "+order,+created", 200, 0, {
    dash: dashboard.id
  })

  const { deviceIds, pinBindings } = helpers.collectWidgetBindings(widgets)

  const devicesOut = []
  const pinsOut = []

  for (const devId of deviceIds) {
    try {
      const dev = $app.findRecordById("devices", devId)
      devicesOut.push({
        id: dev.id,
        name: dev.getString("name"),
        description: dev.getString("description"),
        offline_timeout_seconds: dev.getInt("offline_timeout_seconds") || 300,
        last_seen: dev.getString("last_seen")
      })

      const devPins = $app.findRecordsByFilter("pins", "device = {:dev}", "", 500, 0, { dev: devId })
      for (const p of devPins) {
        const key = p.getString("key")
        if (pinBindings.has(`${devId}::${key}`)) {
          pinsOut.push({
            id: p.id,
            device: devId,
            key,
            reported_value: helpers.parseJsonField(p, "reported_value"),
            reported_at: p.getString("reported_at")
          })
        }
      }
    } catch (_) {
      // skip deleted device
    }
  }

  return e.json(200, {
    dashboard: {
      id: dashboard.id,
      name: dashboard.getString("name"),
      description: dashboard.getString("description")
    },
    widgets: widgets.map((w) => ({
      id: w.id,
      dashboard: dashboard.id,
      type: w.getString("type"),
      title: w.getString("title"),
      size: w.getString("size"),
      order: w.getFloat("order"),
      config: helpers.parseJsonField(w, "config") || {}
    })),
    devices: devicesOut,
    pins: pinsOut
  })
})

// ---------------------------------------------------------------------------
// GET /api/wynk/public/{token}/history?device=<id>&key=<pinKey>&range=24h
// Safe read-only downsampled history ONLY for pins bound to that shared dashboard.
// ---------------------------------------------------------------------------
routerAdd("GET", "/api/wynk/public/{token}/history", (e) => {
  const helpers = require(`${__hooks}/wynk_helpers.js`)
  const shareToken = e.request.pathValue("token")
  const info = e.requestInfo()
  const deviceId = info.query["device"] || ""
  const pinKey = info.query["key"] || ""
  const rangeParam = info.query["range"] || "24h"
  const bucketsParam = info.query["buckets"] || ""

  if (!shareToken || !deviceId || !pinKey) {
    return e.json(400, { error: "Missing required parameters" })
  }

  let dashboard
  try {
    const list = $app.findRecordsByFilter(
      "dashboards",
      "share_token = {:token} && share_enabled = true",
      "",
      1,
      0,
      { token: shareToken }
    )
    if (list.length === 0) return e.json(404, { error: "Shared dashboard not found" })
    dashboard = list[0]
  } catch (_) {
    return e.json(404, { error: "Shared dashboard not found" })
  }

  const widgets = $app.findRecordsByFilter("widgets", "dashboard = {:dash}", "", 200, 0, {
    dash: dashboard.id
  })
  const { pinBindings } = helpers.collectWidgetBindings(widgets)
  if (!pinBindings.has(`${deviceId}::${pinKey}`)) {
    return e.json(403, { error: "Pin is not part of this shared dashboard" })
  }

  const found = $app.findRecordsByFilter("pins", "device = {:device} && key = {:key}", "", 1, 0, {
    device: deviceId,
    key: pinKey
  })
  if (found.length === 0) {
    return e.json(200, { range: rangeParam, downsampled: false, points: [] })
  }

  const result = helpers.queryPinHistory($app, found[0].id, rangeParam, bucketsParam)
  return e.json(200, result)
})

// ---------------------------------------------------------------------------
// Daily retention cron: prune telemetry older than 30 days
// ---------------------------------------------------------------------------
cronAdd("wynk_telemetry_retention", "0 3 * * *", () => {
  const helpers = require(`${__hooks}/wynk_helpers.js`)
  const cutoff = helpers.formatPbUtc(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000))
  try {
    $app
      .db()
      .newQuery("DELETE FROM telemetry WHERE created < {:cutoff}")
      .bind({ cutoff })
      .execute()
    console.log("[wynk] Pruned telemetry older than " + cutoff)
  } catch (err) {
    console.error("[wynk] Failed to prune telemetry:", err)
  }
})
