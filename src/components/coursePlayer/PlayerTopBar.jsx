import React from 'react';
import BrandLogo from '../common/BrandLogo';
import NotificationBell from '../common/NotificationBell';
import UserAccountMenu from '../common/UserAccountMenu';

export function PlayerTopBar({ settings, resolvedUser, setActivePage, onLogout }) {
  return (
    <header className="fixed top-0 left-0 right-0 h-16 bg-[#FAFAFB]/95 backdrop-blur-xl shadow-[0_1px_10px_rgba(11,7,25,0.05)] border-b border-[#E4E4E7]/80 z-40 flex items-center justify-between px-3.5 sm:px-8 gap-2 sm:gap-4">
      <button
        type="button"
        onClick={() => setActivePage('home')}
        className="flex items-center gap-2 text-left cursor-pointer shrink-0"
      >
        <BrandLogo
          variant="light"
          size="sm"
          customLogoUrl={settings?.logoUrl}
          siteName={settings?.siteName || 'UnarAi'}
          badgeLabel="PRO"
        />
      </button>

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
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
