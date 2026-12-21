import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import HeaderMenus from './HeaderMenus.jsx';
import LanguageSwitcher from './LanguageSwitcher.jsx';

export default function Header() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="logo">
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
            <circle cx="14" cy="14" r="12" fill="none" stroke="#14532D" strokeWidth="3" />
            <circle cx="14" cy="14" r="5" fill="#D9731A" />
          </svg>
          Chilimba
        </Link>
        <nav className="nav">
          {user && <NavLink to="/groups">{t('nav.groups')}</NavLink>}
          <NavLink to="/calculator">{t('nav.calculator')}</NavLink>
          {user && <NavLink to="/settings">{t('nav.settings')}</NavLink>}
        </nav>
        <LanguageSwitcher />
        {user ? (
          <>
            <HeaderMenus />
            <span className="avatar" title={user.name} aria-label={user.name}>{user.name.charAt(0).toUpperCase()}</span>
            <button className="btn btn-outline btn-small" onClick={logout}>{t('nav.logout')}</button>
          </>
        ) : (
          <Link className="btn btn-small" to="/welcome">{t('nav.login')}</Link>
        )}
      </div>
    </header>
  );
}
