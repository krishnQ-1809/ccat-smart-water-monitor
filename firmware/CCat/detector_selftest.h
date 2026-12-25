// On-device self-test for DrinkDetector (replaces tests/DrinkDetectorTest).
// Enable with RUN_DETECTOR_TESTS in CCat.ino.
#pragma once
#include <Arduino.h>

// Runs every case, prints "PASS <name>" / "FAIL <name>: <detail>" per case,
// then "ALL PASS" or "<n> FAILED". Returns true when everything passed.
bool runDetectorSelfTest(Print& out);
