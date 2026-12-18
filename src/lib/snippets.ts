export interface SnippetTab {
  id: 'curl' | 'esp32' | 'micropython' | 'python'
  label: string
  language: string
  code: string
}

export function buildDeviceSnippets(baseUrl: string, token: string): SnippetTab[] {
  const syncUrl = `${baseUrl.replace(/\/$/, '')}/api/wynk/sync`
  const safeToken = token || 'YOUR_DEVICE_TOKEN'

  return [
    {
      id: 'curl',
      label: 'cURL',
      language: 'bash',
      code: `curl -X POST "${syncUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-Device-Token: ${safeToken}" \\
  -d '{
    "reported": {
      "temp": 23.4,
      "humidity": 55.2,
      "battery": 94,
      "motion": false
    }
  }'`
    },
    {
      id: 'esp32',
      label: 'ESP32 / Arduino',
      language: 'cpp',
      code: `#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h> // Install via Library Manager

const char* WIFI_SSID = "YOUR_WIFI";
const char* WIFI_PASS = "YOUR_PASSWORD";
const char* WYNK_URL  = "${syncUrl}";
const char* WYNK_TOK  = "${safeToken}";

void setup() {
  Serial.begin(115200);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) delay(500);
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(WYNK_URL);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Token", WYNK_TOK);

    JsonDocument payload;
    payload["reported"]["temp"] = 23.4;
    payload["reported"]["humidity"] = 55.2;
    payload["reported"]["rssi"] = WiFi.RSSI();

    String body;
    serializeJson(payload, body);

    int code = http.POST(body);
    if (code == 200) {
      JsonDocument resp;
      deserializeJson(resp, http.getString());
      // Read optional desired commands from Wynk:
      if (!resp["desired"]["relay"].isNull()) {
        bool relay = resp["desired"]["relay"].as<bool>();
        Serial.printf("Desired relay: %d\\n", relay);
      }
    }
    http.end();
  }
  delay(10000); // Sync every 10s
}`
    },
    {
      id: 'micropython',
      label: 'MicroPython',
      language: 'python',
      code: `import time
import urequests

WYNK_URL = "${syncUrl}"
HEADERS = {
    "Content-Type": "application/json",
    "X-Device-Token": "${safeToken}",
}

while True:
    payload = {
        "reported": {
            "temp": 23.4,
            "humidity": 55.2,
            "motion": False,
        }
    }
    try:
        res = urequests.post(WYNK_URL, json=payload, headers=HEADERS)
        data = res.json()
        res.close()
        desired = data.get("desired", {})
        if "relay" in desired:
            print("Desired relay:", desired["relay"])
    except Exception as e:
        print("Sync error:", e)
    time.sleep(10)`
    },
    {
      id: 'python',
      label: 'Python (Pi / Linux)',
      language: 'python',
      code: `import time
import requests

WYNK_URL = "${syncUrl}"
HEADERS = {
    "X-Device-Token": "${safeToken}",
}

while True:
    payload = {
        "reported": {
            "temp": 23.4,
            "humidity": 55.2,
            "cpu_load": 0.42,
        }
    }
    r = requests.post(WYNK_URL, json=payload, headers=HEADERS, timeout=10)
    r.raise_for_status()
    data = r.json()
    print("Synced! Desired states:", data.get("desired", {}))
    time.sleep(10)`
    }
  ]
}
