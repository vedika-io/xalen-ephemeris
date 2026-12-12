import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputError, toInstant } from '../lib/time.js';

const iso = (datetime, timezone) => toInstant(datetime, timezone).toISOString();

test('an offset in datetime wins', () => {
  assert.equal(iso('1990-06-15T14:30:00+05:30'), '1990-06-15T09:00:00.000Z');
  assert.equal(iso('1990-06-15T14:30Z'), '1990-06-15T14:30:00.000Z');
  assert.equal(iso('1990-06-15T14:30:00-0700'), '1990-06-15T21:30:00.000Z');
});

test('an IANA zone is applied with its history', () => {
  assert.equal(iso('1990-06-15T14:30:00', 'Asia/Kolkata'), '1990-06-15T09:00:00.000Z');
  assert.equal(iso('2024-07-01T12:00:00', 'America/New_York'), '2024-07-01T16:00:00.000Z');
  assert.equal(iso('2024-01-01T12:00:00', 'America/New_York'), '2024-01-01T17:00:00.000Z');
});

test('a local time that clocks skipped or repeated is refused', () => {
  assert.throws(() => toInstant('2024-03-10T02:30:00', 'America/New_York'), /did not exist/);
  assert.throws(() => toInstant('2024-11-03T01:30:00', 'America/New_York'), /happened twice/);
});

test('bad input is refused with a sentence, not guessed', () => {
  for (const [datetime, zone] of [
    ['1990-06-15', 'Asia/Kolkata'],
    ['1990-02-30T10:00:00', 'Asia/Kolkata'],
    ['1990-06-15T25:00:00', 'Asia/Kolkata'],
    ['1990-06-15T14:30:00', undefined],
    ['1990-06-15T14:30:00', 'Mars/Olympus'],
    ['1990-06-15T14:30:00+99:00', undefined],
  ]) {
    assert.throws(() => toInstant(datetime, zone), InputError, `${datetime} ${zone}`);
  }
});
