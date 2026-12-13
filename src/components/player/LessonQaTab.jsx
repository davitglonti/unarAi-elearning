import React from 'react';
import { Send, Play, Crown } from 'lucide-react';
import { UnarAvatarFrame } from '../UnarAvatarFrame';
import { useUserLevel } from '../../hooks/useUserLevel';
import { resolveBackendUrl } from '../../services/api';

export function LessonQaTab({
  questionsList,
  currentUser = null,
  newQuestionText,
  setNewQuestionText,
  includeTimestampInQuestion,
  setIncludeTimestampInQuestion,
  currentVideoTime,
  handleAddQuestion,
  handleSeekToTime,
  formatSeconds,
}) {
  const currentUserLevel = useUserLevel(currentUser);
  const currentUserIsPro = Boolean(currentUser?.isSubscribed || currentUser?.hasActiveOrganizationAccess);
  const currentUserAvatar = currentUser?.avatarUrl ? resolveBackendUrl(currentUser.avatarUrl) : '';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      
      {/* Ask a Question Box */}
      <form onSubmit={handleAddQuestion} className="bg-[#F4F4F6] p-4 sm:p-5 rounded-2xl border border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-bold text-xs text-[#0B0719] uppercase tracking-wider">დასვით კითხვა</span>
          <label className="flex items-center gap-2 text-xs text-totc-cyan cursor-pointer">
            <input
              type="checkbox"
              checked={includeTimestampInQuestion}
              onChange={(e) => setIncludeTimestampInQuestion(e.target.checked)}
              className="rounded border-[#E2E8F0] text-totc-teal focus:ring-0"
            />
            <span>მიმდინარე დროის მონიშვნა ({formatSeconds(currentVideoTime)})</span>
          </label>
        </div>

        <textarea
          rows="2"
          required
          placeholder="დაუსვით კითხვა ინსტრუქტორს ამ ლექციასთან დაკავშირებით..."
          value={newQuestionText}
          onChange={(e) => setNewQuestionText(e.target.value)}
          className="w-full px-4 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs text-[#0B0719] focus:outline-none focus:border-totc-teal"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 rounded-full font-bold text-xs bg-totc-teal text-white hover:bg-totc-teal-dark shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>კითხვის გაგზავნა</span>
          </button>
        </div>
      </form>

      {/* Questions Thread */}
      <div className="space-y-4">
        {questionsList.map((q) => {
          const isMe = Boolean(q.isCurrentUser || (currentUser?.fullName && q.author === currentUser.fullName));
          const displayAuthor = isMe && currentUser?.fullName ? currentUser.fullName : q.author;
          const displayAvatar = isMe
            ? currentUserAvatar
            : q.avatar && !q.avatar.includes('testimonial_avatar')
              ? resolveBackendUrl(q.avatar)
              : '';
          const displayLevel = isMe ? currentUserLevel : (q.level || 1);
          const displayIsPro = isMe ? currentUserIsPro : Boolean(q.isPro);

          return (
          <div key={q.id} className="p-4 sm:p-5 bg-[#F4F4F6] rounded-2xl border border-[#E2E8F0] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="pl-1 pt-0.5 shrink-0">
                  <UnarAvatarFrame
                    level={displayLevel}
                    size={36}
                    src={displayAvatar}
                    name={displayAuthor}
                    showBadge={true}
                    isPro={displayIsPro}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-xs text-[#0B0719]">{displayAuthor}</span>
                  {displayIsPro && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-gradient-to-r from-[#0B0719] via-[#271252] to-[#B45309] border border-amber-400/70 text-amber-200 text-[9px] font-black uppercase tracking-wide">
                      <Crown className="w-2.5 h-2.5 text-amber-300 fill-amber-300" />
                      <span>{currentUser?.hasActiveOrganizationAccess && !currentUser?.isSubscribed && isMe ? 'B2B' : 'PRO'}</span>
                    </span>
                  )}
                  <span className="text-[10px] text-[#464555]">{q.date}</span>
                </div>
              </div>

              {q.timestamp !== 'General' && (
                <button
                  onClick={() => handleSeekToTime(q.timeSeconds)}
                  className="px-2.5 py-1 rounded-full bg-totc-cyan/15 text-totc-cyan font-mono text-[11px] font-bold hover:bg-totc-cyan hover:text-[#0B0719] transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Play className="w-2.5 h-2.5 fill-current" />
                  <span>{q.timestamp}</span>
                </button>
              )}
            </div>

            <p className="text-xs text-[#0B0719] leading-relaxed pl-12">
              {q.question}
            </p>

            {/* Replies */}
            {q.replies && q.replies.length > 0 && (
              <div className="ml-12 mt-3 space-y-2 border-l-2 border-[#E2E8F0] pl-4">
                {q.replies.map((reply, rIdx) => {
                  const replyAvatar = reply.avatar && !reply.avatar.includes('testimonial_avatar')
                    ? resolveBackendUrl(reply.avatar)
                    : '';
                  return (
                  <div key={rIdx} className="bg-white/75 p-3 rounded-xl border border-[#E2E8F0] space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <div className="pl-0.5 shrink-0">
                        <UnarAvatarFrame
                          level={reply.level || 4}
                          size={28}
                          src={replyAvatar}
                          name={reply.author}
                          showBadge={true}
                          isPro={Boolean(reply.isPro)}
                        />
                      </div>
                      <span className="font-bold text-xs text-totc-cyan">{reply.author}</span>
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-700 text-[9px] font-bold uppercase">
                        Instructor
                      </span>
                    </div>
                    <p className="text-xs text-[#464555] leading-relaxed pl-9">
                      {reply.text}
                    </p>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
          );
        })}
      </div>

    </div>
  );
}
export default LessonQaTab;
