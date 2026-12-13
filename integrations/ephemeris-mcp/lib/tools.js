import { z } from 'zod';
import * as engine from './engine.js';
import { InputError, toInstant } from './time.js';

const moment = {
  datetime: z.string().describe('Date and time, e.g. "1990-06-15T14:30:00" (then give timezone) or "1990-06-15T14:30:00+05:30".'),
  timezone: z.string().optional().describe('IANA zone of the place, e.g. "Asia/Kolkata". Needed when datetime has no offset.'),
};
const place = {
  latitude: z.number().min(-90).max(90).describe('Degrees north (negative south).'),
  longitude: z.number().min(-180).max(180).describe('Degrees east (negative west).'),
};
const ayanamsa = z.enum(Object.keys(engine.AYANAMSAS)).default('lahiri').describe('Sidereal correction. Used only for the sidereal zodiac.');
const zodiac = z.enum(['tropical', 'sidereal']).default('tropical').describe('tropical (Western) or sidereal (Vedic).');

const at = (args) => {
  const instant = toInstant(args.datetime, args.timezone);
  return { jd: engine.julianDay(instant), utc: instant.toISOString() };
};

const header = (when, extra = {}) => ({ utc: when.utc, julian_day_ut: engine.round(when.jd, 6), ...extra, engine: engine.ENGINE });

const zodiacHeader = (when, args, sidereal) => ({
  zodiac: sidereal ? 'sidereal' : 'tropical',
  ...(sidereal ? { ayanamsa: args.ayanamsa, ayanamsa_deg: engine.round(engine.ayanamsaDegrees(when.jd, args.ayanamsa), 6) } : {}),
});

const moonOf = (args, ayanamsaName) => {
  const when = at(args);
  return { when, longitude: engine.bodyLongitude(when.jd, 'moon', ayanamsaName) };
};

export const TOOLS = [
  {
    name: 'ephemeris_positions',
    title: 'Planet positions',
    description: 'Ecliptic longitude, latitude, daily speed and retrograde flag of the Sun, Moon, planets and lunar nodes at one moment. Sidereal output adds nakshatra and pada.',
    inputSchema: {
      ...moment,
      zodiac,
      ayanamsa,
      bodies: z.array(z.enum(Object.keys(engine.BODIES))).min(1).optional().describe('Default: Sun to Pluto with Rahu and Ketu.'),
    },
    run(args) {
      const when = at(args);
      const sidereal = args.zodiac === 'sidereal';
      const names = args.bodies ?? engine.DEFAULT_BODIES;
      return {
        ...header(when, zodiacHeader(when, args, sidereal)),
        bodies: Object.fromEntries(names.map((name) => [name, engine.body(when.jd, name, sidereal, args.ayanamsa)])),
      };
    },
  },
  {
    name: 'ephemeris_chart',
    title: 'Birth chart',
    description: 'Ascendant, midheaven, twelve house cusps and every planet with its house, for one moment at one place. Use it for a birth chart (kundli) or a chart of any event.',
    inputSchema: {
      ...moment,
      ...place,
      zodiac,
      ayanamsa,
      house_system: z.enum(Object.keys(engine.HOUSE_SYSTEMS)).optional().describe('Default: whole_sign for sidereal, placidus for tropical. Near the poles some systems fall back to porphyry.'),
    },
    run(args) {
      const when = at(args);
      const sidereal = args.zodiac === 'sidereal';
      const system = args.house_system ?? (sidereal ? 'whole_sign' : 'placidus');
      const h = engine.houses(when.jd, args.latitude, args.longitude, system, sidereal, args.ayanamsa);
      const planets = {};
      for (const name of engine.DEFAULT_BODIES) {
        const position = engine.body(when.jd, name, sidereal, args.ayanamsa);
        planets[name] = { ...position, house: engine.houseOf(position.longitude, h.cusps) };
      }
      return {
        ...header(when, zodiacHeader(when, args, sidereal)),
        house_system: h.system_used,
        ascendant: engine.placement(h.ascendant, sidereal),
        midheaven: engine.placement(h.midheaven, sidereal),
        cusps: h.cusps.map((cusp, i) => ({ house: i + 1, ...engine.placement(cusp, false) })),
        planets,
      };
    },
  },
  {
    name: 'ephemeris_panchang',
    title: 'Panchang',
    description: 'Tithi, nakshatra, yoga, karana and weekday of the sidereal panchang at one moment. The weekday is the civil weekday at Greenwich for that instant, not the sunrise-based day.',
    inputSchema: { ...moment, ayanamsa },
    run(args) {
      const when = at(args);
      return { ...header(when, { ayanamsa: args.ayanamsa }), panchang: engine.panchang(when.jd, args.ayanamsa) };
    },
  },
  {
    name: 'ephemeris_dasha',
    title: 'Vimshottari dasha',
    description: 'Vimshottari mahadasha periods from a birth moment, optionally with their antardashas. Needs an accurate birth time.',
    inputSchema: {
      ...moment,
      ayanamsa,
      antardashas: z.boolean().default(false).describe('Also list the antardashas inside each mahadasha.'),
    },
    run(args) {
      const { when, longitude } = moonOf(args, args.ayanamsa);
      const day = (jd) => engine.fromJulianDay(jd).toISOString().slice(0, 10);
      const period = (p, deeper) => ({
        lord: p.lord,
        start: day(p.start_jd),
        end: day(p.end_jd),
        ...(deeper ? { antardashas: p.sub_periods.map((sub) => period(sub, false)) } : {}),
      });
      return {
        ...header(when, { ayanamsa: args.ayanamsa }),
        moon: engine.placement(longitude, true),
        mahadashas: engine.vimshottari(longitude, when.jd).map((p) => period(p, args.antardashas)),
      };
    },
  },
  {
    name: 'ephemeris_divisional',
    title: 'Divisional chart',
    description: 'The sign of every planet in a Vedic divisional chart (D1 to D60, e.g. 9 = navamsa). Give latitude and longitude to include the ascendant.',
    inputSchema: {
      ...moment,
      division: z.number().int().refine((n) => engine.VARGAS.includes(n), `division must be one of ${engine.VARGAS.join(', ')}`).describe(`One of ${engine.VARGAS.join(', ')}.`),
      ayanamsa,
      latitude: place.latitude.optional(),
      longitude: place.longitude.optional(),
    },
    run(args) {
      const when = at(args);
      const signs = {};
      for (const name of ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu']) {
        signs[name] = engine.vargaSign(engine.bodyLongitude(when.jd, name, args.ayanamsa), args.division);
      }
      if ((args.latitude === undefined) !== (args.longitude === undefined)) {
        throw new InputError('Give both latitude and longitude, or neither.');
      }
      if (args.latitude !== undefined) {
        const h = engine.houses(when.jd, args.latitude, args.longitude, 'whole_sign', true, args.ayanamsa);
        signs.ascendant = engine.vargaSign(h.ascendant, args.division);
      }
      return { ...header(when, { ayanamsa: args.ayanamsa }), division: `D${args.division}`, signs };
    },
  },
  {
    name: 'ephemeris_matching',
    title: 'Ashtakoota matching',
    description: 'Eight-fold (Ashtakoota) compatibility score from the Moon of two birth moments. Scoring depends on which person is the groom and which is the bride. It is one traditional measure, not a verdict on a relationship.',
    inputSchema: {
      groom: z.object(moment).describe('Birth moment of the groom.'),
      bride: z.object(moment).describe('Birth moment of the bride.'),
      ayanamsa,
    },
    run(args) {
      const groom = moonOf(args.groom, args.ayanamsa);
      const bride = moonOf(args.bride, args.ayanamsa);
      return {
        ayanamsa: args.ayanamsa,
        groom: { utc: groom.when.utc, moon: engine.placement(groom.longitude, true) },
        bride: { utc: bride.when.utc, moon: engine.placement(bride.longitude, true) },
        ashtakoota: engine.ashtakoota(groom.longitude, bride.longitude),
        engine: engine.ENGINE,
      };
    },
  },
];

// Every tool is a pure calculation on this machine.
export const ANNOTATIONS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export function call(tool, args) {
  try {
    return { content: [{ type: 'text', text: JSON.stringify(tool.run(args)) }] };
  } catch (error) {
    const message = error instanceof InputError ? error.message : `Calculation failed: ${error instanceof Error ? error.message : String(error)}`;
    return { content: [{ type: 'text', text: message }], isError: true };
  }
}
