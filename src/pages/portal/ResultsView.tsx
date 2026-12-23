import React, { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, getDocs, limit, query, serverTimestamp, where } from 'firebase/firestore';
import { Download, Scale, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { computeCGPA, computeSGPA, getDivisionLabel } from '../../lib/cbcs';
import { downloadReportCardPDF, exportCSV } from '../../lib/exports';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { FIELD_LIMITS, GradeRecord } from '../../lib/types';
import { EmptyState, SkeletonRows, StatCell } from '../../components/ui/DataPrimitives';

export function ResultsView() {
  const { user, profile, authReady, isAdmin } = useAuth();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [semFilter, setSemFilter] = useState<number | 'all'>('all');

  // Appeal modal state
  const [appealTarget, setAppealTarget] = useState<GradeRecord | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [appealError, setAppealError] = useState('');

  useEffect(() => {
    const load = async () => {
      if (!authReady || !user) return;
      setLoading(true);
      try {
        const q = query(
          collection(db, 'grades'),
          where('studentUid', '==', user.uid),
          where('published', '==', true),
          limit(100),
        );
        const snap = await getDocs(q).catch((e) => handleFirestoreError(e, OperationType.LIST, 'grades'));
        setGrades(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) }))
            .sort((a, b) => a.semester - b.semester || a.subjectCode.localeCompare(b.subjectCode)),
        );
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [authReady, user?.uid]);

  const semesters = useMemo(
    () => Array.from(new Set(grades.map((g) => g.semester))).sort((a, b) => a - b),
    [grades],
  );

  const visibleGrades = useMemo(
    () => (semFilter === 'all' ? grades : grades.filter((g) => g.semester === semFilter)),
    [grades, semFilter],
  );

  const sgpa = useMemo(() => computeSGPA(visibleGrades), [visibleGrades]);
  const cgpa = useMemo(() => computeCGPA(grades), [grades]);
  const totalCredits = useMemo(() => visibleGrades.reduce((s, g) => s + g.credits, 0), [visibleGrades]);
  const earnedCredits = useMemo(
    () => visibleGrades.filter((g) => g.status === 'Pass').reduce((s, g) => s + g.credits, 0),
    [visibleGrades],
  );
  const hasBacklog = visibleGrades.some((g) => g.status === 'Fail');

  const handleDownloadPDF = async () => {
    if (!profile) return;
    await downloadReportCardPDF(profile, grades, undefined, semFilter);
    pushToast('Official PDF Report Card downloaded.');
  };

  const handleExportCSV = () => {
    exportCSV(
      `SSU_Transcript_${profile?.identifier || 'Student'}.csv`,
      ['Semester', 'Code', 'Subject', 'Credits', 'Internal (30)', 'External (70)', 'Total (100)', 'Grade', 'Grade Point', 'Status'],
      visibleGrades.map((g) => [
        g.semester, g.subjectCode, g.subjectName, g.credits, g.internalMarks,
        g.externalMarks, g.totalMarks, g.gradeLetter, g.gradePoint, g.status,
      ]),
    );
    pushToast('Transcript exported as CSV.');
  };

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !appealTarget) return;
    setAppealError('');
    const cleanReason = reason.trim();
    if (cleanReason.length < FIELD_LIMITS.reasonMin || cleanReason.length > FIELD_LIMITS.reasonMax) {
      setAppealError('Please explain your re-evaluation reason (10–600 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'reEvaluations'), {
        gradeId: appealTarget.id,
        studentUid: user.uid,
        studentName: profile.displayName,
        rollNumber: profile.identifier,
        subjectCode: appealTarget.subjectCode,
        subjectName: appealTarget.subjectName,
        department: appealTarget.department,
        professorUid: appealTarget.professorUid,
        previousTotal: appealTarget.totalMarks,
        previousGrade: appealTarget.gradeLetter,
        reason: cleanReason,
        status: 'Submitted',
        reviewerRemarks: '',
        reviewedByUid: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        recipientUid: appealTarget.professorUid,
        audience: 'user',
        title: `New Appeal: ${appealTarget.subjectCode}`,
        message: `${profile.displayName} (${profile.identifier}) requested re-evaluation for ${appealTarget.subjectName}.`,
        category: 'Appeal',
        read: false,
        senderUid: user.uid,
        createdAt: serverTimestamp(),
      });
      pushToast(`Re-evaluation appeal submitted for ${appealTarget.subjectCode}.`);
      setAppealTarget(null);
      setReason('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reEvaluations');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2D4A] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">Results &amp; Report Card</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {profile?.displayName} <span aria-hidden="true">·</span>{' '}
            <span className="font-mono">{profile?.identifier}</span> <span aria-hidden="true">·</span> {profile?.program}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={visibleGrades.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#111C30] border border-slate-300 dark:border-[#1E2D4A] rounded-lg hover:bg-slate-50 dark:hover:bg-[#16233D] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPDF()}
            disabled={visibleGrades.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download PDF Report Card
          </button>
        </div>
      </header>

      {grades.length > 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCell label={semFilter === 'all' ? 'Overall SGPA' : `Sem ${semFilter} SGPA`} value={sgpa.toFixed(2)} meta="Out of 10.00" />
            <StatCell label="Cumulative CGPA" value={cgpa.toFixed(2)} meta={getDivisionLabel(cgpa, hasBacklog)} />
            <StatCell label="Credits Earned" value={`${earnedCredits} / ${totalCredits}`} meta="CBCS credit weight" />
            <StatCell label="Result Standing" value={hasBacklog ? 'Reappear' : 'Passed'} meta={`${visibleGrades.length} courses`} />
          </div>

          {semesters.length > 1 && (
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#0E1729] rounded-lg">
              <button
                type="button"
                onClick={() => setSemFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  semFilter === 'all'
                    ? 'bg-white dark:bg-[#111C30] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All Semesters
              </button>
              {semesters.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSemFilter(s)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    semFilter === s
                      ? 'bg-white dark:bg-[#111C30] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Sem {s}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {loading ? (
        <SkeletonRows rows={5} cols={7} />
      ) : visibleGrades.length === 0 ? (
        <EmptyState
          title="No published results yet"
          description={
            isAdmin
              ? 'Load sample university data from Overview or publish grades linked to your account in Marks & Grading.'
              : 'Your official CBCS transcript will appear here as soon as faculty publish your semester grades.'
          }
        />
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2D4A] bg-slate-50 dark:bg-[#0E1729] text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">Course</th>
                <th className="py-3 px-4 text-right">Credits</th>
                <th className="py-3 px-4 text-right">Internal</th>
                <th className="py-3 px-4 text-right">External</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-center">Grade</th>
                <th className="py-3 px-4 text-right">Result</th>
                <th className="py-3 px-4 text-right">Appeal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D4A]">
              {visibleGrades.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50/70 dark:hover:bg-[#16233D]/50 transition-colors">
                  <td className="py-3 px-4">
                    <span className="font-mono text-xs font-semibold text-[#0F274A] dark:text-blue-400">
                      {g.subjectCode}
                    </span>
                    <span className="text-xs text-slate-400 ml-2">Sem {g.semester}</span>
                    <div className="text-slate-900 dark:text-slate-100">{g.subjectName}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{g.credits}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">{g.internalMarks}/30</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">{g.externalMarks}/70</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{g.totalMarks}</td>
                  <td className="py-3 px-4 text-center font-mono font-semibold text-[#0F274A] dark:text-blue-300">
                    {g.gradeLetter} <span className="text-xs font-normal text-slate-400">({g.gradePoint})</span>
                  </td>
                  <td className={`py-3 px-4 text-right text-xs font-medium ${g.status === 'Pass' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                    {g.status}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setAppealTarget(g);
                        setReason('');
                        setAppealError('');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F274A] dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      Appeal
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {appealTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-semibold text-[#0F274A] dark:text-white">
                Request Re-evaluation
              </h2>
              <button type="button" onClick={() => setAppealTarget(null)} className="text-slate-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              <strong>{appealTarget.subjectCode}</strong> — {appealTarget.subjectName}<br />
              <span className="text-xs text-slate-500">
                Current Score: {appealTarget.totalMarks}/100 · Grade {appealTarget.gradeLetter}
              </span>
            </p>
            <form onSubmit={handleSubmitAppeal} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Reason for Appeal</label>
                <textarea
                  rows={4}
                  required
                  maxLength={FIELD_LIMITS.reasonMax}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe the section, question, or re-totalling concern clearly..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] resize-y"
                />
              </div>
              {appealError && <p className="text-sm text-red-700 dark:text-red-400">{appealError}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setAppealTarget(null)} className="px-4 py-2 text-sm border border-slate-300 dark:border-[#1E2D4A] rounded-lg cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 text-sm font-medium text-white bg-[#0F274A] dark:bg-blue-600 rounded-lg cursor-pointer">
                  {submitting ? 'Submitting...' : 'Submit Appeal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
