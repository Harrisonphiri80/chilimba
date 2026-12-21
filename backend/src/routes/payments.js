import { Router } from 'express';
import { query, withTx } from '../db.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { audit, getGroup, requireAdmin, requireMember, toInt } from '../services/access.js';
import { calcFee, calcPenalty, lateDays } from '../utils/money.js';
import { today } from '../utils/dates.js';
import { provider } from '../providers/index.js';

const router = Router();
const METHODS = ['sbp', 'card', 'mobile_money', 'cash'];

/** Marks a payment as paid and writes the ledger, the fund and the audit log in ONE transaction. */
export async function markPaid(paymentId, { confirmedBy = null } = {}) {
  return withTx(async (c) => {
    const { rows } = await c.query(
      `SELECT p.*, cy.group_id FROM payments p JOIN cycles cy ON cy.id = p.cycle_id WHERE p.id = $1 FOR UPDATE OF p`,
      [paymentId],
    );
    const p = rows[0];
    if (!p) throw new HttpError(404, 'Payment not found');
    if (p.status === 'paid') return p; // a repeated webhook changes nothing
    await c.query(`UPDATE payments SET status = 'paid', paid_at = now(), confirmed_by = $2 WHERE id = $1`, [paymentId, confirmedBy]);
    await c.query(
      `INSERT INTO ledger_entries (group_id, member_id, payment_id, cycle_id, type, amount_kop) VALUES ($1, $2, $3, $4, 'in', $5)`,
      [p.group_id, p.member_id, p.id, p.cycle_id, p.amount_kop],
    );
    if (p.penalty_kop > 0) {
      await c.query(
        `INSERT INTO ledger_entries (group_id, member_id, payment_id, cycle_id, type, amount_kop) VALUES ($1, $2, $3, $4, 'penalty', $5)`,
        [p.group_id, p.member_id, p.id, p.cycle_id, p.penalty_kop],
      );
      await c.query('UPDATE group_fund SET balance_kop = balance_kop + $2, updated_at = now() WHERE group_id = $1', [p.group_id, p.penalty_kop]);
    }
    await audit(c, confirmedBy, 'payment.paid', 'payment', p.id);
    return { ...p, status: 'paid' };
  });
}

// ---- Member pays a contribution (amount and penalty are calculated by the SERVER) --------------------------------
router.post('/groups/:groupId/cycles/:cycleId/payments', requireAuth, asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.groupId);
  const cycleId = toInt(req.params.cycleId, 'cycleId');
  const member = await requireMember(groupId, req.user.id);
  const group = await getGroup(groupId);
  const { rows: cy } = await query('SELECT * FROM cycles WHERE id = $1 AND group_id = $2', [cycleId, groupId]);
  const cycle = cy[0];
  if (!cycle) throw new HttpError(404, 'Cycle not found');

  const key = req.get('Idempotency-Key') || null;
  if (key) {
    const { rows } = await query('SELECT * FROM payments WHERE idempotency_key = $1 AND member_id = $2', [key, member.id]);
    if (rows[0]) return res.json({ payment: rows[0], repeated: true });
  }
  const { rows: ex } = await query('SELECT * FROM payments WHERE cycle_id = $1 AND member_id = $2', [cycleId, member.id]);
  if (ex[0]) {
    if (ex[0].status === 'paid') throw new HttpError(409, 'You have already paid for this cycle');
    return res.json({ payment: ex[0], repeated: true });
  }

  const method = METHODS.includes(req.body?.method) ? req.body.method : 'sbp';
  const days = lateDays(cycle.due_date, today(), group.grace_days);
  const penaltyKop = calcPenalty(group.contribution_kop, group.penalty_rate_bp, days, group.penalty_cap_bp);
  const { rows } = await query(
    `INSERT INTO payments (cycle_id, member_id, amount_kop, penalty_kop, method, idempotency_key) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [cycleId, member.id, group.contribution_kop, penaltyKop, method, key],
  );
  let payment = rows[0];
  let checkoutUrl = null;
  if (method !== 'cash') {
    const created = await provider.createPayment({ paymentId: payment.id, amountKop: payment.amount_kop + payment.penalty_kop });
    checkoutUrl = created.checkoutUrl;
    const upd = await query('UPDATE payments SET provider_ref = $2 WHERE id = $1 RETURNING *', [payment.id, created.providerRef]);
    payment = upd.rows[0];
  }
  res.status(201).json({ payment, checkoutUrl, testMode: config.paymentProvider === 'mock' });
}));

// ---- Gateway notification (webhook): the provider tells us that the payment is paid --------------------------------
router.post('/payments/webhook', asyncHandler(async (req, res) => {
  const { paymentId } = provider.parseWebhook(req);
  await markPaid(paymentId);
  res.json({ ok: true });
}));

// ---- Test mode only: pretend the provider confirmed my payment --------------------------------------------------------
router.post('/payments/:id/simulate', requireAuth, asyncHandler(async (req, res) => {
  if (config.paymentProvider !== 'mock') throw new HttpError(404, 'Not found');
  const id = toInt(req.params.id);
  const { rows } = await query('SELECT p.id FROM payments p JOIN members m ON m.id = p.member_id WHERE p.id = $1 AND m.user_id = $2', [id, req.user.id]);
  if (!rows[0]) throw new HttpError(404, 'Payment not found');
  const payment = await markPaid(id, { confirmedBy: null });
  res.json({ payment });
}));

// ---- Admin confirms a cash payment -----------------------------------------------------------------------------------------
router.post('/groups/:groupId/payments/:paymentId/confirm', requireAuth, asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.groupId);
  const paymentId = toInt(req.params.paymentId, 'paymentId');
  await requireAdmin(groupId, req.user.id);
  const { rows } = await query('SELECT p.id FROM payments p JOIN cycles cy ON cy.id = p.cycle_id WHERE p.id = $1 AND cy.group_id = $2', [paymentId, groupId]);
  if (!rows[0]) throw new HttpError(404, 'Payment not found');
  res.json({ payment: await markPaid(paymentId, { confirmedBy: req.user.id }) });
}));

// ---- Admin confirms the payout of a cycle (all members must have paid) --------------------------------------------------------
router.post('/groups/:groupId/cycles/:cycleId/payout', requireAuth, asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.groupId);
  const cycleId = toInt(req.params.cycleId, 'cycleId');
  await requireAdmin(groupId, req.user.id);
  const group = await getGroup(groupId);
  const result = await withTx(async (c) => {
    const { rows: cy } = await c.query('SELECT * FROM cycles WHERE id = $1 AND group_id = $2 FOR UPDATE', [cycleId, groupId]);
    const cycle = cy[0];
    if (!cycle) throw new HttpError(404, 'Cycle not found');
    if (cycle.payout_status === 'paid') throw new HttpError(409, 'This cycle has already been paid out');
    const { rows: act } = await c.query(`SELECT COUNT(*)::int AS n FROM members WHERE group_id = $1 AND status = 'active'`, [groupId]);
    const { rows: paid } = await c.query(`SELECT COUNT(*)::int AS n, COALESCE(SUM(amount_kop), 0) AS pot FROM payments WHERE cycle_id = $1 AND status = 'paid'`, [cycleId]);
    if (paid[0].n < act[0].n) throw new HttpError(409, 'Not all members have paid yet');
    const pot = paid[0].pot;
    const fee = calcFee(pot, group.fee_rate_bp);
    const net = pot - fee;
    await c.query(`UPDATE cycles SET payout_status = 'paid', approved_by = $2 WHERE id = $1`, [cycleId, req.user.id]);
    await c.query(`INSERT INTO ledger_entries (group_id, member_id, cycle_id, type, amount_kop) VALUES ($1, $2, $3, 'payout', $4)`, [groupId, cycle.recipient_id, cycleId, net]);
    if (fee > 0) await c.query(`INSERT INTO ledger_entries (group_id, cycle_id, type, amount_kop) VALUES ($1, $2, 'fee', $3)`, [groupId, cycleId, fee]);
    const { rows: left } = await c.query(`SELECT COUNT(*)::int AS n FROM cycles WHERE group_id = $1 AND payout_status = 'pending'`, [groupId]);
    if (left[0].n === 0) await c.query(`UPDATE groups SET status = 'finished' WHERE id = $1`, [groupId]);
    await audit(c, req.user.id, 'payout.confirm', 'cycle', cycleId);
    return { potKop: pot, feeKop: fee, netKop: net };
  });
  res.json(result);
}));

export default router;
