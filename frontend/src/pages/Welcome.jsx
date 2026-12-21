import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

const Lock = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#14532D" strokeWidth="2" aria-hidden="true">
    <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

export default function Welcome() {
  const { t, i18n } = useTranslation();
  const { user, login, register } = useAuth();
  const location = useLocation();
  const [tab, setTab] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={location.state?.from || '/groups'} replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (tab === 'login') await login(form.email, form.password);
      else await register(form.name, form.email, form.password, i18n.language);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="row" style={{ alignItems: 'flex-start', gap: 56, paddingTop: 24 }}>
      <section className="hero" style={{ flex: '1 1 460px' }}>
        <p className="eyebrow">{t('welcome.eyebrow')}</p>
        <h1>{t('welcome.title')}</h1>
        <p className="muted" style={{ fontSize: 19, maxWidth: 540 }}>{t('welcome.lead')}</p>
        <div className="stack" style={{ maxWidth: 560, marginTop: 28 }}>
          {['locked1', 'locked2', 'locked3'].map((k) => (
            <div className="locked" key={k}>
              <Lock />
              <div style={{ flex: 1, fontWeight: 500 }}>{t(`welcome.${k}`)}</div>
              <span className="muted" style={{ fontSize: 13 }}>{t('welcome.signIn')}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="card" style={{ flex: '0 1 440px', minWidth: 300 }}>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'login'} className={`tab${tab === 'login' ? ' on' : ''}`} onClick={() => setTab('login')}>{t('welcome.tabLogin')}</button>
          <button role="tab" aria-selected={tab === 'register'} className={`tab${tab === 'register' ? ' on' : ''}`} onClick={() => setTab('register')}>{t('welcome.tabRegister')}</button>
        </div>
        <form className="stack" onSubmit={submit}>
          {tab === 'register' && (
            <label className="field">{t('auth.name')}<input value={form.name} onChange={set('name')} required minLength={2} autoComplete="name" /></label>
          )}
          <label className="field">{t('auth.email')}<input type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
          <label className="field">{t('auth.password')}
            <input type="password" value={form.password} onChange={set('password')} required minLength={tab === 'register' ? 8 : 1} autoComplete={tab === 'login' ? 'current-password' : 'new-password'} />
            {tab === 'register' && <span className="muted" style={{ fontWeight: 400 }}>{t('auth.passwordHint')}</span>}
          </label>
          {error && <ErrorMessage error={error} />}
          <button className="btn btn-lg" disabled={busy} type="submit">{tab === 'login' ? t('auth.login') : t('auth.register')}</button>
        </form>
      </section>
    </div>
  );
}
