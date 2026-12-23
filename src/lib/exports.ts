import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CBCS_SCALE, computeCGPA, computeSGPA, formatReadableDate, getDivisionLabel } from './cbcs';
import { ASSETS, ExamSchedule, GradeRecord, UNIVERSITY_INFO, UserProfile } from './types';

function csvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCSV(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]): void {
  const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function loadImageDataUrl(src: string): Promise<string | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

const NAVY: [number, number, number] = [15, 39, 74];
const GOLD: [number, number, number] = [184, 147, 74];
const SLATE: [number, number, number] = [71, 85, 105];
const LIGHT_BG: [number, number, number] = [248, 250, 252];

export async function downloadReportCardPDF(
  student: Pick<UserProfile, 'displayName' | 'identifier' | 'department' | 'program' | 'semester'>,
  grades: GradeRecord[],
  sessionLabel?: string,
  semesterFilter?: number | 'all',
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const crestData = await loadImageDataUrl(ASSETS.crest);

  // Outer institutional frame
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.7);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.25);
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24);

  // Header band
  doc.setFillColor(...NAVY);
  doc.rect(12, 12, pageWidth - 24, 30, 'F');

  if (crestData) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(17.5, 18.5, 17, 17, 1.5, 1.5, 'F');
      doc.addImage(crestData, 'JPEG', 18.5, 19.5, 15, 15);
    } catch {
      // Fallback to text-only header if image decode fails
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(17);
  doc.text('SRI SAI UNIVERSITY, PALAMPUR', pageWidth / 2 + 5, 23, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    'Established under Himachal Pradesh Government Act · Baijnath Road, VPO Sungal, Palampur (HP) 176061',
    pageWidth / 2 + 5,
    29,
    { align: 'center' },
  );
  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('STATEMENT OF GRADES / ACADEMIC REPORT CARD (10-POINT CBCS)', pageWidth / 2 + 5, 36.5, { align: 'center' });

  // Student Metadata Block
  const filteredGrades =
    semesterFilter && semesterFilter !== 'all'
      ? grades.filter((g) => g.semester === semesterFilter)
      : grades;

  const semText =
    semesterFilter && semesterFilter !== 'all' ? `Semester ${semesterFilter}` : `Semester ${student.semester || 'All'}`;
  const sessionText = sessionLabel || filteredGrades[0]?.session || UNIVERSITY_INFO.academicSession;

  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(16, 47, pageWidth - 32, 26, 1.5, 1.5, 'FD');

  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('STUDENT NAME:', 20, 54);
  doc.text('ROLL NUMBER:', 20, 61);
  doc.text('PROGRAM:', 20, 68);

  doc.text('DEPARTMENT:', 112, 54);
  doc.text('SEMESTER:', 112, 61);
  doc.text('EXAM SESSION:', 112, 68);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(student.displayName.toUpperCase(), 48, 54);
  doc.text(student.identifier || 'N/A', 48, 61);
  doc.text(student.program || 'BCA', 48, 68);

  doc.text(student.department || 'Computer Applications', 139, 54);
  doc.text(semText, 139, 61);
  doc.text(sessionText, 139, 68);

  // Grades table
  const tableRows = filteredGrades
    .slice()
    .sort((a, b) => a.semester - b.semester || a.subjectCode.localeCompare(b.subjectCode))
    .map((g, idx) => [
      String(idx + 1),
      g.subjectCode,
      g.subjectName,
      String(g.credits),
      `${g.internalMarks} / 30`,
      `${g.externalMarks} / 70`,
      `${g.totalMarks}`,
      g.gradeLetter,
      String(g.gradePoint),
      g.status,
    ]);

  autoTable(doc, {
    startY: 79,
    margin: { left: 16, right: 16 },
    head: [['#', 'Code', 'Course Title', 'Credits', 'Internal', 'External', 'Total', 'Grade', 'GP', 'Status']],
    body: tableRows.length > 0 ? tableRows : [['—', '—', 'No published grades available for selected semester', '—', '—', '—', '—', '—', '—', '—']],
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2.6,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { fontStyle: 'bold', cellWidth: 20 },
      2: { cellWidth: 55 },
      3: { halign: 'center', cellWidth: 14 },
      4: { halign: 'center', cellWidth: 17 },
      5: { halign: 'center', cellWidth: 17 },
      6: { halign: 'center', cellWidth: 13, fontStyle: 'bold' },
      7: { halign: 'center', cellWidth: 12, fontStyle: 'bold' },
      8: { halign: 'center', cellWidth: 10 },
      9: { halign: 'center', cellWidth: 14 },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 8;
  const totalCredits = filteredGrades.reduce((sum, g) => sum + g.credits, 0);
  const earnedCredits = filteredGrades.filter((g) => g.status === 'Pass').reduce((sum, g) => sum + g.credits, 0);
  const sgpa = computeSGPA(filteredGrades);
  const cgpa = computeCGPA(grades);
  const hasBacklog = filteredGrades.some((g) => g.status === 'Fail');
  const division = getDivisionLabel(cgpa, hasBacklog);

  // Summary KPI bar
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.35);
  doc.rect(16, finalY, pageWidth - 32, 20, 'FD');

  const cols = [
    { label: 'CREDITS EARNED', value: `${earnedCredits} / ${totalCredits}` },
    { label: 'SEMESTER SGPA', value: sgpa.toFixed(2) },
    { label: 'CUMULATIVE CGPA', value: cgpa.toFixed(2) },
    { label: 'RESULT STANDING', value: hasBacklog ? 'REAPPEAR' : 'PASSED' },
  ];
  const colW = (pageWidth - 32) / cols.length;
  cols.forEach((c, idx) => {
    const cx = 16 + colW * idx + colW / 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...SLATE);
    doc.text(c.label, cx, finalY + 7, { align: 'center' });
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text(c.value, cx, finalY + 14.5, { align: 'center' });
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...SLATE);
  doc.text(`Classification: ${division}`, 16, finalY + 26);

  // CBCS Grade Key Legend
  const legendY = Math.min(finalY + 34, pageHeight - 72);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...NAVY);
  doc.text('10-POINT INDIAN CBCS GRADING SCALE REFERENCE', 16, legendY);

  autoTable(doc, {
    startY: legendY + 2,
    margin: { left: 16, right: 16 },
    head: [['Grade', 'O', 'A+', 'A', 'B+', 'B', 'C', 'P', 'F']],
    body: [
      ['Marks %', ...CBCS_SCALE.map((b) => `${b.minPercent}–${b.maxPercent}`)],
      ['Point', ...CBCS_SCALE.map((b) => String(b.gradePoint))],
    ],
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 1.6, halign: 'center', lineColor: [203, 213, 225] },
    headStyles: { fillColor: [241, 245, 249], textColor: NAVY, fontStyle: 'bold' },
  });

  // Signatures
  const sigY = pageHeight - 28;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(20, sigY, 64, sigY);
  doc.line(83, sigY, 127, sigY);
  doc.line(146, sigY, 190, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...NAVY);
  doc.text('Prepared By', 42, sigY + 4.5, { align: 'center' });
  doc.text('Head of Department', 105, sigY + 4.5, { align: 'center' });
  doc.text('Controller of Examinations', 168, sigY + 4.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...SLATE);
  doc.text(
    `Generated electronically on ${new Date().toLocaleDateString('en-IN')} · Sri Sai University, Palampur Examination Portal (Academic Project Demo)`,
    pageWidth / 2,
    pageHeight - 15,
    { align: 'center' },
  );

  doc.save(`SSU_ReportCard_${student.identifier || 'Student'}_Sem${semesterFilter === 'all' ? 'All' : semesterFilter ?? student.semester}.pdf`);
}

export async function downloadAdmitCardPDF(
  student: Pick<UserProfile, 'displayName' | 'identifier' | 'department' | 'program' | 'semester'>,
  schedules: ExamSchedule[],
  sessionLabel?: string,
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const crestData = await loadImageDataUrl(ASSETS.crest);

  // Border frame
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.7);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.25);
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24);

  // Header
  doc.setFillColor(...NAVY);
  doc.rect(12, 12, pageWidth - 24, 30, 'F');
  if (crestData) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(17.5, 18.5, 17, 17, 1.5, 1.5, 'F');
      doc.addImage(crestData, 'JPEG', 18.5, 19.5, 15, 15);
    } catch {
      // ignore decode error
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(17);
  doc.text('SRI SAI UNIVERSITY, PALAMPUR', pageWidth / 2 + 5, 23, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Office of the Controller of Examinations · VPO Sungal, Palampur, HP — 176061', pageWidth / 2 + 5, 29, {
    align: 'center',
  });
  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('ADMIT CARD / EXAMINATION HALL TICKET', pageWidth / 2 + 5, 36.5, { align: 'center' });

  // Candidate box + photo frame
  const activeSession = sessionLabel || schedules[0]?.session || UNIVERSITY_INFO.academicSession;
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(203, 213, 225);
  doc.rect(16, 48, 138, 36, 'FD');

  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.35);
  doc.rect(158, 48, 36, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...SLATE);
  doc.text('Affix Recent', 176, 63, { align: 'center' });
  doc.text('Passport Size', 176, 67, { align: 'center' });
  doc.text('Photograph', 176, 71, { align: 'center' });

  const fields = [
    ['Candidate Name', student.displayName.toUpperCase()],
    ['Roll Number', student.identifier || 'N/A'],
    ['Department', student.department || 'Computer Applications'],
    ['Program & Semester', `${student.program || 'BCA'} · Semester ${student.semester || '—'}`],
    ['Examination Session', activeSession],
  ];

  fields.forEach(([label, val], i) => {
    const y = 55 + i * 6.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...NAVY);
    doc.text(`${label}:`, 20, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(val, 58, y);
  });

  // Examination Timetable
  const sorted = schedules.slice().sort((a, b) => a.examDate.localeCompare(b.examDate) || a.startTime.localeCompare(b.startTime));
  const bodyRows = sorted.map((s, idx) => [
    String(idx + 1),
    formatReadableDate(s.examDate),
    `${s.startTime} – ${s.endTime}`,
    s.subjectCode,
    s.subjectName,
    s.room,
    '',
  ]);

  autoTable(doc, {
    startY: 92,
    margin: { left: 16, right: 16 },
    head: [['#', 'Date', 'Time', 'Code', 'Subject Title', 'Hall / Room', 'Invigilator Sign']],
    body: bodyRows.length > 0 ? bodyRows : [['—', '—', '—', '—', 'No published examinations assigned yet', '—', '—']],
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      minCellHeight: 9,
      valign: 'middle',
    },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { halign: 'center', cellWidth: 24 },
      2: { halign: 'center', cellWidth: 24 },
      3: { fontStyle: 'bold', cellWidth: 20 },
      4: { cellWidth: 50 },
      5: { cellWidth: 28 },
      6: { cellWidth: 24 },
    },
  });

  const instructionsY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 170) + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...NAVY);
  doc.text('IMPORTANT INSTRUCTIONS FOR CANDIDATES', 16, instructionsY);

  const rules = [
    '1. Candidates must bring this printed Admit Card along with a valid University ID card to every examination.',
    '2. Report to the allotted examination hall at least 20 minutes prior to the scheduled start time.',
    '3. Electronic gadgets, smartwatches, mobile phones, and unauthorized notes are strictly prohibited inside the hall.',
    '4. Verify subject code, date, and hall number carefully. Report discrepancies to the Controller of Examinations.',
    '5. Retain this signed hall ticket safely until official results and grade sheets are published.',
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...SLATE);
  rules.forEach((rule, i) => {
    doc.text(rule, 16, instructionsY + 6 + i * 5.2, { maxWidth: pageWidth - 32 });
  });

  // Signatures
  const sigY = pageHeight - 30;
  doc.setDrawColor(148, 163, 184);
  doc.line(22, sigY, 72, sigY);
  doc.line(138, sigY, 188, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...NAVY);
  doc.text('Signature of Candidate', 47, sigY + 4.5, { align: 'center' });
  doc.text('Controller of Examinations', 163, sigY + 4.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...SLATE);
  doc.text(
    `Issued electronically on ${new Date().toLocaleDateString('en-IN')} · Sri Sai University, Palampur`,
    pageWidth / 2,
    pageHeight - 15,
    { align: 'center' },
  );

  doc.save(`SSU_AdmitCard_${student.identifier || 'Student'}.pdf`);
}
