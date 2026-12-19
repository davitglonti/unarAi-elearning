import React from 'react';
import {
  Users,
  Server,
  CheckCircle,
  BookOpen,
  DollarSign,
  AlertCircle,
  X,
  ArrowUpRight,
  Bell,
} from 'lucide-react';

export function AdminStatusBanners({
  actionMessage,
  setActionMessage,
  pendingCoursesCount,
  activeTab,
  setActiveTab,
}) {
  return (
    <>
      {/* Action Alert Banner */}
      {actionMessage && (
        <div className={`p-4 rounded-2xl flex items-center justify-between border ${
          actionMessage.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
            : 'bg-red-50 text-red-800 border-red-200'
        }`}>
          <div className="flex items-center gap-3 text-sm font-semibold">
            {actionMessage.type === 'success' ? <CheckCircle className="w-5 h-5 text-emerald-600" /> : <AlertCircle className="w-5 h-5 text-red-600" />}
            <span>{actionMessage.text}</span>
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pending Courses Approval Alert Notification (when not already on approvals tab) */}
      {pendingCoursesCount > 0 && activeTab !== 'approvals' && (
        <div className="p-5 sm:p-6 bg-gradient-to-r from-amber-500 to-orange-500 rounded-[24px] text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-300">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Bell className="w-6 h-6 text-white animate-bounce" />
            </div>
            <div>
              <h3 className="font-poppins font-black text-lg">
                {pendingCoursesCount} კურსი ელოდება განხილვას და ვერიფიკაციას
              </h3>
              <p className="text-xs text-white/90">
                ინსტრუქტორებმა წარადგინეს ახალი პროგრამები. შეამოწმეთ სილაბუსი და დაამტკიცეთ გამოსაქვეყნებლად.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setActiveTab('approvals');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-6 py-2.5 rounded-full font-bold text-xs bg-white text-orange-600 hover:bg-orange-50 transition-all shadow-md shrink-0 flex items-center gap-2"
          >
            <span>განხილვა ახლავე</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}

export function AdminOverviewStatsGrid({ stats, ordersList, pendingCoursesCount }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-5">
      <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-[24px] border border-[#E2E8F0] shadow-sm flex items-center gap-3.5 sm:gap-4 min-w-0">
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0">
          <Users className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] sm:text-xs font-semibold text-unar-gray uppercase tracking-wider">სულ მომხმარებელი</p>
          <h3 className="font-poppins font-black text-xl sm:text-2xl text-unar-navy">
            {stats ? stats.totalUsers : <span className="animate-pulse">...</span>}
          </h3>
          <p className="text-[11px] text-indigo-600 font-medium break-words">
            {stats ? `${stats.proSubscribers} Pro წევრი • ${stats.totalOrganizations || 0} ორგანიზაცია (${stats.organizationStudentsCount || 0} სტუდენტი)` : ''}
          </p>
        </div>
      </div>

      <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-[24px] border border-[#E2E8F0] shadow-sm flex items-center gap-3.5 sm:gap-4 min-w-0">
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
          <DollarSign className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] sm:text-xs font-semibold text-unar-gray uppercase tracking-wider">მთლიანი შემოსავალი</p>
          <h3 className="font-poppins font-black text-xl sm:text-2xl text-emerald-600">
            {stats ? `₾${Number(stats.totalRevenue).toLocaleString()}` : <span className="animate-pulse">...</span>}
          </h3>
          <p className="text-[11px] text-unar-gray font-medium break-words">
            {stats ? `${ordersList.filter(o => String(o.paymentStatus).toLowerCase() === 'paid').length} დადასტურებული ტრანზაქცია` : ''}
          </p>
        </div>
      </div>

      <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-[24px] border border-[#E2E8F0] shadow-sm flex items-center gap-3.5 sm:gap-4 min-w-0">
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#F4F4F6] flex items-center justify-center text-unar-teal shrink-0">
          <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] sm:text-xs font-semibold text-unar-gray uppercase tracking-wider">კატალოგი და რიგი</p>
          <h3 className="font-poppins font-black text-xl sm:text-2xl text-unar-navy">
            {stats ? `${stats.publishedCourses} აქტიური` : <span className="animate-pulse">...</span>}
          </h3>
          <p className="text-[11px] text-amber-600 font-bold">
            {stats ? `${pendingCoursesCount} მოლოდინში` : ''}
          </p>
        </div>
      </div>

      <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-[24px] border border-[#E2E8F0] shadow-sm flex items-center gap-3.5 sm:gap-4 min-w-0">
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-purple-50 flex items-center justify-center text-purple-600 shrink-0">
          <Server className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] sm:text-xs font-semibold text-unar-gray uppercase tracking-wider">სერვერის სტატუსი</p>
          <h3 className="font-poppins font-black text-base sm:text-lg text-emerald-600 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
            <span>აქტიური (200 OK)</span>
          </h3>
          <p className="text-[11px] text-unar-gray font-medium truncate">
            {stats?.dbEngine || 'SQLite'}
          </p>
        </div>
      </div>
    </div>
  );
}
