import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate, formatMoney } from '../utils/format.js';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import StatCard from '../components/StatCard.jsx';

export default function Account() {
  const { groupId } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { data, loading, error, reload } = useFetch(() => api.get(`/groups/${groupId}/account`), [groupId]);

  if (loading) return <Loader />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  const cur = data.currentCycle;
  const mine = data.myPayout;
  const row = (label, value, bold) => (
    <div className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid var(--line)', fontWeight: bold ? 700 : 400 }}>
      <span>{label}</span><span>{value}</span>
    </div>
  );
  return (
    <>
      <p className="muted" style={{ margin: 0 }}><Link to={`/groups/${groupId}`}>←</Link></p>
      <h1>{t('account.title')}</h1>
      <div className="grid" style={{ marginBottom: 24 }}>
        <StatCard label={t('account.wallet')} value={formatMoney(data.walletKop, lang)} />
        <StatCard label={t('account.fund')} value={formatMoney(data.fundKop, lang)} />
        <StatCard
          label={t('account.expected')}
          value={cur ? formatMoney(cur.expectedKop, lang) : '–'}
          sub={cur ? `${t('account.missing')}: ${formatMoney(cur.missingKop, lang)}` : t('account.noCycle')}
        />
        <StatCard
          label={t('account.nextPayout')}
          value={cur ? cur.recipient_name : '–'}
          sub={cur ? `${formatDate(cur.due_date, lang)} · ${formatMoney(cur.netPayoutKop, lang)}` : undefined}
        />
      </div>
      <div className="card" style={{ maxWidth: 480 }}>
        <h2>{t('account.myPayout')}</h2>
        {mine ? (
          <>
            <div style={{ fontSize: 30, fontWeight: 700 }}>{formatMoney(mine.netKop, lang)}</div>
            <div className="muted" style={{ marginBottom: 12 }}>{t('account.on')} {formatDate(mine.dueDate, lang)} · {t('group.cycle')} {mine.cycleNumber}</div>
            {row(t('account.pot'), formatMoney(mine.potKop, lang))}
            {row(t('account.fee'), `− ${formatMoney(mine.feeKop, lang)}`)}
            {row(t('account.net'), formatMoney(mine.netKop, lang), true)}
          </>
        ) : (
          <p className="muted">{t('account.noMyPayout')}</p>
        )}
      </div>
    </>
  );
}
