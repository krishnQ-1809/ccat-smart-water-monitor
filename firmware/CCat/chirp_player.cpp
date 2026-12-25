#include "chirp_player.h"

#include <Arduino.h>

#include "chirp.h"
#include "pins.h"

namespace {

constexpr size_t kMaxTones = 16;
constexpr uint8_t kPwmBits = 10;
constexpr uint32_t kPwmMax = (1u << kPwmBits) - 1;
constexpr uint32_t kFullDuty = (1u << kPwmBits) / 2;  // 50% square wave = loudest
constexpr unsigned long kStepMs = 8;  // how often a glide or fade moves along
Tone pattern[kMaxTones];
size_t toneCount = 0;
size_t toneIndex = 0;
unsigned long toneStartMs = 0;
unsigned long lastStepMs = 0;
uint16_t lastFreq = 0;
uint8_t lastVol = 0;
bool active = false;

// Plays freqHz at volPct percent of full loudness. A passive buzzer gets
// quieter as the square wave's duty moves away from 50%.
void writeTone(uint16_t freqHz, uint8_t volPct) {
  uint32_t duty = kFullDuty * volPct / 100;
  if (duty == 0) duty = 1;
  if (BUZZER_ACTIVE_LOW) duty = (kPwmMax + 1) - duty;
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcChangeFrequency(BUZZER_PIN, freqHz, kPwmBits);
  ledcWrite(BUZZER_PIN, duty);
#else
  ledcChangeFrequency(0, freqHz, kPwmBits);
  ledcWrite(0, duty);
#endif
  lastFreq = freqHz;
  lastVol = volPct;
}

void buzzerOff() {
  if (BUZZER_PASSIVE) {
    // Hold the pin at its idle level: HIGH for a low-level-trigger module, else LOW.
    const uint32_t idleDuty = BUZZER_ACTIVE_LOW ? kPwmMax : 0;
#if ESP_ARDUINO_VERSION_MAJOR >= 3
    ledcWrite(BUZZER_PIN, idleDuty);
#else
    ledcWrite(0, idleDuty);
#endif
  } else {
    digitalWrite(BUZZER_PIN, BUZZER_ACTIVE_LOW ? HIGH : LOW);
  }
  lastFreq = 0;
}

uint8_t volOf(uint8_t v) { return v == 0 ? 100 : (v > 100 ? 100 : v); }

// Where the tone is `elapsedMs` into its step: pitch and loudness move along
// straight lines from their start values to their end values.
void toneAt(const Tone& t, unsigned long elapsedMs, uint16_t& freq, uint8_t& vol) {
  const long ms = t.ms > 0 ? t.ms : 1;
  const long e = (long)elapsedMs < ms ? (long)elapsedMs : ms;
  const long f0 = t.freqHz;
  const long f1 = t.freqEndHz > 0 ? t.freqEndHz : t.freqHz;
  const long v0 = volOf(t.volStart);
  const long v1 = t.volEnd > 0 ? volOf(t.volEnd) : v0;
  freq = (uint16_t)(f0 + (f1 - f0) * e / ms);
  vol = (uint8_t)(v0 + (v1 - v0) * e / ms);
}

void applyTone(const Tone& t) {
  if (t.freqHz == 0) {
    buzzerOff();
  } else if (BUZZER_PASSIVE) {
    uint16_t f;
    uint8_t v;
    toneAt(t, 0, f, v);
    writeTone(f, v);
  } else {
    // An active buzzer has one fixed pitch and volume: just switch it on.
    digitalWrite(BUZZER_PIN, BUZZER_ACTIVE_LOW ? LOW : HIGH);
  }
}

}  // namespace

namespace chirp {

void begin() {
  if (BUZZER_PASSIVE) {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
    ledcAttach(BUZZER_PIN, 2000, kPwmBits);
#else
    ledcSetup(0, 2000, kPwmBits);
    ledcAttachPin(BUZZER_PIN, 0);
#endif
  } else {
    pinMode(BUZZER_PIN, OUTPUT);
  }
  buzzerOff();
}

bool start() {
  if (active) return false;
  toneCount = buildCall(pattern, kMaxTones);
  if (toneCount == 0) return false;
  toneIndex = 0;
  toneStartMs = millis();
  lastStepMs = toneStartMs;
  active = true;
  applyTone(pattern[0]);
  return true;
}

void update() {
  if (!active) return;
  const Tone& t = pattern[toneIndex];
  const unsigned long elapsed = millis() - toneStartMs;
  if (elapsed < t.ms) {
    if (BUZZER_PASSIVE && t.freqHz > 0 && millis() - lastStepMs >= kStepMs) {
      lastStepMs = millis();
      uint16_t f;
      uint8_t v;
      toneAt(t, elapsed, f, v);
      if (f != lastFreq || v != lastVol) writeTone(f, v);
    }
    return;
  }
  toneIndex++;
  if (toneIndex >= toneCount) {
    buzzerOff();
    active = false;
    return;
  }
  toneStartMs = millis();
  lastStepMs = toneStartMs;
  applyTone(pattern[toneIndex]);
}

bool playing() { return active; }

}  // namespace chirp
