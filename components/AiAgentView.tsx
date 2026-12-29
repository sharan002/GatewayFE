import React, { useEffect, useState, useCallback } from 'react';
import { Icons } from './Icons';
import {
  fetchMentorInsights,
  generateMentorPlan,
  MentorInsight,
} from './AImentorService';

interface AiAgentViewProps {
  currentUser?: {
    name?: string;
    role?: string;
  } | null;
}

type AiAgentTab = 'mentor' | 'questions';

const AiAgentView: React.FC<AiAgentViewProps> = ({ currentUser }) => {
  const [activeTab, setActiveTab] = useState<AiAgentTab>('mentor');
  const [insights, setInsights] = useState<MentorInsight[]>([]);
  const [mentorInsights, setMentorInsights] = useState<MentorInsight[]>(() => {
    try {
      const saved = localStorage.getItem('ai_mentor_insights');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [expandedUrls, setExpandedUrls] = useState<Record<string, boolean>>({});
  const [mentorLoadingUrls, setMentorLoadingUrls] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadInsights = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchMentorInsights('all', forceRefresh);
        setInsights(res.insights || []);
        setUpdatedAt(res.updatedAt || null);
      } catch (err: any) {
        setError(err?.message || 'Unable to fetch live AI Business Mentor insights.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem('ai_mentor_insights', JSON.stringify(mentorInsights));
    } catch {
      // ignore storage errors
    }
  }, [mentorInsights]);

  const handleAddToMentor = async (item: MentorInsight) => {
    const alreadyExists = mentorInsights.some((existing) => existing.sourceUrl === item.sourceUrl);
    if (!alreadyExists) {
      setMentorInsights((prev) => [item, ...prev]);
    }
    setActiveTab('mentor');

    const existingWithPlan = mentorInsights.find(
      (existing) => existing.sourceUrl === item.sourceUrl && existing.mentorPlan
    );
    if (existingWithPlan) return;

    setMentorLoadingUrls((prev) => ({ ...prev, [item.sourceUrl]: true }));
    try {
      const plan = await generateMentorPlan(item);
      setMentorInsights((prev) =>
        prev.map((entry) =>
          entry.sourceUrl === item.sourceUrl ? { ...entry, mentorPlan: plan } : entry
        )
      );
    } catch (err) {
      console.error('Failed to generate Minmini AI plan:', err);
    } finally {
      setMentorLoadingUrls((prev) => ({ ...prev, [item.sourceUrl]: false }));
    }
  };

  const handleRemoveFromMentor = (sourceUrl: string) => {
    setMentorInsights((prev) => prev.filter((item) => item.sourceUrl !== sourceUrl));
  };

  const toggleExpand = (sourceUrl: string) => {
    setExpandedUrls((prev) => ({ ...prev, [sourceUrl]: !prev[sourceUrl] }));
  };

  useEffect(() => {
    if (activeTab === 'questions' && insights.length === 0) {
      loadInsights(false);
    }
  }, [activeTab, insights.length, loadInsights]);

  return (
    <div className="w-full h-full overflow-y-auto pb-8 space-y-6">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-6 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm">
            <Icons.Bot className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
              AI Mentor
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeTab === 'questions'
                ? 'Gateway Software Solutions · 15+ Yrs EduTech Growth & Live Tech Intelligence'
                : 'AI Business Mentor · Actionable Insights for Gateway Software Solutions'}
              {currentUser?.name ? ` · ${currentUser.name}` : ''}
            </p>
          </div>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('mentor')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'mentor'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            AI Business Mentor
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'questions'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Icons.Sparkles className="w-3.5 h-3.5" />
            AI Insights
          </button>
        </div>
      </div>

      {activeTab === 'questions' ? (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex items-center justify-end gap-3">
            {updatedAt && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Updated {new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => loadInsights(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white shadow-sm transition-all"
            >
              <Icons.RefreshCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Fetching Live News...' : 'Refresh Insights'}
            </button>
          </div>

          {/* Error State */}
          {error && (
            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/60 rounded-2xl p-4 flex items-center justify-between gap-4">
              <p className="text-xs font-medium text-red-700 dark:text-red-300">{error}</p>
              <button
                type="button"
                onClick={() => loadInsights(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white"
              >
                Retry
              </button>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && !insights.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 animate-pulse"
                >
                  <div className="h-4 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-4 w-full bg-slate-100 dark:bg-slate-800/60 rounded" />
                  <div className="h-4 w-5/6 bg-slate-100 dark:bg-slate-800/60 rounded" />
                </div>
              ))}
            </div>
          ) : (
            /* Insights Topic List (Expandable) */
            <div className="space-y-2.5">
              {insights.map((item, idx) => {
                const isExpanded = !!expandedUrls[item.sourceUrl];
                return (
                  <div
                    key={`${item.sourceUrl}-${idx}`}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700/70 transition-all overflow-hidden"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleExpand(item.sourceUrl)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleExpand(item.sourceUrl);
                        }
                      }}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 cursor-pointer select-none"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex-shrink-0">
                          {item.category || 'EduTech'}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate" title={item.topic}>
                          {item.topic}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="hidden sm:inline text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          {item.sourceName}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddToMentor(item);
                          }}
                          title="Add to AI Business Mentor"
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 dark:hover:text-white transition-all"
                        >
                          <Icons.Plus className="w-4 h-4" />
                        </button>
                        <svg
                          className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-5 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {item.explanation}
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline truncate"
                          >
                            <span>Read source ({item.sourceName})</span>
                            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* AI Mentor View */
        <div className="space-y-4">
          {mentorInsights.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm">
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No insights added yet. Click the <span className="font-semibold text-emerald-600 dark:text-emerald-400">+</span> button on any insight in AI Insights to add it to AI Business Mentor.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mentorInsights.map((item, idx) => (
                <div
                  key={`${item.sourceUrl}-${idx}`}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700/70 transition-all flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                        {item.category || 'EduTech'}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 truncate">
                        {item.sourceName}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 dark:text-white" title={item.topic}>
                      {item.topic}
                    </h3>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.explanation}
                    </p>

                    {mentorLoadingUrls[item.sourceUrl] ? (
                      <div className="mt-3 p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                        <Icons.RefreshCcw className="w-3.5 h-3.5 animate-spin flex-shrink-0" />
                        <span>Minmini AI is analyzing how this helps Gateway Software Solutions &amp; how to implement it...</span>
                      </div>
                    ) : item.mentorPlan ? (
                      <div className="mt-3 p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/50 space-y-3">
                        <div>
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1">
                            How This Helps Gateway Software Solutions (Minmini AI)
                          </h4>
                          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                            {item.mentorPlan.howItHelps}
                          </p>
                        </div>

                        {item.mentorPlan.implementationSteps?.length > 0 && (
                          <div>
                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1">
                              How We Can Implement This
                            </h4>
                            <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700 dark:text-slate-200">
                              {item.mentorPlan.implementationSteps.map((step, sIdx) => (
                                <li key={sIdx} className="leading-relaxed">
                                  {step}
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}

                        {item.mentorPlan.expectedImpact && (
                          <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 pt-1 border-t border-emerald-200/60 dark:border-emerald-800/40">
                            Expected Impact: {item.mentorPlan.expectedImpact}
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline truncate"
                    >
                      <span>Read source</span>
                      <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveFromMentor(item.sourceUrl)}
                      className="text-xs font-medium text-slate-400 hover:text-red-500 transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AiAgentView;
