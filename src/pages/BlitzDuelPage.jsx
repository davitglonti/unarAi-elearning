import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Swords,
  Clock,
  Copy,
  Check,
  Trophy,
  Flame,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Users,
  Zap,
} from 'lucide-react';
import { blitzDuelApi } from '../services/api/blitzDuelApi';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function BlitzDuelPage({ initialCode = '', currentUser, setActivePage }) {
  const myUserId = String(currentUser?.id || '').toLowerCase();
  const [durationMinutes, setDurationMinutes] = useState(3);
  const [joinCodeInput, setJoinCodeInput] = useState(initialCode || '');
  const [duel, setDuel] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [qIndex, setQIndex] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [answering, setAnswering] = useState(false);
  const [remainingSec, setRemainingSec] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const advanceTimerRef = useRef(null);

  const normalizeCode = (v) =>
    String(v || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

  // Auto-join if opened with a duel code from URL
  useEffect(() => {
    const clean = normalizeCode(initialCode);
    if (!clean) return;
    setLoading(true);
    setError('');
    blitzDuelApi
      .join(clean)
      .then((d) => {
        setDuel(d);
        setRemainingSec(d.remainingSeconds || 0);
        setQIndex(0);
        setFeedback(null);
      })
      .catch((err) => setError(err?.message || 'დუელში შესვლა ვერ მოხერხდა.'))
      .finally(() => setLoading(false));
  }, [initialCode]);

  // Poll duel state every 2s while waiting or active
  useEffect(() => {
    if (!duel?.code || duel.status === 'finished') return undefined;
    const t = window.setInterval(() => {
      blitzDuelApi
        .get(duel.code)
        .then((latest) => {
          setDuel(latest);
          setRemainingSec(latest.remainingSeconds ?? 0);
        })
        .catch(() => {});
    }, 2000);
    return () => window.clearInterval(t);
  }, [duel?.code, duel?.status]);

  // Smooth 1s local countdown clock
  useEffect(() => {
    if (!duel || duel.status !== 'active') return undefined;
    const t = window.setInterval(() => {
      setRemainingSec((p) => (p <= 0 ? 0 : p - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [duel?.status, duel?.code]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  const handleCreate = async () => {
    setLoading(true);
    setError('');
    try {
      const created = await blitzDuelApi.create(durationMinutes);
      setDuel(created);
      setRemainingSec(created.remainingSeconds || durationMinutes * 60);
      setQIndex(0);
      setFeedback(null);
    } catch (err) {
      setError(err?.message || 'დუელის შექმნა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e) => {
    e?.preventDefault();
    const clean = normalizeCode(joinCodeInput);
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const joined = await blitzDuelApi.join(clean);
      setDuel(joined);
      setRemainingSec(joined.remainingSeconds || 0);
      setQIndex(0);
      setFeedback(null);
    } catch (err) {
      setError(err?.message || 'დუელში შესვლა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!duel?.code) return;
    await navigator.clipboard?.writeText(duel.code).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = async () => {
    if (!duel?.code) return;
    const url = `${window.location.origin}/duel/${duel.code}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const currentQuestion = duel?.questions?.[qIndex] || null;

  const handleAnswer = async (idx) => {
    if (!duel || duel.status !== 'active' || !currentQuestion || feedback || answering) return;
    setAnswering(true);
    try {
      const res = await blitzDuelApi.answer(duel.code, currentQuestion.id, idx);
      setFeedback({ selectedIndex: idx, ...res });
      setDuel(res.duel);
      setRemainingSec(res.duel.remainingSeconds ?? remainingSec);
      advanceTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        setQIndex((prev) => prev + 1);
      }, 950);
    } catch (err) {
      setError(err?.message || 'პასუხი ვერ გაიგზავნა.');
    } finally {
      setAnswering(false);
    }
  };

  const { me, opponent } = useMemo(() => {
    const players = duel?.players || [];
    const mine = players.find((p) => String(p.userId).toLowerCase() === myUserId) || players[0] || null;
    const opp = players.find((p) => mine && String(p.userId).toLowerCase() !== String(mine.userId).toLowerCase()) || null;
    return { me: mine, opponent: opp };
  }, [duel?.players, myUserId]);

  const isWinner = duel?.status === 'finished' && !duel.isDraw && me && String(duel.winnerUserId).toLowerCase() === String(me.userId).toLowerCase();

  return (
    <div className="min-h-screen bg-[#070412] text-white py-8 px-4 font-poppins">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActivePage?.('dashboard')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>პანელი</span>
          </button>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#C4B5FD]/30 text-[#DDD6FE] text-xs font-extrabold">
            <Swords className="w-3.5 h-3.5" />
            <span>1v1 Blitz Duel</span>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-400/35 px-4 py-3 text-xs font-semibold text-rose-200">
            {error}
          </div>
        )}

        {/* LOBBY */}
        {!duel && (
          <div className="space-y-5">
            <div className="rounded-3xl bg-gradient-to-br from-[#160B36] via-[#12092B] to-[#090517] border border-[#8B5CF6]/30 p-6 sm:p-8 text-center space-y-5 shadow-2xl">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#7C3AED]/25 border border-[#C4B5FD]/40 flex items-center justify-center">
                <Swords className="w-8 h-8 text-[#C4B5FD]" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Blitz Duel — 1v1 შეჯიბრი</h1>
                <p className="text-sm text-slate-300 mt-2 max-w-md mx-auto">
                  ორივე მოთამაშეს ხვდება ზუსტად ერთი და იგივე კითხვები 400+ ზოგადი ცოდნის ბანკიდან. აირჩიე დრო და გამოიწვიე მეგობარი!
                </p>
              </div>

              <div className="flex items-center justify-center gap-3">
                {[3, 5].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(mins)}
                    className={`px-6 py-3 rounded-2xl border text-sm font-extrabold transition-all cursor-pointer flex items-center gap-2 ${
                      durationMinutes === mins
                        ? 'bg-[#7C3AED] border-[#C4B5FD] text-white shadow-[0_0_24px_rgba(124,58,237,0.5)]'
                        : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    <span>{mins} წუთი</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCreate}
                disabled={loading}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-[#C4B5FD] hover:bg-[#DDD6FE] text-[#0B0719] font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-4 h-4" />
                <span>{loading ? 'იქმნება...' : `დუელის შექმნა (${durationMinutes} წთ)`}</span>
              </button>
            </div>

            <form
              onSubmit={handleJoin}
              className="rounded-3xl bg-[#110C22] border border-white/10 p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-slate-300 shrink-0">
                <Users className="w-4 h-4 text-cyan-300" />
                <span>გაქვს კოდი?</span>
              </div>
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(normalizeCode(e.target.value))}
                placeholder="მაგ. AB12CD"
                className="flex-1 h-11 px-4 rounded-xl bg-white/5 border border-white/15 text-sm font-mono font-bold tracking-widest uppercase text-white outline-none focus:border-[#C4B5FD]"
              />
              <button
                type="submit"
                disabled={loading || !normalizeCode(joinCodeInput)}
                className="h-11 px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#0B0719] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <span>შესვლა</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* WAITING ROOM */}
        {duel?.status === 'waiting' && (
          <div className="rounded-3xl bg-[#110C22] border border-[#8B5CF6]/35 p-6 sm:p-8 text-center space-y-5">
            <div className="w-12 h-12 mx-auto rounded-full border-4 border-[#7C3AED] border-t-transparent animate-spin" />
            <div>
              <h2 className="text-xl font-black">ველოდებით მეტოქეს...</h2>
              <p className="text-xs text-slate-300 mt-1">
                {duel.durationMinutes}-წუთიანი დუელი · {duel.questions?.length || 0} კითხვა — გაუგზავნე კოდი ან ბმული მეგობარს!
              </p>
            </div>
            <div className="text-4xl font-mono font-black tracking-[0.25em] text-[#C4B5FD] py-3 px-6 rounded-2xl bg-[#090517] border border-white/10 inline-block">
              {duel.code}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'კოდი დაკოპირდა!' : 'კოდის კოპირება'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-4 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'ბმული დაკოპირდა!' : 'ბმულის კოპირება'}</span>
              </button>
            </div>
          </div>
        )}

        {/* ACTIVE DUEL */}
        {duel?.status === 'active' && (
          <div className="space-y-4">
            {/* Scoreboard */}
            <div className="rounded-2xl bg-[#110C22] border border-white/10 p-4 grid grid-cols-3 items-center gap-2">
              <div className="text-left">
                <div className="text-[11px] font-bold text-[#C4B5FD] truncate">{me?.displayName || 'შენ'}</div>
                <div className="text-2xl font-black">{me?.score ?? 0}</div>
                <div className="text-[10px] text-amber-300 font-bold flex items-center gap-1">
                  <Flame className="w-3 h-3" /> {me?.streak ?? 0}
                </div>
              </div>
              <div className="text-center">
                <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-mono text-base font-black border ${
                  remainingSec <= 20
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-300 animate-pulse'
                    : 'bg-white/5 border-white/15 text-white'
                }`}>
                  <Clock className="w-4 h-4" />
                  <span>{formatClock(remainingSec)}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-bold text-cyan-300 truncate">{opponent?.displayName || 'მეტოქე'}</div>
                <div className="text-2xl font-black">{opponent?.score ?? 0}</div>
                <div className="text-[10px] text-amber-300 font-bold flex items-center justify-end gap-1">
                  <Flame className="w-3 h-3" /> {opponent?.streak ?? 0}
                </div>
              </div>
            </div>

            {/* Question Card */}
            {currentQuestion ? (
              <div className="rounded-3xl bg-[#110C22] border border-white/10 p-6 space-y-5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                  <span className="px-2.5 py-1 rounded-full bg-[#7C3AED]/20 text-[#DDD6FE]">
                    {currentQuestion.badge}
                  </span>
                  <span>კითხვა {qIndex + 1} / {duel.questions.length}</span>
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold leading-snug">
                  {currentQuestion.questionText}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentQuestion.options.map((opt, idx) => {
                    const isSelected = feedback?.selectedIndex === idx;
                    const isCorrectOpt = feedback?.correctOptionIndex === idx;
                    let cls = 'bg-white/5 hover:bg-white/10 border-white/15 text-white';
                    if (feedback) {
                      if (isCorrectOpt) cls = 'bg-emerald-500/25 border-emerald-400 text-emerald-100';
                      else if (isSelected && !feedback.isCorrect) cls = 'bg-rose-500/25 border-rose-400 text-rose-100';
                      else cls = 'bg-white/5 border-white/10 text-slate-400 opacity-60';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={Boolean(feedback) || answering}
                        onClick={() => handleAnswer(idx)}
                        className={`p-4 rounded-2xl border text-left text-sm font-bold transition-all cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {feedback && (
                  <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-2.5 text-xs text-slate-200 flex items-center justify-between gap-3">
                    <span>{feedback.explanation || (feedback.isCorrect ? 'სწორია!' : 'არასწორია')}</span>
                    {feedback.isCorrect && (
                      <span className="font-black text-emerald-300 shrink-0">+{feedback.pointsAwarded}</span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-3xl bg-[#110C22] border border-white/10 p-8 text-center space-y-2">
                <h3 className="text-lg font-black">ყველა კითხვას უპასუხე!</h3>
                <p className="text-xs text-slate-300">ველოდებით დროის ამოწურვას ან მეტოქის დასრულებას...</p>
              </div>
            )}
          </div>
        )}

        {/* FINISHED */}
        {duel?.status === 'finished' && (
          <div className="rounded-3xl bg-gradient-to-br from-[#160B36] to-[#0B0719] border border-[#8B5CF6]/40 p-8 text-center space-y-6">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center">
              <Trophy className="w-8 h-8 text-amber-300" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black">
                {duel.isDraw ? 'ფრე! 🤝' : isWinner ? 'გამარჯვება! 🏆' : 'მეტოქემ მოიგო'}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{duel.durationMinutes}-წუთიანი Blitz Duel დასრულდა</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#7C3AED]/20 border border-[#C4B5FD]/35 p-4">
                <div className="text-xs font-bold text-[#DDD6FE]">{me?.displayName || 'შენ'}</div>
                <div className="text-3xl font-black mt-1">{me?.score ?? 0}</div>
                <div className="text-[11px] text-slate-300 mt-1">
                  სწორი: {me?.correctCount ?? 0}/{me?.answeredCount ?? 0} · 🔥 {me?.bestStreak ?? 0}
                </div>
              </div>
              <div className="rounded-2xl bg-cyan-500/15 border border-cyan-400/30 p-4">
                <div className="text-xs font-bold text-cyan-200">{opponent?.displayName || 'მეტოქე'}</div>
                <div className="text-3xl font-black mt-1">{opponent?.score ?? 0}</div>
                <div className="text-[11px] text-slate-300 mt-1">
                  სწორი: {opponent?.correctCount ?? 0}/{opponent?.answeredCount ?? 0} · 🔥 {opponent?.bestStreak ?? 0}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDuel(null);
                setFeedback(null);
                setQIndex(0);
              }}
              className="px-6 py-3 rounded-2xl bg-[#C4B5FD] hover:bg-[#DDD6FE] text-[#0B0719] font-black text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ახალი დუელი</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
