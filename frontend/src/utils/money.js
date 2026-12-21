// Pure calculation functions. All money values are integers in kopecks.
// Rates are in basis points (bp): 100 bp = 1 %.

const DAY_MS = 86400000;
const toUtc = (iso) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const toIso = (ms) => new Date(ms).toISOString().slice(0, 10);

export const daysBetween = (fromIso, toIsoDate) => Math.round((toUtc(toIsoDate) - toUtc(fromIso)) / DAY_MS);

/** Bank of one cycle: contribution x number of members. */
export const calcPot = (contributionKop, members) => contributionKop * members;

/** Days of delay that are charged: days after the due date minus the grace period. */
export const lateDays = (dueDate, today, graceDays) => Math.max(0, daysBetween(dueDate, today) - graceDays);

/** Penalty = min(amount x rate x days, amount x cap). Rounded down to whole kopecks. */
export function calcPenalty(amountKop, rateBp, days, capBp) {
  if (days <= 0) return 0;
  const raw = Math.floor((amountKop * rateBp * days) / 10000);
  const cap = Math.floor((amountKop * capBp) / 10000);
  return Math.min(raw, cap);
}

/** Service fee on a payout. */
export const calcFee = (potKop, feeBp) => Math.floor((potKop * feeBp) / 10000);

/** Net amount the recipient gets: pot minus service fee. */
export const netPayout = (potKop, feeBp) => potKop - calcFee(potKop, feeBp);

/** Member balance: received - paid in - penalties. */
export const calcBalance = ({ receivedKop, paidInKop, penaltiesKop }) => receivedKop - paidInKop - penaltiesKop;

/** Status of a contribution: paid | pending | grace | late. */
export function paymentStatus({ paid, dueDate, today, graceDays }) {
  if (paid) return 'paid';
  const d = daysBetween(dueDate, today);
  if (d <= 0) return 'pending';
  if (d <= graceDays) return 'grace';
  return 'late';
}

/** Due dates for `count` cycles. Weekly = every 7 days, monthly = same day each month (clamped). */
export function buildSchedule(startDate, frequency, count) {
  const start = toUtc(startDate);
  const out = [];
  for (let i = 0; i < count; i++) {
    if (frequency === 'weekly') {
      out.push(toIso(start + i * 7 * DAY_MS));
    } else if (frequency === 'monthly') {
      const s = new Date(start);
      const y = s.getUTCFullYear();
      const m = s.getUTCMonth() + i;
      const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      out.push(toIso(Date.UTC(y, m, Math.min(s.getUTCDate(), lastDay))));
    } else {
      throw new Error('Unknown frequency: ' + frequency);
    }
  }
  return out;
}

/** Trust score in percent: on-time payments / all payments. Null when there are no payments. */
export const trustScore = (onTime, total) => (total === 0 ? null : Math.round((onTime * 100) / total));
