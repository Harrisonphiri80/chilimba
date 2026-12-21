import { Router } from 'express';
import crypto from 'node:crypto';
import { query, withTx } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { audit, getGroup, intField, requireAdmin, requireMember, toInt } from '../services/access.js';
import { buildSchedule, calcFee, calcPenalty, calcPot, lateDays, netPayout, paymentStatus, trustScore } from '../utils/money.js';
import { today } from '../utils/dates.js';

const router = Router();
router.use(requireAuth);

const newCode = () => crypto.randomBytes(4).toString('hex').toUpperCase();

// ---- My groups -------------------------------------------------------------
router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT g.id, g.name, g.contribution_kop, g.frequency, g.status, g.max_members, m.role, m.status AS member_status,
            (SELECT COUNT(*) FROM members x WHERE x.group_id = g.id AND x.status = 'active')::int AS members_count
       FROM groups g JOIN members m ON m.group_id = g.id
      WHERE m.user_id = $1 AND m.status IN ('active', 'pending')
      ORDER BY g.created_at DESC`,
    [req.user.id],
  );
  res.json({ groups: rows });
}));

// ---- Create a group ----------------------------------------------------------
router.post('/', asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (name.length < 2 || name.length > 80) throw new HttpError(400, 'Group name must have 2 to 80 characters');
  if (!['weekly', 'monthly'].includes(b.frequency)) throw new HttpError(400, 'frequency must be weekly or monthly');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.startDate || ''))) throw new HttpError(400, 'startDate must be YYYY-MM-DD');
  const g = {
    contributionKop: intField(b.contributionKop, { min: 100, max: 100000000, name: 'contributionKop' }),
    maxMembers: intField(b.maxMembers, { min: 2, max: 50, def: 10, name: 'maxMembers' }),
    graceDays: intField(b.graceDays, { min: 0, max: 30, def: 2, name: 'graceDays' }),
    penaltyRateBp: intField(b.penaltyRateBp, { min: 0, max: 10000, def: 500, name: 'penaltyRateBp' }),
    penaltyCapBp: intField(b.penaltyCapBp, { min: 0, max: 10000, def: 2000, name: 'penaltyCapBp' }),
    feeRateBp: intField(b.feeRateBp, { min: 0, max: 1000, def: 100, name: 'feeRateBp' }),
  };
  const result = await withTx(async (c) => {
    const { rows } = await c.query(
      `INSERT INTO groups (name, admin_id, contribution_kop, frequency, start_date, max_members, grace_days, penalty_rate_bp, penalty_cap_bp, fee_rate_bp)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [name, req.user.id, g.contributionKop, b.frequency, b.startDate, g.maxMembers, g.graceDays, g.penaltyRateBp, g.penaltyCapBp, g.feeRateBp],
    );
    const group = rows[0];
    await c.query(`INSERT INTO members (group_id, user_id, role, status) VALUES ($1, $2, 'admin', 'active')`, [group.id, req.user.id]);
    await c.query('INSERT INTO group_fund (group_id) VALUES ($1)', [group.id]);
    const code = newCode();
    await c.query('INSERT INTO invitations (group_id, code) VALUES ($1, $2)', [group.id, code]);
    await audit(c, req.user.id, 'group.create', 'group', group.id);
    return { group, inviteCode: code };
  });
  res.status(201).json(result);
}));

// ---- Join with a code ----------------------------------------------------------
router.post('/join', asyncHandler(async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const { rows } = await query(`SELECT * FROM invitations WHERE code = $1 AND status <> 'expired'`, [code]);
  const invitation = rows[0];
  if (!invitation) throw new HttpError(404, 'Invitation code not found');
  const group = await getGroup(invitation.group_id);
  if (group.status !== 'forming') throw new HttpError(409, 'This group has already started');
  const { rows: cnt } = await query(`SELECT COUNT(*)::int AS n FROM members WHERE group_id = $1 AND status IN ('active','pending')`, [group.id]);
  if (cnt[0].n >= group.max_members) throw new HttpError(409, 'The group is full');
  await query(`INSERT INTO members (group_id, user_id, role, status) VALUES ($1, $2, 'member', 'pending')`, [group.id, req.user.id]);
  res.status(201).json({ groupId: group.id, status: 'pending' });
}));

// ---- Group details -----------------------------------------------------------------
router.get('/:id', asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.id);
  const group = await getGroup(groupId);
  const me = await requireMember(groupId, req.user.id, { allowPending: true });
  if (me.status === 'pending') return res.json({ group: { id: group.id, name: group.name }, me });
  const { rows: invite } = await query(`SELECT code FROM invitations WHERE group_id = $1 AND contact IS NULL AND status = 'active' LIMIT 1`, [groupId]);
  const { rows: counts } = await query(
    `SELECT COUNT(*) FILTER (WHERE status = 'active')::int AS active, COUNT(*) FILTER (WHERE status = 'pending')::int AS pending FROM members WHERE group_id = $1`,
    [groupId],
  );
  const { rows: cur } = await query(
    `SELECT cy.*, u.name AS recipient_name FROM cycles cy JOIN members m ON m.id = cy.recipient_id JOIN users u ON u.id = m.user_id
      WHERE cy.group_id = $1 AND cy.payout_status = 'pending' ORDER BY cy.number LIMIT 1`,
    [groupId],
  );
  res.json({ group, me, inviteCode: me.role === 'admin' ? invite[0]?.code || null : null, counts: counts[0], currentCycle: cur[0] || null });
}));

// ---- Members ------------------------------------------------------------------------
router.get('/:id/members', asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.id);
  const me = await requireMember(groupId, req.user.id);
  const { rows } = await query(
    `SELECT m.id, m.role, m.status, m.payout_position, u.name, u.email, u.verification,
            (SELECT COUNT(*) FROM payments p WHERE p.member_id = m.id AND p.status = 'paid' AND p.penalty_kop = 0)::int AS on_time,
            (SELECT COUNT(*) FROM payments p WHERE p.member_id = m.id AND p.status = 'paid')::int AS paid_total
       FROM members m JOIN users u ON u.id = m.user_id
      WHERE m.group_id = $1 AND m.status IN ('active', 'pending')
      ORDER BY m.payout_position NULLS LAST, m.id`,
    [groupId],
  );
  const members = rows
    .filter((m) => m.status === 'active' || me.role === 'admin')
    .map(({ on_time, paid_total, email, ...m }) => ({ ...m, email: me.role === 'admin' ? email : undefined, trustScore: trustScore(on_time, paid_total) }));
  res.json({ members });
}));

router.post('/:id/invitations', asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.id);
  await requireAdmin(groupId, req.user.id);
  const contact = String(req.body?.contact || '').trim().slice(0, 120);
  if (!contact) throw new HttpError(400, 'contact is required');
  const code = newCode();
  await query('INSERT INTO invitations (group_id, code, contact) VALUES ($1, $2, $3)', [groupId, code, contact]);
  res.status(201).json({ code, contact });
}));

async function decide(req, res, status) {
  const groupId = toInt(req.params.id);
  const memberId = toInt(req.params.memberId, 'memberId');
  await requireAdmin(groupId, req.user.id);
  const group = await getGroup(groupId);
  if (status === 'active') {
    const { rows } = await query(`SELECT COUNT(*)::int AS n FROM members WHERE group_id = $1 AND status = 'active'`, [groupId]);
    if (rows[0].n >= group.max_members) throw new HttpError(409, 'The group is full');
  }
  const { rows } = await query(
    `UPDATE members SET status = $1 WHERE id = $2 AND group_id = $3 AND status = 'pending' RETURNING id, status`,
    [status, memberId, groupId],
  );
  if (!rows[0]) throw new HttpError(404, 'Pending member not found');
  res.json({ member: rows[0] });
}
router.post('/:id/members/:memberId/approve', asyncHandler((req, res) => decide(req, res, 'active')));
router.post('/:id/members/:memberId/reject', asyncHandler((req, res) => decide(req, res, 'rejected')));

// ---- Start the group: build the payout order and cycle schedule ----------------------------
router.post('/:id/start', asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.id);
  await requireAdmin(groupId, req.user.id);
  const draw = req.body?.draw === true;
  const result = await withTx(async (c) => {
    const { rows: g } = await c.query('SELECT * FROM groups WHERE id = $1 FOR UPDATE', [groupId]);
    const group = g[0];
    if (group.status !== 'forming') throw new HttpError(409, 'The group has already started');
    const { rows: members } = await c.query(`SELECT id FROM members WHERE group_id = $1 AND status = 'active' ORDER BY id`, [groupId]);
    if (members.length < 2) throw new HttpError(409, 'At least 2 active members are needed');
    const order = members.map((m) => m.id);
    if (draw) for (let i = order.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const dates = buildSchedule(group.start_date, group.frequency, order.length);
    for (let i = 0; i < order.length; i++) {
      await c.query('UPDATE members SET payout_position = $1 WHERE id = $2', [i + 1, order[i]]);
      await c.query('INSERT INTO cycles (group_id, number, due_date, recipient_id) VALUES ($1, $2, $3, $4)', [groupId, i + 1, dates[i], order[i]]);
    }
    await c.query(`UPDATE groups SET status = 'active' WHERE id = $1`, [groupId]);
    await audit(c, req.user.id, draw ? 'group.start.draw' : 'group.start', 'group', groupId);
    return { cycles: order.length };
  });
  res.json(result);
}));

// ---- Cycles ----------------------------------------------------------------------------------------
router.get('/:id/cycles', asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.id);
  await requireMember(groupId, req.user.id);
  const { rows } = await query(
    `SELECT cy.id, cy.number, cy.due_date, cy.payout_status, cy.recipient_id, u.name AS recipient_name,
            (SELECT COUNT(*) FROM payments p WHERE p.cycle_id = cy.id AND p.status = 'paid')::int AS paid_count
       FROM cycles cy JOIN members m ON m.id = cy.recipient_id JOIN users u ON u.id = m.user_id
      WHERE cy.group_id = $1 ORDER BY cy.number`,
    [groupId],
  );
  res.json({ cycles: rows });
}));

router.get('/:id/cycles/:cycleId', asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.id);
  const cycleId = toInt(req.params.cycleId, 'cycleId');
  const me = await requireMember(groupId, req.user.id);
  const group = await getGroup(groupId);
  const { rows: cy } = await query(
    `SELECT cy.*, u.name AS recipient_name FROM cycles cy JOIN members m ON m.id = cy.recipient_id JOIN users u ON u.id = m.user_id WHERE cy.id = $1 AND cy.group_id = $2`,
    [cycleId, groupId],
  );
  const cycle = cy[0];
  if (!cycle) throw new HttpError(404, 'Cycle not found');
  const { rows } = await query(
    `SELECT m.id AS member_id, u.name, p.id AS payment_id, p.status AS pay_status, p.amount_kop, p.penalty_kop, p.paid_at
       FROM members m JOIN users u ON u.id = m.user_id LEFT JOIN payments p ON p.member_id = m.id AND p.cycle_id = $2
      WHERE m.group_id = $1 AND m.status = 'active' ORDER BY m.payout_position NULLS LAST, m.id`,
    [groupId, cycleId],
  );
  const now = today();
  const days = lateDays(cycle.due_date, now, group.grace_days);
  const penaltyNow = calcPenalty(group.contribution_kop, group.penalty_rate_bp, days, group.penalty_cap_bp);
  const members = rows.map((r) => {
    const paid = r.pay_status === 'paid';
    const status = paymentStatus({ paid, dueDate: cycle.due_date, today: now, graceDays: group.grace_days });
    return {
      memberId: r.member_id, name: r.name, status, paymentId: r.payment_id, paidAt: r.paid_at,
      amountKop: paid ? r.amount_kop : group.contribution_kop, penaltyKop: paid ? r.penalty_kop : penaltyNow,
    };
  });
  const mine = members.find((m) => m.memberId === me.id) || null;
  const pot = calcPot(group.contribution_kop, members.length);
  res.json({
    cycle, members, mine: mine && { ...mine, totalDueKop: mine.amountKop + mine.penaltyKop },
    summary: { potKop: pot, feeKop: calcFee(pot, group.fee_rate_bp), netPayoutKop: netPayout(pot, group.fee_rate_bp), paidCount: members.filter((m) => m.status === 'paid').length, memberCount: members.length },
  });
}));

// ---- Open ledger -------------------------------------------------------------------------------------------
router.get('/:id/ledger', asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.id);
  await requireMember(groupId, req.user.id);
  const params = [groupId];
  let filter = '';
  if (req.query.cycleId) { params.push(toInt(req.query.cycleId, 'cycleId')); filter = ' AND l.cycle_id = $2'; }
  const { rows } = await query(
    `SELECT l.id, l.type, l.amount_kop, l.created_at, cy.number AS cycle_number, u.name AS member_name, c2.name AS confirmed_by
       FROM ledger_entries l
       LEFT JOIN cycles cy ON cy.id = l.cycle_id
       LEFT JOIN members m ON m.id = l.member_id LEFT JOIN users u ON u.id = m.user_id
       LEFT JOIN payments p ON p.id = l.payment_id LEFT JOIN users c2 ON c2.id = p.confirmed_by
      WHERE l.group_id = $1${filter} ORDER BY l.id DESC LIMIT 200`,
    params,
  );
  res.json({ entries: rows });
}));

// ---- Group account: wallet, fund, next payout, my payout -------------------------------------------------------------
router.get('/:id/account', asyncHandler(async (req, res) => {
  const groupId = toInt(req.params.id);
  const me = await requireMember(groupId, req.user.id);
  const group = await getGroup(groupId);
  const { rows: sums } = await query(
    `SELECT COALESCE(SUM(amount_kop) FILTER (WHERE type = 'in'), 0) AS total_in,
            COALESCE(SUM(amount_kop) FILTER (WHERE type = 'payout'), 0) AS total_out,
            COALESCE(SUM(amount_kop) FILTER (WHERE type = 'fee'), 0) AS total_fee
       FROM ledger_entries WHERE group_id = $1`,
    [groupId],
  );
  const { rows: fund } = await query('SELECT balance_kop FROM group_fund WHERE group_id = $1', [groupId]);
  const { rows: act } = await query(`SELECT COUNT(*)::int AS n FROM members WHERE group_id = $1 AND status = 'active'`, [groupId]);
  const pot = calcPot(group.contribution_kop, act[0].n);
  const { rows: cur } = await query(
    `SELECT cy.id, cy.number, cy.due_date, u.name AS recipient_name,
            (SELECT COALESCE(SUM(p.amount_kop), 0) FROM payments p WHERE p.cycle_id = cy.id AND p.status = 'paid') AS collected_kop
       FROM cycles cy JOIN members m ON m.id = cy.recipient_id JOIN users u ON u.id = m.user_id
      WHERE cy.group_id = $1 AND cy.payout_status = 'pending' ORDER BY cy.number LIMIT 1`,
    [groupId],
  );
  const { rows: mine } = await query(`SELECT number, due_date FROM cycles WHERE group_id = $1 AND recipient_id = $2`, [groupId, me.id]);
  const walletKop = sums[0].total_in - sums[0].total_out - sums[0].total_fee;
  res.json({
    walletKop, fundKop: fund[0]?.balance_kop || 0, potKop: pot,
    currentCycle: cur[0] ? { ...cur[0], expectedKop: pot, missingKop: Math.max(0, pot - cur[0].collected_kop), netPayoutKop: netPayout(pot, group.fee_rate_bp) } : null,
    myPayout: mine[0] ? { cycleNumber: mine[0].number, dueDate: mine[0].due_date, potKop: pot, feeKop: calcFee(pot, group.fee_rate_bp), netKop: netPayout(pot, group.fee_rate_bp) } : null,
  });
}));

export default router;
