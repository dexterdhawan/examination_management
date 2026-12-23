import React, { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OnboardingModal } from './components/OnboardingModal';
import { PortalLayout } from './components/PortalLayout';
import { PublicLayout } from './components/PublicLayout';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { AppRoute } from './lib/types';
import { AboutPage } from './pages/AboutPage';
import { AuthPage } from './pages/AuthPage';
import { ContactPage } from './pages/ContactPage';
import { LandingPage } from './pages/LandingPage';
import { PrivacyPage, TermsPage } from './pages/LegalPages';
import { AdmitCardView } from './pages/portal/AdmitCardView';
import { AnalyticsView } from './pages/portal/AnalyticsView';
import { AppealsView } from './pages/portal/AppealsView';
import { GradingView } from './pages/portal/GradingView';
import { MessagesView } from './pages/portal/MessagesView';
import { OverviewView } from './pages/portal/OverviewView';
import { ResultsView } from './pages/portal/ResultsView';
import { SchedulesView } from './pages/portal/SchedulesView';
import { SubjectsView } from './pages/portal/SubjectsView';
import { UsersView } from './pages/portal/UsersView';

const VALID_ROUTES: AppRoute[] = [
  '/',
  '/about',
  '/contact',
  '/terms',
  '/privacy',
  '/auth',
  '/portal',
  '/portal/schedules',
  '/portal/subjects',
  '/portal/grading',
  '/portal/results',
  '/portal/admit-card',
  '/portal/appeals',
  '/portal/analytics',
  '/portal/users',
  '/portal/messages',
];

function getInitialRoute(): AppRoute {
  const path = window.location.pathname as AppRoute;
  return VALID_ROUTES.includes(path) ? path : '/';
}

function AppRouter() {
  const { user, profile, authReady, loadingProfile, isAdmin, isProfessor } = useAuth();
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);

  useEffect(() => {
    const onPop = () => setRoute(getInitialRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute, anchorId?: string) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
    if (anchorId) {
      window.setTimeout(() => {
        const el = document.getElementById(anchorId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  // Portal routes require auth + completed onboarding
  if (route.startsWith('/portal')) {
    if (!authReady || loadingProfile) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1220] text-sm text-slate-600 dark:text-slate-300">
          Loading examination portal...
        </div>
      );
    }

    if (!user) {
      return (
        <PublicLayout currentRoute="/auth" onNavigate={navigate}>
          <AuthPage onNavigate={navigate} />
        </PublicLayout>
      );
    }

    if (!profile || !profile.onboardingComplete) {
      return <OnboardingModal />;
    }

    const renderPortalView = () => {
      switch (route) {
        case '/portal/schedules':
          return <SchedulesView />;
        case '/portal/subjects':
          return isAdmin || isProfessor ? <SubjectsView /> : <OverviewView onNavigate={navigate} />;
        case '/portal/grading':
          return isAdmin || isProfessor ? <GradingView /> : <OverviewView onNavigate={navigate} />;
        case '/portal/results':
          return <ResultsView />;
        case '/portal/admit-card':
          return <AdmitCardView />;
        case '/portal/appeals':
          return <AppealsView />;
        case '/portal/analytics':
          return isAdmin || isProfessor ? <AnalyticsView /> : <OverviewView onNavigate={navigate} />;
        case '/portal/users':
          return isAdmin ? <UsersView /> : <OverviewView onNavigate={navigate} />;
        case '/portal/messages':
          return isAdmin ? <MessagesView /> : <OverviewView onNavigate={navigate} />;
        default:
          return <OverviewView onNavigate={navigate} />;
      }
    };

    return (
      <PortalLayout currentRoute={route} onNavigate={navigate}>
        {renderPortalView()}
      </PortalLayout>
    );
  }

  // Public site routes
  if (route === '/auth' && authReady && user && profile?.onboardingComplete) {
    return (
      <PortalLayout currentRoute="/portal" onNavigate={navigate}>
        <OverviewView onNavigate={navigate} />
      </PortalLayout>
    );
  }

  return (
    <PublicLayout currentRoute={route} onNavigate={navigate}>
      {route === '/about' && <AboutPage onNavigate={navigate} />}
      {route === '/contact' && <ContactPage />}
      {route === '/terms' && <TermsPage onNavigate={navigate} />}
      {route === '/privacy' && <PrivacyPage onNavigate={navigate} />}
      {route === '/auth' && <AuthPage onNavigate={navigate} />}
      {route === '/' && <LandingPage onNavigate={navigate} />}
    </PublicLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
