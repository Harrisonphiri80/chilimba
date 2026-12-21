import { useTranslation } from 'react-i18next';

/** Shows the status with text AND colour (colour alone is not enough for colour-blind users). */
export default function StatusBadge({ status }) {
  const { t } = useTranslation();
  return <span className={`badge badge-${status}`}>{t(`status.${status}`)}</span>;
}
