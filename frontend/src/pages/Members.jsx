import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function Members() {
  const { groupId } = useParams();
  const { t } = useTranslation();
  const { data, loading, error, reload } = useFetch(async () => {
    const [g, m] = await Promise.all([api.get(`/groups/${groupId}`), api.get(`/groups/${groupId}/members`)]);
    return { g, members: m.members };
  }, [groupId]);
  const [contact, setContact] = useState('');
  const [created, setCreated] = useState(null);
  const [actionError, setActionError] = useState(null);

  async function act(fn) {
    setActionError(null);
    try { await fn(); reload(); } catch (err) { setActionError(err); }
  }
  async function invite(e) {
    e.preventDefault();
    setActionError(null);
    try {
      setCreated(await api.post(`/groups/${groupId}/invitations`, { contact }));
      setContact('');
    } catch (err) { setActionError(err); }
  }

  if (loading) return <Loader />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  const isAdmin = data.g.me.role === 'admin';
  const pending = data.members.filter((m) => m.status === 'pending');
  const active = data.members.filter((m) => m.status === 'active');

  return (
    <>
      <p className="muted" style={{ margin: 0 }}><Link to={`/groups/${groupId}`}>{data.g.group.name}</Link></p>
      <h1>{t('members.title')}</h1>
      {actionError && <div style={{ marginBottom: 16 }}><ErrorMessage error={actionError} /></div>}

      {isAdmin && (
        <div className="grid" style={{ marginBottom: 32 }}>
          <div className="card">
            <h2>{t('members.inviteTitle')}</h2>
            {data.g.inviteCode && <p>{t('group.inviteCode')}: <strong style={{ fontSize: 22, letterSpacing: '0.1em' }}>{data.g.inviteCode}</strong></p>}
            <form className="row" onSubmit={invite}>
              <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder={t('members.inviteContact')} aria-label={t('members.inviteContact')} required />
              <button className="btn" type="submit">{t('members.inviteButton')}</button>
            </form>
            {created && <div className="ok-box" style={{ marginTop: 12 }}>{t('members.inviteCode')} {created.contact}: <strong>{created.code}</strong></div>}
          </div>
          <div className="card">
            <h2>{t('members.pending')} ({pending.length})</h2>
            {pending.length === 0 && <p className="muted">{t('members.noPending')}</p>}
            {pending.map((m) => (
              <div className="row" key={m.id} style={{ justifyContent: 'space-between', padding: '8px 0' }}>
                <span>{m.name}<br /><span className="muted" style={{ fontSize: 13 }}>{m.email}</span></span>
                <span className="row" style={{ gap: 8 }}>
                  <button className="btn btn-small" onClick={() => act(() => api.post(`/groups/${groupId}/members/${m.id}/approve`))}>{t('members.approve')}</button>
                  <button className="btn btn-outline btn-small" onClick={() => act(() => api.post(`/groups/${groupId}/members/${m.id}/reject`))}>{t('members.reject')}</button>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <h2>{t('members.list')} ({active.length})</h2>
      {active.length === 0 ? (
        <EmptyState title={t('members.list')} />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>{t('group.member')}</th><th>{t('members.role')}</th><th>{t('members.position')}</th><th>{t('members.trust')}</th><th>{t('members.verification')}</th></tr></thead>
            <tbody>
              {active.map((m) => (
                <tr key={m.id}>
                  <td>{m.name}</td>
                  <td><span className={`badge ${m.role === 'admin' ? 'badge-penalty' : 'badge-pending'}`}>{m.role === 'admin' ? t('members.admin') : t('members.memberRole')}</span></td>
                  <td>{m.payout_position ?? '–'}</td>
                  <td>{m.trustScore === null ? '–' : `${m.trustScore}%`}</td>
                  <td>{t(`members.${m.verification}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
