import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="center">
      <h1>404</h1>
      <h2>{t('notFound.title')}</h2>
      <p className="muted">{t('notFound.text')}</p>
      <Link className="btn" to="/groups">{t('notFound.home')}</Link>
    </div>
  );
}
