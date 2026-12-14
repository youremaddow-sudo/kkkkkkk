import React, { useMemo, useState } from 'react';
import { useSchool } from '../context/SchoolContext';
import { ALL_GRADES, ALL_TERMS, getDefaultSubjectsForGradeTerm } from '../data/ethiopianCurriculum';
import { ASSETS, POSITION_META } from '../data/seedData';
import { isValidGmailOrEmail, normalizeEmail } from '../services/firestoreSchoolService';
import { AcademicTerm, GradeSubject, SchoolClass, StudentRecord, TeacherRecord } from '../types/school';

type SetupTab = 'directory' | 'classes' | 'staff' | 'years' | 'timetable';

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
    position,
    assignedClassId,
    userAccount,
    classes,
    students,
    campusUsers,
    staffInvites,
    teachers,
    gradeSubjects,
    globalSearch,
    calendar,
    addStudent,
    resetStudentCredentials,
    archiveStudent,
    restoreStudent,
    updateStudentContacts,
    createOrUpdateClass,
    inviteStaffMember,
    deleteStaffInvite,
    saveTeacher,
    toggleTeacherStatus,
    assignUserPosition,
    saveGradeSubject,
    removeGradeSubject,
    showToast,
  } = useSchool();

  const isAdmin = position === 'admin';
  const isTeacher = position === 'teacher';
  const canManageStudents = isAdmin || (isTeacher && Boolean(assignedClassId));
  const meta = POSITION_META[position];
  const assignedClass = classes.find((c) => c.id === assignedClassId);

  const [showArchived, setShowArchived] = useState(false);

  const scopedStudents = useMemo(() => {
    if (isTeacher && assignedClassId) {
      return students.filter((s) => s.classId === assignedClassId);
    }
    return students;
  }, [students, isTeacher, assignedClassId]);

  const archivedCount = useMemo(
    () => scopedStudents.filter((s) => Boolean(s.archived)).length,
    [scopedStudents]
  );

  const visibleScopeStudents = useMemo(() => {
    return scopedStudents.filter((s) => (isAdmin && showArchived ? Boolean(s.archived) : !s.archived));
  }, [scopedStudents, isAdmin, showArchived]);

  const [activeTab, setActiveTab] = useState<SetupTab>('directory');
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [shiftFilter, setShiftFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedId, setSelectedId] = useState<string>(visibleScopeStudents[0]?.id || '');

  const [editContactOpen, setEditContactOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [archiveConfirmTarget, setArchiveConfirmTarget] = useState<StudentRecord | null>(null);
  const [savingStudent, setSavingStudent] = useState(false);
  const [savingContacts, setSavingContacts] = useState(false);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Edit contact & email form states
  const [editStudentCode, setEditStudentCode] = useState('+251');
  const [editStudentPhone, setEditStudentPhone] = useState('');
  const [editContactEmail, setEditContactEmail] = useState('');
  const [editFatherName, setEditFatherName] = useState('');
  const [editFatherCode, setEditFatherCode] = useState('+251');
  const [editFatherPhone, setEditFatherPhone] = useState('');
  const [editMotherCode, setEditMotherCode] = useState('+251');
  const [editMotherPhone, setEditMotherPhone] = useState('');
  const [editWhatsappCode, setEditWhatsappCode] = useState('+251');
  const [editWhatsappPhone, setEditWhatsappPhone] = useState('');
  const [editParentGmail, setEditParentGmail] = useState('');

  // Add student modal form states (NO fee fields — fee data is separate)
  const [newName, setNewName] = useState('');
  const [newClassId, setNewClassId] = useState(assignedClassId || classes[0]?.id || '');
  const [newFatherName, setNewFatherName] = useState('');
  const [newFatherPhone, setNewFatherPhone] = useState('+251 91 555 0300');
  const [newContactEmail, setNewContactEmail] = useState('');

  // Create / edit class modal
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [clsGrade, setClsGrade] = useState('Grade 10');
  const [clsSection, setClsSection] = useState('C');
  const [clsShift, setClsShift] = useState<'Morning' | 'Afternoon'>('Morning');
  const [clsCapacity, setClsCapacity] = useState(32);

  // Add Teacher form states
  const [teacherNameInput, setTeacherNameInput] = useState('');
  const [teacherEmailInput, setTeacherEmailInput] = useState('');
  const [teacherUidInput, setTeacherUidInput] = useState('');
  const [teacherClassSelect, setTeacherClassSelect] = useState(classes[0]?.id || 'cls-grade2-a');
  const [teacherCustomGrade, setTeacherCustomGrade] = useState('');
  const [teacherCustomSection, setTeacherCustomSection] = useState('');
  const [teacherCustomShift, setTeacherCustomShift] = useState<'Morning' | 'Afternoon'>('Morning');

  // Edit Teacher modal states
  const [editingTeacher, setEditingTeacher] = useState<TeacherRecord | null>(null);
  const [editTeacherName, setEditTeacherName] = useState('');
  const [editTeacherEmail, setEditTeacherEmail] = useState('');
  const [editTeacherUid, setEditTeacherUid] = useState('');
  const [editTeacherClassSelect, setEditTeacherClassSelect] = useState('');
  const [editTeacherCustomGrade, setEditTeacherCustomGrade] = useState('');
  const [editTeacherCustomSection, setEditTeacherCustomSection] = useState('');
  const [editTeacherCustomShift, setEditTeacherCustomShift] = useState<'Morning' | 'Afternoon'>('Morning');
  const [editTeacherStatus, setEditTeacherStatus] = useState<'active' | 'disabled'>('active');

  // Finance / Staff Invite form states
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [invitePosition, setInvitePosition] = useState<'teacher' | 'finance'>('finance');
  const [inviteClassId, setInviteClassId] = useState(classes[0]?.id || '');

  // Inline user assignment selections
  const [draftUserRole, setDraftUserRole] = useState<
    Record<string, { position: 'teacher' | 'finance' | 'parent' | 'pending'; classId: string }>
  >({});

  // Academic years interactive state
  const [activeTerm, setActiveTerm] = useState<AcademicTerm>('Term 2');

  // Curriculum Subjects manager states
  const [subjectGrade, setSubjectGrade] = useState<string>(assignedClass?.grade || 'Grade 10');
  const [subjectTerm, setSubjectTerm] = useState<AcademicTerm>('Term 2');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [editingSubject, setEditingSubject] = useState<GradeSubject | null>(null);
  const [savingSubject, setSavingSubject] = useState(false);

  const combinedQuery = (search || globalSearch).trim().toLowerCase();

  const filteredStudents = useMemo(() => {
    return visibleScopeStudents.filter((s) => {
      if (
        combinedQuery &&
        !s.name.toLowerCase().includes(combinedQuery) &&
        !s.id.toLowerCase().includes(combinedQuery) &&
        !s.fatherName.toLowerCase().includes(combinedQuery) &&
        !(s.loginUsername || '').toLowerCase().includes(combinedQuery) &&
        !(s.contactEmail || '').toLowerCase().includes(combinedQuery) &&
        !s.parentGmail.toLowerCase().includes(combinedQuery)
      ) {
        return false;
      }
      if (gradeFilter && s.grade !== gradeFilter) return false;
      if (sectionFilter && s.section !== sectionFilter) return false;
      if (shiftFilter && s.shift !== shiftFilter) return false;
      if (statusFilter && s.status !== statusFilter) return false;
      return true;
    });
  }, [visibleScopeStudents, combinedQuery, gradeFilter, sectionFilter, shiftFilter, statusFilter]);

  const selectedStudent: StudentRecord | undefined =
    visibleScopeStudents.find((s) => s.id === selectedId) || filteredStudents[0] || visibleScopeStudents[0];

  const effectiveSubjectGrade = isTeacher && assignedClass ? assignedClass.grade : subjectGrade;
  const activeGradeSubjects = useMemo(() => {
    const stored = gradeSubjects
      .filter((s) => s.grade === effectiveSubjectGrade && s.term === subjectTerm)
      .sort((a, b) => a.order - b.order);
    return stored.length > 0 ? stored : getDefaultSubjectsForGradeTerm(effectiveSubjectGrade, subjectTerm);
  }, [gradeSubjects, effectiveSubjectGrade, subjectTerm]);

  const stripCode = (num?: string) => {
    if (!num) return { code: '+251', local: '' };
    const matched = COUNTRY_CODES.find((c) => num.startsWith(c.value));
    if (matched) {
      return { code: matched.value, local: num.slice(matched.value.length).trim() };
    }
    return { code: '+251', local: num };
  };

  const openEditContacts = (student: StudentRecord) => {
    if (!isAdmin) return;
    const sp = stripCode(student.studentPhone);
    const fp = stripCode(student.fatherPhone);
    const mp = stripCode(student.motherPhone);
    const wp = stripCode(student.whatsappNumber);
    setEditStudentCode(sp.code);
    setEditStudentPhone(sp.local);
    setEditContactEmail(student.contactEmail || '');
    setEditFatherName(student.fatherName);
    setEditFatherCode(fp.code);
    setEditFatherPhone(fp.local);
    setEditMotherCode(mp.code);
    setEditMotherPhone(mp.local);
    setEditWhatsappCode(wp.code);
    setEditWhatsappPhone(wp.local);
    setEditParentGmail(student.parentGmail);
    setEditContactOpen(true);
  };

  const handleSaveContacts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !selectedStudent) return;
    const cleanContact = editContactEmail.trim() ? normalizeEmail(editContactEmail) : '';
    if (cleanContact && !isValidGmailOrEmail(cleanContact)) {
      showToast('Enter a valid contact email or leave it blank.', 'error');
      return;
    }
    const cleanGmail = editParentGmail.trim() ? normalizeEmail(editParentGmail) : '';
    if (cleanGmail && !isValidGmailOrEmail(cleanGmail)) {
      showToast('Enter a valid parent Gmail or leave it blank.', 'error');
      return;
    }
    setSavingContacts(true);
    try {
      await updateStudentContacts(selectedStudent.id, {
        studentPhone: editStudentPhone.trim() ? `${editStudentCode} ${editStudentPhone.trim()}` : '',
        contactEmail: cleanContact || undefined,
        fatherName: editFatherName.trim() || selectedStudent.fatherName,
        fatherPhone: `${editFatherCode} ${editFatherPhone.trim()}`,
        motherName: selectedStudent.motherName,
        motherPhone: `${editMotherCode} ${editMotherPhone.trim()}`,
        whatsappNumber: `${editWhatsappCode} ${editWhatsappPhone.trim()}`,
        parentGmail: cleanGmail,
      });
      setEditContactOpen(false);
    } catch {
      // SchoolContext shows error toast
    } finally {
      setSavingContacts(false);
    }
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageStudents) return;
    if (!newName.trim()) return;

    const cleanContactEmail = newContactEmail.trim() ? normalizeEmail(newContactEmail) : '';
    if (cleanContactEmail && !isValidGmailOrEmail(cleanContactEmail)) {
      showToast('Please enter a valid Contact Email or leave it blank.', 'error');
      return;
    }

    const targetClassId = isTeacher && assignedClassId ? assignedClassId : newClassId;
    const chosenClass = classes.find((c) => c.id === targetClassId) || classes[0];
    if (!chosenClass) {
      showToast('Create at least one class first before registering a student.', 'error');
      return;
    }

    const id = `FS-2025-${String(230 + students.length + Math.floor(Math.random() * 70)).padStart(4, '0')}`;
    setSavingStudent(true);
    try {
      await addStudent({
        id,
        name: newName.trim(),
        classId: chosenClass.id,
        grade: chosenClass.grade,
        section: chosenClass.section,
        shift: chosenClass.shift,
        status: 'Active',
        attendanceRate: 100,
        fatherName: newFatherName.trim() || 'Guardian',
        fatherPhone: newFatherPhone.trim(),
        motherName: 'Mother / Guardian',
        motherPhone: newFatherPhone.trim(),
        whatsappNumber: newFatherPhone.trim(),
        parentGmail: '',
        ...(cleanContactEmail ? { contactEmail: cleanContactEmail } : {}),
      });
      setSelectedId(id);
      setNewName('');
      setNewFatherName('');
      setNewContactEmail('');
      setAddStudentOpen(false);
    } catch {
      // Error surfaced via toast; keep modal open so user can retry
    } finally {
      setSavingStudent(false);
    }
  };

  const handleResetLogin = async (student: StudentRecord) => {
    if (!canManageStudents || student.archived) return;
    setResettingId(student.id);
    try {
      await resetStudentCredentials(student.id);
    } catch {
      // toast handles error
    } finally {
      setResettingId(null);
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveConfirmTarget || !canManageStudents) return;
    setArchivingId(archiveConfirmTarget.id);
    try {
      await archiveStudent(archiveConfirmTarget.id);
      setArchiveConfirmTarget(null);
    } catch {
      // toast handles error
    } finally {
      setArchivingId(null);
    }
  };

  const handleRestoreStudent = async (sid: string) => {
    if (!isAdmin) return;
    setArchivingId(sid);
    try {
      await restoreStudent(sid);
    } catch {
      // toast handles error
    } finally {
      setArchivingId(null);
    }
  };

  const handleSaveSubjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanName = (editingSubject ? editingSubject.name : newSubjectName).trim();
    const cleanCode = (editingSubject ? editingSubject.code : newSubjectCode).trim().toUpperCase();
    if (!cleanName) {
      showToast('Enter a subject name.', 'error');
      return;
    }
    setSavingSubject(true);
    try {
      await saveGradeSubject({
        ...(editingSubject ? { id: editingSubject.id, order: editingSubject.order } : { order: activeGradeSubjects.length + 1 }),
        grade: effectiveSubjectGrade,
        term: subjectTerm,
        name: cleanName,
        code: cleanCode || cleanName.slice(0, 4).toUpperCase(),
      });
      setNewSubjectName('');
      setNewSubjectCode('');
      setEditingSubject(null);
    } catch {
      // toast handles error
    } finally {
      setSavingSubject(false);
    }
  };

  const openClassModal = (cls?: SchoolClass) => {
    if (!isAdmin) return;
    if (cls) {
      setEditingClassId(cls.id);
      setClsGrade(cls.grade);
      setClsSection(cls.section);
      setClsShift(cls.shift);
      setClsCapacity(cls.capacity);
    } else {
      setEditingClassId(null);
      setClsGrade('Grade 10');
      setClsSection('C');
      setClsShift('Morning');
      setClsCapacity(32);
    }
    setClassModalOpen(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanGrade = clsGrade.trim() || 'Grade 10';
    const cleanSec = clsSection.trim().toUpperCase() || 'A';
    const existing = editingClassId ? classes.find((c) => c.id === editingClassId) : undefined;
    const classId =
      editingClassId ||
      `cls-${cleanGrade.toLowerCase().replace(/[^a-z0-9]/g, '')}-${cleanSec.toLowerCase()}-${Date.now().toString().slice(-3)}`;

    setBusyAction(true);
    try {
      await createOrUpdateClass({
        id: classId,
        name: `${cleanGrade} - ${cleanSec}`,
        grade: cleanGrade,
        section: cleanSec,
        shift: clsShift,
        capacity: Math.max(5, Math.min(200, Number(clsCapacity) || 30)),
        ...(existing?.teacherUid ? { teacherUid: existing.teacherUid } : {}),
        ...(existing?.teacherName ? { teacherName: existing.teacherName } : {}),
      });
      setClassModalOpen(false);
    } catch {
      // toast handles error
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!teacherNameInput.trim()) {
      showToast('Enter the teacher name.', 'error');
      return;
    }
    const isCustomClass = teacherClassSelect === '__custom__';
    if (isCustomClass && (!teacherCustomGrade.trim() || !teacherCustomSection.trim())) {
      showToast('Enter both Grade and Section for the custom class.', 'error');
      return;
    }
    setBusyAction(true);
    try {
      await saveTeacher({
        name: teacherNameInput.trim(),
        email: teacherEmailInput.trim() || undefined,
        uid: teacherUidInput.trim() || undefined,
        assignedClassId: isCustomClass ? undefined : teacherClassSelect || classes[0]?.id,
        ...(isCustomClass
          ? {
              customGrade: teacherCustomGrade.trim(),
              customSection: teacherCustomSection.trim(),
              customShift: teacherCustomShift,
            }
          : {}),
        status: 'active',
      });
      setTeacherNameInput('');
      setTeacherEmailInput('');
      setTeacherUidInput('');
      setTeacherCustomGrade('');
      setTeacherCustomSection('');
      if (isCustomClass && classes[0]?.id) {
        setTeacherClassSelect(classes[0].id);
      }
    } catch {
      // toast handles error
    } finally {
      setBusyAction(false);
    }
  };

  const openEditTeacherModal = (teacher: TeacherRecord) => {
    if (!isAdmin) return;
    setEditingTeacher(teacher);
    setEditTeacherName(teacher.name);
    setEditTeacherEmail(teacher.email || '');
    setEditTeacherUid(teacher.uid || '');
    setEditTeacherClassSelect(teacher.assignedClassId || classes[0]?.id || '');
    setEditTeacherCustomGrade('');
    setEditTeacherCustomSection('');
    setEditTeacherCustomShift('Morning');
    setEditTeacherStatus(teacher.status);
  };

  const handleSaveEditedTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !editingTeacher) return;
    const isCustomClass = editTeacherClassSelect === '__custom__';
    if (isCustomClass && (!editTeacherCustomGrade.trim() || !editTeacherCustomSection.trim())) {
      showToast('Enter both Grade and Section for the custom class.', 'error');
      return;
    }
    setBusyAction(true);
    try {
      await saveTeacher({
        id: editingTeacher.id,
        name: editTeacherName.trim(),
        email: editTeacherEmail.trim() || undefined,
        uid: editTeacherUid.trim() || undefined,
        assignedClassId: isCustomClass ? undefined : editTeacherClassSelect || classes[0]?.id,
        ...(isCustomClass
          ? {
              customGrade: editTeacherCustomGrade.trim(),
              customSection: editTeacherCustomSection.trim(),
              customShift: editTeacherCustomShift,
            }
          : {}),
        status: editTeacherStatus,
      });
      setEditingTeacher(null);
    } catch {
      // toast handles error
    } finally {
      setBusyAction(false);
    }
  };

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanEmail = normalizeEmail(inviteEmail);
    if (!isValidGmailOrEmail(cleanEmail)) {
      showToast('Enter a valid Google email address for the staff member.', 'error');
      return;
    }
    if (!inviteName.trim()) {
      showToast('Enter the staff member display name.', 'error');
      return;
    }
    const targetClassId = inviteClassId || classes[0]?.id;
    if (invitePosition === 'teacher' && !targetClassId) {
      showToast('Each teacher must be assigned to one class.', 'error');
      return;
    }

    setBusyAction(true);
    try {
      await inviteStaffMember({
        email: cleanEmail,
        displayName: inviteName.trim(),
        position: invitePosition,
        ...(invitePosition === 'teacher' ? { assignedClassId: targetClassId } : {}),
      });
      setInviteEmail('');
      setInviteName('');
    } catch {
      // toast handles error
    } finally {
      setBusyAction(false);
    }
  };

  const exportCsv = () => {
    const rows = [
      ['ID', 'Name', 'Class', 'Shift', 'Attendance', 'Guardian', 'Phone', 'Contact Email', 'Student Username'],
      ...filteredStudents.map((s) => [
        s.id,
        s.name,
        `${s.grade} - ${s.section}`,
        s.shift,
        `${s.attendanceRate}%`,
        s.fatherName,
        s.fatherPhone,
        s.contactEmail || '',
        s.loginUsername || '',
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isTeacher && assignedClass ? `fatuga_${assignedClass.name}_roster.csv` : 'fatuga_students_directory.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredStudents.length} student records to CSV.`);
  };

  const cleanWaDigits = (phone: string) => phone.replace(/[^0-9]/g, '');

  const tabs: { id: SetupTab; label: string }[] = isAdmin
    ? [
        { id: 'directory', label: 'Student Directory' },
        { id: 'classes', label: `Classes & Sections (${classes.length})` },
        { id: 'staff', label: `Teachers & Staff Access (${teachers.length})` },
        { id: 'years', label: 'Academic Years & Terms' },
        { id: 'timetable', label: 'Subjects & Timetable' },
      ]
    : [
        { id: 'directory', label: assignedClass ? `${assignedClass.name} Roster` : 'Assigned Class Roster' },
        { id: 'timetable', label: 'Subjects & Timetable' },
      ];

  const safeTab: SetupTab = tabs.some((t) => t.id === activeTab) ? activeTab : 'directory';

  return (
    <div className="space-y-6">
      {/* Page Header & Top Sub-Navigation Tabs */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-[28px] leading-[36px] font-bold text-on-surface dark:text-inverse-on-surface">
                {isTeacher ? 'Assigned Class Students' : 'Students, Classes & Staff Setup'}
              </h1>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
                {meta.badgeText}
              </span>
            </div>
            <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75">
              {isTeacher
                ? `Scoped strictly to ${assignedClass?.name || assignedClassId} (${assignedClass?.shift || 'Morning'} Shift). Register or archive students in your class and generate student portal credentials.`
                : 'Manage student registration (auto-provisioned Student Portal accounts + optional contact email), classes, Ethiopian curriculum subjects, and staff access.'}
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border text-sm font-medium transition-all whitespace-nowrap ${
                  showArchived
                    ? 'border-secondary bg-secondary-fixed text-on-secondary-fixed'
                    : 'border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-on-surface dark:text-inverse-on-surface hover:bg-surface-container-low'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {showArchived ? 'visibility_off' : 'inventory_2'}
                </span>
                <span>{showArchived ? 'Viewing Archived' : `Archived (${archivedCount})`}</span>
              </button>
            )}
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface-container-lowest dark:bg-on-background text-on-surface dark:text-inverse-on-surface text-sm font-medium hover:bg-surface-container-low dark:hover:bg-inverse-surface transition-all whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              <span>Export CSV</span>
            </button>
            {canManageStudents && (
              <button
                type="button"
                onClick={() => {
                  setNewClassId(isTeacher && assignedClassId ? assignedClassId : classes[0]?.id || '');
                  setAddStudentOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary transition-all active:scale-95 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]">person_add</span>
                <span>Register Student</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="border-b border-outline-variant dark:border-outline flex items-center gap-6 overflow-x-auto">
          {tabs.map((tab) => {
            const active = safeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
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

      {safeTab === 'directory' && (
        <>
          {/* Filter Bar */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-4">
            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${isAdmin ? 'lg:grid-cols-5' : 'lg:grid-cols-2'}`}>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by student, ID, username, parent, or email..."
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
              </div>

              {isAdmin && (
                <>
                  <select
                    value={gradeFilter}
                    onChange={(e) => setGradeFilter(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
                  >
                    <option value="">All Grades</option>
                    {Array.from(new Set(visibleScopeStudents.map((s) => s.grade))).map((g) => (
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
                </>
              )}

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm text-on-surface dark:text-inverse-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
              >
                <option value="">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Transferred">Transferred</option>
              </select>
            </div>
          </section>

          {/* Main Asymmetric Grid: Table (8 cols) + Profile Summary Card (4 cols) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Student Directory Data Table */}
            <div className="xl:col-span-8 bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-on-surface dark:text-inverse-on-surface">
                  {showArchived && isAdmin
                    ? 'Archived Students'
                    : isTeacher
                      ? `${assignedClass?.name || 'Class'} Students`
                      : 'Enrolled Students'}{' '}
                  <span className="text-on-surface-variant dark:text-inverse-on-surface/70 text-xs font-normal ml-1 tabular-nums">
                    ({filteredStudents.length} of {visibleScopeStudents.length})
                  </span>
                </h2>
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-inverse-on-surface/70 uppercase tracking-wider">
                  Academic Year {calendar === 'Ethiopian' ? '2017 E.C.' : '2024/25'}
                </span>
              </div>

              {filteredStudents.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/75">
                    {showArchived ? 'No archived student records found.' : 'No students match your current filter criteria.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setGradeFilter('');
                      setSectionFilter('');
                      setShiftFilter('');
                      setStatusFilter('');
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
                        <th className="py-3 px-4">Student &amp; Login</th>
                        <th className="py-3 px-4">Guardian &amp; Email</th>
                        <th className="py-3 px-4">Class</th>
                        <th className="py-3 px-4">Shift</th>
                        <th className="py-3 px-4">Attendance</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/60 dark:divide-outline/60 text-sm">
                      {filteredStudents.map((student) => {
                        const isSelected = selectedStudent?.id === student.id;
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
                              <div className="font-semibold text-on-surface dark:text-inverse-on-surface flex items-center gap-1.5 flex-wrap">
                                <span>{student.name}</span>
                                {student.archived && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-error-container text-on-error-container">
                                    Archived
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-xs text-on-surface-variant dark:text-inverse-on-surface/70">
                                {student.id}
                                {student.loginUsername ? ` · @${student.loginUsername}` : ''}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="text-primary dark:text-inverse-primary font-medium">
                                {student.fatherName}
                              </div>
                              <div className="font-mono text-[11px] text-on-surface-variant dark:text-inverse-on-surface/70">
                                {student.contactEmail || student.parentGmail || student.fatherPhone}
                              </div>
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
                                {canManageStudents && !student.archived && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={resettingId === student.id}
                                      onClick={() => void handleResetLogin(student)}
                                      title="Reset Student Login Username & Password"
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-outline-variant/60 dark:border-outline text-primary dark:text-inverse-primary hover:bg-primary-fixed/30 text-[11px] font-semibold disabled:opacity-50"
                                    >
                                      <span className="material-symbols-outlined text-[14px]">key</span>
                                      <span>{resettingId === student.id ? '...' : 'Reset'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setArchiveConfirmTarget(student)}
                                      title="Archive Student"
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-error/40 text-error hover:bg-error-container/40 text-[11px] font-semibold"
                                    >
                                      <span className="material-symbols-outlined text-[14px]">archive</span>
                                      <span>Remove</span>
                                    </button>
                                  </>
                                )}
                                {isAdmin && student.archived && (
                                  <button
                                    type="button"
                                    disabled={archivingId === student.id}
                                    onClick={() => void handleRestoreStudent(student.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary-container text-on-primary text-[11px] font-semibold hover:bg-primary disabled:opacity-50"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">restore</span>
                                    <span>{archivingId === student.id ? 'Restoring...' : 'Restore'}</span>
                                  </button>
                                )}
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
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openEditContacts(selectedStudent)}
                      title="Edit Student Contacts & Parent Gmail"
                      className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low dark:hover:bg-inverse-surface"
                    >
                      <span className="material-symbols-outlined text-[20px]">edit</span>
                    </button>
                  )}
                </div>

                {/* Student Login & Family Links */}
                <div className="space-y-3 pt-4 border-t border-outline-variant/60 dark:border-outline/60">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/75 uppercase tracking-wider">
                      Student Portal &amp; Contacts
                    </h4>
                    <div className="flex items-center gap-1.5">
                      {canManageStudents && !selectedStudent.archived && (
                        <button
                          type="button"
                          disabled={resettingId === selectedStudent.id}
                          onClick={() => void handleResetLogin(selectedStudent)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-primary/30 bg-primary-fixed/40 text-on-primary-fixed hover:bg-primary-fixed text-[11px] font-semibold transition-colors disabled:opacity-50"
                        >
                          <span className="material-symbols-outlined text-[14px]">key</span>
                          <span>{resettingId === selectedStudent.id ? 'Issuing...' : 'Reset Login'}</span>
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => openEditContacts(selectedStudent)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-outline-variant/60 dark:border-outline bg-surface-container-low dark:bg-inverse-surface text-primary dark:text-inverse-primary hover:bg-surface-container text-[11px] font-semibold transition-colors"
                        >
                          <span className="material-symbols-outlined text-[14px]">edit</span>
                          <span>Edit</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="bg-surface-container-low dark:bg-inverse-surface rounded-lg p-3 space-y-2 tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75">
                        Portal Username
                      </span>
                      <span className="text-xs font-mono font-semibold text-primary dark:text-inverse-primary truncate">
                        {selectedStudent.loginUsername || 'Not provisioned yet'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-outline-variant/40">
                      <span className="text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75">
                        Contact Email (Optional)
                      </span>
                      <span className="text-xs font-mono text-on-surface dark:text-inverse-on-surface truncate">
                        {selectedStudent.contactEmail || 'Not set'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1.5 border-t border-outline-variant/40">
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
                          Guardian
                        </span>
                      </div>
                      <div className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px]">call</span>
                        <span>{selectedStudent.fatherPhone}</span>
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

                  {canManageStudents && (
                    <div className="pt-1">
                      {selectedStudent.archived && isAdmin ? (
                        <button
                          type="button"
                          disabled={archivingId === selectedStudent.id}
                          onClick={() => void handleRestoreStudent(selectedStudent.id)}
                          className="w-full py-2 rounded-lg bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary flex items-center justify-center gap-1.5"
                        >
                          <span className="material-symbols-outlined text-[16px]">restore</span>
                          <span>{archivingId === selectedStudent.id ? 'Restoring...' : 'Restore Student Account'}</span>
                        </button>
                      ) : !selectedStudent.archived ? (
                        <button
                          type="button"
                          onClick={() => setArchiveConfirmTarget(selectedStudent)}
                          className="w-full py-2 rounded-lg border border-error/40 text-error hover:bg-error-container/30 text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <span className="material-symbols-outlined text-[16px]">archive</span>
                          <span>Remove / Archive Student</span>
                        </button>
                      ) : null}
                    </div>
                  )}

                  <p className="flex items-center gap-1.5 text-[11px] text-on-surface-variant dark:text-inverse-on-surface/75 pt-1">
                    <span className="material-symbols-outlined text-[15px]">verified_user</span>
                    <span>Passwords never stored in Firestore · Academic &amp; Finance isolated</span>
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
              </aside>
            )}
          </div>
        </>
      )}

      {safeTab === 'classes' && isAdmin && (
        <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold">Campus Classes &amp; Teacher Assignments</h2>
              <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                Create classes and assign each teacher strictly one class ID in Firestore.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openClassModal()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>New Class</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                  <th className="py-3 px-4">Class Name</th>
                  <th className="py-3 px-4">Class ID</th>
                  <th className="py-3 px-4">Shift</th>
                  <th className="py-3 px-4">Enrolled / Capacity</th>
                  <th className="py-3 px-4">Assigned Teacher</th>
                  <th className="py-3 px-4 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 dark:divide-outline/60 text-sm">
                {classes.map((cls) => {
                  const enrolledCount = students.filter((s) => !s.archived && s.classId === cls.id).length;
                  const activeTeacherRecord = teachers.find(
                    (t) => t.status === 'active' && t.assignedClassId === cls.id
                  );
                  const assignedTeacherUser = campusUsers.find(
                    (u) => u.position === 'teacher' && u.assignedClassId === cls.id
                  );
                  return (
                    <tr key={cls.id} className="hover:bg-surface-container-low/50 dark:hover:bg-inverse-surface/40">
                      <td className="py-3.5 px-4 font-semibold">{cls.name}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-on-surface-variant">{cls.id}</td>
                      <td className="py-3.5 px-4">{cls.shift}</td>
                      <td className="py-3.5 px-4 font-medium text-primary dark:text-inverse-primary">
                        {enrolledCount} / {cls.capacity}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {activeTeacherRecord ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed font-semibold">
                            {activeTeacherRecord.name}
                            {activeTeacherRecord.email
                              ? ` (${activeTeacherRecord.email})`
                              : activeTeacherRecord.uid
                                ? ` · ${activeTeacherRecord.uid.slice(0, 8)}…`
                                : ''}
                          </span>
                        ) : assignedTeacherUser ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed font-semibold">
                            {assignedTeacherUser.displayName} ({assignedTeacherUser.email})
                          </span>
                        ) : cls.teacherName ? (
                          <span className="text-on-surface-variant">
                            {cls.teacherName} <span className="font-mono text-[10px]">({cls.teacherUid || 'pending'})</span>
                          </span>
                        ) : (
                          <span className="text-on-surface-variant italic">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openClassModal(cls)}
                          className="text-xs font-semibold text-primary dark:text-inverse-primary hover:underline"
                        >
                          Edit Class
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {safeTab === 'staff' && isAdmin && (
        <div className="space-y-6">
          {/* Add Teacher Form & Teachers Directory (Admin Only — Enforced in firestore.rules) */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
            <div className="p-6 space-y-4 border-b border-outline-variant dark:border-outline">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary dark:text-inverse-primary text-[20px]">
                      school
                    </span>
                    <span>Add Teacher &amp; Assign Class / Section</span>
                  </h2>
                  <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 mt-0.5">
                    Enter Teacher Name, Gmail (automatically gets Teacher role &amp; assigned class on Google sign-in — no UID needed) and/or Firebase UID. Only Admin can add, edit, change class, or disable teachers.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-bold whitespace-nowrap">
                  Enforced by firestore.rules
                </span>
              </div>

              <form onSubmit={handleAddTeacher} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Teacher Name *</label>
                    <input
                      type="text"
                      required
                      value={teacherNameInput}
                      onChange={(e) => setTeacherNameInput(e.target.value)}
                      placeholder="e.g. C/fataax mxamed"
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Teacher Gmail (Auto-role, No UID needed)
                    </label>
                    <input
                      type="email"
                      value={teacherEmailInput}
                      onChange={(e) => setTeacherEmailInput(e.target.value)}
                      placeholder="teacher@gmail.com"
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Firebase UID (Optional)</label>
                    <input
                      type="text"
                      value={teacherUidInput}
                      onChange={(e) => setTeacherUidInput(e.target.value)}
                      placeholder="eZRA3zBE3wVjy7..."
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Assigned Class / Section *</label>
                    <select
                      value={teacherClassSelect}
                      onChange={(e) => setTeacherClassSelect(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.shift})
                        </option>
                      ))}
                      <option value="__custom__">+ Enter Custom Grade &amp; Section…</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={busyAction}
                    className="h-10 px-4 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[18px]">person_add</span>
                    <span>{busyAction ? 'Saving...' : 'Save Teacher'}</span>
                  </button>
                </div>

                {teacherClassSelect === '__custom__' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Grade *</label>
                      <input
                        type="text"
                        required
                        value={teacherCustomGrade}
                        onChange={(e) => setTeacherCustomGrade(e.target.value)}
                        placeholder="e.g. Grade 2"
                        className="w-full h-9 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-on-background text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Section *</label>
                      <input
                        type="text"
                        required
                        value={teacherCustomSection}
                        onChange={(e) => setTeacherCustomSection(e.target.value)}
                        placeholder="e.g. A"
                        className="w-full h-9 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-on-background text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Shift</label>
                      <select
                        value={teacherCustomShift}
                        onChange={(e) =>
                          setTeacherCustomShift(e.target.value as 'Morning' | 'Afternoon')
                        }
                        className="w-full h-9 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-on-background text-sm"
                      >
                        <option value="Morning">Morning</option>
                        <option value="Afternoon">Afternoon</option>
                      </select>
                    </div>
                  </div>
                )}
              </form>
            </div>

            <div className="px-6 py-3 bg-surface-container-low/50 dark:bg-inverse-surface/50 border-b border-outline-variant dark:border-outline flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Assigned Teachers Directory ({teachers.length})
              </h3>
              <span className="text-[11px] text-on-surface-variant">
                Each active teacher sees only their assigned class
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                    <th className="py-3 px-4">Teacher Name</th>
                    <th className="py-3 px-4">Teacher Gmail</th>
                    <th className="py-3 px-4">UID</th>
                    <th className="py-3 px-4">Assigned Class</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60 dark:divide-outline/60 text-sm">
                  {teachers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 px-4 text-center text-xs text-on-surface-variant">
                        No teachers added yet. Add a teacher above to save in Firestore.
                      </td>
                    </tr>
                  ) : (
                    teachers.map((t) => {
                      const clsObj = classes.find((c) => c.id === t.assignedClassId);
                      const isActive = t.status === 'active';
                      return (
                        <tr
                          key={t.id}
                          className="hover:bg-surface-container-low/40 dark:hover:bg-inverse-surface/40"
                        >
                          <td className="py-3.5 px-4 font-semibold">{t.name}</td>
                          <td className="py-3.5 px-4 font-mono text-xs">
                            {t.email ? (
                              t.email
                            ) : (
                              <span className="text-on-surface-variant italic">Optional (UID linked)</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-on-surface-variant">
                            {t.uid ? (
                              t.uid
                            ) : (
                              <span className="italic">Auto on Gmail sign-in</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-fixed text-on-primary-fixed">
                              {clsObj?.name || t.classLabel}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                isActive
                                  ? 'bg-primary-fixed text-on-primary-fixed border-primary/20'
                                  : 'bg-error-container text-on-error-container border-error/25'
                              }`}
                            >
                              {isActive ? 'ACTIVE' : 'DISABLED'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditTeacherModal(t)}
                                className="px-2.5 py-1 rounded-md border border-outline-variant dark:border-outline hover:bg-surface-container-low text-xs font-semibold text-primary dark:text-inverse-primary"
                              >
                                Edit / Class
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void toggleTeacherStatus(t.id)}
                                className={`px-2.5 py-1 rounded-md border text-xs font-semibold ${
                                  isActive
                                    ? 'border-error/40 text-error hover:bg-error-container/50'
                                    : 'border-primary/40 text-primary dark:text-inverse-primary hover:bg-primary-fixed/40'
                                } disabled:opacity-50`}
                              >
                                {isActive ? 'Disable' : 'Enable'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Invite / Add Staff Form */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold">Add Finance Staff or Gmail Pre-Authorization</h2>
              <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75 mt-0.5">
                Pre-authorize a Finance Officer or staff Gmail before they sign in with Google.
              </p>
            </div>
            <form onSubmit={handleInviteStaff} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold mb-1">Google Email *</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teacher.name@gmail.com"
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Staff Name *</label>
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Ustaz / Officer Name"
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Position</label>
                <select
                  value={invitePosition}
                  onChange={(e) => setInvitePosition(e.target.value as 'teacher' | 'finance')}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                >
                  <option value="teacher">Teacher (1 Class)</option>
                  <option value="finance">Finance Officer</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {invitePosition === 'teacher' ? 'Assigned Class *' : 'Class Scope'}
                </label>
                {invitePosition === 'teacher' ? (
                  <select
                    value={inviteClassId || classes[0]?.id || ''}
                    onChange={(e) => setInviteClassId(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.shift})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="h-10 px-3 rounded-lg border border-outline-variant/60 bg-surface-container-low dark:bg-inverse-surface flex items-center text-xs text-on-surface-variant">
                    All Accounts (No Class)
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={busyAction}
                className="h-10 px-4 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]">person_add</span>
                <span>{busyAction ? 'Saving...' : 'Authorize Staff'}</span>
              </button>
            </form>

            {staffInvites.length > 0 && (
              <div className="pt-4 border-t border-outline-variant/60 dark:border-outline space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Pre-Authorized Staff Invites ({staffInvites.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {staffInvites.map((inv) => {
                    const clsName = classes.find((c) => c.id === inv.assignedClassId)?.name || inv.assignedClassId;
                    return (
                      <div
                        key={inv.email}
                        className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{inv.displayName}</div>
                          <div className="font-mono text-xs text-on-surface-variant truncate">{inv.email}</div>
                          <div className="text-[11px] font-medium text-primary dark:text-inverse-primary mt-0.5">
                            {inv.position.toUpperCase()}
                            {inv.position === 'teacher' && clsName ? ` · Class: ${clsName}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteStaffInvite(inv.email)}
                          className="px-2.5 py-1 rounded-md border border-outline-variant hover:border-error hover:text-error text-xs font-medium"
                        >
                          Revoke
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Registered Users & Pending Approvals Table */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold">Registered Google Accounts &amp; Role Assignment</h2>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                  Approve pending users or assign Teachers (one class each) and Finance Officers. Self-role modification is blocked.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-surface-container-low dark:bg-inverse-surface border-b border-outline-variant dark:border-outline text-xs font-medium text-on-surface-variant dark:text-inverse-on-surface/80">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">UID</th>
                    <th className="py-3 px-4">Current Position</th>
                    <th className="py-3 px-4">Assign Position</th>
                    <th className="py-3 px-4">Teacher Class</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60 dark:divide-outline/60 text-sm">
                  {campusUsers.map((u) => {
                    const isSelf = u.uid === userAccount?.uid;
                    const currentDraft = draftUserRole[u.uid] || {
                      position: (u.position === 'admin' ? 'teacher' : u.position) as
                        | 'teacher'
                        | 'finance'
                        | 'parent'
                        | 'pending',
                      classId: u.assignedClassId || classes[0]?.id || '',
                    };
                    const uMeta = POSITION_META[u.position];
                    return (
                      <tr key={u.uid} className="hover:bg-surface-container-low/40 dark:hover:bg-inverse-surface/40">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold">{u.displayName}</div>
                          <div className="font-mono text-xs text-on-surface-variant">{u.email}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-on-surface-variant">{u.uid}</td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${uMeta.badgeClass}`}>
                            {uMeta.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {isSelf ? (
                            <span className="text-xs text-on-surface-variant italic">Self-role locked</span>
                          ) : (
                            <select
                              value={currentDraft.position}
                              onChange={(e) =>
                                setDraftUserRole((prev) => ({
                                  ...prev,
                                  [u.uid]: {
                                    ...currentDraft,
                                    position: e.target.value as 'teacher' | 'finance' | 'parent' | 'pending',
                                  },
                                }))
                              }
                              className="h-9 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-xs"
                            >
                              <option value="pending">Pending</option>
                              <option value="teacher">Teacher</option>
                              <option value="finance">Finance</option>
                              <option value="parent">Parent</option>
                            </select>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {isSelf ? (
                            <span className="text-xs text-on-surface-variant">—</span>
                          ) : currentDraft.position === 'teacher' ? (
                            <select
                              value={currentDraft.classId}
                              onChange={(e) =>
                                setDraftUserRole((prev) => ({
                                  ...prev,
                                  [u.uid]: { ...currentDraft, classId: e.target.value },
                                }))
                              }
                              className="h-9 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-xs"
                            >
                              {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-on-surface-variant">N/A</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                void assignUserPosition(u.uid, {
                                  position: currentDraft.position,
                                  ...(currentDraft.position === 'teacher'
                                    ? { assignedClassId: currentDraft.classId }
                                    : {}),
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary"
                            >
                              Save
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {safeTab === 'years' && isAdmin && (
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

      {safeTab === 'timetable' && (
        <div className="space-y-6">
          {/* Ethiopian Curriculum Subjects per Grade & Term */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  Ethiopian Curriculum Subjects ({effectiveSubjectGrade} · {subjectTerm})
                </h2>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                  Pre-filled Ministry of Education subjects per grade and term.{' '}
                  {isAdmin ? 'Admin can add, edit, or remove subjects.' : 'Read-only class curriculum view.'}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {!isTeacher && (
                  <select
                    value={subjectGrade}
                    onChange={(e) => {
                      setSubjectGrade(e.target.value);
                      setEditingSubject(null);
                    }}
                    className="h-9 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-xs font-semibold"
                  >
                    {Array.from(new Set([...ALL_GRADES, ...classes.map((c) => c.grade)])).map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  value={subjectTerm}
                  onChange={(e) => {
                    setSubjectTerm(e.target.value as AcademicTerm);
                    setEditingSubject(null);
                  }}
                  className="h-9 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-xs font-semibold"
                >
                  {ALL_TERMS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {isAdmin && (
              <form
                onSubmit={handleSaveSubjectSubmit}
                className="px-6 py-4 bg-surface-container-low/50 dark:bg-inverse-surface/50 border-b border-outline-variant dark:border-outline grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">
                    {editingSubject ? `Editing: ${editingSubject.name}` : 'Add Subject Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={editingSubject ? editingSubject.name : newSubjectName}
                    onChange={(e) =>
                      editingSubject
                        ? setEditingSubject({ ...editingSubject, name: e.target.value })
                        : setNewSubjectName(e.target.value)
                    }
                    placeholder="e.g., Civics & Ethical Education"
                    className="w-full h-9 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-on-background text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Subject Code</label>
                  <input
                    type="text"
                    value={editingSubject ? editingSubject.code : newSubjectCode}
                    onChange={(e) =>
                      editingSubject
                        ? setEditingSubject({ ...editingSubject, code: e.target.value })
                        : setNewSubjectCode(e.target.value)
                    }
                    placeholder="e.g., CIV"
                    className="w-full h-9 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-on-background text-sm font-mono uppercase"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingSubject}
                    className="flex-1 h-9 px-3 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-xs font-semibold disabled:opacity-60"
                  >
                    {savingSubject ? 'Saving...' : editingSubject ? 'Update Subject' : 'Add Subject'}
                  </button>
                  {editingSubject && (
                    <button
                      type="button"
                      onClick={() => setEditingSubject(null)}
                      className="h-9 px-3 rounded-lg border border-outline-variant text-xs font-medium"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeGradeSubjects.map((sub) => (
                <div
                  key={sub.id}
                  className="p-3.5 rounded-xl bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/70 dark:border-outline flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{sub.name}</div>
                    <div className="text-[11px] font-mono text-on-surface-variant">
                      {sub.code} · Out of {sub.maxScore}
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingSubject(sub)}
                        title="Edit Subject"
                        className="p-1.5 rounded-md border border-outline-variant hover:bg-surface-container text-primary dark:text-inverse-primary"
                      >
                        <span className="material-symbols-outlined text-[15px]">edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeGradeSubject(sub.id)}
                        title="Remove Subject"
                        className="p-1.5 rounded-md border border-outline-variant hover:border-error text-error"
                      >
                        <span className="material-symbols-outlined text-[15px]">delete</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Weekly Timetable */}
          <section className="bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  {assignedClass ? `${assignedClass.name} Weekly Timetable` : 'Grade 10 - A Weekly Timetable'}
                </h2>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/75">
                  {assignedClass?.shift || 'Morning'} Shift · Trilingual Curriculum
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-xs font-semibold">
                {subjectTerm} · 2024/25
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
        </div>
      )}

      {/* Edit Student Contact Numbers & Parent Gmail Modal (Admin Only) */}
      {editContactOpen && selectedStudent && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="editContactModalTitle"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl shadow-xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-start justify-between gap-4 bg-surface-container-low/50 dark:bg-inverse-surface">
              <div>
                <h3 id="editContactModalTitle" className="font-display text-lg font-semibold">
                  Edit Guardian Contacts &amp; Parent Gmail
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
                <label className="block text-xs font-semibold">Contact Email (Optional · Not used for login)</label>
                <input
                  type="email"
                  value={editContactEmail}
                  onChange={(e) => setEditContactEmail(e.target.value)}
                  placeholder="optional.contact@gmail.com"
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">Legacy Parent Gmail (Optional)</label>
                <input
                  type="email"
                  value={editParentGmail}
                  onChange={(e) => setEditParentGmail(e.target.value)}
                  placeholder="optional.parent@gmail.com"
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm font-mono"
                />
              </div>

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
                <label className="block text-xs font-semibold">Parent / Guardian Name &amp; Phone</label>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={editFatherName}
                    onChange={(e) => setEditFatherName(e.target.value)}
                    placeholder="Parent full name"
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
                <label className="block text-xs font-semibold">Mother / Secondary Phone</label>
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
                  disabled={savingContacts}
                  className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary disabled:opacity-60"
                >
                  {savingContacts ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register Student Modal (Admin & Assigned Class Teacher · Zero Fee Fields) */}
      {addStudentOpen && canManageStudents && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between bg-surface-container-low/50 dark:bg-inverse-surface">
              <h3 className="font-display text-lg font-semibold">Register New Student</h3>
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
              <div>
                <label className="block text-xs font-semibold mb-1.5">Class (Grade, Section &amp; Shift) *</label>
                {isTeacher ? (
                  <div className="w-full h-10 px-3 rounded-lg border border-primary/30 bg-primary-fixed/30 text-on-primary-fixed text-sm font-semibold flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">lock</span>
                    <span>{assignedClass ? `${assignedClass.name} (${assignedClass.shift})` : assignedClassId}</span>
                  </div>
                ) : (
                  <select
                    value={newClassId}
                    onChange={(e) => setNewClassId(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} ({cls.shift} Shift)
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Parent / Guardian Name *</label>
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
                  <label className="block text-xs font-semibold mb-1.5">Parent Phone *</label>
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
                <label className="block text-xs font-semibold mb-1.5">
                  Student / Parent Contact Email (Optional)
                </label>
                <input
                  type="email"
                  value={newContactEmail}
                  onChange={(e) => setNewContactEmail(e.target.value)}
                  placeholder="optional.email@gmail.com"
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm font-mono"
                />
                <p className="text-[11px] text-on-surface-variant mt-1">
                  Optional communication email only (not used for login). Submitting automatically creates a unique Student Portal username &amp; 6-digit password in Firebase Auth and shows them once.
                </p>
              </div>
              <div className="pt-3 border-t border-outline-variant/60 dark:border-outline flex justify-end gap-3">
                <button
                  type="button"
                  disabled={savingStudent}
                  onClick={() => setAddStudentOpen(false)}
                  className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary disabled:opacity-60"
                >
                  {savingStudent ? 'Creating Account & Saving...' : 'Register Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive Student Confirmation Modal */}
      {archiveConfirmTarget && canManageStudents && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl shadow-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined">archive</span>
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold">Archive Student?</h3>
                <p className="text-xs text-on-surface-variant dark:text-inverse-on-surface/80 mt-1">
                  Are you sure you want to remove <strong>{archiveConfirmTarget.name}</strong> ({archiveConfirmTarget.id})?
                  They will be hidden from active class lists and their student portal login will be immediately blocked.
                  Academic marks, attendance history, and fee records are safely preserved. Only Admin can restore.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2 border-t border-outline-variant/60 dark:border-outline">
              <button
                type="button"
                disabled={archivingId === archiveConfirmTarget.id}
                onClick={() => setArchiveConfirmTarget(null)}
                className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={archivingId === archiveConfirmTarget.id}
                onClick={() => void handleConfirmArchive()}
                className="px-4 py-2 rounded-lg bg-error text-on-error text-sm font-semibold hover:opacity-90 disabled:opacity-60"
              >
                {archivingId === archiveConfirmTarget.id ? 'Archiving...' : 'Confirm Archive'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Class Modal (Admin Only) */}
      {classModalOpen && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between bg-surface-container-low/50 dark:bg-inverse-surface">
              <h3 className="font-display text-lg font-semibold">
                {editingClassId ? 'Edit Campus Class' : 'Create New Class'}
              </h3>
              <button
                type="button"
                onClick={() => setClassModalOpen(false)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <form className="p-6 space-y-4" onSubmit={handleSaveClass}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Grade</label>
                  <input
                    type="text"
                    required
                    value={clsGrade}
                    onChange={(e) => setClsGrade(e.target.value)}
                    placeholder="Grade 10"
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Section</label>
                  <input
                    type="text"
                    required
                    value={clsSection}
                    onChange={(e) => setClsSection(e.target.value)}
                    placeholder="A"
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Shift</label>
                  <select
                    value={clsShift}
                    onChange={(e) => setClsShift(e.target.value as 'Morning' | 'Afternoon')}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Capacity</label>
                  <input
                    type="number"
                    min={5}
                    max={200}
                    value={clsCapacity}
                    onChange={(e) => setClsCapacity(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-outline-variant/60 dark:border-outline flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setClassModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary disabled:opacity-60"
                >
                  {busyAction ? 'Saving...' : 'Save Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Change Class Modal for Teachers (Admin Only) */}
      {editingTeacher && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="editTeacherModalTitle"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant dark:border-outline flex items-center justify-between bg-surface-container-low/50 dark:bg-inverse-surface">
              <div>
                <h3 id="editTeacherModalTitle" className="font-display text-lg font-semibold">
                  Edit Teacher &amp; Assigned Class
                </h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Changes take effect immediately and are enforced in Firestore security rules.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEditingTeacher(null)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form className="p-6 space-y-4" onSubmit={handleSaveEditedTeacher}>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Teacher Name *</label>
                <input
                  type="text"
                  required
                  value={editTeacherName}
                  onChange={(e) => setEditTeacherName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Teacher Gmail (Auto-role)
                  </label>
                  <input
                    type="email"
                    value={editTeacherEmail}
                    onChange={(e) => setEditTeacherEmail(e.target.value)}
                    placeholder="teacher@gmail.com"
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Firebase UID (Optional)</label>
                  <input
                    type="text"
                    value={editTeacherUid}
                    onChange={(e) => setEditTeacherUid(e.target.value)}
                    placeholder="Optional UID"
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Assigned Class / Section *</label>
                  <select
                    value={editTeacherClassSelect}
                    onChange={(e) => setEditTeacherClassSelect(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.shift})
                      </option>
                    ))}
                    <option value="__custom__">+ New Grade &amp; Section…</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Status</label>
                  <select
                    value={editTeacherStatus}
                    onChange={(e) =>
                      setEditTeacherStatus(e.target.value as 'active' | 'disabled')
                    }
                    className="w-full h-10 px-3 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-inverse-surface text-sm"
                  >
                    <option value="active">Active (Assigned Class Access)</option>
                    <option value="disabled">Disabled (Access Revoked)</option>
                  </select>
                </div>
              </div>

              {editTeacherClassSelect === '__custom__' && (
                <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-surface-container-low dark:bg-inverse-surface border border-outline-variant/60">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Grade *</label>
                    <input
                      type="text"
                      required
                      value={editTeacherCustomGrade}
                      onChange={(e) => setEditTeacherCustomGrade(e.target.value)}
                      placeholder="Grade 3"
                      className="w-full h-9 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-on-background text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Section *</label>
                    <input
                      type="text"
                      required
                      value={editTeacherCustomSection}
                      onChange={(e) => setEditTeacherCustomSection(e.target.value)}
                      placeholder="B"
                      className="w-full h-9 px-2.5 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-on-background text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Shift</label>
                    <select
                      value={editTeacherCustomShift}
                      onChange={(e) =>
                        setEditTeacherCustomShift(e.target.value as 'Morning' | 'Afternoon')
                      }
                      className="w-full h-9 px-2 rounded-lg border border-outline-variant dark:border-outline bg-surface dark:bg-on-background text-sm"
                    >
                      <option value="Morning">Morning</option>
                      <option value="Afternoon">Afternoon</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-outline-variant/60 dark:border-outline flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingTeacher(null)}
                  className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary disabled:opacity-60"
                >
                  {busyAction ? 'Saving...' : 'Save Teacher Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
