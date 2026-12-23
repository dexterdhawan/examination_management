import React, { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { AppRoute, ASSETS, UNIVERSITY_INFO } from '../lib/types';
import { SafeImage } from './ui/DataPrimitives';

interface PublicLayoutProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, anchorId?: string) => void;
  children: React.ReactNode;
}

export function PublicLayout({ currentRoute, onNavigate, children }: PublicLayoutProps) {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { label: string; route: AppRoute; anchorId?: string }[] = [
    { label: 'Home', route: '/' },
    { label: 'About', route: '/about' },
    { label: 'Grading', route: '/', anchorId: 'cbcs-scale' },
    { label: 'Contact', route: '/contact' },
    { label: 'Terms', route: '/terms' },
  ];

  const handleLink = (route: AppRoute, anchorId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(route, anchorId);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B1220] text-slate-900 dark:text-slate-100">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm border-b border-slate-200 dark:border-[#1E2D4A]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleLink('/')}
            className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#0F274A] dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sri Sai University
          </button>

          {/* Zone 2: 5 concise single-line text links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = !item.anchorId && currentRoute === item.route;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleLink(item.route, item.anchorId)}
                  className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer underline-offset-8 hover:underline ${
                    active
                      ? 'text-[#0F274A] dark:text-white underline decoration-[#B8934A] decoration-2'
                      : 'hover:text-[#0F274A] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="hidden md:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleLink(user ? '/portal' : '/auth')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Open Portal' : 'Sign In'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 -mr-2 text-slate-700 dark:text-slate-200 cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile menu panel */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-[#1E2D4A] bg-white dark:bg-[#0E1729] px-6 py-4 flex flex-col gap-3">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleLink(item.route, item.anchorId)}
                className="text-left py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border-b border-slate-100 dark:border-[#1E2D4A]/60 last:border-b-0 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleLink(user ? '/portal' : '/auth')}
              className="mt-2 w-full py-2.5 text-sm font-medium text-white bg-[#0F274A] dark:bg-blue-600 rounded-lg cursor-pointer"
            >
              {user ? 'Open Portal' : 'Sign In'}
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet Academic Footer */}
      <footer className="bg-white dark:bg-[#08101E] border-t border-slate-200 dark:border-[#1E2D4A]">
        <div className="max-w-7xl mx-auto px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-slate-200 dark:border-[#1E2D4A]">
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 dark:border-[#1E2D4A] bg-white shrink-0">
                  <SafeImage src={ASSETS.crest} alt="Sri Sai University crest" className="w-full h-full object-cover" />
                </div>
                <div>
                  <p className="font-display text-lg font-semibold text-[#0F274A] dark:text-white leading-tight">
                    {UNIVERSITY_INFO.fullTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Office of the Controller of Examinations</p>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
                {UNIVERSITY_INFO.address}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {UNIVERSITY_INFO.phone} <span aria-hidden="true">·</span> {UNIVERSITY_INFO.email}
              </p>
            </div>

            <div className="md:col-span-2 space-y-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">University</p>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <li><button type="button" onClick={() => handleLink('/')} className="hover:text-[#0F274A] dark:hover:text-white cursor-pointer">Home</button></li>
                <li><button type="button" onClick={() => handleLink('/about')} className="hover:text-[#0F274A] dark:hover:text-white cursor-pointer">About Us</button></li>
                <li><button type="button" onClick={() => handleLink('/contact')} className="hover:text-[#0F274A] dark:hover:text-white cursor-pointer">Contact Us</button></li>
                <li><button type="button" onClick={() => handleLink('/auth')} className="hover:text-[#0F274A] dark:hover:text-white cursor-pointer">Portal Sign In</button></li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Policies</p>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <li><button type="button" onClick={() => handleLink('/terms')} className="hover:text-[#0F274A] dark:hover:text-white cursor-pointer">Terms &amp; Conditions</button></li>
                <li><button type="button" onClick={() => handleLink('/privacy')} className="hover:text-[#0F274A] dark:hover:text-white cursor-pointer">Privacy Policy</button></li>
                <li><button type="button" onClick={() => handleLink('/', 'cbcs-scale')} className="hover:text-[#0F274A] dark:hover:text-white cursor-pointer">CBCS Grading Scale</button></li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Display Preference</p>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#1E2D4A] rounded-lg hover:bg-slate-50 dark:hover:bg-[#111C30] transition-colors cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-[#D1B26E]" /> : <Moon className="w-4 h-4 text-[#0F274A]" />}
                <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
              </button>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-2">
                Developed by <strong className="font-semibold text-slate-700 dark:text-slate-200">{UNIVERSITY_INFO.projectAuthor}</strong><br />
                {UNIVERSITY_INFO.projectCourse}
              </p>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <p>&copy; {new Date().getFullYear()} {UNIVERSITY_INFO.fullTitle}. Academic Examination Management Project.</p>
            <p>Palampur, District Kangra, Himachal Pradesh</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
