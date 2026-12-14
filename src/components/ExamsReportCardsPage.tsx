import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import {
  ALL_TERMS,
  getDefaultSubjectsForGradeTerm,
  makeSubjectMarkDocId,
} from '../data/ethiopianCurriculum';
import { ASSETS, POSITION_META } from '../data/seedData';
import { AcademicTerm, GradeSubject, STAFF_UIDS, SubjectMarkRow } from '../types/school';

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
    position,
    assignedClassId,
    classes,
    students,
    calendar,
    globalSearch,
    gradeSubjects,
    subjectMarks,
    examMarks,
    examSchedule,
    saveSubjectMarks,
    saveGradeSubject,
    removeGradeSubject,
    scheduleExam,
    showToast,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<ExamTab>('marks');
  const [year, setYear] = useState('2024/25');
  const [term, setTerm] = useState<AcademicTerm>('Term 2');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('ALL');
  const [subject, setSubject] = useState('Mathematics');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  // Draft edits keyed by `${studentId}__${year}__${term}__${subject}`
  const [draftEdits, setDraftEdits] = useState<
    Record<string, { quiz: number; midterm: number; finalExam: number }>
  >({});
  const [savingMarks, setSavingMarks] = useState(false);

  // Admin quick subject editor modal
  const [manageSubjectsOpen, setManageSubjectsOpen] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [newSubCode, setNewSubCode] = useState('');
  const [editingSub, setEditingSub] = useState<GradeSubject | null>(null);
  const [savingSub, setSavingSub] = useState(false);

  // Exam schedule modal
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [newExamSubject, setNewExamSubject] = useState('Chemistry');
  const [newExamDate, setNewExamDate] = useState('May 26, 2025');
  const [newExamRoom, setNewExamRoom] = useState('Hall A-101');
  const [newExamInvigilator, setNewExamInvigilator] = useState('Ustaz Hassan');
  const [newExamClassId, setNewExamClassId] = useState(
    assignedClassId || STAFF_UIDS.DEFAULT_TEACHER_CLASS
  );

  const canEdit = position === 'admin' || position === 'teacher';
  const isAdmin = position === 'admin';
  const isTeacher = position === 'teacher';
  const isParent = position === 'parent';
  const assignedClass = classes.find((c) => c.id === assignedClassId);
  const query = globalSearch.trim().toLowerCase();

  const effectiveClassFilter = isTeacher && assignedClassId ? assignedClassId : selectedClassFilter;
  const activeStudents = useMemo(() => students.filter((s) => !s.archived), [students]);

  const scopedStudents = useMemo(() => {
    return activeStudents.filter((s) => {
      if (effectiveClassFilter !== 'ALL' && s.classId !== effectiveClassFilter) return false;
      if (
        query &&
        !s.name.toLowerCase().includes(query) &&
        !s.id.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [activeStudents, effectiveClassFilter, query]);

  const selectedStudentObj =
    scopedStudents.find((s) => s.id === selectedStudentId) || scopedStudents[0];

  const activeGrade = useMemo(() => {
    if (isTeacher && assignedClass) return assignedClass.grade;
    if (effectiveClassFilter !== 'ALL') {
      const cls = classes.find((c) => c.id === effectiveClassFilter);
      if (cls) return cls.grade;
    }
    return selectedStudentObj?.grade || 'Grade 10';
  }, [isTeacher, assignedClass, effectiveClassFilter, classes, selectedStudentObj]);

  const subjectsForGradeTerm = useMemo(() => {
    const stored = gradeSubjects
      .filter((gs) => gs.grade === activeGrade && gs.term === term)
      .sort((a, b) => a.order - b.order);
    return stored.length > 0 ? stored : getDefaultSubjectsForGradeTerm(activeGrade, term);
  }, [gradeSubjects, activeGrade, term]);

  const activeSubject = subjectsForGradeTerm.some((s) => s.name === subject)
    ? subject
    : subjectsForGradeTerm[0]?.name || 'Mathematics';

  const marksMap = useMemo(() => {
    const map = new Map<string, SubjectMarkRow>();
    for (const row of subjectMarks) {
      map.set(row.id, row);
    }
    return map;
  }, [subjectMarks]);

  const legacyMarkMap = useMemo(() => {
    const map = new Map<string, (typeof examMarks)[number]>();
    for (const r of examMarks) map.set(r.studentId, r);
    return map;
  }, [examMarks]);

  const visibleMarkRows: SubjectMarkRow[] = useMemo(() => {
    return scopedStudents.map((stu) => {
      const docId = makeSubjectMarkDocId(stu.id, year, term, activeSubject);
      const saved = marksMap.get(docId);
      const legacy = legacyMarkMap.get(stu.id);
      const draft = draftEdits[docId];

      const baseQuiz =
        saved?.quiz ??
        (activeSubject === 'Mathematics' && term === 'Term 2' && legacy ? legacy.quiz : 0);
      const baseMid =
        saved?.midterm ??
        (activeSubject === 'Mathematics' && term === 'Term 2' && legacy ? legacy.midterm : 0);
      const baseFinal =
        saved?.finalExam ??
        (activeSubject === 'Mathematics' && term === 'Term 2' && legacy ? legacy.finalExam : 0);

      const quiz = draft ? draft.quiz : baseQuiz;
      const midterm = draft ? draft.midterm : baseMid;
      const finalExam = draft ? draft.finalExam : baseFinal;
      const total = Math.min(100, Math.max(0, quiz + midterm + finalExam));

      return {
        id: docId,
        studentId: stu.id,
        studentName: stu.name,
        classId: stu.classId,
        grade: stu.grade,
        gradeSection: `${stu.grade} - ${stu.section}`,
        term,
        year,
        subject: activeSubject,
        quiz,
        midterm,
        finalExam,
        total,
        status: saved?.status || (legacy?.status as SubjectMarkRow['status']) || 'Draft',
        remarks: saved?.remarks || legacy?.remarks || 'Steady academic progress.',
        updatedByUid: saved?.updatedByUid || '',
      };
    });
  }, [scopedStudents, year, term, activeSubject, marksMap, legacyMarkMap, draftEdits]);

  const visibleSchedule = useMemo(() => {
    return examSchedule.filter(
      (ex) => effectiveClassFilter === 'ALL' || ex.classId === effectiveClassFilter
    );
  }, [examSchedule, effectiveClassFilter]);

  const selectedRow =
    visibleMarkRows.find((r) => r.studentId === selectedStudentObj?.id) || visibleMarkRows[0];

  const allPublished =
    visibleMarkRows.length > 0 && visibleMarkRows.every((r) => r.status === 'Published');

  const updateCellScore = (
    row: SubjectMarkRow,
    field: 'quiz' | 'midterm' | 'finalExam',
    rawValue: number
  ) => {
    if (!canEdit) return;
    const maxVal = field === 'quiz' ? 20 : field === 'midterm' ? 30 : 50;
    const clamped = Math.max(0, Math.min(maxVal, Number.isFinite(rawValue) ? rawValue : 0));
    setDraftEdits((prev) => ({
      ...prev,
      [row.id]: {
        quiz: field === 'quiz' ? clamped : prev[row.id]?.quiz ?? row.quiz,
        midterm: field === 'midterm' ? clamped : prev[row.id]?.midterm ?? row.midterm,
        finalExam: field === 'finalExam' ? clamped : prev[row.id]?.finalExam ?? row.finalExam,
      },
    }));
  };

  const handleSaveOrPublish = async (statusOverride: 'Draft' | 'Published') => {
    if (!canEdit || visibleMarkRows.length === 0) return;
    setSavingMarks(true);
    try {
      await saveSubjectMarks(visibleMarkRows, statusOverride);
      setDraftEdits((prev) => {
        const next = { ...prev };
        for (const r of visibleMarkRows) delete next[r.id];
        return next;
      });
    } catch {
      // SchoolContext toast reports error
    } finally {
      setSavingMarks(false);
    }
  };

  const getStudentTranscriptSubjects = (stuId: string, stuGrade: string) => {
    const stuLegacy = legacyMarkMap.get(stuId);
    const storedSubs = gradeSubjects
      .filter((gs) => gs.grade === stuGrade && gs.term === term)
      .sort((a, b) => a.order - b.order);
    const list = storedSubs.length > 0 ? storedSubs : getDefaultSubjectsForGradeTerm(stuGrade, term);

    return list.map((gs) => {
      const docId = makeSubjectMarkDocId(stuId, year, term, gs.name);
      const draft = draftEdits[docId];
      const saved = marksMap.get(docId);
      let quiz = draft?.quiz ?? saved?.quiz ?? 0;
      let midterm = draft?.midterm ?? saved?.midterm ?? 0;
      let finalExam = draft?.finalExam ?? saved?.finalExam ?? 0;
      let score = draft
        ? Math.min(100, quiz + midterm + finalExam)
        : saved?.total;

      if (score === undefined && term === 'Term 2' && stuLegacy) {
        if (gs.name === 'Mathematics') {
          quiz = stuLegacy.quiz;
          midterm = stuLegacy.midterm;
          finalExam = stuLegacy.finalExam;
          score = Math.min(100, quiz + midterm + finalExam);
        } else if (gs.name in stuLegacy.otherSubjects) {
          score = stuLegacy.otherSubjects[gs.name as keyof typeof stuLegacy.otherSubjects];
        }
      }
      return {
        name: gs.name,
        code: gs.code,
        quiz,
        midterm,
        finalExam,
        score: score ?? 0,
        hasEntry: Boolean(saved || draft || (term === 'Term 2' && stuLegacy)),
      };
    });
  };

  const selectedTranscript = selectedRow
    ? getStudentTranscriptSubjects(selectedRow.studentId, selectedRow.grade)
    : [];
  const selectedAvgPct = useMemo(() => {
    const scored = selectedTranscript.filter((t) => t.hasEntry && t.score > 0);
    if (scored.length === 0) return '0.0%';
    const sum = scored.reduce((a, b) => a + b.score, 0);
    return `${(sum / scored.length).toFixed(1)}%`;
  }, [selectedTranscript]);

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClassId = isTeacher && assignedClassId ? assignedClassId : newExamClassId;
    const targetClass = classes.find((c) => c.id === targetClassId);
    setSavingSchedule(true);
    try {
      await scheduleExam({
        classId: targetClassId,
        subject: newExamSubject,
        gradeSection: targetClass?.name || 'Grade 10 - A',
        dateGregorian: newExamDate,
        dateEthiopian: 'Ginbot 18, 2017 E.C.',
        timeSlot: '08:30 AM – 10:30 AM',
        room: newExamRoom,
        invigilator: newExamInvigilator,
      });
      setScheduleOpen(false);
    } catch {
      // toast reports error
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const name = (editingSub ? editingSub.name : newSubName).trim();
    const code = (editingSub ? editingSub.code : newSubCode).trim().toUpperCase();
    if (!name) {
      showToast('Enter a subject name.', 'error');
      return;
    }
    setSavingSub(true);
    try {
      await saveGradeSubject({
        ...(editingSub ? { id: editingSub.id, order: editingSub.order } : { order: subjectsForGradeTerm.length + 1 }),
        grade: activeGrade,
        term,
        name,
        code: code || name.slice(0, 4).toUpperCase(),
      });
      setNewSubName('');
      setNewSubCode('');
      setEditingSub(null);
      setSubject(name);
    } catch {
      // toast handles error
    } finally {
      setSavingSub(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              Exams &amp; Report Cards
            </h1>
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${POSITION_META[position].badgeClass}`}>
              {POSITION_META[position].label}
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75">
            {isTeacher
              ? `Assigned Class Only: ${assignedClass ? assignedClass.name : assignedClassId} · Shared live with Admin`
              : isParent
                ? 'Read-only exam scores and printable report cards for your registered children.'
                : 'Ethiopian curriculum subject marks out of 100%, synced live across Admin & Teachers.'}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setManageSubjectsOpen(true)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hover:bg-surface-container-low text-sm font-medium transition-all whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">menu_book</span>
              <span>Manage Subjects ({activeGrade})</span>
            </button>
          )}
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
          { id: 'marks', label: canEdit ? 'Marks Entry & Review' : 'Exam Results' },
          { id: 'schedule', label: `Exam Schedule (${visibleSchedule.length})` },
          { id: 'published', label: 'Report Cards' },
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
            <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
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
            <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Term</label>
            <select
              value={term}
              onChange={(e) => setTerm(e.target.value as AcademicTerm)}
              className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
            >
              {ALL_TERMS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Class</label>
            {isTeacher ? (
              <div className="h-10 px-3 rounded-lg border border-primary/30 bg-primary-fixed/30 text-on-primary-fixed text-sm font-semibold flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">lock</span>
                <span>{assignedClass ? assignedClass.name : assignedClassId}</span>
              </div>
            ) : (
              <select
                value={selectedClassFilter}
                onChange={(e) => setSelectedClassFilter(e.target.value)}
                className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
              >
                <option value="ALL">All Visible Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
              Subject ({activeGrade})
            </label>
            <select
              value={activeSubject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
            >
              {subjectsForGradeTerm.map((gs) => (
                <option key={gs.id} value={gs.name}>
                  {gs.name} ({gs.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
            {allPublished ? 'Published Results' : 'Draft / Editable'}
          </span>
        </div>
      </div>

      {activeTab === 'marks' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Marks Table */}
          <section className="no-print xl:col-span-7 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold">
                  {activeSubject} — {isTeacher && assignedClass ? assignedClass.name : activeGrade} ({term})
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Scores total out of 100% (Quiz 20 + Midterm 30 + Final 50). Click a row for full report card.
                </p>
              </div>
              <span className="text-xs font-medium text-on-surface-variant tabular-nums">
                {visibleMarkRows.length} Students
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-outline-variant dark:border-outline bg-surface-container-low/50 dark:bg-inverse-surface text-xs font-medium text-on-surface-variant">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-3 text-center">Quiz (20)</th>
                    <th className="py-3 px-3 text-center">Midterm (30)</th>
                    <th className="py-3 px-3 text-center">Final (50)</th>
                    <th className="py-3 px-3 text-center">Total / 100</th>
                    <th className="py-3 px-3 text-center">Grade</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant dark:divide-outline text-sm">
                  {visibleMarkRows.map((row) => {
                    const letter = getLetterGrade(row.total);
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
                          <div className="font-mono text-xs text-on-surface-variant">
                            {row.studentId} · {row.gradeSection}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            disabled={!canEdit}
                            value={row.quiz}
                            onChange={(e) => updateCellScore(row, 'quiz', Number(e.target.value))}
                            className="w-14 h-8 text-center rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
                          />
                        </td>
                        <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="number"
                            min={0}
                            max={30}
                            disabled={!canEdit}
                            value={row.midterm}
                            onChange={(e) => updateCellScore(row, 'midterm', Number(e.target.value))}
                            className="w-14 h-8 text-center rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
                          />
                        </td>
                        <td className="py-3 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="number"
                            min={0}
                            max={50}
                            disabled={!canEdit}
                            value={row.finalExam}
                            onChange={(e) => updateCellScore(row, 'finalExam', Number(e.target.value))}
                            className="w-14 h-8 text-center rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-sm"
                          />
                        </td>
                        <td className="py-3 px-3 text-center font-semibold text-primary dark:text-inverse-primary">
                          {row.total}%
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="inline-flex items-center justify-center w-8 h-7 rounded-lg bg-primary-fixed text-on-primary-fixed text-xs font-bold">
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
                  {visibleMarkRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-sm text-on-surface-variant">
                        No active students match your current filter scope.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {canEdit && visibleMarkRows.length > 0 && (
              <div className="px-6 py-4 bg-surface-container-low/40 dark:bg-inverse-surface border-t border-outline-variant dark:border-outline flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-on-surface-variant">
                  Shared live between Admin &amp; Teacher dashboards
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={savingMarks}
                    onClick={() => void handleSaveOrPublish('Draft')}
                    className="h-10 px-4 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background hover:bg-surface-container-low text-sm font-medium transition-all disabled:opacity-60"
                  >
                    {savingMarks ? 'Saving...' : 'Save Marks'}
                  </button>
                  <button
                    type="button"
                    disabled={savingMarks}
                    onClick={() => void handleSaveOrPublish('Published')}
                    className="h-10 px-4 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-medium transition-all disabled:opacity-60"
                  >
                    {savingMarks ? 'Saving...' : 'Publish Results'}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Right Printable Report Card Preview */}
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
                    <p className="text-xs text-on-surface-variant">
                      Jigjiga Campus · Official Academic Report
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold text-primary">{term}</div>
                  <div className="text-xs text-on-surface-variant">
                    {calendar === 'Ethiopian' ? '2017 E.C.' : year}
                  </div>
                </div>
              </div>

              <div className="my-4 p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant dark:border-outline">
                <div className="font-semibold text-sm">
                  {selectedRow.studentName} ({selectedRow.studentId}) · {selectedRow.gradeSection}
                </div>
              </div>

              <div className="space-y-1.5 tabular-nums">
                <div className="flex items-center justify-between py-2 border-b border-outline-variant text-xs font-medium text-on-surface-variant">
                  <span>Ethiopian Curriculum Subject</span>
                  <span>Score / 100</span>
                </div>
                {selectedTranscript.map((sub) => (
                  <div
                    key={sub.name}
                    className="flex items-center justify-between py-1.5 border-b border-outline-variant/50 text-sm"
                  >
                    <span className={sub.name === activeSubject ? 'font-semibold text-primary' : ''}>
                      {sub.name}
                    </span>
                    <span className={`font-semibold ${sub.name === activeSubject ? 'text-primary' : ''}`}>
                      {sub.hasEntry || sub.score > 0 ? `${sub.score}%` : '—'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 my-5 tabular-nums">
                <div className="p-3 rounded-lg bg-primary-fixed/40 border border-primary/20">
                  <div className="text-[11px] font-semibold text-on-primary-fixed-variant">
                    Overall Average
                  </div>
                  <div className="font-display text-xl font-bold text-primary mt-0.5">
                    {selectedAvgPct}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant">
                  <div className="text-[11px] font-semibold text-on-surface-variant">
                    {activeSubject} Grade
                  </div>
                  <div className="font-display text-xl font-bold mt-0.5">
                    {getLetterGrade(selectedRow.total)} ({selectedRow.total}%)
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-outline-variant space-y-4">
                <div>
                  <div className="text-xs font-medium text-on-surface-variant mb-1">
                    Principal &amp; Teacher Remarks
                  </div>
                  <p className="text-xs italic bg-surface-container-low/50 p-3 rounded-lg border border-outline-variant">
                    "{selectedRow.remarks}"
                  </p>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}

      {activeTab === 'schedule' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">{term} Examination Schedule</h2>
            <span className="text-xs text-on-surface-variant">Jigjiga Campus Halls</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant text-xs font-medium">
                  <th className="py-3 px-4">Exam ID</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Time &amp; Room</th>
                  <th className="py-3 px-4">Invigilator</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 text-sm">
                {visibleSchedule.map((ex) => (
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
          {visibleMarkRows.map((row) => {
            const subs = getStudentTranscriptSubjects(row.studentId, row.grade);
            const scored = subs.filter((t) => t.hasEntry && t.score > 0);
            const avgPct =
              scored.length > 0
                ? `${(scored.reduce((a, b) => a + b.score, 0) / scored.length).toFixed(1)}%`
                : `${row.total}%`;
            return (
              <div
                key={row.studentId}
                className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-display text-base font-semibold">{row.studentName}</h3>
                    <p className="text-xs text-on-surface-variant font-mono">
                      {row.studentId} · {row.gradeSection}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold">
                    {row.status}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-surface-container-low dark:bg-inverse-surface">
                    <div className="text-on-surface-variant">Term Average</div>
                    <div className="font-bold text-base text-primary">{avgPct}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-surface-container-low dark:bg-inverse-surface">
                    <div className="text-on-surface-variant">{activeSubject}</div>
                    <div className="font-bold text-base">{row.total}%</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStudentId(row.studentId);
                    setActiveTab('marks');
                  }}
                  className="w-full py-2 rounded-lg border border-outline-variant text-xs font-semibold hover:bg-surface-container-low"
                >
                  Open Printable Transcript
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* Admin Manage Ethiopian Curriculum Subjects Modal */}
      {manageSubjectsOpen && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4"
        >
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl w-full max-w-lg p-6 space-y-4 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold">
                  Subjects for {activeGrade} ({term})
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Pre-filled from Ethiopian curriculum. Add, edit, or remove subjects.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setManageSubjectsOpen(false);
                  setEditingSub(null);
                }}
                className="p-1 rounded-lg hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end" onSubmit={handleSaveSubject}>
              <div>
                <label className="block text-xs font-medium mb-1">
                  {editingSub ? 'Edit Name *' : 'Subject Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={editingSub ? editingSub.name : newSubName}
                  onChange={(e) =>
                    editingSub
                      ? setEditingSub({ ...editingSub, name: e.target.value })
                      : setNewSubName(e.target.value)
                  }
                  placeholder="e.g., Civics"
                  className="w-full h-9 px-3 rounded-lg border border-outline-variant bg-surface text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Code</label>
                <input
                  type="text"
                  value={editingSub ? editingSub.code : newSubCode}
                  onChange={(e) =>
                    editingSub
                      ? setEditingSub({ ...editingSub, code: e.target.value })
                      : setNewSubCode(e.target.value)
                  }
                  placeholder="CIV"
                  className="w-full h-9 px-3 rounded-lg border border-outline-variant bg-surface text-sm font-mono uppercase"
                />
              </div>
              <button
                type="submit"
                disabled={savingSub}
                className="h-9 px-3 rounded-lg bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary disabled:opacity-60"
              >
                {savingSub ? 'Saving...' : editingSub ? 'Update' : 'Add Subject'}
              </button>
            </form>

            <div className="divide-y divide-outline-variant/60 border border-outline-variant rounded-lg">
              {subjectsForGradeTerm.map((gs) => (
                <div key={gs.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-medium">{gs.name}</span>{' '}
                    <span className="font-mono text-xs text-on-surface-variant">({gs.code})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingSub(gs)}
                      className="px-2 py-1 rounded border border-outline-variant text-xs text-primary"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeGradeSubject(gs.id)}
                      className="px-2 py-1 rounded border border-error/40 text-xs text-error"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Schedule Exam Modal */}
      {scheduleOpen && canEdit && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4"
        >
          <div className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl">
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
              {!isTeacher && (
                <div>
                  <label className="block text-xs font-medium mb-1">Class</label>
                  <select
                    value={newExamClassId}
                    onChange={(e) => setNewExamClassId(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant bg-surface text-sm"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={newExamSubject}
                  onChange={(e) => setNewExamSubject(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant bg-surface text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Date</label>
                <input
                  type="text"
                  required
                  value={newExamDate}
                  onChange={(e) => setNewExamDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant bg-surface text-sm"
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
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant bg-surface text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Invigilator</label>
                  <input
                    type="text"
                    required
                    value={newExamInvigilator}
                    onChange={(e) => setNewExamInvigilator(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant bg-surface text-sm"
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
                  disabled={savingSchedule}
                  className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium disabled:opacity-60"
                >
                  {savingSchedule ? 'Saving...' : 'Save Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
