import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useUiStore, type Language } from '@/stores/ui';

const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'gu', label: 'ગુજ' },
  { code: 'hi', label: 'हिं' },
];

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const language = useUiStore((s) => s.language);
  const setLanguage = useUiStore((s) => s.setLanguage);

  const handleSelect = (code: Language) => {
    setLanguage(code);
    void i18n.changeLanguage(code);
  };

  return (
    <div className="inline-flex items-center gap-1 rounded-md border bg-background p-0.5">
      <Globe className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
      {LANGUAGES.map((lang) => (
        <Button
          key={lang.code}
          type="button"
          variant={language === lang.code ? 'default' : 'ghost'}
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => handleSelect(lang.code)}
        >
          {lang.label}
        </Button>
      ))}
    </div>
  );
}
