import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import ta from './ta.json';
import hi from './hi.json';

const savedLang = localStorage.getItem('civicsense_lang') || 'en';
const validLang = ['en', 'ta', 'hi'].includes(savedLang) ? savedLang : 'en';

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ta: { translation: ta },
    hi: { translation: hi },
  },
  lng: validLang,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export function setAppLanguage(lang) {
  if (!['en', 'ta', 'hi'].includes(lang)) return;
  localStorage.setItem('civicsense_lang', lang);
  i18n.changeLanguage(lang);
}

export default i18n;
