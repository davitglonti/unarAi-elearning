import React from 'react';
import { Plus, Trash2 } from 'lucide-react';

export function AiStudioProjectExamPreviews({
  projectP,
  examP,
  examples,
  updateAiStudioPreview,
}) {
  return (
    <>
      {/* Preview 3: Project & Examples */}
      <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-unar-teal">3. პერსონალური პროექტი და მაგალითები</span>
          <button
            type="button"
            onClick={() => updateAiStudioPreview('project', 'examples', [...examples, { title: `მაგალითი ${examples.length + 1}`, prompt: '', answer: '' }])}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-unar-navy text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> მაგალითის დამატება
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="პროექტის ლეიბლი"
            value={projectP.projectLabel || ''}
            onChange={(e) => updateAiStudioPreview('project', 'projectLabel', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
          />
          <input
            type="text"
            placeholder="ეტაპი (მაგ. ეტაპი 3 / 6)"
            value={projectP.stageLabel || ''}
            onChange={(e) => updateAiStudioPreview('project', 'stageLabel', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
          />
          <input
            type="text"
            placeholder="მაგალითების სათაური"
            value={projectP.examplesHeader || ''}
            onChange={(e) => updateAiStudioPreview('project', 'examplesHeader', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
          />
        </div>
        <input
          type="text"
          placeholder="პროექტის დასახელება"
          value={projectP.projectTitle || ''}
          onChange={(e) => updateAiStudioPreview('project', 'projectTitle', e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-bold"
        />
        <textarea
          rows={2}
          placeholder="გაკვეთილის დავალება"
          value={projectP.projectTask || ''}
          onChange={(e) => updateAiStudioPreview('project', 'projectTask', e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
        />
        {examples.map((ex, eIdx) => (
          <div key={eIdx} className="p-3 rounded-lg bg-slate-50 border border-[#E2E8F0] space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="მაგალითის სათაური"
                value={ex.title || ''}
                onChange={(e) => {
                  const next = [...examples];
                  next[eIdx] = { ...next[eIdx], title: e.target.value };
                  updateAiStudioPreview('project', 'examples', next);
                }}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold"
              />
              {examples.length > 1 && (
                <button
                  type="button"
                  onClick={() => updateAiStudioPreview('project', 'examples', examples.filter((_, i) => i !== eIdx))}
                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <input
              type="text"
              placeholder="კითხვა / პირობა"
              value={ex.prompt || ''}
              onChange={(e) => {
                const next = [...examples];
                next[eIdx] = { ...next[eIdx], prompt: e.target.value };
                updateAiStudioPreview('project', 'examples', next);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
            />
            <input
              type="text"
              placeholder="ამოხსნა"
              value={ex.answer || ''}
              onChange={(e) => {
                const next = [...examples];
                next[eIdx] = { ...next[eIdx], answer: e.target.value };
                updateAiStudioPreview('project', 'examples', next);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
            />
          </div>
        ))}
      </div>

      {/* Preview 4: Exam & Flashcard */}
      <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
        <span className="text-xs font-extrabold text-unar-teal block">4. გამოცდა და ფლეშბარათი</span>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            placeholder="ბარათის წინა ბეჯი"
            value={examP.questionBadge || ''}
            onChange={(e) => updateAiStudioPreview('exam', 'questionBadge', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
          />
          <input
            type="text"
            placeholder="ბარათის უკანა ბეჯი"
            value={examP.answerBadge || ''}
            onChange={(e) => updateAiStudioPreview('exam', 'answerBadge', e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
          />
        </div>
        <input
          type="text"
          placeholder="ფლეშბარათის კითხვა"
          value={examP.question || ''}
          onChange={(e) => updateAiStudioPreview('exam', 'question', e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-bold"
        />
        <input
          type="text"
          placeholder="თემის მინიშნება"
          value={examP.topicHint || ''}
          onChange={(e) => updateAiStudioPreview('exam', 'topicHint', e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
        />
        <input
          type="text"
          placeholder="სწორი პასუხის სათაური"
          value={examP.answerTitle || ''}
          onChange={(e) => updateAiStudioPreview('exam', 'answerTitle', e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-bold"
        />
        <textarea
          rows={2}
          placeholder="სწორი პასუხის განმარტება"
          value={examP.answerBody || ''}
          onChange={(e) => updateAiStudioPreview('exam', 'answerBody', e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-lg bg-slate-50 border border-[#E2E8F0] space-y-2">
            <input
              type="text"
              placeholder="ქვედა ბარათი 1 ლეიბლი"
              value={examP.card1Label || ''}
              onChange={(e) => updateAiStudioPreview('exam', 'card1Label', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
            />
            <input
              type="text"
              placeholder="ქვედა ბარათი 1 სათაური"
              value={examP.card1Title || ''}
              onChange={(e) => updateAiStudioPreview('exam', 'card1Title', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold"
            />
            <input
              type="text"
              placeholder="ქვედა ბარათი 1 აღწერა"
              value={examP.card1Desc || ''}
              onChange={(e) => updateAiStudioPreview('exam', 'card1Desc', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
            />
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-[#E2E8F0] space-y-2">
            <input
              type="text"
              placeholder="ქვედა ბარათი 2 ლეიბლი"
              value={examP.card2Label || ''}
              onChange={(e) => updateAiStudioPreview('exam', 'card2Label', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
            />
            <input
              type="text"
              placeholder="ქვედა ბარათი 2 სათაური"
              value={examP.card2Title || ''}
              onChange={(e) => updateAiStudioPreview('exam', 'card2Title', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold"
            />
            <input
              type="text"
              placeholder="ქვედა ბარათი 2 აღწერა"
              value={examP.card2Desc || ''}
              onChange={(e) => updateAiStudioPreview('exam', 'card2Desc', e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
            />
          </div>
        </div>
      </div>
    </>
  );
}
