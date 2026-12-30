import React from 'react';
import { Maximize, Minimize, ShieldAlert } from 'lucide-react';
import { WATERMARK_POSITIONS } from '../player/bunnyPlayerHelpers';
import { buildForensicWatermarkLabel } from '../player/forensicWatermark';

/**
 * Hardened Study Party video player stage with anti-download guards,
 * persistent UnarAi logo, container fullscreen, moving forensic watermark,
 * subtle diagonal ghost stamp, privacy blur curtain, and live reaction overlays.
 */
export default function StudyPartyVideoStage({
  playerContainerRef,
  videoRef,
  playbackMode,
  activeVideoSrc,
  embedSrc,
  room,
  normalizedCode,
  activeUser,
  watermarkSrc,
  siteName,
  wmIndex,
  wmTick,
  isFullscreen,
  isPrivacyBlurred,
  drmNotice,
  syncNotice,
  floatingReactions,
  handleContextMenu,
  toggleContainerFullscreen,
  handleVideoError,
  broadcastSync,
  onTimeUpdate,
  isApplyingRemoteRef,
}) {
  const watermarkLabel = buildForensicWatermarkLabel({
    user: activeUser,
    roomCode: room?.code || normalizedCode,
    now: new Date(wmTick),
  });

  return (
    <div
      ref={playerContainerRef}
      onContextMenu={handleContextMenu}
      onDragStart={(e) => {
        e.preventDefault();
        return false;
      }}
      className="relative rounded-2xl overflow-hidden bg-black aspect-video border border-white/10 shadow-2xl select-none"
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
    >
      {playbackMode !== 'iframe' && activeVideoSrc ? (
        <video
          key={activeVideoSrc}
          ref={videoRef}
          src={activeVideoSrc}
          controls
          playsInline
          disablePictureInPicture
          disableRemotePlayback
          controlsList="nodownload noplaybackrate nofullscreen"
          preload="metadata"
          onContextMenu={handleContextMenu}
          onDragStart={(e) => {
            e.preventDefault();
            return false;
          }}
          className={`w-full h-full object-contain bg-black transition-all duration-300 ${
            isPrivacyBlurred ? 'blur-xl brightness-50' : ''
          }`}
          style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
          onError={handleVideoError}
          onLoadedMetadata={() => {
            const video = videoRef.current;
            if (video && room?.lastPositionSeconds > 0) {
              isApplyingRemoteRef.current = true;
              video.currentTime = room.lastPositionSeconds;
              window.setTimeout(() => {
                isApplyingRemoteRef.current = false;
              }, 500);
            }
          }}
          onTimeUpdate={(e) => onTimeUpdate(Math.floor(e.currentTarget.currentTime || 0))}
          onPlay={() => broadcastSync('play')}
          onPause={() => broadcastSync('pause')}
          onSeeked={() => broadcastSync('seek')}
          onRateChange={() => broadcastSync('rate')}
        />
      ) : embedSrc ? (
        <iframe
          src={embedSrc}
          title={room?.lessonTitle || 'Study Party Video'}
          className={`w-full h-full border-0 transition-all duration-300 ${
            isPrivacyBlurred ? 'blur-xl brightness-50' : ''
          }`}
          allow="accelerometer; gyroscope; autoplay; encrypted-media; fullscreen"
          allowFullScreen
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-sm text-white/60">
          ვიდეო ნაკადი ვერ ჩაიტვირთა.
        </div>
      )}

      {/* Persistent Top-Right UnarAi Broadcast Logo Watermark */}
      <img
        src={watermarkSrc}
        alt={siteName || 'UnarAi'}
        draggable={false}
        className="pointer-events-none select-none absolute top-3 right-3 sm:top-4 sm:right-4 z-20 w-7 h-7 sm:w-8 sm:h-8 object-contain opacity-85 drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]"
      />

      {/* Container Fullscreen Toggle (keeps logo & forensic watermark visible in fullscreen) */}
      <button
        type="button"
        onClick={toggleContainerFullscreen}
        className="absolute top-3 left-3 sm:top-4 sm:left-4 z-30 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/55 hover:bg-black/80 backdrop-blur-md border border-white/15 text-white/90 text-[11px] font-semibold transition-colors cursor-pointer"
        title={isFullscreen ? 'სრული ეკრანიდან გასვლა' : 'დაცული სრული ეკრანი'}
        aria-label={isFullscreen ? 'სრული ეკრანიდან გასვლა' : 'სრული ეკრანი'}
      >
        {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
        <span className="hidden sm:inline">{isFullscreen ? 'გასვლა' : 'სრული ეკრანი'}</span>
      </button>

      {/* Subtle Diagonal Ghost Watermark (prevents corner cropping leaks) */}
      <div className="pointer-events-none select-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
        <div className="-rotate-12 text-[11px] sm:text-sm font-mono font-semibold text-white/[0.06] tracking-[0.18em] whitespace-nowrap">
          {watermarkLabel}
        </div>
      </div>

      {/* Dynamic Moving Forensic Watermark (Email • Short ID • Room • Time) */}
      <div
        style={WATERMARK_POSITIONS[wmIndex]}
        className="pointer-events-none select-none absolute z-20 opacity-30 text-[10px] sm:text-[11px] font-mono text-white/95 tracking-wider bg-black/30 px-2.5 py-0.5 rounded-md backdrop-blur-[1px] border border-white/10 transition-all duration-1000 ease-in-out"
      >
        {watermarkLabel}
      </div>

      {/* Privacy Blur Curtain (tab hidden or PrintScreen pressed) */}
      {isPrivacyBlurred && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/55 backdrop-blur-md text-center p-4">
          <ShieldAlert className="w-8 h-8 text-[#A78BFA] mb-2" />
          <p className="text-xs sm:text-sm font-bold text-white">
            ვიდეო დროებით დაფარულია უსაფრთხოების რეჟიმში
          </p>
          <p className="text-[11px] text-white/70 mt-1">
            დაბრუნდით ამ ჩანართზე სანახავად
          </p>
        </div>
      )}

      {/* DRM Notice Toast */}
      {drmNotice && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-black/90 backdrop-blur-md border border-rose-400/40 text-[11px] sm:text-xs font-bold text-rose-100 shadow-2xl flex items-center gap-2 max-w-[92%] text-center">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{drmNotice}</span>
        </div>
      )}

      {/* Sync toast overlay */}
      {syncNotice && (
        <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-[#A78BFA]/40 text-xs font-bold text-[#DDD6FE] shadow-lg">
          {syncNotice}
        </div>
      )}

      {/* Floating Emoji Reactions */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        {floatingReactions.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.left}%` }}
            className="absolute bottom-14 flex flex-col items-center animate-bounce"
          >
            <span className="text-3xl drop-shadow-lg">{r.emoji}</span>
            <span className="text-[10px] font-bold bg-black/70 px-1.5 py-0.5 rounded-full text-white/90">
              {r.senderName}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
