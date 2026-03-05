import { useState, useRef, useEffect } from 'react';
import { SUPPORTED_LANGUAGES, LANGUAGE_NAMES } from '../../lib/language';
import type { LanguageCode } from '../../lib/language';
import { clsx } from 'clsx';

interface LangSwitchProps {
  current: LanguageCode;
  onChange: (lang: LanguageCode) => void;
  className?: string;
}

export function LangSwitch({ current, onChange, className }: LangSwitchProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={ref} className={clsx('relative', className)}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-sm font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-orange-400"
        aria-label="Change language"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span>{LANGUAGE_NAMES[current]}</span>
        <svg className="h-3.5 w-3.5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select language"
          className="absolute right-0 mt-1 w-48 max-h-64 overflow-y-auto rounded-xl shadow-lg border border-gray-100 bg-white z-50"
        >
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang}
              role="option"
              aria-selected={lang === current}
              onClick={() => {
                onChange(lang as LanguageCode);
                setOpen(false);
              }}
              className={clsx(
                'w-full text-left px-4 py-2.5 text-sm hover:bg-orange-50',
                lang === current ? 'bg-orange-50 text-orange-700 font-medium' : 'text-gray-700',
              )}
            >
              {LANGUAGE_NAMES[lang as LanguageCode]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
