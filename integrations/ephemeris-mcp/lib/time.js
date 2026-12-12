// Turns what a user says ("1990-06-15T14:30", "Asia/Kolkata") into UTC. A local time without an offset needs an
// IANA zone name; a local time that the zone skipped or repeated (daylight saving) is refused, not guessed.

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

export class InputError extends Error {}

function zoneFormatter(timezone) {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      era: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    throw new InputError(`Unknown time zone "${timezone}". Use an IANA name such as "Asia/Kolkata", or put the UTC offset in datetime.`);
  }
}

function utcMillis(year, month, day, hour, minute, second) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, 0);
  return date.getTime();
}

/** Offset of the zone at an instant, in milliseconds (local minus UTC). */
function offsetAt(formatter, instant) {
  const parts = Object.fromEntries(formatter.formatToParts(new Date(instant)).map((p) => [p.type, p.value]));
  const local = utcMillis(+parts.year, +parts.month, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return local - Math.floor(instant / 1000) * 1000;
}

function parseOffset(text) {
  if (text === 'Z') return 0;
  const sign = text[0] === '-' ? -1 : 1;
  const digits = text.slice(1).replace(':', '');
  const hours = +digits.slice(0, 2);
  const minutes = +digits.slice(2);
  if (hours > 15 || minutes > 59) throw new InputError(`Impossible UTC offset "${text}".`);
  return sign * (hours * 60 + minutes) * 60_000;
}

/** @returns {Date} the instant in UTC */
export function toInstant(datetime, timezone) {
  const match = PATTERN.exec(String(datetime).trim());
  if (!match) {
    throw new InputError('datetime must look like "1990-06-15T14:30:00" with a time zone name, or "1990-06-15T14:30:00+05:30".');
  }
  const [, y, mo, d, h, mi, s = '0', offset] = match;
  const [year, month, day, hour, minute, second] = [y, mo, d, h, mi, s].map(Number);
  const wall = utcMillis(year, month, day, hour, minute, second);
  const check = new Date(wall);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) {
    throw new InputError(`"${datetime}" is not a real date and time.`);
  }
  if (year < 1 || year > 3000) throw new InputError('Years 1 to 3000 are supported.');

  if (offset) return new Date(wall - parseOffset(offset));
  if (!timezone) {
    throw new InputError('Give a time zone: either an offset in datetime ("+05:30", "Z") or an IANA name in timezone.');
  }

  const formatter = zoneFormatter(timezone);
  const offsets = new Set([offsetAt(formatter, wall - 86_400_000), offsetAt(formatter, wall), offsetAt(formatter, wall + 86_400_000)]);
  const instants = [...offsets]
    .map((candidate) => wall - candidate)
    .filter((instant) => offsetAt(formatter, instant) === wall - instant);
  const unique = [...new Set(instants)];
  if (unique.length === 0) {
    throw new InputError(`${datetime} did not exist in ${timezone} (clocks skipped it). Check the time, or give the UTC offset in datetime.`);
  }
  if (unique.length > 1) {
    throw new InputError(`${datetime} happened twice in ${timezone} (clocks went back). Give the UTC offset in datetime to say which one.`);
  }
  return new Date(unique[0]);
}
