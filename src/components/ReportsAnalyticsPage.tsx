import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';

type ReportTab = 'income' | 'enrollment' | 'attendance' | 'exams';

export default function ReportsAnalyticsPage() {
  const {
    calendar,
    students,
    receipts,
    attendance,
    examMarks,
    globalSearch,
    showToast,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<ReportTab>('income');
  const [year, setYear] = useState('2024/25');
  const [term, setTerm] = useState('Term 2');
  const [gradeFilter, setGradeFilter] = useState('All Grades');
  const [granularity, setGranularity] = useState<'weekly' | 'monthly'>('monthly');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Partially Paid' | 'Unpaid'>('All');

  const query = globalSearch.trim().toLowerCase();

  // Compute totals anchored to baseline
  const extraCollected = receipts
    .filter((r) => r.status !== 'Reversed')
    .reduce((acc, r) => acc + r.totalPaidEtb, 0) - 6750;
  const totalCollected = 485200 + Math.max(0, extraCollected);
  const reversedTotal = receipts
    .filter((r) => r.status === 'Reversed')
    .reduce((acc, r) => acc + r.totalPaidEtb, 0) + 3300;
  const reversedCount = receipts.filter((r) => r.status === 'Reversed').length + 1;

  const unpaidTotal = Math.max(0, 106500 - Math.max(0, extraCollected));
  const collectionRate = Math.min(99.5, Number(((totalCollected / (totalCollected + unpaidTotal)) * 100).toFixed(1)));

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (gradeFilter !== 'All Grades' && s.grade !== gradeFilter) return false;
      if (statusFilter !== 'All' && s.feeStatus !== statusFilter) return false;
      if (
        query &&
        !s.name.toLowerCase().includes(query) &&
        !s.id.toLowerCase().includes(query) &&
        !s.grade.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [students, gradeFilter, statusFilter, query]);

  const exportCsv = () => {
    const rows = [
      ['Student Name', 'ID', 'Grade & Section', 'Total Billed (ETB)', 'Paid (ETB)', 'Balance Due (ETB)', 'Last Payment', 'Status'],
      ...filteredStudents.map((s) => [
        s.name,
        s.id,
        `${s.grade} - ${s.section}`,
        s.totalBilledEtb,
        s.paidEtb,
        Math.max(0, s.totalBilledEtb - s.paidEtb),
        calendar === 'Ethiopian' ? s.lastPaymentDateEth : s.lastPaymentDate,
        s.feeStatus,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fatuga_financial_report_${term.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredStudents.length} financial report rows to CSV.`);
  };

  const cleanDigits = (p: string) => p.replace(/[^0-9]/g, '');

  const monthlyPoints = [
    { x: 70, y: 134, label: 'Sep', color: '#14532d' },
    { x: 170, y: 144.5, label: 'Oct', color: '#d97706' },
    { x: 270, y: 106.4, label: 'Nov', color: '#14532d' },
    { x: 370, y: 158, label: 'Dec', color: '#d97706' },
    { x: 470, y: 71.6, label: 'Jan', color: '#14532d' },
    { x: 570, y: 114.8, label: 'Feb', color: '#d97706' },
    { x: 670, y: 94.7, label: 'Mar', color: '#14532d' },
    { x: 770, y: 166.4, label: 'Apr', color: '#d97706' },
    { x: 870, y: 44, label: 'May', color: '#14532d' },
  ];

  const weeklyPoints = [
    { x: 70, y: 150, label: 'Wk 1', color: '#14532d' },
    { x: 184, y: 122, label: 'Wk 2', color: '#14532d' },
    { x: 298, y: 136, label: 'Wk 3', color: '#d97706' },
    { x: 412, y: 96, label: 'Wk 4', color: '#14532d' },
    { x: 526, y: 110, label: 'Wk 5', color: '#d97706' },
    { x: 640, y: 74, label: 'Wk 6', color: '#14532d' },
    { x: 754, y: 88, label: 'Wk 7', color: '#d97706' },
    { x: 870, y: 52, label: 'Wk 8', color: '#14532d' },
  ];

  const chartPoints = granularity === 'monthly' ? monthlyPoints : weeklyPoints;

  const buildCurvePath = (pts: { x: number; y: number }[]) => {
    return pts.reduce((acc, pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = pts[i - 1];
      const midX = (prev.x + pt.x) / 2;
      return `${acc} C ${midX} ${prev.y}, ${midX} ${pt.y}, ${pt.x} ${pt.y}`;
    }, '');
  };

  const linePath = buildCurvePath(chartPoints);
  const areaPath = `${linePath} L ${chartPoints[chartPoints.length - 1].x} 200 L ${chartPoints[0].x} 200 Z`;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
            Reports &amp; Analytics
          </h1>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
            Financial performance, fee collection breakdown, and outstanding balances for Jigjiga Campus.
          </p>
        </div>
        <div className="flex items-center gap-3 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-on-surface dark:text-inverse-on-surface hover:bg-surface-container-low hover:text-primary text-sm font-medium transition-all active:scale-95 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">print</span>
            <span>Print Report</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-primary-container text-on-primary hover:bg-primary text-sm font-medium transition-all active:scale-95 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="border-b border-outline-variant dark:border-outline no-print">
        <nav aria-label="Report Categories" className="flex items-center gap-6 overflow-x-auto">
          {[
            { id: 'income', label: 'Income & Unpaid Fees' },
            { id: 'enrollment', label: 'Enrollment' },
            { id: 'attendance', label: 'Attendance' },
            { id: 'exams', label: 'Exam Results' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as ReportTab)}
                className={`py-3 border-b-2 text-sm whitespace-nowrap transition-colors ${
                  active
                    ? 'border-primary dark:border-inverse-primary text-primary dark:text-inverse-primary font-bold'
                    : 'border-transparent text-on-surface-variant dark:text-inverse-on-surface/70 hover:text-primary font-medium'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Filter Bar */}
      <section aria-label="Report Filters" className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 mb-1.5">
              Academic Year
            </label>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface text-sm"
            >
              <option value="2024/25">2024/25</option>
              <option value="2023/24">2023/24</option>
              <option value="2022/23">2022/23</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 mb-1.5">
              Term
            </label>
            <select
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface text-sm"
            >
              <option value="Term 1">Term 1</option>
              <option value="Term 2">Term 2</option>
              <option value="Term 3">Term 3</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 mb-1.5">
              Grade
            </label>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface text-sm"
            >
              <option value="All Grades">All Grades</option>
              <option value="Grade 8">Grade 8</option>
              <option value="Grade 9">Grade 9</option>
              <option value="Grade 10">Grade 10</option>
              <option value="Grade 11">Grade 11</option>
              <option value="Grade 12">Grade 12</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 mb-1.5">
              Date Range
            </label>
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                date_range
              </span>
              <input
                type="text"
                readOnly
                value={calendar === 'Ethiopian' ? 'Miazia 23 – Ginbot 6, 2017' : 'May 1 - May 14, 2025'}
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface text-sm"
              />
            </div>
          </div>
        </div>
      </section>

      {activeTab === 'income' && (
        <>
          {/* 4 KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
            <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                  Total Collected
                </span>
                <span className="w-9 h-9 rounded-lg bg-primary-fixed/50 text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
                </span>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold">
                  {totalCollected.toLocaleString()} ETB
                </div>
                <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-[11px] font-semibold">
                  <span className="material-symbols-outlined text-[14px]">trending_up</span>
                  <span>+12.4% vs last term</span>
                </div>
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                  Unpaid Fees
                </span>
                <span className="w-9 h-9 rounded-lg bg-secondary-fixed text-secondary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">pending_actions</span>
                </span>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold">
                  {unpaidTotal.toLocaleString()} ETB
                </div>
                <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant text-[11px] font-semibold">
                  <span>142 students</span>
                </div>
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                  Collection Rate
                </span>
                <span className="w-9 h-9 rounded-lg bg-surface-container text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">donut_large</span>
                </span>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold">{collectionRate}%</div>
                <div className="w-full h-2 bg-surface-container-low dark:bg-inverse-surface rounded-full mt-3 overflow-hidden">
                  <div
                    className="h-full bg-primary-container rounded-full"
                    style={{ width: `${collectionRate}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                  Reversed Payments
                </span>
                <span className="w-9 h-9 rounded-lg bg-error-container text-on-error-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">undo</span>
                </span>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold">
                  {reversedTotal.toLocaleString()} ETB
                </div>
                <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold">
                  <span>{reversedCount} logged</span>
                </div>
              </div>
            </div>
          </section>

          {/* Earnings Trend Chart */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">Earnings Trend (ETB)</h2>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 mt-0.5">
                  {granularity === 'monthly'
                    ? 'Monthly fee collection performance (Sep 2024 – May 2025)'
                    : 'Weekly fee collection performance (Last 8 Weeks)'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
                <div
                  aria-label="Trend Granularity"
                  className="inline-flex items-center bg-surface-container-low dark:bg-inverse-surface rounded-full p-1 border border-outline-variant dark:border-outline"
                  role="group"
                >
                  <button
                    type="button"
                    onClick={() => setGranularity('weekly')}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all ${
                      granularity === 'weekly'
                        ? 'bg-primary-container text-on-primary'
                        : 'text-on-surface-variant dark:text-inverse-on-surface hover:text-primary'
                    }`}
                  >
                    Weekly
                  </button>
                  <button
                    type="button"
                    onClick={() => setGranularity('monthly')}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all ${
                      granularity === 'monthly'
                        ? 'bg-primary-container text-on-primary'
                        : 'text-on-surface-variant dark:text-inverse-on-surface hover:text-primary'
                    }`}
                  >
                    Monthly
                  </button>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-[11px] font-semibold">
                  <span className="material-symbols-outlined text-[15px]">trending_up</span>
                  <span>+12.4% vs last term</span>
                </div>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 900 245"
                className="w-full min-w-[600px] h-64"
                role="img"
                aria-label="Earnings trend chart"
              >
                <defs>
                  <linearGradient id="earningsAreaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#14532d" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#14532d" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <g stroke="#c0c9be" strokeWidth="1" strokeDasharray="4 4" opacity="0.55">
                  <line x1="60" y1="20" x2="880" y2="20" />
                  <line x1="60" y1="65" x2="880" y2="65" />
                  <line x1="60" y1="110" x2="880" y2="110" />
                  <line x1="60" y1="155" x2="880" y2="155" />
                  <line x1="60" y1="200" x2="880" y2="200" />
                </g>
                <g fill="currentColor" className="text-on-surface-variant dark:text-inverse-on-surface/70" fontSize="11" textAnchor="end">
                  <text x="50" y="24">90k ETB</text>
                  <text x="50" y="69">75k ETB</text>
                  <text x="50" y="114">60k ETB</text>
                  <text x="50" y="159">45k ETB</text>
                  <text x="50" y="204">30k ETB</text>
                </g>
                <path d={areaPath} fill="url(#earningsAreaGradient)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="#14532d"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <g stroke="#ffffff" strokeWidth="2.5">
                  {chartPoints.map((pt) => (
                    <circle key={pt.label} cx={pt.x} cy={pt.y} r="5" fill={pt.color} />
                  ))}
                </g>
                <g fill="currentColor" className="text-on-surface-variant dark:text-inverse-on-surface/70" fontSize="12" fontWeight="500" textAnchor="middle">
                  {chartPoints.map((pt) => (
                    <text key={pt.label} x={pt.x} y="228">
                      {pt.label}
                    </text>
                  ))}
                </g>
              </svg>
            </div>
          </section>

          {/* Middle 2-Column Section */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 tabular-nums">
            <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">Fee Collection by Category (ETB)</h2>
                <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                  Total: {totalCollected.toLocaleString()} ETB
                </span>
              </div>
              <div className="space-y-4">
                {[
                  { label: 'Tuition', amount: '340,000 ETB', pct: 70, bar: 'bg-primary-container' },
                  { label: 'Transport', amount: '68,200 ETB', pct: 14, bar: 'bg-surface-tint' },
                  { label: 'Registration', amount: '45,000 ETB', pct: 9.3, bar: 'bg-secondary-container' },
                  { label: 'Exam Fees', amount: '32,000 ETB', pct: 6.7, bar: 'bg-primary-fixed-dim' },
                ].map((cat) => (
                  <div key={cat.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{cat.label}</span>
                      <span className="font-semibold">{cat.amount}</span>
                    </div>
                    <div className="w-full h-2.5 bg-surface-container-low dark:bg-inverse-surface rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${cat.bar}`} style={{ width: `${cat.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold">Unpaid Fees by Grade</h2>
                <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                  Total: {unpaidTotal.toLocaleString()} ETB
                </span>
              </div>
              <div className="space-y-4">
                {[
                  { label: 'Grade 10', amount: '32,500 ETB', pct: 80 },
                  { label: 'Grade 9', amount: '28,000 ETB', pct: 69 },
                  { label: 'Grade 11', amount: '24,000 ETB', pct: 59 },
                  { label: 'Grade 8', amount: '22,000 ETB', pct: 54 },
                ].map((g) => (
                  <div key={g.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{g.label}</span>
                      <span className="text-secondary dark:text-secondary-fixed-dim font-semibold">
                        {g.amount}
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-surface-container-low dark:bg-inverse-surface rounded-full overflow-hidden">
                      <div className="h-full bg-secondary-container rounded-full" style={{ width: `${g.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Detailed Financial & Unpaid Report Table */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
            <div className="p-6 border-b border-outline-variant dark:border-outline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">Detailed Financial &amp; Unpaid Report</h2>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 mt-0.5">
                  Showing {term} billing &amp; payment status for Jigjiga Campus students. Parent contact numbers visible to Admin &amp; Cashier only.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 no-print">
                <select
                  aria-label="Filter by Payment Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  className="h-8 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-low dark:bg-inverse-surface text-xs font-semibold"
                >
                  <option value="All">All Statuses</option>
                  <option value="Paid">Paid</option>
                  <option value="Partially Paid">Partially Paid</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-[11px] font-semibold">
                  Paid
                </span>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant text-[11px] font-semibold">
                  Partial
                </span>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold">
                  Overdue
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                    <th className="py-3 px-4">Student Name &amp; ID</th>
                    <th className="py-3 px-4">Grade &amp; Section</th>
                    <th className="py-3 px-4 text-right">Total Billed (ETB)</th>
                    <th className="py-3 px-4 text-right">Paid (ETB)</th>
                    <th className="py-3 px-4 text-right">Balance Due (ETB)</th>
                    <th className="py-3 px-4">Last Payment Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right no-print">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant dark:divide-outline text-sm">
                  {filteredStudents.map((s) => {
                    const due = Math.max(0, s.totalBilledEtb - s.paidEtb);
                    return (
                      <tr key={s.id} className="hover:bg-surface-container-low/60 dark:hover:bg-inverse-surface/40">
                        <td className="py-3.5 px-4">
                          <div className="font-medium">{s.name}</div>
                          <div className="font-mono text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                            {s.id}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          {s.grade} - {s.section}
                        </td>
                        <td className="py-3.5 px-4 text-right">{s.totalBilledEtb.toLocaleString()}</td>
                        <td className="py-3.5 px-4 text-right text-primary dark:text-inverse-primary font-medium">
                          {s.paidEtb.toLocaleString()}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-semibold ${
                            due === 0
                              ? 'text-on-surface-variant'
                              : s.feeStatus === 'Unpaid'
                                ? 'text-error'
                                : 'text-secondary dark:text-secondary-fixed-dim'
                          }`}
                        >
                          {due.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-on-surface-variant dark:text-inverse-on-surface/75">
                          {calendar === 'Ethiopian' ? s.lastPaymentDateEth : s.lastPaymentDate}
                        </td>
                        <td className="py-3.5 px-4">
                          {s.feeStatus === 'Paid' && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed-variant text-[11px] font-semibold">
                              Paid
                            </span>
                          )}
                          {s.feeStatus === 'Partially Paid' && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant text-[11px] font-semibold whitespace-nowrap">
                              Partially Paid · {due.toLocaleString()} ETB
                            </span>
                          )}
                          {s.feeStatus === 'Unpaid' && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold whitespace-nowrap">
                              Unpaid · {due.toLocaleString()} ETB
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right no-print">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <a
                              href={`tel:${s.fatherPhone.replace(/\s+/g, '')}`}
                              title="Call Parent"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-outline-variant dark:border-outline text-on-surface-variant dark:text-inverse-on-surface hover:text-primary text-[11px] font-medium"
                            >
                              <span className="material-symbols-outlined text-[14px]">call</span>
                              <span>Call</span>
                            </a>
                            <a
                              href={`https://wa.me/${cleanDigits(s.whatsappNumber)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="WhatsApp Parent"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-outline-variant dark:border-outline text-primary dark:text-inverse-primary hover:bg-primary-fixed/40 text-[11px] font-medium"
                            >
                              <span className="material-symbols-outlined text-[14px]">chat</span>
                              <span>WhatsApp</span>
                            </a>
                            {due > 0 && (
                              <a
                                href={`https://wa.me/${cleanDigits(s.whatsappNumber)}?text=${encodeURIComponent(
                                  `Hello, this is a fee reminder for ${s.name}. Amount due: ${due.toLocaleString()} ETB. Due date: May 20, 2025.`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-secondary-container text-on-secondary-fixed text-[11px] font-semibold hover:opacity-90 whitespace-nowrap"
                              >
                                <span className="material-symbols-outlined text-[14px]">notifications_active</span>
                                <span>Send Reminder</span>
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {activeTab === 'enrollment' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-5 tabular-nums">
          <h2 className="font-display text-lg font-semibold">Campus Enrollment Distribution ({year})</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              { label: 'Early Years (KG 1–3)', count: 220, pct: '+5.2%' },
              { label: 'Lower Primary (1–4)', count: 360, pct: '+3.8%' },
              { label: 'Upper Primary (5–8)', count: 360, pct: '+4.1%' },
              { label: 'Secondary (9–12)', count: 308 + (students.length - 8), pct: '+4.6%' },
            ].map((band) => (
              <div
                key={band.label}
                className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline"
              >
                <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">{band.label}</div>
                <div className="font-display text-2xl font-bold mt-1">{band.count}</div>
                <div className="text-xs text-primary dark:text-inverse-primary font-semibold mt-1">
                  {band.pct} YoY growth
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'attendance' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4 tabular-nums">
          <h2 className="font-display text-lg font-semibold">Term 2 Attendance Analytics</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-primary-fixed/40 border border-primary/20">
              <div className="text-xs text-on-primary-fixed-variant">Campus Average</div>
              <div className="font-display text-2xl font-bold text-primary dark:text-inverse-primary mt-1">94.2%</div>
            </div>
            <div className="p-4 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline">
              <div className="text-xs text-on-surface-variant">Sample Present</div>
              <div className="font-display text-2xl font-bold mt-1">
                {attendance.filter((r) => r.status === 'Present').length}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-error-container/40 border border-error/20">
              <div className="text-xs text-error">Repeated Absences (3+)</div>
              <div className="font-display text-2xl font-bold text-error mt-1">
                {attendance.filter((r) => r.termAbsences >= 3).length}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-secondary-fixed/50 border border-secondary/20">
              <div className="text-xs text-on-secondary-fixed">Morning Punctuality</div>
              <div className="font-display text-2xl font-bold text-secondary mt-1">96.8%</div>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'exams' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4 tabular-nums">
          <h2 className="font-display text-lg font-semibold">Term 2 Exam Performance Summary ({term})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Math Score</th>
                  <th className="py-3 px-4">Overall Avg</th>
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant dark:divide-outline">
                {examMarks.map((r) => (
                  <tr key={r.studentId}>
                    <td className="py-3 px-4 font-medium">{r.studentName}</td>
                    <td className="py-3 px-4">{r.gradeSection}</td>
                    <td className="py-3 px-4 font-semibold text-primary dark:text-inverse-primary">
                      {r.quiz + r.midterm + r.finalExam}%
                    </td>
                    <td className="py-3 px-4 font-semibold">{r.overallAvg}</td>
                    <td className="py-3 px-4">{r.classRank}</td>
                    <td className="py-3 px-4">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
