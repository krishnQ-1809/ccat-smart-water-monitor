#include "scale.h"

#include <Arduino.h>
#include <HX711.h>
#include <Preferences.h>
#include <math.h>

#include "pins.h"
#include "scale_math.h"

namespace {

constexpr size_t kWindow = 10;               // ~1 s of samples at the HX711's 10 SPS
constexpr unsigned long kStaleAfterMs = 2000;

HX711 hx;
Preferences prefs;
MovingAverage rawAvg(kWindow);
long offset = 0;
float scaleFactor = 1.0f;  // raw counts per gram; 1.0 until calibrated
unsigned long lastSampleMs = 0;
bool haveSample = false;
bool hxStarted = false;
uint32_t changes = 0;  // successful tare/calibrate count

void save() {
  prefs.putLong("offset", offset);
  prefs.putFloat("scale", scaleFactor);
}

}  // namespace

namespace scale {

void begin() {
  prefs.begin("scale", false);
  offset = prefs.getLong("offset", 0);
  scaleFactor = prefs.getFloat("scale", 1.0f);
  // Keep SCK low (SCK high for >60 us powers the HX711 down) and let DT idle high.
  // HX711::begin() is NOT called here: it waits forever for the chip to answer,
  // which would freeze the whole firmware when the HX711 is missing or unplugged.
  pinMode(HX711_SCK_PIN, OUTPUT);
  digitalWrite(HX711_SCK_PIN, LOW);
  pinMode(HX711_DT_PIN, INPUT_PULLUP);
}

bool update() {
  if (!hxStarted) {
    // DT goes low only when a real HX711 has a sample ready, so begin() cannot block now.
    if (digitalRead(HX711_DT_PIN) != LOW) return false;
    hx.begin(HX711_DT_PIN, HX711_SCK_PIN);
    hxStarted = true;
  }
  if (!hx.is_ready()) return false;
  rawAvg.add((float)hx.read());
  lastSampleMs = millis();
  haveSample = true;
  return true;
}

bool ready() { return haveSample && (millis() - lastSampleMs) < kStaleAfterMs; }

float grams() {
  return cleanGrams(rawToGrams(lroundf(rawAvg.value()), offset, scaleFactor));
}

bool tare() {
  if (!ready() || !rawAvg.full()) return false;
  offset = lroundf(rawAvg.value());
  save();
  changes++;
  return true;
}

bool calibrate(float knownGrams) {
  if (!ready() || !rawAvg.full()) return false;
  const float s = scaleFromKnown(lroundf(rawAvg.value()) - offset, knownGrams);
  if (s == 0.0f) return false;
  scaleFactor = s;
  save();
  changes++;
  return true;
}

uint32_t changeCount() { return changes; }

}  // namespace scale
