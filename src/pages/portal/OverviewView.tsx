import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { ArrowRight, Database, Download } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { computeCGPA, computeSGPA, formatReadableDate } from '../../lib/cbcs';
import { downloadAdmitCardPDF, downloadReportCardPDF } from '../../lib/exports';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { seedUniversitySampleData } from '../../lib/seedData';
import { AppRoute, ExamSchedule, GradeRecord, ReEvaluation } from '../../lib/types';
import { EmptyState, SkeletonRows, StatCell } from '../../components/ui/DataPrimitives';

export function OverviewView({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { user, profile, authReady, isAdmin, isProfessor, isStudent } = useAuth();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState<ExamSchedule[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [appeals, setAppeals] = useState<ReEvaluation[]>([]);
  const [subjectCount, setSubjectCount] = useState(0);
  const [alreadySeeded, setAlreadySeeded] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadDashboard = async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const schQuery = isAdmin
        ? query(collection(db, 'examSchedules'), limit(50))
        : query(collection(db, 'examSchedules'), where('published', '==', true), limit(50));

      const grdQuery = isAdmin
        ? query(collection(db, 'grades'), limit(100))
        : isProfessor
          ? query(collection(db, 'grades'), where('professorUid', '==', user.uid), limit(100))
          : query(collection(db, 'grades'), where('studentUid', '==', user.uid), where('published', '==', true), limit(100));

      const appQuery = isAdmin
        ? query(collection(db, 'reEvaluations'), limit(50))
        : isProfessor
          ? query(collection(db, 'reEvaluations'), where('professorUid', '==', user.uid), limit(50))
          : query(collection(db, 'reEvaluations'), where('studentUid', '==', user.uid), limit(50));

      const [schSnap, grdSnap, appSnap, subjSnap] = await Promise.all([
        getDocs(schQuery).catch((e) => handleFirestoreError(e, OperationType.LIST, 'examSchedules')),
        getDocs(grdQuery).catch((e) => handleFirestoreError(e, OperationType.LIST, 'grades')),
        getDocs(appQuery).catch((e) => handleFirestoreError(e, OperationType.LIST, 'reEvaluations')),
        getDocs(query(collection(db, 'subjects'), where('credits', '>', 0), limit(100))).catch((e) =>
          handleFirestoreError(e, OperationType.LIST, 'subjects'),
        ),
      ]);

      const schList = schSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ExamSchedule, 'id'>) }))
        .sort((a, b) => a.examDate.localeCompare(b.examDate));

      setSchedules(schList);
      setGrades(grdSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) })));
      setAppeals(appSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReEvaluation, 'id'>) })));
      setSubjectCount(subjSnap.size);

      if (isAdmin) {
        try {
          const seedSnap = await getDoc(doc(db, 'systemMeta', 'sampleSeed'));
          setAlreadySeeded(seedSnap.exists() && seedSnap.data()?.seeded === true);
        } catch {
          setAlreadySeeded(false);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid, isAdmin, isProfessor]);

  const handleSeedData = async () => {
    if (!user || !profile) return;
    setSeeding(true);
    try {
      const status = await seedUniversitySampleData(user.uid, profile.displayName);
      if (status === 'already-seeded') {
        pushToast('Sample university data has already been loaded.', 'info');
        setAlreadySeeded(true);
      } else {
        pushToast('Sri Sai University sample dataset loaded successfully.');
        setAlreadySeeded(true);
        await loadDashboard();
      }
    } finally {
      setSeeding(false);
    }
  };

  const upcomingExams = useMemo(() => {
    const filtered = isStudent && profile
      ? schedules.filter((s) => s.program === profile.program && s.semester === profile.semester)
      : schedules;
    return filtered.slice(0, 5);
  }, [schedules, isStudent, profile]);

  const studentGrades = useMemo(
    () => (isStudent ? grades : grades.filter((g) => g.studentUid === user?.uid)),
    [grades, isStudent, user?.uid],
  );
  const currentSGPA = useMemo(() => computeSGPA(studentGrades), [studentGrades]);
  const cgpa = useMemo(() => computeCGPA(studentGrades), [studentGrades]);
  const pendingAppeals = useMemo(
    () => appeals.filter((a) => a.status === 'Submitted' || a.status === 'Under Review').length,
    [appeals],
  );
  const passRate = useMemo(() => {
    if (grades.length === 0) return '—';
    const passed = grades.filter((g) => g.status === 'Pass').length;
    return `${Math.round((passed / grades.length) * 100)}%`;
  }, [grades]);

  const handleQuickReportCard = async () => {
    if (!profile) return;
    await downloadReportCardPDF(profile, studentGrades, undefined, 'all');
    pushToast('PDF Report Card downloaded.');
  };

  const handleQuickAdmitCard = async () => {
    if (!profile) return;
    const filtered = schedules.filter(
      (s) => s.published && s.program === profile.program && s.semester === profile.semester,
    );
    await downloadAdmitCardPDF(profile, filtered.length > 0 ? filtered : schedules.filter((s) => s.published));
    pushToast('PDF Admit Card downloaded.');
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2D4A] pb-6">
        <div>
          <p className="text-xs font-medium text-[#9F7C37] dark:text-[#D1B26E] mb-1">
            {profile?.department || 'Sri Sai University'} <span aria-hidden="true">·</span>{' '}
            {isAdmin ? 'Controller of Examinations' : isProfessor ? 'Faculty Examiner Desk' : `${profile?.program || 'BCA'} Semester ${profile?.semester || ''}`}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">
            Welcome, {profile?.displayName || 'User'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && !alreadySeeded && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedData()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Loading Sample Data...' : 'Load Sample University Data'}
            </button>
          )}
          {isStudent && (
            <>
              <button
                type="button"
                onClick={() => void handleQuickAdmitCard()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30] hover:bg-slate-50 dark:hover:bg-[#16233D] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Admit Card PDF
              </button>
              <button
                type="button"
                onClick={() => void handleQuickReportCard()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Report Card PDF
              </button>
            </>
          )}
        </div>
      </header>

      {/* Role-Specific KPI Row */}
      {isStudent ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCell label="Current SGPA" value={studentGrades.length ? currentSGPA.toFixed(2) : '—'} meta="10-point CBCS" />
          <StatCell label="Cumulative CGPA" value={studentGrades.length ? cgpa.toFixed(2) : '—'} meta={`${studentGrades.length} published courses`} />
          <StatCell label="Upcoming Exams" value={upcomingExams.length} meta={profile?.program} />
          <StatCell label="Active Appeals" value={pendingAppeals} meta="Re-evaluation desk" />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCell label="Exam Sessions" value={schedules.length} meta="Scheduled slots" />
          <StatCell label="Active Subjects" value={subjectCount} meta="Across departments" />
          <StatCell label="Pass Rate" value={passRate} meta={`${grades.length} grade entries`} />
          <StatCell label="Pending Appeals" value={pendingAppeals} meta="Awaiting review" />
        </div>
      )}

      {/* Upcoming Schedule Preview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#0F274A] dark:text-white">
            Upcoming Examination Schedule
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/portal/schedules')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F274A] dark:text-blue-400 hover:underline cursor-pointer"
          >
            View All
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <SkeletonRows rows={4} cols={5} />
        ) : upcomingExams.length === 0 ? (
          <EmptyState
            title="No examination schedules published yet"
            description={
              isAdmin
                ? 'Load the Sri Sai University sample dataset above or create your first exam slot inside Exam Schedule.'
                : 'Your department timetable will appear here once published by the Controller of Examinations.'
            }
            actionLabel={isAdmin ? 'Manage Schedules' : 'Check Full Schedule'}
            onAction={() => onNavigate('/portal/schedules')}
          />
        ) : (
          <div className="overflow-x-auto bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2D4A] bg-slate-50 dark:bg-[#0E1729] text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Hall / Room</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D4A]">
                {upcomingExams.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-[#16233D]/50 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {formatReadableDate(s.examDate)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {s.startTime} – {s.endTime}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-[#0F274A] dark:text-blue-400 whitespace-nowrap">
                      {s.subjectCode}
                    </td>
                    <td className="py-3 px-4 text-slate-900 dark:text-slate-100">
                      {s.subjectName}
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        {s.program} · Sem {s.semester}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">{s.room}</td>
                    <td className={`py-3 px-4 text-right text-xs font-medium whitespace-nowrap ${s.published ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                      {s.published ? 'Published' : 'Draft'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Quick Action Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate(isStudent ? '/portal/results' : '/portal/grading')}
          className="text-left p-5 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl hover:border-[#0F274A]/40 dark:hover:border-blue-500/40 transition-colors cursor-pointer"
        >
          <p className="font-semibold text-slate-900 dark:text-white">
            {isStudent ? 'Inspect CBCS Results' : 'Enter & Publish Marks'}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {isStudent
              ? 'View internal/external breakdown, SGPA, CGPA, and export PDF report cards.'
              : 'Record internal (30) and external (70) scores with live CBCS calculation.'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/portal/appeals')}
          className="text-left p-5 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl hover:border-[#0F274A]/40 dark:hover:border-blue-500/40 transition-colors cursor-pointer"
        >
          <p className="font-semibold text-slate-900 dark:text-white">Re-evaluation Desk</p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {isStudent
              ? 'Submit grade appeal requests and track real-time review status.'
              : 'Review student re-evaluation requests and approve revised scores atomically.'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(isStudent ? '/portal/admit-card' : '/portal/analytics')}
          className="text-left p-5 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl hover:border-[#0F274A]/40 dark:hover:border-blue-500/40 transition-colors cursor-pointer"
        >
          <p className="font-semibold text-slate-900 dark:text-white">
            {isStudent ? 'Hall Ticket / Admit Card' : 'Performance Analytics'}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {isStudent
              ? 'Preview your assigned examination halls and download a printable PDF.'
              : 'Analyze grade distributions, department SGPA, and export CSV summaries.'}
          </p>
        </button>
      </section>
    </div>
  );
}
