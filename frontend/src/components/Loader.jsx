import { useTranslation } from 'react-i18next';

export default function Loader() {
  const { t } = useTranslation();
  return (
    <div className="center" role="status">
      <div className="spinner" />
      <span className="muted">{t('common.loading')}</span>
    </div>
  );
}
