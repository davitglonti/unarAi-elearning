import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown, BookOpen, CreditCard, LogOut,
  LayoutDashboard, Shield, Sparkles, Building2, Settings, Trophy, Crown, Mic, FileText
} from 'lucide-react';
import { api, resolveBackendUrl } from '../../services/api';
import { UnarAvatarFrame, getAvatarFrameMeta } from '../UnarAvatarFrame';
import { useUserLevel } from '../../hooks/useUserLevel';

/**
 * Shared user account pill + dropdown menu used consistently across Navbar and CoursePlayerPage.
 */
export default function UserAccountMenu({
  currentUser,
  activePage = '',
  setActivePage,
  onLogout,
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);
  const userLevel = useUserLevel(currentUser);
  const frameMeta = getAvatarFrameMeta(userLevel);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!currentUser) return null;

  const handleNavClick = (pageId) => {
    setOpen(false);
    if (setActivePage) {
      setActivePage(pageId);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogoutClick = () => {
    setOpen(false);
    if (onLogout) {
      onLogout();
    } else {
      api.auth.logout();
      if (setActivePage) setActivePage('home');
    }
  };

  const avatarSrc = currentUser.avatarUrl
    ? resolveBackendUrl(currentUser.avatarUrl)
    : '/assets/testimonial_avatar.png';

  const rawName = (currentUser.fullName || '').trim();
  const displayName = rawName.includes('@') ? rawName.split('@')[0] : (rawName || 'მომხმარებელი');
  const roleLabel =
    currentUser.role === 'Admin'
      ? 'ადმინი'
      : currentUser.role === 'Instructor'
        ? 'ინსტრუქტორი'
        : 'სტუდენტი';

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center rounded-full bg-white/90 border border-gray-200/90 hover:border-[#7C3AED]/50 shadow-sm hover:shadow transition-all focus:outline-none group cursor-pointer ${
          compact ? 'p-1' : 'gap-3 p-1 sm:p-1.5 sm:pr-3'
        }`}
      >
        <div className="relative shrink-0 mx-0.5">
          <UnarAvatarFrame
            level={userLevel}
            size={34}
            src={currentUser.avatarUrl ? avatarSrc : ''}
            name={currentUser.fullName}
            showBadge={true}
            isPro={Boolean(currentUser.isSubscribed || currentUser.hasActiveOrganizationAccess)}
          />
        </div>
        {!compact && (
          <>
            <div className="text-left hidden sm:block">
              <div className="text-xs font-bold text-unar-navy leading-tight truncate max-w-[140px]">
                {displayName}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-unar-gray font-semibold">
                  {roleLabel}
                </span>
                {currentUser.isSubscribed && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#F4F4F6] border border-[#DDD6FE] text-[#6D28D9] text-[9px] font-bold uppercase tracking-wide">
                    <Crown className="w-2.5 h-2.5 text-[#7C3AED]" />
                    <span>PRO</span>
                  </span>
                )}
                {currentUser.hasActiveOrganizationAccess && (
                  <span
                    title={currentUser.activeOrganizationName || 'კორპორატიული წვდომა'}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#F4F4F6] border border-[#E2E8F0] text-[#464555] text-[9px] font-bold uppercase tracking-wide"
                  >
                    <Building2 className="w-2.5 h-2.5 text-[#6D28D9]" />
                    <span>B2B</span>
                  </span>
                )}
              </div>
            </div>
            <ChevronDown
              className={`hidden sm:block w-4 h-4 text-unar-gray group-hover:text-unar-navy transition-transform duration-200 ${
                open ? 'rotate-180' : ''
              }`}
            />
          </>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="px-4 py-3 border-b border-gray-100">
            <p className="text-xs text-unar-gray font-medium">შესული ხართ როგორც</p>
            <p className="text-sm font-bold text-unar-navy truncate">{currentUser.fullName}</p>
            <p className="text-xs text-unar-gray truncate">{currentUser.email}</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span
                className="px-2 py-0.5 rounded-full text-white text-[10px] font-bold shadow-2xs"
                style={{ background: frameMeta.badgeBg }}
              >
                დონე {userLevel} · {frameMeta.name}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-unar-teal-light text-unar-teal text-[10px] font-bold uppercase">
                {currentUser.role}
              </span>
              {currentUser.isSubscribed && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#0B0719] via-[#271252] to-[#B45309] border border-amber-400/70 text-amber-200 text-[10px] font-black uppercase tracking-wide shadow-2xs">
                  <Crown className="w-3 h-3 text-amber-300 fill-amber-300" />
                  <span>PRO ALL-ACCESS</span>
                </span>
              )}
              {currentUser.hasActiveOrganizationAccess && (
                <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#0B0719] via-[#271252] to-[#B45309] border border-amber-400/70 text-amber-200 text-[10px] font-black inline-flex items-center gap-1 max-w-full shadow-2xs">
                  <Building2 className="w-3 h-3 text-amber-300 shrink-0" />
                  <span className="truncate">
                    {currentUser.activeOrganizationName || 'კორპორატიული'}
                  </span>
                </span>
              )}
            </div>
          </div>

          <div className="py-1">
            {currentUser.role === 'Admin' && (
              <>
                <button
                  type="button"
                  onClick={() => handleNavClick('admin-dashboard')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'admin-dashboard'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <Shield className="w-4 h-4 text-indigo-600" />
                  <span>ადმინ პანელი</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('dashboard')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'dashboard'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-unar-teal" />
                  <span>ჩემი სწავლა</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('achievements')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'achievements'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>მიღწევები &amp; XP</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('hire')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'hire'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <Mic className="w-4 h-4 text-violet-600" />
                  <span>UnarHire · AI ინტერვიუ</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('cv')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'cv'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>ჩემი CV &amp; ვაკანსიები</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('courses')}
                  className="w-full px-4 py-2 text-left text-sm text-unar-navy hover:bg-gray-50 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-unar-teal" />
                  <span>კურსების კატალოგი</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('instructor-dashboard')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'instructor-dashboard'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  <span>ინსტრუქტორის სტუდია</span>
                </button>
              </>
            )}

            {currentUser.role === 'Instructor' && (
              <>
                <button
                  type="button"
                  onClick={() => handleNavClick('instructor-dashboard')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'instructor-dashboard'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  <span>ინსტრუქტორის სტუდია</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('dashboard')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'dashboard'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-unar-teal" />
                  <span>ჩემი სწავლა</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('achievements')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'achievements'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>მიღწევები &amp; XP</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('hire')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'hire'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <Mic className="w-4 h-4 text-violet-600" />
                  <span>UnarHire · AI ინტერვიუ</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('cv')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'cv'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>ჩემი CV &amp; ვაკანსიები</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('courses')}
                  className="w-full px-4 py-2 text-left text-sm text-unar-navy hover:bg-gray-50 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-unar-teal" />
                  <span>კურსების კატალოგი</span>
                </button>
              </>
            )}

            {currentUser.role === 'Student' && (
              <>
                <button
                  type="button"
                  onClick={() => handleNavClick('dashboard')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'dashboard'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-unar-teal" />
                  <span>ჩემი სწავლა</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('achievements')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'achievements'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>მიღწევები &amp; XP</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('hire')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'hire'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <Mic className="w-4 h-4 text-violet-600" />
                  <span>UnarHire · AI ინტერვიუ</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('cv')}
                  className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                    activePage === 'cv'
                      ? 'bg-unar-teal-light text-unar-teal font-semibold'
                      : 'text-unar-navy hover:bg-gray-50'
                  }`}
                >
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>ჩემი CV &amp; ვაკანსიები</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('courses')}
                  className="w-full px-4 py-2 text-left text-sm text-unar-navy hover:bg-gray-50 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-unar-cyan" />
                  <span>კურსების დათვალიერება</span>
                </button>

                {!currentUser?.hasActiveOrganizationAccess && (
                  <button
                    type="button"
                    onClick={() => handleNavClick('membership')}
                    className="w-full px-4 py-2 text-left text-sm text-unar-navy hover:bg-gray-50 flex items-center gap-3 transition-colors cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4 text-unar-orange" />
                    <span>გამოწერა და გადახდა</span>
                  </button>
                )}
              </>
            )}

            {currentUser.isOrgAdmin && (
              <button
                type="button"
                onClick={() => handleNavClick('company-dashboard')}
                className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                  activePage === 'company-dashboard'
                    ? 'bg-unar-teal-light text-unar-teal font-semibold'
                    : 'text-unar-navy hover:bg-gray-50'
                }`}
              >
                <Building2 className="w-4 h-4 text-indigo-600" />
                <span>კომპანიის პანელი</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNavClick('settings')}
              className={`w-full px-4 py-2 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                activePage === 'settings'
                  ? 'bg-unar-teal-light text-unar-teal font-semibold'
                  : 'text-unar-navy hover:bg-gray-50'
              }`}
            >
              <Settings className="w-4 h-4 text-[#7C3AED]" />
              <span>სეთინგები</span>
            </button>

            {compact && (
              <div className="mt-1 pt-1 border-t border-gray-100">
                {[
                  { id: 'courses', label: 'კურსები' },
                  { id: 'membership', label: 'გამოწერა' },
                  { id: 'partners', label: 'პარტნიორები' },
                  { id: 'blog', label: 'ბლოგი' },
                ].map((navItem) => (
                  <button
                    key={navItem.id}
                    type="button"
                    onClick={() => handleNavClick(navItem.id)}
                    className={`w-full px-4 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                      activePage === navItem.id
                        ? 'text-unar-teal bg-unar-teal-light/60'
                        : 'text-unar-gray hover:text-unar-navy hover:bg-gray-50'
                    }`}
                  >
                    {navItem.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pt-1 border-t border-gray-100">
            <button
              type="button"
              onClick={handleLogoutClick}
              className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-3 transition-colors font-medium cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-red-500" />
              <span>გამოსვლა</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
