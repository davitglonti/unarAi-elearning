import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api } from '../../../../services/api';
import { defaultHomeContent } from '../../../../context/SettingsContext';
import { AiStudioFeaturesEditor } from './AiStudioFeaturesEditor';
import { AiStudioExplainSummaryPreviews } from './AiStudioExplainSummaryPreviews';
import { AiStudioProjectExamPreviews } from './AiStudioProjectExamPreviews';

export function AiStudioSection({ homeCmsForm, updateNestedCms }) {
  const [uploadingStudioImg, setUploadingStudioImg] = useState(false);

  const updateAiStudioStyle = (field, val) => {
    const currentStyle = homeCmsForm.aiStudio?.style || defaultHomeContent.aiStudio.style;
    updateNestedCms('aiStudio', 'style', { ...currentStyle, [field]: val });
  };

  const handleUploadFeatureCustomImage = async (idx, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingStudioImg(true);
      const res = await api.uploads.uploadImage(file);
      const url = res?.url || res?.fileUrl || res;
      if (url) {
        const list = [...(homeCmsForm.aiStudio?.features || defaultHomeContent.aiStudio.features)];
        list[idx] = {
          ...list[idx],
          previewType: 'custom',
          customPreview: {
            ...(list[idx]?.customPreview || {}),
            imageUrl: url,
          },
        };
        updateNestedCms('aiStudio', 'features', list);
      }
    } catch (err) {
      console.warn('Feature custom image upload failed:', err);
    } finally {
      setUploadingStudioImg(false);
    }
  };

  const updateAiStudioPreview = (previewKey, field, val) => {
    const currentPreviews = homeCmsForm.aiStudio?.previews || defaultHomeContent.aiStudio.previews;
    const updatedPreviews = {
      ...currentPreviews,
      [previewKey]: {
        ...(currentPreviews[previewKey] || {}),
        [field]: val,
      },
    };
    updateNestedCms('aiStudio', 'previews', updatedPreviews);
  };

  const handleUploadAiStudioImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingStudioImg(true);
      const res = await api.uploads.uploadImage(file);
      const url = res?.url || res?.fileUrl || res;
      if (url) {
        updateAiStudioPreview('explain', 'imageUrl', url);
        updateAiStudioPreview('explain', 'mode', 'image');
      }
    } catch (err) {
      console.warn('Studio preview image upload failed:', err);
    } finally {
      setUploadingStudioImg(false);
    }
  };

  const previews = homeCmsForm.aiStudio?.previews || defaultHomeContent.aiStudio.previews;
  const explainP = previews.explain || defaultHomeContent.aiStudio.previews.explain;
  const summaryP = previews.summary || defaultHomeContent.aiStudio.previews.summary;
  const projectP = previews.project || defaultHomeContent.aiStudio.previews.project;
  const examP = previews.exam || defaultHomeContent.aiStudio.previews.exam;
  const chapters = summaryP.chapters || defaultHomeContent.aiStudio.previews.summary.chapters;
  const examples = projectP.examples || defaultHomeContent.aiStudio.previews.project.examples;

  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-unar-teal" />
          <span>AI სასწავლო სტუდიის სექცია (მთავარი გვერდი)</span>
        </h4>
        <label className="inline-flex items-center gap-2 text-xs font-bold text-unar-navy cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-[#E2E8F0]">
          <input
            type="checkbox"
            checked={homeCmsForm.aiStudio?.enabled !== false}
            onChange={(e) => updateNestedCms('aiStudio', 'enabled', e.target.checked)}
            className="accent-unar-teal"
          />
          <span>მთავარ გვერდზე ჩვენება</span>
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">ზედა ბეჯი</label>
          <input
            type="text"
            value={homeCmsForm.aiStudio?.badge ?? defaultHomeContent.aiStudio.badge}
            onChange={(e) => updateNestedCms('aiStudio', 'badge', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold outline-none focus:border-unar-teal"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">მთავარი სათაური</label>
          <input
            type="text"
            value={homeCmsForm.aiStudio?.title ?? defaultHomeContent.aiStudio.title}
            onChange={(e) => updateNestedCms('aiStudio', 'title', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold outline-none focus:border-unar-teal"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-bold text-unar-navy">ქვესათაური / აღწერა</label>
        <textarea
          rows={2}
          value={homeCmsForm.aiStudio?.subtitle ?? defaultHomeContent.aiStudio.subtitle}
          onChange={(e) => updateNestedCms('aiStudio', 'subtitle', e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs outline-none focus:border-unar-teal"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">მთავარი ღილაკი (სტუმარი)</label>
          <input
            type="text"
            value={homeCmsForm.aiStudio?.primaryButtonGuest ?? defaultHomeContent.aiStudio.primaryButtonGuest}
            onChange={(e) => updateNestedCms('aiStudio', 'primaryButtonGuest', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold outline-none focus:border-unar-teal"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">მთავარი ღილაკი (ავტორიზებული)</label>
          <input
            type="text"
            value={homeCmsForm.aiStudio?.primaryButtonAuth ?? defaultHomeContent.aiStudio.primaryButtonAuth}
            onChange={(e) => updateNestedCms('aiStudio', 'primaryButtonAuth', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold outline-none focus:border-unar-teal"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">მეორადი ღილაკი</label>
          <input
            type="text"
            value={homeCmsForm.aiStudio?.secondaryButton ?? defaultHomeContent.aiStudio.secondaryButton}
            onChange={(e) => updateNestedCms('aiStudio', 'secondaryButton', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold outline-none focus:border-unar-teal"
          />
        </div>
      </div>

      <div className="space-y-4 p-4 rounded-xl bg-white border border-[#E2E8F0]">
        <h5 className="text-xs font-extrabold text-unar-navy uppercase tracking-wider">დიზაინი და სტილი</h5>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-unar-gray">სექციის ფონი</label>
            <select
              value={homeCmsForm.aiStudio?.style?.sectionBg || 'white'}
              onChange={(e) => updateAiStudioStyle('sectionBg', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#FAFAFB] text-xs font-semibold"
            >
              <option value="white">თეთრი</option>
              <option value="soft">რბილი ნაცრისფერი</option>
              <option value="dark">მუქი (Dark Section)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-unar-gray">სტუდიის ბარათის თემა</label>
            <select
              value={homeCmsForm.aiStudio?.style?.theme || 'obsidian'}
              onChange={(e) => updateAiStudioStyle('theme', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#FAFAFB] text-xs font-semibold"
            >
              <option value="obsidian">Obsidian Dark (ნაგულისხმევი)</option>
              <option value="midnight">Midnight Navy</option>
              <option value="royal">Royal Violet</option>
              <option value="light">Light Studio (ნათელი)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-unar-gray">აქცენტის ფერი</label>
            <select
              value={homeCmsForm.aiStudio?.style?.accent || 'violet'}
              onChange={(e) => updateAiStudioStyle('accent', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#FAFAFB] text-xs font-semibold"
            >
              <option value="violet">იისფერი (#6C2BFF)</option>
              <option value="blue">ლურჯი</option>
              <option value="emerald">მწვანე</option>
              <option value="amber">ქარვისფერი</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-unar-gray">განლაგება</label>
            <select
              value={homeCmsForm.aiStudio?.style?.layout || 'split-5-7'}
              onChange={(e) => updateAiStudioStyle('layout', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-[#FAFAFB] text-xs font-semibold"
            >
              <option value="split-5-7">სტანდარტული (მარცხნივ სია)</option>
              <option value="split-6-6">თანაბარი (50 / 50)</option>
              <option value="reversed">შებრუნებული (მარცხნივ ეკრანი)</option>
            </select>
          </div>
        </div>
      </div>

      <AiStudioFeaturesEditor
        homeCmsForm={homeCmsForm}
        updateNestedCms={updateNestedCms}
        uploadingStudioImg={uploadingStudioImg}
        handleUploadFeatureCustomImage={handleUploadFeatureCustomImage}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">მარცხენა ქვედა წარწერა</label>
          <input
            type="text"
            value={homeCmsForm.aiStudio?.footerLeft ?? defaultHomeContent.aiStudio.footerLeft}
            onChange={(e) => updateNestedCms('aiStudio', 'footerLeft', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold outline-none focus:border-unar-teal"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">მარჯვენა ქვედა წარწერა</label>
          <input
            type="text"
            value={homeCmsForm.aiStudio?.footerRight ?? defaultHomeContent.aiStudio.footerRight}
            onChange={(e) => updateNestedCms('aiStudio', 'footerRight', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold outline-none focus:border-unar-teal"
          />
        </div>
      </div>

      {/* Right-Side Interactive Previews Control */}
      <div className="space-y-5 pt-4 border-t border-[#E2E8F0]">
        <h5 className="text-sm font-extrabold text-unar-navy">მარჯვენა ეკრანის ინტერაქტიული პრევიუები</h5>

        <AiStudioExplainSummaryPreviews
          explainP={explainP}
          summaryP={summaryP}
          chapters={chapters}
          updateAiStudioPreview={updateAiStudioPreview}
          uploadingStudioImg={uploadingStudioImg}
          handleUploadAiStudioImage={handleUploadAiStudioImage}
        />

        <AiStudioProjectExamPreviews
          projectP={projectP}
          examP={examP}
          examples={examples}
          updateAiStudioPreview={updateAiStudioPreview}
        />
      </div>
    </div>
  );
}
