export function createInitialSections() {
  return [
    {
      id: 'sec-1',
      title: '',
      orderIndex: 1,
      lessons: [
        {
          id: 'les-1',
          title: '',
          videoUrl: '',
          durationMinutes: 0,
          contentText: '',
          isFreePreview: false,
          lessonType: 'Video',
          orderIndex: 1,
          resources: [],
          quiz: null
        }
      ]
    }
  ];
}

export function mapCourseSectionsFromApi(apiSections) {
  return apiSections.map((s) => ({
    id: s.id,
    title: s.title,
    orderIndex: s.orderIndex,
    lessons: (s.lessons || []).map((l) => ({
      id: l.id,
      title: l.title,
      videoUrl: l.videoUrl || '',
      durationMinutes: l.durationMinutes || 15,
      contentText: l.contentText || '',
      isFreePreview: !!l.isFreePreview,
      lessonType: l.lessonType || 'Video',
      orderIndex: l.orderIndex,
      resources: l.resources || [],
      aiTranscript: '',
      aiTranscriptFile: '',
      quiz: l.quiz
        ? {
            id: l.quiz.id,
            title: l.quiz.title || `ცოდნის შემოწმება: ${l.title}`,
            description: l.quiz.description || 'შეამოწმეთ ამ ლექციის მასალის ათვისების დონე.',
            passingScorePercentage: l.quiz.passingScorePercentage || 70,
            questions: (l.quiz.questions || []).map((q) => ({
              id: q.id || `q-${Math.random()}`,
              questionText: q.questionText || '',
              explanation: q.explanation || '',
              options: (q.options || []).map((opt) => ({
                id: opt.id || `opt-${Math.random()}`,
                optionText: opt.optionText || '',
                isCorrect: !!opt.isCorrect
              }))
            }))
          }
        : null
    }))
  }));
}

export function formatFileSize(bytes) {
  return bytes > 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function detectResourceFileType(fileName) {
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return 'PDF დოკუმენტი';
  if (['zip', 'rar', 'tar', 'gz', '7z'].includes(ext)) return 'არქივი (ZIP)';
  if (['js', 'jsx', 'ts', 'tsx', 'py', 'cs', 'java', 'html', 'css', 'json'].includes(ext)) {
    return 'საწყისი კოდი';
  }
  if (['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext)) return 'სურათი';
  return 'დოკუმენტი';
}

export function validateDetailsStep({
  title,
  description,
  categories,
  categoryId,
  level,
  price,
  thumbnailUrl
}) {
  const errors = {};
  let firstMessage = '';

  if (!title.trim()) {
    errors.title = true;
    if (!firstMessage) firstMessage = 'გთხოვთ შეიყვანოთ კურსის სათაური.';
  }
  if (!description.trim()) {
    errors.description = true;
    if (!firstMessage) firstMessage = 'გთხოვთ შეიყვანოთ კურსის მიმოხილვა / აღწერა.';
  }
  if (categories.length > 0 && !categoryId) {
    errors.categoryId = true;
    if (!firstMessage) firstMessage = 'გთხოვთ აირჩიოთ კურსის კატეგორია.';
  }
  if (!level) {
    errors.level = true;
    if (!firstMessage) firstMessage = 'გთხოვთ აირჩიოთ სირთულის დონე.';
  }
  const trimmedPrice = String(price ?? '').trim();
  if (trimmedPrice === '' || Number.isNaN(Number(trimmedPrice)) || Number(trimmedPrice) < 0) {
    errors.price = true;
    if (!firstMessage) firstMessage = 'გთხოვთ შეიყვანოთ კურსის სწორი ფასი (0 ან მეტი).';
  }
  if (!thumbnailUrl.trim()) {
    errors.thumbnailUrl = true;
    if (!firstMessage) firstMessage = 'გთხოვთ აირჩიოთ ან ატვირთოთ კურსის გარეკანი.';
  }

  return { errors, firstMessage };
}

export function validateCurriculumStep(sections, requireVideos) {
  const errors = {};
  let firstMessage = '';
  let focusTarget = null;

  if (!sections || sections.length === 0) {
    return {
      errors,
      firstMessage: 'კურსი უნდა შეიცავდეს მინიმუმ ერთ მოდულს.',
      focusTarget: null
    };
  }

  sections.forEach((sec, sIdx) => {
    if (!sec.title?.trim()) {
      errors[`section-${sIdx}-title`] = true;
      if (!firstMessage) {
        firstMessage = `გთხოვთ შეიყვანოთ მოდული ${sIdx + 1}-ის სათაური.`;
        focusTarget = { sIdx, lIdx: 0, ts: Date.now() };
      }
    }

    if (!sec.lessons || sec.lessons.length === 0) {
      if (!firstMessage) {
        firstMessage = `მოდული ${sIdx + 1} უნდა შეიცავდეს მინიმუმ ერთ ლექციას.`;
        focusTarget = { sIdx, lIdx: 0, ts: Date.now() };
      }
      return;
    }

    sec.lessons.forEach((les, lIdx) => {
      const label = `${sIdx + 1}.${lIdx + 1}`;
      const isQuizOnly = les.lessonType === 'Quiz';

      if (!les.title?.trim()) {
        errors[`lesson-${sIdx}-${lIdx}-title`] = true;
        if (!firstMessage) {
          firstMessage = `გთხოვთ შეიყვანოთ ${isQuizOnly ? 'გამოცდის' : 'ლექციის'} (${label}) სათაური.`;
          focusTarget = { sIdx, lIdx, ts: Date.now() };
        }
      }
      if (!les.contentText?.trim()) {
        errors[`lesson-${sIdx}-${lIdx}-content`] = true;
        if (!firstMessage) {
          firstMessage = `გთხოვთ შეიყვანოთ ${isQuizOnly ? 'გამოცდის' : 'ლექციის'} (${label}) აღწერა.`;
          focusTarget = { sIdx, lIdx, ts: Date.now() };
        }
      }
      if (requireVideos && !isQuizOnly && !les.videoUrl?.trim()) {
        errors[`lesson-${sIdx}-${lIdx}-video`] = true;
        if (!firstMessage) {
          firstMessage = `გამოსაქვეყნებლად ატვირთეთ ვიდეო ლექციაში ${label}.`;
          focusTarget = { sIdx, lIdx, ts: Date.now() };
        }
      }
    });
  });

  return { errors, firstMessage, focusTarget };
}

export function buildCoursePayload({
  title,
  description,
  price,
  level,
  categoryId,
  categories,
  thumbnailUrl,
  publishImmediately,
  isOpenAccess,
  sections
}) {
  return {
    title: title.trim(),
    description: description.trim(),
    price: parseFloat(price) || 0,
    level: level,
    categoryId: categoryId || categories[0]?.id || '10000000-0000-0000-0000-000000000001',
    thumbnailUrl: thumbnailUrl.trim(),
    isPublished: publishImmediately,
    isOpenAccess: Boolean(isOpenAccess),
    resubmitForReview: true,
    sections: sections.map((s, sIdx) => ({
      id: s.id && !String(s.id).startsWith('sec-') ? s.id : null,
      title: s.title.trim(),
      orderIndex: sIdx + 1,
      lessons: s.lessons.map((l, lIdx) => ({
        id: l.id && !String(l.id).startsWith('les-') ? l.id : null,
        title: l.title.trim(),
        videoUrl: l.videoUrl ? l.videoUrl.trim() : '',
        durationMinutes: parseInt(l.durationMinutes, 10) || 15,
        contentText: l.contentText?.trim() || '',
        isFreePreview: !!l.isFreePreview,
        lessonType: l.lessonType || 'Video',
        orderIndex: lIdx + 1,
        resources: (l.resources || []).map((r) => ({
          name: r.name?.trim() || 'Lecture Resource',
          fileUrl: r.fileUrl,
          size: r.size || r.fileSize || '1 MB',
          type: r.type || r.fileType || 'File',
          desc: r.desc || r.description || ''
        })),
        quiz:
          l.quiz && l.quiz.questions?.length > 0
            ? {
                id: l.quiz.id && !String(l.quiz.id).startsWith('quiz-') ? l.quiz.id : null,
                title: l.quiz.title?.trim() || `Knowledge Check: ${l.title}`,
                description: l.quiz.description?.trim() || 'Test your knowledge of this lecture.',
                passingScorePercentage: parseInt(l.quiz.passingScorePercentage, 10) || 70,
                questions: l.quiz.questions.map((q, qIdx) => ({
                  id: q.id && !String(q.id).startsWith('q-') ? q.id : null,
                  questionText: q.questionText?.trim() || `Question ${qIdx + 1}`,
                  explanation: q.explanation?.trim() || '',
                  orderIndex: qIdx + 1,
                  options: (q.options || []).map((o, oIdx) => ({
                    id: o.id && !String(o.id).startsWith('opt-') ? o.id : null,
                    optionText: o.optionText?.trim() || `Option ${oIdx + 1}`,
                    isCorrect: Boolean(o.isCorrect),
                    orderIndex: oIdx + 1
                  }))
                }))
              }
            : null
      }))
    }))
  };
}

export function calculateCourseStats(sections) {
  const totalLecturesCount = sections.reduce((acc, s) => acc + s.lessons.length, 0);
  const totalDurationMinutes = sections.reduce(
    (acc, s) =>
      acc + s.lessons.reduce((lAcc, l) => lAcc + (parseInt(l.durationMinutes, 10) || 0), 0),
    0
  );
  return { totalLecturesCount, totalDurationMinutes };
}
