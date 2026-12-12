import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ASSETS, ROLE_META } from '../data/seedData';
import { AppRoute, UserRole } from '../types/school';
import { UI_COPY } from '../utils/i18n';

interface NavItem {
  route: AppRoute;
  label: string;
  icon: string;
  roles: UserRole[];
}

export default function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    setRoute,
    role,
    switchRoleInWorkspace,
    logout,
    lang,
    setLang,
    calendar,
    toggleCalendar,
    darkMode,
    toggleDarkMode,
    globalSearch,
    setGlobalSearch,
    toastMessage,
  } = useSchool();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const t = UI_COPY[lang];
  const profile = ROLE_META[role];

  const navItems: NavItem[] = [
    {
      route: 'dashboard',
      label: t.navDashboard,
      icon: 'dashboard',
      roles: ['Admin', 'Cashier', 'Teacher', 'Parent', 'Student'],
    },
    {
      route: 'students',
      label: t.navStudents,
      icon: 'school',
      roles: ['Admin', 'Cashier', 'Teacher'],
    },
    {
      route: 'attendance',
      label: t.navAttendance,
      icon: 'fact_check',
      roles: ['Admin', 'Teacher', 'Parent', 'Student'],
    },
    {
      route: 'exams',
      label: t.navExams,
      icon: 'assignment',
      roles: ['Admin', 'Teacher', 'Parent', 'Student'],
    },
    {
      route: 'fees',
      label: t.navFees,
      icon: 'payments',
      roles: ['Admin', 'Cashier', 'Parent'],
    },
    {
      route: 'reports',
      label: t.navReports,
      icon: 'bar_chart',
      roles: ['Admin', 'Cashier'],
    },
    {
      route: 'announcements',
      label: t.navAnnouncements,
      icon: 'campaign',
      roles: ['Admin', 'Cashier', 'Teacher', 'Parent', 'Student'],
    },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(role));

  const renderSidebarContent = () => (
    <>
      <div className="space-y-6">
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
          onClick={logout}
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
                  placeholder="Search students, receipts, or notices..."
                  className="w-full h-10 pl-10 pr-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface text-sm text-on-surface dark:text-inverse-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            {/* Right Utility Controls & User Profile */}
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

              {/* Role Profile & Quick Role Switcher */}
              <div className="relative pl-2 border-l border-outline-variant dark:border-outline">
                <button
                  type="button"
                  onClick={() => setRoleMenuOpen((o) => !o)}
                  className="flex items-center gap-2.5 text-left rounded-lg p-1 hover:bg-surface-container-low dark:hover:bg-inverse-surface transition-colors"
                >
                  <img
                    alt={profile.displayName}
                    className="w-9 h-9 rounded-full object-cover border border-outline-variant dark:border-outline"
                    src={profile.avatar}
                  />
                  <div className="hidden xl:block">
                    <div className="text-sm font-medium text-on-surface dark:text-inverse-on-surface leading-tight">
                      {profile.displayName}
                    </div>
                    <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 leading-tight">
                      {profile.title}
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant hidden sm:inline">
                    expand_more
                  </span>
                </button>

                {roleMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setRoleMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-60 rounded-xl bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline shadow-lg p-2 z-50">
                      <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant dark:text-inverse-on-surface/60">
                        Switch Workspace Role
                      </div>
                      {(['Admin', 'Cashier', 'Teacher', 'Parent', 'Student'] as UserRole[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            switchRoleInWorkspace(r);
                            setRoleMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                            role === r
                              ? 'bg-primary-fixed/40 dark:bg-primary-container text-primary dark:text-inverse-primary font-semibold'
                              : 'hover:bg-surface-container-low dark:hover:bg-inverse-surface text-on-surface dark:text-inverse-on-surface'
                          }`}
                        >
                          <span>{r}</span>
                          <span className="text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                            {ROLE_META[r].displayName.split(' ')[0]}
                          </span>
                        </button>
                      ))}
                      <div className="my-1 border-t border-outline-variant dark:border-outline" />
                      <button
                        type="button"
                        onClick={() => {
                          setRoleMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-error hover:bg-error-container/40 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">logout</span>
                        <span>Sign Out / Role Screen</span>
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
                About Us
              </button>
              <button
                type="button"
                onClick={() => setRoute('landing')}
                className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors"
              >
                Admissions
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
                Campus Settings
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* Live Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="no-print fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-primary-container text-on-primary shadow-lg text-sm font-medium"
        >
          <span className="material-symbols-outlined text-[20px]">check_circle</span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
