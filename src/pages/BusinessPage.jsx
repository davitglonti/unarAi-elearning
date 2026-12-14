import React from 'react';
import {
  Briefcase, Building2, Users, Sparkles, CheckCircle2, ArrowRight,
  BarChart3, ShieldCheck, FileText, Repeat, Bot, Award, Layers,
  Calendar, Compass
} from 'lucide-react';
import { UnarFox } from '../components/UnarFox';

const BENEFITS = [
  {
    icon: Layers,
    title: 'სრული წვდომა კურსების კატალოგზე',
    description:
      'IT და პროგრამირება, UI/UX დიზაინი, მონაცემთა ანალიზი, ბიზნეს მენეჯმენტი და ციფრული მარკეტინგი — ყველაფერი ერთ კორპორატიულ სივრცეში.',
    accent: 'text-[#6D28D9] bg-[#F4F4F6]',
  },
  {
    icon: Bot,
    title: 'ჩაშენებული AI სასწავლო სტუდია 24/7',
    description:
      'გუნდის თითოეული წევრი იღებს პერსონალურ AI მენტორს: ვიდეოს ნებისმიერ წამზე ახსნა, კონსპექტები, პრაქტიკული პროექტები და ფლეშბარათები.',
    accent: 'text-[#006C49] bg-emerald-50',
  },
  {
    icon: Repeat,
    title: 'მოქნილი ადგილების (Seats) მართვა',
    description:
      'იყიდე გუნდისთვის საჭირო რაოდენობის ლიცენზია და საჭიროებისამებრ გადაანაწილე ადგილები თანამშრომლებს შორის ზედმეტი ბიუროკრატიის გარეშე.',
    accent: 'text-[#6D28D9] bg-[#F4F4F6]',
  },
  {
    icon: BarChart3,
    title: 'HR და მენეჯერის ლაივ ანალიტიკა',
    description:
      'აკონტროლე დასწრება, გავლილი მოდულები, ტესტების ქულები და თითოეული თანამშრომლის პროგრესი კომპანიის ცენტრალიზებული პანელიდან.',
    accent: 'text-[#006C49] bg-emerald-50',
  },
  {
    icon: Award,
    title: 'QR-ვერიფიცირებული სერტიფიკატები',
    description:
      'კურსისა და ფინალური გამოცდის დასრულების შემდეგ გაიცემა უნიკალური ID-ით დაცული სერტიფიკატი LinkedIn-ისა და შიდა HR შეფასებისთვის.',
    accent: 'text-[#6D28D9] bg-[#F4F4F6]',
  },
  {
    icon: FileText,
    title: 'ინვოისი, ხელშეკრულება და მხარდაჭერა',
    description:
      'ოფიციალური უნაღდო ანგარიშსწორება, დოკუმენტაცია და პერსონალური კონსულტანტი კურსებისა და სასწავლო ბილიკების შერჩევაში.',
    accent: 'text-[#006C49] bg-emerald-50',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'მოთხოვნის გაგზავნა და გეგმის შერჩევა',
    description: 'გაგზავნე მოკლე ფორმა გუნდის ზომითა და სასურველი მიმართულებებით — მიიღებ ინდივიდუალურ შეთავაზებას.',
  },
  {
    icon: Building2,
    step: '02',
    title: 'ორგანიზაციის კაბინეტის გააქტიურება',
    description: 'იხსნება კომპანიის HR პანელი, სადაც ჩანს აქტიური ადგილები (Seats) და ხელმისაწვდომი კურსები.',
  },
  {
    step: '03',
    title: 'თანამშრომლების მოწვევა 1 კლიკით',
    description: 'გაგზავნე მოწვევები ელ-ფოსტაზე — თანამშრომელი შედის პლატფორმაზე და მყისიერად იწყებს სწავლას B2B სტატუსით.',
  },
  {
    step: '04',
    title: 'პროგრესის მონიტორინგი და შედეგები',
    description: 'ადევნე თვალი გუნდის განვითარებას, საგამოცდო შედეგებსა და მიღებულ სერტიფიკატებს ერთ სივრცეში.',
  },
];

const PACKAGES = [
  {
    name: 'Team Starter',
    seats: '5 – 19 ადგილი',
    badge: 'მცირე გუნდებისთვის',
    highlight: false,
    features: [
      'სრული წვდომა არჩეულ კატეგორიებზე ან კატალოგზე',
      'AI მენტორი, კონსპექტები და ფლეშბარათები',
      'თანამშრომლების მოწვევა ელ-ფოსტით',
      'QR-ვერიფიცირებული სერტიფიკატები',
    ],
  },
  {
    name: 'Business Growth',
    seats: '20 – 99 ადგილი',
    badge: 'ყველაზე პოპულარული',
    highlight: true,
    features: [
      'შეუზღუდავი წვდომა მთელ კატალოგზე',
      'HR ანალიტიკის დაშბორდი და პროგრეს-რეპორტები',
      'ადგილების (Seats) როტაცია გუნდის წევრებს შორის',
      'ინვოისით გადახდა და პერსონალური მენეჯერი',
    ],
  },
  {
    name: 'Enterprise',
    seats: '100+ ადგილი',
    badge: 'დიდი კომპანიებისთვის',
    highlight: false,
    features: [
      'ინდივიდუალური კორპორატიული ტარიფი',
      'კომპანიაზე მორგებული სასწავლო ტრეკები',
      'მრავალი HR ადმინისტრატორი (OrgAdmin)',
      'პრიორიტეტული მხარდაჭერა და SLA',
    ],
  },
];

export default function BusinessPage({ setActivePage, currentUser }) {
  const goTo = (page) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-[#0B0719] pt-24 pb-20">
      {/* HERO SECTION */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-8 lg:py-14">
        <div className="bg-[#0B0719] text-white rounded-3xl p-7 sm:p-10 lg:p-14 shadow-2xl border border-white/10 relative overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="absolute -top-24 -right-24 w-96 h-96 bg-[#7C3AED]/25 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-[#00C896]/15 rounded-full blur-3xl pointer-events-none" />

          <div className="lg:col-span-7 space-y-5 relative z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-emerald-300 text-xs font-bold">
              <Briefcase className="w-3.5 h-3.5" />
              <span>UnarAi Business · კორპორატიული სწავლება</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight text-white">
              განავითარე შენი გუნდი პრაქტიკული კურსებით და{' '}
              <span className="text-violet-300">AI სასწავლო სტუდიით</span>
            </h1>

            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-2xl">
              ერთიანი კორპორატიული სივრცე კომპანიებისთვის — მოქნილი ადგილების მართვა, 24/7 AI მენტორი ყველა თანამშრომლისთვის, HR პროგრეს-ანალიტიკა და ვერიფიცირებული სერტიფიკატები.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => goTo('corporate-inquiry')}
                className="px-7 py-3.5 rounded-xl bg-white hover:bg-zinc-100 text-[#0B0719] text-[13px] font-bold shadow-lg flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[#6D28D9]" />
                <span>მოითხოვე შეთავაზება / დემო</span>
              </button>

              {currentUser?.isOrgAdmin ? (
                <button
                  type="button"
                  onClick={() => goTo('company-dashboard')}
                  className="px-6 py-3.5 rounded-xl bg-[#6D28D9] hover:bg-[#7C3AED] text-white text-[13px] font-bold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Building2 className="w-4 h-4" />
                  <span>კომპანიის პანელი</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goTo('courses')}
                  className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[13px] font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  <span>კურსების კატალოგი</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Live HR Preview Card */}
          <div className="lg:col-span-5 relative z-10">
            <div className="bg-white text-[#0B0719] rounded-2xl p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0B0719] text-white flex items-center justify-center font-bold text-xs">
                    B2B
                  </div>
                  <div>
                    <div className="text-sm font-bold">კომპანიის HR პანელი</div>
                    <div className="text-[11px] text-[#777587]">გუნდის სწავლის მონიტორინგი</div>
                  </div>
                </div>
                <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-50 text-[#006C49] border border-emerald-200 font-bold">
                  18 / 20 ადგილი
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs text-[#464555] mb-1">
                    <span className="font-semibold">UI/UX დიზაინის ტრეკი</span>
                    <span className="font-bold text-[#6D28D9]">84%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#EEEEF2] overflow-hidden">
                    <div className="h-full bg-[#6D28D9] rounded-full w-[84%]" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-[#464555] mb-1">
                    <span className="font-semibold">პროგრამირება და AI</span>
                    <span className="font-bold text-[#006C49]">71%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#EEEEF2] overflow-hidden">
                    <div className="h-full bg-[#006C49] rounded-full w-[71%]" />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0]">
                  <div className="text-base font-extrabold text-[#0B0719]">24/7</div>
                  <div className="text-[10px] text-[#777587] font-semibold">AI მენტორი</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0]">
                  <div className="text-base font-extrabold text-[#6D28D9]">1 კლიკი</div>
                  <div className="text-[10px] text-[#777587] font-semibold">Seats როტაცია</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0]">
                  <div className="text-base font-extrabold text-[#006C49]">QR ID</div>
                  <div className="text-[10px] text-[#777587] font-semibold">სერტიფიკატი</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WHAT COMPANIES GET */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12">
        <div className="max-w-2xl mb-10">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#6D28D9]">
            კორპორატიული უპირატესობები
          </span>
          <h2 className="text-2xl sm:text-4xl font-bold text-[#0B0719] mt-1">
            რას მიიღებს შენი კომპანია UnarAi Business-ით
          </h2>
          <p className="text-sm sm:text-base text-[#464555] mt-2">
            ყველა ინსტრუმენტი, რაც თანამშრომლების სწრაფი გადამზადებისა და შედეგების გაზომვისთვის გჭირდებათ.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {BENEFITS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-2xs hover:shadow-lg transition-all space-y-3"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${item.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-[#0B0719]">{item.title}</h3>
                <p className="text-xs sm:text-sm text-[#464555] leading-relaxed">{item.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12">
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-[#E2E8F0] shadow-xs space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#006C49]">
                მარტივი ინტეგრაცია
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B0719] mt-1">
                როგორ მუშაობს ჩართვა (4 ნაბიჯში)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => goTo('corporate-inquiry')}
              className="self-start md:self-auto px-5 py-2.5 rounded-xl bg-[#F4F4F6] hover:bg-[#6D28D9] text-[#6D28D9] hover:text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>დაწყება ახლავე</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_IT_WORKS.map((step) => (
              <div
                key={step.step}
                className="rounded-2xl bg-[#FAFAFB] border border-[#E2E8F0] p-5 space-y-3"
              >
                <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-[#6D28D9] text-white font-mono text-xs font-extrabold">
                  {step.step}
                </span>
                <h3 className="text-sm sm:text-base font-bold text-[#0B0719]">{step.title}</h3>
                <p className="text-xs text-[#464555] leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PACKAGES */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12">
        <div className="text-center max-w-xl mx-auto mb-10">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#6D28D9]">
            მოქნილი ტარიფები
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0B0719] mt-1">
            აირჩიე გუნდის ზომაზე მორგებული პაკეტი
          </h2>
          <p className="text-xs sm:text-sm text-[#464555] mt-2">
            ფასი ითვლება საჭირო ადგილების რაოდენობისა და არჩეული კურსების მიხედვით.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {PACKAGES.map((pkg) => (
            <div
              key={pkg.name}
              className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6 ${
                pkg.highlight
                  ? 'bg-[#0B0719] text-white border border-white/10 shadow-2xl ring-2 ring-[#7C3AED]'
                  : 'bg-white text-[#0B0719] border border-[#E2E8F0] shadow-xs'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                      pkg.highlight ? 'bg-[#7C3AED] text-white' : 'bg-[#F4F4F6] text-[#6D28D9]'
                    }`}
                  >
                    {pkg.badge}
                  </span>
                  <span className={`text-xs font-bold ${pkg.highlight ? 'text-emerald-300' : 'text-[#006C49]'}`}>
                    {pkg.seats}
                  </span>
                </div>

                <h3 className="text-2xl font-bold">{pkg.name}</h3>

                <div className="space-y-2.5 pt-2">
                  {pkg.features.map((feat) => (
                    <div key={feat} className="flex items-start gap-2.5 text-xs sm:text-sm">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          pkg.highlight ? 'text-emerald-400' : 'text-[#006C49]'
                        }`}
                      />
                      <span className={pkg.highlight ? 'text-zinc-200' : 'text-[#464555]'}>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => goTo('corporate-inquiry')}
                className={`w-full py-3.5 rounded-xl text-xs sm:text-[13px] font-bold transition-colors cursor-pointer ${
                  pkg.highlight
                    ? 'bg-white hover:bg-zinc-100 text-[#0B0719]'
                    : 'bg-[#6D28D9] hover:bg-[#5B1DF0] text-white'
                }`}
              >
                შეთავაზების მოთხოვნა →
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* BOTTOM CTA WITH UNARFOX */}
      <section className="max-w-[1440px] mx-auto px-6 lg:px-12 pt-6">
        <div className="bg-gradient-to-br from-[#0B0719] via-[#1C123B] to-[#4C1D95] text-white rounded-3xl p-8 sm:p-12 shadow-2xl border border-white/10 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            <UnarFox
              variant="mentor"
              size={128}
              className="shrink-0 max-sm:!w-[92px] max-sm:!h-[92px]"
            />
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <ShieldCheck className="w-4 h-4" />
                <span>პერსონალური B2B კონსულტაცია</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold">
                მზად ხარ გუნდისთვის UnarAi Business-ის ჩასართავად?
              </h2>
              <p className="text-xs sm:text-sm text-zinc-300">
                შეავსე მოთხოვნა 1 წუთში და ჩვენი გუნდი მოგიმზადებს ინდივიდუალურ პირობებსა და დემოს.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => goTo('corporate-inquiry')}
              className="px-7 py-3.5 rounded-xl bg-white hover:bg-zinc-100 text-[#0B0719] text-[13px] font-bold shadow-lg cursor-pointer"
            >
              შეთავაზების მოთხოვნა
            </button>
            <button
              type="button"
              onClick={() => goTo('partners')}
              className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[13px] font-semibold cursor-pointer"
            >
              პარტნიორები
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
