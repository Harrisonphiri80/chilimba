import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const { saveLanguage } = useAuth();
  return (
    <div className="row" style={{ gap: 6 }}>
      {['en', 'ru'].map((lng) => (
        <button key={lng} className={`btn btn-lang${i18n.language === lng ? ' on' : ''}`} onClick={() => saveLanguage(lng)} aria-pressed={i18n.language === lng}>
          {lng.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
