import React from 'react';
import { Plus, ArrowUp, ArrowDown, Trash2, Upload } from 'lucide-react';
import { defaultHomeContent } from '../../../../context/SettingsContext';

export function AiStudioFeaturesEditor({
  homeCmsForm,
  updateNestedCms,
  uploadingStudioImg,
  handleUploadFeatureCustomImage,
}) {
  return (
    <div className="space-y-3 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-unar-navy">ინტერაქტიული ბლოკები / სლაიდები (დამატება, რიგითობა, წაშლა)</p>
        <button
          type="button"
          onClick={() => {
            const currentList = [...(homeCmsForm.aiStudio?.features || defaultHomeContent.aiStudio.features)];
            const nextIdx = currentList.length + 1;
            currentList.push({
              id: `custom_${Date.now()}`,
              icon: 'sparkles',
              previewType: 'custom',
              badge: 'ახალი ფუნქცია',
              shortTitle: `ბლოკი ${nextIdx}`,
              title: `ახალი AI შესაძლებლობა #${nextIdx}`,
              description: 'მოკლე აღწერა თუ როგორ ეხმარება ეს ფუნქცია სტუდენტს სწავლის პროცესში.',
              highlights: ['უპირატესობა 1', 'უპირატესობა 2'],
              customPreview: {
                badge: 'დემო ბლოკი',
                title: `ახალი AI შესაძლებლობა #${nextIdx}`,
                body: 'აქ შეგიძლიათ ჩაწეროთ სასურველი ტექსტი, კოდის ფრაგმენტი ან ატვირთოთ სურათი.',
                imageUrl: '',
                codeText: '',
                note: 'UnarAi სასწავლო სტუდია',
              },
            });
            updateNestedCms('aiStudio', 'features', currentList);
          }}
          className="px-3 py-1.5 rounded-lg bg-unar-teal hover:bg-unar-teal-dark text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ ბლოკის დამატება</span>
        </button>
      </div>

      {(homeCmsForm.aiStudio?.features || defaultHomeContent.aiStudio.features).map((feat, idx, arr) => {
        const updateFeature = (field, val) => {
          const currentList = [...(homeCmsForm.aiStudio?.features || defaultHomeContent.aiStudio.features)];
          currentList[idx] = { ...currentList[idx], [field]: val };
          updateNestedCms('aiStudio', 'features', currentList);
        };
        const updateCustomPreview = (field, val) => {
          const currentList = [...(homeCmsForm.aiStudio?.features || defaultHomeContent.aiStudio.features)];
          currentList[idx] = {
            ...currentList[idx],
            customPreview: {
              ...(currentList[idx]?.customPreview || {}),
              [field]: val,
            },
          };
          updateNestedCms('aiStudio', 'features', currentList);
        };
        const updateHighlight = (hIdx, val) => {
          const currentList = [...(homeCmsForm.aiStudio?.features || defaultHomeContent.aiStudio.features)];
          const nextHighlights = [...(currentList[idx]?.highlights || ['', ''])];
          nextHighlights[hIdx] = val;
          currentList[idx] = { ...currentList[idx], highlights: nextHighlights };
          updateNestedCms('aiStudio', 'features', currentList);
        };
        const moveFeature = (dir) => {
          const targetIdx = idx + dir;
          if (targetIdx < 0 || targetIdx >= arr.length) return;
          const currentList = [...(homeCmsForm.aiStudio?.features || defaultHomeContent.aiStudio.features)];
          const [moved] = currentList.splice(idx, 1);
          currentList.splice(targetIdx, 0, moved);
          updateNestedCms('aiStudio', 'features', currentList);
        };
        const pType = feat.previewType || (['explain', 'summary', 'project', 'exam'].includes(feat.id) ? feat.id : 'custom');

        return (
          <div key={feat.id || idx} className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-unar-teal">
                {String(idx + 1).padStart(2, '0')} • {feat.shortTitle || feat.title}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={feat.icon || feat.id || 'sparkles'}
                  onChange={(e) => updateFeature('icon', e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#FAFAFB] text-[11px] font-semibold"
                  title="ხატულა"
                >
                  <option value="sparkles">Sparkles (AI)</option>
                  <option value="file">File (კონსპექტი)</option>
                  <option value="folder">Folder (პროექტი)</option>
                  <option value="brain">Brain (ტესტი)</option>
                  <option value="code">Code (კოდი)</option>
                  <option value="video">Video (ვიდეო)</option>
                  <option value="lightbulb">Lightbulb (იდეა)</option>
                  <option value="award">Award (ჯილდო)</option>
                  <option value="shield">Shield (დაცვა)</option>
                  <option value="layers">Layers (მოდული)</option>
                </select>

                <select
                  value={pType}
                  onChange={(e) => updateFeature('previewType', e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#FAFAFB] text-[11px] font-semibold"
                  title="მარჯვენა ეკრანის ტიპი"
                >
                  <option value="explain">პრევიუ: ვიდეო + AI ახსნა</option>
                  <option value="summary">პრევიუ: თავები & კონსპექტი</option>
                  <option value="project">პრევიუ: პროექტი & მაგალითები</option>
                  <option value="exam">პრევიუ: ტესტი & ფლეშბარათი</option>
                  <option value="custom">საკუთარი პრევიუ (სურათი / კოდი / ბარათი)</option>
                </select>

                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveFeature(-1)}
                  className="p-1.5 rounded-lg border border-[#E2E8F0] text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  title="ზემოთ აწევა"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === arr.length - 1}
                  onClick={() => moveFeature(1)}
                  className="p-1.5 rounded-lg border border-[#E2E8F0] text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  title="ქვემოთ ჩაწევა"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                {arr.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const currentList = (homeCmsForm.aiStudio?.features || defaultHomeContent.aiStudio.features).filter((_, i) => i !== idx);
                      updateNestedCms('aiStudio', 'features', currentList);
                    }}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="ბლოკის წაშლა"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="ბეჯი (მაგ. მულტიმოდალური AI)"
                value={feat.badge || ''}
                onChange={(e) => updateFeature('badge', e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
              />
              <input
                type="text"
                placeholder="მოკლე სათაური (მობილური ტაბი)"
                value={feat.shortTitle || ''}
                onChange={(e) => updateFeature('shortTitle', e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
              />
              <input
                type="text"
                placeholder="სრული სათაური"
                value={feat.title || ''}
                onChange={(e) => updateFeature('title', e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-bold"
              />
            </div>
            <textarea
              rows={2}
              placeholder="აღწერა"
              value={feat.description || ''}
              onChange={(e) => updateFeature('description', e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs text-unar-gray"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="პუნქტი 1"
                value={feat.highlights?.[0] || ''}
                onChange={(e) => updateHighlight(0, e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
              />
              <input
                type="text"
                placeholder="პუნქტი 2"
                value={feat.highlights?.[1] || ''}
                onChange={(e) => updateHighlight(1, e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
              />
            </div>

            {pType === 'custom' && (
              <div className="mt-2 p-3.5 rounded-xl bg-slate-50 border border-[#E2E8F0] space-y-2.5">
                <span className="text-[11px] font-extrabold text-unar-navy block">ამ ბლოკის საკუთარი პრევიუ (მარჯვენა ეკრანი)</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="პრევიუს სათაური"
                    value={feat.customPreview?.title || ''}
                    onChange={(e) => updateCustomPreview('title', e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold"
                  />
                  <input
                    type="text"
                    placeholder="პრევიუს ბეჯი"
                    value={feat.customPreview?.badge || ''}
                    onChange={(e) => updateCustomPreview('badge', e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="პრევიუს მთავარი ტექსტი"
                  value={feat.customPreview?.body || ''}
                  onChange={(e) => updateCustomPreview('body', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs"
                />
                <textarea
                  rows={2}
                  placeholder="კოდის ფრაგმენტი (არასავალდებულო)"
                  value={feat.customPreview?.codeText || ''}
                  onChange={(e) => updateCustomPreview('codeText', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-mono"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="სურათის URL (არასავალდებულო)"
                    value={feat.customPreview?.imageUrl || ''}
                    onChange={(e) => updateCustomPreview('imageUrl', e.target.value)}
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs"
                  />
                  <label className="px-3 py-2 rounded-lg bg-unar-navy text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingStudioImg ? 'იტვირთება...' : 'სურათის ატვირთვა'}</span>
                    <input type="file" accept="image/*" onChange={(e) => handleUploadFeatureCustomImage(idx, e)} className="hidden" />
                  </label>
                </div>
                <input
                  type="text"
                  placeholder="ქვედა მინიშნება (არასავალდებულო)"
                  value={feat.customPreview?.note || ''}
                  onChange={(e) => updateCustomPreview('note', e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
