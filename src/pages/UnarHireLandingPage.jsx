import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileText,
  Layers,
  Lock,
  Mic,
  QrCode,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';

const STEPS = [
  {
    num: '01',
    icon: FileText,
    title: 'ატვირთე CV ან გაიარე კურსი',
    desc: 'ატვირთე შენი PDF/DOCX რეზიუმე — AI წამებში ამოიკითხავს გამოცდილებას, ტექნოლოგიებს და ზუსტად გეტყვის, რა ტიპის ვაკანსიებს შეესაბამები.',
    accent: 'from-violet-600 to-indigo-600',
  },
  {
    num: '02',
    icon: Mic,
    title: 'გაიარე ცოცხალი ქართული AI ინტერვიუ',
    desc: 'ჩაერთე რეალურ ხმოვან ტექნიკურ გასაუბრებაში ქართულ ენაზე. გამოიყენე ავტომატური რეჟიმი ან „ფიქრის რეჟიმი“ (Space), რომ მშვიდად ჩამოაყალიბო პასუხი.',
    accent: 'from-fuchsia-600 to-purple-600',
  },
  {
    num: '03',
    icon: ShieldCheck,
    title: 'მიიღე შეფასება და UnarPass',
    desc: 'გასაუბრების დასრულებისთანავე მიიღებ 4-კრიტერიუმიან შეფასებას, ძლიერ მხარეებს, რჩევებს და საჯარო ვერიფიცირებულ UnarPass ბმულს.',
    accent: 'from-emerald-600 to-teal-600',
  },
  {
    num: '04',
    icon: TrendingUp,
    title: 'მოხვდი ვაკანსიების ტოპ-რეიტინგში',
    desc: 'ჩართე „დამსაქმებლებისთვის ჩვენება (Opt-in)“ და პარტნიორი კომპანიების ვაკანსიებზე ავტომატურად დალაგდები რეალური კომპეტენციის მიხედვით.',
    accent: 'from-amber-500 to-orange-600',
  },
];

const FEATURES = [
  {
    icon: Mic,
    title: 'ცოცხალი ქართული ხმოვანი AI',
    desc: 'ბუნებრივი ტექნიკური დიალოგი ქართულ ენაზე, მყისიერი რეაქციითა და „ფიქრის რეჟიმით“, რომ შუა აზრზე არ გაგაწყვეტინოს.',
    badge: 'Live Audio',
  },
  {
    icon: FileText,
    title: 'ჭკვიანი CV ანალიზი (PDF / DOCX)',
    desc: 'AI ავტომატურად აანალიზებს შენს რეზიუმეს, გამოყოფს გამოცდილების წლებს, უნარებს და გაჩვენებს შესაბამის კარიერულ მიმართულებებს.',
    badge: 'AI Parser',
  },
  {
    icon: Layers,
    title: 'მულტი-მიმართულების პროფილი',
    desc: 'სწავლობ ან მუშაობ ორივე მიმართულებით (მაგ: UI/UX + React)? გაიარე გასაუბრება თითოეულზე და მიიღე ცალ-ცალკე ვერიფიცირებული ქულა.',
    badge: 'Multi-Track',
  },
  {
    icon: BarChart3,
    title: 'სამართლიანი ვაკანსიის რეიტინგი',
    desc: 'კანდიდატები ლაგდებიან რეალური გამოცდილების, ტექნიკური გასაუბრების შედეგისა და უნარების თანხვედრით — არა „ლამაზი CV შაბლონით“.',
    badge: 'Smart Ranking',
  },
  {
    icon: QrCode,
    title: 'ვერიფიცირებული UnarPass ბმული',
    desc: 'ერთი საჯარო პორტფოლიო ბმული LinkedIn-ისთვის და დამსაქმებლებისთვის — სერტიფიკატები, უნარები და AI შეფასება ერთ სივრცეში.',
    badge: 'Verified',
  },
  {
    icon: Lock,
    title: 'სრული კონტროლი კონფიდენციალურობაზე',
    desc: 'მხოლოდ შენ წყვეტ, იყოს თუ არა შენი CV და შედეგები ხილული კომპანიებისთვის — Opt-in ჩართვა და გამორთვა 1 კლიკით ნებისმიერ დროს.',
    badge: 'Privacy First',
  },
];

const SAMPLE_SCORES = [
  { label: 'ტექნიკური სიღრმე', score: 92, bar: 'bg-[#6C2BFF]' },
  { label: 'პრაქტიკული აზროვნება', score: 88, bar: 'bg-[#00C896]' },
  { label: 'კომუნიკაცია და სიცხადე', score: 90, bar: 'bg-indigo-500' },
  { label: 'არქიტექტურა და პრობლემის გადაჭრა', score: 86, bar: 'bg-fuchsia-500' },
];

const FAQS = [
  {
    q: 'რა ენაზე მიმდინარეობს UnarHire AI გასაუბრება?',
    a: 'გასაუბრება სრულად მიმდინარეობს ქართულ ენაზე (ტექნიკური ტერმინების ბუნებრივი გაგებით). AI გისვამს მიმართულებაზე მორგებულ ტექნიკურ და პრაქტიკულ კითხვებს და აფასებს შენს რეალურ აზროვნებას.',
  },
  {
    q: 'რა ხდება, თუ რამდენიმე მიმართულებით ვცდილობ დასაქმებას (მაგ: UI/UX და React)?',
    a: 'UnarHire-ზე შეგიძლია რამდენიმე კურსსა და მიმართულებაზე გაიარო დამოუკიდებელი AI გასაუბრება. ვაკანსიების რეიტინგში სისტემა ავტომატურად იყენებს კონკრეტულ ვაკანსიასთან ყველაზე შესაბამის შედეგს.',
  },
  {
    q: 'როგორ ითვლება კანდიდატის პოზიცია ვაკანსიის რეიტინგში?',
    a: 'რეიტინგი სამართლიანად აერთიანებს ვაკანსიის მოთხოვნებთან რეალური გამოცდილების შესაბამისობას, ტექნიკური უნარების თანხვედრას, UnarHire AI გასაუბრების ქულას და დამატებით პლიუსად — პლატფორმის ვერიფიცირებულ სერტიფიკატებს.',
  },
  {
    q: 'ჩემი CV და ქულები ყველასთვის ღია იქნება?',
    a: 'არა — ნაგულისხმევად შენი შედეგები პირადია. დამსაქმებლების რეიტინგში გამოჩნდები მხოლოდ მას შემდეგ, რაც თავად ჩართავ „დამსაქმებლებისთვის ჩვენება (Opt-in)“ ღილაკს, რომლის გამორთვაც ნებისმიერ წამს შეგიძლია.',
  },
  {
    q: 'როგორ შეუძლიათ კომპანიებს UnarHire-ით სარგებლობა?',
    a: 'პარტნიორ კომპანიებს აქვთ წვდომა B2B პანელზე, სადაც ვაკანსიის მოთხოვნების მითითებისთანავე იღებენ საუკეთესო, წინასწარ შეფასებული კანდიდატების დალაგებულ სიას CV-სა და UnarPass შეფასებებთან ერთად.',
  },
];

export default function UnarHireLandingPage({
  currentUser,
  setActivePage,
  openAuthModal,
}) {
  const [openFaq, setOpenFaq] = useState(0);

  const handleStartClick = () => {
    if (currentUser) {
      setActivePage('hire');
    } else if (openAuthModal) {
      openAuthModal('register');
    } else {
      setActivePage('register');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginClick = () => {
    if (currentUser) {
      setActivePage('hire');
    } else if (openAuthModal) {
      openAuthModal('login');
    } else {
      setActivePage('login');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-white text-[#0B0719]">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-[#0B0719] text-white pt-28 pb-20 sm:pt-32 sm:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -left-32 w-[480px] h-[480px] rounded-full bg-[#6C2BFF]/25 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -right-24 w-[440px] h-[440px] rounded-full bg-[#00C896]/15 blur-[120px]"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#C4B5FD]">
                <Sparkles className="w-3.5 h-3.5 text-[#00C896]" />
                <span>UnarHire • ქართული AI ინტერვიუ და კარიერული რეიტინგი</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.16] tracking-tight">
                დაამტკიცე შენი ცოდნა{' '}
                <span className="bg-gradient-to-r from-[#A78BFA] via-[#C084FC] to-[#00C896] bg-clip-text text-transparent">
                  ცოცხალ AI გასაუბრებაზე
                </span>{' '}
                და მოხვდი ტოპ ვაკანსიებში
              </h1>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                UnarHire აერთიანებს CV-ს ავტომატურ AI ანალიზს, რეალურ ხმოვან ტექნიკურ გასაუბრებას ქართულ ენაზე,
                ვერიფიცირებულ UnarPass პორტფოლიოს და პარტნიორი კომპანიების ვაკანსიებზე ავტომატურ რეიტინგს.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleStartClick}
                  className="px-6 py-3.5 rounded-2xl bg-[#6C2BFF] hover:bg-[#5B21E6] text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-lg shadow-[#6C2BFF]/30 transition-all cursor-pointer"
                >
                  <span>{currentUser ? 'გადადი UnarHire კაბინეტში' : 'დაიწყე უფასოდ'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {!currentUser && (
                  <button
                    type="button"
                    onClick={handleLoginClick}
                    className="px-5 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-bold transition-all cursor-pointer"
                  >
                    უკვე მაქვს ანგარიში
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setActivePage('business');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-5 py-3.5 rounded-2xl bg-transparent hover:bg-white/10 border border-white/15 text-slate-200 text-sm font-bold inline-flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Building2 className="w-4 h-4 text-[#00C896]" />
                  <span>კომპანიებისთვის</span>
                </button>
              </div>

              {/* Mini Trust Strip */}
              <div className="grid grid-cols-3 gap-5 pt-4 border-t border-white/10 max-w-lg">
                <div>
                  <p className="text-xl sm:text-2xl font-extrabold text-white whitespace-nowrap">100%</p>
                  <p className="text-[11px] text-slate-400 font-medium mt-0.5 leading-snug">ქართული AI ხმოვანი ინტერვიუ</p>
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-extrabold text-[#00C896] whitespace-nowrap">0–100</p>
                  <p className="text-[11px] text-slate-400 font-medium mt-0.5 leading-snug">4-კრიტერიუმიანი შეფასება</p>
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-extrabold text-[#C4B5FD] whitespace-nowrap">Opt-in</p>
                  <p className="text-[11px] text-slate-400 font-medium mt-0.5 leading-snug">კონტროლირებადი ხილვადობა</p>
                </div>
              </div>
            </div>

            {/* Right Visual Preview: UnarPass Scorecard */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-white text-[#0B0719] p-6 shadow-2xl border border-white/15 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#6C2BFF] to-indigo-600 text-white font-extrabold text-lg flex items-center justify-center shadow-md">
                      ნბ
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-extrabold text-base text-[#0B0719]">ნინო ბერიძე</h3>
                        <CheckCircle2 className="w-4 h-4 text-[#00C896]" />
                      </div>
                      <p className="text-xs text-[#464555] font-medium">Frontend Developer • React & TypeScript</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#006C49] text-[11px] font-extrabold">
                      <Award className="w-3.5 h-3.5" />
                      89 / 100
                    </span>
                    <p className="text-[10px] text-[#777587] font-semibold mt-1">UnarPass Verified</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FAFAFB] border border-[#E2E8F0] space-y-2.5">
                  {SAMPLE_SCORES.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-[#464555]">{item.label}</span>
                        <span className="text-[#0B0719]">{item.score}/100</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#E4E4E9] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.bar}`}
                          style={{ width: `${item.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {['React', 'TypeScript', 'REST API', 'Git', '2 წელი გამოცდილება'].map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-full bg-violet-50 border border-violet-200 text-[#6D28D9] text-[10px] font-bold"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="p-3 rounded-2xl bg-[#0B0719] text-white flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[#00C896]/20 text-[#00C896] flex items-center justify-center shrink-0">
                      <Target className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold truncate">#1 თანხვედრა • Junior/Mid React ვაკანსია</p>
                      <p className="text-[10px] text-slate-400 truncate">CV + AI ინტერვიუ დადასტურებულია</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#00C896] text-[#0B0719] text-[10px] font-extrabold shrink-0">
                    94% Match
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW IT WORKS (4 STEPS) */}
      <section className="py-16 sm:py-20 bg-[#FAFAFB] border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-[#6D28D9] text-xs font-extrabold">
              <Zap className="w-3.5 h-3.5" />
              <span>მარტივი 4-ეტაპიანი პროცესი</span>
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B0719]">
              როგორ მუშაობს UnarHire?
            </h2>
            <p className="text-sm text-[#464555]">
              CV-ს ატვირთვიდან დამსაქმებლის ტოპ-რეიტინგში მოხვედრამდე — ყველაფერი ერთ სისტემაში, გამჭვირვალედ.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs hover:shadow-md hover:border-[#7C3AED]/40 transition-all flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${step.accent} text-white flex items-center justify-center shadow-sm`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-2xl font-black text-[#E2E8F0] font-mono">{step.num}</span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-extrabold text-base text-[#0B0719] leading-snug">{step.title}</h3>
                    <p className="text-xs text-[#464555] leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. CORE ADVANTAGES & CAPABILITIES */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#006C49] text-xs font-extrabold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>უპირატესობები და შესაძლებლობები</span>
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0B0719]">
              რით განსხვავდება UnarHire?
            </h2>
            <p className="text-sm text-[#464555]">
              სტანდარტული CV-ების გადაგზავნის ნაცვლად, აჩვენე შენი რეალური ცოდნა და გამოცდილება ობიექტურად.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="p-6 rounded-2xl bg-[#FAFAFB] border border-[#E2E8F0] hover:bg-white hover:border-[#7C3AED]/40 hover:shadow-md transition-all space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-violet-100 text-[#6C2BFF] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[10px] font-bold text-[#464555]">
                      {feat.badge}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-base text-[#0B0719]">{feat.title}</h3>
                  <p className="text-xs text-[#464555] leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. FOR CANDIDATES VS FOR COMPANIES */}
      <section className="py-16 sm:py-20 bg-[#FAFAFB] border-y border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Candidates Card */}
            <div className="p-7 sm:p-8 rounded-3xl bg-white border border-[#E2E8F0] shadow-xs flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-[#6D28D9] text-xs font-extrabold">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>კანდიდატებისა და სტუდენტებისთვის</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-[#0B0719]">
                  მოემზადე რეალური გასაუბრებისთვის და გახდი შესამჩნევი
                </h3>
                <ul className="space-y-3 pt-1">
                  {[
                    'რეალური ტექნიკური გასაუბრების გამოცდილება სტრესის გარეშე, ქართულ ენაზე',
                    'დეტალური AI უკუკავშირი: ზუსტად იცი რა იყო ძლიერი და რა გაქვს გასაუმჯობესებელი',
                    'CV-ს ავტომატური ანალიზი და პერსონალური რეკომენდაცია შესაბამის ვაკანსიებზე',
                    'საჯარო UnarPass ბმული, რომელიც ადასტურებს შენს ცოდნას დამსაქმებლის თვალში',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#464555]">
                      <CheckCircle2 className="w-4 h-4 text-[#00C896] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={handleStartClick}
                className="w-full sm:w-auto self-start px-6 py-3 rounded-xl bg-[#6C2BFF] hover:bg-[#5B21E6] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>{currentUser ? 'გახსენი UnarHire' : 'შექმენი პროფილი უფასოდ'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Companies Card */}
            <div className="p-7 sm:p-8 rounded-3xl bg-[#0B0719] text-white border border-white/10 shadow-xl flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#00C896] text-xs font-extrabold">
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>კომპანიებისა და HR გუნდებისთვის</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white">
                  იპოვე წინასწარ შეფასებული საუკეთესო კანდიდატები წამებში
                </h3>
                <ul className="space-y-3 pt-1">
                  {[
                    'შექმენი ვაკანსია და მომენტალურად მიიღე კანდიდატების სიძლიერის მიხედვით დალაგებული სია',
                    '0 სპამი — ყველა კანდიდატს აქვს AI-ით გაანალიზებული CV და ვერიფიცირებული ტექნიკური ქულა',
                    'დაზოგე ათობით საათი პირველად ტექნიკურ სკრინინგზე და გადადი პირდაპირ ფინალურ გასაუბრებაზე',
                    'სრული წვდომა კანდიდატის CV-ზე, UnarPass პორტფოლიოზე და დასრულებულ სერტიფიკატებზე',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300">
                      <CheckCircle2 className="w-4 h-4 text-[#00C896] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActivePage('corporate-inquiry');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="w-full sm:w-auto self-start px-6 py-3 rounded-xl bg-[#00C896] hover:bg-[#00B386] text-[#0B0719] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>დაგვიკავშირდით პარტნიორობისთვის</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FAQ ACCORDION */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10 space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B0719]">ხშირად დასმული კითხვები</h2>
            <p className="text-sm text-[#464555]">ყველაფერი, რაც უნდა იცოდე UnarHire-ის დაწყებამდე.</p>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-[#E2E8F0] bg-[#FAFAFB] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-white transition-colors"
                  >
                    <span className="font-bold text-sm text-[#0B0719]">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#6C2BFF] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 text-xs sm:text-sm text-[#464555] leading-relaxed bg-white border-t border-[#E2E8F0]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. BOTTOM CTA */}
      <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-5xl mx-auto rounded-3xl bg-gradient-to-br from-[#0B0719] via-[#1B113B] to-[#0B0719] p-8 sm:p-12 text-center text-white space-y-5 shadow-xl">
          <h2 className="text-2xl sm:text-4xl font-extrabold">
            მზად ხარ შენი პირველი AI გასაუბრებისთვის?
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
            დარეგისტრირდი წამებში, ატვირთე შენი CV და შექმენი ვერიფიცირებული UnarPass პროფილი.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleStartClick}
              className="px-7 py-3.5 rounded-2xl bg-[#6C2BFF] hover:bg-[#5B21E6] text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-lg shadow-[#6C2BFF]/30 transition-all cursor-pointer"
            >
              <span>{currentUser ? 'გახსენი UnarHire' : 'დაიწყე უფასოდ'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePage('courses');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-bold transition-all cursor-pointer"
            >
              იხილე კურსები
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
