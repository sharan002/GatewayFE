import React, { useCallback, useEffect, useState } from 'react';
import { apiService } from '../services/api';
import { MasterbotStatisticQuestion, StatisticInsightsResponse, User } from '../types';
import { Icons } from './Icons';
import AskMinminiFollowup from './AskMinminiFollowup';
import {
  BarChartViz,
  BoxPlotViz,
  BulletChartViz,
  DonutChartViz,
  FunnelViz,
  GanttViz,
  GroupedStackedBarViz,
  HeatmapViz,
  HistogramViz,
  IndiaGeoMapViz,
  LineAreaChartViz,
  SankeyViz,
  ScatterBubbleViz,
  SparklineGridViz,
  TreemapViz,
  ViolinPlotViz,
  WaterfallChartViz,
} from './StatisticCharts';

interface StatisticTabProps {
  currentUser: User | null;
  onGoToAiQuestions?: () => void;
}

export const CATEGORY_BADGE: Record<MasterbotStatisticQuestion['category'], string> = {
  Comparison: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  'Trends over time': 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
  Composition: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  Distribution: 'bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300',
  Relationships: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  'Process and flow': 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300',
  Geographic: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOUR_LABELS = ['00–04', '04–08', '08–12', '12–16', '16–20', '20–24'];

export const renderChartByKey = (chartKey: string, d: StatisticInsightsResponse): React.ReactNode => {
  switch (chartKey) {
    case 'source_volume_bar':
      return (
        <BarChartViz
          items={d.topSources.slice(0, 7).map((s) => ({
            label: s.source,
            value: s.total,
            subValue: `${s.courseEnrolled ?? s.enrolled} course • ${s.internshipEnrolled ?? 0} intern`,
          }))}
          unit=" leads"
        />
      );
    case 'counsellor_outcomes_stacked':
      return (
        <GroupedStackedBarViz
          stacked={true}
          rows={d.topCounsellors.slice(0, 7).map((c) => ({
            label: c.counsellor,
            segments: [
              { name: 'Course Enrolled', value: c.courseEnrolled ?? c.enrolled, color: '#10b981' },
              { name: 'Internship Enrolled', value: c.internshipEnrolled ?? 0, color: '#14b8a6' },
              { name: 'Active', value: c.active, color: '#3b82f6' },
              { name: 'Closed', value: c.closed, color: '#94a3b8' },
            ],
          }))}
        />
      );
    case 'counsellor_target_bullet':
      return (
        <BulletChartViz
          rows={d.topCounsellors.slice(0, 7).map((c) => ({
            label: c.counsellor,
            actual: c.paid,
            target: c.target,
            isCurrency: true,
          }))}
        />
      );
    case 'course_dropoff_bar':
      return (
        <BarChartViz
          items={[...d.topCourses]
            .sort((a, b) => b.dropped - a.dropped)
            .slice(0, 7)
            .map((c) => ({
              label: c.course,
              value: c.dropped,
              subValue: c.total > 0 ? `${((c.dropped / c.total) * 100).toFixed(0)}% of ${c.total}` : '0%',
              color: '#ef4444',
            }))}
          unit=" lost"
        />
      );
    case 'program_status_grouped':
      return (
        <GroupedStackedBarViz
          stacked={false}
          rows={d.programByStatus.map((p) => ({
            label: p.program,
            segments: [
              { name: 'Hot', value: p.Hot, color: '#ef4444' },
              { name: 'Warm', value: p.Warm, color: '#f59e0b' },
              { name: 'Cold', value: p.Cold, color: '#3b82f6' },
            ],
          }))}
        />
      );
    case 'source_benchmark_bullet':
      return (
        <BulletChartViz
          rows={d.topSources.slice(0, 7).map((s) => ({
            label: s.source,
            actual: s.total > 0 ? (s.enrolled / s.total) * 100 : 0,
            target: 15,
            isCurrency: false,
          }))}
        />
      );
    case 'daily_leads_line':
      return (
        <LineAreaChartViz
          labels={d.dailyTrend.map((r) => r.period)}
          series={[
            { name: 'New Leads', values: d.dailyTrend.map((r) => r.total), color: '#3b82f6' },
            { name: 'Course Enrolled', values: d.dailyTrend.map((r) => r.courseEnrolled ?? r.enrolled), color: '#10b981' },
            { name: 'Internship Enrolled', values: d.dailyTrend.map((r) => r.internshipEnrolled ?? 0), color: '#14b8a6' },
          ]}
        />
      );
    case 'monthly_revenue_area':
      return (
        <LineAreaChartViz
          area={true}
          isCurrency={true}
          labels={d.monthlyRevenue.map((r) => r.period)}
          series={[
            { name: 'Billed', values: d.monthlyRevenue.map((r) => r.billed), color: '#6366f1' },
            { name: 'Paid', values: d.monthlyRevenue.map((r) => r.paid), color: '#10b981' },
          ]}
        />
      );
    case 'course_sparklines':
      return (
        <SparklineGridViz
          items={d.courseSparklines.map((c) => ({
            title: c.course,
            total: c.total,
            sub: `${c.courseEnrolled ?? c.enrolled} course • ${c.internshipEnrolled ?? 0} intern`,
            series: c.series,
          }))}
        />
      );
    case 'reassign_trend_line':
      return (
        <LineAreaChartViz
          labels={d.reassignTrend.map((r) => r.period)}
          series={[{ name: 'Auto-Reassignments', values: d.reassignTrend.map((r) => r.count), color: '#f97316' }]}
        />
      );
    case 'status_donut':
      return (
        <DonutChartViz
          centerLabel="Leads"
          slices={[
            { label: 'Hot', value: d.statusCounts.Hot, color: '#ef4444' },
            { label: 'Warm', value: d.statusCounts.Warm, color: '#f59e0b' },
            { label: 'Cold', value: d.statusCounts.Cold, color: '#3b82f6' },
          ]}
        />
      );
    case 'lead_pool_waterfall':
      return (
        <WaterfallChartViz
          steps={[
            { label: 'Captured', value: d.totals.totalLeads, type: 'start' },
            { label: 'Not Int.', value: d.totals.totalNotInterested, type: 'minus' },
            { label: 'Irrelevant', value: d.totals.totalIrrelevant, type: 'minus' },
            { label: 'Course Enr.', value: d.totals.totalCourseEnrolled ?? d.totals.totalEnrolled, type: 'minus' },
            { label: 'Intern Enr.', value: d.totals.totalInternshipEnrolled ?? 0, type: 'minus' },
            { label: 'Active', value: d.totals.totalActive, type: 'total' },
          ]}
        />
      );
    case 'course_revenue_treemap':
      return (
        <TreemapViz
          isCurrency={true}
          items={d.topCourses.map((c) => ({ label: c.course, value: c.paid }))}
        />
      );
    case 'source_revenue_treemap':
      return (
        <TreemapViz
          isCurrency={true}
          items={d.topSources.map((s) => ({ label: s.source, value: s.paid }))}
        />
      );
    case 'pipeline_stages_bar':
      return (
        <BarChartViz
          items={(d.pipelineStageCounts || []).map((p) => ({
            label: p.stage,
            value: p.count,
          }))}
          unit=" leads"
        />
      );
    case 'course_status_stacked':
      return (
        <GroupedStackedBarViz
          stacked={true}
          rows={d.topCourses.slice(0, 7).map((c) => ({
            label: c.course,
            segments: [
              { name: 'Hot', value: c.Hot || 0, color: '#ef4444' },
              { name: 'Warm', value: c.Warm || 0, color: '#f59e0b' },
              { name: 'Cold', value: c.Cold || 0, color: '#3b82f6' },
            ],
          }))}
        />
      );
    case 'source_course_heatmap':
      return (
        <HeatmapViz
          rowLabels={d.sourceCourseHeat?.sources || []}
          colLabels={(d.sourceCourseHeat?.courses || []).map((c) => (c.length > 12 ? `${c.slice(0, 11)}…` : c))}
          matrix={(d.sourceCourseHeat?.rows || []).map((r) => r.values)}
        />
      );
    case 'source_mix_stacked': {
      const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
      return (
        <GroupedStackedBarViz
          stacked={true}
          rows={d.sourceMonthlyStacked.rows.map((r) => ({
            label: r.period,
            segments: d.sourceMonthlyStacked.sources.map((src, idx) => ({
              name: src,
              value: r.values[src] || 0,
              color: colors[idx % colors.length],
            })),
          }))}
        />
      );
    }
    case 'revenue_waterfall':
      return (
        <WaterfallChartViz
          isCurrency={true}
          steps={[
            { label: 'Billed', value: d.totals.totalBilled, type: 'start' },
            { label: 'Collected', value: d.totals.totalPaid, type: 'minus' },
            { label: 'Overdue', value: d.totals.totalOverdue, type: 'minus' },
            { label: 'Upcoming', value: d.totals.totalPending, type: 'total' },
          ]}
        />
      );
    case 'first_response_histogram':
      return <HistogramViz buckets={d.respBuckets} color="#6366f1" />;
    case 'course_fees_boxplot':
      return (
        <BoxPlotViz
          items={d.courseFeesBoxPlot.map((c) => ({
            label: c.course,
            min: c.min,
            q1: c.q1,
            median: c.median,
            q3: c.q3,
            max: c.max,
            count: c.count,
          }))}
        />
      );
    case 'stage_score_violin':
      return <ViolinPlotViz items={d.stageScoreViolin} />;
    case 'enrolled_remarks_histogram':
      return <HistogramViz buckets={d.enrolledRemarkBuckets} color="#10b981" />;
    case 'day_hour_heatmap':
      return <HeatmapViz rowLabels={DAY_LABELS} colLabels={HOUR_LABELS} matrix={d.dayHourGrid} />;
    case 'counsellor_remarks_scatter':
      return (
        <ScatterBubbleViz
          xLabel="Avg Remarks / Lead"
          yLabel="Conversion %"
          points={d.topCounsellors
            .filter((c) => c.total >= 3)
            .map((c) => ({
              label: c.counsellor,
              x: c.total > 0 ? c.remarks / c.total : 0,
              y: c.total > 0 ? (c.enrolled / c.total) * 100 : 0,
            }))}
        />
      );
    case 'course_bubble':
      return (
        <GroupedStackedBarViz
          stacked={false}
          rows={d.topCourses.slice(0, 7).map((c) => ({
            label: c.course,
            segments: [
              { name: 'Total Leads', value: c.total, color: '#3b82f6' },
              { name: 'Course Enrolled', value: c.courseEnrolled ?? c.enrolled, color: '#10b981' },
              { name: 'Internship Enrolled', value: c.internshipEnrolled ?? 0, color: '#14b8a6' },
            ],
          }))}
        />
      );
    case 'counsellor_course_heatmap':
      return (
        <HeatmapViz
          rowLabels={d.counsellorCourseHeat.counsellors}
          colLabels={d.counsellorCourseHeat.courses.map((c) => (c.length > 12 ? `${c.slice(0, 11)}…` : c))}
          matrix={d.counsellorCourseHeat.rows.map((r) => r.values)}
        />
      );
    case 'conversion_funnel':
      return (
        <FunnelViz
          steps={[
            { label: 'Total Captured', value: d.totals.totalLeads, color: '#3b82f6' },
            { label: 'Contacted (Remarked)', value: d.totals.totalContacted, color: '#6366f1' },
            { label: 'Qualified', value: d.totals.totalQualified, color: '#8b5cf6' },
            { label: 'Demo Booked', value: d.totals.totalDemoBooked, color: '#f59e0b' },
            { label: 'Course Enrolled', value: d.totals.totalCourseEnrolled ?? d.totals.totalEnrolled, color: '#10b981' },
            { label: 'Internship Enrolled', value: d.totals.totalInternshipEnrolled ?? 0, color: '#14b8a6' },
          ]}
        />
      );
    case 'source_outcome_sankey':
      return <SankeyViz links={d.sankeySources} />;
    case 'reassign_outcome_sankey':
      return <SankeyViz links={d.sankeyReassigns} />;
    case 'batch_gantt':
      return <GanttViz batches={d.batchGantt} />;
    case 'city_bubble_map':
      return <IndiaGeoMapViz cities={d.cityGeo} states={d.stateGeo} mode="bubble" />;
    case 'state_choropleth_map':
      return <IndiaGeoMapViz cities={d.cityGeo} states={d.stateGeo} mode="choropleth" />;
    case 'enrolled_city_bubble_map':
      return <IndiaGeoMapViz cities={d.cityGeo} states={d.stateGeo} mode="bubble" enrolledOnly={true} />;
    default:
      return null;
  }
};

export const buildMetricsSummary = (d: StatisticInsightsResponse) => ({
  totals: d.totals,
  statusCounts: d.statusCounts,
  topSources: d.topSources.slice(0, 5).map((s) => ({ source: s.source, total: s.total, enrolled: s.enrolled })),
  topCourses: d.topCourses.slice(0, 5).map((c) => ({ course: c.course, total: c.total, enrolled: c.enrolled, paid: c.paid })),
  topCounsellors: d.topCounsellors.slice(0, 5).map((u) => ({ counsellor: u.counsellor, total: u.total, enrolled: u.enrolled, paid: u.paid })),
});

export const toYmd = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const getDefault30d = () => {
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() - 29);
  return { from: toYmd(start), to: toYmd(now) };
};

const StatisticTab: React.FC<StatisticTabProps> = ({ currentUser, onGoToAiQuestions }) => {
  const isAdmin = currentUser?.role === 'admin';
  const defaultRange = getDefault30d();
  const [fromDate, setFromDate] = useState(defaultRange.from);
  const [toDate, setToDate] = useState(defaultRange.to);
  const [counsellor, setCounsellor] = useState('');

  const [data, setData] = useState<StatisticInsightsResponse | null>(null);
  const [questions, setQuestions] = useState<MasterbotStatisticQuestion[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [error, setError] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const loadPinnedQuestions = useCallback(async () => {
    try {
      setLoadingQuestions(true);
      const res = await apiService.fetchPinnedStatisticQuestions();
      setQuestions(res.questions || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Statistic questions');
    } finally {
      setLoadingQuestions(false);
    }
  }, []);

  const handleRemovePinned = async (chartKey: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await apiService.unpinStatisticQuestion(chartKey);
      setQuestions(res.questions || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to remove question');
    }
  };

  const loadInsights = useCallback(async () => {
    try {
      setLoadingData(true);
      setError('');
      const [res] = await Promise.all([
        apiService.fetchStatisticInsights({
          fromDate: fromDate || undefined,
          toDate: toDate || undefined,
          counsellor: isAdmin && counsellor ? counsellor : undefined,
        }),
        loadPinnedQuestions(),
      ]);
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load statistic insights');
    } finally {
      setLoadingData(false);
    }
  }, [fromDate, toDate, counsellor, isAdmin, loadPinnedQuestions]);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  return (
    <div className="space-y-5">
      {/* Control Bar */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-3 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-300">
            <Icons.Bot className="w-3.5 h-3.5" />
            <span>Minmini AI • {questions.length} / 25 Main Questions</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                const t = toYmd(new Date());
                setFromDate(t);
                setToDate(t);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                fromDate === toYmd(new Date()) && toDate === toYmd(new Date())
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                const r = getDefault30d();
                setFromDate(r.from);
                setToDate(r.to);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                fromDate === defaultRange.from && toDate === defaultRange.to
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              30D
            </button>
            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                !fromDate && !toDate
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              All Time
            </button>
          </div>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="Statistic from date"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={toDate}
            min={fromDate || undefined}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="Statistic to date"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
          />

          {isAdmin && data?.topCounsellors && (
            <select
              value={counsellor}
              onChange={(e) => setCounsellor(e.target.value)}
              aria-label="Filter by counsellor"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <option value="">All Counsellors</option>
              {data.topCounsellors
                .map((c) => c.counsellor)
                .filter((c) => c && c !== 'Unassigned')
                .map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
            </select>
          )}

          {(fromDate !== defaultRange.from || toDate !== defaultRange.to || counsellor) && (
            <button
              type="button"
              onClick={() => {
                setFromDate(defaultRange.from);
                setToDate(defaultRange.to);
                setCounsellor('');
              }}
              className="rounded-xl px-2.5 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {(loadingData || (loadingQuestions && questions.length === 0)) ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex items-center justify-center gap-3 text-sm font-semibold text-slate-500 dark:text-slate-400">
          <Icons.RefreshCcw className="w-5 h-5 animate-spin text-indigo-600" />
          <span>Minmini AI is analyzing CRM data and loading 25 manager questions...</span>
        </div>
      ) : data ? (
        <>
          {questions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 sm:p-14 text-center space-y-3 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
                <Icons.BarChart2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                0 Questions in AI Statistics
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Open <strong>AI Insights</strong> and click <strong>+</strong> on any question you want to track here.
              </p>
              {onGoToAiQuestions && (
                <button
                  type="button"
                  onClick={onGoToAiQuestions}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all"
                >
                  <Icons.Sparkles className="w-3.5 h-3.5" />
                  <span>Browse AI Insights →</span>
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {questions.length} Question{questions.length === 1 ? '' : 's'} — Click any question to expand
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedIds((prev) =>
                      prev.size === questions.length ? new Set() : new Set(questions.map((q) => q.id))
                    )
                  }
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {expandedIds.size === questions.length ? 'Collapse All' : 'Expand All'}
                </button>
              </div>

              <div className={`space-y-2.5 transition-opacity ${loadingQuestions ? 'opacity-60 pointer-events-none' : ''}`}>
                {questions.map((q, idx) => {
                  const isExpanded = expandedIds.has(q.id);
                  return (
                    <section
                      key={q.id}
                      className={`rounded-2xl border bg-white dark:bg-slate-900 shadow-xs transition-all overflow-hidden ${
                        isExpanded
                          ? 'border-indigo-300 dark:border-indigo-700 ring-2 ring-indigo-500/15'
                          : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => toggleExpanded(q.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleExpanded(q.id);
                          }
                        }}
                        className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${CATEGORY_BADGE[q.category]}`}>
                              {q.category}
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {q.chartType}
                            </span>
                          </div>
                          <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                            {idx + 1}. {q.question}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => handleRemovePinned(q.chartKey, e)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            title="Remove from AI Statistics"
                          >
                            <Icons.Trash className="w-4 h-4" />
                          </button>
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                              isExpanded
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            <Icons.ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3 bg-slate-50/40 dark:bg-slate-950/30">
                          <p className="text-xs text-slate-500 dark:text-slate-400">{q.insight}</p>
                          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4">
                            {renderChartByKey(q.chartKey, data)}
                          </div>
                          <AskMinminiFollowup question={q} data={data} />
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </>
      ) : null}
    </div>
  );
};

export default StatisticTab;
