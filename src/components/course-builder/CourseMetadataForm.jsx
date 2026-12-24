import React, { useRef } from 'react';
import {
  FileText, Unlock, Lock, Image as ImageIcon, Loader2, UploadCloud, Gift, Coins
} from 'lucide-react';

export const PRESET_THUMBNAILS = [
  { label: 'ქლაუდი და DevOps', url: '/assets/explore_row_1.webp' },
  { label: 'UI/UX დიზაინი', url: '/assets/explore_row_2.webp' },
  { label: 'ფოტოგრაფია და მედია', url: '/assets/explore_row_3.webp' },
  { label: 'პროგრამირება', url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=600&auto=format&fit=crop&q=80' },
  { label: 'ბიზნესი და ტექნოლოგიები', url: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=600&auto=format&fit=crop&q=80' },
];

export function CourseMetadataForm({
  title,
  setTitle,
  description,
  setDescription,
  categoryId,
  setCategoryId,
  categories,
  level,
  setLevel,
  price,
  setPrice,
  isOpenAccess,
  setIsOpenAccess,
  thumbnailUrl,
  setThumbnailUrl,
  uploadingArtwork,
  handleArtworkUpload,
  validationErrors = {},
}) {
  const lastPaidPriceRef = useRef(
    Number(price) > 0 ? String(price) : '99'
  );
  const parsedPrice = String(price ?? '').trim() === '' ? NaN : Number(price);
  const isFreeCourse = !Number.isNaN(parsedPrice) && parsedPrice === 0;

  const handleSelectFreeMode = () => {
    if (Number(price) > 0) {
      lastPaidPriceRef.current = String(price);
    }
    setPrice('0');
  };

  const handleSelectPaidMode = () => {
    if (isFreeCourse || String(price ?? '').trim() === '') {
      setPrice(lastPaidPriceRef.current || '99');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Basic Info Card (7 cols) */}
      <div className="lg:col-span-7 bg-white p-5 sm:p-7 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-5">
        <h3 className="font-poppins font-bold text-lg text-unar-navy flex items-center gap-2">
          <FileText className="w-4 h-4 text-unar-teal" />
          <span>კურსის ძირითადი მონაცემები</span>
        </h3>

        {/* Title */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-unar-navy uppercase tracking-wider">
            კურსის სათაური <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="მაგ: AWS Cloud არქიტექტურა და DevOps"
            className={`w-full px-4 py-3 rounded-xl border focus:border-unar-teal focus:ring-2 focus:ring-unar-teal/20 outline-none text-sm font-medium transition-all ${
              validationErrors.title ? 'border-rose-400 bg-rose-50/40 ring-2 ring-rose-200' : 'border-[#E2E8F0]'
            }`}
            required
          />
        </div>

        {/* Description */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-unar-navy uppercase tracking-wider">
            მიმოხილვა / აღწერა <span className="text-red-500">*</span>
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="მოკლედ აღწერეთ რას ისწავლიან სტუდენტები ამ კურსში..."
            rows={3}
            required
            className={`w-full px-4 py-3 rounded-xl border focus:border-unar-teal focus:ring-2 focus:ring-unar-teal/20 outline-none text-sm transition-all ${
              validationErrors.description ? 'border-rose-400 bg-rose-50/40 ring-2 ring-rose-200' : 'border-[#E2E8F0]'
            }`}
          />
        </div>

        {/* Category */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-unar-navy uppercase tracking-wider">
            მიმართულება / კატეგორია <span className="text-red-500">*</span>
          </label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
            className={`w-full px-4 py-3 rounded-xl border focus:border-unar-teal focus:ring-2 focus:ring-unar-teal/20 outline-none text-sm font-medium transition-all bg-white ${
              validationErrors.categoryId ? 'border-rose-400 bg-rose-50/40 ring-2 ring-rose-200' : 'border-[#E2E8F0]'
            }`}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            {categories.length === 0 && (
              <option value="">ზოგადი განვითარება</option>
            )}
          </select>
        </div>

        {/* Level */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-unar-navy uppercase tracking-wider">
            სირთულის დონე <span className="text-red-500">*</span>
          </label>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            required
            className={`w-full px-3 py-3 rounded-xl border focus:border-unar-teal outline-none text-xs font-medium transition-all bg-white ${
              validationErrors.level ? 'border-rose-400 bg-rose-50/40 ring-2 ring-rose-200' : 'border-[#E2E8F0]'
            }`}
          >
            <option value="Beginner">დამწყები</option>
            <option value="Intermediate">საშუალო</option>
            <option value="Advanced">პროფესიონალი</option>
            <option value="AllLevels">ყველა დონე</option>
          </select>
        </div>

        {/* Course Pricing Mode: Paid vs Completely Free */}
        <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-unar-navy uppercase tracking-wider flex items-center gap-1.5">
              {isFreeCourse ? (
                <Gift className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Coins className="w-3.5 h-3.5 text-[#7C3AED]" />
              )}
              <span>კურსის ღირებულება <span className="text-red-500">*</span></span>
            </label>
            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full transition-all ${
              isFreeCourse
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-[#F4F4F6] text-[#6D28D9] border border-[#C7C4D8]/60'
            }`}>
              {isFreeCourse ? 'სრულად უფასო' : `ფასიანი • ₾${Number.isFinite(parsedPrice) ? parsedPrice : 0}`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              onClick={handleSelectPaidMode}
              className={`cursor-pointer p-3.5 rounded-2xl border transition-all flex items-start gap-3 text-left ${
                !isFreeCourse
                  ? 'bg-[#F4F4F6]/80 border-[#7C3AED] ring-2 ring-[#7C3AED]/15 shadow-xs'
                  : 'bg-white border-[#E2E8F0] hover:border-gray-300'
              }`}
            >
              <input
                type="radio"
                name="coursePricingMode"
                checked={!isFreeCourse}
                onChange={handleSelectPaidMode}
                className="mt-0.5 text-[#7C3AED] focus:ring-[#7C3AED] cursor-pointer shrink-0"
              />
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-bold text-xs text-unar-navy">
                  <Coins className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                  <span>ფასიანი კურსი</span>
                </div>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  ერთჯერადი შეძენით ან Pro/B2B გამოწერით.
                </p>
              </div>
            </div>

            <div
              onClick={handleSelectFreeMode}
              className={`cursor-pointer p-3.5 rounded-2xl border transition-all flex items-start gap-3 text-left ${
                isFreeCourse
                  ? 'bg-emerald-50/80 border-emerald-400 ring-2 ring-emerald-500/15 shadow-xs'
                  : 'bg-white border-[#E2E8F0] hover:border-gray-300'
              }`}
            >
              <input
                type="radio"
                name="coursePricingMode"
                checked={isFreeCourse}
                onChange={handleSelectFreeMode}
                className="mt-0.5 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
              />
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 font-bold text-xs text-unar-navy">
                  <Gift className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>სრულად უფასო</span>
                </div>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  ხელმისაწვდომია ყველა რეგისტრირებული მომხმარებლისთვის.
                </p>
              </div>
            </div>
          </div>

          {isFreeCourse ? (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-xs text-emerald-900 flex items-start gap-2.5">
              <Gift className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed font-medium">
                ეს კურსი გამოქვეყნდება <strong>უფასო</strong> სტატუსით. ნებისმიერ რეგისტრირებულ მომხმარებელს შეეძლება ერთი კლიკით ჩარიცხვა და ყველა ლექციის ყურება გადახდისა და Pro გამოწერის გარეშე.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-unar-gray uppercase tracking-wider">
                ფასი (₾ GEL) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-xs">₾</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={price}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (Number(next) > 0) lastPaidPriceRef.current = next;
                    setPrice(next);
                  }}
                  required
                  className={`w-full pl-8 pr-3 py-3 rounded-xl border focus:border-unar-teal outline-none text-xs font-bold text-unar-navy transition-all ${
                    validationErrors.price ? 'border-rose-400 bg-rose-50/40 ring-2 ring-rose-200' : 'border-[#E2E8F0]'
                  }`}
                />
              </div>
            </div>
          )}
        </div>

        {/* Course Access Mode */}
        <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-unar-navy uppercase tracking-wider flex items-center gap-1.5">
              {isOpenAccess ? (
                <Unlock className="w-3.5 h-3.5 text-unar-teal" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-amber-500" />
              )}
              <span>მასალებზე წვდომის რეჟიმი <span className="text-red-500">*</span></span>
            </label>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full transition-all ${
              isOpenAccess 
                ? 'bg-[#F4F4F6] text-unar-teal border border-[#C7C4D8]/60' 
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}>
              {isOpenAccess ? 'სრულად ღია' : 'თანმიმდევრული'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Sequential / Gated option */}
            <div
              onClick={() => setIsOpenAccess(false)}
              className={`cursor-pointer p-3.5 rounded-2xl border transition-all flex items-start gap-3 text-left ${
                !isOpenAccess 
                  ? 'bg-amber-50/70 border-amber-300 ring-2 ring-amber-400/20 shadow-xs' 
                  : 'bg-white border-[#E2E8F0] hover:border-gray-300'
              }`}
            >
              <input
                type="radio"
                name="courseAccessMode"
                checked={!isOpenAccess}
                onChange={() => setIsOpenAccess(false)}
                className="mt-0.5 text-amber-500 focus:ring-amber-400 cursor-pointer shrink-0"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-xs text-unar-navy">
                  <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>ეტაპობრივი გავლა</span>
                </div>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  მასალები და ტესტები იხსნება თანმიმდევრულად, გავლის მიხედვით.
                </p>
              </div>
            </div>

            {/* Open Access non-linear option */}
            <div
              onClick={() => setIsOpenAccess(true)}
              className={`cursor-pointer p-3.5 rounded-2xl border transition-all flex items-start gap-3 text-left ${
                isOpenAccess 
                  ? 'bg-[#F4F4F6]/70 border-indigo-400 ring-2 ring-indigo-500/20 shadow-xs' 
                  : 'bg-white border-[#E2E8F0] hover:border-gray-300'
              }`}
            >
              <input
                type="radio"
                name="courseAccessMode"
                checked={isOpenAccess}
                onChange={() => setIsOpenAccess(true)}
                className="mt-0.5 text-[#7C3AED] focus:ring-[#7C3AED] cursor-pointer shrink-0"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-xs text-unar-navy">
                  <Unlock className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                  <span>სრულად ღია კურსი</span>
                </div>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  სტუდენტს შეძენისთანავე შეუძლია ნებისმიერი ლექციის პირდაპირ ნახვა.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Thumbnail Selection (5 cols) */}
      <div className={`lg:col-span-5 bg-white p-5 sm:p-7 rounded-2xl border shadow-xs space-y-4 ${
        validationErrors.thumbnailUrl ? 'border-rose-400 ring-2 ring-rose-200' : 'border-[#E2E8F0]'
      }`}>
        <h3 className="font-poppins font-bold text-lg text-unar-navy flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-unar-teal" />
          <span>კურსის გარეკანი <span className="text-red-500">*</span></span>
        </h3>

        {/* Current Preview */}
        <div className="relative rounded-2xl overflow-hidden aspect-video bg-gray-100 border border-[#E2E8F0] shadow-inner">
          <img
            src={thumbnailUrl || '/assets/explore_row_1.webp'}
            alt="გარეკანის გადახედვა"
            className="w-full h-full object-cover"
          />
        </div>

        {/* Custom Image File Upload Dropzone */}
        <div>
          <label className={`cursor-pointer w-full p-4 rounded-xl border-2 border-dashed transition-all flex flex-col items-center justify-center gap-1.5 text-center ${
            uploadingArtwork
              ? 'bg-amber-50 border-amber-300 pointer-events-none'
              : 'bg-[#F4F4F6]/40 hover:bg-[#F4F4F6] border-[#C7C4D8]/60 hover:border-unar-teal'
          }`}>
            <div className="w-9 h-9 rounded-xl bg-teal-100 text-unar-teal flex items-center justify-center shrink-0">
              {uploadingArtwork ? (
                <Loader2 className="w-5 h-5 animate-spin text-amber-600" />
              ) : (
                <UploadCloud className="w-5 h-5 text-unar-teal" />
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-unar-navy">
                {uploadingArtwork ? 'იტვირთება გარეკანის ფოტო...' : 'ატვირთე საჩვენებელი ფოტო'}
              </p>
              <p className="text-[10px] text-gray-500">
                აირჩიეთ PNG, JPG ან WebP ფაილი (მაქს. 10MB)
              </p>
            </div>
            <input
              type="file"
              accept="image/*"
              disabled={uploadingArtwork}
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  handleArtworkUpload(e.target.files[0]);
                }
              }}
              className="hidden"
            />
          </label>
        </div>

        {/* Presets */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold text-unar-gray uppercase tracking-wider">
            აირჩიეთ მზა სურათი
          </label>
          <div className="grid grid-cols-2 gap-2">
            {PRESET_THUMBNAILS.map((p, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => setThumbnailUrl(p.url)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium text-left truncate border transition-all ${
                  thumbnailUrl === p.url
                    ? 'border-unar-teal bg-unar-teal-light text-unar-teal font-bold'
                    : 'border-[#E2E8F0] hover:border-gray-300 text-unar-navy'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom URL */}
        <div className="space-y-1 pt-1">
          <label className="text-[11px] font-bold text-unar-gray uppercase tracking-wider">
            ან ჩასვით სურათის ბმული (URL) <span className="text-red-500">*</span>
          </label>
          <input
            type="url"
            value={thumbnailUrl}
            onChange={(e) => setThumbnailUrl(e.target.value)}
            placeholder="https://..."
            required
            className={`w-full px-3 py-2 rounded-xl border focus:border-unar-teal outline-none text-xs text-unar-navy transition-all ${
              validationErrors.thumbnailUrl ? 'border-rose-400 bg-rose-50/40' : 'border-[#E2E8F0]'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
export default CourseMetadataForm;
