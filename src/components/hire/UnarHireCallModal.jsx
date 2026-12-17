import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Sparkles,
  Volume2,
  X,
  Loader2,
  ShieldCheck,
  AlertCircle,
  Globe,
} from 'lucide-react';
import UnarFox from '../UnarFox';
import { hireApi } from '../../services/api/hireApi';

function base64ToInt16Array(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export default function UnarHireCallModal({
  course,
  isOpen,
  onClose,
  onCompleted,
}) {
  const [phase, setPhase] = useState('precall'); // 'precall' | 'connecting' | 'live' | 'scoring' | 'error'
  const [language, setLanguage] = useState('ka');
  const [muted, setMuted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [transcript, setTranscript] = useState([]);
  const [interimText, setInterimText] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [micTesting, setMicTesting] = useState(false);
  const [micTestLevel, setMicTestLevel] = useState(0);
  const [micTestDetected, setMicTestDetected] = useState(false);
  const [micTestError, setMicTestError] = useState('');
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [focusWarning, setFocusWarning] = useState(false);
  const lastBlurAtRef = useRef(0);

  const interviewIdRef = useRef(null);
  const wsRef = useRef(null);
  const micCtxRef = useRef(null);
  const playbackCtxRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const workletNodeRef = useRef(null);
  const activeSourcesRef = useRef([]);
  const nextPlayTimeRef = useRef(0);
  const timerRef = useRef(null);
  const finishingRef = useRef(false);
  const transcriptBottomRef = useRef(null);
  const testStreamRef = useRef(null);
  const testCtxRef = useRef(null);
  const testRafRef = useRef(null);
  const aiTurnBusyRef = useRef(false);
  const serverTurnDoneRef = useRef(true);
  const playbackTailTimerRef = useRef(null);

  const stopMicTest = () => {
    if (testRafRef.current) {
      cancelAnimationFrame(testRafRef.current);
      testRafRef.current = null;
    }
    if (testStreamRef.current) {
      testStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      testStreamRef.current = null;
    }
    if (testCtxRef.current) {
      try {
        testCtxRef.current.close();
      } catch {}
      testCtxRef.current = null;
    }
    setMicTesting(false);
    setMicTestLevel(0);
  };

  const clearPlaybackTailTimer = () => {
    if (playbackTailTimerRef.current) {
      clearTimeout(playbackTailTimerRef.current);
      playbackTailTimerRef.current = null;
    }
  };

  const cleanupMediaAndSocket = () => {
    stopMicTest();
    clearPlaybackTailTimer();
    aiTurnBusyRef.current = false;
    serverTurnDoneRef.current = true;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {}
    });
    activeSourcesRef.current = [];
    nextPlayTimeRef.current = 0;

    if (workletNodeRef.current) {
      try {
        workletNodeRef.current.disconnect();
      } catch {}
      workletNodeRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      mediaStreamRef.current = null;
    }

    if (micCtxRef.current) {
      try {
        micCtxRef.current.close();
      } catch {}
      micCtxRef.current = null;
    }

    if (playbackCtxRef.current) {
      try {
        playbackCtxRef.current.close();
      } catch {}
      playbackCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
          wsRef.current.close(1000, 'Closed by client');
        }
      } catch {}
      wsRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      cleanupMediaAndSocket();
      setPhase('precall');
      setMuted(false);
      setElapsedSeconds(0);
      setMicLevel(0);
      setAiSpeaking(false);
      setAiThinking(false);
      setTranscript([]);
      setInterimText('');
      setErrorMessage('');
      setTabSwitchCount(0);
      setFocusWarning(false);
      interviewIdRef.current = null;
      finishingRef.current = false;
    }
    return () => {
      cleanupMediaAndSocket();
    };
  }, [isOpen]);

  useEffect(() => {
    transcriptBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, interimText]);

  // Anti-Cheat Focus Guard: detect tab/window switching during active live interview
  useEffect(() => {
    if (!isOpen || phase !== 'live') return undefined;

    const recordFocusLoss = () => {
      const now = Date.now();
      if (now - lastBlurAtRef.current < 1500) return;
      lastBlurAtRef.current = now;
      setTabSwitchCount((c) => c + 1);
      setFocusWarning(true);
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ type: 'tab_switch' }));
        } catch {}
      }
    };

    const handleVisibility = () => {
      if (document.hidden) recordFocusLoss();
    };
    const handleBlur = () => {
      recordFocusLoss();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
    };
  }, [isOpen, phase]);

  // Spacebar shortcut for natural turn-taking (interrupt speaking AI or submit current spoken answer)
  useEffect(() => {
    if (!isOpen || phase !== 'live') return undefined;
    const onKeyDown = (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'button') return;
      e.preventDefault();
      if (aiSpeaking) {
        handleInterruptAi();
      } else if (!aiThinking && !muted && interimText) {
        handleFinishTurn();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, phase, aiSpeaking, aiThinking, muted, interimText]);

  if (!isOpen || !course) return null;

  const releaseAiEchoGuardSoon = () => {
    clearPlaybackTailTimer();
    playbackTailTimerRef.current = setTimeout(() => {
      playbackTailTimerRef.current = null;
      if (activeSourcesRef.current.length === 0) {
        aiTurnBusyRef.current = false;
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          try {
            wsRef.current.send(JSON.stringify({ type: 'ai_playback_ended' }));
          } catch {}
        }
      }
    }, 260);
  };

  const stopQueuedAiAudio = () => {
    clearPlaybackTailTimer();
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {}
    });
    activeSourcesRef.current = [];
    if (playbackCtxRef.current) {
      nextPlayTimeRef.current = playbackCtxRef.current.currentTime;
    } else {
      nextPlayTimeRef.current = 0;
    }
    setAiSpeaking(false);
    aiTurnBusyRef.current = false;
  };

  const enqueuePcm24kAudio = (base64Pcm) => {
    const ctx = playbackCtxRef.current;
    if (!ctx) return;

    const pcm16 = base64ToInt16Array(base64Pcm);
    if (!pcm16.length) return;

    clearPlaybackTailTimer();
    aiTurnBusyRef.current = true;
    if (serverTurnDoneRef.current && activeSourcesRef.current.length === 0) {
      serverTurnDoneRef.current = false;
    }

    const audioBuffer = ctx.createBuffer(1, pcm16.length, 24000);
    const channelData = audioBuffer.getChannelData(0);
    for (let i = 0; i < pcm16.length; i += 1) {
      channelData[i] = pcm16[i] / 32768.0;
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.02, nextPlayTimeRef.current);
    nextPlayTimeRef.current = startAt + audioBuffer.duration;
    setAiSpeaking(true);

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
      if (activeSourcesRef.current.length === 0) {
        setAiSpeaking(false);
        if (serverTurnDoneRef.current) {
          releaseAiEchoGuardSoon();
        }
      }
    };
    source.start(startAt);
  };

  const finalizeAndScoreInterview = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setPhase('scoring');

    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'end' }));
      }
    } catch {}

    // Give backend relay ~400ms to flush final transcript row before scoring
    await new Promise((r) => setTimeout(r, 450));
    cleanupMediaAndSocket();

    try {
      const id = interviewIdRef.current;
      if (!id) {
        throw new Error('ინტერვიუს იდენტიფიკატორი ვერ მოიძებნა.');
      }
      const detail = await hireApi.completeInterview(id);
      onCompleted?.(detail);
    } catch (err) {
      setErrorMessage(err?.message || 'შეფასების შენახვისას დაფიქსირდა შეცდომა.');
      setPhase('error');
    }
  };

  const handleToggleMicTest = async () => {
    if (micTesting) {
      stopMicTest();
      return;
    }
    setMicTestError('');
    setMicTestDetected(false);

    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
        });
      } catch (err) {
        if (err?.name === 'OverconstrainedError' || err?.name === 'NotFoundError') {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } else {
          throw err;
        }
      }
      testStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      await ctx.resume();
      testCtxRef.current = ctx;

      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicTesting(true);

      const loop = () => {
        if (!testStreamRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const pct = Math.min(100, Math.round(rms * 380));
        setMicTestLevel(pct);
        if (pct >= 8) setMicTestDetected(true);
        testRafRef.current = requestAnimationFrame(loop);
      };
      testRafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopMicTest();
      setMicTestError(
        err?.name === 'NotAllowedError'
          ? 'მიკროფონის ნებართვა დაბლოკილია ბრაუზერში.'
          : 'მიკროფონი ვერ მოიძებნა ან მიუწვდომელია.',
      );
    }
  };

  const handlePlaySpeakerTest = async () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      await ctx.resume();

      const now = ctx.currentTime;
      const playTone = (freq, start, dur) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.09, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur);
      };
      playTone(523.25, now, 0.14);
      playTone(659.25, now + 0.13, 0.2);
      setTimeout(() => {
        try {
          ctx.close();
        } catch {}
      }, 600);
    } catch {}
  };

  const handleStartCall = async () => {
    stopMicTest();
    setErrorMessage('');
    setPhase('connecting');
    finishingRef.current = false;

    try {
      // iOS Safari requirement: create & resume AudioContexts synchronously inside user click gesture
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const playbackCtx = new AudioCtx({ sampleRate: 24000 });
      await playbackCtx.resume();
      playbackCtxRef.current = playbackCtx;

      let micCtx;
      try {
        micCtx = new AudioCtx({ sampleRate: 16000 });
      } catch {
        micCtx = new AudioCtx();
      }
      await micCtx.resume();
      micCtxRef.current = micCtx;

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (micErr) {
        if (
          micErr?.name === 'OverconstrainedError' ||
          micErr?.name === 'NotFoundError' ||
          micErr?.name === 'ConstraintNotSatisfiedError'
        ) {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } else {
          throw micErr;
        }
      }
      mediaStreamRef.current = stream;

      await micCtx.audioWorklet.addModule('/audio/unarhire-pcm-processor.js');
      const source = micCtx.createMediaStreamSource(stream);
      const workletNode = new AudioWorkletNode(micCtx, 'unarhire-pcm-processor');
      workletNodeRef.current = workletNode;
      source.connect(workletNode);
      // Connect to silent destination gain=0 so Chrome/Safari keeps AudioWorklet active without feedback
      const silentGain = micCtx.createGain();
      silentGain.gain.value = 0;
      workletNode.connect(silentGain);
      silentGain.connect(micCtx.destination);

      const started = await hireApi.startInterview(course.courseId, language);
      interviewIdRef.current = started.interviewId;

      const wsUrl = hireApi.buildWsUrl(started.interviewId, started.wsTicket);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      workletNode.port.onmessage = (event) => {
        const msg = event.data;
        if (!msg) return;
        if (typeof msg.rms === 'number') {
          setMicLevel(aiTurnBusyRef.current ? 0 : Math.min(1, msg.rms * 6));
        }
        if (
          msg.type === 'audio' &&
          msg.buffer &&
          !aiTurnBusyRef.current &&
          ws.readyState === WebSocket.OPEN
        ) {
          ws.send(
            JSON.stringify({
              type: 'audio',
              data: arrayBufferToBase64(msg.buffer),
            }),
          );
        }
      };

      aiTurnBusyRef.current = true;
      serverTurnDoneRef.current = false;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'ready') {
            setPhase('live');
            if (!timerRef.current) {
              timerRef.current = setInterval(() => {
                setElapsedSeconds((prev) => prev + 1);
              }, 1000);
            }
          } else if (payload.type === 'ai_thinking') {
            const busy = Boolean(payload.thinking);
            setAiThinking(busy);
            if (busy) {
              clearPlaybackTailTimer();
              aiTurnBusyRef.current = true;
              serverTurnDoneRef.current = false;
            } else if (activeSourcesRef.current.length === 0) {
              serverTurnDoneRef.current = true;
              releaseAiEchoGuardSoon();
            }
          } else if (payload.type === 'audio' && payload.data) {
            setAiThinking(false);
            enqueuePcm24kAudio(payload.data);
          } else if (payload.type === 'interrupted') {
            setAiThinking(false);
            serverTurnDoneRef.current = true;
            stopQueuedAiAudio();
          } else if (payload.type === 'turnComplete') {
            setAiThinking(false);
            serverTurnDoneRef.current = true;
            if (activeSourcesRef.current.length === 0) {
              releaseAiEchoGuardSoon();
            }
          } else if (payload.type === 'interim_transcript') {
            setInterimText(payload.text || '');
          } else if (payload.type === 'clear_interim') {
            setInterimText('');
          } else if (payload.type === 'transcript' && payload.text) {
            if (payload.speaker === 'candidate') {
              setInterimText('');
            }
            setTranscript((prev) => {
              if (payload.isFinalTurn) {
                return [...prev, { speaker: payload.speaker, text: payload.text }];
              }
              const last = prev[prev.length - 1];
              if (last && last.speaker === payload.speaker) {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  ...last,
                  text: `${last.text}${payload.text}`,
                };
                return updated;
              }
              return [...prev, { speaker: payload.speaker, text: payload.text }];
            });
          } else if (payload.type === 'transcript_corrected' && payload.text) {
            setTranscript((prev) => {
              const targetSpeaker = payload.speaker || 'candidate';
              for (let i = prev.length - 1; i >= 0; i -= 1) {
                if (prev[i].speaker === targetSpeaker) {
                  const updated = [...prev];
                  updated[i] = { ...updated[i], text: payload.text };
                  return updated;
                }
              }
              return prev;
            });
          } else if (payload.type === 'interview_ready_to_score') {
            finalizeAndScoreInterview();
          } else if (payload.type === 'error') {
            setErrorMessage(payload.message || 'ხმოვან სერვერთან კავშირი ვერ შედგა.');
            setPhase('error');
            cleanupMediaAndSocket();
          }
        } catch {}
      };

      ws.onerror = () => {
        if (!finishingRef.current) {
          setErrorMessage('ხმოვან სერვერთან კავშირი გაწყდა.');
          setPhase('error');
          cleanupMediaAndSocket();
        }
      };

      ws.onclose = (ev) => {
        if (!finishingRef.current && ev.code !== 1000) {
          if (elapsedSeconds >= 25) {
            finalizeAndScoreInterview();
          } else {
            setErrorMessage(ev.reason || 'ხმოვანი სესია დასრულდა.');
            setPhase('error');
            cleanupMediaAndSocket();
          }
        }
      };
    } catch (err) {
      cleanupMediaAndSocket();
      const errName = err?.name || '';
      const rawMsg = err?.message || '';
      const msg =
        errName === 'NotAllowedError' || errName === 'PermissionDeniedError'
          ? 'მიკროფონზე წვდომა აუცილებელია ხმოვანი ინტერვიუს დასაწყებად (დაუშვით ბრაუზერის ნებართვა).'
          : errName === 'NotFoundError' ||
              errName === 'DevicesNotFoundError' ||
              rawMsg.toLowerCase().includes('device not found')
            ? 'თქვენს კომპიუტერზე აქტიური მიკროფონი ვერ მოიძებნა. შეაერთეთ მიკროფონი/ყურსასმენი ან ჩართეთ მიკროფონი Windows-ის Sound / Privacy პარამეტრებში (ან გატესტეთ ტელეფონიდან / ლეპტოპიდან).'
            : errName === 'NotReadableError' || errName === 'TrackStartError'
              ? 'მიკროფონს ამ წუთას სხვა პროგრამა იყენებს. დახურეთ Zoom/Discord/Meet და სცადეთ თავიდან.'
              : rawMsg || 'ინტერვიუს დაწყება ვერ მოხერხდა.';
      setErrorMessage(msg);
      setPhase('error');
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    workletNodeRef.current?.port?.postMessage({ muted: nextMuted });
    if (nextMuted && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'audioStreamEnd' }));
    }
  };

  const handleInterruptAi = () => {
    stopQueuedAiAudio();
    setAiThinking(false);
    serverTurnDoneRef.current = true;
    aiTurnBusyRef.current = false;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'interrupt' }));
      } catch {}
    }
  };

  const handleFinishTurn = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'finish_turn' }));
      } catch {}
    }
  };

  const formatDuration = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0B0719]/80 backdrop-blur-md p-4">
      <div className="relative w-full max-w-2xl rounded-3xl bg-[#120D24] text-white border border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                UnarHire Live · ტექნიკური გასაუბრება
              </div>
              <div className="text-sm font-bold truncate text-white">{course.title}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {phase === 'live' && (
              <div className="px-3 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs font-mono font-semibold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
                {formatDuration(elapsedSeconds)} / 10:00
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                cleanupMediaAndSocket();
                onClose?.();
              }}
              className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition"
              aria-label="დახურვა"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          {phase === 'precall' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-center gap-5 bg-white/[0.04] border border-white/10 rounded-2xl p-5">
                <div className="shrink-0">
                  <UnarFox variant="mentor" size={115} />
                </div>
                <div className="space-y-2 text-center sm:text-left">
                  <h3 className="text-lg font-bold text-white">
                    მოემზადე რეალური ხმოვანი ტექ-ინტერვიუსთვის
                  </h3>
                  <p className="text-sm text-white/75 leading-relaxed">
                    AI ინტერვიუერი პირველ წუთზე გაეცნობა შენს გამოცდილებას, ავტომატურად განსაზღვრავს შენს
                    დონეს (Starter-დან Middle-მდე) და დაგისვამს კითხვებს კურსის პრაქტიკული მასალიდან.
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-400/20 px-2.5 py-1 rounded-full">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      ტრანსკრიპტი და ქულა სერვერზე ვერიფიცირდება (Anti-Cheat)
                    </div>
                    <div className="text-[11px] text-white/60">
                      უკეთესი ხმის ამოცნობისთვის სასურველია ყურსასმენის გამოყენება
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-2.5">
                  აირჩიე გასაუბრების ენა
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setLanguage('ka')}
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition ${
                      language === 'ka'
                        ? 'bg-violet-600/25 border-violet-400 text-white shadow-lg shadow-violet-900/30'
                        : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06]'
                    }`}
                  >
                    <Globe className="w-5 h-5 text-violet-300 shrink-0" />
                    <div>
                      <div className="font-bold text-sm">ქართული</div>
                      <div className="text-xs text-white/55">ქართულ-ინგლისური IT ტერმინებით</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition ${
                      language === 'en'
                        ? 'bg-violet-600/25 border-violet-400 text-white shadow-lg shadow-violet-900/30'
                        : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06]'
                    }`}
                  >
                    <Globe className="w-5 h-5 text-violet-300 shrink-0" />
                    <div>
                      <div className="font-bold text-sm">English</div>
                      <div className="text-xs text-white/55">International Tech Interview</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Pre-Call Mic & Speaker Check */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-white/85 flex items-center gap-2">
                    <Mic className="w-3.5 h-3.5 text-violet-300" />
                    <span>მიკროფონისა და ხმის შემოწმება ზარამდე</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePlaySpeakerTest}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/85 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-violet-300" />
                      <span>ხმის ტესტი</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleMicTest}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                        micTesting
                          ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                          : 'bg-violet-600/30 hover:bg-violet-600/45 border border-violet-400/30 text-violet-100'
                      }`}
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>{micTesting ? 'ტესტის გაჩერება' : 'შეამოწმე მიკროფონი'}</span>
                    </button>
                  </div>
                </div>

                {micTesting && (
                  <div className="space-y-1.5">
                    <div className="h-2.5 w-full rounded-full bg-black/40 overflow-hidden border border-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-violet-400 transition-all duration-75"
                        style={{ width: `${Math.max(4, micTestLevel)}%` }}
                      />
                    </div>
                    <div className="text-[11px] flex items-center justify-between">
                      <span className={micTestDetected ? 'text-emerald-300 font-semibold' : 'text-white/60'}>
                        {micTestDetected
                          ? 'მიკროფონი იჭერს ხმას იდეალურად!'
                          : 'თქვი 1-2 სიტყვა მიკროფონის შესამოწმებლად...'}
                      </span>
                      <span className="text-white/50 font-mono">{micTestLevel}%</span>
                    </div>
                  </div>
                )}

                {micTestError && (
                  <div className="text-xs text-rose-300 font-medium">{micTestError}</div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <div className="text-xs text-white/60">
                  საუბარი გრძელდება ~5–8 წუთი · შეგიძლია შეაწყვეტინო საუბარი ნებისმიერ მომენტში
                </div>
                <button
                  type="button"
                  onClick={handleStartCall}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-bold text-sm shadow-lg shadow-violet-900/40 flex items-center justify-center gap-2 transition"
                >
                  <Mic className="w-4 h-4" />
                  ზარის დაწყება
                </button>
              </div>
            </div>
          )}

          {phase === 'connecting' && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <Loader2 className="w-10 h-10 text-violet-400 animate-spin" />
              <div className="text-base font-bold">ვუკავშირდებით UnarHire AI ინტერვიუერს...</div>
              <div className="text-xs text-white/60">გთხოვთ დაუშვათ მიკროფონის გამოყენება ბრაუზერში</div>
            </div>
          )}

          {phase === 'live' && (
            <div className="space-y-5">
              {focusWarning && (
                <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 px-4 py-2.5 text-xs text-amber-200 flex items-center justify-between gap-2">
                  <span>
                    ყურადღება: ინტერვიუს დროს სხვა ფანჯარაზე გადართვა ფიქსირდება ({tabSwitchCount}) და აისახება ანგარიშში.
                  </span>
                  <button
                    type="button"
                    onClick={() => setFocusWarning(false)}
                    className="text-amber-300 hover:text-white font-bold shrink-0 cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              )}

              <div className="flex flex-col items-center justify-center py-4">
                <div className="relative flex items-center justify-center">
                  <div
                    className={`absolute inset-0 rounded-full transition-transform duration-150 ${
                      aiSpeaking
                        ? 'bg-violet-500/25 scale-125 animate-pulse'
                        : 'bg-emerald-500/15'
                    }`}
                    style={{
                      transform: aiSpeaking
                        ? 'scale(1.22)'
                        : `scale(${1 + Math.min(0.28, micLevel * 0.35)})`,
                    }}
                  />
                  <div className="relative z-10 p-2">
                    <UnarFox variant={aiSpeaking && !aiThinking ? 'mentor' : 'thinking'} size={125} />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 text-sm font-semibold">
                  {aiThinking ? (
                    <span className="text-violet-200 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 text-violet-300 animate-spin" />
                      AI ინტერვიუერი იაზრებს პასუხს...
                    </span>
                  ) : aiSpeaking ? (
                    <>
                      <Volume2 className="w-4 h-4 text-violet-300 animate-pulse" />
                      <span className="text-violet-200">AI ინტერვიუერი საუბრობს...</span>
                      <button
                        type="button"
                        onClick={handleInterruptAi}
                        className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer transition"
                      >
                        შეწყვეტინება / საუბარი
                      </button>
                    </>
                  ) : muted ? (
                    <span className="text-amber-300">მიკროფონი გათიშულია</span>
                  ) : (
                    <span className="text-emerald-300">გისმენთ — ისაუბრე თავისუფლად</span>
                  )}
                </div>
              </div>

              {/* Live Subtitles */}
              <div className="h-44 overflow-y-auto rounded-2xl bg-black/30 border border-white/10 p-4 space-y-2.5 text-sm">
                {transcript.length === 0 && !interimText ? (
                  <div className="h-full flex items-center justify-center text-white/40 text-xs">
                    საუბრის ტრანსკრიპტი აქ გამოჩნდება ლაივში...
                  </div>
                ) : (
                  <>
                    {transcript.map((turn, idx) => (
                      <div
                        key={idx}
                        className={`flex ${
                          turn.speaker === 'candidate' ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2 leading-relaxed ${
                            turn.speaker === 'candidate'
                              ? 'bg-violet-600/35 border border-violet-400/30 text-white'
                              : 'bg-white/[0.07] border border-white/10 text-white/90'
                          }`}
                        >
                          <div className="text-[10px] font-bold uppercase tracking-wider opacity-60 mb-0.5">
                            {turn.speaker === 'candidate' ? 'შენ' : 'UnarHire AI'}
                          </div>
                          {turn.text}
                        </div>
                      </div>
                    ))}
                    {interimText && (
                      <div className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl px-3.5 py-2 leading-relaxed bg-violet-600/20 border border-dashed border-violet-400/40 text-white/80 italic">
                          <div className="text-[10px] font-bold uppercase tracking-wider opacity-60 mb-0.5">
                            შენ (საუბრობ...)
                          </div>
                          {interimText}
                        </div>
                      </div>
                    )}
                  </>
                )}
                <div ref={transcriptBottomRef} />
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`px-4 py-3 rounded-2xl font-semibold text-sm flex items-center gap-2 border transition ${
                    muted
                      ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                      : 'bg-white/[0.06] border-white/15 text-white hover:bg-white/10'
                  }`}
                >
                  {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {muted ? 'ჩართე მიკროფონი' : 'გათიშე მიკროფონი'}
                </button>

                {!aiSpeaking && !aiThinking && !muted && interimText && (
                  <button
                    type="button"
                    onClick={handleFinishTurn}
                    className="px-4 py-3 rounded-2xl bg-emerald-600/80 hover:bg-emerald-500 text-white font-semibold text-sm border border-emerald-400/30 transition cursor-pointer"
                  >
                    პასუხის გაგზავნა
                  </button>
                )}

                <button
                  type="button"
                  onClick={finalizeAndScoreInterview}
                  className="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-rose-900/40 transition"
                >
                  <PhoneOff className="w-4 h-4" />
                  დასრულება და შეფასება
                </button>
              </div>
              <div className="text-center text-[11px] text-white/40">
                ხმა ავტომატურად იჭერს პაუზას · შეგიძლია <span className="text-white/60 font-mono">Space</span> ღილაკითაც ჩაერთო
              </div>
            </div>
          )}

          {phase === 'scoring' && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <UnarFox variant="thinking" size={120} />
              <div className="text-lg font-bold">ინტერვიუ სრულდება და ითვლება ქულა...</div>
              <div className="text-xs text-white/60 max-w-md">
                ვაანალიზებთ ტექნიკურ სიღრმეს, პრაქტიკულ აზროვნებასა და კომუნიკაციას. სულ რამდენიმე წამი.
              </div>
            </div>
          )}

          {phase === 'error' && (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-rose-300" />
              </div>
              <div className="text-base font-bold text-white">ზარის დამუშავება ვერ დასრულდა</div>
              <p className="text-sm text-rose-200/90 max-w-md">{errorMessage}</p>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPhase('precall')}
                  className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold transition"
                >
                  თავიდან ცდა
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition"
                >
                  დახურვა
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
