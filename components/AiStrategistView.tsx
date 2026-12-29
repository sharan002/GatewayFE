// AI Strategist page (admin only): the whole frontend in one file, in order:
// API client and types, shared UI, the nine tabs, then the page component.
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Icons } from './Icons';
import { apiService } from '../services/api';

// ════════════════════════════════════════════════════════════════════════════
// API CLIENT, TYPES AND FORMATTERS
// ════════════════════════════════════════════════════════════════════════════

// ── Types (mirror CRM-app-be/strategist) ────────────────────────────────

type SourceType = 'CRM_VERIFIED' | 'OWNER_PROVIDED' | 'AI_HYPOTHESIS';
type Level = 'high' | 'medium' | 'low';

interface Metric {
  code: string;
  label: string;
  unit: 'count' | 'percent' | 'inr' | 'business_minutes';
  priority: 'P0' | 'P1';
  status: 'ok' | 'not_enough_data';
  reason?: string | null;
  value: number | null;
  previousValue?: number | null;
  changePct?: number | null;
  sampleSize?: number;
  lowConfidence?: boolean;
  formula?: string;
  formulaVersion: string;
  source?: string;
  notes?: string[];
  period: { from: string; to: string; timezone: string };
  comparisonPeriod: { from: string; to: string };
}

interface KpiSummary {
  period: { from: string; to: string; timezone: string };
  comparisonPeriod: { from: string; to: string };
  formulaVersion: string;
  lastSuccessfulRefresh: string;
  freshness: { leads: string | null; payments: string | null; pipelineChanges: string | null };
  metrics: Metric[];
}

interface Insight {
  title: string;
  category: string;
  evidence: string;
  confidence: Level;
  impact: Level;
  nextStep: string;
  reportId?: string;
  reportType?: string;
  period?: { from: string; to: string };
  generatedAt?: string;
  source?: string;
}

type RecStatus =
  | 'DRAFT' | 'VALIDATED' | 'PRESENTED' | 'ACCEPTED' | 'REJECTED' | 'ASSIGNED'
  | 'IN_PROGRESS' | 'COMPLETED' | 'OUTCOME_REVIEWED' | 'CLOSED' | 'CANCELLED';

interface Task {
  _id: string;
  recommendationId: string;
  title: string;
  assignee: string;
  dueDate: string | null;
  status: 'open' | 'in_progress' | 'done' | 'cancelled';
  notes: string;
}

interface Recommendation {
  _id: string;
  title: string;
  problemOrOpportunity: string;
  evidenceRefs: string[];
  whyItMatters: string;
  proposedAction: string;
  expectedBusinessEffect: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  suggestedDueDate: string | null;
  suggestedOwnerRole: string;
  successMetric: string;
  confidence: Level;
  approvalRequired: boolean;
  status: RecStatus;
  outcomeNotes: string;
  metricCode: string | null;
  baselineMeasurement: Measurement | null;
  outcomeMeasurement: Measurement | null;
  source: string;
  history: { from: string | null; to: string; actor: string; reason: string; at: string }[];
  createdAt: string;
  tasks: Task[];
}

interface Fact {
  value: string;
  sourceType: SourceType;
  confidence: Level;
  updatedAt: string;
  updatedBy?: string | null;
  confirmedBy?: string | null;
  confirmedAt?: string | null;
  label?: string;
}

interface OnboardingGroup {
  group: string;
  label: string;
  fields: { key: string; label: string; type: 'text' | 'textarea'; required: boolean }[];
}

interface ProfileView {
  status: 'Initial' | 'Confirmed';
  version: number;
  confirmedBy: string | null;
  confirmedAt: string | null;
  updatedAt: string;
  crmSyncedAt: string | null;
  crmMappedFields: string[];
  facts: Record<string, Fact>;
  crmFacts: Record<string, Fact>;
  completion: { groups: { group: string; label: string; required: number; filled: number; complete: boolean }[]; percent: number; allRequiredFilled: boolean };
  schema: OnboardingGroup[];
  industryPack: { id: string; version: string; label: string };
}

interface Goal {
  _id: string;
  title: string;
  metricCode: string | null;
  baseline: number | null;
  target: number | null;
  deadline: string | null;
  constraints: string;
  status: 'active' | 'achieved' | 'dropped';
  measure?: 'per_month' | 'by_deadline';
  startDate?: string | null;
  progress?: GoalProgress | null;
}

interface GoalProgress {
  status: 'untracked' | 'not_started' | 'not_enough_data' | 'no_target' | 'achieved' | 'on_track' | 'behind' | 'error';
  metric?: string;
  unit?: Metric['unit'];
  value?: number | null;
  target?: number | null;
  progressPct?: number | null;
  expectedPct?: number | null;
  projectedValue?: number | null;
  forecastMethod?: string | null;
  window?: { from: string; to: string };
  lowConfidence?: boolean;
  note?: string;
}

interface Measurement {
  metricCode: string;
  label: string;
  unit: Metric['unit'];
  from: string;
  to: string;
  days: number;
  value: number | null;
  per30Days: boolean;
  comparableValue: number | null;
  lowConfidence: boolean;
  reason: string | null;
  changePct?: number | null;
  tooEarly?: boolean;
  caveat?: string;
}

interface Usage {
  windowDays: number;
  recommendations: { presented: number; accepted: number; rejected: number; completed: number; acceptanceRate: number | null; completionRate: number | null; outcomesMeasured: number; outcomesImproved: number };
  ai: { calls: number; failedCalls: number; tokens: number; note: string };
  chatFeedback: { helpful: number; notHelpful: number; helpfulRate: number | null };
  reports: { completed: number; failed: number };
  whatsapp: { sent: number; failed: number; skipped: number; pending: number; successRate: number | null };
  weeklyActiveAdmins: number;
  profile: { status: string; version: number };
}

interface WatchItem {
  severity: 'high' | 'medium';
  title: string;
  detail: string;
  tab: string;
}

interface AnalysisSummary {
  _id: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  reviewStatus: 'DRAFT' | 'APPROVED';
  createdAt: string;
  createdBy: string;
  approvedBy?: string;
  approvedAt?: string;
  error?: string | null;
}

interface Analysis extends AnalysisSummary {
  result: { overview: any; stp: any; marketing?: any; inputs: any } | null;
}

interface Delivery {
  username: string;
  status: 'pending' | 'sent' | 'failed' | 'skipped';
  attempts: number;
  failureReason: string | null;
  sentAt: string | null;
}

interface Report {
  _id: string;
  type: 'daily' | 'weekly' | 'monthly';
  periodKey: string;
  trigger: 'schedule' | 'manual';
  status: 'running' | 'completed' | 'failed';
  kpis: KpiSummary | null;
  content: any;
  error: string | null;
  deliveries: Delivery[];
  createdAt: string;
}

interface Recipient {
  username: string;
  optedIn: boolean;
  paused: boolean;
  categories: { daily: boolean; weekly: boolean; monthly: boolean; alerts: boolean };
  consentAt: string | null;
  consentSource: string | null;
  optedOutAt: string | null;
}

interface Preferences {
  recipients: Recipient[];
  schedules: {
    daily: { enabled: boolean; time: string };
    weekly: { enabled: boolean; day: number; time: string };
    monthly: { enabled: boolean; time: string };
  };
  quietHours: { enabled: boolean; start: string; end: string };
  alertThresholds: { leadDropPct: number; unansweredLeads: number; unansweredBusinessMinutes: number };
}

interface Dashboard {
  kpis: KpiSummary;
  pulse: { reportId: string; type: string; period: { from: string; to: string }; summary: string; generatedAt: string } | null;
  topInsights: Insight[];
  topActions: Recommendation[];
  alerts: { _id: string; title: string; detail: string; createdAt: string; rule: string; acknowledgedBy?: string | null }[];
  reportHistory: { _id: string; type: string; status: string; periodKey: string; createdAt: string; trigger: string }[];
  watchlist: { asOf: string; items: WatchItem[] };
}

interface PeriodInfo {
  from: string;
  to: string;
  timezone: string;
}

interface CounsellorRow {
  counsellor: string;
  newLeads: number;
  qualified: number;
  enrolled: number;
  conversionRate: number | null;
  medianResponseMinutes: number | null;
  feesPaid: number;
  feesBilled: number;
  openLeads: number;
  openLeadsWithoutRemark: number;
  overdueReminders: number;
  staleLeads: number;
  lowConfidence: boolean;
}

interface SegmentRow {
  segment: string;
  newLeads: number;
  qualifiedRate: number | null;
  enrolled: number;
  conversionRate: number | null;
  lostRate: number | null;
  feesPaid: number;
  feesBilled: number;
  bills: number;
  averageBill: number | null;
  lowConfidence: boolean;
}

interface SegmentPerformance {
  period: PeriodInfo;
  dimension: string;
  rows: SegmentRow[];
  totalSegments: number;
}

interface CrmData {
  counsellors: { period: PeriodInfo; counsellors: CounsellorRow[]; note: string };
  courses: SegmentPerformance;
  programs: SegmentPerformance;
  sources: SegmentPerformance;
  campaigns: SegmentPerformance;
  pipeline: {
    asOf: string;
    openLeads: number;
    openLeadsByStage: { stage: string; count: number }[];
    openLeadsByTemperature: { status: string; count: number }[];
    openLeadsWithoutRemark: number;
    overdueReminders: number;
    staleLeads: number;
    staleDefinition: string;
    unassignedLeads: number;
    overdueFees: { amount: number; installments: number; students: number };
  };
  lost: { period: PeriodInfo; lostByReason: { reason: string; count: number }[]; lostFromStage: { stage: string; count: number }[]; note: string };
  trends: { months: { month: string; partialMonth: boolean; newLeads: number | null; conversionRate: number | null; enrolments: number | null; feesPaid: number | null; feesBilled: number | null }[]; note: string };
  targets: {
    month: string;
    daysElapsed: number;
    daysInMonth: number;
    total: { target: number; feesPaid: number; achievedPct: number | null; projectedFeesPaid: number; projectedPct: number | null };
    forecast: { type: 'FORECAST'; method: string; lowConfidence: boolean };
    counsellors: { counsellor: string; target: number; feesPaid: number; achievedPct: number | null; expectedPctByToday: number; projectedFeesPaid: number; projectedPct: number | null }[];
    note: string;
  };
}

interface CrmUser {
  username: string;
  role: string;
}

// ── Fetch helper ─────────────────────────────────────────────────────────

// All calls go through services/api.ts so they share its BASE_URL.
const request = <T,>(method: string, path: string, body?: unknown, extraHeaders: Record<string, string> = {}): Promise<T> =>
  apiService.aiStrategistRequest<T>(method, path, body, extraHeaders);

const qs = (params: Record<string, string | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

const strategistApi = {
  dashboard: (from?: string, to?: string, fresh = false) => request<Dashboard & { success: true }>('GET', `/dashboard${qs({ from, to, fresh: fresh ? '1' : undefined })}`),
  usage: (days = 30) => request<Usage & { success: true }>('GET', `/usage${qs({ days: String(days) })}`),
  kpis: (from?: string, to?: string) => request<KpiSummary & { success: true }>('GET', `/kpis${qs({ from, to })}`),

  profile: () => request<{ profile: ProfileView }>('GET', '/profile'),
  saveOnboarding: (group: string, answers: Record<string, string>) =>
    request<{ profile: ProfileView; changed: number }>('POST', '/onboarding/answers', { group, answers }),
  confirmProfile: () => request<{ profile: ProfileView }>('POST', '/profile/confirm'),
  syncCrm: (resetKeys: string[] = []) => request<{ profile: ProfileView }>('POST', '/profile/sync-crm', { resetKeys }),
  crmData: (from?: string, to?: string, fresh = false) => request<CrmData & { success: true }>('GET', `/crm-data${qs({ from, to, fresh: fresh ? '1' : undefined })}`),
  profileVersions: () => request<{ versions: { version: number; status: string; changedBy: string; changeNote: string; createdAt: string }[] }>('GET', '/profile/versions'),

  goals: () => request<{ goals: Goal[]; trackableMetrics: { code: string; label: string; unit: Metric['unit'] }[] }>('GET', '/goals'),
  remeasure: (id: string, metricCode?: string | null) => request<{ recommendation: Recommendation }>('POST', `/recommendations/${id}/measure`, metricCode === undefined ? {} : { metricCode }),
  createGoal: (goal: Partial<Goal>) => request<{ goal: Goal }>('POST', '/goals', goal),
  updateGoal: (id: string, goal: Partial<Goal>) => request<{ goal: Goal }>('PATCH', `/goals/${id}`, goal),

  analyses: () => request<{ analyses: AnalysisSummary[] }>('GET', '/analysis'),
  analysis: (id: string) => request<{ analysis: Analysis }>('GET', `/analysis/${id}`),
  requestAnalysis: () => request<{ id: string; status: string; created: boolean }>('POST', '/analysis'),
  updateAnalysis: (id: string, body: { result?: any; reviewStatus?: 'APPROVED' }) => request<{ analysis: Analysis }>('PATCH', `/analysis/${id}`, body),
  deleteAnalysis: (id: string) => request<{ success: true }>('DELETE', `/analysis/${id}`),

  insights: () => request<{ insights: Insight[] }>('GET', '/insights'),

  chat: (message: string, history: { role: 'user' | 'assistant'; content: string }[]) =>
    request<{ runId: string; answer: string; citations: string[]; toolsUsed: string[] }>('POST', '/chat', { message, history }),
  chatFeedback: (runId: string, rating: 'up' | 'down', comment?: string) => request('POST', '/chat/feedback', { runId, rating, comment }),

  recommendations: (status?: string) =>
    request<{ recommendations: Recommendation[]; transitions: Record<RecStatus, RecStatus[]>; total: number }>('GET', `/recommendations${qs({ status })}`),
  transition: (id: string, status: RecStatus, reason?: string, outcomeNotes?: string) =>
    request<{ recommendation: Recommendation }>('PATCH', `/recommendations/${id}`, { status, reason, outcomeNotes }),
  createTask: (id: string, task: { title?: string; assignee: string; dueDate?: string; notes?: string }) =>
    request<{ task: Task }>('POST', `/recommendations/${id}/tasks`, task),
  updateTask: (id: string, body: Partial<Task>) => request<{ task: Task }>('PATCH', `/tasks/${id}`, body),

  reports: (type?: string) => request<{ reports: Report[] }>('GET', `/reports${qs({ type })}`),
  report: (id: string) => request<{ report: Report; message: string | null }>('GET', `/reports/${id}`),
  runReport: (type: 'daily' | 'weekly' | 'monthly', idempotencyKey: string) =>
    request<{ report: Report; created: boolean }>('POST', `/reports/${type}/run`, undefined, { 'Idempotency-Key': idempotencyKey }),

  preferences: () => request<{ preferences: Preferences }>('GET', '/notifications/preferences'),
  savePreferences: (prefs: Partial<Preferences>) => request<{ preferences: Preferences }>('PUT', '/notifications/preferences', prefs),
  testWhatsApp: (username: string) => request<{ sent: boolean }>('POST', '/integrations/whatsapp/test', { username }),
  acknowledgeAlert: (id: string) => request('POST', `/alerts/${id}/acknowledge`),

  users: () => request<{ users: CrmUser[] }>('GET', '/users'),
};

// ── Shared formatting ────────────────────────────────────────────────────

function formatMetricValue(m: Pick<Metric, 'unit' | 'value' | 'status'>): string {
  if (m.status !== 'ok' || m.value === null || m.value === undefined) return 'Not enough data';
  switch (m.unit) {
    case 'inr':
      return `₹${Number(m.value).toLocaleString('en-IN')}`;
    case 'percent':
      return `${m.value}%`;
    case 'business_minutes':
      return m.value >= 60 ? `${Math.floor(m.value / 60)}h ${m.value % 60}m` : `${m.value} min`;
    default:
      return Number(m.value).toLocaleString('en-IN');
  }
}

const TRACKABLE_METRICS: { code: string; label: string }[] = [
  { code: 'lead_count', label: 'New enquiries' },
  { code: 'qualified_lead_rate', label: 'Qualified lead rate' },
  { code: 'conversion_rate', label: 'Enquiry-to-enrolment rate' },
  { code: 'lead_response_time', label: 'Median first response time' },
  { code: 'revenue_paid', label: 'Fees collected' },
  { code: 'fees_billed', label: 'Fees billed' },
  { code: 'average_bill_value', label: 'Average bill value' },
  { code: 'enrolments', label: 'Enrolments' },
];

const formatInr = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `₹${Math.round(n).toLocaleString('en-IN')}`);

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
}

function istToday(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

function shiftDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

const newIdempotencyKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const formatUnitValue = (unit: Metric['unit'] | undefined, value: number | null | undefined): string =>
  value === null || value === undefined ? 'Not enough data' : formatMetricValue({ unit: (unit || 'count') as Metric['unit'], value, status: 'ok' } as Pick<Metric, 'unit' | 'value' | 'status'>);

// Triggers a browser download of plain text (used for markdown exports).
function downloadText(filename: string, text: string, mime = 'text/markdown') {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ════════════════════════════════════════════════════════════════════════════
// SHARED UI PIECES AND SAFE MARKDOWN RENDERER
// ════════════════════════════════════════════════════════════════════════════

// ════ ui ══════════════════════════════════════════════════════

const Card: React.FC<{ title?: React.ReactNode; actions?: React.ReactNode; className?: string; children: React.ReactNode }> = ({
  title,
  actions,
  className = '',
  children,
}) => (
  <section className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm ${className}`}>
    {(title || actions) && (
      <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">{title}</h3>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    )}
    <div className="p-5">{children}</div>
  </section>
);

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'bg-amber-600 hover:bg-amber-700 text-white border-transparent',
  secondary: 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700',
  danger: 'bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 border-red-200 dark:border-red-900',
  ghost: 'bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent',
};

const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; loading?: boolean }> = ({
  variant = 'secondary',
  loading = false,
  className = '',
  children,
  disabled,
  ...rest
}) => (
  <button
    {...rest}
    disabled={disabled || loading}
    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${BUTTON_STYLES[variant]} ${className}`}
  >
    {loading && <Icons.RefreshCcw className="w-3.5 h-3.5 animate-spin" />}
    {children}
  </button>
);

const BADGE_TONES = {
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  red: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300',
  blue: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  violet: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
};
type Tone = keyof typeof BADGE_TONES;

const Badge: React.FC<{ tone?: Tone; title?: string; children: React.ReactNode }> = ({ tone = 'slate', title, children }) => (
  <span title={title} className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${BADGE_TONES[tone]}`}>
    {children}
  </span>
);

const SOURCE_LABEL: Record<SourceType, { label: string; tone: Tone; title: string }> = {
  CRM_VERIFIED: { label: 'CRM verified', tone: 'green', title: 'Calculated from CRM data' },
  OWNER_PROVIDED: { label: 'Owner provided', tone: 'blue', title: 'Entered by an admin' },
  AI_HYPOTHESIS: { label: 'Suggested', tone: 'amber', title: 'Pre-filled suggestion. Confirm or edit it.' },
};

const SourceBadge: React.FC<{ source: SourceType }> = ({ source }) => {
  const s = SOURCE_LABEL[source] || SOURCE_LABEL.AI_HYPOTHESIS;
  return (
    <Badge tone={s.tone} title={s.title}>
      {s.label}
    </Badge>
  );
};

const levelTone = (level?: string): Tone => (level === 'high' || level === 'critical' ? 'red' : level === 'medium' ? 'amber' : 'slate');
const confidenceTone = (level?: string): Tone => (level === 'high' ? 'green' : level === 'medium' ? 'amber' : 'slate');

const Spinner: React.FC<{ label?: string }> = ({ label = 'Loading…' }) => (
  <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 py-6 justify-center">
    <Icons.RefreshCcw className="w-4 h-4 animate-spin" />
    {label}
  </div>
);

const ErrorBox: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
    <span className="flex items-start gap-2">
      <Icons.AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
      {message}
    </span>
    {onRetry && (
      <Button variant="danger" onClick={onRetry}>
        Retry
      </Button>
    )}
  </div>
);

const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">{children}</p>
);

const Freshness: React.FC<{ at?: string | null; label?: string }> = ({ at, label = 'Data refreshed' }) => (
  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
    <Icons.Clock className="w-3.5 h-3.5" />
    {label}: {formatDateTime(at)}
  </span>
);

const inputClass =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40';

const BulletList: React.FC<{ items?: string[]; empty?: string }> = ({ items, empty = 'None' }) =>
  items && items.length ? (
    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
      {items.map((i, idx) => (
        <li key={idx}>{i}</li>
      ))}
    </ul>
  ) : (
    <p className="text-sm text-slate-400">{empty}</p>
  );

// Loads data once and exposes reload; keeps each tab's fetch logic short.
function useLoad<T>(loader: () => Promise<T>, deps: React.DependencyList = []) {
  const [data, setData] = React.useState<T | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await loader());
    } catch (e: any) {
      setError(e?.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  React.useEffect(() => {
    load();
  }, [load]);
  return { data, setData, loading, error, reload: load };
}

// ════ Markdown ════════════════════════════════════════════════

// Minimal, safe markdown for AI answers: headings, bold, italics, inline code,
// bullet and numbered lists, and paragraphs. Builds React elements only, so
// any HTML in the text is shown as text and never executed.

function inline(text: string, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const key = `${keyBase}-${i++}`;
    if (t.startsWith('**')) out.push(<strong key={key}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith('`')) out.push(<code key={key} className="px-1 rounded bg-white/70 dark:bg-slate-900 text-[0.85em]">{t.slice(1, -1)}</code>);
    else out.push(<em key={key}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

type Block = { kind: 'p' | 'h' | 'ul' | 'ol'; lines: string[]; level?: number };

const Markdown: React.FC<{ text: string }> = ({ text }) => {
  const blocks: Block[] = [];
  let cur: Block | null = null;
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    const ul = /^\s*[-*•]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (!line.trim()) {
      cur = null;
    } else if (h) {
      blocks.push({ kind: 'h', lines: [h[2]], level: h[1].length });
      cur = null;
    } else if (ul) {
      if (cur?.kind !== 'ul') blocks.push((cur = { kind: 'ul', lines: [] }));
      cur.lines.push(ul[1]);
    } else if (ol) {
      if (cur?.kind !== 'ol') blocks.push((cur = { kind: 'ol', lines: [] }));
      cur.lines.push(ol[1]);
    } else if (cur && (cur.kind === 'ul' || cur.kind === 'ol') && /^\s+/.test(raw)) {
      cur.lines[cur.lines.length - 1] += ' ' + line.trim();
    } else {
      if (cur?.kind !== 'p') blocks.push((cur = { kind: 'p', lines: [] }));
      cur.lines.push(line);
    }
  }

  return (
    <div className="space-y-2">
      {blocks.map((b, bi) => {
        const k = `b${bi}`;
        if (b.kind === 'h') return <p key={k} className={`font-bold ${b.level === 1 ? 'text-base' : 'text-sm'}`}>{inline(b.lines[0], k)}</p>;
        if (b.kind === 'ul')
          return (
            <ul key={k} className="list-disc pl-5 space-y-1">
              {b.lines.map((l, li) => <li key={li}>{inline(l, `${k}-${li}`)}</li>)}
            </ul>
          );
        if (b.kind === 'ol')
          return (
            <ol key={k} className="list-decimal pl-5 space-y-1">
              {b.lines.map((l, li) => <li key={li}>{inline(l, `${k}-${li}`)}</li>)}
            </ol>
          );
        return (
          <p key={k}>
            {b.lines.map((l, li) => (
              <React.Fragment key={li}>
                {li > 0 && <br />}
                {inline(l, `${k}-${li}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// TABS: OVERVIEW, CRM DATA, INSIGHTS
// ════════════════════════════════════════════════════════════════════════════

// ════ OverviewTab ═════════════════════════════════════════════

const PRESETS = [
  { id: '7', label: 'Last 7 days', days: 7 },
  { id: '30', label: 'Last 30 days', days: 30 },
  { id: '90', label: 'Last 90 days', days: 90 },
];

const MetricCard: React.FC<{ m: Metric }> = ({ m }) => {
  const ok = m.status === 'ok';
  // For response time, lower is better.
  const better = m.code === 'lead_response_time' ? (m.changePct ?? 0) < 0 : (m.changePct ?? 0) > 0;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-1" title={m.formula || m.reason || ''}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{m.label}</span>
        {m.lowConfidence && <Badge tone="amber" title={`Sample size ${m.sampleSize}`}>Low confidence</Badge>}
      </div>
      <span className={`text-xl font-bold ${ok ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500 text-base'}`}>{formatMetricValue(m)}</span>
      {ok ? (
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {m.changePct === null || m.changePct === undefined ? (
            'No comparison available'
          ) : (
            <span className={better ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-red-600 dark:text-red-400 font-semibold'}>
              {m.changePct > 0 ? '▲' : m.changePct < 0 ? '▼' : '•'} {Math.abs(m.changePct)}%
            </span>
          )}{' '}
          vs {formatMetricValue({ unit: m.unit, value: m.previousValue ?? null, status: m.previousValue === null ? 'not_enough_data' : 'ok' })}
        </span>
      ) : (
        <span className="text-[11px] text-slate-400">{m.reason}</span>
      )}
      {m.notes && m.notes.length > 0 && <span className="text-[11px] text-amber-700 dark:text-amber-400">{m.notes[0]}</span>}
    </div>
  );
};

const pctText = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v}%`);

const Watchlist: React.FC<{ items: WatchItem[]; asOf: string; onOpenTab: (tab: string) => void }> = ({ items, asOf, onOpenTab }) => (
  <Card
    title="Watchlist"
    actions={<Freshness at={asOf} label="Checked" />}
  >
    <p className="text-xs text-slate-500 mb-3">Rule-based checks on live CRM data. No AI involved.</p>
    {items.length === 0 ? (
      <Empty>Nothing needs attention right now.</Empty>
    ) : (
      <ul className="space-y-2">
        {items.map((w, idx) => (
          <li key={idx} className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${w.severity === 'high' ? 'bg-red-500' : 'bg-amber-400'}`} />
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{w.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400">{w.detail}</p>
              </div>
            </div>
            <Button variant="ghost" onClick={() => onOpenTab(w.tab || 'crm')}>
              View
            </Button>
          </li>
        ))}
      </ul>
    )}
  </Card>
);

const UsageCard: React.FC = () => {
  const [days, setDays] = useState(30);
  const { data, loading, error, reload } = useLoad<Usage>(() => strategistApi.usage(days), [days]);
  const stat = (label: string, value: React.ReactNode, hint?: string) => (
    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-2" title={hint}>
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className="text-base font-bold text-slate-800 dark:text-slate-100">{value}</p>
    </div>
  );
  return (
    <Card
      title="Usage & quality"
      actions={
        <select className={`${inputClass} !w-auto !py-1 !text-xs`} value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      }
    >
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {stat('Recommendations accepted', pctText(data.recommendations.acceptanceRate), `${data.recommendations.accepted} accepted of ${data.recommendations.accepted + data.recommendations.rejected} decided`)}
          {stat('Accepted → completed', pctText(data.recommendations.completionRate), `${data.recommendations.completed} completed`)}
          {stat('Outcomes improved', `${data.recommendations.outcomesImproved} / ${data.recommendations.outcomesMeasured}`, 'Measured outcomes where the linked metric moved the right way')}
          {stat('Ask AI rated helpful', pctText(data.chatFeedback.helpfulRate), `${data.chatFeedback.helpful} helpful, ${data.chatFeedback.notHelpful} not helpful`)}
          {stat('AI calls', data.ai.calls.toLocaleString('en-IN'), `${data.ai.failedCalls} failed · ${data.ai.tokens.toLocaleString('en-IN')} tokens. ${data.ai.note}`)}
          {stat('Reports', `${data.reports.completed} done`, `${data.reports.failed} failed`)}
          {stat('WhatsApp delivered', pctText(data.whatsapp.successRate), `${data.whatsapp.sent} sent, ${data.whatsapp.failed} failed, ${data.whatsapp.skipped} skipped, ${data.whatsapp.pending} pending`)}
          {stat('Active admins (7 days)', data.weeklyActiveAdmins)}
        </div>
      )}
    </Card>
  );
};

const OverviewTab: React.FC<{ onOpenTab: (tab: string) => void }> = ({ onOpenTab }) => {
  const today = istToday();
  const [range, setRange] = useState({ from: shiftDate(today, -6), to: today, preset: '7' });
  // The Refresh button bypasses the server cache; range changes use it.
  const freshRef = useRef(false);
  const { data, loading, error, reload } = useLoad(() => {
    const fresh = freshRef.current;
    freshRef.current = false;
    return strategistApi.dashboard(range.from, range.to, fresh);
  }, [range.from, range.to]);
  const refresh = () => {
    freshRef.current = true;
    reload();
  };
  const [ackBusy, setAckBusy] = useState<string | null>(null);

  const setPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id);
    if (p) setRange({ from: shiftDate(today, -(p.days - 1)), to: today, preset: id });
  };

  const acknowledge = async (id: string) => {
    setAckBusy(id);
    try {
      await strategistApi.acknowledgeAlert(id);
      await reload();
    } finally {
      setAckBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <Button key={p.id} variant={range.preset === p.id ? 'primary' : 'secondary'} onClick={() => setPreset(p.id)}>
            {p.label}
          </Button>
        ))}
        <input type="date" className={`${inputClass} !w-auto !py-1`} value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value, preset: '' })} />
        <span className="text-xs text-slate-400">to</span>
        <input type="date" className={`${inputClass} !w-auto !py-1`} value={range.to} min={range.from} max={today} onChange={(e) => setRange({ ...range, to: e.target.value, preset: '' })} />
        <Button variant="ghost" onClick={refresh} loading={loading}>
          <Icons.RefreshCcw className="w-3.5 h-3.5" /> Refresh
        </Button>
      </div>

      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}

      {data && (
        <>
          <Card
            title="Business pulse"
            actions={<Freshness at={data.kpis.lastSuccessfulRefresh} label="Calculated" />}
          >
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 mb-4">
              <span>
                Period: {data.kpis.period.from} to {data.kpis.period.to} (IST), compared with {data.kpis.comparisonPeriod.from} to {data.kpis.comparisonPeriod.to}
              </span>
              <span>Latest lead: {formatDateTime(data.kpis.freshness.leads)}</span>
              <span>Latest payment: {formatDateTime(data.kpis.freshness.payments)}</span>
              <span>Formulas: {data.kpis.formulaVersion}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {data.kpis.metrics.map((m) => (
                <MetricCard key={m.code} m={m} />
              ))}
            </div>
            {data.pulse ? (
              <div className="mt-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40 px-4 py-3">
                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 mb-1">
                  Latest {data.pulse.type} report · {data.pulse.period?.from} to {data.pulse.period?.to} · generated {formatDateTime(data.pulse.generatedAt)}
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-200">{data.pulse.summary}</p>
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-500">No report yet. Run one from the Reports tab to get AI insights and actions.</p>
            )}
          </Card>

          {data.watchlist && <Watchlist items={data.watchlist.items} asOf={data.watchlist.asOf} onOpenTab={onOpenTab} />}

          {data.alerts.length > 0 && (
            <Card title="Alerts">
              <ul className="space-y-3">
                {data.alerts.map((a) => (
                  <li key={a._id} className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-red-700 dark:text-red-400 flex items-center gap-1.5">
                        <Icons.AlertCircle className="w-4 h-4" /> {a.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{a.detail}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{formatDateTime(a.createdAt)}</p>
                    </div>
                    {!a.acknowledgedBy && (
                      <Button onClick={() => acknowledge(a._id)} loading={ackBusy === a._id}>
                        Acknowledge
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card title="Top 3 insights" actions={<Button variant="ghost" onClick={() => onOpenTab('insights')}>All insights</Button>}>
              {data.topInsights.length === 0 ? (
                <Empty>No insights yet.</Empty>
              ) : (
                <ul className="space-y-3">
                  {data.topInsights.map((i, idx) => (
                    <li key={idx}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{i.title}</span>
                        <Badge tone={levelTone(i.impact)}>{i.impact} impact</Badge>
                        <Badge tone={confidenceTone(i.confidence)}>{i.confidence} confidence</Badge>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{i.evidence}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Top 3 actions" actions={<Button variant="ghost" onClick={() => onOpenTab('recommendations')}>All recommendations</Button>}>
              {data.topActions.length === 0 ? (
                <Empty>No open recommendations.</Empty>
              ) : (
                <ul className="space-y-3">
                  {data.topActions.map((r) => (
                    <li key={r._id}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{r.title}</span>
                        <Badge tone={levelTone(r.priority)}>{r.priority}</Badge>
                        <Badge tone="violet">{r.status.replace('_', ' ')}</Badge>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {r.successMetric ? `Measure: ${r.successMetric}` : r.proposedAction}
                        {r.suggestedDueDate ? ` · Due ${formatDate(r.suggestedDueDate)}` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <UsageCard />

          <Card title="Report history" actions={<Button variant="ghost" onClick={() => onOpenTab('reports')}>Open reports</Button>}>
            {data.reportHistory.length === 0 ? (
              <Empty>No reports yet.</Empty>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.reportHistory.map((r) => (
                  <li key={r._id} className="py-2 flex items-center justify-between text-sm">
                    <span className="text-slate-700 dark:text-slate-200 capitalize">
                      {r.type} · {r.periodKey}
                    </span>
                    <span className="flex items-center gap-2">
                      <Badge tone={r.status === 'completed' ? 'green' : r.status === 'failed' ? 'red' : 'amber'}>{r.status}</Badge>
                      <span className="text-[11px] text-slate-400">{formatDateTime(r.createdAt)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
};

// ════ CrmDataTab ══════════════════════════════════════════════

const CRM_PRESETS = [
  { id: '30', label: 'Last 30 days', days: 30 },
  { id: '90', label: 'Last 90 days', days: 90 },
  { id: '180', label: 'Last 180 days', days: 180 },
];

const fmtPct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n}%`);
const fmtMin = (n: number | null) => (n === null ? '—' : n >= 60 ? `${Math.floor(n / 60)}h ${n % 60}m` : `${n}m`);

const Stat: React.FC<{ label: string; value: React.ReactNode; tone?: 'red' | 'amber' | 'normal'; hint?: string }> = ({ label, value, tone = 'normal', hint }) => (
  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3" title={hint}>
    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</p>
    <p className={`text-lg font-bold ${tone === 'red' ? 'text-red-600 dark:text-red-400' : tone === 'amber' ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'}`}>{value}</p>
  </div>
);

const Th: React.FC<{ children: React.ReactNode; right?: boolean }> = ({ children, right }) => (
  <th className={`py-2 pr-3 font-semibold whitespace-nowrap ${right ? 'text-right' : 'text-left'}`}>{children}</th>
);
const Td: React.FC<{ children: React.ReactNode; right?: boolean; strong?: boolean }> = ({ children, right, strong }) => (
  <td className={`py-1.5 pr-3 whitespace-nowrap ${right ? 'text-right tabular-nums' : ''} ${strong ? 'font-semibold' : ''}`}>{children}</td>
);

const SegmentTable: React.FC<{ data: SegmentPerformance; label: string }> = ({ data, label }) => {
  const rows = data.rows.filter((r) => r.newLeads > 0 || r.feesPaid > 0 || r.feesBilled > 0);
  if (!rows.length) return <Empty>No data in this period.</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs text-slate-700 dark:text-slate-300">
        <thead className="text-slate-500 border-b border-slate-100 dark:border-slate-800">
          <tr>
            <Th>{label}</Th>
            <Th right>Enquiries</Th>
            <Th right>Qualified</Th>
            <Th right>Enrolled</Th>
            <Th right>Enrol rate</Th>
            <Th right>Lost rate</Th>
            <Th right>Fees paid</Th>
            <Th right>Avg bill</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.segment} className="border-b border-slate-50 dark:border-slate-800/60">
              <Td strong>
                {r.segment} {r.lowConfidence && r.newLeads > 0 && <Badge tone="slate" title="Fewer than 30 enquiries">small sample</Badge>}
              </Td>
              <Td right>{r.newLeads}</Td>
              <Td right>{fmtPct(r.qualifiedRate)}</Td>
              <Td right>{r.enrolled}</Td>
              <Td right>{fmtPct(r.conversionRate)}</Td>
              <Td right>{fmtPct(r.lostRate)}</Td>
              <Td right>{formatInr(r.feesPaid)}</Td>
              <Td right>{formatInr(r.averageBill)}</Td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.totalSegments > data.rows.length && <p className="text-[11px] text-slate-400 mt-2">Showing top {data.rows.length} of {data.totalSegments}.</p>}
    </div>
  );
};

const TrendBars: React.FC<{ months: { month: string; value: number | null; partial: boolean }[]; format: (n: number) => string }> = ({ months, format }) => {
  const max = Math.max(1, ...months.map((m) => m.value || 0));
  return (
    <div className="flex items-end gap-2 h-32">
      {months.map((m) => (
        <div key={m.month} className="flex-1 flex flex-col items-center justify-end h-full" title={`${m.month}: ${m.value === null ? 'Not enough data' : format(m.value)}${m.partial ? ' (month so far)' : ''}`}>
          <span className="text-[10px] text-slate-500 mb-1 tabular-nums">{m.value === null ? '—' : format(m.value)}</span>
          <div className={`w-full rounded-t ${m.partial ? 'bg-amber-300 dark:bg-amber-700' : 'bg-amber-500'}`} style={{ height: `${((m.value || 0) / max) * 100}%`, minHeight: m.value ? 2 : 0 }} />
          <span className="text-[10px] text-slate-400 mt-1">{m.month.slice(2)}</span>
        </div>
      ))}
    </div>
  );
};

const CrmDataTab: React.FC = () => {
  const today = istToday();
  const [range, setRange] = useState({ from: shiftDate(today, -89), to: today, preset: '90' });
  const [segmentView, setSegmentView] = useState<'courses' | 'programs' | 'sources' | 'campaigns'>('courses');
  // Refresh bypasses the 5-minute server cache.
  const freshRef = useRef(false);
  const { data, loading, error, reload } = useLoad(() => {
    const fresh = freshRef.current;
    freshRef.current = false;
    return strategistApi.crmData(range.from, range.to, fresh);
  }, [range.from, range.to]);
  const refresh = () => {
    freshRef.current = true;
    reload();
  };

  const setPreset = (id: string) => {
    const p = CRM_PRESETS.find((x) => x.id === id);
    if (p) setRange({ from: shiftDate(today, -(p.days - 1)), to: today, preset: id });
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40 px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
        This is the CRM data the AI Strategist works from. Strategy, reports and Ask AI answers are built on these numbers, calculated directly from leads, pipeline changes, fees and targets in the CRM. Only totals are shared with the AI, never student names or numbers.
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {CRM_PRESETS.map((p) => (
          <Button key={p.id} variant={range.preset === p.id ? 'primary' : 'secondary'} onClick={() => setPreset(p.id)}>
            {p.label}
          </Button>
        ))}
        <input type="date" className={`${inputClass} !w-auto !py-1`} value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value, preset: '' })} />
        <span className="text-xs text-slate-400">to</span>
        <input type="date" className={`${inputClass} !w-auto !py-1`} value={range.to} min={range.from} max={today} onChange={(e) => setRange({ ...range, to: e.target.value, preset: '' })} />
        <Button variant="ghost" onClick={refresh} loading={loading} title="Recalculate from the CRM now (otherwise up to 5 minutes old)">
          <Icons.RefreshCcw className="w-3.5 h-3.5" /> Refresh
        </Button>
      </div>

      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Reading CRM data…" />}

      {data && (
        <>
          <Card title="Pipeline health (right now)" actions={<span className="text-[11px] text-slate-500">As of {formatDateTime(data.pipeline.asOf)}</span>}>
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
              <Stat label="Open leads" value={data.pipeline.openLeads.toLocaleString('en-IN')} />
              <Stat label="Without any remark" value={data.pipeline.openLeadsWithoutRemark.toLocaleString('en-IN')} tone={data.pipeline.openLeadsWithoutRemark ? 'amber' : 'normal'} />
              <Stat label="Overdue reminders" value={data.pipeline.overdueReminders.toLocaleString('en-IN')} tone={data.pipeline.overdueReminders ? 'amber' : 'normal'} />
              <Stat label="Stale leads" value={data.pipeline.staleLeads.toLocaleString('en-IN')} hint={data.pipeline.staleDefinition} tone={data.pipeline.staleLeads ? 'amber' : 'normal'} />
              <Stat label="Unassigned" value={data.pipeline.unassignedLeads.toLocaleString('en-IN')} tone={data.pipeline.unassignedLeads ? 'red' : 'normal'} />
              <Stat
                label="Overdue fees"
                value={formatInr(data.pipeline.overdueFees.amount)}
                hint={`${data.pipeline.overdueFees.installments} installment(s) from ${data.pipeline.overdueFees.students} student(s)`}
                tone={data.pipeline.overdueFees.amount ? 'red' : 'normal'}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {data.pipeline.openLeadsByStage.map((s) => (
                <Badge key={s.stage} tone="slate">
                  {s.stage}: {s.count}
                </Badge>
              ))}
              {data.pipeline.openLeadsByTemperature.map((s) => (
                <Badge key={s.status} tone={s.status === 'Hot' ? 'red' : s.status === 'Warm' ? 'amber' : 'blue'}>
                  {s.status}: {s.count}
                </Badge>
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <Card title="Monthly trend: fees paid">
              <TrendBars months={data.trends.months.map((m) => ({ month: m.month, value: m.feesPaid, partial: m.partialMonth }))} format={(n) => (n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : `₹${Math.round(n / 1000)}k`)} />
            </Card>
            <Card title="Monthly trend: new enquiries">
              <TrendBars months={data.trends.months.map((m) => ({ month: m.month, value: m.newLeads, partial: m.partialMonth }))} format={(n) => String(n)} />
            </Card>
          </div>

          <Card
            title={`Counsellor targets · ${data.targets.month}`}
            actions={
              <span className="text-[11px] text-slate-500">
                Day {data.targets.daysElapsed} of {data.targets.daysInMonth} · team {formatInr(data.targets.total.feesPaid)} of {formatInr(data.targets.total.target)} ({fmtPct(data.targets.total.achievedPct)})
                {data.targets.total.target > 0 && data.targets.total.projectedFeesPaid !== undefined && (
                  <span title={data.targets.forecast?.method}>
                    {' '}· <Badge tone="violet">FORECAST</Badge> month-end {formatInr(data.targets.total.projectedFeesPaid)} ({fmtPct(data.targets.total.projectedPct)})
                    {data.targets.forecast?.lowConfidence && ' · early in the month, low confidence'}
                  </span>
                )}
              </span>
            }
          >
            {data.targets.counsellors.length === 0 ? (
              <Empty>{data.targets.note}</Empty>
            ) : (
              <ul className="space-y-2">
                {data.targets.counsellors.map((t) => {
                  const behind = (t.achievedPct || 0) < t.expectedPctByToday;
                  return (
                    <li key={t.counsellor} className="text-xs">
                      <div className="flex justify-between mb-1">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">{t.counsellor}</span>
                        <span className={behind ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}>
                          {formatInr(t.feesPaid)} / {formatInr(t.target)} · {fmtPct(t.achievedPct)} (on pace: {t.expectedPctByToday}%)
                          {t.projectedFeesPaid !== undefined && (
                            <span className="text-slate-500" title="Run-rate forecast, not a commitment">
                              {' '}· forecast {formatInr(t.projectedFeesPaid)} ({fmtPct(t.projectedPct)})
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="relative h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full ${behind ? 'bg-red-400' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, t.achievedPct || 0)}%` }} />
                        <div className="absolute top-0 h-full w-0.5 bg-slate-500" style={{ left: `${Math.min(100, t.expectedPctByToday)}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card title="Counsellor performance">
            {data.counsellors.counsellors.length === 0 ? (
              <Empty>No counsellor accounts found.</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-slate-700 dark:text-slate-300">
                  <thead className="text-slate-500 border-b border-slate-100 dark:border-slate-800">
                    <tr>
                      <Th>Counsellor</Th>
                      <Th right>New leads</Th>
                      <Th right>Enrolled</Th>
                      <Th right>Enrol rate</Th>
                      <Th right>Median 1st response</Th>
                      <Th right>Fees paid</Th>
                      <Th right>Open leads</Th>
                      <Th right>No remark</Th>
                      <Th right>Overdue reminders</Th>
                      <Th right>Stale</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.counsellors.counsellors.map((c) => (
                      <tr key={c.counsellor} className="border-b border-slate-50 dark:border-slate-800/60">
                        <Td strong>{c.counsellor}</Td>
                        <Td right>{c.newLeads}</Td>
                        <Td right>{c.enrolled}</Td>
                        <Td right>{fmtPct(c.conversionRate)}</Td>
                        <Td right>{fmtMin(c.medianResponseMinutes)}</Td>
                        <Td right>{formatInr(c.feesPaid)}</Td>
                        <Td right>{c.openLeads}</Td>
                        <Td right>{c.openLeadsWithoutRemark}</Td>
                        <Td right>{c.overdueReminders}</Td>
                        <Td right>{c.staleLeads}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] text-slate-400 mt-2">{data.counsellors.note}</p>
              </div>
            )}
          </Card>

          <Card
            title="What sells and where leads come from"
            actions={
              <div className="flex gap-1">
                {(
                  [
                    ['courses', 'Courses'],
                    ['programs', 'Programme types'],
                    ['sources', 'Lead sources'],
                    ['campaigns', 'Ad campaigns'],
                  ] as const
                ).map(([id, label]) => (
                  <Button key={id} variant={segmentView === id ? 'primary' : 'ghost'} onClick={() => setSegmentView(id)}>
                    {label}
                  </Button>
                ))}
              </div>
            }
          >
            <SegmentTable
              data={data[segmentView]}
              label={segmentView === 'courses' ? 'Course' : segmentView === 'programs' ? 'Programme' : segmentView === 'sources' ? 'Source' : 'Campaign'}
            />
          </Card>

          <Card title="Why leads are lost">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">Recorded reason</p>
                {data.lost.lostByReason.length === 0 ? (
                  <Empty>No lost leads in this period.</Empty>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {data.lost.lostByReason.map((r) => (
                      <li key={r.reason} className="flex justify-between">
                        <span>{r.reason}</span>
                        <span className="tabular-nums font-semibold">{r.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">Stage they were lost from</p>
                {data.lost.lostFromStage.length === 0 ? (
                  <Empty>No pipeline changes to lost in this period.</Empty>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {data.lost.lostFromStage.map((r) => (
                      <li key={r.stage} className="flex justify-between">
                        <span>{r.stage}</span>
                        <span className="tabular-nums font-semibold">{r.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-3">{data.lost.note}</p>
          </Card>
        </>
      )}
    </div>
  );
};

// ════ InsightsTab ═════════════════════════════════════════════

const CATEGORIES = ['all', 'marketing', 'acquisition', 'conversion', 'revenue', 'operations', 'segment'];

const InsightsTab: React.FC = () => {
  const { data, loading, error, reload } = useLoad(() => strategistApi.insights());
  const [category, setCategory] = useState('all');

  const items = (data?.insights || []).filter((i) => category === 'all' || i.category === category);

  return (
    <Card
      title="Insights"
      actions={
        <div className="flex flex-wrap gap-1">
          {CATEGORIES.map((c) => (
            <Button key={c} variant={category === c ? 'primary' : 'ghost'} onClick={() => setCategory(c)} className="capitalize">
              {c}
            </Button>
          ))}
        </div>
      }
    >
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && items.length === 0 && <Empty>No insights yet. Insights come from reports; run one from the Reports tab.</Empty>}
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.map((i, idx) => (
          <li key={idx} className="py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{i.title}</span>
              <Badge tone="violet">{i.category}</Badge>
              <Badge tone={levelTone(i.impact)}>{i.impact} impact</Badge>
              <Badge tone={confidenceTone(i.confidence)}>{i.confidence} confidence</Badge>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              <span className="font-semibold text-slate-500">Evidence:</span> {i.evidence || '—'}
            </p>
            {i.nextStep && (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                <span className="font-semibold text-slate-500">Next step:</span> {i.nextStep}
              </p>
            )}
            <p className="text-[11px] text-slate-400 mt-1">
              {i.source} · {i.reportType} report · period {i.period?.from} to {i.period?.to} · generated {formatDateTime(i.generatedAt)}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// TABS: ASK AI, BUSINESS PROFILE, STRATEGY
// ════════════════════════════════════════════════════════════════════════════

// ════ AskAiTab ════════════════════════════════════════════════

interface Message {
  role: 'user' | 'assistant';
  content: string;
  runId?: string;
  citations?: string[];
  feedback?: 'up' | 'down';
}

const SUGGESTIONS = [
  'Which lead sources and campaigns bring enquiries that actually enrol?',
  'Where should I put more marketing effort next month, and where should I cut?',
  'Plan a 2-week campaign to fill our next Python batch.',
  'Write 3 Instagram ad drafts for our most popular course.',
  'Write a WhatsApp follow-up message for leads who went cold.',
  'Why are we losing leads in the funnel, and how should marketing help fix it?',
];

const STORAGE_KEY = 'ai_strategist_chat';

const AskAiTab: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    strategistApi
      .profile()
      .then((r) => setProfileStatus(`${r.profile.status} profile v${r.profile.version}`))
      .catch(() => setProfileStatus(null));
  }, []);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setError(null);
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: 'user', content: message }]);
    setInput('');
    setBusy(true);
    try {
      const res = await strategistApi.chat(message, history);
      setMessages((prev) => [...prev, { role: 'assistant', content: res.answer, runId: res.runId, citations: res.citations }]);
    } catch (e: any) {
      setError(e?.message || 'The AI Strategist could not answer.');
    } finally {
      setBusy(false);
    }
  };

  const rate = async (idx: number, rating: 'up' | 'down') => {
    const m = messages[idx];
    if (!m.runId || m.feedback) return;
    setMessages((prev) => prev.map((x, i) => (i === idx ? { ...x, feedback: rating } : x)));
    try {
      await strategistApi.chatFeedback(m.runId, rating);
    } catch {
      // feedback is best-effort
    }
  };

  return (
    <Card
      title="Ask AI"
      actions={
        <>
          {profileStatus && <Badge tone={profileStatus.startsWith('Confirmed') ? 'green' : 'amber'}>Context: {profileStatus}</Badge>}
          {messages.length > 0 && (
            <Button variant="ghost" onClick={() => setMessages([])}>
              Clear
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col h-[60vh] min-h-[420px]">
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {messages.length === 0 && (
            <div className="text-center py-6">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                Ask about leads, enrolments, fees or strategy. Answers use live CRM numbers from the KPI engine and cite their source.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="text-xs px-3 py-1.5 rounded-full border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.role === 'user' ? 'whitespace-pre-wrap' : ''} ${
                  m.role === 'user'
                    ? 'bg-amber-600 text-white rounded-br-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                }`}
              >
                {m.role === 'assistant' ? <Markdown text={m.content} /> : m.content}
                {m.role === 'assistant' && (
                  <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2">
                    {m.citations && m.citations.length > 0 ? (
                      m.citations.map((c) => (
                        <span key={c} className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                          Source: {c}
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-slate-400">No CRM data used in this answer</span>
                    )}
                    <span className="ml-auto flex gap-1">
                      <button title="Helpful" onClick={() => rate(idx, 'up')} className={`text-xs px-1 ${m.feedback === 'up' ? 'opacity-100' : 'opacity-50 hover:opacity-100'}`} disabled={!!m.feedback}>
                        👍
                      </button>
                      <button title="Not helpful" onClick={() => rate(idx, 'down')} className={`text-xs px-1 ${m.feedback === 'down' ? 'opacity-100' : 'opacity-50 hover:opacity-100'}`} disabled={!!m.feedback}>
                        👎
                      </button>
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Icons.RefreshCcw className="w-3.5 h-3.5 animate-spin" /> Checking CRM data…
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        {error && (
          <div className="mt-3">
            <ErrorBox message={error} />
          </div>
        )}
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input className={inputClass} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask the AI Strategist…" maxLength={4000} disabled={busy} />
          <Button type="submit" variant="primary" loading={busy} disabled={!input.trim()}>
            <Icons.Send className="w-3.5 h-3.5" /> Send
          </Button>
        </form>
        <p className="mt-2 text-[11px] text-slate-400">
          The AI can only read aggregated CRM data and create draft recommendations. It cannot message students or change CRM records.
        </p>
      </div>
    </Card>
  );
};

// ════ ProfileTab ══════════════════════════════════════════════

const GroupEditor: React.FC<{ profile: ProfileView; group: ProfileView['schema'][number]; onSaved: (p: ProfileView) => void; onUseCrm: (key: string) => void }> = ({ profile, group, onSaved, onUseCrm }) => {
  const initial = () => Object.fromEntries(group.fields.map((f) => [f.key, profile.facts[`${group.group}.${f.key}`]?.value ?? '']));
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => setValues(initial()), [profile.version]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = group.fields.some((f) => (values[f.key] ?? '') !== (profile.facts[`${group.group}.${f.key}`]?.value ?? ''));
  const hasSuggestion = group.fields.some((f) => profile.facts[`${group.group}.${f.key}`]?.sourceType === 'AI_HYPOTHESIS');

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      // Send only changed fields so untouched suggestions keep their label.
      const changed = Object.fromEntries(group.fields.filter((f) => (values[f.key] ?? '') !== (profile.facts[`${group.group}.${f.key}`]?.value ?? '')).map((f) => [f.key, values[f.key]]));
      const res = await strategistApi.saveOnboarding(group.group, changed);
      onSaved(res.profile);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) {
      setError(e?.message || 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {group.fields.map((f) => {
        const fact = profile.facts[`${group.group}.${f.key}`];
        return (
          <label key={f.key} className="block">
            <span className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {f.label}
                {f.required && <span className="text-red-500"> *</span>}
              </span>
              {fact?.value && <SourceBadge source={fact.sourceType} />}
              {fact?.confirmedBy && <Badge tone="green">Confirmed by {fact.confirmedBy}</Badge>}
              {profile.crmMappedFields.includes(`${group.group}.${f.key}`) && fact?.sourceType !== 'CRM_VERIFIED' && (
                <button type="button" className="text-[11px] text-amber-700 dark:text-amber-400 hover:underline" onClick={() => onUseCrm(`${group.group}.${f.key}`)}>
                  Use CRM value
                </button>
              )}
            </span>
            {f.type === 'textarea' ? (
              <textarea className={inputClass} rows={2} value={values[f.key] ?? ''} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} maxLength={4000} />
            ) : (
              <input className={inputClass} value={values[f.key] ?? ''} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} maxLength={4000} />
            )}
          </label>
        );
      })}
      {error && <ErrorBox message={error} />}
      <div className="flex items-center gap-2">
        <Button variant="primary" onClick={save} loading={busy} disabled={!dirty}>
          Save {group.label.toLowerCase()}
        </Button>
        {saved && <span className="text-xs text-emerald-600">Saved</span>}
        {hasSuggestion && !dirty && <span className="text-[11px] text-amber-700 dark:text-amber-400">Suggested values are confirmed when you confirm the whole profile.</span>}
      </div>
    </div>
  );
};

const GOAL_STATUS: Record<string, { label: string; tone: Tone }> = {
  achieved: { label: 'Achieved', tone: 'green' },
  on_track: { label: 'On track', tone: 'green' },
  behind: { label: 'Behind', tone: 'red' },
  not_enough_data: { label: 'Not enough data', tone: 'slate' },
  no_target: { label: 'No target', tone: 'slate' },
  untracked: { label: 'Not linked', tone: 'slate' },
  not_started: { label: 'Not started', tone: 'blue' },
  error: { label: 'Could not measure', tone: 'red' },
};

const GoalProgressView: React.FC<{ p: GoalProgress }> = ({ p }) => {
  const s = GOAL_STATUS[p.status] || GOAL_STATUS.error;
  const pct = p.progressPct ?? null;
  return (
    <div className="mt-2 space-y-1">
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
        <Badge tone={s.tone}>{s.label}</Badge>
        {p.metric && (
          <span>
            {p.metric}: <strong>{formatUnitValue(p.unit, p.value)}</strong>
            {p.target !== null && p.target !== undefined && <> of {formatUnitValue(p.unit, p.target)}</>}
          </span>
        )}
        {p.lowConfidence && <Badge tone="amber" title="Small sample or incomplete data">Low confidence</Badge>}
      </div>
      {pct !== null && (
        <div className="relative h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" title={`${pct}% of target`}>
          <div className={`h-full ${p.status === 'behind' ? 'bg-red-400' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
          {p.expectedPct !== null && p.expectedPct !== undefined && (
            <div className="absolute top-0 h-full w-0.5 bg-slate-500" style={{ left: `${Math.min(100, p.expectedPct)}%` }} title={`Expected by today: ${p.expectedPct}%`} />
          )}
        </div>
      )}
      <p className="text-[11px] text-slate-500">
        {pct !== null && `${pct}% of target${p.expectedPct != null ? ` (pace mark: ${p.expectedPct}%)` : ''}. `}
        {p.projectedValue !== null && p.projectedValue !== undefined && (
          <span title={p.forecastMethod || ''}>
            <Badge tone="violet">FORECAST</Badge> {formatUnitValue(p.unit, p.projectedValue)} by the end of the window.{' '}
          </span>
        )}
        {p.note}
      </p>
    </div>
  );
};

const emptyGoalForm = { title: '', metricCode: '', measure: 'per_month' as 'per_month' | 'by_deadline', baseline: '', target: '', startDate: '', deadline: '', constraints: '' };

const GoalsCard: React.FC = () => {
  const { data, loading, error, reload } = useLoad(() => strategistApi.goals());
  const [form, setForm] = useState(emptyGoalForm);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const metrics = data?.trackableMetrics?.length ? data.trackableMetrics : TRACKABLE_METRICS;

  const add = async () => {
    setBusy(true);
    setFormError(null);
    try {
      await strategistApi.createGoal({
        title: form.title,
        metricCode: form.metricCode || null,
        measure: form.measure,
        baseline: form.baseline === '' ? null : Number(form.baseline),
        target: form.target === '' ? null : Number(form.target),
        startDate: form.measure === 'by_deadline' && form.startDate ? form.startDate : null,
        deadline: form.deadline || null,
        constraints: form.constraints,
      });
      setForm(emptyGoalForm);
      await reload();
    } catch (e: any) {
      setFormError(e?.message || 'Could not add goal');
    } finally {
      setBusy(false);
    }
  };

  const update = async (g: Goal, patch: Partial<Goal>) => {
    try {
      await strategistApi.updateGoal(g._id, patch);
      await reload();
    } catch (e: any) {
      setFormError(e?.message || 'Could not update goal');
    }
  };

  return (
    <Card
      title="Business goals"
      actions={
        <Button variant="ghost" onClick={reload} loading={loading}>
          Refresh progress
        </Button>
      }
    >
      <p className="text-xs text-slate-500 mb-3">Link a goal to a CRM metric and progress is measured from CRM data automatically.</p>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && data.goals.length === 0 && <Empty>No goals yet. Add a measurable goal with a CRM metric, target and deadline.</Empty>}
      {data && data.goals.length > 0 && (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800 mb-4">
          {data.goals.map((g) => (
            <li key={g._id} className="py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{g.title}</p>
                  <p className="text-xs text-slate-500">
                    Baseline {g.baseline ?? '—'} → target {g.target ?? '—'}
                    {g.measure === 'by_deadline' ? ` · from ${formatDate(g.startDate)} to ${formatDate(g.deadline)}` : ` · per month${g.deadline ? ` until ${formatDate(g.deadline)}` : ''}`}
                    {g.constraints ? ` · ${g.constraints}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {g.status === 'active' && (
                    <select
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                      value={g.metricCode || ''}
                      onChange={(e) => update(g, { metricCode: e.target.value || null })}
                      title="CRM metric used to track this goal"
                    >
                      <option value="">Not linked</option>
                      {metrics.map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  )}
                  <Badge tone={g.status === 'active' ? 'amber' : g.status === 'achieved' ? 'green' : 'slate'}>{g.status}</Badge>
                  {g.status === 'active' && (
                    <>
                      <Button onClick={() => update(g, { status: 'achieved' })}>Achieved</Button>
                      <Button variant="ghost" onClick={() => update(g, { status: 'dropped' })}>
                        Drop
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {g.progress && <GoalProgressView p={g.progress} />}
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
        <input className={`${inputClass} sm:col-span-2`} placeholder="Goal, e.g. Monthly fees collected" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <select className={`${inputClass} sm:col-span-2`} value={form.metricCode} onChange={(e) => setForm({ ...form, metricCode: e.target.value })} title="CRM metric">
          <option value="">CRM metric (optional)</option>
          {metrics.map((m) => (
            <option key={m.code} value={m.code}>
              {m.label}
            </option>
          ))}
        </select>
        <select className={`${inputClass} sm:col-span-2`} value={form.measure} onChange={(e) => setForm({ ...form, measure: e.target.value as 'per_month' | 'by_deadline' })} title="How the target is measured">
          <option value="per_month">Target is per calendar month</option>
          <option value="by_deadline">Target is a total by the deadline</option>
        </select>
        <input className={inputClass} type="number" placeholder="Baseline" value={form.baseline} onChange={(e) => setForm({ ...form, baseline: e.target.value })} />
        <input className={inputClass} type="number" placeholder="Target" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
        {form.measure === 'by_deadline' ? (
          <input className={inputClass} type="date" title="Start date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
        ) : (
          <div className="hidden sm:block" />
        )}
        <input className={inputClass} type="date" title="Deadline" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
        <Button variant="primary" onClick={add} loading={busy} disabled={!form.title.trim()} className="justify-center sm:col-span-2">
          Add goal
        </Button>
        <input className={`${inputClass} sm:col-span-6`} placeholder="Constraints (optional): budget, team, time" value={form.constraints} onChange={(e) => setForm({ ...form, constraints: e.target.value })} />
      </div>
      {formError && <div className="mt-2"><ErrorBox message={formError} /></div>}
    </Card>
  );
};

const ProfileTab: React.FC = () => {
  const { data, setData, loading, error, reload } = useLoad(() => strategistApi.profile());
  const [openGroup, setOpenGroup] = useState<string | null>('identity');
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const versions = useLoad(() => strategistApi.profileVersions(), [data?.profile.version]);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;
  const p = data.profile;

  const syncCrm = async (resetKeys: string[] = []) => {
    setSyncing(true);
    setConfirmError(null);
    try {
      setData(await strategistApi.syncCrm(resetKeys));
    } catch (e: any) {
      setConfirmError(e?.message || 'Could not refresh from CRM');
    } finally {
      setSyncing(false);
    }
  };

  const confirm = async () => {
    setConfirming(true);
    setConfirmError(null);
    try {
      setData(await strategistApi.confirmProfile());
    } catch (e: any) {
      setConfirmError(e?.message || 'Could not confirm');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card
        title={
          <span className="flex items-center gap-2">
            Business profile <Badge tone={p.status === 'Confirmed' ? 'green' : 'amber'}>{p.status}</Badge>
            <span className="text-[11px] font-normal text-slate-400">v{p.version}</span>
          </span>
        }
        actions={
          <>
          <Button onClick={() => syncCrm()} loading={syncing} title="Re-read courses, prices, sources, cities, customer types and team size from the CRM">
            Refresh from CRM
          </Button>
          <Button variant="primary" onClick={confirm} loading={confirming} disabled={p.status === 'Confirmed'}>
            {p.status === 'Confirmed' ? 'Confirmed' : 'Confirm profile'}
          </Button>
          </>
        }
      >
        <div className="mb-4">
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Required fields: {p.completion.percent}% complete</span>
            <span>
              {p.status === 'Confirmed' ? `Confirmed by ${p.confirmedBy} on ${formatDateTime(p.confirmedAt)}` : 'Stays "Initial" until all required fields are filled and you confirm.'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-amber-500" style={{ width: `${p.completion.percent}%` }} />
          </div>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 mb-3">
          Fields marked <SourceBadge source="CRM_VERIFIED" /> are filled automatically from your CRM data (last 12 months) and refreshed daily. Last refreshed {formatDateTime(p.crmSyncedAt)}. If you type your own value it is kept; click "Use CRM value" to go back to the CRM figure. You only need to fill what the CRM cannot know, such as goals and ideal customers.
        </p>
        {confirmError && <div className="mb-3"><ErrorBox message={confirmError} /></div>}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl">
          {p.schema.map((g) => {
            const c = p.completion.groups.find((x) => x.group === g.group);
            const open = openGroup === g.group;
            return (
              <div key={g.group}>
                <button className="w-full flex items-center justify-between px-4 py-3 text-left" onClick={() => setOpenGroup(open ? null : g.group)}>
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{g.label}</span>
                  <span className="flex items-center gap-2">
                    {c && <Badge tone={c.complete ? 'green' : 'amber'}>{c.filled}/{c.required} required</Badge>}
                    <span className="text-slate-400 text-xs">{open ? '▲' : '▼'}</span>
                  </span>
                </button>
                {open && (
                  <div className="px-4 pb-4">
                    <GroupEditor profile={p} group={g} onSaved={(np) => setData({ profile: np })} onUseCrm={(key) => syncCrm([key])} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="From your CRM data">
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Object.entries(p.crmFacts).map(([k, f]) => (
            <div key={k}>
              <dt className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                {f.label} <SourceBadge source={f.sourceType} />
              </dt>
              <dd className="text-sm text-slate-800 dark:text-slate-100 mt-0.5">{f.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <GoalsCard />

      <Card title="Version history">
        {versions.loading && !versions.data && <Spinner />}
        {versions.data && (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
            {versions.data.versions.map((v) => (
              <li key={v.version} className="py-2 flex justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-200">
                  v{v.version} · {v.changeNote} · {v.status}
                </span>
                <span className="text-slate-400">
                  {v.changedBy} · {formatDateTime(v.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

// ════ StrategyTab ═════════════════════════════════════════════

type Path = (string | number)[];

// Edit context: when editing, text renders as inputs bound to a draft copy.
const EditCtx = createContext<{ editing: boolean; draft: any; setAt: (path: Path, value: any) => void }>({ editing: false, draft: null, setAt: () => {} });

const getAt = (obj: any, path: Path) => path.reduce((o, k) => (o == null ? undefined : o[k]), obj);

function setAtPath(obj: any, path: Path, value: any): any {
  if (!path.length) return value;
  const [k, ...rest] = path;
  const copy = Array.isArray(obj) ? [...obj] : { ...(obj || {}) };
  copy[k as any] = setAtPath(copy[k as any], rest, value);
  return copy;
}

const T: React.FC<{ path: Path; multiline?: boolean; className?: string; placeholder?: string }> = ({ path, multiline, className = '', placeholder }) => {
  const { editing, draft, setAt } = useContext(EditCtx);
  const value = getAt(draft, path);
  if (!editing) return <span className={className}>{value === null || value === undefined || value === '' ? <span className="text-slate-400">—</span> : String(value)}</span>;
  return multiline ? (
    <textarea className={`${inputClass} !text-xs`} rows={2} value={value ?? ''} placeholder={placeholder} onChange={(e) => setAt(path, e.target.value)} />
  ) : (
    <input className={`${inputClass} !text-xs !py-1`} value={value ?? ''} placeholder={placeholder} onChange={(e) => setAt(path, e.target.value)} />
  );
};

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">{children}</p>;

const SWOT_KEYS: { key: string; label: string; tone: string }[] = [
  { key: 'strengths', label: 'Strengths', tone: 'border-emerald-200 dark:border-emerald-900' },
  { key: 'weaknesses', label: 'Weaknesses', tone: 'border-red-200 dark:border-red-900' },
  { key: 'opportunities', label: 'Opportunities', tone: 'border-sky-200 dark:border-sky-900' },
  { key: 'threats', label: 'Threats', tone: 'border-amber-200 dark:border-amber-900' },
];

const Swot: React.FC = () => {
  const { editing, draft, setAt } = useContext(EditCtx);
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {SWOT_KEYS.map((q) => {
        const items: any[] = draft.overview.swot?.[q.key] || [];
        return (
          <div key={q.key} className={`rounded-xl border p-3 ${q.tone}`}>
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">{q.label}</p>
            {items.length === 0 && !editing && <p className="text-xs text-slate-400">None</p>}
            <ul className="space-y-1.5">
              {items.map((it, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <div className="flex-1">
                    <T path={['overview', 'swot', q.key, idx, 'point']} />
                  </div>
                  <Badge tone={it.basis === 'fact' ? 'green' : it.basis === 'owner' ? 'blue' : 'amber'}>{it.basis}</Badge>
                  {editing && (
                    <button className="text-red-500 text-xs" title="Remove" onClick={() => setAt(['overview', 'swot', q.key], items.filter((_, i) => i !== idx))}>
                      ✕
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {editing && (
              <button className="mt-2 text-xs text-amber-700 dark:text-amber-400" onClick={() => setAt(['overview', 'swot', q.key], [...items, { point: '', basis: 'owner' }])}>
                + Add
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};

// ── Marketing plan ──────────────────────────────────────────────────────
const VERDICT: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'violet' | 'red' }> = {
  scale: { label: 'Scale up', tone: 'green' },
  keep: { label: 'Keep', tone: 'blue' },
  fix: { label: 'Fix', tone: 'amber' },
  test: { label: 'Test', tone: 'violet' },
  stop: { label: 'Stop', tone: 'red' },
};

const CopyButton: React.FC<{ text: string }> = ({ text }) => {
  const [done, setDone] = useState(false);
  return (
    <button
      className="text-[11px] text-amber-700 dark:text-amber-400 hover:underline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked: user can select the text instead */
        }
      }}
    >
      {done ? 'Copied' : 'Copy'}
    </button>
  );
};

const MarketingPlan: React.FC<{ m: any }> = ({ m }) => (
  <>
    <Card title="Marketing plan">
      <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
        <div><Label>Summary</Label><T path={['marketing', 'marketingSummary']} multiline /></div>
        <div className="flex items-center gap-2"><Label>AI confidence</Label><Badge tone={confidenceTone(m.confidence)}>{m.confidence}</Badge></div>
      </div>
    </Card>

    <Card title="Channel mix">
      {!m.channelMix?.length ? (
        <Empty>No channel data.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="py-2 pr-3">Channel / source</th>
                <th className="py-2 pr-3">Verdict</th>
                <th className="py-2 pr-3">CRM evidence</th>
                <th className="py-2 pr-3">Why</th>
                <th className="py-2 pr-3">Budget share</th>
              </tr>
            </thead>
            <tbody>
              {m.channelMix.map((c: any, idx: number) => {
                const v = VERDICT[c.verdict] || VERDICT.test;
                return (
                  <tr key={idx} className="border-b border-slate-50 dark:border-slate-800/60 align-top text-slate-700 dark:text-slate-300">
                    <td className="py-2 pr-3 font-semibold"><T path={['marketing', 'channelMix', idx, 'channel']} /></td>
                    <td className="py-2 pr-3"><Badge tone={v.tone}>{v.label}</Badge></td>
                    <td className="py-2 pr-3"><T path={['marketing', 'channelMix', idx, 'evidence']} multiline /></td>
                    <td className="py-2 pr-3"><T path={['marketing', 'channelMix', idx, 'rationale']} multiline /></td>
                    <td className="py-2 pr-3"><T path={['marketing', 'channelMix', idx, 'suggestedBudgetShare']} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>

    <Card title="Campaign plan">
      {!m.campaigns?.length ? (
        <Empty>No campaigns.</Empty>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {m.campaigns.map((c: any, idx: number) => (
            <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-bold text-slate-800 dark:text-slate-100"><T path={['marketing', 'campaigns', idx, 'name']} /></span>
                <Badge tone={levelTone(c.priority)}>{c.priority}</Badge>
                {c.durationDays ? <Badge tone="slate">{c.durationDays} days</Badge> : null}
              </div>
              <div><Label>Objective</Label><T path={['marketing', 'campaigns', idx, 'objective']} multiline /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Audience</Label><T path={['marketing', 'campaigns', idx, 'targetSegment']} /></div>
                <div><Label>Channel</Label><T path={['marketing', 'campaigns', idx, 'channel']} /></div>
                <div><Label>Offer</Label><T path={['marketing', 'campaigns', idx, 'offer']} multiline /></div>
                <div><Label>Call to action</Label><T path={['marketing', 'campaigns', idx, 'callToAction']} /></div>
              </div>
              <div><Label>Key message</Label><T path={['marketing', 'campaigns', idx, 'keyMessage']} multiline /></div>
              <p className="text-[11px] text-slate-500">KPI: {c.kpi || '—'}{c.evidence ? ` · Evidence: ${c.evidence}` : ''}</p>
            </div>
          ))}
        </div>
      )}
    </Card>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <Card title="Messaging by segment">
        {!m.messaging?.length ? (
          <Empty>None.</Empty>
        ) : (
          <ul className="space-y-3">
            {m.messaging.map((x: any, idx: number) => (
              <li key={idx} className="text-xs text-slate-700 dark:text-slate-300 space-y-1">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100"><T path={['marketing', 'messaging', idx, 'segment']} /></p>
                <T path={['marketing', 'messaging', idx, 'coreMessage']} multiline />
                {x.proofPoints?.length > 0 && <div><Label>Proof points</Label><BulletList items={x.proofPoints} /></div>}
                <div><Label>Objection handling</Label><T path={['marketing', 'messaging', idx, 'objectionHandling']} multiline /></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Ad copy drafts">
        <p className="text-[11px] text-amber-700 dark:text-amber-400 mb-2">Drafts. Check every claim before you post them.</p>
        {!m.adCopyDrafts?.length ? (
          <Empty>None.</Empty>
        ) : (
          <ul className="space-y-3">
            {m.adCopyDrafts.map((a: any, idx: number) => (
              <li key={idx} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">{a.channel}{a.segment ? ` · ${a.segment}` : ''}</span>
                  <CopyButton text={[a.headline, a.primaryText, a.callToAction].filter(Boolean).join('\n\n')} />
                </div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100"><T path={['marketing', 'adCopyDrafts', idx, 'headline']} /></p>
                <T path={['marketing', 'adCopyDrafts', idx, 'primaryText']} multiline />
                <p><Badge tone="amber"><T path={['marketing', 'adCopyDrafts', idx, 'callToAction']} /></Badge></p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>

    <Card title="Content plan">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <Label>Content pillars</Label>
          {!m.contentPlan?.pillars?.length ? <Empty>None.</Empty> : (
            <ul className="space-y-2">
              {m.contentPlan.pillars.map((p: any, idx: number) => (
                <li key={idx} className="text-xs text-slate-700 dark:text-slate-300">
                  <span className="font-semibold"><T path={['marketing', 'contentPlan', 'pillars', idx, 'pillar']} /></span>: <T path={['marketing', 'contentPlan', 'pillars', idx, 'purpose']} />
                  <p className="text-[11px] text-slate-500">{p.formats}{p.channels ? ` · ${p.channels}` : ''}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <Label>4-week plan</Label>
          {!m.contentPlan?.weeks?.length ? <Empty>None.</Empty> : (
            <ul className="space-y-2">
              {m.contentPlan.weeks.map((w: any, idx: number) => (
                <li key={idx} className="text-xs text-slate-700 dark:text-slate-300">
                  <span className="font-semibold">Week {w.week}: </span><T path={['marketing', 'contentPlan', 'weeks', idx, 'theme']} />
                  <BulletList items={w.posts} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>

    <Card title="Lead nurture sequence">
      {!m.leadNurture?.length ? (
        <Empty>None.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="py-2 pr-3">Stage</th>
                <th className="py-2 pr-3">Trigger</th>
                <th className="py-2 pr-3">Channel</th>
                <th className="py-2 pr-3">Timing</th>
                <th className="py-2 pr-3">Message</th>
              </tr>
            </thead>
            <tbody>
              {m.leadNurture.map((_: any, idx: number) => (
                <tr key={idx} className="border-b border-slate-50 dark:border-slate-800/60 align-top text-slate-700 dark:text-slate-300">
                  <td className="py-2 pr-3 font-semibold"><T path={['marketing', 'leadNurture', idx, 'stage']} /></td>
                  <td className="py-2 pr-3"><T path={['marketing', 'leadNurture', idx, 'trigger']} multiline /></td>
                  <td className="py-2 pr-3"><T path={['marketing', 'leadNurture', idx, 'channel']} /></td>
                  <td className="py-2 pr-3"><T path={['marketing', 'leadNurture', idx, 'timing']} /></td>
                  <td className="py-2 pr-3"><T path={['marketing', 'leadNurture', idx, 'message']} multiline /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <Card title="Experiments to run">
        {!m.experiments?.length ? <Empty>None.</Empty> : (
          <ul className="space-y-2">
            {m.experiments.map((e: any, idx: number) => (
              <li key={idx} className="text-xs text-slate-700 dark:text-slate-300">
                <p className="font-semibold"><T path={['marketing', 'experiments', idx, 'hypothesis']} /></p>
                <T path={['marketing', 'experiments', idx, 'test']} multiline />
                <p className="text-[11px] text-slate-500">Success: {e.successMetric || '—'}{e.durationDays ? ` · ${e.durationDays} days` : ''}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Budget">
        <div className="text-sm text-slate-700 dark:text-slate-300"><T path={['marketing', 'budgetNotes']} multiline /></div>
      </Card>
    </div>
  </>
);

// ── Markdown export ─────────────────────────────────────────────────────
const humanize = (k: string) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

function toMarkdown(value: any, depth: number): string {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const entries = Object.entries(item).filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length));
          const titleKey = ['title', 'name', 'segment', 'label'].find((k) => typeof item[k] === 'string');
          const head = titleKey ? `- **${item[titleKey]}**` : '-';
          const rest = entries
            .filter(([k]) => k !== titleKey)
            .map(([k, v]) => {
              const inner = toMarkdown(v, depth + 1);
              return typeof v === 'object' ? `  - ${humanize(k)}:\n${inner.replace(/^/gm, '    ')}` : `  - ${humanize(k)}: ${inner}`;
            })
            .join('\n');
          return rest ? `${head}\n${rest}` : head;
        }
        return `- ${toMarkdown(item, depth + 1)}`;
      })
      .join('\n');
  }
  const h = '#'.repeat(Math.min(6, depth));
  return Object.entries(value)
    .filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => (typeof v === 'object' ? `${h} ${humanize(k)}\n\n${toMarkdown(v, depth + 1)}` : `**${humanize(k)}:** ${v}`))
    .join('\n\n');
}

function strategyMarkdown(a: Analysis): string {
  const lines = [
    '# Business strategy',
    '',
    `Status: ${a.reviewStatus} · generated ${formatDateTime(a.createdAt)} by ${a.createdBy}${a.approvedBy ? ` · approved by ${a.approvedBy} ${formatDateTime(a.approvedAt)}` : ''}`,
    '',
    'Numbers come from CRM data. Items marked as hypotheses or forecasts are AI suggestions to validate, not facts.',
    '',
    '## Overview',
    '',
    toMarkdown(a.result?.overview, 3),
    '',
    '## Segmentation, targeting & positioning',
    '',
    toMarkdown(a.result?.stp, 3),
    '',
    ...(a.result?.marketing ? ['## Marketing plan', '', toMarkdown(a.result.marketing, 3), ''] : []),
  ];
  return lines.join('\n');
}

const AnalysisView: React.FC<{ analysis: Analysis; onChanged: (a: Analysis) => void; onDelete: () => Promise<void> }> = ({ analysis, onChanged, onDelete }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<any>(analysis.result);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(analysis.result);
    setEditing(false);
  }, [analysis]);

  const setAt = (path: Path, value: any) =>
    setDraft((d: any) => {
      let next = setAtPath(d, path, value);
      // An edited SWOT point becomes owner-provided.
      if (path[1] === 'swot' && path[path.length - 1] === 'point') next = setAtPath(next, [...path.slice(0, -1), 'basis'], 'owner');
      return next;
    });

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await strategistApi.updateAnalysis(analysis._id, { result: { overview: draft.overview, stp: draft.stp, ...(draft.marketing ? { marketing: draft.marketing } : {}) } });
      onChanged(res.analysis);
    } catch (e: any) {
      setError(e?.message || 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await strategistApi.updateAnalysis(analysis._id, { reviewStatus: 'APPROVED' });
      onChanged(res.analysis);
    } catch (e: any) {
      setError(e?.message || 'Approval failed');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this draft strategy? This cannot be undone.')) return;
    setBusy(true);
    setError(null);
    try {
      await onDelete();
    } catch (e: any) {
      setError(e?.message || 'Delete failed');
      setBusy(false);
    }
  };

  if (!draft) return null;
  const o = draft.overview;
  const s = draft.stp;

  return (
    <EditCtx.Provider value={{ editing, draft, setAt }}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={analysis.reviewStatus === 'APPROVED' ? 'green' : 'amber'}>{analysis.reviewStatus}</Badge>
          <span className="text-[11px] text-slate-500">
            Generated {formatDateTime(analysis.createdAt)} by {analysis.createdBy}
            {analysis.approvedBy ? ` · approved by ${analysis.approvedBy} ${formatDateTime(analysis.approvedAt)}` : ''}
          </span>
          <span className="ml-auto flex gap-2">
            {editing ? (
              <>
                <Button variant="primary" onClick={save} loading={busy}>
                  Save edits
                </Button>
                <Button variant="ghost" onClick={() => { setDraft(analysis.result); setEditing(false); }}>
                  Cancel
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={() => downloadText(`strategy-${analysis.createdAt.slice(0, 10)}-${analysis.reviewStatus.toLowerCase()}.md`, strategyMarkdown(analysis))}>
                  <Icons.Download className="w-3.5 h-3.5" /> Export
                </Button>
                <Button onClick={() => setEditing(true)}>
                  <Icons.Edit className="w-3.5 h-3.5" /> Edit
                </Button>
                {analysis.reviewStatus !== 'APPROVED' && (
                  <>
                    <Button variant="danger" onClick={remove} disabled={busy}>
                      <Icons.Trash className="w-3.5 h-3.5" /> Delete
                    </Button>
                    <Button variant="primary" onClick={approve} loading={busy}>
                      Approve strategy
                    </Button>
                  </>
                )}
              </>
            )}
          </span>
        </div>
        {analysis.reviewStatus !== 'APPROVED' && (
          <p className="text-xs text-amber-700 dark:text-amber-400">
            Draft. Review and edit it, then approve. Reports use the approved strategy. Saving edits returns an approved strategy to draft.
          </p>
        )}
        {error && <ErrorBox message={error} />}

        <Card title="Business summary">
          <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <div><Label>Summary</Label><T path={['overview', 'businessSummary']} multiline /></div>
            <div><Label>Value chain</Label><T path={['overview', 'valueChain']} multiline /></div>
            <div className="flex items-center gap-2"><Label>AI confidence</Label><Badge tone={confidenceTone(o.confidence)}>{o.confidence}</Badge></div>
          </div>
        </Card>

        {draft.marketing ? (
          <MarketingPlan m={draft.marketing} />
        ) : (
          <p className="text-xs text-slate-500">This strategy was created before the marketing plan was added. Run a new analysis to get channel, campaign, content and ad copy recommendations.</p>
        )}

        <Card title="SWOT">
          <Swot />
        </Card>

        <Card title="Positioning & value proposition">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-700 dark:text-slate-300">
            <div><Label>Value proposition</Label><T path={['overview', 'valueProposition']} multiline /></div>
            <div><Label>Brand positioning</Label><T path={['overview', 'positioning']} multiline /></div>
            <div className="md:col-span-2"><Label>Positioning statement (STP)</Label><T path={['stp', 'positioning', 'statement']} multiline /></div>
            <div><Label>Target audience</Label><T path={['stp', 'positioning', 'targetAudience']} multiline /></div>
            <div><Label>Differentiation</Label><T path={['stp', 'positioning', 'differentiation']} multiline /></div>
            <div><Label>Reason to believe</Label><T path={['stp', 'positioning', 'reasonToBelieve']} multiline /></div>
            <div><Label>Differentiators</Label><BulletList items={o.differentiators} /></div>
          </div>
        </Card>

        <Card title="Segments & targeting">
          {s.segments.length === 0 ? (
            <Empty>No segments.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-100 dark:border-slate-800">
                    <th className="py-2 pr-3">Segment</th>
                    <th className="py-2 pr-3">Needs</th>
                    <th className="py-2 pr-3">Objections</th>
                    <th className="py-2 pr-3">Channels</th>
                    <th className="py-2 pr-3">Target?</th>
                  </tr>
                </thead>
                <tbody>
                  {s.segments.map((seg: any, idx: number) => {
                    const t = s.targeting.find((x: any) => x.segment === seg.name);
                    return (
                      <tr key={idx} className="border-b border-slate-50 dark:border-slate-800/60 align-top text-slate-700 dark:text-slate-300">
                        <td className="py-2 pr-3 font-semibold"><T path={['stp', 'segments', idx, 'name']} /></td>
                        <td className="py-2 pr-3"><T path={['stp', 'segments', idx, 'needs']} multiline /></td>
                        <td className="py-2 pr-3"><T path={['stp', 'segments', idx, 'objections']} multiline /></td>
                        <td className="py-2 pr-3"><T path={['stp', 'segments', idx, 'channels']} multiline /></td>
                        <td className="py-2 pr-3" title={t?.rationale}>
                          {t ? <Badge tone={t.recommendation === 'primary' ? 'green' : t.recommendation === 'secondary' ? 'blue' : 'slate'}>{t.recommendation.replace('_', ' ')}</Badge> : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Personas">
          {s.personas.length === 0 ? (
            <Empty>No personas.</Empty>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {s.personas.map((p: any, idx: number) => (
                <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100"><T path={['stp', 'personas', idx, 'name']} /></p>
                  <p className="text-slate-500"><T path={['stp', 'personas', idx, 'role']} /> · <T path={['stp', 'personas', idx, 'buyingRole']} /></p>
                  <div><Label>Summary</Label><T path={['stp', 'personas', idx, 'summary']} multiline /></div>
                  <div><Label>Needs</Label><T path={['stp', 'personas', idx, 'needs']} multiline /></div>
                  <div><Label>Pains</Label><T path={['stp', 'personas', idx, 'pains']} multiline /></div>
                  <div><Label>Objections</Label><T path={['stp', 'personas', idx, 'objections']} multiline /></div>
                  {p.hypotheses?.length > 0 && (
                    <div><Label>Hypotheses (unverified)</Label><BulletList items={p.hypotheses} /></div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Customer journey">
          {s.journey.length === 0 ? (
            <Empty>No journey map.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-100 dark:border-slate-800">
                    <th className="py-2 pr-3">Stage</th>
                    <th className="py-2 pr-3">Customer question</th>
                    <th className="py-2 pr-3">Friction</th>
                    <th className="py-2 pr-3">Touchpoint</th>
                    <th className="py-2 pr-3">Next action</th>
                    <th className="py-2 pr-3">KPI</th>
                  </tr>
                </thead>
                <tbody>
                  {s.journey.map((_: any, idx: number) => (
                    <tr key={idx} className="border-b border-slate-50 dark:border-slate-800/60 align-top text-slate-700 dark:text-slate-300">
                      <td className="py-2 pr-3 font-semibold capitalize"><T path={['stp', 'journey', idx, 'stage']} /></td>
                      <td className="py-2 pr-3"><T path={['stp', 'journey', idx, 'customerQuestion']} multiline /></td>
                      <td className="py-2 pr-3"><T path={['stp', 'journey', idx, 'friction']} multiline /></td>
                      <td className="py-2 pr-3"><T path={['stp', 'journey', idx, 'touchpoint']} multiline /></td>
                      <td className="py-2 pr-3"><T path={['stp', 'journey', idx, 'nextAction']} multiline /></td>
                      <td className="py-2 pr-3"><T path={['stp', 'journey', idx, 'kpi']} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card title="Growth opportunities">
            {o.growthOpportunities.length === 0 ? <Empty>None.</Empty> : (
              <ul className="space-y-2">
                {o.growthOpportunities.map((g: any, idx: number) => (
                  <li key={idx} className="text-sm text-slate-700 dark:text-slate-300">
                    <span className="font-semibold">{g.title}</span> <Badge tone={levelTone(g.impact)}>{g.impact}</Badge>
                    <p className="text-xs text-slate-500 mt-0.5">{g.evidence}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Risks">
            {o.risks.length === 0 ? <Empty>None.</Empty> : (
              <ul className="space-y-2">
                {o.risks.map((g: any, idx: number) => (
                  <li key={idx} className="text-sm text-slate-700 dark:text-slate-300">
                    <span className="font-semibold">{g.title}</span> <Badge tone={levelTone(g.impact)}>{g.impact}</Badge>
                    <p className="text-xs text-slate-500 mt-0.5">{g.evidence}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card title="30 / 60 / 90-day roadmap">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(['days30', 'days60', 'days90'] as const).map((k) => (
              <div key={k}>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">{k.replace('days', '')} days</p>
                <ul className="space-y-2">
                  {(o.roadmap?.[k] || []).map((r: any, idx: number) => (
                    <li key={idx} className="text-xs text-slate-700 dark:text-slate-300 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2">
                      <T path={['overview', 'roadmap', k, idx, 'action']} multiline />
                      <p className="text-[11px] text-slate-500 mt-1">
                        {r.ownerRole} · <Badge tone={levelTone(r.priority)}>{r.priority}</Badge> · KPI: {r.kpi}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card title="Open questions"><BulletList items={o.openQuestions} /></Card>
          <Card title="Missing or conflicting facts"><BulletList items={[...(o.missingOrConflictingFacts || []), ...(s.missingInformation || [])]} /></Card>
          <Card title="Assumptions"><BulletList items={[...(o.assumptions || []), ...(s.assumptions || [])]} /></Card>
        </div>
      </div>
    </EditCtx.Provider>
  );
};

const StrategyTab: React.FC = () => {
  const list = useLoad(() => strategistApi.analyses());
  const [selected, setSelected] = useState<Analysis | null>(null);
  const [loadingOne, setLoadingOne] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const pollRef = useRef<number | null>(null);

  const open = async (id: string) => {
    setLoadingOne(true);
    setError(null);
    try {
      setSelected((await strategistApi.analysis(id)).analysis);
    } catch (e: any) {
      setError(e?.message || 'Could not load analysis');
    } finally {
      setLoadingOne(false);
    }
  };

  // Open the newest analysis on first load.
  useEffect(() => {
    const first = list.data?.analyses?.[0];
    if (first && !selected) open(first._id);
  }, [list.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Poll while an analysis is being generated.
  const pending = list.data?.analyses.find((a) => a.status === 'queued' || a.status === 'running');
  useEffect(() => {
    if (!pending) return;
    pollRef.current = window.setTimeout(async () => {
      await list.reload();
      const r = await strategistApi.analysis(pending._id).catch(() => null);
      if (r && r.analysis.status !== 'queued' && r.analysis.status !== 'running') setSelected(r.analysis);
    }, 3000);
    return () => {
      if (pollRef.current) window.clearTimeout(pollRef.current);
    };
  }, [pending, list.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // After deleting, the list reloads and the newest remaining analysis opens.
  const removeAnalysis = async (id: string) => {
    await strategistApi.deleteAnalysis(id);
    setSelected(null);
    await list.reload();
  };

  const generate = async () => {
    setStarting(true);
    setError(null);
    try {
      await strategistApi.requestAnalysis();
      await list.reload();
    } catch (e: any) {
      setError(e?.message || 'Could not start analysis');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card
        title="Strategy workspace"
        actions={
          <Button variant="primary" onClick={generate} loading={starting || !!pending} disabled={!!pending}>
            <Icons.Sparkles className="w-3.5 h-3.5" /> {pending ? 'Generating…' : 'Generate strategy'}
          </Button>
        }
      >
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Builds SWOT, STP, personas, customer journey, positioning and a 30/60/90-day plan from your CRM data: the last 90 days of leads, counsellor performance, courses, lead sources, fees, overdue payments, lost reasons, targets and 6-month trends. Each point cites the CRM figure it is based on. Your goals and business profile add context.
        </p>
        {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
        {list.data && list.data.analyses.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {list.data.analyses.map((a) => (
              <button
                key={a._id}
                onClick={() => a.status === 'completed' && open(a._id)}
                className={`text-xs px-2.5 py-1 rounded-lg border ${
                  selected?._id === a._id ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40' : 'border-slate-200 dark:border-slate-700'
                } ${a.status === 'completed' ? '' : 'cursor-default opacity-70'}`}
                title={a.error || ''}
              >
                {formatDateTime(a.createdAt)} · {a.status === 'completed' ? a.reviewStatus : a.status}
              </button>
            ))}
          </div>
        )}
        {list.data && list.data.analyses.length === 0 && <Empty>No strategy yet. Click Generate strategy.</Empty>}
      </Card>
      {error && <ErrorBox message={error} />}
      {loadingOne && <Spinner />}
      {selected?.status === 'completed' && selected.result && (
        <AnalysisView
          analysis={selected}
          onChanged={(a) => {
            setSelected(a);
            list.reload();
          }}
          onDelete={() => removeAnalysis(selected._id)}
        />
      )}
      {selected?.status === 'failed' && (
        <div className="space-y-2">
          <ErrorBox message={`Generation failed: ${selected.error}`} />
          <Button variant="danger" onClick={() => removeAnalysis(selected._id).catch((e) => setError(e?.message || 'Delete failed'))}>
            <Icons.Trash className="w-3.5 h-3.5" /> Delete failed run
          </Button>
        </div>
      )}
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// TABS: RECOMMENDATIONS, REPORTS, SETTINGS
// ════════════════════════════════════════════════════════════════════════════

// ════ RecommendationsTab ══════════════════════════════════════

const FILTERS: { id: string; label: string; statuses?: string }[] = [
  { id: 'open', label: 'Open', statuses: 'DRAFT,VALIDATED,PRESENTED,ACCEPTED,ASSIGNED,IN_PROGRESS,COMPLETED,OUTCOME_REVIEWED' },
  { id: 'review', label: 'Needs review', statuses: 'DRAFT,VALIDATED,PRESENTED' },
  { id: 'closed', label: 'Closed', statuses: 'CLOSED,REJECTED,CANCELLED' },
  { id: 'all', label: 'All' },
];

const ACTION_LABEL: Partial<Record<RecStatus, string>> = {
  VALIDATED: 'Validate',
  PRESENTED: 'Present',
  ACCEPTED: 'Accept',
  REJECTED: 'Reject',
  IN_PROGRESS: 'Start',
  COMPLETED: 'Mark completed',
  OUTCOME_REVIEWED: 'Review outcome',
  CLOSED: 'Close',
  CANCELLED: 'Cancel',
};
// ASSIGNED happens by creating a task.
const NEEDS_TEXT: Partial<Record<RecStatus, string>> = { REJECTED: 'Reason for rejecting', CANCELLED: 'Reason for cancelling', OUTCOME_REVIEWED: 'What was the result? Did the success metric move?' };

const statusTone = (s: RecStatus) =>
  s === 'COMPLETED' || s === 'CLOSED' || s === 'OUTCOME_REVIEWED' ? 'green' : s === 'REJECTED' || s === 'CANCELLED' ? 'slate' : s === 'PRESENTED' || s === 'DRAFT' ? 'amber' : 'violet';

const LOWER_IS_BETTER = ['lead_response_time'];

const measureLabel = (m: Measurement) =>
  `${formatUnitValue(m.unit, m.comparableValue)}${m.per30Days ? ' per 30 days' : ''}`;

// Baseline → outcome on the linked CRM metric. A before/after comparison, not proof of cause.
const OutcomePanel: React.FC<{ rec: Recommendation; onChanged: () => void }> = ({ rec, onChanged }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const b = rec.baselineMeasurement;
  const o = rec.outcomeMeasurement;
  const acceptedOrLater = ['ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'OUTCOME_REVIEWED', 'CLOSED'].includes(rec.status);
  const open = !['REJECTED', 'CANCELLED', 'CLOSED'].includes(rec.status);

  const remeasure = async (metricCode?: string | null) => {
    setBusy(true);
    setError(null);
    try {
      await strategistApi.remeasure(rec._id, metricCode);
      onChanged();
    } catch (e: any) {
      setError(e?.message || 'Could not measure');
    } finally {
      setBusy(false);
    }
  };

  let tone: 'green' | 'red' | 'slate' = 'slate';
  if (o && o.changePct !== null && o.changePct !== undefined && !o.tooEarly) {
    const better = LOWER_IS_BETTER.includes(o.metricCode) ? o.changePct < 0 : o.changePct > 0;
    tone = o.changePct === 0 ? 'slate' : better ? 'green' : 'red';
  }

  return (
    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-2 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-slate-600 dark:text-slate-300">Tracked metric</span>
        <select
          className={`${inputClass} !w-auto !py-1 !text-xs`}
          value={rec.metricCode || ''}
          disabled={busy || !open}
          onChange={(e) => remeasure(e.target.value || null)}
        >
          <option value="">Not linked</option>
          {TRACKABLE_METRICS.map((m) => (
            <option key={m.code} value={m.code}>
              {m.label}
            </option>
          ))}
        </select>
        {rec.metricCode && acceptedOrLater && (
          <Button variant="ghost" onClick={() => remeasure()} loading={busy}>
            Measure now
          </Button>
        )}
      </div>
      {!rec.metricCode && <p className="text-[11px] text-slate-500">Link a CRM metric to compare before and after this action.</p>}
      {rec.metricCode && !b && <p className="text-[11px] text-slate-500">The baseline (30 days before acceptance) is captured when you accept.</p>}
      {b && (
        <p className="text-xs text-slate-700 dark:text-slate-200">
          <span className="text-slate-500">Before</span> ({formatDate(b.from)} – {formatDate(b.to)}): <strong>{measureLabel(b)}</strong>
          {o && (
            <>
              {' '}→ <span className="text-slate-500">After</span> ({formatDate(o.from)} – {formatDate(o.to)}, {o.days} days): <strong>{measureLabel(o)}</strong>{' '}
              {o.changePct !== null && o.changePct !== undefined && (
                <Badge tone={tone}>
                  {o.changePct > 0 ? '+' : ''}
                  {o.changePct}%
                </Badge>
              )}
            </>
          )}
        </p>
      )}
      {o && (
        <p className="text-[11px] text-slate-500">
          {o.tooEarly && <Badge tone="amber">Too early</Badge>} {(b?.lowConfidence || o.lowConfidence) && <Badge tone="amber">Low confidence</Badge>} {o.caveat}
        </p>
      )}
      {error && <ErrorBox message={error} />}
    </div>
  );
};

const TaskRow: React.FC<{ task: Task; onChanged: () => void }> = ({ task, onChanged }) => {
  const [busy, setBusy] = useState(false);
  const update = async (status: Task['status']) => {
    setBusy(true);
    try {
      await strategistApi.updateTask(task._id, { status });
      onChanged();
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-xs">
      <span className="text-slate-700 dark:text-slate-200">
        {task.title} · <span className="font-semibold">{task.assignee}</span> · due {formatDate(task.dueDate)}
      </span>
      <select className={`${inputClass} !w-auto !py-1 !text-xs`} value={task.status} disabled={busy} onChange={(e) => update(e.target.value as Task['status'])}>
        <option value="open">Open</option>
        <option value="in_progress">In progress</option>
        <option value="done">Done</option>
        <option value="cancelled">Cancelled</option>
      </select>
    </li>
  );
};

const RecCard: React.FC<{ rec: Recommendation; transitions: Record<RecStatus, RecStatus[]>; users: CrmUser[]; onChanged: () => void }> = ({ rec, transitions, users, onChanged }) => {
  const [pending, setPending] = useState<RecStatus | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [task, setTask] = useState({ assignee: '', dueDate: rec.suggestedDueDate ? rec.suggestedDueDate.slice(0, 10) : '', title: '' });

  const allowed = (transitions[rec.status] || []).filter((s) => s !== 'ASSIGNED');
  const canAssign = ['ACCEPTED', 'ASSIGNED', 'IN_PROGRESS'].includes(rec.status);

  const run = async (to: RecStatus) => {
    if (NEEDS_TEXT[to] && pending !== to) {
      setPending(to);
      setText('');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await strategistApi.transition(rec._id, to, to === 'OUTCOME_REVIEWED' ? 'Outcome reviewed' : text, to === 'OUTCOME_REVIEWED' ? text : undefined);
      setPending(null);
      onChanged();
    } catch (e: any) {
      setError(e?.message || 'Update failed');
    } finally {
      setBusy(false);
    }
  };

  const addTask = async () => {
    setBusy(true);
    setError(null);
    try {
      await strategistApi.createTask(rec._id, { assignee: task.assignee, dueDate: task.dueDate || undefined, title: task.title || undefined });
      setTask({ ...task, title: '' });
      onChanged();
    } catch (e: any) {
      setError(e?.message || 'Could not create task');
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{rec.title}</span>
        <Badge tone={levelTone(rec.priority)}>{rec.priority}</Badge>
        <Badge tone={statusTone(rec.status)}>{rec.status.replace('_', ' ')}</Badge>
        <Badge tone={confidenceTone(rec.confidence)}>{rec.confidence} confidence</Badge>
        {rec.approvalRequired && <Badge tone="red">Needs owner approval</Badge>}
        <span className="text-[11px] text-slate-400 ml-auto">
          from {rec.source} · {formatDateTime(rec.createdAt)}
        </span>
      </div>
      {rec.problemOrOpportunity && <p className="text-sm text-slate-700 dark:text-slate-300"><span className="font-semibold text-slate-500">Why: </span>{rec.problemOrOpportunity} {rec.whyItMatters}</p>}
      {rec.proposedAction && <p className="text-sm text-slate-700 dark:text-slate-300"><span className="font-semibold text-slate-500">Action: </span>{rec.proposedAction}</p>}
      <p className="text-xs text-slate-500">
        {rec.successMetric && <>Success metric: {rec.successMetric} · </>}
        {rec.suggestedOwnerRole && <>Owner: {rec.suggestedOwnerRole} · </>}
        Due {formatDate(rec.suggestedDueDate)}
        {rec.evidenceRefs?.length > 0 && <> · Evidence: {rec.evidenceRefs.join(', ')}</>}
      </p>
      {(rec.metricCode || !['REJECTED', 'CANCELLED', 'CLOSED'].includes(rec.status)) && <OutcomePanel rec={rec} onChanged={onChanged} />}
      {rec.outcomeNotes && <p className="text-xs text-emerald-700 dark:text-emerald-400">Outcome: {rec.outcomeNotes}</p>}

      {rec.tasks.length > 0 && (
        <ul className="border-t border-slate-100 dark:border-slate-800 pt-1">
          {rec.tasks.map((t) => (
            <TaskRow key={t._id} task={t} onChanged={onChanged} />
          ))}
        </ul>
      )}

      {canAssign && (
        <div className="flex flex-wrap gap-2 items-center pt-1">
          <input className={`${inputClass} !w-48 !py-1 !text-xs`} placeholder="Task title (optional)" value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} />
          <select className={`${inputClass} !w-40 !py-1 !text-xs`} value={task.assignee} onChange={(e) => setTask({ ...task, assignee: e.target.value })}>
            <option value="">Assign to…</option>
            {users.map((u) => (
              <option key={u.username} value={u.username}>
                {u.username} ({u.role === 'user' ? 'counsellor' : u.role})
              </option>
            ))}
          </select>
          <input type="date" className={`${inputClass} !w-auto !py-1 !text-xs`} value={task.dueDate} onChange={(e) => setTask({ ...task, dueDate: e.target.value })} />
          <Button onClick={addTask} loading={busy} disabled={!task.assignee}>
            Assign task
          </Button>
        </div>
      )}

      {pending && (
        <div className="flex flex-wrap gap-2 items-center">
          <input className={`${inputClass} !py-1 !text-xs flex-1`} placeholder={NEEDS_TEXT[pending]} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          <Button variant={pending === 'REJECTED' || pending === 'CANCELLED' ? 'danger' : 'primary'} onClick={() => run(pending)} loading={busy} disabled={!text.trim()}>
            Confirm {ACTION_LABEL[pending]?.toLowerCase()}
          </Button>
          <Button variant="ghost" onClick={() => setPending(null)}>
            Back
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 items-center">
        {!pending &&
          allowed.map((to) => (
            <Button key={to} variant={to === 'REJECTED' || to === 'CANCELLED' ? 'danger' : to === 'ACCEPTED' ? 'primary' : 'secondary'} onClick={() => run(to)} loading={busy && !pending}>
              {to === 'ACCEPTED' && rec.approvalRequired ? 'Approve & accept' : ACTION_LABEL[to]}
            </Button>
          ))}
        <Button variant="ghost" onClick={() => setShowHistory(!showHistory)} className="ml-auto">
          {showHistory ? 'Hide history' : 'History'}
        </Button>
      </div>
      {error && <ErrorBox message={error} />}
      {showHistory && (
        <ul className="text-[11px] text-slate-500 space-y-0.5 border-t border-slate-100 dark:border-slate-800 pt-2">
          {rec.history.map((h, idx) => (
            <li key={idx}>
              {formatDateTime(h.at)} · {h.from || 'new'} → {h.to} · {h.actor}
              {h.reason ? ` · ${h.reason}` : ''}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

const RecommendationsTab: React.FC = () => {
  const [filter, setFilter] = useState('open');
  const statuses = FILTERS.find((f) => f.id === filter)?.statuses;
  const { data, loading, error, reload } = useLoad(() => strategistApi.recommendations(statuses), [statuses]);
  const users = useLoad(() => strategistApi.users());

  return (
    <Card
      title="Recommendations & tasks"
      actions={
        <div className="flex gap-1">
          {FILTERS.map((f) => (
            <Button key={f.id} variant={filter === f.id ? 'primary' : 'ghost'} onClick={() => setFilter(f.id)}>
              {f.label}
            </Button>
          ))}
        </div>
      }
    >
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
        Accept a recommendation, then assign tasks to your team. Task progress moves the recommendation forward. After completion, record the outcome and close it.
      </p>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && data.recommendations.length === 0 && <Empty>No recommendations here.</Empty>}
      {data && (
        <ul className="space-y-3">
          {data.recommendations.map((r) => (
            <RecCard key={r._id} rec={r} transitions={data.transitions} users={users.data?.users || []} onChanged={reload} />
          ))}
        </ul>
      )}
    </Card>
  );
};

// ════ ReportsTab ══════════════════════════════════════════════

const TYPES: { id: 'daily' | 'weekly' | 'monthly'; label: string; covers: string }[] = [
  { id: 'daily', label: 'Daily pulse', covers: 'yesterday' },
  { id: 'weekly', label: 'Weekly review', covers: 'last Monday–Sunday' },
  { id: 'monthly', label: 'Monthly strategy review', covers: 'last calendar month' },
];

function reportToMarkdown(r: Report): string {
  const c = r.content || {};
  const lines = [
    `# ${r.type[0].toUpperCase() + r.type.slice(1)} report: ${r.kpis?.period.from} to ${r.kpis?.period.to}`,
    '',
    `Generated ${formatDateTime(r.createdAt)}. Compared with ${r.kpis?.comparisonPeriod.from} to ${r.kpis?.comparisonPeriod.to}.`,
    '',
    '## Executive summary',
    c.executiveSummary || '',
    '',
    '## KPI scorecard',
    '| Metric | Value | Previous | Change |',
    '| --- | --- | --- | --- |',
    ...(r.kpis?.metrics || []).map(
      (m) => `| ${m.label} | ${formatMetricValue(m)} | ${m.previousValue ?? '—'} | ${m.changePct === null || m.changePct === undefined ? '—' : `${m.changePct}%`} |`
    ),
    '',
    '## What improved',
    ...(c.improved || []).map((i: any) => `- ${i.statement}`),
    '',
    '## What needs attention',
    ...(c.needsAttention || []).map((i: any) => `- ${i.statement}`),
    '',
    '## Top actions',
    ...(c.actions || []).map((a: any, i: number) => `${i + 1}. **${a.title}** (${a.priority}): ${a.proposedAction}`),
    '',
    '## Owner decisions needed',
    ...(c.ownerDecisionsNeeded || []).map((s: string) => `- ${s}`),
    '',
    '## Data gaps and caveats',
    ...[...(c.dataGaps || []), ...(c.caveats || [])].map((s: string) => `- ${s}`),
  ];
  return lines.join('\n');
}

const ReportDetail: React.FC<{ id: string }> = ({ id }) => {
  const { data, loading, error, reload } = useLoad(() => strategistApi.report(id), [id]);
  const [copied, setCopied] = useState(false);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;
  const r = data.report;
  const c = r.content || {};

  const download = () => {
    const blob = new Blob([reportToMarkdown(r)], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ai-strategist-${r.type}-${r.periodKey}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const copy = async () => {
    if (!data.message) return;
    await navigator.clipboard.writeText(data.message);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (r.status === 'failed') return <ErrorBox message={`This report failed: ${r.error}`} />;
  if (r.status === 'running') return <Spinner label="Report is still being generated…" />;

  return (
    <div className="space-y-5">
      <Card
        title={`${TYPES.find((t) => t.id === r.type)?.label}: ${r.kpis?.period.from} to ${r.kpis?.period.to}`}
        actions={
          <>
            <Button onClick={download}>
              <Icons.Download className="w-3.5 h-3.5" /> Download
            </Button>
            <Button onClick={copy} disabled={!data.message}>
              <Icons.Copy className="w-3.5 h-3.5" /> {copied ? 'Copied' : 'Copy WhatsApp text'}
            </Button>
          </>
        }
      >
        <p className="text-[11px] text-slate-500 mb-3">
          Generated {formatDateTime(r.createdAt)} ({r.trigger}). Compared with {r.kpis?.comparisonPeriod.from} to {r.kpis?.comparisonPeriod.to}. KPI formulas {r.kpis?.formulaVersion}.
        </p>
        <p className="text-sm text-slate-800 dark:text-slate-100 mb-4">{c.executiveSummary}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="py-2 pr-3">Metric</th>
                <th className="py-2 pr-3">Value</th>
                <th className="py-2 pr-3">Previous</th>
                <th className="py-2 pr-3">Change</th>
                <th className="py-2 pr-3">Notes</th>
              </tr>
            </thead>
            <tbody>
              {(r.kpis?.metrics || []).map((m) => (
                <tr key={m.code} className="border-b border-slate-50 dark:border-slate-800/60 text-slate-700 dark:text-slate-300 align-top" title={m.formula}>
                  <td className="py-2 pr-3 font-semibold">{m.label}</td>
                  <td className="py-2 pr-3">{formatMetricValue(m)}</td>
                  <td className="py-2 pr-3">{formatMetricValue({ unit: m.unit, value: m.previousValue ?? null, status: m.previousValue === null || m.previousValue === undefined ? 'not_enough_data' : 'ok' })}</td>
                  <td className="py-2 pr-3">{m.changePct === null || m.changePct === undefined ? '—' : `${m.changePct > 0 ? '+' : ''}${m.changePct}%`}</td>
                  <td className="py-2 pr-3 text-slate-500">{[m.reason, ...(m.notes || [])].filter(Boolean).join(' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card title="What improved"><BulletList items={(c.improved || []).map((i: any) => i.statement)} /></Card>
        <Card title="What needs attention"><BulletList items={(c.needsAttention || []).map((i: any) => i.statement)} /></Card>
      </div>

      <Card title={`Top ${c.actions?.length || 0} action${c.actions?.length === 1 ? '' : 's'}`}>
        {!c.actions?.length ? (
          <Empty>No actions.</Empty>
        ) : (
          <ol className="space-y-3 list-decimal pl-5">
            {c.actions.map((a: any, idx: number) => (
              <li key={idx} className="text-sm text-slate-700 dark:text-slate-300">
                <span className="font-semibold">{a.title}</span> <Badge tone={levelTone(a.priority)}>{a.priority}</Badge> <Badge tone={confidenceTone(a.confidence)}>{a.confidence} confidence</Badge>
                <p className="text-xs text-slate-500 mt-0.5">{a.proposedAction}</p>
                {a.successMetric && <p className="text-xs text-slate-500">Measure: {a.successMetric}</p>}
              </li>
            ))}
          </ol>
        )}
        <p className="text-[11px] text-slate-400 mt-3">These actions were added to the Recommendations tab (duplicates of open recommendations are skipped).</p>
      </Card>

      <Card title="Insights">
        {!c.insights?.length ? (
          <Empty>No insights.</Empty>
        ) : (
          <ul className="space-y-2">
            {c.insights.map((i: any, idx: number) => (
              <li key={idx} className="text-sm text-slate-700 dark:text-slate-300">
                <span className="font-semibold">{i.title}</span> <Badge tone={levelTone(i.impact)}>{i.impact} impact</Badge>
                <p className="text-xs text-slate-500">{i.evidence}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card title="Previous actions"><BulletList items={(c.previousActionStatus || []).map((p: any) => `${p.title}: ${p.status}`)} /></Card>
        <Card title="Owner decisions needed"><BulletList items={c.ownerDecisionsNeeded} /></Card>
        <Card title="Data gaps & caveats"><BulletList items={[...(c.dataGaps || []), ...(c.caveats || [])]} /></Card>
      </div>

      <Card title="WhatsApp delivery">
        {r.deliveries.length === 0 ? (
          <Empty>Not sent: no opted-in recipient for {r.type} reports. Set recipients in Settings.</Empty>
        ) : (
          <ul className="space-y-1 text-xs">
            {r.deliveries.map((d) => (
              <li key={d.username} className="flex items-center gap-2">
                <span className="font-semibold text-slate-700 dark:text-slate-200">{d.username}</span>
                <Badge tone={d.status === 'sent' ? 'green' : d.status === 'failed' ? 'red' : d.status === 'skipped' ? 'slate' : 'amber'}>{d.status}</Badge>
                <span className="text-slate-400">
                  {d.sentAt ? formatDateTime(d.sentAt) : `${d.attempts} attempt(s)`}
                  {d.failureReason ? ` · ${d.failureReason}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
        {data.message && (
          <pre className="mt-3 text-[11px] whitespace-pre-wrap bg-slate-50 dark:bg-slate-800/60 rounded-lg p-3 text-slate-600 dark:text-slate-300">{data.message}</pre>
        )}
      </Card>
    </div>
  );
};

const ReportsTab: React.FC = () => {
  const list = useLoad(() => strategistApi.reports());
  const [selected, setSelected] = useState<string | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selected && list.data?.reports.length) setSelected(list.data.reports[0]._id);
  }, [list.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (type: 'daily' | 'weekly' | 'monthly') => {
    setRunning(type);
    setError(null);
    try {
      // One key per click: a double click or network retry returns the same report.
      const res = await strategistApi.runReport(type, newIdempotencyKey());
      await list.reload();
      setSelected(res.report._id);
    } catch (e: any) {
      setError(e?.message || 'Could not run report');
    } finally {
      setRunning(null);
    }
  };

  return (
    <div className="space-y-5">
      <Card title="Reports">
        <div className="flex flex-wrap gap-2 mb-3">
          {TYPES.map((t) => (
            <Button key={t.id} variant="primary" onClick={() => run(t.id)} loading={running === t.id} disabled={!!running} title={`Covers ${t.covers}`}>
              <Icons.FileText className="w-3.5 h-3.5" /> Run {t.label.toLowerCase()}
            </Button>
          ))}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Reports cover completed periods: the daily pulse covers yesterday, the weekly review last Monday–Sunday, the monthly review last calendar month. Running a report takes up to a minute. Scheduled reports are set in Settings.
        </p>
        {error && <div className="mb-3"><ErrorBox message={error} /></div>}
        {list.loading && !list.data && <Spinner />}
        {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
        {list.data && list.data.reports.length === 0 && <Empty>No reports yet.</Empty>}
        {list.data && list.data.reports.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {list.data.reports.map((r) => (
              <button
                key={r._id}
                onClick={() => setSelected(r._id)}
                className={`text-xs px-2.5 py-1 rounded-lg border capitalize ${selected === r._id ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40' : 'border-slate-200 dark:border-slate-700'}`}
              >
                {r.type} · {r.periodKey} · {r.status}
              </button>
            ))}
          </div>
        )}
      </Card>
      {selected && <ReportDetail id={selected} />}
    </div>
  );
};

// ════ SettingsTab ═════════════════════════════════════════════

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const NOTIFY_CATEGORIES: (keyof Recipient['categories'])[] = ['daily', 'weekly', 'monthly', 'alerts'];

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label?: string }> = ({ checked, onChange, label }) => (
  <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-200">
    <input type="checkbox" className="accent-amber-600 w-4 h-4" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

const SettingsTab: React.FC = () => {
  const prefs = useLoad(() => strategistApi.preferences());
  const users = useLoad(() => strategistApi.users());
  const [draft, setDraft] = useState<Preferences | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);

  useEffect(() => {
    if (prefs.data) setDraft(prefs.data.preferences);
  }, [prefs.data]);

  if ((prefs.loading && !prefs.data) || !draft) return prefs.error ? <ErrorBox message={prefs.error} onRetry={prefs.reload} /> : <Spinner />;

  const admins = (users.data?.users || []).filter((u) => u.role === 'admin');
  const recipientFor = (username: string): Recipient =>
    draft.recipients.find((r) => r.username === username) || {
      username,
      optedIn: false,
      paused: false,
      categories: { daily: false, weekly: true, monthly: true, alerts: false },
      consentAt: null,
      consentSource: null,
      optedOutAt: null,
    };
  const setRecipient = (username: string, patch: Partial<Recipient>) => {
    const current = recipientFor(username);
    const next = { ...current, ...patch, categories: { ...current.categories, ...(patch.categories || {}) } };
    setDraft({ ...draft, recipients: [...draft.recipients.filter((r) => r.username !== username), next] });
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await strategistApi.savePreferences(draft);
      setDraft(res.preferences);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) {
      setError(e?.message || 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const test = async (username: string) => {
    setTesting(username);
    setTestResult(null);
    try {
      await strategistApi.testWhatsApp(username);
      setTestResult(`Test message sent to ${username}.`);
    } catch (e: any) {
      setTestResult(e?.message || 'Test failed');
    } finally {
      setTesting(null);
    }
  };

  const savedRecipient = (username: string) => prefs.data?.preferences.recipients.find((r) => r.username === username);

  return (
    <div className="space-y-5">
      <Card title="WhatsApp recipients">
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Only CRM admins can receive AI Strategist messages, on the phone number saved on their CRM account. Turning on opt-in records consent with the time and who recorded it. Nothing is sent until opt-in is on and saved.
        </p>
        {users.loading && <Spinner />}
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="py-2 pr-3">Admin</th>
                <th className="py-2 pr-3">Opt-in</th>
                {NOTIFY_CATEGORIES.map((c) => (
                  <th key={c} className="py-2 pr-3 capitalize">{c}</th>
                ))}
                <th className="py-2 pr-3">Paused</th>
                <th className="py-2 pr-3">Consent</th>
                <th className="py-2 pr-3" />
              </tr>
            </thead>
            <tbody>
              {admins.map((u) => {
                const r = recipientFor(u.username);
                const s = savedRecipient(u.username);
                return (
                  <tr key={u.username} className="border-b border-slate-50 dark:border-slate-800/60 text-slate-700 dark:text-slate-200">
                    <td className="py-2 pr-3 font-semibold">{u.username}</td>
                    <td className="py-2 pr-3"><Toggle checked={r.optedIn} onChange={(v) => setRecipient(u.username, { optedIn: v })} /></td>
                    {NOTIFY_CATEGORIES.map((c) => (
                      <td key={c} className="py-2 pr-3">
                        <Toggle checked={r.categories[c]} onChange={(v) => setRecipient(u.username, { categories: { ...r.categories, [c]: v } })} />
                      </td>
                    ))}
                    <td className="py-2 pr-3"><Toggle checked={r.paused} onChange={(v) => setRecipient(u.username, { paused: v })} /></td>
                    <td className="py-2 pr-3 text-[11px] text-slate-500">
                      {s?.optedIn ? (
                        <>
                          <Badge tone="green">Opted in</Badge> {formatDateTime(s.consentAt)} · {s.consentSource}
                        </>
                      ) : s?.optedOutAt ? (
                        <>Opted out {formatDateTime(s.optedOutAt)}</>
                      ) : (
                        'No consent'
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      <Button onClick={() => test(u.username)} loading={testing === u.username} disabled={!s?.optedIn}>
                        Send test
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {testResult && <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{testResult}</p>}
      </Card>

      <Card title="Schedules (IST)">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Toggle checked={draft.schedules.daily.enabled} onChange={(v) => setDraft({ ...draft, schedules: { ...draft.schedules, daily: { ...draft.schedules.daily, enabled: v } } })} label="Daily pulse at" />
            <input type="time" className={`${inputClass} !w-auto !py-1`} value={draft.schedules.daily.time} onChange={(e) => setDraft({ ...draft, schedules: { ...draft.schedules, daily: { ...draft.schedules.daily, time: e.target.value } } })} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Toggle checked={draft.schedules.weekly.enabled} onChange={(v) => setDraft({ ...draft, schedules: { ...draft.schedules, weekly: { ...draft.schedules.weekly, enabled: v } } })} label="Weekly review on" />
            <select className={`${inputClass} !w-auto !py-1`} value={draft.schedules.weekly.day} onChange={(e) => setDraft({ ...draft, schedules: { ...draft.schedules, weekly: { ...draft.schedules.weekly, day: Number(e.target.value) } } })}>
              {DAYS.map((d, i) => (
                <option key={d} value={i}>{d}</option>
              ))}
            </select>
            <span className="text-xs text-slate-500">at</span>
            <input type="time" className={`${inputClass} !w-auto !py-1`} value={draft.schedules.weekly.time} onChange={(e) => setDraft({ ...draft, schedules: { ...draft.schedules, weekly: { ...draft.schedules.weekly, time: e.target.value } } })} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Toggle checked={draft.schedules.monthly.enabled} onChange={(v) => setDraft({ ...draft, schedules: { ...draft.schedules, monthly: { ...draft.schedules.monthly, enabled: v } } })} label="Monthly review on the 1st at" />
            <input type="time" className={`${inputClass} !w-auto !py-1`} value={draft.schedules.monthly.time} onChange={(e) => setDraft({ ...draft, schedules: { ...draft.schedules, monthly: { ...draft.schedules.monthly, time: e.target.value } } })} />
          </div>
          <p className="text-[11px] text-slate-400">Each scheduled report is generated once per period, even if the server restarts or runs on more than one machine.</p>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card title="Quiet hours (IST)">
          <div className="flex flex-wrap items-center gap-3">
            <Toggle checked={draft.quietHours.enabled} onChange={(v) => setDraft({ ...draft, quietHours: { ...draft.quietHours, enabled: v } })} label="No messages from" />
            <input type="time" className={`${inputClass} !w-auto !py-1`} value={draft.quietHours.start} onChange={(e) => setDraft({ ...draft, quietHours: { ...draft.quietHours, start: e.target.value } })} />
            <span className="text-xs text-slate-500">to</span>
            <input type="time" className={`${inputClass} !w-auto !py-1`} value={draft.quietHours.end} onChange={(e) => setDraft({ ...draft, quietHours: { ...draft.quietHours, end: e.target.value } })} />
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Messages due in quiet hours, including alerts, are sent when quiet hours end.</p>
        </Card>
        <Card title="Alert thresholds">
          <div className="space-y-2 text-xs text-slate-700 dark:text-slate-200">
            <label className="flex items-center gap-2">
              Alert when
              <input type="number" min={1} className={`${inputClass} !w-20 !py-1`} value={draft.alertThresholds.unansweredLeads} onChange={(e) => setDraft({ ...draft, alertThresholds: { ...draft.alertThresholds, unansweredLeads: Number(e.target.value) } })} />
              or more new leads have no remark after
              <input type="number" min={15} className={`${inputClass} !w-20 !py-1`} value={draft.alertThresholds.unansweredBusinessMinutes} onChange={(e) => setDraft({ ...draft, alertThresholds: { ...draft.alertThresholds, unansweredBusinessMinutes: Number(e.target.value) } })} />
              office minutes
            </label>
            <label className="flex items-center gap-2">
              Alert when yesterday's new leads drop
              <input type="number" min={5} max={100} className={`${inputClass} !w-20 !py-1`} value={draft.alertThresholds.leadDropPct} onChange={(e) => setDraft({ ...draft, alertThresholds: { ...draft.alertThresholds, leadDropPct: Number(e.target.value) } })} />
              % below the 7-day average
            </label>
            <p className="text-[11px] text-slate-400">Each alert fires at most once a day and shows on the Overview tab.</p>
          </div>
        </Card>
      </div>

      <Card title="Data & privacy">
        <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
          <li>The AI Strategist reads CRM data and never changes leads, fees or users.</li>
          <li>The AI model only receives aggregated numbers and your business profile, never individual student names or phone numbers.</li>
          <li>Every AI call, tool call, approval and message is recorded in an audit log, without prompts or personal data.</li>
          <li>Only admins can open the AI Strategist; access is checked on the server for every request.</li>
        </ul>
      </Card>

      {error && <ErrorBox message={error} />}
      <div className="flex items-center gap-3 sticky bottom-0 bg-slate-50/90 dark:bg-slate-950/90 py-3">
        <Button variant="primary" onClick={save} loading={busy}>
          Save settings
        </Button>
        {saved && <span className="text-xs text-emerald-600">Saved</span>}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// PAGE
// ════════════════════════════════════════════════════════════════════════════

interface AiStrategistViewProps {
  currentUser?: {
    name?: string;
    role?: string;
  } | null;
}

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'crm', label: 'CRM Data' },
  { id: 'ask', label: 'Ask AI' },
  { id: 'profile', label: 'Business Profile' },
  { id: 'strategy', label: 'Strategy' },
  { id: 'insights', label: 'Insights' },
  { id: 'recommendations', label: 'Recommendations' },
  { id: 'reports', label: 'Reports' },
  { id: 'settings', label: 'Settings' },
] as const;

type TabId = (typeof TABS)[number]['id'];
const TAB_KEY = 'ai_strategist_tab';

const AiStrategistView: React.FC<AiStrategistViewProps> = ({ currentUser }) => {
  const [tab, setTab] = useState<TabId>(() => {
    const saved = localStorage.getItem(TAB_KEY) as TabId | null;
    return TABS.some((t) => t.id === saved) ? (saved as TabId) : 'overview';
  });

  const openTab = (id: string) => {
    if (!TABS.some((t) => t.id === id)) return;
    setTab(id as TabId);
    localStorage.setItem(TAB_KEY, id);
  };

  if (currentUser?.role !== 'admin') {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <p className="text-sm text-slate-500">AI Strategist is available to admins only.</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-y-auto pb-8 space-y-5">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-6 py-4 shadow-sm flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-sm">
            <Icons.TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">AI Strategist</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gateway Software Solutions · Marketing Specialist & Growth Intelligence
              {currentUser?.name ? ` · ${currentUser.name}` : ''}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto -mb-1 pb-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => openTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && <OverviewTab onOpenTab={openTab} />}
      {tab === 'crm' && <CrmDataTab />}
      {tab === 'ask' && <AskAiTab />}
      {tab === 'profile' && <ProfileTab />}
      {tab === 'strategy' && <StrategyTab />}
      {tab === 'insights' && <InsightsTab />}
      {tab === 'recommendations' && <RecommendationsTab />}
      {tab === 'reports' && <ReportsTab />}
      {tab === 'settings' && <SettingsTab />}
    </div>
  );
};

export default AiStrategistView;
