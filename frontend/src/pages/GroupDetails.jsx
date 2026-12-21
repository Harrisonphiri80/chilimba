import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate, formatMoney } from '../utils/format.js';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatCard from '../components/StatCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import RotationRing from '../components/RotationRing.jsx';

export default function GroupDetails() {
  const { groupId } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { data, loading, error, reload } = useFetch(async () => {
    const g = await api.get(`/groups/${groupId}`);
    if (g.me.status === 'pending') return { g };
    const cycles = g.group.status === 'forming' ? [] : (await api.get(`/groups/${groupId}/cycles`)).cycles;
    const detail = g.currentCycle ? await api.get(`/groups/${groupId}/cycles/${g.currentCycle.id}`) : null;
    return { g, cycles, detail };
  }, [groupId]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [draw, setDraw] = useState(false);

  async function act(fn) {
    setBusy(true);
    setActionError(null);
    try { await fn(); reload(); } catch (err) { setActionError(err); } finally { setBusy(false); }
  }

  if (loading) return <Loader />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  const { g, cycles, detail } = data;
  if (g.me.status === 'pending') {
    return <EmptyState title={t('group.pendingTitle')} text={t('group.pendingText')} />;
  }
  const { group, me, inviteCode, counts, currentCycle } = g;
  const isAdmin = me.role === 'admin';
  const base = `/groups/${group.id}`;

  const links = (
    <div className="row">
      {isAdmin && <Link className="btn btn-outline btn-small" to={`${base}/members`}>{t('group.membersLink')}</Link>}
      <Link className="btn btn-outline btn-small" to={`${base}/ledger`}>{t('group.ledger')}</Link>
      <Link className="btn btn-outline btn-small" to={`${base}/account`}>{t('group.account')}</Link>
    </div>
  );

  let body;
  if (group.status === 'forming') {
    body = (
      <EmptyState title={t('group.waitingTitle')} text={t('group.waitingText')}>
        <p className="muted">{counts.active} / {group.max_members} {t('groups.members')}</p>
        {isAdmin && (
          <div className="stack">
            {inviteCode && <div>{t('group.inviteCode')}: <strong style={{ fontSize: 24, letterSpacing: '0.1em' }}>{inviteCode}</strong></div>}
            <label className="row" style={{ justifyContent: 'center' }}>
              <input type="checkbox" checked={draw} onChange={(e) => setDraw(e.target.checked)} style={{ minHeight: 'auto' }} /> {t('group.draw')}
            </label>
            <button className="btn btn-lg" disabled={busy || counts.active < 2} onClick={() => act(() => api.post(`${'/groups/' + group.id}/start`, { draw }))}>{t('group.start')}</button>
          </div>
        )}
      </EmptyState>
    );
  } else if (!currentCycle || !detail) {
    body = <div className="ok-box">{t('group.allDone')}</div>;
  } else {
    const collected = detail.members.filter((m) => m.status === 'paid').reduce((s, m) => s + m.amountKop, 0);
    const allPaid = detail.summary.paidCount === detail.summary.memberCount;
    body = (
      <>
        <div className="grid" style={{ marginBottom: 24 }}>
          <StatCard label={t('group.cycle')} value={`${currentCycle.number} ${t('group.of')} ${cycles.length}`} sub={formatDate(currentCycle.due_date, lang)} />
          <StatCard label={t('group.recipient')} value={currentCycle.recipient_name} />
          <StatCard label={t('group.collected')} value={formatMoney(collected, lang)} sub={`${t('group.expected')}: ${formatMoney(detail.summary.potKop, lang)}`} />
        </div>
        <div style={{ marginBottom: 32 }}><ProgressBar value={collected} max={detail.summary.potKop} label={t('group.collected')} /></div>
        <div className="row" style={{ alignItems: 'flex-start', gap: 32 }}>
          <div style={{ flex: '1 1 560px' }}>
            <h2>{t('group.membersThisCycle')}</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>{t('group.member')}</th><th>{t('group.status')}</th><th>{t('group.penalty')}</th><th>{t('group.actions')}</th></tr></thead>
                <tbody>
                  {detail.members.map((m) => (
                    <tr key={m.memberId}>
                      <td>{m.name}</td>
                      <td><StatusBadge status={m.status} /></td>
                      <td>{m.penaltyKop > 0 ? formatMoney(m.penaltyKop, lang) : '–'}</td>
                      <td>
                        {m.memberId === me.id && m.status !== 'paid' && (
                          <Link className="btn btn-small" to={`${base}/cycles/${currentCycle.id}/payment`}>{t('group.pay')}</Link>
                        )}
                        {isAdmin && m.paymentId && m.status !== 'paid' && (
                          <button className="btn btn-outline btn-small" disabled={busy} onClick={() => act(() => api.post(`/groups/${group.id}/payments/${m.paymentId}/confirm`))}>{t('group.confirmPaid')}</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {isAdmin && allPaid && (
              <p><button className="btn btn-lg" disabled={busy} onClick={() => act(() => api.post(`/groups/${group.id}/cycles/${currentCycle.id}/payout`))}>{t('group.confirmPayout')}</button></p>
            )}
          </div>
          <div className="card" style={{ flex: '0 1 320px', textAlign: 'center' }}>
            <h2>{t('group.rotation')}</h2>
            <RotationRing cycles={cycles} label={t('group.rotation')} />
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <p className="muted" style={{ margin: 0 }}>{t(`groupStatus.${group.status}`)}</p>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 24 }}>
        <h1 style={{ margin: 0 }}>{group.name}</h1>
        {links}
      </div>
      {actionError && <div style={{ marginBottom: 16 }}><ErrorMessage error={actionError} /></div>}
      {body}
    </>
  );
}
