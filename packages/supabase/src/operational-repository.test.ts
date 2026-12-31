import assert from 'node:assert/strict';
import test from 'node:test';

import { escapeCsvCell, toCsv } from './operational-repository.ts';

test('CSV cells quote commas and neutralize spreadsheet formulas', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+123'), "'+123");
  assert.equal(escapeCsvCell('A, B'), '"A, B"');
  assert.equal(escapeCsvCell('He said "hi"'), '"He said ""hi"""');
});

test('CSV output includes headers and escaped rows', () => {
  const csv = toCsv(['Name', 'Value'], [
    ['Alice', '=1+1'],
  ]);
  assert.match(csv, /^Name,Value\r\nAlice,'=1\+1$/u);
});
