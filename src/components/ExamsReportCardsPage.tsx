import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ASSETS } from '../data/seedData';

type ExamTab = 'marks' | 'schedule' | 'published';

function getLetterGrade(score: number) {
  if (score >= 90) return 'A';
  if (score >= 85) return 'A-';
  if (score >= 80) return 'B+';
  if (score >= 75) return 'B';
  if (score >= 70) return 'B-';
  if (score >= 65) return 'C+';
  if (score >= 60) return 'C';
  return 'F';
}

export default function ExamsReportCardsPage() {
  const {
    role,
    calendar,
    globalSearch,
    examMarks,
    examSchedule,
    updateExamMark,
    saveMarksDraft,
    publishExamMarks,
    scheduleExam,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<ExamTab>('marks');
  const [year, setYear] = useState('2024/25');
  const [term, setTerm] = useState('Term 2');
  const [gradeSection, setGradeSection] = useState('Grade 10 - A');
  const [subject, setSubject] = useState('Mathematics');
  const [selectedStudentId, setSelectedStudentId] = useState(examMarks[0]?.studentId || 'FS-2025-0104');

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [newExamSubject, setNewExamSubject] = useState('Chemistry');
  const [newExamDate, setNewExamDate] = useState('May 26, 2025');
  const [newExamRoom, setNewExamRoom] = useState('Hall A-101');
  const [newExamInvigilator, setNewExamInvigilator] = useState('Ustaz Hassan');

  const canEdit = role === 'Admin' || role === 'Teacher';
  const query = globalSearch.trim().toLowerCase();

  const visibleMarks = useMemo(() => {
    return examMarks.filter(
      (r) =>
        !query ||
        r.studentName.toLowerCase().includes(query) ||
        r.studentId.toLowerCase().includes(query)
    );
  }, [examMarks, query]);

  const selectedRow =
    examMarks.find((r) => r.studentId === selectedStudentId) || examMarks[0];

  const allPublished = examMarks.every((r) => r.status === 'Published');
  const selectedTotal = selectedRow
    ? Math.min(100, selectedRow.quiz + selectedRow.midterm + selectedRow.finalExam)
    : 92;

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    scheduleExam({
      subject: newExamSubject,
      gradeSection,
      dateGregorian: newExamDate,
      dateEthiopian: 'Ginbot 18, 2017 E.C.',
      timeSlot: '08:30 AM – 10:30 AM',
      room: newExamRoom,
      invigilator: newExamInvigilator,
    });
    setScheduleOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
            Exams &amp; Report Cards
          </h1>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
            Schedule exams, enter marks, review drafts, and publish printable report cards.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hover:bg-surface-container-low dark:hover:bg-inverse-surface text-sm font-medium transition-all whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">print</span>
            <span>Print Report Card</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => setScheduleOpen(true)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium transition-all whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Schedule Exam</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print border-b border-outline-variant dark:border-outline flex items-center gap-6 overflow-x-auto">
        {[
          { id: 'marks', label: 'Marks Entry & Review' },
          { id: 'schedule', label: `Exam Schedule (${examSchedule.length})` },
          { id: 'published', label: 'Published Report Cards' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as ExamTab)}
              className={`pb-3 border-b-2 text-sm whitespace-nowrap transition-colors ${
                active
                  ? 'border-primary dark:border-inverse-primary text-primary dark:text-inverse-primary font-semibold'
                  : 'border-transparent text-on-surface-variant dark:text-inverse-on-surface/70 hover:text-primary font-medium'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="no-print bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/75 mb-1">
              Academic Year
            </label>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
            >
              <option>2024/25</option>
              <option>2023/24</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/75 mb-1">
              Term
            </label>
            <select
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
            >
              <option>Term 2</option>
              <option>Term 1</option>
              <option>Term 3</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/75 mb-1">
              Grade &amp; Section
            </label>
            <select
              value={gradeSection}
              onChange={(e) => setGradeSection(e.target.value)}
              className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
            >
              <option>Grade 10 - A</option>
              <option>Grade 10 - B</option>
              <option>Grade 11 - A</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/75 mb-1">
              Subject
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
            >
              <option>Mathematics</option>
              <option>English</option>
              <option>Somali</option>
              <option>Arabic</option>
              <option>Physics</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
            Workflow Status:
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
              allPublished
                ? 'bg-primary-fixed text-on-primary-fixed'
                : 'bg-secondary-fixed text-on-secondary-fixed'
            }`}
          >
            <span className="material-symbols-outlined text-[14px]">
              {allPublished ? 'verified' : 'pending'}
            </span>
            {allPublished ? 'Published to Parents' : 'Pending Admin Review'}
          </span>
        </div>
      </div>

      {activeTab === 'marks' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Marks Entry Table (7 cols) */}
          <section className="no-print xl:col-span-7 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold">
                  {subject} — {gradeSection}
                </h2>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                  Click any student row to preview their {term} report card.
                </p>
              </div>
              <span className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 tabular-nums">
                {visibleMarks.length} of 32 Students shown
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-outline-variant dark:border-outline bg-surface-container-low/50 dark:bg-inverse-surface text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                    <th className="py-3 px-4">Student (Name &amp; ID)</th>
                    <th className="py-3 px-3 text-center">Quiz (20%)</th>
                    <th className="py-3 px-3 text-center">Midterm (30%)</th>
                    <th className="py-3 px-3 text-center">Final (50%)</th>
                    <th className="py-3 px-3 text-center">Total (100%)</th>
                    <th className="py-3 px-3 text-center">Grade</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant dark:divide-outline text-sm">
                  {visibleMarks.map((row) => {
                    const total = Math.min(100, row.quiz + row.midterm + row.finalExam);
                    const letter = getLetterGrade(total);
                    const isSelected = selectedRow?.studentId === row.studentId;
                    return (
                      <tr
                        key={row.studentId}
                        onClick={() => setSelectedStudentId(row.studentId)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-primary/5 dark:bg-primary-container/25'
                            : 'hover:bg-surface-container-low dark:hover:bg-inverse-surface/40'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold">{row.studentName}</div>
                          <div className="font-mono text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                            {row.studentId}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            disabled={!canEdit}
                            value={row.quiz}
                            onChange={(e) => updateExamMark(row.studentId, 'quiz', Number(e.target.value))}
                            className="w-14 h-8 text-center rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm focus:ring-2 focus:ring-primary"
                          />
                        </td>
                        <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="number"
                            min={0}
                            max={30}
                            disabled={!canEdit}
                            value={row.midterm}
                            onChange={(e) => updateExamMark(row.studentId, 'midterm', Number(e.target.value))}
                            className="w-14 h-8 text-center rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm focus:ring-2 focus:ring-primary"
                          />
                        </td>
                        <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="number"
                            min={0}
                            max={50}
                            disabled={!canEdit}
                            value={row.finalExam}
                            onChange={(e) => updateExamMark(row.studentId, 'finalExam', Number(e.target.value))}
                            className="w-14 h-8 text-center rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm focus:ring-2 focus:ring-primary"
                          />
                        </td>
                        <td className="py-3 px-3 text-center font-semibold text-primary dark:text-inverse-primary">
                          {total}%
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-flex items-center justify-center w-8 h-7 rounded-lg text-xs font-bold ${
                              total >= 85
                                ? 'bg-primary-fixed text-on-primary-fixed'
                                : total >= 75
                                  ? 'bg-surface-container text-on-surface'
                                  : 'bg-secondary-fixed text-on-secondary-fixed'
                            }`}
                          >
                            {letter}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              row.status === 'Published' || row.status === 'Verified'
                                ? 'bg-primary-fixed text-on-primary-fixed'
                                : 'bg-secondary-fixed text-on-secondary-fixed'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom Action Bar */}
            {canEdit && (
              <div className="px-6 py-4 bg-surface-container-low/40 dark:bg-inverse-surface border-t border-outline-variant dark:border-outline flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                  Last saved: Today, 10:42 AM
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={saveMarksDraft}
                    className="h-10 px-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hover:bg-surface-container-low text-sm font-medium transition-all"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    onClick={publishExamMarks}
                    className="h-10 px-4 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium transition-all"
                  >
                    Publish Results to Parents
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Right Side Panel: Printable Report Card Preview (5 cols) */}
          {selectedRow && (
            <aside className="print-only xl:col-span-5 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 shadow-sm">
              <div className="flex items-start justify-between pb-4 border-b-2 border-primary dark:border-inverse-primary">
                <div className="flex items-center gap-3">
                  <img
                    alt="Fatuga School Crest"
                    className="w-12 h-12 rounded-lg object-cover border border-outline-variant bg-white"
                    src={ASSETS.crest}
                  />
                  <div>
                    <h3 className="font-display text-xl font-semibold text-primary dark:text-inverse-primary">
                      Fatuga School
                    </h3>
                    <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                      Jigjiga Campus · Official Academic Report
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold text-primary dark:text-inverse-primary">{term}</div>
                  <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                    {calendar === 'Ethiopian' ? '2017 E.C.' : year}
                  </div>
                </div>
              </div>

              {/* Student Identity Banner */}
              <div className="my-4 p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline">
                <div className="font-semibold text-sm">
                  {selectedRow.studentName} ({selectedRow.studentId}) · {gradeSection}
                </div>
              </div>

              {/* Subject-by-Subject Breakdown */}
              <div className="space-y-2 tabular-nums">
                <div className="flex items-center justify-between py-2 border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75">
                  <span>Subject</span>
                  <span>Score</span>
                </div>
                {[
                  { name: subject, score: selectedTotal, highlight: true },
                  ...(subject !== 'English'
                    ? [{ name: 'English', score: selectedRow.otherSubjects.English, highlight: false }]
                    : []),
                  ...(subject !== 'Somali'
                    ? [{ name: 'Somali', score: selectedRow.otherSubjects.Somali, highlight: false }]
                    : []),
                  ...(subject !== 'Arabic'
                    ? [{ name: 'Arabic', score: selectedRow.otherSubjects.Arabic, highlight: false }]
                    : []),
                  ...(subject !== 'Physics'
                    ? [{ name: 'Physics', score: selectedRow.otherSubjects.Physics, highlight: false }]
                    : []),
                ].map((sub) => (
                  <div
                    key={sub.name}
                    className="flex items-center justify-between py-2 border-b border-outline-variant/60 dark:border-outline/60"
                  >
                    <span className="text-sm">{sub.name}</span>
                    <span
                      className={`text-sm font-semibold ${
                        sub.highlight ? 'text-primary dark:text-inverse-primary' : ''
                      }`}
                    >
                      {sub.score}%
                    </span>
                  </div>
                ))}
              </div>

              {/* Summary Metrics */}
              <div className="grid grid-cols-2 gap-3 my-5 tabular-nums">
                <div className="p-3 rounded-lg bg-primary-fixed/40 border border-primary/20">
                  <div className="text-[11px] font-semibold text-on-primary-fixed-variant">
                    Overall Average
                  </div>
                  <div className="font-display text-xl font-bold text-primary dark:text-inverse-primary mt-0.5">
                    {selectedRow.overallAvg}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline">
                  <div className="text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/75">
                    Class Rank
                  </div>
                  <div className="font-display text-xl font-bold mt-0.5">{selectedRow.classRank}</div>
                </div>
              </div>

              {/* Principal / Teacher Remarks & Signature */}
              <div className="pt-4 border-t border-outline-variant dark:border-outline space-y-4">
                <div>
                  <div className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 mb-1">
                    Principal &amp; Teacher Remarks
                  </div>
                  <p className="text-xs italic bg-surface-container-low/50 dark:bg-inverse-surface p-3 rounded-lg border border-outline-variant dark:border-outline">
                    "{selectedRow.remarks}"
                  </p>
                </div>
                <div className="flex items-end justify-between pt-4">
                  <div>
                    <div className="w-36 border-b border-outline" />
                    <div className="text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
                      Class Teacher Signature
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="w-36 border-b border-outline ml-auto" />
                    <div className="text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
                      Principal Stamp &amp; Signature
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}

      {activeTab === 'schedule' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Term 2 Examination Schedule</h2>
            <span className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
              Jigjiga Campus Halls
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                  <th className="py-3 px-4">Exam ID</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Time &amp; Room</th>
                  <th className="py-3 px-4">Invigilator</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 dark:divide-outline text-sm">
                {examSchedule.map((ex) => (
                  <tr key={ex.id}>
                    <td className="py-3.5 px-4 font-mono text-xs">{ex.id}</td>
                    <td className="py-3.5 px-4 font-semibold">{ex.subject}</td>
                    <td className="py-3.5 px-4">{ex.gradeSection}</td>
                    <td className="py-3.5 px-4">
                      {calendar === 'Ethiopian' ? ex.dateEthiopian : ex.dateGregorian}
                    </td>
                    <td className="py-3.5 px-4">
                      {ex.timeSlot} · {ex.room}
                    </td>
                    <td className="py-3.5 px-4">{ex.invigilator}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          ex.status === 'Completed'
                            ? 'bg-primary-fixed text-on-primary-fixed'
                            : 'bg-secondary-fixed text-on-secondary-fixed'
                        }`}
                      >
                        {ex.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'published' && (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 tabular-nums">
          {examMarks.map((row) => {
            const mathScore = Math.min(100, row.quiz + row.midterm + row.finalExam);
            return (
              <div
                key={row.studentId}
                className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-display text-base font-semibold">{row.studentName}</h3>
                    <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 font-mono">
                      {row.studentId} · {row.gradeSection}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold">
                    {row.status}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-surface-container-low dark:bg-inverse-surface">
                    <div className="text-on-surface-variant dark:text-inverse-on-surface/70">Average</div>
                    <div className="font-bold text-base text-primary dark:text-inverse-primary">
                      {row.overallAvg}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-surface-container-low dark:bg-inverse-surface">
                    <div className="text-on-surface-variant dark:text-inverse-on-surface/70">Mathematics</div>
                    <div className="font-bold text-base">{mathScore}%</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStudentId(row.studentId);
                    setActiveTab('marks');
                  }}
                  className="w-full py-2 rounded-lg border border-outline-variant dark:border-outline text-xs font-semibold hover:bg-surface-container-low dark:hover:bg-inverse-surface"
                >
                  Open Printable Transcript
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* Schedule Exam Modal */}
      {scheduleOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4"
        >
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Schedule New Exam</h3>
              <button
                type="button"
                onClick={() => setScheduleOpen(false)}
                className="p-1 rounded-lg hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form className="space-y-4" onSubmit={handleScheduleSubmit}>
              <div>
                <label className="block text-xs font-medium mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={newExamSubject}
                  onChange={(e) => setNewExamSubject(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Date</label>
                <input
                  type="text"
                  required
                  value={newExamDate}
                  onChange={(e) => setNewExamDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Room</label>
                  <input
                    type="text"
                    required
                    value={newExamRoom}
                    onChange={(e) => setNewExamRoom(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Invigilator</label>
                  <input
                    type="text"
                    required
                    value={newExamInvigilator}
                    onChange={(e) => setNewExamInvigilator(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setScheduleOpen(false)}
                  className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium"
                >
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
