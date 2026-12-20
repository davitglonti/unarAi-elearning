import React from 'react';
import { Sun, Moon } from 'lucide-react';
import BrandLogo from '../common/BrandLogo';
import NotificationBell from '../common/NotificationBell';
import UserAccountMenu from '../common/UserAccountMenu';
import { useTheme } from '../../context/ThemeContext';
import { isDesktopApp } from '../../utils/desktop';

export function PlayerTopBar({ settings, resolvedUser, setActivePage, onLogout }) {
  const { isDark, toggleDarkMode } = useTheme();
  if (isDesktopApp()) return null;

  return (
    <header className="fixed top-0 left-0 right-0 h-16 bg-[#FAFAFB]/95 backdrop-blur-xl shadow-[0_1px_10px_rgba(11,7,25,0.05)] border-b border-[#E4E4E7]/80 z-40 flex items-center justify-between px-3.5 sm:px-8 gap-2 sm:gap-4">
      <button
        type="button"
        onClick={() => setActivePage('home')}
        className="flex items-center gap-2 text-left cursor-pointer shrink-0"
      >
        <BrandLogo
          variant={isDark ? 'dark' : 'light'}
          size="sm"
          customLogoUrl={settings?.logoUrl}
          siteName={settings?.siteName || 'UnarAi'}
          badgeLabel="PRO"
        />
      </button>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={toggleDarkMode}
          title={isDark ? 'ნათელი რეჟიმი' : 'მუქი რეჟიმი'}
          aria-label={isDark ? 'ნათელი რეჟიმი' : 'მუქი რეჟიმი'}
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#52525B] hover:text-[#0B0719] hover:bg-[#F4F4F6] transition-colors cursor-pointer shrink-0"
        >
          {isDark ? <Sun className="w-[18px] h-[18px] text-amber-400" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>

        <NotificationBell currentUser={resolvedUser} setActivePage={setActivePage} />

        <UserAccountMenu
          currentUser={resolvedUser}
          activePage="course-player"
          setActivePage={setActivePage}
          onLogout={onLogout}
        />
      </div>
    </header>
  );
}
