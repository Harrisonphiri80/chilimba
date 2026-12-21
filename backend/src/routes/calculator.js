import { Router } from 'express';
import { HttpError } from '../middleware/error.js';
import { intField } from '../services/access.js';
import { buildSchedule, calcPot, calcFee, netPayout } from '../utils/money.js';

const router = Router();

// Public: chilimba calculator (no login needed).
router.get('/', (req, res) => {
  const q = req.query;
  const members = intField(q.members, { min: 2, max: 50, name: 'members' });
  const contributionKop = intField(q.contributionKop, { min: 100, max: 100000000, name: 'contributionKop' });
  const feeBp = intField(q.feeBp, { min: 0, max: 1000, def: 100, name: 'feeBp' });
  const frequency = q.frequency === 'monthly' ? 'monthly' : 'weekly';
  const startDate = String(q.startDate || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new HttpError(400, 'startDate must be YYYY-MM-DD');
  const potKop = calcPot(contributionKop, members);
  const schedule = buildSchedule(startDate, frequency, members);
  res.json({ potKop, feeKop: calcFee(potKop, feeBp), netPayoutKop: netPayout(potKop, feeBp), totalPerMemberKop: potKop, schedule, lastPayout: schedule[schedule.length - 1] });
});

export default router;
