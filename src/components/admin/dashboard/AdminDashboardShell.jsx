import React from 'react';
import {
  Shield,
  ExternalLink,
  RefreshCw,
  X,
  UserPlus,
  Menu,
  ChevronRight,
  Database,
} from 'lucide-react';
import { getSwaggerUrl } from '../../../services/api';

export function AdminDashboardShell({
  adminSections,
  currentSection,
  activeTab,
  setActiveTab,
  activeTabMeta,
  mobileMenuOpen,
  setMobileMenuOpen,
  refreshing,
  onRefresh,
  onOpenCreateInstructor,
  stats,
  currentUser,
  children,
}) {
  const CurrentTabIcon = activeTabMeta.icon;

  return (
    <div className="pt-24 pb-24 bg-[#FAFAFB] min-h-screen overflow-x-hidden">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 w-full min-w-0">

        {/* Mobile Header / Quick Switcher Bar (< lg) */}
        <div className="lg:hidden mb-6 bg-white p-4 rounded-[22px] border border-[#E2E8F0] shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-unar-navy transition-all shrink-0"
              aria-label="მენიუს გახსნა"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-unar-navy text-unar-teal flex items-center justify-center font-black text-sm shrink-0">
                <CurrentTabIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{activeTabMeta.category}</p>
                <h2 className="text-xs sm:text-sm font-bold text-unar-navy truncate">{activeTabMeta.title}</h2>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentSection.id === 'users_section' && (
              <button
                onClick={onOpenCreateInstructor}
                className="p-2.5 rounded-xl bg-unar-teal text-white hover:bg-[#6D28D9] transition-all shadow-sm"
                title="+ ახალი ინსტრუქტორი"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onRefresh}
              disabled={refreshing}
              className="p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-unar-navy transition-all disabled:opacity-50"
              title="განახლება"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Mobile Slide-Out Drawer / Backdrop (< lg) */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-80 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col z-10 p-5 overflow-y-auto">
              <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0] mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-unar-navy text-unar-teal flex items-center justify-center font-black">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-poppins font-black text-sm text-unar-navy">UnarAi Admin Center</h3>
                    <p className="text-[10px] font-semibold text-slate-400">სუპერ ადმინისტრატორი</p>
                  </div>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Navigation list in drawer (7 Clean Sections) */}
              <nav className="space-y-1.5 flex-1">
                {adminSections.map((sec) => {
                  const Icon = sec.icon;
                  const isSectionActive = currentSection.id === sec.id;
                  return (
                    <button
                      key={sec.id}
                      onClick={() => {
                        setActiveTab(sec.defaultTab);
                        setMobileMenuOpen(false);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`w-full px-3.5 py-3 rounded-xl text-xs font-bold flex items-center justify-between transition-all ${
                        isSectionActive
                          ? 'bg-unar-navy text-white shadow-sm border-l-4 border-unar-teal'
                          : 'text-slate-600 hover:text-unar-navy hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${isSectionActive ? 'text-unar-teal' : 'text-slate-400'}`} />
                        <span className="truncate">{sec.label}</span>
                      </div>
                      {sec.alertCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white animate-pulse shrink-0">
                          {sec.alertCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="pt-4 mt-4 border-t border-[#E2E8F0] text-[11px] text-slate-400">
                🟢 სერვერი: 200 OK ({stats?.dbEngine || 'DB'})
              </div>
            </div>
          </div>
        )}

        {/* Main 2-Column Dashboard Layout */}
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-stretch lg:items-start w-full min-w-0">

          {/* Desktop Left Sidebar (Sticky w-72 — Fits Comfortably Without Scrollbar) */}
          <aside className="hidden lg:block w-72 shrink-0 sticky top-24 self-start">
            <div className="bg-white rounded-[26px] border border-[#E2E8F0] shadow-sm p-4 flex flex-col justify-between">

              <div>
                {/* Brand Header */}
                <div className="p-3.5 mb-4 rounded-2xl bg-gradient-to-br from-unar-navy via-slate-900 to-unar-navy text-white shadow-md">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-md text-unar-teal flex items-center justify-center font-black shrink-0">
                      <Shield className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">სუპერ ადმინი</span>
                      </div>
                      <h2 className="font-poppins font-black text-sm text-white truncate">
                        UnarAi Admin Center
                      </h2>
                    </div>
                  </div>
                </div>

                {/* Clean 7-Item Primary Sidebar Navigation */}
                <nav className="space-y-1.5">
                  {adminSections.map((sec) => {
                    const Icon = sec.icon;
                    const isSectionActive = currentSection.id === sec.id;
                    return (
                      <button
                        key={sec.id}
                        onClick={() => {
                          if (!isSectionActive) {
                            setActiveTab(sec.defaultTab);
                          }
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={`w-full px-3.5 py-3 rounded-xl text-[13px] font-bold flex items-center justify-between transition-all cursor-pointer group ${
                          isSectionActive
                            ? 'bg-unar-navy text-white shadow-sm border-l-4 border-unar-teal'
                            : 'text-slate-600 hover:text-unar-navy hover:bg-slate-100/80'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-110 ${
                            isSectionActive ? 'text-unar-teal' : 'text-slate-400 group-hover:text-unar-navy'
                          }`} />
                          <span className="whitespace-nowrap">{sec.label}</span>
                        </div>
                        {sec.alertCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 bg-amber-500 text-white animate-pulse">
                            {sec.alertCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Sidebar Footer: Compact Server Health */}
              <div className="mt-5 pt-4 border-t border-[#E2E8F0] space-y-2">
                <div className="p-3 rounded-xl bg-[#F4F4F6] border border-slate-100 flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="font-bold text-slate-700">სერვერი: 200 OK</span>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-500">{stats?.dbEngine || 'DB Live'}</span>
                </div>

                <div className="px-2 py-1 flex items-center justify-between text-[10px] text-slate-400">
                  <span className="truncate">{currentUser?.email || 'datiglonti@gmail.com'}</span>
                  <span className="font-bold text-unar-teal">Admin</span>
                </div>
              </div>

            </div>
          </aside>

          {/* Right Main Content Area (w-full on mobile, flex-1 on lg+) */}
          <main className="w-full max-w-full lg:flex-1 min-w-0 space-y-6">

            {/* Top Workspace Header Bar + Integrated Sub-Tabs */}
            <div className="bg-white p-4 sm:p-6 md:p-7 rounded-2xl sm:rounded-[26px] border border-[#E2E8F0] shadow-sm space-y-4 sm:space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-wider">
                    <span className="text-slate-400">ადმინ პანელი</span>
                    <ChevronRight className="w-3 h-3 text-slate-300" />
                    <span className={currentSection.subTabs.length > 0 ? 'text-slate-500' : 'text-unar-teal font-extrabold'}>
                      {currentSection.label}
                    </span>
                    {currentSection.subTabs.length > 0 && (
                      <>
                        <ChevronRight className="w-3 h-3 text-slate-300" />
                        <span className="text-unar-teal font-extrabold">{activeTabMeta.title}</span>
                      </>
                    )}
                  </div>
                  <h1 className="font-poppins font-black text-xl sm:text-2xl md:text-3xl text-unar-navy flex items-center gap-2.5 sm:gap-3">
                    <CurrentTabIcon className="w-6 h-6 sm:w-7 sm:h-7 text-unar-teal shrink-0" />
                    <span className="break-words">{activeTabMeta.title}</span>
                  </h1>
                  <p className="text-xs sm:text-sm text-unar-gray max-w-2xl">
                    {activeTabMeta.description}
                  </p>
                </div>

                {/* Contextual Action Toolbar (No Irrelevant Buttons!) */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {currentSection.id === 'users_section' && (
                    <button
                      onClick={onOpenCreateInstructor}
                      className="px-5 py-2.5 rounded-full font-bold text-xs bg-unar-teal text-white hover:bg-[#6D28D9] transition-all shadow-md flex items-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>+ ახალი ინსტრუქტორი</span>
                    </button>
                  )}

                  {currentSection.id === 'system_section' && (
                    <a
                      href={getSwaggerUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-full font-bold text-xs bg-slate-900 text-white hover:bg-slate-800 transition-all shadow-sm flex items-center gap-2"
                    >
                      <Database className="w-3.5 h-3.5 text-unar-teal" />
                      <span>API Swagger</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  <button
                    onClick={onRefresh}
                    disabled={refreshing}
                    className="px-4 py-2.5 rounded-full font-bold text-xs bg-[#F4F4F6] text-unar-navy hover:bg-[#E4E4E9] transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                    title="სერვერის მონაცემების განახლება"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-[#6D28D9] ${refreshing ? 'animate-spin' : ''}`} />
                    <span>განახლება</span>
                  </button>
                </div>
              </div>

              {/* Clean Segmented Sub-Tab Strip when current section has multiple views */}
              {currentSection.subTabs.length > 0 && (
                <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center gap-2">
                  {currentSection.subTabs.map((sub) => {
                    const SubIcon = sub.icon;
                    const isSubActive = activeTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setActiveTab(sub.id)}
                        className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                          isSubActive
                            ? 'bg-[#6D28D9] text-white shadow-sm'
                            : 'bg-[#F8FAFC] text-slate-600 hover:text-unar-navy hover:bg-[#F4F4F6] border border-[#E2E8F0]'
                        }`}
                      >
                        <SubIcon className={`w-3.5 h-3.5 shrink-0 ${isSubActive ? 'text-white' : 'text-[#6D28D9]'}`} />
                        <span>{sub.label}</span>
                        {sub.count !== null && sub.count !== undefined && (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            sub.alert
                              ? 'bg-amber-500 text-white'
                              : isSubActive
                              ? 'bg-white/20 text-white'
                              : 'bg-white border border-[#E2E8F0] text-slate-600'
                          }`}>
                            {sub.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {children}

          </main>
        </div>

      </div>
    </div>
  );
}
