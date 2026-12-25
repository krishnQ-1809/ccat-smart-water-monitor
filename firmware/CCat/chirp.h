#pragma once
#include <stddef.h>
#include <stdint.h>

// One step of the cat call. freqHz == 0 means silence.
// freqEndHz > 0 makes the pitch glide from freqHz to freqEndHz over the step;
// leave it out (0) for a steady tone.
// volStart / volEnd fade the loudness over the step, in percent (1-100);
// leave them out (0) for full volume.
struct Tone {
  uint16_t freqHz;
  uint16_t ms;
  uint16_t freqEndHz;
  uint8_t volStart;
  uint8_t volEnd;
};

// Which sound the app's "เรียกแมว" button plays.
//   Chirp = three short rising bird chirps, played twice (about 1.2 s); loudest
//   Meow  = two "meow" glides in a real cat's pitch range (about 2 s); quieter
// Pick one and keep it: cats learn a call that always comes with a reward.
enum class CallSound { Chirp, Meow };
constexpr CallSound CALL_SOUND = CallSound::Chirp;

// Fills `out` with the selected call pattern. Writes at most `capacity`
// tones and returns how many were written.
size_t buildCall(Tone* out, size_t capacity);

// The two patterns on their own.
size_t buildChirp(Tone* out, size_t capacity);
size_t buildMeow(Tone* out, size_t capacity);
