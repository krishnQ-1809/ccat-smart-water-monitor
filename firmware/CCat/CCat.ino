#include <Arduino.h>

// ตั้งเป็น 1 เพื่อรันชุดทดสอบตัวตรวจจับการดื่มตอนเปิดเครื่อง (ดูผลใน Serial Monitor 115200
// ต้องขึ้น ALL PASS) แล้วชามจะทำงานต่อตามปกติ เสร็จแล้วตั้งกลับเป็น 0 และอัปโหลดใหม่
#define RUN_DETECTOR_TESTS 0

#include "chirp_player.h"
#include "cloud.h"
#include "detector_selftest.h"
#include "drink_detector.h"
#include "scale.h"
#include "wifi_setup.h"

namespace {
unsigned long lastStatusMs = 0;
DrinkDetector detector;
uint32_t seenScaleChanges = 0;  // scale::changeCount() the detector last saw
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("CCat starting");
#if RUN_DETECTOR_TESTS
  runDetectorSelfTest(Serial);
#endif
  scale::begin();
  chirp::begin();
  wifisetup::begin();
  cloud::begin();
}

void loop() {
  // Tare/calibrate makes the reading jump: start the detector over so the
  // jump is not taken as a drink, refill or lift.
  if (scale::changeCount() != seenScaleChanges) {
    seenScaleChanges = scale::changeCount();
    detector.reset();
    Serial.println("detector: reset after tare/calibrate");
  }
  if (scale::update() && scale::ready()) {
    DrinkEvent e = detector.addSample(scale::grams(), millis());
    if (e.kind != DrinkKind::None) {
      Serial.printf("event: %s %.1f ml (bowl %.1f)\n",
                    e.kind == DrinkKind::Refill ? "refill" : "drink", e.ml, e.bowlMl);
      cloud::queueEvent(e);
    }
  }
  chirp::update();
  wifisetup::update();
  cloud::update();

  if (millis() - lastStatusMs >= 5000) {
    lastStatusMs = millis();
    if (scale::ready()) {
      Serial.printf("weight: %.1f g\n", scale::grams());
    } else {
      Serial.println("HX711 not ready (check DT=GPIO4, SCK=GPIO5, 3.3V, GND)");
    }
  }
  delay(2);
}
