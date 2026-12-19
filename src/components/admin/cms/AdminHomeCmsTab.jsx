import React from 'react';
import {
  Layers, Layout, ExternalLink, RotateCcw,
  Save, Home, HelpCircle, MessageSquare,
  Sparkles, Users
} from 'lucide-react';
import { HeroSection, StatsSection, CloudSoftwareSection } from './homeCms/HeroAndCloudSections';
import {
  WhatIsUnarAiSection,
  ClassroomSection,
  FeaturesSection,
  NewsSection,
} from './homeCms/PlatformOverviewSections';
import { TestimonialsSection } from './homeCms/TestimonialsSection';
import { LearningPathsSection } from './homeCms/LearningPathsSection';
import { MentorsSection } from './homeCms/MentorsSection';
import { FaqSection } from './homeCms/FaqSection';
import { AiStudioSection } from './homeCms/AiStudioSection';

const HOME_CMS_SECTIONS = [
  { id: 'hero', label: '1. Hero ბანერი', icon: Home },
  { id: 'learningPaths', label: '2. მიმართულებები', icon: Layers },
  { id: 'mentors', label: '3. ინსტრუქტორები', icon: Users },
  { id: 'testimonials', label: '4. შეფასებები', icon: MessageSquare },
  { id: 'faq', label: '5. FAQ კითხვები', icon: HelpCircle },
  { id: 'aiStudio', label: '6. AI სასწავლო სტუდია', icon: Sparkles },
];

export function AdminHomeCmsTab({
  homeCmsForm,
  savingHomeCms,
  cmsSection,
  setCmsSection,
  handleSaveHomeCms,
  handleResetHomeCms,
  updateNestedCms,
  updateDeepCms,
  updateArrayCms,
  updateBulletCms,
  setActivePage,
}) {
  return (
    <div className="space-y-8">
      <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-6">
        
        {/* Top Controls Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-6">
          <div>
            <h3 className="font-poppins font-bold text-xl text-unar-navy flex items-center gap-2">
              <Layout className="w-5 h-5 text-unar-teal" />
              <span>მთავარი გვერდის მართვა (Landing Page CMS)</span>
            </h3>
            <p className="text-xs text-unar-gray mt-1">
              მართეთ Landing Page-ის ყველა სექცია, სათაური, ტექსტი, ღილაკი, სტატისტიკა და ილუსტრაცია ერთ სივრცეში. ცვლილებები მომენტალურად აისახება საიტზე.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setActivePage && setActivePage('home')}
              className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-unar-navy font-bold text-xs transition-all flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-unar-teal" />
              <span>მთავარი გვერდის ნახვა</span>
            </button>

            <button
              type="button"
              onClick={handleResetHomeCms}
              className="px-4 py-2.5 rounded-full bg-gray-100 hover:bg-rose-50 hover:text-rose-600 text-gray-600 font-bold text-xs transition-all flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>სტანდარტულზე დაბრუნება</span>
            </button>

            <button
              type="button"
              onClick={handleSaveHomeCms}
              disabled={savingHomeCms}
              className="px-6 py-2.5 rounded-full bg-unar-teal hover:bg-unar-teal-dark text-white font-bold text-xs transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{savingHomeCms ? 'ინახება...' : 'შენახვა და გააქტიურება'}</span>
            </button>
          </div>
        </div>

        {/* Sub-Navigation Pills for Active Home CMS Sections */}
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
          {HOME_CMS_SECTIONS.map(sec => {
            const SecIcon = sec.icon;
            const isCurrent = cmsSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setCmsSection(sec.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all ${
                  isCurrent
                    ? 'bg-unar-teal text-white shadow-sm'
                    : 'bg-[#F4F4F6] text-unar-gray hover:text-unar-navy hover:bg-slate-100 border border-slate-200/60'
                }`}
              >
                <SecIcon className="w-3.5 h-3.5" />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>

        {/* Form Content per Sub-section */}
        <form onSubmit={handleSaveHomeCms} className="space-y-6 pt-2">
          
          {/* 1. HERO SECTION */}
          {cmsSection === 'hero' && (
            <HeroSection homeCmsForm={homeCmsForm} updateNestedCms={updateNestedCms} />
          )}

          {/* 2. SUCCESS STATS SECTION */}
          {cmsSection === 'stats' && (
            <StatsSection
              homeCmsForm={homeCmsForm}
              updateNestedCms={updateNestedCms}
              updateArrayCms={updateArrayCms}
            />
          )}

          {/* 3. CLOUD SOFTWARE SECTION */}
          {cmsSection === 'cloudSoftware' && (
            <CloudSoftwareSection
              homeCmsForm={homeCmsForm}
              updateNestedCms={updateNestedCms}
              updateArrayCms={updateArrayCms}
            />
          )}

          {/* 4. WHAT IS UNARAI SECTION */}
          {cmsSection === 'whatIsUnarAi' && (
            <WhatIsUnarAiSection
              homeCmsForm={homeCmsForm}
              updateNestedCms={updateNestedCms}
              updateDeepCms={updateDeepCms}
            />
          )}

          {/* 5. PHYSICAL CLASSROOM SECTION */}
          {cmsSection === 'classroom' && (
            <ClassroomSection homeCmsForm={homeCmsForm} updateNestedCms={updateNestedCms} />
          )}

          {/* 6. FEATURES SECTION */}
          {cmsSection === 'features' && (
            <FeaturesSection
              homeCmsForm={homeCmsForm}
              updateNestedCms={updateNestedCms}
              updateBulletCms={updateBulletCms}
            />
          )}

          {/* 7. TESTIMONIALS SECTION */}
          {cmsSection === 'testimonials' && (
            <TestimonialsSection homeCmsForm={homeCmsForm} updateNestedCms={updateNestedCms} />
          )}

          {/* 8. LATEST NEWS SECTION */}
          {cmsSection === 'news' && (
            <NewsSection homeCmsForm={homeCmsForm} updateNestedCms={updateNestedCms} />
          )}

          {/* 9. LEARNING PATHS / CATEGORIES SECTION */}
          {cmsSection === 'learningPaths' && (
            <LearningPathsSection homeCmsForm={homeCmsForm} updateNestedCms={updateNestedCms} />
          )}

          {/* 10. FEATURED MENTORS SECTION */}
          {cmsSection === 'mentors' && (
            <MentorsSection homeCmsForm={homeCmsForm} updateNestedCms={updateNestedCms} />
          )}

          {/* 11. FAQ ACCORDION SECTION */}
          {cmsSection === 'faq' && (
            <FaqSection homeCmsForm={homeCmsForm} updateNestedCms={updateNestedCms} />
          )}

          {/* 12. AI STUDY STUDIO SECTION */}
          {cmsSection === 'aiStudio' && (
            <AiStudioSection homeCmsForm={homeCmsForm} updateNestedCms={updateNestedCms} />
          )}

          {/* Bottom Global Save Action */}
          <div className="pt-4 flex items-center justify-between border-t border-[#E2E8F0]">
            <div className="text-xs text-unar-gray font-medium">
              ცვლილებების შენახვის შემდეგ ახალი კონტენტი მყისიერად გააქტიურდება Landing Page-ზე.
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleResetHomeCms}
                className="px-4 py-2.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-all flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>საწყისზე დაბრუნება</span>
              </button>

              <button
                type="submit"
                disabled={savingHomeCms}
                className="px-8 py-3 rounded-full bg-unar-teal hover:bg-unar-teal-dark text-white font-bold text-xs transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{savingHomeCms ? 'ინახება...' : 'მთავარი გვერდის შენახვა და გააქტიურება'}</span>
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>
  );
}


export default AdminHomeCmsTab;
