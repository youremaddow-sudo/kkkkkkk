import React from 'react';
import { SchoolProvider, useSchool } from './context/SchoolContext';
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

function FatugaRouter() {
  const { route } = useSchool();

  if (route === 'landing') {
    return <PublicLandingPage />;
  }

  if (route === 'login') {
    return <LoginRoleSwitcherPage />;
  }

  return (
    <WorkspaceShell>
      {route === 'dashboard' && <AdminDashboardPage />}
      {route === 'students' && <StudentsAcademicPage />}
      {route === 'attendance' && <AttendanceManagementPage />}
      {route === 'exams' && <ExamsReportCardsPage />}
      {route === 'fees' && <FeeCollectionPage />}
      {route === 'reports' && <ReportsAnalyticsPage />}
      {route === 'announcements' && <AnnouncementsPage />}
      {route === 'settings' && <SettingsPage />}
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
