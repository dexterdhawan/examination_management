import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { computeCbcsGrade, formatTimestamp } from '../../lib/cbcs';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { AppealStatus, GradeRecord, ReEvaluation } from '../../lib/types';
import { EmptyState, SkeletonRows } from '../../components/ui/DataPrimitives';

export function AppealsView() {
  const { user, authReady, isAdmin, isProfessor } = useAuth();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [appeals, setAppeals] = useState<ReEvaluation[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');

  // Reviewer modal
  const [reviewing, setReviewing] = useState<ReEvaluation | null>(null);
  const [decision, setDecision] = useState<AppealStatus>('Under Review');
  const [remarks, setRemarks] = useState('');
  const [revInternal, setRevInternal] = useState<string>('');
  const [revExternal, setRevExternal] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const q = isAdmin
        ? query(collection(db, 'reEvaluations'), limit(100))
        : isProfessor
          ? query(collection(db, 'reEvaluations'), where('professorUid', '==', user.uid), limit(100))
          : query(collection(db, 'reEvaluations'), where('studentUid', '==', user.uid), limit(50));
      const snap = await getDocs(q).catch((e) => handleFirestoreError(e, OperationType.LIST, 'reEvaluations'));
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ReEvaluation, 'id'>) }))
        .sort((a, b) => {
          const tA = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tB = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tB - tA;
        });
      setAppeals(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid, isAdmin, isProfessor]);

  const openReview = async (a: ReEvaluation) => {
    setReviewing(a);
    setDecision(a.status === 'Submitted' ? 'Under Review' : a.status);
    setRemarks(a.reviewerRemarks || '');
    setRevInternal('');
    setRevExternal('');
    try {
      const gSnap = await getDoc(doc(db, 'grades', a.gradeId));
      if (gSnap.exists()) {
        const g = gSnap.data() as GradeRecord;
        setRevInternal(String(g.internalMarks));
        setRevExternal(String(g.externalMarks));
      }
    } catch {
      // Allow manual remarks review even if grade doc read fails
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reviewing) return;
    setSaving(true);
    try {
      const batch = writeBatch(db);
      const appealRef = doc(db, 'reEvaluations', reviewing.id);

      const appealUpdate: Record<string, unknown> = {
        status: decision,
        reviewerRemarks: remarks.trim().slice(0, 500),
        reviewedByUid: user.uid,
        updatedAt: serverTimestamp(),
      };

      if (decision === 'Approved' && revInternal !== '' && revExternal !== '') {
        const ni = Math.max(0, Math.min(30, Number(revInternal)));
        const ne = Math.max(0, Math.min(70, Number(revExternal)));
        const calc = computeCbcsGrade(ni, ne, 100);
        appealUpdate.revisedInternal = ni;
        appealUpdate.revisedExternal = ne;

        batch.update(doc(db, 'grades', reviewing.gradeId), {
          internalMarks: ni,
          externalMarks: ne,
          totalMarks: calc.totalMarks,
          gradeLetter: calc.gradeLetter,
          gradePoint: calc.gradePoint,
          status: calc.status,
          updatedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      }

      batch.update(appealRef, appealUpdate);

      if (!reviewing.studentUid.startsWith('sample-')) {
        batch.set(doc(collection(db, 'notifications')), {
          recipientUid: reviewing.studentUid,
          audience: 'user',
          title: `Appeal ${decision}: ${reviewing.subjectCode}`,
          message: remarks.trim()
            ? `${reviewing.subjectCode} re-evaluation status: ${decision}. Remarks: ${remarks.trim().slice(0, 180)}`
            : `${reviewing.subjectCode} re-evaluation request is now marked ${decision}.`,
          category: 'Appeal',
          read: false,
          senderUid: user.uid,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      pushToast(`Appeal updated to ${decision}.`);
      setReviewing(null);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reEvaluations/${reviewing.id}`);
    } finally {
      setSaving(false);
    }
  };

  const visible = statusFilter === 'All' ? appeals : appeals.filter((a) => a.status === statusFilter);
  const canReview = isAdmin || isProfessor;

  const statusColor = (status: AppealStatus) => {
    if (status === 'Approved') return 'text-emerald-700 dark:text-emerald-400';
    if (status === 'Rejected') return 'text-red-700 dark:text-red-400';
    if (status === 'Under Review') return 'text-amber-700 dark:text-amber-400';
    return 'text-[#0F274A] dark:text-blue-400';
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2D4A] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">
            Re-evaluation &amp; Grade Appeals
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {canReview
              ? 'Review student re-evaluation requests and atomically update approved scores.'
              : 'Track your submitted grade appeals. To file a new request, open My Results and select Appeal on any course.'}
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#0E1729] rounded-lg">
          {['All', 'Submitted', 'Under Review', 'Approved', 'Rejected'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white dark:bg-[#111C30] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </header>

      {loading ? (
        <SkeletonRows rows={5} cols={5} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No re-evaluation appeals found"
          description={
            canReview
              ? 'Student re-evaluation submissions will appear here for faculty review.'
              : 'You have not submitted any grade appeals matching this status.'
          }
        />
      ) : (
        <div className="space-y-4">
          {visible.map((a) => (
            <article
              key={a.id}
              className="bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl p-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
            >
              <div className="space-y-2 max-w-3xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-[#0F274A] dark:text-blue-400">{a.subjectCode}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  {a.studentName} ({a.rollNumber})
                  <span className="mx-2" aria-hidden="true">·</span>
                  {formatTimestamp(a.createdAt)}
                </p>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{a.subjectName}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{a.reason}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Previous Score: <span className="font-mono tabular-nums font-medium">{a.previousTotal}/100 ({a.previousGrade})</span>
                  {typeof a.revisedInternal === 'number' && typeof a.revisedExternal === 'number' && (
                    <>
                      <span className="mx-2" aria-hidden="true">·</span>
                      Revised: <span className="font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                        {a.revisedInternal + a.revisedExternal}/100
                      </span>
                    </>
                  )}
                </p>
                {a.reviewerRemarks && (
                  <p className="text-xs text-slate-700 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-[#1E2D4A]">
                    <strong>Reviewer Remarks:</strong> {a.reviewerRemarks}
                  </p>
                )}
              </div>

              <div className="flex md:flex-col items-center md:items-end gap-3 shrink-0">
                <span className={`text-xs font-semibold ${statusColor(a.status)}`}>{a.status}</span>
                {canReview && (
                  <button
                    type="button"
                    onClick={() => void openReview(a)}
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Review Appeal
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {reviewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-semibold text-[#0F274A] dark:text-white">
                Review · {reviewing.subjectCode}
              </h2>
              <button type="button" onClick={() => setReviewing(null)} className="text-slate-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {reviewing.studentName} ({reviewing.rollNumber}) · Previous: {reviewing.previousTotal}/100 ({reviewing.previousGrade})
            </p>
            <form onSubmit={handleSaveReview} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Decision Status</label>
                <select
                  value={decision}
                  onChange={(e) => setDecision(e.target.value as AppealStatus)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                >
                  <option value="Under Review">Under Review</option>
                  <option value="Approved">Approved (Update Score)</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>

              {decision === 'Approved' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium mb-1">Revised Internal (0–30)</label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      required
                      value={revInternal}
                      onChange={(e) => setRevInternal(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Revised External (0–70)</label>
                    <input
                      type="number"
                      min={0}
                      max={70}
                      step={0.5}
                      required
                      value={revExternal}
                      onChange={(e) => setRevExternal(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium mb-1">Reviewer Remarks</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter evaluation findings and explanation..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] resize-y"
                />
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <button type="button" onClick={() => setReviewing(null)} className="px-4 py-2 text-sm border border-slate-300 dark:border-[#1E2D4A] rounded-lg cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium text-white bg-[#0F274A] dark:bg-blue-600 rounded-lg cursor-pointer">
                  {saving ? 'Saving...' : 'Save Decision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
