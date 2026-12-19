import React from 'react';
import {
  Play,
  Loader2,
  Hand,
  Film,
  Sparkles,
  ShieldAlert,
  Lock,
} from 'lucide-react';
import { PlayerAiHandRaiseChat } from './PlayerAiHandRaiseChat';
import { WATERMARK_POSITIONS, buildBunnyIframeUrl } from './bunnyPlayerHelpers';

export function PlaybackLockOverlay({ status, message, isRetrying, onRetry }) {
  if (status === 'checking') {
    return (
      <div className="relative w-full h-full bg-slate-950 rounded-2xl sm:rounded-[24px] overflow-hidden shadow-2xl border border-slate-800 flex flex-col items-center justify-center p-6 text-center">
        <Loader2 className="w-8 h-8 text-[#8B5CF6] animate-spin mb-3" />
        <p className="text-xs sm:text-sm text-slate-300 font-medium">მოწმდება აქტიური სესია...</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 rounded-2xl sm:rounded-[24px] overflow-y-auto shadow-2xl border border-rose-500/30 flex flex-col items-center justify-center px-3 py-3 sm:p-8 text-center">
      <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-400/30 items-center justify-center mb-4 shadow-lg shrink-0">
        <ShieldAlert className="w-7 h-7 text-rose-400" />
      </div>
      <div className="flex items-center justify-center gap-1.5 sm:block mb-1 sm:mb-2 max-w-md">
        <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 sm:hidden" />
        <h3 className="text-[13px] sm:text-lg font-extrabold text-white leading-tight">
          ერთი მოწყობილობით უკვე ხდება ყურება
        </h3>
      </div>
      <p className="text-[11px] sm:text-sm text-slate-300 max-w-md leading-snug sm:leading-relaxed mb-2.5 sm:mb-5">
        {message}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 w-full">
        <button
          type="button"
          disabled={isRetrying}
          onClick={() => onRetry(false)}
          className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-50"
        >
          {isRetrying ? 'მოწმდება...' : 'ხელახლა ცდა'}
        </button>
        <button
          type="button"
          disabled={isRetrying}
          onClick={() => onRetry(true)}
          className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl bg-[#7C3AED] hover:bg-[#4338CA] text-white text-[11px] sm:text-sm font-semibold shadow-lg transition-all cursor-pointer disabled:opacity-50"
        >
          ამ მოწყობილობაზე გადმორთვა
        </button>
      </div>
    </div>
  );
}

export function EmptyVideoPlaceholder({ title }) {
  return (
    <div className="relative w-full h-full bg-slate-950 rounded-[24px] overflow-hidden shadow-2xl border border-slate-800 flex flex-col items-center justify-center p-6 text-center space-y-3 font-poppins">
      <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-700/80 flex items-center justify-center text-[#8B5CF6]">
        <Film className="w-8 h-8" />
      </div>
      <div className="space-y-1 max-w-md">
        <p className="text-sm font-bold text-white">{title || 'ვიდეო ლექცია'}</p>
        <p className="text-xs text-slate-400">
          ამ ლექციისთვის ვიდეო ფაილი ჯერ არ არის ატვირთული ან მითითებული.
        </p>
      </div>
    </div>
  );
}

export function AiProUpgradeCard({ variant = 'native', onClose, onRequireAiPro }) {
  const isIframe = variant === 'iframe';
  return (
    <div
      onClick={isIframe ? undefined : (e) => e.stopPropagation()}
      className={
        isIframe
          ? 'absolute bottom-24 right-3 sm:right-4 z-30 w-[calc(100%-1.5rem)] sm:w-80 rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-indigo-400/35 p-4 text-white shadow-2xl space-y-3 animate-in fade-in zoom-in-95'
          : 'absolute bottom-16 sm:bottom-20 right-3 sm:right-6 z-30 w-[calc(100%-1.5rem)] sm:w-80 rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-indigo-400/35 p-4 text-white shadow-2xl space-y-3 animate-in fade-in zoom-in-95'
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className={isIframe ? 'flex items-center gap-2' : 'flex items-center gap-2.5 min-w-0'}>
          <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-400/35 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
          </div>
          <div className={isIframe ? undefined : 'min-w-0'}>
            <p className="text-xs font-bold text-white">AI ხელის აწევა • PRO</p>
            <p className={isIframe ? 'text-[11px] text-slate-300' : 'text-[11px] text-slate-300 leading-snug'}>
              {isIframe
                ? 'მყისიერი AI ახსნა ვიდეოს ნებისმიერ წამზე'
                : 'მყისიერი AI ახსნა ვიდეოს ნებისმიერ წამზე ხელმისაწვდომია AI Pro პაკეტით'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={
            isIframe
              ? 'text-slate-400 hover:text-white text-xs px-1.5 py-0.5 cursor-pointer'
              : 'text-slate-400 hover:text-white text-xs px-1.5 py-0.5 cursor-pointer shrink-0'
          }
        >
          ✕
        </button>
      </div>
      {onRequireAiPro && (
        <button
          type="button"
          onClick={() => {
            onClose();
            onRequireAiPro();
          }}
          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-cyan-400 hover:brightness-110 text-slate-950 font-extrabold text-xs cursor-pointer transition-all"
        >
          AI პაკეტის გააქტიურება →
        </button>
      )}
    </div>
  );
}

export function BunnyIframePlayer({
  src,
  title,
  watermarkSrc,
  siteName,
  activeUser,
  wmIndex,
  showAiChat,
  hasAiAccess,
  onToggleAiHandRaise,
  onCloseAiChat,
  onRequireAiPro,
  courseId,
  lessonId,
  aiChatTimestamp,
  onRefreshTimestamp,
  formatTime,
}) {
  const iframeUrl = buildBunnyIframeUrl(src);

  return (
    <div className="relative w-full h-full bg-black rounded-2xl sm:rounded-[24px] overflow-hidden shadow-2xl border border-slate-800 group">
      {/* Persistent Top-Right UnarAi Broadcast Watermark (Netflix / HBO style) */}
      <img
        src={watermarkSrc}
        alt={siteName || 'UnarAi'}
        draggable={false}
        className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 w-7 h-7 sm:w-8 sm:h-8 object-contain pointer-events-none select-none opacity-85 drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]"
      />

      <iframe
        src={iframeUrl}
        loading="lazy"
        className="w-full h-full border-0 absolute inset-0"
        allow="accelerometer; gyroscope; autoplay; encrypted-media;"
        allowFullScreen={true}
        title={title || 'Lecture Video Stream'}
      />

      {/* Anti-Screen Recording Subtle Moving Watermark */}
      {activeUser && (
        <div
          style={WATERMARK_POSITIONS[wmIndex]}
          className="absolute z-20 pointer-events-none select-none opacity-25 text-[10px] sm:text-[11px] font-mono text-white/90 tracking-wider bg-black/25 px-2.5 py-0.5 rounded-md backdrop-blur-[1px] border border-white/5 transition-all duration-1000 ease-in-out"
        >
          {activeUser.email || activeUser.fullName}
        </div>
      )}

      {/* Hand-Raise AI Button & Overlay Chat for Bunny Iframe */}
      <button
        type="button"
        onClick={onToggleAiHandRaise}
        className={`absolute bottom-12 sm:bottom-14 right-3 sm:right-4 z-30 px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-all flex items-center gap-1.5 border shadow-lg cursor-pointer ${
          showAiChat
            ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
            : 'bg-slate-900/85 hover:bg-[#7C3AED] text-white border-white/20 backdrop-blur-md'
        }`}
        title={hasAiAccess ? 'ხელის აწევა — ამ მონაკვეთის AI ახსნა' : 'AI ახსნა — ხელმისაწვდომია AI Pro პაკეტით'}
      >
        {hasAiAccess ? (
          <Hand className="w-3.5 h-3.5 text-[#8B5CF6]" />
        ) : (
          <Lock className="w-3 h-3 text-amber-300" />
        )}
        <span>AI ახსნა</span>
        {!hasAiAccess && (
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-bold border border-amber-400/30 leading-none">
            PRO
          </span>
        )}
      </button>

      {!hasAiAccess && showAiChat ? (
        <AiProUpgradeCard
          variant="iframe"
          onClose={onCloseAiChat}
          onRequireAiPro={onRequireAiPro}
        />
      ) : (
        <PlayerAiHandRaiseChat
          isOpen={showAiChat}
          onClose={onCloseAiChat}
          courseId={courseId}
          lessonId={lessonId}
          lessonTitle={title}
          timestampSeconds={aiChatTimestamp}
          onRefreshTimestamp={onRefreshTimestamp}
          formatTime={formatTime}
        />
      )}
    </div>
  );
}

export function NativePlayerOverlays({
  hasMediaError,
  onRetryMedia,
  handleContextMenu,
  activeUser,
  wmIndex,
  drmNotice,
  watermarkSrc,
  siteName,
  showControls,
  moduleTitle,
  qualityNotice,
  isBuffering,
  isPlaying,
  togglePlay,
  pulsePlayIcon,
}) {
  return (
    <>
      {/* Playback Error Overlay (leaves bottom control bar clickable) */}
      {hasMediaError && (
        <div className="absolute inset-0 bottom-14 sm:bottom-16 z-10 bg-slate-950/90 flex flex-col items-center justify-center p-4 sm:p-6 text-center space-y-3 sm:space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-md">
            <h4 className="text-sm font-bold text-white">ვიდეოს ჩატვირთვა ვერ მოხერხდა</h4>
            <p className="text-xs text-slate-400">
              შეამოწმეთ ინტერნეტ კავშირი ან ვიდეო წყაროს ხელმისაწვდომობა (CORS/CDN).
            </p>
          </div>
          <button
            type="button"
            onClick={onRetryMedia}
            className="px-4 py-2 rounded-full bg-[#8B5CF6] hover:bg-[#00b5a3] text-white text-xs font-bold transition-colors"
          >
            ხელახლა ცდა
          </button>
        </div>
      )}

      {/* DRM Transparent Protection Shield Overlay & Subtle Moving Watermark */}
      <div
        onContextMenu={handleContextMenu}
        onDragStart={(e) => { e.preventDefault(); return false; }}
        className="absolute inset-0 z-5 pointer-events-none"
      >
        {activeUser && (
          <div
            style={WATERMARK_POSITIONS[wmIndex]}
            className="absolute select-none opacity-25 text-[10px] sm:text-[11px] font-mono text-white/90 tracking-wider bg-black/25 px-2.5 py-0.5 rounded-md backdrop-blur-[1px] border border-white/5 pointer-events-none transition-all duration-1000 ease-in-out"
          >
            {activeUser.email || activeUser.fullName}
          </div>
        )}
      </div>

      {/* DRM Security Toast Notification */}
      {drmNotice && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 px-5 py-2.5 rounded-2xl bg-slate-900/95 backdrop-blur-md border border-amber-500/50 text-amber-300 text-xs font-semibold shadow-2xl flex items-center gap-2.5 animate-in fade-in slide-in-from-top-3 pointer-events-none">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{drmNotice}</span>
        </div>
      )}

      {/* Persistent Top-Right UnarAi Broadcast Watermark (Netflix / HBO style) */}
      <img
        src={watermarkSrc}
        alt={siteName || 'UnarAi'}
        draggable={false}
        className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 w-7 h-7 sm:w-9 sm:h-9 object-contain pointer-events-none select-none opacity-85 drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]"
      />

      {/* Top Header Banner: Specific Lesson Name */}
      <div className={`hidden sm:flex absolute top-4 left-4 right-16 z-20 items-center justify-between pointer-events-none transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}>
        {/* Left: Module / Section name */}
        <div className="flex items-center gap-2 min-w-0">
          {moduleTitle && (
            <span className="px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15 text-[11px] font-medium text-white/90 drop-shadow truncate max-w-xs flex items-center gap-1.5">
              <Film className="w-3 h-3 text-[#8B5CF6] shrink-0" />
              <span className="truncate">{moduleTitle}</span>
            </span>
          )}
        </div>
      </div>

      {/* Quality Switch Toast Notification */}
      {qualityNotice && (
        <div className="absolute top-16 right-4 z-20 px-3.5 py-1.5 rounded-xl bg-slate-900/90 backdrop-blur-md border border-[#8B5CF6]/50 text-xs font-semibold text-[#8B5CF6] shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
          <span>{qualityNotice}</span>
        </div>
      )}

      {/* Buffering Spinner */}
      {isBuffering && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <div className="p-4 rounded-full bg-black/60 backdrop-blur-md">
            <Loader2 className="w-10 h-10 text-[#8B5CF6] animate-spin" />
          </div>
        </div>
      )}

      {/* Large Centered Glowing Play Button (Shows when paused without error) */}
      {!isPlaying && !hasMediaError && (
        <div
          onClick={togglePlay}
          className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer bg-black/25 group-hover:bg-black/35 transition-colors"
        >
          <div className="relative group/play">
            {/* Outer Glow Ring */}
            <div className="absolute -inset-4 rounded-full bg-[#8B5CF6]/30 blur-xl group-hover/play:bg-[#8B5CF6]/50 transition-all duration-500 animate-pulse" />

            <button
              aria-label="Play Video"
              className="relative w-16 h-16 sm:w-24 sm:h-24 rounded-full bg-[#8B5CF6] hover:bg-[#00b5a3] text-white flex items-center justify-center shadow-[0_0_40px_rgba(0,203,184,0.7)] group-hover/play:scale-110 active:scale-95 transition-all duration-300 border-2 border-white/40"
            >
              <Play className="w-7 h-7 sm:w-11 sm:h-11 fill-white ml-1" />
            </button>
          </div>
        </div>
      )}

      {/* Quick Click Pulse Animation */}
      {pulsePlayIcon && isPlaying && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white scale-125 animate-out fade-out zoom-out duration-300">
            <Play className="w-8 h-8 fill-white ml-1" />
          </div>
        </div>
      )}
    </>
  );
}
