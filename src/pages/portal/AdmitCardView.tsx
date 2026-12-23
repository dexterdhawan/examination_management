import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { Download } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { formatReadableDate } from '../../lib/cbcs';
import { downloadAdmitCardPDF } from '../../lib/exports';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { ASSETS, ExamSchedule, UNIVERSITY_INFO } from '../../lib/types';
import { EmptyState, SafeImage, SkeletonRows } from '../../components/ui/DataPrimitives';

export function AdmitCardView() {
  const { user, profile, authReady } = useAuth();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState<ExamSchedule[]>([]);
  const [showAllPrograms, setShowAllPrograms] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!authReady || !user) return;
      setLoading(true);
      try {
        const snap = await getDocs(
          query(collection(db, 'examSchedules'), where('published', '==', true), limit(100)),
        ).catch((e) => handleFirestoreError(e, OperationType.LIST, 'examSchedules'));
        setSchedules(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ExamSchedule, 'id'>) }))
            .sort((a, b) => a.examDate.localeCompare(b.examDate) || a.startTime.localeCompare(b.startTime)),
        );
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [authReady, user?.uid]);

  const matchedSchedules = useMemo(() => {
    if (showAllPrograms || !profile) return schedules;
    const exact = schedules.filter((s) => s.program === profile.program && s.semester === profile.semester);
    return exact.length > 0 ? exact : schedules;
  }, [schedules, profile, showAllPrograms]);

  const handleDownload = async () => {
    if (!profile) return;
    await downloadAdmitCardPDF(profile, matchedSchedules);
    pushToast('Admit Card / Hall Ticket PDF downloaded.');
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2D4A] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">Admit Card / Hall Ticket</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Official examination pass with assigned rooms, timetable, instructions, and candidate signature lines.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showAllPrograms}
              onChange={(e) => setShowAllPrograms(e.target.checked)}
              className="accent-[#0F274A]"
            />
            Include all published exams
          </label>
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={matchedSchedules.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download PDF Admit Card
          </button>
        </div>
      </header>

      {loading ? (
        <SkeletonRows rows={5} cols={5} />
      ) : matchedSchedules.length === 0 ? (
        <EmptyState
          title="No published examination slots available"
          description="Your hall ticket will be ready once the Controller of Examinations publishes the date sheet."
        />
      ) : (
        <article className="bg-white dark:bg-[#111C30] border-2 border-[#0F274A] dark:border-[#2C3F63] rounded-xl overflow-hidden max-w-4xl">
          {/* Official Banner */}
          <div className="bg-[#0F274A] text-white px-6 py-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-lg overflow-hidden bg-white p-0.5 shrink-0">
              <SafeImage src={ASSETS.crest} alt="Sri Sai University logo" className="w-full h-full object-cover rounded-md" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-wide">
                {UNIVERSITY_INFO.fullTitle.toUpperCase()}
              </h2>
              <p className="text-xs text-slate-200 mt-0.5">
                Office of the Controller of Examinations · VPO Sungal, Palampur, HP — 176061
              </p>
              <p className="text-xs font-semibold text-[#D1B26E] mt-1 tracking-wider">
                EXAMINATION ADMIT CARD · {matchedSchedules[0]?.session || UNIVERSITY_INFO.academicSession}
              </p>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Candidate info + photo slot */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
              <dl className="sm:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Candidate Name</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">{profile?.displayName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">University Roll Number</dt>
                  <dd className="font-mono font-semibold text-[#0F274A] dark:text-blue-400 mt-0.5">{profile?.identifier}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Department</dt>
                  <dd className="text-slate-800 dark:text-slate-200 mt-0.5">{profile?.department}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Program &amp; Semester</dt>
                  <dd className="text-slate-800 dark:text-slate-200 mt-0.5">
                    {profile?.program} · {profile?.semester ? `Semester ${profile.semester}` : 'All'}
                  </dd>
                </div>
              </dl>

              <div className="sm:col-span-3 flex sm:justify-end">
                <div className="w-28 h-32 border border-dashed border-slate-400 dark:border-slate-600 rounded flex flex-col items-center justify-center text-[11px] text-slate-500 dark:text-slate-400 text-center p-2">
                  <span>Affix Recent</span>
                  <span>Passport Photo</span>
                </div>
              </div>
            </div>

            {/* Timetable */}
            <div className="overflow-x-auto border border-slate-200 dark:border-[#1E2D4A] rounded-lg">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#0E1729] border-b border-slate-200 dark:border-[#1E2D4A] text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Subject Title</th>
                    <th className="py-2.5 px-3">Hall / Room</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D4A]">
                  {matchedSchedules.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 px-3 font-mono text-xs tabular-nums whitespace-nowrap">{formatReadableDate(s.examDate)}</td>
                      <td className="py-2.5 px-3 font-mono text-xs tabular-nums whitespace-nowrap">{s.startTime} – {s.endTime}</td>
                      <td className="py-2.5 px-3 font-mono text-xs font-semibold text-[#0F274A] dark:text-blue-400 whitespace-nowrap">{s.subjectCode}</td>
                      <td className="py-2.5 px-3 text-slate-900 dark:text-slate-100">{s.subjectName}</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">{s.room}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 border-t border-slate-200 dark:border-[#1E2D4A] pt-4">
              <p className="font-semibold text-slate-800 dark:text-slate-200">Important Instructions</p>
              <p>1. Carry this printed hall ticket and a valid University ID card to every paper.</p>
              <p>2. Report to your allotted hall at least 20 minutes prior to the scheduled time.</p>
              <p>3. Mobile phones, smartwatches, and unauthorized notes are strictly prohibited.</p>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}
