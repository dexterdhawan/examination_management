import React, { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { BookPlus, Edit2, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { seedStarterSubjects } from '../../lib/seedData';
import { DEPARTMENTS, DirectoryEntry, FIELD_LIMITS, PROGRAMS_BY_DEPT, Subject } from '../../lib/types';
import { ConfirmModal, EmptyState, SkeletonRows } from '../../components/ui/DataPrimitives';

function extractReadableError(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed.error) return parsed.error;
    } catch {
      return err.message;
    }
    return err.message;
  }
  return 'Unable to complete the subject operation. Please verify inputs and permissions.';
}

export function SubjectsView() {
  const { user, profile, authReady, isAdmin } = useAuth();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [faculty, setFaculty] = useState<DirectoryEntry[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [program, setProgram] = useState<string>(PROGRAMS_BY_DEPT[DEPARTMENTS[0]][0]);
  const [semester, setSemester] = useState(6);
  const [credits, setCredits] = useState(4);
  const [professorUid, setProfessorUid] = useState('');
  const [professorName, setProfessorName] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    if (!authReady || !user) return;
    setLoading(true);
    setLoadError('');
    try {
      const [subjSnap, dirSnap] = await Promise.all([
        getDocs(query(collection(db, 'subjects'), where('credits', '>', 0), limit(100))).catch((e) =>
          handleFirestoreError(e, OperationType.LIST, 'subjects'),
        ),
        getDocs(query(collection(db, 'studentDirectory'), limit(100))).catch(() => null),
      ]);
      setSubjects(
        subjSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Subject, 'id'>) }))
          .sort((a, b) => a.code.localeCompare(b.code)),
      );
      if (dirSnap) {
        setFaculty(
          dirSnap.docs
            .map((d) => d.data() as DirectoryEntry)
            .filter((entry) => entry.role === 'professor' || entry.role === 'admin'),
        );
      }
    } catch (err) {
      setLoadError(extractReadableError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid]);

  const handleLoadStarterSubjects = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      const added = await seedStarterSubjects(user.uid);
      if (added === 0) {
        pushToast('All starter Sri Sai University subjects are already added.', 'info');
      } else {
        pushToast(`Added ${added} starter Sri Sai University subjects.`);
      }
      await loadData();
    } catch (err) {
      pushToast(extractReadableError(err), 'error');
    } finally {
      setSeeding(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setCode('');
    setName('');
    setDepartment(DEPARTMENTS[0]);
    setProgram(PROGRAMS_BY_DEPT[DEPARTMENTS[0]][0]);
    setSemester(6);
    setCredits(4);
    setProfessorUid(user?.uid || '');
    setProfessorName(profile?.displayName || 'Faculty Examiner');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (s: Subject) => {
    setEditingId(s.id);
    setCode(s.code);
    setName(s.name);
    setDepartment(s.department);
    setProgram(s.program);
    setSemester(s.semester);
    setCredits(s.credits);
    setProfessorUid(s.professorUid);
    setProfessorName(s.professorName);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError('');

    // Normalize spaces, underscores, or slashes into hyphens for strict rule compliance
    const cleanCode = code
      .trim()
      .toUpperCase()
      .replace(/[\s_/]+/g, '-')
      .replace(/-+/g, '-');
    const cleanName = name.trim();
    const cleanProfName = professorName.trim() || profile?.displayName || 'Faculty Examiner';
    const cleanSem = Math.round(Number(semester));
    const cleanCredits = Math.round(Number(credits));

    if (!FIELD_LIMITS.subjectCodePattern.test(cleanCode) || cleanCode.length < 2 || cleanCode.length > 24) {
      setFormError('Subject code must be 2–24 characters using letters, numbers, or hyphens (e.g., BCA-601).');
      return;
    }
    if (cleanName.length < 2 || cleanName.length > 120) {
      setFormError('Please enter a subject title (2–120 characters).');
      return;
    }
    if (cleanProfName.length < 2 || cleanProfName.length > 120) {
      setFormError('Please enter a valid faculty display name (2–120 characters).');
      return;
    }
    if (!Number.isInteger(cleanSem) || cleanSem < 1 || cleanSem > 8) {
      setFormError('Semester must be an integer between 1 and 8.');
      return;
    }
    if (!Number.isInteger(cleanCredits) || cleanCredits < 1 || cleanCredits > 8) {
      setFormError('Credits must be an integer between 1 and 8.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: cleanCode,
        name: cleanName,
        department,
        program,
        semester: cleanSem,
        credits: cleanCredits,
        professorUid: professorUid || user.uid,
        professorName: cleanProfName,
        maxInternal: 30,
        maxExternal: 70,
        updatedAt: serverTimestamp(),
      };
      if (editingId) {
        await updateDoc(doc(db, 'subjects', editingId), payload);
        pushToast(`Updated ${cleanCode}.`);
      } else {
        await addDoc(collection(db, 'subjects'), { ...payload, createdAt: serverTimestamp() });
        pushToast(`Added subject ${cleanCode}.`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      const readable = extractReadableError(err);
      setFormError(readable);
      pushToast(`Could not save subject: ${readable}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, 'subjects', deleteTarget.id));
      pushToast(`Removed ${deleteTarget.code}.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      pushToast(extractReadableError(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2D4A] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">Academic Subjects</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Manage university courses, CBCS credits, and assigned faculty examiners (30 Internal + 70 External).
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleLoadStarterSubjects()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#111C30] border border-slate-300 dark:border-[#1E2D4A] rounded-lg hover:bg-slate-50 dark:hover:bg-[#16233D] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <BookPlus className="w-4 h-4" />
              {seeding ? 'Adding...' : 'Add Starter Subjects'}
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Subject
            </button>
          </div>
        )}
      </header>

      {loadError && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-300">
          Could not load subjects: {loadError}
        </div>
      )}

      {loading ? (
        <SkeletonRows rows={5} cols={5} />
      ) : subjects.length === 0 ? (
        <EmptyState
          title="No subjects registered yet"
          description={
            isAdmin
              ? 'Click "Add Starter Subjects" to populate 12 Sri Sai University courses (BCA, B.Tech CSE, B.Pharm, MBA, LL.B) or create your own subject.'
              : 'No subjects have been assigned yet.'
          }
          actionLabel={isAdmin ? 'Add Starter Subjects (12)' : undefined}
          onAction={isAdmin ? () => void handleLoadStarterSubjects() : undefined}
        />
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2D4A] bg-slate-50 dark:bg-[#0E1729] text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Course Title</th>
                <th className="py-3 px-4">Department &amp; Program</th>
                <th className="py-3 px-4 text-right">Credits</th>
                <th className="py-3 px-4">Faculty Examiner</th>
                {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D4A]">
              {subjects.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-[#16233D]/50 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F274A] dark:text-blue-400 whitespace-nowrap">{s.code}</td>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{s.name}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {s.department} <span aria-hidden="true">·</span> {s.program} Sem {s.semester}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white">{s.credits}</td>
                  <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">{s.professorName}</td>
                  {isAdmin && (
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button type="button" onClick={() => openEdit(s)} className="p-1.5 text-slate-500 hover:text-[#0F274A] dark:hover:text-blue-400 cursor-pointer" aria-label={`Edit ${s.code}`}>
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(s)} className="p-1.5 text-slate-500 hover:text-red-700 dark:hover:text-red-400 cursor-pointer" aria-label={`Delete ${s.code}`}>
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-semibold text-[#0F274A] dark:text-white">
                {editingId ? 'Edit Subject' : 'Add Subject'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Code</label>
                  <input
                    type="text"
                    required
                    maxLength={24}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="BCA-601"
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium mb-1">Subject Title</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Cloud Computing"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Department</label>
                  <select
                    value={department}
                    onChange={(e) => {
                      setDepartment(e.target.value);
                      setProgram((PROGRAMS_BY_DEPT[e.target.value] || ['General'])[0]);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  >
                    {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Program</label>
                  <select
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  >
                    {(PROGRAMS_BY_DEPT[department] || ['BCA']).map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Semester</label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Semester {n}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Credits</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    step={1}
                    required
                    value={credits}
                    onChange={(e) => setCredits(Math.max(1, Math.min(8, Math.round(Number(e.target.value) || 1))))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Assign Faculty Account</label>
                  <select
                    value={professorUid}
                    onChange={(e) => {
                      setProfessorUid(e.target.value);
                      const f = faculty.find((x) => x.uid === e.target.value);
                      if (f) setProfessorName(f.displayName);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  >
                    <option value={user?.uid || ''}>{profile?.displayName || 'Self'} (Current)</option>
                    {faculty
                      .filter((f) => f.uid !== user?.uid)
                      .map((f) => (
                        <option key={f.uid} value={f.uid}>
                          {f.displayName} ({f.identifier})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={professorName}
                    onChange={(e) => setProfessorName(e.target.value)}
                    placeholder="Dr. Arvind Sharma"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  />
                </div>
              </div>

              {formError && <p className="text-sm text-red-700 dark:text-red-400" role="alert">{formError}</p>}

              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-slate-300 dark:border-[#1E2D4A] rounded-lg cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-white bg-[#0F274A] dark:bg-blue-600 rounded-lg cursor-pointer disabled:opacity-60">
                  {saving ? 'Saving...' : editingId ? 'Update Subject' : 'Save Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Subject?"
        message={`Remove ${deleteTarget?.code} — ${deleteTarget?.name} from the course catalog?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
