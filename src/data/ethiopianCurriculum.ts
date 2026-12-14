import { AcademicTerm, GradeSubject } from '../types/school';

export const ALL_GRADES = [
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
] as const;

export const ALL_TERMS: AcademicTerm[] = ['Term 1', 'Term 2', 'Term 3'];

// Ethiopian Ministry of Education (MoE) aligned curriculum per grade band
const BAND_SUBJECTS: Record<string, { name: string; code: string }[]> = {
  lowerPrimary: [
    // Grades 1 - 4
    { name: 'Mathematics', code: 'MATH' },
    { name: 'English', code: 'ENG' },
    { name: 'Somali', code: 'SOM' },
    { name: 'Amharic', code: 'AMH' },
    { name: 'Environmental Science', code: 'ENV' },
    { name: 'Moral & Civic Education', code: 'MCE' },
    { name: 'Arabic', code: 'ARB' },
  ],
  middlePrimary: [
    // Grades 5 - 6
    { name: 'Mathematics', code: 'MATH' },
    { name: 'English', code: 'ENG' },
    { name: 'Somali', code: 'SOM' },
    { name: 'Amharic', code: 'AMH' },
    { name: 'General Science', code: 'GSCI' },
    { name: 'Social Studies', code: 'SOC' },
    { name: 'Citizenship Education', code: 'CIT' },
    { name: 'Arabic', code: 'ARB' },
  ],
  upperPrimary: [
    // Grades 7 - 8
    { name: 'Mathematics', code: 'MATH' },
    { name: 'English', code: 'ENG' },
    { name: 'Somali', code: 'SOM' },
    { name: 'Amharic', code: 'AMH' },
    { name: 'General Science', code: 'GSCI' },
    { name: 'Social Studies', code: 'SOC' },
    { name: 'Citizenship Education', code: 'CIT' },
    { name: 'Information Technology', code: 'IT' },
    { name: 'Arabic', code: 'ARB' },
  ],
  lowerSecondary: [
    // Grades 9 - 10
    { name: 'Mathematics', code: 'MATH' },
    { name: 'English', code: 'ENG' },
    { name: 'Physics', code: 'PHY' },
    { name: 'Chemistry', code: 'CHEM' },
    { name: 'Biology', code: 'BIO' },
    { name: 'Geography', code: 'GEO' },
    { name: 'History', code: 'HIS' },
    { name: 'Citizenship Education', code: 'CIT' },
    { name: 'Information Technology', code: 'IT' },
    { name: 'Somali', code: 'SOM' },
    { name: 'Arabic', code: 'ARB' },
  ],
  upperSecondary: [
    // Grades 11 - 12
    { name: 'Mathematics', code: 'MATH' },
    { name: 'English', code: 'ENG' },
    { name: 'Physics', code: 'PHY' },
    { name: 'Chemistry', code: 'CHEM' },
    { name: 'Biology', code: 'BIO' },
    { name: 'Economics', code: 'ECO' },
    { name: 'Geography', code: 'GEO' },
    { name: 'History', code: 'HIS' },
    { name: 'Information Technology', code: 'IT' },
    { name: 'Arabic', code: 'ARB' },
  ],
};

function getBandKeyForGrade(grade: string): keyof typeof BAND_SUBJECTS {
  const numMatch = grade.match(/\d+/);
  const num = numMatch ? Number(numMatch[0]) : 10;
  if (num <= 4) return 'lowerPrimary';
  if (num <= 6) return 'middlePrimary';
  if (num <= 8) return 'upperPrimary';
  if (num <= 10) return 'lowerSecondary';
  return 'upperSecondary';
}

export function makeSubjectDocId(grade: string, term: AcademicTerm, subjectName: string): string {
  const g = grade.toLowerCase().replace(/[^a-z0-9]/g, '');
  const t = term.toLowerCase().replace(/[^a-z0-9]/g, '');
  const s = subjectName.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `sub_${g}_${t}_${s}`.slice(0, 120);
}

export function makeSubjectMarkDocId(
  studentId: string,
  year: string,
  term: AcademicTerm,
  subjectName: string
): string {
  const sid = studentId.replace(/[^a-zA-Z0-9_-]/g, '-');
  const yr = year.replace(/[^a-zA-Z0-9]/g, '');
  const t = term.toLowerCase().replace(/[^a-z0-9]/g, '');
  const s = subjectName.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${sid}__${yr}__${t}__${s}`.slice(0, 124);
}

export function buildEthiopianCurriculumDefaults(grades: string[] = [...ALL_GRADES]): GradeSubject[] {
  const list: GradeSubject[] = [];
  for (const grade of grades) {
    const band = BAND_SUBJECTS[getBandKeyForGrade(grade)];
    for (const term of ALL_TERMS) {
      band.forEach((sub, idx) => {
        list.push({
          id: makeSubjectDocId(grade, term, sub.name),
          grade,
          term,
          name: sub.name,
          code: sub.code,
          maxScore: 100,
          order: idx + 1,
        });
      });
    }
  }
  return list;
}

export function getDefaultSubjectsForGradeTerm(grade: string, term: AcademicTerm): GradeSubject[] {
  const band = BAND_SUBJECTS[getBandKeyForGrade(grade)];
  return band.map((sub, idx) => ({
    id: makeSubjectDocId(grade, term, sub.name),
    grade,
    term,
    name: sub.name,
    code: sub.code,
    maxScore: 100,
    order: idx + 1,
  }));
}

export interface WeekdayColumn {
  dateKey: string; // YYYY-MM-DD
  dayNum: number;
  dayShort: string; // Mon..Fri
  weekIndex: number; // 1..5
}

export interface WeekGroup {
  weekIndex: number;
  label: string;
  days: WeekdayColumn[];
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function generateMonthWeekdays(monthKey: string): {
  columns: WeekdayColumn[];
  weeks: WeekGroup[];
} {
  const [yrStr, moStr] = monthKey.split('-');
  const year = Number(yrStr) || 2025;
  const month = Number(moStr) || 5;
  const daysInMonth = new Date(year, month, 0).getDate();

  const columns: WeekdayColumn[] = [];
  const weeksMap = new Map<number, WeekdayColumn[]>();

  let currentWeek = 1;
  let sawWeekdayInCurrentWeek = false;

  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month - 1, d);
    const dow = dt.getDay(); // 0=Sun, 1=Mon ... 5=Fri, 6=Sat
    if (dow === 1 && sawWeekdayInCurrentWeek) {
      currentWeek += 1;
      sawWeekdayInCurrentWeek = false;
    }
    if (dow >= 1 && dow <= 5) {
      sawWeekdayInCurrentWeek = true;
      const mm = String(month).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const col: WeekdayColumn = {
        dateKey: `${year}-${mm}-${dd}`,
        dayNum: d,
        dayShort: DAY_NAMES[dow],
        weekIndex: currentWeek,
      };
      columns.push(col);
      const bucket = weeksMap.get(currentWeek) || [];
      bucket.push(col);
      weeksMap.set(currentWeek, bucket);
    }
  }

  const weeks: WeekGroup[] = Array.from(weeksMap.entries()).map(([weekIndex, days]) => ({
    weekIndex,
    label: `Week ${weekIndex}`,
    days,
  }));

  return { columns, weeks };
}
