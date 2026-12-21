const locale = (lang) => (lang === 'en' ? 'en-GB' : 'ru-RU');

/** kopecks -> "1 000 ₽" */
export function formatMoney(kop, lang = 'ru') {
  return new Intl.NumberFormat(locale(lang), { style: 'currency', currency: 'RUB', maximumFractionDigits: kop % 100 === 0 ? 0 : 2 }).format((kop || 0) / 100);
}

/** "2026-11-27" or an ISO timestamp -> "27 Nov 2026" */
export function formatDate(value, lang = 'ru') {
  if (!value) return '–';
  const d = new Date(String(value).length === 10 ? `${value}T00:00:00Z` : value);
  return new Intl.DateTimeFormat(locale(lang), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
}

export const rubToKop = (rub) => Math.round(Number(rub) * 100);
export const percentToBp = (p) => Math.round(Number(p) * 100);
