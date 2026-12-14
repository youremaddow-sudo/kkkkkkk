import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ASSETS, POSITION_META } from '../data/seedData';
import { UserPosition } from '../types/school';
import { UI_COPY } from '../utils/i18n';

const POSITIONS_INFO: { position: Exclude<UserPosition, 'pending' | 'parent'>; icon: string }[] = [
  { position: 'admin', icon: 'admin_panel_settings' },
  { position: 'finance', icon: 'payments' },
  { position: 'teacher', icon: 'school' },
  { position: 'student', icon: 'badge' },
];

export default function LoginRoleSwitcherPage() {
  const {
    lang,
    setLang,
    calendar,
    toggleCalendar,
    darkMode,
    toggleDarkMode,
    setRoute,
    position,
    signInWithGoogle,
    signInStudent,
    logout,
    firebaseUser,
    authReady,
    authLoading,
    authError,
    clearAuthError,
  } = useSchool();

  const [studentUsername, setStudentUsername] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const t = UI_COPY[lang];

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    await signInStudent(studentUsername, studentPassword);
  };

  return (
    <div className="bg-background dark:bg-inverse-surface text-on-background dark:text-inverse-on-surface min-h-screen flex flex-col justify-between transition-colors duration-200">
      {/* Top Utility Bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setRoute('landing')}
          className="inline-flex items-center gap-2 text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors text-sm font-medium"
        >
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          <span>{t.backToLanding}</span>
        </button>

        {/* Top-Right Utility Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div
            aria-label="Language switcher"
            className="inline-flex items-center bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-full p-0.5"
            role="group"
          >
            {(['EN', 'SO', 'AR'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                  lang === code
                    ? 'bg-primary-container text-on-primary'
                    : 'text-on-surface-variant dark:text-inverse-on-surface hover:text-primary'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleCalendar}
            title="Switch Calendar"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors text-[11px] font-semibold"
          >
            <span className="material-symbols-outlined text-[16px] text-secondary dark:text-secondary-fixed-dim">
              calendar_month
            </span>
            <span>{calendar}</span>
          </button>

          <button
            type="button"
            aria-label="Toggle dark mode"
            onClick={toggleDarkMode}
            className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline text-on-surface-variant dark:text-inverse-on-surface hover:text-primary dark:hover:text-inverse-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">
              {darkMode ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Centered Split Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:px-6">
        <div className="w-full max-w-5xl bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm">
          {/* Left Branding Panel (Deep Emerald Green) */}
          <section className="lg:col-span-5 bg-primary-container text-on-primary p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-surface-tint opacity-20 pointer-events-none" />
            <div className="absolute -bottom-20 -left-16 w-56 h-56 rounded-full bg-primary opacity-30 pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-center gap-3.5 mb-8">
                <div className="w-14 h-14 rounded-xl bg-white border border-on-primary/20 flex items-center justify-center overflow-hidden shrink-0">
                  <img alt="Fatuga School Crest" className="w-12 h-12 object-contain" src={ASSETS.crest} />
                </div>
                <div>
                  <h1 className="font-display text-2xl font-semibold text-on-primary tracking-tight">
                    {t.schoolName}
                  </h1>
                  <p className="text-xs font-medium text-primary-fixed-dim flex items-center gap-1 mt-0.5">
                    <span className="material-symbols-outlined text-[15px]">location_on</span>
                    <span>{t.campus}</span>
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-on-primary/10 text-primary-fixed text-[11px] font-semibold">
                  <span className="material-symbols-outlined text-[14px]">verified_user</span>
                  <span>Role-Enforced Campus Portal</span>
                </span>
                <h2 className="font-display text-[28px] leading-tight font-bold text-on-primary">
                  Staff &amp; Student Sign-In.
                </h2>
                <p className="text-sm text-primary-fixed/90 leading-relaxed">
                  Staff (Admin, Finance, Teachers) sign in with verified Google accounts. Students &amp; families sign in with their school-issued username and 6-digit password.
                </p>
              </div>
            </div>

            <div className="relative z-10 mt-10 pt-6 border-t border-on-primary/15 flex items-center justify-between text-primary-fixed-dim text-xs">
              <span>Academic Year 2024/25</span>
              <span className="inline-flex items-center gap-1.5 text-secondary-fixed">
                <span className="material-symbols-outlined text-[14px]">lock</span>
                Default-Deny RBAC
              </span>
            </div>
          </section>

          {/* Right Authentication Panel */}
          <section className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            <div className="mb-5">
              <h2 className="font-display text-2xl font-semibold text-on-surface dark:text-inverse-on-surface">
                {t.signIn}
              </h2>
              <p className="text-sm text-on-surface-variant dark:text-primary-fixed-dim mt-1">
                Choose Staff Google Sign-In or Student Username &amp; Password below.
              </p>
            </div>

            {/* Auth Error Banner */}
            {authError && (
              <div className="mb-4 p-3.5 rounded-lg bg-error-container text-on-error-container border border-error/20 flex items-start justify-between gap-3 text-xs">
                <div className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
                  <span>{authError}</span>
                </div>
                <button
                  type="button"
                  onClick={clearAuthError}
                  className="font-semibold underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {firebaseUser ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-primary-container/40 bg-primary-fixed/20 dark:bg-primary-container/20 flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    {firebaseUser.photoURL ? (
                      <img
                        src={firebaseUser.photoURL}
                        alt={firebaseUser.displayName || 'User'}
                        className="w-11 h-11 rounded-full object-cover border border-outline-variant shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-bold shrink-0">
                        {(firebaseUser.displayName || firebaseUser.email || 'U')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-on-surface dark:text-inverse-on-surface truncate">
                          {firebaseUser.displayName || 'Authenticated User'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${POSITION_META[position].badgeClass}`}
                        >
                          {POSITION_META[position].label}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant dark:text-primary-fixed-dim truncate">
                        {firebaseUser.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="px-3 py-1.5 rounded-lg border border-outline-variant dark:border-outline text-xs font-medium text-error hover:bg-error-container/40 transition-colors"
                  >
                    Sign Out
                  </button>
                </div>

                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => setRoute('dashboard')}
                  className="w-full h-11 bg-primary-container hover:bg-primary text-on-primary rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                >
                  <span>
                    {authLoading
                      ? 'Syncing Campus Access...'
                      : position === 'pending'
                        ? 'View Approval Status'
                        : position === 'student'
                          ? 'Open Student Status Screen'
                          : `Open ${POSITION_META[position].label} Dashboard`}
                  </span>
                  <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {/* 1. Staff: Sign in with Google */}
                <div className="p-4 rounded-xl border border-outline-variant dark:border-outline bg-surface-container-low/60 dark:bg-inverse-surface space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary dark:text-inverse-primary">
                      Staff: sign in with Google
                    </span>
                    <span className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/70">
                      Admin · Finance · Teachers
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!authReady || authLoading}
                    onClick={() => void signInWithGoogle()}
                    className="w-full h-11 bg-primary-container hover:bg-primary disabled:opacity-60 text-on-primary rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 shadow-sm"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#ffffff"
                        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                      />
                    </svg>
                    <span>
                      {authLoading
                        ? 'Connecting...'
                        : !authReady
                          ? 'Initializing Firebase...'
                          : 'Staff: Sign in with Google'}
                    </span>
                  </button>
                </div>

                {/* 2. Student: Username and Password */}
                <form
                  onSubmit={handleStudentLogin}
                  className="p-4 rounded-xl border border-outline-variant dark:border-outline bg-surface-container-low/60 dark:bg-inverse-surface space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-secondary dark:text-secondary-fixed-dim">
                      Student: username and password
                    </span>
                    <span className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/70">
                      Shared with Parent
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1 text-on-surface-variant dark:text-inverse-on-surface/80">
                        Username
                      </label>
                      <input
                        type="text"
                        required
                        autoComplete="username"
                        value={studentUsername}
                        onChange={(e) => setStudentUsername(e.target.value)}
                        placeholder="e.g. abdiwa.010412"
                        className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-container"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1 text-on-surface-variant dark:text-inverse-on-surface/80">
                        6-Digit Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={studentPassword}
                          onChange={(e) => setStudentPassword(e.target.value)}
                          placeholder="••••••"
                          className="w-full h-10 pl-3 pr-9 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-container"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label="Toggle password visibility"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {showPassword ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={!authReady || authLoading}
                    className="w-full h-10 rounded-lg border border-primary-container bg-secondary-fixed/70 hover:bg-secondary-fixed text-on-secondary-fixed text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[18px]">login</span>
                    <span>{authLoading ? 'Signing In...' : 'Student Sign In'}</span>
                  </button>
                </form>
              </div>
            )}

            {/* Divider */}
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-outline-variant dark:border-outline" />
              </div>
              <div className="relative flex justify-center">
                <span className="px-3 bg-surface-container-lowest dark:bg-on-background text-[11px] font-semibold text-on-surface-variant dark:text-primary-fixed-dim uppercase tracking-wider">
                  Campus Positions &amp; Access Scope
                </span>
              </div>
            </div>

            {/* 4 Position Reference Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {POSITIONS_INFO.map((item) => {
                const meta = POSITION_META[item.position];
                return (
                  <div
                    key={item.position}
                    className="p-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-[18px] text-primary-container dark:text-inverse-primary">
                          {item.icon}
                        </span>
                        <span className="text-xs font-bold text-on-surface dark:text-inverse-on-surface">
                          {meta.title}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-on-surface-variant dark:text-primary-fixed-dim leading-snug">
                      {meta.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-4 text-center text-xs text-on-surface-variant dark:text-primary-fixed-dim">
        © 2025 Fatuga School Management System. Jigjiga, Ethiopia.
      </footer>
    </div>
  );
}
