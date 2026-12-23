import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { computeCbcsGrade } from './cbcs';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface StarterSubjectDef {
  id: string;
  code: string;
  name: string;
  department: string;
  program: string;
  semester: number;
  credits: number;
  professorName: string;
  maxInternal: number;
  maxExternal: number;
}

export const STARTER_SUBJECTS: StarterSubjectDef[] = [
  {
    id: 'subj-bca601',
    code: 'BCA-601',
    name: 'Cloud Computing & Virtualization',
    department: 'Computer Applications',
    program: 'BCA',
    semester: 6,
    credits: 4,
    professorName: 'Dr. Arvind Sharma',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-bca602',
    code: 'BCA-602',
    name: 'Artificial Intelligence Fundamentals',
    department: 'Computer Applications',
    program: 'BCA',
    semester: 6,
    credits: 4,
    professorName: 'Prof. Meenakshi Katoch',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-bca603',
    code: 'BCA-603',
    name: 'Full-Stack Web Engineering',
    department: 'Computer Applications',
    program: 'BCA',
    semester: 6,
    credits: 4,
    professorName: 'Prof. Rohit Rana',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-bca604',
    code: 'BCA-604',
    name: 'Information Security & Cyber Laws',
    department: 'Computer Applications',
    program: 'BCA',
    semester: 6,
    credits: 3,
    professorName: 'Dr. Sunita Verma',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-bca501',
    code: 'BCA-501',
    name: 'Database Management Systems',
    department: 'Computer Applications',
    program: 'BCA',
    semester: 5,
    credits: 4,
    professorName: 'Prof. Rohit Rana',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-bca401',
    code: 'BCA-401',
    name: 'Data Structures & Algorithms',
    department: 'Computer Applications',
    program: 'BCA',
    semester: 4,
    credits: 4,
    professorName: 'Dr. Arvind Sharma',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-bca301',
    code: 'BCA-301',
    name: 'Object-Oriented Programming in Java',
    department: 'Computer Applications',
    program: 'BCA',
    semester: 3,
    credits: 4,
    professorName: 'Prof. Meenakshi Katoch',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-cse501',
    code: 'CSE-501',
    name: 'Operating Systems Design',
    department: 'Engineering & Technology',
    program: 'B.Tech CSE',
    semester: 5,
    credits: 4,
    professorName: 'Dr. Vivek Thakur',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-cse301',
    code: 'CSE-301',
    name: 'Computer Networks & Protocols',
    department: 'Engineering & Technology',
    program: 'B.Tech CSE',
    semester: 3,
    credits: 4,
    professorName: 'Dr. Vivek Thakur',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-pha401',
    code: 'PHM-401',
    name: 'Pharmacology & Therapeutics',
    department: 'Pharmacy',
    program: 'B.Pharm',
    semester: 4,
    credits: 4,
    professorName: 'Dr. Neha Dogra',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-mba201',
    code: 'MBA-201',
    name: 'Corporate Financial Management',
    department: 'Management & Business Administration',
    program: 'MBA',
    semester: 2,
    credits: 4,
    professorName: 'Dr. Rajeshwar Guleria',
    maxInternal: 30,
    maxExternal: 70,
  },
  {
    id: 'subj-llb201',
    code: 'LLB-201',
    name: 'Constitutional Law of India',
    department: 'Legal Studies',
    program: 'LL.B',
    semester: 2,
    credits: 4,
    professorName: 'Dr. Pankaj Sood',
    maxInternal: 30,
    maxExternal: 70,
  },
];

/**
 * Adds starter Sri Sai University subjects that do not already exist in Firestore.
 * Safe to invoke multiple times without creating duplicate course codes.
 */
export async function seedStarterSubjects(adminUid: string): Promise<number> {
  const existingSnap = await getDocs(
    query(collection(db, 'subjects'), where('credits', '>', 0), limit(100)),
  ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'subjects'));

  const existingCodes = new Set(existingSnap.docs.map((d) => String(d.data().code || '').toUpperCase()));
  const toAdd = STARTER_SUBJECTS.filter((s) => !existingCodes.has(s.code.toUpperCase()));

  if (toAdd.length === 0) return 0;

  const batch = writeBatch(db);
  const now = serverTimestamp();
  for (const s of toAdd) {
    batch.set(doc(db, 'subjects', s.id), {
      code: s.code,
      name: s.name,
      department: s.department,
      program: s.program,
      semester: s.semester,
      credits: s.credits,
      professorUid: adminUid,
      professorName: s.professorName,
      maxInternal: s.maxInternal,
      maxExternal: s.maxExternal,
      createdAt: now,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
    return toAdd.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'subjects');
  }
}

/**
 * Seeds a realistic, Sri Sai University Palampur academic dataset once.
 * Guarded by /systemMeta/sampleSeed so repeated clicks never duplicate records.
 */
export async function seedUniversitySampleData(adminUid: string, adminName: string): Promise<'seeded' | 'already-seeded'> {
  const sentinelRef = doc(db, 'systemMeta', 'sampleSeed');
  try {
    const snap = await getDoc(sentinelRef);
    if (snap.exists() && snap.data().seeded === true) {
      return 'already-seeded';
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'systemMeta/sampleSeed');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  const subjects = STARTER_SUBJECTS.map((s) => ({ ...s, professorUid: adminUid }));

  for (const s of subjects) {
    batch.set(doc(db, 'subjects', s.id), { ...s, createdAt: now, updatedAt: now });
  }

  const schedules = [
    {
      id: 'sch-bca601',
      subjectId: 'subj-bca601',
      subjectCode: 'BCA-601',
      subjectName: 'Cloud Computing & Virtualization',
      department: 'Computer Applications',
      program: 'BCA',
      semester: 6,
      examDate: '2026-12-28',
      startTime: '09:30',
      endTime: '12:30',
      room: 'Block A · Hall 101',
      invigilatorName: 'Dr. Arvind Sharma',
      session: 'End-Term Dec 2026',
      published: true,
    },
    {
      id: 'sch-bca602',
      subjectId: 'subj-bca602',
      subjectCode: 'BCA-602',
      subjectName: 'Artificial Intelligence Fundamentals',
      department: 'Computer Applications',
      program: 'BCA',
      semester: 6,
      examDate: '2026-12-30',
      startTime: '09:30',
      endTime: '12:30',
      room: 'Block A · Hall 102',
      invigilatorName: 'Prof. Meenakshi Katoch',
      session: 'End-Term Dec 2026',
      published: true,
    },
    {
      id: 'sch-bca603',
      subjectId: 'subj-bca603',
      subjectCode: 'BCA-603',
      subjectName: 'Full-Stack Web Engineering',
      department: 'Computer Applications',
      program: 'BCA',
      semester: 6,
      examDate: '2027-01-02',
      startTime: '14:00',
      endTime: '17:00',
      room: 'Block B · Lab 201',
      invigilatorName: 'Prof. Rohit Rana',
      session: 'End-Term Dec 2026',
      published: true,
    },
    {
      id: 'sch-bca604',
      subjectId: 'subj-bca604',
      subjectCode: 'BCA-604',
      subjectName: 'Information Security & Cyber Laws',
      department: 'Computer Applications',
      program: 'BCA',
      semester: 6,
      examDate: '2027-01-05',
      startTime: '09:30',
      endTime: '12:30',
      room: 'Library Reading Hall',
      invigilatorName: 'Dr. Sunita Verma',
      session: 'End-Term Dec 2026',
      published: true,
    },
    {
      id: 'sch-cse501',
      subjectId: 'subj-cse501',
      subjectCode: 'CSE-501',
      subjectName: 'Operating Systems Design',
      department: 'Engineering & Technology',
      program: 'B.Tech CSE',
      semester: 5,
      examDate: '2026-12-29',
      startTime: '09:30',
      endTime: '12:30',
      room: 'Block C · Auditorium',
      invigilatorName: 'Dr. Vivek Thakur',
      session: 'End-Term Dec 2026',
      published: true,
    },
    {
      id: 'sch-pha401',
      subjectId: 'subj-pha401',
      subjectCode: 'PHM-401',
      subjectName: 'Pharmacology & Therapeutics',
      department: 'Pharmacy',
      program: 'B.Pharm',
      semester: 4,
      examDate: '2027-01-04',
      startTime: '14:00',
      endTime: '17:00',
      room: 'Pharmacy Block · Room 302',
      invigilatorName: 'Dr. Neha Dogra',
      session: 'End-Term Dec 2026',
      published: true,
    },
  ];

  for (const sch of schedules) {
    batch.set(doc(db, 'examSchedules', sch.id), {
      ...sch,
      createdByUid: adminUid,
      createdAt: now,
      updatedAt: now,
    });
  }

  const byId = (id: string) => subjects.find((s) => s.id === id) || subjects[0];

  const sampleGradesInput = [
    { id: 'grd-demo-1', studentUid: adminUid, studentName: adminName, rollNumber: 'SSU/BCA/23/001', subj: byId('subj-bca601'), internal: 28, external: 64 },
    { id: 'grd-demo-2', studentUid: adminUid, studentName: adminName, rollNumber: 'SSU/BCA/23/001', subj: byId('subj-bca602'), internal: 27, external: 59 },
    { id: 'grd-demo-3', studentUid: adminUid, studentName: adminName, rollNumber: 'SSU/BCA/23/001', subj: byId('subj-bca603'), internal: 29, external: 63 },
    { id: 'grd-demo-4', studentUid: adminUid, studentName: adminName, rollNumber: 'SSU/BCA/23/001', subj: byId('subj-bca604'), internal: 25, external: 52 },
    { id: 'grd-demo-5', studentUid: adminUid, studentName: adminName, rollNumber: 'SSU/BCA/23/001', subj: byId('subj-bca501'), internal: 26, external: 57 },
    { id: 'grd-demo-6', studentUid: 'sample-stu-02', studentName: 'Ananya Choudhary', rollNumber: 'SSU/BCA/23/002', subj: byId('subj-bca601'), internal: 26, external: 58 },
    { id: 'grd-demo-7', studentUid: 'sample-stu-03', studentName: 'Karan Thakur', rollNumber: 'SSU/BCA/23/003', subj: byId('subj-bca602'), internal: 19, external: 37 },
    { id: 'grd-demo-8', studentUid: 'sample-stu-04', studentName: 'Priya Kashyap', rollNumber: 'SSU/BCA/23/004', subj: byId('subj-bca603'), internal: 29, external: 65 },
    { id: 'grd-demo-9', studentUid: 'sample-stu-05', studentName: 'Rohan Jamwal', rollNumber: 'SSU/BCA/23/005', subj: byId('subj-bca604'), internal: 12, external: 22 },
    { id: 'grd-demo-10', studentUid: 'sample-stu-06', studentName: 'Simran Pathania', rollNumber: 'SSU/CSE/24/011', subj: byId('subj-cse501'), internal: 25, external: 55 },
    { id: 'grd-demo-11', studentUid: 'sample-stu-07', studentName: 'Aditya Mahajan', rollNumber: 'SSU/PHM/24/008', subj: byId('subj-pha401'), internal: 24, external: 51 },
    { id: 'grd-demo-12', studentUid: 'sample-stu-08', studentName: 'Kritika Sood', rollNumber: 'SSU/MBA/25/014', subj: byId('subj-mba201'), internal: 27, external: 61 },
  ];

  for (const row of sampleGradesInput) {
    const calc = computeCbcsGrade(row.internal, row.external, row.subj.maxInternal + row.subj.maxExternal);
    batch.set(doc(db, 'grades', row.id), {
      studentUid: row.studentUid,
      studentName: row.studentName,
      rollNumber: row.rollNumber,
      subjectId: row.subj.id,
      subjectCode: row.subj.code,
      subjectName: row.subj.name,
      department: row.subj.department,
      program: row.subj.program,
      semester: row.subj.semester,
      credits: row.subj.credits,
      session: 'End-Term Dec 2026',
      internalMarks: row.internal,
      externalMarks: row.external,
      totalMarks: calc.totalMarks,
      gradeLetter: calc.gradeLetter,
      gradePoint: calc.gradePoint,
      status: calc.status,
      published: true,
      professorUid: adminUid,
      updatedByUid: adminUid,
      createdAt: now,
      updatedAt: now,
    });
  }

  batch.set(doc(db, 'reEvaluations', 'app-demo-1'), {
    gradeId: 'grd-demo-7',
    studentUid: 'sample-stu-03',
    studentName: 'Karan Thakur',
    rollNumber: 'SSU/BCA/23/003',
    subjectCode: 'BCA-602',
    subjectName: 'Artificial Intelligence Fundamentals',
    department: 'Computer Applications',
    professorUid: adminUid,
    previousTotal: 56,
    previousGrade: 'B',
    reason: 'Requesting re-totalling of Section C search-algorithm derivations in the external theory booklet.',
    status: 'Submitted',
    reviewerRemarks: '',
    reviewedByUid: '',
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'notifications', 'notif-demo-1'), {
    recipientUid: 'all',
    audience: 'all',
    title: 'End-Term Dec 2026 Date Sheet Published',
    message: 'Final examination schedules for BCA Semester 6, B.Tech CSE, and B.Pharm are now live. Download your hall ticket from Admit Card.',
    category: 'Schedule',
    read: false,
    senderUid: adminUid,
    createdAt: now,
  });

  batch.set(doc(db, 'notifications', 'notif-demo-2'), {
    recipientUid: 'all',
    audience: 'all',
    title: 'CBCS Results & Re-evaluation Window Open',
    message: 'Published marksheets are available under Results. Students may submit re-evaluation appeals within 10 working days.',
    category: 'Grade',
    read: false,
    senderUid: adminUid,
    createdAt: now,
  });

  batch.set(sentinelRef, {
    seeded: true,
    seededByUid: adminUid,
    updatedAt: now,
  });

  try {
    await batch.commit();
    return 'seeded';
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'systemMeta/sampleSeed');
  }
}
