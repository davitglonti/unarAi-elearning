import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  Clock,
  Flame,
  Gamepad2,
  RotateCcw,
  Sparkles,
  Trophy,
  ArrowRight,
  XCircle,
} from 'lucide-react';

const MATCH_PAIRS = [
  { id: 'm1', term: 'Prompt', def: 'ინსტრუქცია AI მოდელისთვის' },
  { id: 'm2', term: 'RAG', def: 'AI პასუხის გამდიდრება შენი ბაზით' },
  { id: 'm3', term: 'API', def: 'პროგრამების დამაკავშირებელი ხიდი' },
  { id: 'm4', term: 'Token', def: 'ტექსტის მინიმალური ნაწილი AI-ში' },
  { id: 'm5', term: 'SM-2', def: 'ჭკვიანი გამეორების ალგორითმი' },
];

const BUG_CHALLENGES = [
  {
    id: 'b1',
    badge: 'AI Prompt',
    title: 'იპოვე სუსტი ხაზი ამ AI პრომპტში',
    lines: [
      'შენ ხარ გამოცდილი მარკეტინგის სტრატეგი.',
      'დაწერე კარგი ტექსტი ჩვენი პროდუქტისთვის.',
      'გამოიყენე მოკლე აბზაცები და მკაფიო CTA ბოლოს.',
    ],
    bugIndex: 1,
    explanation:
      '„კარგი ტექსტი“ ზედმეტად ბუნდოვანია — AI-ს სჭირდება აუდიტორია, ტონი, ფორმატი და კონკრეტული მიზანი.',
  },
  {
    id: 'b2',
    badge: 'JavaScript',
    title: 'რომელ ხაზზეა ლოგიკური შეცდომა?',
    lines: [
      'const users = [{ name: "ანა", score: 90 }];',
      'const top = users.filter(u => u.score = 100);',
      'console.log(top.length);',
    ],
    bugIndex: 1,
    explanation:
      '„=“ მნიშვნელობის მინიჭებაა და არა შედარება — სწორი იქნებოდა „===“.',
  },
  {
    id: 'b3',
    badge: 'Python',
    title: 'იპოვე შეცდომის ხაზი ფუნქციაში',
    lines: [
      'def average(nums):',
      '    return sum(nums) / len(nums)',
      'print(average([]))',
    ],
    bugIndex: 2,
    explanation:
      'ცარიელი სიის გადაცემისას len(nums) იქნება 0 და გამოიწვევს ZeroDivisionError-ს.',
  },
];

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function LandingMiniGameSection({ isLoggedIn, onOpenAuth, onOpenCourses }) {
  const [gameTab, setGameTab] = useState('match'); // 'match' | 'bug'

  // Match Game state
  const [terms, setTerms] = useState(() => shuffle(MATCH_PAIRS));
  const [defs, setDefs] = useState(() => shuffle(MATCH_PAIRS));
  const [selectedTerm, setSelectedTerm] = useState(null);
  const [selectedDef, setSelectedDef] = useState(null);
  const [matchedIds, setMatchedIds] = useState([]);
  const [wrongPair, setWrongPair] = useState(null);
  const [matchSeconds, setMatchSeconds] = useState(0);
  const [matchStarted, setMatchStarted] = useState(false);
  const [matchCombo, setMatchCombo] = useState(0);
  const [matchMistakes, setMatchMistakes] = useState(0);
  const wrongTimerRef = useRef(null);

  // Bug Hunter state
  const [bugIdx, setBugIdx] = useState(0);
  const [bugPick, setBugPick] = useState(null);
  const [bugScore, setBugScore] = useState(0);
  const [bugDone, setBugDone] = useState(false);

  const matchWon = matchedIds.length === MATCH_PAIRS.length;

  useEffect(() => {
    if (gameTab !== 'match' || !matchStarted || matchWon) return undefined;
    const t = setInterval(() => setMatchSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [gameTab, matchStarted, matchWon]);

  useEffect(
    () => () => {
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    },
    []
  );

  const resetMatch = useCallback(() => {
    if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    setTerms(shuffle(MATCH_PAIRS));
    setDefs(shuffle(MATCH_PAIRS));
    setSelectedTerm(null);
    setSelectedDef(null);
    setMatchedIds([]);
    setWrongPair(null);
    setMatchSeconds(0);
    setMatchStarted(false);
    setMatchCombo(0);
    setMatchMistakes(0);
  }, []);

  const checkPair = useCallback(
    (termId, defId) => {
      if (!matchStarted) setMatchStarted(true);
      if (termId === defId) {
        setMatchedIds((prev) => [...prev, termId]);
        setSelectedTerm(null);
        setSelectedDef(null);
        setWrongPair(null);
        setMatchCombo((c) => c + 1);
      } else {
        setMatchMistakes((m) => m + 1);
        setMatchCombo(0);
        setWrongPair({ termId, defId });
        if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = setTimeout(() => {
          setWrongPair(null);
          setSelectedTerm(null);
          setSelectedDef(null);
        }, 420);
      }
    },
    [matchStarted]
  );

  const onPickTerm = (id) => {
    if (matchedIds.includes(id) || wrongPair) return;
    if (!matchStarted) setMatchStarted(true);
    if (selectedTerm === id) {
      setSelectedTerm(null);
      return;
    }
    setSelectedTerm(id);
    if (selectedDef) checkPair(id, selectedDef);
  };

  const onPickDef = (id) => {
    if (matchedIds.includes(id) || wrongPair) return;
    if (!matchStarted) setMatchStarted(true);
    if (selectedDef === id) {
      setSelectedDef(null);
      return;
    }
    setSelectedDef(id);
    if (selectedTerm) checkPair(selectedTerm, id);
  };

  const currentBug = BUG_CHALLENGES[bugIdx];
  const bugAnsweredCorrectly = bugPick !== null && bugPick === currentBug.bugIndex;

  const handleBugPick = (lineIdx) => {
    if (bugPick !== null || bugDone) return;
    setBugPick(lineIdx);
    if (lineIdx === currentBug.bugIndex) {
      setBugScore((s) => s + 1);
    }
  };

  const handleBugNext = () => {
    if (bugIdx + 1 >= BUG_CHALLENGES.length) {
      setBugDone(true);
    } else {
      setBugIdx((i) => i + 1);
      setBugPick(null);
    }
  };

  const resetBug = () => {
    setBugIdx(0);
    setBugPick(null);
    setBugScore(0);
    setBugDone(false);
  };

  const matchAccuracy = useMemo(() => {
    const attempts = matchedIds.length + matchMistakes;
    return attempts > 0 ? Math.round((matchedIds.length / attempts) * 100) : 100;
  }, [matchedIds.length, matchMistakes]);

  return (
    <section
      id="try-minigame"
      className="w-full py-16 lg:py-24 bg-[#F8F7FC] border-y border-slate-200/70"
    >
      <div className="max-w-[1280px] mx-auto px-6 lg:px-12 space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
              <Gamepad2 className="w-3.5 h-3.5" />
              სცადე რეგისტრაციის გარეშე · 30 წამი
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-[#0B0719] tracking-tight leading-tight">
              ისწავლე ინტერაქტიულად —{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#6C2BFF] to-emerald-600">
                მოკლე სასწავლო თამაშებით
              </span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              დაწყვილება AI ტერმინებზე და კოდის/პრომპტის შეცდომის პოვნა — გამოსცადე ახლავე, ანგარიშის გარეშე.
            </p>
          </div>

          <div className="inline-flex p-1.5 rounded-2xl bg-white border border-slate-200 shadow-sm self-start">
            <button
              type="button"
              onClick={() => setGameTab('match')}
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
                gameTab === 'match'
                  ? 'bg-[#6C2BFF] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              დაწყვილება
            </button>
            <button
              type="button"
              onClick={() => setGameTab('bug')}
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
                gameTab === 'bug'
                  ? 'bg-[#6C2BFF] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bug className="w-4 h-4" />
              იპოვე შეცდომა
            </button>
          </div>
        </div>

        {/* Game Card */}
        <div className="rounded-3xl bg-white border border-slate-200 shadow-xl shadow-slate-900/5 p-5 sm:p-8">
          {gameTab === 'match' ? (
            matchWon ? (
              <div className="text-center py-6 space-y-5 max-w-lg mx-auto">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                  <Trophy className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-2xl font-black text-[#0B0719]">
                    ბრავო! {MATCH_PAIRS.length}/{MATCH_PAIRS.length} • {matchSeconds} წმ
                  </h3>
                  <p className="text-sm text-slate-600">
                    სიზუსტე {matchAccuracy}% • +100 XP საცდელი ბონუსი
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={isLoggedIn ? onOpenCourses : onOpenAuth}
                    className="px-6 py-3 rounded-xl bg-[#6C2BFF] hover:bg-[#5218E5] text-white font-bold text-sm inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    {isLoggedIn ? 'გააგრძელე სწავლა' : 'შეინახე XP და დაიწყე უფასოდ'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={resetMatch}
                    className="px-5 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    თავიდან
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {matchedIds.length}/{MATCH_PAIRS.length}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 text-xs font-bold">
                      <Flame className="w-3.5 h-3.5" />
                      კომბო x{matchCombo}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-50 text-violet-700 text-xs font-bold">
                      <Clock className="w-3.5 h-3.5" />
                      {matchSeconds} წმ
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={resetMatch}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    არევ-დარევა
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                      ტერმინი
                    </div>
                    {terms.map((item) => {
                      const matched = matchedIds.includes(item.id);
                      const selected = selectedTerm === item.id;
                      const isWrong = wrongPair?.termId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={matched}
                          onClick={() => onPickTerm(item.id)}
                          className={`w-full text-left px-4 py-3.5 rounded-2xl border-2 font-bold text-sm transition cursor-pointer ${
                            matched
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 opacity-65 cursor-default'
                              : isWrong
                                ? 'border-red-400 bg-red-50 text-red-700'
                                : selected
                                  ? 'border-[#6C2BFF] bg-violet-50 text-[#5218E5]'
                                  : 'border-slate-200 bg-white text-slate-900 hover:border-violet-300'
                          }`}
                        >
                          {item.term}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                      განმარტება
                    </div>
                    {defs.map((item) => {
                      const matched = matchedIds.includes(item.id);
                      const selected = selectedDef === item.id;
                      const isWrong = wrongPair?.defId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={matched}
                          onClick={() => onPickDef(item.id)}
                          className={`w-full text-left px-4 py-3.5 rounded-2xl border-2 font-medium text-sm transition cursor-pointer ${
                            matched
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 opacity-65 cursor-default'
                              : isWrong
                                ? 'border-red-400 bg-red-50 text-red-700'
                                : selected
                                  ? 'border-[#6C2BFF] bg-violet-50 text-[#5218E5]'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-violet-300'
                          }`}
                        >
                          {item.def}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )
          ) : bugDone ? (
            <div className="text-center py-6 space-y-5 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-violet-50 text-[#6C2BFF] mx-auto flex items-center justify-center">
                <Trophy className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-black text-[#0B0719]">
                  Bug Hunter: {bugScore}/{BUG_CHALLENGES.length}
                </h3>
                <p className="text-sm text-slate-600">
                  +{bugScore * 35} XP — შექმენი ანგარიში და შეინახე შენი პროგრესი.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={isLoggedIn ? onOpenCourses : onOpenAuth}
                  className="px-6 py-3 rounded-xl bg-[#6C2BFF] hover:bg-[#5218E5] text-white font-bold text-sm inline-flex items-center gap-2 transition cursor-pointer"
                >
                  {isLoggedIn ? 'გააგრძელე სწავლა' : 'შეინახე შედეგი უფასოდ'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={resetBug}
                  className="px-5 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm inline-flex items-center gap-2 transition cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  თავიდან
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-700 text-xs font-bold">
                    {currentBug.badge} · {bugIdx + 1}/{BUG_CHALLENGES.length}
                  </span>
                  <h3 className="text-lg sm:text-xl font-black text-[#0B0719]">
                    {currentBug.title}
                  </h3>
                </div>
                <span className="text-xs font-bold text-slate-500">
                  ქულა: {bugScore}/{BUG_CHALLENGES.length}
                </span>
              </div>

              <div className="rounded-2xl bg-[#0B0719] p-4 sm:p-5 space-y-2 font-mono text-xs sm:text-sm">
                {currentBug.lines.map((line, i) => {
                  const isPicked = bugPick === i;
                  const isBug = i === currentBug.bugIndex;
                  let lineStyle =
                    'bg-white/[0.04] border-white/10 text-slate-200 hover:border-violet-400/60 hover:bg-white/[0.08]';
                  if (bugPick !== null) {
                    if (isBug) {
                      lineStyle = 'bg-emerald-500/20 border-emerald-400 text-emerald-200';
                    } else if (isPicked) {
                      lineStyle = 'bg-red-500/20 border-red-400 text-red-200';
                    } else {
                      lineStyle = 'bg-white/[0.02] border-white/5 text-slate-500';
                    }
                  }
                  return (
                    <button
                      key={line}
                      type="button"
                      disabled={bugPick !== null}
                      onClick={() => handleBugPick(i)}
                      className={`w-full text-left px-3.5 py-3 rounded-xl border transition flex items-center gap-3 cursor-pointer disabled:cursor-default ${lineStyle}`}
                    >
                      <span className="text-white/40 select-none w-5 shrink-0">
                        0{i + 1}
                      </span>
                      <span className="flex-1 break-words">{line}</span>
                      {bugPick !== null && isBug && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                      )}
                      {bugPick !== null && isPicked && !isBug && (
                        <XCircle className="w-4 h-4 text-red-300 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {bugPick !== null && (
                <div
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    bugAnsweredCorrectly
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <p className="text-sm leading-relaxed font-medium">
                    <span className="font-extrabold">
                      {bugAnsweredCorrectly ? 'სწორია! ' : 'არაუშავს — '}
                    </span>
                    {currentBug.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={handleBugNext}
                    className="px-5 py-2.5 rounded-xl bg-[#0B0719] hover:bg-slate-800 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 shrink-0 cursor-pointer"
                  >
                    {bugIdx + 1 >= BUG_CHALLENGES.length ? 'შედეგის ნახვა' : 'შემდეგი'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
