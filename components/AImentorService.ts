export interface MentorPlan {
  howItHelps: string;
  implementationSteps: string[];
  expectedImpact: string;
}

export interface MentorInsight {
  topic: string;
  explanation: string;
  sourceUrl: string;
  sourceName: string;
  category: 'EduTech' | 'AI & Tech' | 'Business Growth' | string;
  mentorPlan?: MentorPlan;
}

export interface MentorInsightsResponse {
  success: boolean;
  cached?: boolean;
  updatedAt?: string;
  insights: MentorInsight[];
  message?: string;
}

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const BASE_URL = isLocalHost
  ? 'http://localhost:8004'
  : 'https://gateway.botkovai.in/crmgateway';

const getHeaders = () => {
  const token = localStorage.getItem('crm_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export async function fetchMentorInsights(
  category: 'all' | 'edutech' | 'tech' | 'growth' | 'knowledge' = 'all',
  refresh = false
): Promise<MentorInsightsResponse> {
  const params = new URLSearchParams({
    category,
    ...(refresh ? { refresh: 'true' } : {}),
  });

  const response = await fetch(`${BASE_URL}/ai-mentor/insights?${params.toString()}`, {
    method: 'GET',
    headers: getHeaders(),
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to load AI Mentor insights');
  }

  return data;
}

export async function generateMentorPlan(insight: MentorInsight): Promise<MentorPlan> {
  const response = await fetch(`${BASE_URL}/ai-mentor/mentor-plan`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(insight),
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to generate Minmini AI mentor plan');
  }

  return data.plan;
}
