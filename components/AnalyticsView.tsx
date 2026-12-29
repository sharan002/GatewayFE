import React, { useState } from 'react';
import { User } from '../types';
import { Icons } from './Icons';
import StatisticTab from './StatisticTab';
import AiQuestionsTab from './AiQuestionsTab';

interface AnalyticsViewProps {
  currentUser: User | null;
}

type StatisticSection = 'statistic' | 'ai-questions';

const AnalyticsView: React.FC<AnalyticsViewProps> = ({ currentUser }) => {
  const [section, setSection] = useState<StatisticSection>('statistic');

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-2 sm:px-6 pb-10 space-y-5 custom-scrollbar">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Icons.BarChart2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
              {section === 'statistic' ? 'AI Statistics' : 'AI Insights'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {section === 'statistic'
                ? 'Your pinned CRM manager questions (up to 25)'
                : 'Random 10 Minmini AI CRM questions with live data & refresh'}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200/70 dark:border-slate-700/70 shrink-0">
          <button
            type="button"
            onClick={() => setSection('statistic')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              section === 'statistic'
                ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            AI Statistics
          </button>
          <button
            type="button"
            onClick={() => setSection('ai-questions')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              section === 'ai-questions'
                ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Icons.Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>AI Insights</span>
          </button>
        </div>
      </div>

      {section === 'statistic' ? (
        <StatisticTab currentUser={currentUser} onGoToAiQuestions={() => setSection('ai-questions')} />
      ) : (
        <AiQuestionsTab currentUser={currentUser} />
      )}
    </div>
  );
};

export default AnalyticsView;
