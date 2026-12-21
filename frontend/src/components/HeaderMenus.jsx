import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { formatDate, formatMoney } from '../utils/format.js';

const icon = (d) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const BELL = 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0';
const WALLET = 'M20 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V5M16 14h.01';

export default function HeaderMenus() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { pathname } = useLocation();
  const { data, error, reload } = useFetch(() => api.get('/notifications'), [pathname]);
  const items = data?.items || [];
  const balances = data?.balances || [];

  const menu = (label, path, count, children) => (
    <details className="menu" name="header-menu" key={label + pathname} onToggle={(e) => e.currentTarget.open && reload()}>
      <summary aria-label={label} title={label}>
        {icon(path)}
        {count > 0 && <span className="menu-count">{count}</span>}
      </summary>
      <div className="menu-panel">
        <strong>{label}</strong>
        {error ? <p className="muted">{t('error.generic')}</p> : children}
      </div>
    </details>
  );

  return (
    <>
      {menu(t('header.notifications'), BELL, items.length,
        items.length === 0 ? <p className="muted">{t('header.noNotifications')}</p> : items.map((n) => (
          <Link
            key={`${n.type}-${n.groupId}`}
            to={n.type === 'requests' ? `/groups/${n.groupId}/members`
              : n.cycleId ? `/groups/${n.groupId}/cycles/${n.cycleId}/payment` : `/groups/${n.groupId}`}
          >
            <span>{n.group}</span>
            <span className="muted">{t(`header.${n.type}`, { total: n.count, date: formatDate(n.dueDate, lang) })}</span>
          </Link>
        )))}
      {menu(t('header.balance'), WALLET, 0,
        balances.length === 0 ? <p className="muted">{t('header.noGroups')}</p> : balances.map((b) => (
          <Link key={b.groupId} to={`/groups/${b.groupId}/account`}>
            <span>{b.name}</span>
            <strong>{formatMoney(b.balanceKop, lang)}</strong>
          </Link>
        )))}
    </>
  );
}
