import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/locales/en.json';
import gu from '@/locales/gu.json';
import hi from '@/locales/hi.json';
import { useUiStore } from '@/stores/ui';

const savedLanguage = useUiStore.getState().language || 'en';

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    gu: { translation: gu },
    hi: { translation: hi },
  },
  lng: savedLanguage,
  fallbackLng: 'en',
  returnNull: false,
  returnEmptyString: false,
  saveMissing: import.meta.env.DEV,
  missingKeyHandler: import.meta.env.DEV
    ? (lngs, _ns, key) => {
        console.warn(`[i18n] Missing key "${key}" for`, lngs);
      }
    : undefined,
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
