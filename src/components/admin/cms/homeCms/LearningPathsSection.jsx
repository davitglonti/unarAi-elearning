import React from 'react';
import { Layers, Plus, Trash2 } from 'lucide-react';
import { defaultHomeContent } from '../../../../context/SettingsContext';

export function LearningPathsSection({ homeCmsForm, updateNestedCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <Layers className="w-4 h-4 text-unar-teal" />
          <span>სასწავლო მიმართულებები (4 ბარათი)</span>
        </h4>
        <label className="inline-flex items-center gap-2 text-xs font-bold text-unar-navy cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-[#E2E8F0]">
          <input
            type="checkbox"
            checked={homeCmsForm.learningPaths?.enabled !== false}
            onChange={(e) => updateNestedCms('learningPaths', 'enabled', e.target.checked)}
            className="accent-unar-teal"
          />
          <span>მთავარ გვერდზე ჩვენება</span>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">ზედა ბეჯი</label>
          <input
            type="text"
            value={homeCmsForm.learningPaths?.badge ?? defaultHomeContent.learningPaths.badge}
            onChange={(e) => updateNestedCms('learningPaths', 'badge', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs text-unar-navy font-semibold outline-none focus:border-unar-teal"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">ღილაკის ტექსტი</label>
          <input
            type="text"
            value={homeCmsForm.learningPaths?.buttonText ?? defaultHomeContent.learningPaths.buttonText}
            onChange={(e) => updateNestedCms('learningPaths', 'buttonText', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs text-unar-navy font-semibold outline-none focus:border-unar-teal"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-bold text-unar-navy">სექციის სათაური</label>
        <input
          type="text"
          value={homeCmsForm.learningPaths?.title ?? defaultHomeContent.learningPaths.title}
          onChange={(e) => updateNestedCms('learningPaths', 'title', e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs text-unar-navy font-semibold outline-none focus:border-unar-teal"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-bold text-unar-navy">აღწერა</label>
        <textarea
          rows={2}
          value={homeCmsForm.learningPaths?.subtitle ?? defaultHomeContent.learningPaths.subtitle}
          onChange={(e) => updateNestedCms('learningPaths', 'subtitle', e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs text-unar-navy outline-none focus:border-unar-teal"
        />
      </div>

      <div className="pt-2 border-t border-[#E2E8F0] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-unar-navy">ხელით მართული ბარათები (არასავალდებულო)</p>
            <p className="text-[11px] text-unar-gray">
              თუ ცარიელია, ავტომატურად აიღებს ბაზიდან 4 ყველაზე აქტიურ კატეგორიას. დამატების შემთხვევაში გამოჩნდება თქვენი ჩაწერილი ბარათები.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const prevCards = Array.isArray(homeCmsForm.learningPaths?.customCards)
                ? homeCmsForm.learningPaths.customCards
                : [];
              if (prevCards.length >= 4) return;
              updateNestedCms('learningPaths', 'customCards', [
                ...prevCards,
                {
                  id: `path-${Date.now()}`,
                  title: 'ახალი მიმართულება',
                  categoryQuery: 'Development',
                  subtitle: 'პრაქტიკული კურსები და სერტიფიკაცია',
                  tagsText: 'React, Cloud, AI',
                  colorKey: 'development',
                },
              ]);
            }}
            disabled={(homeCmsForm.learningPaths?.customCards?.length || 0) >= 4}
            className="px-3.5 py-2 rounded-xl bg-unar-teal text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ბარათის დამატება ({homeCmsForm.learningPaths?.customCards?.length || 0}/4)</span>
          </button>
        </div>

        {(homeCmsForm.learningPaths?.customCards || []).map((card, idx) => (
          <div key={card.id || idx} className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-unar-navy">ბარათი #{idx + 1}</span>
              <button
                type="button"
                onClick={() => {
                  const next = (homeCmsForm.learningPaths?.customCards || []).filter((_, i) => i !== idx);
                  updateNestedCms('learningPaths', 'customCards', next);
                }}
                className="text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="სათაური (მაგ. პროგრამირება & IT)"
                value={card.title || ''}
                onChange={(e) => {
                  const next = [...(homeCmsForm.learningPaths?.customCards || [])];
                  next[idx] = { ...next[idx], title: e.target.value };
                  updateNestedCms('learningPaths', 'customCards', next);
                }}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
              />
              <input
                type="text"
                placeholder="კატეგორიის ფილტრი (მაგ. Development)"
                value={card.categoryQuery || ''}
                onChange={(e) => {
                  const next = [...(homeCmsForm.learningPaths?.customCards || [])];
                  next[idx] = { ...next[idx], categoryQuery: e.target.value };
                  updateNestedCms('learningPaths', 'customCards', next);
                }}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
              />
              <select
                value={card.colorKey || 'development'}
                onChange={(e) => {
                  const next = [...(homeCmsForm.learningPaths?.customCards || [])];
                  next[idx] = { ...next[idx], colorKey: e.target.value };
                  updateNestedCms('learningPaths', 'customCards', next);
                }}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs bg-white"
              >
                <option value="development">იისფერი (Development)</option>
                <option value="design">ვარდისფერი (Design)</option>
                <option value="business">მწვანე (Business)</option>
                <option value="marketing">ნარინჯისფერი (Marketing)</option>
                <option value="photography">ცისფერი (Photo/Video)</option>
                <option value="data">მეწამული (Data & AI)</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="მოკლე აღწერა"
                value={card.subtitle || ''}
                onChange={(e) => {
                  const next = [...(homeCmsForm.learningPaths?.customCards || [])];
                  next[idx] = { ...next[idx], subtitle: e.target.value };
                  updateNestedCms('learningPaths', 'customCards', next);
                }}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
              />
              <input
                type="text"
                placeholder="ტეგები მძიმით (მაგ. React, Node, Cloud)"
                value={card.tagsText || ''}
                onChange={(e) => {
                  const next = [...(homeCmsForm.learningPaths?.customCards || [])];
                  next[idx] = { ...next[idx], tagsText: e.target.value };
                  updateNestedCms('learningPaths', 'customCards', next);
                }}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
