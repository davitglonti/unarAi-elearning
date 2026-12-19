import React from 'react';
import { Users, Plus, Trash2 } from 'lucide-react';
import { defaultHomeContent } from '../../../../context/SettingsContext';

export function MentorsSection({ homeCmsForm, updateNestedCms }) {
  return (
    <div className="p-6 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]/80 space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-poppins font-bold text-base text-unar-navy flex items-center gap-2">
          <Users className="w-4 h-4 text-unar-teal" />
          <span>ტოპ ინსტრუქტორების სექცია (Featured Mentors)</span>
        </h4>
        <label className="inline-flex items-center gap-2 text-xs font-bold text-unar-navy cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-[#E2E8F0]">
          <input
            type="checkbox"
            checked={homeCmsForm.mentors?.enabled !== false}
            onChange={(e) => updateNestedCms('mentors', 'enabled', e.target.checked)}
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
            value={homeCmsForm.mentors?.badge ?? defaultHomeContent.mentors.badge}
            onChange={(e) => updateNestedCms('mentors', 'badge', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs text-unar-navy font-semibold outline-none focus:border-unar-teal"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-unar-navy">ვერიფიკაციის ბეჯი</label>
          <input
            type="text"
            value={homeCmsForm.mentors?.verificationText ?? defaultHomeContent.mentors.verificationText}
            onChange={(e) => updateNestedCms('mentors', 'verificationText', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs text-unar-navy font-semibold outline-none focus:border-unar-teal"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-bold text-unar-navy">სექციის სათაური</label>
        <input
          type="text"
          value={homeCmsForm.mentors?.title ?? defaultHomeContent.mentors.title}
          onChange={(e) => updateNestedCms('mentors', 'title', e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs text-unar-navy font-semibold outline-none focus:border-unar-teal"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-bold text-unar-navy">აღწერა</label>
        <textarea
          rows={2}
          value={homeCmsForm.mentors?.subtitle ?? defaultHomeContent.mentors.subtitle}
          onChange={(e) => updateNestedCms('mentors', 'subtitle', e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs text-unar-navy outline-none focus:border-unar-teal"
        />
      </div>

      <div className="pt-2 border-t border-[#E2E8F0] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateNestedCms('mentors', 'mode', 'auto')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                (homeCmsForm.mentors?.mode || 'auto') === 'auto'
                  ? 'bg-unar-teal text-white'
                  : 'bg-white text-unar-gray border border-[#E2E8F0]'
              }`}
            >
              ავტომატური (კურსებიდან)
            </button>
            <button
              type="button"
              onClick={() => updateNestedCms('mentors', 'mode', 'custom')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                homeCmsForm.mentors?.mode === 'custom'
                  ? 'bg-unar-teal text-white'
                  : 'bg-white text-unar-gray border border-[#E2E8F0]'
              }`}
            >
              ხელით არჩეული სია
            </button>
          </div>

          {homeCmsForm.mentors?.mode === 'custom' && (
            <button
              type="button"
              onClick={() => {
                const prev = Array.isArray(homeCmsForm.mentors?.customMentors)
                  ? homeCmsForm.mentors.customMentors
                  : [];
                if (prev.length >= 4) return;
                updateNestedCms('mentors', 'customMentors', [
                  ...prev,
                  {
                    id: `mentor-${Date.now()}`,
                    fullName: 'ახალი მენტორი',
                    headline: 'Senior Industry Expert',
                    avatarUrl: '',
                    coursesCount: 1,
                    studentsCount: 0,
                    averageRating: 5.0,
                  },
                ]);
              }}
              disabled={(homeCmsForm.mentors?.customMentors?.length || 0) >= 4}
              className="px-3.5 py-2 rounded-xl bg-unar-navy text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>მენტორის დამატება ({homeCmsForm.mentors?.customMentors?.length || 0}/4)</span>
            </button>
          )}
        </div>

        {homeCmsForm.mentors?.mode === 'custom' &&
          (homeCmsForm.mentors?.customMentors || []).map((m, idx) => (
            <div key={m.id || idx} className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-unar-navy">მენტორი #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = (homeCmsForm.mentors?.customMentors || []).filter((_, i) => i !== idx);
                    updateNestedCms('mentors', 'customMentors', next);
                  }}
                  className="text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="სახელი და გვარი (პროფილზე გადასასვლელად)"
                  value={m.fullName || ''}
                  onChange={(e) => {
                    const next = [...(homeCmsForm.mentors?.customMentors || [])];
                    next[idx] = { ...next[idx], fullName: e.target.value };
                    updateNestedCms('mentors', 'customMentors', next);
                  }}
                  className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
                />
                <input
                  type="text"
                  placeholder="პოზიცია / სპეციალიზაცია"
                  value={m.headline || ''}
                  onChange={(e) => {
                    const next = [...(homeCmsForm.mentors?.customMentors || [])];
                    next[idx] = { ...next[idx], headline: e.target.value };
                    updateNestedCms('mentors', 'customMentors', next);
                  }}
                  className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  placeholder="ავატარის URL (არასავალდებულო)"
                  value={m.avatarUrl || ''}
                  onChange={(e) => {
                    const next = [...(homeCmsForm.mentors?.customMentors || [])];
                    next[idx] = { ...next[idx], avatarUrl: e.target.value };
                    updateNestedCms('mentors', 'customMentors', next);
                  }}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="კურსები"
                  value={m.coursesCount ?? 1}
                  onChange={(e) => {
                    const next = [...(homeCmsForm.mentors?.customMentors || [])];
                    next[idx] = { ...next[idx], coursesCount: Number(e.target.value) };
                    updateNestedCms('mentors', 'customMentors', next);
                  }}
                  className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
                />
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  max="5"
                  placeholder="რეიტინგი"
                  value={m.averageRating ?? 5}
                  onChange={(e) => {
                    const next = [...(homeCmsForm.mentors?.customMentors || [])];
                    next[idx] = { ...next[idx], averageRating: Number(e.target.value) };
                    updateNestedCms('mentors', 'customMentors', next);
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
