/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  // 1. Tighten users collection to invite-only by default (admin can enable signup anytime)
  const users = app.findCollectionByNameOrId("users")
  users.createRule = null
  app.save(users)

  // 2. Devices
  const devices = new Collection({
    name: "devices",
    type: "base",
    listRule: '@request.auth.id != "" && owner = @request.auth.id',
    viewRule: '@request.auth.id != "" && owner = @request.auth.id',
    createRule: '@request.auth.id != "" && @request.body.owner = @request.auth.id',
    updateRule:
      '@request.auth.id != "" && owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)',
    deleteRule: '@request.auth.id != "" && owner = @request.auth.id',
    fields: [
      {
        name: "owner",
        type: "relation",
        required: true,
        collectionId: users.id,
        cascadeDelete: true,
        minSelect: 1,
        maxSelect: 1
      },
      {
        name: "name",
        type: "text",
        required: true,
        min: 1,
        max: 120
      },
      {
        name: "description",
        type: "text",
        required: false,
        max: 500
      },
      {
        name: "token",
        type: "text",
        required: false,
        max: 128
      },
      {
        name: "offline_timeout_seconds",
        type: "number",
        required: false,
        min: 5,
        max: 604800
      },
      {
        name: "last_seen",
        type: "date",
        required: false
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true
      }
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_devices_token ON devices (token) WHERE token != ''",
      "CREATE INDEX idx_devices_owner ON devices (owner)"
    ]
  })
  app.save(devices)

  // 3. Pins (schema-less auto-discovered per-device channels)
  const pins = new Collection({
    name: "pins",
    type: "base",
    listRule: '@request.auth.id != "" && device.owner = @request.auth.id',
    viewRule: '@request.auth.id != "" && device.owner = @request.auth.id',
    createRule: '@request.auth.id != "" && device.owner = @request.auth.id',
    updateRule: '@request.auth.id != "" && device.owner = @request.auth.id',
    deleteRule: '@request.auth.id != "" && device.owner = @request.auth.id',
    fields: [
      {
        name: "device",
        type: "relation",
        required: true,
        collectionId: devices.id,
        cascadeDelete: true,
        minSelect: 1,
        maxSelect: 1
      },
      {
        name: "key",
        type: "text",
        required: true,
        min: 1,
        max: 64
      },
      {
        name: "reported_value",
        type: "json",
        required: false,
        maxSize: 65536
      },
      {
        name: "reported_at",
        type: "date",
        required: false
      },
      {
        name: "desired_value",
        type: "json",
        required: false,
        maxSize: 65536
      },
      {
        name: "desired_at",
        type: "date",
        required: false
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true
      }
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_pins_device_key ON pins (device, key)",
      "CREATE INDEX idx_pins_device ON pins (device)"
    ]
  })
  app.save(pins)

  // 4. Telemetry (time-series history)
  const telemetry = new Collection({
    name: "telemetry",
    type: "base",
    listRule: '@request.auth.id != "" && device.owner = @request.auth.id',
    viewRule: '@request.auth.id != "" && device.owner = @request.auth.id',
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [
      {
        name: "pin",
        type: "relation",
        required: true,
        collectionId: pins.id,
        cascadeDelete: true,
        minSelect: 1,
        maxSelect: 1
      },
      {
        name: "device",
        type: "relation",
        required: true,
        collectionId: devices.id,
        cascadeDelete: true,
        minSelect: 1,
        maxSelect: 1
      },
      {
        name: "value_num",
        type: "number",
        required: false
      },
      {
        name: "has_num",
        type: "bool",
        required: false
      },
      {
        name: "value_raw",
        type: "json",
        required: false,
        maxSize: 65536
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false
      }
    ],
    indexes: [
      "CREATE INDEX idx_telemetry_pin_created ON telemetry (pin, created)",
      "CREATE INDEX idx_telemetry_created ON telemetry (created)"
    ]
  })
  app.save(telemetry)

  // 5. Dashboards
  const dashboards = new Collection({
    name: "dashboards",
    type: "base",
    listRule: '@request.auth.id != "" && owner = @request.auth.id',
    viewRule: '@request.auth.id != "" && owner = @request.auth.id',
    createRule: '@request.auth.id != "" && @request.body.owner = @request.auth.id',
    updateRule:
      '@request.auth.id != "" && owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)',
    deleteRule: '@request.auth.id != "" && owner = @request.auth.id',
    fields: [
      {
        name: "owner",
        type: "relation",
        required: true,
        collectionId: users.id,
        cascadeDelete: true,
        minSelect: 1,
        maxSelect: 1
      },
      {
        name: "name",
        type: "text",
        required: true,
        min: 1,
        max: 120
      },
      {
        name: "description",
        type: "text",
        required: false,
        max: 500
      },
      {
        name: "share_enabled",
        type: "bool",
        required: false
      },
      {
        name: "share_token",
        type: "text",
        required: false,
        max: 64
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true
      }
    ],
    indexes: [
      "CREATE INDEX idx_dashboards_owner ON dashboards (owner)",
      "CREATE UNIQUE INDEX idx_dashboards_share_token ON dashboards (share_token) WHERE share_token != ''"
    ]
  })
  app.save(dashboards)

  // 6. Widgets
  const widgets = new Collection({
    name: "widgets",
    type: "base",
    listRule: '@request.auth.id != "" && dashboard.owner = @request.auth.id',
    viewRule: '@request.auth.id != "" && dashboard.owner = @request.auth.id',
    createRule: '@request.auth.id != "" && dashboard.owner = @request.auth.id',
    updateRule: '@request.auth.id != "" && dashboard.owner = @request.auth.id',
    deleteRule: '@request.auth.id != "" && dashboard.owner = @request.auth.id',
    fields: [
      {
        name: "dashboard",
        type: "relation",
        required: true,
        collectionId: dashboards.id,
        cascadeDelete: true,
        minSelect: 1,
        maxSelect: 1
      },
      {
        name: "type",
        type: "select",
        required: true,
        maxSelect: 1,
        values: ["value", "gauge", "chart", "led"]
      },
      {
        name: "title",
        type: "text",
        required: true,
        min: 1,
        max: 120
      },
      {
        name: "size",
        type: "select",
        required: true,
        maxSelect: 1,
        values: ["sm", "md", "lg", "full"]
      },
      {
        name: "order",
        type: "number",
        required: false
      },
      {
        name: "config",
        type: "json",
        required: false,
        maxSize: 131072
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true
      }
    ],
    indexes: [
      'CREATE INDEX idx_widgets_dashboard_order ON widgets (dashboard, "order")'
    ]
  })
  app.save(widgets)
}, (app) => {
  const names = ["widgets", "dashboards", "telemetry", "pins", "devices"]
  for (const name of names) {
    try {
      const col = app.findCollectionByNameOrId(name)
      app.delete(col)
    } catch (_) {
      // ignore if missing
    }
  }
})
