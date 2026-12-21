import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate, formatMoney, percentToBp, rubToKop } from '../utils/format.js';
import { buildSchedule, calcFee, calcPot, netPayout } from '../utils/money.js';
import StatCard from '../components/StatCard.jsx';

export default function Calculator() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [f, setF] = useState({ members: '5', contribution: '1000', frequency: 'weekly', startDate: new Date().toISOString().slice(0, 10), fee: '1' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const result = useMemo(() => {
    const members = Number(f.members);
    const kop = rubToKop(f.contribution);
    if (!Number.isInteger(members) || members < 2 || members > 50 || !(kop > 0) || !f.startDate) return null;
    const pot = calcPot(kop, members);
    const feeBp = percentToBp(f.fee || 0);
    return { pot, fee: calcFee(pot, feeBp), net: netPayout(pot, feeBp), schedule: buildSchedule(f.startDate, f.frequency, members) };
  }, [f]);

  return (
    <>
      <h1>{t('calc.title')}</h1>
      <p className="muted" style={{ marginTop: -12 }}>{t('calc.lead')}</p>
      <div className="card form-grid" style={{ marginBottom: 24 }}>
        <label className="field">{t('calc.members')}<input type="number" min="2" max="50" value={f.members} onChange={set('members')} /></label>
        <label className="field">{t('calc.contribution')}<input type="number" min="1" step="0.01" value={f.contribution} onChange={set('contribution')} /></label>
        <label className="field">{t('calc.frequency')}
          <select value={f.frequency} onChange={set('frequency')}>
            <option value="weekly">{t('freq.weekly')}</option>
            <option value="monthly">{t('freq.monthly')}</option>
          </select>
        </label>
        <label className="field">{t('calc.startDate')}<input type="date" value={f.startDate} onChange={set('startDate')} /></label>
        <label className="field">{t('calc.feePercent')}<input type="number" min="0" max="10" step="0.01" value={f.fee} onChange={set('fee')} /></label>
      </div>
      {result && (
        <>
          <div className="grid" style={{ marginBottom: 24 }}>
            <StatCard label={t('calc.pot')} value={formatMoney(result.pot, lang)} />
            <StatCard label={t('calc.totalPerMember')} value={formatMoney(result.pot, lang)} />
            <StatCard label={t('calc.fee')} value={formatMoney(result.fee, lang)} />
            <StatCard label={t('calc.net')} value={formatMoney(result.net, lang)} sub={`${t('calc.last')}: ${formatDate(result.schedule[result.schedule.length - 1], lang)}`} />
          </div>
          <h2>{t('calc.schedule')}</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>{t('calc.number')}</th><th>{t('calc.date')}</th><th className="right">{t('calc.net')}</th></tr></thead>
              <tbody>
                {result.schedule.map((d, i) => (
                  <tr key={d}><td>{i + 1}</td><td>{formatDate(d, lang)}</td><td className="right">{formatMoney(result.net, lang)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
