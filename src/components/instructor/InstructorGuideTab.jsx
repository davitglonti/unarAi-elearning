import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  Plus,
  Search,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { defaultInstructorGuide } from '../../context/settings/defaultInstructorGuide';
import { resolveBackendUrl } from '../../services/api';

export function InstructorGuideTab({ setActivePage }) {
  const { settings } = useSettings();
  const guide = settings?.instructorGuide || defaultInstructorGuide;

  const [search, setSearch] = useState('');
  const [openFaqId, setOpenFaqId] = useState(guide.faqs?.[0]?.id || null);
  const [lightboxImage, setLightboxImage] = useState(null);

  const q = search.trim().toLowerCase();
  const steps = (guide.steps || []).filter(
    (s) =>
      !q ||
      (s.title || '').toLowerCase().includes(q) ||
      (s.description || '').toLowerCase().includes(q) ||
      (s.tip || '').toLowerCase().includes(q)
  );
  const faqs = (guide.faqs || []).filter(
    (f) =>
      !q ||
      (f.question || '').toLowerCase().includes(q) ||
      (f.answer || '').toLowerCase().includes(q)
  );

  return (
    <div className="space-y-8">
      {/* Hero Header */}
      <div className="bg-gradient-to-br from-[#0B0719] via-[#1B1038] to-[#2D1560] rounded-[28px] p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-violet-200">
              <Sparkles className="w-3.5 h-3.5" />
              <span>UnarAi Hub • ლექტორის სახელმძღვანელო</span>
            </span>
            <h2 className="font-poppins font-extrabold text-2xl sm:text-3xl tracking-tight">
              {guide.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {guide.subtitle}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ძებნა ინსტრუქციებში..."
                className="w-full sm:w-56 pl-9 pr-4 py-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400"
              />
            </div>

            {setActivePage && (
              <button
                type="button"
                onClick={() => setActivePage('create-course')}
                className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-md inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>კურსის დამატება</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Visual Step-by-Step Guide Cards */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#7C3AED]" />
          <h3 className="font-poppins font-bold text-lg text-[#0B0719]">
            როგორ შექმნა კურსი ნაბიჯ-ნაბიჯ
          </h3>
        </div>

        {steps.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center text-xs text-[#464555]">
            ძებნის შესაბამისი ნაბიჯები ვერ მოიძებნა.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {steps.map((step, idx) => {
              const imgSrc = step.imageUrl ? resolveBackendUrl(step.imageUrl) : '';
              return (
                <div
                  key={step.id || idx}
                  className="bg-white rounded-[24px] border border-[#E2E8F0] shadow-xs overflow-hidden flex flex-col"
                >
                  {imgSrc && (
                    <button
                      type="button"
                      onClick={() => setLightboxImage({ src: imgSrc, title: step.title })}
                      className="relative group h-48 w-full bg-[#F4F4F6] overflow-hidden text-left cursor-pointer"
                    >
                      <img
                        src={imgSrc}
                        alt={step.title}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#0B0719]/85 text-white text-[11px] font-bold backdrop-blur-xs">
                        {step.badge || `ნაბიჯი ${idx + 1}`}
                      </span>
                      <span className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-white/90 text-[#0B0719] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm">
                        <ZoomIn className="w-4 h-4" />
                      </span>
                    </button>
                  )}

                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      {!imgSrc && (
                        <span className="inline-block px-3 py-1 rounded-full bg-violet-50 text-[#6D28D9] text-[11px] font-bold">
                          {step.badge || `ნაბიჯი ${idx + 1}`}
                        </span>
                      )}
                      <h4 className="font-poppins font-bold text-base text-[#0B0719]">
                        {step.title}
                      </h4>
                      <p className="text-xs sm:text-sm text-[#464555] leading-relaxed whitespace-pre-line">
                        {step.description}
                      </p>
                    </div>

                    {step.tip && (
                      <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 flex items-start gap-2.5 text-xs text-amber-950">
                        <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{step.tip}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Expandable FAQ Section */}
      <div className="bg-white rounded-[28px] border border-[#E2E8F0] shadow-xs p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-[#7C3AED]" />
          <h3 className="font-poppins font-bold text-lg text-[#0B0719]">
            ხშირად დასმული კითხვები (FAQ)
          </h3>
        </div>

        {faqs.length === 0 ? (
          <p className="text-xs text-[#464555]">ძებნის შესაბამისი კითხვები ვერ მოიძებნა.</p>
        ) : (
          <div className="divide-y divide-gray-100 border border-[#E2E8F0] rounded-2xl overflow-hidden">
            {faqs.map((faq, idx) => {
              const id = faq.id || `faq-${idx}`;
              const isOpen = openFaqId === id;
              return (
                <div key={id} className="bg-white">
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAFAFB] transition-colors cursor-pointer"
                  >
                    <span className="font-bold text-xs sm:text-sm text-[#0B0719]">
                      {faq.question}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#7C3AED] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#464555] shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-[#464555] leading-relaxed whitespace-pre-line">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
              <span className="text-xs font-bold text-[#0B0719]">{lightboxImage.title}</span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.title}
              className="w-full max-h-[75vh] object-contain bg-[#0B0719]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
export default InstructorGuideTab;
