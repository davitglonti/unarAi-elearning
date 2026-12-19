import React from 'react';
import {
  Zap,
  ShoppingCart,
  ShieldCheck,
  Clock,
  Crown,
  Calculator,
} from 'lucide-react';

export function RevenueModelsComparison({
  referralShare,
  referralPlatformShare,
  organicShare,
  organicPlatformShare,
  subPoolShare,
  subPlatformShare,
  refundBufferDays,
}) {
  return (
    <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F4F4F6] text-unar-teal text-xs font-bold mb-2">
            <Zap className="w-3.5 h-3.5" />
            <span>როგორ გამოიმუშავებთ შემოსავალს UnarAi-ზე</span>
          </div>
          <h3 className="font-poppins font-black text-xl sm:text-2xl text-unar-navy">
            ორი ძირითადი წყარო: პირდაპირი გაყიდვა vs საერთო გამოწერა
          </h3>
          <p className="text-xs sm:text-sm text-unar-gray max-w-2xl mt-1">
            UnarAi-ს პლატფორმაზე თქვენი შემოსავალი გენერირდება ორი დამოუკიდებელი ნაკადით: როდესაც სტუდენტი ყიდულობს თქვენს კურსს ცალკე (რეფერალით ან ორგანულად), ან როდესაც უყურებს მას საერთო გამოწერის (Membership) ფარგლებში.
          </p>
        </div>
        <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
          ადმინ-კონტროლირებადი ტარიფები
        </span>
      </div>

      {/* 2 Comparative Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        
        {/* Card 1: Direct Purchase (Split into 2 Cases) */}
        <div className="rounded-2xl border-2 border-emerald-100 bg-gradient-to-b from-emerald-50/40 to-white p-6 sm:p-7 space-y-5 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-100/40 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
          
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
                  <ShoppingCart className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100/70 px-2.5 py-0.5 rounded-full">
                    მოდელი 1: პირდაპირი გაყიდვა (2 ტიპი)
                  </span>
                  <h4 className="font-poppins font-black text-lg text-unar-navy mt-1">
                    რა ხდება, როცა კურსი გაიყიდა?
                  </h4>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              სტუდენტი ყიდულობს კონკრეტულად თქვენს კურსს და იხდის მის სრულ ფასს. შემოსავალი იყოფა 2 შემთხვევის მიხედვით იმის მიხედვით, თუ საიდან მოვიდა სტუდენტი:
            </p>

            {/* Case A: Instructor Referral Link */}
            <div className="p-4 rounded-xl bg-white border-2 border-emerald-200/80 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-emerald-500 text-white text-[10px] font-black flex items-center justify-center">A</span>
                  <span className="font-bold text-xs text-unar-navy">როცა ლექტორმა მოიყვანა სტუდენტი (რეფერალი)</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black">
                  {referralShare}% / {referralPlatformShare}%
                </span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed pl-7">
                თუ სტუდენტმა კურსი შეიძინა თქვენი პირადი სარეფერალო ბმულით (სოციალური ქსელები, YouTube, პირადი აუდიტორია), <strong>ინსტრუქტორს ერიცხება {referralShare}%</strong>, ხოლო პლატფორმა იტოვებს მხოლოდ {referralPlatformShare}%-ს.
              </p>
              <div className="ml-7 text-[10px] font-semibold text-emerald-800 bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                მაგ: ₾100-იანი კურსიდან → <strong>₾{referralShare} თქვენია</strong>, ₾{referralPlatformShare} პლატფორმის.
              </div>
            </div>

            {/* Case B: Organic Platform Discovery */}
            <div className="p-4 rounded-xl bg-white border-2 border-blue-200/80 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-blue-600 text-white text-[10px] font-black flex items-center justify-center">B</span>
                  <span className="font-bold text-xs text-unar-navy">როცა სტუდენტმა პლატფორმაზე ნახა (ორგანული)</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-black">
                  {organicShare}% / {organicPlatformShare}%
                </span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed pl-7">
                თუ სტუდენტმა კურსი აღმოაჩინა UnarAi-ს მთავარი გვერდიდან, ძიების კატალოგიდან ან რეკლამიდან, <strong>ინსტრუქტორს ერიცხება {organicShare}%</strong>, ხოლო {organicPlatformShare}% ხმარდება რეკლამირებას, SEO-ს და მარკეტინგს.
              </p>
              <div className="ml-7 text-[10px] font-semibold text-blue-800 bg-blue-50 p-2 rounded-lg border border-blue-100">
                მაგ: ₾100-იანი კურსიდან → <strong>₾{organicShare} თქვენია</strong>, ₾{organicPlatformShare} პლატფორმის.
              </div>
            </div>

            {/* Shared Direct Sales Perks */}
            <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-600">
              <div className="flex items-center gap-1.5 p-2 rounded-lg bg-emerald-50/50">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>უვადო (Lifetime) წვდომა</span>
              </div>
              <div className="flex items-center gap-1.5 p-2 rounded-lg bg-emerald-50/50">
                <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{refundBufferDays}-დღიანი ბუფერი</span>
              </div>
            </div>
          </div>

          <div className="mt-4 p-3 rounded-xl bg-[#F4F4F6] border border-slate-200 text-[10px] text-slate-500">
            ⚙️ ორივე პროცენტის ({referralShare}/{referralPlatformShare} და {organicShare}/{organicPlatformShare}) შეცვლა შეუძლია მთავარ ადმინისტრატორს ადმინ პანელიდან.
          </div>
        </div>

        {/* Card 2: Subscription All-Access (With Detailed Arithmetic Example) */}
        <div className="rounded-2xl border-2 border-indigo-100 bg-gradient-to-b from-indigo-50/40 to-white p-6 sm:p-7 space-y-5 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-100/40 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />

          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20 shrink-0">
                  <Crown className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-100/70 px-2.5 py-0.5 rounded-full">
                    მოდელი 2: საერთო გამოწერა
                  </span>
                  <h4 className="font-poppins font-black text-lg text-unar-navy mt-1">
                    რა ხდება, როცა გამოწერით უყურეს?
                  </h4>
                </div>
              </div>
              <span className="text-xs font-black px-2.5 py-1 rounded-full bg-indigo-600 text-white shadow-2xs">
                {subPoolShare}% საინსტრუქტორო ფონდი
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              თითოეული გამომწერის გამოწერის თანხის <strong>{subPoolShare}%</strong> ნაწილდება <strong>მხოლოდ იმ ლექტორებზე, ვისაც კონკრეტულად ამ სტუდენტმა უყურა</strong> — მის მიერ ნაყურები დროის პროპორციით (User-Centric მოდელი).
            </p>

            {/* Concrete Arithmetic Example Box */}
            <div className="p-4 rounded-xl bg-white border-2 border-indigo-200/90 shadow-2xs space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-black text-indigo-950 pb-1 border-b border-indigo-100">
                <Calculator className="w-4 h-4 text-indigo-600" />
                <span>კონკრეტული გასაგები მაგალითი ციფრებით:</span>
              </div>
              
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-indigo-50/70">
                  <span className="text-unar-gray block text-[10px]">1. ერთი გამომწერის გადახდა:</span>
                  <strong className="text-unar-navy">₾29.00 / თვე</strong>
                </div>
                <div className="p-2 rounded-lg bg-indigo-50/70">
                  <span className="text-unar-gray block text-[10px]">2. ლექტორების წილი ({subPoolShare}%):</span>
                  <strong className="text-emerald-700">₾{(29 * subPoolShare / 100).toFixed(2)} ლარი</strong>
                </div>
                <div className="p-2 rounded-lg bg-indigo-50/70">
                  <span className="text-unar-gray block text-[10px]">3. უყურა თქვენს კურსს:</span>
                  <strong className="text-indigo-700">3 საათი (75%)</strong>
                </div>
                <div className="p-2 rounded-lg bg-indigo-50/70">
                  <span className="text-unar-gray block text-[10px]">4. უყურა სხვა ლექტორს:</span>
                  <strong className="text-unar-navy">1 საათი (25%)</strong>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-indigo-600 text-white space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span>თუ მხოლოდ თქვენ გიყურათ, იღებთ:</span>
                  <span className="font-black bg-white/20 px-2 py-0.5 rounded text-[11px]">100% · ₾{(29 * subPoolShare / 100).toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between font-poppins pt-1 border-t border-white/20">
                  <span className="text-xs font-semibold">თუ 2 ლექტორს გიყურათ (3სთ / 1სთ):</span>
                  <span className="text-sm font-black text-amber-300">
                    ₾{((29 * subPoolShare / 100) * 0.75).toFixed(2)} + ₾{((29 * subPoolShare / 100) * 0.25).toFixed(2)}
                  </span>
                </div>
              </div>

              <p className="text-[10px] text-slate-500 leading-relaxed italic">
                💡 სხვა სტუდენტების ბევრი საათი სხვა კურსებზე თქვენი გამომწერის თანხას არ გიკლებთ — ყველა გამომწერის ფული მხოლოდ მის მიერ ნანახ ლექტორებზე იყოფა.
              </p>
            </div>

            {/* Formula String */}
            <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-[11px] font-mono text-indigo-900 text-center">
              თქვენი წილი = Σ [(სტუდენტის წილი × {subPoolShare}%) × (თქვენი დრო ამ სტუდენტთან ÷ სტუდენტის სრული დრო)]
            </div>
          </div>

          <div className="mt-4 p-3 rounded-xl bg-[#F4F4F6] border border-slate-200 text-[10px] text-slate-500">
            ⚙️ საინსტრუქტორო ფონდის პროცენტის ({subPoolShare}%) რეგულირება ასევე შესაძლებელია ადმინ პანელიდან.
          </div>
        </div>

      </div>

      {/* Comparison Summary Table */}
      <div className="overflow-x-auto pt-2">
        <table className="w-full text-left text-xs border border-[#E2E8F0] rounded-2xl overflow-hidden">
          <thead className="bg-[#F4F4F6] text-[11px] font-bold uppercase text-unar-navy border-b border-[#E2E8F0]">
            <tr>
              <th className="px-5 py-3.5">მახასიათებელი</th>
              <th className="px-5 py-3.5 text-emerald-700">🛒 ლექტორის რეფერალი</th>
              <th className="px-5 py-3.5 text-blue-700">🌐 პლატფორმის ორგანული</th>
              <th className="px-5 py-3.5 text-indigo-700">👑 საერთო გამოწერა (Membership)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-slate-700">
            <tr className="hover:bg-[#F4F4F6]/60 transition-colors">
              <td className="px-5 py-3 font-semibold text-unar-navy">სტუდენტის გადახდა</td>
              <td className="px-5 py-3">კურსის ფასი (ერთჯერადი)</td>
              <td className="px-5 py-3">კურსის ფასი (ერთჯერადი)</td>
              <td className="px-5 py-3">თვიური / წლიური აბონემენტი</td>
            </tr>
            <tr className="hover:bg-[#F4F4F6]/60 transition-colors">
              <td className="px-5 py-3 font-semibold text-unar-navy">ინსტრუქტორის წილი</td>
              <td className="px-5 py-3 font-bold text-emerald-600">{referralShare}% (უმაღლესი წილი)</td>
              <td className="px-5 py-3 font-bold text-blue-600">{organicShare}% (პლატფორმის მარკეტინგი)</td>
              <td className="px-5 py-3 font-bold text-indigo-600">{subPoolShare}% ფონდიდან (Watch-Time-ით)</td>
            </tr>
            <tr className="hover:bg-[#F4F4F6]/60 transition-colors">
              <td className="px-5 py-3 font-semibold text-unar-navy">პლატფორმის საკომისიო</td>
              <td className="px-5 py-3 text-slate-600">{referralPlatformShare}%</td>
              <td className="px-5 py-3 text-slate-600">{organicPlatformShare}%</td>
              <td className="px-5 py-3 text-slate-600">{subPlatformShare}%</td>
            </tr>
            <tr className="hover:bg-[#F4F4F6]/60 transition-colors">
              <td className="px-5 py-3 font-semibold text-unar-navy">სტუდენტის წვდომა</td>
              <td className="px-5 py-3">უვადო (Lifetime) წვდომა</td>
              <td className="px-5 py-3">უვადო (Lifetime) წვდომა</td>
              <td className="px-5 py-3">აქტიური გამოწერის პერიოდში</td>
            </tr>
            <tr className="hover:bg-[#F4F4F6]/60 transition-colors">
              <td className="px-5 py-3 font-semibold text-unar-navy">დარიცხვის დრო</td>
              <td className="px-5 py-3">გაყიდვისთანავე ({refundBufferDays}-დღიანი ბუფერი)</td>
              <td className="px-5 py-3">გაყიდვისთანავე ({refundBufferDays}-დღიანი ბუფერი)</td>
              <td className="px-5 py-3">თვის ბოლოს საათების დაჯამებით</td>
            </tr>
            <tr className="hover:bg-[#F4F4F6]/60 transition-colors">
              <td className="px-5 py-3 font-semibold text-unar-navy">სერტიფიკატი</td>
              <td className="px-5 py-3">ოფიციალური QR სერტიფიკატი</td>
              <td className="px-5 py-3">ოფიციალური QR სერტიფიკატი</td>
              <td className="px-5 py-3">ოფიციალური QR სერტიფიკატი</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default RevenueModelsComparison;
