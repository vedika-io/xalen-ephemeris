// Reference numbers are the ones XALEN's own command line prints (crates/xalen-cli/README.md), so this server and
// the library cannot drift apart silently.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TOOLS, call } from '../lib/tools.js';

const tool = (name) => TOOLS.find((t) => t.name === name);
const run = (name, args) => {
  const t = tool(name);
  const result = call(t, args);
  assert.equal(result.isError, undefined, result.content[0].text);
  return JSON.parse(result.content[0].text);
};
const near = (actual, expected, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

const DELHI = { latitude: 28.6139, longitude: 77.209 };

test('sidereal positions match the command line', () => {
  const out = run('ephemeris_positions', { datetime: '2026-11-07T00:00:00Z', zodiac: 'sidereal', ayanamsa: 'lahiri', bodies: ['sun', 'moon', 'mars'] });
  near(out.ayanamsa_deg, 24.234165, 0.001);
  near(out.bodies.sun.longitude, 200.3533);
  near(out.bodies.moon.longitude, 173.7469);
  near(out.bodies.mars.longitude, 117.3483);
  assert.equal(out.bodies.sun.sign, 'Libra');
  assert.equal(out.bodies.sun.nakshatra, 'Vishakha');
  assert.equal(out.bodies.moon.pada, 1);
});

test('sidereal chart matches the command line, whole-sign cusps on sign boundaries', () => {
  const out = run('ephemeris_chart', { datetime: '1990-03-15T06:30:00Z', ...DELHI, zodiac: 'sidereal', ayanamsa: 'lahiri' });
  near(out.ascendant.longitude, 67.1905);
  near(out.midheaven.longitude, 322.4921);
  assert.equal(out.ascendant.sign, 'Gemini');
  assert.deepEqual(out.cusps.slice(0, 3).map((c) => c.longitude), [60, 90, 120]);
  for (const planet of Object.values(out.planets)) assert.ok(planet.house >= 1 && planet.house <= 12);
});

test('tropical chart defaults to Placidus and reports a polar fallback', () => {
  const normal = run('ephemeris_chart', { datetime: '1990-03-15T06:30:00Z', ...DELHI });
  assert.equal(normal.zodiac, 'tropical');
  assert.equal(normal.house_system, 'Placidus');
  near(normal.cusps[0].longitude, normal.ascendant.longitude, 0.001);
  const polar = run('ephemeris_chart', { datetime: '1990-03-15T06:30:00Z', latitude: 78.22, longitude: 15.65 });
  assert.notEqual(polar.house_system, 'Placidus');
});

test('panchang names all five limbs', () => {
  const out = run('ephemeris_panchang', { datetime: '2026-11-07T05:30:00', timezone: 'Asia/Kolkata' });
  for (const limb of ['tithi', 'nakshatra', 'yoga', 'karana', 'vara']) assert.ok(out.panchang[limb] !== undefined, limb);
});

test('dasha starts with the lord of the Moon nakshatra and runs forward', () => {
  const out = run('ephemeris_dasha', { datetime: '1990-06-15T14:30:00', timezone: 'Asia/Kolkata', antardashas: true });
  assert.equal(out.mahadashas[0].lord.toLowerCase(), out.moon.nakshatra_lord.toLowerCase());
  assert.equal(out.mahadashas.length, 9);
  for (let i = 1; i < out.mahadashas.length; i += 1) assert.equal(out.mahadashas[i].start, out.mahadashas[i - 1].end);
  assert.equal(out.mahadashas[0].antardashas.length, 9);
});

test('divisional chart D1 equals the sign of each planet', () => {
  const when = { datetime: '1990-06-15T14:30:00', timezone: 'Asia/Kolkata' };
  const d1 = run('ephemeris_divisional', { ...when, division: 1, ...DELHI });
  const positions = run('ephemeris_positions', { ...when, zodiac: 'sidereal', bodies: ['sun', 'moon'] });
  assert.equal(d1.signs.sun, positions.bodies.sun.sign);
  assert.equal(d1.signs.moon, positions.bodies.moon.sign);
  assert.ok(d1.signs.ascendant);
  assert.equal(call(tool('ephemeris_divisional'), { ...when, division: 9, latitude: 10 }).isError, true);
});

test('matching returns a score out of 36', () => {
  const out = run('ephemeris_matching', {
    groom: { datetime: '1990-06-15T14:30:00', timezone: 'Asia/Kolkata' },
    bride: { datetime: '1992-11-03T08:15:00', timezone: 'Asia/Kolkata' },
  });
  const total = out.ashtakoota.total ?? out.ashtakoota.total_points ?? out.ashtakoota.total_score;
  assert.ok(total >= 0 && total <= 36, JSON.stringify(out.ashtakoota));
});

test('an input mistake comes back as a readable tool error', () => {
  const result = call(tool('ephemeris_positions'), { datetime: 'yesterday', zodiac: 'tropical', ayanamsa: 'lahiri' });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /datetime must look like/);
});
