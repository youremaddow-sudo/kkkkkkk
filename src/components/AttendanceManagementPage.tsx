import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { generateMonthWeekdays } from '../data/ethiopianCurriculum';
import { POSITION_META } from '../data/seedData';
import { AttendanceStatus } from '../types/school';

const CELL_BADGE: Record<AttendanceStatus, { short: string; cls: string }> = {
  Present: {
    short: 'P',
    cls: 'bg-primary-fixed text-on-primary-fixed border-primary/25',
  },
  Absent: {
    short: 'A',
    cls: 'bg-error-container text-on-error-container border-error/25',
  },
  Late: {
    short: 'L',
    cls: 'bg-secondary-fixed text-on-secondary-fixed border-secondary/30',
  },
  Excused: {
    short: 'E',
    cls: 'bg-surface-container-highest dark:bg-primary/40 text-on-surface dark:text-inverse-on-surface border-outline-variant',
  },
};

export default function AttendanceManagementPage() {
  const {
    position,
    assignedClassId,
    classes,
    students,
    calendar,
    globalSearch,
    attendance,
    monthlyAttendance,
    auditLog,
    updateAttendanceRow,
    markAllAttendancePresent,
    saveMonthlyAttendanceCell,
    showToast,
  } = useSchool();

  const [mode, setMode] = useState<'daily' | 'monthly' | 'subject'>('daily');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('ALL');
  const [subject, setSubject] = useState('Mathematics');
  const [monthKey, setMonthKey] = useState('2025-05');
  const [activeCell, setActiveCell] = useState<{
    studentId: string;
    studentName: string;
    dateKey: string;
    status?: AttendanceStatus;
    reason: string;
  } | null>(null);
  const [savingCell, setSavingCell] = useState(false);

  const canEdit = position === 'admin' || position === 'teacher';
  const isTeacher = position === 'teacher';
  const isParent = position === 'parent';
  const assignedClass = classes.find((c) => c.id === assignedClassId);
  const query = globalSearch.trim().toLowerCase();

  const effectiveClassFilter = isTeacher && assignedClassId ? assignedClassId : selectedClassFilter;
  const monthlyClassId =
    isTeacher && assignedClassId
      ? assignedClassId
      : selectedClassFilter !== 'ALL'
        ? selectedClassFilter
        : classes[0]?.id || '';
  const monthlyClassObj = classes.find((c) => c.id === monthlyClassId);

  const activeStudents = useMemo(() => students.filter((s) => !s.archived), [students]);
  const archivedIds = useMemo(
    () => new Set(students.filter((s) => s.archived).map((s) => s.id)),
    [students]
  );

  const visibleRows = useMemo(() => {
    return attendance.filter((r) => {
      if (archivedIds.has(r.studentId)) return false;
      if (effectiveClassFilter !== 'ALL' && r.classId !== effectiveClassFilter) return false;
      if (
        query &&
        !r.studentName.toLowerCase().includes(query) &&
        !r.studentId.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [attendance, archivedIds, effectiveClassFilter, query]);

  const monthlyStudents = useMemo(() => {
    return activeStudents.filter((s) => {
      if (monthlyClassId && s.classId !== monthlyClassId) return false;
      if (
        query &&
        !s.name.toLowerCase().includes(query) &&
        !s.id.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [activeStudents, monthlyClassId, query]);

  const { columns: monthColumns, weeks: monthWeeks } = useMemo(
    () => generateMonthWeekdays(monthKey),
    [monthKey]
  );

  const monthlyDocMap = useMemo(() => {
    const map = new Map<string, (typeof monthlyAttendance)[number]>();
    for (const docItem of monthlyAttendance) {
      if (docItem.monthKey === monthKey) {
        map.set(docItem.studentId, docItem);
      }
    }
    return map;
  }, [monthlyAttendance, monthKey]);

  const presentCount = visibleRows.filter((r) => r.status === 'Present').length;
  const absentCount = visibleRows.filter((r) => r.status === 'Absent').length;
  const lateCount = visibleRows.filter((r) => r.status === 'Late').length;
  const excusedCount = visibleRows.filter((r) => r.status === 'Excused').length;
  const presentPct =
    visibleRows.length > 0 ? Math.round(((presentCount + lateCount) / visibleRows.length) * 100) : 100;

  const repeatedAbsences = visibleRows.filter((r) => r.termAbsences >= 3);
  const visibleAuditLogs = auditLog.filter(
    (a) => !isTeacher || !assignedClassId || a.classId === assignedClassId
  );

  const handleCellSave = async (
    studentId: string,
    dateKey: string,
    status: AttendanceStatus,
    reason?: string
  ) => {
    if (!canEdit || !monthlyClassId) return;
    setSavingCell(true);
    try {
      await saveMonthlyAttendanceCell(studentId, monthlyClassId, monthKey, dateKey, status, reason);
      setActiveCell((prev) =>
        prev && prev.studentId === studentId && prev.dateKey === dateKey
          ? { ...prev, status, reason: reason ?? prev.reason }
          : prev
      );
    } catch {
      // SchoolContext toast handles errors
    } finally {
      setSavingCell(false);
    }
  };

  const exportAttendanceCsv = () => {
    if (mode === 'monthly') {
      const header = ['Student ID', 'Student Name', ...monthColumns.map((c) => c.dateKey)];
      const rows = [
        header,
        ...monthlyStudents.map((s) => {
          const mDoc = monthlyDocMap.get(s.id);
          return [
            s.id,
            s.name,
            ...monthColumns.map((c) => {
              const st = mDoc?.days?.[c.dateKey] || '';
              const rsn = mDoc?.reasons?.[c.dateKey];
              return rsn ? `${st} (${rsn})` : st;
            }),
          ];
        }),
      ];
      const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fatuga_monthly_attendance_${monthlyClassId}_${monthKey}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Monthly attendance sheet (${monthKey}) exported to CSV.`);
      return;
    }

    const rows = [
      ['Student ID', 'Student Name', 'Grade', 'Section', 'Shift', 'Status', 'Note'],
      ...visibleRows.map((r) => [r.studentId, r.studentName, r.grade, r.section, r.shift, r.status, r.note]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fatuga_attendance_${effectiveClassFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Attendance sheet exported to CSV.');
  };

  const cleanDigits = (p: string) => p.replace(/[^0-9]/g, '');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              Attendance Management
            </h1>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${POSITION_META[position].badgeClass}`}>
              {POSITION_META[position].label}
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75">
            {isTeacher
              ? `Assigned Class Only: ${assignedClass ? assignedClass.name : assignedClassId} · Real-time sync with Admin`
              : isParent
                ? 'Read-only daily attendance records for your registered children.'
                : 'Daily roll call and Monthly Mon–Fri attendance sheets synced live across Admin & Teachers.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={exportAttendanceCsv}
            className="flex items-center gap-2 h-10 px-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hover:bg-surface-container-low dark:hover:bg-inverse-surface text-on-surface dark:text-inverse-on-surface text-sm font-medium transition-all active:scale-95 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Export CSV</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => showToast('All attendance entries are auto-saved in real time to Firestore.')}
              className="flex items-center gap-2 h-10 px-5 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium transition-all active:scale-95 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">cloud_done</span>
              <span>Live Auto-Save</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode & Class Filter Bar */}
      <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline self-start overflow-x-auto max-w-full">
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
          {!isParent && (
            <button
              type="button"
              onClick={() => setMode('monthly')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all whitespace-nowrap ${
                mode === 'monthly'
                  ? 'bg-primary-container text-on-primary'
                  : 'text-on-surface-variant dark:text-inverse-on-surface hover:text-on-surface'
              }`}
            >
              Monthly Sheet (Mon–Fri)
            </button>
          )}
          <button
            type="button"
            onClick={() => setMode('subject')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all whitespace-nowrap ${
              mode === 'subject'
                ? 'bg-primary-container text-on-primary'
                : 'text-on-surface-variant dark:text-inverse-on-surface hover:text-on-surface'
            }`}
          >
            Per-Subject
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 xl:max-w-2xl">
          {isTeacher ? (
            <div className="h-10 px-3 rounded-lg border border-primary/30 bg-primary-fixed/30 text-on-primary-fixed text-sm font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">lock</span>
              <span className="truncate">{assignedClass ? assignedClass.name : assignedClassId}</span>
            </div>
          ) : (
            <select
              aria-label="Class Filter"
              value={mode === 'monthly' ? monthlyClassId : selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
            >
              {mode !== 'monthly' && <option value="ALL">All Visible Classes</option>}
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({cls.shift})
                </option>
              ))}
            </select>
          )}

          {mode === 'monthly' ? (
            <input
              type="month"
              aria-label="Select Month"
              value={monthKey}
              onChange={(e) => {
                setMonthKey(e.target.value || '2025-05');
                setActiveCell(null);
              }}
              className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-container"
            />
          ) : (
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
          )}

          <div className="flex items-center gap-2 h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-xs">
            <span className="material-symbols-outlined text-[18px] text-primary dark:text-inverse-primary">
              event
            </span>
            <span className="truncate">
              {mode === 'monthly'
                ? `${monthColumns.length} school days (${monthWeeks.length} weeks)`
                : calendar === 'Ethiopian'
                  ? 'Ginbot 6, 2017 E.C.'
                  : 'May 14, 2025 / Ginbot 6'}
            </span>
          </div>
        </div>
      </section>

      {mode === 'monthly' && !isParent ? (
        <section className="space-y-4">
          {/* Legend + Quick Cell Editor Bar */}
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  Monthly Attendance Sheet — {monthlyClassObj?.name || monthlyClassId} ({monthKey})
                </h2>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                  Tap any Monday–Friday cell to mark <strong>Present (P)</strong>, <strong>Absent (A)</strong>,{' '}
                  <strong>Late (L)</strong>, or <strong>Excused (E)</strong> with excuse reason. Saves automatically to Firestore.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {(['Present', 'Absent', 'Late', 'Excused'] as AttendanceStatus[]).map((st) => (
                  <span
                    key={st}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-semibold ${CELL_BADGE[st].cls}`}
                  >
                    <span>{CELL_BADGE[st].short}</span>
                    <span>= {st}</span>
                  </span>
                ))}
              </div>
            </div>

            {activeCell && (
              <div className="p-3.5 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-primary/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="material-symbols-outlined text-primary text-[18px]">edit_calendar</span>
                  <span className="text-sm font-semibold">{activeCell.studentName}</span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-container-lowest dark:bg-on-background border border-outline-variant">
                    {activeCell.dateKey}
                  </span>
                  {savingCell && (
                    <span className="text-xs font-medium text-primary">Saving...</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(['Present', 'Absent', 'Late', 'Excused'] as AttendanceStatus[]).map((st) => {
                    const isSelected = activeCell.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={!canEdit || savingCell}
                        onClick={() =>
                          void handleCellSave(
                            activeCell.studentId,
                            activeCell.dateKey,
                            st,
                            st === 'Excused' ? activeCell.reason : ''
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                          isSelected
                            ? `${CELL_BADGE[st].cls} ring-2 ring-primary/40`
                            : 'bg-surface-container-lowest dark:bg-on-background border-outline-variant hover:bg-surface-container'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}

                  <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                    <input
                      type="text"
                      value={activeCell.reason}
                      onChange={(e) =>
                        setActiveCell((prev) => (prev ? { ...prev, reason: e.target.value } : prev))
                      }
                      placeholder="Excuse / note reason..."
                      className="flex-1 h-9 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-xs"
                    />
                    <button
                      type="button"
                      disabled={savingCell}
                      onClick={() =>
                        void handleCellSave(
                          activeCell.studentId,
                          activeCell.dateKey,
                          activeCell.status || 'Excused',
                          activeCell.reason.trim()
                        )
                      }
                      className="h-9 px-3 rounded-lg bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary whitespace-nowrap"
                    >
                      Save Reason
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Mobile-Friendly Sticky-Column Scrollable Grid */}
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                    <th
                      rowSpan={2}
                      className="sticky left-0 z-20 bg-surface-container-low dark:bg-inverse-surface py-2.5 px-4 min-w-[170px] border-r border-outline-variant dark:border-outline"
                    >
                      Student ({monthlyStudents.length})
                    </th>
                    {monthWeeks.map((wk) => (
                      <th
                        key={wk.weekIndex}
                        colSpan={wk.days.length}
                        className="py-2 px-2 text-center border-r border-outline-variant/70 dark:border-outline"
                      >
                        {wk.label}
                      </th>
                    ))}
                  </tr>
                  <tr className="bg-surface-container-low/70 dark:bg-inverse-surface/80 border-b border-outline-variant dark:border-outline text-[11px] font-medium text-on-surface-variant">
                    {monthColumns.map((col) => (
                      <th
                        key={col.dateKey}
                        className="py-1.5 px-1.5 text-center min-w-[44px] border-r border-outline-variant/40 dark:border-outline/50"
                      >
                        <div>{col.dayShort}</div>
                        <div className="font-mono font-bold text-on-surface dark:text-inverse-on-surface">
                          {col.dayNum}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60 dark:divide-outline/60 text-xs">
                  {monthlyStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={monthColumns.length + 1}
                        className="py-10 text-center text-sm text-on-surface-variant"
                      >
                        No active registered students in this class.
                      </td>
                    </tr>
                  ) : (
                    monthlyStudents.map((stu) => {
                      const docData = monthlyDocMap.get(stu.id);
                      return (
                        <tr
                          key={stu.id}
                          className="hover:bg-surface-container-low/40 dark:hover:bg-inverse-surface/40"
                        >
                          <td className="sticky left-0 z-10 bg-surface-container-lowest dark:bg-on-background py-2.5 px-4 border-r border-outline-variant dark:border-outline shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">
                            <div className="font-semibold text-on-surface dark:text-inverse-on-surface truncate max-w-[155px]">
                              {stu.name}
                            </div>
                            <div className="font-mono text-[10px] text-on-surface-variant">{stu.id}</div>
                          </td>
                          {monthColumns.map((col) => {
                            const cellStatus = docData?.days?.[col.dateKey];
                            const cellReason = docData?.reasons?.[col.dateKey] || '';
                            const isSelected =
                              activeCell?.studentId === stu.id && activeCell?.dateKey === col.dateKey;
                            const badge = cellStatus ? CELL_BADGE[cellStatus] : null;
                            return (
                              <td
                                key={col.dateKey}
                                className="p-1 text-center border-r border-outline-variant/30 dark:border-outline/40"
                              >
                                <button
                                  type="button"
                                  disabled={!canEdit}
                                  title={
                                    cellStatus
                                      ? `${col.dateKey}: ${cellStatus}${cellReason ? ` (${cellReason})` : ''}`
                                      : `${col.dateKey}: Mark attendance`
                                  }
                                  onClick={() =>
                                    setActiveCell({
                                      studentId: stu.id,
                                      studentName: stu.name,
                                      dateKey: col.dateKey,
                                      status: cellStatus,
                                      reason: cellReason,
                                    })
                                  }
                                  className={`w-9 h-9 rounded-lg border text-xs font-bold transition-all inline-flex flex-col items-center justify-center ${
                                    badge
                                      ? badge.cls
                                      : 'border-outline-variant/50 bg-surface dark:bg-inverse-surface text-on-surface-variant hover:border-primary'
                                  } ${isSelected ? 'ring-2 ring-primary scale-105' : ''}`}
                                >
                                  <span>{badge ? badge.short : '·'}</span>
                                  {cellReason && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80 mt-0.5" />
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : (
        <>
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
                    Tracked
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
                    Arrival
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
            <section
              className={`${
                isParent ? 'lg:col-span-12' : 'lg:col-span-8'
              } bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden`}
            >
              <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold">
                    {isTeacher && assignedClass ? `${assignedClass.name} Roster` : 'Attendance Roll'}{' '}
                    {mode === 'subject' ? `(${subject})` : ''}
                  </h2>
                  <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                    {visibleRows.length} active student records shown
                  </p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void markAllAttendancePresent()}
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
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Excuse / Note</th>
                      {!isParent && <th className="py-3 px-4">Parent Alert</th>}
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
                          <td className="py-3 px-4 text-xs">
                            {row.grade} - {row.section}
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
                                    onClick={() => void updateAttendanceRow(row.studentId, st)}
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
                              onChange={(e) =>
                                void updateAttendanceRow(row.studentId, row.status, e.target.value)
                              }
                              placeholder={
                                canEdit
                                  ? row.status === 'Excused'
                                    ? 'Required excuse reason...'
                                    : 'Add note...'
                                  : '—'
                              }
                              className={`w-full min-w-[160px] h-9 px-3 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-primary-container ${
                                row.status === 'Excused' && !row.note.trim()
                                  ? 'border-secondary bg-secondary-fixed/20'
                                  : 'border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface'
                              }`}
                            />
                          </td>
                          {!isParent && (
                            <td className="py-3 px-4">
                              {row.status === 'Absent' ? (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold whitespace-nowrap">
                                    <span className="material-symbols-outlined text-[14px]">sms</span>
                                    Alert Logged
                                  </span>
                                  <a
                                    href={`tel:${row.parentPhone.replace(/\s+/g, '')}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full border border-outline-variant bg-surface-container-lowest text-[11px] font-medium"
                                  >
                                    <span className="material-symbols-outlined text-[14px] text-primary">call</span>
                                    Call
                                  </a>
                                  <a
                                    href={`https://wa.me/${cleanDigits(row.parentPhone)}?text=${encodeURIComponent(
                                      `Hello, ${row.studentName} was marked absent today at Fatuga School.`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full border border-outline-variant bg-surface-container-lowest text-primary text-[11px] font-medium"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">chat</span>
                                    WhatsApp
                                  </a>
                                </div>
                              ) : row.status === 'Late' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold whitespace-nowrap">
                                  Late Logged
                                </span>
                              ) : row.status === 'Excused' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container text-on-surface text-[11px] font-semibold whitespace-nowrap">
                                  {row.note ? 'Reason Recorded' : 'Add Excuse Reason'}
                                </span>
                              ) : (
                                <span className="text-xs text-on-surface-variant">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                    {visibleRows.length === 0 && (
                      <tr>
                        <td colSpan={isParent ? 4 : 5} className="py-8 text-center text-sm text-on-surface-variant">
                          No attendance records match the current scope.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {!isParent && (
              <aside className="lg:col-span-4 space-y-6">
                <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-error text-[20px]">warning</span>
                      <h3 className="font-display text-base font-semibold">Repeated-Absence Alerts</h3>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold">
                      3+ Term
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
                            <div className="text-xs font-medium text-error">
                              {item.termAbsences} absences this term
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold">
                            {item.alertSent ? 'Notified' : 'Follow-up'}
                          </span>
                        </div>
                      </div>
                    ))}
                    {repeatedAbsences.length === 0 && (
                      <p className="text-xs text-on-surface-variant">No students with 3+ absences in this view.</p>
                    )}
                  </div>
                </div>

                <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary dark:text-inverse-primary text-[20px]">
                        history
                      </span>
                      <h3 className="font-display text-base font-semibold">Correction Audit Log</h3>
                    </div>
                    <span className="text-[11px] font-semibold text-on-surface-variant">Today</span>
                  </div>

                  <div className="space-y-3 max-h-80 overflow-y-auto">
                    {visibleAuditLogs.slice(0, 8).map((entry) => (
                      <div
                        key={entry.id}
                        className="p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">{entry.studentName}</span>
                          <span className="text-xs text-on-surface-variant tabular-nums">{entry.time}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-error line-through">{entry.fromStatus}</span>
                          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                          <span className="text-primary font-semibold">{entry.toStatus}</span>
                        </div>
                        <p className="text-xs text-on-surface-variant">{entry.note}</p>
                      </div>
                    ))}
                    {visibleAuditLogs.length === 0 && (
                      <p className="text-xs text-on-surface-variant">No corrections logged yet.</p>
                    )}
                  </div>
                </div>
              </aside>
            )}
          </div>
        </>
      )}
    </div>
  );
}
