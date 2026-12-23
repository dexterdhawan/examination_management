import React, { useEffect, useState } from 'react';
import { collection, doc, getDocs, limit, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { formatTimestamp } from '../../lib/cbcs';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { ContactMessage, MessageStatus } from '../../lib/types';
import { EmptyState, SkeletonRows } from '../../components/ui/DataPrimitives';

export function MessagesView() {
  const { user, authReady, isAdmin } = useAuth();
  const { pushToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<ContactMessage[]>([]);

  const load = async () => {
    if (!authReady || !user || !isAdmin) return;
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'contactMessages'), limit(100))).catch((e) =>
        handleFirestoreError(e, OperationType.LIST, 'contactMessages'),
      );
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) }))
        .sort((a, b) => {
          const tA = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tB = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tB - tA;
        });
      setMessages(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid, isAdmin]);

  const updateStatus = async (m: ContactMessage, status: MessageStatus) => {
    try {
      await updateDoc(doc(db, 'contactMessages', m.id), { status, updatedAt: serverTimestamp() });
      pushToast(`Inquiry marked as ${status}.`);
      await load();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contactMessages/${m.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 dark:border-[#1E2D4A] pb-5">
        <h1 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">Contact Inquiries</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Messages submitted through the public Contact Us page.
        </p>
      </header>

      {loading ? (
        <SkeletonRows rows={4} cols={4} />
      ) : messages.length === 0 ? (
        <EmptyState title="Inbox is clear" description="No inquiries have been submitted from the Contact Us page yet." />
      ) : (
        <div className="space-y-4">
          {messages.map((m) => (
            <article key={m.id} className="bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {m.fullName} <span aria-hidden="true">·</span> {m.email} <span aria-hidden="true">·</span> {formatTimestamp(m.createdAt)}
                </p>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{m.subject}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">{m.message}</p>
              </div>
              <select
                value={m.status}
                onChange={(e) => void updateStatus(m, e.target.value as MessageStatus)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#0B1220] shrink-0"
              >
                <option value="New">New</option>
                <option value="Reviewed">Reviewed</option>
                <option value="Resolved">Resolved</option>
              </select>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
