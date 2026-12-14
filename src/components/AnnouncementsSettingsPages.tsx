import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { POSITION_META } from '../data/seedData';

export function AnnouncementsPage() {
  const { position, calendar, announcements, addAnnouncement, globalSearch } = useSchool();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<'Academic' | 'Finance' | 'Campus'>('Academic');
  const [audience, setAudience] = useState('All Parents & Teachers');
  const [sendSms, setSendSms] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const canPublish = position === 'admin' || position === 'finance' || position === 'teacher';
  const q = globalSearch.trim().toLowerCase();
  const visible = announcements.filter(
    (a) => !q || a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim() || !canPublish) return;
    setSubmitting(true);
    try {
      await addAnnouncement({
        title: title.trim(),
        body: body.trim(),
        category,
        audience,
        channels: sendSms ? ['Portal', 'SMS'] : ['Portal'],
      });
      setTitle('');
      setBody('');
    } catch {
      // SchoolContext toast handles errors
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] leading-[36px] font-bold">
            School Announcements &amp; SMS Notices
          </h1>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
            Broadcast official updates to Jigjiga Campus families, teachers, and staff.
          </p>
        </div>
        <span
          className={`self-start px-3 py-1 rounded-full text-xs font-bold border ${POSITION_META[position].badgeClass}`}
        >
          {POSITION_META[position].badgeText}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`${canPublish ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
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
                disabled={submitting}
                className="w-full h-10 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">send</span>
                <span>{submitting ? 'Publishing...' : 'Publish Announcement'}</span>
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
    position,
    assignedClassId,
    classes,
    firebaseUser,
    userAccount,
    lang,
    setLang,
    calendar,
    toggleCalendar,
    darkMode,
    toggleDarkMode,
    refreshWorkspace,
  } = useSchool();

  const meta = POSITION_META[position];
  const assignedClass = classes.find((c) => c.id === assignedClassId);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-[28px] leading-[36px] font-bold">
          Preferences &amp; Account Security
        </h1>
        <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
          Configure language, dual Ethiopian/Gregorian calendar display, theme, and verify your assigned campus position.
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
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-semibold">Verified Campus Position</h2>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
              {meta.badgeText}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refreshWorkspace()}
            className="px-4 py-2 rounded-lg border border-outline-variant dark:border-outline text-xs font-semibold hover:bg-surface-container-low dark:hover:bg-inverse-surface flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">refresh</span>
            <span>Re-sync Access</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface space-y-1">
            <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
              {position === 'student' ? 'Student Portal Account' : 'Google Account'}
            </div>
            <div className="font-semibold">{firebaseUser?.displayName || userAccount?.displayName}</div>
            <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 font-mono">
              {position === 'student'
                ? `Username: ${userAccount?.email || firebaseUser?.email?.split('@')[0]}`
                : firebaseUser?.email}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface space-y-1">
            <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
              Firebase UID &amp; Enforcement
            </div>
            <div className="font-mono text-xs font-semibold break-all">{firebaseUser?.uid}</div>
            {position === 'teacher' && (
              <div className="text-xs font-medium text-primary dark:text-inverse-primary pt-1">
                Scoped Class: {assignedClass ? `${assignedClass.name} (${assignedClass.id})` : assignedClassId}
              </div>
            )}
            {position === 'student' && userAccount?.studentId && (
              <div className="text-xs font-medium text-primary dark:text-inverse-primary pt-1">
                Linked Student ID: {userAccount.studentId}
              </div>
            )}
            <div className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/70 pt-1">
              {meta.desc}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
