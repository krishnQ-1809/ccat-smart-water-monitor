# CCat: Smart Cat Water Monitor

A water bowl on a scale that notices when a cat drinks, and a web app that shows how much it drank each day.

Built as a university group project (team of 6) at Mahidol University, Nov–Dec 2026.

![Today, history and bowl screens](docs/screenshots.png)

*All drinking data in these screenshots is sample data, and the fountain is a 3D render of the concept, not a photo of the prototype.*

## How it works

```mermaid
flowchart LR
  A[Load cell + HX711] --> B[ESP32 firmware]
  B -- drink and refill events --> C[(Supabase)]
  C -- live updates --> D[React web app]
  D -- call cat, tare, calibrate --> C
  C -- commands --> B
```

1. The ESP32 reads the bowl weight and waits until it is steady.
2. It compares the new weight with the last steady one (1 g of water = 1 ml).
3. It sends drinks and refills to the database, and the web app updates live.

| Change in steady weight | Result |
|---|---|
| Drops by 3 g up to 100 g | Drink |
| Drops by 100 g or more | Ignored (water poured out or object removed) |
| Rises by 20 g or more | Refill |
| Below -30 g | Bowl lifted off the scale |
| Anything smaller | Ignored (evaporation or noise) |

The rules are in [`drink_detector.h`](firmware/CCat/drink_detector.h).

## My part

I was responsible for the ESP32 firmware, the web app and the database. A teammate did the wiring. I built my part using Claude Code.

## Tech

- **Firmware:** C++ (Arduino), ESP32, HX711, Wi-Fi setup page
- **Web app:** React, TypeScript, Vite, Vitest
- **Backend:** Supabase (Postgres, realtime)

## Run it

**Database:** create a Supabase project and run [`web/supabase/schema.sql`](web/supabase/schema.sql) in the SQL editor.

**Web app**

```bash
cd web
npm install
cp .env.example .env.local   # add your Supabase URL and anon key
npm run dev
npm test
```

**Firmware**

1. In the Arduino IDE, install the ESP32 boards package, `HX711 Arduino Library` (Bogdan Necula) and `ArduinoJson` 7.
2. In `firmware/CCat`, copy `config.example.h` to `config.h` and add the same Supabase URL and key.
3. Wire HX711 DT to GPIO 4, SCK to GPIO 5, and the buzzer to GPIO 23.
4. Upload `CCat.ino`. If no known Wi-Fi is found, join the `CCat-Setup` network to choose one.

## Limits

- This is a prototype. The pump, radar and battery from the original concept are not built.
- There are no user accounts: anyone with the project's anon key can read the data and send commands. A real product would need logins and a key per device.
- The ESP32 does not verify the server's HTTPS certificate.
