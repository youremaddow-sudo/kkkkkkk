import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { POSITION_META } from '../data/seedData';

type ReportTab = 'income' | 'enrollment' | 'attendance' | 'exams';

export default function ReportsAnalyticsPage() {
  const {
    position,
    calendar,
    students,
    feeAccounts,
    receipts,
    attendance,
    examMarks,
    globalSearch,
    showToast,
  } = useSchool();

  const isFinance = position === 'finance';
  const [activeTab, setActiveTab] = useState<ReportTab>('income');
  const [year, setYear] = useState('2024/25');
  const [term, setTerm] = useState('Term 2');
  const [gradeFilter, setGradeFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [nameSearch, setNameSearch] = useState('');
  const [granularity, setGranularity] = useState<'weekly' | 'monthly'>('monthly');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Partially Paid' | 'Unpaid'>('All');

  const query = (nameSearch || globalSearch).trim().toLowerCase();
  const effectiveTab: ReportTab = isFinance ? 'income' : activeTab;

  const availableGrades = useMemo(() => {
    const set = new Set<string>();
    for (const f of feeAccounts) {
      const g = f.gradeSection.split(' - ')[0]?.trim();
      if (g) set.add(g);
    }
    return Array.from(set).sort((a, b) => {
      const na = Number(a.match(/\d+/)?.[0] || 99);
      const nb = Number(b.match(/\d+/)?.[0] || 99);
      return na - nb || a.localeCompare(b);
    });
  }, [feeAccounts]);

  const availableSections = useMemo(() => {
    if (!gradeFilter) return [];
    const set = new Set<string>();
    for (const f of feeAccounts) {
      const [g, sec] = f.gradeSection.split(' - ').map((x) => x.trim());
      if (g === gradeFilter && sec) set.add(sec);
    }
    return Array.from(set).sort();
  }, [feeAccounts, gradeFilter]);

  const hasGradeAndSection = Boolean(gradeFilter && sectionFilter);
  const targetGradeSection = hasGradeAndSection ? `${gradeFilter} - ${sectionFilter}` : '';

  const gradeSectionBreakdown = useMemo(() => {
    const map = new Map<string, { gradeSection: string; grade: string; section: string; billed: number; paid: number; count: number }>();
    for (const f of feeAccounts) {
      const [g = 'Other', sec = 'A'] = f.gradeSection.split(' - ').map((x) => x.trim());
      const prev = map.get(f.gradeSection) || {
        gradeSection: f.gradeSection,
        grade: g,
        section: sec,
        billed: 0,
        paid: 0,
        count: 0,
      };
      prev.billed += f.totalBilledEtb;
      prev.paid += Math.min(f.paidEtb, f.totalBilledEtb);
      prev.count += 1;
      map.set(f.gradeSection, prev);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        remaining: Math.max(0, item.billed - item.paid),
        pct: item.billed > 0 ? Math.min(100, Math.round((item.paid / item.billed) * 100)) : 0,
      }))
      .sort((a, b) => a.gradeSection.localeCompare(b.gradeSection));
  }, [feeAccounts]);

  const totalCollected = receipts
    .filter((r) => r.status !== 'Reversed')
    .reduce((acc, r) => acc + r.totalPaidEtb, 0);

  const reversedReceipts = receipts.filter((r) => r.status === 'Reversed');
  const reversedTotal = reversedReceipts.reduce((acc, r) => acc + r.totalPaidEtb, 0);

  const totalBilled = feeAccounts.reduce((acc, f) => acc + f.totalBilledEtb, 0);
  const totalPaid = feeAccounts.reduce((acc, f) => acc + f.paidEtb, 0);
  const unpaidTotal = Math.max(0, totalBilled - totalPaid);
  const unpaidAccountsCount = feeAccounts.filter((f) => f.feeStatus !== 'Paid').length;
  const collectionRate =
    totalBilled > 0 ? Number(Math.min(100, (totalPaid / totalBilled) * 100).toFixed(1)) : 0;

  const categoryTotals = useMemo(() => {
    const map: Record<string, number> = {
      Tuition: 0,
      Transport: 0,
      Registration: 0,
      Exam: 0,
    };
    for (const r of receipts) {
      if (r.status !== 'Reversed') {
        map[r.category] = (map[r.category] || 0) + r.totalPaidEtb;
      }
    }
    const maxVal = Math.max(1, totalCollected);
    return [
      { label: 'Tuition', amount: map.Tuition, pct: Math.round((map.Tuition / maxVal) * 100), bar: 'bg-primary-container' },
      { label: 'Transport', amount: map.Transport, pct: Math.round((map.Transport / maxVal) * 100), bar: 'bg-surface-tint' },
      { label: 'Registration', amount: map.Registration, pct: Math.round((map.Registration / maxVal) * 100), bar: 'bg-secondary-container' },
      { label: 'Exam Fees', amount: map.Exam, pct: Math.round((map.Exam / maxVal) * 100), bar: 'bg-primary-fixed-dim' },
    ];
  }, [receipts, totalCollected]);

  const filteredFeeAccounts = useMemo(() => {
    if (!hasGradeAndSection) return [];
    return feeAccounts.filter((f) => {
      if (f.gradeSection !== targetGradeSection) return false;
      if (statusFilter !== 'All' && f.feeStatus !== statusFilter) return false;
      if (
        query &&
        !f.studentName.toLowerCase().includes(query) &&
        !f.studentId.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [feeAccounts, hasGradeAndSection, targetGradeSection, statusFilter, query]);

  const exportCsv = () => {
    const rows = [
      ['Grade & Section', 'Students', 'Billed (ETB)', 'Collected (ETB)', 'Remaining (ETB)', 'Collection %'],
      ...gradeSectionBreakdown.map((g) => [
        g.gradeSection,
        g.count,
        g.billed,
        g.paid,
        g.remaining,
        `${g.pct}%`,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fatuga_grade_section_collection_${term.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${gradeSectionBreakdown.length} grade/section collection summaries to CSV.`);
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
  const buildCurvePath = (pts: { x: number; y: number }[]) =>
    pts.reduce((acc, pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = pts[i - 1];
      const midX = (prev.x + pt.x) / 2;
      return `${acc} C ${midX} ${prev.y}, ${midX} ${pt.y}, ${pt.x} ${pt.y}`;
    }, '');

  const linePath = buildCurvePath(chartPoints);
  const areaPath = `${linePath} L ${chartPoints[chartPoints.length - 1].x} 200 L ${chartPoints[0].x} 200 Z`;

  const availableTabs: { id: ReportTab; label: string }[] = isFinance
    ? [{ id: 'income', label: 'Financial Analytics & Unpaid Fees' }]
    : [
        { id: 'income', label: 'Income & Unpaid Fees (Read-Only)' },
        { id: 'enrollment', label: 'Enrollment' },
        { id: 'attendance', label: 'Attendance' },
        { id: 'exams', label: 'Exam Results' },
      ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              {isFinance ? 'Financial Analytics' : 'Reports & Analytics'}
            </h1>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${POSITION_META[position].badgeClass}`}>
              {POSITION_META[position].label}
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75">
            {isFinance
              ? 'Live fee collection analytics, category totals, reversals, and parent balances.'
              : 'Campus-wide analytics across finance (read-only), enrollment, attendance, and exam scores.'}
          </p>
        </div>
        <div className="flex items-center gap-3 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-sm font-medium hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px]">print</span>
            <span>Print Report</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-primary-container text-on-primary hover:bg-primary text-sm font-medium"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="border-b border-outline-variant dark:border-outline no-print">
        <nav aria-label="Report Categories" className="flex items-center gap-6 overflow-x-auto">
          {availableTabs.map((tab) => {
            const active = effectiveTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 border-b-2 text-sm whitespace-nowrap transition-colors ${
                  active
                    ? 'border-primary dark:border-inverse-primary text-primary dark:text-inverse-primary font-bold'
                    : 'border-transparent text-on-surface-variant hover:text-primary font-medium'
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
            <label className="block text-xs font-medium text-on-surface-variant mb-1.5">Academic Year</label>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-outline-variant bg-surface-container-low dark:bg-inverse-surface text-sm"
            >
              <option value="2024/25">2024/25</option>
              <option value="2023/24">2023/24</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1.5">Term</label>
            <select
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-outline-variant bg-surface-container-low dark:bg-inverse-surface text-sm"
            >
              <option value="Term 1">Term 1</option>
              <option value="Term 2">Term 2</option>
              <option value="Term 3">Term 3</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1.5">Grade</label>
            <select
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                setSectionFilter('');
              }}
              className="w-full h-10 px-3 rounded-lg border border-outline-variant bg-surface-container-low dark:bg-inverse-surface text-sm"
            >
              <option value="">Choose Grade…</option>
              {availableGrades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1.5">Section</label>
            <select
              value={sectionFilter}
              disabled={!gradeFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-outline-variant bg-surface-container-low dark:bg-inverse-surface text-sm disabled:opacity-50"
            >
              <option value="">Choose Section…</option>
              {availableSections.map((sec) => (
                <option key={sec} value={sec}>
                  Section {sec}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {effectiveTab === 'income' && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
            <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-on-surface-variant">Receipts Collected</span>
                <span className="w-9 h-9 rounded-lg bg-primary-fixed/50 text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
                </span>
              </div>
              <div className="font-display text-2xl font-semibold">{totalCollected.toLocaleString()} ETB</div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-on-surface-variant">Unpaid Fees</span>
                <span className="w-9 h-9 rounded-lg bg-secondary-fixed text-secondary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">pending_actions</span>
                </span>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold">{unpaidTotal.toLocaleString()} ETB</div>
                <div className="text-xs text-secondary font-semibold mt-1">{unpaidAccountsCount} accounts</div>
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-on-surface-variant">Collection Rate</span>
                <span className="w-9 h-9 rounded-lg bg-surface-container text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">donut_large</span>
                </span>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold">{collectionRate}%</div>
                <div className="w-full h-2 bg-surface-container-low rounded-full mt-3 overflow-hidden">
                  <div className="h-full bg-primary-container rounded-full" style={{ width: `${collectionRate}%` }} />
                </div>
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-on-surface-variant">Reversed Entries</span>
                <span className="w-9 h-9 rounded-lg bg-error-container text-on-error-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">undo</span>
                </span>
              </div>
              <div>
                <div className="font-display text-2xl font-semibold">{reversedTotal.toLocaleString()} ETB</div>
                <div className="text-xs text-error font-semibold mt-1">{reversedReceipts.length} reversed</div>
              </div>
            </div>
          </section>

          {/* Earnings Trend Chart */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">Earnings Trend (ETB)</h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {granularity === 'monthly'
                    ? 'Monthly fee collection performance'
                    : 'Weekly fee collection performance'}
                </p>
              </div>
              <div className="inline-flex items-center bg-surface-container-low rounded-full p-1 border border-outline-variant self-start">
                <button
                  type="button"
                  onClick={() => setGranularity('weekly')}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                    granularity === 'weekly' ? 'bg-primary-container text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  Weekly
                </button>
                <button
                  type="button"
                  onClick={() => setGranularity('monthly')}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                    granularity === 'monthly' ? 'bg-primary-container text-on-primary' : 'text-on-surface-variant'
                  }`}
                >
                  Monthly
                </button>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg viewBox="0 0 900 245" className="w-full min-w-[600px] h-64" role="img" aria-label="Earnings trend chart">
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
                <path d={areaPath} fill="url(#earningsAreaGradient)" />
                <path d={linePath} fill="none" stroke="#14532d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <g stroke="#ffffff" strokeWidth="2.5">
                  {chartPoints.map((pt) => (
                    <circle key={pt.label} cx={pt.x} cy={pt.y} r="5" fill={pt.color} />
                  ))}
                </g>
                <g fill="currentColor" className="text-on-surface-variant" fontSize="12" fontWeight="500" textAnchor="middle">
                  {chartPoints.map((pt) => (
                    <text key={pt.label} x={pt.x} y="228">
                      {pt.label}
                    </text>
                  ))}
                </g>
              </svg>
            </div>
          </section>

          {/* Breakdown */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl p-6 space-y-4 tabular-nums">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Fee Collection by Category (ETB)</h2>
              <span className="text-xs font-medium text-on-surface-variant">
                Posted Total: {totalCollected.toLocaleString()} ETB
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {categoryTotals.map((cat) => (
                <div key={cat.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{cat.label}</span>
                    <span className="font-semibold">{cat.amount.toLocaleString()} ETB</span>
                  </div>
                  <div className="w-full h-2.5 bg-surface-container-low rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${cat.bar}`} style={{ width: `${cat.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Collection Percentage per Grade & Section */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl overflow-hidden tabular-nums">
            <div className="p-6 border-b border-outline-variant flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  Collection Percentage per Grade &amp; Section
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Visible to Finance and Admin (Admin view only). Click a row to inspect students in that section.
                </p>
              </div>
              <span className="text-xs text-on-surface-variant">{gradeSectionBreakdown.length} Grade/Sections</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant text-xs font-medium">
                    <th className="py-3 px-4">Grade &amp; Section</th>
                    <th className="py-3 px-4 text-center">Students</th>
                    <th className="py-3 px-4 text-right">Billed (ETB)</th>
                    <th className="py-3 px-4 text-right">Collected (ETB)</th>
                    <th className="py-3 px-4 text-right">Remaining (ETB)</th>
                    <th className="py-3 px-4">Collection %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {gradeSectionBreakdown.map((row) => (
                    <tr
                      key={row.gradeSection}
                      onClick={() => {
                        setGradeFilter(row.grade);
                        setSectionFilter(row.section);
                      }}
                      className="cursor-pointer hover:bg-surface-container-low/60"
                    >
                      <td className="py-3 px-4 font-semibold">{row.gradeSection}</td>
                      <td className="py-3 px-4 text-center">{row.count}</td>
                      <td className="py-3 px-4 text-right">{row.billed.toLocaleString()}</td>
                      <td className="py-3 px-4 text-right text-primary font-semibold">
                        {row.paid.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-error font-medium">
                        {row.remaining.toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-[140px]">
                          <div className="flex-1 h-2 bg-surface-container-low rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary-container rounded-full"
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                          <span className="font-bold text-xs w-10 text-right">{row.pct}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Detailed Financial & Unpaid Report Table (Requires Grade & Section first) */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl overflow-hidden">
            <div className="p-6 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">Student Fee Lookup by Grade &amp; Section</h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Choose Grade and Section above (or click a section row), then search by student name.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="text"
                  disabled={!hasGradeAndSection}
                  value={nameSearch}
                  onChange={(e) => setNameSearch(e.target.value)}
                  placeholder={hasGradeAndSection ? 'Search student by name...' : 'Select Grade & Section first'}
                  className="h-9 px-3 rounded-lg border border-outline-variant bg-surface-container-low text-xs disabled:opacity-50"
                />
                <select
                  aria-label="Filter by Payment Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  className="h-9 px-3 rounded-lg border border-outline-variant bg-surface-container-low text-xs font-semibold"
                >
                  <option value="All">All Statuses</option>
                  <option value="Paid">Paid</option>
                  <option value="Partially Paid">Partial</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </div>
            </div>

            {!hasGradeAndSection ? (
              <div className="p-8 text-center text-sm text-on-surface-variant">
                Select a Grade and Section above (or click any Grade &amp; Section row) to view students.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant text-xs font-medium">
                      <th className="py-3 px-4">Student &amp; ID</th>
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4">Parent &amp; Phone</th>
                      <th className="py-3 px-4 text-right">Billed (ETB)</th>
                      <th className="py-3 px-4 text-right">Paid (ETB)</th>
                      <th className="py-3 px-4 text-right">Remaining (ETB)</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right no-print">Call / WhatsApp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant text-sm">
                    {filteredFeeAccounts.map((f) => {
                      const due = Math.max(0, f.totalBilledEtb - f.paidEtb);
                      return (
                        <tr key={f.studentId} className="hover:bg-surface-container-low/60">
                          <td className="py-3.5 px-4">
                            <div className="font-medium">{f.studentName}</div>
                            <div className="font-mono text-xs text-on-surface-variant">{f.studentId}</div>
                          </td>
                          <td className="py-3.5 px-4">{f.gradeSection}</td>
                          <td className="py-3.5 px-4 text-xs">
                            <div className="font-medium">{f.parentName}</div>
                            <div className="text-on-surface-variant">{f.parentPhone}</div>
                          </td>
                          <td className="py-3.5 px-4 text-right">{f.totalBilledEtb.toLocaleString()}</td>
                          <td className="py-3.5 px-4 text-right text-primary font-medium">
                            {f.paidEtb.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-error">
                            {due.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                f.feeStatus === 'Paid'
                                  ? 'bg-primary-fixed text-on-primary-fixed'
                                  : f.feeStatus === 'Partially Paid'
                                    ? 'bg-secondary-fixed text-on-secondary-fixed'
                                    : 'bg-error-container text-on-error-container'
                              }`}
                            >
                              {f.feeStatus === 'Partially Paid' ? 'Partial' : f.feeStatus}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right no-print">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <a
                                href={`tel:${f.parentPhone.replace(/\s+/g, '')}`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-outline-variant text-xs font-medium hover:text-primary"
                              >
                                <span className="material-symbols-outlined text-[14px]">call</span>
                                <span>Call</span>
                              </a>
                              <a
                                href={`https://wa.me/${cleanDigits(f.whatsappNumber)}?text=${encodeURIComponent(
                                  `Hello ${f.parentName}, Fatuga School fee status for ${f.studentName}: Paid ${f.paidEtb.toLocaleString()} ETB, Remaining ${due.toLocaleString()} ETB.`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-outline-variant text-primary text-xs font-medium hover:bg-primary-fixed/40"
                              >
                                <span className="material-symbols-outlined text-[14px]">chat</span>
                                <span>WhatsApp</span>
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {!isFinance && effectiveTab === 'enrollment' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl p-6 space-y-5 tabular-nums">
          <h2 className="font-display text-lg font-semibold">Campus Enrollment Distribution ({year})</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              { label: 'Early Years (KG 1–3)', count: 220, pct: '+5.2%' },
              { label: 'Lower Primary (1–4)', count: 360, pct: '+3.8%' },
              { label: 'Upper Primary (5–8)', count: 360, pct: '+4.1%' },
              { label: 'Secondary (9–12)', count: 308 + Math.max(0, students.length - 8), pct: '+4.6%' },
            ].map((band) => (
              <div key={band.label} className="p-4 rounded-xl bg-surface-container-low border border-outline-variant">
                <div className="text-xs text-on-surface-variant">{band.label}</div>
                <div className="font-display text-2xl font-bold mt-1">{band.count}</div>
                <div className="text-xs text-primary font-semibold mt-1">{band.pct} YoY growth</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {!isFinance && effectiveTab === 'attendance' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl p-6 space-y-4 tabular-nums">
          <h2 className="font-display text-lg font-semibold">Term 2 Attendance Analytics</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-primary-fixed/40 border border-primary/20">
              <div className="text-xs text-on-primary-fixed-variant">Campus Average</div>
              <div className="font-display text-2xl font-bold text-primary mt-1">94.2%</div>
            </div>
            <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant">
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

      {!isFinance && effectiveTab === 'exams' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl p-6 space-y-4 tabular-nums">
          <h2 className="font-display text-lg font-semibold">Term 2 Exam Performance Summary ({term})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant text-xs font-medium">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Subject Score</th>
                  <th className="py-3 px-4">Overall Avg</th>
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {examMarks.map((r) => (
                  <tr key={r.studentId}>
                    <td className="py-3 px-4 font-medium">{r.studentName}</td>
                    <td className="py-3 px-4">{r.gradeSection}</td>
                    <td className="py-3 px-4 font-semibold text-primary">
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
