import { useState, useEffect } from 'react';
import { api } from '../../../services/api';
import { notify, confirmDialog } from '../../common/dialogService';

export function useAdminDataActions({ currentUser, setActionMessage }) {
  const [stats, setStats] = useState(null);
  const [usersList, setUsersList] = useState([]);
  const [coursesList, setCoursesList] = useState([]);
  const [ordersList, setOrdersList] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [corporateInquiriesList, setCorporateInquiriesList] = useState([]);
  const [organizationsList, setOrganizationsList] = useState([]);
  const [watchTimeOverview, setWatchTimeOverview] = useState(null);
  const [securityOverview, setSecurityOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Categories CRUD states
  const [categoryModal, setCategoryModal] = useState({ isOpen: false, mode: 'create', category: null });
  const [categoryForm, setCategoryForm] = useState({ name: '', slug: '', iconUrl: '' });
  const [savingCategory, setSavingCategory] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');

  // Inspection / Review Modal for Pending Courses
  const [reviewModalCourse, setReviewModalCourse] = useState(null);
  const [loadingReview, setLoadingReview] = useState(false);
  const [rejectDialogCourse, setRejectDialogCourse] = useState(null);
  const [rejectionFeedback, setRejectionFeedback] = useState('');

  // Fetch all real admin data from the API
  const loadAdminData = async () => {
    try {
      setRefreshing(true);
      const [statsData, usersData, coursesData, ordersData, categoriesData, inquiriesData, organizationsData, watchTimeData, securityData] = await Promise.all([
        api.admin.getStats(),
        api.admin.getUsers(),
        api.admin.getCourses(),
        api.admin.getOrders(),
        api.categories.getAll(),
        api.corporateInquiries.getAll().catch(() => []),
        api.adminOrganizations.getAll().catch(() => []),
        (typeof api.admin?.getWatchTimeOverview === 'function' ? api.admin.getWatchTimeOverview() : Promise.resolve(null)).catch(() => null),
        (typeof api.admin?.getSecurityOverview === 'function' ? api.admin.getSecurityOverview() : Promise.resolve(null)).catch(() => null),
      ]);

      setStats(statsData);
      setUsersList(usersData || []);
      setCoursesList(coursesData || []);
      setOrdersList(ordersData || []);
      setCategoriesList(categoriesData || []);
      setCorporateInquiriesList(inquiriesData || []);
      setOrganizationsList(Array.isArray(organizationsData) ? organizationsData : []);
      setWatchTimeOverview(watchTimeData);
      setSecurityOverview(securityData);
    } catch (err) {
      console.error('Failed to load admin telemetry:', err);
      setActionMessage({ type: 'error', text: 'ადმინის API-სთან დაკავშირების შეცდომა: ' + err.message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  // Inspect full course curriculum
  const handleOpenReviewModal = async (courseId) => {
    setLoadingReview(true);
    try {
      const detailed = await api.admin.getCourseReview(courseId);
      setReviewModalCourse(detailed);
    } catch (err) {
      setActionMessage({ type: 'error', text: 'კურსის პროგრამის ჩატვირთვა ვერ მოხერხდა: ' + err.message });
    } finally {
      setLoadingReview(false);
    }
  };

  // Handle course approval
  const handleApproveCourse = async (courseId, courseTitle) => {
    try {
      await api.admin.approveCourse(courseId);
      setActionMessage({ type: 'success', text: `✓ კურსი „${courseTitle}“ წარმატებით დამტკიცდა და გამოქვეყნდა კატალოგში!` });
      setCoursesList(prev => prev.map(c => c.id === courseId ? { ...c, approvalStatus: 'Approved', isPublished: true } : c));
      setReviewModalCourse(null);
      const updatedStats = await api.admin.getStats();
      setStats(updatedStats);
    } catch (err) {
      setActionMessage({ type: 'error', text: 'კურსის დამტკიცება ვერ მოხერხდა: ' + err.message });
    }
  };

  // Handle course rejection
  const handleConfirmReject = async () => {
    if (!rejectDialogCourse) return;
    try {
      await api.admin.rejectCourse(rejectDialogCourse.id, rejectionFeedback);
      setActionMessage({ type: 'success', text: `კურსი „${rejectDialogCourse.title}“ უარყოფილია და ინსტრუქტორს გაეგზავნა შენიშვნები.` });
      setCoursesList(prev => prev.map(c => c.id === rejectDialogCourse.id ? { ...c, approvalStatus: 'Rejected' } : c));
      setRejectDialogCourse(null);
      setReviewModalCourse(null);
      setRejectionFeedback('');
      const updatedStats = await api.admin.getStats();
      setStats(updatedStats);
    } catch (err) {
      setActionMessage({ type: 'error', text: 'კურსის უარყოფა ვერ მოხერხდა: ' + err.message });
    }
  };

  // Handle user role change
  const handleRoleChange = async (userId, newRole) => {
    const targetUser = usersList.find(u => u.id === userId);
    if (targetUser && targetUser.role === newRole) return;

    const isSelf = currentUser && (
      currentUser.id === userId ||
      (targetUser?.email && currentUser.email && targetUser.email.toLowerCase() === currentUser.email.toLowerCase())
    );
    if (isSelf) {
      setActionMessage({ type: 'error', text: 'საკუთარი ადმინისტრატორის როლის შეცვლა დაუშვებელია.' });
      return;
    }

    const userLabel = targetUser?.email || targetUser?.fullName || userId;
    const confirmText =
      newRole === 'Admin'
        ? `⚠️ ყურადღება: დარწმუნებული ხართ, რომ გსურთ მომხმარებელს „${userLabel}“ მიანიჭოთ სრული ადმინისტრატორის (Admin) უფლებები?`
        : newRole === 'Instructor'
        ? `დარწმუნებული ხართ, რომ გსურთ მომხმარებლის „${userLabel}“ დაწინაურება ინსტრუქტორად (Instructor)?`
        : `დარწმუნებული ხართ, რომ გსურთ მომხმარებლის „${userLabel}“ როლის შეცვლა სტუდენტზე (Student)?`;

    if (!(await confirmDialog(confirmText, { danger: newRole === 'Admin' }))) return;

    try {
      await api.admin.updateUserRole(userId, newRole);
      setActionMessage({ type: 'success', text: `მომხმარებლის როლი წარმატებით შეიცვალა (${newRole}).` });
      setUsersList(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u));
      const updatedStats = await api.admin.getStats();
      setStats(updatedStats);
    } catch (err) {
      setActionMessage({ type: 'error', text: 'როლის შეცვლა ვერ მოხერხდა: ' + err.message });
    }
  };

  // Handle deleting a user
  const handleDeleteUser = async (userId, userEmail) => {
    if (!(await confirmDialog(`დარწმუნებული ხართ, რომ გსურთ მომხმარებლის „${userEmail}“ წაშლა?`, { danger: true }))) return;
    try {
      await api.admin.deleteUser(userId);
      setActionMessage({ type: 'success', text: `მომხმარებელი ${userEmail} წაიშალა.` });
      setUsersList(prev => prev.filter(u => u.id !== userId));
      const updatedStats = await api.admin.getStats();
      setStats(updatedStats);
    } catch (err) {
      setActionMessage({ type: 'error', text: 'მომხმარებლის წაშლა ვერ მოხერხდა: ' + err.message });
    }
  };

  // Handle instructor created via modal
  const handleInstructorCreated = async (createdInstructor) => {
    setActionMessage({
      type: 'success',
      text: `✓ ახალი ინსტრუქტორი „${createdInstructor?.fullName || 'ინსტრუქტორი'}“ წარმატებით შეიქმნა!`,
    });
    try {
      const [statsData, usersData] = await Promise.all([
        api.admin.getStats(),
        api.admin.getUsers(),
      ]);
      if (statsData) setStats(statsData);
      if (usersData) setUsersList(usersData);
    } catch (err) {
      console.warn('Could not refresh telemetry after instructor creation:', err);
    }
  };

  // Handle toggle course publish state
  const handleToggleCoursePublish = async (courseId, currentPublishedState) => {
    try {
      const res = await api.admin.toggleCoursePublish(courseId);
      setActionMessage({
        type: 'success',
        text: `კურსი ახლა ${res.isPublished ? 'გამოქვეყნებულია (აქტიური)' : 'მონახაზია (დამალული)'}.`,
      });
      setCoursesList(prev => prev.map(c => c.id === courseId ? { ...c, isPublished: res.isPublished } : c));
      const updatedStats = await api.admin.getStats();
      setStats(updatedStats);
    } catch (err) {
      setActionMessage({ type: 'error', text: 'სტატუსის შეცვლა ვერ მოხერხდა: ' + err.message });
    }
  };

  // Handle deleting a course
  const handleDeleteCourse = async (courseId, courseTitle) => {
    if (!(await confirmDialog(`დარწმუნებული ხართ, რომ გსურთ კურსის „${courseTitle}“ სამუდამოდ წაშლა?`, { danger: true }))) return;
    try {
      await api.admin.deleteCourse(courseId);
      setActionMessage({ type: 'success', text: `კურსი „${courseTitle}“ წარმატებით წაიშალა.` });
      setCoursesList(prev => prev.filter(c => c.id !== courseId));
      const updatedStats = await api.admin.getStats();
      setStats(updatedStats);
    } catch (err) {
      setActionMessage({ type: 'error', text: 'კურსის წაშლა ვერ მოხერხდა: ' + err.message });
    }
  };

  // Handle rejecting an instructor's course deletion request
  const handleRejectCourseDeletion = async (courseId, courseTitle) => {
    try {
      await api.admin.rejectCourseDeletion(courseId);
      setActionMessage({ type: 'success', text: `კურსის „${courseTitle}“ წაშლის მოთხოვნა უარყოფილია.` });
      setCoursesList(prev => prev.map(c => c.id === courseId ? { ...c, deletionRequested: false, deletionReason: null, deletionRequestedAt: null } : c));
    } catch (err) {
      setActionMessage({ type: 'error', text: 'მოთხოვნის უარყოფა ვერ მოხერხდა: ' + err.message });
    }
  };

  // Handle toggle course popular status
  const handleToggleCoursePopular = async (courseId, currentPopularStatus) => {
    try {
      const res = await api.admin.toggleCoursePopular(courseId);
      setCoursesList(prev => prev.map(c => c.id === courseId ? { ...c, isPopular: res.isPopular } : c));
      setActionMessage({
        type: 'success',
        text: `✓ კურსის პოპულარობის სტატუსი: ${res.isPopular ? '⭐ მონიშნულია როგორც პოპულარული (გამოდის კატალოგის სათავეში)' : 'სტანდარტული პრიორიტეტი'}.`,
      });
    } catch (err) {
      setActionMessage({ type: 'error', text: 'პოპულარობის სტატუსის შეცვლა ვერ მოხერხდა: ' + err.message });
    }
  };

  // Categories CRUD Handlers
  const handleOpenCategoryModal = (category = null) => {
    if (category) {
      setCategoryModal({ isOpen: true, mode: 'edit', category });
      setCategoryForm({ name: category.name, slug: category.slug, iconUrl: category.iconUrl || '' });
    } else {
      setCategoryModal({ isOpen: true, mode: 'create', category: null });
      setCategoryForm({ name: '', slug: '', iconUrl: '' });
    }
  };

  const handleSaveCategory = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!categoryForm.name.trim()) {
      notify('გთხოვთ მიუთითოთ კატეგორიის სახელი.', 'warning');
      return;
    }

    setSavingCategory(true);
    try {
      if (categoryModal.mode === 'create') {
        const created = await api.categories.create(categoryForm);
        setCategoriesList(prev => [...prev, created]);
        setActionMessage({ type: 'success', text: `✓ კატეგორია „${created.name}“ წარმატებით შეიქმნა!` });
      } else {
        const updated = await api.categories.update(categoryModal.category.id, categoryForm);
        setCategoriesList(prev => prev.map(c => c.id === updated.id ? updated : c));
        setActionMessage({ type: 'success', text: `✓ კატეგორია „${updated.name}“ წარმატებით განახლდა!` });
      }
      setCategoryModal({ isOpen: false, mode: 'create', category: null });
    } catch (err) {
      setActionMessage({ type: 'error', text: 'კატეგორიის შენახვა ვერ მოხერხდა: ' + err.message });
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (catId, catName) => {
    if (!(await confirmDialog(`დარწმუნებული ხართ, რომ გსურთ კატეგორიის „${catName}“ წაშლა?`, { danger: true }))) return;
    try {
      await api.categories.delete(catId);
      setCategoriesList(prev => prev.filter(c => c.id !== catId));
      setActionMessage({ type: 'success', text: `✓ კატეგორია „${catName}“ წარმატებით წაიშალა.` });
    } catch (err) {
      setActionMessage({ type: 'error', text: 'კატეგორიის წაშლა ვერ მოხერხდა: ' + err.message });
    }
  };

  return {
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
    loading,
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
    loadingReview,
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
  };
}
