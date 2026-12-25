export type GameDomain =
  | 'photography'
  | 'programming'
  | 'cloud'
  | 'design'
  | 'ai'
  | 'business'
  | 'general';

export type DifficultyTier = 'beginner' | 'intermediate' | 'advanced';

export interface SmartMatchPair {
  id: string;
  term: string;
  definition: string;
  source: 'lesson' | 'domain';
  sourceLabel: string;
  difficulty: DifficultyTier;
}

export interface SmartBugChallenge {
  id: string;
  badge: string;
  title: string;
  lines: string[];
  bugIndex: number;
  explanation: string;
  isCode: boolean;
  source: 'lesson' | 'domain';
  sourceLabel: string;
  difficulty: DifficultyTier;
}

export interface SmartQuizQuestion {
  id: string;
  badge: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  source: 'lesson' | 'domain';
  sourceLabel: string;
  difficulty: DifficultyTier;
}

export interface SmartOrderChallenge {
  id: string;
  badge: string;
  title: string;
  steps: string[];
  explanation: string;
  source: 'lesson' | 'domain';
  sourceLabel: string;
  difficulty: DifficultyTier;
}

export const DOMAIN_LABELS: Record<GameDomain, string> = {
  photography: 'ფოტოგრაფია',
  programming: 'პროგრამირება',
  cloud: 'Cloud და DevOps',
  design: 'დიზაინი & UI/UX',
  ai: 'AI და პრომპტინგი',
  business: 'ბიზნესი და მარკეტინგი',
  general: 'ზოგადი ტექნიკა & AI',
};

export const DIFFICULTY_LABELS: Record<DifficultyTier, string> = {
  beginner: 'საწყისი',
  intermediate: 'საშუალო',
  advanced: 'მოწინავე',
};

export function detectDomain(rawText: string): GameDomain {
  const t = rawText.toLowerCase();
  if (
    /ფოტო|კამერ|ლინზ|დიაფრაგმ|ჩამკეტ|ექსპოზ|შუქ|photo|camera|lightroom|photoshop|video|ვიდეო|მონტაჟ/.test(
      t
    )
  ) {
    return 'photography';
  }
  if (
    /aws|azure|gcp|cloud|devops|docker|kubernetes|terraform|ci\/cd|linux|ქლაუდ|სერვერ/.test(
      t
    )
  ) {
    return 'cloud';
  }
  if (
    /c#|csharp|\.net|dotnet|python|javascript|typescript|react|node|sql|java|php|html|css|development|programming|code|პროგრამ|კოდ|ბექენდ|ფრონტენდ|ალგორითმ|api/.test(
      t
    )
  ) {
    return 'programming';
  }
  if (
    /figma|ui|ux|design|დიზაინ|ტიპოგრაფ|ბრენდინგ|ილუსტრაც|ინტერფეის/.test(t)
  ) {
    return 'design';
  }
  if (
    /\bai\b|llm|gpt|gemini|claude|prompt|პრომპტ|ხელოვნურ|მანქანურ|ინტელექტ|ნეირონ|rag/.test(
      t
    )
  ) {
    return 'ai';
  }
  if (
    /მარკეტ|ბიზნეს|გაყიდვ|smm|seo|მენეჯმენტ|ფინანს|სტრატეგ|business|market|sales|excel|product/.test(
      t
    )
  ) {
    return 'business';
  }
  return 'general';
}

export function resolveDifficultyTier(
  progressPct: number,
  courseLevel?: string | null,
  userLevelNumber = 1
): DifficultyTier {
  const lvl = (courseLevel || '').toLowerCase();
  let score = 0;

  if (progressPct >= 70) score += 2;
  else if (progressPct >= 30) score += 1;

  if (/advanced|მოწინავე|სენიორ|პრო/.test(lvl)) score += 2;
  else if (/intermediate|საშუალო/.test(lvl)) score += 1;

  if (userLevelNumber >= 5) score += 1;

  if (score >= 3) return 'advanced';
  if (score >= 1) return 'intermediate';
  return 'beginner';
}

export const DOMAIN_MATCH_BANK: Record<GameDomain, Omit<SmartMatchPair, 'source' | 'sourceLabel'>[]> = {
  photography: [
    { id: 'ph-m1', term: 'Aperture (f/)', definition: 'დიაფრაგმა — სიმკვეთრის სიღრმე და შუქი', difficulty: 'beginner' },
    { id: 'ph-m2', term: 'Shutter Speed', definition: 'ჩამკეტის სიჩქარე — მოძრაობის გაყინვა', difficulty: 'beginner' },
    { id: 'ph-m3', term: 'ISO', definition: 'სენსორის მგრძნობელობა შუქზე', difficulty: 'beginner' },
    { id: 'ph-m4', term: 'Rule of Thirds', definition: 'კადრის 3×3 ბადეზე კომპოზიცია', difficulty: 'beginner' },
    { id: 'ph-m5', term: 'RAW ფორმატი', definition: 'დაუმუშავებელი ფაილი სრული ფერებით', difficulty: 'intermediate' },
    { id: 'ph-m6', term: 'White Balance', definition: 'თეთრის ბალანსი და ფერის ტემპერატურა', difficulty: 'intermediate' },
    { id: 'ph-m7', term: 'Bokeh', definition: 'ფონის რბილი, ესთეტიკური დაბინდვა', difficulty: 'intermediate' },
    { id: 'ph-m8', term: 'Histogram', definition: 'კადრში შუქ-ჩრდილების განაწილების გრაფიკი', difficulty: 'advanced' },
  ],
  programming: [
    { id: 'pr-m1', term: 'Variable', definition: 'მონაცემის შესანახი დასახელებული ველი', difficulty: 'beginner' },
    { id: 'pr-m2', term: 'API', definition: 'პროგრამებს შორის კომუნიკაციის ინტერფეისი', difficulty: 'beginner' },
    { id: 'pr-m3', term: 'Git Commit', definition: 'კოდის ცვლილების შენახული წერტილი', difficulty: 'beginner' },
    { id: 'pr-m4', term: 'Loop', definition: 'ბრძანებების განმეორებითი შესრულება', difficulty: 'beginner' },
    { id: 'pr-m5', term: 'Async / Await', definition: 'ასინქრონული ოპერაციის მოლოდინი', difficulty: 'intermediate' },
    { id: 'pr-m6', term: 'DTO', definition: 'მონაცემთა გადაცემის სტრუქტურირებული ობიექტი', difficulty: 'intermediate' },
    { id: 'pr-m7', term: 'Dependency Injection', definition: 'დამოკიდებულებების გარედან მიწოდება', difficulty: 'advanced' },
    { id: 'pr-m8', term: 'Idempotency', definition: 'განმეორებადი მოთხოვნის ერთნაირი შედეგი', difficulty: 'advanced' },
  ],
  cloud: [
    { id: 'cl-m1', term: 'EC2', definition: 'ვირტუალური სერვერი AWS ღრუბელში', difficulty: 'beginner' },
    { id: 'cl-m2', term: 'S3', definition: 'ფაილებისა და ბექაპების ობიექტური საცავი', difficulty: 'beginner' },
    { id: 'cl-m3', term: 'IAM', definition: 'წვდომებისა და უფლებების მართვა', difficulty: 'beginner' },
    { id: 'cl-m4', term: 'VPC', definition: 'იზოლირებული ვირტუალური ქსელი', difficulty: 'intermediate' },
    { id: 'cl-m5', term: 'Load Balancer', definition: 'ტრაფიკის განაწილება სერვერებს შორის', difficulty: 'intermediate' },
    { id: 'cl-m6', term: 'Auto Scaling', definition: 'სერვერების ავტომატური გაზრდა/შემცირება', difficulty: 'intermediate' },
    { id: 'cl-m7', term: 'CDN (CloudFront)', definition: 'კონტენტის სწრაფი ქეშირება მსოფლიოში', difficulty: 'advanced' },
    { id: 'cl-m8', term: 'Multi-AZ', definition: 'მაღალი ხელმისაწვდომობა სხვადასხვა ზონაში', difficulty: 'advanced' },
  ],
  design: [
    { id: 'ds-m1', term: 'Wireframe', definition: 'ეკრანის საბაზისო ჩონჩხი ფერების გარეშე', difficulty: 'beginner' },
    { id: 'ds-m2', term: 'Hierarchy', definition: 'ელემენტების მნიშვნელობის ვიზუალური რიგი', difficulty: 'beginner' },
    { id: 'ds-m3', term: 'Contrast', definition: 'ტექსტისა და ფონის გარჩევადობის ძალა', difficulty: 'beginner' },
    { id: 'ds-m4', term: 'White Space', definition: 'სუნთქვის სივრცე ელემენტებს შორის', difficulty: 'beginner' },
    { id: 'ds-m5', term: 'Design System', definition: 'კომპონენტებისა და წესების ერთიანი ბიბლიოთეკა', difficulty: 'intermediate' },
    { id: 'ds-m6', term: 'Auto Layout', definition: 'ელემენტების ადაპტური განლაგება Figma-ში', difficulty: 'intermediate' },
    { id: 'ds-m7', term: 'Accessibility (A11y)', definition: 'ყველა მომხმარებლისთვის ხელმისაწვდომი UI', difficulty: 'advanced' },
  ],
  ai: [
    { id: 'ai-m1', term: 'Prompt', definition: 'მკაფიო ინსტრუქცია AI მოდელისთვის', difficulty: 'beginner' },
    { id: 'ai-m2', term: 'Token', definition: 'ტექსტის მინიმალური ნაწილი AI-ში', difficulty: 'beginner' },
    { id: 'ai-m3', term: 'Hallucination', definition: 'AI-ს მიერ მოგონილი არაზუსტი ფაქტი', difficulty: 'beginner' },
    { id: 'ai-m4', term: 'RAG', definition: 'AI პასუხის გამდიდრება შენი ბაზით', difficulty: 'intermediate' },
    { id: 'ai-m5', term: 'Few-Shot', definition: 'პრომპტში რამდენიმე მაგალითის ჩასმა', difficulty: 'intermediate' },
    { id: 'ai-m6', term: 'Temperature', definition: 'პასუხის კრეატიულობის კონტროლის პარამეტრი', difficulty: 'advanced' },
    { id: 'ai-m7', term: 'Embedding', definition: 'ტექსტის ვექტორული რიცხვითი წარმოდგენა', difficulty: 'advanced' },
  ],
  business: [
    { id: 'bs-m1', term: 'CTA', definition: 'მომხმარებლისკენ მოქმედების მოწოდება', difficulty: 'beginner' },
    { id: 'bs-m2', term: 'KPI', definition: 'შედეგის მთავარი გასაზომი მაჩვენებელი', difficulty: 'beginner' },
    { id: 'bs-m3', term: 'MVP', definition: 'პროდუქტის პირველი მუშა ვერსია', difficulty: 'beginner' },
    { id: 'bs-m4', term: 'CAC', definition: 'ერთი ახალი კლიენტის მოზიდვის ხარჯი', difficulty: 'intermediate' },
    { id: 'bs-m5', term: 'LTV', definition: 'კლიენტისგან მიღებული ჯამური შემოსავალი', difficulty: 'intermediate' },
    { id: 'bs-m6', term: 'Retention', definition: 'მომხმარებლების დაბრუნებისა და შენარჩუნების დონე', difficulty: 'intermediate' },
    { id: 'bs-m7', term: 'Funnel', definition: 'გზა გაცნობიდან შეძენამდე', difficulty: 'beginner' },
  ],
  general: [
    { id: 'gn-m1', term: 'Prompt', definition: 'ინსტრუქცია AI მოდელისთვის', difficulty: 'beginner' },
    { id: 'gn-m2', term: 'API', definition: 'პროგრამების დამაკავშირებელი ხიდი', difficulty: 'beginner' },
    { id: 'gn-m3', term: 'RAG', definition: 'AI პასუხის გამდიდრება შენი ბაზით', difficulty: 'intermediate' },
    { id: 'gn-m4', term: 'SM-2', definition: 'ჭკვიანი გამეორების ალგორითმი', difficulty: 'beginner' },
    { id: 'gn-m5', term: 'Cache', definition: 'სწრაფი დროებითი მეხსიერება', difficulty: 'beginner' },
    { id: 'gn-m6', term: 'MVP', definition: 'პროდუქტის პირველი მუშა ვერსია', difficulty: 'beginner' },
    { id: 'gn-m7', term: 'Webhook', definition: 'ავტომატური სიგნალი მოვლენაზე', difficulty: 'intermediate' },
    { id: 'gn-m8', term: 'Latency', definition: 'პასუხის დაგვიანების დრო', difficulty: 'intermediate' },
  ],
};

export const DOMAIN_BUG_BANK: Record<GameDomain, Omit<SmartBugChallenge, 'source' | 'sourceLabel'>[]> = {
  photography: [
    {
      id: 'ph-b1',
      badge: 'ექსპოზიცია',
      title: 'იპოვე შეცდომა სპორტის გადაღების პარამეტრებში',
      isCode: false,
      lines: [
        'კამერის რეჟიმი: Shutter Priority (Tv / S)',
        'ჩამკეტის სიჩქარე: 1/15 წამი სირბილისას',
        'ფოკუსი: უწყვეტი AF-C მოძრაობაზე',
      ],
      bugIndex: 1,
      explanation: '1/15 წამზე მოძრავი ობიექტი გაიდღაბნება — სპორტისთვის საჭიროა მინიმუმ 1/500 ან 1/1000 წამი.',
      difficulty: 'beginner',
    },
    {
      id: 'ph-b2',
      badge: 'პორტრეტი',
      title: 'რომელი გადაწყვეტილება გააფუჭებს პორტრეტს?',
      isCode: false,
      lines: [
        'თვალებზე ზუსტი ფოკუსირება (Eye AF)',
        '16mm ფართოკუთხიანი ლინზა სახესთან ძალიან ახლოს',
        'ფონისგან დისტანციის დაცვა რბილი Bokeh-სთვის',
      ],
      bugIndex: 1,
      explanation: 'ძალიან ფართო ლინზა ახლო მანძილზე სახის პროპორციებს ამახინჯებს — პორტრეტისთვის ჯობია 50mm–85mm.',
      difficulty: 'beginner',
    },
    {
      id: 'ph-b3',
      badge: 'ღამის გადაღება',
      title: 'იპოვე არასწორი ნაბიჯი ღამის ფოტოში',
      isCode: false,
      lines: [
        'შტატივის გამოყენება სტაბილურობისთვის',
        'ISO 12800 მაშინაც კი, როცა კამერა შტატივზეა',
        '2-წამიანი ტაიმერი ღილაკზე დაჭერის ვიბრაციის მოსახსნელად',
      ],
      bugIndex: 1,
      explanation: 'შტატივზე ჯობია დაბალი ISO (100–200) და გრძელი ჩამკეტის სიჩქარე, რომ ფოტოზე ზედმეტი ხმაური არ გაჩნდეს.',
      difficulty: 'intermediate',
    },
  ],
  programming: [
    {
      id: 'pr-b1',
      badge: 'C# / .NET',
      title: 'იპოვე შეცდომა C# კოდში',
      isCode: true,
      lines: [
        'var score = 90;',
        'if (score = 100) {',
        '    Console.WriteLine("იდეალურია!");',
        '}',
      ],
      bugIndex: 1,
      explanation: '„=“ მნიშვნელობის მინიჭებაა და არა შედარება — C#-ში პირობისთვის გამოიყენება „==“.',
      difficulty: 'beginner',
    },
    {
      id: 'pr-b2',
      badge: 'Async / Await',
      title: 'რომელ ხაზზე იკარგება მონაცემი?',
      isCode: true,
      lines: [
        'public async Task<User?> GetUserAsync(Guid id) {',
        '    var user = _db.Users.FindAsync(id);',
        '    return user;',
        '}',
      ],
      bugIndex: 1,
      explanation: 'აკლია await — FindAsync აბრუნებს ValueTask-ს და არა თავად User ობიექტს.',
      difficulty: 'intermediate',
    },
    {
      id: 'pr-b3',
      badge: 'უსაფრთხოება',
      title: 'იპოვე უსაფრთხოების პრობლემა',
      isCode: true,
      lines: [
        'var sql = $"SELECT * FROM Users WHERE Email = \'{email}\'";',
        'using var cmd = new SqlCommand(sql, conn);',
        'var reader = await cmd.ExecuteReaderAsync();',
      ],
      bugIndex: 0,
      explanation: 'პირდაპირი სტრიქონის ჩასმა SQL Injection-ს იწვევს — ყოველთვის გამოიყენე პარამეტრიზებული მოთხოვნა ან EF Core.',
      difficulty: 'intermediate',
    },
  ],
  cloud: [
    {
      id: 'cl-b1',
      badge: 'IAM უსაფრთხოება',
      title: 'იპოვე სერიოზული შეცდომა AWS კონფიგში',
      isCode: false,
      lines: [
        'MFA ჩართულია Root ანგარიშზე',
        'დეველოპერის IAM როლს აქვს AdministratorAccess ("*")',
        'CloudTrail ლოგები ინახება S3 ბაკეტში',
      ],
      bugIndex: 1,
      explanation: 'Least Privilege პრინციპით მომხმარებელს უნდა ჰქონდეს მხოლოდ აუცილებელი მინიმალური უფლებები.',
      difficulty: 'beginner',
    },
    {
      id: 'cl-b2',
      badge: 'ქსელი / VPC',
      title: 'რომელი კონფიგურაციაა სახიფათო?',
      isCode: false,
      lines: [
        'ვებ-სერვერები დგანან Public Subnet-ში ALB-ს უკან',
        'მონაცემთა ბაზის პორტი 5432 ღიაა 0.0.0.0/0-ზე',
        'ბექაპები კეთდება ავტომატურად ყოველდღე',
      ],
      bugIndex: 1,
      explanation: 'ბაზა არასდროს უნდა იყოს ღია მთელ ინტერნეტზე (0.0.0.0/0) — დაუშვი მხოლოდ აპლიკაციის Security Group-იდან.',
      difficulty: 'intermediate',
    },
    {
      id: 'cl-b3',
      badge: 'Cloud Cost',
      title: 'იპოვე რატომ იზრდება AWS ბილი',
      isCode: false,
      lines: [
        'სტატიკური ფაილები მოემსახურება CloudFront-ით',
        'Dev სერვერები 24/7 მუშაობენ დატვირთვის გარეშე',
        'S3-ზე ჩართულია Lifecycle წესი ძველ არქივებზე',
      ],
      bugIndex: 1,
      explanation: 'არასამუშაო საათებში Dev/Staging სერვერების გაჩერება ხარჯებს 50%-ზე მეტით ამცირებს.',
      difficulty: 'intermediate',
    },
  ],
  design: [
    {
      id: 'ds-b1',
      badge: 'UI / UX',
      title: 'იპოვე ხელმისაწვდომობის შეცდომა',
      isCode: false,
      lines: [
        'მთავარი CTA ღილაკის ზომა მობილურზე: 48×48px',
        'ღია ნაცრისფერი ტექსტი (#D1D5DB) თეთრ ფონზე',
        'სათაურსა და ტექსტს შორის მკაფიო იერარქია',
      ],
      bugIndex: 1,
      explanation: 'დაბალი კონტრასტი ართულებს კითხვას — სტანდარტული ტექსტისთვის მიჰყევი WCAG AA (≥ 4.5:1) კონტრასტს.',
      difficulty: 'beginner',
    },
    {
      id: 'ds-b2',
      badge: 'მობილური UI',
      title: 'რომელი გადაწყვეტილება გაართულებს ნავიგაციას?',
      isCode: false,
      lines: [
        'ქვედა ბარში 3 მკაფიო და ხშირი ტაბი',
        'კრიტიკული ღილაკი ეკრანის ზედა მარცხენა კუთხეში, ცერისგან შორს',
        'შეცდომის ტექსტი ქართულად და გასაგებად',
      ],
      bugIndex: 1,
      explanation: 'მობილურზე ცერის ზონაში (ქვედა ნაწილში) უნდა იყოს მთავარი მოქმედების ღილაკები.',
      difficulty: 'intermediate',
    },
  ],
  ai: [
    {
      id: 'ai-b1',
      badge: 'AI Prompt',
      title: 'იპოვე სუსტი ხაზი ამ პრომპტში',
      isCode: false,
      lines: [
        'შენ ხარ გამოცდილი მარკეტინგის სტრატეგი.',
        'დაწერე კარგი ტექსტი ჩვენი პროდუქტისთვის.',
        'გამოიყენე მოკლე აბზაცები და მკაფიო CTA.',
      ],
      bugIndex: 1,
      explanation: '„კარგი ტექსტი“ ბუნდოვანია — AI-ს სჭირდება აუდიტორია, ტონი, ფორმატი და კონკრეტული მიზანი.',
      difficulty: 'beginner',
    },
    {
      id: 'ai-b2',
      badge: 'RAG სისტემა',
      title: 'რომელი ნაბიჯი გამოიწვევს ცუდ პასუხს?',
      isCode: false,
      lines: [
        'დოკუმენტის დაყოფა ლოგიკურ ნაჭრებად (chunks)',
        'მოდელში მთელი 400-გვერდიანი PDF-ის ყოველ კითხვაზე ჩაყრა',
        'წყაროს მითითების მოთხოვნა პასუხში',
      ],
      bugIndex: 1,
      explanation: 'RAG-ის აზრი მხოლოდ რელევანტური ფრაგმენტების მოძებნა და მიწოდებაა — სხვაგვარად იზრდება ფასი და ცდომილება.',
      difficulty: 'intermediate',
    },
  ],
  business: [
    {
      id: 'bs-b1',
      badge: 'მარკეტინგი',
      title: 'იპოვე შეცდომა სარეკლამო კამპანიაში',
      isCode: false,
      lines: [
        'აუდიტორიის ზუსტი სეგმენტაცია ინტერესებით',
        'მომხმარებლის გადაყვანა ზოგად მთავარ გვერდზე კონკრეტული CTA-ს გარეშე',
        'კონვერსიების გაზომვა Pixel-ით / Analytics-ით',
      ],
      bugIndex: 1,
      explanation: 'რეკლამა უნდა მიდიოდეს შესაბამის Landing გვერდზე ერთი მკაფიო შეთავაზებით და CTA-ით.',
      difficulty: 'beginner',
    },
    {
      id: 'bs-b2',
      badge: 'პროდუქტი',
      title: 'რომელი მიდგომაა არასწორი MVP-სთვის?',
      isCode: false,
      lines: [
        'პირველ ეტაპზე 1 მთავარი პრობლემის გადაჭრა',
        'ყველა იდეის 12 თვე შენება მომხმარებლის უკუკავშირის გარეშე',
        'პატარა ტესტ-ჯგუფთან სწრაფი გაშვება',
      ],
      bugIndex: 1,
      explanation: 'MVP-ს მიზანია ჰიპოთეზის სწრაფი შემოწმება რეალურ მომხმარებლებთან მინიმალური რესურსით.',
      difficulty: 'beginner',
    },
  ],
  general: [
    {
      id: 'gn-b1',
      badge: 'AI Prompt',
      title: 'იპოვე სუსტი ხაზი ამ პრომპტში',
      isCode: false,
      lines: [
        'შენ ხარ გამოცდილი მარკეტინგის სტრატეგი.',
        'დაწერე კარგი ტექსტი ჩვენი პროდუქტისთვის.',
        'გამოიყენე მოკლე აბზაცები და მკაფიო CTA.',
      ],
      bugIndex: 1,
      explanation: '„კარგი ტექსტი“ ბუნდოვანია — დაამატე აუდიტორია, ტონი და კონკრეტული შედეგი.',
      difficulty: 'beginner',
    },
    {
      id: 'gn-b2',
      badge: 'JavaScript',
      title: 'რომელ ხაზზეა ლოგიკური შეცდომა?',
      isCode: true,
      lines: [
        'const users = [{ name: "ანა", score: 90 }];',
        'const top = users.filter(u => u.score = 100);',
        'console.log(top.length);',
      ],
      bugIndex: 1,
      explanation: '„=“ მნიშვნელობის მინიჭებაა და არა შედარება — სწორი იქნება „===“.',
      difficulty: 'beginner',
    },
    {
      id: 'gn-b3',
      badge: 'Python',
      title: 'იპოვე შეცდომის ხაზი ფუნქციაში',
      isCode: true,
      lines: [
        'def average(nums):',
        '    return sum(nums) / len(nums)',
        'print(average([]))',
      ],
      bugIndex: 2,
      explanation: 'ცარიელ სიაზე len(nums) იქნება 0 და გამოიწვევს ZeroDivisionError-ს.',
      difficulty: 'intermediate',
    },
  ],
};

export const DOMAIN_QUIZ_BANK: Record<GameDomain, Omit<SmartQuizQuestion, 'source' | 'sourceLabel'>[]> = {
  photography: [
    {
      id: 'ph-q1',
      badge: 'ექსპოზიცია',
      question: 'რომელი პარამეტრი აკონტროლებს ფონის დაბინდვას (Bokeh)?',
      options: ['დიაფრაგმა (Aperture)', 'ISO', 'თეთრის ბალანსი', 'ფაილის ზომა'],
      correctIndex: 0,
      explanation: 'დაბალი f-რიცხვი (მაგ. f/1.8) ქმნის სიმკვეთრის მცირე სიღრმეს და რბილ ფონს.',
      difficulty: 'beginner',
    },
    {
      id: 'ph-q2',
      badge: 'შუქი',
      question: 'რა ხდება ISO-ს ძალიან მაღლა აწევისას?',
      options: ['ფერები ქრება', 'იმატებს ციფრული ხმაური (Grain)', 'ფონი უფრო ბინდოვანი ხდება', 'ფოტო უფრო პატარავდება'],
      correctIndex: 1,
      explanation: 'მაღალი ISO აძლიერებს სენსორის სიგნალს, რის გამოც ჩნდება ხილული ხმაური.',
      difficulty: 'beginner',
    },
    {
      id: 'ph-q3',
      badge: 'ფორმატი',
      question: 'რატომ იყენებენ პროფესიონალები RAW ფორმატს?',
      options: ['ნაკლებ ადგილს იკავებს', 'შეიცავს მაქსიმალურ ინფორმაციას დამუშავებისთვის', 'პირდაპირ იტვირთება Instagram-ზე', 'არ საჭიროებს ფოკუსს'],
      correctIndex: 1,
      explanation: 'RAW ინახავს სენსორის სრულ მონაცემებს და იძლევა ჩრდილებისა და ფერების უკეთეს აღდგენას.',
      difficulty: 'intermediate',
    },
  ],
  programming: [
    {
      id: 'pr-q1',
      badge: 'HTTP / API',
      question: 'რომელი HTTP სტატუსი ნიშნავს, რომ რესურსი ვერ მოიძებნა?',
      options: ['200 OK', '401 Unauthorized', '404 Not Found', '500 Server Error'],
      correctIndex: 2,
      explanation: '404 Not Found ნიშნავს, რომ მოთხოვნილი მისამართი ან ჩანაწერი არ არსებობს.',
      difficulty: 'beginner',
    },
    {
      id: 'pr-q2',
      badge: 'Git',
      question: 'რომელი ბრძანება ინახავს ცვლილებებს ლოკალურ ისტორიაში?',
      options: ['git push', 'git commit', 'git clone', 'git fetch'],
      correctIndex: 1,
      explanation: 'git commit ქმნის სნეპშოტს ლოკალურ რეპოზიტორიაში; push აგზავნის სერვერზე.',
      difficulty: 'beginner',
    },
    {
      id: 'pr-q3',
      badge: 'არქიტექტურა',
      question: 'რას ემსახურება Dependency Injection?',
      options: ['კოდის დამოკიდებულებების მოქნილ მართვასა და ტესტირებას', 'სერვერის გათიშვას', 'CSS სტილების შეკუმშვას', 'სურათების კონვერტაციას'],
      correctIndex: 0,
      explanation: 'DI ამცირებს კომპონენტებს შორის მჭიდრო ბმას და ამარტივებს unit ტესტირებას.',
      difficulty: 'intermediate',
    },
  ],
  cloud: [
    {
      id: 'cl-q1',
      badge: 'AWS',
      question: 'რომელი სერვისია განკუთვნილი ფაილებისა და სურათების შესანახად?',
      options: ['AWS S3', 'AWS Lambda', 'AWS Route 53', 'AWS IAM'],
      correctIndex: 0,
      explanation: 'S3 არის ობიექტური საცავი მაღალი საიმედოობითა და მასშტაბირებით.',
      difficulty: 'beginner',
    },
    {
      id: 'cl-q2',
      badge: 'მასშტაბირება',
      question: 'რას აკეთებს Load Balancer?',
      options: ['შლის ძველ ბექაპებს', 'ანაწილებს ტრაფიკს რამდენიმე სერვერს შორის', 'ცვლის დომენის ფასს', 'კოდირებს ვიდეოებს'],
      correctIndex: 1,
      explanation: 'Load Balancer იცავს სისტემას გადატვირთვისგან და ზრდის ხელმისაწვდომობას.',
      difficulty: 'beginner',
    },
    {
      id: 'cl-q3',
      badge: 'უსაფრთხოება',
      question: 'რა არის Least Privilege პრინციპი?',
      options: ['ყველას ადმინის უფლება', 'მხოლოდ საქმისთვის საჭირო მინიმალური წვდომა', 'პაროლების გამორთვა', 'ბაზის საჯაროდ გახსნა'],
      correctIndex: 1,
      explanation: 'რაც ნაკლები ზედმეტი უფლება აქვს ანგარიშს, მით ნაკლებია რისკი შეცდომისას.',
      difficulty: 'intermediate',
    },
  ],
  design: [
    {
      id: 'ds-q1',
      badge: 'UI / UX',
      question: 'რა არის Wireframe?',
      options: ['საბოლოო ლოგო', 'ინტერფეისის მარტივი სტრუქტურული ჩონჩხი', 'სერვერის პარამეტრი', 'ფერების კატალოგი'],
      correctIndex: 1,
      explanation: 'Wireframe ეხმარება გუნდს სწრაფად შეათანხმოს განლაგება დიზაინამდე.',
      difficulty: 'beginner',
    },
    {
      id: 'ds-q2',
      badge: 'კომპოზიცია',
      question: 'რატომ არის მნიშვნელოვანი White Space?',
      options: ['ადგილის დასაკარგად', 'კითხვადობისა და ვიზუალური ფოკუსის გასაზრდელად', 'საიტის შესანელებლად', 'ფონტის დასამალად'],
      correctIndex: 1,
      explanation: 'თავისუფალი სივრცე ამცირებს კოგნიტურ დატვირთვას და გამოკვეთს მთავარ ინფორმაციას.',
      difficulty: 'beginner',
    },
  ],
  ai: [
    {
      id: 'ai-q1',
      badge: 'AI საფუძვლები',
      question: 'რა არის AI „ჰალუცინაცია“?',
      options: ['სერვერის გადახურება', 'დამაჯერებლად მოგონილი არაზუსტი პასუხი', 'ნელი ინტერნეტი', 'ვიდეოს შეკუმშვა'],
      correctIndex: 1,
      explanation: 'ენობრივი მოდელი ზოგჯერ ქმნის სავარაუდო, მაგრამ ფაქტობრივად მცდარ ტექსტს.',
      difficulty: 'beginner',
    },
    {
      id: 'ai-q2',
      badge: 'RAG',
      question: 'რას უმატებს RAG AI მოდელს?',
      options: ['შენი დოკუმენტებიდან/ბაზიდან რეალურ კონტექსტს', 'მეტ ეკრანულ განათებას', 'უკეთეს ვიდეო კარტას', 'ავტომატურ რეგისტრაციას'],
      correctIndex: 0,
      explanation: 'RAG ჯერ პოულობს რელევანტურ წყაროს და შემდეგ აგენერირებს პასუხს.',
      difficulty: 'intermediate',
    },
  ],
  business: [
    {
      id: 'bs-q1',
      badge: 'მარკეტინგი',
      question: 'რას ზომავს CAC მაჩვენებელი?',
      options: ['თანამშრომლის ხელფასს', 'ერთი ახალი კლიენტის მოზიდვის ხარჯს', 'საიტის სიჩქარეს', 'საწყობის ფართობს'],
      correctIndex: 1,
      explanation: 'Customer Acquisition Cost გვიჩვენებს, რა გვიჯდება ერთი ახალი მომხმარებელი.',
      difficulty: 'intermediate',
    },
    {
      id: 'bs-q2',
      badge: 'პროდუქტი',
      question: 'რა უნდა იყოს LTV / CAC თანაფარდობის ჯანსაღი ნიშნული?',
      options: ['0.5x', '1x', '≥ 3x', '0.1x'],
      correctIndex: 2,
      explanation: 'კლიენტისგან მიღებული შემოსავალი (LTV) მინიმუმ 3-ჯერ უნდა აღემატებოდეს მოზიდვის ხარჯს.',
      difficulty: 'intermediate',
    },
  ],
  general: [
    {
      id: 'gn-q1',
      badge: 'AI',
      question: 'რა ქმნის ყველაზე ზუსტ AI პასუხს?',
      options: ['მოკლე 1-სიტყვიანი კითხვა', 'კონტექსტი, როლი, მიზანი და ფორმატი', 'მხოლოდ დიდი ასოები', 'სხვადასხვა ენის არევა'],
      correctIndex: 1,
      explanation: 'მკაფიო კონტექსტი და მოსალოდნელი ფორმატი მკვეთრად ზრდის პასუხის ხარისხს.',
      difficulty: 'beginner',
    },
    {
      id: 'gn-q2',
      badge: 'სწავლა',
      question: 'რომელი მეთოდი ამყარებს მეხსიერებას ყველაზე ეფექტურად?',
      options: ['პასიური გადაკითხვა', 'ინტერვალური გამეორება (SM-2)', 'ყველაფრის ერთ ღამეში სწავლა', 'ჩანიშვნების არგაკეთება'],
      correctIndex: 1,
      explanation: 'აქტიური გახსენება მზარდი ინტერვალებით გრძელვადიან მეხსიერებაში ამაგრებს ცოდნას.',
      difficulty: 'beginner',
    },
    {
      id: 'gn-q3',
      badge: 'ტექნიკა',
      question: 'რა როლს ასრულებს Cache (ქეში)?',
      options: ['შლის მომხმარებლებს', 'ასწრაფებს წვდომას ხშირად საჭირო მონაცემებზე', 'თიშავს ინტერნეტს', 'ქმნის ვირუსს'],
      correctIndex: 1,
      explanation: 'ქეში ინახავს მზა შედეგს დროებით მეხსიერებაში, რომ თავიდან არ ჩაიტვირთოს.',
      difficulty: 'beginner',
    },
  ],
};

export const DOMAIN_ORDER_BANK: Record<GameDomain, Omit<SmartOrderChallenge, 'source' | 'sourceLabel'>[]> = {
  photography: [
    {
      id: 'ph-o1',
      badge: 'გადაღების ციკლი',
      title: 'დაალაგე ფოტოს გადაღების სწორი ნაბიჯები',
      steps: [
        'აირჩიე განათება და კომპოზიცია',
        'დააყენე ექსპოზიცია (Aperture / Shutter / ISO)',
        'გააკეთე ფოკუსი მთავარ ობიექტზე',
        'დაამუშავე RAW ფაილი Lightroom-ში',
      ],
      explanation: 'ჯერ კადრი და შუქი, შემდეგ კამერის პარამეტრები, ფოკუსი და ბოლოს პოსტ-დამუშავება.',
      difficulty: 'beginner',
    },
    {
      id: 'ph-o2',
      badge: 'ფერის კორექცია',
      title: 'დაალაგე ფოტოს დამუშავების რიგი',
      steps: [
        'თეთრის ბალანსი და ექსპოზიცია',
        'კონტრასტი, Shadows და Highlights',
        'ფერების დაზუსტება (HSL)',
        'სიმკვეთრე და ექსპორტი',
      ],
      explanation: 'სწორი ბაზის გარეშე (ექსპოზიცია/WB) ფერების კორექცია არაზუსტ შედეგს იძლევა.',
      difficulty: 'intermediate',
    },
  ],
  programming: [
    {
      id: 'pr-o1',
      badge: 'Git Workflow',
      title: 'დაალაგე ცვლილების გაგზავნის რიგი',
      steps: [
        'შექმენი feature branch',
        'დაამატე ფაილები (git add)',
        'შეინახე ცვლილება (git commit)',
        'გაგზავნე და გახსენი Pull Request',
      ],
      explanation: 'იზოლირებულ ბრენჩზე მუშაობა და PR გუნდურ განხილვას იცავს შეცდომებისგან.',
      difficulty: 'beginner',
    },
    {
      id: 'pr-o2',
      badge: 'API მოთხოვნა',
      title: 'დაალაგე HTTP მოთხოვნის ციკლი',
      steps: [
        'კლიენტი აგზავნის მოთხოვნას სერვერზე',
        'ავტორიზაცია და ვალიდაცია',
        'მონაცემის წაკითხვა ბაზიდან',
        'JSON პასუხის დაბრუნება კლიენტთან',
      ],
      explanation: 'ჯერ უსაფრთხოება და ვალიდაცია, მხოლოდ შემდეგ ბაზაზე წვდომა და პასუხის დაბრუნება.',
      difficulty: 'intermediate',
    },
  ],
  cloud: [
    {
      id: 'cl-o1',
      badge: 'Deploy',
      title: 'დაალაგე აპის ღრუბელში გაშვების ნაბიჯები',
      steps: [
        'კოდის ბილდი და ავტომატური ტესტები (CI)',
        'Docker იმიჯის აწყობა და Registry-ში ატვირთვა',
        'სერვერზე განახლებული იმიჯის გაშვება',
        'Health Check და მონიტორინგი',
      ],
      explanation: 'ტესტები ყოველთვის იმიჯის აწყობამდე და განახლებამდე უნდა გავიდეს.',
      difficulty: 'beginner',
    },
  ],
  design: [
    {
      id: 'ds-o1',
      badge: 'UX პროცესი',
      title: 'დაალაგე დიზაინის შექმნის ეტაპები',
      steps: [
        'მომხმარებლის კვლევა და პრობლემის გაგება',
        'User Flow და Wireframe',
        'ინტერაქტიული UI პროტოტიპი',
        'მომხმარებელთან ტესტირება და დახვეწა',
      ],
      explanation: 'ვიზუალამდე ყოველთვის ვასწორებთ პრობლემას და ეკრანის სტრუქტურას.',
      difficulty: 'beginner',
    },
  ],
  ai: [
    {
      id: 'ai-o1',
      badge: 'Prompt Engineering',
      title: 'დაალაგე ძლიერი პრომპტის სტრუქტურა',
      steps: [
        'განსაზღვრე AI-ს როლი',
        'მიაწოდე კონტექსტი და მიზანი',
        'დაამატე შეზღუდვები / მაგალითი',
        'მიუთითე პასუხის სასურველი ფორმატი',
      ],
      explanation: 'სტრუქტურირებული პრომპტი მკვეთრად ამცირებს ზედმეტ და არაზუსტ პასუხებს.',
      difficulty: 'beginner',
    },
  ],
  business: [
    {
      id: 'bs-o1',
      badge: 'პროდუქტის გაშვება',
      title: 'დაალაგე იდეიდან გაყიდვამდე ეტაპები',
      steps: [
        'პრობლემის და აუდიტორიის იდენტიფიცირება',
        'მინიმალური ვერსიის (MVP) შექმნა',
        'პირველ მომხმარებლებთან ტესტირება',
        'უკუკავშირით გაუმჯობესება და მასშტაბირება',
      ],
      explanation: 'ჯერ პრობლემის დადასტურება, მერე სწრაფი MVP და ბოლოს მასშტაბირება.',
      difficulty: 'beginner',
    },
  ],
  general: [
    {
      id: 'gn-o1',
      badge: 'სწავლის ციკლი',
      title: 'დაალაგე ეფექტური სწავლის ნაბიჯები',
      steps: [
        'უყურე მოკლე ლექციას ფოკუსით',
        'ჩაინიშნე 1–2 მთავარი იდეა',
        'გაიმეორე ფლეშქარდით ან მინი-თამაშით',
        'გამოიყენე პრაქტიკულ დავალებაში',
      ],
      explanation: 'აქტიური გამეორება და პრაქტიკა უზრუნველყოფს რეალურ შედეგს.',
      difficulty: 'beginner',
    },
    {
      id: 'gn-o2',
      badge: 'AI Prompt',
      title: 'დაალაგე ძლიერი პრომპტის სტრუქტურა',
      steps: [
        'განსაზღვრე AI-ს როლი',
        'მიაწოდე კონტექსტი და მიზანი',
        'დაამატე შეზღუდვები / მაგალითი',
        'მიუთითე პასუხის სასურველი ფორმატი',
      ],
      explanation: 'სტრუქტურირებული პრომპტი მკვეთრად ამცირებს ზედმეტ და არაზუსტ პასუხებს.',
      difficulty: 'beginner',
    },
  ],
};
