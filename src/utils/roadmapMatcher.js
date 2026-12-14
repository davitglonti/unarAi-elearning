const INTEREST_KEYWORDS = {
  programming: ['ტექნოლოგი', 'პროგრამ', 'დეველოპ', 'კოდ', 'ai', 'backend', 'frontend', 'full-stack', 'python', 'react', 'web', 'tech', 'it', 'cloud'],
  design: ['დიზაინ', 'ui', 'ux', 'figma', 'გრაფიკ', 'პროდუქტ', 'design'],
  business: ['ბიზნეს', 'მენეჯმენტ', 'agile', 'scrum', 'პროექტ', 'მართვ', 'ლიდერ', 'business', 'management'],
  marketing: ['მარკეტინგ', 'seo', 'რეკლამ', 'ads', 'smm', 'growth', 'კონტენტ', 'marketing'],
};

function getLevelRank(levelStr) {
  const raw = String(levelStr || '').toLowerCase();
  if (raw.includes('beginner') || raw.includes('დამწყები') || raw.includes('ნულიდან')) return 1;
  if (raw.includes('intermediate') || raw.includes('საშუალო')) return 2;
  if (raw.includes('advanced') || raw.includes('pro') || raw.includes('პრაქტიკული') || raw.includes('მაღალი')) return 3;
  return 1;
}

function matchesInterests(course, interests = []) {
  if (!Array.isArray(interests) || interests.length === 0) return false;
  const specificInterests = interests.filter((k) => String(k || '').toLowerCase() !== 'other');
  if (specificInterests.length === 0) return false;

  const courseCategory = String(course.categoryName || course.category || '').trim().toLowerCase();
  const haystack = `${courseCategory} ${course.title || ''} ${course.description || ''}`.toLowerCase();

  return specificInterests.some((interestKey) => {
    const key = String(interestKey || '').trim().toLowerCase();
    if (!key) return false;
    if (courseCategory && (courseCategory === key || courseCategory.includes(key) || key.includes(courseCategory))) {
      return true;
    }
    const keywords = INTEREST_KEYWORDS[key] || [key];
    return keywords.some((kw) => haystack.includes(kw));
  });
}

export function scoreCourseByProfile(course, profile = {}) {
  if (!course) return { score: 0, categoryMatched: false, levelRank: 1 };
  const targetLevelRank = getLevelRank(profile?.level);
  const interests = Array.isArray(profile?.interests) ? profile.interests : [];

  let score = 0;
  const categoryMatched = matchesInterests(course, interests);
  if (categoryMatched) score += 50;

  const courseLevelRank = getLevelRank(course.level);
  const levelDiff = Math.abs(courseLevelRank - targetLevelRank);
  if (levelDiff === 0) score += 30;
  else if (levelDiff === 1) score += 15;

  const rating = Number(course.averageRating || course.rating || 4.8);
  const clampedRating = Number.isFinite(rating) ? Math.min(5, Math.max(0, rating)) : 4.8;
  score += (clampedRating / 5) * 20;

  return {
    score,
    categoryMatched,
    levelRank: courseLevelRank,
  };
}

/**
 * 0ms Instant Matching Logic:
 * +50 category/interest match, +30 level match, +20 rating score.
 * Returns top 3 courses ordered sequentially (Step 1 -> Step 2 -> Step 3).
 */
export function matchRoadmapCourses(courses = [], profile = {}) {
  const published = (Array.isArray(courses) ? courses : []).filter((c) => c && c.isPublished !== false);
  if (published.length === 0) return [];

  const scored = published.map((course) => ({
    course,
    ...scoreCourseByProfile(course, profile),
  }));

  scored.sort((a, b) => b.score - a.score);
  const top3 = scored.slice(0, 3);

  // Order sequentially: foundational (lower levelRank) -> advanced
  top3.sort((a, b) => a.levelRank - b.levelRank || b.score - a.score);

  return top3.map((entry, idx) => ({
    ...entry.course,
    stepNumber: idx + 1,
    matchScore: Math.round(entry.score),
  }));
}

export function estimateWeeksForCourse(course, weeklyHours = 5) {
  const hours = Math.max(1, Number(weeklyHours) || 5);
  // Estimate total course hours from durationMinutes, durationHours, or default 15h
  let totalHours = 15;
  if (Number(course?.totalDurationMinutes) > 0) {
    totalHours = Math.max(3, Number(course.totalDurationMinutes) / 60);
  } else if (Number(course?.durationHours) > 0) {
    totalHours = Number(course.durationHours);
  } else if (typeof course?.duration === 'string') {
    const m = course.duration.match(/(\d+)/);
    if (m) totalHours = Math.max(3, Number(m[1]));
  }

  return Math.max(1, Math.min(12, Math.ceil(totalHours / hours)));
}

export function parseLearningProfile(learningProfileJson) {
  if (!learningProfileJson) return null;
  if (typeof learningProfileJson === 'object') return learningProfileJson;
  try {
    const parsed = JSON.parse(learningProfileJson);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}
