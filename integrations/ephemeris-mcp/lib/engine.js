// Thin wrapper over the published WebAssembly build of XALEN Ephemeris. All astronomy happens there; this file
// only converts ids, units and names.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { XalenWasm, initSync } from '@xalen/wasm';

const require = createRequire(import.meta.url);

initSync({ module: readFileSync(require.resolve('@xalen/wasm/xalen_wasm_bg.wasm')) });

export const ENGINE = { name: 'XALEN Ephemeris', version: require('@xalen/wasm/package.json').version };

const engine = new XalenWasm();

// Ids are the binding ids of XALEN Ephemeris (docs/BINDING_IDS.md), not Swiss Ephemeris numbers.
export const BODIES = {
  sun: 0, moon: 1, mars: 4, mercury: 2, jupiter: 5, venus: 3, saturn: 6,
  rahu: 9, ketu: 13, uranus: 7, neptune: 8, pluto: 11, chiron: 12, true_node: 10,
};
export const DEFAULT_BODIES = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu', 'uranus', 'neptune', 'pluto'];

export const AYANAMSAS = {
  lahiri: 0, kp: 1, raman: 2, fagan_bradley: 3, true_chitra: 4, true_revati: 5, surya_siddhanta: 6,
  yukteswar: 7, jn_bhasin: 8, deluce: 9, ushashashi: 10, pushya_paksha: 11, galactic_center: 12,
  lahiri_icrc: 13, kp_straight_line: 14, hipparchos: 15, lahiri_vp285: 16,
};

export const HOUSE_SYSTEMS = {
  whole_sign: 0, equal: 1, placidus: 2, koch: 3, porphyry: 4, regiomontanus: 5, campanus: 6,
  morinus: 7, alcabitius: 8, topocentric: 9, sripati: 10, vehlow: 11, meridian: 12, krusinski: 13,
};

export const VARGAS = [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60];

export const SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

const UNIX_EPOCH_JD = 2440587.5;

export const julianDay = (instant) => instant.getTime() / 86_400_000 + UNIX_EPOCH_JD;
export const fromJulianDay = (jd) => new Date(Math.round((jd - UNIX_EPOCH_JD) * 86_400_000));

export const round = (value, places = 4) => Math.round(value * 10 ** places) / 10 ** places;
const wrap = (degrees) => ((degrees % 360) + 360) % 360;
const toDegrees = (radians) => wrap((radians * 180) / Math.PI);

export function placement(longitude, sidereal) {
  const lon = wrap(longitude);
  const out = {
    longitude: round(lon),
    sign: SIGNS[Math.floor(lon / 30) % 12],
    degree_in_sign: round(lon % 30),
  };
  if (sidereal) {
    const info = JSON.parse(engine.nakshatraInfoJson(lon));
    out.nakshatra = info.name;
    out.pada = info.pada;
    out.nakshatra_lord = info.lord;
  }
  return out;
}

export const ayanamsaDegrees = (jd, ayanamsa) => XalenWasm.ayanamsaDeg(jd, AYANAMSAS[ayanamsa]);

export function body(jd, name, sidereal, ayanamsa) {
  const raw = JSON.parse(engine.planetPositionJson(jd, BODIES[name], sidereal, AYANAMSAS[ayanamsa]));
  return {
    ...placement(raw.longitude, sidereal),
    latitude: round(raw.latitude),
    speed_deg_per_day: round(raw.lon_speed),
    retrograde: raw.is_retrograde,
  };
}

export function bodyLongitude(jd, name, ayanamsa) {
  return JSON.parse(engine.planetPositionJson(jd, BODIES[name], true, AYANAMSAS[ayanamsa])).longitude;
}

export function houses(jd, latitude, longitude, system, sidereal, ayanamsa) {
  const raw = JSON.parse(engine.housesJson(jd, latitude, longitude, HOUSE_SYSTEMS[system]));
  const shift = sidereal ? ayanamsaDegrees(jd, ayanamsa) : 0;
  const ascendant = wrap(toDegrees(raw.ascendant) - shift);
  const midheaven = wrap(toDegrees(raw.mc) - shift);
  // Sidereal whole-sign houses start at sign boundaries of the sidereal ascendant, not at shifted tropical ones.
  const cusps = sidereal && system === 'whole_sign'
    ? Array.from({ length: 12 }, (_, i) => wrap(Math.floor(ascendant / 30) * 30 + i * 30))
    : raw.cusps.map((cusp) => wrap(toDegrees(cusp) - shift));
  // Inside the polar circles some quadrant systems have no solution and the engine answers with Porphyry while
  // still labelling the result with the requested system; say which one the numbers really are.
  let systemUsed = raw.system;
  if (system !== 'porphyry' && Math.abs(latitude) > 66) {
    const porphyry = JSON.parse(engine.housesJson(jd, latitude, longitude, HOUSE_SYSTEMS.porphyry));
    if (raw.cusps.every((cusp, i) => Math.abs(cusp - porphyry.cusps[i]) < 1e-9)) systemUsed = porphyry.system;
  }
  return { system_used: systemUsed, ascendant, midheaven, cusps };
}

/** House number (1-12) holding a longitude, given 12 cusps in degrees. */
export function houseOf(longitude, cusps) {
  for (let i = 0; i < 12; i += 1) {
    const width = wrap(cusps[(i + 1) % 12] - cusps[i]);
    if (wrap(longitude - cusps[i]) < width) return i + 1;
  }
  return 12;
}

export const panchang = (jd, ayanamsa) => JSON.parse(engine.panchangJson(jd, AYANAMSAS[ayanamsa]));
export const vimshottari = (moonLongitude, jd) => JSON.parse(XalenWasm.vimshottariDasha(moonLongitude, jd));
export const ashtakoota = (groomMoon, brideMoon) => JSON.parse(XalenWasm.compatibility(groomMoon, brideMoon));
// The engine names signs as "Mithuna (Gemini)"; answers here use the English name everywhere.
export const vargaSign = (longitude, varga) => {
  const name = XalenWasm.divisionalChart(longitude, varga);
  return SIGNS.find((sign) => name.includes(sign)) ?? name;
};
