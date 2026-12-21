import { useTranslation } from 'react-i18next';

export default function ErrorMessage({ error, onRetry }) {
  const { t } = useTranslation();
  const text = error?.message === 'network' ? t('error.network') : error?.message || t('error.generic');
  return (
    <div className="error-box" role="alert">
      <p style={{ margin: '0 0 12px' }}>{text}</p>
      {onRetry && <button className="btn btn-outline btn-small" onClick={onRetry}>{t('common.retry')}</button>}
    </div>
  );
}
