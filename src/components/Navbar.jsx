import React, { useState, useRef, useEffect } from 'react';
import {
  Menu, X, ChevronDown, BookOpen, Sparkles, Building2, Settings, Search, Loader2, Handshake, Crown, Smartphone, Sun, Moon
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useTheme } from '../context/ThemeContext';
import { api, resolveBackendUrl } from '../services/api';
import BrandLogo from './common/BrandLogo';
import NotificationBell from './common/NotificationBell';
import UserAccountMenu from './common/UserAccountMenu';
import { UnarAvatarFrame, getAvatarFrameMeta } from './UnarAvatarFrame';
import { useUserLevel } from '../hooks/useUserLevel';

export default function Navbar({
  activePage,
  setActivePage,
  openAuthModal,
  isScrolled,
  currentUser,
  onLogout
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef(null);
  const searchBoxRef = useRef(null);
  const { settings } = useSettings();
  const { isDark, toggleDarkMode } = useTheme();
  const userLevel = useUserLevel(currentUser);
  const frameMeta = getAvatarFrameMeta(userLevel);

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target)) {
        setMoreMenuOpen(false);
      }
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced live course search
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      api.courses
        .getAll({ search: q, pageSize: 5 })
        .then((res) => {
          if (cancelled) return;
          const items = Array.isArray(res) ? res : (res?.items || []);
          setSearchResults(items.slice(0, 5));
          setSearchOpen(true);
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const submitGlobalSearch = (e) => {
    e?.preventDefault?.();
    const q = searchQuery.trim();
    try {
      if (q) sessionStorage.setItem('unarai_courses_initial_search', q);
      else sessionStorage.removeItem('unarai_courses_initial_search');
    } catch {}
    window.dispatchEvent(new CustomEvent('unarai-courses-search', { detail: { search: q } }));
    setSearchOpen(false);
    setMobileSearchOpen(false);
    setMobileMenuOpen(false);
    setActivePage('courses');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Role-tailored navigation links (clean 4 primary + structured "More" dropdown)
  const hasFullPlan = Boolean(currentUser?.isSubscribed || currentUser?.hasActiveOrganizationAccess);
  const secondaryLinks = currentUser
    ? [
        { name: 'აპლიკაცია', desc: 'Windows და Android აპი', id: 'download', icon: Smartphone },
        { name: 'ბლოგი', desc: 'სტატიები და სიახლეები', id: 'blog', icon: BookOpen },
        { name: 'პარტნიორები', desc: 'პარტნიორი კომპანიები', id: 'partners', icon: Handshake },
        ...(!hasFullPlan
          ? [{ name: 'ბიზნესისთვის', desc: 'გუნდური ლიცენზიები (B2B)', id: 'business', icon: Building2 }]
          : []),
      ]
    : [
        { name: 'პარტნიორები', desc: 'პარტნიორი კომპანიები', id: 'partners', icon: Handshake },
        { name: 'ბლოგი', desc: 'სტატიები და სიახლეები', id: 'blog', icon: BookOpen },
        { name: 'აპლიკაცია', desc: 'Windows და Android აპი', id: 'download', icon: Smartphone },
      ];

  let navLinks;
  if (currentUser?.role === 'Admin') {
    navLinks = [
      { name: 'ადმინ პანელი', id: 'admin-dashboard' },
      { name: 'ჩემი სწავლა', id: 'dashboard' },
      { name: 'კურსები', id: 'courses' },
      { name: 'UnarHire', id: 'hire', isHireCta: true },
    ];
  } else if (currentUser?.role === 'Instructor') {
    navLinks = [
      { name: 'ინსტრუქტორის სტუდია', id: 'instructor-dashboard' },
      { name: 'ჩემი სწავლა', id: 'dashboard' },
      { name: 'კურსები', id: 'courses' },
      { name: 'UnarHire', id: 'hire', isHireCta: true },
    ];
  } else if (currentUser) {
    // Authenticated Student
    navLinks = [
      { name: 'ჩემი სწავლა', id: 'dashboard' },
      { name: 'კურსები', id: 'courses' },
      { name: 'UnarHire', id: 'hire', isHireCta: true },
      ...(!currentUser?.isOrgAdmin && !hasFullPlan ? [{ name: 'Pro გამოწერა', id: 'membership', isProCta: true }] : []),
    ];
  } else {
    // Guest — focused 4 high-conversion links
    navLinks = [
      { name: 'კურსები', id: 'courses' },
      { name: 'UnarHire', id: 'unarhire-info', isHireCta: true },
      { name: 'გამოწერა', id: 'membership' },
      { name: 'ბიზნესისთვის', id: 'business' },
    ];
  }

  if (currentUser?.isOrgAdmin) {
    navLinks = [...navLinks, { name: 'კომპანიის პანელი', id: 'company-dashboard' }];
  }

  const handleNavClick = (id) => {
    setMobileMenuOpen(false);
    setMoreMenuOpen(false);
    setActivePage(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 h-20 flex items-center backdrop-blur-xl transition-all duration-200 ${
        isScrolled
          ? 'bg-white/95 shadow-[0_4px_20px_rgba(11,7,25,0.06)] border-b border-[#E4E4E7]'
          : 'bg-white/90 border-b border-[#E4E4E7]/80'
      }`}
    >
      <div className="w-full max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 flex items-center justify-between gap-5">
        {/* Left Zone: Brand Logo + Primary Navigation */}
        <div className="flex items-center gap-6 xl:gap-8 min-w-0">
          <button
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 group focus:outline-none cursor-pointer shrink-0"
            aria-label={settings?.siteName || 'UnarAi'}
          >
            <BrandLogo
              variant={isDark ? 'dark' : 'light'}
              size="md"
              customLogoUrl={settings?.logoUrl}
              siteName={settings?.siteName || 'UnarAi'}
            />
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = activePage === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => handleNavClick(link.id)}
                  className={`px-3.5 py-2 rounded-full text-[13px] transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#7C3AED] text-white font-semibold shadow-sm shadow-[#7C3AED]/25'
                      : link.isProCta
                        ? 'bg-[#F5F2FF] text-[#6D28D9] hover:bg-[#EDE9FE] font-bold'
                        : 'text-[#3F3F46] hover:text-[#0B0719] hover:bg-[#F4F4F6] font-semibold'
                  }`}
                >
                  {link.isProCta && <Crown className="w-3.5 h-3.5 text-[#6D28D9]" />}
                  {link.isHireCta && !isActive && <Sparkles className="w-3.5 h-3.5 text-[#7C3AED]" />}
                  <span>{link.name}</span>
                </button>
              );
            })}

            {secondaryLinks.length > 0 && (
              <div className="relative" ref={moreMenuRef}>
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((v) => !v)}
                  className={`px-3.5 py-2 rounded-full text-[13px] font-semibold transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    secondaryLinks.some((s) => s.id === activePage) || moreMenuOpen
                      ? 'bg-[#F4F4F6] text-[#6D28D9]'
                      : 'text-[#3F3F46] hover:text-[#0B0719] hover:bg-[#F4F4F6]'
                  }`}
                >
                  <span>მეტი</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${moreMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {moreMenuOpen && (
                  <div className="absolute left-0 mt-2.5 w-64 bg-white rounded-2xl shadow-[0_12px_40px_rgba(11,7,25,0.12)] border border-[#E4E4E7] p-1.5 z-50">
                    {secondaryLinks.map((sub) => {
                      const SubIcon = sub.icon;
                      const isSubActive = activePage === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => handleNavClick(sub.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-center gap-3 cursor-pointer ${
                            isSubActive
                              ? 'bg-[#F5F2FF] text-[#6D28D9]'
                              : 'text-[#0B0719] hover:bg-[#F4F4F6]'
                          }`}
                        >
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isSubActive
                                ? 'bg-[#7C3AED] text-white'
                                : 'bg-[#F4F4F6] text-[#52525B]'
                            }`}
                          >
                            {SubIcon && <SubIcon className="w-4 h-4" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={`block text-xs leading-tight ${isSubActive ? 'font-bold text-[#6D28D9]' : 'font-semibold text-[#0B0719]'}`}>
                              {sub.name}
                            </span>
                            {sub.desc && (
                              <span className="block text-[11px] text-[#71717A] truncate mt-0.5">
                                {sub.desc}
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </nav>
        </div>

        {/* Right Zone: Search + Action Buttons / User Menu */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {/* Desktop Global Course Search */}
          <div ref={searchBoxRef} className="relative w-[220px] xl:w-[270px]">
            <form onSubmit={submitGlobalSearch} className="relative">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => {
                  if (searchResults.length > 0) setSearchOpen(true);
                }}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="მოძებნე კურსი..."
                className="w-full pl-9 pr-8 py-2 rounded-full bg-[#F4F4F6] border border-transparent hover:border-[#E4E4E7] focus:bg-white focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15 text-[13px] text-[#0B0719] placeholder:text-[#71717A] outline-none transition-all"
              />
              {searching ? (
                <Loader2 className="w-3.5 h-3.5 text-[#7C3AED] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
              ) : searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                    setSearchOpen(false);
                  }}
                  className="text-[#71717A] hover:text-[#0B0719] absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  aria-label="გასუფთავება"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </form>

            {searchOpen && searchQuery.trim().length >= 2 && (
              <div className="absolute right-0 w-[320px] mt-2.5 bg-white rounded-2xl border border-[#E4E4E7] shadow-[0_12px_40px_rgba(11,7,25,0.12)] overflow-hidden z-50">
                {searchResults.length === 0 && !searching ? (
                  <div className="p-4 text-center text-xs text-[#71717A]">
                    კურსი ვერ მოიძებნა — დააჭირეთ Enter სრული ძიებისთვის
                  </div>
                ) : (
                  <div className="divide-y divide-[#F4F4F6]">
                    {searchResults.map((course) => (
                      <button
                        key={course.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery('');
                          setActivePage('course-detail', course);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="w-full p-2.5 hover:bg-[#FAFAFB] flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                      >
                        <img
                          src={course.thumbnailUrl ? resolveBackendUrl(course.thumbnailUrl) : '/assets/explore_row_1.webp'}
                          alt={course.title}
                          className="w-10 h-8 rounded-lg object-cover shrink-0 bg-slate-100"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#0B0719] truncate">{course.title}</p>
                          <p className="text-[10px] text-[#71717A] truncate">
                            {course.instructorName || 'UnarAi'} • {Number(course.price) > 0 ? `₾${course.price}` : 'უფასო'}
                          </p>
                        </div>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={submitGlobalSearch}
                      className="w-full py-2 px-3 bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#6D28D9] text-[11px] font-bold text-center transition-colors cursor-pointer"
                    >
                      ყველა შედეგის ნახვა კატალოგში →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="h-5 w-px bg-[#E4E4E7] mx-0.5" aria-hidden="true" />

          <button
            type="button"
            onClick={toggleDarkMode}
            title={isDark ? 'ნათელი რეჟიმი' : 'მუქი რეჟიმი'}
            aria-label={isDark ? 'ნათელი რეჟიმი' : 'მუქი რეჟიმი'}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#52525B] hover:text-[#0B0719] hover:bg-[#F4F4F6] transition-colors cursor-pointer shrink-0"
          >
            {isDark ? <Sun className="w-[18px] h-[18px] text-amber-400" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          {currentUser && (
            <NotificationBell currentUser={currentUser} setActivePage={setActivePage} />
          )}

          {currentUser ? (
            <UserAccountMenu
              currentUser={currentUser}
              activePage={activePage}
              setActivePage={setActivePage}
              onLogout={onLogout}
            />
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (setActivePage) setActivePage('login');
                  else if (openAuthModal) openAuthModal('login');
                }}
                className="px-4 py-2 rounded-full text-[13px] font-semibold text-[#0B0719] hover:bg-[#F4F4F6] transition-colors whitespace-nowrap cursor-pointer"
              >
                შესვლა
              </button>
              <button
                type="button"
                onClick={() => {
                  if (setActivePage) setActivePage('register');
                  else if (openAuthModal) openAuthModal('register');
                }}
                className="px-5 py-2 rounded-full text-[13px] font-bold bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm shadow-[#7C3AED]/25 transition-all whitespace-nowrap cursor-pointer"
              >
                რეგისტრაცია
              </button>
            </div>
          )}
        </div>

        {/* Mobile Search + Theme + Notification + Menu Toggle */}
        <div className="lg:hidden flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleDarkMode}
            title={isDark ? 'ნათელი რეჟიმი' : 'მუქი რეჟიმი'}
            aria-label={isDark ? 'ნათელი რეჟიმი' : 'მუქი რეჟიმი'}
            className="p-2 rounded-lg text-[#0B0719] hover:bg-[#F4F4F6] transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="p-2 rounded-lg text-unar-navy hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="ძებნა"
          >
            <Search className="w-5 h-5" />
          </button>
          {currentUser ? (
            <>
              <NotificationBell currentUser={currentUser} setActivePage={setActivePage} />
              <UserAccountMenu
                currentUser={currentUser}
                activePage={activePage}
                setActivePage={setActivePage}
                onLogout={onLogout}
                compact
              />
            </>
          ) : (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-[#0B0719] hover:bg-[#F4F4F6] transition-colors cursor-pointer"
              aria-label="მენიუ"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Search Bar */}
      {mobileSearchOpen && (
        <div className="lg:hidden fixed top-20 left-0 right-0 z-50 bg-white border-b border-[#E2E8F0] px-4 py-3 shadow-lg">
          <form onSubmit={submitGlobalSearch} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#777587] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="მოძებნე კურსი..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F4F4F6] border border-[#E2E8F0] text-sm text-[#0B0719] outline-none focus:border-[#7C3AED]"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              ძებნა
            </button>
          </form>
        </div>
      )}

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden fixed inset-0 top-20 bg-[#0B0719]/35 backdrop-blur-xs z-40"
        />
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed top-20 left-0 right-0 max-h-[calc(100vh-5rem)] overflow-y-auto z-50 bg-white/95 backdrop-blur-xl border-b border-[#E2E8F0] px-5 py-5 space-y-4 shadow-2xl">
          {currentUser && (
            <div className="p-3.5 bg-[#F4F4F6] border border-[#E2E8F0] rounded-xl flex items-center gap-4 mb-2">
              <div className="shrink-0 pl-1">
                <UnarAvatarFrame
                  level={userLevel}
                  size={42}
                  src={currentUser.avatarUrl ? resolveBackendUrl(currentUser.avatarUrl) : ''}
                  name={currentUser.fullName}
                  showBadge={true}
                  isPro={Boolean(currentUser.isSubscribed || currentUser.hasActiveOrganizationAccess)}
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-[#0B0719] truncate">{currentUser.fullName}</p>
                <p className="text-xs text-[#464555] truncate">{currentUser.email}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <span
                    className="px-2 py-0.5 rounded-full text-white text-[10px] font-bold"
                    style={{ background: frameMeta.badgeBg }}
                  >
                    დონე {userLevel} · {frameMeta.name}
                  </span>
                  {currentUser.isSubscribed && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F4F4F6] border border-[#DDD6FE] text-[#6D28D9] text-[10px] font-bold uppercase tracking-wide">
                      <Crown className="w-2.5 h-2.5 text-[#7C3AED]" />
                      <span>PRO</span>
                    </span>
                  )}
                  <span className="text-[10px] font-bold text-[#7C3AED]">
                    {currentUser.role === 'Admin' ? 'ადმინი' : currentUser.role === 'Instructor' ? 'ინსტრუქტორი' : 'სტუდენტი'}
                  </span>
                  {currentUser.hasActiveOrganizationAccess && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F4F4F6] text-[#464555] border border-[#E2E8F0] text-[10px] font-bold inline-flex items-center gap-1">
                      <Building2 className="w-2.5 h-2.5 text-[#6D28D9]" />
                      <span className="truncate max-w-[140px]">
                        {currentUser.activeOrganizationName || 'B2B'}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            {[...navLinks, ...secondaryLinks].map((link) => (
              <button
                key={link.id}
                onClick={() => handleNavClick(link.id)}
                className={`text-left text-sm py-3 px-3.5 rounded-xl font-semibold transition-colors ${
                  activePage === link.id
                    ? 'bg-[#7C3AED] text-white shadow-sm'
                    : 'text-[#464555] hover:text-[#0B0719] hover:bg-[#F4F4F6]'
                }`}
              >
                {link.name}
              </button>
            ))}

            {currentUser && currentUser.role === 'Admin' && (
              <button
                onClick={() => handleNavClick('instructor-dashboard')}
                className={`text-left text-sm py-3 px-3.5 rounded-xl font-semibold transition-colors ${
                  activePage === 'instructor-dashboard'
                    ? 'bg-[#7C3AED] text-white shadow-sm'
                    : 'text-[#464555] hover:text-[#0B0719] hover:bg-[#F4F4F6]'
                }`}
              >
                ინსტრუქტორის სტუდია
              </button>
            )}

            {currentUser && (
              <button
                onClick={() => handleNavClick('settings')}
                className={`text-left text-sm py-3 px-3.5 rounded-xl font-semibold transition-colors flex items-center gap-2.5 ${
                  activePage === 'settings'
                    ? 'bg-[#7C3AED] text-white shadow-sm'
                    : 'text-[#464555] hover:text-[#0B0719] hover:bg-[#F4F4F6]'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span>სეთინგები</span>
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col gap-2.5">
            {currentUser ? (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout();
                }}
                className="w-full py-3 rounded-xl font-semibold text-sm bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors"
              >
                გამოსვლა
              </button>
            ) : (
              <>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (setActivePage) setActivePage('login');
                    else if (openAuthModal) openAuthModal('login');
                  }}
                  className="w-full py-3 rounded-xl font-semibold text-sm bg-[#F4F4F6] text-[#0B0719] hover:bg-[#EEEEF2] transition-colors"
                >
                  შესვლა
                </button>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (setActivePage) setActivePage('register');
                    else if (openAuthModal) openAuthModal('register');
                  }}
                  className="w-full py-3 rounded-xl font-semibold text-sm bg-[#7C3AED] text-white hover:bg-[#6D28D9] transition-colors shadow-sm"
                >
                  რეგისტრაცია
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}