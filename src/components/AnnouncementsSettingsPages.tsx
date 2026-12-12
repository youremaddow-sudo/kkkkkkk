import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ROLE_META } from '../data/seedData';
import { UserRole } from '../types/school';

export function AnnouncementsPage() {
  const { role, calendar, announcements, addAnnouncement, globalSearch } = useSchool();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<'Academic' | 'Finance' | 'Campus'>('Academic');
  const [audience, setAudience] = useState('All Parents & Teachers');
  const [sendSms, setSendSms] = useState(true);

  const canPublish = role === 'Admin' || role === 'Teacher' || role === 'Cashier';
  const q = globalSearch.trim().toLowerCase();
  const visible = announcements.filter(
    (a) => !q || a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    addAnnouncement({
      title: title.trim(),
      body: body.trim(),
      category,
      audience,
      channels: sendSms ? ['Portal', 'SMS'] : ['Portal'],
    });
    setTitle('');
    setBody('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] leading-[36px] font-bold">School Announcements &amp; SMS Notices</h1>
        <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
          Broadcast official updates to Jigjiga Campus families, teachers, and students.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          {visible.map((ann) => (
            <article
              key={ann.id}
              className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold text-primary dark:text-inverse-primary">
                  {ann.category} · {ann.audience}
                </span>
                <span className="text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                  {calendar === 'Ethiopian' ? ann.dateEthiopian : ann.dateGregorian}
                </span>
              </div>
              <h2 className="font-display text-lg font-semibold">{ann.title}</h2>
              <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">{ann.body}</p>
              <div className="pt-2 flex items-center gap-2 text-[11px] font-medium text-on-surface-variant dark:text-inverse-on-surface/70">
                <span>Delivered via: {ann.channels.join(' & ')}</span>
              </div>
            </article>
          ))}
        </div>

        {canPublish && (
          <section className="lg:col-span-5 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Compose New Notice</h2>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="block text-xs font-medium mb-1">Notice Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Term 2 Science Fair Schedule"
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as typeof category)}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    <option value="Academic">Academic</option>
                    <option value="Finance">Finance</option>
                    <option value="Campus">Campus</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Audience</label>
                  <select
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    <option>All Parents &amp; Teachers</option>
                    <option>Grade 10 - 12 Families</option>
                    <option>Teaching Staff Only</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Message *</label>
                <textarea
                  rows={4}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your campus announcement..."
                  className="w-full p-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendSms}
                  onChange={(e) => setSendSms(e.target.checked)}
                  className="rounded text-primary focus:ring-primary"
                />
                <span>Also dispatch SMS alert to parent phones (+251)</span>
              </label>
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">send</span>
                <span>Publish Announcement</span>
              </button>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}

export function SettingsPage() {
  const {
    role,
    switchRoleInWorkspace,
    lang,
    setLang,
    calendar,
    toggleCalendar,
    darkMode,
    toggleDarkMode,
    resetDemoData,
  } = useSchool();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-[28px] leading-[36px] font-bold">Campus &amp; Workspace Settings</h1>
        <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
          Configure localization, dual Ethiopian/Gregorian calendar display, theme, and demo role access.
        </p>
      </div>

      <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-5">
        <h2 className="font-display text-lg font-semibold">Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface space-y-2">
            <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Interface Language
            </div>
            <div className="flex gap-2">
              {(['EN', 'SO', 'AR'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    lang === code
                      ? 'bg-primary-container text-on-primary'
                      : 'border border-outline-variant dark:border-outline'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface space-y-2">
            <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Calendar System
            </div>
            <button
              type="button"
              onClick={toggleCalendar}
              className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold"
            >
              Active: {calendar} (Switch)
            </button>
          </div>

          <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface space-y-2">
            <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Appearance
            </div>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold"
            >
              {darkMode ? 'Dark Mode' : 'Light Mode'} (Toggle)
            </button>
          </div>
        </div>
      </section>

      <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Demo Role Switcher</h2>
            <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
              Preview workspace permissions as any Fatuga School role.
            </p>
          </div>
          <button
            type="button"
            onClick={resetDemoData}
            className="px-4 py-2 rounded-lg border border-outline-variant dark:border-outline text-xs font-semibold hover:bg-error-container/40 hover:text-error"
          >
            Reset Demo Data
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {(['Admin', 'Cashier', 'Teacher', 'Parent', 'Student'] as UserRole[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => switchRoleInWorkspace(r)}
              className={`p-3 rounded-lg border text-left transition-all ${
                role === r
                  ? 'border-primary-container bg-primary-fixed/30 dark:bg-primary-container/30'
                  : 'border-outline-variant dark:border-outline hover:bg-surface-container-low dark:hover:bg-inverse-surface'
              }`}
            >
              <div className="text-sm font-semibold">{r}</div>
              <div className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75 truncate">
                {ROLE_META[r].displayName}
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
