#include "chirp.h"

namespace {

size_t copyPattern(const Tone* pattern, size_t total, Tone* out, size_t capacity) {
  const size_t n = total < capacity ? total : capacity;
  for (size_t i = 0; i < n; i++) out[i] = pattern[i];
  return n;
}

}  // namespace

size_t buildChirp(Tone* out, size_t capacity) {
  // Short, high, broken-up bursts sound like a bird: cats turn toward them,
  // and this buzzer is loudest in this range. Played twice so it is easy to catch.
  static const Tone kPattern[] = {
      {2800, 70}, {0, 40},   // chirp 1
      {3200, 70}, {0, 40},   // chirp 2 (higher)
      {3600, 90}, {0, 250},  // chirp 3 (highest), then pause
      {2800, 70}, {0, 40},   // same three chirps again
      {3200, 70}, {0, 40},
      {3600, 90}, {0, 250},
  };
  return copyPattern(kPattern, sizeof(kPattern) / sizeof(kPattern[0]), out, capacity);
}

// A meow rises quickly ("m-e"), holds near the top, then falls slowly ("-ow")
// while the cat closes its mouth, so the loudness fades in at the start and
// out at the end. Pitch stays in a real cat's range, about 500-1100 Hz.
// Columns: start Hz, ms, end Hz, start volume %, end volume %.
size_t buildMeow(Tone* out, size_t capacity) {
  static const Tone kPattern[] = {
      // meow 1
      {550, 120, 950, 25, 100},    // "m-e": rise while opening
      {950, 180, 1050, 100, 100},  // top of the meow
      {1050, 450, 520, 100, 15},   // "-ow": long fall, fading out
      {0, 300},
      // meow 2: a little higher and shorter, like asking again
      {600, 100, 1050, 25, 100},
      {1050, 140, 1100, 100, 100},
      {1100, 380, 600, 100, 15},
      {0, 300},
  };
  return copyPattern(kPattern, sizeof(kPattern) / sizeof(kPattern[0]), out, capacity);
}

size_t buildCall(Tone* out, size_t capacity) {
  return CALL_SOUND == CallSound::Meow ? buildMeow(out, capacity)
                                       : buildChirp(out, capacity);
}
