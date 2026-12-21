import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';

export default function Settings() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <>
      <h1>{t('settings.title')}</h1>
      <div className="card stack" style={{ maxWidth: 520 }}>
        <div>
          <h2>{t('settings.language')}</h2>
          <LanguageSwitcher />
        </div>
        <div>
          <h2>{t('settings.account')}</h2>
          <div>{user.name}</div>
          <div className="muted">{user.email}</div>
        </div>
      </div>
    </>
  );
}
