import React from 'react';
import { FileText, Sparkles } from 'lucide-react';

export function PayoutRulesPanel({
  referralShare,
  referralPlatformShare,
  organicShare,
  organicPlatformShare,
  payoutScheduleDays,
  minPayoutThreshold,
  refundBufferDays,
}) {
  return (
    <div className="lg:col-span-7 space-y-6">
      <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-[#E2E8F0]">
          <div className="w-10 h-10 rounded-xl bg-[#F4F4F6] text-unar-teal flex items-center justify-center font-bold">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-poppins font-bold text-xl text-unar-navy">
              ანაზღაურებისა და თანხის გაყოფის წესები
            </h3>
            <p className="text-xs text-unar-gray">
              გაეცანით დეტალურ წესებსა და პირობებს ინსტრუქტორების ფინანსურ ანგარიშსწორებასთან დაკავშირებით.
            </p>
          </div>
        </div>

        {/* Rule 1: Revenue Share */}
        <div className="p-5 rounded-2xl bg-[#F4F4F6] border border-slate-100 space-y-2">
          <div className="flex items-center gap-2 text-unar-navy font-bold text-sm">
            <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 text-xs flex items-center justify-center font-black">1</span>
            <span>თანხის გაყოფის მოდელი — {referralShare}% რეფერალი / {organicShare}% ორგანული გაყიდვა</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed pl-8">
            UnarAi-ს პლატფორმაზე მოქმედებს მოქნილი და სამართლიანი წილი: როდესაც ინსტრუქტორს მოჰყავს სტუდენტი პირადი რეფერალური ბმულით, ის იღებს <strong>{referralShare}%-ს</strong> (პლატფორმის საკომისიო {referralPlatformShare}%). ხოლო როდესაც სტუდენტი კურსს პლატფორმაზე პოულობს ორგანულად, ინსტრუქტორი იღებს <strong>{organicShare}%-ს</strong> (პლატფორმის წილი {organicPlatformShare}%, რაც ფარავს რეკლამას, SEO-სა და მარკეტინგს).
          </p>
        </div>

        {/* Rule 2: Schedule & Dates */}
        <div className="p-5 rounded-2xl bg-[#F4F4F6] border border-slate-100 space-y-2">
          <div className="flex items-center gap-2 text-unar-navy font-bold text-sm">
            <span className="w-6 h-6 rounded-lg bg-teal-100 text-teal-700 text-xs flex items-center justify-center font-black">2</span>
            <span>ჩარიცხვის გრაფიკი — ყოველი თვის {payoutScheduleDays} რიცხვამდე</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed pl-8">
            გამომუშავებული თანხის ანგარიშსწორება ხდება ყოველთვიურ რეჟიმში. წინა თვეში დაგროვილი თანხა ავტომატურად იანგარიშება თვის ბოლო კალენდარულ დღეს და <strong>ირიცხება მომდევნო თვის {payoutScheduleDays} რიცხვამდე</strong> თქვენ მიერ მითითებულ საბანკო IBAN ანგარიშზე.
          </p>
        </div>

        {/* Rule 3: Minimum Payout & Threshold */}
        <div className="p-5 rounded-2xl bg-[#F4F4F6] border border-slate-100 space-y-2">
          <div className="flex items-center gap-2 text-unar-navy font-bold text-sm">
            <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 text-xs flex items-center justify-center font-black">3</span>
            <span>მინიმალური განაღდების ზღვარი — ₾{minPayoutThreshold}</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed pl-8">
            თანხის გადარიცხვისთვის მინიმალური ზღვარი შეადგენს <strong>₾{minPayoutThreshold} (ორმოცდაათ ლარს)</strong>. თუ მიმდინარე თვეში თქვენი წილი {minPayoutThreshold} ლარზე ნაკლებია, თანხა არ იკარგება — ის ავტომატურად გადადის შემდეგ თვეზე და დაემატება მომდევნო გაყიდვებს.
          </p>
        </div>

        {/* Rule 4: 14-Day Refund Buffer */}
        <div className="p-5 rounded-2xl bg-[#F4F4F6] border border-slate-100 space-y-2">
          <div className="flex items-center gap-2 text-unar-navy font-bold text-sm">
            <span className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-700 text-xs flex items-center justify-center font-black">4</span>
            <span>თანხის დაბრუნების (Refund) {refundBufferDays}-დღიანი უსაფრთხოების ბუფერი</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed pl-8">
            მომხმარებელთა უფლებების დაცვის კანონმდებლობისა და პლატფორმის წესების თანახმად, სტუდენტს აქვს უფლება მოითხოვოს თანხის დაბრუნება შეძენიდან {refundBufferDays} დღის განმავლობაში, თუ მას გავლილი აქვს კურსის 20%-ზე ნაკლები, არ ჩამოუტვირთავს მასალები, არ ჩაუბარებია ტესტი და არ გაცემულა სერტიფიკატი. ამიტომ ახალი გაყიდვები გადის {refundBufferDays}-დღიან საგარანტიო პერიოდს (ან იხსნება ვადაზე ადრე, მოხმარების დადასტურებისთანავე).
          </p>
        </div>

        {/* Rule 5: Taxes & Compliance */}
        <div className="p-5 rounded-2xl bg-[#F4F4F6] border border-slate-100 space-y-2">
          <div className="flex items-center gap-2 text-unar-navy font-bold text-sm">
            <span className="w-6 h-6 rounded-lg bg-purple-100 text-purple-700 text-xs flex items-center justify-center font-black">5</span>
            <span>საგადასახადო ვალდებულებები და ინვოისირება</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed pl-8">
            ინსტრუქტორთან ანგარიშსწორება ხდება საქართველოს საგადასახადო კოდექსის შესაბამისად. ინსტრუქტორს შეუძლია მიიღოს ანაზღაურება როგორც ფიზიკურმა პირმა, ინდივიდუალურმა მეწარმემ (1%-იანი მცირე ბიზნესის სტატუსით), ან იურიდიულმა პირმა (შპს). მოთხოვნის შემთხვევაში UnarAi გასცემს ოფიციალურ შედარების აქტს.
          </p>
        </div>

      </div>

      {/* How It Works - 4 Step Visual Workflow */}
      <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-[#E2E8F0] shadow-sm">
        <h4 className="font-poppins font-bold text-base text-unar-navy mb-4 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-unar-teal" />
          <span>როგორ მუშაობს პროცესი ნაბიჯ-ნაბიჯ:</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-[#F4F4F6] border border-slate-100 text-center space-y-1">
            <div className="w-8 h-8 rounded-full bg-teal-100 text-unar-teal font-black text-xs flex items-center justify-center mx-auto">1</div>
            <p className="text-xs font-bold text-unar-navy mt-1">კურსის გაყიდვა</p>
            <p className="text-[11px] text-unar-gray">სტუდენტი ყიდულობს თქვენს კურსს პლატფორმაზე.</p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F4F6] border border-slate-100 text-center space-y-1">
            <div className="w-8 h-8 rounded-full bg-teal-100 text-unar-teal font-black text-xs flex items-center justify-center mx-auto">2</div>
            <p className="text-xs font-bold text-unar-navy mt-1">80% დარიცხვა</p>
            <p className="text-[11px] text-unar-gray">თანხის 80% მომენტალურად აღირიცხება თქვენს ბალანსზე.</p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F4F6] border border-slate-100 text-center space-y-1">
            <div className="w-8 h-8 rounded-full bg-teal-100 text-unar-teal font-black text-xs flex items-center justify-center mx-auto">3</div>
            <p className="text-xs font-bold text-unar-navy mt-1">თვის ბოლო რეესტრი</p>
            <p className="text-[11px] text-unar-gray">თვის ბოლო დღეს ავტომატურად ჯამდება თვის ბალანსი.</p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F4F6] border border-slate-100 text-center space-y-1">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 font-black text-xs flex items-center justify-center mx-auto">4</div>
            <p className="text-xs font-bold text-emerald-700 mt-1">IBAN ჩარიცხვა</p>
            <p className="text-[11px] text-unar-gray">5-10 რიცხვში თანხა ირიცხება თქვენს საბანკო ანგარიშზე.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PayoutRulesPanel;
