#include "wifi_setup.h"

#include <Arduino.h>
#include <DNSServer.h>
#include <Preferences.h>
#include <WebServer.h>
#include <WiFi.h>

#include "pins.h"
#include "setup_page.h"

namespace wifisetup {
namespace {

constexpr unsigned long CONNECT_TIMEOUT_MS = 20000;
constexpr unsigned long BOOT_HOLD_MS = 3000;
constexpr unsigned long RESTART_DELAY_MS = 1500;
constexpr int MAX_NETWORKS = 20;
const char* const AP_NAME = "CCat-Setup";
const char* const PORTAL_URL = "http://192.168.4.1/";

struct Net {
  String name;
  int rssi;
};

WebServer server(80);
DNSServer dns;

String savedSsid;
String savedPass;
bool setupMode = false;
bool serverStarted = false;
bool everConnected = false;
unsigned long connectStartMs = 0;
unsigned long pressStartMs = 0;
bool pressFired = false;
bool restartPending = false;
unsigned long restartAtMs = 0;

String htmlEscape(const String& in) {
  String out;
  out.reserve(in.length() + 8);
  for (size_t i = 0; i < in.length(); i++) {
    char c = in[i];
    switch (c) {
      case '&': out += "&amp;"; break;
      case '<': out += "&lt;"; break;
      case '>': out += "&gt;"; break;
      case '"': out += "&quot;"; break;
      case '\'': out += "&#39;"; break;
      default: out += c;
    }
  }
  return out;
}

const char* strengthLabel(int rssi) {
  if (rssi >= -60) return "แรง";
  if (rssi >= -75) return "กลาง";
  return "อ่อน";
}

// Scan, drop empty and duplicate SSIDs (keep the strongest), sort by RSSI desc.
int scanNetworks(Net* nets, int maxNets) {
  int found = WiFi.scanNetworks();
  int count = 0;
  for (int i = 0; i < found; i++) {
    String name = WiFi.SSID(i);
    if (name.length() == 0) continue;
    int rssi = WiFi.RSSI(i);
    bool dup = false;
    for (int j = 0; j < count; j++) {
      if (nets[j].name == name) {
        if (rssi > nets[j].rssi) nets[j].rssi = rssi;
        dup = true;
        break;
      }
    }
    if (!dup && count < maxNets) {
      nets[count].name = name;
      nets[count].rssi = rssi;
      count++;
    }
  }
  WiFi.scanDelete();
  for (int i = 1; i < count; i++) {
    Net key = nets[i];
    int j = i - 1;
    while (j >= 0 && nets[j].rssi < key.rssi) {
      nets[j + 1] = nets[j];
      j--;
    }
    nets[j + 1] = key;
  }
  return count;
}

void sendPage(const char* errorText) {
  static Net nets[MAX_NETWORKS];
  int count = scanNetworks(nets, MAX_NETWORKS);

  String html;
  html.reserve(4096);
  html += SETUP_PAGE_HEAD;
  if (errorText != nullptr) {
    html += "<p class=\"err\">";
    html += errorText;
    html += "</p>\n";
  }
  if (count == 0) {
    html += "<div class=\"empty\">ไม่พบ Wi-Fi ใกล้ชาม ลองพิมพ์ชื่อเองด้านล่าง</div>\n";
  }
  for (int i = 0; i < count; i++) {
    String name = htmlEscape(nets[i].name);
    html += "<label class=\"net\"><input type=\"radio\" name=\"ssid\" value=\"";
    html += name;
    html += "\"";
    if (i == 0) html += " checked";
    html += "><div class=\"row\"><span>";
    html += name;
    html += "</span><span class=\"bars\">";
    html += strengthLabel(nets[i].rssi);
    html += "</span></div></label>\n";
  }
  html += SETUP_PAGE_FORM;

  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "text/html; charset=utf-8", html);
}

void handleRoot() { sendPage(nullptr); }

void handleSave() {
  String chosen = server.arg("custom");
  chosen.trim();
  if (chosen.length() == 0) chosen = server.arg("ssid");
  if (chosen.length() == 0) {
    sendPage("กรุณาเลือกหรือพิมพ์ชื่อ Wi-Fi");
    return;
  }
  String pass = server.arg("pass");

  Preferences prefs;
  prefs.begin("wifi", false);
  prefs.putString("ssid", chosen);
  prefs.putString("pass", pass);
  prefs.end();
  Serial.printf("Wi-Fi: saved %s, restarting\n", chosen.c_str());

  String html;
  html += SETUP_PAGE_SAVED_HEAD;
  html += htmlEscape(chosen);
  html += SETUP_PAGE_SAVED_TAIL;
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "text/html; charset=utf-8", html);

  restartPending = true;
  restartAtMs = millis() + RESTART_DELAY_MS;
}

void handleRedirect() {
  server.sendHeader("Location", PORTAL_URL, true);
  server.send(302, "text/plain", "");
}

void startSetup() {
  if (setupMode) return;
  setupMode = true;
  WiFi.setAutoReconnect(false);
  WiFi.disconnect();
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAP(AP_NAME);
  dns.start(53, "*", IPAddress(192, 168, 4, 1));
  if (!serverStarted) {
    server.on("/", HTTP_GET, handleRoot);
    server.on("/save", HTTP_POST, handleSave);
    server.on("/generate_204", handleRedirect);
    server.on("/gen_204", handleRedirect);
    server.on("/hotspot-detect.html", handleRedirect);
    server.on("/connecttest.txt", handleRedirect);
    server.on("/ncsi.txt", handleRedirect);
    server.onNotFound(handleRedirect);
    server.begin();
    serverStarted = true;
  }
  Serial.println("Wi-Fi: setup mode (CCat-Setup)");
}

void checkBootButton() {
  if (digitalRead(BOOT_BUTTON_PIN) == LOW) {
    if (pressStartMs == 0) {
      pressStartMs = millis();
      if (pressStartMs == 0) pressStartMs = 1;
      pressFired = false;
    } else if (!pressFired && millis() - pressStartMs >= BOOT_HOLD_MS) {
      pressFired = true;
      startSetup();
    }
  } else {
    pressStartMs = 0;
    pressFired = false;
  }
}

}  // namespace

void begin() {
  pinMode(BOOT_BUTTON_PIN, INPUT_PULLUP);

  Preferences prefs;
  prefs.begin("wifi", true);
  savedSsid = prefs.getString("ssid", "");
  savedPass = prefs.getString("pass", "");
  prefs.end();

  if (savedSsid.length() == 0) {
    startSetup();
    return;
  }

  Serial.printf("Wi-Fi: connecting to %s\n", savedSsid.c_str());
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(savedSsid.c_str(), savedPass.c_str());
  connectStartMs = millis();
}

void update() {
  checkBootButton();

  if (setupMode) {
    dns.processNextRequest();
    server.handleClient();
    if (restartPending && (long)(millis() - restartAtMs) >= 0) {
      ESP.restart();
    }
    return;
  }

  if (!everConnected) {
    if (WiFi.status() == WL_CONNECTED) {
      everConnected = true;
      Serial.printf("Wi-Fi connected: %s %s\n", savedSsid.c_str(),
                    WiFi.localIP().toString().c_str());
    } else if (millis() - connectStartMs >= CONNECT_TIMEOUT_MS) {
      startSetup();
    }
  }
}

bool connected() { return WiFi.status() == WL_CONNECTED; }

bool inSetupMode() { return setupMode; }

const char* ssid() { return savedSsid.c_str(); }

}  // namespace wifisetup
