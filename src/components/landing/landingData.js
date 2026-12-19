import { Rocket, Shuffle, TrendingUp, Compass } from 'lucide-react';
import { resolveBackendUrl } from '../../services/api';

export const HERO_FOX_SLIDES = [
  {
    variant: 'welcome',
    badge: 'AI მენტორი 24/7',
    title: 'პერსონალური AI მენტორი',
    speech: 'გამარჯობა! დააპაუზე ლექცია ნებისმიერ წამზე და მკითხე — ეკრანის კადრით აგიხსნი ყველაფერს ქართულად.',
    tags: ['კადრის ანალიზი', 'ქართული განმარტება'],
    targetSection: 'ai-studio',
  },
  {
    variant: 'thinking',
    badge: 'AI ძებნა & თავები',
    title: 'ჭკვიანი კონსპექტი და ძიება',
    speech: 'ყველა ვიდეო იშლება თავებად — ჩაწერე საჭირო სიტყვა და პირდაპირ იმ წამზე გადაგახვევ.',
    tags: ['სრული ტრანსკრიპტი', 'წამებში ძიება'],
    targetSection: 'ai-studio',
  },
  {
    variant: 'mentor',
    badge: 'პრაქტიკული სწავლა',
    title: 'პროექტები და AI ფლეშბარათები',
    speech: 'შექმენი შენი პროექტი ეტაპობრივად და გაიმყარე ცოდნა შენს შეცდომებზე აწყობილი ფლეშბარათებით.',
    tags: ['რეალური პროექტი', 'სმარტ ფლეშბარათები'],
    targetSection: 'ai-studio',
  },
  {
    variant: 'celebrate',
    badge: 'ოფიციალური სერტიფიკატი',
    title: 'QR-ვერიფიცირებული სერტიფიკატი',
    speech: 'ჩააბარე სასერტიფიკაციო ტესტი და მიიღე უნიკალური ID-ით დაცული სერტიფიკატი LinkedIn-ისთვის!',
    tags: ['QR ვერიფიკაცია', 'LinkedIn ბმული'],
    targetSection: 'courses',
  },
];

export const MODERN_THUMBNAILS = [
  'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
];

export const COURSE_CATEGORIES = ['ყველა', 'ტექნოლოგიები', 'დიზაინი', 'ბიზნესი', 'მარკეტინგი'];

export const PARTNER_BRANDS = ['საქართველოს ბანკი', 'TBC BANK', 'SILKNET', 'EPAM Systems', 'TEGETA MOTORS'];

export const FALLBACK_COURSES = [
  {
    id: null,
    title: 'პროდუქტის UI/UX დიზაინი და დიზაინ სისტემები',
    description: 'შეისწავლეთ მომხმარებლის კვლევა, Wireframing, Figma-ს კომპონენტები, Auto-layout და შექმენით 3 რეალური პროექტი.',
    categoryName: 'დიზაინი',
    badge: 'ბესტსელერი',
    tag: 'Figma & Design Systems',
    level: 'დამწყები → PRO',
    duration: '42 საათი (24 ლექცია)',
    rating: '4.9 (1.4k)',
    instructorName: 'გიორგი ივანიძე',
    instructorRole: 'Lead Product Designer @ Silknet',
    price: 189,
    thumbnailUrl: 'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: null,
    title: 'Full-Stack დეველოპმენტი: React, Next.js & Node.js',
    description: 'სრულყოფილი ვებ აპლიკაციების აწყობა, API არქიტექტურა, PostgreSQL მონაცემთა ბაზები და AWS Cloud Deployment.',
    categoryName: 'ტექნოლოგიები',
    badge: 'ახალი კურსი',
    tag: 'Full-Stack',
    level: 'საშუალო დონე',
    duration: '56 საათი (32 ლექცია)',
    rating: '4.95 (890)',
    instructorName: 'დავით მაისურაძე',
    instructorRole: 'Senior Tech Lead @ EPAM',
    price: 249,
    thumbnailUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: null,
    title: 'Python მონაცემთა ანალიზისთვის და AI ინტეგრაცია',
    description: 'Pandas, NumPy, მონაცემთა ვიზუალიზაცია Tableau-ში და LLM API-ების გამოყენება ბიზნეს ამოცანებში.',
    categoryName: 'ტექნოლოგიები',
    badge: 'B2B რეკომენდებული',
    tag: 'AI & Analytics',
    level: 'ყველა დონე',
    duration: '38 საათი (20 ლექცია)',
    rating: '4.88 (620)',
    instructorName: 'თამარ გაჩეჩილაძე',
    instructorRole: 'Data Scientist @ TBC Bank',
    price: 210,
    thumbnailUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: null,
    title: 'IT პროექტების მართვა & Agile / Scrum პრაქტიკა',
    description: 'Jira, Confluence, სპრინტების დაგეგმვა, რისკების მართვა და გუნდური კომუნიკაციის საერთაშორისო სტანდარტები.',
    categoryName: 'ბიზნესი',
    badge: 'Agile / Scrum',
    tag: 'Management',
    level: 'დამწყები → PRO',
    duration: '30 საათი (16 ლექცია)',
    rating: '4.92 (510)',
    instructorName: 'ალექსანდრე ლორთქიფანიძე',
    instructorRole: 'Agile Coach & PMP Certified',
    price: 199,
    thumbnailUrl: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: null,
    title: 'ციფრული მარკეტინგის სრული კურსი: Meta, Google Ads & SEO',
    description: 'რეკლამების მართვა, გაყიდვების ძაბრები (Funnels), GA4 ანალიტიკა და კონვერტაციის ოპტიმიზაცია.',
    categoryName: 'მარკეტინგი',
    badge: 'Growth',
    tag: 'Marketing',
    level: 'პრაქტიკული',
    duration: '28 საათი (18 ლექცია)',
    rating: '4.85 (940)',
    instructorName: 'ნათია წიკლაური',
    instructorRole: 'Head of Growth @ Leavingstone',
    price: 179,
    thumbnailUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
  },
];

export function getCleanThumb(url, idx) {
  if (!url || url.includes('explore_row_')) return MODERN_THUMBNAILS[idx % MODERN_THUMBNAILS.length];
  return resolveBackendUrl(url);
}

export function buildIntentGoals(showPricingSection) {
  return [
    {
      key: 'career-start',
      label: 'კარიერის დაწყება',
      icon: Rocket,
      foxVariant: 'celebrate',
      foxSpeech: 'შესანიშნავი დასაწყისია! ნაბიჯ-ნაბიჯ გაგატარებ ნულიდან პირველ პროექტამდე.',
      filterCategory: 'ტექნოლოგიები',
      badge: 'დამწყებთათვის • ნულიდან',
      title: 'პირველი ნაბიჯები ახალ პროფესიაში',
      description: 'ნულიდან აგებული პრაქტიკული კურსები, მენტორის უკუკავშირი და სერტიფიკატი პირველი სამსახურისთვის.',
      ctaLabel: 'ყველა დამწყები კურსი',
      secondaryLabel: 'კურსების სექცია',
      secondaryScrollTo: 'courses',
      preset: { level: 'Beginner' },
    },
    {
      key: 'career-switch',
      label: 'პროფესიის შეცვლა',
      icon: Shuffle,
      foxVariant: 'celebrate',
      foxSpeech: 'ახალი პროფესია რეალური პორტფოლიოთი — ერთად გავივლით ყველა პრაქტიკულ ეტაპს!',
      filterCategory: 'დიზაინი',
      badge: 'ბესტსელერები • პორტფოლიო',
      title: 'სრული გარდაქმნა და დასაქმებისთვის მომზადება',
      description: 'ყველაზე მოთხოვნადი პროგრამები რეალური პროექტებით, რათა სწრაფად გადახვიდე ახალ სფეროში.',
      ctaLabel: 'ყველა ბესტსელერის ნახვა',
      secondaryLabel: 'კურსების სექცია',
      secondaryScrollTo: 'courses',
      preset: { popularOnly: true },
    },
    {
      key: 'upskill',
      label: 'კვალიფიკაციის ამაღლება',
      icon: TrendingUp,
      foxVariant: 'mentor',
      foxSpeech: 'კვალიფიკაციის ასამაღლებლად პრაქტიკული ქეისები, AI ტესტები და სმარტ ფლეშბარათები გელოდება.',
      filterCategory: 'ტექნოლოგიები',
      badge: 'Intermediate & Pro',
      title: 'გააღრმავე პრაქტიკული ცოდნა და უნარები',
      description: 'საშუალო და მაღალი დონის კურსები თანამედროვე არქიტექტურაში, ანალიტიკასა და მენეჯმენტში.',
      ctaLabel: 'კვალიფიკაციის კურსები',
      secondaryLabel: showPricingSection ? 'UnarAi Pro გამოწერა' : 'კურსების კატალოგი',
      secondaryPage: showPricingSection ? 'membership' : 'courses',
      preset: { level: 'Intermediate' },
    },
    {
      key: 'discover',
      label: 'ახალი თემების აღმოჩენა',
      icon: Compass,
      foxVariant: 'mentor',
      foxSpeech: 'დაათვალიერე ყველა მიმართულება — AI-დან დაწყებული, დიზაინითა და ბიზნესით დამთავრებული!',
      filterCategory: 'ყველა',
      badge: 'ტრენდული • ყველა სფერო',
      title: 'აღმოაჩინე ახალი მიმართულებები და ტექნოლოგიები',
      description: 'შეარჩიე საინტერესო კურსი AI-ის, დიზაინის, მარკეტინგისა და ბიზნესის მიმართულებით.',
      ctaLabel: 'სრული კატალოგის გახსნა',
      secondaryLabel: 'პოპულარული კურსები',
      secondaryScrollTo: 'courses',
      preset: {},
    },
  ];
}

export function getRecommendedCoursesForIntent(goalKey, liveCourses) {
  const pool = liveCourses.length > 0 ? liveCourses : FALLBACK_COURSES;
  const scoreOf = (c) => (Number(c.studentsCount || 0) * 2) + (Number(c.averageRating || 4.8) * 10);

  if (goalKey === 'career-start') {
    const matched = pool.filter((c) => {
      const lvl = String(c.level || '').toLowerCase();
      return lvl.includes('beginner') || lvl.includes('დამწყები') || lvl.includes('ყველა') || Number(c.price || 0) === 0;
    });
    const rest = pool.filter((c) => !matched.includes(c));
    return [...matched, ...rest].slice(0, 3);
  }

  if (goalKey === 'career-switch') {
    return [...pool]
      .sort((a, b) => scoreOf(b) - scoreOf(a))
      .slice(0, 3);
  }

  if (goalKey === 'upskill') {
    const matched = pool.filter((c) => {
      const lvl = String(c.level || '').toLowerCase();
      return lvl.includes('intermediate') || lvl.includes('advanced') || lvl.includes('საშუალო') || lvl.includes('პრაქტიკული');
    });
    const rest = pool.filter((c) => !matched.includes(c));
    return [...matched, ...rest].slice(0, 3);
  }

  // 'discover' — prefer distinct categories so the user sees breadth
  const picked = [];
  const seenCategories = new Set();
  for (const c of pool) {
    const cat = String(c.categoryName || c.category || '').toLowerCase();
    if (!seenCategories.has(cat)) {
      seenCategories.add(cat);
      picked.push(c);
    }
    if (picked.length === 3) break;
  }
  if (picked.length < 3) {
    for (const c of pool) {
      if (!picked.includes(c)) picked.push(c);
      if (picked.length === 3) break;
    }
  }
  return picked;
}

export function aggregateFeaturedMentors(published) {
  const map = new Map();
  for (const c of published) {
    const key = c.instructorId || c.instructorName;
    if (!key) continue;
    const prev = map.get(key) || {
      id: c.instructorId || c.instructorName,
      fullName: c.instructorName || 'ინსტრუქტორი',
      avatarUrl: c.instructorAvatar || null,
      specialty: c.categoryName || 'პრაქტიკული განათლება',
      coursesCount: 0,
      studentsCount: 0,
      ratingSum: 0,
      ratingItems: 0,
    };
    prev.coursesCount += 1;
    prev.studentsCount += Number(c.studentsCount || 0);
    prev.ratingSum += Number(c.averageRating || 5);
    prev.ratingItems += 1;
    if (!prev.avatarUrl && c.instructorAvatar) prev.avatarUrl = c.instructorAvatar;
    map.set(key, prev);
  }

  return Array.from(map.values())
    .sort((a, b) => b.studentsCount - a.studentsCount || b.coursesCount - a.coursesCount)
    .slice(0, 4)
    .map((m) => ({
      ...m,
      averageRating: m.ratingItems > 0 ? m.ratingSum / m.ratingItems : 5,
    }));
}
