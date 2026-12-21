import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ru from './ru.json';
import en from './en.json';

const saved = (() => {
  try { return localStorage.getItem('lang'); } catch { return null; }
})();

i18n.use(initReactI18next).init({
  resources: { ru: { translation: ru }, en: { translation: en } },
  lng: saved === 'en' ? 'en' : 'ru',
  fallbackLng: 'ru',
  interpolation: { escapeValue: false },
});

export function setLanguage(lang) {
  i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
  try { localStorage.setItem('lang', lang); } catch { /* storage can be blocked */ }
}

export default i18n;
