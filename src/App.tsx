import React, { useEffect } from 'react';
import { AuthProvider, useAuth } from './application/AuthContext';
import { Link, usePath } from './application/router';
import { LanguageProvider, useLanguage } from './application/LanguageContext';
import { LoginPage } from './presentation/pages/LoginPage';
import { MainLayout } from './presentation/components/layout/MainLayout';
import { DashboardPage } from './presentation/pages/DashboardPage';
import { AnalyticsPage } from './presentation/pages/AnalyticsPage';
import { LeaderboardPage } from './presentation/pages/LeaderboardPage';
import { ContactsPage } from './presentation/pages/ContactsPage';
import { LiveRubikPage } from './presentation/pages/LiveRubikPage';
import { MessagesPage } from './presentation/pages/MessagesPage';
import { SettingsPage } from './presentation/pages/SettingsPage';

/** Every admin page by address. `title` is a translation key. */
const ROUTES: Record<string, { title: string; element: React.ReactNode }> = {
  '/': { title: 'menuDashboard', element: <DashboardPage /> },
  '/analytics': { title: 'menuAnalytics', element: <AnalyticsPage /> },
  '/leaderboard': { title: 'menuLeaderboard', element: <LeaderboardPage /> },
  '/contacts': { title: 'menuContacts', element: <ContactsPage /> },
  '/live-rubik': { title: 'menuLiveRubik', element: <LiveRubikPage kind="items" /> },
  '/live-rubik/solves': { title: 'liveRubikTabSolves', element: <LiveRubikPage kind="solves" /> },
  '/messages': { title: 'menuMessages', element: <MessagesPage /> },
  '/settings': { title: 'menuSettings', element: <SettingsPage /> },
};

const NotFound: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="py-24 text-center">
      <h1 className="text-xl font-bold text-[#151D48]">{t('notFoundTitle')}</h1>
      <Link to="/" className="inline-block mt-4 text-sm font-semibold text-[#5D5FEF] hover:underline">
        {t('notFoundBack')}
      </Link>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { user, token, isLoading } = useAuth();
  const { t } = useLanguage();
  const path = usePath();
  const route = Object.hasOwn(ROUTES, path) ? ROUTES[path] : undefined;
  const isSignedIn = Boolean(token && user);

  useEffect(() => {
    const title = isSignedIn ? t(route?.title ?? 'notFoundTitle') : t('loginPortalTitle');
    document.title = `${title} · MindPhoenix Admin`;
  }, [isSignedIn, route, t]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FAFBFC] flex items-center justify-center font-poppins text-sm text-[#737791]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-[#5D5FEF] border-t-transparent rounded-full animate-spin" />
          <span>Đang xác thực phiên quản trị viên...</span>
        </div>
      </div>
    );
  }

  // Admin not logged in: only show admin login (single account)
  if (!isSignedIn) {
    return <LoginPage />;
  }

  return <MainLayout path={path}>{route ? route.element : <NotFound />}</MainLayout>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <LanguageProvider>
        <AppContent />
      </LanguageProvider>
    </AuthProvider>
  );
};

export default App;
