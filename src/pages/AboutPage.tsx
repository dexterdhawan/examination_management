import React from 'react';
import { AppRoute, ASSETS, DEPARTMENTS, PROGRAMS_BY_DEPT, UNIVERSITY_INFO } from '../lib/types';
import { SafeImage } from '../components/ui/DataPrimitives';

export function AboutPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  return (
    <div className="max-w-5xl mx-auto px-6 py-16 space-y-14">
      <header className="space-y-6 border-b border-slate-200 dark:border-[#1E2D4A] pb-10">
        <div className="max-w-sm rounded-xl overflow-hidden border border-slate-200/80 dark:border-[#1E2D4A] bg-[#C81D18] shadow-sm">
          <SafeImage
            src={ASSETS.wordmarkLogo}
            alt="Sri Sai University — Transforming Dreams into Reality"
            fallbackTitle="Sri Sai University, Palampur"
            className="block w-full h-auto object-cover"
          />
        </div>
        <div className="space-y-3">
          <p className="text-xs font-medium text-[#9F7C37] dark:text-[#D1B26E]">
            About the Institution &amp; Portal
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#0F274A] dark:text-white text-balance leading-tight">
            {UNIVERSITY_INFO.fullTitle}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            Situated along the Pathankot–Manali Highway (NH-154) in VPO Sungal, Palampur, District Kangra, Himachal Pradesh, Sri Sai University serves undergraduate, postgraduate, diploma, and doctoral learners across six academic schools.
          </p>
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-7 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#0F274A] dark:text-white">
            Examination Cell Mandate
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            The Office of the Controller of Examinations coordinates end-term and mid-term assessments, seating hall allocations, invigilation schedules, CBCS grade processing, transcript verification, and student re-evaluation requests.
          </p>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            This web portal streamlines that lifecycle into a unified, role-based system so administrators, faculty examiners, and students work from a single real-time academic record secured by Firebase Authentication and Cloud Firestore.
          </p>
        </div>
        <div className="md:col-span-5 rounded-xl overflow-hidden border border-slate-200 dark:border-[#1E2D4A] aspect-[4/3] bg-white">
          <SafeImage
            src={ASSETS.campusBuilding}
            alt="Sri Sai University Palampur main campus building"
            fallbackTitle="Sri Sai University Campus"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#0F274A] dark:text-white">
          Accreditation &amp; Recognition
        </h2>
        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-[#1E2D4A] bg-white">
          <SafeImage
            src={ASSETS.naacBanner}
            alt="Sri Sai University Palampur NAAC Accredited"
            fallbackTitle="NAAC Accredited"
            className="w-full h-auto object-cover"
          />
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="font-display text-2xl font-semibold text-[#0F274A] dark:text-white">
          Schools &amp; Academic Departments
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {DEPARTMENTS.map((dept) => (
            <div key={dept} className="bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl p-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{dept}</h3>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {(PROGRAMS_BY_DEPT[dept] || []).join(' · ')}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Project Attribution */}
      <section className="bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#9F7C37] dark:text-[#D1B26E]">Final-Year Academic Project</p>
          <h2 className="font-display text-2xl font-semibold text-[#0F274A] dark:text-white">
            Designed &amp; developed by {UNIVERSITY_INFO.projectAuthor}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Built as the final-year capstone submission for the <strong>Bachelor of Computer Applications (BCA)</strong> program at the Department of Computer Applications, {UNIVERSITY_INFO.fullTitle}. This portal demonstrates modern full-stack engineering with React, TypeScript, Tailwind CSS, Firebase Authentication, Cloud Firestore security rules, Recharts analytics, and client-side PDF/CSV reporting.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/contact')}
          className="px-5 py-2.5 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Get in Touch
        </button>
      </section>
    </div>
  );
}
