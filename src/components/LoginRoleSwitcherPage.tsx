import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ASSETS, ROLE_META } from '../data/seedData';
import { UserRole } from '../types/school';
import { UI_COPY } from '../utils/i18n';

const ROLES: { role: UserRole; icon: string }[] = [
  { role: 'Admin', icon: 'admin_panel_settings' },
  { role: 'Cashier', icon: 'payments' },
  { role: 'Teacher', icon: 'school' },
  { role: 'Parent', icon: 'family_restroom' },
  { role: 'Student', icon: 'person_book' },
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
    loginAsRole,
  } = useSchool();

  const t = UI_COPY[lang];
  const [selectedRole, setSelectedRole] = useState<UserRole>('Admin');
  const [identifier, setIdentifier] = useState(ROLE_META.Admin.email);
  const [password, setPassword] = useState('••••••••••••');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setIdentifier(ROLE_META[role].email);
    setPassword('••••••••••••');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitting(false);
      loginAsRole(selectedRole);
    }, 350);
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
                  <span>Unified Academic Portal</span>
                </span>
                <h2 className="font-display text-[28px] leading-tight font-bold text-on-primary">
                  Welcome back to your campus workspace.
                </h2>
                <p className="text-sm text-primary-fixed/90 leading-relaxed">
                  Manage daily attendance, student grades, fee collection, and parent communications from one secure, unified platform.
                </p>
              </div>
            </div>

            <div className="relative z-10 mt-10 pt-6 border-t border-on-primary/15 flex items-center justify-between text-primary-fixed-dim text-xs">
              <span>Academic Year 2024/25</span>
              <span className="inline-flex items-center gap-1.5 text-secondary-fixed">
                <span className="material-symbols-outlined text-[14px]">verified</span>
                Jigjiga Campus
              </span>
            </div>
          </section>

          {/* Right Authentication & Role Switcher Panel */}
          <section className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-semibold text-on-surface dark:text-inverse-on-surface">
                {t.signIn}
              </h2>
              <p className="text-sm text-on-surface-variant dark:text-primary-fixed-dim mt-1">
                Enter your credentials or select a demo role below to preview permissions.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label
                  className="block text-sm font-medium text-on-surface dark:text-inverse-on-surface mb-1.5"
                  htmlFor="identifier"
                >
                  Email or Phone Number
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined text-[20px] text-on-surface-variant dark:text-primary-fixed-dim absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    person
                  </span>
                  <input
                    id="identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. admin@fatugaschool.edu.et or +251 91 234 5678"
                    className="w-full h-10 pl-10 pr-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-on-surface dark:text-inverse-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container focus:border-primary-container transition-shadow"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    className="block text-sm font-medium text-on-surface dark:text-inverse-on-surface"
                    htmlFor="password"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setIdentifier(ROLE_META[selectedRole].email)}
                    className="text-xs font-medium text-primary-container dark:text-inverse-primary hover:underline"
                  >
                    Reset demo password
                  </button>
                </div>
                <div className="relative">
                  <span className="material-symbols-outlined text-[20px] text-on-surface-variant dark:text-primary-fixed-dim absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    lock
                  </span>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-10 pl-10 pr-10 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-on-surface dark:text-inverse-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container focus:border-primary-container transition-shadow"
                  />
                  <button
                    type="button"
                    aria-label="Toggle password visibility"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant dark:text-primary-fixed-dim hover:text-on-surface"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 bg-primary-container hover:bg-primary text-on-primary rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 mt-2"
              >
                <span>{submitting ? 'Signing in...' : `Sign In as ${selectedRole}`}</span>
                <span className="material-symbols-outlined text-[18px]">login</span>
              </button>
            </form>

            {/* Divider */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-outline-variant dark:border-outline" />
              </div>
              <div className="relative flex justify-center">
                <span className="px-3 bg-surface-container-lowest dark:bg-on-background text-[11px] font-semibold text-on-surface-variant dark:text-primary-fixed-dim uppercase tracking-wider">
                  Quick Demo Role Access
                </span>
              </div>
            </div>

            {/* 5 Role Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {ROLES.map((item, idx) => {
                const active = selectedRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleSelectRole(item.role)}
                    className={`${
                      idx === 4 ? 'col-span-2 sm:col-span-1' : ''
                    } flex flex-col items-center justify-center p-3 rounded-lg border transition-all text-center ${
                      active
                        ? 'border-primary-container bg-primary-fixed/30 dark:border-inverse-primary dark:bg-primary-container/30'
                        : 'border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface hover:border-primary-container dark:hover:border-inverse-primary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[22px] text-primary-container dark:text-inverse-primary mb-1">
                      {item.icon}
                    </span>
                    <span className="text-xs font-medium text-on-surface dark:text-inverse-on-surface">
                      {item.role}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Role Permissions Preview Box */}
            <div className="mt-4 p-3.5 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-[20px] text-secondary dark:text-secondary-fixed-dim shrink-0 mt-0.5">
                  info
                </span>
                <div>
                  <p className="text-xs font-semibold text-on-surface dark:text-inverse-on-surface">
                    {selectedRole} Role Permissions
                  </p>
                  <p className="text-xs text-on-surface-variant dark:text-primary-fixed-dim mt-0.5">
                    {ROLE_META[selectedRole].desc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => loginAsRole(selectedRole)}
                className="shrink-0 px-3 py-1.5 rounded-lg border border-primary-container/30 bg-surface-container-lowest dark:bg-on-background text-xs font-semibold text-primary dark:text-inverse-primary hover:bg-primary-fixed/40 transition-colors whitespace-nowrap"
              >
                Launch →
              </button>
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
