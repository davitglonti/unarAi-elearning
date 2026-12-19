import React, { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { AdminOverviewTab } from '../AdminOverviewTab';

const AdminApprovalsTab = lazy(() =>
  import('../AdminApprovalsTab').then((m) => ({ default: m.AdminApprovalsTab || m.default }))
);
const AdminUsersTab = lazy(() =>
  import('../AdminUsersTab').then((m) => ({ default: m.AdminUsersTab || m.default }))
);
const AdminCoursesTab = lazy(() =>
  import('../AdminCoursesTab').then((m) => ({ default: m.AdminCoursesTab || m.default }))
);
const AdminOrdersTab = lazy(() =>
  import('../AdminOrdersTab').then((m) => ({ default: m.AdminOrdersTab || m.default }))
);
const AdminBunnyTab = lazy(() =>
  import('../AdminBunnyTab').then((m) => ({ default: m.AdminBunnyTab || m.default }))
);
const AdminSystemTab = lazy(() =>
  import('../AdminSystemTab').then((m) => ({ default: m.AdminSystemTab || m.default }))
);
const AdminSecurityTab = lazy(() =>
  import('../AdminSecurityTab').then((m) => ({ default: m.AdminSecurityTab || m.default }))
);
const AdminCmsSettingsTab = lazy(() => import('../AdminCmsSettingsTab'));
const AdminPagesCmsTab = lazy(() => import('../AdminPagesCmsTab'));
const AdminMembershipCmsTab = lazy(() =>
  import('../AdminMembershipCmsTab').then((m) => ({ default: m.AdminMembershipCmsTab || m.default }))
);
const AdminAiSettingsTab = lazy(() =>
  import('../AdminAiSettingsTab').then((m) => ({ default: m.AdminAiSettingsTab || m.default }))
);
const AdminUnarHireTab = lazy(() =>
  import('../AdminUnarHireTab').then((m) => ({ default: m.AdminUnarHireTab || m.default }))
);
const AdminCorporateInquiriesTab = lazy(() =>
  import('../AdminCorporateInquiriesTab').then((m) => ({ default: m.AdminCorporateInquiriesTab || m.default }))
);
const AdminOrganizationsTab = lazy(() =>
  import('../AdminOrganizationsTab').then((m) => ({ default: m.AdminOrganizationsTab || m.default }))
);
const AdminPartnersTab = lazy(() => import('../AdminPartnersTab'));
const AdminPromoCodesTab = lazy(() =>
  import('../AdminPromoCodesTab').then((m) => ({ default: m.AdminPromoCodesTab || m.default }))
);
const AdminBlogTab = lazy(() =>
  import('../AdminBlogTab').then((m) => ({ default: m.AdminBlogTab || m.default }))
);
const AdminTrustModerationTab = lazy(() =>
  import('../AdminTrustModerationTab').then((m) => ({ default: m.AdminTrustModerationTab || m.default }))
);
const AdminBroadcastTab = lazy(() =>
  import('../AdminBroadcastTab').then((m) => ({ default: m.AdminBroadcastTab || m.default }))
);
const AdminTracksTab = lazy(() =>
  import('../AdminTracksTab').then((m) => ({ default: m.AdminTracksTab || m.default }))
);
const AdminPayoutsTab = lazy(() =>
  import('../AdminPayoutsTab').then((m) => ({ default: m.AdminPayoutsTab || m.default }))
);
const AdminAuditLogTab = lazy(() =>
  import('../AdminAuditLogTab').then((m) => ({ default: m.AdminAuditLogTab || m.default }))
);
const AdminInstructorGuideCmsTab = lazy(() =>
  import('../AdminInstructorGuideCmsTab').then((m) => ({ default: m.AdminInstructorGuideCmsTab || m.default }))
);

function AdminTabFallback() {
  return (
    <div className="bg-white rounded-3xl border border-[#E2E8F0] p-12 flex items-center justify-center gap-3 text-xs font-bold text-[#464555]">
      <Loader2 className="w-4 h-4 animate-spin text-[#6D28D9]" />
      <span>სექცია იტვირთება...</span>
    </div>
  );
}

export function AdminTabContent({
  activeTab,
  setActiveTab,
  currentUser,
  setActivePage,
  setSelectedCourse,
  stats,
  ordersList,
  watchTimeOverview,
  securityOverview,
  loadAdminData,
  setActionMessage,
  pendingCourses,
  deletionRequests,
  coursesList,
  categoriesList,
  organizationsList,
  corporateInquiriesList,
  setCorporateInquiriesList,
  usersList,
  filteredUsers,
  userSearch,
  setUserSearch,
  userRoleFilter,
  setUserRoleFilter,
  handleRoleChange,
  handleDeleteUser,
  onOpenCreateInstructor,
  courseSearch,
  setCourseSearch,
  courseStatusFilter,
  setCourseStatusFilter,
  filteredCourses,
  handleOpenReviewModal,
  setRejectDialogCourse,
  handleApproveCourse,
  handleToggleCoursePublish,
  handleToggleCoursePopular,
  handleDeleteCourse,
  handleRejectCourseDeletion,
  bunnyState,
  categoriesProps,
  homeCmsProps,
  settingsProps,
}) {
  return (
    <>
      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <AdminOverviewTab
          stats={stats}
          ordersList={ordersList}
          watchTimeOverview={watchTimeOverview}
          setActiveTab={setActiveTab}
        />
      )}

      <Suspense fallback={<AdminTabFallback />}>
        {/* Tab 2: Approvals */}
        {activeTab === 'approvals' && (
          <AdminApprovalsTab
            pendingCourses={pendingCourses}
            deletionRequests={deletionRequests}
            handleOpenReviewModal={handleOpenReviewModal}
            setRejectDialogCourse={setRejectDialogCourse}
            handleApproveCourse={handleApproveCourse}
            handleDeleteCourse={handleDeleteCourse}
            handleRejectCourseDeletion={handleRejectCourseDeletion}
          />
        )}

        {/* Tab 3: Users */}
        {activeTab === 'users' && (
          <AdminUsersTab
            userSearch={userSearch}
            setUserSearch={setUserSearch}
            userRoleFilter={userRoleFilter}
            setUserRoleFilter={setUserRoleFilter}
            usersList={usersList}
            filteredUsers={filteredUsers}
            coursesList={coursesList}
            currentUser={currentUser}
            handleRoleChange={handleRoleChange}
            handleDeleteUser={handleDeleteUser}
            onOpenCreateInstructor={onOpenCreateInstructor}
            onRefresh={loadAdminData}
          />
        )}

        {/* Tab 3.2: Security & Anti-Sharing Detector */}
        {activeTab === 'security' && (
          <AdminSecurityTab
            securityOverview={securityOverview}
            onReload={loadAdminData}
            setActionMessage={setActionMessage}
          />
        )}

        {/* Tab 3.5: B2B Organizations */}
        {activeTab === 'organizations' && (
          <AdminOrganizationsTab
            organizations={organizationsList}
            courses={coursesList}
            categories={categoriesList}
            onRefresh={loadAdminData}
            setActionMessage={setActionMessage}
          />
        )}

        {/* Tab 3.6: Corporate Inquiries */}
        {activeTab === 'corporate_inquiries' && (
          <AdminCorporateInquiriesTab
            inquiries={corporateInquiriesList}
            setInquiries={setCorporateInquiriesList}
            onReload={loadAdminData}
            setActionMessage={setActionMessage}
          />
        )}

        {/* Tab 4: Courses */}
        {activeTab === 'courses' && (
          <AdminCoursesTab
            courseSearch={courseSearch}
            setCourseSearch={setCourseSearch}
            courseStatusFilter={courseStatusFilter}
            setCourseStatusFilter={setCourseStatusFilter}
            pendingCourses={pendingCourses}
            filteredCourses={filteredCourses}
            handleOpenReviewModal={handleOpenReviewModal}
            handleToggleCoursePublish={handleToggleCoursePublish}
            handleToggleCoursePopular={handleToggleCoursePopular}
            setSelectedCourse={setSelectedCourse}
            setActivePage={setActivePage}
            handleDeleteCourse={handleDeleteCourse}
            onRefresh={loadAdminData}
            setActionMessage={setActionMessage}
          />
        )}

        {/* Tab 4.1: Career Tracks / Roadmaps */}
        {activeTab === 'tracks' && (
          <AdminTracksTab
            coursesList={coursesList}
            setActionMessage={setActionMessage}
          />
        )}

        {/* Tab 5: Orders */}
        {activeTab === 'orders' && (
          <AdminOrdersTab
            stats={stats}
            ordersList={ordersList}
            onRefresh={loadAdminData}
            setActionMessage={setActionMessage}
          />
        )}

        {/* Tab 5.5: Instructor Payouts */}
        {activeTab === 'payouts' && (
          <AdminPayoutsTab />
        )}

        {/* Tab 6: Bunny Stream CDN */}
        {activeTab === 'bunny' && (
          <AdminBunnyTab {...bunnyState} />
        )}

        {/* Tab 6.5: Admin Audit Log */}
        {activeTab === 'audit_logs' && (
          <AdminAuditLogTab />
        )}

        {/* Tab 7: System Architecture */}
        {activeTab === 'system' && (
          <AdminSystemTab />
        )}

        {/* Tab 8: Membership & Pricing CMS */}
        {activeTab === 'membership_cms' && (
          <AdminMembershipCmsTab setActivePage={setActivePage} />
        )}

        {/* Tab 8.5: UnarHire & Business Pages CMS */}
        {activeTab === 'pages_cms' && (
          <AdminPagesCmsTab />
        )}

        {/* Tab 9: AI Mentor Settings */}
        {activeTab === 'ai_settings' && (
          <AdminAiSettingsTab />
        )}

        {activeTab === 'unarhire' && (
          <AdminUnarHireTab courses={coursesList} />
        )}

        {activeTab === 'partners_cms' && (
          <AdminPartnersTab setActivePage={setActivePage} />
        )}

        {activeTab === 'blog_cms' && (
          <AdminBlogTab setActionMessage={setActionMessage} setActivePage={setActivePage} />
        )}

        {activeTab === 'instructor_guide_cms' && (
          <AdminInstructorGuideCmsTab />
        )}

        {activeTab === 'promo_codes' && (
          <AdminPromoCodesTab setActionMessage={setActionMessage} />
        )}

        {activeTab === 'trust_moderation' && (
          <AdminTrustModerationTab setActionMessage={setActionMessage} setActivePage={setActivePage} />
        )}

        {activeTab === 'broadcast' && (
          <AdminBroadcastTab setActionMessage={setActionMessage} />
        )}

        {/* Tabs: Categories, Home CMS, Achievement Rewards, Branding Settings, Revenue Rules */}
        {['categories', 'home_cms', 'achievement_rewards', 'branding_settings', 'revenue_rules', 'settings'].includes(activeTab) && (
          <AdminCmsSettingsTab
            activeTab={activeTab}
            categoriesProps={categoriesProps}
            homeCmsProps={homeCmsProps}
            settingsProps={settingsProps}
          />
        )}
      </Suspense>
    </>
  );
}
