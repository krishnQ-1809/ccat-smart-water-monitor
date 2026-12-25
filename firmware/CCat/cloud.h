#pragma once

#include "drink_detector.h"

// Cloud sync with Supabase: sends drink/refill events and a status heartbeat,
// polls the commands table (tare / calibrate / chirp). Non-blocking apart from
// at most one short HTTPS request per update() call.
namespace cloud {

void begin();
void update();                         // call from loop()
void queueEvent(const DrinkEvent& e);  // ignores DrinkKind::None

}  // namespace cloud
