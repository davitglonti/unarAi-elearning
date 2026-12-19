export const MOCK_COURSES = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    title: 'React და თანამედროვე Frontend',
    slug: 'react-modern-frontend',
    description: 'პრაქტიკული კურსი React-ის, Hooks-ისა და TypeScript-ის შესახებ.',
    category: 'Development',
    categoryName: 'Development',
    level: 'Beginner',
    price: 149,
    rating: 4.9,
    averageRating: 4.9,
    ratingsCount: 42,
    instructorName: 'Davit Glonti',
    thumbnailUrl: '',
    isPublished: true,
    totalDurationMinutes: 320,
    lessonsCount: 24,
    modules: [
      {
        id: 'm1',
        title: 'შესავალი React-ში',
        orderIndex: 1,
        lessons: [
          { id: 'l1', title: 'JSX და კომპონენტები', durationMinutes: 14, orderIndex: 1, isFreePreview: true },
        ],
      },
    ],
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    title: 'UI/UX დიზაინის საფუძვლები',
    slug: 'ui-ux-basics',
    description: 'Figma, დიზაინ-სისტემები და მომხმარებლის გამოცდილება.',
    category: 'Design',
    categoryName: 'Design',
    level: 'Beginner',
    price: 99,
    rating: 4.8,
    averageRating: 4.8,
    ratingsCount: 31,
    instructorName: 'Nino K.',
    thumbnailUrl: '',
    isPublished: true,
    totalDurationMinutes: 240,
    lessonsCount: 18,
    modules: [],
  },
];

export const MOCK_TRACKS = [
  {
    id: '33333333-3333-3333-3333-333333333333',
    slug: 'junior-frontend',
    title: 'Junior Frontend Developer',
    subtitle: '0-დან დასაქმებამდე — HTML, CSS, JavaScript და React',
    description: 'სრული სასწავლო ბილიკი დამწყები ფრონტენდ დეველოპერებისთვის.',
    category: 'Development',
    level: 'Beginner',
    estimatedHours: 48,
    coursesCount: 2,
    completedCoursesCount: 0,
    progressPercentage: 0,
    isEnrolled: false,
    hasCapstone: true,
    capstonePrompt: 'ააწყვე სრული React პორტფოლიო აპლიკაცია.',
    steps: [
      {
        courseId: MOCK_COURSES[0].id,
        slug: MOCK_COURSES[0].slug,
        title: MOCK_COURSES[0].title,
        stepOrder: 1,
        isRequired: true,
        isCompleted: false,
        progressPercentage: 0,
        lessonsCount: 24,
        estimatedHours: 16,
      },
    ],
  },
];

export const MOCK_USER = {
  id: '99999999-9999-9999-9999-999999999999',
  fullName: 'გიორგი ბერიძე',
  email: 'giorgi@unarai.com',
  role: 'Student',
  isEmailVerified: true,
  hasActiveSubscription: true,
  hasActiveAiSubscription: true,
};

export async function installMockApi(page) {
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/api/, '');
    const method = route.request().method().toUpperCase();

    const json = (body, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json; charset=utf-8',
        body: JSON.stringify(body),
      });

    if (path === '/settings' || path.startsWith('/settings/')) {
      return json({
        platformName: 'UnarAi',
        proMonthlyPrice: 28,
        proAiMonthlyPrice: 49,
        homeCms: null,
      });
    }

    if (path === '/categories') {
      return json([
        { id: 'cat-1', name: 'Development', slug: 'development', coursesCount: 1 },
        { id: 'cat-2', name: 'Design', slug: 'design', coursesCount: 1 },
      ]);
    }

    if (path === '/courses' && method === 'GET') {
      const search = (url.searchParams.get('search') || '').trim().toLowerCase();
      const filtered = search
        ? MOCK_COURSES.filter(
            (c) =>
              c.title.toLowerCase().includes(search) ||
              c.description.toLowerCase().includes(search)
          )
        : MOCK_COURSES;
      return json({
        items: filtered,
        totalCount: filtered.length,
        page: 1,
        pageSize: 12,
      });
    }

    if (path.startsWith('/courses/') && method === 'GET') {
      const idOrSlug = decodeURIComponent(path.replace('/courses/', '').split('/')[0]);
      const found = MOCK_COURSES.find((c) => c.id === idOrSlug || c.slug === idOrSlug) || MOCK_COURSES[0];
      return json(found);
    }

    if (path === '/tracks' && method === 'GET') {
      return json(MOCK_TRACKS);
    }

    if (path === '/tracks/my' && method === 'GET') {
      return json([]);
    }

    if (path.startsWith('/tracks/') && method === 'GET') {
      return json(MOCK_TRACKS[0]);
    }

    if (path.startsWith('/certificates/public/') || path.startsWith('/certificates/verify/')) {
      return json({
        id: 'cert-1',
        certificateNumber: 'UNARAI-2026-SMOKE',
        verificationHash: 'UNARAI-2026-SMOKE',
        studentName: 'გიორგი ბერიძე',
        courseTitle: 'React და თანამედროვე Frontend',
        instructorName: 'Davit Glonti',
        issuedAt: '2026-12-10T10:00:00Z',
        isValid: true,
        isPublic: true,
      });
    }

    if (path === '/auth/login' && method === 'POST') {
      return json({
        token: 'mock-jwt-token-e2e',
        user: MOCK_USER,
      });
    }

    if (path === '/auth/me' || path === '/users/me') {
      return json(MOCK_USER);
    }

    if (path === '/enrollments/my' || path === '/enrollments') {
      return json([
        {
          id: 'enr-1',
          courseId: MOCK_COURSES[0].id,
          course: MOCK_COURSES[0],
          courseTitle: MOCK_COURSES[0].title,
          progressPercentage: 45,
          isCompleted: false,
        },
      ]);
    }

    if (path.startsWith('/notifications')) {
      return json({ items: [], unreadCount: 0 });
    }

    if (path.startsWith('/subscriptions') || path.startsWith('/gamification') || path.startsWith('/learning/')) {
      return json({ items: [], streakDays: 3, totalWatchSeconds: 1800, xp: 120, level: 2 });
    }

    // Default safe empty JSON for any auxiliary background call
    return json({});
  });
}
