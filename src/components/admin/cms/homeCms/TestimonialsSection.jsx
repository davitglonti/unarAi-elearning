import React from 'react';
import { MessageSquare, Plus, Trash2 } from 'lucide-react';
import { defaultHomeContent } from '../../../../context/SettingsContext';

export function TestimonialsSection({ homeCmsForm, updateNestedCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-unar-teal" />
          <span>შეფასებების სექცია (Testimonials)</span>
        </h4>
        <span className="text-[11px] font-semibold text-unar-gray">სექცია 7</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">ბეიჯის წარწერა (მცირე სათაური)</label>
          <input
            type="text"
            value={homeCmsForm.testimonials?.badge || ''}
            onChange={(e) => updateNestedCms('testimonials', 'badge', e.target.value)}
            placeholder="შეფასებები"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold uppercase tracking-wider"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">მთავარი სათაური</label>
          <input
            type="text"
            value={homeCmsForm.testimonials?.title || ''}
            onChange={(e) => updateNestedCms('testimonials', 'title', e.target.value)}
            placeholder="რას ამბობენ ჩვენზე?"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-unar-navy">ტექსტი / აღწერა</label>
        <textarea
          rows={3}
          value={homeCmsForm.testimonials?.description || ''}
          onChange={(e) => updateNestedCms('testimonials', 'description', e.target.value)}
          placeholder="UnarAi-ს უკვე 100,000-ზე მეტი დადებითი შეფასება აქვს მთელი მსოფლიოდან..."
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy leading-relaxed"
        />
      </div>

      <div className="space-y-2 max-w-sm">
        <label className="text-xs font-bold text-unar-navy">ღილაკის წარწერა (CTA)</label>
        <input
          type="text"
          value={homeCmsForm.testimonials?.buttonText || ''}
          onChange={(e) => updateNestedCms('testimonials', 'buttonText', e.target.value)}
          placeholder="დაწერეთ შეფასება"
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
        />
      </div>

      <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-unar-navy">
            კურსდამთავრებულთა შეფასებები ({(homeCmsForm.testimonials?.items || defaultHomeContent.testimonials.items).length} / 10)
          </span>
          <button
            type="button"
            disabled={(homeCmsForm.testimonials?.items || defaultHomeContent.testimonials.items).length >= 10}
            onClick={() => {
              const base = Array.isArray(homeCmsForm.testimonials?.items) && homeCmsForm.testimonials.items.length > 0
                ? homeCmsForm.testimonials.items
                : defaultHomeContent.testimonials.items;
              if (base.length >= 10) return;
              updateNestedCms('testimonials', 'items', [
                ...base,
                {
                  name: 'ახალი სტუდენტი',
                  role: 'Developer @ Company',
                  initials: 'ას',
                  badge: 'ვერიფიცირებული',
                  quote: '„შეფასების ტექსტი...“',
                },
              ]);
            }}
            className="px-3.5 py-2 rounded-xl bg-unar-teal text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>შეფასების დამატება</span>
          </button>
        </div>

        {(homeCmsForm.testimonials?.items || defaultHomeContent.testimonials.items).map((rev, idx) => (
          <div key={idx} className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-unar-navy">შეფასება #{idx + 1}</span>
              <button
                type="button"
                onClick={() => {
                  const base = Array.isArray(homeCmsForm.testimonials?.items) && homeCmsForm.testimonials.items.length > 0
                    ? homeCmsForm.testimonials.items
                    : defaultHomeContent.testimonials.items;
                  updateNestedCms('testimonials', 'items', base.filter((_, i) => i !== idx));
                }}
                className="text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="სახელი და გვარი"
                value={rev.name || ''}
                onChange={(e) => {
                  const base = Array.isArray(homeCmsForm.testimonials?.items) && homeCmsForm.testimonials.items.length > 0
                    ? [...homeCmsForm.testimonials.items]
                    : [...defaultHomeContent.testimonials.items];
                  const val = e.target.value;
                  const initials = val.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('');
                  base[idx] = { ...base[idx], name: val, initials: initials || base[idx].initials };
                  updateNestedCms('testimonials', 'items', base);
                }}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
              />
              <input
                type="text"
                placeholder="პოზიცია / კომპანია"
                value={rev.role || ''}
                onChange={(e) => {
                  const base = Array.isArray(homeCmsForm.testimonials?.items) && homeCmsForm.testimonials.items.length > 0
                    ? [...homeCmsForm.testimonials.items]
                    : [...defaultHomeContent.testimonials.items];
                  base[idx] = { ...base[idx], role: e.target.value };
                  updateNestedCms('testimonials', 'items', base);
                }}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
              />
              <input
                type="text"
                placeholder="ბეჯი (მაგ. ვერიფიცირებული)"
                value={rev.badge || ''}
                onChange={(e) => {
                  const base = Array.isArray(homeCmsForm.testimonials?.items) && homeCmsForm.testimonials.items.length > 0
                    ? [...homeCmsForm.testimonials.items]
                    : [...defaultHomeContent.testimonials.items];
                  base[idx] = { ...base[idx], badge: e.target.value };
                  updateNestedCms('testimonials', 'items', base);
                }}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
              />
            </div>
            <textarea
              rows={2}
              placeholder="შეფასების ტექსტი"
              value={rev.quote || ''}
              onChange={(e) => {
                const base = Array.isArray(homeCmsForm.testimonials?.items) && homeCmsForm.testimonials.items.length > 0
                  ? [...homeCmsForm.testimonials.items]
                  : [...defaultHomeContent.testimonials.items];
                base[idx] = { ...base[idx], quote: e.target.value };
                updateNestedCms('testimonials', 'items', base);
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs text-unar-gray"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
