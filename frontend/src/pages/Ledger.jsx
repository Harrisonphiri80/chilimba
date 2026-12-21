import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate, formatMoney } from '../utils/format.js';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';
import TypeBadge from '../components/TypeBadge.jsx';

export default function Ledger() {
  const { groupId } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { data, loading, error, reload } = useFetch(() => api.get(`/groups/${groupId}/ledger`), [groupId]);
  const [type, setType] = useState('all');

  const entries = data ? data.entries.filter((e) => type === 'all' || e.type === type) : [];
  return (
    <>
      <p className="muted" style={{ margin: 0 }}><Link to={`/groups/${groupId}`}>←</Link></p>
      <h1>{t('ledger.title')}</h1>
      <p className="muted" style={{ marginTop: -12 }}>{t('ledger.lead')}</p>
      <label className="field" style={{ maxWidth: 240, marginBottom: 24 }}>{t('ledger.filter')}
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">{t('ledger.all')}</option>
          {['in', 'penalty', 'payout', 'fee'].map((k) => <option key={k} value={k}>{t(`type.${k}`)}</option>)}
        </select>
      </label>
      {loading && <Loader />}
      {error && <ErrorMessage error={error} onRetry={reload} />}
      {data && entries.length === 0 && <EmptyState title={t('ledger.emptyTitle')} text={t('ledger.emptyText')} />}
      {data && entries.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>{t('ledger.date')}</th><th>{t('ledger.member')}</th><th>{t('ledger.type')}</th><th className="right">{t('ledger.amount')}</th><th>{t('ledger.cycle')}</th><th>{t('ledger.confirmedBy')}</th></tr></thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td>{formatDate(e.created_at, lang)}</td>
                  <td>{e.member_name || '–'}</td>
                  <td><TypeBadge type={e.type} /></td>
                  <td className="right"><strong>{e.type === 'payout' || e.type === 'fee' ? '− ' : '+ '}{formatMoney(e.amount_kop, lang)}</strong></td>
                  <td>{e.cycle_number ?? '–'}</td>
                  <td>{e.confirmed_by || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
