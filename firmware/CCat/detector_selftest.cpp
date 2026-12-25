#include "detector_selftest.h"

#include <math.h>
#include <stdio.h>

#include "drink_detector.h"

namespace {

Print* out = nullptr;
int failures = 0;
char detail[96];
// One shared detector (2 KB), reset at the start of every case, so the
// test does not put several detectors on the small loop-task stack.
DrinkDetector det;

void startCase() {
  det.reset();
  detail[0] = 0;
}

// Feed `grams` every `stepMs` for t in [fromMs, toMs). Returns the first
// non-None event (and its time in *evMs if given); keeps feeding after it.
DrinkEvent feed(float grams, uint32_t fromMs, uint32_t toMs,
                uint32_t* evMs = nullptr, uint32_t stepMs = 100) {
  DrinkEvent first{DrinkKind::None, 0, 0};
  for (uint32_t t = fromMs; t < toMs; t += stepMs) {
    DrinkEvent e = det.addSample(grams, t);
    if (first.kind == DrinkKind::None && e.kind != DrinkKind::None) {
      first = e;
      if (evMs) *evMs = t;
    }
  }
  return first;
}

// Alternate a / b every 100 ms (a first) for t in [fromMs, toMs).
DrinkEvent feedAlt(float a, float b, uint32_t fromMs, uint32_t toMs) {
  DrinkEvent first{DrinkKind::None, 0, 0};
  bool odd = false;
  for (uint32_t t = fromMs; t < toMs; t += 100, odd = !odd) {
    DrinkEvent e = det.addSample(odd ? b : a, t);
    if (first.kind == DrinkKind::None && e.kind != DrinkKind::None) first = e;
  }
  return first;
}

bool approx(float a, float b, float tol) { return fabsf(a - b) <= tol; }

void report(const char* name, bool ok) {
  if (ok) {
    out->print("PASS ");
    out->println(name);
  } else {
    failures++;
    out->print("FAIL ");
    out->print(name);
    out->print(": ");
    out->println(detail);
  }
}

bool expectNone(const DrinkEvent& e, const char* what) {
  if (e.kind == DrinkKind::None) return true;
  snprintf(detail, sizeof(detail), "%s: expected None, got kind %d", what,
           (int)e.kind);
  return false;
}

bool expectEvent(const DrinkEvent& e, DrinkKind kind, float ml, float bowlMl) {
  if (e.kind != kind) {
    snprintf(detail, sizeof(detail), "expected kind %d, got %d", (int)kind,
             (int)e.kind);
    return false;
  }
  if (!approx(e.ml, ml, 0.5f)) {
    snprintf(detail, sizeof(detail), "ml %.2f, expected %.2f", (double)e.ml,
             (double)ml);
    return false;
  }
  if (!approx(e.bowlMl, bowlMl, 0.5f)) {
    snprintf(detail, sizeof(detail), "bowlMl %.2f, expected %.2f",
             (double)e.bowlMl, (double)bowlMl);
    return false;
  }
  return true;
}

bool expectBaseline(float expected) {
  if (approx(det.baseline(), expected, 0.5f)) return true;
  snprintf(detail, sizeof(detail), "baseline %.2f, expected %.2f",
           (double)det.baseline(), (double)expected);
  return false;
}

void testFirstStable() {
  startCase();
  bool ok = expectNone(feed(300, 0, 3000), "event");
  ok = ok && expectBaseline(300);
  report("first stable sets baseline", ok);
}

void testDrink() {
  startCase();
  bool ok = expectNone(feed(300, 0, 3000), "phase1");
  uint32_t evMs = 0;
  DrinkEvent e = feed(285, 3000, 6000, &evMs);
  ok = ok && expectEvent(e, DrinkKind::Drink, 15, 285);
  if (ok && evMs > 3000 + 3000) {
    snprintf(detail, sizeof(detail), "event too late: %lu ms",
             (unsigned long)evMs);
    ok = false;
  }
  report("drink 15", ok);
}

void testEvaporation() {
  startCase();
  bool ok = expectNone(feed(300, 0, 3000), "phase1");
  ok = ok && expectNone(feed(298, 3000, 6000), "phase2");
  ok = ok && expectBaseline(298);
  report("evaporation ignored", ok);
}

void testRefill() {
  startCase();
  bool ok = expectNone(feed(300, 0, 3000), "phase1");
  ok = ok && expectEvent(feed(550, 3000, 6000), DrinkKind::Refill, 250, 550);
  report("refill", ok);
}

void testSpike() {
  startCase();
  bool ok = expectNone(feed(300, 0, 3000), "phase1");
  ok = ok && expectNone(feedAlt(260, 340, 3000, 4000), "spike");
  ok = ok && expectNone(feed(300, 4000, 7000), "return");
  report("transient spike", ok);
}

// Zero = empty bowl, so the bowl off the scale reads negative (-150).
void testLiftReturn() {
  startCase();
  bool ok = expectNone(feed(300, 0, 3000), "phase1");
  ok = ok && expectNone(feed(-150, 3000, 6000), "lifted");
  ok = ok && expectNone(feed(300, 6000, 9000), "returned");
  ok = ok && expectBaseline(300);
  report("lift and return", ok);
}

void testLiftRefill() {
  startCase();
  bool ok = expectNone(feed(300, 0, 3000), "phase1");
  ok = ok && expectNone(feed(-150, 3000, 6000), "lifted");
  ok = ok && expectEvent(feed(520, 6000, 9000), DrinkKind::Refill, 220, 520);
  report("lift then refill", ok);
}

// 520 g object on the empty bowl for calibrate, then removed (0), then water.
void testCalibrateObjectRemoved() {
  startCase();
  bool ok = expectNone(feed(520, 0, 3000), "object");
  ok = ok && expectNone(feed(0, 3000, 6000), "removed");
  ok = ok && expectBaseline(0);
  if (ok && det.lifted()) {
    snprintf(detail, sizeof(detail), "stuck in lifted");
    ok = false;
  }
  ok = ok && expectEvent(feed(300, 6000, 9000), DrinkKind::Refill, 300, 300);
  report("calibrate object removed then refill", ok);
}

void testLiftReturnLighter() {
  startCase();
  bool ok = expectNone(feed(300, 0, 3000), "phase1");
  ok = ok && expectNone(feed(-150, 3000, 6000), "lifted");
  ok = ok && expectNone(feed(250, 6000, 9000), "returned lighter");
  ok = ok && expectBaseline(250);
  ok = ok && expectEvent(feed(235, 9000, 12000), DrinkKind::Drink, 15, 235);
  report("lift then return lighter", ok);
}

void testReset() {
  startCase();
  bool ok = expectNone(feed(300, 0, 3000), "phase1");
  ok = ok && expectNone(feed(-150, 3000, 6000), "lifted");
  det.reset();
  if (ok && (!isnan(det.baseline()) || det.lifted() || det.stable())) {
    snprintf(detail, sizeof(detail), "state not cleared");
    ok = false;
  }
  // Without the reset this would be a Refill of 100 (300 -> lift -> 400).
  ok = ok && expectNone(feed(400, 6000, 9000), "after reset");
  ok = ok && expectBaseline(400);
  report("reset clears state", ok);
}

// HX711 with RATE high: ~80 SPS, one sample every 12 ms.
void testFastRate() {
  startCase();
  bool ok = expectNone(feed(300, 0, 3000, nullptr, 12), "phase1");
  ok = ok && expectBaseline(300);
  ok = ok && expectEvent(feed(285, 3000, 6000, nullptr, 12), DrinkKind::Drink,
                         15, 285);
  report("drink 15 at 80 SPS", ok);
}

}  // namespace

bool runDetectorSelfTest(Print& o) {
  out = &o;
  failures = 0;
  out->println("detector self-test:");
  testFirstStable();
  testDrink();
  testEvaporation();
  testRefill();
  testSpike();
  testLiftReturn();
  testLiftRefill();
  testCalibrateObjectRemoved();
  testLiftReturnLighter();
  testReset();
  testFastRate();
  if (failures == 0) {
    out->println("ALL PASS");
  } else {
    out->print(failures);
    out->println(" FAILED");
  }
  return failures == 0;
}
