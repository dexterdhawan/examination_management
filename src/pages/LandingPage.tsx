import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, FileSpreadsheet, FileText, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { CBCS_SCALE, computeCbcsGrade, getDivisionLabel } from '../lib/cbcs';
import { AppRoute, ASSETS, DEPARTMENTS, UNIVERSITY_INFO } from '../lib/types';
import { SafeImage } from '../components/ui/DataPrimitives';

export function LandingPage({ onNavigate }: { onNavigate: (route: AppRoute, anchorId?: string) => void }) {
  const { user } = useAuth();
  const [internalScore, setInternalScore] = useState(26);
  const [externalScore, setExternalScore] = useState(58);

  const preview = useMemo(
    () => computeCbcsGrade(internalScore, externalScore, 100),
    [internalScore, externalScore],
  );
  const division = useMemo(
    () => getDivisionLabel(preview.gradePoint, preview.status === 'Fail'),
    [preview],
  );

  return (
    <div>
      {/* Hero Split — editorial navy & white */}
      <section className="bg-white dark:bg-[#0B1220] border-b border-slate-200 dark:border-[#1E2D4A]">
        <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#9F7C37] dark:text-[#D1B26E] mb-4">
              {UNIVERSITY_INFO.fullTitle} <span aria-hidden="true">·</span> {UNIVERSITY_INFO.academicSession}
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] tracking-tight text-[#0F274A] dark:text-white text-balance">
              Examination records, schedules, and CBCS results in one portal.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Manage university timetables, download verified PDF admit cards and report cards, compute 10-point Indian CBCS grades, and review re-evaluation requests across every school in Palampur.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate(user ? '/portal' : '/auth')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {user ? 'Open Examination Portal' : 'Sign In / Create Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className="px-4 py-3 text-sm font-medium text-[#0F274A] dark:text-slate-200 hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                About this university portal
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-[#1E2D4A] min-h-[280px] lg:min-h-[420px]">
            <SafeImage
              src={ASSETS.heroCampus}
              alt="Aerial view of Sri Sai University, Palampur campus"
              fallbackTitle="Sri Sai University, Palampur"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#081529]/70 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
              <div>
                <p className="text-sm font-medium">Palampur Campus, Kangra Valley</p>
                <p className="text-xs text-white/80">NH-154, Baijnath Road · Himachal Pradesh</p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width quantified overview row below hero split */}
        <div className="border-t border-slate-200 dark:border-[#1E2D4A] bg-slate-50/70 dark:bg-[#0E1729]">
          <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#0F274A] dark:text-white tabular-nums">
                {DEPARTMENTS.length}
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Academic Schools &amp; Departments</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#0F274A] dark:text-white tabular-nums">
                10-Pt
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Indian CBCS Grading Engine</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#0F274A] dark:text-white tabular-nums">
                3 Roles
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Admin, Professor &amp; Student Views</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#0F274A] dark:text-white tabular-nums">
                PDF / CSV
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Transcripts, Admit Cards &amp; Exports</p>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities — Asymmetric Editorial Bento */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="max-w-2xl mb-12">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F274A] dark:text-white text-balance">
            Built around the complete university examination cycle
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            Every workflow connects the Controller of Examinations, faculty examiners, and students in real time through Firebase Cloud Firestore.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <article className="md:col-span-7 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <CalendarDays className="w-5 h-5 text-[#0F274A] dark:text-[#D1B26E] mb-4" />
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                01. Conflict-checked schedules &amp; PDF admit cards
              </h3>
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Administrators schedule examinations across rooms and shifts with instant overlap detection. Students immediately see their semester timetable and export an official hall ticket with seating hall, candidate photo frame, and invigilator signature lines.
              </p>
            </div>
            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
              End-Term &amp; Mid-Term Sessions <span aria-hidden="true">·</span> Automated Room Alerts <span aria-hidden="true">·</span> Printable Hall Tickets
            </p>
          </article>

          <article className="md:col-span-5 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <ShieldCheck className="w-5 h-5 text-[#0F274A] dark:text-[#D1B26E] mb-4" />
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                02. Role-based security &amp; live alerts
              </h3>
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Google Sign-In backed by hardened Firestore security rules isolates student records, restricts grade edits to faculty and admins, and delivers real-time notifications on every schedule update and appeal decision.
              </p>
            </div>
            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
              Strict Data Isolation <span aria-hidden="true">·</span> Real-Time Sync
            </p>
          </article>

          <article className="md:col-span-5 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <FileText className="w-5 h-5 text-[#0F274A] dark:text-[#D1B26E] mb-4" />
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                03. Official PDF report cards &amp; appeals
              </h3>
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Students inspect semester SGPA and cumulative CGPA, download formatted report cards with the university crest, and submit re-evaluation appeals directly against any published course grade.
              </p>
            </div>
            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
              Audit-Safe Revisions <span aria-hidden="true">·</span> Instant Transcripts
            </p>
          </article>

          <article className="md:col-span-7 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <FileSpreadsheet className="w-5 h-5 text-[#0F274A] dark:text-[#D1B26E] mb-4" />
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                04. Performance analytics &amp; CSV reporting
              </h3>
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Visualize CBCS grade distributions, pass versus reappear ratios, and department-wise average SGPA using interactive charts. Export clean marksheets, timetables, and analytics summaries as RFC-4180 CSV files with a single click.
              </p>
            </div>
            <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
              Department Comparisons <span aria-hidden="true">·</span> Grade Distribution <span aria-hidden="true">·</span> One-Click CSV
            </p>
          </article>
        </div>
      </section>

      {/* Interactive 10-Point CBCS Grade Explorer */}
      <section id="cbcs-scale" className="bg-white dark:bg-[#0E1729] border-y border-slate-200 dark:border-[#1E2D4A]">
        <div className="max-w-7xl mx-auto px-6 py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <h2 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white text-balance">
              10-point Indian CBCS grading calculator
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Test the exact grading engine used inside the portal for Internal Assessment (30 marks) and End-Term Theory (70 marks).
            </p>

            <div className="mt-8 space-y-6">
              <div>
                <div className="flex items-center justify-between text-sm mb-2">
                  <label htmlFor="calc-internal" className="font-medium text-slate-700 dark:text-slate-200">
                    Internal Assessment
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#0F274A] dark:text-white">
                    {internalScore} / 30
                  </span>
                </div>
                <input
                  id="calc-internal"
                  type="range"
                  min={0}
                  max={30}
                  value={internalScore}
                  onChange={(e) => setInternalScore(Number(e.target.value))}
                  className="w-full accent-[#0F274A] dark:accent-blue-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-sm mb-2">
                  <label htmlFor="calc-external" className="font-medium text-slate-700 dark:text-slate-200">
                    End-Term External Exam
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#0F274A] dark:text-white">
                    {externalScore} / 70
                  </span>
                </div>
                <input
                  id="calc-external"
                  type="range"
                  min={0}
                  max={70}
                  value={externalScore}
                  onChange={(e) => setExternalScore(Number(e.target.value))}
                  className="w-full accent-[#0F274A] dark:accent-blue-500 cursor-pointer"
                />
              </div>

              <div className="pt-5 border-t border-slate-200 dark:border-[#1E2D4A] grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Total Marks</p>
                  <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {preview.totalMarks}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Letter Grade</p>
                  <p className="font-mono text-2xl font-semibold text-[#0F274A] dark:text-blue-400 tabular-nums mt-0.5">
                    {preview.gradeLetter}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Grade Point</p>
                  <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {preview.gradePoint}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Standing: <strong className={preview.status === 'Pass' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>
                  {preview.status} ({preview.description})
                </strong> <span aria-hidden="true">·</span> {division}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 overflow-x-auto border border-slate-200 dark:border-[#1E2D4A] rounded-xl bg-white dark:bg-[#111C30]">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2D4A] bg-slate-50 dark:bg-[#0B1220] text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">Grade</th>
                  <th className="py-3 px-4">Performance</th>
                  <th className="py-3 px-4 text-right">Marks Range</th>
                  <th className="py-3 px-4 text-right">Grade Point</th>
                  <th className="py-3 px-4 text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D4A]">
                {CBCS_SCALE.map((band) => {
                  const active = band.letter === preview.gradeLetter;
                  return (
                    <tr
                      key={band.letter}
                      className={`transition-colors ${
                        active ? 'bg-[#0F274A]/5 dark:bg-blue-500/10 font-medium' : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-[#0F274A] dark:text-blue-300">{band.letter}</td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-200">{band.description}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {band.minPercent}% – {band.maxPercent}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                        {band.gradePoint}
                      </td>
                      <td
                        className={`py-3 px-4 text-right text-xs font-medium ${
                          band.outcome === 'Pass'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {band.outcome}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Campus Spaces */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">
              Academic infrastructure at Palampur
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Examination halls, reading libraries, and computing laboratories supporting six university schools.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/contact')}
            className="text-sm font-medium text-[#0F274A] dark:text-blue-400 hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
          >
            Contact the Examination Office
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <figure className="group">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 dark:border-[#1E2D4A] bg-white">
              <SafeImage
                src={ASSETS.campusBuilding}
                alt="Sri Sai University, Palampur main academic block"
                fallbackTitle="Main Academic Block"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </div>
            <figcaption className="mt-4">
              <p className="font-semibold text-slate-900 dark:text-white">Main Academic Block</p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Official campus building housing university administration and examination cell offices.
              </p>
            </figcaption>
          </figure>

          <figure className="group">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 dark:border-[#1E2D4A]">
              <SafeImage
                src={ASSETS.libraryHall}
                alt="Sri Sai University, Palampur Central Library and Reading Hall"
                fallbackTitle="Central Library & Reading Hall"
                className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </div>
            <figcaption className="mt-4">
              <p className="font-semibold text-slate-900 dark:text-white">Central Library &amp; Reading Hall</p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Dedicated study cubicles, reference shelves, and quiet reading hall inside Sri Sai University.
              </p>
            </figcaption>
          </figure>

          <figure className="group">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 dark:border-[#1E2D4A]">
              <SafeImage
                src={ASSETS.computerLab}
                alt="Department of Computer Applications laboratory"
                fallbackTitle="Computer Applications Lab"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </div>
            <figcaption className="mt-4">
              <p className="font-semibold text-slate-900 dark:text-white">Computer Applications Lab</p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Practical viva and digital assessment environment supporting BCA and MCA cohorts.
              </p>
            </figcaption>
          </figure>
        </div>

        {/* Official NAAC Accreditation Banner */}
        <div className="mt-14 rounded-2xl overflow-hidden border border-slate-200 dark:border-[#1E2D4A] bg-white">
          <SafeImage
            src={ASSETS.naacBanner}
            alt="Sri Sai University Palampur NAAC Accredited Banner"
            fallbackTitle="NAAC Accredited — Sri Sai University"
            className="w-full h-auto object-cover"
          />
        </div>
      </section>

      {/* Closing CTA */}
      <section className="bg-[#0F274A] text-white">
        <div className="max-w-7xl mx-auto px-6 py-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl font-semibold text-balance">
              Ready to access your examination schedule or grade desk?
            </h2>
            <p className="mt-2.5 text-sm text-slate-200 leading-relaxed">
              Sign in with your email and password or Google account to view your role-specific dashboard for {UNIVERSITY_INFO.fullTitle}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(user ? '/portal' : '/auth')}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0F274A] bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? 'Go to Dashboard' : 'Sign In / Register'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
