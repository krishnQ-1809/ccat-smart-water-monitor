#pragma once
#include <stdint.h>

// HX711 load cell reader. Everything is non-blocking.
namespace scale {

void begin();
bool update();         // call from loop(); true exactly when a new raw sample was added
bool ready();          // false if no sample arrived in the last 2 s (HX711 missing/unplugged)
float grams();         // smoothed weight in grams, rounded to 0.1
bool tare();           // zero at the current load; false if not ready yet
bool calibrate(float knownGrams);  // false if not ready, or knownGrams <= 0, or no change in reading
uint32_t changeCount();  // +1 after every successful tare() / calibrate()

}  // namespace scale
