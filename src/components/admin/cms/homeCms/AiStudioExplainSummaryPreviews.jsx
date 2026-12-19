import React from 'react';
import { Upload, Plus, Trash2 } from 'lucide-react';

export function AiStudioExplainSummaryPreviews({
  explainP,
  summaryP,
  chapters,
  updateAiStudioPreview,
  uploadingStudioImg,
  handleUploadAiStudioImage,
}) {
  return (
    <>
      {/* Preview 1: Explain */}
      <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-unar-teal">1. ვიდეო პლეერისა და AI ახსნის პრევიუ</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateAiStudioPreview('explain', 'mode', 'code')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                (explainP.mode || 'code') === 'code' ? 'bg-unar-teal text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              კოდის ბლოკი
            </button>
            <button
              type="button"
              onClick={() => updateAiStudioPreview('explain', 'mode', 'image')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                explainP.mode === 'image' ? 'bg-unar-teal text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              საკუთარი სურათი
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="მოდულის სათაური"
            value={explainP.moduleTitle || ''}
            onChange={(e) => updateAiStudioPreview('explain', 'moduleTitle', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
          />
          <input
            type="text"
            placeholder="მიმდინარე დრო (მაგ. 14:28)"
            value={explainP.currentTime || ''}
            onChange={(e) => updateAiStudioPreview('explain', 'currentTime', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-mono"
          />
          <input
            type="text"
            placeholder="სრული დრო (მაგ. 38:10)"
            value={explainP.totalTime || ''}
            onChange={(e) => updateAiStudioPreview('explain', 'totalTime', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-mono"
          />
        </div>

        {explainP.mode === 'image' ? (
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-slate-50 border border-[#E2E8F0]">
            <input
              type="text"
              placeholder="სურათის URL (/uploads/...)"
              value={explainP.imageUrl || ''}
              onChange={(e) => updateAiStudioPreview('explain', 'imageUrl', e.target.value)}
              className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs"
            />
            <label className="px-3 py-2 rounded-lg bg-unar-navy text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingStudioImg ? 'იტვირთება...' : 'სურათის ატვირთვა'}</span>
              <input type="file" accept="image/*" onChange={handleUploadAiStudioImage} className="hidden" />
            </label>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="ფაილის სახელი (მაგ. CacheMiddleware.cs)"
                value={explainP.fileName || ''}
                onChange={(e) => updateAiStudioPreview('explain', 'fileName', e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-mono"
              />
              <input
                type="text"
                placeholder="სტატუსი (მაგ. დაპაუზებულია · 14:28)"
                value={explainP.pauseLabel || ''}
                onChange={(e) => updateAiStudioPreview('explain', 'pauseLabel', e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="კოდის ხაზი 01"
                value={explainP.codeLine1 || ''}
                onChange={(e) => updateAiStudioPreview('explain', 'codeLine1', e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-mono"
              />
              <input
                type="text"
                placeholder="კოდის ხაზი 02 (მონიშნული)"
                value={explainP.codeLine2 || ''}
                onChange={(e) => updateAiStudioPreview('explain', 'codeLine2', e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-mono"
              />
              <input
                type="text"
                placeholder="კოდის ხაზი 03"
                value={explainP.codeLine3 || ''}
                onChange={(e) => updateAiStudioPreview('explain', 'codeLine3', e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-mono"
              />
            </div>
          </>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="პლეერის AI ღილაკი"
            value={explainP.aiButtonLabel || ''}
            onChange={(e) => updateAiStudioPreview('explain', 'aiButtonLabel', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
          />
          <input
            type="text"
            placeholder="ქვედა ახსნის სათაური"
            value={explainP.explanationTitle || ''}
            onChange={(e) => updateAiStudioPreview('explain', 'explanationTitle', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
          />
          <input
            type="text"
            placeholder="ქვედა ახსნის ბეჯი"
            value={explainP.explanationBadge || ''}
            onChange={(e) => updateAiStudioPreview('explain', 'explanationBadge', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
          />
        </div>
        <textarea
          rows={2}
          placeholder="AI ახსნის ტექსტი"
          value={explainP.explanationText || ''}
          onChange={(e) => updateAiStudioPreview('explain', 'explanationText', e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
        />
      </div>

      {/* Preview 2: Chapters & Summary */}
      <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-unar-teal">2. ლექციის თავები და კონსპექტი</span>
          <button
            type="button"
            onClick={() => updateAiStudioPreview('summary', 'chapters', [...chapters, { time: '30:00', title: 'პრაქტიკული დებაგინგი და Best Practices', duration: '05:00', summary: 'რეალური ქეისების გარჩევა და შეჯამება' }])}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-unar-navy text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> თავის დამატება
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="სათაური"
            value={summaryP.headerTitle || ''}
            onChange={(e) => updateAiStudioPreview('summary', 'headerTitle', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
          />
          <input
            type="text"
            placeholder="ძიების ტექსტი"
            value={summaryP.searchLabel || ''}
            onChange={(e) => updateAiStudioPreview('summary', 'searchLabel', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
          />
          <input
            type="text"
            placeholder="კონსპექტის ლეიბლი"
            value={summaryP.summaryLabel || ''}
            onChange={(e) => updateAiStudioPreview('summary', 'summaryLabel', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
          />
        </div>
        {chapters.map((ch, cIdx) => (
          <div key={cIdx} className="p-3 rounded-lg bg-slate-50 border border-[#E2E8F0] space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="00:00"
                value={ch.time || ''}
                onChange={(e) => {
                  const next = [...chapters];
                  next[cIdx] = { ...next[cIdx], time: e.target.value };
                  updateAiStudioPreview('summary', 'chapters', next);
                }}
                className="w-20 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-mono"
              />
              <input
                type="text"
                placeholder="თავის სათაური"
                value={ch.title || ''}
                onChange={(e) => {
                  const next = [...chapters];
                  next[cIdx] = { ...next[cIdx], title: e.target.value };
                  updateAiStudioPreview('summary', 'chapters', next);
                }}
                className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold"
              />
              <input
                type="text"
                placeholder="06:15"
                value={ch.duration || ''}
                onChange={(e) => {
                  const next = [...chapters];
                  next[cIdx] = { ...next[cIdx], duration: e.target.value };
                  updateAiStudioPreview('summary', 'chapters', next);
                }}
                className="w-20 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-mono"
              />
              {chapters.length > 1 && (
                <button
                  type="button"
                  onClick={() => updateAiStudioPreview('summary', 'chapters', chapters.filter((_, i) => i !== cIdx))}
                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <input
              type="text"
              placeholder="ამ თავის AI კონსპექტი"
              value={ch.summary || ''}
              onChange={(e) => {
                const next = [...chapters];
                next[cIdx] = { ...next[cIdx], summary: e.target.value };
                updateAiStudioPreview('summary', 'chapters', next);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
            />
          </div>
        ))}
      </div>
    </>
  );
}
