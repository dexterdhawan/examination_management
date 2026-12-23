import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { activeFirebaseProjectId, auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from '../lib/firebase';
import { BOOTSTRAPPED_ADMIN_EMAIL, UserProfile, UserRole } from '../lib/types';

interface OnboardingInput {
  displayName: string;
  role: Exclude<UserRole, 'admin'> | 'admin';
  department: string;
  program: string;
  identifier: string;
  semester: number;
}

interface EmailSignUpInput extends OnboardingInput {
  email: string;
  password: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  loadingProfile: boolean;
  authError: string | null;
  isAdmin: boolean;
  isProfessor: boolean;
  isStudent: boolean;
  clearAuthError: () => void;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (input: EmailSignUpInput) => Promise<boolean>;
  sendResetPassword: (email: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  completeOnboarding: (input: OnboardingInput) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isBootstrappedAdminUser(u: User | null): boolean {
  return Boolean(
    u && u.emailVerified && u.email && u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
  );
}

function mapFirebaseAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
  if (raw.includes('auth/unauthorized-domain')) {
    return `Domain "${host}" is not authorized in Firebase project "${activeFirebaseProjectId}". Open Firebase Console → Authentication → Settings → Authorized domains → Add domain and add "${host}" (wait 1–2 minutes, then retry).`;
  }
  if (raw.includes('auth/popup-blocked')) {
    return `Sign-in popup was blocked by your browser for "${host}". Allow popups for this site or sign in using Email & Password above.`;
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not enabled yet in Firebase Console. Enable it under Authentication → Sign-in method → Email/Password, or use Google Sign-In below.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Invalid email address or password. Please check your credentials and try again.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account already exists with this email address. Please switch to Sign In.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters long.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network error while contacting Firebase Authentication. Check your connection and try again.';
  }
  if (raw.includes('auth/invalid-api-key')) {
    return 'Invalid Firebase API key. Check your VITE_FIREBASE_API_KEY configuration in Vercel environment variables.';
  }
  if (raw.includes('popup-closed-by-user')) {
    return 'Sign-in window was closed before completing authentication.';
  }
  return raw;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAdminClaim, setIsAdminClaim] = useState(false);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const loadUserProfile = useCallback(async (firebaseUser: User) => {
    setLoadingProfile(true);
    try {
      const adminBoot = isBootstrappedAdminUser(firebaseUser);
      let hasAdminDoc = adminBoot;
      if (!adminBoot) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
          hasAdminDoc = adminSnap.exists();
        } catch {
          hasAdminDoc = false;
        }
      }
      setIsAdminClaim(hasAdminDoc);

      const userRef = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(hasAdminDoc && data.role !== 'admin' ? { ...data, role: 'admin' } : data);
      } else {
        setProfile(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await loadUserProfile(firebaseUser);
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
        setIsAdminClaim(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const signUpWithEmail = useCallback(async (input: EmailSignUpInput): Promise<boolean> => {
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
      const cleanName = input.displayName.trim();
      await updateProfile(cred.user, { displayName: cleanName });
      sendEmailVerification(cred.user).catch(() => {
        // Non-blocking verification email dispatch
      });

      const resolvedRole: UserRole = input.role === 'professor' ? 'professor' : 'student';
      const now = serverTimestamp();

      const userPayload = {
        uid: cred.user.uid,
        email: cred.user.email || input.email.trim(),
        displayName: cleanName,
        role: resolvedRole,
        department: input.department.trim(),
        program: input.program.trim(),
        identifier: input.identifier.trim().toUpperCase(),
        semester: resolvedRole === 'student' ? Math.max(1, Math.min(8, input.semester)) : 0,
        onboardingComplete: true,
        createdAt: now,
        updatedAt: now,
      };

      const directoryPayload = {
        uid: cred.user.uid,
        displayName: userPayload.displayName,
        role: resolvedRole,
        department: userPayload.department,
        program: userPayload.program,
        identifier: userPayload.identifier,
        semester: userPayload.semester,
        updatedAt: now,
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'users', cred.user.uid), userPayload, { merge: false });
      batch.set(doc(db, 'studentDirectory', cred.user.uid), directoryPayload, { merge: false });
      await batch.commit();
      setProfile(userPayload as UserProfile);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const sendResetPassword = useCallback(async (email: string): Promise<boolean> => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setIsAdminClaim(false);
  }, []);

  const completeOnboarding = useCallback(
    async (input: OnboardingInput) => {
      if (!user) throw new Error('Not authenticated');
      const now = serverTimestamp();
      const adminBoot = isBootstrappedAdminUser(user);
      const resolvedRole: UserRole =
        adminBoot || isAdminClaim ? 'admin' : input.role === 'professor' ? 'professor' : 'student';

      const userPayload = {
        uid: user.uid,
        email: user.email || '',
        displayName: input.displayName.trim(),
        role: resolvedRole,
        department: input.department.trim(),
        program: input.program.trim(),
        identifier: input.identifier.trim().toUpperCase(),
        semester: resolvedRole === 'student' ? Math.max(1, Math.min(8, input.semester)) : 0,
        onboardingComplete: true,
        createdAt: profile?.createdAt || now,
        updatedAt: now,
      };

      const directoryPayload = {
        uid: user.uid,
        displayName: userPayload.displayName,
        role: resolvedRole,
        department: userPayload.department,
        program: userPayload.program,
        identifier: userPayload.identifier,
        semester: userPayload.semester,
        updatedAt: now,
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', user.uid), userPayload, { merge: false });
        batch.set(doc(db, 'studentDirectory', user.uid), directoryPayload, { merge: false });
        if (adminBoot) {
          batch.set(doc(db, 'admins', user.uid), {
            uid: user.uid,
            grantedBy: 'bootstrap',
            createdAt: now,
          });
        }
        await batch.commit();
        setProfile(userPayload as UserProfile);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    },
    [user, profile, isAdminClaim],
  );

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await loadUserProfile(user);
  }, [user, loadUserProfile]);

  const effectiveRole: UserRole = isAdminClaim ? 'admin' : profile?.role || 'student';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        loadingProfile,
        authError,
        isAdmin: effectiveRole === 'admin' && Boolean(user),
        isProfessor: effectiveRole === 'professor' && Boolean(user),
        isStudent: effectiveRole === 'student' && Boolean(user),
        clearAuthError,
        signInWithEmail,
        signUpWithEmail,
        sendResetPassword,
        signInWithGoogle,
        signOutUser,
        completeOnboarding,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
