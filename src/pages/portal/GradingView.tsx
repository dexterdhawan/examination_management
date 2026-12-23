import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { Download, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { computeCbcsGrade } from '../../lib/cbcs';
import { exportCSV } from '../../lib/exports';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { DirectoryEntry, EXAM_SESSIONS, GradeRecord, Subject } from '../../lib/types';
import { ConfirmModal, EmptyState, SkeletonRows } from '../../components/ui/DataPrimitives';

export function GradingView() {
  const { user, authReady, isAdmin } = useAuth();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<DirectoryEntry[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');

  // Form modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GradeRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GradeRecord | null>(null);

  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedStudentUid, setSelectedStudentUid] = useState('');
  const [studentName, setStudentName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [session, setSession] = useState<string>(EXAM_SESSIONS[0]);
  const [internalMarks, setInternalMarks] = useState(24);
  const [externalMarks, setExternalMarks] = useState(54);
  const [published, setPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadData = async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const grdQuery = isAdmin
        ? query(collection(db, 'grades'), limit(200))
        : query(collection(db, 'grades'), where('professorUid', '==', user.uid), limit(100));

      const [grdSnap, subjSnap, dirSnap] = await Promise.all([
        getDocs(grdQuery).catch((e) => handleFirestoreError(e, OperationType.LIST, 'grades')),
        getDocs(query(collection(db, 'subjects'), where('credits', '>', 0), limit(100))).catch((e) =>
          handleFirestoreError(e, OperationType.LIST, 'subjects'),
        ),
        getDocs(query(collection(db, 'studentDirectory'), limit(100))).catch(() => null),
      ]);

      setGrades(
        grdSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) }))
          .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber) || a.subjectCode.localeCompare(b.subjectCode)),
      );
      setSubjects(subjSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Subject, 'id'>) })));
      if (dirSnap) {
        setStudents(
          dirSnap.docs
            .map((d) => d.data() as DirectoryEntry)
            .filter((entry) => entry.role === 'student' || isAdmin),
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid, isAdmin]);

  const filtered = useMemo(() => {
    return grades.filter((g) => {
      if (subjectFilter !== 'All' && g.subjectCode !== subjectFilter) return false;
      if (searchTerm.trim()) {
        const t = searchTerm.toLowerCase();
        return (
          g.studentName.toLowerCase().includes(t) ||
          g.rollNumber.toLowerCase().includes(t) ||
          g.subjectCode.toLowerCase().includes(t)
        );
      }
      return true;
    });
  }, [grades, subjectFilter, searchTerm]);

  const liveCalc = useMemo(
    () => computeCbcsGrade(internalMarks, externalMarks, 100),
    [internalMarks, externalMarks],
  );

  const openCreate = () => {
    setEditing(null);
    const firstSubj = subjects[0];
    setSelectedSubjectId(firstSubj?.id || '');
    const firstStu = students[0];
    setSelectedStudentUid(firstStu?.uid || '');
    setStudentName(firstStu?.displayName || '');
    setRollNumber(firstStu?.identifier || '');
    setSession(EXAM_SESSIONS[0]);
    setInternalMarks(24);
    setExternalMarks(54);
    setPublished(true);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (g: GradeRecord) => {
    setEditing(g);
    setSelectedSubjectId(g.subjectId);
    setSelectedStudentUid(g.studentUid);
    setStudentName(g.studentName);
    setRollNumber(g.rollNumber);
    setSession(g.session);
    setInternalMarks(g.internalMarks);
    setExternalMarks(g.externalMarks);
    setPublished(g.published);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError('');

    if (internalMarks < 0 || internalMarks > 30) {
      setFormError('Internal marks must be between 0 and 30.');
      return;
    }
    if (externalMarks < 0 || externalMarks > 70) {
      setFormError('External marks must be between 0 and 70.');
      return;
    }
    if (studentName.trim().length < 2 || rollNumber.trim().length < 2) {
      setFormError('Please provide student name and roll number.');
      return;
    }

    const subj = subjects.find((s) => s.id === selectedSubjectId);
    if (!editing && !subj) {
      setFormError('Please select a subject.');
      return;
    }

    const calc = computeCbcsGrade(internalMarks, externalMarks, 100);
    setSaving(true);
    try {
      if (editing) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'grades', editing.id), {
          internalMarks: Number(internalMarks),
          externalMarks: Number(externalMarks),
          totalMarks: calc.totalMarks,
          gradeLetter: calc.gradeLetter,
          gradePoint: calc.gradePoint,
          status: calc.status,
          published,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        if (published && !editing.published && !editing.studentUid.startsWith('sample-')) {
          batch.set(doc(collection(db, 'notifications')), {
            recipientUid: editing.studentUid,
            audience: 'user',
            title: `Result Published: ${editing.subjectCode}`,
            message: `Your grade for ${editing.subjectName} is now available (${calc.gradeLetter} · ${calc.totalMarks}/100).`,
            category: 'Grade',
            read: false,
            senderUid: user.uid,
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
        pushToast(`Updated grade for ${editing.rollNumber} (${calc.gradeLetter}).`);
      } else if (subj) {
        const resolvedUid = selectedStudentUid.trim() || `manual-${rollNumber.trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`;
        const batch = writeBatch(db);
        batch.set(doc(collection(db, 'grades')), {
          studentUid: resolvedUid,
          studentName: studentName.trim(),
          rollNumber: rollNumber.trim().toUpperCase(),
          subjectId: subj.id,
          subjectCode: subj.code,
          subjectName: subj.name,
          department: subj.department,
          program: subj.program,
          semester: subj.semester,
          credits: subj.credits,
          session,
          internalMarks: Number(internalMarks),
          externalMarks: Number(externalMarks),
          totalMarks: calc.totalMarks,
          gradeLetter: calc.gradeLetter,
          gradePoint: calc.gradePoint,
          status: calc.status,
          published,
          professorUid: isAdmin ? subj.professorUid || user.uid : user.uid,
          updatedByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (published && !resolvedUid.startsWith('sample-') && !resolvedUid.startsWith('manual-')) {
          batch.set(doc(collection(db, 'notifications')), {
            recipientUid: resolvedUid,
            audience: 'user',
            title: `New Grade Published: ${subj.code}`,
            message: `${subj.name}: ${calc.totalMarks}/100 · Grade ${calc.gradeLetter} (${calc.status}).`,
            category: 'Grade',
            read: false,
            senderUid: user.uid,
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
        pushToast(`Recorded ${calc.gradeLetter} (${calc.totalMarks}/100) for ${rollNumber.toUpperCase()}.`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'grades');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (g: GradeRecord) => {
    if (!user) return;
    const next = !g.published;
    try {
      await updateDoc(doc(db, 'grades', g.id), { published: next, updatedByUid: user.uid, updatedAt: serverTimestamp() });
      pushToast(next ? `Published ${g.subjectCode} for ${g.rollNumber}.` : 'Moved grade to draft.');
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `grades/${g.id}`);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, 'grades', deleteTarget.id));
      pushToast(`Deleted grade entry for ${deleteTarget.rollNumber}.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `grades/${deleteTarget.id}`);
    }
  };

  const handleExportCSV = () => {
    exportCSV(
      'SSU_Marksheet_Export.csv',
      ['Roll Number', 'Student Name', 'Code', 'Subject', 'Program', 'Semester', 'Credits', 'Internal (30)', 'External (70)', 'Total (100)', 'Grade', 'Grade Point', 'Status', 'Published', 'Session'],
      filtered.map((g) => [
        g.rollNumber, g.studentName, g.subjectCode, g.subjectName, g.program,
        g.semester, g.credits, g.internalMarks, g.externalMarks, g.totalMarks,
        g.gradeLetter, g.gradePoint, g.status, g.published ? 'Yes' : 'No', g.session,
      ]),
    );
    pushToast('Marksheet exported as CSV.');
  };

  const subjectCodes = Array.from(new Set(grades.map((g) => g.subjectCode))).sort();

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2D4A] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">Marks &amp; CBCS Grading</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Record internal (0–30) and external (0–70) marks with automatic 10-point Indian CBCS grade calculation.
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
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Enter Marks
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by roll number, student name, or subject code..."
            className="w-full pl-10 pr-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30]"
          />
        </div>
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="sm:col-span-4 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30]"
        >
          <option value="All">All Subjects</option>
          {subjectCodes.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {loading ? (
        <SkeletonRows rows={6} cols={7} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No grade entries found"
          description="Record internal and external marks for students to compute CBCS grades automatically."
          actionLabel="Enter First Grade"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2D4A] bg-slate-50 dark:bg-[#0E1729] text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Course</th>
                <th className="py-3 px-4 text-right">Internal</th>
                <th className="py-3 px-4 text-right">External</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-center">Grade</th>
                <th className="py-3 px-4 text-right">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D4A]">
              {filtered.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50/70 dark:hover:bg-[#16233D]/50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{g.studentName}</div>
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400">{g.rollNumber}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-mono text-xs font-semibold text-[#0F274A] dark:text-blue-400">{g.subjectCode}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 truncate max-w-[200px]">{g.subjectName}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{g.internalMarks}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">{g.externalMarks}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{g.totalMarks}</td>
                  <td className="py-3 px-4 text-center font-mono font-semibold text-[#0F274A] dark:text-blue-300">
                    {g.gradeLetter} <span className="text-xs text-slate-400 font-normal">({g.gradePoint})</span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void togglePublish(g)}
                      className={`text-xs font-medium hover:underline cursor-pointer ${
                        !g.published
                          ? 'text-amber-700 dark:text-amber-400'
                          : g.status === 'Pass'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {!g.published ? 'Draft' : g.status}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button type="button" onClick={() => openEdit(g)} className="p-1.5 text-slate-500 hover:text-[#0F274A] dark:hover:text-blue-400 cursor-pointer" aria-label="Edit grade">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      {isAdmin && (
                        <button type="button" onClick={() => setDeleteTarget(g)} className="p-1.5 text-slate-500 hover:text-red-700 dark:hover:text-red-400 cursor-pointer" aria-label="Delete grade">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-semibold text-[#0F274A] dark:text-white">
                {editing ? `Update Marks · ${editing.subjectCode}` : 'Enter Student Marks'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-500 hover:text-slate-900 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {!editing && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">Subject</label>
                    <select
                      required
                      value={selectedSubjectId}
                      onChange={(e) => setSelectedSubjectId(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>{s.code} — {s.name} ({s.program} Sem {s.semester})</option>
                      ))}
                    </select>
                  </div>

                  {students.length > 0 && (
                    <div>
                      <label className="block text-sm font-medium mb-1">Select Registered Student</label>
                      <select
                        value={selectedStudentUid}
                        onChange={(e) => {
                          setSelectedStudentUid(e.target.value);
                          const match = students.find((st) => st.uid === e.target.value);
                          if (match) {
                            setStudentName(match.displayName);
                            setRollNumber(match.identifier);
                          }
                        }}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                      >
                        <option value="">Manual entry</option>
                        {students.map((st) => (
                          <option key={st.uid} value={st.uid}>{st.displayName} ({st.identifier})</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Student Name</label>
                      <input
                        type="text"
                        required
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Roll Number</label>
                      <input
                        type="text"
                        required
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                        placeholder="SSU/BCA/23/001"
                        className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Internal Marks (0–30)</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={0.5}
                    required
                    value={internalMarks}
                    onChange={(e) => setInternalMarks(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">External Marks (0–70)</label>
                  <input
                    type="number"
                    min={0}
                    max={70}
                    step={0.5}
                    required
                    value={externalMarks}
                    onChange={(e) => setExternalMarks(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  />
                </div>
              </div>

              {/* Live CBCS Preview */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2D4A] grid grid-cols-4 gap-2 text-center">
                <div>
                  <p className="text-[11px] text-slate-500">Total</p>
                  <p className="font-mono font-semibold text-base text-slate-900 dark:text-white tabular-nums">{liveCalc.totalMarks}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Grade</p>
                  <p className="font-mono font-semibold text-base text-[#0F274A] dark:text-blue-400">{liveCalc.gradeLetter}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Point</p>
                  <p className="font-mono font-semibold text-base text-slate-900 dark:text-white tabular-nums">{liveCalc.gradePoint}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Result</p>
                  <p className={`text-sm font-semibold mt-0.5 ${liveCalc.status === 'Pass' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                    {liveCalc.status}
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="w-4 h-4 accent-[#0F274A]"
                />
                <span>Publish grade to student transcript</span>
              </label>

              {formError && <p className="text-sm text-red-700 dark:text-red-400">{formError}</p>}

              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-slate-300 dark:border-[#1E2D4A] rounded-lg cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-white bg-[#0F274A] dark:bg-blue-600 rounded-lg cursor-pointer">
                  {saving ? 'Saving...' : 'Save Grade'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Grade Entry?"
        message={`Permanently delete ${deleteTarget?.subjectCode} marks for ${deleteTarget?.studentName}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
