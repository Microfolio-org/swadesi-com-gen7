import type { ReactNode } from 'react';
import { OfflineBanner } from '../ui/OfflineBanner';
import { LangSwitch } from '../ui/LangSwitch';
import { getStoredLanguage, setStoredLanguage } from '../../lib/language';
import type { LanguageCode } from '../../lib/language';
import { useState } from 'react';

interface AppShellProps {
  children: ReactNode;
}

const navItems = [
  { href: '/', label: 'Home', icon: '🏠' },
  { href: '/mandi', label: 'Mandi', icon: '🌾' },
  { href: '/stories', label: 'Stories', icon: '📖' },
  { href: '/weather', label: 'Mausam', icon: '🌤️' },
  { href: '/schemes', label: 'Schemes', icon: '🏛️' },
  { href: '/profile', label: 'Profile', icon: '👤' },
];

export function AppShell({ children }: AppShellProps) {
  const [lang, setLang] = useState<LanguageCode>(getStoredLanguage());
  const currentPath = window.location.pathname;

  const handleLangChange = (newLang: LanguageCode) => {
    setLang(newLang);
    setStoredLanguage(newLang);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <OfflineBanner />

      {/* Header — full width */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-screen-xl mx-auto px-4 py-3 flex items-center justify-between">
          <a href="/" className="flex items-center gap-2">
            <div className="h-8 w-8 bg-gradient-to-br from-orange-500 to-green-600 rounded-lg flex items-center justify-center">
              <span className="text-white text-xs font-bold">स्व</span>
            </div>
            <span className="font-bold text-gray-900 text-lg">Swadesi</span>
          </a>
          {/* Desktop nav links */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const isActive = currentPath === item.href || (item.href !== '/' && currentPath.startsWith(item.href));
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-orange-50 text-orange-600'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  <span aria-hidden="true">{item.icon}</span>
                  {item.label}
                </a>
              );
            })}
          </nav>
          <LangSwitch current={lang} onChange={handleLangChange} />
        </div>
      </header>

      {/* Main content — full width on desktop */}
      <main className="max-w-screen-xl mx-auto px-4 py-4 pb-24 md:pb-8">
        {children}
      </main>

      {/* Bottom navigation — mobile only */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40 md:hidden">
        <div className="flex">
          {navItems.map((item) => {
            const isActive = currentPath === item.href || (item.href !== '/' && currentPath.startsWith(item.href));
            return (
              <a
                key={item.href}
                href={item.href}
                className={`flex-1 flex flex-col items-center py-2 px-1 text-xs transition-colors ${
                  isActive ? 'text-orange-600' : 'text-gray-500 hover:text-gray-700'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="text-base mb-0.5" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </a>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
