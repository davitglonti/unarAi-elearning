import React, { useState, useEffect } from 'react';
import { useSettings } from '../context/SettingsContext';
import { CourseReviewModal } from '../components/admin/CourseReviewModal';
import { CreateInstructorModal } from '../components/admin/CreateInstructorModal';
import {
  ADMIN_TAB_PATHS,
  getAdminTabFromPath,
  buildAdminSections,
  getActiveTabMeta,
} from '../components/admin/dashboard/adminNavConfig';
import { AdminDashboardShell } from '../components/admin/dashboard/AdminDashboardShell';
import {
  AdminStatusBanners,
  AdminOverviewStatsGrid,
} from '../components/admin/dashboard/AdminOverviewMetrics';
import { AdminTabContent } from '../components/admin/dashboard/AdminTabContent';
import { useAdminDataActions } from '../components/admin/dashboard/useAdminDataActions';
import { useAdminSettingsState } from '../components/admin/dashboard/useAdminSettingsState';

export { CreateInstructorModal };

export default function AdminDashboardPage({ currentUser, setActivePage, setSelectedCourse }) {
  const [activeTab, setActiveTabState] = useState(() =>
    typeof window !== 'undefined' ? getAdminTabFromPath(window.location.pathname) : 'overview'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);

  // Search & Filter states
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [courseSearch, setCourseSearch] = useState('');
  const [courseStatusFilter, setCourseStatusFilter] = useState('ALL');

  // Create Instructor Modal state
  const [isCreateInstructorOpen, setIsCreateInstructorOpen] = useState(false);

  const setActiveTab = (nextTab) => {
    setActiveTabState(nextTab);
    if (typeof window !== 'undefined') {
      const targetPath = ADMIN_TAB_PATHS[nextTab] || '/admin';
      const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
      if (currentPath !== targetPath) {
        window.history.pushState({ page: 'admin-dashboard', adminTab: nextTab, path: targetPath }, '', targetPath);
      }
    }
  };

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname.startsWith('/admin')) {
        setActiveTabState(getAdminTabFromPath(window.location.pathname));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const {
    settings: globalSettings,
    updateSettings: updateGlobalSettings,
    updateHomeContent: updateGlobalHomeContent,
  } = useSettings();

  const {
    stats,
    usersList,
    coursesList,
    ordersList,
    categoriesList,
    corporateInquiriesList,
    setCorporateInquiriesList,
    organizationsList,
    watchTimeOverview,
    securityOverview,
    refreshing,
    loadAdminData,
    categoryModal,
    setCategoryModal,
    categoryForm,
    setCategoryForm,
    savingCategory,
    categorySearch,
    setCategorySearch,
    reviewModalCourse,
    setReviewModalCourse,
    rejectDialogCourse,
    setRejectDialogCourse,
    rejectionFeedback,
    setRejectionFeedback,
    handleOpenReviewModal,
    handleApproveCourse,
    handleConfirmReject,
    handleRoleChange,
    handleDeleteUser,
    handleInstructorCreated,
    handleToggleCoursePublish,
    handleDeleteCourse,
    handleRejectCourseDeletion,
    handleToggleCoursePopular,
    handleOpenCategoryModal,
    handleSaveCategory,
    handleDeleteCategory,
  } = useAdminDataActions({ currentUser, setActionMessage });

  const {
    homeCmsForm,
    savingHomeCms,
    cmsSection,
    setCmsSection,
    handleSaveHomeCms,
    handleResetHomeCms,
    updateNestedCms,
    updateDeepCms,
    updateArrayCms,
    updateBulletCms,
    settingsForm,
    setSettingsForm,
    savingSettings,
    handleSaveSettings,
    bunnyState,
  } = useAdminSettingsState({
    globalSettings,
    updateGlobalSettings,
    updateGlobalHomeContent,
    setActionMessage,
  });

  // Pending courses for moderation
  const pendingCourses = coursesList.filter(c => c.approvalStatus === 'PendingApproval');
  const deletionRequests = coursesList.filter(c => c.deletionRequested);

  // Filtered users (null-safe against incomplete records)
  const filteredUsers = usersList.filter(user => {
    const q = (userSearch || '').toLowerCase();
    const matchesSearch =
      String(user.fullName || '').toLowerCase().includes(q) ||
      String(user.email || '').toLowerCase().includes(q);
    const roleUpper = String(user.role || '').toUpperCase();
    const matchesRole = userRoleFilter === 'ALL'
      ? true
      : userRoleFilter === 'ORG_ADMIN'
      ? Boolean(user.isOrgAdmin)
      : userRoleFilter === 'STUDENT'
      ? (roleUpper === 'STUDENT' && !user.isOrgAdmin)
      : roleUpper === userRoleFilter.toUpperCase();
    return matchesSearch && matchesRole;
  });

  // Filtered courses (null-safe against deleted category/instructor)
  const filteredCourses = coursesList.filter(course => {
    const q = (courseSearch || '').toLowerCase();
    const matchesSearch =
      String(course.title || '').toLowerCase().includes(q) ||
      String(course.instructorName || '').toLowerCase().includes(q) ||
      String(course.categoryName || '').toLowerCase().includes(q);
    const matchesStatus =
      courseStatusFilter === 'ALL' ||
      (courseStatusFilter === 'PENDING' && course.approvalStatus === 'PendingApproval') ||
      (courseStatusFilter === 'APPROVED' && course.approvalStatus === 'Approved') ||
      (courseStatusFilter === 'REJECTED' && course.approvalStatus === 'Rejected');
    return matchesSearch && matchesStatus;
  });

  // Clean 7-Section Information Architecture with Contextual Sub-Tabs
  const pendingReviewTotal = pendingCourses.length + deletionRequests.length;
  const highRiskCount = securityOverview?.summary?.highRiskUsersCount || 0;
  const newInquiriesCount = corporateInquiriesList.filter(i => (i.status || 'New') === 'New').length;
  const pendingRefundsCount = ordersList.filter(o => String(o.refundStatus || '').toLowerCase() === 'pending').length;

  const adminSections = buildAdminSections({
    coursesCount: coursesList.length,
    pendingReviewTotal,
    categoriesCount: categoriesList.length,
    usersCount: usersList.length,
    highRiskCount,
    organizationsCount: organizationsList.length,
    newInquiriesCount,
    corporateInquiriesCount: corporateInquiriesList.length,
    pendingRefundsCount,
    ordersCount: ordersList.length,
    partnersCount: Array.isArray(globalSettings?.partners) ? globalSettings.partners.length : null,
  });

  const currentSection =
    adminSections.find(
      (sec) => sec.defaultTab === activeTab || sec.subTabs.some((st) => st.id === activeTab)
    ) || adminSections[0];

  const activeTabMeta = getActiveTabMeta(activeTab);

  return (
    <>
      <AdminDashboardShell
        adminSections={adminSections}
        currentSection={currentSection}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activeTabMeta={activeTabMeta}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        refreshing={refreshing}
        onRefresh={loadAdminData}
        onOpenCreateInstructor={() => setIsCreateInstructorOpen(true)}
        stats={stats}
        currentUser={currentUser}
      >
        <AdminStatusBanners
          actionMessage={actionMessage}
          setActionMessage={setActionMessage}
          pendingCoursesCount={pendingCourses.length}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />

        {/* Admin 2FA Security Recommendation Banner */}
        {!currentUser?.isTwoFactorEnabled && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-bold text-amber-800">
                უსაფრთხოების რეკომენდაცია: ჩართეთ 2FA ადმინ-ანგარიშზე
              </p>
              <p className="text-xs text-amber-700">
                ორფაქტორიანი ავთენტიფიკაცია (Google Authenticator) დაიცავს ადმინ-პანელს პაროლის გაჟონვის შემთხვევაშიც.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage?.('settings')}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
            >
              2FA-ს ჩართვა →
            </button>
          </div>
        )}

        {/* If on Overview tab, show the 4 Real Metric Stat Cards */}
        {activeTab === 'overview' && (
          <AdminOverviewStatsGrid
            stats={stats}
            ordersList={ordersList}
            pendingCoursesCount={pendingCourses.length}
          />
        )}

        <AdminTabContent
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          currentUser={currentUser}
          setActivePage={setActivePage}
          setSelectedCourse={setSelectedCourse}
          stats={stats}
          ordersList={ordersList}
          watchTimeOverview={watchTimeOverview}
          securityOverview={securityOverview}
          loadAdminData={loadAdminData}
          setActionMessage={setActionMessage}
          pendingCourses={pendingCourses}
          deletionRequests={deletionRequests}
          coursesList={coursesList}
          categoriesList={categoriesList}
          organizationsList={organizationsList}
          corporateInquiriesList={corporateInquiriesList}
          setCorporateInquiriesList={setCorporateInquiriesList}
          usersList={usersList}
          filteredUsers={filteredUsers}
          userSearch={userSearch}
          setUserSearch={setUserSearch}
          userRoleFilter={userRoleFilter}
          setUserRoleFilter={setUserRoleFilter}
          handleRoleChange={handleRoleChange}
          handleDeleteUser={handleDeleteUser}
          onOpenCreateInstructor={() => setIsCreateInstructorOpen(true)}
          courseSearch={courseSearch}
          setCourseSearch={setCourseSearch}
          courseStatusFilter={courseStatusFilter}
          setCourseStatusFilter={setCourseStatusFilter}
          filteredCourses={filteredCourses}
          handleOpenReviewModal={handleOpenReviewModal}
          setRejectDialogCourse={setRejectDialogCourse}
          handleApproveCourse={handleApproveCourse}
          handleToggleCoursePublish={handleToggleCoursePublish}
          handleToggleCoursePopular={handleToggleCoursePopular}
          handleDeleteCourse={handleDeleteCourse}
          handleRejectCourseDeletion={handleRejectCourseDeletion}
          bunnyState={bunnyState}
          categoriesProps={{
            categoriesList,
            categorySearch,
            setCategorySearch,
            handleOpenCategoryModal,
            handleDeleteCategory,
            categoryModal,
            setCategoryModal,
            categoryForm,
            setCategoryForm,
            handleSaveCategory,
            savingCategory,
          }}
          homeCmsProps={{
            homeCmsForm,
            savingHomeCms,
            cmsSection,
            setCmsSection,
            handleSaveHomeCms,
            handleResetHomeCms,
            updateNestedCms,
            updateDeepCms,
            updateArrayCms,
            updateBulletCms,
            setActivePage,
          }}
          settingsProps={{
            settingsForm,
            setSettingsForm,
            handleSaveSettings,
            savingSettings,
          }}
        />
      </AdminDashboardShell>

      {/* Review Modal and Reject Feedback Dialog */}
      <CourseReviewModal
        reviewModalCourse={reviewModalCourse}
        setReviewModalCourse={setReviewModalCourse}
        rejectDialogCourse={rejectDialogCourse}
        setRejectDialogCourse={setRejectDialogCourse}
        rejectionFeedback={rejectionFeedback}
        setRejectionFeedback={setRejectionFeedback}
        handleApproveCourse={handleApproveCourse}
        handleConfirmReject={handleConfirmReject}
      />

      {/* Create Instructor Modal */}
      <CreateInstructorModal
        isOpen={isCreateInstructorOpen}
        onClose={() => setIsCreateInstructorOpen(false)}
        onSuccess={handleInstructorCreated}
      />
    </>
  );
}
