#include "drink_detector.h"

DrinkDetector::DrinkDetector() { reset(); }

void DrinkDetector::reset() {
  head_ = 0;
  count_ = 0;
  stable_ = false;
  haveBaseline_ = false;
  lifted_ = false;
  baseline_ = NAN;
  preLift_ = NAN;
}

void DrinkDetector::push(float grams, uint32_t nowMs) {
  if (count_ == kBufSize) {  // full: overwrite oldest
    head_ = (head_ + 1) % kBufSize;
    count_--;
  }
  size_t i = idx(count_);
  ms_[i] = nowMs;
  g_[i] = grams;
  count_++;
}

// Drop the oldest sample while the next one is still at least the window
// old, so the oldest kept sample is the newest one that is >= window old.
void DrinkDetector::trim(uint32_t nowMs) {
  while (count_ >= 2 && (uint32_t)(nowMs - ms_[idx(1)]) >= kStableWindowMs) {
    head_ = (head_ + 1) % kBufSize;
    count_--;
  }
}

DrinkEvent DrinkDetector::addSample(float grams, uint32_t nowMs) {
  push(grams, nowMs);
  trim(nowMs);

  bool nowStable = false;
  float mean = 0.0f;
  if ((uint32_t)(nowMs - ms_[idx(0)]) >= kStableWindowMs) {
    float mn = g_[idx(0)], mx = mn, sum = 0.0f;
    for (size_t i = 0; i < count_; i++) {
      float v = g_[idx(i)];
      if (v < mn) mn = v;
      if (v > mx) mx = v;
      sum += v;
    }
    if (mx - mn < kStableRangeG) {
      nowStable = true;
      mean = sum / (float)count_;
    }
  }

  bool risingEdge = nowStable && !stable_;
  stable_ = nowStable;
  if (!risingEdge) return DrinkEvent{DrinkKind::None, 0.0f, 0.0f};
  return evaluate(mean);
}

DrinkEvent DrinkDetector::evaluate(float value) {
  DrinkEvent none{DrinkKind::None, 0.0f, 0.0f};

  if (lifted_) {
    if (value < kLiftedBelowG) return none;  // bowl still off the scale
    lifted_ = false;
    baseline_ = value;
    haveBaseline_ = true;
    if (isnan(preLift_)) return none;  // lifted before the first baseline
    float rise = value - preLift_;
    if (rise >= kRefillMinG) return DrinkEvent{DrinkKind::Refill, rise, value};
    return none;
  }

  if (value < kLiftedBelowG) {  // bowl off the scale (zero = empty bowl)
    lifted_ = true;
    preLift_ = haveBaseline_ ? baseline_ : NAN;
    return none;
  }

  if (!haveBaseline_) {
    baseline_ = value;
    haveBaseline_ = true;
    return none;
  }

  float delta = value - baseline_;
  baseline_ = value;
  if (delta <= -kLiftG) return none;  // big drop: removed, not drunk
  if (delta <= -kDrinkMinG) return DrinkEvent{DrinkKind::Drink, -delta, value};
  if (delta >= kRefillMinG) return DrinkEvent{DrinkKind::Refill, delta, value};
  return none;  // small change: baseline updated silently
}
