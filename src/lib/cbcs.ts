import { ExamSchedule, GradeLetter, GradeRecord } from './types';

export interface CbcsBand {
  letter: GradeLetter;
  gradePoint: number;
  minPercent: number;
  maxPercent: number;
  description: string;
  outcome: 'Pass' | 'Fail';
}

export const CBCS_SCALE: CbcsBand[] = [
  { letter: 'O', gradePoint: 10, minPercent: 90, maxPercent: 100, description: 'Outstanding', outcome: 'Pass' },
  { letter: 'A+', gradePoint: 9, minPercent: 80, maxPercent: 89, description: 'Excellent', outcome: 'Pass' },
  { letter: 'A', gradePoint: 8, minPercent: 70, maxPercent: 79, description: 'Very Good', outcome: 'Pass' },
  { letter: 'B+', gradePoint: 7, minPercent: 60, maxPercent: 69, description: 'Good', outcome: 'Pass' },
  { letter: 'B', gradePoint: 6, minPercent: 50, maxPercent: 59, description: 'Above Average', outcome: 'Pass' },
  { letter: 'C', gradePoint: 5, minPercent: 45, maxPercent: 49, description: 'Average', outcome: 'Pass' },
  { letter: 'P', gradePoint: 4, minPercent: 40, maxPercent: 44, description: 'Pass', outcome: 'Pass' },
  { letter: 'F', gradePoint: 0, minPercent: 0, maxPercent: 39, description: 'Fail / Reappear', outcome: 'Fail' },
];

export function computeCbcsGrade(internalMarks: number, externalMarks: number, maxTotal = 100): {
  totalMarks: number;
  percentage: number;
  gradeLetter: GradeLetter;
  gradePoint: number;
  status: 'Pass' | 'Fail';
  description: string;
} {
  const safeInternal = Number.isFinite(internalMarks) ? Math.max(0, internalMarks) : 0;
  const safeExternal = Number.isFinite(externalMarks) ? Math.max(0, externalMarks) : 0;
  const totalMarks = Math.round((safeInternal + safeExternal) * 100) / 100;
  const percentage = maxTotal > 0 ? Math.min(100, (totalMarks / maxTotal) * 100) : 0;

  const band =
    CBCS_SCALE.find((b) => percentage >= b.minPercent) ?? CBCS_SCALE[CBCS_SCALE.length - 1];

  return {
    totalMarks,
    percentage: Math.round(percentage * 10) / 10,
    gradeLetter: band.letter,
    gradePoint: band.gradePoint,
    status: band.outcome,
    description: band.description,
  };
}

export function computeSGPA(grades: Pick<GradeRecord, 'credits' | 'gradePoint'>[]): number {
  let totalCredits = 0;
  let weightedPoints = 0;
  for (const g of grades) {
    const credits = Number.isFinite(g.credits) && g.credits > 0 ? g.credits : 0;
    totalCredits += credits;
    weightedPoints += credits * (g.gradePoint ?? 0);
  }
  if (totalCredits === 0) return 0;
  return Math.round((weightedPoints / totalCredits) * 100) / 100;
}

export function computeCGPA(grades: Pick<GradeRecord, 'semester' | 'credits' | 'gradePoint'>[]): number {
  return computeSGPA(grades);
}

export function getDivisionLabel(cgpa: number, hasBacklog: boolean): string {
  if (hasBacklog) return 'Promoted with Reappear';
  if (cgpa >= 8.5) return 'First Division with Distinction';
  if (cgpa >= 6.5) return 'First Division';
  if (cgpa >= 5.0) return 'Second Division';
  if (cgpa >= 4.0) return 'Pass Division';
  return 'Not Qualified';
}

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function findRoomConflict(
  candidate: Pick<ExamSchedule, 'examDate' | 'startTime' | 'endTime' | 'room' | 'session'> & { id?: string },
  existing: ExamSchedule[],
): ExamSchedule | null {
  const cStart = parseTimeToMinutes(candidate.startTime);
  const cEnd = parseTimeToMinutes(candidate.endTime);

  for (const item of existing) {
    if (candidate.id && item.id === candidate.id) continue;
    if (item.examDate !== candidate.examDate) continue;
    if (item.room.trim().toLowerCase() !== candidate.room.trim().toLowerCase()) continue;

    const iStart = parseTimeToMinutes(item.startTime);
    const iEnd = parseTimeToMinutes(item.endTime);
    if (cStart < iEnd && iStart < cEnd) {
      return item;
    }
  }
  return null;
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimestamp(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  if (value instanceof Date) {
    return value.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  if (typeof value === 'string') {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    }
  }
  return 'Recent';
}
