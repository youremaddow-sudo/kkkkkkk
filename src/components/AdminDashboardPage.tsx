import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ALL_TERMS } from '../data/ethiopianCurriculum';
import { ASSETS, INITIAL_STUDENTS, POSITION_META } from '../data/seedData';
import { AcademicTerm, PendingApproval } from '../types/school';

export default function AdminDashboardPage() {
  const {
    position,
    assignedClassId,
    studentId,
    classes,
    calendar,
    students,
    feeAccounts,
    closings,
    approvals,
    resolveApproval,
    attendance,
    monthlyAttendance,
    subjectMarks,
    receipts,
    examMarks,
    announcements,
    campusUsers,
    setRoute,
    showToast,
  } = useSchool();

  const [reviewItem, setReviewItem] = useState<PendingApproval | null>(null);
  const [studentTerm, setStudentTerm] = useState<AcademicTerm>('Term 2');
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const meta = POSITION_META[position];
  const assignedClass = classes.find((c) => c.id === assignedClassId);
  const cleanDigits = (p: string) => p.replace(/[^0-9]/g, '');

  const activeStudents = students.filter((s) => !s.archived);
  const archivedStudentIds = new Set(students.filter((s) => s.archived).map((s) => s.id));
  const activeAttendance = attendance.filter((a) => !archivedStudentIds.has(a.studentId));
  const activeExamMarks = examMarks.filter((m) => !archivedStudentIds.has(m.studentId));

  // ---------------------------------------------------------------------------
  // 0. STUDENT STATUS SCREEN (Read-Only Own Attendance, Marks & Fee Status)
  // ---------------------------------------------------------------------------
  if (position === 'student') {
    const me = students.find((s) => s.id === studentId) || students[0];
    const myClass = classes.find((c) => c.id === (me?.classId || assignedClassId));
    const myAtt = attendance.find((a) => a.studentId === (me?.id || studentId));
    const myMonthlyDocs = monthlyAttendance.filter((m) => m.studentId === (me?.id || studentId));
    const myLegacyMark = examMarks.find((m) => m.studentId === (me?.id || studentId));
    const mySubjectMarks = subjectMarks.filter(
      (m) => m.studentId === (me?.id || studentId) && m.term === studentTerm
    );
    const myFee = feeAccounts.find((f) => f.studentId === (me?.id || studentId));
    const myReceipts = receipts.filter((r) => r.studentId === (me?.id || studentId));

    const totalBilled = myFee?.totalBilledEtb ?? 4500;
    const paidEtb = myFee?.paidEtb ?? 0;
    const remainingEtb = Math.max(0, totalBilled - paidEtb);
    const feeLabel =
      paidEtb >= totalBilled ? 'Paid' : paidEtb > 0 ? 'Partial' : 'Unpaid';

    const termSubjectAvg =
      mySubjectMarks.length > 0
        ? Math.round(mySubjectMarks.reduce((acc, row) => acc + row.total, 0) / mySubjectMarks.length)
        : null;

    // Collect recent attendance exceptions & statuses from monthly sheets
    const monthlyEntries = myMonthlyDocs.flatMap((doc) =>
      Object.entries(doc.days || {})
        .map(([dateKey, status]) => ({
          monthKey: doc.monthKey,
          dateKey,
          status,
          reason: doc.reasons?.[dateKey] || '',
        }))
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    );

    const monthCounts = monthlyEntries.reduce(
      (acc, e) => {
        acc[e.status] = (acc[e.status] || 0) + 1;
        return acc;
      },
      { Present: 0, Absent: 0, Late: 0, Excused: 0 } as Record<string, number>
    );

    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
                Student Status
              </h1>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
                {meta.badgeText}
              </span>
            </div>
            <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">
              Read-only academic, attendance, and fee overview for {me?.name || 'your profile'}.
            </p>
          </div>
          <span className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline text-xs font-semibold">
            {calendar === 'Ethiopian' ? 'Ginbot 6, 2017 E.C.' : 'May 14, 2025'}
          </span>
        </div>

        {/* Student Profile Banner */}
        {me && (
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src={ASSETS.studentAvatar}
                alt={me.name}
                className="w-14 h-14 rounded-full object-cover border-2 border-primary-fixed"
              />
              <div>
                <h2 className="font-display text-xl font-bold">{me.name}</h2>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 font-mono mt-0.5">
                  ID: {me.id} · {myClass ? myClass.name : `${me.grade} - ${me.section}`} · {me.shift} Shift
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-on-surface-variant mt-1.5">
                  {me.loginUsername && (
                    <span>
                      Username: <strong className="font-mono text-primary dark:text-inverse-primary">{me.loginUsername}</strong>
                    </span>
                  )}
                  {me.contactEmail && (
                    <span>
                      Contact Email: <strong className="font-mono">{me.contactEmail}</strong>
                    </span>
                  )}
                </div>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-xs font-semibold self-start sm:self-center">
              Read-Only Student Account
            </span>
          </section>
        )}

        {/* 3 Core Status KPIs */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-on-surface-variant">
              <span>Attendance</span>
              <span className="material-symbols-outlined text-primary text-[20px]">fact_check</span>
            </div>
            <div className="font-display text-2xl font-bold">{me?.attendanceRate ?? 100}%</div>
            <div className="text-xs text-primary dark:text-inverse-primary font-medium">
              Latest status: {myAtt?.status || 'Present'}
              {myAtt?.note ? ` — ${myAtt.note}` : ''}
            </div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-on-surface-variant">
              <span>{studentTerm} Average</span>
              <span className="material-symbols-outlined text-primary text-[20px]">assignment</span>
            </div>
            <div className="font-display text-2xl font-bold">
              {termSubjectAvg !== null ? `${termSubjectAvg}%` : myLegacyMark?.overallAvg || 'Pending'}
            </div>
            <div className="text-xs text-on-surface-variant">
              {mySubjectMarks.length > 0
                ? `${mySubjectMarks.length} subjects recorded`
                : myLegacyMark
                  ? `Rank ${myLegacyMark.classRank} · ${myLegacyMark.status}`
                  : 'Waiting for term marks'}
            </div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-on-surface-variant">
              <span>Fee Status</span>
              <span className="material-symbols-outlined text-secondary text-[20px]">payments</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold">{remainingEtb.toLocaleString()} ETB</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  feeLabel === 'Paid'
                    ? 'bg-primary-fixed text-on-primary-fixed'
                    : feeLabel === 'Partial'
                      ? 'bg-secondary-fixed text-on-secondary-fixed'
                      : 'bg-error-container text-on-error-container'
                }`}
              >
                {feeLabel}
              </span>
            </div>
            <div className="text-xs text-on-surface-variant">
              Paid {paidEtb.toLocaleString()} / {totalBilled.toLocaleString()} ETB
            </div>
          </div>
        </section>

        {/* Marks & Subject Scores */}
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold">Subject Scores &amp; Percentages</h2>
              <p className="text-xs text-on-surface-variant">
                Quiz (20) + Midterm (30) + Final (50) = Total out of 100%
              </p>
            </div>
            <div className="flex items-center gap-1.5 bg-surface-container-low dark:bg-inverse-surface p-1 rounded-lg border border-outline-variant/60">
              {ALL_TERMS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setStudentTerm(t)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    studentTerm === t
                      ? 'bg-primary-container text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums text-sm">
              <thead>
                <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant text-xs font-medium text-on-surface-variant">
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-3 text-center">Quiz /20</th>
                  <th className="py-3 px-3 text-center">Midterm /30</th>
                  <th className="py-3 px-3 text-center">Final /50</th>
                  <th className="py-3 px-3 text-center">Score /100</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 dark:divide-outline/60">
                {mySubjectMarks.length > 0 ? (
                  mySubjectMarks.map((row) => (
                    <tr key={row.id}>
                      <td className="py-3 px-4 font-semibold">{row.subject}</td>
                      <td className="py-3 px-3 text-center">{row.quiz}</td>
                      <td className="py-3 px-3 text-center">{row.midterm}</td>
                      <td className="py-3 px-3 text-center">{row.finalExam}</td>
                      <td className="py-3 px-3 text-center font-bold text-primary dark:text-inverse-primary">
                        {row.total}%
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold">
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : myLegacyMark ? (
                  <>
                    <tr>
                      <td className="py-3 px-4 font-semibold">{myLegacyMark.subject}</td>
                      <td className="py-3 px-3 text-center">{myLegacyMark.quiz}</td>
                      <td className="py-3 px-3 text-center">{myLegacyMark.midterm}</td>
                      <td className="py-3 px-3 text-center">{myLegacyMark.finalExam}</td>
                      <td className="py-3 px-3 text-center font-bold text-primary dark:text-inverse-primary">
                        {Math.min(100, myLegacyMark.quiz + myLegacyMark.midterm + myLegacyMark.finalExam)}%
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold">
                          {myLegacyMark.status}
                        </span>
                      </td>
                    </tr>
                    {Object.entries(myLegacyMark.otherSubjects || {}).map(([subName, score]) => (
                      <tr key={subName}>
                        <td className="py-3 px-4 font-medium">{subName}</td>
                        <td className="py-3 px-3 text-center text-on-surface-variant">—</td>
                        <td className="py-3 px-3 text-center text-on-surface-variant">—</td>
                        <td className="py-3 px-3 text-center text-on-surface-variant">—</td>
                        <td className="py-3 px-3 text-center font-bold text-primary dark:text-inverse-primary">
                          {score}%
                        </td>
                        <td className="py-3 px-4 text-xs text-on-surface-variant">{myLegacyMark.status}</td>
                      </tr>
                    ))}
                  </>
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-on-surface-variant">
                      No subject marks entered for {studentTerm} yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Attendance + Fee Receipts Row */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Attendance Breakdown */}
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Attendance Record</h2>
              <span className="text-xs font-semibold text-primary dark:text-inverse-primary">
                Today: {myAtt?.status || 'Present'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
              <div className="p-2.5 rounded-lg bg-primary-fixed/40">
                <div className="text-[11px] text-on-surface-variant">Present</div>
                <div className="font-bold text-base text-primary">{monthCounts.Present}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-error-container/50">
                <div className="text-[11px] text-on-surface-variant">Absent</div>
                <div className="font-bold text-base text-error">{monthCounts.Absent}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-secondary-fixed/60">
                <div className="text-[11px] text-on-surface-variant">Late</div>
                <div className="font-bold text-base text-secondary">{monthCounts.Late}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-container-low dark:bg-inverse-surface">
                <div className="text-[11px] text-on-surface-variant">Excused</div>
                <div className="font-bold text-base">{monthCounts.Excused}</div>
              </div>
            </div>
            {monthlyEntries.length > 0 ? (
              <div className="divide-y divide-outline-variant/60 max-h-56 overflow-y-auto text-xs">
                {monthlyEntries.slice(0, 12).map((entry) => (
                  <div key={entry.dateKey} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-mono">{entry.dateKey}</span>
                    <div className="flex items-center gap-2">
                      {entry.reason && (
                        <span className="text-on-surface-variant italic truncate max-w-[160px]">
                          "{entry.reason}"
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          entry.status === 'Present'
                            ? 'bg-primary-fixed text-on-primary-fixed'
                            : entry.status === 'Absent'
                              ? 'bg-error-container text-on-error-container'
                              : entry.status === 'Late'
                                ? 'bg-secondary-fixed text-on-secondary-fixed'
                                : 'bg-surface-container-high text-on-surface'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant">
                {myAtt?.note
                  ? `Note from teacher: ${myAtt.note}`
                  : 'Daily roll is up to date. Monthly attendance entries will appear here.'}
              </p>
            )}
          </div>

          {/* Fee Status & Receipts */}
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Fee Account &amp; Receipts</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  feeLabel === 'Paid'
                    ? 'bg-primary-fixed text-on-primary-fixed'
                    : feeLabel === 'Partial'
                      ? 'bg-secondary-fixed text-on-secondary-fixed'
                      : 'bg-error-container text-on-error-container'
                }`}
              >
                {feeLabel}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs tabular-nums">
              <div className="p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface">
                <div className="text-on-surface-variant">Total Billed</div>
                <div className="font-bold text-sm mt-0.5">{totalBilled.toLocaleString()} ETB</div>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface">
                <div className="text-on-surface-variant">Amount Paid</div>
                <div className="font-bold text-sm text-primary mt-0.5">{paidEtb.toLocaleString()} ETB</div>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface">
                <div className="text-on-surface-variant">Remaining</div>
                <div className="font-bold text-sm text-error mt-0.5">{remainingEtb.toLocaleString()} ETB</div>
              </div>
            </div>
            <div className="divide-y divide-outline-variant/60 text-xs">
              {myReceipts.slice(0, 6).map((r) => (
                <div key={r.receiptNo} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-semibold">{r.receiptNo}</div>
                    <div className="text-on-surface-variant">
                      {r.category} · {r.method} · {calendar === 'Ethiopian' ? r.dateEthiopian : r.dateGregorian}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">{r.totalPaidEtb.toLocaleString()} ETB</div>
                    <div className="text-[11px] text-primary font-semibold">{r.status}</div>
                  </div>
                </div>
              ))}
              {myReceipts.length === 0 && (
                <p className="py-3 text-xs text-on-surface-variant">No payment receipts posted yet.</p>
              )}
            </div>
          </div>
        </section>

        {/* Announcements */}
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold">School Announcements</h2>
            <button
              type="button"
              onClick={() => setRoute('announcements')}
              className="text-xs font-medium text-primary dark:text-inverse-primary hover:underline"
            >
              View All
            </button>
          </div>
          <div className="space-y-3">
            {announcements.slice(0, 3).map((ann) => (
              <div
                key={ann.id}
                className="p-4 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60 dark:border-outline flex items-start gap-3"
              >
                <span className="material-symbols-outlined text-primary dark:text-inverse-primary mt-0.5">
                  {ann.category === 'Finance' ? 'payments' : 'campaign'}
                </span>
                <div>
                  <div className="text-sm font-semibold">{ann.title}</div>
                  <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/80 mt-0.5">
                    {ann.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 1. PARENT DASHBOARD (Legacy Read-Only View)
  // ---------------------------------------------------------------------------
  if (position === 'parent') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
                Parent Portal
              </h1>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
                {meta.badgeText}
              </span>
            </div>
            <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">
              Read-only academic, attendance, and fee overview for your registered children.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRoute('exams')}
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary transition-all flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">assignment</span>
              <span>View Report Cards</span>
            </button>
          </div>
        </div>

        {activeStudents.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-8 text-center space-y-2">
            <span className="material-symbols-outlined text-4xl text-secondary">family_restroom</span>
            <h2 className="font-display text-lg font-semibold">No Student Profiles Linked Yet</h2>
            <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75 max-w-md mx-auto">
              Ask the Fatuga School Admin office for your student portal username and password.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {activeStudents.map((child) => {
              const feeAcc = feeAccounts.find((f) => f.studentId === child.id);
              const mark = activeExamMarks.find((m) => m.studentId === child.id);
              const att = activeAttendance.find((a) => a.studentId === child.id);
              const dueEtb = feeAcc ? Math.max(0, feeAcc.totalBilledEtb - feeAcc.paidEtb) : 0;

              return (
                <div
                  key={child.id}
                  className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant dark:border-outline pb-4">
                    <div className="flex items-center gap-3.5">
                      <img
                        src={ASSETS.studentAvatar}
                        alt={child.name}
                        className="w-12 h-12 rounded-full object-cover border-2 border-primary-fixed"
                      />
                      <div>
                        <h2 className="font-display text-xl font-semibold">{child.name}</h2>
                        <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 font-mono">
                          {child.id} · {child.grade} - {child.section} · {child.shift} Shift
                        </p>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-xs font-semibold self-start">
                      Read-Only Family View
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
                    <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60 dark:border-outline">
                      <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                        Attendance
                      </div>
                      <div className="font-display text-2xl font-bold mt-1">
                        {child.attendanceRate}%
                      </div>
                      <div className="text-xs text-primary dark:text-inverse-primary font-medium mt-1">
                        Latest roll: {att ? att.status : 'Recorded'}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60 dark:border-outline">
                      <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                        Exam Overall Average
                      </div>
                      <div className="font-display text-2xl font-bold mt-1">
                        {mark ? mark.overallAvg : 'Pending'}
                      </div>
                      <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
                        {mark ? `Rank ${mark.classRank} · ${mark.status}` : 'Term 2 marks'}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60 dark:border-outline">
                      <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                        Fee Balance (ETB)
                      </div>
                      <div className="font-display text-2xl font-bold mt-1">
                        {dueEtb.toLocaleString()} ETB Due
                      </div>
                      <div className="text-xs text-secondary dark:text-secondary-fixed-dim font-medium mt-1">
                        {feeAcc
                          ? `${feeAcc.feeStatus} · ${feeAcc.paidEtb.toLocaleString()} ETB paid`
                          : 'Account synced with Finance'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-semibold">Recent School Announcements</h2>
            <button
              type="button"
              onClick={() => setRoute('announcements')}
              className="text-xs font-medium text-primary dark:text-inverse-primary hover:underline"
            >
              View All
            </button>
          </div>
          <div className="space-y-3">
            {announcements.slice(0, 3).map((ann) => (
              <div
                key={ann.id}
                className="p-4 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60 dark:border-outline flex items-start gap-3"
              >
                <span className="material-symbols-outlined text-primary dark:text-inverse-primary mt-0.5">
                  {ann.category === 'Finance' ? 'payments' : 'campaign'}
                </span>
                <div>
                  <div className="text-sm font-semibold">{ann.title}</div>
                  <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/80 mt-0.5">
                    {ann.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. TEACHER DASHBOARD (Scoped Strictly to Assigned Class · NO Finance)
  // ---------------------------------------------------------------------------
  if (position === 'teacher') {
    const presentCount = activeAttendance.filter((r) => r.status === 'Present' || r.status === 'Late').length;
    const absentCount = activeAttendance.filter((r) => r.status === 'Absent').length;
    const verifiedMarks = activeExamMarks.filter(
      (m) => m.status === 'Verified' || m.status === 'Published'
    ).length;

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
                Teacher Dashboard
              </h1>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
                {meta.badgeText}
              </span>
            </div>
            <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">
              Assigned Class:{' '}
              <span className="font-semibold text-primary dark:text-inverse-primary">
                {assignedClass ? `${assignedClass.name} (${assignedClass.shift} Shift)` : assignedClassId}
              </span>{' '}
              · Scoped class access only.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRoute('attendance')}
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary transition-all flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">fact_check</span>
              <span>Take Class Attendance</span>
            </button>
            <button
              type="button"
              onClick={() => setRoute('exams')}
              className="px-4 py-2 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-sm font-medium hover:bg-surface-container-low transition-all flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">assignment</span>
              <span>Enter Exam Marks</span>
            </button>
          </div>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                Students in Assigned Class
              </div>
              <div className="font-display text-[28px] font-bold mt-1">{activeStudents.length}</div>
              <div className="text-xs text-primary dark:text-inverse-primary font-medium mt-1">
                {assignedClass?.name || 'Assigned Section'}
              </div>
            </div>
            <div className="w-11 h-11 rounded-lg bg-primary-fixed text-on-primary-fixed flex items-center justify-center">
              <span className="material-symbols-outlined">groups</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                Today’s Class Attendance
              </div>
              <div className="font-display text-[28px] font-bold mt-1">
                {presentCount} / {Math.max(activeStudents.length, activeAttendance.length)}
              </div>
              <div className="text-xs text-error font-medium mt-1">{absentCount} Absent</div>
            </div>
            <div className="w-11 h-11 rounded-lg bg-primary-fixed text-on-primary-fixed flex items-center justify-center">
              <span className="material-symbols-outlined">fact_check</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                Exam Marks Status
              </div>
              <div className="font-display text-[28px] font-bold mt-1">
                {verifiedMarks} / {activeExamMarks.length}
              </div>
              <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
                Verified or published
              </div>
            </div>
            <div className="w-11 h-11 rounded-lg bg-secondary-fixed text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined">assignment</span>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">
                {assignedClass?.name || 'Class'} Student Roster
              </h2>
              <button
                type="button"
                onClick={() => setRoute('students')}
                className="text-xs font-semibold text-primary dark:text-inverse-primary hover:underline"
              >
                Open Full Roster →
              </button>
            </div>
            <div className="divide-y divide-outline-variant dark:divide-outline">
              {activeStudents.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">{s.name}</div>
                    <div className="text-xs font-mono text-on-surface-variant dark:text-inverse-on-surface/70">
                      {s.id} · {s.grade} - {s.section}
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold">
                    {s.attendanceRate}% Attendance
                  </span>
                </div>
              ))}
              {activeStudents.length === 0 && (
                <p className="py-4 text-xs text-on-surface-variant">No active students in this class yet.</p>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Teacher Quick Actions</h2>
            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => setRoute('attendance')}
                className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary text-left flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-semibold">Take Attendance</div>
                  <div className="text-xs text-on-surface-variant">
                    Mark Present, Absent, Late, or Excused
                  </div>
                </div>
                <span className="material-symbols-outlined text-primary">arrow_forward</span>
              </button>
              <button
                type="button"
                onClick={() => setRoute('exams')}
                className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary text-left flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-semibold">Enter Exam Results</div>
                  <div className="text-xs text-on-surface-variant">
                    Quiz, Midterm &amp; Final scores for {assignedClass?.name || 'your class'}
                  </div>
                </div>
                <span className="material-symbols-outlined text-primary">arrow_forward</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. FINANCE DASHBOARD (Accounts Admin Only · NO Attendance or Marks)
  // ---------------------------------------------------------------------------
  if (position === 'finance') {
    const activeReceipts = receipts.filter((r) => r.status !== 'Reversed');
    const reversedReceipts = receipts.filter((r) => r.status === 'Reversed');
    const totalCollectedEtb = activeReceipts.reduce((acc, r) => acc + r.totalPaidEtb, 0);
    const totalBilledEtb = feeAccounts.reduce((acc, f) => acc + f.totalBilledEtb, 0);
    const totalPaidAcrossAccounts = feeAccounts.reduce((acc, f) => acc + f.paidEtb, 0);
    const outstandingEtb = Math.max(0, totalBilledEtb - totalPaidAcrossAccounts);
    const unpaidAccounts = feeAccounts.filter((f) => f.feeStatus !== 'Paid');
    const latestClosing = closings[0];

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
                Finance &amp; Accounts Dashboard
              </h1>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
                {meta.badgeText}
              </span>
            </div>
            <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">
              Fee billing, ETB receipts, reversal-only adjustments, and daily cashier closing ·{' '}
              {calendar === 'Ethiopian' ? 'Ginbot 6, 2017 E.C.' : 'May 14, 2025'}.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRoute('reports')}
              className="px-4 py-2 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-sm font-medium hover:bg-surface-container-low flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">bar_chart</span>
              <span>Financial Analytics</span>
            </button>
            <button
              type="button"
              onClick={() => setRoute('fees')}
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">receipt_long</span>
              <span>Collect Fee / Closing</span>
            </button>
          </div>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-on-surface-variant">Active Receipts Collected</span>
              <span className="material-symbols-outlined text-primary">payments</span>
            </div>
            <div className="font-display text-2xl font-bold">{totalCollectedEtb.toLocaleString()} ETB</div>
            <div className="text-xs text-primary font-semibold">{activeReceipts.length} posted receipts</div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-on-surface-variant">Outstanding Balances</span>
              <span className="material-symbols-outlined text-secondary">pending_actions</span>
            </div>
            <div className="font-display text-2xl font-bold">{outstandingEtb.toLocaleString()} ETB</div>
            <div className="text-xs text-secondary font-semibold">
              {unpaidAccounts.length} unpaid / partial accounts
            </div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-on-surface-variant">Reversal Entries</span>
              <span className="material-symbols-outlined text-error">undo</span>
            </div>
            <div className="font-display text-2xl font-bold">{reversedReceipts.length}</div>
            <div className="text-xs text-on-surface-variant">Audit-preserved (no deletions)</div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-on-surface-variant">Daily Closing Status</span>
              <span className="material-symbols-outlined text-primary">lock</span>
            </div>
            <div className="font-display text-2xl font-bold">
              {latestClosing ? `${latestClosing.grandTotalEtb.toLocaleString()} ETB` : 'Open'}
            </div>
            <div className="text-xs text-primary font-semibold">
              {latestClosing?.locked ? 'Locked & Submitted' : 'Ready for closing'}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Outstanding Parent Follow-Ups</h2>
              <button
                type="button"
                onClick={() => setRoute('fees')}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Open Fee Ledger →
              </button>
            </div>
            <div className="divide-y divide-outline-variant dark:divide-outline">
              {unpaidAccounts.slice(0, 5).map((acc) => {
                const due = Math.max(0, acc.totalBilledEtb - acc.paidEtb);
                return (
                  <div key={acc.studentId} className="py-3 flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <div className="text-sm font-semibold">
                        {acc.studentName} · {acc.gradeSection}
                      </div>
                      <div className="text-xs text-on-surface-variant tabular-nums">
                        Parent: {acc.parentName} ({acc.parentPhone}) · Due:{' '}
                        <span className="font-semibold text-error">{due.toLocaleString()} ETB</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${acc.parentPhone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline-variant text-xs font-medium hover:bg-surface-container-low"
                      >
                        <span className="material-symbols-outlined text-[15px] text-primary">call</span>
                        Call
                      </a>
                      <a
                        href={`https://wa.me/${cleanDigits(acc.whatsappNumber)}?text=${encodeURIComponent(
                          `Hello ${acc.parentName}, reminder from Fatuga School Finance: ${due.toLocaleString()} ETB tuition balance for ${acc.studentName}.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary-fixed text-on-primary-fixed text-xs font-semibold hover:opacity-90"
                      >
                        <span className="material-symbols-outlined text-[15px]">chat</span>
                        WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
              {unpaidAccounts.length === 0 && (
                <p className="py-4 text-sm text-on-surface-variant">All fee accounts are fully paid.</p>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Recent Finance Notices</h2>
            <div className="space-y-3">
              {announcements.slice(0, 3).map((ann) => (
                <div
                  key={ann.id}
                  className="p-3.5 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60"
                >
                  <div className="text-sm font-semibold">{ann.title}</div>
                  <p className="text-xs text-on-surface-variant mt-1">{ann.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 4. ADMIN DASHBOARD (Full Academic + Staff/Classes + Read-Only Finance)
  // ---------------------------------------------------------------------------
  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const pendingUsersCount = campusUsers.filter((u) => u.position === 'pending').length;
  const extraStudents = Math.max(0, activeStudents.length - INITIAL_STUDENTS.length);
  const totalStudentsCount = 1248 + extraStudents;

  const presentInSample = activeAttendance.filter((r) => r.status === 'Present' || r.status === 'Late').length;
  const absentInSample = activeAttendance.filter((r) => r.status === 'Absent').length;
  const totalPresentToday = 1171 + presentInSample;
  const totalAbsentToday = Math.max(0, 72 + (absentInSample - 1));
  const attendancePct = ((totalPresentToday / totalStudentsCount) * 100).toFixed(1);

  const addedCollections = receipts
    .filter((r) => r.status !== 'Reversed')
    .reduce((acc, r) => acc + r.totalPaidEtb, 0);
  const baseCollectionDelta = addedCollections - 6750;
  const totalCollectedEtb = 485200 + Math.max(0, baseCollectionDelta);
  const collectionPct = Math.min(99, Math.round((totalCollectedEtb / 591700) * 100));

  const exportDashboardSummary = () => {
    const csv = [
      'Metric,Value,Context',
      `Total Students,${totalStudentsCount},Jigjiga Campus`,
      `Today Attendance,${attendancePct}%,${totalPresentToday} Present / ${totalAbsentToday} Absent`,
      `Fee Collection (Read-Only),${totalCollectedEtb} ETB,${collectionPct}% Collected`,
      `Pending Approvals,${pendingApprovals.length},Awaiting review`,
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fatuga_school_dashboard_summary.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Dashboard summary CSV exported.');
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              Admin Dashboard
            </h1>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
              {meta.badgeText}
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">
            Campus administration, users, classes, attendance &amp; marks control · Finance is read-only ·{' '}
            {calendar === 'Ethiopian' ? 'Ginbot 6, 2017 E.C.' : 'May 14, 2025'}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={exportDashboardSummary}
            className="px-4 py-2 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-on-surface dark:text-inverse-on-surface text-sm font-medium hover:bg-surface-container-low dark:hover:bg-inverse-surface active:scale-95 transition-all flex items-center gap-2 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Export Report</span>
          </button>
          <button
            type="button"
            onClick={() => setRoute('students')}
            className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary active:scale-95 transition-all flex items-center gap-2 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            <span>Manage Users &amp; Students</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Total Students &amp; Classes
            </span>
            <div className="w-10 h-10 rounded-lg bg-primary-fixed/50 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined">school</span>
            </div>
          </div>
          <div>
            <div className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              {totalStudentsCount.toLocaleString()}
            </div>
            <div className="flex items-center gap-2 mt-1 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-primary-fixed/60 text-on-primary-fixed font-semibold">
                {classes.length} Classes
              </span>
              <span className="text-on-surface-variant dark:text-inverse-on-surface/75">
                {activeStudents.length} active profiles
              </span>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Today's Attendance
            </span>
            <div className="w-10 h-10 rounded-lg bg-primary-fixed/50 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined">fact_check</span>
            </div>
          </div>
          <div>
            <div className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              {attendancePct}%
            </div>
            <div className="flex items-center gap-2 mt-1 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-primary-fixed/60 text-on-primary-fixed font-semibold">
                {totalPresentToday.toLocaleString()} Present
              </span>
              <span className="text-on-surface-variant dark:text-inverse-on-surface/75">
                {totalAbsentToday} Absent
              </span>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Fee Collection (Read-Only)
            </span>
            <div className="w-10 h-10 rounded-lg bg-secondary-fixed text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined">payments</span>
            </div>
          </div>
          <div>
            <div className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              {totalCollectedEtb.toLocaleString()} ETB
            </div>
            <div className="flex items-center gap-2 mt-1 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-semibold">
                {collectionPct}% Collected
              </span>
              <span className="text-on-surface-variant dark:text-inverse-on-surface/75">
                Edited by Finance only
              </span>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Pending Approvals &amp; Users
            </span>
            <div className="w-10 h-10 rounded-lg bg-secondary-fixed text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined">pending_actions</span>
            </div>
          </div>
          <div>
            <div className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              {pendingApprovals.length + pendingUsersCount}
            </div>
            <div className="flex items-center gap-2 mt-1 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-semibold">
                {pendingUsersCount} Waiting Users
              </span>
              <span className="text-on-surface-variant dark:text-inverse-on-surface/75">
                {pendingApprovals.length} requests
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Middle 12-Col Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-6 gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-on-surface dark:text-inverse-on-surface">
                Attendance &amp; Enrollment by Grade
              </h2>
              <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                Daily attendance rate compared to total enrolled capacity
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-surface-container-low dark:bg-inverse-surface text-primary dark:text-inverse-primary text-xs font-medium whitespace-nowrap">
              Term 2 · {calendar === 'Ethiopian' ? '2017 E.C.' : '2025'}
            </span>
          </div>

          <div className="space-y-4 tabular-nums">
            {[
              { label: 'KG 1 – KG 3 (Early Years)', pct: 96.5, count: '212 / 220', secondary: false },
              { label: 'Grades 1 – 4 (Lower Primary)', pct: 95.1, count: '342 / 360', secondary: false },
              { label: 'Grades 5 – 8 (Upper Primary)', pct: 93.4, count: '336 / 360', secondary: false },
              { label: 'Grades 9 – 12 (Secondary)', pct: 92.8, count: '286 / 308', secondary: true },
            ].map((band) => (
              <div key={band.label} className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-on-surface dark:text-inverse-on-surface">{band.label}</span>
                  <span
                    className={`font-bold ${
                      band.secondary
                        ? 'text-secondary dark:text-secondary-fixed-dim'
                        : 'text-primary dark:text-inverse-primary'
                    }`}
                  >
                    {band.pct}% ({band.count})
                  </span>
                </div>
                <div className="w-full h-2.5 bg-surface-container-low dark:bg-inverse-surface rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      band.secondary ? 'bg-secondary-container' : 'bg-primary-container'
                    }`}
                    style={{ width: `${band.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Approvals */}
        <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-semibold text-on-surface dark:text-inverse-on-surface">
              Pending Approvals
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold">
              {pendingApprovals.length} Actionable
            </span>
          </div>

          <div className="divide-y divide-outline-variant dark:divide-outline">
            {approvals.slice(0, 5).map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-on-surface dark:text-inverse-on-surface truncate">
                    {item.title}
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 truncate">
                    {item.subtitle}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {item.status === 'pending' ? (
                    item.type === 'admission' ? (
                      <button
                        type="button"
                        disabled={resolvingId === item.id}
                        onClick={async () => {
                          setResolvingId(item.id);
                          try {
                            await resolveApproval(item.id, 'approved');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Failed to approve item');
                          } finally {
                            setResolvingId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-medium hover:bg-primary active:scale-95 transition-all disabled:opacity-60"
                      >
                        {resolvingId === item.id ? 'Saving...' : 'Approve'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReviewItem(item)}
                        className="px-3 py-1.5 rounded-lg border border-outline-variant dark:border-outline text-on-surface dark:text-inverse-on-surface text-xs font-medium hover:bg-surface-container-low dark:hover:bg-inverse-surface active:scale-95 transition-all"
                      >
                        Review
                      </button>
                    )
                  ) : (
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                        item.status === 'approved'
                          ? 'bg-primary-fixed text-on-primary-fixed'
                          : 'bg-error-container text-on-error-container'
                      }`}
                    >
                      {item.status === 'approved' ? 'Done' : 'Declined'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom 12-Col Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-semibold text-on-surface dark:text-inverse-on-surface">
              Recent School Announcements
            </h2>
            <button
              type="button"
              onClick={() => setRoute('announcements')}
              className="text-xs font-medium text-primary dark:text-inverse-primary hover:underline"
            >
              View All
            </button>
          </div>
          <div className="space-y-3">
            {announcements.slice(0, 2).map((ann) => (
              <div
                key={ann.id}
                className="p-4 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60 dark:border-outline flex items-start gap-3"
              >
                <span
                  className={`material-symbols-outlined mt-0.5 ${
                    ann.category === 'Finance' ? 'text-secondary dark:text-secondary-fixed-dim' : 'text-primary dark:text-inverse-primary'
                  }`}
                >
                  {ann.category === 'Finance' ? 'payments' : 'campaign'}
                </span>
                <div>
                  <div className="text-sm font-semibold text-on-surface dark:text-inverse-on-surface">
                    {ann.title}
                  </div>
                  <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/80 mt-0.5">
                    {ann.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Admin Quick Actions */}
        <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6">
          <h2 className="font-display text-xl font-semibold text-on-surface dark:text-inverse-on-surface mb-4">
            Admin Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRoute('students')}
              className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary hover:bg-surface-container-low dark:hover:bg-inverse-surface text-left transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-primary dark:text-inverse-primary mb-2 block">
                manage_accounts
              </span>
              <div className="text-sm font-medium">Staff &amp; Classes</div>
              <div className="text-xs text-on-surface-variant">Assign teachers &amp; users</div>
            </button>

            <button
              type="button"
              onClick={() => setRoute('attendance')}
              className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary hover:bg-surface-container-low dark:hover:bg-inverse-surface text-left transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-primary dark:text-inverse-primary mb-2 block">
                how_to_reg
              </span>
              <div className="text-sm font-medium">Attendance</div>
              <div className="text-xs text-on-surface-variant">Add &amp; correct roll</div>
            </button>

            <button
              type="button"
              onClick={() => setRoute('exams')}
              className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary hover:bg-surface-container-low dark:hover:bg-inverse-surface text-left transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-primary dark:text-inverse-primary mb-2 block">
                assignment
              </span>
              <div className="text-sm font-medium">Exam Marks</div>
              <div className="text-xs text-on-surface-variant">Review &amp; publish</div>
            </button>

            <button
              type="button"
              onClick={() => setRoute('fees')}
              className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary hover:bg-surface-container-low dark:hover:bg-inverse-surface text-left transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-secondary dark:text-secondary-fixed-dim mb-2 block">
                visibility
              </span>
              <div className="text-sm font-medium">View Finance</div>
              <div className="text-xs text-on-surface-variant">Read-only ledger</div>
            </button>
          </div>
        </div>
      </section>

      {/* Review Expense Modal */}
      {reviewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl shadow-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold">{reviewItem.title}</h3>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
                  {reviewItem.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewItem(null)}
                className="p-1 rounded-lg hover:bg-surface-container-low dark:hover:bg-inverse-surface"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="p-4 rounded-lg bg-surface-container-low dark:bg-inverse-surface text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Category</span>
                <span className="font-medium capitalize">{reviewItem.type}</span>
              </div>
              {reviewItem.amountEtb !== undefined && (
                <div className="flex justify-between tabular-nums">
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Requested Amount</span>
                  <span className="font-semibold text-secondary dark:text-secondary-fixed-dim">
                    {reviewItem.amountEtb.toLocaleString()} ETB
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Campus</span>
                <span>Jigjiga Campus</span>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={resolvingId === reviewItem.id}
                onClick={async () => {
                  setResolvingId(reviewItem.id);
                  try {
                    await resolveApproval(reviewItem.id, 'rejected');
                    setReviewItem(null);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Failed to decline item');
                  } finally {
                    setResolvingId(null);
                  }
                }}
                className="px-4 py-2 rounded-lg border border-outline-variant dark:border-outline text-sm font-medium text-error hover:bg-error-container/40 disabled:opacity-60"
              >
                Decline
              </button>
              <button
                type="button"
                disabled={resolvingId === reviewItem.id}
                onClick={async () => {
                  setResolvingId(reviewItem.id);
                  try {
                    await resolveApproval(reviewItem.id, 'approved');
                    setReviewItem(null);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Failed to approve item');
                  } finally {
                    setResolvingId(null);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary disabled:opacity-60"
              >
                {resolvingId === reviewItem.id ? 'Saving...' : 'Approve'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
