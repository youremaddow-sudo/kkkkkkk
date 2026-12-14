import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ASSETS, POSITION_META } from '../data/seedData';
import { AppRoute, UserPosition } from '../types/school';
import { UI_COPY } from '../utils/i18n';

interface NavItem {
  route: AppRoute;
  label: string;
  icon: string;
  positions: UserPosition[];
}

export default function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    setRoute,
    position,
    assignedClassId,
    classes,
    userAccount,
    logout,
    refreshWorkspace,
    firebaseUser,
    lang,
    setLang,
    calendar,
    toggleCalendar,
    darkMode,
    toggleDarkMode,
    globalSearch,
    setGlobalSearch,
    toastMessage,
    toastType,
    credentialModalData,
    dismissCredentialModal,
    showToast,
  } = useSchool();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const t = UI_COPY[lang];
  const profile = POSITION_META[position];
  const assignedClass = classes.find((c) => c.id === assignedClassId);

  const navItems: NavItem[] = [
    {
      route: 'dashboard',
      label: position === 'student' ? 'My Status' : t.navDashboard,
      icon: position === 'student' ? 'badge' : 'dashboard',
      positions: ['admin', 'finance', 'teacher', 'student', 'parent'],
    },
    {
      route: 'students',
      label: position === 'teacher' ? 'My Class Students' : 'Users, Classes & Students',
      icon: 'school',
      positions: ['admin', 'teacher'],
    },
    {
      route: 'attendance',
      label: t.navAttendance,
      icon: 'fact_check',
      positions: ['admin', 'teacher', 'parent'],
    },
    {
      route: 'exams',
      label: t.navExams,
      icon: 'assignment',
      positions: ['admin', 'teacher', 'parent'],
    },
    {
      route: 'fees',
      label: position === 'admin' ? 'Fee Records (Read-Only)' : t.navFees,
      icon: 'payments',
      positions: ['admin', 'finance', 'parent'],
    },
    {
      route: 'reports',
      label: position === 'finance' ? 'Financial Analytics' : t.navReports,
      icon: 'bar_chart',
      positions: ['admin', 'finance'],
    },
    {
      route: 'announcements',
      label: t.navAnnouncements,
      icon: 'campaign',
      positions: ['admin', 'finance', 'teacher', 'student', 'parent'],
    },
  ];

  const visibleNav = navItems.filter((item) => item.positions.includes(position));

  const copyCredentials = () => {
    if (!credentialModalData) return;
    const text = `Fatuga School Student Login\nStudent: ${credentialModalData.studentName} (${credentialModalData.studentId})\nClass: ${credentialModalData.classLabel}\nUsername: ${credentialModalData.username}\nPassword: ${credentialModalData.password}`;
    navigator.clipboard?.writeText(text).then(
      () => showToast('Student username & password copied to clipboard.'),
      () => showToast(`Username: ${credentialModalData.username} | Password: ${credentialModalData.password}`)
    );
  };

  const renderSidebarContent = () => (
    <>
      <div className="space-y-5">
        {/* Brand Header */}
        <button
          type="button"
          onClick={() => {
            setRoute('dashboard');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-3 px-2 w-full text-left"
        >
          <img
            alt="Fatuga School Crest"
            className="w-10 h-10 rounded-lg object-cover border border-outline-variant dark:border-outline bg-white shrink-0"
            src={ASSETS.crest}
          />
          <div className="min-w-0">
            <div className="font-display font-semibold text-lg leading-tight text-primary dark:text-inverse-primary truncate">
              {t.schoolName}
            </div>
            <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 truncate">
              {t.campus}
            </div>
          </div>
        </button>

        {/* Position Badge Card */}
        <div className="px-3 py-2.5 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant dark:text-inverse-on-surface/70">
              Position
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${profile.badgeClass}`}
            >
              {profile.label}
            </span>
          </div>
          <div className="text-xs font-semibold text-on-surface dark:text-inverse-on-surface truncate">
            {profile.title}
          </div>
          {(position === 'teacher' || position === 'student') && (
            <div className="text-[11px] font-medium text-primary dark:text-inverse-primary truncate">
              Class: {assignedClass ? assignedClass.name : assignedClassId}
            </div>
          )}
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Main Navigation" className="space-y-1">
          {visibleNav.map((item) => {
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => {
                  setRoute(item.route);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 ${
                  active
                    ? 'bg-primary-fixed/40 dark:bg-primary-container text-primary dark:text-inverse-primary font-bold'
                    : 'text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low dark:hover:bg-on-background/30 hover:text-primary dark:hover:text-inverse-primary font-medium'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[20px] ${
                    active ? 'material-symbols-filled' : ''
                  }`}
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Navigation */}
      <div className="space-y-1 pt-4 border-t border-outline-variant dark:border-outline">
        <button
          type="button"
          onClick={() => {
            setRoute('settings');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 ${
            route === 'settings'
              ? 'bg-primary-fixed/40 dark:bg-primary-container text-primary dark:text-inverse-primary font-bold'
              : 'text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low dark:hover:bg-on-background/30 hover:text-primary dark:hover:text-inverse-primary font-medium'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">settings</span>
          <span>{t.navSettings}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setRoute('landing');
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low dark:hover:bg-on-background/30 hover:text-primary dark:hover:text-inverse-primary transition-all duration-150"
        >
          <span className="material-symbols-outlined text-[20px]">public</span>
          <span>Public Website</span>
        </button>

        <button
          type="button"
          onClick={() => {
            void logout();
          }}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-error dark:text-tertiary-fixed-dim hover:bg-error-container/40 transition-all duration-150"
        >
          <span className="material-symbols-outlined text-[20px]">logout</span>
          <span>{t.navLogout}</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="bg-surface dark:bg-inverse-surface text-on-surface dark:text-inverse-on-surface min-h-screen flex transition-colors duration-200">
      {/* Persistent Desktop Sidebar */}
      <aside className="no-print left-0 top-0 h-screen w-64 border-r border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hidden lg:flex flex-col justify-between px-4 py-6 sticky shrink-0 z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-surface/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full bg-surface-container-lowest dark:bg-on-background border-r border-outline-variant dark:border-outline flex flex-col justify-between px-4 py-6 z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Workspace Wrapper */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky TopNavBar */}
        <header className="no-print sticky top-0 z-40 bg-surface-container-lowest dark:bg-on-background border-b border-outline-variant dark:border-outline">
          <div className="flex items-center justify-between w-full px-4 sm:px-6 py-3 gap-4">
            {/* Search & Mobile Trigger */}
            <div className="flex items-center gap-3 flex-1 max-w-md">
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined">menu</span>
              </button>
              <div className="relative w-full">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant dark:text-inverse-on-surface/60 text-[20px]">
                  search
                </span>
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search visible records..."
                  className="w-full h-10 pl-10 pr-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface text-sm text-on-surface dark:text-inverse-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            {/* Right Utility Controls & Account Chip */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Language Switcher */}
              <div
                aria-label="Language Switcher"
                className="hidden md:flex items-center bg-surface-container-low dark:bg-inverse-surface p-1 rounded-full border border-outline-variant dark:border-outline"
                role="group"
              >
                {(['EN', 'SO', 'AR'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                      lang === code
                        ? 'bg-primary-container text-on-primary'
                        : 'text-on-surface-variant dark:text-inverse-on-surface hover:text-primary'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>

              {/* Dual Gregorian / Ethiopian Calendar Toggle */}
              <button
                type="button"
                onClick={toggleCalendar}
                title="Toggle Gregorian / Ethiopian Calendar"
                className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface hover:border-secondary transition-all active:scale-95"
              >
                <span className="material-symbols-outlined text-secondary dark:text-secondary-fixed-dim text-[18px]">
                  calendar_month
                </span>
                <div className="text-left leading-tight">
                  <div className="text-xs font-medium text-on-surface dark:text-inverse-on-surface whitespace-nowrap">
                    {calendar === 'Ethiopian' ? t.todayDateEth : t.todayDateGre}
                  </div>
                  <div className="text-[10px] font-semibold text-secondary dark:text-secondary-fixed-dim whitespace-nowrap">
                    {calendar === 'Ethiopian' ? t.todayDateGre : t.todayDateEth}
                  </div>
                </div>
              </button>

              {/* Dark Mode Toggle */}
              <button
                type="button"
                aria-label="Toggle Light/Dark Mode"
                onClick={toggleDarkMode}
                className="w-10 h-10 rounded-full flex items-center justify-center border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface hover:bg-surface-container-low text-on-surface-variant dark:text-inverse-on-surface hover:text-primary active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {darkMode ? 'light_mode' : 'dark_mode'}
                </span>
              </button>

              {/* Position Badge + Authenticated Account Menu */}
              <div className="relative pl-2 border-l border-outline-variant dark:border-outline">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  className="flex items-center gap-2.5 text-left rounded-lg p-1 hover:bg-surface-container-low dark:hover:bg-inverse-surface transition-colors"
                >
                  <img
                    alt={userAccount?.displayName || firebaseUser?.displayName || profile.title}
                    className="w-9 h-9 rounded-full object-cover border border-outline-variant dark:border-outline"
                    src={firebaseUser?.photoURL || profile.avatar}
                    referrerPolicy="no-referrer"
                  />
                  <div className="hidden xl:block">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-on-surface dark:text-inverse-on-surface leading-tight">
                        {userAccount?.displayName || firebaseUser?.displayName || profile.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${profile.badgeClass}`}
                      >
                        {profile.label}
                      </span>
                    </div>
                    <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 leading-tight">
                      {position === 'student'
                        ? userAccount?.studentId
                        : firebaseUser?.email}
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant hidden sm:inline">
                    expand_more
                  </span>
                </button>

                {accountMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setAccountMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-72 rounded-xl bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline shadow-lg p-3 z-50 space-y-2">
                      <div className="px-3 py-2.5 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60 dark:border-outline space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">
                            {userAccount?.displayName || firebaseUser?.displayName || 'Account'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${profile.badgeClass}`}
                          >
                            {profile.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75 truncate">
                          {position === 'student' ? userAccount?.studentId : firebaseUser?.email}
                        </div>
                        {position === 'teacher' && assignedClass && (
                          <div className="text-[11px] font-medium text-primary dark:text-inverse-primary">
                            Assigned Class: {assignedClass.name}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          void refreshWorkspace();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-surface-container-low dark:hover:bg-inverse-surface transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px] text-primary">sync</span>
                        <span>Sync Firestore Records</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setRoute('settings');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-surface-container-low dark:hover:bg-inverse-surface transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">settings</span>
                        <span>Preferences &amp; Account</span>
                      </button>

                      <div className="my-1 border-t border-outline-variant dark:border-outline" />

                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          void logout();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-error hover:bg-error-container/40 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">logout</span>
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>

        {/* Footer */}
        <footer className="no-print border-t border-outline-variant dark:border-outline bg-surface-container-low dark:bg-on-background mt-auto">
          <div className="flex flex-col md:flex-row items-center justify-between w-full max-w-7xl mx-auto px-6 py-6 gap-4">
            <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
              © 2025 Fatuga School Management System. Jigjiga, Ethiopia.
            </p>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setRoute('landing')}
                className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors"
              >
                Public Landing
              </button>
              <button
                type="button"
                onClick={() => setRoute('announcements')}
                className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors"
              >
                Notices
              </button>
              <button
                type="button"
                onClick={() => setRoute('settings')}
                className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors"
              >
                Settings
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* One-Time Student Credentials Modal (Password is NEVER stored in Firestore) */}
      {credentialModalData && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-primary-container text-on-primary flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined">key</span>
                <h3 className="font-display text-lg font-semibold">
                  {credentialModalData.isReset
                    ? 'New Student Login Credentials'
                    : 'Student Login Created'}
                </h3>
              </div>
              <button
                type="button"
                onClick={dismissCredentialModal}
                className="p-1 rounded-lg hover:bg-on-primary/15"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3 rounded-lg bg-secondary-fixed/50 text-on-secondary-fixed text-xs leading-relaxed border border-secondary/20">
                <strong>Save or share this password now.</strong> For security, passwords are NOT saved in Firestore and cannot be viewed again after closing this window.
              </div>

              <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline space-y-2.5 text-sm tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-on-surface-variant">Student</span>
                  <span className="font-semibold">
                    {credentialModalData.studentName} ({credentialModalData.studentId})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-on-surface-variant">Class</span>
                  <span className="font-medium">{credentialModalData.classLabel}</span>
                </div>
                <div className="pt-2 border-t border-outline-variant/60 flex items-center justify-between gap-2">
                  <span className="text-xs text-on-surface-variant">Username</span>
                  <span className="font-mono font-bold text-primary dark:text-inverse-primary select-all">
                    {credentialModalData.username}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-on-surface-variant">6-Digit Password</span>
                  <span className="font-mono text-base font-bold text-secondary dark:text-secondary-fixed-dim select-all">
                    {credentialModalData.password}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={copyCredentials}
                  className="flex-1 h-10 rounded-lg border border-outline-variant dark:border-outline hover:bg-surface-container-low text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">content_copy</span>
                  <span>Copy Credentials</span>
                </button>
                <button
                  type="button"
                  onClick={dismissCredentialModal}
                  className="flex-1 h-10 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-semibold"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className={`no-print fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium ${
            toastType === 'error'
              ? 'bg-error text-on-error'
              : 'bg-primary-container text-on-primary'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {toastType === 'error' ? 'error' : 'check_circle'}
          </span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
