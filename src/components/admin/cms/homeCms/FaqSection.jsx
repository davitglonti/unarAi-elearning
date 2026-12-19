import React from 'react';
import { HelpCircle, Plus, Trash2 } from 'lucide-react';
import { defaultHomeContent } from '../../../../context/SettingsContext';

export function FaqSection({ homeCmsForm, updateNestedCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-unar-teal" />
          <span>ხშირი კითხვები (FAQ აკორდეონი)</span>
        </h4>
        <label className="inline-flex items-center gap-2 text-xs font-bold text-unar-navy cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-[#E2E8F0]">
          <input
            type="checkbox"
            checked={homeCmsForm.faq?.enabled !== false}
            onChange={(e) => updateNestedCms('faq', 'enabled', e.target.checked)}
            className="accent-unar-teal"
          />
          <span>მთავარ გვერდზე ჩვენება</span>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">ზედა ბეჯი</label>
          <input
            type="text"
            value={homeCmsForm.faq?.badge ?? defaultHomeContent.faq.badge}
            onChange={(e) => updateNestedCms('faq', 'badge', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold outline-none focus:border-unar-teal"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">სათაურის ნაწილი 1</label>
          <input
            type="text"
            value={homeCmsForm.faq?.title ?? defaultHomeContent.faq.title}
            onChange={(e) => updateNestedCms('faq', 'title', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold outline-none focus:border-unar-teal"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">გამოკვეთილი ნაწილი</label>
          <input
            type="text"
            value={homeCmsForm.faq?.highlightTitle ?? defaultHomeContent.faq.highlightTitle}
            onChange={(e) => updateNestedCms('faq', 'highlightTitle', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold outline-none focus:border-unar-teal"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-bold text-unar-navy">ქვესათაური</label>
        <textarea
          rows={2}
          value={homeCmsForm.faq?.subtitle ?? defaultHomeContent.faq.subtitle}
          onChange={(e) => updateNestedCms('faq', 'subtitle', e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs outline-none focus:border-unar-teal"
        />
      </div>

      <div className="pt-2 border-t border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-unar-navy">
            კითხვების სია ({(homeCmsForm.faq?.items || defaultHomeContent.faq.items).length})
          </span>
          <button
            type="button"
            onClick={() => {
              const prev = Array.isArray(homeCmsForm.faq?.items) && homeCmsForm.faq.items.length > 0
                ? homeCmsForm.faq.items
                : defaultHomeContent.faq.items;
              updateNestedCms('faq', 'items', [
                ...prev,
                {
                  id: `faq-${Date.now()}`,
                  category: 'სწავლა & სერტიფიკატი',
                  question: 'ახალი კითხვა?',
                  answer: 'პასუხის ტექსტი...',
                },
              ]);
            }}
            className="px-3.5 py-2 rounded-xl bg-unar-teal text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>კითხვის დამატება</span>
          </button>
        </div>

        {(homeCmsForm.faq?.items || defaultHomeContent.faq.items).map((item, idx) => (
          <div key={item.id || idx} className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <select
                value={item.category || 'სწავლა & სერტიფიკატი'}
                onChange={(e) => {
                  const base = Array.isArray(homeCmsForm.faq?.items) && homeCmsForm.faq.items.length > 0
                    ? [...homeCmsForm.faq.items]
                    : [...defaultHomeContent.faq.items];
                  base[idx] = { ...base[idx], category: e.target.value };
                  updateNestedCms('faq', 'items', base);
                }}
                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-bold bg-[#FAFAFB]"
              >
                <option value="სწავლა & სერტიფიკატი">სწავლა & სერტიფიკატი</option>
                <option value="ფასები & Pro">ფასები & Pro</option>
                <option value="B2B გუნდები">B2B გუნდები</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  const base = Array.isArray(homeCmsForm.faq?.items) && homeCmsForm.faq.items.length > 0
                    ? homeCmsForm.faq.items
                    : defaultHomeContent.faq.items;
                  updateNestedCms('faq', 'items', base.filter((_, i) => i !== idx));
                }}
                className="text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer"
                title="კითხვის წაშლა"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <input
              type="text"
              placeholder="კითხვა"
              value={item.question || ''}
              onChange={(e) => {
                const base = Array.isArray(homeCmsForm.faq?.items) && homeCmsForm.faq.items.length > 0
                  ? [...homeCmsForm.faq.items]
                  : [...defaultHomeContent.faq.items];
                base[idx] = { ...base[idx], question: e.target.value };
                updateNestedCms('faq', 'items', base);
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-bold text-unar-navy"
            />

            <textarea
              rows={2}
              placeholder="პასუხი"
              value={item.answer || ''}
              onChange={(e) => {
                const base = Array.isArray(homeCmsForm.faq?.items) && homeCmsForm.faq.items.length > 0
                  ? [...homeCmsForm.faq.items]
                  : [...defaultHomeContent.faq.items];
                base[idx] = { ...base[idx], answer: e.target.value };
                updateNestedCms('faq', 'items', base);
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs text-unar-gray"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
