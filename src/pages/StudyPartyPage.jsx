import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Loader2,
  Maximize,
  MessageCircle,
  Minimize,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
  X,
  Lock,
} from 'lucide-react';
import { api, resolveAuthorizedMediaUrl, resolveBackendUrl } from '../services/api';
import { useSettings } from '../context/SettingsContext';
import { createStudyPartyClient } from '../services/studyPartyClient';
import {
  DRM_CONTEXT_MENU_NOTICE,
  WATERMARK_POSITIONS,
} from '../components/player/bunnyPlayerHelpers';
import { buildForensicWatermarkLabel } from '../components/player/forensicWatermark';

const QUICK_REACTIONS = ['🔥', '💡', '👏', '😂', '❓', '❤️'];
const AI_QUICK_PROMPTS = [
  'ეს მომენტი მარტივად ამიხსენი',
  'პრაქტიკული მაგალითი მომეცი',
  'რა არის აქ მთავარი აზრი?',
];

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function StudyPartyPage({ roomCode, currentUser, setActivePage }) {
  const { settings } = useSettings();
  const activeUser = currentUser || api.auth.getCurrentUser();
  const watermarkSrc = settings?.videoWatermarkUrl
    ? resolveBackendUrl(settings.videoWatermarkUrl)
    : '/assets/unarai-video-bug.png';

  const normalizedCode = String(roomCode || '').trim().toUpperCase();
  const [room, setRoom] = useState(null);
  const [playback, setPlayback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null); // { code, message }
  const [connected, setConnected] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState([]);
  const [sideTab, setSideTab] = useState('chat'); // 'chat' | 'ai'
  const [chatInput, setChatInput] = useState('');
  const [aiInput, setAiInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [askingAi, setAskingAi] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const [floatingReactions, setFloatingReactions] = useState([]);
  const [currentSec, setCurrentSec] = useState(0);
  const [playbackMode, setPlaybackMode] = useState('direct'); // 'direct' | 'hls' | 'iframe'
  const [drmNotice, setDrmNotice] = useState('');
  const [wmIndex, setWmIndex] = useState(() => Math.floor(Math.random() * WATERMARK_POSITIONS.length));
  const [wmTick, setWmTick] = useState(() => Date.now());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPrivacyBlurred, setIsPrivacyBlurred] = useState(false);

  const playerContainerRef = useRef(null);
  const videoRef = useRef(null);
  const clientRef = useRef(null);
  const isApplyingRemoteRef = useRef(false);
  const lastRemoteTimerRef = useRef(null);
  const syncNoticeTimerRef = useRef(null);
  const drmNoticeTimerRef = useRef(null);
  const privacyBlurTimerRef = useRef(null);
  const messagesEndRef = useRef(null);

  const myUserId = String(activeUser?.id || '').toLowerCase();

  const triggerDrmNotice = useCallback((msg) => {
    setDrmNotice(msg);
    if (drmNoticeTimerRef.current) clearTimeout(drmNoticeTimerRef.current);
    drmNoticeTimerRef.current = window.setTimeout(() => {
      setDrmNotice('');
    }, 3200);
  }, []);

  const handleContextMenu = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerDrmNotice(DRM_CONTEXT_MENU_NOTICE);
      return false;
    },
    [triggerDrmNotice]
  );

  const toggleContainerFullscreen = useCallback(() => {
    const el = playerContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  }, []);

  // Rotate forensic watermark position & timestamp every 14s
  useEffect(() => {
    const id = window.setInterval(() => {
      setWmIndex((prev) => (prev + 1 + Math.floor(Math.random() * 3)) % WATERMARK_POSITIONS.length);
      setWmTick(Date.now());
    }, 14000);
    return () => {
      window.clearInterval(id);
      if (drmNoticeTimerRef.current) clearTimeout(drmNoticeTimerRef.current);
      if (privacyBlurTimerRef.current) clearTimeout(privacyBlurTimerRef.current);
    };
  }, []);

  // Block save/source/DevTools/PrintScreen shortcuts & apply local privacy blur on tab hide
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        e.stopPropagation();
        triggerDrmNotice('🛡️ ვიდეოს შენახვა შეზღუდულია UnarAi DRM უსაფრთხოებით');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'u' || e.key === 'U')) {
        e.preventDefault();
        e.stopPropagation();
        triggerDrmNotice('🛡️ კოდის წყაროს ნახვა შეზღუდულია');
        return;
      }
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'i', 'J', 'j', 'C', 'c'].includes(e.key))
      ) {
        e.preventDefault();
        e.stopPropagation();
        triggerDrmNotice('🛡️ დეველოპერის ხელსაწყოებით ჩამოტვირთვა დაბლოკილია');
        return;
      }
      if (e.key === 'PrintScreen') {
        setIsPrivacyBlurred(true);
        triggerDrmNotice('🛡️ ეკრანის გადაღება შეზღუდულია — კონტენტი დაცულია');
        if (privacyBlurTimerRef.current) clearTimeout(privacyBlurTimerRef.current);
        privacyBlurTimerRef.current = window.setTimeout(() => {
          setIsPrivacyBlurred(false);
        }, 2500);
      }
    };

    const handleVisibilityChange = () => {
      // Locally blur video when tab is hidden without broadcasting pause to friends in the room
      setIsPrivacyBlurred(Boolean(document.hidden));
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === playerContainerRef.current);
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [triggerDrmNotice]);

  const showSyncToast = useCallback((text) => {
    setSyncNotice(text);
    if (syncNoticeTimerRef.current) clearTimeout(syncNoticeTimerRef.current);
    syncNoticeTimerRef.current = window.setTimeout(() => {
      setSyncNotice('');
    }, 3200);
  }, []);

  const pushFloatingReaction = useCallback((reaction) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const left = 12 + Math.floor(Math.random() * 72);
    setFloatingReactions((prev) => [...prev.slice(-12), { ...reaction, id, left }]);
    window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((item) => item.id !== id));
    }, 2400);
  }, []);

  const appendMessageUnique = useCallback((msg) => {
    if (!msg) return;
    setMessages((prev) => {
      if (msg.id && prev.some((m) => m.id === msg.id)) return prev;
      return [...prev, msg];
    });
  }, []);

  // Load room & signed playback
  useEffect(() => {
    let active = true;
    if (!normalizedCode) {
      setErrorState({ code: 'INVALID_CODE', message: 'ოთახის კოდი არასწორია.' });
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    setErrorState(null);

    (async () => {
      try {
        const roomData = await api.studyParty.joinOrGetRoom(normalizedCode);
        if (!active) return;
        setRoom(roomData);
        setMembers(Array.isArray(roomData.members) ? roomData.members : []);
        setMessages(Array.isArray(roomData.messages) ? roomData.messages : []);
        setCurrentSec(roomData.lastPositionSeconds || 0);

        const playbackData = await api.studyParty.getRoomPlayback(roomData.code);
        if (!active) return;
        setPlayback(playbackData);
      } catch (err) {
        if (!active) return;
        const code = err?.data?.code || err?.code || 'ERROR';
        const message =
          err?.data?.message ||
          err?.message ||
          'ოთახში შესვლა ვერ მოხერხდა.';
        setErrorState({ code, message });
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [normalizedCode]);

  // Apply incoming remote playback sync safely without echoing back
  const applyRemoteSync = useCallback(
    (payload) => {
      if (!payload) return;
      if (payload.actorUserId && String(payload.actorUserId).toLowerCase() === myUserId) return;
      const video = videoRef.current;
      if (!video) return;

      isApplyingRemoteRef.current = true;
      if (lastRemoteTimerRef.current) clearTimeout(lastRemoteTimerRef.current);

      const targetSec = Math.max(0, Number(payload.positionSeconds) || 0);
      if (Math.abs(video.currentTime - targetSec) > 1.8) {
        try {
          video.currentTime = targetSec;
          setCurrentSec(targetSec);
        } catch {
          // ignore if metadata not ready
        }
      }

      if (payload.playbackRate && Math.abs(video.playbackRate - payload.playbackRate) > 0.05) {
        video.playbackRate = payload.playbackRate;
      }

      if (payload.isPlaying && video.paused) {
        video.play().catch(() => {});
      } else if (!payload.isPlaying && !video.paused) {
        video.pause();
      }

      const actor = payload.actorName || 'მეგობარმა';
      if (payload.eventType === 'pause') {
        showSyncToast(`${actor}-მ დააპაუზა · ${formatTime(targetSec)}`);
      } else if (payload.eventType === 'play') {
        showSyncToast(`${actor}-მ გააგრძელა · ${formatTime(targetSec)}`);
      } else if (payload.eventType === 'seek') {
        showSyncToast(`${actor}-მ გადაახვია · ${formatTime(targetSec)}`);
      } else if (payload.eventType === 'rate') {
        showSyncToast(`${actor}-მ შეცვალა სიჩქარე · ${payload.playbackRate}x`);
      }

      lastRemoteTimerRef.current = window.setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 650);
    },
    [myUserId, showSyncToast]
  );

  // Connect SignalR hub once room is loaded
  useEffect(() => {
    if (!room?.code) return undefined;

    const client = createStudyPartyClient({
      roomCode: room.code,
      getToken: () => api.auth.getToken(),
      onStateSynced: applyRemoteSync,
      onChatMessage: appendMessageUnique,
      onReaction: pushFloatingReaction,
      onMemberJoined: (member) => {
        if (!member?.userId) return;
        setMembers((prev) =>
          prev.some((m) => m.userId === member.userId) ? prev : [...prev, member]
        );
      },
      onMemberLeft: () => {
        // Keep participant list persistent in session unless explicitly refreshed
      },
      onRoomClosed: () => {
        setErrorState({
          code: 'ROOM_EXPIRED',
          message: 'ოთახის შემქმნელმა ეს Study Party დაასრულა.',
        });
      },
      onConnectionChange: setConnected,
    });

    clientRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      clientRef.current = null;
      if (lastRemoteTimerRef.current) clearTimeout(lastRemoteTimerRef.current);
      if (syncNoticeTimerRef.current) clearTimeout(syncNoticeTimerRef.current);
    };
  }, [room?.code, applyRemoteSync, appendMessageUnique, pushFloatingReaction]);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sideTab]);

  const broadcastSync = useCallback(
    (eventType) => {
      if (isApplyingRemoteRef.current || !room?.code) return;
      const video = videoRef.current;
      if (!video) return;

      const payload = {
        positionSeconds: Math.floor(video.currentTime || 0),
        isPlaying: !video.paused,
        playbackRate: video.playbackRate || 1.0,
        eventType,
      };

      const sent = clientRef.current?.syncPlayback(payload);
      if (!sent) {
        api.studyParty.syncPlayback(room.code, payload).catch(() => {});
      }
    },
    [room?.code]
  );

  const handleCopyLink = async () => {
    if (!room?.code) return;
    const url = `${window.location.origin}/study-party/${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      window.prompt('დააკოპირე ოთახის ლინკი:', url);
    }
  };

  const handleCopyCodeOnly = async () => {
    if (!room?.code) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      window.prompt('დააკოპირე ოთახის კოდი:', room.code);
    }
  };

  // Guaranteed real-time chat fallback poll (3s) so messages always appear without refresh
  useEffect(() => {
    if (!room?.code) return undefined;
    const timer = window.setInterval(() => {
      api.studyParty
        .joinOrGetRoom(room.code)
        .then((latest) => {
          if (!latest?.messages) return;
          latest.messages.forEach((m) => appendMessageUnique(m));
          if (Array.isArray(latest.members)) {
            setRoom((prev) =>
              prev && prev.members?.length === latest.members.length
                ? prev
                : { ...(prev || latest), members: latest.members }
            );
          }
        })
        .catch(() => {});
    }, 3000);
    return () => window.clearInterval(timer);
  }, [room?.code, appendMessageUnique]);

  const handleSendChat = async (e) => {
    e?.preventDefault();
    const text = chatInput.trim();
    if (!text || !room?.code || sendingChat) return;
    setSendingChat(true);
    setChatInput('');

    const ts = Math.floor(videoRef.current?.currentTime || currentSec || 0);
    try {
      const sentViaHub = clientRef.current?.sendChat(text, ts);
      if (!sentViaHub) {
        const msg = await api.studyParty.sendChat(room.code, text, ts);
        appendMessageUnique(msg);
      }
    } catch (err) {
      showSyncToast(err?.message || 'შეტყობინება ვერ გაიგზავნა');
    } finally {
      setSendingChat(false);
    }
  };

  const handleAskAi = async (promptOverride) => {
    const prompt = String(promptOverride ?? aiInput).trim();
    if (!prompt || !room?.code || askingAi) return;
    setAskingAi(true);
    if (!promptOverride) setAiInput('');

    const ts = Math.floor(videoRef.current?.currentTime || currentSec || 0);
    try {
      const exchange = await api.studyParty.askAi(room.code, prompt, ts);
      if (exchange?.question) appendMessageUnique(exchange.question);
      if (exchange?.answer) appendMessageUnique(exchange.answer);
    } catch (err) {
      showSyncToast(err?.data?.message || err?.message || 'AI მენტორი დროებით მიუწვდომელია.');
    } finally {
      setAskingAi(false);
    }
  };

  const handleSendReaction = (emoji) => {
    if (!room?.code) return;
    const sentViaHub = clientRef.current?.sendReaction(emoji);
    if (!sentViaHub) {
      api.studyParty.sendReaction(room.code, emoji).then(pushFloatingReaction).catch(() => {});
    }
  };

  const handleCloseRoom = async () => {
    if (!room?.code) return;
    try {
      await api.studyParty.closeRoom(room.code);
      setActivePage('dashboard');
    } catch {
      setActivePage('dashboard');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0719] text-white flex flex-col items-center justify-center gap-4 p-6">
        <Loader2 className="w-10 h-10 text-[#A78BFA] animate-spin" />
        <p className="text-sm font-semibold text-white/80">Study Party ოთახი იტვირთება...</p>
      </div>
    );
  }

  if (errorState) {
    const isLimit = errorState.code === 'STUDY_PARTY_LIMIT_REACHED';
    return (
      <div className="min-h-screen bg-[#0B0719] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-[#161028] border border-white/10 p-7 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 flex items-center justify-center">
            {isLimit ? <Crown className="w-7 h-7 text-[#FBBF24]" /> : <Lock className="w-7 h-7 text-[#A78BFA]" />}
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold">
              {isLimit ? 'თვის უფასო ლიმიტი ამოიწურა' : 'ოთახში შესვლა ვერ მოხერხდა'}
            </h1>
            <p className="text-sm text-white/70 leading-relaxed">{errorState.message}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            {isLimit && (
              <button
                type="button"
                onClick={() => setActivePage('membership')}
                className="flex-1 py-3 px-4 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-sm transition-colors cursor-pointer"
              >
                Pro-ს გააქტიურება
              </button>
            )}
            <button
              type="button"
              onClick={() => setActivePage('dashboard')}
              className="flex-1 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              მთავარზე დაბრუნება
            </button>
          </div>
        </div>
      </div>
    );
  }

  const visibleMessages =
    sideTab === 'ai'
      ? messages.filter((m) => m.messageType === 'ai_question' || m.messageType === 'ai_answer')
      : messages;

  const directSrc = playback?.directPlayUrl ? resolveAuthorizedMediaUrl(playback.directPlayUrl) : '';
  const hlsSrc = playback?.hlsUrl ? resolveAuthorizedMediaUrl(playback.hlsUrl) : '';
  const embedSrc = playback?.embedUrl ? resolveAuthorizedMediaUrl(playback.embedUrl) : '';
  const isBunnyEmbed = Boolean(embedSrc && embedSrc.includes('iframe.mediadelivery.net/embed/'));
  const activeVideoSrc =
    playbackMode === 'direct'
      ? directSrc
      : playbackMode === 'hls'
      ? hlsSrc
      : '';
  const handleVideoError = () => {
    if (playbackMode === 'direct' && hlsSrc && hlsSrc !== directSrc) {
      setPlaybackMode('hls');
    } else if (embedSrc && isBunnyEmbed) {
      setPlaybackMode('iframe');
    } else if (embedSrc && embedSrc !== activeVideoSrc) {
      setPlaybackMode('iframe');
    }
  };
  const isGuestPass = !room?.currentUserHasFullAccess;

  return (
    <div className="min-h-screen bg-[#080512] text-white flex flex-col">
      {/* Top Cinema Header */}
      <header className="sticky top-0 z-30 bg-[#0D091D]/95 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            title="გამოსვლა"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#7C3AED]/25 border border-[#7C3AED]/40 text-[#C4B5FD] text-[10px] font-bold uppercase tracking-wider">
                <Users className="w-3 h-3" />
                Study Party
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/60">
                {connected ? (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Live Sync</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-amber-400">დაკავშირება...</span>
                  </>
                )}
              </span>
            </div>
            <h1 className="text-sm sm:text-base font-bold truncate mt-0.5">
              {room?.lessonTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {isGuestPass && (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[11px] font-bold">
              სტუმარი · {room.guestPassesUsedThisMonth}/{room.guestPassesLimitPerMonth} თვეში
            </span>
          )}

          {/* Participants count & pills */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold">
            <Users className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span>
              {members.length}/{room?.maxParticipants || 4}
            </span>
          </div>

          {/* Copy invite link */}
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'დაკოპირდა!' : `კოდი: ${room?.code}`}</span>
          </button>

          {room?.isCurrentUserHost && (
            <button
              type="button"
              onClick={handleCloseRoom}
              className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 transition-colors cursor-pointer"
              title="ოთახის დახურვა"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Split Stage */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5 max-w-[1600px] w-full mx-auto">
        {/* Left: Synced Video Player + Reactions */}
        <section className="lg:col-span-8 flex flex-col gap-3">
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
                onTimeUpdate={(e) => setCurrentSec(Math.floor(e.currentTarget.currentTime || 0))}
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
              alt={settings?.siteName || 'UnarAi'}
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
                {buildForensicWatermarkLabel({
                  user: activeUser,
                  roomCode: room?.code || normalizedCode,
                  now: new Date(wmTick),
                })}
              </div>
            </div>

            {/* Dynamic Moving Forensic Watermark (Email • Short ID • Room • Time) */}
            <div
              style={WATERMARK_POSITIONS[wmIndex]}
              className="pointer-events-none select-none absolute z-20 opacity-30 text-[10px] sm:text-[11px] font-mono text-white/95 tracking-wider bg-black/30 px-2.5 py-0.5 rounded-md backdrop-blur-[1px] border border-white/10 transition-all duration-1000 ease-in-out"
            >
              {buildForensicWatermarkLabel({
                user: activeUser,
                roomCode: room?.code || normalizedCode,
                now: new Date(wmTick),
              })}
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

          {/* Reaction & Participant Bar */}
          <div className="rounded-2xl bg-[#130E24] border border-white/10 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-white/50 mr-1">რეაქციები:</span>
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleSendReaction(emoji)}
                  className="w-9 h-9 rounded-xl bg-white/5 hover:bg-[#7C3AED]/30 border border-white/10 hover:border-[#A78BFA]/50 text-lg transition-all active:scale-90 cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleCopyCodeOnly}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/25 hover:bg-[#7C3AED]/40 border border-[#A78BFA]/45 text-[11px] font-bold text-[#DDD6FE] cursor-pointer transition-colors"
                title="დააკოპირე მხოლოდ ოთახის კოდი"
              >
                {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedCode ? 'კოდი დაკოპირდა!' : <>კოდი: <strong className="font-mono tracking-wider text-white">{room?.code}</strong></>}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-[11px] font-bold text-cyan-200 cursor-pointer transition-colors"
                title="დააკოპირე მხოლოდ ოთახის ბმული"
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedLink ? 'ბმული დაკოპირდა!' : 'ბმულის კოპირება'}</span>
              </button>
              {members.map((m) => (
                <span
                  key={m.userId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      m.role === 'Host' ? 'bg-[#FBBF24]' : 'bg-emerald-400'
                    }`}
                  />
                  <span>{m.displayName}</span>
                  {m.role === 'Host' && <span className="text-[#FBBF24] text-[10px]">Host</span>}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Shared Chat & Shared AI Mentor */}
        <aside className="lg:col-span-4 flex flex-col rounded-2xl bg-[#130E24] border border-white/10 overflow-hidden h-[540px] lg:h-[calc(100vh-110px)]">
          {/* Tabs */}
          <div className="grid grid-cols-2 border-b border-white/10 p-1.5 gap-1.5 bg-[#0D091D]">
            <button
              type="button"
              onClick={() => setSideTab('chat')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                sideTab === 'chat'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>საერთო ჩატი</span>
            </button>
            <button
              type="button"
              onClick={() => setSideTab('ai')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                sideTab === 'ai'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI მენტორი</span>
            </button>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {visibleMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 gap-2 text-white/45">
                {sideTab === 'ai' ? (
                  <>
                    <Sparkles className="w-8 h-8 text-[#A78BFA]" />
                    <p className="text-xs leading-relaxed">
                      დაუსვი კითხვა AI მენტორს — ახსნას ოთახის ყველა მონაწილე ერთად ნახავს!
                    </p>
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-8 h-8 text-[#A78BFA]" />
                    <p className="text-xs leading-relaxed">
                      დაიწყე საუბარი მეგობრებთან ან ჰკითხე AI მენტორს.
                    </p>
                  </>
                )}
              </div>
            ) : (
              visibleMessages.map((msg) => {
                if (msg.messageType === 'system') {
                  return (
                    <div
                      key={msg.id}
                      className="text-center text-[11px] text-white/50 bg-white/5 rounded-xl px-3 py-1.5"
                    >
                      {msg.content}
                    </div>
                  );
                }
                if (msg.messageType === 'ai_answer') {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-2xl bg-gradient-to-br from-[#7C3AED]/25 to-[#4C1D95]/20 border border-[#A78BFA]/35 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#C4B5FD]">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          AI მენტორი (ყველასთვის)
                        </span>
                        {msg.videoTimestampSeconds != null && (
                          <span className="text-white/50 font-mono">
                            {formatTime(msg.videoTimestampSeconds)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-white/90 leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </p>
                    </div>
                  );
                }
                const isMine = msg.userId && String(msg.userId).toLowerCase() === myUserId;
                const isAiQ = msg.messageType === 'ai_question';
                return (
                  <div
                    key={msg.id}
                    className={`rounded-2xl px-3.5 py-2.5 space-y-1 max-w-[88%] ${
                      isAiQ
                        ? 'bg-[#7C3AED]/20 border border-[#A78BFA]/40'
                        : isMine
                        ? 'ml-auto bg-[#7C3AED] border border-[#C4B5FD]/50 text-white rounded-br-sm shadow-sm'
                        : 'mr-auto bg-[#1E293B] border border-white/15 text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between gap-2 text-[10px] font-bold ${
                        isMine ? 'text-[#EDE9FE]' : 'text-cyan-300'
                      }`}
                    >
                      <span>
                        {isAiQ
                          ? `🤖 ${isMine ? 'შენ' : msg.senderName} → AI`
                          : isMine
                          ? 'შენ'
                          : msg.senderName}
                      </span>
                      {msg.videoTimestampSeconds != null && (
                        <span className={`font-mono ${isMine ? 'text-white/75' : 'text-white/45'}`}>
                          {formatTime(msg.videoTimestampSeconds)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed whitespace-pre-wrap">
                      {msg.content}
                    </p>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Composer */}
          {sideTab === 'chat' ? (
            <form onSubmit={handleSendChat} className="p-3 border-t border-white/10 bg-[#0D091D] flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="დაწერე შეტყობინება..."
                className="flex-1 bg-white/5 border border-white/10 focus:border-[#7C3AED] rounded-xl px-3 py-2 text-xs text-white placeholder-white/40 outline-none"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || sendingChat}
                className="px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <div className="p-3 border-t border-white/10 bg-[#0D091D] space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {AI_QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={askingAi}
                    onClick={() => handleAskAi(q)}
                    className="px-2.5 py-1 rounded-full bg-[#7C3AED]/15 hover:bg-[#7C3AED]/30 border border-[#7C3AED]/30 text-[10px] font-semibold text-[#DDD6FE] transition-colors cursor-pointer disabled:opacity-40"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskAi();
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  placeholder="ჰკითხე AI მენტორს (ყველა ნახავს)..."
                  className="flex-1 bg-white/5 border border-white/10 focus:border-[#7C3AED] rounded-xl px-3 py-2 text-xs text-white placeholder-white/40 outline-none"
                />
                <button
                  type="submit"
                  disabled={!aiInput.trim() || askingAi}
                  className="px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-40 text-white transition-colors cursor-pointer"
                >
                  {askingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                </button>
              </form>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
