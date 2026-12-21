import { useTranslation } from 'react-i18next';

export default function TypeBadge({ type }) {
  const { t } = useTranslation();
  return <span className={`badge badge-${type}`}>{t(`type.${type}`)}</span>;
}
