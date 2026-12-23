import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { CBCS_SCALE } from '../../lib/cbcs';
import { exportCSV } from '../../lib/exports';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { DEPARTMENTS, GradeRecord } from '../../lib/types';
import { EmptyState, SkeletonRows, StatCell } from '../../components/ui/DataPrimitives';

export function AnalyticsView() {
  const { user, authReady, isAdmin } = useAuth();
  const { theme } = useTheme();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [deptFilter, setDeptFilter] = useState('All');

  useEffect(() => {
    const load = async () => {
      if (!authReady || !user) return;
      setLoading(true);
      try {
        const q = isAdmin
          ? query(collection(db, 'grades'), limit(250))
          : query(collection(db, 'grades'), where('professorUid', '==', user.uid), limit(150));
        const snap = await getDocs(q).catch((e) => handleFirestoreError(e, OperationType.LIST, 'grades'));
        setGrades(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) })));
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [authReady, user?.uid, isAdmin]);

  const filtered = useMemo(
    () => (deptFilter === 'All' ? grades : grades.filter((g) => g.department === deptFilter)),
    [grades, deptFilter],
  );

  const metrics = useMemo(() => {
    if (filtered.length === 0) return { avgMarks: 0, avgGP: 0, passRate: 0, backlogCount: 0 };
    const totalMarks = filtered.reduce((s, g) => s + g.totalMarks, 0);
    const totalGP = filtered.reduce((s, g) => s + g.gradePoint, 0);
    const passed = filtered.filter((g) => g.status === 'Pass').length;
    return {
      avgMarks: Math.round((totalMarks / filtered.length) * 10) / 10,
      avgGP: Math.round((totalGP / filtered.length) * 100) / 100,
      passRate: Math.round((passed / filtered.length) * 100),
      backlogCount: filtered.length - passed,
    };
  }, [filtered]);

  const gradeDist = useMemo(
    () =>
      CBCS_SCALE.map((b) => ({
        grade: b.letter,
        count: filtered.filter((g) => g.gradeLetter === b.letter).length,
      })),
    [filtered],
  );

  const deptComparison = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const g of grades) {
      const short = g.department.split(' ')[0];
      const cur = map.get(short) || { sum: 0, count: 0 };
      cur.sum += g.gradePoint;
      cur.count += 1;
      map.set(short, cur);
    }
    return Array.from(map.entries()).map(([dept, v]) => ({
      department: dept,
      avgSGPA: Math.round((v.sum / v.count) * 100) / 100,
      entries: v.count,
    }));
  }, [grades]);

  const passPie = useMemo(
    () => [
      { name: 'Passed', value: filtered.filter((g) => g.status === 'Pass').length },
      { name: 'Reappear / Fail', value: filtered.filter((g) => g.status === 'Fail').length },
    ],
    [filtered],
  );

  const semTrend = useMemo(() => {
    const map = new Map<number, { sum: number; count: number }>();
    for (const g of filtered) {
      const cur = map.get(g.semester) || { sum: 0, count: 0 };
      cur.sum += g.totalMarks;
      cur.count += 1;
      map.set(g.semester, cur);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([sem, v]) => ({
        semester: `Sem ${sem}`,
        avgMarks: Math.round((v.sum / v.count) * 10) / 10,
      }));
  }, [filtered]);

  const handleExportSummary = () => {
    exportCSV(
      'SSU_Performance_Analytics.csv',
      ['Department', 'Average Grade Point (10-pt)', 'Evaluated Records'],
      deptComparison.map((d) => [d.department, d.avgSGPA, d.entries]),
    );
    pushToast('Analytics summary exported as CSV.');
  };

  const axisColor = theme === 'dark' ? '#94a3b8' : '#475569';
  const gridColor = theme === 'dark' ? '#1E2D4A' : '#E2E8F0';
  const barColor = theme === 'dark' ? '#60A5FA' : '#0F274A';
  const pieColors = ['#15803D', '#B91C1C'];
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#111C30' : '#FFFFFF',
    border: `1px solid ${gridColor}`,
    borderRadius: '8px',
    color: theme === 'dark' ? '#F1F5F9' : '#0F172A',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#1E2D4A] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F274A] dark:text-white">Performance Analytics</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            CBCS grade distribution, department SGPA averages, pass ratios, and semester trend lines.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-[#1E2D4A] bg-white dark:bg-[#111C30]"
          >
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <button
            type="button"
            onClick={handleExportSummary}
            disabled={deptComparison.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F274A] hover:bg-[#173663] dark:bg-blue-600 rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export Summary CSV
          </button>
        </div>
      </header>

      {loading ? (
        <SkeletonRows rows={6} cols={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Not enough grade data to plot analytics"
          description="Enter marks in Marks & Grading or load the sample university dataset from Overview."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCell label="Evaluated Entries" value={filtered.length} meta={deptFilter} />
            <StatCell label="Mean Marks" value={`${metrics.avgMarks}%`} meta="Internal + External" />
            <StatCell label="Mean Grade Point" value={metrics.avgGP.toFixed(2)} meta="10-point CBCS" />
            <StatCell label="Pass Percentage" value={`${metrics.passRate}%`} meta={`${metrics.backlogCount} reappear`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">CBCS Grade Distribution</h2>
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={gradeDist}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="grade" tick={{ fill: axisColor, fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 12 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" name="Students" fill={barColor} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">Pass vs. Reappear Ratio</h2>
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={passPie} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={58} outerRadius={88} paddingAngle={2}>
                      {passPie.map((entry, idx) => (
                        <Cell key={entry.name} fill={pieColors[idx % pieColors.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '12px', color: axisColor }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">Department Average Grade Point</h2>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptComparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="department" tick={{ fill: axisColor, fontSize: 12 }} />
                    <YAxis domain={[0, 10]} tick={{ fill: axisColor, fontSize: 12 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="avgSGPA" name="Avg GP" fill="#B8934A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2D4A] rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">Average Marks by Semester</h2>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={semTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="semester" tick={{ fill: axisColor, fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: axisColor, fontSize: 12 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="avgMarks" name="Mean Marks %" stroke={barColor} strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
