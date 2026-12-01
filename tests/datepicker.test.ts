import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDate } from '../src/datepicker.ts';

test('Hiểu các kiểu gõ ngày', () => {
  const cases: [string, string | null][] = [
    ['1/12/2026', '2026-12-01'], ['01-12-26', '2026-12-01'], ['1.12', '2026-12-01'], ['01122026', '2026-12-01'],
    ['0112', '2026-12-01'], ['29/2/2028', '2028-02-29'], ['29/2/2027', null], ['32/1/2026', null], ['1/13/2026', null],
    ['abc', null], ['', null],
  ];
  for (const [inp, out] of cases) assert.equal(parseDate(inp, 2026), out, inp);
});
