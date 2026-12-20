import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { setAppLanguage } from '../i18n';

const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'hi', label: 'हिन्दी' },
];

export function LanguageSwitcher({ dark = false }) {
  const { i18n } = useTranslation();
  return (
    <div className="inline-flex items-center gap-1.5">
      <Globe className={`w-3.5 h-3.5 ${dark ? 'text-[#12B8A6]' : 'text-slate-500'}`} />
      <select
        aria-label="Interface Language"
        value={i18n.language}
        onChange={(e) => setAppLanguage(e.target.value)}
        className={`text-xs font-semibold rounded-lg px-2 py-1.5 border focus:outline-none ${
          dark
            ? 'bg-[#17263B] text-white border-[#2A4263] focus:border-[#12B8A6]'
            : 'bg-white text-[#182536] border-slate-300 focus:border-[#12B8A6]'
        }`}
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </div>
  );
}
