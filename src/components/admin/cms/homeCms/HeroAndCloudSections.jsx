import React from 'react';
import { Home, Activity, Cloud } from 'lucide-react';
import { defaultHomeContent } from '../../../../context/SettingsContext';

export function HeroSection({ homeCmsForm, updateNestedCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <Home className="w-4 h-4 text-unar-teal" />
          <span>Hero ბანერის პარამეტრები (მთავარი ეკრანი)</span>
        </h4>
        <span className="text-[11px] font-semibold text-unar-gray">სექცია 1</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">სათაურის 1-ლი ნაწილი (მუქი ლურჯი)</label>
          <input
            type="text"
            value={homeCmsForm.hero?.titlePart1 || ''}
            onChange={(e) => updateNestedCms('hero', 'titlePart1', e.target.value)}
            placeholder="ონლაინ სწავლა"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
          />
          <p className="text-[10px] text-unar-gray">გამოჩნდება მუქი ლურჯი შრიფტით.</p>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">სათაურის მე-2 ნაწილი (ნარინჯისფერი / ხაზგასმული)</label>
          <input
            type="text"
            value={homeCmsForm.hero?.titlePart2 || ''}
            onChange={(e) => updateNestedCms('hero', 'titlePart2', e.target.value)}
            placeholder="ახლა ბევრად მარტივია"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
          />
          <p className="text-[10px] text-unar-gray">გამოჩნდება ნარინჯისფერი აქცენტით.</p>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-unar-navy">Hero ქვესათაური / სრული აღწერა</label>
        <textarea
          rows={3}
          value={homeCmsForm.hero?.description || ''}
          onChange={(e) => updateNestedCms('hero', 'description', e.target.value)}
          placeholder="UnarAi არის თანამედროვე საგანმანათლებლო პლატფორმა..."
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy leading-relaxed"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">მთავარი ღილაკის ტექსტი (CTA 1)</label>
          <input
            type="text"
            value={homeCmsForm.hero?.button1Text || ''}
            onChange={(e) => updateNestedCms('hero', 'button1Text', e.target.value)}
            placeholder="შეუერთდი უფასოდ"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">მეორე ღილაკის ტექსტი (ვიდეო/ინსტრუქცია CTA 2)</label>
          <input
            type="text"
            value={homeCmsForm.hero?.button2Text || ''}
            onChange={(e) => updateNestedCms('hero', 'button2Text', e.target.value)}
            placeholder="ნახე როგორ მუშაობს"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-unar-navy">Hero სურათის ბმული (URL)</label>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <input
            type="text"
            value={homeCmsForm.hero?.imageUrl || ''}
            onChange={(e) => updateNestedCms('hero', 'imageUrl', e.target.value)}
            placeholder="/assets/hero_student_cards.webp"
            className="flex-1 w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy"
          />
          <div className="w-16 h-12 rounded-lg bg-white border border-[#E2E8F0] overflow-hidden flex items-center justify-center shrink-0">
            <img
              src={homeCmsForm.hero?.imageUrl || '/assets/hero_student_cards.webp'}
              alt="Preview"
              className="w-full h-full object-cover"
              onError={(e) => { e.target.src = '/assets/hero_student_cards.webp'; }}
            />
          </div>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <span className="text-[10px] text-unar-gray">სწრაფი არჩევანი:</span>
          <button
            type="button"
            onClick={() => updateNestedCms('hero', 'imageUrl', '/assets/hero_student_cards.webp')}
            className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] font-bold text-unar-navy hover:bg-gray-100"
          >
            სტანდარტული UnarAi გრაფიკა
          </button>
        </div>
      </div>
    </div>
  );
}

export function StatsSection({ homeCmsForm, updateNestedCms, updateArrayCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <Activity className="w-4 h-4 text-unar-teal" />
          <span>წარმატების სტატისტიკა (Success Stats)</span>
        </h4>
        <span className="text-[11px] font-semibold text-unar-gray">სექცია 2</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">სექციის სათაური</label>
          <input
            type="text"
            value={homeCmsForm.stats?.title || ''}
            onChange={(e) => updateNestedCms('stats', 'title', e.target.value)}
            placeholder="ჩვენი წარმატება"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">სექციის აღწერა</label>
          <textarea
            rows={2}
            value={homeCmsForm.stats?.description || ''}
            onChange={(e) => updateNestedCms('stats', 'description', e.target.value)}
            placeholder="ათასობით სტუდენტმა უკვე გაიუმჯობესა კარიერა..."
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy"
          />
        </div>
      </div>

      <div className="space-y-4 pt-2 border-t border-[#E2E8F0]/60">
        <h5 className="font-poppins font-bold text-xs uppercase tracking-wider text-unar-navy">
          5 სტატისტიკური ბლოკი (რიცხვი და წარწერა)
        </h5>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {(homeCmsForm.stats?.items || defaultHomeContent.stats.items).map((item, idx) => (
            <div key={idx} className="bg-white p-4 rounded-xl border border-[#E2E8F0] space-y-3 shadow-xs">
              <span className="text-[10px] font-bold text-unar-teal uppercase">ბლოკი #{idx + 1}</span>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-unar-navy">რიცხვი</label>
                <input
                  type="text"
                  value={item.number || ''}
                  onChange={(e) => updateArrayCms('stats', 'items', idx, 'number', e.target.value)}
                  placeholder="15K+"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-black text-unar-navy focus:border-unar-teal outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-unar-navy">წარწერა</label>
                <input
                  type="text"
                  value={item.label || ''}
                  onChange={(e) => updateArrayCms('stats', 'items', idx, 'label', e.target.value)}
                  placeholder="აქტიური სტუდენტი"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-[11px] font-medium text-unar-gray focus:border-unar-teal outline-none"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CloudSoftwareSection({ homeCmsForm, updateNestedCms, updateArrayCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <Cloud className="w-4 h-4 text-unar-teal" />
          <span>ღრუბლოვანი სასწავლო პროგრამა (All-in-One Cloud Software)</span>
        </h4>
        <span className="text-[11px] font-semibold text-unar-gray">სექცია 3</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">სათაურის 1-ლი ნაწილი (მუქი ლურჯი)</label>
          <input
            type="text"
            value={homeCmsForm.cloudSoftware?.titlePart1 || ''}
            onChange={(e) => updateNestedCms('cloudSoftware', 'titlePart1', e.target.value)}
            placeholder="ყველაფერი ერთ"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">სათაურის მე-2 ნაწილი (ფირუზისფერი)</label>
          <input
            type="text"
            value={homeCmsForm.cloudSoftware?.titlePart2 || ''}
            onChange={(e) => updateNestedCms('cloudSoftware', 'titlePart2', e.target.value)}
            placeholder="ღრუბლოვან პროგრამაში"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-unar-navy">სექციის აღწერა</label>
        <textarea
          rows={2}
          value={homeCmsForm.cloudSoftware?.description || ''}
          onChange={(e) => updateNestedCms('cloudSoftware', 'description', e.target.value)}
          placeholder="UnarAi არის ერთიანი პლატფორმა..."
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy"
        />
      </div>

      <div className="space-y-4 pt-2 border-t border-[#E2E8F0]/60">
        <h5 className="font-poppins font-bold text-xs uppercase tracking-wider text-unar-navy">
          3 ფუნქციური ბარათი (Features Grid)
        </h5>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(homeCmsForm.cloudSoftware?.cards || defaultHomeContent.cloudSoftware.cards || []).map((feat, idx) => (
            <div key={idx} className="bg-white p-4 rounded-xl border border-[#E2E8F0] space-y-3 shadow-xs">
              <span className="text-[10px] font-bold text-unar-teal uppercase">ბარათი #{idx + 1}</span>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-unar-navy">სათაური</label>
                <input
                  type="text"
                  value={feat.title || ''}
                  onChange={(e) => updateArrayCms('cloudSoftware', 'cards', idx, 'title', e.target.value)}
                  placeholder="ბარათის სათაური"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-bold text-unar-navy focus:border-unar-teal outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-unar-navy">აღწერა</label>
                <textarea
                  rows={3}
                  value={feat.desc || ''}
                  onChange={(e) => updateArrayCms('cloudSoftware', 'cards', idx, 'desc', e.target.value)}
                  placeholder="დეტალური აღწერა..."
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs text-unar-gray focus:border-unar-teal outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-unar-navy">ხატულის / სურათის URL</label>
                <input
                  type="text"
                  value={feat.icon || ''}
                  onChange={(e) => updateArrayCms('cloudSoftware', 'cards', idx, 'icon', e.target.value)}
                  placeholder="/assets/all_in_one_billing.png"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-[11px] text-unar-navy focus:border-unar-teal outline-none"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
