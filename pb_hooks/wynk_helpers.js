/**
 * Shared helper module for PocketBase JSVM hooks.
 * Required inside each hook/route handler via require(`${__hooks}/wynk_helpers.js`).
 */

function parseJsonField(record, fieldName) {
  const raw = record.getString(fieldName)
  if (!raw || raw === "null") return null
  try {
    return JSON.parse(raw)
  } catch (_) {
    return raw
  }
}

function toNumeric(val) {
  if (typeof val === "number" && isFinite(val)) {
    return { hasNum: true, num: val }
  }
  if (typeof val === "boolean") {
    return { hasNum: true, num: val ? 1 : 0 }
  }
  if (typeof val === "string" && val.trim() !== "") {
    const parsed = Number(val)
    if (!isNaN(parsed) && isFinite(parsed)) {
      return { hasNum: true, num: parsed }
    }
  }
  return { hasNum: false, num: 0 }
}

function formatPbUtc(date) {
  const pad = (n, w) => String(n).padStart(w || 2, "0")
  return (
    date.getUTCFullYear() +
    "-" +
    pad(date.getUTCMonth() + 1) +
    "-" +
    pad(date.getUTCDate()) +
    " " +
    pad(date.getUTCHours()) +
    ":" +
    pad(date.getUTCMinutes()) +
    ":" +
    pad(date.getUTCSeconds()) +
    "." +
    pad(date.getUTCMilliseconds(), 3) +
    "Z"
  )
}

function extractDeviceToken(e, info) {
  if (e && e.request && e.request.header) {
    const direct = e.request.header.get("X-Device-Token")
    if (direct) return String(direct).trim()
  }
  const headers = info.headers || {}
  if (headers["x_device_token"]) {
    return String(headers["x_device_token"]).trim()
  }
  if (headers["x-device-token"]) {
    return String(headers["x-device-token"]).trim()
  }
  const authHeader = headers["authorization"] || ""
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim()
  }
  if (info.query && info.query["token"]) {
    return String(info.query["token"]).trim()
  }
  if (info.body && typeof info.body === "object" && info.body["token"]) {
    return String(info.body["token"]).trim()
  }
  return ""
}

function parseRangeSpec(rangeStr, requestedBuckets) {
  const specs = {
    "1h": { seconds: 3600, defaultBuckets: 120 },
    "6h": { seconds: 6 * 3600, defaultBuckets: 120 },
    "24h": { seconds: 24 * 3600, defaultBuckets: 144 },
    "7d": { seconds: 7 * 24 * 3600, defaultBuckets: 168 },
    "30d": { seconds: 30 * 24 * 3600, defaultBuckets: 180 }
  }
  const spec = specs[rangeStr] || specs["24h"]
  const buckets = Math.max(10, Math.min(300, Number(requestedBuckets) || spec.defaultBuckets))
  const bucketSeconds = Math.max(10, Math.floor(spec.seconds / buckets))
  const cutoffDate = new Date(Date.now() - spec.seconds * 1000)
  return {
    range: specs[rangeStr] ? rangeStr : "24h",
    seconds: spec.seconds,
    bucketSeconds,
    cutoff: formatPbUtc(cutoffDate)
  }
}

function queryPinHistory(app, pinId, rangeStr, requestedBuckets) {
  const { range, bucketSeconds, cutoff } = parseRangeSpec(rangeStr, requestedBuckets)

  // If 1h range and relatively few points, return raw points up to 360 for smooth real-time curves
  if (range === "1h") {
    const rawRows = arrayOf(
      new DynamicModel({
        ts: "",
        val: -0
      })
    )
    app
      .db()
      .newQuery(
        `SELECT created AS ts, value_num AS val
         FROM telemetry
         WHERE pin = {:pin} AND has_num = 1 AND created >= {:cutoff}
         ORDER BY created ASC
         LIMIT 360`
      )
      .bind({ pin: pinId, cutoff })
      .all(rawRows)

    if (rawRows.length < 360) {
      return {
        range,
        downsampled: false,
        points: rawRows.map((r) => ({
          ts: r.ts,
          avg: r.val,
          min: r.val,
          max: r.val,
          count: 1
        }))
      }
    }
  }

  const rows = arrayOf(
    new DynamicModel({
      bucket_ts: 0,
      avg_val: -0,
      min_val: -0,
      max_val: -0,
      cnt: 0
    })
  )

  app
    .db()
    .newQuery(
      `SELECT
         (CAST(strftime('%s', created) AS INTEGER) / {:bucket}) * {:bucket} AS bucket_ts,
         AVG(value_num) AS avg_val,
         MIN(value_num) AS min_val,
         MAX(value_num) AS max_val,
         COUNT(*) AS cnt
       FROM telemetry
       WHERE pin = {:pin} AND has_num = 1 AND created >= {:cutoff}
       GROUP BY bucket_ts
       ORDER BY bucket_ts ASC`
    )
    .bind({
      pin: pinId,
      cutoff,
      bucket: bucketSeconds
    })
    .all(rows)

  return {
    range,
    downsampled: true,
    points: rows.map((r) => ({
      ts: new Date(r.bucket_ts * 1000).toISOString(),
      avg: Number(r.avg_val.toFixed(4)),
      min: Number(r.min_val.toFixed(4)),
      max: Number(r.max_val.toFixed(4)),
      count: r.cnt
    }))
  }
}

function collectWidgetBindings(widgetRecords) {
  const deviceIds = new Set()
  const pinBindings = new Set() // `${deviceId}::${pinKey}`

  for (const w of widgetRecords) {
    const cfg = parseJsonField(w, "config") || {}
    if (w.getString("type") === "chart" && Array.isArray(cfg.series)) {
      for (const s of cfg.series) {
        if (s && s.deviceId && s.pinKey) {
          deviceIds.add(String(s.deviceId))
          pinBindings.add(`${s.deviceId}::${s.pinKey}`)
        }
      }
    } else if (cfg.deviceId && cfg.pinKey) {
      deviceIds.add(String(cfg.deviceId))
      pinBindings.add(`${cfg.deviceId}::${cfg.pinKey}`)
    }
  }

  return { deviceIds, pinBindings }
}

module.exports = {
  parseJsonField,
  toNumeric,
  formatPbUtc,
  extractDeviceToken,
  queryPinHistory,
  collectWidgetBindings
}
