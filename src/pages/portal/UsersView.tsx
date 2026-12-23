import React, { useEffect, useState } from 'react';
import { collection, doc, getDocs, limit, query, serverTimestamp, writeBatch } from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { UserProfile, UserRole } from '../../lib/types';
import { EmptyState, SkeletonRows } from '../../components/ui/DataPrimitives';

export function UsersView() {
  const { user, authReady, isAdmin } = useAuth();
  const { pushToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserProfile[]>([]);

  const load = async () => {
    if (!authReady || !user || !isAdmin) return;
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(100))).catch((e) =>
        handleFirestoreError(e, OperationType.LIST, 'users'),
      );
      setUsers(
        snap.docs
          .map((d) => d.data() as UserProfile)
          .sort((a, b) => a.displayName.localeCompare(b.displayName)),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid, isAdmin]);

  const changeRole = async (target: UserProfile, nextRole: UserRole) => {
    if (!user || target.role === nextRole) return;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', target.uid), { role: nextRole, updatedAt: serverTimestamp() });
      batch.update(doc(db, 'studentDirectory', target.uid), { role: nextRole, updatedAt: serverTimestamp() });
      if (nextRole === 'admin') {
        batch.set(doc(db, 'admins', target.uid), {
          uid: target.uid,
          grantedBy: user.uid,
          createdAt: serverTimestamp(),
        });
      } else if (target.role === 'admin' && target.uid !== user.uid) {
        batch.delete(doc(db, 'admins', target.uid));
      }
      await batch.commit();
      pushToast(`Updated ${target.displayName}'s role to ${nextRole}.`);
      await load();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${target.uid}`);
    }
  };

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 dark:border-[#1E2D4A] pb-5">
        <h1 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">Users &amp; Role Management</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Inspect registered university accounts and assign Student, Professor, or Administrator privileges securely.
        </p>
      </header>

      {loading ? (
        <SkeletonRows rows={5} cols={5} />
      ) : users.length === 0 ? (
        <EmptyState title="No registered users yet" description="Users appear here automatically after completing Google Sign-In onboarding." />
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2D4A] bg-slate-50 dark:bg-[#0E1729] text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">ID / Roll No.</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Program</th>
                <th className="py-3 px-4 text-right">Assigned Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D4A]">
              {users.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50/70 dark:hover:bg-[#16233D]/50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-white">{u.displayName}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">{u.identifier}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{u.department}</td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {u.program}{u.semester ? ` · Sem ${u.semester}` : ''}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <select
                      value={u.role}
                      disabled={u.uid === user?.uid}
                      onChange={(e) => void changeRole(u, e.target.value as UserRole)}
                      className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] disabled:opacity-60"
                    >
                      <option value="student">Student</option>
                      <option value="professor">Professor</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
