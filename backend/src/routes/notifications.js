import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { today } from '../utils/dates.js';

const router = Router();
router.use(requireAuth);

// Header summary: balances of my groups and things that need my attention.
router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT g.id AS group_id, g.name, m.role,
            (SELECT COALESCE(SUM(CASE WHEN l.type = 'in' THEN l.amount_kop WHEN l.type IN ('payout','fee') THEN -l.amount_kop ELSE 0 END), 0)
               FROM ledger_entries l WHERE l.group_id = g.id) AS balance_kop,
            (SELECT COUNT(*) FROM members x WHERE x.group_id = g.id AND x.status = 'pending') AS requests,
            cy.id AS cycle_id, cy.due_date, (cy.recipient_id = m.id) AS my_turn,
            EXISTS (SELECT 1 FROM payments p WHERE p.cycle_id = cy.id AND p.member_id = m.id AND p.status = 'paid') AS paid
       FROM members m JOIN groups g ON g.id = m.group_id
       LEFT JOIN LATERAL (SELECT * FROM cycles c WHERE c.group_id = g.id AND c.payout_status = 'pending' ORDER BY c.number LIMIT 1) cy ON true
      WHERE m.user_id = $1 AND m.status = 'active'
      ORDER BY g.name, g.id`,
    [req.user.id],
  );
  const now = today();
  const balances = rows.map((r) => ({ groupId: r.group_id, name: r.name, balanceKop: Number(r.balance_kop) }));
  const items = [];
  for (const r of rows) {
    const base = { groupId: r.group_id, group: r.name };
    if (r.role === 'admin' && Number(r.requests) > 0) items.push({ ...base, type: 'requests', count: Number(r.requests) });
    if (r.cycle_id && !r.paid) {
      const dueDate = String(r.due_date).slice(0, 10);
      items.push({ ...base, type: dueDate < now ? 'overdue' : 'due', cycleId: r.cycle_id, dueDate });
    }
    if (r.cycle_id && r.my_turn) items.push({ ...base, type: 'myTurn' });
  }
  res.json({ balances, items });
}));

export default router;
