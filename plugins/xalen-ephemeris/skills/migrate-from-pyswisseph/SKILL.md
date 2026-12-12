---
name: migrate-from-pyswisseph
description: Use when a Python project imports swisseph or pyswisseph and the person wants to move to XALEN Ephemeris, avoid the AGPL or paid Swiss Ephemeris licence, or drop the .se1 data files.
---

# Move from pyswisseph to XALEN Ephemeris

`xalen.swe` in PyPI `xalen` 0.7.0 follows the shape of pyswisseph for a **subset** of it. Check the subset
before changing any code.

## 1. Check what the project uses

Search the code for `swe.` and list every function, constant and flag.

Available in 0.7.0:

- Functions: `calc_ut`, `calc`, `houses`, `houses_ex`, `julday`, `revjul`, `deltat`, `set_sid_mode`,
  `get_ayanamsa_ut`, `get_ayanamsa_ex_ut`, `fixstar_ut`, `fixstar2_ut`, `fixstar2_mag`, `set_ephe_path`, `close`
  (the last two do nothing: there are no data files).
- Bodies: Sun to Pluto, `MEAN_NODE`, `TRUE_NODE`, `MEAN_APOG`, `OSCU_APOG`, `CHIRON`, `EARTH`.
- Flags that work: `FLG_SWIEPH`, `FLG_SPEED`, `FLG_SIDEREAL`.
- Sidereal modes: Fagan-Bradley, Lahiri, De Luce, Raman, Usha-Shashi, Krishnamurti, Djwhal Khul, Yukteswar,
  JN Bhasin, True Citra, True Revati.

Not available, so say so before editing anything:

- Anything else, including rise and set times (`rise_trans`), eclipses, `azalt`, `solcross` and `swe.Error`.
- The flags `FLG_HELCTR`, `FLG_TOPOCTR`, `FLG_J2000`, `FLG_EQUATORIAL`, `FLG_BARYCTR`, `FLG_XYZ` and
  `FLG_RADIANS` raise `ValueError`.

If the project needs something in this second list, report it and let the person decide. Do not write a stand-in.

Known differences from Swiss Ephemeris in 0.7.0, to check in the code before comparing numbers:

- Sidereal Whole Sign cusps (`b"W"` with `FLG_SIDEREAL`) are shifted by the ayanamsa. Build them from the
  sidereal ascendant instead.
- `fixstar_ut` returns the mean place and can differ by some tens of arcseconds. Use `fixstar2_ut`.
- Above about 69 degrees north the ascendant can be the opposite point of the one Swiss Ephemeris returns.

## 2. Change it in a safe order

1. Record what the current code returns for a spread of real inputs (dates before 1900 and after 2000, places in
   both hemispheres, every body and house system the project uses).
2. `pip install xalen` (ready wheels for macOS and Linux; Windows needs a Rust toolchain).
3. Replace `import swisseph as swe` with `import xalen.swe as swe`.
4. Run the same inputs and compare. Report the largest difference per body and for the ascendant. The engines
   are independent, so small differences are expected; large ones are a bug to investigate, not to hide.
5. Remove `.se1` files and `set_ephe_path` calls only after the comparison is accepted.

Speeds (`xx[3:6]`) are zero unless `FLG_SPEED` is passed, as in pyswisseph.

Licence: XALEN Ephemeris is Apache-2.0. Whether dropping pyswisseph changes a project's licence duties is a
legal question for the project owner.

Full guide: <https://github.com/vedika-io/xalen-ephemeris/blob/main/docs/MIGRATING_FROM_SWISS_EPH.md>.
Swiss Ephemeris is a trademark of Astrodienst AG; XALEN is not affiliated with it.
