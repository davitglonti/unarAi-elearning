import React, { lazy, Suspense } from 'react';
import { api } from '../services/api';
import { UnarFox } from './UnarFox';

// Route-level code-splitting (TSK-017)
const LandingPage = lazy(() => import('../pages/LandingPage'));
const CoursesPage = lazy(() => import('../pages/CoursesPage'));
const CourseDetailPage = lazy(() => import('../pages/CourseDetailPage'));
const TracksPage = lazy(() => import('../pages/TracksPage'));
const TrackDetailPage = lazy(() => import('../pages/TrackDetailPage'));
const BlogPage = lazy(() => import('../pages/BlogPage'));
const BlogDetailPage = lazy(() => import('../pages/BlogDetailPage'));
const MembershipPage = lazy(() => import('../pages/MembershipPage'));
const CheckoutPage = lazy(() => import('../pages/CheckoutPage'));
const StudentDashboardPage = lazy(() => import('../pages/StudentDashboardPage'));
const AchievementsPage = lazy(() => import('../pages/AchievementsPage'));
const CoursePlayerPage = lazy(() => import('../pages/CoursePlayerPage'));
const InstructorDashboardPage = lazy(() => import('../pages/InstructorDashboardPage'));
const CreateCoursePage = lazy(() => import('../pages/CreateCoursePage'));
const AdminDashboardPage = lazy(() => import('../pages/AdminDashboardPage'));
const AuthPage = lazy(() => import('../pages/AuthPage'));
const ResetPasswordPage = lazy(() => import('../pages/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('../pages/VerifyEmailPage'));
const InstructorProfilePage = lazy(() => import('../pages/InstructorProfilePage'));
const CertificateDetailPage = lazy(() => import('../pages/CertificateDetailPage'));
const UnarHirePage = lazy(() => import('../pages/UnarHirePage'));
const UnarHireLandingPage = lazy(() => import('../pages/UnarHireLandingPage'));
const CareerCvPage = lazy(() => import('../pages/CareerCvPage'));
const UnarPassPublicPage = lazy(() => import('../pages/UnarPassPublicPage'));
const CorporateInquiryPage = lazy(() => import('../pages/CorporateInquiryPage'));
const BusinessPage = lazy(() => import('../pages/BusinessPage'));
const PartnersPage = lazy(() => import('../pages/PartnersPage'));
const CompanyDashboardPage = lazy(() => import('../pages/CompanyDashboardPage'));
const InvitePage = lazy(() => import('../pages/InvitePage'));
const UserSettingsPage = lazy(() => import('../pages/UserSettingsPage'));
const SupportLegalPage = lazy(() => import('../pages/SupportLegalPage'));
const DownloadsPage = lazy(() => import('../pages/DownloadsPage'));
const OfflineDownloadsPage = lazy(() => import('./desktop/OfflineDownloadsPage'));
const StudyPartyPage = lazy(() => import('../pages/StudyPartyPage'));
const BlitzDuelPage = lazy(() => import('../pages/BlitzDuelPage'));
const KnowledgeGalaxyPage = lazy(() => import('../pages/KnowledgeGalaxyPage'));

function PageLoadingFallback() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 space-y-4 font-poppins">
      <div className="w-12 h-12 border-4 border-unar-teal border-t-transparent rounded-full animate-spin" />
      <p className="text-xs font-semibold text-unar-gray tracking-wide uppercase">
        იტვირთება...
      </p>
    </div>
  );
}

export function AppRoutes({
  activePage,
  currentUser,
  setCurrentUser,
  effectiveRenderUser,
  renderAuthDecision,
  handleSafePageTransition,
  openAuthModal,
  handleOpenVideoModal,
  setAssessmentModalOpen,
  handleAuthSuccess,
  handleLogout,
  setSecurityNotice,
  selectedCourse,
  setSelectedCourse,
  activeCourseToPlay,
  setActiveCourseToPlay,
  courseToEdit,
  setCourseToEdit,
  selectedInstructor,
  selectedBlogPost,
  selectedCertificateData,
  certificateIdentifier,
  passSlug,
  selectedTrackSlug,
  resetPasswordToken,
  verifyEmailToken,
  inviteToken,
  studyPartyCode,
  blitzDuelCode,
  enrolledCourseIds,
  setEnrolledCourseIds,
}) {
  return (
    <Suspense fallback={<PageLoadingFallback />}>
      {activePage === 'home' && (
        <LandingPage
          currentUser={currentUser}
          openAuthModal={openAuthModal}
          openVideoModal={() => handleOpenVideoModal(null)}
          openAssessmentModal={() => setAssessmentModalOpen(true)}
          setActivePage={handleSafePageTransition}
        />
      )}

      {activePage === 'tracks' && (
        <TracksPage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          onOpenTrack={(track) => handleSafePageTransition('track-detail', track)}
        />
      )}

      {activePage === 'track-detail' && (
        <TrackDetailPage
          trackSlug={selectedTrackSlug}
          currentUser={currentUser}
          openAuthModal={openAuthModal}
          setActivePage={handleSafePageTransition}
          onSelectCourse={(course) => {
            setSelectedCourse(course);
            handleSafePageTransition('course-detail', course);
          }}
          onPlayCourse={(course) => {
            setActiveCourseToPlay(course);
            handleSafePageTransition('course-player', course);
          }}
        />
      )}

      {activePage === 'dashboard' && renderAuthDecision.allowed && (
        <StudentDashboardPage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          onLogout={handleLogout}
          onSelectCourseToPlay={(course) => {
            setActiveCourseToPlay(course);
            handleSafePageTransition('course-player', course);
          }}
        />
      )}

      {activePage === 'achievements' && renderAuthDecision.allowed && (
        <AchievementsPage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          onSelectCourseToPlay={(course) => {
            setActiveCourseToPlay(course);
            handleSafePageTransition('course-player', course);
          }}
        />
      )}

      {activePage === 'settings' && renderAuthDecision.allowed && (
        <UserSettingsPage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          onLogout={handleLogout}
          onUserUpdated={(updatedUser) => {
            if (updatedUser) {
              const { newToken, ...clean } = updatedUser;
              setCurrentUser(clean);
              localStorage.setItem('unarai_user', JSON.stringify(clean));
            }
          }}
        />
      )}

      {activePage === 'course-player' && renderAuthDecision.allowed && (
        <CoursePlayerPage
          activeCourse={activeCourseToPlay}
          setActivePage={handleSafePageTransition}
          currentUser={currentUser}
          onLogout={handleLogout}
        />
      )}

      {activePage === 'study-party' && renderAuthDecision.allowed && (
        <StudyPartyPage
          roomCode={studyPartyCode}
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
        />
      )}

      {activePage === 'blitz-duel' && renderAuthDecision.allowed && (
        <BlitzDuelPage
          initialCode={blitzDuelCode}
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
        />
      )}

      {activePage === 'knowledge-galaxy' && renderAuthDecision.allowed && (
        <KnowledgeGalaxyPage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          onSelectCourseToPlay={(course) => {
            setActiveCourseToPlay(course);
            handleSafePageTransition('course-player', course);
          }}
        />
      )}

      {activePage === 'instructor-dashboard' && renderAuthDecision.allowed && (
        <InstructorDashboardPage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          onLogout={handleLogout}
          onEditCourse={(course) => {
            setCourseToEdit(course);
            handleSafePageTransition('edit-course', course);
          }}
          setSelectedCourse={(course) => {
            setSelectedCourse(course);
            handleSafePageTransition('course-detail', course);
          }}
        />
      )}

      {(activePage === 'create-course' || activePage === 'edit-course') && renderAuthDecision.allowed && (
        <CreateCoursePage
          key={`${activePage}-${courseToEdit?.id || 'new'}`}
          currentUser={currentUser}
          courseToEdit={courseToEdit}
          setActivePage={handleSafePageTransition}
          onLogout={handleLogout}
          setSelectedCourse={(course) => {
            setSelectedCourse(course);
            handleSafePageTransition('course-detail', course);
          }}
        />
      )}

      {activePage === 'admin-dashboard' && renderAuthDecision.allowed && (
        <AdminDashboardPage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          setSelectedCourse={(course) => {
            setSelectedCourse(course);
            handleSafePageTransition('course-detail', course);
          }}
        />
      )}

      {activePage === 'company-dashboard' && renderAuthDecision.allowed && (
        <CompanyDashboardPage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          onLogout={handleLogout}
        />
      )}

      {activePage === 'invite' && (
        <InvitePage
          token={inviteToken}
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          onUserUpdated={(updatedUser) => {
            setCurrentUser(updatedUser);
            if (updatedUser) {
              localStorage.setItem('unarai_user', JSON.stringify(updatedUser));
            } else {
              localStorage.removeItem('unarai_user');
            }
            window.dispatchEvent(new Event('unarai-auth-changed'));
          }}
          onLogout={() => {
            api.auth.logout();
            setCurrentUser(null);
            setSecurityNotice('');
          }}
        />
      )}

      {!renderAuthDecision.allowed && (
        !effectiveRenderUser ? (
          <AuthPage
            initialMode="login"
            setActivePage={handleSafePageTransition}
            onAuthSuccess={handleAuthSuccess}
          />
        ) : (
          <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="max-w-md w-full bg-amber-50 border border-amber-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <h2 className="text-lg font-bold text-unar-navy">წვდომა შეზღუდულია</h2>
              <p className="text-sm text-unar-gray">{renderAuthDecision.notice}</p>
              <button
                type="button"
                onClick={() => handleSafePageTransition(renderAuthDecision.page)}
                className="px-5 py-2.5 rounded-full bg-unar-teal text-white text-xs font-bold hover:bg-unar-teal-dark transition-colors cursor-pointer"
              >
                კაბინეტში დაბრუნება
              </button>
            </div>
          </div>
        )
      )}

      {activePage === 'login' && (
        <AuthPage
          initialMode="login"
          setActivePage={handleSafePageTransition}
          onAuthSuccess={handleAuthSuccess}
        />
      )}

      {activePage === 'register' && (
        <AuthPage
          initialMode="register"
          setActivePage={handleSafePageTransition}
          onAuthSuccess={handleAuthSuccess}
        />
      )}

      {activePage === 'forgot-password' && (
        <AuthPage
          initialMode="forgot-password"
          setActivePage={handleSafePageTransition}
          onAuthSuccess={handleAuthSuccess}
        />
      )}

      {activePage === 'reset-password' && (
        <ResetPasswordPage
          token={resetPasswordToken}
          setActivePage={handleSafePageTransition}
          openAuthModal={openAuthModal}
        />
      )}

      {activePage === 'verify-email' && (
        <VerifyEmailPage
          token={verifyEmailToken}
          setActivePage={handleSafePageTransition}
          onAuthSuccess={handleAuthSuccess}
        />
      )}

      {activePage === 'instructor-profile' && (
        <InstructorProfilePage
          instructor={selectedInstructor}
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          setSelectedCourse={(course) => {
            setSelectedCourse(course);
            handleSafePageTransition('course-detail', course);
          }}
        />
      )}

      {activePage === 'courses' && (
        <CoursesPage
          currentUser={currentUser}
          enrolledCourseIds={enrolledCourseIds}
          setActivePage={handleSafePageTransition}
          setSelectedCourse={(course) => {
            setSelectedCourse(course);
            handleSafePageTransition('course-detail', course);
          }}
        />
      )}

      {activePage === 'course-detail' && (
        <CourseDetailPage
          selectedCourse={selectedCourse}
          setActivePage={handleSafePageTransition}
          openVideoModal={handleOpenVideoModal}
          currentUser={currentUser}
          enrolledCourseIds={enrolledCourseIds}
          onCourseEnrolled={(cId) => {
            if (!cId) return;
            setEnrolledCourseIds(prev => {
              const next = new Set(prev);
              next.add(String(cId).toLowerCase());
              return next;
            });
          }}
          onSelectCourseToPlay={(course) => {
            setActiveCourseToPlay(course);
            handleSafePageTransition('course-player', course);
          }}
        />
      )}

      {activePage === 'blog' && (
        <BlogPage setActivePage={handleSafePageTransition} />
      )}

      {activePage === 'blog-detail' && (
        <BlogDetailPage
          setActivePage={handleSafePageTransition}
          post={selectedBlogPost}
          currentUser={currentUser}
        />
      )}

      {activePage === 'not-found' && (
        <div className="min-h-[70vh] pt-28 pb-20 px-6 flex flex-col items-center justify-center text-center bg-[#FAFAFB]">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-[#E2E8F0] shadow-sm space-y-5">
            <UnarFox
              variant="404"
              size={180}
              className="mx-auto max-sm:!w-[135px] max-sm:!h-[135px]"
            />
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#F4F4F6] text-[#6D28D9] text-xs font-bold uppercase tracking-wider">
              404 • გვერდი ვერ მოიძებნა
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0B0719]">
              ეს ბმული აღარ არსებობს
            </h1>
            <p className="text-sm text-[#464555] leading-relaxed">
              მითითებული მისამართი არასწორია ან გვერდი გადატანილია სხვა მისამართზე.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleSafePageTransition('home')}
                className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                მთავარ გვერდზე დაბრუნება
              </button>
              <button
                type="button"
                onClick={() => handleSafePageTransition('courses')}
                className="px-5 py-2.5 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#0B0719] text-xs font-bold transition-colors cursor-pointer"
              >
                კურსების კატალოგი
              </button>
            </div>
          </div>
        </div>
      )}

      {activePage === 'membership' && (
        <MembershipPage
          setActivePage={handleSafePageTransition}
          openAuthModal={openAuthModal}
          currentUser={currentUser}
          onSubscriptionUpdated={(updatedUser) => setCurrentUser(updatedUser)}
        />
      )}

      {activePage === 'business' && (
        <BusinessPage
          setActivePage={handleSafePageTransition}
          currentUser={currentUser}
        />
      )}

      {activePage === 'partners' && (
        <PartnersPage
          setActivePage={handleSafePageTransition}
          currentUser={currentUser}
        />
      )}

      {(activePage === 'corporate-inquiry' || activePage === 'corporate_inquiry') && (
        <CorporateInquiryPage
          setActivePage={handleSafePageTransition}
          currentUser={currentUser}
        />
      )}

      {activePage === 'checkout' && (
        <CheckoutPage
          setActivePage={handleSafePageTransition}
          selectedCourse={selectedCourse}
          currentUser={currentUser}
        />
      )}

      {activePage === 'certificate-detail' && (
        <CertificateDetailPage
          certificateData={selectedCertificateData}
          certificateIdentifier={certificateIdentifier}
          setActivePage={handleSafePageTransition}
          currentUser={currentUser}
        />
      )}

      {activePage === 'unarhire-info' && (
        <UnarHireLandingPage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          openAuthModal={openAuthModal}
        />
      )}

      {(activePage === 'hire' || activePage === 'cv') && renderAuthDecision.allowed && (
        <UnarHirePage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
          onSelectCourseToPlay={(course) => {
            setActiveCourseToPlay(course);
            handleSafePageTransition('course-player', course);
          }}
        />
      )}

      {activePage === 'pass-public' && (
        <UnarPassPublicPage
          slug={passSlug}
          setActivePage={handleSafePageTransition}
        />
      )}

      {activePage === 'download' && (
        <DownloadsPage setActivePage={handleSafePageTransition} />
      )}

      {activePage === 'offline-downloads' && (
        <OfflineDownloadsPage
          currentUser={currentUser}
          setActivePage={handleSafePageTransition}
        />
      )}

      {['faq', 'refund-policy', 'privacy-policy', 'delete-account', 'terms'].includes(activePage) && (
        <SupportLegalPage
          pageType={activePage}
          setActivePage={handleSafePageTransition}
        />
      )}
    </Suspense>
  );
}

export default AppRoutes;
