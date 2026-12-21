import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Compass,
  Trophy,
  Briefcase,
  FileText,
  Settings,
  LogOut,
  Shield,
  GraduationCap,
  Building2,
  Search,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  PanelLeftClose,
  PanelLeftOpen,
  WifiOff,
  Crown,
  X,
  Loader2,
  ExternalLink,
  Sparkles,
  Moon,
  Sun,
  HardDriveDownload,
} from 'lucide-react';
import { api, resolveBackendUrl } from '../../services/api';
import { getDesktopBridge, openDesktopExternal } from '../../utils/desktop';
import { useTheme } from '../../context/ThemeContext';
import NotificationBell from '../common/NotificationBell';
import { UnarAvatarFrame, getAvatarFrameMeta } from '../UnarAvatarFrame';
import { useUserLevel } from '../../hooks/useUserLevel';

const FOCUS_WORKSPACE_PAGES = new Set([
  'course-player',
  'create-course',
  'edit-course',
]);

const AUTH_PAGES = new Set([
  'login',
  'register',
  'forgot-password',
  'reset-password',
  'verify-email',
  'invite',
]);

export default function DesktopAppShell({
  activePage,
  setActivePage,
  currentUser,
  onLogout,
  children,
}) {
  const bridge = getDesktopBridge();
  const { isDark, toggleDarkMode } = useTheme();
  const userLevel = useUserLevel(currentUser);
  const frameMeta = getAvatarFrameMeta(userLevel);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [appVersion, setAppVersion] = useState('');
  const searchInputRef = useRef(null);

  const isAuthView = !currentUser || AUTH_PAGES.has(activePage);
  const isFocusWorkspace = FOCUS_WORKSPACE_PAGES.has(activePage);
  const effectiveCollapsed = isFocusWorkspace ? true : sidebarCollapsed;

  // Fetch desktop app version
  useEffect(() => {
    bridge?.getAppInfo?.().then((info) => {
      if (info?.version) setAppVersion(info.version);
    }).catch(() => {});
  }, [bridge]);

  // Track online/offline status
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Global desktop keyboard shortcuts: Ctrl+K (Command Palette), Ctrl+B (Toggle Sidebar)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (currentUser) {
          setCommandOpen((prev) => !prev);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && currentUser && !isFocusWorkspace) {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleDarkMode();
      } else if (e.key === 'Escape' && commandOpen) {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentUser, isFocusWorkspace, commandOpen, toggleDarkMode]);

  // Focus search input when Command Palette opens
  useEffect(() => {
    if (commandOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 30);
    } else {
      setSearchQuery('');
      setSearchResults([]);
    }
  }, [commandOpen]);

  // Live course search inside Ctrl+K palette
  useEffect(() => {
    const q = searchQuery.trim();
    if (!commandOpen || q.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      api.courses
        .getAll({ search: q, pageSize: 6 })
        .then((res) => {
          if (cancelled) return;
          const items = Array.isArray(res) ? res : res?.items || [];
          setSearchResults(items.slice(0, 6));
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, commandOpen]);

  const hasFullPlan = Boolean(currentUser?.isSubscribed || currentUser?.hasActiveOrganizationAccess);

  const primaryNav = [
    { id: 'dashboard', label: 'ჩემი სწავლა', icon: LayoutDashboard },
    { id: 'courses', label: 'კურსები', icon: BookOpen },
    { id: 'tracks', label: 'ტრეკები', icon: Compass },
    { id: 'offline-downloads', label: 'ჩამოტვირთულები', icon: HardDriveDownload },
    { id: 'achievements', label: 'მიღწევები', icon: Trophy },
    { id: 'hire', label: 'UnarHire', icon: Briefcase },
  ];

  const workspaceNav = [];
  if (currentUser?.role === 'Instructor' || currentUser?.role === 'Admin') {
    workspaceNav.push({ id: 'instructor-dashboard', label: 'სტუდია', icon: GraduationCap });
  }
  if (currentUser?.role === 'Admin') {
    workspaceNav.push({ id: 'admin-dashboard', label: 'ადმინ პანელი', icon: Shield });
  }
  if (currentUser?.isOrgAdmin) {
    workspaceNav.push({ id: 'company-dashboard', label: 'კომპანია', icon: Building2 });
  }

  const handleNav = (pageId, extra = null) => {
    setCommandOpen(false);
    setActivePage(pageId, extra);
  };

  const quickCommands = [...primaryNav, ...workspaceNav, { id: 'settings', label: 'პარამეტრები', icon: Settings }];
  const filteredQuickCommands = searchQuery.trim()
    ? quickCommands.filter((item) => item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : quickCommands;

  const userInitials = (currentUser?.fullName || currentUser?.name || currentUser?.email || 'U')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#FAFAFB] text-[#0B0719]">
      {/* Custom Windows Title Bar (integrated with native Windows 11 titleBarOverlay controls) */}
      <header className="h-10 shrink-0 bg-[#0B0719] text-white border-b border-white/10 flex items-center justify-between px-3 select-none desktop-drag-region z-50">
        {/* Left: Brand + History controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 pr-2">
            <img
              src="/assets/unarai-app-icon.png"
              alt="UnarAi"
              className="w-5 h-5 rounded-md object-contain"
              draggable={false}
            />
            <span className="text-[13px] font-bold tracking-tight text-white">UnarAi</span>
            {appVersion && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/10 text-white/65">
                v{appVersion}
              </span>
            )}
          </div>

          {!isAuthView && (
            <div className="flex items-center gap-0.5 pl-2 border-l border-white/10 desktop-no-drag">
              {!isFocusWorkspace && (
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed((v) => !v)}
                  title={sidebarCollapsed ? 'მენიუს გაშლა (Ctrl+B)' : 'მენიუს ჩაკეცვა (Ctrl+B)'}
                  className="p-1.5 rounded-md text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {sidebarCollapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => window.history.back()}
                title="უკან (Alt+←)"
                className="p-1.5 rounded-md text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => window.history.forward()}
                title="წინ (Alt+→)"
                className="p-1.5 rounded-md text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                title="განახლება (F5)"
                className="p-1.5 rounded-md text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Center: Command Palette / Quick Course Search */}
        {!isAuthView && (
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="desktop-no-drag flex items-center justify-between gap-3 w-full max-w-[340px] h-7 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.13] border border-white/10 text-xs text-white/65 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-white/55 shrink-0" />
              <span className="truncate">მოძებნე კურსი ან გვერდი...</span>
            </span>
            <kbd className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/10 text-white/75 shrink-0">
              Ctrl K
            </kbd>
          </button>
        )}

        {/* Right: Theme toggle + Offline badge + Notifications + reserve space for Windows native overlay buttons (140px) */}
        <div className="flex items-center gap-2 pr-[140px] desktop-no-drag">
          {!isOnline && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-semibold">
              <WifiOff className="w-3 h-3" />
              ოფლაინ
            </span>
          )}
          <button
            type="button"
            onClick={toggleDarkMode}
            title={isDark ? 'ნათელი თემა (Ctrl+Shift+D)' : 'მუქი თემა — Obsidian (Ctrl+Shift+D)'}
            className="p-1.5 rounded-md text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          {!isAuthView && currentUser && (
            <div className="text-white">
              <NotificationBell currentUser={currentUser} setActivePage={setActivePage} />
            </div>
          )}
        </div>
      </header>

      {/* Main Desktop Body: App Sidebar + Scrollable Content Area */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {!isAuthView && (
          <aside
            className={`shrink-0 bg-[#F4F4F6] border-r border-[#E4E4E7] flex flex-col justify-between transition-all duration-200 select-none ${
              effectiveCollapsed ? 'w-[64px]' : 'w-[228px]'
            }`}
          >
            {/* Top Navigation Groups */}
            <div className="p-2.5 space-y-4 overflow-y-auto flex-1">
              <div className="space-y-1">
                {!effectiveCollapsed && (
                  <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                    სწავლა
                  </div>
                )}
                {primaryNav.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    activePage === item.id ||
                    (item.id === 'courses' && (activePage === 'course-detail' || activePage === 'course-player')) ||
                    (item.id === 'tracks' && activePage === 'track-detail');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      title={effectiveCollapsed ? item.label : undefined}
                      className={`w-full flex items-center gap-2.5 rounded-xl text-[13px] font-semibold transition-all cursor-pointer ${
                        effectiveCollapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5'
                      } ${
                        isActive
                          ? 'bg-[#6C2BFF] text-white shadow-sm shadow-[#6C2BFF]/25'
                          : 'text-[#3F3F46] hover:bg-white hover:text-[#0B0719]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!effectiveCollapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>

              {workspaceNav.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-[#E4E4E7]">
                  {!effectiveCollapsed && (
                    <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                      მართვა
                    </div>
                  )}
                  {workspaceNav.map((item) => {
                    const Icon = item.icon;
                    const isActive = activePage === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNav(item.id)}
                        title={effectiveCollapsed ? item.label : undefined}
                        className={`w-full flex items-center gap-2.5 rounded-xl text-[13px] font-semibold transition-all cursor-pointer ${
                          effectiveCollapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5'
                        } ${
                          isActive
                            ? 'bg-[#6C2BFF] text-white shadow-sm shadow-[#6C2BFF]/25'
                            : 'text-[#3F3F46] hover:bg-white hover:text-[#0B0719]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!effectiveCollapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Subtle Pro Upgrade pill only when not subscribed */}
              {!hasFullPlan && !currentUser?.isOrgAdmin && !effectiveCollapsed && (
                <button
                  type="button"
                  onClick={() => handleNav('membership')}
                  className="w-full p-3 rounded-2xl bg-gradient-to-br from-[#6C2BFF] to-[#4C1D95] text-white text-left shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Crown className="w-3.5 h-3.5 text-amber-300" />
                    <span>UnarAi Pro</span>
                  </div>
                  <p className="text-[11px] text-white/80 mt-1 leading-snug">
                    ყველა კურსი და შეუზღუდავი AI მენტორი
                  </p>
                </button>
              )}
            </div>

            {/* Bottom Account & Settings Footer */}
            <div className="p-2.5 border-t border-[#E4E4E7] space-y-1 bg-[#F4F4F6]">
              <button
                type="button"
                onClick={toggleDarkMode}
                title={effectiveCollapsed ? (isDark ? 'ნათელი თემა' : 'მუქი თემა (Obsidian)') : undefined}
                className={`w-full flex items-center gap-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer text-[#3F3F46] hover:bg-white hover:text-[#0B0719] ${
                  effectiveCollapsed ? 'justify-center px-2 py-2' : 'px-3 py-2'
                }`}
              >
                {isDark ? (
                  <Sun className="w-4 h-4 shrink-0 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 shrink-0 text-[#6C2BFF]" />
                )}
                {!effectiveCollapsed && <span>{isDark ? 'ნათელი თემა' : 'მუქი თემა'}</span>}
              </button>

              <button
                type="button"
                onClick={() => handleNav('settings')}
                title={effectiveCollapsed ? 'პარამეტრები' : undefined}
                className={`w-full flex items-center gap-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer ${
                  effectiveCollapsed ? 'justify-center px-2 py-2' : 'px-3 py-2'
                } ${
                  activePage === 'settings'
                    ? 'bg-white text-[#6C2BFF] shadow-xs'
                    : 'text-[#3F3F46] hover:bg-white hover:text-[#0B0719]'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                {!effectiveCollapsed && <span>პარამეტრები</span>}
              </button>

              <div
                className={`flex items-center gap-2.5 rounded-xl bg-white border border-[#E4E4E7] ${
                  effectiveCollapsed ? 'p-1.5 justify-center' : 'p-2'
                }`}
              >
                <UnarAvatarFrame
                  level={userLevel}
                  size={36}
                  src={currentUser?.avatarUrl ? resolveBackendUrl(currentUser.avatarUrl) : ''}
                  name={currentUser?.fullName || currentUser?.name || ''}
                  isPro={Boolean(currentUser?.isSubscribed || currentUser?.hasActiveOrganizationAccess)}
                />
                {!effectiveCollapsed && (
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#0B0719] truncate">
                      {currentUser?.fullName || currentUser?.name || 'მომხმარებელი'}
                    </div>
                    <div className="text-[10px] font-medium text-[#71717A] truncate">
                      {frameMeta?.name || currentUser?.role || 'სტუდენტი'}
                    </div>
                  </div>
                )}
                {!effectiveCollapsed && (
                  <button
                    type="button"
                    onClick={onLogout}
                    title="გასვლა"
                    className="p-1.5 rounded-lg text-[#71717A] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Scrollable Workspace Content */}
        <main className="flex-1 min-w-0 h-full overflow-y-auto bg-[#FAFAFB] desktop-scroll-area">
          {children}
        </main>
      </div>

      {/* Ctrl+K Command Palette Modal */}
      {commandOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-4"
          onClick={() => setCommandOpen(false)}
        >
          <div
            className="w-full max-w-[560px] bg-white rounded-2xl shadow-2xl border border-[#E4E4E7] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#E4E4E7]">
              <Search className="w-4 h-4 text-[#71717A] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="მოძებნე კურსი ან გადადი გვერდზე..."
                className="flex-1 text-sm bg-transparent outline-none text-[#0B0719] placeholder:text-[#71717A]"
              />
              {searching && <Loader2 className="w-4 h-4 text-[#6C2BFF] animate-spin" />}
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="p-1 rounded-lg text-[#71717A] hover:bg-[#F4F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[380px] overflow-y-auto p-2 space-y-2">
              {searchResults.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                    კურსები
                  </div>
                  {searchResults.map((course) => (
                    <button
                      key={course.id || course.courseId}
                      type="button"
                      onClick={() => handleNav('course-detail', course)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-[#F4F4F6] text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Sparkles className="w-4 h-4 text-[#6C2BFF] shrink-0" />
                        <span className="text-xs font-semibold text-[#0B0719] truncate">{course.title}</span>
                      </div>
                      <span className="text-[11px] text-[#71717A] shrink-0">გახსნა →</span>
                    </button>
                  ))}
                </div>
              )}

              <div>
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                  სწრაფი ნავიგაცია
                </div>
                {filteredQuickCommands.map((cmd) => {
                  const Icon = cmd.icon;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onClick={() => handleNav(cmd.id)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#F4F4F6] text-left text-xs font-semibold text-[#27272A] transition-colors cursor-pointer"
                    >
                      <Icon className="w-4 h-4 text-[#6C2BFF]" />
                      <span>{cmd.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1 border-t border-[#F4F4F6]">
                <button
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    openDesktopExternal('https://unarai.com');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#F4F4F6] text-xs font-medium text-[#71717A] cursor-pointer"
                >
                  <span>ვებსაიტის გახსნა ბრაუზერში (unarai.com)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
