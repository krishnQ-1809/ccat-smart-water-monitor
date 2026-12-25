// Drink detector: turns smoothed weight samples (grams) into Drink / Refill
// events. Plain C++ (no Arduino headers), no heap allocation.
//
// Zero = the empty bowl (spec 5), so a stable reading is the water in the
// bowl in ml (1 g = 1 ml) and a clearly negative reading means the bowl
// itself is off the scale. Rules (spec 5.3, adjusted in the final review):
//   - stable < kLiftedBelowG            -> bowl lifted: remember baseline, no event
//   - while lifted, first stable >= kLiftedBelowG -> back on the scale:
//       Refill if it rose >= kRefillMinG from before the lift, else no event
//   - on the scale, delta = new stable - baseline:
//       -kLiftG < delta <= -kDrinkMinG  -> Drink (ml = -delta)
//       delta <= -kLiftG                -> not a drink (object removed after
//                                          calibrate, water poured out): silent
//       delta >= kRefillMinG            -> Refill
//       anything else                   -> evaporation / jitter: silent
// Every rule updates the baseline except "still lifted". All thresholds live
// here so they can be tuned from the Serial log.
#pragma once
#include <stdint.h>
#include <stddef.h>
#include <math.h>

constexpr uint32_t kStableWindowMs = 2000;  // weight must be steady this long
constexpr float kStableRangeG = 2.0f;       // max - min must be below this
constexpr float kDrinkMinG = 3.0f;          // smaller drops are evaporation
constexpr float kLiftG = 100.0f;            // drops this big are not a drink
constexpr float kRefillMinG = 20.0f;        // rises this big = refill
constexpr float kLiftedBelowG = -30.0f;     // stable below this = bowl off the scale

enum class DrinkKind { None, Drink, Refill };

struct DrinkEvent {
  DrinkKind kind;
  float ml;      // Drink: amount drunk (positive). Refill: amount added.
  float bowlMl;  // new stable weight of the bowl
};

class DrinkDetector {
 public:
  DrinkDetector();
  // Call for every sample. Returns kind None almost always.
  DrinkEvent addSample(float grams, uint32_t nowMs);
  // Forget everything (samples, baseline, lifted). Call after tare/calibrate,
  // because the readings jump to a new scale.
  void reset();
  bool stable() const { return stable_; }
  bool lifted() const { return lifted_; }
  float baseline() const { return baseline_; }  // NAN until first stable

 private:
  // Must hold more than kStableWindowMs of samples, or nothing is ever stable.
  // Sized for the HX711 at 80 SPS (RATE pin high): 2 s = ~161 samples.
  // At the default 10 SPS only ~21 are used. 256 x 8 bytes = 2 KB of RAM.
  static const size_t kBufSize = 256;
  uint32_t ms_[kBufSize];
  float g_[kBufSize];
  size_t head_;  // index of oldest sample
  size_t count_;
  bool stable_;
  bool haveBaseline_;
  bool lifted_;
  float baseline_;
  float preLift_;

  void push(float grams, uint32_t nowMs);
  void trim(uint32_t nowMs);
  size_t idx(size_t i) const { return (head_ + i) % kBufSize; }
  DrinkEvent evaluate(float value);
};
