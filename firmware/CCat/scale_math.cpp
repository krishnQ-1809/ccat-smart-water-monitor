#include "scale_math.h"

#include <math.h>

MovingAverage::MovingAverage(size_t window) : count_(0), next_(0) {
  if (window < 1) window = 1;
  if (window > kMaxWindow) window = kMaxWindow;
  window_ = window;
  for (size_t i = 0; i < kMaxWindow; i++) buf_[i] = 0.0f;
}

void MovingAverage::add(float v) {
  buf_[next_] = v;
  next_ = (next_ + 1) % window_;
  if (count_ < window_) count_++;
}

float MovingAverage::value() const {
  if (count_ == 0) return 0.0f;
  float sum = 0.0f;
  for (size_t i = 0; i < count_; i++) sum += buf_[i];
  return sum / (float)count_;
}

bool MovingAverage::full() const { return count_ >= window_; }

void MovingAverage::clear() {
  count_ = 0;
  next_ = 0;
}

float rawToGrams(long raw, long offset, float countsPerGram) {
  if (countsPerGram == 0.0f) return 0.0f;
  return (float)(raw - offset) / countsPerGram;
}

float scaleFromKnown(long rawDelta, float knownGrams) {
  if (!(knownGrams > 0.0f) || rawDelta == 0) return 0.0f;
  return (float)rawDelta / knownGrams;
}

float cleanGrams(float grams) {
  float rounded = roundf(grams * 10.0f) / 10.0f;
  if (rounded == 0.0f) return 0.0f;  // also catches -0.0
  return rounded;
}
