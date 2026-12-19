import React from 'react';
import { HelpCircle, School, Award, Newspaper } from 'lucide-react';

export function WhatIsUnarAiSection({ homeCmsForm, updateNestedCms, updateDeepCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-unar-teal" />
          <span>რა არის UnarAi? (What is UnarAi Section)</span>
        </h4>
        <span className="text-[11px] font-semibold text-unar-gray">სექცია 4</span>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-unar-navy">სექციის სათაური</label>
        <input
          type="text"
          value={homeCmsForm.whatIsUnarAi?.title || ''}
          onChange={(e) => updateNestedCms('whatIsUnarAi', 'title', e.target.value)}
          placeholder="რა არის UnarAi?"
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-unar-navy">სექციის სრული აღწერა</label>
        <textarea
          rows={3}
          value={homeCmsForm.whatIsUnarAi?.description || ''}
          onChange={(e) => updateNestedCms('whatIsUnarAi', 'description', e.target.value)}
          placeholder="UnarAi არის ინოვაციური საგანმანათლებლო პლატფორმა..."
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy leading-relaxed"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#E2E8F0]/60">
        {/* Instructor Card */}
        <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-unar-navy uppercase">1. ინსტრუქტორების ბარათი</span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">ლექტორები</span>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-unar-navy">ბარათის სათაური</label>
            <input
              type="text"
              value={homeCmsForm.whatIsUnarAi?.instructorCard?.title || ''}
              onChange={(e) => updateDeepCms('whatIsUnarAi', 'instructorCard', 'title', e.target.value)}
              placeholder="ინსტრუქტორებისთვის"
              className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-bold text-unar-navy focus:border-unar-teal outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-unar-navy">ღილაკის ტექსტი</label>
            <input
              type="text"
              value={homeCmsForm.whatIsUnarAi?.instructorCard?.buttonText || ''}
              onChange={(e) => updateDeepCms('whatIsUnarAi', 'instructorCard', 'buttonText', e.target.value)}
              placeholder="დაიწყე სწავლება დღესვე"
              className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs text-unar-navy focus:border-unar-teal outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-unar-navy">სურათის URL</label>
            <input
              type="text"
              value={homeCmsForm.whatIsUnarAi?.instructorCard?.image || ''}
              onChange={(e) => updateDeepCms('whatIsUnarAi', 'instructorCard', 'image', e.target.value)}
              placeholder="/assets/instructor_card.webp"
              className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-[11px] text-unar-navy focus:border-unar-teal outline-none"
            />
          </div>
        </div>

        {/* Student Card */}
        <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-unar-navy uppercase">2. სტუდენტების ბარათი</span>
            <span className="px-2 py-0.5 rounded bg-cyan-50 text-cyan-700 text-[10px] font-bold">სტუდენტები</span>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-unar-navy">ბარათის სათაური</label>
            <input
              type="text"
              value={homeCmsForm.whatIsUnarAi?.studentCard?.title || ''}
              onChange={(e) => updateDeepCms('whatIsUnarAi', 'studentCard', 'title', e.target.value)}
              placeholder="სტუდენტებისთვის"
              className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-bold text-unar-navy focus:border-unar-teal outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-unar-navy">ღილაკის ტექსტი</label>
            <input
              type="text"
              value={homeCmsForm.whatIsUnarAi?.studentCard?.buttonText || ''}
              onChange={(e) => updateDeepCms('whatIsUnarAi', 'studentCard', 'buttonText', e.target.value)}
              placeholder="დაიწყე სწავლა ახლავე"
              className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs text-unar-navy focus:border-unar-teal outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-unar-navy">სურათის URL</label>
            <input
              type="text"
              value={homeCmsForm.whatIsUnarAi?.studentCard?.image || ''}
              onChange={(e) => updateDeepCms('whatIsUnarAi', 'studentCard', 'image', e.target.value)}
              placeholder="/assets/student_card.webp"
              className="w-full px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-[11px] text-unar-navy focus:border-unar-teal outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ClassroomSection({ homeCmsForm, updateNestedCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <School className="w-4 h-4 text-unar-teal" />
          <span>ფიზიკური აუდიტორიის ფუნქციონალი (Classroom Feature)</span>
        </h4>
        <span className="text-[11px] font-semibold text-unar-gray">სექცია 5</span>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-unar-navy">სექციის მთავარი სათაური</label>
        <input
          type="text"
          value={homeCmsForm.classroom?.title || ''}
          onChange={(e) => updateNestedCms('classroom', 'title', e.target.value)}
          placeholder="ყველაფერი, რაც ფიზიკურ აუდიტორიაშია შესაძლებელი, ხელმისაწვდომია UnarAi-ში"
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-unar-navy">სრული აღწერა</label>
        <textarea
          rows={3}
          value={homeCmsForm.classroom?.description || ''}
          onChange={(e) => updateNestedCms('classroom', 'description', e.target.value)}
          placeholder="UnarAi-ს სასწავლო მართვის სისტემა ეხმარება ტრადიციულ და ონლაინ სკოლებს..."
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy leading-relaxed"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">ღილაკის წარწერა (CTA)</label>
          <input
            type="text"
            value={homeCmsForm.classroom?.buttonText || ''}
            onChange={(e) => updateNestedCms('classroom', 'buttonText', e.target.value)}
            placeholder="გაიგეთ მეტი"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">ილუსტრაციის / სურათის ბმული</label>
          <input
            type="text"
            value={homeCmsForm.classroom?.image || ''}
            onChange={(e) => updateNestedCms('classroom', 'image', e.target.value)}
            placeholder="/assets/classroom_feature.webp"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy"
          />
        </div>
      </div>
    </div>
  );
}

export function FeaturesSection({ homeCmsForm, updateNestedCms, updateBulletCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <Award className="w-4 h-4 text-unar-teal" />
          <span>შესაძლებლობები და უპირატესობები (Features Showcase)</span>
        </h4>
        <span className="text-[11px] font-semibold text-unar-gray">სექცია 6</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">სექციის სათაური</label>
          <input
            type="text"
            value={homeCmsForm.features?.title || ''}
            onChange={(e) => updateNestedCms('features', 'title', e.target.value)}
            placeholder="ჩვენი შესაძლებლობები"
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-unar-navy">სექციის ქვესათაური / აღწერა</label>
          <input
            type="text"
            value={homeCmsForm.features?.description || ''}
            onChange={(e) => updateNestedCms('features', 'description', e.target.value)}
            placeholder="უნიკალური ფუნქციონალი, რომელიც სასწავლო პროცესს..."
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy"
          />
        </div>
      </div>

      {/* Feature 1 Details & Bullets */}
      <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] space-y-4 shadow-xs">
        <span className="text-xs font-bold text-unar-teal uppercase">1. ინტერფეისის ფუნქციონალი & Bullet პუნქტები</span>
        <div className="space-y-2">
          <label className="text-[11px] font-bold text-unar-navy">პირველი ფუნქციის სათაური</label>
          <input
            type="text"
            value={homeCmsForm.features?.feature1Title || ''}
            onChange={(e) => updateNestedCms('features', 'feature1Title', e.target.value)}
            placeholder="საკლასო ოთახზე მორგებული ინტერფეისი"
            className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-bold text-unar-navy focus:border-unar-teal outline-none"
          />
        </div>

        <div className="space-y-3 pt-2">
          <label className="text-[11px] font-bold text-unar-navy">3 პუნქტი (Bullet Points):</label>
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-unar-gray shrink-0">
                {idx + 1}
              </span>
              <input
                type="text"
                value={homeCmsForm.features?.feature1Bullets?.[idx] || ''}
                onChange={(e) => updateBulletCms('features', 'feature1Bullets', idx, e.target.value)}
                placeholder={`პუნქტი ${idx + 1}`}
                className="flex-1 px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs text-unar-navy focus:border-unar-teal outline-none"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Feature 2 Details */}
      <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] space-y-4 shadow-xs">
        <span className="text-xs font-bold text-unar-teal uppercase">2. სასწავლო ინსტრუმენტების ფუნქციონალი</span>
        <div className="space-y-2">
          <label className="text-[11px] font-bold text-unar-navy">მეორე ფუნქციის სათაური</label>
          <input
            type="text"
            value={homeCmsForm.features?.feature2Title || ''}
            onChange={(e) => updateNestedCms('features', 'feature2Title', e.target.value)}
            placeholder="ინსტრუმენტები ლექტორებისა და სტუდენტებისთვის"
            className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-bold text-unar-navy focus:border-unar-teal outline-none"
          />
        </div>
        <div className="space-y-2">
          <label className="text-[11px] font-bold text-unar-navy">დეტალური აღწერა</label>
          <textarea
            rows={3}
            value={homeCmsForm.features?.feature2Description || ''}
            onChange={(e) => updateNestedCms('features', 'feature2Description', e.target.value)}
            placeholder="სისტემა გთავაზობთ სასწავლო ინსტრუმენტების დინამიურ ნაკრებს..."
            className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs text-unar-navy focus:border-unar-teal outline-none leading-relaxed"
          />
        </div>
      </div>
    </div>
  );
}

export function NewsSection({ homeCmsForm, updateNestedCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <Newspaper className="w-4 h-4 text-unar-teal" />
          <span>სიახლეების ბლოკი (Latest News & Resources)</span>
        </h4>
        <span className="text-[11px] font-semibold text-unar-gray">სექცია 8</span>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-unar-navy">სექციის სათაური</label>
        <input
          type="text"
          value={homeCmsForm.news?.title || ''}
          onChange={(e) => updateNestedCms('news', 'title', e.target.value)}
          placeholder="ბოლო სიახლეები და რესურსები"
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy font-semibold"
        />
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-unar-navy">ქვესათაური / აღწერა</label>
        <textarea
          rows={2}
          value={homeCmsForm.news?.description || ''}
          onChange={(e) => updateNestedCms('news', 'description', e.target.value)}
          placeholder="გაეცანით UnarAi-ს განვითარებას და სიახლეებს საგანმანათლებლო ტექნოლოგიებში"
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] focus:border-unar-teal outline-none text-xs text-unar-navy"
        />
      </div>
    </div>
  );
}
