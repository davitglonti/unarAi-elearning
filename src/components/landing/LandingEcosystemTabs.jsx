import React, { useState } from 'react';
import { Award, Briefcase, Gamepad2, Sparkles } from 'lucide-react';
import { LandingAiStudioSection } from './LandingAiStudioSection';
import LandingMiniGameSection from './LandingMiniGameSection';
import LandingUnarHireSection from './LandingUnarHireSection';
import LandingTracksAndCertSection from './LandingTracksAndCertSection';

const ECOSYSTEM_TABS = [
  {
    id: 'ai-studio',
    label: 'AI სტუდია',
    hint: 'პერსონალური მენტორი',
    icon: Sparkles,
    accent: 'from-[#7C3AED] to-[#4F46E5]',
  },
  {
    id: 'mini-games',
    label: 'მინი-თამაშები',
    hint: '30 წამში პრაქტიკა',
    icon: Gamepad2,
    accent: 'from-[#10B981] to-[#059669]',
  },
  {
    id: 'unarhire',
    label: 'UnarHire',
    hint: 'AI ხმოვანი ინტერვიუ',
    icon: Briefcase,
    accent: 'from-[#8B5CF6] to-[#EC4899]',
  },
  {
    id: 'tracks',
    label: 'ტრეკები & QR',
    hint: 'კარიერული გზა',
    icon: Award,
    accent: 'from-[#F59E0B] to-[#EA580C]',
  },
];

/**
 * Consolidates the 4 heavy feature showcase sections into a single compact
 * tabbed hub on the landing page, eliminating scroll fatigue while keeping
 * every interactive showcase intact.
 */
export default function LandingEcosystemTabs({
  isLoggedIn,
  aiStudioCmsConfig,
  onAiPrimaryAction,
  onExploreCourses,
  onOpenAuth,
  onOpenHire,
  onOpenTracks,
  onOpenTrack,
}) {
  const [activeTab, setActiveTab] = useState('ai-studio');

  return (
    <section
      id="ecosystem"
      className="w-full pt-14 lg:pt-20 pb-2 bg-[#FAFAFB] border-t border-[#E2E8F0]/70"
    >
      <div className="max-w-[1640px] mx-auto px-6 lg:px-12">
        {/* Compact Section Header */}
        <div className="flex flex-col items-center text-center max-w-2xl mx-auto mb-7">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/10 border border-[#7C3AED]/20 text-[#6D28D9] text-[11px] font-bold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            UnarAi ეკოსისტემა
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0B0719] tracking-tight">
            ყველაფერი ერთ პლატფორმაზე
          </h2>
          <p className="text-sm sm:text-base text-[#464555] mt-2 leading-relaxed">
            აირჩიე მიმართულება და გაიცანი UnarAi-ს ინტერაქტიული ინსტრუმენტები
          </p>
        </div>

        {/* Modern Segmented Tabs */}
        <div className="flex justify-center mb-2">
          <div
            role="tablist"
            aria-label="UnarAi ეკოსისტემის სექციები"
            className="inline-flex items-center gap-1.5 p-1.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm overflow-x-auto max-w-full"
          >
            {ECOSYSTEM_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl text-left transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? `bg-gradient-to-r ${tab.accent} text-white shadow-md`
                      : 'text-[#464555] hover:bg-[#F4F4F6] hover:text-[#0B0719]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="flex flex-col leading-tight">
                    <span className="text-xs sm:text-[13px] font-bold">{tab.label}</span>
                    <span
                      className={`hidden sm:block text-[10px] font-medium ${
                        isActive ? 'text-white/85' : 'text-[#737280]'
                      }`}
                    >
                      {tab.hint}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Showcase Panel */}
      <div role="tabpanel" className="w-full">
        {activeTab === 'ai-studio' && (
          <LandingAiStudioSection
            isLoggedIn={isLoggedIn}
            cmsConfig={aiStudioCmsConfig}
            onPrimaryAction={onAiPrimaryAction}
            onExploreCourses={onExploreCourses}
          />
        )}

        {activeTab === 'mini-games' && (
          <LandingMiniGameSection
            isLoggedIn={isLoggedIn}
            onOpenAuth={onOpenAuth}
            onOpenCourses={onExploreCourses}
          />
        )}

        {activeTab === 'unarhire' && (
          <LandingUnarHireSection
            isLoggedIn={isLoggedIn}
            onOpenHire={onOpenHire}
            onOpenAuth={onOpenAuth}
          />
        )}

        {activeTab === 'tracks' && (
          <LandingTracksAndCertSection
            onOpenTracks={onOpenTracks}
            onOpenTrack={onOpenTrack}
          />
        )}
      </div>
    </section>
  );
}
