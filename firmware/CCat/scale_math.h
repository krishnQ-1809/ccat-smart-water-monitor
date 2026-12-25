#pragma once
#include <stddef.h>

// Fixed-window moving average. No dynamic allocation.
class MovingAverage {
 public:
  static constexpr size_t kMaxWindow = 32;

  // window is clamped to 1..kMaxWindow
  explicit MovingAverage(size_t window);

  void add(float v);
  float value() const;  // 0 when no samples yet
  bool full() const;    // true once `window` samples have been added
  void clear();

 private:
  float buf_[kMaxWindow];
  size_t window_;
  size_t count_;
  size_t next_;
};

// (raw - offset) / countsPerGram. Returns 0 when countsPerGram is 0.
float rawToGrams(long raw, long offset, float countsPerGram);

// Scale factor (raw counts per gram) from a known weight.
// Returns 0 when knownGrams <= 0 or rawDelta == 0 (invalid).
float scaleFromKnown(long rawDelta, float knownGrams);

// Rounds to 0.1 g and never returns negative zero ("-0.0").
float cleanGrams(float grams);
