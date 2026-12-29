import React, { useEffect, useRef, useState } from 'react';
import { apiService } from '../services/api';
import { MasterbotStatisticQuestion, StatisticInsightsResponse } from '../types';
import { Icons } from './Icons';

interface AskMinminiFollowupProps {
  question: MasterbotStatisticQuestion;
  data: StatisticInsightsResponse;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

const getDataSliceForChart = (chartKey: string, d: StatisticInsightsResponse): unknown => {
  switch (chartKey) {
    case 'source_volume_bar':
    case 'source_benchmark_bullet':
    case 'source_revenue_treemap':
      return { totals: d.totals, topSources: d.topSources };
    case 'counsellor_outcomes_stacked':
    case 'counsellor_target_bullet':
    case 'counsellor_remarks_scatter':
      return { totals: d.totals, topCounsellors: d.topCounsellors };
    case 'program_status_grouped':
      return { totals: d.totals, programByStatus: d.programByStatus };
    case 'course_dropoff_bar':
    case 'course_bubble':
    case 'course_revenue_treemap':
    case 'course_status_stacked':
      return { totals: d.totals, topCourses: d.topCourses };
    case 'pipeline_stages_bar':
      return { totals: d.totals, pipelineStageCounts: d.pipelineStageCounts };
    case 'status_donut':
      return { totals: d.totals, statusCounts: d.statusCounts };
    case 'lead_pool_waterfall':
    case 'revenue_waterfall':
    case 'conversion_funnel':
      return { totals: d.totals };
    case 'course_fees_boxplot':
      return { courseFeesBoxPlot: d.courseFeesBoxPlot };
    case 'stage_score_violin':
      return { stageScoreViolin: d.stageScoreViolin };
    case 'enrolled_remarks_histogram':
      return { enrolledRemarkBuckets: d.enrolledRemarkBuckets };
    case 'first_response_histogram':
      return { respBuckets: d.respBuckets };
    case 'counsellor_course_heatmap':
      return { counsellorCourseHeat: d.counsellorCourseHeat };
    case 'source_course_heatmap':
      return { sourceCourseHeat: d.sourceCourseHeat };
    case 'source_outcome_sankey':
      return { sankeySources: d.sankeySources };
    case 'reassign_outcome_sankey':
      return { sankeyReassigns: d.sankeyReassigns };
    case 'daily_leads_line':
      return { dailyTrend: d.dailyTrend };
    case 'monthly_revenue_area':
      return { monthlyRevenue: d.monthlyRevenue };
    case 'course_sparklines':
      return { courseSparklines: d.courseSparklines };
    case 'reassign_trend_line':
      return { reassignTrend: d.reassignTrend };
    case 'source_mix_stacked':
      return { sourceMonthlyStacked: d.sourceMonthlyStacked };
    case 'day_hour_heatmap':
      return { dayHourGrid: d.dayHourGrid };
    case 'batch_gantt':
      return { batchGantt: d.batchGantt };
    case 'city_bubble_map':
    case 'state_choropleth_map':
    case 'enrolled_city_bubble_map':
      return { cityGeo: d.cityGeo.slice(0, 15), stateGeo: d.stateGeo.slice(0, 15) };
    default:
      return { totals: d.totals };
  }
};

const QUICK_PROMPTS = [
  'Why is this happening?',
  'What action should we take?',
  'Summarize key takeaway',
];

const renderFormattedText = (text: string) => {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-bold text-slate-900 dark:text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
};

const AskMinminiFollowup: React.FC<AskMinminiFollowupProps> = ({ question, data }) => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const sendFollowUp = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || loading) return;

    const nextHistory: ChatTurn[] = [...messages, { role: 'user', text: query }];
    setMessages(nextHistory);
    if (!textOverride) setInput('');
    setError('');
    setLoading(true);

    try {
      const res = await apiService.askMinminiQuestionFollowup({
        question: question.question,
        category: question.category,
        chartType: question.chartType,
        chartKey: question.chartKey,
        dataSlice: getDataSliceForChart(question.chartKey, data),
        followUp: query,
        history: messages,
      });
      setMessages([...nextHistory, { role: 'assistant', text: res.answer }]);
    } catch (err: any) {
      setError(err?.message || 'Minmini AI could not answer right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-200/70 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/60 via-white to-blue-50/40 dark:from-indigo-950/25 dark:via-slate-900 dark:to-slate-900 p-3.5 sm:p-4 space-y-3 shadow-2xs">
      {/* Header + Quick Prompts */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <Icons.Sparkles className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-extrabold text-slate-900 dark:text-white tracking-tight">
              Ask Minmini
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Follow-up on this chart
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => sendFollowUp(prompt)}
              className="rounded-full border border-indigo-200/90 dark:border-indigo-800/80 bg-white dark:bg-slate-800/90 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 dark:hover:bg-indigo-600 dark:hover:text-white transition-all shadow-2xs disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
          {messages.length > 0 && !loading && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setError('');
              }}
              className="rounded-full px-2 py-1 text-[11px] font-bold text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
              title="Clear conversation"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Chat Messages */}
      {(messages.length > 0 || loading) && (
        <div
          ref={scrollRef}
          className="space-y-2.5 max-h-72 overflow-y-auto rounded-xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/70 dark:border-slate-800 p-3 custom-scrollbar"
        >
          {messages.map((m, idx) =>
            m.role === 'user' ? (
              <div key={idx} className="flex justify-end">
                <div className="w-fit max-w-[80%] rounded-2xl rounded-br-sm bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-3.5 py-2 text-xs font-medium leading-relaxed shadow-xs">
                  {m.text}
                </div>
              </div>
            ) : (
              <div key={idx} className="flex items-start gap-2 justify-start">
                <div className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0 mt-0.5 border border-indigo-200/70 dark:border-indigo-800">
                  <Icons.Bot className="w-3.5 h-3.5" />
                </div>
                <div className="w-fit max-w-[88%] rounded-2xl rounded-tl-sm bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line shadow-2xs">
                  {renderFormattedText(m.text)}
                </div>
              </div>
            )
          )}
          {loading && (
            <div className="flex items-center gap-2 justify-start">
              <div className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0 border border-indigo-200/70 dark:border-indigo-800">
                <Icons.Bot className="w-3.5 h-3.5" />
              </div>
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 shadow-2xs">
                <Icons.RefreshCcw className="w-3.5 h-3.5 animate-spin" />
                <span>Minmini is analyzing this chart...</span>
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 px-1">{error}</p>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendFollowUp();
        }}
        className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-1.5 shadow-2xs focus-within:ring-2 focus-within:ring-indigo-500/40 focus-within:border-indigo-500 transition-all"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Minmini about this chart or metric..."
          disabled={loading}
          className="flex-1 bg-transparent px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs disabled:opacity-40 transition-all shrink-0 cursor-pointer"
        >
          <Icons.Send className="w-3.5 h-3.5" />
          <span>Ask</span>
        </button>
      </form>
    </div>
  );
};

export default AskMinminiFollowup;
