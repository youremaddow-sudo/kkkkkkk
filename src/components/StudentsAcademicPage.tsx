import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ASSETS } from '../data/seedData';
import { PaymentStatus, StudentRecord } from '../types/school';

type SetupTab = 'directory' | 'years' | 'grades' | 'timetable';

const COUNTRY_CODES = [
  { value: '+251', label: '+251 (ET)' },
  { value: '+252', label: '+252 (SO)' },
  { value: '+254', label: '+254 (KE)' },
  { value: '+971', label: '+971 (AE)' },
  { value: '+1', label: '+1 (US)' },
  { value: '+44', label: '+44 (UK)' },
];

export default function StudentsAcademicPage() {
  const {
    students,
    globalSearch,
    calendar,
    addStudent,
    updateStudentContacts,
    showToast,
  } = useSchool();

  const [activeTab, setActiveTab] = useState<SetupTab>('directory');
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [shiftFilter, setShiftFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [selectedId, setSelectedId] = useState<string>(students[0]?.id || 'FS-2025-0104');

  const [editContactOpen, setEditContactOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);

  // Edit contact form states
  const [editStudentCode, setEditStudentCode] = useState('+251');
  const [editStudentPhone, setEditStudentPhone] = useState('');
  const [editFatherName, setEditFatherName] = useState('');
  const [editFatherCode, setEditFatherCode] = useState('+251');
  const [editFatherPhone, setEditFatherPhone] = useState('');
  const [editMotherCode, setEditMotherCode] = useState('+251');
  const [editMotherPhone, setEditMotherPhone] = useState('');
  const [editWhatsappCode, setEditWhatsappCode] = useState('+251');
  const [editWhatsappPhone, setEditWhatsappPhone] = useState('');

  // Add student modal form states
  const [newName, setNewName] = useState('');
  const [newGrade, setNewGrade] = useState('Grade 10');
  const [newSection, setNewSection] = useState('A');
  const [newShift, setNewShift] = useState<'Morning' | 'Afternoon'>('Morning');
  const [newFatherName, setNewFatherName] = useState('');
  const [newFatherPhone, setNewFatherPhone] = useState('+251 91 555 0300');
  const [newFeeStatus, setNewFeeStatus] = useState<PaymentStatus>('Paid');

  // Academic years interactive state
  const [activeTerm, setActiveTerm] = useState<'Term 1' | 'Term 2' | 'Term 3'>('Term 2');

  const combinedQuery = (search || globalSearch).trim().toLowerCase();

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (
        combinedQuery &&
        !s.name.toLowerCase().includes(combinedQuery) &&
        !s.id.toLowerCase().includes(combinedQuery) &&
        !s.fatherName.toLowerCase().includes(combinedQuery)
      ) {
        return false;
      }
      if (gradeFilter && s.grade !== gradeFilter) return false;
      if (sectionFilter && s.section !== sectionFilter) return false;
      if (shiftFilter && s.shift !== shiftFilter) return false;
      if (statusFilter && s.status !== statusFilter) return false;
      if (paymentFilter && s.feeStatus !== paymentFilter) return false;
      return true;
    });
  }, [students, combinedQuery, gradeFilter, sectionFilter, shiftFilter, statusFilter, paymentFilter]);

  const selectedStudent: StudentRecord =
    students.find((s) => s.id === selectedId) || filteredStudents[0] || students[0];

  const stripCode = (num?: string) => {
    if (!num) return { code: '+251', local: '' };
    const matched = COUNTRY_CODES.find((c) => num.startsWith(c.value));
    if (matched) {
      return { code: matched.value, local: num.slice(matched.value.length).trim() };
    }
    return { code: '+251', local: num };
  };

  const openEditContacts = (student: StudentRecord) => {
    const sp = stripCode(student.studentPhone);
    const fp = stripCode(student.fatherPhone);
    const mp = stripCode(student.motherPhone);
    const wp = stripCode(student.whatsappNumber);
    setEditStudentCode(sp.code);
    setEditStudentPhone(sp.local);
    setEditFatherName(student.fatherName);
    setEditFatherCode(fp.code);
    setEditFatherPhone(fp.local);
    setEditMotherCode(mp.code);
    setEditMotherPhone(mp.local);
    setEditWhatsappCode(wp.code);
    setEditWhatsappPhone(wp.local);
    setEditContactOpen(true);
  };

  const handleSaveContacts = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    updateStudentContacts(selectedStudent.id, {
      studentPhone: editStudentPhone.trim() ? `${editStudentCode} ${editStudentPhone.trim()}` : '',
      fatherName: editFatherName.trim() || selectedStudent.fatherName,
      fatherPhone: `${editFatherCode} ${editFatherPhone.trim()}`,
      motherName: selectedStudent.motherName,
      motherPhone: `${editMotherCode} ${editMotherPhone.trim()}`,
      whatsappNumber: `${editWhatsappCode} ${editWhatsappPhone.trim()}`,
    });
    setEditContactOpen(false);
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = `FS-2025-0${230 + students.length}`;
    const totalBilledEtb = 4500;
    const paidEtb = newFeeStatus === 'Paid' ? 4500 : newFeeStatus === 'Partially Paid' ? 2250 : 0;
    addStudent({
      id,
      name: newName.trim(),
      grade: newGrade,
      section: newSection,
      shift: newShift,
      status: 'Active',
      attendanceRate: 97,
      feeStatus: newFeeStatus,
      totalBilledEtb,
      paidEtb,
      lastPaymentDate: paidEtb > 0 ? 'May 14, 2025' : '—',
      lastPaymentDateEth: paidEtb > 0 ? 'Ginbot 6, 2017' : '—',
      fatherName: newFatherName.trim() || 'Guardian',
      fatherPhone: newFatherPhone.trim(),
      motherName: 'Mother / Guardian',
      motherPhone: newFatherPhone.trim(),
      whatsappNumber: newFatherPhone.trim(),
    });
    setSelectedId(id);
    setNewName('');
    setNewFatherName('');
    setAddStudentOpen(false);
  };

  const exportCsv = () => {
    const rows = [
      ['ID', 'Name', 'Grade', 'Section', 'Shift', 'Attendance', 'Fee Status', 'Guardian', 'Phone'],
      ...filteredStudents.map((s) => [
        s.id,
        s.name,
        s.grade,
        s.section,
        s.shift,
        `${s.attendanceRate}%`,
        s.feeStatus,
        s.fatherName,
        s.fatherPhone,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fatuga_students_directory.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredStudents.length} student records to CSV.`);
  };

  const cleanWaDigits = (phone: string) => phone.replace(/[^0-9]/g, '');

  return (
    <div className="space-y-6">
      {/* Page Header & Top Sub-Navigation Tabs */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
              Students &amp; Academic Setup
            </h1>
            <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75 mt-1">
              Manage student records, academic terms, class sections, and subject timetables for Jigjiga Campus.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-on-surface dark:text-inverse-on-surface text-sm font-medium hover:bg-surface-container-low dark:hover:bg-inverse-surface transition-all whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setAddStudentOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary transition-all active:scale-95 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">person_add</span>
              <span>Add Student</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="border-b border-outline-variant dark:border-outline flex items-center gap-6 overflow-x-auto">
          {[
            { id: 'directory', label: 'Student Directory' },
            { id: 'years', label: 'Academic Years & Terms' },
            { id: 'grades', label: 'Grades & Sections' },
            { id: 'timetable', label: 'Subjects & Timetable' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as SetupTab)}
                className={`pb-3 border-b-2 text-sm whitespace-nowrap transition-colors ${
                  active
                    ? 'border-primary dark:border-inverse-primary text-primary dark:text-inverse-primary font-bold'
                    : 'border-transparent text-on-surface-variant dark:text-inverse-on-surface/70 hover:text-primary font-medium'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'directory' && (
        <>
          {/* Filter Bar */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:grid-cols-6">
              <div className="relative lg:col-span-1">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by name or ID..."
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
              </div>

              <select
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
                className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              >
                <option value="">All Grades</option>
                {['Grade 4', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>

              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              >
                <option value="">All Sections</option>
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
              </select>

              <select
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value)}
                className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              >
                <option value="">All Shifts</option>
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              >
                <option value="">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Transferred">Transferred</option>
              </select>

              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              >
                <option value="">All Payment Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Partially Paid">Partially Paid</option>
                <option value="Unpaid">Unpaid</option>
              </select>
            </div>
          </section>

          {/* Main Asymmetric Grid: Table (8 cols) + Profile Summary Card (4 cols) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Student Directory Data Table */}
            <div className="xl:col-span-8 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-on-surface dark:text-inverse-on-surface">
                  Enrolled Students{' '}
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/70 text-xs font-normal ml-1 tabular-nums">
                    ({filteredStudents.length} of {(1240 + students.length).toLocaleString()})
                  </span>
                </h2>
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/70 uppercase tracking-wider">
                  Academic Year {calendar === 'Ethiopian' ? '2017 E.C.' : '2024/25'}
                </span>
              </div>

              {filteredStudents.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75">
                    No students match your current filter criteria.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setGradeFilter('');
                      setSectionFilter('');
                      setShiftFilter('');
                      setStatusFilter('');
                      setPaymentFilter('');
                    }}
                    className="px-4 py-2 rounded-lg border border-outline-variant text-xs font-medium hover:bg-surface-container-low"
                  >
                    Clear All Filters
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse tabular-nums">
                    <thead>
                      <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Family / Parent</th>
                        <th className="py-3 px-4">Grade &amp; Sec</th>
                        <th className="py-3 px-4">Shift</th>
                        <th className="py-3 px-4">Attendance</th>
                        <th className="py-3 px-4">Fee Status (ETB)</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/60 dark:divide-outline/60 text-sm">
                      {filteredStudents.map((student) => {
                        const isSelected = selectedStudent?.id === student.id;
                        const balance = Math.max(0, student.totalBilledEtb - student.paidEtb);
                        return (
                          <tr
                            key={student.id}
                            onClick={() => setSelectedId(student.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-primary-fixed/20 dark:bg-primary-container/25'
                                : 'hover:bg-surface-container-low dark:hover:bg-inverse-surface/60'
                            }`}
                          >
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-on-surface dark:text-inverse-on-surface">
                                {student.name}
                              </div>
                              <div className="font-mono text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                                {student.id}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="text-primary dark:text-inverse-primary font-medium">
                                {student.fatherName}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {student.grade} - {student.section}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                  student.shift === 'Morning'
                                    ? 'bg-surface-container dark:bg-inverse-surface text-on-surface dark:text-inverse-on-surface'
                                    : 'bg-secondary-fixed text-on-secondary-fixed'
                                }`}
                              >
                                {student.shift}
                              </span>
                            </td>
                            <td
                              className={`py-3.5 px-4 font-semibold ${
                                student.attendanceRate >= 90
                                  ? 'text-primary dark:text-inverse-primary'
                                  : student.attendanceRate >= 80
                                    ? 'text-secondary dark:text-secondary-fixed-dim'
                                    : 'text-error'
                              }`}
                            >
                              {student.attendanceRate}%
                            </td>
                            <td className="py-3.5 px-4">
                              {student.feeStatus === 'Paid' && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary-fixed text-on-primary-fixed whitespace-nowrap">
                                  Paid ({student.paidEtb.toLocaleString()} ETB)
                                </span>
                              )}
                              {student.feeStatus === 'Partially Paid' && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-secondary-fixed text-on-secondary-fixed whitespace-nowrap">
                                  Partially Paid ({balance.toLocaleString()} ETB due)
                                </span>
                              )}
                              {student.feeStatus === 'Unpaid' && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-error-container text-on-error-container whitespace-nowrap">
                                  Unpaid ({balance.toLocaleString()} ETB due)
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                              <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                                <a
                                  href={`tel:${student.fatherPhone.replace(/\s+/g, '')}`}
                                  title="Call Guardian"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-outline-variant/60 dark:border-outline text-on-surface dark:text-inverse-on-surface hover:bg-surface-container-low text-[11px] font-medium"
                                >
                                  <span className="material-symbols-outlined text-[14px]">call</span>
                                  <span>Call</span>
                                </a>
                                <a
                                  href={`https://wa.me/${cleanWaDigits(student.whatsappNumber)}?text=${encodeURIComponent(
                                    `Hello ${student.fatherName}, regarding ${student.name} (${student.id}) at Fatuga School.`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="WhatsApp Guardian"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary-fixed/60 text-on-primary-fixed hover:bg-primary-fixed text-[11px] font-medium"
                                >
                                  <span className="material-symbols-outlined text-[14px]">chat</span>
                                  <span>WhatsApp</span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => setSelectedId(student.id)}
                                  className="text-primary dark:text-inverse-primary hover:underline text-xs font-semibold ml-1"
                                >
                                  View Profile
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Right-Side Student Profile Summary Card */}
            {selectedStudent && (
              <aside className="xl:col-span-4 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <img
                      alt={selectedStudent.name}
                      className="w-14 h-14 rounded-full object-cover border-2 border-primary-fixed"
                      src={ASSETS.studentAvatar}
                    />
                    <div>
                      <h3 className="font-display text-lg font-semibold text-on-surface dark:text-inverse-on-surface">
                        {selectedStudent.name}
                      </h3>
                      <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                        ID: {selectedStudent.id} · {selectedStudent.grade} - {selectedStudent.section}
                      </p>
                      <span className="inline-flex items-center mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary-fixed text-on-primary-fixed">
                        {selectedStudent.status} Student
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditContacts(selectedStudent)}
                    title="Edit Student Numbers"
                    className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low dark:hover:bg-inverse-surface"
                  >
                    <span className="material-symbols-outlined text-[20px]">edit</span>
                  </button>
                </div>

                {/* Family & Guardian Links */}
                <div className="space-y-3 pt-4 border-t border-outline-variant/60 dark:border-outline/60">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 uppercase tracking-wider">
                      Family &amp; Guardian Links
                    </h4>
                    <button
                      type="button"
                      onClick={() => openEditContacts(selectedStudent)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-outline-variant/60 dark:border-outline bg-surface-container-low dark:bg-inverse-surface text-primary dark:text-inverse-primary hover:bg-surface-container text-[11px] font-semibold transition-colors"
                    >
                      <span className="material-symbols-outlined text-[14px]">edit</span>
                      <span>Edit Numbers</span>
                    </button>
                  </div>

                  <div className="bg-surface-container-low dark:bg-inverse-surface rounded-lg p-3 space-y-2 tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75">
                        Student Phone (Optional)
                      </span>
                      <span className="text-xs font-medium text-on-surface dark:text-inverse-on-surface">
                        {selectedStudent.studentPhone || 'Not set'}
                      </span>
                    </div>

                    <div className="pt-1.5 border-t border-outline-variant/40 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{selectedStudent.fatherName}</span>
                        <span className="text-[11px] text-primary dark:text-inverse-primary font-medium">
                          Father (Primary)
                        </span>
                      </div>
                      <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px]">call</span>
                        <span>{selectedStudent.fatherPhone}</span>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-outline-variant/40 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{selectedStudent.motherName}</span>
                        <span className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75">
                          Mother / Guardian
                        </span>
                      </div>
                      <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px]">call</span>
                        <span>{selectedStudent.motherPhone}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1.5 border-t border-outline-variant/40">
                      <span className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75">
                        WhatsApp Number
                      </span>
                      <span className="text-xs font-medium">{selectedStudent.whatsappNumber}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href={`tel:${selectedStudent.fatherPhone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-inverse-surface text-on-surface dark:text-inverse-on-surface text-xs font-semibold hover:bg-surface-container-low transition-colors"
                    >
                      <span className="material-symbols-outlined text-[18px]">call</span>
                      <span>Call</span>
                    </a>
                    <a
                      href={`https://wa.me/${cleanWaDigits(selectedStudent.whatsappNumber)}?text=${encodeURIComponent(
                        `Hello ${selectedStudent.fatherName}, regarding ${selectedStudent.name} (${selectedStudent.id}).`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary transition-colors"
                    >
                      <span className="material-symbols-outlined text-[18px]">chat</span>
                      <span>WhatsApp</span>
                    </a>
                  </div>

                  <p className="flex items-center gap-1.5 text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75 pt-1">
                    <span className="material-symbols-outlined text-[15px]">lock</span>
                    <span>Visible to Admin, Cashier (fees) &amp; Assigned Teacher only</span>
                  </p>
                </div>

                {/* Academic History */}
                <div className="space-y-3 pt-4 border-t border-outline-variant/60 dark:border-outline/60 tabular-nums">
                  <h4 className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 uppercase tracking-wider">
                    Academic History
                  </h4>
                  <div className="space-y-2.5">
                    {selectedStudent.academicHistory.map((item, idx) => (
                      <div key={item.year} className="flex items-center justify-between text-xs">
                        <span
                          className={
                            idx === 0
                              ? 'font-medium text-on-surface dark:text-inverse-on-surface'
                              : 'text-on-surface-variant dark:text-inverse-on-surface/75'
                          }
                        >
                          {item.year} ({item.classLabel})
                        </span>
                        <span
                          className={`font-semibold ${
                            idx === 0 ? 'text-primary dark:text-inverse-primary' : ''
                          }`}
                        >
                          Avg: {item.avg}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Transfer & Withdrawal History Log */}
                <div className="space-y-3 pt-4 border-t border-outline-variant/60 dark:border-outline/60">
                  <h4 className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 uppercase tracking-wider">
                    Transfer &amp; Withdrawal Log
                  </h4>
                  <div className="space-y-3">
                    {selectedStudent.transferLog.map((log) => (
                      <div key={log.title} className="flex items-start gap-2.5">
                        <span
                          className={`material-symbols-outlined text-[18px] mt-0.5 ${
                            log.icon === 'check_circle'
                              ? 'text-primary dark:text-inverse-primary'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          {log.icon}
                        </span>
                        <div>
                          <p className="text-xs font-medium text-on-surface dark:text-inverse-on-surface">
                            {log.title}
                          </p>
                          <p className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75">
                            {log.date}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </aside>
            )}
          </div>
        </>
      )}

      {activeTab === 'years' && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(
            [
              {
                term: 'Term 1' as const,
                gre: 'Sep 12, 2024 – Dec 20, 2024',
                eth: 'Meskerem 2 – Tahsas 11, 2017 E.C.',
                status: 'Closed · Transcripts Finalized',
              },
              {
                term: 'Term 2' as const,
                gre: 'Jan 06, 2025 – May 30, 2025',
                eth: 'Tahsas 28 – Ginbot 22, 2017 E.C.',
                status: 'Active Academic Term',
              },
              {
                term: 'Term 3' as const,
                gre: 'Jun 09, 2025 – Aug 15, 2025',
                eth: 'Sene 2 – Nehase 9, 2017 E.C.',
                status: 'Upcoming Registration',
              },
            ] as const
          ).map((item) => {
            const isSelected = activeTerm === item.term;
            return (
              <div
                key={item.term}
                className={`rounded-xl border p-6 bg-surface-container-lowest dark:bg-on-background space-y-4 ${
                  isSelected
                    ? 'border-primary-container dark:border-inverse-primary'
                    : 'border-outline-variant dark:border-outline'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-semibold">
                    2024/25 · {item.term}
                  </h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      isSelected
                        ? 'bg-primary-fixed text-on-primary-fixed'
                        : 'bg-surface-container-low dark:bg-inverse-surface text-on-surface-variant dark:text-inverse-on-surface'
                    }`}
                  >
                    {isSelected ? 'Selected Active' : 'Archive / Planned'}
                  </span>
                </div>
                <div className="text-xs space-y-1 text-on-surface-variant dark:text-inverse-on-surface/80">
                  <div>
                    <strong>Gregorian:</strong> {item.gre}
                  </div>
                  <div>
                    <strong>Ethiopian:</strong> {item.eth}
                  </div>
                  <div>
                    <strong>Status:</strong> {item.status}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTerm(item.term);
                    showToast(`Active campus term switched to ${item.term}.`);
                  }}
                  className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-primary-container text-on-primary'
                      : 'border border-outline-variant dark:border-outline hover:bg-surface-container-low dark:hover:bg-inverse-surface'
                  }`}
                >
                  {isSelected ? 'Current Active Term' : `Set ${item.term} Active`}
                </button>
              </div>
            );
          })}
        </section>
      )}

      {activeTab === 'grades' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Grades &amp; Sections Capacity</h2>
            <span className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
              Jigjiga Campus · 34 Active Sections
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                  <th className="py-3 px-4">Grade Level</th>
                  <th className="py-3 px-4">Sections</th>
                  <th className="py-3 px-4">Primary Shift</th>
                  <th className="py-3 px-4">Enrolled / Capacity</th>
                  <th className="py-3 px-4">Lead Coordinator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 dark:divide-outline/60 text-sm">
                {[
                  { grade: 'KG 1 – KG 3', sec: 'A, B, C', shift: 'Morning', cap: '220 / 240', lead: 'Ms. Sahra Ibrahim' },
                  { grade: 'Grade 1 – 4', sec: 'A, B, C', shift: 'Morning', cap: '360 / 380', lead: 'Mr. Farah Warsame' },
                  { grade: 'Grade 5 – 8', sec: 'A, B, C', shift: 'Morning & Afternoon', cap: '360 / 390', lead: 'Ms. Halima Nur' },
                  { grade: 'Grade 9 – 10', sec: 'A, B', shift: 'Morning & Afternoon', cap: '164 / 180', lead: 'Ustaz Hassan' },
                  { grade: 'Grade 11 – 12', sec: 'A, B', shift: 'Morning', cap: '144 / 160', lead: 'Dr. Abdiwali Ali' },
                ].map((row) => (
                  <tr key={row.grade} className="hover:bg-surface-container-low/50 dark:hover:bg-inverse-surface/40">
                    <td className="py-3.5 px-4 font-semibold">{row.grade}</td>
                    <td className="py-3.5 px-4">Sections {row.sec}</td>
                    <td className="py-3.5 px-4">{row.shift}</td>
                    <td className="py-3.5 px-4 font-medium text-primary dark:text-inverse-primary">{row.cap}</td>
                    <td className="py-3.5 px-4">{row.lead}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'timetable' && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold">Grade 10 - A Weekly Timetable</h2>
              <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                Morning Shift (08:00 AM – 01:00 PM) · Trilingual Curriculum
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-xs font-semibold">
              Term 2 · 2024/25
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Monday</th>
                  <th className="py-3 px-4">Tuesday</th>
                  <th className="py-3 px-4">Wednesday</th>
                  <th className="py-3 px-4">Thursday</th>
                  <th className="py-3 px-4">Friday</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 dark:divide-outline/60 text-sm">
                {[
                  { time: '08:00 – 08:50', mon: 'Mathematics', tue: 'Physics', wed: 'Mathematics', thu: 'English', fri: 'Arabic' },
                  { time: '09:00 – 09:50', mon: 'English', tue: 'Mathematics', wed: 'Somali', thu: 'Physics', fri: 'Mathematics' },
                  { time: '10:15 – 11:05', mon: 'Physics', tue: 'Arabic', wed: 'Chemistry', thu: 'Somali', fri: 'Civics' },
                  { time: '11:15 – 12:05', mon: 'Somali', tue: 'English', wed: 'Arabic', thu: 'Biology', fri: 'English' },
                ].map((slot) => (
                  <tr key={slot.time}>
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-primary dark:text-inverse-primary whitespace-nowrap">
                      {slot.time}
                    </td>
                    <td className="py-3.5 px-4">{slot.mon}</td>
                    <td className="py-3.5 px-4">{slot.tue}</td>
                    <td className="py-3.5 px-4">{slot.wed}</td>
                    <td className="py-3.5 px-4">{slot.thu}</td>
                    <td className="py-3.5 px-4">{slot.fri}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Edit Student Contact Numbers Modal */}
      {editContactOpen && selectedStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="editContactModalTitle"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-start justify-between gap-4 bg-surface-container-low/50 dark:bg-inverse-surface">
              <div>
                <h3 id="editContactModalTitle" className="font-display text-lg font-semibold">
                  Edit Student Contact Numbers
                </h3>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 mt-0.5">
                  {selectedStudent.name} · {selectedStudent.id}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditContactOpen(false)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form className="p-6 space-y-4" onSubmit={handleSaveContacts}>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">Student Phone (Optional)</label>
                <div className="flex gap-2">
                  <select
                    value={editStudentCode}
                    onChange={(e) => setEditStudentCode(e.target.value)}
                    className="h-10 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    value={editStudentPhone}
                    onChange={(e) => setEditStudentPhone(e.target.value)}
                    placeholder="91 555 0104"
                    className="flex-1 h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">Father Name &amp; Phone</label>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={editFatherName}
                    onChange={(e) => setEditFatherName(e.target.value)}
                    placeholder="Father's full name"
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                  <div className="flex gap-2">
                    <select
                      value={editFatherCode}
                      onChange={(e) => setEditFatherCode(e.target.value)}
                      className="h-10 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      value={editFatherPhone}
                      onChange={(e) => setEditFatherPhone(e.target.value)}
                      placeholder="91 555 0142"
                      className="flex-1 h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">Mother / Guardian Phone</label>
                <div className="flex gap-2">
                  <select
                    value={editMotherCode}
                    onChange={(e) => setEditMotherCode(e.target.value)}
                    className="h-10 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    value={editMotherPhone}
                    onChange={(e) => setEditMotherPhone(e.target.value)}
                    placeholder="91 555 0188"
                    className="flex-1 h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">WhatsApp Number</label>
                <div className="flex gap-2">
                  <select
                    value={editWhatsappCode}
                    onChange={(e) => setEditWhatsappCode(e.target.value)}
                    className="h-10 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    value={editWhatsappPhone}
                    onChange={(e) => setEditWhatsappPhone(e.target.value)}
                    placeholder="91 555 0142"
                    className="flex-1 h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                </div>
                <p className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/70">
                  Used for wa.me/ receipt &amp; fee reminders
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1 text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75">
                <span className="material-symbols-outlined text-[16px] text-secondary dark:text-secondary-fixed-dim">
                  lock
                </span>
                <span>Visible only to Admin, Cashier (fees), and assigned Teacher.</span>
              </div>

              <div className="pt-4 border-t border-outline-variant/60 dark:border-outline flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditContactOpen(false)}
                  className="px-4 py-2 rounded-lg border border-outline-variant dark:border-outline text-sm font-medium hover:bg-surface-container-low"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary"
                >
                  Save Contact Numbers
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Student Modal */}
      {addStudentOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between bg-surface-container-low/50 dark:bg-inverse-surface">
              <h3 className="font-display text-lg font-semibold">Enroll New Student</h3>
              <button
                type="button"
                onClick={() => setAddStudentOpen(false)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form className="p-6 space-y-4" onSubmit={handleAddStudent}>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Student Full Name *</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Mustafe Ahmed Ali"
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Grade</label>
                  <select
                    value={newGrade}
                    onChange={(e) => setNewGrade(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    {['Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Section</label>
                  <select
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Shift</label>
                  <select
                    value={newShift}
                    onChange={(e) => setNewShift(e.target.value as 'Morning' | 'Afternoon')}
                    className="w-full h-10 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Father / Guardian Name</label>
                  <input
                    type="text"
                    required
                    value={newFatherName}
                    onChange={(e) => setNewFatherName(e.target.value)}
                    placeholder="e.g., Ahmed Ali"
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Guardian Phone</label>
                  <input
                    type="tel"
                    required
                    value={newFatherPhone}
                    onChange={(e) => setNewFatherPhone(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Initial Fee Status</label>
                <select
                  value={newFeeStatus}
                  onChange={(e) => setNewFeeStatus(e.target.value as PaymentStatus)}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                >
                  <option value="Paid">Paid (4,500 ETB)</option>
                  <option value="Partially Paid">Partially Paid (2,250 ETB)</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </div>
              <div className="pt-3 border-t border-outline-variant/60 dark:border-outline flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setAddStudentOpen(false)}
                  className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary"
                >
                  Enroll Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
