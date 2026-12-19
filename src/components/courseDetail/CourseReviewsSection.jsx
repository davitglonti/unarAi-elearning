import React from 'react';
import { Star } from 'lucide-react';

const COURSE_REVIEWS = [
  {
    name: 'ნინო ბერიძე',
    rating: 5,
    date: '2 კვირის წინ',
    text: 'ძალიან პრაქტიკული და საინტერესო კურსია. ყველა თემა მარტივად და გასაგებად არის ახსნილი.',
  },
  {
    name: 'გიორგი მაისურაძე',
    rating: 5,
    date: '1 თვის წინ',
    text: 'საუკეთესო ხარისხი, პრაქტიკული დავალებები და ძალიან გამოსადეგი ტესტები.',
  },
];

export default function CourseReviewsSection({ liveCourseLessonStats }) {
  return (
    <div className="bg-white p-5 sm:p-8 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-lg sm:text-xl text-[#0B0719]">სტუდენტების შეფასებები</h3>
        {liveCourseLessonStats.ratingsCount > 0 && (
          <span className="text-xs font-bold text-[#006C49] bg-emerald-50 px-2.5 py-1 rounded-full">
            ★ {liveCourseLessonStats.averageRating.toFixed(1)} საშუალო
          </span>
        )}
      </div>
      <div className="space-y-4">
        {COURSE_REVIEWS.map((r, i) => (
          <div
            key={i}
            className="border-b border-[#E2E8F0] last:border-b-0 pb-4 last:pb-0 space-y-1"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#0B0719] text-sm">{r.name}</span>
              <span className="text-xs text-[#777587]">{r.date}</span>
            </div>
            <div className="flex text-amber-500">
              {[...Array(r.rating)].map((_, s) => (
                <Star key={s} className="w-3.5 h-3.5 fill-amber-500" />
              ))}
            </div>
            <p className="text-[#464555] text-xs sm:text-sm pt-1 leading-relaxed">{r.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
