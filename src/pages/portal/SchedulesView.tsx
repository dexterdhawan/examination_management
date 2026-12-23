import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AlertCircle, Download, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { findRoomConflict, formatReadableDate } from '../../lib/cbcs';
import { exportCSV } from '../../lib/exports';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { DEPARTMENTS, EXAM_ROOMS, EXAM_SESSIONS, ExamSchedule, Subject } from '../../lib/types';
import { ConfirmModal, EmptyState, SkeletonRows } from '../../components/ui/DataPrimitives';

export function SchedulesView() {
  const { user, authReady, isAdmin } = useAuth();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState<ExamSchedule[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [semFilter, setSemFilter] = useState('All');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExamSchedule | null>(null);

  const [subjectId, setSubjectId] = useState('');
  const [examDate, setExamDate] = useState('2026-12-28');
  const [startTime, setStartTime] = useState('09:30');
  const [endTime, setEndTime] = useState('12:30');
  const [room, setRoom] = useState<string>(EXAM_ROOMS[0]);
  const [invigilatorName, setInvigilatorName] = useState('');
  const [session, setSession] = useState<string>(EXAM_SESSIONS[0]);
  const [published, setPublished] = useState(true);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const schQuery = isAdmin
        ? query(collection(db, 'examSchedules'), limit(100))
        : query(collection(db, 'examSchedules'), where('published', '==', true), limit(100));

      const [schSnap, subjSnap] = await Promise.all([
        getDocs(schQuery).catch((e) => handleFirestoreError(e, OperationType.LIST, 'examSchedules')),
        getDocs(query(collection(db, 'subjects'), where('credits', '>', 0), limit(100))).catch((e) =>
          handleFirestoreError(e, OperationType.LIST, 'subjects'),
        ),
      ]);

      setSchedules(
        schSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ExamSchedule, 'id'>) }))
          .sort((a, b) => a.examDate.localeCompare(b.examDate) || a.startTime.localeCompare(b.startTime)),
      );
      setSubjects(
        subjSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Subject, 'id'>) }))
          .sort((a, b) => a.code.localeCompare(b.code)),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid, isAdmin]);

  const filtered = useMemo(() => {
    return schedules.filter((s) => {
      if (deptFilter !== 'All' && s.department !== deptFilter) return false;
      if (semFilter !== 'All' && String(s.semester) !== semFilter) return false;
      if (searchTerm.trim()) {
        const t = searchTerm.toLowerCase();
        return (
          s.subjectCode.toLowerCase().includes(t) ||
          s.subjectName.toLowerCase().includes(t) ||
          s.room.toLowerCase().includes(t) ||
          s.program.toLowerCase().includes(t)
        );
      }
      return true;
    });
  }, [schedules, deptFilter, semFilter, searchTerm]);

  const liveConflict = useMemo(() => {
    if (!modalOpen || !examDate || !startTime || !endTime || !room) return null;
    return findRoomConflict(
      { id: editingId || undefined, examDate, startTime, endTime, room, session },
      schedules,
    );
  }, [modalOpen, editingId, examDate, startTime, endTime, room, session, schedules]);

  const openCreateModal = () => {
    setEditingId(null);
    const first = subjects[0];
    setSubjectId(first?.id || '');
    setInvigilatorName(first?.professorName || '');
    setExamDate('2026-12-28');
    setStartTime('09:30');
    setEndTime('12:30');
    setRoom(EXAM_ROOMS[0]);
    setSession(EXAM_SESSIONS[0]);
    setPublished(true);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (s: ExamSchedule) => {
    setEditingId(s.id);
    setSubjectId(s.subjectId);
    setExamDate(s.examDate);
    setStartTime(s.startTime);
    setEndTime(s.endTime);
    setRoom(s.room);
    setInvigilatorName(s.invigilatorName);
    setSession(s.session);
    setPublished(s.published);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError('');

    const subj = subjects.find((x) => x.id === subjectId);
    if (!subj) {
      setFormError('Please create or select a subject first.');
      return;
    }
    if (startTime >= endTime) {
      setFormError('End time must be later than start time.');
      return;
    }
    if (liveConflict) {
      setFormError(`Room conflict detected with ${liveConflict.subjectCode} (${liveConflict.startTime}–${liveConflict.endTime}).`);
      return;
    }
    if (invigilatorName.trim().length < 2) {
      setFormError('Please enter an invigilator name.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        subjectId: subj.id,
        subjectCode: subj.code,
        subjectName: subj.name,
        department: subj.department,
        program: subj.program,
        semester: subj.semester,
        examDate,
        startTime,
        endTime,
        room,
        invigilatorName: invigilatorName.trim(),
        session,
        published,
        createdByUid: user.uid,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(db, 'examSchedules', editingId), payload);
        pushToast(`Schedule updated for ${subj.code}.`);
      } else {
        const batch = writeBatch(db);
        const newRef = doc(collection(db, 'examSchedules'));
        batch.set(newRef, { ...payload, createdAt: serverTimestamp() });
        if (published) {
          const nRef = doc(collection(db, 'notifications'));
          batch.set(nRef, {
            recipientUid: 'all',
            audience: 'all',
            title: `Exam Scheduled: ${subj.code}`,
            message: `${subj.name} (${subj.program} Sem ${subj.semester}) is scheduled for ${formatReadableDate(examDate)}, ${startTime}–${endTime} at ${room}.`,
            category: 'Schedule',
            read: false,
            senderUid: user.uid,
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
        pushToast(`Schedule created for ${subj.code}${published ? ' & students notified.' : '.'}`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'examSchedules');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (s: ExamSchedule) => {
    if (!user) return;
    const next = !s.published;
    try {
      await updateDoc(doc(db, 'examSchedules', s.id), { published: next, updatedAt: serverTimestamp() });
      if (next) {
        await addDoc(collection(db, 'notifications'), {
          recipientUid: 'all',
          audience: 'all',
          title: `Exam Published: ${s.subjectCode}`,
          message: `${s.subjectName} is scheduled on ${formatReadableDate(s.examDate)} at ${s.room}.`,
          category: 'Schedule',
          read: false,
          senderUid: user.uid,
          createdAt: serverTimestamp(),
        });
      }
      pushToast(next ? 'Schedule published & notification sent.' : 'Schedule moved to draft.');
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `examSchedules/${s.id}`);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, 'examSchedules', deleteTarget.id));
      pushToast(`Removed schedule for ${deleteTarget.subjectCode}.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `examSchedules/${deleteTarget.id}`);
    }
  };

  const handleExportCSV = () => {
    exportCSV(
      'SSU_Exam_Schedule.csv',
      ['Date', 'Start Time', 'End Time', 'Code', 'Subject', 'Department', 'Program', 'Semester', 'Room', 'Invigilator', 'Session', 'Published'],
      filtered.map((s) => [
        s.examDate, s.startTime, s.endTime, s.subjectCode, s.subjectName,
        s.department, s.program, s.semester, s.room, s.invigilatorName, s.session, s.published ? 'Yes' : 'No',
      ]),
    );
    pushToast('Exam schedule exported as CSV.');
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2D4A] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">Examination Schedule</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Track examination dates, shifts, room allocations, and conflict-free seating halls.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#111C30] border border-slate-300 dark:border-[#1E2D4A] rounded-lg hover:bg-slate-50 dark:hover:bg-[#16233D] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Schedule Exam
            </button>
          )}
        </div>
      </header>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by code, subject, program, or room..."
            className="w-full pl-10 pr-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30]"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="sm:col-span-4 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30]"
        >
          <option value="All">All Departments</option>
          {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select
          value={semFilter}
          onChange={(e) => setSemFilter(e.target.value)}
          className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30]"
        >
          <option value="All">All Sems</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={String(n)}>Sem {n}</option>)}
        </select>
      </div>

      {loading ? (
        <SkeletonRows rows={6} cols={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching exam slots found"
          description={isAdmin ? 'Create a new schedule entry or adjust your filters.' : 'No published exams match the selected filters.'}
          actionLabel={isAdmin ? 'Schedule First Exam' : undefined}
          onAction={isAdmin ? openCreateModal : undefined}
        />
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2D4A] bg-slate-50 dark:bg-[#0E1729] text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4">Course</th>
                <th className="py-3 px-4">Program</th>
                <th className="py-3 px-4">Hall / Room</th>
                <th className="py-3 px-4">Invigilator</th>
                <th className="py-3 px-4 text-right">Status</th>
                {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D4A]">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-[#16233D]/50 transition-colors">
                  <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums text-xs">
                    <div className="text-slate-900 dark:text-slate-100 font-medium">{formatReadableDate(s.examDate)}</div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">{s.startTime} – {s.endTime}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono text-xs font-semibold text-[#0F274A] dark:text-blue-400">{s.subjectCode}</span>
                    <div className="text-slate-900 dark:text-slate-100">{s.subjectName}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {s.program} · Sem {s.semester}
                  </td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-200 whitespace-nowrap">{s.room}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{s.invigilatorName}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={() => void togglePublish(s)}
                        className={`text-xs font-medium hover:underline cursor-pointer ${
                          s.published ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {s.published ? 'Published' : 'Draft (Publish)'}
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Published</span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          className="p-1.5 text-slate-500 hover:text-[#0F274A] dark:hover:text-blue-400 cursor-pointer"
                          aria-label={`Edit ${s.subjectCode}`}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          className="p-1.5 text-slate-500 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                          aria-label={`Delete ${s.subjectCode}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-semibold text-[#0F274A] dark:text-white">
                {editingId ? 'Edit Exam Schedule' : 'Schedule Examination'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {subjects.length === 0 ? (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Please add at least one subject under <strong>Subjects</strong> (or load sample university data) before scheduling an exam.
              </p>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Subject</label>
                  <select
                    required
                    value={subjectId}
                    onChange={(e) => {
                      setSubjectId(e.target.value);
                      const matched = subjects.find((x) => x.id === e.target.value);
                      if (matched && !editingId) setInvigilatorName(matched.professorName);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  >
                    {subjects.map((subj) => (
                      <option key={subj.id} value={subj.id}>
                        {subj.code} — {subj.name} ({subj.program} Sem {subj.semester})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-sm font-medium mb-1">Date</label>
                    <input
                      type="date"
                      required
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Start</label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">End</label>
                    <input
                      type="time"
                      required
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium mb-1">Hall / Room</label>
                    <select
                      value={room}
                      onChange={(e) => setRoom(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                    >
                      {EXAM_ROOMS.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Session</label>
                    <select
                      value={session}
                      onChange={(e) => setSession(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                    >
                      {EXAM_SESSIONS.map((ses) => <option key={ses} value={ses}>{ses}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Invigilator Name</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={invigilatorName}
                    onChange={(e) => setInvigilatorName(e.target.value)}
                    placeholder="e.g., Dr. Arvind Sharma"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={published}
                    onChange={(e) => setPublished(e.target.checked)}
                    className="w-4 h-4 accent-[#0F274A]"
                  />
                  <span>Publish immediately &amp; notify students</span>
                </label>

                {liveConflict && (
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-300">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Room conflict: <strong>{liveConflict.subjectCode}</strong> is already assigned to {liveConflict.room} from {liveConflict.startTime} to {liveConflict.endTime}.
                    </span>
                  </div>
                )}

                {formError && <p className="text-sm text-red-700 dark:text-red-400">{formError}</p>}

                <div className="pt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 text-sm font-medium border border-slate-300 dark:border-[#1E2D4A] rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || Boolean(liveConflict)}
                    className="px-5 py-2 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Saving...' : editingId ? 'Update Schedule' : 'Save Schedule'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Exam Schedule?"
        message={`This will permanently remove ${deleteTarget?.subjectCode} scheduled for ${deleteTarget ? formatReadableDate(deleteTarget.examDate) : ''}.`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
