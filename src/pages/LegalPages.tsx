import React from 'react';
import { AppRoute, UNIVERSITY_INFO } from '../lib/types';

export function TermsPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const sections = [
    {
      title: '1. Scope & Academic Purpose',
      body: `This Examination Management Portal is built for ${UNIVERSITY_INFO.fullTitle} as a final-year BCA academic project by ${UNIVERSITY_INFO.projectAuthor}. It provides digital scheduling, CBCS grade tracking, admit card export, and re-evaluation workflows for demonstration and institutional review.`,
    },
    {
      title: '2. Role-Based Account Integrity',
      body: 'Access is granted through Google Sign-In verified by Firebase Authentication. Users must select accurate institutional details during onboarding. Misrepresenting roll numbers, employee identifiers, or attempting to bypass role restrictions is prohibited. Administrator privileges may only be assigned by an authorized university administrator.',
    },
    {
      title: '3. Examination Schedules & Admit Cards',
      body: 'Published timetables and downloadable PDF admit cards reflect the latest entries recorded by the Controller of Examinations office. Candidates remain responsible for checking real-time portal notifications for hall changes or rescheduled shifts before reporting to the campus.',
    },
    {
      title: '4. CBCS Grading & Re-evaluation Appeals',
      body: 'All marks are processed on the 10-point Indian Choice Based Credit System (O through F). Published report cards downloaded as PDF are electronic academic statements. Students may file re-evaluation or re-totalling requests for published subjects with a factual academic justification; revised scores take effect only upon faculty or admin approval.',
    },
    {
      title: '5. Acceptable Use & Availability',
      body: 'Users must not upload malicious payloads, spam the public inquiry form, or attempt unauthorized reads across student records. Service availability and storage quotas follow standard Firebase project limits.',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto px-6 py-16 space-y-10">
      <header className="border-b border-slate-200 dark:border-[#1E2D4A] pb-8">
        <p className="text-xs font-medium text-[#9F7C37] dark:text-[#D1B26E] mb-3">Legal Documentation</p>
        <h1 className="font-display text-4xl font-semibold text-[#0F274A] dark:text-white">Terms &amp; Conditions</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Last updated: December 2026 <span aria-hidden="true">·</span> {UNIVERSITY_INFO.fullTitle}
        </p>
      </header>

      <div className="space-y-8">
        {sections.map((s) => (
          <section key={s.title} className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{s.title}</h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">{s.body}</p>
          </section>
        ))}
      </div>

      <div className="pt-8 border-t border-slate-200 dark:border-[#1E2D4A] flex flex-wrap gap-6 text-sm">
        <button type="button" onClick={() => onNavigate('/privacy')} className="font-medium text-[#0F274A] dark:text-blue-400 hover:underline cursor-pointer">
          Read Privacy Policy
        </button>
        <button type="button" onClick={() => onNavigate('/contact')} className="text-slate-600 dark:text-slate-400 hover:underline cursor-pointer">
          Contact Examination Office
        </button>
      </div>
    </div>
  );
}

export function PrivacyPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const sections = [
    {
      title: '1. Information We Collect',
      body: 'When you sign in via Google Authentication, we store your display name, verified email address, user identifier (UID), and the institutional profile you provide (department, program, semester, and roll number or employee ID). Public Contact Us submissions collect your name, email address, subject, and message.',
    },
    {
      title: '2. PII Isolation & Access Controls',
      body: 'Email addresses and personal account details are stored strictly inside owner- and administrator-scoped user documents in Cloud Firestore. A separate non-email academic roster supports faculty grading without exposing personal contact details. Students can read only their own published grades and re-evaluation requests.',
    },
    {
      title: '3. Client-Side Exports & Preferences',
      body: 'PDF Report Cards, PDF Admit Cards, and CSV marksheet exports are generated directly in your browser using jsPDF and Blob downloads without sending documents to third-party servers. Light/dark theme preferences are saved locally in your browser storage.',
    },
    {
      title: '4. Real-Time Notifications',
      body: 'Firestore real-time listeners deliver live schedule, grade, and appeal updates scoped to your user ID or academic audience. Read/unread notification state is updated securely under your authenticated session.',
    },
    {
      title: '5. Data Correction & Inquiries',
      body: `To request correction or removal of profile or inquiry records, please contact the Examination Office at ${UNIVERSITY_INFO.email} or use our Contact Us form.`,
    },
  ];

  return (
    <div className="max-w-3xl mx-auto px-6 py-16 space-y-10">
      <header className="border-b border-slate-200 dark:border-[#1E2D4A] pb-8">
        <p className="text-xs font-medium text-[#9F7C37] dark:text-[#D1B26E] mb-3">Data Protection</p>
        <h1 className="font-display text-4xl font-semibold text-[#0F274A] dark:text-white">Privacy Policy</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Last updated: December 2026 <span aria-hidden="true">·</span> {UNIVERSITY_INFO.fullTitle}
        </p>
      </header>

      <div className="space-y-8">
        {sections.map((s) => (
          <section key={s.title} className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{s.title}</h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">{s.body}</p>
          </section>
        ))}
      </div>

      <div className="pt-8 border-t border-slate-200 dark:border-[#1E2D4A] flex flex-wrap gap-6 text-sm">
        <button type="button" onClick={() => onNavigate('/terms')} className="font-medium text-[#0F274A] dark:text-blue-400 hover:underline cursor-pointer">
          Read Terms &amp; Conditions
        </button>
        <button type="button" onClick={() => onNavigate('/contact')} className="text-slate-600 dark:text-slate-400 hover:underline cursor-pointer">
          Contact Examination Office
        </button>
      </div>
    </div>
  );
}
