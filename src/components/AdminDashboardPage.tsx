import React, { useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ASSETS, INITIAL_STUDENTS } from '../data/seedData';
import { PendingApproval } from '../types/school';

export default function AdminDashboardPage() {
  const {
    role,
    calendar,
    students,
    approvals,
    resolveApproval,
    attendance,
    receipts,
    announcements,
    setRoute,
    showToast,
  } = useSchool();

  const [reviewItem, setReviewItem] = useState<PendingApproval | null>(null);

  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const pendingAdmissionsCount = 14 + pendingApprovals.filter((a) => a.type === 'admission').length;

  // Compute dynamic KPI totals anchored to the Jigjiga campus baseline
  const extraStudents = students.length - INITIAL_STUDENTS.length;
  const totalStudentsCount = 1248 + extraStudents;

  const presentInSample = attendance.filter((r) => r.status === 'Present' || r.status === 'Late').length;
  const absentInSample = attendance.length - presentInSample;
  const totalPresentToday = 1171 + presentInSample;
  const totalAbsentToday = 72 + (absentInSample - 1);
  const attendancePct = ((totalPresentToday / totalStudentsCount) * 100).toFixed(1);

  const addedCollections = receipts
    .filter((r) => r.status !== 'Reversed')
    .reduce((acc, r) => acc + r.totalPaidEtb, 0);
  const baseCollectionDelta = addedCollections - 6750; // initial non-reversed receipts sum = 4500 + 2250
  const totalCollectedEtb = 485200 + Math.max(0, baseCollectionDelta);
  const collectionPct = Math.min(99, Math.round((totalCollectedEtb / 591700) * 100));

  const exportDashboardSummary = () => {
    const csv = [
      'Metric,Value,Context',
      `Total Students,${totalStudentsCount},Jigjiga Campus`,
      `Today Attendance,${attendancePct}%,${totalPresentToday} Present / ${totalAbsentToday} Absent`,
      `Fee Collection,${totalCollectedEtb} ETB,${collectionPct}% Collected`,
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

  // Tailored view for Parent or Student roles
  if (role === 'Parent' || role === 'Student') {
    const primaryStudent = students[0];
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              {role === 'Parent' ? 'Family Portal Overview' : 'Student Portal Overview'}
            </h1>
            <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">
              {primaryStudent.name} ({primaryStudent.id}) · {primaryStudent.grade} - {primaryStudent.section} · {primaryStudent.shift} Shift
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRoute('exams')}
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary transition-all flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">assignment</span>
              <span>View Report Card</span>
            </button>
          </div>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                Term 2 Attendance
              </div>
              <div className="font-display text-[28px] font-bold mt-1">{primaryStudent.attendanceRate}%</div>
              <div className="text-xs text-primary dark:text-inverse-primary font-medium mt-1">
                On track · Morning Shift
              </div>
            </div>
            <div className="w-11 h-11 rounded-lg bg-primary-fixed text-on-primary-fixed flex items-center justify-center">
              <span className="material-symbols-outlined">fact_check</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                Term 2 Overall Average
              </div>
              <div className="font-display text-[28px] font-bold mt-1">89.4%</div>
              <div className="text-xs text-primary dark:text-inverse-primary font-medium mt-1">
                Rank 2 of 32 · Grade 10 - A
              </div>
            </div>
            <div className="w-11 h-11 rounded-lg bg-primary-fixed text-on-primary-fixed flex items-center justify-center">
              <span className="material-symbols-outlined">school</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                Tuition Account (ETB)
              </div>
              <div className="font-display text-[28px] font-bold mt-1">
                {(primaryStudent.totalBilledEtb - primaryStudent.paidEtb).toLocaleString()} ETB Due
              </div>
              <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
                Status: {primaryStudent.feeStatus} ({primaryStudent.paidEtb.toLocaleString()} ETB paid)
              </div>
            </div>
            <div className="w-11 h-11 rounded-lg bg-secondary-fixed text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined">payments</span>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6">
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
          </div>

          <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src={ASSETS.studentAvatar}
                alt={primaryStudent.name}
                className="w-14 h-14 rounded-full object-cover border-2 border-primary-fixed"
              />
              <div>
                <h3 className="font-display text-lg font-semibold">{primaryStudent.name}</h3>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                  {primaryStudent.id} · {primaryStudent.grade} - {primaryStudent.section}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRoute('attendance')}
                className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary hover:bg-surface-container-low dark:hover:bg-inverse-surface text-left transition-all"
              >
                <span className="material-symbols-outlined text-primary dark:text-inverse-primary mb-2 block">
                  fact_check
                </span>
                <div className="text-sm font-medium">Attendance Log</div>
                <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">Daily roll record</div>
              </button>
              <button
                type="button"
                onClick={() => setRoute('exams')}
                className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary hover:bg-surface-container-low dark:hover:bg-inverse-surface text-left transition-all"
              >
                <span className="material-symbols-outlined text-secondary dark:text-secondary-fixed-dim mb-2 block">
                  assignment
                </span>
                <div className="text-sm font-medium">Report Card</div>
                <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">Term 2 transcript</div>
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
            Admin Dashboard
          </h1>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80">
            Overview of Fatuga School daily operations, attendance, and finance ·{' '}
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
            <span>New Admission</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Total Students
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
                +4.2%
              </span>
              <span className="text-on-surface-variant dark:text-inverse-on-surface/75">vs last term</span>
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
              Fee Collection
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
              <span className="text-on-surface-variant dark:text-inverse-on-surface/75">May cycle</span>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
              Pending Admissions
            </span>
            <div className="w-10 h-10 rounded-lg bg-secondary-fixed text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined">pending_actions</span>
            </div>
          </div>
          <div>
            <div className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              {pendingAdmissionsCount}
            </div>
            <div className="flex items-center gap-2 mt-1 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-semibold">
                {pendingApprovals.length} Actionable
              </span>
              <span className="text-on-surface-variant dark:text-inverse-on-surface/75">Awaiting review</span>
            </div>
          </div>
        </div>
      </section>

      {/* Middle 12-Col Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Attendance & Enrollment by Grade */}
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
                        onClick={() => resolveApproval(item.id, 'approved')}
                        className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-medium hover:bg-primary active:scale-95 transition-all"
                      >
                        Approve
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
        {/* Recent School Announcements */}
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

        {/* Quick Actions */}
        <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6">
          <h2 className="font-display text-xl font-semibold text-on-surface dark:text-inverse-on-surface mb-4">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRoute('attendance')}
              className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary hover:bg-surface-container-low dark:hover:bg-inverse-surface text-left transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-primary dark:text-inverse-primary mb-2 block">
                how_to_reg
              </span>
              <div className="text-sm font-medium text-on-surface dark:text-inverse-on-surface">
                Mark Attendance
              </div>
              <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                Daily class roll
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRoute('fees')}
              className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary hover:bg-surface-container-low dark:hover:bg-inverse-surface text-left transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-secondary dark:text-secondary-fixed-dim mb-2 block">
                receipt_long
              </span>
              <div className="text-sm font-medium text-on-surface dark:text-inverse-on-surface">
                Record Payment
              </div>
              <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                Issue ETB receipt
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRoute('announcements')}
              className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary hover:bg-surface-container-low dark:hover:bg-inverse-surface text-left transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-primary dark:text-inverse-primary mb-2 block">
                send
              </span>
              <div className="text-sm font-medium text-on-surface dark:text-inverse-on-surface">
                Send Notice
              </div>
              <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                SMS &amp; Portal
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRoute('exams')}
              className="p-4 rounded-xl border border-outline-variant dark:border-outline hover:border-primary hover:bg-surface-container-low dark:hover:bg-inverse-surface text-left transition-all active:scale-95"
            >
              <span className="material-symbols-outlined text-primary dark:text-inverse-primary mb-2 block">
                assignment
              </span>
              <div className="text-sm font-medium text-on-surface dark:text-inverse-on-surface">
                Grade Reports
              </div>
              <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                Term transcripts
              </div>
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
                onClick={() => {
                  resolveApproval(reviewItem.id, 'rejected');
                  setReviewItem(null);
                }}
                className="px-4 py-2 rounded-lg border border-outline-variant dark:border-outline text-sm font-medium text-error hover:bg-error-container/40"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => {
                  resolveApproval(reviewItem.id, 'approved');
                  setReviewItem(null);
                }}
                className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary"
              >
                Approve Disbursement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
