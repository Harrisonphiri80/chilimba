import test from 'node:test';
import assert from 'node:assert/strict';
import { calcPot, calcPenalty, calcFee, netPayout, calcBalance, lateDays, paymentStatus, buildSchedule, trustScore } from '../src/utils/money.js';

test('calcPot: 5 members x 1000 RUB = 5000 RUB', () => {
  assert.equal(calcPot(100000, 5), 500000);
});

test('calcPenalty: 5% per day, 2 days on 1000 RUB = 100 RUB', () => {
  assert.equal(calcPenalty(100000, 500, 2, 2000), 10000);
});

test('calcPenalty: capped at 20% of the contribution', () => {
  assert.equal(calcPenalty(100000, 500, 10, 2000), 20000);
});

test('calcPenalty: no delay means no penalty', () => {
  assert.equal(calcPenalty(100000, 500, 0, 2000), 0);
});

test('calcPenalty: rounds down to whole kopecks', () => {
  assert.equal(calcPenalty(999, 100, 1, 2000), 9);
});

test('calcFee and netPayout: 1% of 5000 RUB = 50 RUB, net 4950 RUB', () => {
  assert.equal(calcFee(500000, 100), 5000);
  assert.equal(netPayout(500000, 100), 495000);
});

test('calcBalance', () => {
  assert.equal(calcBalance({ receivedKop: 495000, paidInKop: 300000, penaltiesKop: 0 }), 195000);
  assert.equal(calcBalance({ receivedKop: 0, paidInKop: 200000, penaltiesKop: 10000 }), -210000);
});

test('lateDays: grace days are not charged', () => {
  assert.equal(lateDays('2026-11-27', '2026-11-27', 2), 0);
  assert.equal(lateDays('2026-11-27', '2026-11-29', 2), 0);
  assert.equal(lateDays('2026-11-27', '2026-12-01', 2), 2);
  assert.equal(lateDays('2026-11-27', '2026-11-20', 2), 0);
});

test('paymentStatus: paid / pending / grace / late', () => {
  const base = { dueDate: '2026-11-27', graceDays: 2 };
  assert.equal(paymentStatus({ ...base, paid: true, today: '2026-12-10' }), 'paid');
  assert.equal(paymentStatus({ ...base, paid: false, today: '2026-11-27' }), 'pending');
  assert.equal(paymentStatus({ ...base, paid: false, today: '2026-11-29' }), 'grace');
  assert.equal(paymentStatus({ ...base, paid: false, today: '2026-11-30' }), 'late');
});

test('buildSchedule: weekly', () => {
  assert.deepEqual(buildSchedule('2026-11-13', 'weekly', 5), ['2026-11-13', '2026-11-20', '2026-11-27', '2026-12-04', '2026-12-11']);
});

test('buildSchedule: monthly keeps the day and clamps short months', () => {
  assert.deepEqual(buildSchedule('2026-01-31', 'monthly', 3), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.deepEqual(buildSchedule('2026-11-15', 'monthly', 3), ['2026-11-15', '2026-12-15', '2027-01-15']);
});

test('trustScore', () => {
  assert.equal(trustScore(0, 0), null);
  assert.equal(trustScore(2, 3), 67);
});
