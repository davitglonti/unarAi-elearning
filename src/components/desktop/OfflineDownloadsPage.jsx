import React, { useState } from 'react';
import {
  HardDriveDownload,
  Play,
  Trash2,
  ShieldCheck,
  Clock,
  BookOpen,
  X,
  Compass,
  FolderArchive,
} from 'lucide-react';
import { useDesktopOfflineVideos, formatBytes } from '../../hooks/useDesktopOfflineVideos';

export default function OfflineDownloadsPage({ currentUser, setActivePage }) {
  const {
    items,
    totalBytes,
    loading,
    deleteLesson,
    clearAll,
    getStreamUrl,
  } = useDesktopOfflineVideos(currentUser);

  const [playingItem, setPlayingItem] = useState(null);
  const [playingStreamUrl, setPlayingStreamUrl] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const handlePlayOffline = async (item) => {
    const streamUrl = await getStreamUrl(item.lessonId);
    if (!streamUrl) return;
    setPlayingItem(item);
    setPlayingStreamUrl(streamUrl);
  };

  const handleDelete = async (lessonId) => {
    if (playingItem?.lessonId === lessonId) {
      setPlayingItem(null);
      setPlayingStreamUrl('');
    }
    await deleteLesson(lessonId);
  };

  const handleClearAll = async () => {
    setPlayingItem(null);
    setPlayingStreamUrl('');
    setConfirmClear(false);
    await clearAll();
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 lg:px-10 py-6 space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-[#E4E4E7] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#F5F2FF] border border-[#7C3AED]/25 flex items-center justify-center shrink-0">
            <HardDriveDownload className="w-6 h-6 text-[#6C2BFF]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-[#0B0719]">ჩამოტვირთული ლექციები</h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                AES-256 დაცული
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#52525B] mt-1">
              უყურე შენახულ ვიდეო გაკვეთილებს ინტერნეტის გარეშე, მყისიერი ჩატვირთვით.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-4 py-2 rounded-xl bg-[#F4F4F6] border border-[#E4E4E7] text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">დაკავებული ადგილი</div>
            <div className="text-sm font-extrabold text-[#0B0719]">
              {formatBytes(totalBytes)} · {items.length} ლექცია
            </div>
          </div>

          {items.length > 0 && (
            confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  დადასტურება
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-2 rounded-xl bg-[#F4F4F6] text-[#3F3F46] text-xs font-semibold cursor-pointer"
                >
                  გაუქმება
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ყველას წაშლა</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Inline Offline Video Player Stage */}
      {playingItem && playingStreamUrl && (
        <div className="bg-white rounded-2xl border border-[#E4E4E7] overflow-hidden shadow-md">
          <div className="px-5 py-3.5 border-b border-[#E4E4E7] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 text-[10px] font-bold uppercase">
                  ოფლაინ რეჟიმი
                </span>
                {playingItem.courseTitle && (
                  <span className="text-xs text-[#71717A] truncate">{playingItem.courseTitle}</span>
                )}
              </div>
              <h2 className="text-sm sm:text-base font-bold text-[#0B0719] truncate mt-0.5">
                {playingItem.lessonTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setPlayingItem(null);
                setPlayingStreamUrl('');
              }}
              className="p-2 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E7] text-[#3F3F46] cursor-pointer"
              title="დახურვა"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative bg-black aspect-video max-h-[62vh] w-full flex items-center justify-center select-none">
            <video
              key={playingStreamUrl}
              src={playingStreamUrl}
              controls
              autoPlay
              controlsList="nodownload"
              disablePictureInPicture
              onContextMenu={(e) => e.preventDefault()}
              className="w-full h-full object-contain"
            />
            {currentUser?.email && (
              <div className="pointer-events-none absolute top-4 right-5 text-[11px] font-mono text-white/25 select-none">
                {currentUser.email}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Downloaded Videos Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((sk) => (
            <div key={sk} className="h-36 rounded-2xl bg-white border border-[#E4E4E7] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E4E4E7] p-12 text-center space-y-4 max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-[#F5F2FF] mx-auto flex items-center justify-center">
            <FolderArchive className="w-8 h-8 text-[#6C2BFF]" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-extrabold text-[#0B0719]">ჩამოტვირთული ვიდეოები ჯერ არ გაქვს</h2>
            <p className="text-xs sm:text-sm text-[#52525B] max-w-md mx-auto leading-relaxed">
              გახსენი ნებისმიერი კურსი და სილაბუსში დააჭირე ლექციის გვერდით ჩამოტვირთვის ღილაკს — ვიდეო დაშიფრულად შეინახება ოფლაინ ყურებისთვის.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            className="px-5 py-2.5 rounded-xl bg-[#6C2BFF] hover:bg-[#5218E5] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            <span>ჩემს კურსებზე გადასვლა</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((item) => {
            const isPlayingThis = playingItem?.lessonId === item.lessonId;
            return (
              <div
                key={item.lessonId}
                className={`bg-white rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-all ${
                  isPlayingThis ? 'border-[#6C2BFF] shadow-md' : 'border-[#E4E4E7] hover:border-[#6C2BFF]/40'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#71717A]">
                    <span className="inline-flex items-center gap-1.5 truncate font-semibold">
                      <BookOpen className="w-3.5 h-3.5 text-[#6C2BFF] shrink-0" />
                      <span className="truncate">{item.courseTitle || 'UnarAi კურსი'}</span>
                    </span>
                    <span className="font-mono font-bold shrink-0">{formatBytes(item.sizeBytes)}</span>
                  </div>

                  <h3 className="text-sm font-bold text-[#0B0719] line-clamp-2 leading-snug">
                    {item.lessonTitle}
                  </h3>

                  <div className="flex items-center gap-3 text-[11px] text-[#71717A]">
                    {item.durationMinutes > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.durationMinutes} წთ
                      </span>
                    )}
                    <span className="text-emerald-600 font-semibold">ოფლაინ მზადაა ✓</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#E4E4E7]">
                  <button
                    type="button"
                    onClick={() => handlePlayOffline(item)}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#6C2BFF] hover:bg-[#5218E5] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>{isPlayingThis ? 'მიმდინარეობს...' : 'ყურება'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.lessonId)}
                    title="წაშლა მოწყობილობიდან"
                    className="p-2 rounded-xl bg-[#F4F4F6] hover:bg-rose-50 text-[#71717A] hover:text-rose-600 border border-[#E4E4E7] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
