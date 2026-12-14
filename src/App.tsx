import React from 'react';
import { ALLOWED_ROUTES, SchoolProvider, useSchool } from './context/SchoolContext';
import PublicLandingPage from './components/PublicLandingPage';
import LoginRoleSwitcherPage from './components/LoginRoleSwitcherPage';
import WorkspaceShell from './components/WorkspaceShell';
import AdminDashboardPage from './components/AdminDashboardPage';
import StudentsAcademicPage from './components/StudentsAcademicPage';
import AttendanceManagementPage from './components/AttendanceManagementPage';
import ExamsReportCardsPage from './components/ExamsReportCardsPage';
import FeeCollectionPage from './components/FeeCollectionPage';
import ReportsAnalyticsPage from './components/ReportsAnalyticsPage';
import { AnnouncementsPage, SettingsPage } from './components/AnnouncementsSettingsPages';
import { ASSETS } from './data/seedData';

function WaitingForApprovalScreen() {
  const { firebaseUser, userAccount, authLoading, refreshWorkspace, logout, setRoute, showToast } =
    useSchool();

  const uid = firebaseUser?.uid || userAccount?.uid || '';
  const email = firebaseUser?.email || userAccount?.email || '';

  const copyUid = () => {
    if (!uid) return;
    navigator.clipboard?.writeText(uid).then(
      () => showToast('User UID copied to clipboard.'),
      () => showToast(`UID: ${uid}`)
    );
  };

  return (
    <div className="min-h-screen bg-background dark:bg-inverse-surface text-on-background dark:text-inverse-on-surface flex flex-col justify-between p-4 sm:p-6">
      <header className="w-full max-w-4xl mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={() => setRoute('landing')}
          className="inline-flex items-center gap-2 text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface hover:text-primary"
        >
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          <span>Back to Public Landing</span>
        </button>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high dark:bg-on-background border border-outline-variant dark:border-outline text-xs font-bold uppercase tracking-wider text-on-surface-variant dark:text-inverse-on-surface">
          <span className="material-symbols-outlined text-[15px] text-secondary">hourglass_top</span>
          PENDING
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-lg rounded-2xl bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline shadow-lg p-8 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center">
            <span className="material-symbols-outlined text-[34px]">lock_clock</span>
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-fixed/60 text-on-secondary-fixed text-xs font-bold uppercase tracking-wider">
              <img
                src={ASSETS.crest}
                alt="Fatuga School"
                className="w-4 h-4 rounded-full object-cover"
              />
              <span>Fatuga School · Jigjiga Campus</span>
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-bold text-on-surface dark:text-inverse-on-surface">
              Waiting for approval
            </h1>
            <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80 leading-relaxed">
              Your Google account is verified, but it has not been assigned to a staff position by the School Admin yet.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline text-left space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-on-surface-variant dark:text-inverse-on-surface/70">Signed-in Gmail</span>
              <span className="font-semibold text-on-surface dark:text-inverse-on-surface truncate">
                {email}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-on-surface-variant dark:text-inverse-on-surface/70">Firebase UID</span>
              <button
                type="button"
                onClick={copyUid}
                className="font-mono font-semibold text-primary dark:text-inverse-primary hover:underline flex items-center gap-1"
              >
                <span>{uid}</span>
                <span className="material-symbols-outlined text-[14px]">content_copy</span>
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-on-surface-variant dark:text-inverse-on-surface/70">Access Status</span>
              <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-semibold">
                Pending Admin Approval
              </span>
            </div>
          </div>

          <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
            If you are a student or parent, sign out and use your school-issued Username &amp; 6-digit Password. If you are staff, share your Gmail or UID above with the Admin.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              disabled={authLoading}
              onClick={() => void refreshWorkspace()}
              className="flex-1 h-11 rounded-lg bg-primary-container hover:bg-primary disabled:opacity-60 text-on-primary text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              <span>{authLoading ? 'Checking...' : 'Check Approval Status'}</span>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="h-11 px-5 rounded-lg border border-outline-variant dark:border-outline text-sm font-medium text-error hover:bg-error-container/40 transition-colors flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </main>

      <footer className="text-center text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
        © 2025 Fatuga School Management System. Security enforced by Firestore Rules.
      </footer>
    </div>
  );
}

function FatugaRouter() {
  const { route, isAuthenticated, authReady, authLoading, position, firebaseUser } = useSchool();

  if (route === 'landing') {
    return <PublicLandingPage />;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark:bg-inverse-surface">
        <div className="flex items-center gap-3 px-5 py-3 rounded-xl bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline shadow-sm text-sm font-medium">
          <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
          <span>Verifying campus authentication...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !firebaseUser || route === 'login') {
    return <LoginRoleSwitcherPage />;
  }

  if (authLoading && position === 'pending') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark:bg-inverse-surface">
        <div className="flex items-center gap-3 px-5 py-3 rounded-xl bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline shadow-sm text-sm font-medium">
          <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
          <span>Loading position permissions...</span>
        </div>
      </div>
    );
  }

  // Staff require verified Google email; Student accounts authenticate with username/password (no emailVerified required)
  if (position === 'pending' || (position !== 'student' && !firebaseUser.emailVerified)) {
    return <WaitingForApprovalScreen />;
  }

  const allowed = ALLOWED_ROUTES[position];
  const effectiveRoute = allowed.includes(route) ? route : 'dashboard';

  return (
    <WorkspaceShell>
      {effectiveRoute === 'dashboard' && <AdminDashboardPage />}
      {effectiveRoute === 'students' && <StudentsAcademicPage />}
      {effectiveRoute === 'attendance' && <AttendanceManagementPage />}
      {effectiveRoute === 'exams' && <ExamsReportCardsPage />}
      {effectiveRoute === 'fees' && <FeeCollectionPage />}
      {effectiveRoute === 'reports' && <ReportsAnalyticsPage />}
      {effectiveRoute === 'announcements' && <AnnouncementsPage />}
      {effectiveRoute === 'settings' && <SettingsPage />}
    </WorkspaceShell>
  );
}

export default function App() {
  return (
    <SchoolProvider>
      <FatugaRouter />
    </SchoolProvider>
  );
}
