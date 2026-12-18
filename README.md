# Wynk

A simple, self-hosted Blynk-style IoT dashboard built on **standard PocketBase** (ready for **PocketHost**) and a **Vue 3 + Nuxt UI** SPA.

## Features
- **Single PocketHost deployment:** Built Vue SPA outputs to `pb_public/`, alongside `pb_hooks/` and `pb_migrations/`.
- **HTTP Sync/Polling (`POST /api/wynk/sync`):** Zero persistent sockets required on microcontrollers (ESP32, ESP8266, Pico W, Raspberry Pi, curl). Reports sensor values and returns pending `desired` commands in one round-trip.
- **Schema-less auto-discovered pins:** Push any JSON keys from a device and they appear automatically in the raw pin inspector and widget pickers.
- **Multi-device dashboards:** Combine widgets across any number of devices on a responsive drag-to-reorder grid with `Small / Medium / Wide / Full` card widths.
- **MVP Widgets:** Value / Stat Display (with thresholds), Gauge, Multi-pin Line Chart (1–4 series across devices with `1h / 6h / 24h / 7d / 30d` downsampled history), and Status LED / Badge.
- **Invite-only auth + safe public sharing:** Public sign-up is disabled by default; individual dashboards can opt in to a read-only share link (`/share/<token>`) that never exposes device tokens or unbound pins.
- **30-day rolling retention:** Automatic daily PocketBase cron job prunes old telemetry rows to keep SQLite lean.

## Quick Start (Local Development)

1. **Install dependencies and download PocketBase:**
   ```bash
   npm install
   npm run pb:setup
   ```

2. **Start PocketBase + Vite dev server:**
   ```bash
   npm run dev
   ```
   - Web app (dev): `http://localhost:5173`
   - PocketBase Admin UI: `http://127.0.0.1:8090/_/`

3. **Create your first user:**
   - Open `http://127.0.0.1:8090/_/` to create your superuser (or run `./pocketbase/pocketbase superuser upsert admin@example.com StrongPass123 --dir=pocketbase/pb_data`).
   - In PocketBase Admin -> **users** collection, create a regular user account (public signup is disabled by default).
   - Sign in at `http://localhost:5173/login`.

4. **Test with the mock IoT device simulator:**
   - Create a Device in Wynk and copy its token.
   - Run:
     ```bash
     npm run sim -- --token=wynk_YOUR_TOKEN --url=http://127.0.0.1:8090
     ```
   - Watch pins auto-discover live on the Device page, then add widgets on a Dashboard.

## Device Sync API

```bash
curl -X POST "https://wynk.pockethost.io/api/wynk/sync" \
  -H "Content-Type: application/json" \
  -H "X-Device-Token: wynk_YOUR_DEVICE_TOKEN" \
  -d '{
    "reported": {
      "temp": 23.4,
      "humidity": 55.2,
      "motion": false
    }
  }'
```

Response:
```json
{
  "ok": true,
  "device_id": "abc123",
  "server_time": "2026-12-18T11:00:00.000Z",
  "updated": ["temp", "humidity", "motion"],
  "desired": {
    "relay": true
  }
}
```

## Deploying to PocketHost

Pushing to `master` triggers `.github/workflows/deploy.yml`, which builds the Vue SPA into `pb_public/` and deploys `pb_hooks/`, `pb_migrations/`, and `pb_public/` to `https://wynk.pockethost.io` via the PocketHost CLI.

To deploy manually from your machine:
```bash
npm run build
pockethost deploy --no-node-modules --exclude package.json --restart
```
