import React, { useState, useEffect, useRef } from 'react';
import { apiService } from '../../services/api';
import { Icons } from '../Icons';
import {
  exportMasterReportPdf,
  exportMasterReportDoc,
  type ReportKpiCard,
} from '../../utils/masterReportExport';

interface MasterChatPanelProps {
  onOpenLead?: (leadId: string) => void;
  currentUser?: {
    id?: string;
    username?: string;
    role?: string;
  };
}

export interface ChatChartItem {
  label: string;
  value: number;
  displayValue?: string;
  sublabel?: string;
  secondaryValue?: number;
  secondaryLabel?: string;
}

export interface ChatChartSpec {
  id: string;
  type: 'bar' | 'donut' | 'line' | 'funnel' | 'column';
  title: string;
  unit?: string;
  centerLabel?: string;
  centerValue?: string;
  primarySeriesLabel?: string;
  secondarySeriesLabel?: string;
  items: ChatChartItem[];
}

interface ReportMeta {
  question?: string;
  period?: string;
  generatedAt?: string;
  generatedBy?: string;
  kpis?: ReportKpiCard[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: any[];
  charts?: ChatChartSpec[];
  isReport?: boolean;
  reportTitle?: string;
  reportMeta?: ReportMeta | null;
  toolActivity?: string;
  verified?: boolean;
  createdAt: Date;
}

const CHART_PALETTE = [
  '#2563eb', // blue-600
  '#10b981', // emerald-500
  '#f59e0b', // amber-500
  '#8b5cf6', // violet-500
  '#ef4444', // red-500
  '#06b6d4', // cyan-500
  '#ec4899', // pink-500
  '#64748b', // slate-500
];

const InlineChartCard: React.FC<{ chart: ChatChartSpec }> = ({ chart }) => {
  const items = Array.isArray(chart.items) ? chart.items.filter((i) => i && i.label) : [];
  if (!items.length) return null;

  if (chart.type === 'donut') {
    const total = items.reduce((sum, item) => sum + Math.max(0, Number(item.value) || 0), 0);
    const radius = 42;
    const circumference = 2 * Math.PI * radius;
    let cumulative = 0;

    return (
      <div className="mt-2.5 p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80">
        <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
          {chart.title}
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-3.5">
          <div className="relative w-28 h-28 shrink-0">
            <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-700"
                strokeWidth="12"
              />
              {total > 0 &&
                items.map((item, idx) => {
                  const val = Math.max(0, Number(item.value) || 0);
                  if (val <= 0) return null;
                  const frac = val / total;
                  const dashLen = frac * circumference;
                  const offset = -cumulative * circumference;
                  cumulative += frac;
                  return (
                    <circle
                      key={idx}
                      cx="55"
                      cy="55"
                      r={radius}
                      fill="none"
                      stroke={CHART_PALETTE[idx % CHART_PALETTE.length]}
                      strokeWidth="12"
                      strokeDasharray={`${dashLen} ${circumference}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
            </svg>
            {(chart.centerValue || chart.centerLabel) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1 pointer-events-none">
                {chart.centerValue && (
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 leading-tight truncate max-w-[72px]">
                    {chart.centerValue}
                  </span>
                )}
                {chart.centerLabel && (
                  <span className="text-[9px] text-slate-500 dark:text-slate-400 leading-tight">
                    {chart.centerLabel}
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="flex-1 w-full space-y-1.5 min-w-0">
            {items.map((item, idx) => {
              const val = Math.max(0, Number(item.value) || 0);
              const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
              return (
                <div key={idx} className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }}
                    />
                    <span className="truncate text-slate-700 dark:text-slate-300 font-medium">
                      {item.label}
                    </span>
                  </div>
                  <div className="shrink-0 text-right font-semibold text-slate-800 dark:text-slate-100">
                    {item.displayValue || val.toLocaleString('en-IN')}{' '}
                    <span className="font-normal text-slate-500 dark:text-slate-400 text-[10px]">
                      ({pct}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (chart.type === 'line') {
    const W = 320;
    const H = 120;
    const padX = 18;
    const padY = 16;
    const vals = items.map((i) => Math.max(0, Number(i.value) || 0));
    const maxV = Math.max(1, ...vals);
    const minV = 0;
    const spanX = W - padX * 2;
    const spanY = H - padY * 2;
    const pts = vals.map((v, idx) => {
      const x = items.length === 1 ? W / 2 : padX + (idx / (items.length - 1)) * spanX;
      const y = padY + spanY - ((v - minV) / (maxV - minV || 1)) * spanY;
      return { x, y, v, item: items[idx] };
    });
    const polylinePts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPts = `${pts[0].x.toFixed(1)},${H - padY} ${polylinePts} ${pts[pts.length - 1].x.toFixed(1)},${H - padY}`;

    return (
      <div className="mt-2.5 p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80">
        <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-2">
          {chart.title}
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28 overflow-visible">
          <defs>
            <linearGradient id={`lineGrad_${chart.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line x1={padX} y1={H - padY} x2={W - padX} y2={H - padY} stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth="1" />
          <line x1={padX} y1={padY} x2={W - padX} y2={padY} stroke="currentColor" strokeDasharray="3 3" className="text-slate-200 dark:text-slate-700" strokeWidth="1" />
          {pts.length > 1 && <polygon points={areaPts} fill={`url(#lineGrad_${chart.id})`} />}
          {pts.length > 1 && (
            <polyline fill="none" stroke="#2563eb" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" points={polylinePts} />
          )}
          {pts.map((p, idx) => (
            <g key={idx}>
              <circle cx={p.x} cy={p.y} r="3.5" fill="#2563eb" stroke="#ffffff" strokeWidth="1.5" />
              <text x={p.x} y={Math.max(10, p.y - 7)} textAnchor="middle" className="fill-slate-700 dark:fill-slate-200 text-[8.5px] font-semibold">
                {p.item.displayValue || `${p.v.toLocaleString('en-IN')}${chart.unit === '%' ? '%' : ''}`}
              </text>
            </g>
          ))}
        </svg>
        <div className="flex items-center justify-between gap-1 mt-1 px-1">
          {items.map((item, idx) => (
            <span key={idx} className="text-[9.5px] text-slate-500 dark:text-slate-400 truncate text-center flex-1">
              {item.label}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (chart.type === 'funnel') {
    const maxVal = Math.max(1, ...items.map((i) => Math.max(0, Number(i.value) || 0)));
    return (
      <div className="mt-2.5 p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80">
        <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
          {chart.title}
        </div>
        <div className="space-y-1.5">
          {items.map((item, idx) => {
            const val = Math.max(0, Number(item.value) || 0);
            const widthPct = val > 0 ? Math.max(18, (val / maxVal) * 100) : 12;
            const sharePct = maxVal > 0 ? ((val / maxVal) * 100).toFixed(0) : '0';
            const color = CHART_PALETTE[idx % CHART_PALETTE.length];
            return (
              <div key={idx} className="flex items-center gap-2 text-[11px]">
                <span className="w-24 shrink-0 truncate font-medium text-slate-700 dark:text-slate-300">
                  {item.label}
                </span>
                <div className="flex-1 flex justify-center">
                  <div
                    className="h-5 rounded-md flex items-center justify-center text-[10px] font-semibold text-white px-2 transition-all duration-300"
                    style={{ width: `${widthPct}%`, backgroundColor: color }}
                  >
                    {item.displayValue || val.toLocaleString('en-IN')}
                  </div>
                </div>
                <span className="w-9 shrink-0 text-right text-[10px] text-slate-500 dark:text-slate-400">
                  {sharePct}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (chart.type === 'column') {
    const maxVal = Math.max(
      1,
      ...items.map((i) => Math.max(Number(i.value) || 0, Number(i.secondaryValue) || 0))
    );
    const hasSecondary = items.some((i) => Number(i.secondaryValue) > 0);
    return (
      <div className="mt-2.5 p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            {chart.title}
          </div>
          {hasSecondary && (
            <div className="flex items-center gap-2.5 text-[9.5px] text-slate-500 dark:text-slate-400 shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-blue-600" />
                {chart.primarySeriesLabel || 'Primary'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-slate-300 dark:bg-slate-600" />
                {chart.secondarySeriesLabel || 'Target / Total'}
              </span>
            </div>
          )}
        </div>
        <div className="flex items-end justify-around gap-2 h-32 pt-4 pb-1 border-b border-slate-200/80 dark:border-slate-700/80">
          {items.map((item, idx) => {
            const val = Math.max(0, Number(item.value) || 0);
            const sec = Math.max(0, Number(item.secondaryValue) || 0);
            const h1 = val > 0 ? Math.max(8, (val / maxVal) * 100) : 0;
            const h2 = sec > 0 ? Math.max(8, (sec / maxVal) * 100) : 0;
            const color = hasSecondary ? '#2563eb' : CHART_PALETTE[idx % CHART_PALETTE.length];
            return (
              <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end min-w-0">
                <span className="text-[9.5px] font-semibold text-slate-700 dark:text-slate-200 mb-1 truncate max-w-full">
                  {item.displayValue || `${val.toLocaleString('en-IN')}${chart.unit === '%' ? '%' : ''}`}
                </span>
                <div className="w-full flex items-end justify-center gap-1 h-20">
                  <div
                    className="w-3.5 sm:w-4 rounded-t-md transition-all duration-300"
                    style={{ height: `${h1}%`, backgroundColor: color }}
                  />
                  {hasSecondary && (
                    <div
                      className="w-3.5 sm:w-4 rounded-t-md bg-slate-300 dark:bg-slate-600 transition-all duration-300"
                      style={{ height: `${h2}%` }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-start justify-around gap-2 mt-1.5">
          {items.map((item, idx) => (
            <div key={idx} className="flex-1 text-center min-w-0">
              <div className="text-[10px] font-medium text-slate-700 dark:text-slate-300 truncate">
                {item.label}
              </div>
              {item.sublabel && (
                <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                  {item.sublabel}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Bar Chart
  const maxVal = Math.max(
    1,
    ...items.map((i) => Math.max(Number(i.value) || 0, Number(i.secondaryValue) || 0))
  );

  return (
    <div className="mt-2.5 p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80">
      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
        {chart.title}
      </div>
      <div className="space-y-2">
        {items.map((item, idx) => {
          const val = Math.max(0, Number(item.value) || 0);
          const sec = Math.max(0, Number(item.secondaryValue) || 0);
          const primaryPct = Math.min(100, (val / maxVal) * 100);
          const secondaryPct = sec > 0 ? Math.min(100, (sec / maxVal) * 100) : 0;
          const color = CHART_PALETTE[idx % CHART_PALETTE.length];

          return (
            <div key={idx} className="space-y-0.5">
              <div className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                  {item.label}
                </span>
                <span className="shrink-0 font-semibold text-slate-800 dark:text-slate-100 text-[10.5px]">
                  {item.displayValue || `${val.toLocaleString('en-IN')}${chart.unit === '%' ? '%' : ''}`}
                </span>
              </div>
              <div className="relative h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-700/70 overflow-hidden">
                {secondaryPct > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-slate-300 dark:bg-slate-600"
                    style={{ width: `${secondaryPct}%` }}
                  />
                )}
                <div
                  className="relative h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${val > 0 ? Math.max(3, primaryPct) : 0}%`,
                    backgroundColor: color,
                  }}
                />
              </div>
              {(item.sublabel || item.secondaryLabel) && (
                <div className="flex items-center justify-between text-[9.5px] text-slate-500 dark:text-slate-400">
                  <span>{item.sublabel || ''}</span>
                  <span>{item.secondaryLabel || ''}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const DEFAULT_SUGGESTED_QUESTIONS = [
  "How many leads came in today, broken down by source?",
  "Which counsellor has the highest conversion rate this month?",
  "What is this month's revenue summary and pending balance?",
  "Who is behind on monthly target pace?",
  "Which course enrolled students have overdue installments?",
];

const DEFAULT_STATISTICS_QUESTIONS = [
  "Compare conversion rates between Meta Ads and Website this month",
  "Compare Victoria vs Bindhu on leads, conversions, and fee collection",
  "What is the funnel drop-off rate across pipeline stages this month?",
  "Compare this month vs last month leads, registrations, and revenue",
  "What is the fee collection ratio (paid vs pending vs overdue) in Course Enrolled?",
];

const DEFAULT_REPORT_POOL = [
  "/Report Overall CRM performance across Leads Tab, Course Enrolled, and Internship Enrolled this month",
  "/Report Compare all counsellors across all performance fields this month",
  "/Report Revenue collection, pending fees, and overdue installments across Course Enrolled and Internship Enrolled",
  "/Report Lead source ROI and conversion funnel drop-off analysis for Leads Tab this month",
  "/Report Course Enrolled students, fees, batches, and pending balances",
  "/Report Compare Meta Ads vs Website across Leads Tab, Course Enrolled, and revenue this month",
  "/Report Compare Victoria vs Bindhu across all counsellor fields and targets",
  "/Report Why Leads Tab leads are dropping off before Course Enrolled",
  "/Report Course-wise demand, Course Enrolled counts, and fee collection performance",
  "/Report This month vs last month Leads Tab, Course Enrolled, Internship Enrolled, and revenue growth",
  "/Report Today's live CRM activity across Leads Tab, Course Enrolled, stage transitions, and follow-ups",
  "/Report Batch timetable, trainer workload, and Course Enrolled student attendance overview",
];

const DEFAULT_REPORT_QUESTIONS = DEFAULT_REPORT_POOL.slice(0, 5);

export const MasterChatPanel: React.FC<MasterChatPanelProps> = ({ onOpenLead, currentUser }) => {
  // Strictly Admin-only: Do not render anything for counsellors, HR, or non-admin users
  if (currentUser?.role !== 'admin') {
    return null;
  }

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<Record<string, 'pdf' | 'doc' | null>>({});
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [showSessionsList, setShowSessionsList] = useState(false);
  const [showStatsPanel, setShowStatsPanel] = useState(false);
  const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>(DEFAULT_SUGGESTED_QUESTIONS);
  const [questionPool, setQuestionPool] = useState<string[]>(DEFAULT_SUGGESTED_QUESTIONS);
  const dismissedQuestionsRef = useRef<Set<string>>(new Set());
  const [statsQuestions, setStatsQuestions] = useState<string[]>(DEFAULT_STATISTICS_QUESTIONS);
  const [statsPool, setStatsPool] = useState<string[]>(DEFAULT_STATISTICS_QUESTIONS);
  const dismissedStatsRef = useRef<Set<string>>(new Set());
  const [reportQuestions, setReportQuestions] = useState<string[]>(DEFAULT_REPORT_QUESTIONS);
  const [reportPool, setReportPool] = useState<string[]>(DEFAULT_REPORT_POOL);
  const dismissedReportRef = useRef<Set<string>>(new Set());
  const [suggestionMeta, setSuggestionMeta] = useState<{
    cycleLabel?: string;
    nextSwitchAt?: string;
    summaryTag?: string;
    loading?: boolean;
  }>({});

  // Horizontal Dragging State for FAB
  const [fabX, setFabX] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('minmini_fab_x');
      if (saved) {
        const val = Number(saved);
        if (!isNaN(val)) return val;
      }
    } catch (e) {
      // ignore
    }
    return null;
  });
  const [isDraggingActive, setIsDraggingActive] = useState(false);
  const fabRef = useRef<HTMLDivElement>(null);
  const dragInfoRef = useRef<{ startX: number; startLeft: number; hasMoved: boolean }>({
    startX: 0,
    startLeft: 0,
    hasMoved: false,
  });
  const wasDraggingRef = useRef(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Handle Horizontal Dragging for FAB
  const handleStartDrag = (clientX: number) => {
    const currentLeft =
      fabRef.current?.getBoundingClientRect().left ??
      (typeof window !== 'undefined' ? window.innerWidth - 220 : 200);

    dragInfoRef.current = {
      startX: clientX,
      startLeft: currentLeft,
      hasMoved: false,
    };

    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      const currentX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const dx = currentX - dragInfoRef.current.startX;

      if (!dragInfoRef.current.hasMoved && Math.abs(dx) > 4) {
        dragInfoRef.current.hasMoved = true;
        setIsDraggingActive(true);
      }

      if (dragInfoRef.current.hasMoved) {
        const edge = window.innerWidth < 640 ? 12 : 16;
        const buttonWidth = fabRef.current?.offsetWidth || (window.innerWidth < 640 ? 48 : 180);
        const maxX = Math.max(edge, window.innerWidth - buttonWidth - edge);
        const newX = Math.max(edge, Math.min(maxX, dragInfoRef.current.startLeft + dx));
        setFabX(newX);
      }
    };

    const handlePointerEnd = () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerEnd);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerEnd);

      if (dragInfoRef.current.hasMoved) {
        wasDraggingRef.current = true;
        setIsDraggingActive(false);
        setFabX((current) => {
          if (current !== null) {
            try {
              localStorage.setItem('minmini_fab_x', String(current));
            } catch (e) {
              // ignore
            }
          }
          return current;
        });
        setTimeout(() => {
          wasDraggingRef.current = false;
        }, 120);
      } else {
        setIsDraggingActive(false);
      }
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerEnd);
    window.addEventListener('touchmove', handlePointerMove, { passive: true });
    window.addEventListener('touchend', handlePointerEnd);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    handleStartDrag(e.clientX);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length > 0) {
      handleStartDrag(e.touches[0].clientX);
    }
  };

  const handleFabClick = () => {
    if (wasDraggingRef.current) {
      wasDraggingRef.current = false;
      return;
    }
    setIsOpen(true);
  };

  // Adjust position on mount & window resize so saved desktop fabX never overflows mobile
  useEffect(() => {
    const handleResize = () => {
      setFabX((prev) => {
        if (prev === null) return null;
        const edge = window.innerWidth < 640 ? 12 : 16;
        const buttonWidth = fabRef.current?.offsetWidth || (window.innerWidth < 640 ? 48 : 180);
        const maxX = Math.max(edge, window.innerWidth - buttonWidth - edge);
        if (prev > maxX) return maxX;
        if (prev < edge) return edge;
        return prev;
      });
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      inputRef.current?.focus();
      loadSessions();
      loadSuggestedQuestions();
    }
  }, [isOpen]);

  // Automatically rotate "Try asking:" questions at 4:00 PM IST when panel stays open
  useEffect(() => {
    if (!isOpen || !suggestionMeta.nextSwitchAt) return;
    const msUntilSwitch = new Date(suggestionMeta.nextSwitchAt).getTime() - Date.now();
    if (!Number.isFinite(msUntilSwitch) || msUntilSwitch <= 0 || msUntilSwitch > 24 * 60 * 60 * 1000) {
      return;
    }
    const timer = setTimeout(() => {
      loadSuggestedQuestions(true);
    }, msUntilSwitch + 1000);
    return () => clearTimeout(timer);
  }, [isOpen, suggestionMeta.nextSwitchAt]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const loadSuggestedQuestions = async (forceRefresh = false) => {
    setSuggestionMeta((prev) => ({ ...prev, loading: true }));
    try {
      const res = await apiService.getMasterSuggestedQuestions(forceRefresh);
      const poolSource: string[] = Array.isArray(res?.questionPool) && res.questionPool.length > 0
        ? res.questionPool
        : Array.isArray(res?.questions)
          ? res.questions
          : [];
      const statsSource: string[] = Array.isArray(res?.statisticsPool) && res.statisticsPool.length > 0
        ? res.statisticsPool
        : Array.isArray(res?.statisticsQuestions)
          ? res.statisticsQuestions
          : [];
      if (statsSource.length > 0) {
        setStatsPool(statsSource);
        const dismissedStats = dismissedStatsRef.current;
        const availableStats = statsSource.filter((q) => !dismissedStats.has(q));
        setStatsQuestions((availableStats.length > 0 ? availableStats : statsSource).slice(0, 5));
      }
      const reportSource: string[] = Array.isArray(res?.reportPool) && res.reportPool.length > 0
        ? res.reportPool
        : Array.isArray(res?.reportQuestions)
          ? res.reportQuestions
          : [];
      if (reportSource.length > 0) {
        setReportPool(reportSource);
        const dismissedReport = dismissedReportRef.current;
        const availableReports = reportSource.filter((q) => !dismissedReport.has(q));
        setReportQuestions((availableReports.length > 0 ? availableReports : reportSource).slice(0, 5));
      }
      if (poolSource.length > 0) {
        setQuestionPool(poolSource);
        const dismissed = dismissedQuestionsRef.current;
        const available = poolSource.filter((q) => !dismissed.has(q));
        const nextVisible = (available.length > 0 ? available : poolSource).slice(0, 5);
        setSuggestedQuestions(nextVisible);
        setSuggestionMeta({
          cycleLabel: res.cycleLabel,
          nextSwitchAt: res.nextSwitchAt,
          summaryTag: res.summaryTag,
          loading: false,
        });
        return;
      }
    } catch {
      // keep existing fallback questions on network error
    }
    setSuggestionMeta((prev) => ({ ...prev, loading: false }));
  };

  const handleSelectSuggestedQuestion = (clickedQuestion: string) => {
    dismissedQuestionsRef.current.add(clickedQuestion);
    const dismissed = dismissedQuestionsRef.current;
    setSuggestedQuestions((prev) => {
      const remaining = prev.filter((q) => q !== clickedQuestion);
      const visibleSet = new Set(remaining);
      const replacement = questionPool.find((q) => !dismissed.has(q) && !visibleSet.has(q));
      if (replacement) {
        const idx = prev.indexOf(clickedQuestion);
        if (idx >= 0) {
          const updated = [...remaining];
          updated.splice(idx, 0, replacement);
          return updated.slice(0, 5);
        }
        return [...remaining, replacement].slice(0, 5);
      }
      return remaining;
    });
    handleSendMessage(clickedQuestion);
  };

  const handleSelectStatQuestion = (clickedQuestion: string) => {
    dismissedStatsRef.current.add(clickedQuestion);
    const dismissed = dismissedStatsRef.current;
    setStatsQuestions((prev) => {
      const remaining = prev.filter((q) => q !== clickedQuestion);
      const visibleSet = new Set(remaining);
      let replacement = statsPool.find((q) => !dismissed.has(q) && !visibleSet.has(q));
      if (!replacement) {
        // Cycle pool if all statistics questions were explored
        dismissedStatsRef.current = new Set([clickedQuestion]);
        replacement = statsPool.find((q) => q !== clickedQuestion && !visibleSet.has(q));
      }
      if (replacement) {
        const idx = prev.indexOf(clickedQuestion);
        if (idx >= 0) {
          const updated = [...remaining];
          updated.splice(idx, 0, replacement);
          return updated.slice(0, 5);
        }
        return [...remaining, replacement].slice(0, 5);
      }
      return remaining;
    });
    setShowStatsPanel(false);
    handleSendMessage(clickedQuestion, 'statistics');
  };

  const handleSelectReportQuestion = (clickedQuestion: string) => {
    dismissedReportRef.current.add(clickedQuestion);
    const dismissed = dismissedReportRef.current;
    setReportQuestions((prev) => {
      const remaining = prev.filter((q) => q !== clickedQuestion);
      const visibleSet = new Set(remaining);
      let replacement = reportPool.find((q) => !dismissed.has(q) && !visibleSet.has(q));
      if (!replacement) {
        // Cycle pool if all report questions were explored
        dismissedReportRef.current = new Set([clickedQuestion]);
        replacement = reportPool.find((q) => q !== clickedQuestion && !visibleSet.has(q));
      }
      if (replacement) {
        const idx = prev.indexOf(clickedQuestion);
        if (idx >= 0) {
          const updated = [...remaining];
          updated.splice(idx, 0, replacement);
          return updated.slice(0, 5);
        }
        return [...remaining, replacement].slice(0, 5);
      }
      return remaining;
    });
    handleSendMessage(clickedQuestion);
  };

  const loadSessions = async () => {
    try {
      const res = await apiService.getMasterChatSessions();
      if (res.sessions) {
        setSessions(res.sessions);
      }
    } catch (e) {
      // ignore silently
    }
  };

  const handleStartNewChat = () => {
    setSessionId(null);
    setMessages([]);
    setShowSessionsList(false);
    setShowStatsPanel(false);
    loadSuggestedQuestions();
  };

  const handleSelectSession = async (sessId: string) => {
    try {
      setLoading(true);
      setShowSessionsList(false);
      const res = await apiService.getMasterChatSession(sessId);
      if (res.session) {
        setSessionId(sessId);
        const mappedMsgs: ChatMessage[] = (res.session.messages || [])
          .filter((m: any) => m.role === 'user' || m.role === 'assistant')
          .map((m: any, idx: number) => ({
            id: `msg_${idx}`,
            role: m.role,
            content: m.content,
            sources: m.sources,
            charts: Array.isArray(m.charts) ? m.charts : [],
            isReport: Boolean(m.isReport),
            reportTitle: m.reportTitle || undefined,
            reportMeta: m.reportMeta || null,
            verified: true,
            createdAt: new Date(m.createdAt || Date.now()),
          }));
        setMessages(mappedMsgs);
      }
    } catch (err: any) {
      alert('Failed to load session: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSession = async (sessId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Delete this conversation?')) return;
    try {
      await apiService.deleteMasterChatSession(sessId);
      setSessions((prev) => prev.filter((s) => s.sessionId !== sessId));
      if (sessionId === sessId) {
        handleStartNewChat();
      }
    } catch (err: any) {
      alert('Failed to delete session: ' + err.message);
    }
  };

  const handleClearAllSessions = async () => {
    if (!window.confirm('Delete all past conversations?')) return;
    try {
      await apiService.clearAllMasterChatSessions();
      setSessions([]);
      handleStartNewChat();
    } catch (err: any) {
      alert('Failed to clear sessions: ' + err.message);
    }
  };

  const handleSendMessage = async (textToSend?: string, origin?: 'chat' | 'statistics') => {
    const text = (textToSend || inputMessage).trim();
    if (!text || loading) return;

    setInputMessage('');
    const userMsgId = `user_${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMsgId,
      role: 'user',
      content: text,
      createdAt: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await apiService.sendMasterChat({
        sessionId: sessionId || undefined,
        message: text,
        ...(origin ? { origin } : {}),
      });

      if (res.sessionId && !sessionId) {
        setSessionId(res.sessionId);
        loadSessions();
      }

      const botMsg: ChatMessage = {
        id: `bot_${Date.now()}`,
        role: 'assistant',
        content: res.answer || 'No response returned.',
        sources: res.sources,
        charts: Array.isArray(res.charts) ? res.charts : [],
        isReport: Boolean(res.isReport || /^\/report\b/i.test(text)),
        reportTitle: res.reportTitle || text.replace(/^\/report\s*/i, '').trim() || 'Minmini AI CRM Report',
        reportMeta: res.reportMeta || null,
        verified: !res.regenerated,
        createdAt: new Date(),
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: `err_${Date.now()}`,
        role: 'assistant',
        content: `⚠️ Error: ${err.message || 'Failed to get answer. Please try again.'}`,
        createdAt: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleExportReport = (msg: ChatMessage, format: 'pdf' | 'doc', msgIdx?: number) => {
    const prevUserMsg =
      typeof msgIdx === 'number' && msgIdx > 0 && messages[msgIdx - 1]?.role === 'user'
        ? messages[msgIdx - 1].content.replace(/^\/report\s*/i, '').trim()
        : '';
    const periodMatch = (msg.content || '').match(/Data\s*Period:\*{0,2}\s*([^\r\n]+)/i);
    const extractedPeriod = periodMatch ? periodMatch[1].replace(/\*\*/g, '').trim() : undefined;

    const payload = {
      title: msg.reportTitle || msg.reportMeta?.question || prevUserMsg || 'Minmini AI CRM Report',
      content: msg.content || '',
      charts: Array.isArray(msg.charts) ? msg.charts : [],
      kpis: Array.isArray(msg.reportMeta?.kpis) ? msg.reportMeta?.kpis : [],
      period: msg.reportMeta?.period || extractedPeriod,
      generatedBy: msg.reportMeta?.generatedBy || currentUser?.username || 'Admin',
      createdAt: msg.reportMeta?.generatedAt || msg.createdAt,
    };
    if (format === 'pdf') {
      exportMasterReportPdf(payload);
    } else {
      exportMasterReportDoc(payload);
    }
    setExportFeedback((prev) => ({ ...prev, [msg.id]: format }));
    setTimeout(() => {
      setExportFeedback((prev) => ({ ...prev, [msg.id]: null }));
    }, 2200);
  };

  const handleLeadLinkClick = (leadId: string) => {
    if (onOpenLead) {
      onOpenLead(leadId);
    } else {
      window.dispatchEvent(new CustomEvent('crm:open-lead', { detail: { leadId } }));
    }
  };

  /**
   * Simple markdown renderer that supports:
   * - Markdown tables
   * - [Lead Name](/leads/:id) links
   * - Bold, italic, bullet lists, code
   */
  const renderFormattedContent = (content: string) => {
    if (!content) return null;

    // Strip internal lead ID links like (/leads/6b03ff...) and unwrap brackets around lead names
    const cleanedContent = content
      .replace(/\s*\(\/leads\/[a-zA-Z0-9_-]+\)/g, '')
      .replace(/\[([^\]]+)\](?=\s*[:(\n\r]|$)/g, '$1');

    // Check for Markdown table blocks (| ... |)
    const lines = cleanedContent.split('\n');
    const elements: React.ReactNode[] = [];
    let tableBuffer: string[] = [];

    const flushTable = (key: string) => {
      if (tableBuffer.length < 2) {
        tableBuffer.forEach((line, i) => {
          elements.push(
            <p key={`${key}_line_${i}`} className="my-1">
              {renderInlineFormatting(line)}
            </p>
          );
        });
        tableBuffer = [];
        return;
      }

      // Parse markdown table
      const splitPipeRow = (row: string) =>
        row
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headerLine = tableBuffer[0];
      const dataLines = tableBuffer.slice(2); // skip separator line | --- | --- |

      const headers = splitPipeRow(headerLine).filter((_, idx, arr) => !(idx === arr.length - 1 && arr[idx] === ''));
      const parsedRows = dataLines.map((rowStr) => {
        const rawCols = splitPipeRow(rowStr);
        return headers.map((_, idx) => rawCols[idx] ?? '');
      });

      const renderStackedCards = (extraClass = '') => (
        <div className={`my-2.5 space-y-2 ${extraClass}`}>
          {parsedRows.map((cols, rIdx) => (
            <div
              key={rIdx}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-2.5 shadow-xs space-y-1"
            >
              {headers.map((h, cIdx) => (
                <div
                  key={cIdx}
                  className={`flex items-start justify-between gap-2 text-[11px] leading-snug ${
                    cIdx === 0
                      ? 'pb-1 mb-1 border-b border-slate-100 dark:border-slate-800 font-semibold text-slate-900 dark:text-white'
                      : ''
                  }`}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-tight text-slate-500 dark:text-slate-400 shrink-0 max-w-[44%] break-words">
                    {h}
                  </span>
                  <span className="text-right text-slate-800 dark:text-slate-200 break-words [overflow-wrap:anywhere] tabular-nums min-w-0">
                    {renderInlineFormatting(cols[cIdx] || '—')}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      );

      const renderFittedTable = (extraClass = '') => (
        <div className={`my-2.5 w-full border border-slate-200 dark:border-slate-700 rounded-lg shadow-xs overflow-hidden ${extraClass}`}>
          <table className="w-full table-auto border-collapse divide-y divide-slate-200 dark:divide-slate-700 text-[10.5px] sm:text-[11px] leading-snug">
            <thead className="bg-slate-50 dark:bg-slate-900/70">
              <tr>
                {headers.map((h, i) => (
                  <th
                    key={i}
                    className="px-1.5 py-1 sm:px-2 sm:py-1.5 text-left text-[9.5px] sm:text-[10px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-tight align-bottom break-words"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-800/40">
              {parsedRows.map((cols, rIdx) => (
                <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white dark:bg-transparent' : 'bg-slate-50/60 dark:bg-slate-900/30'}>
                  {cols.map((col, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-1.5 py-1 sm:px-2 sm:py-1.5 text-slate-800 dark:text-slate-200 align-top break-words [overflow-wrap:anywhere] whitespace-normal tabular-nums"
                    >
                      {renderInlineFormatting(col || '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

      if (headers.length >= 6) {
        // Wide tables (6+ cols): stacked key-value cards on all viewports without horizontal scroll
        elements.push(<React.Fragment key={`${key}_table`}>{renderStackedCards()}</React.Fragment>);
      } else if (headers.length >= 4) {
        // Medium tables (4-5 cols): stacked cards on narrow mobile screens, fitted full-width table on sm+
        elements.push(
          <React.Fragment key={`${key}_table`}>
            {renderStackedCards('sm:hidden')}
            {renderFittedTable('hidden sm:block')}
          </React.Fragment>
        );
      } else {
        elements.push(<React.Fragment key={`${key}_table`}>{renderFittedTable()}</React.Fragment>);
      }
      tableBuffer = [];
    };

    lines.forEach((line, lineIdx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        tableBuffer.push(trimmed);
      } else {
        if (tableBuffer.length > 0) {
          flushTable(`table_${lineIdx}`);
        }

        const numberedMatch = trimmed.match(/^(\d+)\.\s+(.*)/);

        if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
          elements.push(<hr key={lineIdx} className="my-2.5 border-slate-200 dark:border-slate-700" />);
        } else if (trimmed.startsWith('> ')) {
          elements.push(
            <blockquote key={lineIdx} className="my-1.5 pl-2.5 border-l-2 border-blue-500 text-slate-600 dark:text-slate-300 italic text-[11.5px] leading-relaxed break-words">
              {renderInlineFormatting(trimmed.replace(/^>\s*/, ''))}
            </blockquote>
          );
        } else if (trimmed.startsWith('#### ')) {
          elements.push(
            <h5 key={lineIdx} className="font-bold text-xs text-indigo-900 dark:text-indigo-300 uppercase tracking-wider mt-3 mb-1.5 flex items-center gap-1.5">
              <span>📌</span>
              <span>{renderInlineFormatting(trimmed.replace(/^####\s*/, ''))}</span>
            </h5>
          );
        } else if (trimmed.startsWith('### ')) {
          elements.push(
            <h4 key={lineIdx} className="font-bold text-sm text-indigo-950 dark:text-indigo-200 mt-2.5 mb-1">
              {renderInlineFormatting(trimmed.replace(/^###\s*/, ''))}
            </h4>
          );
        } else if (trimmed.startsWith('## ')) {
          elements.push(
            <h3 key={lineIdx} className="font-bold text-slate-900 dark:text-white text-base mt-2.5 mb-1">
              {renderInlineFormatting(trimmed.replace(/^##\s*/, ''))}
            </h3>
          );
        } else if (trimmed.startsWith('# ')) {
          elements.push(
            <h2 key={lineIdx} className="font-bold text-slate-900 dark:text-white text-lg mt-3 mb-1.5">
              {renderInlineFormatting(trimmed.replace(/^#\s*/, ''))}
            </h2>
          );
        } else if (numberedMatch) {
          elements.push(
            <div key={lineIdx} className="flex items-start gap-1.5 my-1 ml-1 text-slate-800 dark:text-slate-100">
              <span className="font-bold text-indigo-600 dark:text-indigo-400 text-xs min-w-4.5">{numberedMatch[1]}.</span>
              <div className="flex-1 min-w-0 leading-relaxed break-words">{renderInlineFormatting(numberedMatch[2])}</div>
            </div>
          );
        } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          elements.push(
            <li key={lineIdx} className="ml-4 list-disc text-slate-800 dark:text-slate-100 my-0.5 leading-relaxed break-words">
              {renderInlineFormatting(trimmed.replace(/^[-*]\s*/, ''))}
            </li>
          );
        } else if (trimmed.length === 0) {
          elements.push(<div key={lineIdx} className="h-1.5" />);
        } else {
          elements.push(
            <p key={lineIdx} className="my-1 text-slate-800 dark:text-slate-100 leading-relaxed break-words">
              {renderInlineFormatting(trimmed)}
            </p>
          );
        }
      }
    });

    if (tableBuffer.length > 0) {
      flushTable('final_table');
    }

    return elements;
  };

  /**
   * Replaces markdown links [Lead Name](/leads/:id), bold **text**, italics *text*, `code`, and removes stray **
   */
  const renderInlineFormatting = (text: string): React.ReactNode => {
    if (!text) return null;

    const sanitizedText = text.replace(/\s*\(\/leads\/[a-zA-Z0-9_-]+\)/g, '');

    // Combined regex to match:
    // 1. [linkText](linkUrl) or [linkText] (linkUrl)
    // 2. **bold**
    // 3. *italic*
    // 4. `code`
    // 5. Stray ** (to clean up)
    const combinedRegex = /(\[([^\]]+)\]\s*\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\*\*)/g;

    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match;

    while ((match = combinedRegex.exec(sanitizedText)) !== null) {
      const [fullMatch, , linkText, linkUrl, boldText, italicText, codeText] = match;
      const matchIndex = match.index;

      if (matchIndex > lastIndex) {
        parts.push(sanitizedText.substring(lastIndex, matchIndex));
      }

      if (linkText && linkUrl) {
        // Lead deep-link
        const leadMatch = linkUrl.match(/\/leads\/([a-zA-Z0-9_-]+)/);
        if (leadMatch) {
          const leadId = leadMatch[1];
          // Check if linkText contains phone number (e.g. "Name - 9876543210" or "Name (9876543210)")
          const hasPhone = /\b\d{10}\b/.test(linkText);
          parts.push(
            <button
              key={`lead_${matchIndex}`}
              type="button"
              onClick={() => handleLeadLinkClick(leadId)}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 mx-1 my-0.5 text-xs font-semibold text-indigo-700 bg-indigo-50/90 border border-indigo-200 rounded-full hover:bg-indigo-100 hover:text-indigo-900 transition-colors shadow-xs cursor-pointer align-middle"
              title="Click to view lead details in CRM"
            >
              <span className="text-[11px] text-indigo-600">👤</span>
              <span className="underline decoration-indigo-300">{linkText}</span>
              {hasPhone && <span className="text-[10px] text-indigo-500">📞</span>}
            </button>
          );
        } else {
          parts.push(
            <a
              key={`link_${matchIndex}`}
              href={linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 underline hover:text-indigo-800"
            >
              {linkText}
            </a>
          );
        }
      } else if (boldText) {
        // Render bold text cleanly without any asterisks
        parts.push(
          <strong key={`bold_${matchIndex}`} className="font-semibold text-slate-900">
            {boldText}
          </strong>
        );
      } else if (italicText) {
        parts.push(
          <em key={`italic_${matchIndex}`} className="italic text-slate-700">
            {italicText}
          </em>
        );
      } else if (codeText) {
        parts.push(
          <code key={`code_${matchIndex}`} className="px-1 py-0.5 bg-slate-100 rounded text-indigo-600 font-mono text-[11px]">
            {codeText}
          </code>
        );
      }
      // If fullMatch === '**', it's a stray asterisk - ignore and do not render

      lastIndex = matchIndex + fullMatch.length;
    }

    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }

    return parts;
  };

  return (
    <>
      {/* ─── Floating Action Button (FAB) ─────────────────────────────────── */}
      <div
        ref={fabRef}
        style={fabX !== null ? { left: `${fabX}px` } : undefined}
        className={`fixed z-50 select-none bottom-[max(0.875rem,env(safe-area-inset-bottom))] sm:bottom-6 ${fabX === null ? 'right-3 sm:right-6' : ''}`}
      >
        {!isOpen && (
          <button
            type="button"
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            onClick={handleFabClick}
            title="Drag horizontally to reposition • Click to open Minmini AI"
            className={`group touch-none flex items-center justify-center sm:gap-2 p-1.5 sm:pl-2.5 sm:pr-3.5 sm:py-2 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-white rounded-full shadow-lg sm:shadow-xl hover:shadow-2xl border border-slate-200/90 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 select-none ${
              isDraggingActive
                ? 'cursor-grabbing shadow-2xl scale-[1.02]'
                : 'cursor-grab transition-all duration-200 transform hover:-translate-y-0.5 active:translate-y-0'
            }`}
            aria-label="Open Minmini AI Chat"
          >
            {/* Horizontal Drag Grip Handle */}
            <div
              className="hidden sm:flex items-center gap-0.5 text-slate-300 dark:text-slate-600 group-hover:text-blue-500 transition-colors mr-0.5"
              title="Drag horizontally"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="8" cy="7" r="1.5" />
                <circle cx="8" cy="12" r="1.5" />
                <circle cx="8" cy="17" r="1.5" />
                <circle cx="16" cy="7" r="1.5" />
                <circle cx="16" cy="12" r="1.5" />
                <circle cx="16" cy="17" r="1.5" />
              </svg>
            </div>

            {/* Minmini Logo */}
            <div className="relative flex-shrink-0 pointer-events-none">
              <div className="w-8 h-8 rounded-full bg-black overflow-hidden flex items-center justify-center ring-2 ring-blue-500/20 shadow-xs">
                <img
                  src="/minmini-png-logo3.png"
                  alt="Minmini Logo"
                  className="w-full h-full object-cover select-none pointer-events-none"
                  draggable={false}
                />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 ring-2 ring-white dark:ring-slate-900"></span>
              </span>
            </div>

            <div className="hidden sm:flex flex-col text-left pointer-events-none">
              <span className="text-xs font-bold tracking-tight leading-tight text-slate-800 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                Minmini AI
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-400 font-medium">
                Ask anything
              </span>
            </div>

            <Icons.Sparkles className="hidden sm:block w-3.5 h-3.5 text-blue-500 ml-0.5 opacity-70 group-hover:opacity-100 group-hover:scale-110 transition-all pointer-events-none" />
          </button>
        )}
      </div>

      {/* ─── Mobile Backdrop ───────────────────────────────────────────────── */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[1px] sm:hidden"
          aria-hidden="true"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* ─── Floating Chat Panel Window ────────────────────────────────────── */}
      {isOpen && (
        <div
          ref={panelRef}
          className="fixed z-50 left-2 right-2 top-[max(0.75rem,env(safe-area-inset-top))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] sm:top-auto sm:left-auto sm:right-6 sm:bottom-6 sm:w-[500px] sm:max-w-[calc(100vw-2rem)] sm:h-[680px] sm:max-h-[85vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200"
        >
          {/* Header (Light theme in Light Mode, Dark in Dark Mode) */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3 bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-white transition-colors">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0 shadow-xs">
                <img
                  src="/minmini-png-logo3.png"
                  alt="Minmini AI Logo"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">Minmini AI</h3>
                  <span className="shrink-0 px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold rounded-md">
                    Live
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {currentUser?.username ? `Scoped as ${currentUser.username} (${currentUser.role || 'User'})` : 'Instant metrics & lead intelligence'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowStatsPanel((v) => !v);
                  setShowSessionsList(false);
                }}
                className={`p-2 sm:p-1.5 rounded-lg transition-colors cursor-pointer ${
                  showStatsPanel
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="CRM Statistics"
                aria-label="CRM Statistics"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 3v18h18" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 14l4-4 4 3 5-6" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7h4v4" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSessionsList((v) => !v);
                  setShowStatsPanel(false);
                }}
                className={`p-2 sm:p-1.5 rounded-lg transition-colors cursor-pointer ${
                  showSessionsList
                    ? 'bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="Past conversations"
                aria-label="Past conversations"
              >
                <Icons.Clock className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleStartNewChat}
                className="p-2 sm:p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                title="New Chat"
                aria-label="New Chat"
              >
                <Icons.Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 sm:p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer sm:ml-1"
                title="Close"
                aria-label="Close Minmini AI"
              >
                <Icons.X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Statistics Questions Panel */}
          {showStatsPanel && (
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 bg-slate-50/50 dark:bg-slate-950/30">
              <div className="flex items-center justify-between mb-2.5 pb-1.5 border-b border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">
                    CRM Statistics
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStatsPanel(false)}
                  className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Close statistics panel"
                >
                  Close
                </button>
              </div>
              <div className="space-y-2">
                {statsQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSelectStatQuestion(q)}
                    className="w-full text-left text-xs leading-snug text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-indigo-50/70 dark:hover:bg-slate-700 hover:text-indigo-700 dark:hover:text-indigo-300 border border-slate-200/80 dark:border-slate-700 rounded-xl px-3 py-2.5 transition-colors shadow-xs cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sessions Dropdown / History View */}
          {showSessionsList && (
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 bg-slate-50/50 dark:bg-slate-950/30">
              <div className="flex items-center justify-between mb-2 pb-1 border-b border-slate-200/60 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Past Conversations</span>
                <div className="flex items-center gap-2.5">
                  {sessions.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllSessions}
                      className="flex items-center gap-1 text-[11px] text-red-500 hover:text-red-700 font-medium hover:underline cursor-pointer"
                      title="Delete all conversations"
                    >
                      <Icons.Trash className="w-3 h-3 text-red-500 stroke-[2.2]" />
                      <span>Clear All</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleStartNewChat}
                    className="text-xs text-blue-600 dark:text-blue-400 font-medium hover:underline cursor-pointer"
                  >
                    + Start New Chat
                  </button>
                </div>
              </div>
              {sessions.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">No previous conversations.</p>
              ) : (
                <div className="space-y-1">
                  {sessions.map((s) => (
                    <div
                      key={s.sessionId}
                      onClick={() => handleSelectSession(s.sessionId)}
                      className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        sessionId === s.sessionId
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-300 font-semibold border border-blue-200/60 dark:border-blue-800/60'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="truncate flex-1 mr-2">
                        {s.title || 'Conversation ' + s.sessionId.slice(-4)}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {s.origin === 'statistics' && (
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60"
                            title="Started from CRM Statistics"
                          >
                            <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l6-6 4 4 8-8" />
                              <path strokeLinecap="round" strokeLinejoin="round" d="M17 7h4v4" />
                            </svg>
                            Stats
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSession(s.sessionId, e)}
                          className="opacity-70 group-hover:opacity-100 p-1 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50 rounded transition-all cursor-pointer flex items-center justify-center"
                          title="Delete this conversation"
                        >
                          <Icons.Trash className="w-3.5 h-3.5 text-red-500 hover:text-red-600 stroke-[2.2]" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Messages Area */}
          {!showStatsPanel && !showSessionsList && (
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 sm:p-4 space-y-3 sm:space-y-3.5 bg-slate-50/50 dark:bg-slate-950/30">
            {messages.length === 0 && !inputMessage.trimStart().startsWith('/') && (
              <div className="flex flex-col items-center justify-start sm:justify-center min-h-full text-center px-1.5 sm:px-4 py-2 sm:py-6 text-slate-500 dark:text-slate-400">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center mb-2 sm:mb-3 shadow-sm shrink-0">
                  <img src="/minmini-png-logo3.png" alt="Minmini AI Logo" className="w-full h-full object-cover" />
                </div>
                <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1">How can I help you today?</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mb-3 sm:mb-4 leading-relaxed">
                  Ask questions about lead counts, conversions, revenue, student remarks, or specific lead details.
                </p>

                <div className="w-full space-y-1.5 text-left">
                  <div className="flex flex-wrap items-center justify-between px-1 gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Try asking:
                    </span>
                  </div>
                  {suggestedQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSelectSuggestedQuestion(q)}
                      className="w-full text-left text-xs leading-snug text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-indigo-50/60 dark:hover:bg-slate-700 hover:text-indigo-700 dark:hover:text-indigo-300 border border-slate-200/80 dark:border-slate-700 rounded-xl px-3 py-2.5 sm:py-2 transition-colors shadow-xs cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, msgIdx) => {
              const isUser = m.role === 'user';
              const hasTable = !isUser && /(?:^|\n)\|.*\|/.test(m.content || '');
              const isReportMsg = !isUser && Boolean(m.isReport);
              const reportKpis = isReportMsg && Array.isArray(m.reportMeta?.kpis) ? m.reportMeta.kpis : [];
              const nonEmptyLineCount = !isUser
                ? (m.content || '')
                    .split(/\r?\n/)
                    .map((l) => l.trim())
                    .filter(Boolean).length
                : 0;
              const canExportAnswer =
                !isUser &&
                !/^⚠️\s*Error:/i.test((m.content || '').trim()) &&
                (isReportMsg || nonEmptyLineCount > 6 || (m.content || '').trim().length > 480);
              return (
                <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`${hasTable || isReportMsg ? 'w-full max-w-full' : 'max-w-[96%] sm:max-w-[92%]'} rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs shadow-xs overflow-hidden break-words ${
                      isUser
                        ? 'bg-blue-600 text-white rounded-br-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-bl-xs'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap">{m.content}</p>
                    ) : (
                      <div>
                        {isReportMsg && (
                          <div className="mb-2.5 pb-2 border-b border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60 shrink-0">
                                <Icons.BarChart3 className="w-3 h-3" />
                                <span>All-Round Report</span>
                              </span>
                              {m.reportMeta?.period && (
                                <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                  {m.reportMeta.period}
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {reportKpis.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mb-3">
                            {reportKpis.map((kpi, kIdx) => {
                              const toneStyles: Record<string, string> = {
                                blue: 'bg-blue-50/80 border-blue-200/70 text-blue-700 dark:bg-blue-950/40 dark:border-blue-800/50 dark:text-blue-300',
                                green: 'bg-emerald-50/80 border-emerald-200/70 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800/50 dark:text-emerald-300',
                                red: 'bg-rose-50/80 border-rose-200/70 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800/50 dark:text-rose-300',
                                amber: 'bg-amber-50/80 border-amber-200/70 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800/50 dark:text-amber-300',
                                purple: 'bg-purple-50/80 border-purple-200/70 text-purple-700 dark:bg-purple-950/40 dark:border-purple-800/50 dark:text-purple-300',
                                teal: 'bg-teal-50/80 border-teal-200/70 text-teal-700 dark:bg-teal-950/40 dark:border-teal-800/50 dark:text-teal-300',
                                indigo: 'bg-indigo-50/80 border-indigo-200/70 text-indigo-700 dark:bg-indigo-950/40 dark:border-indigo-800/50 dark:text-indigo-300',
                              };
                              const cls = toneStyles[kpi.tone || 'blue'] || toneStyles.blue;
                              return (
                                <div key={kIdx} className={`rounded-xl border px-2.5 py-2 ${cls}`}>
                                  <div className="text-[9.5px] font-bold uppercase tracking-wide opacity-85 truncate">
                                    {kpi.label}
                                  </div>
                                  <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 truncate tabular-nums">
                                    {kpi.value}
                                  </div>
                                  {kpi.sub && (
                                    <div className="text-[9.5px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                                      {kpi.sub}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {renderFormattedContent(m.content)}

                        {/* Inline Quick Bar & Donut Charts */}
                        {Array.isArray(m.charts) && m.charts.length > 0 && (
                          <div className="mt-2 space-y-2">
                            {m.charts.map((chart, cIdx) => (
                              <InlineChartCard key={chart.id || cIdx} chart={chart} />
                            ))}
                          </div>
                        )}

                        {canExportAnswer && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              <Icons.Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                              <span>{isReportMsg ? 'Export Report' : 'Export Answer'}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleExportReport(m, 'pdf', msgIdx)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/90 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 dark:text-rose-300 dark:border-rose-800/60 transition-colors cursor-pointer"
                                title="Export as PDF (with statistics, tables, and graphs)"
                              >
                                <Icons.FileText className="w-3.5 h-3.5" />
                                <span>{exportFeedback[m.id] === 'pdf' ? 'PDF Saved' : 'PDF'}</span>
                                {exportFeedback[m.id] === 'pdf' ? (
                                  <Icons.Check className="w-3 h-3" />
                                ) : (
                                  <Icons.Download className="w-3 h-3 opacity-80" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExportReport(m, 'doc', msgIdx)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/90 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 dark:text-blue-300 dark:border-blue-800/60 transition-colors cursor-pointer"
                                title="Export as DOC (with statistics, tables, and graphs)"
                              >
                                <Icons.FileText className="w-3.5 h-3.5" />
                                <span>{exportFeedback[m.id] === 'doc' ? 'DOC Saved' : 'DOC'}</span>
                                {exportFeedback[m.id] === 'doc' ? (
                                  <Icons.Check className="w-3 h-3" />
                                ) : (
                                  <Icons.Download className="w-3 h-3 opacity-80" />
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 px-1">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            })}

            {/* Star Loading Animation */}
            {loading && (
              <div className="flex items-center justify-start px-1 py-1" role="status" aria-label="Loading response">
                <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/60 dark:to-indigo-950/60 border border-blue-200/60 dark:border-blue-800/40 shadow-xs flex-shrink-0">
                  <div className="absolute -inset-[2px] rounded-full border-2 border-transparent border-t-blue-600 border-r-sky-400 ai-orbital-spin pointer-events-none" />
                  <Icons.Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 ai-sparkle-breathe relative z-10" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
          )}

          {/* Input Area */}
          <div className="shrink-0 p-2.5 sm:p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
            {/^\/(?:r(?:e(?:p(?:o(?:r(?:t)?)?)?)?)?)?$/i.test(inputMessage.trim()) && (
              <div className="mb-2 p-2.5 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/50 border border-indigo-200/80 dark:border-indigo-800/60 space-y-2 max-h-80 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setInputMessage('/Report ');
                    inputRef.current?.focus();
                  }}
                  className="w-full text-left flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-indigo-100/70 dark:hover:bg-slate-800 border border-indigo-200/60 dark:border-indigo-800/50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">/Report &lt;question&gt;</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      Generate all-round performance report with stats, tables, graphs &amp; PDF/DOC export
                    </div>
                  </div>
                  <Icons.FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                </button>
                <div className="space-y-1.5">
                  <div className="px-1 text-[10px] font-semibold text-indigo-700/80 dark:text-indigo-300/80 uppercase tracking-wider">
                    Most Important Report Questions
                  </div>
                  {reportQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSelectReportQuestion(q)}
                      className="w-full text-left text-[11px] leading-snug px-2.5 py-2 rounded-lg bg-white/95 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-100/60 dark:hover:bg-slate-700 hover:text-indigo-700 dark:hover:text-indigo-300 border border-slate-200/80 dark:border-slate-700 hover:border-indigo-300 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2 min-w-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Ask in English, தமிழ், Tanglish, or /Report <question>..."
                disabled={loading}
                className="flex-1 min-w-0 text-base sm:text-xs px-3 py-2 sm:px-3.5 sm:py-2.5 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={loading || !inputMessage.trim()}
                className="shrink-0 p-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center justify-center text-sm"
                title="Send Message"
                aria-label="Send Message"
              >
                <Icons.Send className="w-4 h-4 text-white" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default MasterChatPanel;
