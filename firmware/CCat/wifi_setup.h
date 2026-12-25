#pragma once

// Wi-Fi with remembered credentials and a "CCat-Setup" captive portal.
namespace wifisetup {

void begin();   // starts connecting with saved credentials (non-blocking)
void update();  // call from loop(): connection watchdog, BOOT button, portal
bool connected();
bool inSetupMode();
const char* ssid();  // connected/saved SSID, "" if none

}  // namespace wifisetup
