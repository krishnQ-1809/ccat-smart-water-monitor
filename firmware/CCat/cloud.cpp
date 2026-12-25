#include "cloud.h"

#include <Arduino.h>
#include <ArduinoJson.h>
#include <HTTPClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <esp_system.h>
#include <math.h>
#include <string.h>
#include <time.h>

#include "chirp_player.h"
#include "scale.h"
#include "wifi_setup.h"

#if __has_include("config.h")
#include "config.h"
#else
#error "Copy config.example.h to config.h and fill in your Supabase URL and anon key"
#endif

namespace {

constexpr size_t kQueueSize = 32;
constexpr time_t kMinValidTime = 1704067200;  // 2024-01-01
constexpr uint32_t kEventRetryMs = 5000;
constexpr uint32_t kCommandEveryMs = 2000;
constexpr uint32_t kStatusEveryMs = 5000;
constexpr uint32_t kExpireEveryMs = 10000;
constexpr uint32_t kNetBackoffMs = 5000;  // after a connect/timeout failure
constexpr time_t kCommandExpireS = 30;

struct QueuedEvent {
  char clientId[37];
  DrinkKind kind;
  float ml;
  float bowlMl;
  time_t at;          // 0 if the clock was not valid yet when queued
  uint32_t queuedMs;  // millis() at queue time (to back-date `at` when at == 0)
};

QueuedEvent queue[kQueueSize];
size_t qHead = 0;  // oldest
size_t qCount = 0;

bool ntpStarted = false;
bool timersInit = false;
uint32_t nextEventMs = 0;
uint32_t nextNetMs = 0;
uint32_t lastCommandMs = 0;
uint32_t lastStatusMs = 0;
uint32_t lastExpireMs = 0;

// One TLS connection kept alive across requests (a new handshake costs ~1 s).
WiFiClientSecure gClient;
HTTPClient gHttp;
bool clientReady = false;

// A command that was executed but whose result PATCH has not succeeded yet.
long long pendingId = 0;
long long lastExecutedId = 0;  // never run the same command row twice
bool pendingOk = false;
uint32_t nextPendingMs = 0;  // pacing for result PATCH retries
int pendingTries = 0;
constexpr int kPendingMaxTries = 5;

bool timeValid() { return time(nullptr) > kMinValidTime; }

bool reachedMs(uint32_t now, uint32_t target) { return (int32_t)(now - target) >= 0; }

void isoUtc(time_t t, char* out, size_t n) {
  struct tm tmv;
  gmtime_r(&t, &tmv);
  strftime(out, n, "%Y-%m-%dT%H:%M:%SZ", &tmv);
}

void newUuid(char* out) {  // out must hold 37 bytes
  uint8_t b[16];
  for (int i = 0; i < 16; i += 4) {
    uint32_t r = esp_random();
    memcpy(b + i, &r, 4);
  }
  b[6] = (b[6] & 0x0F) | 0x40;  // version 4
  b[8] = (b[8] & 0x3F) | 0x80;  // variant 10xx
  snprintf(out, 37, "%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x",
           b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8], b[9], b[10], b[11], b[12],
           b[13], b[14], b[15]);
}

// One HTTPS request. Returns the HTTP status (negative = transport error).
// If `out` is non-null the response body is stored there on 2xx.
int request(const char* method, const String& path, const char* prefer, const String& body,
            String* out) {
  if (!clientReady) {
    clientReady = true;
    gClient.setInsecure();  // demo: no certificate pinning
    gClient.setHandshakeTimeout(3);  // seconds; core default is 120
    gHttp.setReuse(true);
    gHttp.setTimeout(3000);
    gHttp.setConnectTimeout(3000);
  }
  String url = String(SUPABASE_URL) + path;
  if (!gHttp.begin(gClient, url)) return -1;
  gHttp.addHeader("apikey", SUPABASE_ANON_KEY);
  gHttp.addHeader("Authorization", String("Bearer ") + SUPABASE_ANON_KEY);
  gHttp.addHeader("Content-Type", "application/json");
  if (prefer) gHttp.addHeader("Prefer", prefer);
  int code = gHttp.sendRequest(method, body);
  if (out && code >= 200 && code < 300) *out = gHttp.getString();
  gHttp.end();
  if (code <= 0) {
    gClient.stop();  // next request reconnects from scratch
    nextNetMs = millis() + kNetBackoffMs;
  }
  return code;
}

bool ok2xx(int code) { return code >= 200 && code < 300; }

// ---- events ---------------------------------------------------------------

void sendEvent() {
  QueuedEvent& q = queue[qHead];
  time_t at = q.at;
  if (at == 0) at = time(nullptr) - (time_t)((millis() - q.queuedMs) / 1000);

  char atStr[24], mlStr[16], bowlStr[16];
  isoUtc(at, atStr, sizeof(atStr));
  snprintf(mlStr, sizeof(mlStr), "%.1f", roundf(q.ml * 10.0f) / 10.0f);
  snprintf(bowlStr, sizeof(bowlStr), "%.1f", roundf(q.bowlMl * 10.0f) / 10.0f);

  JsonDocument doc;
  doc["client_id"] = (const char*)q.clientId;
  doc["device_id"] = DEVICE_ID;
  doc["kind"] = q.kind == DrinkKind::Refill ? "refill" : "drink";
  doc["ml"] = serialized((const char*)mlStr);
  doc["bowl_ml"] = serialized((const char*)bowlStr);
  doc["at"] = (const char*)atStr;
  String body;
  serializeJson(doc, body);

  int code = request("POST", "/rest/v1/events?on_conflict=client_id",
                     "return=minimal,resolution=ignore-duplicates", body, nullptr);
  if (ok2xx(code)) {
    Serial.printf("cloud: event sent (%s) HTTP %d\n", q.clientId, code);
    qHead = (qHead + 1) % kQueueSize;
    qCount--;
    nextEventMs = millis();  // the next queued event may go right away
  } else {
    Serial.printf("cloud: event send failed HTTP %d, will retry (%u queued)\n", code,
                  (unsigned)qCount);
    nextEventMs = millis() + kEventRetryMs;
  }
}

// ---- status ---------------------------------------------------------------

void sendStatus() {
  char atStr[24], wStr[16];
  isoUtc(time(nullptr), atStr, sizeof(atStr));
  float g = scale::ready() ? scale::grams() : 0.0f;
  snprintf(wStr, sizeof(wStr), "%.1f", roundf(g * 10.0f) / 10.0f);

  JsonDocument doc;
  doc["device_id"] = DEVICE_ID;
  doc["weight_g"] = serialized((const char*)wStr);
  doc["ssid"] = wifisetup::ssid();
  doc["rssi"] = WiFi.RSSI();
  doc["updated_at"] = (const char*)atStr;
  String body;
  serializeJson(doc, body);

  int code = request("POST", "/rest/v1/device_status?on_conflict=device_id",
                     "return=minimal,resolution=merge-duplicates", body, nullptr);
  if (!ok2xx(code)) Serial.printf("cloud: status failed HTTP %d\n", code);
}

// ---- commands -------------------------------------------------------------

// PATCH the result of command `id`. Returns true on 2xx.
bool patchResult(long long id, bool ok) {
  char atStr[24], path[48];
  isoUtc(time(nullptr), atStr, sizeof(atStr));
  snprintf(path, sizeof(path), "/rest/v1/commands?id=eq.%lld", id);
  JsonDocument doc;
  doc["done_at"] = (const char*)atStr;
  doc["result"] = ok ? "ok" : "error";
  String body;
  serializeJson(doc, body);
  int code = request("PATCH", path, "return=minimal", body, nullptr);
  if (!ok2xx(code)) Serial.printf("cloud: command %lld result PATCH failed HTTP %d\n", id, code);
  return ok2xx(code);
}

void expireOldCommands() {
  char nowStr[24], oldStr[24];
  time_t now = time(nullptr);
  isoUtc(now, nowStr, sizeof(nowStr));
  isoUtc(now - kCommandExpireS, oldStr, sizeof(oldStr));
  String path = String("/rest/v1/commands?device_id=eq." DEVICE_ID "&done_at=is.null&created_at=lt.") +
                oldStr;
  JsonDocument doc;
  doc["result"] = "expired";
  doc["done_at"] = (const char*)nowStr;
  String body;
  serializeJson(doc, body);
  int code = request("PATCH", path, "return=minimal", body, nullptr);
  if (!ok2xx(code)) Serial.printf("cloud: expire commands failed HTTP %d\n", code);
}

// Fetch the oldest fresh (< 30 s old) pending command and execute it. The
// result PATCH is NOT sent here (one request per update()); it is left in
// pendingId/pendingOk and sent by the next update().
void fetchAndRunCommand() {
  char oldStr[24];
  isoUtc(time(nullptr) - kCommandExpireS, oldStr, sizeof(oldStr));
  String path = String("/rest/v1/commands?device_id=eq." DEVICE_ID
                       "&done_at=is.null&created_at=gte.") + oldStr +
                "&order=id.asc&limit=1&select=id,kind,arg";
  String resp;
  int code = request("GET", path, nullptr, "", &resp);
  if (!ok2xx(code)) {
    Serial.printf("cloud: command fetch failed HTTP %d\n", code);
    return;
  }
  JsonDocument doc;
  if (deserializeJson(doc, resp) != DeserializationError::Ok) {
    Serial.println("cloud: command fetch returned invalid JSON");
    return;
  }
  JsonArray arr = doc.as<JsonArray>();
  if (arr.isNull() || arr.size() == 0) return;
  JsonObject cmd = arr[0];
  long long id = cmd["id"].as<long long>();
  if (id == lastExecutedId) return;  // already executed (its result PATCH gave up)
  const char* kind = cmd["kind"] | "";
  float arg = 0.0f;
  if (cmd["arg"].is<const char*>()) {
    arg = (float)atof(cmd["arg"].as<const char*>());
  } else if (!cmd["arg"].isNull()) {
    arg = cmd["arg"].as<float>();
  }

  bool ok = false;
  if (strcmp(kind, "tare") == 0) {
    ok = scale::tare();
  } else if (strcmp(kind, "calibrate") == 0) {
    ok = arg > 0.0f ? scale::calibrate(arg) : false;
  } else if (strcmp(kind, "chirp") == 0) {
    chirp::start();  // already playing still counts as ok
    ok = true;
  }
  Serial.printf("cloud: command %lld %s -> %s\n", id, kind, ok ? "ok" : "error");

  // Remember it first so a failed PATCH is retried without re-executing.
  pendingId = id;
  lastExecutedId = id;
  pendingOk = ok;
  pendingTries = 0;
  nextPendingMs = millis();
}

}  // namespace

namespace cloud {

void begin() {
  qHead = 0;
  qCount = 0;
  Serial.println("cloud: ready (waiting for Wi-Fi and NTP)");
}

void queueEvent(const DrinkEvent& e) {
  if (e.kind == DrinkKind::None) return;
  if (qCount == kQueueSize) {
    Serial.println("cloud: queue full, dropping oldest event");
    qHead = (qHead + 1) % kQueueSize;
    qCount--;
  }
  QueuedEvent& q = queue[(qHead + qCount) % kQueueSize];
  newUuid(q.clientId);
  q.kind = e.kind;
  q.ml = e.ml;
  q.bowlMl = e.bowlMl;
  q.at = timeValid() ? time(nullptr) : 0;
  q.queuedMs = millis();
  qCount++;
  Serial.printf("cloud: event queued (%s, %.1f ml), %u in queue\n",
                e.kind == DrinkKind::Refill ? "refill" : "drink", e.ml, (unsigned)qCount);
}

void update() {
  if (!ntpStarted && wifisetup::connected()) {
    ntpStarted = true;
    configTzTime("ICT-7", "pool.ntp.org", "time.google.com");
  }
  if (!wifisetup::connected() || wifisetup::inSetupMode() || !timeValid()) return;
  if (chirp::playing()) return;  // never stretch the chirp with a blocking request

  const uint32_t now = millis();
  if (!timersInit) {  // first valid moment: make commands and status due immediately
    timersInit = true;
    lastCommandMs = now - kCommandEveryMs;
    lastStatusMs = now - kStatusEveryMs;
    lastExpireMs = now - kExpireEveryMs;
  }
  if (!reachedMs(now, nextNetMs)) return;  // backing off after a network failure

  // Priority: pending command result > events > fetch command > expire > status.
  // At most one request per call.
  if (pendingId != 0 && reachedMs(now, nextPendingMs)) {
    if (patchResult(pendingId, pendingOk)) {
      pendingId = 0;  // retried, never re-executed
    } else if (++pendingTries >= kPendingMaxTries) {
      Serial.printf("cloud: giving up on result of command %lld\n", pendingId);
      pendingId = 0;  // row stays pending; it expires after 30 s
    } else {
      nextPendingMs = millis() + kEventRetryMs;
    }
    return;
  }
  if (qCount > 0 && reachedMs(now, nextEventMs)) {
    sendEvent();
    return;
  }
  // While a result is pending, do not fetch: the row is still done_at null and
  // would be executed a second time.
  if (pendingId == 0 && now - lastCommandMs >= kCommandEveryMs) {
    lastCommandMs = now;
    fetchAndRunCommand();
    return;
  }
  if (now - lastExpireMs >= kExpireEveryMs) {
    lastExpireMs = now;
    expireOldCommands();
    return;
  }
  if (now - lastStatusMs >= kStatusEveryMs) {
    lastStatusMs = now;
    sendStatus();
  }
}

}  // namespace cloud
