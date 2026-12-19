import React, { useEffect, useState, useMemo } from 'react';
import {
  Compass,
  Clock,
  BookOpen,
  Award,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Briefcase,
  Layers,
  Loader2,
} from 'lucide-react';
import { api } from '../services/api';

const LEVEL_FILTERS = [
  { id: 'ALL', label: 'ყველა დონე' },
  { id: 'Beginner', label: 'დამწყები' },
  { id: 'Intermediate', label: 'საშუალო' },
  { id: 'Advanced', label: 'გაძლიერებული' },
];

function levelLabel(level) {
  const key = String(level || '').toLowerCase();
  if (key.includes('inter')) return 'საშუალო';
  if (key.includes('adv')) return 'გაძლიერებული';
  return 'დამწყები';
}

export default function TracksPage({ currentUser, setActivePage, onOpenTrack }) {
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [levelFilter, setLevelFilter] = useState('ALL');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.tracks
      .getAll()
      .then((res) => {
        if (!active) return;
        setTracks(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (active) setTracks([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  const filteredTracks = useMemo(() => {
    if (levelFilter === 'ALL') return tracks;
    return tracks.filter((t) => String(t.level || '').toLowerCase() === levelFilter.toLowerCase());
  }, [tracks, levelFilter]);

  const openTrack = (track) => {
    if (onOpenTrack) {
      onOpenTrack(track);
      return;
    }
    setActivePage('track-detail', track);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] pt-28 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-[28px] bg-white border border-[#E2E8F0] shadow-unar-card p-6 sm:p-10">
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#7C3AED]/10 blur-3xl pointer-events-none" />
          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F4F6] border border-[#7C3AED]/20 text-[#6D28D9] text-xs font-bold">
                <Compass className="w-3.5 h-3.5" />
                <span>კარიერული სასწავლო ბილიკები</span>
              </span>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-[#0B0719] tracking-tight leading-tight">
                0-დან დასაქმებამდე — სტრუქტურირებული პროფესიული ბილიკები
              </h1>
              <p className="text-sm text-[#464555] leading-relaxed">
                თითოეული ბილიკი აერთიანებს რამდენიმე კურსს სწორი თანმიმდევრობით, გაერთიანებულ პროგრეს-ბარს,
                საფინალო პრაქტიკულ პროექტს და ვერიფიცირებულ Track სერტიფიკატს.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              {LEVEL_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLevelFilter(f.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    levelFilter === f.id
                      ? 'bg-[#7C3AED] text-white shadow-sm'
                      : 'bg-[#F4F4F6] text-[#464555] hover:bg-[#E4E4E9]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Grid */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-xs font-bold text-[#464555]">
            <Loader2 className="w-6 h-6 animate-spin text-[#7C3AED]" />
            <span>ბილიკები იტვირთება...</span>
          </div>
        ) : filteredTracks.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#E2E8F0] p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#F4F4F6] text-[#7C3AED] flex items-center justify-center mx-auto">
              <Layers className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#0B0719]">სასწავლო ბილიკები მალე დაემატება</h2>
              <p className="text-xs text-[#464555] max-w-md mx-auto">
                ამ ეტაპზე შეგიძლიათ აირჩიოთ ცალკეული კურსები ჩვენი კატალოგიდან.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('courses')}
              className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>კურსების კატალოგი</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTracks.map((track) => (
              <article
                key={track.id}
                onClick={() => openTrack(track)}
                className="group bg-white rounded-[24px] border border-[#E2E8F0] hover:border-[#7C3AED]/50 shadow-unar-card hover:shadow-lg transition-all p-6 flex flex-col justify-between gap-5 cursor-pointer"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-[#F4F4F6] text-[#6D28D9] text-[11px] font-bold">
                      {levelLabel(track.level)}
                    </span>
                    {track.hasCertificate ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                        <Award className="w-3.5 h-3.5" />
                        <span>სერტიფიცირებული</span>
                      </span>
                    ) : track.hasCapstone ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                        <Sparkles className="w-3 h-3" />
                        <span>საფინალო პროექტი</span>
                      </span>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-lg font-extrabold text-[#0B0719] group-hover:text-[#7C3AED] transition-colors leading-snug">
                      {track.title}
                    </h2>
                    {track.subtitle && (
                      <p className="text-xs font-semibold text-[#6D28D9]">{track.subtitle}</p>
                    )}
                    {track.description && (
                      <p className="text-xs text-[#464555] line-clamp-2 leading-relaxed">
                        {track.description}
                      </p>
                    )}
                  </div>

                  {/* Meta pills */}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#464555] font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 text-[#7C3AED]" />
                      {track.coursesCount} კურსი
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#7C3AED]" />
                      ~{track.estimatedHours} სთ
                    </span>
                    {track.targetRole && (
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5 text-[#006C49]" />
                        {track.targetRole}
                      </span>
                    )}
                  </div>

                  {/* Step preview pills */}
                  {Array.isArray(track.courseTitles) && track.courseTitles.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {track.courseTitles.slice(0, 4).map((title, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-[#FAFAFB] border border-[#E2E8F0] text-[11px] font-medium text-[#464555] truncate max-w-full"
                        >
                          {idx + 1}. {title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Progress + CTA */}
                <div className="space-y-3 pt-4 border-t border-[#E2E8F0]">
                  {(track.isEnrolled || track.progressPercentage > 0) && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-[#0B0719]">პროგრესი: {track.progressPercentage}%</span>
                        <span className="text-[#006C49]">
                          {track.completedCoursesCount}/{track.coursesCount} კურსი
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#E4E4E9] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#7C3AED] rounded-full transition-all duration-500"
                          style={{ width: `${track.progressPercentage}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs font-bold text-[#7C3AED]">
                    <span className="inline-flex items-center gap-1.5">
                      {track.hasCertificate ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-[#006C49]" />
                          <span className="text-[#006C49]">ნახე სერტიფიკატი</span>
                        </>
                      ) : track.isEnrolled ? (
                        <span>გააგრძელე ბილიკი</span>
                      ) : (
                        <span>ბილიკის ნახვა</span>
                      )}
                    </span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
