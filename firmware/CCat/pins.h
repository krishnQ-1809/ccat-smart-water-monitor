#pragma once
#include <stdint.h>

// HX711 load cell amplifier
constexpr uint8_t HX711_DT_PIN = 4;   // D4
constexpr uint8_t HX711_SCK_PIN = 5;  // D5

// Buzzer / small speaker
constexpr uint8_t BUZZER_PIN = 23;

// true  = passive buzzer (plays different pitches, gives the best "bird chirp")
// false = active buzzer (only on/off beeps; the chirp becomes a rhythm of beeps)
// Not sure which one you have? Leave it true and listen: if the three bursts all
// sound the same flat beep, change this to false.
constexpr bool BUZZER_PASSIVE = true;

// Module in use: KY-006 passive, high-level module. Wired S -> GPIO23, - -> GND,
// middle pin unconnected.
// false = high-level trigger (signal HIGH turns the buzzer on).
constexpr bool BUZZER_ACTIVE_LOW = false;

// BOOT button on the ESP32 DevKit (pressed = LOW). Hold 3 s to change Wi-Fi.
constexpr uint8_t BOOT_BUTTON_PIN = 0;
