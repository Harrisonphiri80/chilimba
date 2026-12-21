import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client.js';
import { percentToBp, rubToKop } from '../utils/format.js';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function CreateGroup() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [f, setF] = useState({
    name: '', contribution: '1000', frequency: 'weekly', startDate: new Date().toISOString().slice(0, 10),
    maxMembers: '8', graceDays: '2', penaltyRate: '5', penaltyCap: '20', feeRate: '1',
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post('/groups', {
        name: f.name, frequency: f.frequency, startDate: f.startDate,
        contributionKop: rubToKop(f.contribution), maxMembers: Number(f.maxMembers), graceDays: Number(f.graceDays),
        penaltyRateBp: percentToBp(f.penaltyRate), penaltyCapBp: percentToBp(f.penaltyCap), feeRateBp: percentToBp(f.feeRate),
      });
      navigate(`/groups/${res.group.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  const num = (k, label, extra = {}) => (
    <label className="field">{label}<input type="number" value={f[k]} onChange={set(k)} required {...extra} /></label>
  );

  return (
    <>
      <h1>{t('create.title')}</h1>
      <form className="card stack" onSubmit={submit} style={{ maxWidth: 760 }}>
        <label className="field">{t('create.name')}<input value={f.name} onChange={set('name')} required minLength={2} maxLength={80} /></label>
        <div className="form-grid">
          {num('contribution', t('create.contribution'), { min: 1, step: '0.01' })}
          <label className="field">{t('create.frequency')}
            <select value={f.frequency} onChange={set('frequency')}>
              <option value="weekly">{t('freq.weekly')}</option>
              <option value="monthly">{t('freq.monthly')}</option>
            </select>
          </label>
          <label className="field">{t('create.startDate')}<input type="date" value={f.startDate} onChange={set('startDate')} required /></label>
          {num('maxMembers', t('create.maxMembers'), { min: 2, max: 50 })}
          {num('graceDays', t('create.graceDays'), { min: 0, max: 30 })}
          {num('penaltyRate', t('create.penaltyRate'), { min: 0, max: 100, step: '0.01' })}
          {num('penaltyCap', t('create.penaltyCap'), { min: 0, max: 100, step: '0.01' })}
          {num('feeRate', t('create.feeRate'), { min: 0, max: 10, step: '0.01' })}
        </div>
        {error && <ErrorMessage error={error} />}
        <div><button className="btn btn-lg" disabled={busy} type="submit">{t('create.submit')}</button></div>
      </form>
    </>
  );
}
