import React, { useEffect, useState } from 'react';
import {
  Compass,
  Plus,
  Trash2,
  Edit3,
  ArrowUp,
  ArrowDown,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { api } from '../../services/api';
import { confirmDialog, notify } from '../common/dialogService';

const EMPTY_FORM = {
  title: '',
  slug: '',
  subtitle: '',
  description: '',
  level: 'Beginner',
  targetRole: '',
  estimatedHours: 0,
  capstoneTitle: '',
  capstonePrompt: '',
  isPublished: true,
  orderIndex: 0,
  courses: [],
};

export function AdminTracksTab({ coursesList = [], setActionMessage }) {
  const [subTab, setSubTab] = useState('tracks'); // 'tracks' | 'capstones'
  const [tracks, setTracks] = useState([]);
  const [capstones, setCapstones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [selectedCourseToAdd, setSelectedCourseToAdd] = useState('');
  const [reviewFeedbackMap, setReviewFeedbackMap] = useState({});

  const loadAll = async () => {
    setLoading(true);
    try {
      const [tracksRes, capRes] = await Promise.all([
        api.tracks.getAdminTracks(),
        api.tracks.getAdminCapstones(),
      ]);
      setTracks(Array.isArray(tracksRes) ? tracksRes : []);
      setCapstones(Array.isArray(capRes) ? capRes : []);
    } catch (err) {
      notify(err.message || 'ბილიკების ჩატვირთვა ვერ მოხერხდა.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, orderIndex: tracks.length });
    setSelectedCourseToAdd('');
    setShowForm(true);
  };

  const openEdit = (track) => {
    setEditingId(track.id);
    setForm({
      title: track.title || '',
      slug: track.slug || '',
      subtitle: track.subtitle || '',
      description: track.description || '',
      level: track.level || 'Beginner',
      targetRole: track.targetRole || '',
      estimatedHours: track.estimatedHours || 0,
      capstoneTitle: track.capstoneTitle || '',
      capstonePrompt: track.capstonePrompt || '',
      isPublished: track.isPublished !== false,
      orderIndex: track.orderIndex || 0,
      courses: (track.steps || []).map((s, idx) => ({
        courseId: s.courseId,
        title: s.title,
        stepOrder: idx + 1,
        isRequired: s.isRequired !== false,
      })),
    });
    setSelectedCourseToAdd('');
    setShowForm(true);
  };

  const addCourseToForm = () => {
    if (!selectedCourseToAdd) return;
    if (form.courses.some((c) => c.courseId === selectedCourseToAdd)) {
      notify('ეს კურსი უკვე დამატებულია ბილიკში.', 'warning');
      return;
    }
    const found = coursesList.find((c) => c.id === selectedCourseToAdd);
    setForm((prev) => ({
      ...prev,
      courses: [
        ...prev.courses,
        {
          courseId: selectedCourseToAdd,
          title: found?.title || 'კურსი',
          stepOrder: prev.courses.length + 1,
          isRequired: true,
        },
      ],
    }));
    setSelectedCourseToAdd('');
  };

  const moveCourse = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= form.courses.length) return;
    setForm((prev) => {
      const next = [...prev.courses];
      [next[index], next[target]] = [next[target], next[index]];
      return {
        ...prev,
        courses: next.map((c, idx) => ({ ...c, stepOrder: idx + 1 })),
      };
    });
  };

  const removeCourse = (index) => {
    setForm((prev) => ({
      ...prev,
      courses: prev.courses
        .filter((_, idx) => idx !== index)
        .map((c, idx) => ({ ...c, stepOrder: idx + 1 })),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      notify('მიუთითეთ ბილიკის სათაური.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        estimatedHours: Number(form.estimatedHours || 0),
        orderIndex: Number(form.orderIndex || 0),
        courses: form.courses.map((c, idx) => ({
          courseId: c.courseId,
          stepOrder: idx + 1,
          isRequired: c.isRequired !== false,
        })),
      };
      if (editingId) {
        await api.tracks.updateAdminTrack(editingId, payload);
        setActionMessage?.({ type: 'success', text: `✓ ბილიკი „${form.title}“ განახლდა.` });
      } else {
        await api.tracks.createAdminTrack(payload);
        setActionMessage?.({ type: 'success', text: `✓ ბილიკი „${form.title}“ შეიქმნა.` });
      }
      setShowForm(false);
      await loadAll();
    } catch (err) {
      notify(err.message || 'ბილიკის შენახვა ვერ მოხერხდა.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (track) => {
    if (!(await confirmDialog(`წავშალოთ ბილიკი „${track.title}“?`, { danger: true }))) return;
    try {
      await api.tracks.deleteAdminTrack(track.id);
      setTracks((prev) => prev.filter((t) => t.id !== track.id));
      setActionMessage?.({ type: 'success', text: `✓ ბილიკი „${track.title}“ წაიშალა.` });
    } catch (err) {
      notify(err.message || 'წაშლა ვერ მოხერხდა.', 'error');
    }
  };

  const handleReviewCapstone = async (sub, status) => {
    try {
      await api.tracks.reviewCapstone(sub.id, {
        status,
        score: status === 'Approved' ? 95 : 55,
        feedback: reviewFeedbackMap[sub.id] || (status === 'Approved' ? 'შესანიშნავი პრაქტიკული პროექტია!' : 'გთხოვთ დახვეწოთ დეტალები და თავიდან გამოაგზავნოთ.'),
      });
      notify(status === 'Approved' ? 'პროექტი დადასტურდა და სერტიფიკატი გაიცა!' : 'სტუდენტს გაეგზავნა დახვეწის მოთხოვნა.', 'success');
      await loadAll();
    } catch (err) {
      notify(err.message || 'შეფასება ვერ მოხერხდა.', 'error');
    }
  };

  const pendingCapstonesCount = capstones.filter((c) => c.status === 'Pending').length;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-[#0B0719]">კარიერული სასწავლო ბილიკები</h3>
            <p className="text-xs text-[#464555]">მრავალკურსიანი Roadmap-ები, საფინალო პროექტები და Track სერტიფიკატები</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('tracks')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              subTab === 'tracks' ? 'bg-[#7C3AED] text-white' : 'bg-[#F4F4F6] text-[#464555]'
            }`}
          >
            ბილიკები ({tracks.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('capstones')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              subTab === 'capstones' ? 'bg-[#7C3AED] text-white' : 'bg-[#F4F4F6] text-[#464555]'
            }`}
          >
            საფინალო პროექტები {pendingCapstonesCount > 0 ? `(${pendingCapstonesCount})` : ''}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 rounded-xl bg-[#006C49] hover:bg-[#005236] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>ახალი ბილიკი</span>
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-white rounded-3xl border border-[#7C3AED]/30 p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-[#0B0719]">
              {editingId ? 'ბილიკის რედაქტირება' : 'ახალი სასწავლო ბილიკი'}
            </h4>
            <button type="button" onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-[#F4F4F6] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0B0719]">სათაური *</label>
              <input
                type="text"
                required
                placeholder="მაგ: Junior Frontend Developer"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0B0719]">სამიზნე პოზიცია (Target Role)</label>
              <input
                type="text"
                placeholder="მაგ: Junior Frontend / UI/UX Designer"
                value={form.targetRole}
                onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0B0719]">ქვესათაური</label>
              <input
                type="text"
                placeholder="0-დან დასაქმებამდე"
                value={form.subtitle}
                onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0B0719]">დონე</label>
                <select
                  value={form.level}
                  onChange={(e) => setForm({ ...form, level: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0B0719]">საათები (0 = ავტო)</label>
                <input
                  type="number"
                  min={0}
                  value={form.estimatedHours}
                  onChange={(e) => setForm({ ...form, estimatedHours: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-[#0B0719]">აღწერა</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs"
            />
          </div>

          {/* Course Steps Selector */}
          <div className="p-4 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0] space-y-3">
            <label className="text-xs font-bold text-[#0B0719] block">ბილიკის კურსები (თანმიმდევრობით)</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={selectedCourseToAdd}
                onChange={(e) => setSelectedCourseToAdd(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-xs"
              >
                <option value="">აირჩიეთ კურსი დასამატებლად...</option>
                {coursesList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addCourseToForm}
                className="px-4 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                + დამატება
              </button>
            </div>

            {form.courses.length > 0 && (
              <div className="space-y-2">
                {form.courses.map((item, idx) => (
                  <div
                    key={item.courseId}
                    className="bg-white rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-bold text-[#0B0719]">
                      {idx + 1}. {item.title}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => moveCourse(idx, -1)} className="p-1 rounded hover:bg-[#F4F4F6] cursor-pointer">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => moveCourse(idx, 1)} className="p-1 rounded hover:bg-[#F4F4F6] cursor-pointer">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => removeCourse(idx)} className="p-1 rounded text-red-600 hover:bg-red-50 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Capstone Config */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0B0719]">საფინალო პროექტის სათაური (არასავალდებულო)</label>
              <input
                type="text"
                placeholder="მაგ: სრული React ონლაინ მაღაზია"
                value={form.capstoneTitle}
                onChange={(e) => setForm({ ...form, capstoneTitle: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0B0719]">საფინალო პროექტის დავალება</label>
              <textarea
                rows={2}
                placeholder="თუ ცარიელია, სერტიფიკატი გაიცემა ყველა კურსის დასრულებისთანავე."
                value={form.capstonePrompt}
                onChange={(e) => setForm({ ...form, capstonePrompt: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B0719] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
              />
              <span>გამოქვეყნებულია (/tracks გვერდზე ჩანს)</span>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>შენახვა</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl border border-[#E2E8F0] p-10 flex items-center justify-center gap-2 text-xs font-bold text-[#464555]">
          <Loader2 className="w-4 h-4 animate-spin text-[#7C3AED]" />
          <span>იტვირთება...</span>
        </div>
      ) : subTab === 'tracks' ? (
        <div className="space-y-3">
          {tracks.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E2E8F0] p-10 text-center text-xs text-[#464555]">
              ჯერ სასწავლო ბილიკი არ არის შექმნილი. დააჭირეთ „ახალი ბილიკი“.
            </div>
          ) : (
            tracks.map((track) => (
              <div
                key={track.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-extrabold text-[#0B0719]">{track.title}</h4>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        track.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-[#F4F4F6] text-[#777587]'
                      }`}
                    >
                      {track.isPublished ? 'აქტიური' : 'მონახაზი'}
                    </span>
                  </div>
                  <p className="text-xs text-[#464555]">
                    {track.coursesCount} კურსი • ~{track.estimatedHours} სთ • {track.enrolledCount} სტუდენტი
                    {track.hasCapstone ? ' • Capstone აქტიურია' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(track)}
                    className="px-3.5 py-2 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#0B0719] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>რედაქტირება</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(track)}
                    className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {capstones.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E2E8F0] p-10 text-center text-xs text-[#464555]">
              ჩაბარებული საფინალო პროექტები ჯერ არ არის.
            </div>
          ) : (
            capstones.map((sub) => (
              <div key={sub.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-[#0B0719]">
                      {sub.studentName} ({sub.studentEmail}) — {sub.trackTitle}
                    </h4>
                    <a
                      href={sub.projectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#7C3AED] hover:underline inline-flex items-center gap-1 mt-0.5"
                    >
                      <span>{sub.projectUrl}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {sub.notes && <p className="text-xs text-[#464555] mt-1">{sub.notes}</p>}
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      sub.status === 'Approved'
                        ? 'bg-emerald-50 text-emerald-800'
                        : sub.status === 'NeedsRevision'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-[#F4F4F6] text-[#6D28D9]'
                    }`}
                  >
                    {sub.status}
                  </span>
                </div>

                {sub.status !== 'Approved' && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="კომენტარი სტუდენტისთვის..."
                      value={reviewFeedbackMap[sub.id] || ''}
                      onChange={(e) => setReviewFeedbackMap((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                      className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleReviewCapstone(sub, 'Approved')}
                      className="px-4 py-2 rounded-xl bg-[#006C49] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>დადასტურება</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewCapstone(sub, 'NeedsRevision')}
                      className="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>დახვეწა</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default AdminTracksTab;
