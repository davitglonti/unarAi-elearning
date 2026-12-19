import React, { useEffect, useState, useCallback } from 'react';
import {
  X,
  Crown,
  BookOpen,
  MailCheck,
  KeyRound,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { notify } from '../common/dialogService';

export function AdminUserAccessModal({ user, coursesList = [], onClose, onUpdated }) {
  const [plan, setPlan] = useState('ProAI');
  const [durationDays, setDurationDays] = useState(30);
  const [note, setNote] = useState('');
  const [savingSub, setSavingSub] = useState(false);

  const [enrollments, setEnrollments] = useState([]);
  const [loadingEnrollments, setLoadingEnrollments] = useState(true);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [busyAction, setBusyAction] = useState('');

  const loadEnrollments = useCallback(async () => {
    if (!user?.id) return;
    setLoadingEnrollments(true);
    try {
      const data = await api.admin.getUserEnrollments(user.id);
      setEnrollments(Array.isArray(data) ? data : []);
    } catch {
      setEnrollments([]);
    } finally {
      setLoadingEnrollments(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  if (!user) return null;

  const enrolledIds = new Set(enrollments.map((e) => e.courseId));
  const availableCourses = coursesList.filter((c) => !enrolledIds.has(c.id));

  const handleGrantSubscription = async (e) => {
    e.preventDefault();
    setSavingSub(true);
    try {
      await api.admin.grantUserSubscription(user.id, {
        plan,
        durationDays: Number(durationDays) || 30,
        note: note.trim() || null,
      });
      notify(plan === 'Revoke' ? 'გამოწერა გაუქმდა.' : `${plan} გამოწერა გააქტიურდა!`, 'success');
      setNote('');
      onUpdated?.();
    } catch (err) {
      notify(err.message || 'გამოწერის განახლება ვერ მოხერხდა.', 'error');
    } finally {
      setSavingSub(false);
    }
  };

  const handleManualEnroll = async () => {
    if (!selectedCourseId) return;
    setEnrolling(true);
    try {
      await api.admin.manualEnrollUser(user.id, { courseId: selectedCourseId });
      notify('მომხმარებელი ჩაირიცხა კურსზე.', 'success');
      setSelectedCourseId('');
      await loadEnrollments();
      onUpdated?.();
    } catch (err) {
      notify(err.message || 'ჩარიცხვა ვერ მოხერხდა.', 'error');
    } finally {
      setEnrolling(false);
    }
  };

  const handleManualUnenroll = async (courseId) => {
    setBusyAction(`unenroll-${courseId}`);
    try {
      await api.admin.manualUnenrollUser(user.id, courseId);
      notify('კურსზე წვდომა მოიხსნა.', 'success');
      await loadEnrollments();
      onUpdated?.();
    } catch (err) {
      notify(err.message || 'წვდომის მოხსნა ვერ მოხერხდა.', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleVerifyEmail = async () => {
    setBusyAction('verify');
    try {
      await api.admin.verifyUserEmail(user.id);
      notify('ელ-ფოსტა დადასტურდა.', 'success');
      onUpdated?.();
    } catch (err) {
      notify(err.message || 'ვერიფიკაცია ვერ მოხერხდა.', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handlePasswordReset = async () => {
    setBusyAction('reset');
    try {
      await api.admin.sendUserPasswordReset(user.id);
      notify(`პაროლის აღდგენის ბმული გაიგზავნა: ${user.email}`, 'success');
    } catch (err) {
      notify(err.message || 'ბმულის გაგზავნა ვერ მოხერხდა.', 'error');
    } finally {
      setBusyAction('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-[28px] border border-[#E2E8F0] shadow-2xl w-full max-w-2xl overflow-hidden my-8">
        <div className="px-6 py-5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#FAFAFB]">
          <div>
            <h3 className="font-poppins font-bold text-lg text-[#0B0719]">
              წვდომისა და ანგარიშის მართვა
            </h3>
            <p className="text-xs text-[#464555] mt-0.5">
              {user.fullName} · <span className="font-mono">{user.email}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center text-[#464555] hover:text-[#0B0719] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[78vh] overflow-y-auto">
          {/* Quick Account Actions */}
          <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0]">
            <button
              type="button"
              disabled={busyAction === 'verify'}
              onClick={handleVerifyEmail}
              className="px-4 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'verify' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MailCheck className="w-3.5 h-3.5" />}
              <span>ელ-ფოსტის ხელით დადასტურება</span>
            </button>

            <button
              type="button"
              disabled={busyAction === 'reset'}
              onClick={handlePasswordReset}
              className="px-4 py-2 rounded-xl bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'reset' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
              <span>პაროლის აღდგენის ბმულის გაგზავნა</span>
            </button>
          </div>

          {/* 1. Manual Subscription Grant */}
          <form onSubmit={handleGrantSubscription} className="p-5 rounded-2xl border border-[#E2E8F0] space-y-4">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#7C3AED]" />
              <h4 className="font-bold text-sm text-[#0B0719]">Pro / AI გამოწერის ხელით მართვა</h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#464555] mb-1">პაკეტი</label>
                <select
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold text-[#0B0719] bg-white"
                >
                  <option value="ProAI">Pro + AI (სრული)</option>
                  <option value="Pro">მხოლოდ Pro</option>
                  <option value="AiAddon">მხოლოდ AI Add-on</option>
                  <option value="Revoke">გამოწერის გაუქმება</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#464555] mb-1">ვადა (დღეები)</label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  disabled={plan === 'Revoke'}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold text-[#0B0719] disabled:bg-gray-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#464555] mb-1">მიზეზი / შენიშვნა</label>
                <input
                  type="text"
                  placeholder="მაგ. საბანკო გადმორიცხვა"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0B0719]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSub}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 cursor-pointer disabled:opacity-60 ${
                plan === 'Revoke' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#7C3AED] hover:bg-[#6D28D9]'
              }`}
            >
              {savingSub ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{plan === 'Revoke' ? 'გამოწერის გაუქმება' : 'გამოწერის გააქტიურება'}</span>
            </button>
          </form>

          {/* 2. Manual Course Enrollment */}
          <div className="p-5 rounded-2xl border border-[#E2E8F0] space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#006C49]" />
              <h4 className="font-bold text-sm text-[#0B0719]">კურსებზე ხელით ჩარიცხვა / მოხსნა</h4>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0B0719] bg-white"
              >
                <option value="">აირჩიეთ კურსი ჩასარიცხად...</option>
                {availableCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedCourseId || enrolling}
                onClick={handleManualEnroll}
                className="px-4 py-2 rounded-xl bg-[#006C49] hover:bg-[#005236] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {enrolling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>ჩარიცხვა</span>
              </button>
            </div>

            {loadingEnrollments ? (
              <p className="text-xs text-[#464555] py-2">ჩარიცხვები იტვირთება...</p>
            ) : enrollments.length === 0 ? (
              <p className="text-xs text-[#464555] py-2">მომხმარებელი ჯერ არცერთ კურსზე არ არის ჩარიცხული.</p>
            ) : (
              <div className="divide-y divide-gray-100 border border-[#E2E8F0] rounded-xl overflow-hidden">
                {enrollments.map((enr) => (
                  <div key={enr.courseId} className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0B0719] truncate">{enr.courseTitle}</p>
                      <p className="text-[11px] text-[#464555]">
                        ჩარიცხულია: {new Date(enr.enrolledAt).toLocaleDateString('ka-GE')}
                        {enr.isCompleted ? ' · დასრულებულია' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction === `unenroll-${enr.courseId}`}
                      onClick={() => handleManualUnenroll(enr.courseId)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>მოხსნა</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
export default AdminUserAccessModal;
