import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTime } from '../src/timepicker.ts';

test('Hiểu các kiểu gõ giờ', () => {
  const cases: [string, string | null][] = [
    ['8', '08:00'], ['08', '08:00'], ['830', '08:30'], ['0830', '08:30'], ['8:30', '08:30'],
    ['8h30', '08:30'], ['20h', '20:00'], ['20.15', '20:15'], [' 7 : 05 ', '07:05'], ['23:59', '23:59'],
    ['24:00', null], ['7:60', null], ['abc', null], ['', null],
  ];
  for (const [inp, out] of cases) assert.equal(parseTime(inp), out, inp);
});
