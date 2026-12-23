import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  ClipboardCheck,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  Scale,
  Send,
  Sun,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { formatTimestamp } from '../lib/cbcs';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { AppNotification, AppRoute, ASSETS, NotificationAudience, NotificationCategory, UserRole } from '../lib/types';
import { SafeImage } from './ui/DataPrimitives';

interface PortalLayoutProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: React.ReactNode;
}

interface NavItem {
  label: string;
  route: AppRoute;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const PORTAL_NAV: NavItem[] = [
  { label: 'Overview', route: '/portal', icon: LayoutDashboard, roles: ['admin', 'professor', 'student'] },
  { label: 'Exam Schedule', route: '/portal/schedules', icon: CalendarDays, roles: ['admin', 'professor', 'student'] },
  { label: 'Subjects', route: '/portal/subjects', icon: BookOpen, roles: ['admin', 'professor'] },
  { label: 'Marks & Grading', route: '/portal/grading', icon: ClipboardCheck, roles: ['admin', 'professor'] },
  { label: 'My Results', route: '/portal/results', icon: FileText, roles: ['student', 'admin'] },
  { label: 'Admit Card', route: '/portal/admit-card', icon: Ticket, roles: ['student', 'admin'] },
  { label: 'Re-evaluation', route: '/portal/appeals', icon: Scale, roles: ['admin', 'professor', 'student'] },
  { label: 'Analytics', route: '/portal/analytics', icon: BarChart3, roles: ['admin', 'professor'] },
  { label: 'Users & Roles', route: '/portal/users', icon: Users, roles: ['admin'] },
  { label: 'Inquiries', route: '/portal/messages', icon: Mail, roles: ['admin'] },
];

export function PortalLayout({ currentRoute, onNavigate, children }: PortalLayoutProps) {
  const { user, profile, authReady, isAdmin, isProfessor, signOutUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToast();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [localReadIds, setLocalReadIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('ssu-read-notifs');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Compose announcement (admin/professor)
  const [showCompose, setShowCompose] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');
  const [annAudience, setAnnAudience] = useState<NotificationAudience>('all');
  const [annCat, setAnnCat] = useState<NotificationCategory>('Schedule');
  const [sendingAnn, setSendingAnn] = useState(false);

  const role: UserRole = isAdmin ? 'admin' : isProfessor ? 'professor' : 'student';

  // Live Firestore notifications listener (scoped, bounded with limit)
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const targets = Array.from(new Set([uid, 'all', role]));
    const q = query(
      collection(db, 'notifications'),
      where('recipientUid', 'in', targets),
      limit(30),
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: AppNotification[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppNotification, 'id'>),
        }));
        list.sort((a, b) => {
          const tA = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tB = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tB - tA;
        });
        setNotifications(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      },
    );
    return unsubscribe;
  }, [authReady, uid, role]);

  const unreadCount = useMemo(
    () =>
      notifications.filter((n) => {
        if (n.recipientUid === uid) return !n.read;
        return !localReadIds.includes(n.id);
      }).length,
    [notifications, uid, localReadIds],
  );

  const markRead = async (item: AppNotification) => {
    if (item.recipientUid === uid && !item.read) {
      try {
        await updateDoc(doc(db, 'notifications', item.id), { read: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${item.id}`);
      }
    } else if (!localReadIds.includes(item.id)) {
      const next = [...localReadIds, item.id].slice(-100);
      setLocalReadIds(next);
      localStorage.setItem('ssu-read-notifs', JSON.stringify(next));
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    if (annTitle.trim().length < 2 || annMsg.trim().length < 4) {
      pushToast('Please enter a title and message.', 'error');
      return;
    }
    setSendingAnn(true);
    try {
      await addDoc(collection(db, 'notifications'), {
        recipientUid: annAudience === 'all' ? 'all' : annAudience,
        audience: annAudience,
        title: annTitle.trim().slice(0, 120),
        message: annMsg.trim().slice(0, 400),
        category: annCat,
        read: false,
        senderUid: uid,
        createdAt: serverTimestamp(),
      });
      setAnnTitle('');
      setAnnMsg('');
      setShowCompose(false);
      pushToast('Notification broadcast sent in real time.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'notifications');
    } finally {
      setSendingAnn(false);
    }
  };

  const visibleNav = PORTAL_NAV.filter((item) => item.roles.includes(role));
  const currentLabel = PORTAL_NAV.find((item) => item.route === currentRoute)?.label || 'Overview';

  const handleNavClick = (route: AppRoute) => {
    setSidebarOpen(false);
    onNavigate(route);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B1220] text-slate-900 dark:text-slate-100">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar (260px desktop) */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-[260px] shrink-0 bg-white dark:bg-[#0E1729] border-r border-slate-200 dark:border-[#1E2D4A] flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 dark:border-[#1E2D4A] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleNavClick('/')}
            className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200 dark:border-[#1E2D4A] bg-white shrink-0">
              <SafeImage src={ASSETS.crest} alt="Sri Sai University logo" className="w-full h-full object-cover" />
            </div>
            <span className="font-display text-base font-semibold text-[#0F274A] dark:text-white truncate">
              Sri Sai University
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Portal navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNavClick(item.route)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#0F274A] text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233D] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-[#1E2D4A] space-y-3">
          <div className="text-xs leading-snug">
            <p className="font-semibold text-slate-900 dark:text-white truncate">{profile?.displayName || user?.displayName}</p>
            <p className="text-slate-500 dark:text-slate-400 capitalize mt-0.5 truncate">
              {role} <span aria-hidden="true">·</span> {profile?.identifier || 'Verified'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleNavClick('/')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#1E2D4A] rounded-lg hover:bg-slate-50 dark:hover:bg-[#16233D] cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              Site
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                onNavigate('/');
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-red-700 dark:text-red-400 border border-slate-200 dark:border-[#1E2D4A] rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm border-b border-slate-200 dark:border-[#1E2D4A] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 dark:text-slate-400 truncate">
              <span>Portal</span>
              <span className="mx-2" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 dark:text-white">{currentLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233D] rounded-lg transition-colors cursor-pointer"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#D1B26E]" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#16233D] rounded-lg transition-colors cursor-pointer"
              aria-label="Open notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="hidden sm:inline whitespace-nowrap">Alerts</span>
              {unreadCount > 0 && (
                <span className="font-mono text-xs font-semibold text-white bg-[#0F274A] dark:bg-blue-600 px-1.5 py-0.5 rounded leading-none tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Real-time Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40">
          <div className="w-full max-w-md bg-white dark:bg-[#111C30] border-l border-slate-200 dark:border-[#1E2D4A] h-full flex flex-col shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1E2D4A] flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0F274A] dark:text-white">Real-Time Alerts</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {unreadCount} unread <span aria-hidden="true">·</span> Live updates
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(isAdmin || isProfessor) && (
                  <button
                    type="button"
                    onClick={() => setShowCompose((v) => !v)}
                    className="px-2.5 py-1.5 text-xs font-medium text-[#0F274A] dark:text-blue-400 border border-slate-200 dark:border-[#1E2D4A] rounded-lg hover:bg-slate-50 dark:hover:bg-[#16233D] cursor-pointer"
                  >
                    {showCompose ? 'Close' : 'Broadcast'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {showCompose && (isAdmin || isProfessor) && (
              <form onSubmit={handleSendAnnouncement} className="p-5 border-b border-slate-200 dark:border-[#1E2D4A] bg-slate-50 dark:bg-[#0B1220] space-y-3">
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Notification title"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100"
                />
                <textarea
                  rows={2}
                  required
                  maxLength={400}
                  value={annMsg}
                  onChange={(e) => setAnnMsg(e.target.value)}
                  placeholder="Announcement message..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30] text-slate-900 dark:text-slate-100 resize-none"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={annAudience}
                    onChange={(e) => setAnnAudience(e.target.value as NotificationAudience)}
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30]"
                  >
                    <option value="all">All Users</option>
                    <option value="student">Students Only</option>
                    <option value="professor">Professors Only</option>
                  </select>
                  <select
                    value={annCat}
                    onChange={(e) => setAnnCat(e.target.value as NotificationCategory)}
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30]"
                  >
                    <option value="Schedule">Schedule</option>
                    <option value="Grade">Grade</option>
                    <option value="Appeal">Appeal</option>
                    <option value="System">System</option>
                  </select>
                  <button
                    type="submit"
                    disabled={sendingAnn}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F274A] dark:bg-blue-600 rounded-lg cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </button>
                </div>
              </form>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E2D4A]">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No notifications yet. Schedule updates, published results, and appeal decisions will appear here live.
                </div>
              ) : (
                notifications.map((n) => {
                  const isRead = n.recipientUid === uid ? n.read : localReadIds.includes(n.id);
                  return (
                    <div
                      key={n.id}
                      className={`p-5 transition-colors ${
                        isRead ? 'bg-transparent' : 'bg-slate-50/90 dark:bg-blue-950/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {n.category} <span aria-hidden="true">·</span> {formatTimestamp(n.createdAt)}
                          </p>
                          <p className={`text-sm mt-1 ${isRead ? 'font-medium text-slate-800 dark:text-slate-200' : 'font-semibold text-[#0F274A] dark:text-white'}`}>
                            {n.title}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                            {n.message}
                          </p>
                        </div>
                        {!isRead && (
                          <button
                            type="button"
                            onClick={() => void markRead(n)}
                            className="p-1.5 text-slate-500 hover:text-[#0F274A] dark:hover:text-blue-400 shrink-0 cursor-pointer"
                            aria-label="Mark as read"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
