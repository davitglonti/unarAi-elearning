export const LEVEL_LABELS_KA = {
  Beginner: 'დამწყები',
  Intermediate: 'საშუალო',
  Advanced: 'გაღრმავებული',
  All: 'ყველა დონე',
};

export const DEFAULT_COURSE_FALLBACK = {
  id: 'a027e9f8-f06e-48c6-8fab-58222f839625',
  courseId: 'a027e9f8-f06e-48c6-8fab-58222f839625',
  title: 'კურსის მიმოხილვა',
  category: 'განათლება',
  instructor: 'UnarAi ინსტრუქტორი',
  instructorEmail: '',
  instructorAvatar: '',
  rating: 0,
  reviews: 0,
  students: 0,
  price: 0,
  level: 'Beginner',
  thumbnailUrl: '/assets/explore_row_1.webp',
  sections: [],
};

export function parseNumericPrice(rawPrice) {
  if (typeof rawPrice === 'number' && Number.isFinite(rawPrice)) return rawPrice;
  const cleaned = String(rawPrice ?? '').replace(/[^0-9.]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatGelPrice(rawPrice) {
  const num = parseNumericPrice(rawPrice);
  if (num <= 0) return 'უფასო';
  return Number.isInteger(num) ? `₾${num}` : `₾${num.toFixed(2)}`;
}

export function formatDurationKa(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes || 0)));
  if (mins === 0) return '15 წთ';
  if (mins < 60) return `${mins} წთ`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} სთ ${rem} წთ` : `${hrs} სთ`;
}

export function buildLearningOutcomes(courseData, sections, allCourseLessons) {
  if (Array.isArray(courseData.learningOutcomes) && courseData.learningOutcomes.length > 0) {
    return courseData.learningOutcomes;
  }
  const items = [];
  sections.forEach((sec) => {
    if (sec?.title && items.length < 2) {
      items.push(`„${sec.title}“ — ძირითადი კონცეფციების პრაქტიკული ათვისება`);
    }
  });
  allCourseLessons.forEach((lesson) => {
    if (lesson?.title && items.length < 4) {
      items.push(`პრაქტიკული მუშაობა თემაზე: ${lesson.title}`);
    }
  });
  if (items.length < 5) {
    items.push('ცოდნის შემოწმება ინტერაქტიული ქვიზებითა და AI სასწავლო სტუდიით');
  }
  if (items.length < 6) {
    items.push('დასრულების ოფიციალური ვერიფიცირებული სერტიფიკატის მიღება');
  }
  return items;
}
