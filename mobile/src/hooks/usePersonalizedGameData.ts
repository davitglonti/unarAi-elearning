import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { api } from '@/src/api';
import {
  DIFFICULTY_LABELS,
  DOMAIN_BUG_BANK,
  DOMAIN_LABELS,
  DOMAIN_MATCH_BANK,
  DOMAIN_ORDER_BANK,
  DOMAIN_QUIZ_BANK,
  detectDomain,
  resolveDifficultyTier,
  type DifficultyTier,
  type GameDomain,
  type SmartBugChallenge,
  type SmartMatchPair,
  type SmartOrderChallenge,
  type SmartQuizQuestion,
} from '@/src/data/domainGameBank';
import { getTodayDateKey } from '@/src/services/gameProgress';
import type { CourseLearn, LessonAiAnalysis, LessonLearn, MyCourse } from '@/src/types/api';

export type DailyStage =
  | { kind: 'quiz'; data: SmartQuizQuestion }
  | { kind: 'bug'; data: SmartBugChallenge }
  | { kind: 'order'; data: SmartOrderChallenge };

function shorten(value: string, maxLen: number): string {
  const cleaned = value.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = hashSeed(seedStr) || 1234567;
  const nextRand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function rankByDifficulty<T extends { difficulty: DifficultyTier }>(
  items: T[],
  target: DifficultyTier
): T[] {
  const weight: Record<DifficultyTier, number> = {
    beginner: 0,
    intermediate: 1,
    advanced: 2,
  };
  const targetW = weight[target];
  return [...items].sort((a, b) => {
    const da = Math.abs(weight[a.difficulty] - targetW);
    const db = Math.abs(weight[b.difficulty] - targetW);
    return da - db;
  });
}

function flattenLessons(content?: CourseLearn | null): LessonLearn[] {
  if (!content?.sections) return [];
  const sortedSections = [...content.sections].sort(
    (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)
  );
  const lessons: LessonLearn[] = [];
  for (const sec of sortedSections) {
    const secLessons = [...(sec.lessons || [])].sort(
      (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)
    );
    lessons.push(...secLessons);
  }
  return lessons;
}

interface LessonBundle {
  lesson: LessonLearn;
  analysis: LessonAiAnalysis;
}

export function usePersonalizedGameData(preferredCourseId?: string | null) {
  const coursesQuery = useQuery({
    queryKey: ['my-courses'],
    queryFn: () => api.enrollments.getMyCourses(),
    staleTime: 60_000,
  });

  const statsQuery = useQuery({
    queryKey: ['student-watch-stats'],
    queryFn: () => api.learning.getStudentWatchStats(),
    staleTime: 60_000,
  });

  const catalogQuery = useQuery({
    queryKey: ['home-recommended-courses'],
    queryFn: () => api.courses.getAll({ sortBy: 'popular' }),
    staleTime: 5 * 60_000,
  });

  const dueFlashcardsQuery = useQuery({
    queryKey: ['daily-flashcards-due'],
    queryFn: () => api.ai.getDueFlashcards(20),
    staleTime: 60_000,
    retry: 0,
  });

  const enrolledCourses = coursesQuery.data || [];

  const activeCourse: MyCourse | null = useMemo(() => {
    if (enrolledCourses.length === 0) return null;
    if (preferredCourseId) {
      const explicit = enrolledCourses.find((c) => c.courseId === preferredCourseId);
      if (explicit) return explicit;
    }
    const inProgress = enrolledCourses.find(
      (c) => !c.isCompleted && (c.progressPercentage || 0) > 0
    );
    return (
      inProgress ||
      enrolledCourses.find((c) => !c.isCompleted) ||
      enrolledCourses[0] ||
      null
    );
  }, [enrolledCourses, preferredCourseId]);

  const activeCourseId = activeCourse?.courseId || null;

  // Course content & cached AI analyses ONLY for completed (or first unlocked) lessons
  const lessonBundlesQuery = useQuery({
    queryKey: ['smart-game-lessons', activeCourseId],
    enabled: Boolean(activeCourseId),
    staleTime: 5 * 60_000,
    retry: 0,
    queryFn: async (): Promise<{
      completedCount: number;
      completedTitles: string[];
      bundles: LessonBundle[];
    }> => {
      if (!activeCourseId) {
        return { completedCount: 0, completedTitles: [], bundles: [] };
      }
      try {
        const content = await api.learning.getContent(activeCourseId);
        const ordered = flattenLessons(content);
        const completed = ordered.filter((l) => l.isCompleted);
        // Never spoil locked future lessons: inspect completed lessons, or only the 1st lesson if 0 completed
        const targetLessons =
          completed.length > 0
            ? completed.slice(-3)
            : ordered.slice(0, 1);

        const settled = await Promise.allSettled(
          targetLessons.map(async (lesson) => {
            const analysis = await api.ai.getLessonAnalysis(lesson.id);
            return analysis ? { lesson, analysis } : null;
          })
        );

        const bundles: LessonBundle[] = [];
        for (const item of settled) {
          if (item.status === 'fulfilled' && item.value) {
            bundles.push(item.value);
          }
        }

        return {
          completedCount: completed.length,
          completedTitles: completed.map((l) => l.title),
          bundles,
        };
      } catch {
        return { completedCount: 0, completedTitles: [], bundles: [] };
      }
    },
  });

  const catalogMatch = useMemo(() => {
    if (!activeCourse) return null;
    return (catalogQuery.data || []).find((c) => c.id === activeCourse.courseId) || null;
  }, [activeCourse, catalogQuery.data]);

  const domain: GameDomain = useMemo(() => {
    if (!activeCourse) return 'general';
    const raw = [
      activeCourse.title,
      catalogMatch?.categoryName || '',
      catalogMatch?.description || '',
      ...(lessonBundlesQuery.data?.completedTitles || []).slice(0, 3),
    ].join(' ');
    return detectDomain(raw);
  }, [activeCourse, catalogMatch, lessonBundlesQuery.data?.completedTitles]);

  const userLevelNumber = statsQuery.data?.levelNumber ?? 1;
  const userLevelTitle = statsQuery.data?.levelTitle || 'დამწყები';
  const progressPercentage = activeCourse?.progressPercentage ?? 0;
  const completedLessonsCount =
    lessonBundlesQuery.data?.completedCount ?? activeCourse?.completedLessonsCount ?? 0;
  const totalLessonsCount = activeCourse?.totalLessonsCount ?? 0;

  const difficulty: DifficultyTier = useMemo(
    () =>
      resolveDifficultyTier(
        progressPercentage,
        catalogMatch?.level || null,
        userLevelNumber
      ),
    [progressPercentage, catalogMatch?.level, userLevelNumber]
  );

  const personalized = useMemo(() => {
    const bundles = lessonBundlesQuery.data?.bundles || [];
    const rawFlashcards = dueFlashcardsQuery.data?.cards || [];
    const domainLabel = DOMAIN_LABELS[domain];

    // Prioritize flashcards belonging to the active course; keep others as secondary
    const activeCourseCards = activeCourseId
      ? rawFlashcards.filter((c) => c.courseId === activeCourseId)
      : [];
    const otherCards = activeCourseId
      ? rawFlashcards.filter((c) => c.courseId !== activeCourseId)
      : rawFlashcards;
    const sortedFlashcards = [...activeCourseCards, ...otherCards];

    // 1. MATCH PAIRS (real flashcards + lesson keyTerms + cheatSheet + domain bank)
    const matchPairs: SmartMatchPair[] = [];
    const matchSeen = new Set<string>();
    const addMatch = (pair: SmartMatchPair) => {
      const k = `${pair.term.toLowerCase()}::${pair.definition.toLowerCase()}`;
      if (!pair.term || !pair.definition || matchSeen.has(k)) return;
      matchSeen.add(k);
      matchPairs.push(pair);
    };

    for (let i = 0; i < sortedFlashcards.length; i += 1) {
      const c = sortedFlashcards[i];
      const term = shorten(c.question || c.front || '', 34);
      const def = shorten(c.answer || c.back || '', 58);
      if (term && def) {
        addMatch({
          id: c.id || `fc-m-${i}`,
          term,
          definition: def,
          source: 'lesson',
          sourceLabel: c.lessonTitle
            ? shorten(c.lessonTitle, 28)
            : c.courseTitle
              ? shorten(c.courseTitle, 28)
              : 'შენი ბარათი',
          difficulty,
        });
      }
    }

    for (const bundle of bundles) {
      const lessonLabel = shorten(bundle.lesson.title, 28);
      const terms = bundle.analysis.studyMaterials?.keyTerms || [];
      for (let i = 0; i < terms.length; i += 1) {
        const kt = terms[i];
        addMatch({
          id: `sm-m-${bundle.lesson.id}-${i}`,
          term: shorten(kt.term, 32),
          definition: shorten(kt.explanation, 58),
          source: 'lesson',
          sourceLabel: lessonLabel,
          difficulty,
        });
      }
      const keyItems = bundle.analysis.cheatSheet?.keyItems || [];
      for (let i = 0; i < keyItems.length; i += 1) {
        const ki = keyItems[i];
        addMatch({
          id: `cs-m-${bundle.lesson.id}-${i}`,
          term: shorten(ki.label, 32),
          definition: shorten(ki.description, 58),
          source: 'lesson',
          sourceLabel: lessonLabel,
          difficulty,
        });
      }
    }

    const realMatchCount = matchPairs.length;
    const domainMatchFallback = rankByDifficulty(
      [...DOMAIN_MATCH_BANK[domain], ...(domain !== 'general' ? DOMAIN_MATCH_BANK.general : [])],
      difficulty
    );
    for (const item of domainMatchFallback) {
      addMatch({
        ...item,
        source: 'domain',
        sourceLabel: domainLabel,
      });
    }

    // 2. BUG HUNTER (real commonPitfalls + badExample/goodExample + domain bank)
    const bugChallenges: SmartBugChallenge[] = [];
    const bugSeen = new Set<string>();
    const addBug = (item: SmartBugChallenge) => {
      if (item.lines.length < 2 || bugSeen.has(item.title)) return;
      bugSeen.add(item.title);
      bugChallenges.push(item);
    };

    const safeDomainRules = [
      'მთავარი კონცეფციის წინასწარ შემოწმება',
      'ეტაპობრივი და გააზრებული შესრულება',
      'შედეგის გადამოწმება პრაქტიკულ მაგალითზე',
    ];

    for (const bundle of bundles) {
      const lessonLabel = shorten(bundle.lesson.title, 28);
      const quickRules = (bundle.analysis.cheatSheet?.quickRules || []).filter(
        (r) => r && r.trim().length > 6
      );
      const pitfalls = bundle.analysis.studyMaterials?.commonPitfalls || [];

      for (let i = 0; i < pitfalls.length; i += 1) {
        const p = pitfalls[i];
        if (!p.mistake?.trim() || !p.fix?.trim()) continue;
        const goodRuleA = shorten(quickRules[i % Math.max(1, quickRules.length)] || safeDomainRules[0], 82);
        const goodRuleB = shorten(
          quickRules[(i + 1) % Math.max(1, quickRules.length)] || p.fix,
          82
        );
        const mistakeLine = shorten(p.mistake, 96);
        const rawLines = [
          { text: goodRuleA === goodRuleB ? safeDomainRules[1] : goodRuleA, isBug: false },
          { text: mistakeLine, isBug: true },
          { text: goodRuleB, isBug: false },
        ];
        const shuffledLines = seededShuffle(rawLines, `${bundle.lesson.id}-pit-${i}`);
        const bugIndex = shuffledLines.findIndex((l) => l.isBug);
        if (bugIndex >= 0) {
          addBug({
            id: `sm-b-${bundle.lesson.id}-${i}`,
            badge: lessonLabel,
            title: 'იპოვე გავრცელებული შეცდომა ამ ლექციიდან',
            lines: shuffledLines.map((l) => l.text),
            bugIndex,
            explanation: shorten(p.fix, 170),
            isCode: domain === 'programming',
            source: 'lesson',
            sourceLabel: lessonLabel,
            difficulty,
          });
        }
      }

      const comparisons = (bundle.analysis.studyMaterials?.examples || []).filter(
        (ex) => ex.badExample?.trim() && ex.goodExample?.trim()
      );
      for (let i = 0; i < comparisons.length; i += 1) {
        const ex = comparisons[i];
        const bad = shorten(ex.badExample || '', 96);
        const good = shorten(ex.goodExample || '', 96);
        const rawLines = [
          { text: bad, isBug: true },
          { text: good, isBug: false },
        ];
        const shuffledLines = seededShuffle(rawLines, `${bundle.lesson.id}-cmp-${i}`);
        addBug({
          id: `sm-cmp-${bundle.lesson.id}-${i}`,
          badge: shorten(ex.title || lessonLabel, 24),
          title: 'რომელი ვარიანტია არასწორი / სუსტი?',
          lines: shuffledLines.map((l) => l.text),
          bugIndex: shuffledLines.findIndex((l) => l.isBug),
          explanation: shorten(ex.explanation || ex.answerOrResult || `სწორი მიდგომაა: ${good}`, 170),
          isCode: ex.kind === 'code',
          source: 'lesson',
          sourceLabel: lessonLabel,
          difficulty,
        });
      }
    }

    const realBugCount = bugChallenges.length;
    const domainBugFallback = rankByDifficulty(
      [...DOMAIN_BUG_BANK[domain], ...(domain !== 'general' ? DOMAIN_BUG_BANK.general : [])],
      difficulty
    );
    for (const item of domainBugFallback) {
      addBug({
        ...item,
        source: 'domain',
        sourceLabel: domainLabel,
      });
    }

    // 3. LIGHTNING QUIZ (real keyTerms/flashcards + smart distractors + domain bank)
    const quizQuestions: SmartQuizQuestion[] = [];
    const quizSeen = new Set<string>();
    const addQuiz = (q: SmartQuizQuestion) => {
      if (!q.question || q.options.length < 3 || quizSeen.has(q.question)) return;
      quizSeen.add(q.question);
      quizQuestions.push(q);
    };

    const distractorPool = matchPairs.map((m) => m.definition);
    const termPairsFromLessons = matchPairs.filter((m) => m.source === 'lesson');
    for (let i = 0; i < Math.min(termPairsFromLessons.length, 6); i += 1) {
      const target = termPairsFromLessons[i];
      const wrongCandidates = Array.from(
        new Set(distractorPool.filter((d) => d !== target.definition && d.length > 4))
      );
      if (wrongCandidates.length < 3) continue;
      const picks = seededShuffle(wrongCandidates, `quiz-${target.id}`).slice(0, 3);
      const options = seededShuffle(
        [
          { text: target.definition, ok: true },
          ...picks.map((text) => ({ text, ok: false })),
        ],
        `quiz-opt-${target.id}`
      );
      addQuiz({
        id: `dyn-q-${target.id}`,
        badge: target.sourceLabel,
        question: `რას ნიშნავს „${target.term}“?`,
        options: options.map((o) => o.text),
        correctIndex: options.findIndex((o) => o.ok),
        explanation: `${target.term} — ${target.definition}`,
        source: 'lesson',
        sourceLabel: target.sourceLabel,
        difficulty,
      });
    }

    const realQuizCount = quizQuestions.length;
    const domainQuizFallback = rankByDifficulty(
      [...DOMAIN_QUIZ_BANK[domain], ...(domain !== 'general' ? DOMAIN_QUIZ_BANK.general : [])],
      difficulty
    );
    for (const item of domainQuizFallback) {
      addQuiz({
        ...item,
        source: 'domain',
        sourceLabel: domainLabel,
      });
    }

    // 4. ORDER THE STEPS (real studyMaterials.examples[].steps + domain bank)
    const orderChallenges: SmartOrderChallenge[] = [];
    const orderSeen = new Set<string>();
    const addOrder = (item: SmartOrderChallenge) => {
      if (item.steps.length < 3 || orderSeen.has(item.title)) return;
      orderSeen.add(item.title);
      orderChallenges.push(item);
    };

    for (const bundle of bundles) {
      const lessonLabel = shorten(bundle.lesson.title, 28);
      const stepExamples = (bundle.analysis.studyMaterials?.examples || []).filter(
        (ex) => Array.isArray(ex.steps) && ex.steps.length >= 3
      );
      for (let i = 0; i < stepExamples.length; i += 1) {
        const ex = stepExamples[i];
        const cleanSteps = (ex.steps || [])
          .map((s) => shorten(s, 72))
          .filter(Boolean)
          .slice(0, 4);
        if (cleanSteps.length >= 3) {
          addOrder({
            id: `sm-o-${bundle.lesson.id}-${i}`,
            badge: lessonLabel,
            title: `დაალაგე ნაბიჯები: ${shorten(ex.title || lessonLabel, 36)}`,
            steps: cleanSteps,
            explanation: shorten(
              ex.explanation || ex.answerOrResult || 'მიჰყევი ზუსტად ამ თანმიმდევრობას პრაქტიკაში.',
              160
            ),
            source: 'lesson',
            sourceLabel: lessonLabel,
            difficulty,
          });
        }
      }
    }

    const realOrderCount = orderChallenges.length;
    const domainOrderFallback = rankByDifficulty(
      [...DOMAIN_ORDER_BANK[domain], ...(domain !== 'general' ? DOMAIN_ORDER_BANK.general : [])],
      difficulty
    );
    for (const item of domainOrderFallback) {
      addOrder({
        ...item,
        source: 'domain',
        sourceLabel: domainLabel,
      });
    }

    // 5. DAILY CHALLENGE (deterministic 5-stage mix seeded by date + course + level)
    const dailySeed = `${getTodayDateKey()}|${activeCourseId || 'guest'}|${difficulty}`;
    const qPool = seededShuffle(quizQuestions, `${dailySeed}|q`);
    const bPool = seededShuffle(bugChallenges, `${dailySeed}|b`);
    const oPool = seededShuffle(orderChallenges, `${dailySeed}|o`);
    const dailyStages: DailyStage[] = [];
    if (qPool[0]) dailyStages.push({ kind: 'quiz', data: qPool[0] });
    if (bPool[0]) dailyStages.push({ kind: 'bug', data: bPool[0] });
    if (oPool[0]) dailyStages.push({ kind: 'order', data: oPool[0] });
    if (qPool[1]) dailyStages.push({ kind: 'quiz', data: qPool[1] });
    if (bPool[1]) dailyStages.push({ kind: 'bug', data: bPool[1] });
    else if (qPool[2]) dailyStages.push({ kind: 'quiz', data: qPool[2] });

    const realItemsCount = realMatchCount + realBugCount + realQuizCount + realOrderCount;
    const sourceSummary: 'lesson' | 'hybrid' | 'domain' =
      realItemsCount >= 8 ? 'lesson' : realItemsCount > 0 ? 'hybrid' : 'domain';

    return {
      matchPairs,
      bugChallenges,
      quizQuestions,
      orderChallenges,
      dailyStages: dailyStages.slice(0, 5),
      realItemsCount,
      realMatchCount,
      realBugCount,
      realQuizCount,
      realOrderCount,
      sourceSummary,
    };
  }, [
    activeCourseId,
    difficulty,
    domain,
    dueFlashcardsQuery.data?.cards,
    lessonBundlesQuery.data?.bundles,
  ]);

  const isLoading =
    coursesQuery.isLoading ||
    statsQuery.isLoading ||
    (Boolean(activeCourseId) && lessonBundlesQuery.isLoading);

  const refetch = () => {
    coursesQuery.refetch();
    statsQuery.refetch();
    dueFlashcardsQuery.refetch();
    if (activeCourseId) lessonBundlesQuery.refetch();
  };

  return {
    enrolledCourses,
    activeCourse,
    activeCourseId,
    domain,
    domainLabel: DOMAIN_LABELS[domain],
    difficulty,
    difficultyLabel: DIFFICULTY_LABELS[difficulty],
    userLevelNumber,
    userLevelTitle,
    progressPercentage,
    completedLessonsCount,
    totalLessonsCount,
    completedLessonTitles: lessonBundlesQuery.data?.completedTitles || [],
    hasPersonalContent: personalized.realItemsCount > 0,
    ...personalized,
    isLoading,
    refetch,
  };
}
