---
name: xalen-ephemeris
description: Use for planet positions, birth charts (kundli), ascendant, house cusps, panchang, tithi, nakshatra, Vimshottari dasha, divisional charts (navamsa) and Ashtakoota matching, and when writing Python, Rust or JavaScript code that calculates them with XALEN Ephemeris.
---

# XALEN Ephemeris

Never work out a planet position, house or period from memory. Call the tools, or run code.

## Answering a question

Before calling a tool you need:

1. **Date and time.** Ask for the birth time if the question depends on houses, the ascendant or dasha dates.
2. **Place**, as latitude and longitude. State the coordinates you used so the person can correct them.
3. **Time zone** of that place, as an IANA name (`Asia/Kolkata`). Pass it as `timezone`; do not convert to UTC yourself.
4. **Zodiac.** Vedic questions: `zodiac: "sidereal"` (ayanamsa `lahiri` unless the person names another).
   Western questions: `zodiac: "tropical"`.

| Need | Tool |
|---|---|
| Where the planets are, retrograde, nakshatra | `ephemeris_positions` |
| Ascendant, houses, a birth chart | `ephemeris_chart` |
| Tithi, nakshatra, yoga, karana | `ephemeris_panchang` |
| Mahadasha and antardasha periods | `ephemeris_dasha` |
| Navamsa and other divisional charts | `ephemeris_divisional` |
| Ashtakoota score of two people | `ephemeris_matching` (say which is groom and which is bride) |

In the answer, name the zodiac, the ayanamsa and the time zone you used. A matching score is one traditional
measure, not a verdict on two people, and nothing here predicts health, money or death.

The panchang `weekday` is the civil weekday at Greenwich for the instant, not the sunrise-based day. Work out
the local weekday from the local date.

## Writing code

Released packages (0.7.0, Apache-2.0, no data files to ship):

```bash
pip install xalen                # Python 3.8+
cargo add xalen-ephemeris        # Rust 1.85+
npm install @xalen/wasm          # browser and Node.js
```

PyPI has ready wheels for macOS and Linux (x86_64 and arm64). On Windows `pip` builds from source and needs a
Rust toolchain. The native Node.js addon is not on npm; use `@xalen/wasm`. There is no command-line package.

### Python

```python
import xalen.swe as swe

jd = swe.julday(1990, 6, 15, 9.0)          # hours in UT: 14:30 in India is 09:00 UT
swe.set_sid_mode(swe.SIDM_LAHIRI, 0.0, 0.0)
xx, _ = swe.calc_ut(jd, swe.MOON, swe.FLG_SIDEREAL | swe.FLG_SPEED)
cusps, ascmc = swe.houses_ex(jd, 28.6139, 77.2090, b"P", swe.FLG_SIDEREAL)
print(xx[0], ascmc[0])                     # Moon longitude, ascendant
```

### Rust

```rust
use xalen_ephemeris::ayanamsa::Ayanamsa;
use xalen_ephemeris::coords::RAD_TO_DEG;
use xalen_ephemeris::ephem::{Almanac, Body};
use xalen_ephemeris::time::{calendar_to_jd, CalendarSystem, JulianDay};
use xalen_ephemeris::vedic::nakshatra::Nakshatra;

fn main() {
    let jd = calendar_to_jd(1990, 6, 15, 9.0, CalendarSystem::default()); // UT
    let moon = Almanac::default_vedic()
        .geocentric_ecliptic(Body::Moon, jd)
        .expect("Moon is always available");
    let sidereal = (moon.longitude * RAD_TO_DEG - Ayanamsa::Lahiri.compute_deg(jd.as_f64())).rem_euclid(360.0);
    println!("{sidereal:.4} {}", Nakshatra::from_longitude_deg(sidereal));
}
```

### Node.js

```js
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { initSync, XalenWasm } from '@xalen/wasm';

const require = createRequire(import.meta.url);
initSync({ module: readFileSync(require.resolve('@xalen/wasm/xalen_wasm_bg.wasm')) });

const engine = new XalenWasm();
const jd = XalenWasm.julianDay(1990, 6, 15, 9.0); // UT
const chart = JSON.parse(engine.fullChartJson(jd, 28.6139, 77.209, 0)); // 0 = Lahiri
const ascendant = (chart.ascendant_deg - chart.ayanamsa_deg + 360) % 360; // see "Traps in 0.7.0"
console.log(chart.planets.Moon.longitude, ascendant);
```

In a browser, `await init()` (the default export) instead of the three Node.js lines.

### Traps in 0.7.0

- The full-chart functions (Python `xalen.full_chart`, JavaScript `fullChartJson`) return **sidereal** planets
  with a **tropical** ascendant, midheaven and cusps. Subtract `ayanamsa_deg` from those three before use.
- `xalen.swe` sidereal Whole Sign cusps (`b"W"` with `FLG_SIDEREAL`) are shifted by the ayanamsa. Take the
  sidereal ascendant and start house 1 at `ascendant // 30 * 30`, each next house 30 degrees on.

Body, ayanamsa and house ids in the Rust and JavaScript bindings are XALEN ids, not Swiss Ephemeris numbers:
see <https://github.com/vedika-io/xalen-ephemeris/blob/main/docs/BINDING_IDS.md>. Accuracy figures and their
limits: <https://github.com/vedika-io/xalen-ephemeris/blob/main/docs/ACCURACY.md>.
