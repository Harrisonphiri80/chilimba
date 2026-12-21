import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatMoney } from '../utils/format.js';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function Groups() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useFetch(() => api.get('/groups'), []);
  const [code, setCode] = useState('');
  const [joinError, setJoinError] = useState(null);
  const [joined, setJoined] = useState(false);

  async function join(e) {
    e.preventDefault();
    setJoinError(null);
    setJoined(false);
    try {
      await api.post('/groups/join', { code });
      setCode('');
      setJoined(true);
      reload();
    } catch (err) {
      setJoinError(err);
    }
  }

  const joinForm = (
    <form className="row" onSubmit={join}>
      <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('groups.joinPlaceholder')} aria-label={t('groups.joinPlaceholder')} required />
      <button className="btn btn-outline" type="submit">{t('groups.joinButton')}</button>
    </form>
  );

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>{t('groups.title')}</h1>
        <button className="btn" onClick={() => navigate('/groups/new')}>{t('groups.create')}</button>
      </div>

      {loading && <Loader />}
      {error && <ErrorMessage error={error} onRetry={reload} />}
      {data && data.groups.length === 0 && (
        <EmptyState title={t('groups.emptyTitle')} text={t('groups.emptyText')}>
          <button className="btn" onClick={() => navigate('/groups/new')}>{t('groups.create')}</button>
        </EmptyState>
      )}
      {data && data.groups.length > 0 && (
        <div className="grid">
          {data.groups.map((g) => (
            <Link key={g.id} to={`/groups/${g.id}`} className="card" style={{ textDecoration: 'none', color: 'inherit' }}>
              <h2 style={{ marginBottom: 8 }}>{g.name}</h2>
              <div className="muted">{t('groups.contribution')}: {formatMoney(g.contribution_kop, i18n.language)} · {t(`freq.${g.frequency}`)}</div>
              <div className="muted">{g.members_count} / {g.max_members} {t('groups.members')}</div>
              <div style={{ marginTop: 12 }}>
                <span className={`badge ${g.member_status === 'pending' ? 'badge-grace' : 'badge-paid'}`}>
                  {g.member_status === 'pending' ? t('groups.pendingApproval') : t(`groupStatus.${g.status}`)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="card" style={{ marginTop: 32, maxWidth: 520 }}>
        <h2>{t('groups.joinTitle')}</h2>
        {joinForm}
        {joinError && <div style={{ marginTop: 12 }}><ErrorMessage error={joinError} /></div>}
        {joined && <div className="ok-box" style={{ marginTop: 12 }}>{t('groups.joinSent')}</div>}
      </div>
    </>
  );
}
