import React, { useEffect, useState } from 'react';
import { ArrowRight, Award, BookOpen, Clock, Compass, QrCode, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';

const FALLBACK_TRACKS = [
  {
    id: 'fallback-frontend',
    slug: '',
    title: 'Junior Frontend Developer',
    subtitle: '0-დან დასაქმებამდე · HTML, CSS, JavaScript, React',
    coursesCount: 4,
    estimatedHours: 42,
    hasCapstone: true,
  },
  {
    id: 'fallback-uiux',
    slug: '',
    title: 'UI/UX Product Designer Track',
    subtitle: 'Figma, დიზაინ-სისტემები და პორტფოლიო პროექტი',
    coursesCount: 3,
    estimatedHours: 32,
    hasCapstone: true,
  },
];

export function LandingTracksAndCertSection({ onOpenTracks, onOpenTrack }) {
  const [tracks, setTracks] = useState([]);

  useEffect(() => {
    let active = true;
    api.tracks
      .getAll()
      .then((res) => {
        if (active && Array.isArray(res) && res.length > 0) {
          setTracks(res.slice(0, 3));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const displayed = tracks.length > 0 ? tracks : FALLBACK_TRACKS;

  return (
    <section className="w-full py-16 lg:py-24 bg-[#FAFAFB] border-b border-[#E2E8F0]/70" id="career-tracks">
      <div className="max-w-[1640px] mx-auto px-6 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left: Career Tracks / Roadmaps */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-[#6C2BFF] text-[11px] font-bold uppercase tracking-wider">
                <Compass className="w-3.5 h-3.5" />
                <span>Career Tracks & QR სერტიფიკაცია</span>
              </span>
              <h2 className="text-2xl sm:text-4xl font-bold text-[#0B0719] tracking-tight leading-tight">
                კარიერული ბილიკები და QR-ით ვერიფიცირებული სერტიფიკატი
              </h2>
              <p className="text-sm sm:text-base text-[#464555] leading-relaxed max-w-2xl">
                გაიარე კურსები სტრუქტურირებული თანმიმდევრობით, ჩააბარე საფინალო პრაქტიკული პროექტი და მიიღე
                ოფიციალური A4 QR სერტიფიკატი LinkedIn-ზე 1-კლიკით დასამატებლად.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {displayed.slice(0, 2).map((track) => (
                <div
                  key={track.id}
                  onClick={() => (track.slug ? onOpenTrack(track) : onOpenTracks())}
                  className="group bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#6C2BFF]/50 p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <h3 className="text-base font-extrabold text-[#0B0719] group-hover:text-[#6C2BFF] transition-colors">
                      {track.title}
                    </h3>
                    {track.subtitle && (
                      <p className="text-xs text-[#464555] line-clamp-2">{track.subtitle}</p>
                    )}
                    <div className="flex items-center gap-3 pt-1 text-[11px] font-semibold text-[#464555]">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5 text-[#6C2BFF]" />
                        {track.coursesCount} კურსი
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#6C2BFF]" />
                        ~{track.estimatedHours} სთ
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#6C2BFF] inline-flex items-center gap-1">
                    <span>ბილიკის ნახვა</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenTracks}
              className="px-6 py-3 rounded-xl bg-[#0B0719] hover:bg-zinc-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <span>ყველა სასწავლო ბილიკის ნახვა</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right: Visual A4 QR-Verified Certificate Miniature */}
          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-md bg-white rounded-[26px] border-2 border-[#0B0719]/10 shadow-2xl p-6 sm:p-7 space-y-5 overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-[#6C2BFF] via-[#7C3AED] to-[#00C896]" />

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#0B0719] text-white flex items-center justify-center font-black text-xs">
                    U
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#0B0719] tracking-tight">
                      UnarA<span className="text-[#6C2BFF]">i</span> Academy
                    </p>
                    <p className="text-[10px] font-semibold text-[#777587] uppercase tracking-wider">
                      Official Accreditation
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">
                  <ShieldCheck className="w-3 h-3" />
                  <span>ვერიფიცირებული</span>
                </span>
              </div>

              <div className="py-4 border-y border-dashed border-[#E2E8F0] space-y-2 text-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#6C2BFF]">
                  Certificate of Completion
                </p>
                <p className="text-lg sm:text-xl font-black text-[#0B0719]">ნინო ბერიძე</p>
                <p className="text-xs text-[#464555]">წარმატებით დაასრულა კარიერული ბილიკი</p>
                <p className="text-sm font-extrabold text-[#6C2BFF]">
                  Junior Frontend Developer Track
                </p>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[10px] text-[#777587] font-semibold">სერიული ნომერი</p>
                  <p className="text-xs font-mono font-bold text-[#0B0719]">UNAR-TRK-2026-A8F2</p>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#006C49]">
                    <Award className="w-3 h-3" />
                    <span>LinkedIn & UnarPass Ready</span>
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-[#0B0719] shrink-0">
                  <QrCode className="w-12 h-12" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default LandingTracksAndCertSection;
