import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { AttendanceStatus } from '../types/school';

export default function AttendanceManagementPage() {
  const {
    role,
    calendar,
    globalSearch,
    attendance,
    auditLog,
    updateAttendanceRow,
    markAllAttendancePresent,
    showToast,
  } = useSchool();

  const [mode, setMode] = useState<'daily' | 'subject'>('daily');
  const [grade, setGrade] = useState('Grade 10');
  const [section, setSection] = useState('Section A');
  const [shift, setShift] = useState('Morning');
  const [subject, setSubject] = useState('Mathematics');

  const canEdit = role === 'Admin' || role === 'Teacher';
  const query = globalSearch.trim().toLowerCase();

  const visibleRows = useMemo(() => {
    return attendance.filter(
      (r) =>
        !query ||
        r.studentName.toLowerCase().includes(query) ||
        r.studentId.toLowerCase().includes(query)
    );
  }, [attendance, query]);

  // Base 24 students not shown in the 6-row preview so class size stays 30
  const presentCount = 24 + attendance.filter((r) => r.status === 'Present').length;
  const absentCount = attendance.filter((r) => r.status === 'Absent').length;
  const lateCount = attendance.filter((r) => r.status === 'Late').length;
  const excusedCount = attendance.filter((r) => r.status === 'Excused').length;
  const presentPct = Math.round((presentCount / 30) * 100);

  const repeatedAbsences = attendance.filter((r) => r.termAbsences >= 3);

  const exportAttendanceCsv = () => {
    const rows = [
      ['Student ID', 'Student Name', 'Grade', 'Section', 'Shift', 'Status', 'Note'],
      ...attendance.map((r) => [r.studentId, r.studentName, grade, section, shift, r.status, r.note]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${grade.replace(/\s+/g, '_')}_${section.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Attendance sheet exported to CSV.');
  };

  const cleanDigits = (p: string) => p.replace(/[^0-9]/g, '');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
            Attendance Management
          </h1>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
            Daily and per-subject attendance tracking, absence alerts, and correction logs.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={exportAttendanceCsv}
            className="flex items-center gap-2 h-10 px-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hover:bg-surface-container-low dark:hover:bg-inverse-surface text-on-surface dark:text-inverse-on-surface text-sm font-medium transition-all active:scale-95 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Export Attendance</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => showToast('Attendance saved and parent alerts dispatched.')}
              className="flex items-center gap-2 h-10 px-5 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium transition-all active:scale-95 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">save</span>
              <span>Save Attendance</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode & Filter Bar */}
      <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline self-start">
          <button
            type="button"
            onClick={() => setMode('daily')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all whitespace-nowrap ${
              mode === 'daily'
                ? 'bg-primary-container text-on-primary'
                : 'text-on-surface-variant dark:text-inverse-on-surface hover:text-on-surface'
            }`}
          >
            Daily Roll Call
          </button>
          <button
            type="button"
            onClick={() => setMode('subject')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all whitespace-nowrap ${
              mode === 'subject'
                ? 'bg-primary-container text-on-primary'
                : 'text-on-surface-variant dark:text-inverse-on-surface hover:text-on-surface'
            }`}
          >
            Per-Subject Attendance
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 flex-1 xl:max-w-4xl">
          <select
            aria-label="Grade"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
          >
            <option>Grade 10</option>
            <option>Grade 9</option>
            <option>Grade 11</option>
            <option>Grade 12</option>
          </select>

          <select
            aria-label="Section"
            value={section}
            onChange={(e) => setSection(e.target.value)}
            className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
          >
            <option>Section A</option>
            <option>Section B</option>
            <option>Section C</option>
          </select>

          <select
            aria-label="Shift"
            value={shift}
            onChange={(e) => setShift(e.target.value)}
            className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
          >
            <option>Morning</option>
            <option>Afternoon</option>
          </select>

          <select
            aria-label="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            disabled={mode === 'daily'}
            className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-primary-container"
          >
            <option>Mathematics</option>
            <option>Physics</option>
            <option>English</option>
            <option>Somali</option>
            <option>Arabic</option>
          </select>

          <div className="col-span-2 sm:col-span-1 flex items-center gap-2 h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-xs">
            <span className="material-symbols-outlined text-[18px] text-primary dark:text-inverse-primary">
              event
            </span>
            <span className="truncate">
              {calendar === 'Ethiopian' ? 'Ginbot 6, 2017 E.C.' : 'May 14, 2025 / Ginbot 6'}
            </span>
          </div>
        </div>
      </section>

      {/* Summary KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Present
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-display text-2xl font-semibold text-primary dark:text-inverse-primary">
                {presentCount}
              </span>
              <span className="text-xs font-medium text-on-primary-fixed-variant bg-primary-fixed px-2 py-0.5 rounded-full">
                {presentPct}%
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-primary-fixed flex items-center justify-center text-on-primary-fixed-variant">
            <span className="material-symbols-outlined">check_circle</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Absent
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-display text-2xl font-semibold text-error">{absentCount}</span>
              <span className="text-xs font-medium text-on-error-container bg-error-container px-2 py-0.5 rounded-full">
                Alerted
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-error-container flex items-center justify-center text-error">
            <span className="material-symbols-outlined">cancel</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Late
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-display text-2xl font-semibold text-secondary dark:text-secondary-fixed-dim">
                {lateCount}
              </span>
              <span className="text-xs font-medium text-on-secondary-container bg-secondary-fixed px-2 py-0.5 rounded-full">
                {shift}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-secondary-fixed flex items-center justify-center text-secondary">
            <span className="material-symbols-outlined">schedule</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Excused
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-display text-2xl font-semibold">{excusedCount}</span>
              <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 bg-surface-container-low dark:bg-inverse-surface px-2 py-0.5 rounded-full">
                Verified
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-surface-container-low dark:bg-inverse-surface flex items-center justify-center text-on-surface-variant dark:text-inverse-on-surface">
            <span className="material-symbols-outlined">assignment_turned_in</span>
          </div>
        </div>
      </section>

      {/* 12-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Attendance Table (8 columns) */}
        <section className="lg:col-span-8 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold">
                {grade} — {section} Roster {mode === 'subject' ? `(${subject})` : ''}
              </h2>
              <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                30 enrolled students · {shift} Shift
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={markAllAttendancePresent}
                className="text-xs font-medium text-primary dark:text-inverse-primary hover:underline flex items-center gap-1 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]">done_all</span>
                <span>Mark all Present</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Status Selector</th>
                  <th className="py-3 px-4">Note / Reason</th>
                  <th className="py-3 px-4">Parent Alert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant dark:divide-outline text-sm">
                {visibleRows.map((row) => {
                  const statuses: AttendanceStatus[] = ['Present', 'Absent', 'Late', 'Excused'];
                  return (
                    <tr
                      key={row.studentId}
                      className="hover:bg-surface-container-low/50 dark:hover:bg-inverse-surface/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium">{row.studentName}</div>
                        <div className="font-mono text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                          {row.studentId}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {statuses.map((st) => {
                            const active = row.status === st;
                            let cls =
                              'bg-surface-container-low dark:bg-inverse-surface text-on-surface-variant dark:text-inverse-on-surface hover:bg-surface-container-high';
                            if (active && st === 'Present') {
                              cls = 'bg-primary-container text-on-primary font-semibold';
                            } else if (active && st === 'Absent') {
                              cls = 'bg-error text-on-error font-semibold';
                            } else if (active && st === 'Late') {
                              cls = 'bg-secondary-container text-on-secondary-container font-semibold';
                            } else if (active && st === 'Excused') {
                              cls =
                                'bg-surface-container-highest dark:bg-primary/40 text-on-surface dark:text-inverse-on-surface font-semibold';
                            }
                            return (
                              <button
                                key={st}
                                type="button"
                                disabled={!canEdit}
                                onClick={() => updateAttendanceRow(row.studentId, st)}
                                className={`px-3 py-1 rounded-full text-xs transition-all ${cls} disabled:cursor-default`}
                              >
                                {st}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={row.note}
                          onChange={(e) => updateAttendanceRow(row.studentId, row.status, e.target.value)}
                          placeholder="Add note..."
                          className="w-full min-w-[160px] h-9 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-xs focus:outline-none focus:ring-2 focus:ring-primary-container"
                        />
                      </td>
                      <td className="py-3 px-4">
                        {row.status === 'Absent' ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold whitespace-nowrap">
                              <span className="material-symbols-outlined text-[14px]">sms</span>
                              SMS &amp; App Sent
                            </span>
                            {canEdit && (
                              <>
                                <a
                                  href={`tel:${row.parentPhone.replace(/\s+/g, '')}`}
                                  title="Call Parent"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface hover:bg-surface-container-low text-[11px] font-medium"
                                >
                                  <span className="material-symbols-outlined text-[14px] text-primary dark:text-inverse-primary">
                                    call
                                  </span>
                                  Call
                                </a>
                                <a
                                  href={`https://wa.me/${cleanDigits(row.parentPhone)}?text=${encodeURIComponent(
                                    `Hello, ${row.studentName} was marked absent today at Fatuga School.`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="WhatsApp Parent"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface hover:bg-primary-fixed text-primary dark:text-inverse-primary text-[11px] font-medium"
                                >
                                  <span className="material-symbols-outlined text-[14px]">chat</span>
                                  WhatsApp
                                </a>
                              </>
                            )}
                          </div>
                        ) : row.status === 'Late' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant text-[11px] font-semibold whitespace-nowrap">
                            <span className="material-symbols-outlined text-[14px]">sms</span>
                            SMS &amp; App Sent
                          </span>
                        ) : (
                          <span className="text-xs text-on-surface-variant dark:text-inverse-on-surface/60">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right Side Panel (4 columns) */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Card 1: Repeated-Absence Alerts */}
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-error text-[20px]">warning</span>
                <h3 className="font-display text-base font-semibold">Repeated-Absence Alerts</h3>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold">
                3+ This Term
              </span>
            </div>

            <div className="space-y-3">
              {repeatedAbsences.map((item) => (
                <div
                  key={item.studentId}
                  className="p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium">{item.studentName}</div>
                      <div
                        className={`text-xs font-medium ${
                          item.termAbsences >= 4
                            ? 'text-error'
                            : 'text-secondary dark:text-secondary-fixed-dim'
                        }`}
                      >
                        {item.termAbsences} absences this term
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                        item.alertSent
                          ? 'bg-primary-fixed text-on-primary-fixed-variant'
                          : 'bg-secondary-fixed text-on-secondary-fixed-variant'
                      }`}
                    >
                      {item.alertSent ? 'Parent Notified' : 'Follow-up Due'}
                    </span>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-2 pt-1 border-t border-outline-variant dark:border-outline">
                      <a
                        href={`tel:${item.parentPhone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hover:bg-surface-container-high text-[11px] font-medium transition-colors"
                      >
                        <span className="material-symbols-outlined text-[14px] text-primary dark:text-inverse-primary">
                          call
                        </span>
                        Call
                      </a>
                      <a
                        href={`https://wa.me/${cleanDigits(item.parentPhone)}?text=${encodeURIComponent(
                          `Hello, regarding ${item.studentName}'s attendance at Fatuga School.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hover:bg-primary-fixed text-primary dark:text-inverse-primary text-[11px] font-medium transition-colors"
                      >
                        <span className="material-symbols-outlined text-[14px]">chat</span>
                        WhatsApp
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <p className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75 flex items-center gap-1.5 pt-1">
              <span className="material-symbols-outlined text-[14px]">lock</span>
              <span>Parent numbers visible only to Admin &amp; assigned Teacher.</span>
            </p>
          </div>

          {/* Card 2: Correction Audit Log */}
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary dark:text-inverse-primary text-[20px]">
                  history
                </span>
                <h3 className="font-display text-base font-semibold">Correction Audit Log</h3>
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/70">
                Today
              </span>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto">
              {auditLog.slice(0, 6).map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{entry.studentName}</span>
                    <span className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 tabular-nums">
                      {entry.time}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-error line-through">{entry.fromStatus}</span>
                    <span className="material-symbols-outlined text-[14px] text-on-surface-variant">
                      arrow_forward
                    </span>
                    <span className="text-primary dark:text-inverse-primary font-semibold">
                      {entry.toStatus}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                    {entry.note}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
