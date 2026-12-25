#pragma once

// Non-blocking playback of the cat call on the buzzer pin.
namespace chirp {

void begin();
bool start();   // false if a chirp is already playing
void update();  // call from loop()
bool playing();

}  // namespace chirp
