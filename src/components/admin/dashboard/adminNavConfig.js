import {
  Shield,
  Users,
  Server,
  Activity,
  BookOpen,
  CreditCard,
  CheckSquare,
  Video,
  Layers,
  Settings as SettingsIcon,
  Layout,
  Bell,
  Sparkles,
  Building2,
  Bot,
  ShieldAlert,
  Percent,
  Gift,
  Handshake,
  Tag,
  Newspaper,
  Award,
  Send,
  Mic,
  Compass,
} from 'lucide-react';

export const ADMIN_TAB_PATHS = {
  overview: '/admin',
  courses: '/admin/courses',
  tracks: '/admin/tracks',
  approvals: '/admin/approvals',
  categories: '/admin/categories',
  trust_moderation: '/admin/moderation',
  users: '/admin/users',
  security: '/admin/security',
  broadcast: '/admin/broadcast',
  organizations: '/admin/organizations',
  corporate_inquiries: '/admin/inquiries',
  orders: '/admin/orders',
  membership_cms: '/admin/membership',
  promo_codes: '/admin/promo-codes',
  revenue_rules: '/admin/revenue-rules',
  home_cms: '/admin/cms',
  blog_cms: '/admin/blog',
  partners_cms: '/admin/partners',
  achievement_rewards: '/admin/rewards',
  branding_settings: '/admin/branding',
  ai_settings: '/admin/ai-settings',
  unarhire: '/admin/unarhire',
  bunny: '/admin/bunny',
  system: '/admin/system',
};

export function getAdminTabFromPath(pathname) {
  const normalized = (pathname || '/admin').toLowerCase().replace(/\/+$/, '') || '/admin';
  if (normalized === '/admin' || normalized === '/admin/overview') return 'overview';
  const match = Object.entries(ADMIN_TAB_PATHS).find(([, path]) => path === normalized);
  return match ? match[0] : 'overview';
}

export function buildAdminSections({
  coursesCount,
  pendingReviewTotal,
  categoriesCount,
  usersCount,
  highRiskCount,
  organizationsCount,
  newInquiriesCount,
  corporateInquiriesCount,
  pendingRefundsCount,
  ordersCount,
  partnersCount,
}) {
  return [
    {
      id: 'overview_section',
      label: 'მიმოხილვა',
      icon: Activity,
      defaultTab: 'overview',
      alertCount: 0,
      subTabs: [],
    },
    {
      id: 'courses_section',
      label: 'კურსები',
      icon: BookOpen,
      defaultTab: 'courses',
      alertCount: pendingReviewTotal,
      subTabs: [
        { id: 'courses', label: 'კურსების კატალოგი', icon: BookOpen, count: coursesCount || null, alert: false },
        { id: 'tracks', label: 'სასწავლო ბილიკები', icon: Compass, count: null, alert: false },
        { id: 'approvals', label: 'მოდერაცია & წაშლა', icon: CheckSquare, count: pendingReviewTotal > 0 ? pendingReviewTotal : null, alert: pendingReviewTotal > 0 },
        { id: 'categories', label: 'კატეგორიები', icon: Layers, count: categoriesCount || null, alert: false },
        { id: 'trust_moderation', label: 'სერტიფიკატები & შეფასებები', icon: Award, count: null, alert: false },
      ],
    },
    {
      id: 'users_section',
      label: 'მომხმარებლები',
      icon: Users,
      defaultTab: 'users',
      alertCount: highRiskCount,
      subTabs: [
        { id: 'users', label: 'ყველა მომხმარებელი', icon: Users, count: usersCount || null, alert: false },
        { id: 'security', label: 'საეჭვო აქტივობა', icon: ShieldAlert, count: highRiskCount > 0 ? highRiskCount : null, alert: highRiskCount > 0 },
        { id: 'broadcast', label: 'მასობრივი შეტყობინება', icon: Send, count: null, alert: false },
      ],
    },
    {
      id: 'b2b_section',
      label: 'B2B კომპანიები',
      icon: Building2,
      defaultTab: 'organizations',
      alertCount: newInquiriesCount,
      subTabs: [
        { id: 'organizations', label: 'ორგანიზაციები', icon: Building2, count: organizationsCount || null, alert: false },
        { id: 'corporate_inquiries', label: 'შემოსული განაცხადები', icon: Bell, count: newInquiriesCount > 0 ? newInquiriesCount : (corporateInquiriesCount || null), alert: newInquiriesCount > 0 },
      ],
    },
    {
      id: 'finance_section',
      label: 'ფინანსები & ტარიფები',
      icon: CreditCard,
      defaultTab: 'orders',
      alertCount: pendingRefundsCount,
      subTabs: [
        { id: 'orders', label: 'შეკვეთები & დაბრუნება', icon: CreditCard, count: pendingRefundsCount > 0 ? pendingRefundsCount : (ordersCount || null), alert: pendingRefundsCount > 0 },
        { id: 'membership_cms', label: 'გამოწერის პაკეტები', icon: Sparkles, count: null, alert: false },
        { id: 'promo_codes', label: 'პრომო კოდები', icon: Tag, count: null, alert: false },
        { id: 'revenue_rules', label: '80/20 განაწილების წესები', icon: Percent, count: null, alert: false },
      ],
    },
    {
      id: 'content_section',
      label: 'კონტენტი & ჯილდოები',
      icon: Layout,
      defaultTab: 'home_cms',
      alertCount: 0,
      subTabs: [
        { id: 'home_cms', label: 'მთავარი გვერდის CMS', icon: Layout, count: null, alert: false },
        { id: 'blog_cms', label: 'ბლოგის სტატიები', icon: Newspaper, count: null, alert: false },
        { id: 'partners_cms', label: 'პარტნიორი კომპანიები', icon: Handshake, count: partnersCount, alert: false },
        { id: 'achievement_rewards', label: 'მიღწევების ჯილდოები', icon: Gift, count: null, alert: false },
        { id: 'branding_settings', label: 'ბრენდინგი & კონტაქტი', icon: SettingsIcon, count: null, alert: false },
      ],
    },
    {
      id: 'system_section',
      label: 'AI & სისტემა',
      icon: Bot,
      defaultTab: 'ai_settings',
      alertCount: 0,
      subTabs: [
        { id: 'ai_settings', label: 'AI მენტორი & ლიმიტები', icon: Bot, count: null, alert: false },
        { id: 'unarhire', label: 'UnarHire კანდიდატები', icon: Mic, count: null, alert: false },
        { id: 'bunny', label: 'Bunny Stream CDN', icon: Video, count: null, alert: false },
        { id: 'system', label: 'სისტემა & არქიტექტურა', icon: Server, count: null, alert: false },
      ],
    },
  ];
}

export const ADMIN_TAB_META = {
  overview: {
    title: 'მიმოხილვა და ტელემეტრია',
    category: 'მიმოხილვა',
    description: 'პლატფორმის ძირითადი მეტრიკები, როლების განაწილება და ბოლო ტრანზაქციები.',
    icon: Activity,
  },
  approvals: {
    title: 'კურსების მოდერაცია და წაშლა',
    category: 'კურსები',
    description: 'ინსტრუქტორების მიერ წარმოდგენილი კურსების განხილვა, დამტკიცება და წაშლის მოთხოვნები.',
    icon: CheckSquare,
  },
  users: {
    title: 'მომხმარებლები და როლები',
    category: 'მომხმარებლები',
    description: 'სტუდენტების, ინსტრუქტორებისა და ადმინისტრატორების მართვა და ახალი ინსტრუქტორის რეგისტრაცია.',
    icon: Users,
  },
  security: {
    title: 'საეჭვო აქტივობის მონიტორინგი',
    category: 'მომხმარებლები',
    description: 'ექაუნთის გაზიარების, 4-მოწყობილობის ლიმიტის, ერთდროული ვიდეოს ყურებისა და IP ანომალიების კონტროლი.',
    icon: ShieldAlert,
  },
  organizations: {
    title: 'B2B ორგანიზაციები და ლიცენზიები',
    category: 'B2B კომპანიები',
    description: 'კორპორატიული ორგანიზაციების, ლიცენზირებული ადგილების (Seats), კურსებზე წვდომისა და HR მენეჯერების მართვა.',
    icon: Building2,
  },
  corporate_inquiries: {
    title: 'შემოსული B2B განაცხადები',
    category: 'B2B კომპანიები',
    description: 'ორგანიზაციებისა და უნივერსიტეტების მიერ გამოგზავნილი კორპორატიული შეთავაზების მოთხოვნები.',
    icon: Bell,
  },
  courses: {
    title: 'კურსების კატალოგი',
    category: 'კურსები',
    description: 'ყველა შექმნილი კურსის სრული სია, გამოქვეყნების სტატუსი, რედაქტირება და მართვა.',
    icon: BookOpen,
  },
  categories: {
    title: 'სწავლების კატეგორიები',
    category: 'კურსები',
    description: 'კურსების თემატური კატეგორიების დამატება, რედაქტირება და ხატულების მართვა.',
    icon: Layers,
  },
  orders: {
    title: 'შეკვეთები და თანხის დაბრუნება',
    category: 'ფინანსები & ტარიფები',
    description: 'გაყიდვების ისტორია, ტრანზაქციები და სტუდენტების Refund მოთხოვნების მართვა.',
    icon: CreditCard,
  },
  membership_cms: {
    title: 'გამოწერის პაკეტები და ფასები',
    category: 'ფინანსები & ტარიფები',
    description: 'სტუდენტური All-Access და AI გამოწერის ტარიფების, პირობებისა და ფუნქციების მართვა.',
    icon: Sparkles,
  },
  revenue_rules: {
    title: '80/20 განაწილების ფინანსური წესები',
    category: 'ფინანსები & ტარიფები',
    description: 'ინსტრუქტორების რეფერალური (80/20), ორგანული (60/40) და საერთო გამოწერის ფონდის პროცენტები.',
    icon: Percent,
  },
  home_cms: {
    title: 'მთავარი გვერდის კონტენტი (CMS)',
    category: 'კონტენტი & ჯილდოები',
    description: 'მთავარი გვერდის სექციების, მიმართულებების, მენტორების, შეფასებებისა და FAQ-ს მართვა.',
    icon: Layout,
  },
  partners_cms: {
    title: 'პარტნიორი კომპანიების მართვა',
    category: 'კონტენტი & ჯილდოები',
    description: 'პარტნიორების გვერდზე გამოტანილი კომპანიების დამატება, რედაქტირება, ლოგოები და თანმიმდევრობა.',
    icon: Handshake,
  },
  blog_cms: {
    title: 'ბლოგის სტატიების მართვა',
    category: 'კონტენტი & ჯილდოები',
    description: 'ბლოგის სტატიების დამატება, რედაქტირება, გარეკანის სურათის ატვირთვა და წაშლა.',
    icon: Newspaper,
  },
  promo_codes: {
    title: 'პრომო კოდები და ფასდაკლებები',
    category: 'ფინანსები & ტარიფები',
    description: 'ფასდაკლების კოდების შექმნა, ვადებისა და ლიმიტების კონტროლი და სტატუსის მართვა.',
    icon: Tag,
  },
  trust_moderation: {
    title: 'სერტიფიკატების რეესტრი და შეფასებების მოდერაცია',
    category: 'კურსები',
    description: 'გაცემული სერტიფიკატების ძებნა/გაუქმება და კურსების შეფასებების მოდერაცია.',
    icon: Award,
  },
  tracks: {
    title: 'კარიერული სასწავლო ბილიკები (Tracks)',
    category: 'კურსები',
    description: 'მრავალკურსიანი სასწავლო ბილიკების შექმნა, კურსების თანმიმდევრობა და საფინალო პროექტების შეფასება.',
    icon: Compass,
  },
  broadcast: {
    title: '1-Click მასობრივი შეტყობინება & Email',
    category: 'მომხმარებლები',
    description: 'სტუდენტებისთვის, ლექტორებისთვის ან B2B გუნდებისთვის ერთი კლიკით ზარისა და ელ-ფოსტის გაგზავნა.',
    icon: Send,
  },
  achievement_rewards: {
    title: 'მიღწევების დონეები და ჯილდოები',
    category: 'კონტენტი & ჯილდოები',
    description: 'დონე 1–5 გავლის შემდეგ გასაცემი წამახალისებელი ჯილდოებისა და AI Pro ბონუს ლიმიტების მართვა.',
    icon: Gift,
  },
  branding_settings: {
    title: 'ბრენდინგი, ლოგო და კონტაქტი',
    category: 'კონტენტი & ჯილდოები',
    description: 'პლატფორმის ლოგო, საიტის დასახელება, ფუტერი და მხარდაჭერის საკონტაქტო მონაცემები.',
    icon: SettingsIcon,
  },
  settings: {
    title: 'ბრენდინგი და პარამეტრები',
    category: 'კონტენტი & ჯილდოები',
    description: 'პლატფორმის ლოგო, საკონტაქტო მონაცემები და ძირითადი პარამეტრები.',
    icon: SettingsIcon,
  },
  ai_settings: {
    title: 'AI მენტორი და დღიური ლიმიტები',
    category: 'AI & სისტემა',
    description: 'Gemini მოდელის, API გასაღების, დღიური ლიმიტებისა და AI წვდომის პარამეტრები.',
    icon: Bot,
  },
  unarhire: {
    title: 'UnarHire კანდიდატები და UnarPass',
    category: 'AI & სისტემა',
    description: 'AI ინტერვიუს შედეგები ქულებისა და გამოცდილების მიხედვით — დამსაქმებლებთან გასაზიარებლად.',
    icon: Mic,
  },
  bunny: {
    title: 'Bunny Stream CDN ინტეგრაცია',
    category: 'AI & სისტემა',
    description: 'ვიდეო ჰოსტინგის API გასაღებები, ბიბლიოთეკის ID, Pull Zone და კავშირის ტესტირება.',
    icon: Video,
  },
  system: {
    title: 'სისტემის არქიტექტურა და სტატუსი',
    category: 'AI & სისტემა',
    description: 'პლატფორმის ტექნოლოგიური სტეკი, სერვისების ურთიერთქმედება და უსაფრთხოების ფენები.',
    icon: Server,
  },
};

export function getActiveTabMeta(activeTab) {
  return (
    ADMIN_TAB_META[activeTab] || {
      title: 'ადმინისტრირება',
      category: 'მართვის ცენტრი',
      description: '',
      icon: Shield,
    }
  );
}
