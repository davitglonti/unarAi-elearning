import React, { useEffect, useState } from 'react';
import { ArrowRight, Award, Compass } from 'lucide-react';
import { api } from '../../../services/api';

export default function StudentActiveTracksCard({ currentUser, setActivePage }) {
  const [myTracks, setMyTracks] = useState([]);

  useEffect(() => {
    if (!currentUser?.id) return;
    let active = true;
    api.tracks
      .getMy()
      .then((res) => {
        if (active && Array.isArray(res)) setMyTracks(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  if (myTracks.length === 0) return null;

  return (
    <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-[#0B0719]">ჩემი სასწავლო ბილიკები</h2>
            <p className="text-[11px] text-[#777587]">კარიერული Roadmap პროგრესი</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActivePage('tracks')}
          className="text-xs font-bold text-[#7C3AED] hover:underline cursor-pointer"
        >
          ყველა ბილიკი →
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {myTracks.slice(0, 2).map((track) => (
          <div
            key={track.id}
            onClick={() => setActivePage('track-detail', track)}
            className="p-4 rounded-2xl bg-[#FAFAFB] border border-[#E2E8F0] hover:border-[#7C3AED]/50 transition-all cursor-pointer space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-[#0B0719] truncate">{track.title}</h3>
                <p className="text-[11px] text-[#464555]">
                  {track.completedCoursesCount}/{track.coursesCount} კურსი დასრულებული
                </p>
              </div>
              {track.hasCertificate ? (
                <Award className="w-4 h-4 text-[#006C49] shrink-0" />
              ) : (
                <span className="text-xs font-extrabold text-[#7C3AED] shrink-0">{track.progressPercentage}%</span>
              )}
            </div>

            <div className="w-full h-1.5 bg-[#E4E4E9] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#7C3AED] rounded-full transition-all"
                style={{ width: `${track.progressPercentage}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-bold text-[#6D28D9]">
              <span className="truncate">
                {track.nextCourseTitle
                  ? `შემდეგი: ${track.nextStepOrder}. ${track.nextCourseTitle}`
                  : track.hasCertificate
                  ? 'სერტიფიკატი გაცემულია'
                  : 'საფინალო ეტაპი'}
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
