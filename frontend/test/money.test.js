import test from 'node:test';
import assert from 'node:assert/strict';
import { calcPot, calcPenalty, calcFee, netPayout, buildSchedule } from '../src/utils/money.js';
import { formatMoney, rubToKop, percentToBp } from '../src/utils/format.js';

test('client calculator matches the server rules', () => {
  assert.equal(calcPot(100000, 5), 500000);
  assert.equal(calcPenalty(100000, 500, 2, 2000), 10000);
  assert.equal(calcFee(500000, 100), 5000);
  assert.equal(netPayout(500000, 100), 495000);
  assert.equal(buildSchedule('2026-11-13', 'weekly', 3).length, 3);
});

test('rubles and percents are converted without floating point drift', () => {
  assert.equal(rubToKop('1000'), 100000);
  assert.equal(rubToKop('10.10'), 1010);
  assert.equal(percentToBp('5'), 500);
  assert.equal(percentToBp('0.5'), 50);
});

test('formatMoney shows rubles', () => {
  assert.match(formatMoney(100000, 'en'), /1,000/);
  assert.match(formatMoney(100000, 'ru'), /₽/);
});
