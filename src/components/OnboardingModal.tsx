import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { ASSETS, BOOTSTRAPPED_ADMIN_EMAIL, DEPARTMENTS, FIELD_LIMITS, PROGRAMS_BY_DEPT, UNIVERSITY_INFO } from '../lib/types';
import { SafeImage } from './ui/DataPrimitives';

export function OnboardingModal() {
  const { user, completeOnboarding, signOutUser } = useAuth();
  const { pushToast } = useToast();

  const isBootstrapAdmin = Boolean(
    user?.emailVerified && user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
  );

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [role, setRole] = useState<'student' | 'professor'>('student');
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [program, setProgram] = useState<string>(PROGRAMS_BY_DEPT[DEPARTMENTS[0]][0]);
  const [identifier, setIdentifier] = useState(isBootstrapAdmin ? 'SSU-COE-001' : '');
  const [semester, setSemester] = useState(6);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const availablePrograms = PROGRAMS_BY_DEPT[department] || ['BCA'];

  const handleDeptChange = (nextDept: string) => {
    setDepartment(nextDept);
    setProgram((PROGRAMS_BY_DEPT[nextDept] || ['General'])[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = displayName.trim();
    const cleanId = identifier.trim().toUpperCase();

    if (cleanName.length < FIELD_LIMITS.nameMin || cleanName.length > FIELD_LIMITS.nameMax) {
      setError('Please enter your full institutional name (2 to 120 characters).');
      return;
    }
    if (!FIELD_LIMITS.identifierPattern.test(cleanId) || cleanId.length < 2 || cleanId.length > 40) {
      setError('Identifier must use letters, digits, hyphens, or slashes (e.g., SSU/BCA/23/001).');
      return;
    }

    setSubmitting(true);
    try {
      await completeOnboarding({
        displayName: cleanName,
        role: isBootstrapAdmin ? 'admin' : role,
        department,
        program,
        identifier: cleanId,
        semester: isBootstrapAdmin || role === 'professor' ? 0 : semester,
      });
      pushToast('Institutional profile saved. Welcome to Sri Sai University Portal.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1220] flex items-center justify-center p-6">
      <div className="w-full max-w-xl bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-8 sm:p-10">
        <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-200 dark:border-[#1E2D4A]">
          <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-[#1E2D4A] bg-white shrink-0">
            <SafeImage src={ASSETS.crest} alt="Sri Sai University logo" className="w-full h-full object-cover" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#0F274A] dark:text-white leading-tight">
              Complete Institutional Profile
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {UNIVERSITY_INFO.fullTitle} <span aria-hidden="true">·</span> {user?.email}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {isBootstrapAdmin ? (
            <div className="px-4 py-3 rounded-lg bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#1E2D4A] text-sm text-slate-700 dark:text-slate-300">
              Verified administrator account detected. You will be registered as <strong>Controller of Examinations (Admin)</strong>.
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">
                Select Institutional Role
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(['student', 'professor'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setRole(option)}
                    className={`py-2.5 px-4 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                      role === option
                        ? 'bg-[#0F274A] text-white border-[#0F274A] dark:bg-blue-600 dark:border-blue-600'
                        : 'bg-white dark:bg-[#0B1220] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#1E2D4A] hover:border-slate-400'
                    }`}
                  >
                    {option === 'student' ? 'Student' : 'Professor / Faculty'}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Administrator privileges are assigned only through the verified university office.
              </p>
            </div>
          )}

          <div>
            <label htmlFor="onb-name" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              Full Name
            </label>
            <input
              id="onb-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.nameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g., Sujal Sharma"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30 dark:focus:ring-blue-500/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="onb-dept" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Department / School
              </label>
              <select
                id="onb-dept"
                value={department}
                onChange={(e) => handleDeptChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="onb-prog" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Program
              </label>
              <select
                id="onb-prog"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30"
              >
                {availablePrograms.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="onb-id" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                {isBootstrapAdmin ? 'Admin Office ID' : role === 'professor' ? 'Employee ID' : 'University Roll Number'}
              </label>
              <input
                id="onb-id"
                type="text"
                required
                maxLength={40}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={role === 'student' ? 'SSU/BCA/23/001' : 'SSU-FAC-104'}
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30"
              />
            </div>

            {!isBootstrapAdmin && role === 'student' && (
              <div>
                <label htmlFor="onb-sem" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Current Semester
                </label>
                <select
                  id="onb-sem"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {error && (
            <p className="text-sm text-red-700 dark:text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Sign out
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-2.5 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Saving Profile...' : 'Enter Examination Portal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
