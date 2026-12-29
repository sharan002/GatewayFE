import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiService } from '../services/api';
import { MasterbotStatisticQuestion, StatisticInsightsResponse, User } from '../types';
import { Icons } from './Icons';
import AskMinminiFollowup from './AskMinminiFollowup';
import {
  buildMetricsSummary,
  CATEGORY_BADGE,
  getDefault30d,
  renderChartByKey,
  toYmd,
} from './StatisticTab';

interface AiQuestionsTabProps {
  currentUser: User | null;
}

const AiQuestionsTab: React.FC<AiQuestionsTabProps> = ({ currentUser }) => {
  const isAdmin = currentUser?.role === 'admin';
  const defaultRange = getDefault30d();
  const [fromDate, setFromDate] = useState(defaultRange.from);
  const [toDate, setToDate] = useState(defaultRange.to);
  const [counsellor, setCounsellor] = useState('');

  const [data, setData] = useState<StatisticInsightsResponse | null>(null);
  const [questions, setQuestions] = useState<MasterbotStatisticQuestion[]>([]);
  const [refreshCount, setRefreshCount] = useState(0);
  const [loadingData, setLoadingData] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [error, setError] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [pinnedKeys, setPinnedKeys] = useState<Set<string>>(new Set());
  const [movingKey, setMovingKey] = useState<string | null>(null);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  useEffect(() => {
    apiService
      .fetchPinnedStatisticQuestions()
      .then((res) => {
        setPinnedKeys(new Set((res.questions || []).map((q) => q.chartKey)));
      })
      .catch(() => {});
  }, []);

  const handleMoveToMain = async (q: MasterbotStatisticQuestion, e: React.MouseEvent) => {
    e.stopPropagation();
    if (movingKey) return;
    const isAlreadyPinned = pinnedKeys.has(q.chartKey);
    try {
      setMovingKey(q.chartKey);
      const res = isAlreadyPinned
        ? await apiService.unpinStatisticQuestion(q.chartKey)
        : await apiService.pinStatisticQuestion(q);
      setPinnedKeys(new Set((res.questions || []).map((item) => item.chartKey)));
    } catch (err: any) {
      setError(err?.message || 'Failed to update Statistic list');
    } finally {
      setMovingKey(null);
    }
  };

  const questionHistoryRef = useRef<string[]>([]);

  const generateRandom10 = useCallback(
    async (
      insights: StatisticInsightsResponse,
      nextRefresh: number,
      currentQs: MasterbotStatisticQuestion[]
    ) => {
      try {
        setLoadingQuestions(true);
        const res = await apiService.generateAiRandomQuestions({
          excludeQuestions: questionHistoryRef.current.slice(-20),
          excludeChartKeys: currentQs.map((q) => q.chartKey),
          metricsSummary: buildMetricsSummary(insights),
          refreshCount: nextRefresh,
        });
        setQuestions(res.questions || []);
        questionHistoryRef.current = [
          ...questionHistoryRef.current.slice(-20),
          ...(res.questions || []).map((q) => q.question),
        ];
      } catch (err: any) {
        setError(err?.message || 'Minmini AI failed to generate random questions');
      } finally {
        setLoadingQuestions(false);
      }
    },
    []
  );

  const loadInsights = useCallback(async () => {
    try {
      setLoadingData(true);
      setError('');

      const insightsPromise = apiService.fetchStatisticInsights({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        counsellor: isAdmin && counsellor ? counsellor : undefined,
      });

      if (questions.length === 0) {
        const [res] = await Promise.all([
          insightsPromise,
          generateRandom10(
            {
              totals: {
                totalLeads: 0, totalEnrolled: 0, totalActive: 0, totalNotInterested: 0,
                totalIrrelevant: 0, totalContacted: 0, totalQualified: 0, totalDemoBooked: 0,
                totalBilled: 0, totalPaid: 0, totalPending: 0, totalOverdue: 0,
              },
              statusCounts: { Hot: 0, Warm: 0, Cold: 0 },
              topSources: [],
              topCourses: [],
              topCounsellors: [],
            } as unknown as StatisticInsightsResponse,
            0,
            []
          ),
        ]);
        setData(res);
      } else {
        const res = await insightsPromise;
        setData(res);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load AI Insights data');
    } finally {
      setLoadingData(false);
    }
  }, [fromDate, toDate, counsellor, isAdmin]);

  useEffect(() => {
    loadInsights();
  }, [loadInsights]);

  const handleRefreshQuestions = () => {
    if (!data || loadingQuestions) return;
    const next = refreshCount + 1;
    setRefreshCount(next);
    setExpandedIds(new Set());
    generateRandom10(data, next, questions);
  };

  return (
    <div className="space-y-5">
      {/* Control Bar */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-3 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-300">
            <Icons.Sparkles className="w-3.5 h-3.5" />
            <span>Minmini AI • Random 10 Questions</span>
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Set #{refreshCount + 1}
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
            aria-label="AI Insights from date"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={toDate}
            min={fromDate || undefined}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="AI Insights to date"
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

          <button
            type="button"
            onClick={handleRefreshQuestions}
            disabled={!data || loadingQuestions || loadingData}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm active:scale-95 transition-all disabled:opacity-60"
          >
            <Icons.RefreshCcw className={`w-3.5 h-3.5 ${loadingQuestions ? 'animate-spin' : ''}`} />
            <span>{loadingQuestions ? 'Loading Next 10...' : 'Refresh (Next 10)'}</span>
          </button>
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
          <span>Minmini AI is generating 10 random CRM questions with live data...</span>
        </div>
      ) : data && questions.length > 0 ? (
        <>
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {questions.length} AI Insights — Click any question to expand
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
            {questions.map((q) => {
              const isExpanded = expandedIds.has(q.id);
              const isPinned = pinnedKeys.has(q.chartKey);
              const isMoving = movingKey === q.chartKey;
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
                        {q.question}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleMoveToMain(q, e)}
                        disabled={isMoving}
                        aria-label={isPinned ? 'Added to AI Statistics (click to remove)' : 'Move to Main (AI Statistics Tab)'}
                        className={`w-7 h-7 rounded-full flex items-center justify-center border transition-all ${
                          isPinned
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-indigo-50 text-indigo-600 border-indigo-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800'
                        } disabled:opacity-50`}
                        title={isPinned ? 'Added to AI Statistics (click to remove)' : 'Move to Main (AI Statistics Tab)'}
                      >
                        {isMoving ? (
                          <Icons.RefreshCcw className="w-3.5 h-3.5 animate-spin" />
                        ) : isPinned ? (
                          <Icons.CheckCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Icons.Plus className="w-4 h-4" />
                        )}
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
      ) : null}
    </div>
  );
};

export default AiQuestionsTab;
