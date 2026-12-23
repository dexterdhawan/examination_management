import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { AppRoute, ASSETS, DEPARTMENTS, FIELD_LIMITS, PROGRAMS_BY_DEPT, UNIVERSITY_INFO } from '../lib/types';
import { SafeImage } from '../components/ui/DataPrimitives';

type AuthMode = 'signin' | 'signup';

export function AuthPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { signInWithEmail, signUpWithEmail, sendResetPassword, signInWithGoogle, authError, clearAuthError } = useAuth();
  const { pushToast } = useToast();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [busy, setBusy] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [localError, setLocalError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  // Sign-In fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Sign-Up fields
  const [displayName, setDisplayName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<'student' | 'professor'>('student');
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [program, setProgram] = useState<string>(PROGRAMS_BY_DEPT[DEPARTMENTS[0]][0]);
  const [identifier, setIdentifier] = useState('');
  const [semester, setSemester] = useState(6);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError('');
    setResetSent(false);
    clearAuthError();
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setResetSent(false);
    if (!FIELD_LIMITS.emailPattern.test(email.trim())) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    const ok = await signInWithEmail(email, password);
    setBusy(false);
    if (ok) {
      pushToast('Signed in successfully.');
      onNavigate('/portal');
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    const cleanName = displayName.trim();
    const cleanEmail = email.trim();
    const cleanId = identifier.trim().toUpperCase();

    if (cleanName.length < 2 || cleanName.length > FIELD_LIMITS.nameMax) {
      setLocalError('Please enter your full name (2–120 characters).');
      return;
    }
    if (!FIELD_LIMITS.emailPattern.test(cleanEmail)) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }
    if (!FIELD_LIMITS.identifierPattern.test(cleanId) || cleanId.length < 2) {
      setLocalError('Identifier must use letters, digits, hyphens, or slashes (e.g., SSU/BCA/23/001).');
      return;
    }

    setBusy(true);
    const ok = await signUpWithEmail({
      displayName: cleanName,
      email: cleanEmail,
      password,
      role,
      department,
      program,
      identifier: cleanId,
      semester: role === 'student' ? semester : 0,
    });
    setBusy(false);
    if (ok) {
      pushToast('Account created! Welcome to Sri Sai University Portal.');
      onNavigate('/portal');
    }
  };

  const handleForgotPassword = async () => {
    setLocalError('');
    if (!FIELD_LIMITS.emailPattern.test(email.trim())) {
      setLocalError('Enter your email address above first to receive a reset link.');
      return;
    }
    setBusy(true);
    const ok = await sendResetPassword(email);
    setBusy(false);
    if (ok) {
      setResetSent(true);
      pushToast('Password reset link sent to your email.');
    }
  };

  const handleGoogleSignIn = async () => {
    setLocalError('');
    setBusy(true);
    const ok = await signInWithGoogle();
    setBusy(false);
    if (ok) {
      onNavigate('/portal');
    }
  };

  const shownError = localError || authError;

  return (
    <div className="min-h-[calc(100vh-4rem)] grid grid-cols-1 lg:grid-cols-12">
      {/* Left real Sri Sai University campus aerial panel */}
      <div className="hidden lg:flex lg:col-span-6 relative bg-[#081529] text-white overflow-hidden">
        <SafeImage
          src={ASSETS.heroCampus}
          alt="Aerial view of Sri Sai University, Palampur campus"
          fallbackTitle="Sri Sai University, Palampur"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#081529]/95 via-[#081529]/55 to-[#081529]/45 pointer-events-none" />
        <div className="relative z-10 flex flex-col justify-between p-12 max-w-xl">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-lg overflow-hidden bg-white p-0.5 border border-white/30 shrink-0">
              <SafeImage src={ASSETS.crest} alt="Sri Sai University Palampur logo" className="w-full h-full object-cover" />
            </div>
            <div>
              <p className="font-display text-xl font-semibold leading-tight">{UNIVERSITY_INFO.name}</p>
              <p className="text-xs text-slate-200">{UNIVERSITY_INFO.location} · NAAC Accredited</p>
            </div>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-4xl font-semibold leading-tight text-balance">
              Examination portal for students, faculty, and administrators.
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              Sign in with your email and password or continue with Google to access exam schedules, 10-point CBCS results, PDF admit cards, report cards, and re-evaluation requests.
            </p>
          </div>

          <p className="text-xs text-slate-300">
            {UNIVERSITY_INFO.projectAuthor} <span aria-hidden="true">·</span> {UNIVERSITY_INFO.projectCourse}
          </p>
        </div>
      </div>

      {/* Right auth portal */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 bg-slate-50 dark:bg-[#0B1220]">
        <div className="w-full max-w-md bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-2xl p-7 sm:p-8 space-y-6">
          {/* Header + Mobile Logo */}
          <div className="flex items-center gap-3 lg:hidden pb-2">
            <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 dark:border-[#1E2D4A] shrink-0">
              <SafeImage src={ASSETS.crest} alt="SSU Logo" className="w-full h-full object-cover" />
            </div>
            <div>
              <p className="font-display font-semibold text-[#0F274A] dark:text-white leading-tight">{UNIVERSITY_INFO.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Examination Portal</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F274A] dark:text-white">
              {mode === 'signin' ? 'Portal Sign In' : 'Create Account'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {mode === 'signin'
                ? 'Access your schedules, CBCS results, and real-time alerts.'
                : 'Register as a Student or Faculty member at Sri Sai University.'}
            </p>
          </div>

          {/* Mode Toggle Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#0B1220] rounded-lg">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-white dark:bg-[#172642] text-[#0F274A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white dark:bg-[#172642] text-[#0F274A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Primary Form: Email & Password */}
          {mode === 'signin' ? (
            <form onSubmit={handleSignInSubmit} className="space-y-4">
              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@srisaiuniversity.org"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-pass" className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    className="text-xs font-medium text-[#0F274A] dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="auth-pass"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] focus:outline-none focus:ring-2 focus:ring-[#0F274A]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {resetSent && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  Password reset instructions have been sent to {email}.
                </p>
              )}

              {shownError && (
                <p className="text-xs text-red-700 dark:text-red-400 leading-relaxed" role="alert">
                  {shownError}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-5 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5">
                {(['student', 'professor'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      role === r
                        ? 'bg-[#0F274A] text-white border-[#0F274A] dark:bg-blue-600 dark:border-blue-600'
                        : 'bg-white dark:bg-[#0B1220] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#1E2D4A]'
                    }`}
                  >
                    {r === 'student' ? 'Student' : 'Professor / Faculty'}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.nameMax}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g., Sujal Sharma"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Password</label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Confirm</label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Department</label>
                  <select
                    value={department}
                    onChange={(e) => {
                      setDepartment(e.target.value);
                      setProgram((PROGRAMS_BY_DEPT[e.target.value] || ['General'])[0]);
                    }}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  >
                    {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Program</label>
                  <select
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  >
                    {(PROGRAMS_BY_DEPT[department] || ['BCA']).map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    {role === 'student' ? 'Roll Number' : 'Employee ID'}
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={role === 'student' ? 'SSU/BCA/23/001' : 'SSU-FAC-104'}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                  />
                </div>
                {role === 'student' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Semester</label>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(Number(e.target.value))}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220]"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Semester {n}</option>)}
                    </select>
                  </div>
                )}
              </div>

              {shownError && (
                <p className="text-xs text-red-700 dark:text-red-400 leading-relaxed" role="alert">
                  {shownError}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-5 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}

          {/* Divider */}
          <div className="relative flex items-center">
            <div className="flex-1 border-t border-slate-200 dark:border-[#1E2D4A]" />
            <span className="px-3 text-xs text-slate-400">or</span>
            <div className="flex-1 border-t border-slate-200 dark:border-[#1E2D4A]" />
          </div>

          {/* 2nd Option: Google Sign-In */}
          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-2.5 text-sm font-medium text-slate-900 dark:text-white bg-white dark:bg-[#0B1220] border border-slate-300 dark:border-[#2C3F63] hover:bg-slate-50 dark:hover:bg-[#172642] rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="pt-4 border-t border-slate-100 dark:border-[#1E2D4A] space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0F274A] dark:text-blue-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Secured with Firebase Authentication and Cloud Firestore RBAC rules.
              </p>
            </div>
            <p>
              By continuing, you agree to the{' '}
              <button type="button" onClick={() => onNavigate('/terms')} className="underline text-[#0F274A] dark:text-blue-400 cursor-pointer">
                Terms &amp; Conditions
              </button>{' '}
              and{' '}
              <button type="button" onClick={() => onNavigate('/privacy')} className="underline text-[#0F274A] dark:text-blue-400 cursor-pointer">
                Privacy Policy
              </button>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
