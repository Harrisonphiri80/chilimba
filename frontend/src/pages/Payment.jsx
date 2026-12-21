import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate, formatMoney } from '../utils/format.js';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const METHODS = ['sbp', 'card', 'mobile_money', 'cash'];

export default function Payment() {
  const { groupId, cycleId } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { data, loading, error, reload } = useFetch(() => api.get(`/groups/${groupId}/cycles/${cycleId}`), [groupId, cycleId]);
  const [method, setMethod] = useState('sbp');
  const [payment, setPayment] = useState(null);
  const [testMode, setTestMode] = useState(false);
  const [done, setDone] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const idemKey = useRef(crypto.randomUUID());

  if (loading) return <Loader />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  const { cycle, mine } = data;
  const back = `/groups/${groupId}`;

  async function pay() {
    setBusy(true);
    setActionError(null);
    try {
      const res = await api.post(`/groups/${groupId}/cycles/${cycleId}/payments`, { method }, { 'Idempotency-Key': idemKey.current });
      setPayment(res.payment);
      setTestMode(Boolean(res.testMode));
    } catch (err) { setActionError(err); } finally { setBusy(false); }
  }
  async function confirmTest() {
    setBusy(true);
    setActionError(null);
    try {
      await api.post(`/payments/${payment.id}/simulate`);
      setDone(true);
    } catch (err) { setActionError(err); } finally { setBusy(false); }
  }

  return (
    <>
      <p className="muted" style={{ margin: 0 }}><Link to={back}>←</Link></p>
      <h1>{t('payment.title')} {cycle.number}</h1>
      <p className="muted" style={{ marginTop: -12 }}>{formatDate(cycle.due_date, lang)} · {cycle.recipient_name}</p>
      {!mine || mine.status === 'paid' ? (
        <div className="ok-box">{t('payment.alreadyPaid')} <Link to={`${back}/account`}>{t('payment.toAccount')}</Link></div>
      ) : (
        <div className="card stack" style={{ maxWidth: 560 }}>
          {[['payment.contribution', mine.amountKop], ['payment.penalty', mine.penaltyKop]].map(([k, v]) => (
            <div className="row" key={k} style={{ justifyContent: 'space-between' }}><span>{t(k)}</span><span>{formatMoney(v, lang)}</span></div>
          ))}
          <div className="row" style={{ justifyContent: 'space-between', borderTop: '2px solid var(--text)', paddingTop: 12, fontSize: 20, fontWeight: 700 }}>
            <span>{t('payment.total')}</span><span>{formatMoney(mine.totalDueKop, lang)}</span>
          </div>

          {!payment && (
            <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
              <legend style={{ fontWeight: 600, marginBottom: 8 }}>{t('payment.method')}</legend>
              {METHODS.map((m) => (
                <label key={m} className={`method${method === m ? ' on' : ''}`}>
                  <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} style={{ minHeight: 'auto' }} />
                  {t(`method.${m}`)}
                </label>
              ))}
              {method === 'cash' && <span className="muted">{t('payment.cashNote')}</span>}
            </fieldset>
          )}

          {actionError && <ErrorMessage error={actionError} />}
          {!payment && <button className="btn btn-lg" disabled={busy} onClick={pay}>{t('payment.pay')} {formatMoney(mine.totalDueKop, lang)}</button>}
          {payment && !done && method === 'cash' && <div className="ok-box">{t('payment.cashSent')}</div>}
          {payment && !done && method !== 'cash' && testMode && (
            <button className="btn btn-lg" disabled={busy} onClick={confirmTest}>{t('payment.confirmTest')}</button>
          )}
          {done && <div className="ok-box">{t('payment.done')} <Link to={`${back}/account`}>{t('payment.toAccount')}</Link></div>}
        </div>
      )}
    </>
  );
}
