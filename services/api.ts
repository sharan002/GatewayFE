
import { Lead, DashboardResponse, CombinedCertificateResult, LeadsQueryResponse, DashboardMetaResponse, FeesStatsResponse, TodayUserActivityResponse, MonthlyReportResponse, PipelineDistributionResponse, UserTargetsResponse, GA4AcquisitionResponse, GA4SessionSourceResponse, GA4OrganicLandingPagesResponse, GA4EngagementOverviewResponse, TempLead, BatchTimetableEntry, CompletedBatchEntry, LeadGroup, LeadGroupsResponse, LeadGroupResponse, LeadGroupMembersResponse, LeadGroupSearchResponse, ReferralGroup, ReferralGroupsResponse, ReferralGroupMembersResponse, WhatsAppBillingSummaryResponse, WhatsAppTemplateUsageResponse, WaTemplate, WaTemplatesResponse, WaTemplateSyncResponse, WaAccountInfo, WaBusinessProfile, WaTemplateAnalyticsResponse, StatisticInsightsResponse, MasterbotStatisticQuestion, MasterbotStatisticQuestionsResponse } from '../types';

// https://ask4people.in/crmapi

// const BASE_URL = 'http://localhost:8004'

const BASE_URL = 'https://gateway.botkovai.in/crmgateway';

const getHeaders = () => {
  const token = localStorage.getItem('crm_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
  };
};

export const apiService = {
  async login(credentials: any) {
    const response = await fetch(`${BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    return response.json();
  },

  async fetchDashboardData(username: string): Promise<DashboardResponse> {
    const response = await fetch(`${BASE_URL}/dashboard`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ username }),
    });
    if (!response.ok) throw new Error('Session expired or unauthorized');
    return response.json();
  },

  async fetchDashboardMeta(username: string): Promise<DashboardMetaResponse> {
    const response = await fetch(`${BASE_URL}/dashboard`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ username, includeLeads: false }),
    });
    if (!response.ok) throw new Error('Session expired or unauthorized');
    return response.json();
  },

  async queryLeads(params: {
    view: string;
    searchQuery?: string;
    filters?: Record<string, any>;
    page?: number;
    limit?: number;
    includeStats?: boolean;
    mode?: 'summary' | 'full';
  }): Promise<LeadsQueryResponse> {
    const response = await fetch(`${BASE_URL}/leads/query`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(params),
    });
    if (!response.ok) throw new Error('Failed to query leads');
    return response.json();
  },

  async fetchLeadById(leadId: string): Promise<{ success: boolean; lead: Lead }> {
    const response = await fetch(`${BASE_URL}/leads/${leadId}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch lead');
    return response.json();
  },

  async fetchFeesStats(params: { searchQuery?: string; filters?: Record<string, any> }): Promise<FeesStatsResponse> {
    const response = await fetch(`${BASE_URL}/fees/stats`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(params),
    });
    if (!response.ok) throw new Error('Failed to fetch fees stats');
    return response.json();
  },

  async getSettings(): Promise<{ success: boolean; autoAssign: boolean }> {
    const response = await fetch(`${BASE_URL}/settings`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return response.json();
  },

  async updateSettings(autoAssign: boolean): Promise<{ success: boolean; message: string }> {
    const response = await fetch(`${BASE_URL}/settings`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ autoAssign }),
    });
    return response.json();
  },

  async getAutoAssignStaffs(): Promise<{ success: boolean; staffs: string[]; excludedStaffs: string[] }> {
    const response = await fetch(`${BASE_URL}/settings/auto-assign-staffs`, {
      method: 'GET',
      headers: getHeaders(),
    });
    return response.json();
  },

  async updateAutoAssignStaffs(excludedStaffs: string[]): Promise<{ success: boolean; message: string }> {
    const response = await fetch(`${BASE_URL}/settings/auto-assign-staffs`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ excludedStaffs }),
    });
    if (!response.ok) throw new Error('Failed to update auto-assign staffs');
    return response.json();
  },

  async triggerAutoAssign(leadId: string): Promise<{ success: boolean; lead: Lead }> {
    const response = await fetch(`${BASE_URL}/leads/auto-assign/${leadId}`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return response.json();
  },

  async distributeLeads(): Promise<{ success: boolean; message: string }> {
    const response = await fetch(`${BASE_URL}/leads/distribute`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return response.json();
  },

  async addLead(leadData: Partial<Lead>): Promise<{ success: boolean; user: Lead }> {
    const response = await fetch(`${BASE_URL}/add`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(leadData),
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to add lead');
    }
    return response.json();
  },

  async updateLead(leadData: Partial<Lead>): Promise<Lead> {
    const response = await fetch(`${BASE_URL}/Users`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(leadData),
    });
    if (!response.ok) throw new Error('Failed to update lead');
    return response.json();
  },

  async editLeadDetails(leadData: Partial<Lead>): Promise<Lead> {
    const response = await fetch(`${BASE_URL}/Users/edit`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(leadData),
    });
    if (!response.ok) throw new Error('Failed to edit lead details');
    return response.json();
  },

  async sendLeadToMeta(leadId: string): Promise<{ success: boolean; message: string; lead: Lead }> {
    const response = await fetch(`${BASE_URL}/leads/${leadId}/send-to-meta`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return response.json();
  },

  async deleteLead(id: string): Promise<{ success: boolean }> {
    const response = await fetch(`${BASE_URL}/leads/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to delete lead');
    return response.json();
  },

  async addRemark(leadId: string, remark: string): Promise<Lead> {
    const username = JSON.parse(localStorage.getItem('crm_user') || '{}')?.username;
    const remarkWithUser = username ? `(${username}'s remark) ${remark}` : remark;
    const response = await fetch(`${BASE_URL}/Users/remarks`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ _id: leadId, remark: remarkWithUser }),
    });
    if (!response.ok) throw new Error('Failed to add remark');
    return response.json();
  },

  async deleteRemark(leadId: string, remarkId: string): Promise<Lead> {
    const response = await fetch(`${BASE_URL}/Users/remarks`, {
      method: 'DELETE',
      headers: getHeaders(),
      body: JSON.stringify({ _id: leadId, remarkId }),
    });
    if (!response.ok) throw new Error('Failed to delete remark');
    return response.json();
  },


  async sendMessageToLeads(
    leadIds: string[],
    message: string,
    campaignName?: string
  ): Promise<{ success: boolean; message: string }> {
    const couns_number = JSON.parse(localStorage.getItem("crm_user") || "{}")?.userNumber;
    const response = await fetch(`${BASE_URL}/leads/send-message`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ leadIds, message, couns_number, ...(campaignName ? { campaignName } : {}) }),
    });

    if (!response.ok) throw new Error('Failed to send messages');

    const result = await response.json();

    return {
      success: result.success,
      message: result.data?.message ?? 'Messages sent'
    };
  },

  async getCampaignNames(): Promise<string[]> {
    try {
      const response = await fetch(`${BASE_URL}/leads/campaigns`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) return [];
      const data = await response.json();
      return Array.isArray(data.campaigns) ? data.campaigns : [];
    } catch (err) {
      console.error('Failed to fetch campaign names', err);
      return [];
    }
  },

  async sendBulkCampaign(
    contacts: { userName?: string; userNumber: string }[],
    message: string,
    campaignName: string
  ): Promise<{ success: boolean; total: number; sent: number; failed: number; skippedExisting: number; message: string }> {
    const response = await fetch(`${BASE_URL}/leads/bulk-campaign`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ contacts, message, campaignName }),
    });

    if (!response.ok) throw new Error('Failed to send bulk campaign');

    const result = await response.json();
    const inner = result.data || {};

    return {
      success: !!result.success,
      total: inner.total ?? contacts.length,
      sent: inner.success ?? 0,
      failed: inner.failed ?? 0,
      skippedExisting: inner.skippedExisting ?? 0,
      message: inner.message ?? inner.error ?? 'Bulk campaign sent',
    };
  },

  async getTempCampaignLeads(): Promise<TempLead[]> {
    try {
      const response = await fetch(`${BASE_URL}/leads/temp-campaigns`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) return [];
      const data = await response.json();
      return Array.isArray(data.tempLeads) ? data.tempLeads : [];
    } catch (err) {
      console.error('Failed to fetch temp campaign leads', err);
      return [];
    }
  },
  async updateDateScheduled(leadId: string, date_scheduled: string | null): Promise<any> {
    const response = await fetch(`${BASE_URL}/leads/${leadId}/date-scheduled`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ date_scheduled }),
    });
    if (!response.ok) throw new Error('Failed to update date scheduled');
    return response.json();
  },

  async updateLeadFees(leadId: string, fees: any): Promise<any> {
    const response = await fetch(`${BASE_URL}/leads/${leadId}/fees`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(fees),
    });
    if (!response.ok) throw new Error('Failed to update fees');
    return response.json();
  },

  async generateBill(leadId: string, installmentIndex: number, sendEmail = false): Promise<any> {
    const response = await fetch(`${BASE_URL}/leads/${leadId}/generate-bill`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ installmentIndex, sendEmail }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to generate bill');
    }

    return response.json();
  },

  async saveInternCertificateDetails(data: Record<string, any>): Promise<any> {
    const response = await fetch(`${BASE_URL}/intern/certificate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to save intern certificate details');
    }
    return response.json();
  },

  async generateInternCertificate(userNumber: string): Promise<any> {
    const response = await fetch(`${BASE_URL}/intern/certificate/generate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ userNumber }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to generate intern certificate');
    }
    return response.json();
  },

  async printAllCertificates(userNumber: string): Promise<CombinedCertificateResult> {
    const response = await fetch(`${BASE_URL}/intern/certificates/print-all`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ userNumber }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to generate combined certificate');
    }
    return response.json();
  },

  async generateCombinedInternCertificate(userNumber: string): Promise<CombinedCertificateResult> {
    const endpoints = [
      `${BASE_URL}/intern/certificate/generate-combined`,
      `${BASE_URL}/intern/certificate/combined`,
    ];

    let lastError: any = null;

    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({ userNumber }),
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          lastError = new Error(err.message || 'Failed to generate combined certificate');
          continue;
        }

        return response.json();
      } catch (error: any) {
        lastError = error;
      }
    }

    throw lastError || new Error('Failed to generate combined certificate');
  },

  async saveCourseCertificateDetails(data: Record<string, any>): Promise<any> {
    const response = await fetch(`${BASE_URL}/course/certificate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to save course certificate details');
    }
    return response.json();
  },

  async generateCourseCompletionCertificate(userNumber: string): Promise<any> {
    const response = await fetch(`${BASE_URL}/course/certificate/generate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ userNumber }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to generate course certificate');
    }
    return response.json();
  },

  async printAllCourseCertificates(userNumber: string): Promise<CombinedCertificateResult> {
    const response = await fetch(`${BASE_URL}/course/certificates/print-all`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ userNumber }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to generate combined course certificate');
    }
    return response.json();
  },

  async saveIdCardDetails(data: Record<string, any>): Promise<any> {
    const response = await fetch(`${BASE_URL}/idcard/details`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to save ID card details');
    }
    return response.json();
  },

  async uploadIdCardPhoto(leadId: string, file: File): Promise<{ success: boolean; url?: string; message?: string }> {
    const token = localStorage.getItem('crm_token');
    const formData = new FormData();
    formData.append('photo', file);
    formData.append('leadId', leadId);
    const response = await fetch(`${BASE_URL}/idcard/photo`, {
      method: 'POST',
      headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
      body: formData,
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to upload photo');
    }
    return response.json();
  },

  async generateIdCard(_id: string): Promise<any> {
    const response = await fetch(`${BASE_URL}/idcard/generate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ _id }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to generate ID card');
    }
    return response.json();
  },

  async generateBatchCode(chatId: string, internIndex?: number): Promise<any> {
    const body: Record<string, any> = {};
    if (internIndex !== undefined) body.internIndex = internIndex;
    const response = await fetch(`${BASE_URL}/intern/${chatId}/generate-batch`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to generate batch code');
    }
    return response.json();
  },

  async analyzeLead(leadId: string): Promise<{ success: boolean; analysis: any }> {
    const response = await fetch(`${BASE_URL}/leads/analyze/${leadId}`, {
      method: 'POST',
      headers: getHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || 'Failed to analyze lead');
    }

    const data = await response.json();
    return { success: true, analysis: data.analysis || data };
  },

  async summarizeLeadConversation(
    leadId: string
  ): Promise<{ success: boolean; lead?: Lead; alreadySummarized?: boolean; skipped?: boolean; message?: string }> {
    const response = await fetch(`${BASE_URL}/leads/${leadId}/summarize-conversation`, {
      method: 'POST',
      headers: getHeaders(),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || 'Failed to summarize conversation');
    }
    return response.json();
  },

  async askLeadAssistant(payload: { lead: Lead; question: string; history: { role: 'user' | 'assistant'; content: string }[]; }): Promise<{ success: boolean; reply: any }> {
    const response = await fetch(`${BASE_URL}/leads/assistant/ask`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || 'Failed to get assistant reply');
    }

    const data = await response.json();
    return { success: true, reply: data.reply || data };
  },
  async saveBatch(chatId: string, data: { batchId?: string; batch_date?: string; batch_start_time?: string; batch_end_time?: string; Trainer?: string; course?: string; programType?: string }): Promise<any> {
    const response = await fetch(`${BASE_URL}/chat/assign-batch`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ _id: chatId, ...data }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to save batch details');
    }
    return response.json();
  },

  async getTrainers(): Promise<{ success: boolean; trainers: { _id: string; username: string; batchIds: string[] }[] }> {
    const response = await fetch(`${BASE_URL}/trainers`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch trainers');
    return response.json();
  },

  async getBatchTimetable(): Promise<{ success: boolean; batches: BatchTimetableEntry[] }> {
    const response = await fetch(`${BASE_URL}/batches/timetable`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch batch timetable');
    return response.json();
  },

  async updateBatchDay(batchId: string, day: string, action: 'add' | 'remove'): Promise<{ success: boolean; batchId: string; batch_days: string[] }> {
    const response = await fetch(`${BASE_URL}/batch/${encodeURIComponent(batchId)}/days`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ day, action }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update batch schedule');
    }
    return response.json();
  },

  async getCompletedBatches(): Promise<{ success: boolean; batches: CompletedBatchEntry[] }> {
    const response = await fetch(`${BASE_URL}/admin/batches/completed`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch completed batches');
    return response.json();
  },

  async reopenBatch(batchId: string): Promise<{ success: boolean; batch: any; message?: string }> {
    const response = await fetch(`${BASE_URL}/admin/batch/${encodeURIComponent(batchId)}/reopen`, {
      method: 'POST',
      headers: getHeaders(),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to reopen batch');
    }
    return response.json();
  },

  async getColleges(): Promise<string[]> {
    try {
      const response = await fetch(`${BASE_URL}/intern/colleges`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) return [];
      const data = await response.json();
      if (Array.isArray(data.colleges)) return data.colleges.filter(Boolean);
      if (Array.isArray(data)) return data.map((i: any) => (typeof i === 'string' ? i : i.name || i.college || '')).filter(Boolean);
      return [];
    } catch (err) {
      console.error('Failed to fetch colleges', err);
      return [];
    }
  },

  async getBatches(): Promise<string[]> {
    try {
      const response = await fetch(`${BASE_URL}/intern/batches`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) return [];
      const data = await response.json();
      if (Array.isArray(data.batches)) return data.batches.filter(Boolean);
      return [];
    } catch (err) {
      console.error('Failed to fetch batches', err);
      return [];
    }
  },

  async getEnrolledBatches(): Promise<string[]> {
    try {
      const response = await fetch(`${BASE_URL}/enrolled/batches`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) return [];
      const data = await response.json();
      if (Array.isArray(data.batches)) return data.batches.filter(Boolean);
      return [];
    } catch (err) {
      console.error('Failed to fetch enrolled batches', err);
      return [];
    }
  },

  async fetchTodayUserActivityReport(): Promise<TodayUserActivityResponse> {
    const response = await fetch(`${BASE_URL}/reports/today-user-activity`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch daily report');
    return response.json();
  },

  async fetchUserActivityReport(date: string): Promise<TodayUserActivityResponse> {
    const response = await fetch(`${BASE_URL}/reports/user-activity?date=${encodeURIComponent(date)}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch daily report');
    return response.json();
  },

  async fetchMonthlyActivityReport(year: number, month: number): Promise<MonthlyReportResponse> {
    const response = await fetch(`${BASE_URL}/reports/monthly-activity?year=${year}&month=${month}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch monthly report');
    return response.json();
  },

  async fetchMonthlyPipelineBySource(year: number, month: number, assignedto?: string): Promise<PipelineDistributionResponse> {
    const params = new URLSearchParams({ year: String(year), month: String(month) });
    if (assignedto) {
      params.append('assignedto', assignedto);
      params.append('counsellor', assignedto);
      params.append('username', assignedto);
    }
    const response = await fetch(`${BASE_URL}/reports/monthly-pipeline-by-source?${params}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch pipeline by source report');
    return response.json();
  },

  async fetchMonthlyPipelineByCourse(year: number, month: number, assignedto?: string): Promise<PipelineDistributionResponse> {
    const params = new URLSearchParams({ year: String(year), month: String(month) });
    if (assignedto) {
      params.append('assignedto', assignedto);
      params.append('counsellor', assignedto);
      params.append('username', assignedto);
    }
    const response = await fetch(`${BASE_URL}/reports/monthly-pipeline-by-course?${params}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch pipeline by course report');
    return response.json();
  },

  async fetchMonthlyPipelineQualifiedVsResponded(year: number, month: number, assignedto?: string): Promise<PipelineDistributionResponse> {
    const params = new URLSearchParams({ year: String(year), month: String(month) });
    if (assignedto) {
      params.append('assignedto', assignedto);
      params.append('counsellor', assignedto);
      params.append('username', assignedto);
    }
    const response = await fetch(`${BASE_URL}/reports/monthly-pipeline-qualified-vs-responded?${params}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch qualified vs responded report');
    return response.json();
  },

  async fetchUserTargets(year: number, month: number): Promise<UserTargetsResponse> {
    const response = await fetch(`${BASE_URL}/reports/user-targets?year=${year}&month=${month}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch user targets');
    return response.json();
  },

  async setUserTarget(username: string, year: number, month: number, target: number): Promise<{ success: boolean }> {
    const response = await fetch(`${BASE_URL}/reports/user-targets`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ username, year, month, target }),
    });
    if (!response.ok) throw new Error('Failed to set user target');
    return response.json();
  },

  async getStaff(): Promise<{ success: boolean; staff: any[] }> {
    const response = await fetch(`${BASE_URL}/staff`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch staff');
    return response.json();
  },

  async getBranches(): Promise<{ success: boolean; branches: string[] }> {
    const response = await fetch(`${BASE_URL}/branches`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch branches');
    return response.json();
  },

  async createStaff(data: { username: string; useremail: string; userNumber: string; password: string; role: string; branch?: string }): Promise<{ success: boolean; user: any; message?: string }> {
    const response = await fetch(`${BASE_URL}/staff`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Failed to create user');
    return result;
  },

  async updateStaff(id: string, data: Partial<{ username: string; useremail: string; userNumber: string; password: string; role: string; branch: string }>): Promise<{ success: boolean; user: any; message?: string }> {
    const response = await fetch(`${BASE_URL}/staff/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Failed to update user');
    return result;
  },

  async deleteStaff(id: string): Promise<{ success: boolean; message: string }> {
    const response = await fetch(`${BASE_URL}/staff/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Failed to delete user');
    return result;
  },

  async fetchWeeklyAIReports(): Promise<{ success: boolean; reports: any[] }> {
    const response = await fetch(`${BASE_URL}/reports/weekly-ai`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch weekly AI reports');
    return response.json();
  },

  async fetchMinminiSummary(weekStart?: string, weekEnd?: string, refresh?: boolean): Promise<any> {
    const params = new URLSearchParams();
    if (weekStart) params.set('weekStart', weekStart);
    if (weekEnd) params.set('weekEnd', weekEnd);
    if (refresh) params.set('refresh', 'true');
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${BASE_URL}/reports/whatsapp-minmini${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch Minmini summary');
    return response.json();
  },

  async fetchMonthlyAIReports(): Promise<{ success: boolean; reports: any[] }> {
    const response = await fetch(`${BASE_URL}/reports/monthly-ai`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch monthly AI reports');
    return response.json();
  },

  async fetchMonthlyMinminiSummary(monthStart?: string, monthEnd?: string, refresh?: boolean): Promise<any> {
    const params = new URLSearchParams();
    if (monthStart) params.set('monthStart', monthStart);
    if (monthEnd) params.set('monthEnd', monthEnd);
    if (refresh) params.set('refresh', 'true');
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${BASE_URL}/reports/monthly-whatsapp-minmini${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch Monthly Minmini summary');
    return response.json();
  },

  async fetchGA4Acquisition(startDate?: string, endDate?: string): Promise<GA4AcquisitionResponse> {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${BASE_URL}/analytics/acquisition${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch GA4 acquisition report');
    return response.json();
  },

  async fetchGA4SessionSource(startDate?: string, endDate?: string): Promise<GA4SessionSourceResponse> {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${BASE_URL}/analytics/session-source${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch GA4 session source report');
    return response.json();
  },

  async fetchGA4OrganicLandingPages(startDate?: string, endDate?: string): Promise<GA4OrganicLandingPagesResponse> {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${BASE_URL}/analytics/organic-landing-pages${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch GA4 organic landing pages report');
    return response.json();
  },

  async fetchGA4EngagementOverview(startDate?: string, endDate?: string): Promise<GA4EngagementOverviewResponse> {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${BASE_URL}/analytics/engagement-overview${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch GA4 engagement overview report');
    return response.json();
  },

  // ─── Lead Groups ──────────────────────────────────────────────────────────
  async getLeadGroups(): Promise<LeadGroup[]> {
    try {
      const response = await fetch(`${BASE_URL}/lead-groups`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) return [];
      const data: LeadGroupsResponse = await response.json();
      return Array.isArray(data.groups) ? data.groups : [];
    } catch (err) {
      console.error('Failed to fetch lead groups', err);
      return [];
    }
  },

  async createLeadGroup(name: string, color: string, memberIds: string[]): Promise<LeadGroup> {
    const response = await fetch(`${BASE_URL}/lead-groups`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ name, color, memberIds }),
    });
    const result: LeadGroupResponse = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Failed to create group');
    return result.group;
  },

  async updateLeadGroup(id: string, changes: { name?: string; color?: string }): Promise<LeadGroup> {
    const response = await fetch(`${BASE_URL}/lead-groups/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(changes),
    });
    const result: LeadGroupResponse = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Failed to update group');
    return result.group;
  },

  async deleteLeadGroup(id: string): Promise<{ success: boolean }> {
    const response = await fetch(`${BASE_URL}/lead-groups/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) throw new Error(result.message || 'Failed to delete group');
    return result;
  },

  async updateLeadGroupMembers(id: string, changes: { add?: string[]; remove?: string[] }): Promise<LeadGroup> {
    const response = await fetch(`${BASE_URL}/lead-groups/${id}/members`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(changes),
    });
    const result: LeadGroupResponse = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Failed to update group members');
    return result.group;
  },

  async getLeadGroupMembers(id: string): Promise<LeadGroupMembersResponse['members']> {
    const response = await fetch(`${BASE_URL}/lead-groups/${id}/members`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch group members');
    const data: LeadGroupMembersResponse = await response.json();
    return Array.isArray(data.members) ? data.members : [];
  },

  async searchLeadsForGroup(q: string): Promise<LeadGroupSearchResponse['leads']> {
    try {
      const response = await fetch(`${BASE_URL}/lead-groups/search/leads?q=${encodeURIComponent(q)}`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) return [];
      const data: LeadGroupSearchResponse = await response.json();
      return Array.isArray(data.leads) ? data.leads : [];
    } catch (err) {
      console.error('Failed to search leads for group', err);
      return [];
    }
  },

  // ─── External Referral Groups ────────────────────────────────────────────
  async getReferralGroups(): Promise<ReferralGroup[]> {
    try {
      const response = await fetch(`${BASE_URL}/external/referral/groups`, {
        method: 'GET',
        headers: getHeaders(),
      });
      if (!response.ok) return [];
      const data: ReferralGroupsResponse = await response.json();
      return Array.isArray(data.groups) ? data.groups : [];
    } catch (err) {
      console.error('Failed to fetch referral groups', err);
      return [];
    }
  },

  async getReferralGroupMembers(code: string): Promise<ReferralGroupMembersResponse['members']> {
    const response = await fetch(`${BASE_URL}/external/referral/groups/${encodeURIComponent(code)}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch referral group members');
    const data: ReferralGroupMembersResponse = await response.json();
    return Array.isArray(data.members) ? data.members : [];
  },

  // ── HR Portal ──────────────────────────────────────────────────────────
  async hrListEmployees(q = ''): Promise<any[]> {
    const url = q ? `${BASE_URL}/hr/employees?q=${encodeURIComponent(q)}` : `${BASE_URL}/hr/employees`;
    const response = await fetch(url, { headers: getHeaders() });
    if (!response.ok) throw new Error('Failed to load employees');
    const data = await response.json();
    return Array.isArray(data.employees) ? data.employees : [];
  },

  async hrGetEmployee(id: string): Promise<any> {
    const response = await fetch(`${BASE_URL}/hr/employees/${id}`, { headers: getHeaders() });
    if (!response.ok) throw new Error('Failed to load employee');
    const data = await response.json();
    return data.employee;
  },

  async hrCreateEmployee(payload: any): Promise<any> {
    const response = await fetch(`${BASE_URL}/hr/employees`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.message || 'Failed to create employee');
    return data.employee;
  },

  async hrUpdateEmployee(id: string, payload: any): Promise<any> {
    const response = await fetch(`${BASE_URL}/hr/employees/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.message || 'Failed to update employee');
    return data.employee;
  },

  async hrDeleteEmployee(id: string): Promise<void> {
    const response = await fetch(`${BASE_URL}/hr/employees/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.message || 'Failed to delete employee');
  },

  async hrUploadPhoto(id: string, file: File): Promise<any> {
    const token = localStorage.getItem('crm_token');
    const fd = new FormData();
    fd.append('photo', file);
    const response = await fetch(`${BASE_URL}/hr/employees/${id}/photo`, {
      method: 'POST',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: fd,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.message || 'Failed to upload photo');
    return data.photo;
  },

  async hrUploadDocument(id: string, file: File, docType: string, label = ''): Promise<any> {
    const token = localStorage.getItem('crm_token');
    const fd = new FormData();
    fd.append('document', file);
    fd.append('docType', docType);
    if (label) fd.append('label', label);
    const response = await fetch(`${BASE_URL}/hr/employees/${id}/documents`, {
      method: 'POST',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: fd,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.message || 'Failed to upload document');
    return data.document;
  },

  async hrDeleteDocument(id: string, docId: string): Promise<void> {
    const response = await fetch(`${BASE_URL}/hr/employees/${id}/documents/${docId}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.message || 'Failed to delete document');
  },

  // Fetch a protected file (photo/document) as an object URL for viewing/downloading.
  async hrFetchFile(path: string): Promise<string> {
    const token = localStorage.getItem('crm_token');
    const response = await fetch(`${BASE_URL}${path}`, {
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    if (!response.ok) throw new Error('Failed to fetch file');
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },

  // ── Review Meeting (read-only view over the daily manager check-in data) ──
  async getReviewMeetingDates(): Promise<any[]> {
    const response = await fetch(`${BASE_URL}/review-meetings/dates`, { headers: getHeaders() });
    if (!response.ok) throw new Error('Failed to load review meeting dates');
    const data = await response.json();
    return Array.isArray(data.dates) ? data.dates : [];
  },

  async getReviewMeetingsForDate(date?: string): Promise<{ date: string; checkIns: any[] }> {
    const url = date ? `${BASE_URL}/review-meetings?date=${encodeURIComponent(date)}` : `${BASE_URL}/review-meetings`;
    const response = await fetch(url, { headers: getHeaders() });
    if (!response.ok) throw new Error('Failed to load review meeting');
    const data = await response.json();
    return { date: data.date, checkIns: Array.isArray(data.checkIns) ? data.checkIns : [] };
  },

  // Manually kicks off today's manager check-ins right now, instead of waiting
  // for the 5 PM cron. Safe to call more than once — counsellors who already
  // have a check-in started today are skipped by the backend, never restarted.
  async triggerReviewMeeting(): Promise<{ eligible: number; started: number; alreadyStarted: number; failed: number }> {
    const response = await fetch(`${BASE_URL}/review-meetings/trigger`, { method: 'POST', headers: getHeaders() });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || 'Failed to trigger review meeting');
    return data;
  },

  // ── Sales Training (read-only view over the daily WhatsApp training quiz,
  // plus an AI assistant scoped to the signed-in counsellor's own sessions) ──
  async getSalesTrainingDates(): Promise<any[]> {
    const response = await fetch(`${BASE_URL}/training/dates`, { headers: getHeaders() });
    if (!response.ok) throw new Error('Failed to load training dates');
    const data = await response.json();
    return Array.isArray(data.dates) ? data.dates : [];
  },

  async getSalesTrainingSessions(date?: string): Promise<{ date: string; sessions: any[] }> {
    const url = date ? `${BASE_URL}/training/sessions?date=${encodeURIComponent(date)}` : `${BASE_URL}/training/sessions`;
    const response = await fetch(url, { headers: getHeaders() });
    if (!response.ok) throw new Error('Failed to load training sessions');
    const data = await response.json();
    return { date: data.date, sessions: Array.isArray(data.sessions) ? data.sessions : [] };
  },

  async getSalesTrainingHistory(username?: string): Promise<any[]> {
    const url = username ? `${BASE_URL}/training/history?username=${encodeURIComponent(username)}` : `${BASE_URL}/training/history`;
    const response = await fetch(url, { headers: getHeaders() });
    if (!response.ok) throw new Error('Failed to load training history');
    const data = await response.json();
    return Array.isArray(data.sessions) ? data.sessions : [];
  },

  async askTrainingAssistant(payload: { question: string; history: { role: 'user' | 'assistant'; content: string }[] }): Promise<{ success: boolean; reply: any }> {
    const response = await fetch(`${BASE_URL}/training/assistant/ask`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || 'Failed to get assistant reply');
    }

    return response.json();
  },

  // Manually kicks off today's WhatsApp sales training right now, instead of
  // waiting for the 3:30 PM cron. Safe to call more than once — counsellors
  // who already have a training session started today are skipped by the
  // backend, never resent.
  async triggerSalesTraining(): Promise<{ eligible: number; started: number; alreadyStarted: number; failed: number; disabled?: boolean }> {
    const response = await fetch(`${BASE_URL}/training/trigger`, { method: 'POST', headers: getHeaders() });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || 'Failed to trigger sales training');
    return data;
  },

  // Click-to-WhatsApp Ads manager (admin only) — thin wrapper over the /ctwa/* routes.
  async ctwa<T = any>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: any): Promise<T> {
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    const headers: Record<string, string> = { ...getHeaders() };
    if (isForm) delete headers['Content-Type'];
    const response = await fetch(`${BASE_URL}/ctwa${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data?.success === false) throw new Error(data?.message || 'CTWA request failed');
    return data;
  },

  async fetchWhatsAppBillingSummary(startDate?: string, endDate?: string, phoneNumberId?: string): Promise<WhatsAppBillingSummaryResponse> {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    if (phoneNumberId && phoneNumberId !== 'all') params.set('phoneNumberId', phoneNumberId);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${BASE_URL}/whatsapp/billing/summary${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.message || 'Failed to fetch WhatsApp billing summary');
    return data;
  },

  async fetchWhatsAppTemplateUsage(startDate?: string, endDate?: string, phoneNumberId?: string): Promise<WhatsAppTemplateUsageResponse> {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    if (phoneNumberId && phoneNumberId !== 'all') params.set('phoneNumberId', phoneNumberId);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${BASE_URL}/whatsapp/billing/template-usage${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.message || 'Failed to fetch WhatsApp template usage');
    return data;
  },

  // ── WhatsApp Manager (templates, account, profile, analytics) ──────────────
  async fetchWhatsAppTemplates(params?: {
    search?: string;
    status?: string;
    category?: string;
    language?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<WaTemplatesResponse> {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.status) q.set('status', params.status);
    if (params?.category) q.set('category', params.category);
    if (params?.language) q.set('language', params.language);
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.sortBy) q.set('sortBy', params.sortBy);
    if (params?.sortOrder) q.set('sortOrder', params.sortOrder);

    const qs = q.toString() ? `?${q.toString()}` : '';
    const res = await fetch(`${BASE_URL}/whatsapp/templates${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || 'Failed to fetch WhatsApp templates');
    return data;
  },

  async syncWhatsAppTemplates(): Promise<WaTemplateSyncResponse> {
    const res = await fetch(`${BASE_URL}/whatsapp/templates/sync`, {
      method: 'POST',
      headers: getHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.metaError?.error_user_msg || data?.metaError?.message || data?.message || 'Failed to sync templates from Meta';
      throw new Error(msg);
    }
    return data;
  },

  async createWhatsAppTemplate(payload: {
    name: string;
    language: string;
    category: string;
    components: any[];
    parameterFormat?: string;
  }): Promise<{ success: boolean; message: string; template: any }> {
    const res = await fetch(`${BASE_URL}/whatsapp/templates`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err: any = new Error(data?.message || 'Failed to submit template to Meta');
      err.errors = data?.errors;
      err.metaError = data?.metaError;
      throw err;
    }
    return data;
  },

  async uploadWhatsAppMedia(file: File): Promise<{ success: boolean; handle: string; fileName: string; size: number }> {
    const formData = new FormData();
    formData.append('file', file);
    const token = localStorage.getItem('crm_token');

    const res = await fetch(`${BASE_URL}/whatsapp/templates/media/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || 'Failed to upload media to Meta');
    return data;
  },

  async updateWhatsAppTemplate(id: string, payload: {
    category?: string;
    components: any[];
  }): Promise<{ success: boolean; message: string; template: any }> {
    const res = await fetch(`${BASE_URL}/whatsapp/templates/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err: any = new Error(data?.message || 'Failed to update template');
      err.errors = data?.errors;
      throw err;
    }
    return data;
  },

  async deleteWhatsAppTemplate(id: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${BASE_URL}/whatsapp/templates/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || 'Failed to delete template');
    return data;
  },

  async duplicateWhatsAppTemplate(id: string, name?: string): Promise<{ success: boolean; draft: any }> {
    const res = await fetch(`${BASE_URL}/whatsapp/templates/${id}/duplicate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ name }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || 'Failed to duplicate template');
    return data;
  },

  async sendTestWhatsAppTemplate(
    id: string,
    to: string,
    parameters?: { body?: string[]; header?: string }
  ): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${BASE_URL}/whatsapp/templates/${id}/test`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ to, parameters }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || 'Failed to send test message');
    return data;
  },

  async fetchWhatsAppAccount(): Promise<{ success: boolean; account: WaAccountInfo }> {
    const res = await fetch(`${BASE_URL}/whatsapp/account`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || 'Failed to fetch WhatsApp account info');
    return data;
  },

  async fetchWhatsAppBusinessProfile(phoneNumberId?: string): Promise<{ success: boolean; phoneNumberId: string; profile: WaBusinessProfile }> {
    const qs = phoneNumberId ? `?phoneNumberId=${phoneNumberId}` : '';
    const res = await fetch(`${BASE_URL}/whatsapp/profile${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || 'Failed to fetch WhatsApp business profile');
    return data;
  },

  async updateWhatsAppBusinessProfile(payload: {
    about?: string;
    address?: string;
    description?: string;
    email?: string;
    websites?: string[];
    vertical?: string;
    phoneNumberId?: string;
  }): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${BASE_URL}/whatsapp/profile`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || 'Failed to update WhatsApp business profile');
    return data;
  },

  async fetchWhatsAppTemplateAnalytics(
    templateId: string,
    params?: { startDate?: string; endDate?: string }
  ): Promise<WaTemplateAnalyticsResponse> {
    const q = new URLSearchParams();
    if (params?.startDate) q.set('startDate', params.startDate);
    if (params?.endDate) q.set('endDate', params.endDate);
    const qs = q.toString() ? `?${q.toString()}` : '';

    const res = await fetch(`${BASE_URL}/whatsapp/templates/${templateId}/analytics${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || 'Failed to fetch template analytics');
    return data;
  },

  // ─── Minmini AI CRM Chat Assistant (Masterbot) ─────────────────────────
  async sendMasterChat(payload: { sessionId?: string; message: string; origin?: 'chat' | 'statistics' }): Promise<any> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(`${BASE_URL}/ai/chat`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || data?.message || `Minmini AI request failed (HTTP ${response.status})`);
      return data;
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new Error('Request timed out. Please try again.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  },

  async getMasterSuggestedQuestions(refresh = false): Promise<{
    questions: string[];
    questionPool?: string[];
    statisticsQuestions?: string[];
    statisticsPool?: string[];
    reportQuestions?: string[];
    reportPool?: string[];
    cycleKey?: string;
    cycleLabel?: string;
    nextSwitchAt?: string;
    summaryTag?: string;
  }> {
    const url = refresh ? `${BASE_URL}/ai/suggested-questions?refresh=1` : `${BASE_URL}/ai/suggested-questions`;
    const response = await fetch(url, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'Failed to fetch suggested questions');
    return data;
  },

  async getMasterChatSessions(): Promise<{ sessions: any[] }> {
    const response = await fetch(`${BASE_URL}/ai/sessions`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'Failed to fetch AI sessions');
    return data;
  },

  async getMasterChatSession(sessionId: string): Promise<any> {
    const response = await fetch(`${BASE_URL}/ai/sessions/${sessionId}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'Failed to fetch AI session');
    return data;
  },

  async deleteMasterChatSession(sessionId: string): Promise<any> {
    const response = await fetch(`${BASE_URL}/ai/sessions/${sessionId}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'Failed to delete AI session');
    return data;
  },

  async clearAllMasterChatSessions(): Promise<any> {
    const response = await fetch(`${BASE_URL}/ai/sessions`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || 'Failed to clear all AI sessions');
    return data;
  },

  // ─── AI Strategist ─────────────────────────────────────────────────────
  async aiStrategistRequest<T>(method: string, path: string, body?: unknown, extraHeaders: Record<string, string> = {}): Promise<T> {
    const res = await fetch(`${BASE_URL}/ai-strategist${path}`, {
      method,
      headers: { ...getHeaders(), ...extraHeaders },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!res.ok || !data?.success) {
      throw new Error(data?.message || `Request failed (${res.status})`);
    }
    return data as T;
  },

  // ─── AI Statistics & Pinned Questions ──────────────────────────────────
  async fetchStatisticInsights(opts?: {
    fromDate?: string;
    toDate?: string;
    counsellor?: string;
  }): Promise<StatisticInsightsResponse> {
    const params = new URLSearchParams();
    if (opts?.fromDate) params.set('fromDate', opts.fromDate);
    if (opts?.toDate) params.set('toDate', opts.toDate);
    if (opts?.counsellor) params.set('counsellor', opts.counsellor);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${BASE_URL}/analytics/statistic-insights${qs}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || `Failed to load statistic insights (HTTP ${response.status})`);
    }
    return data;
  },

  async generateAiRandomQuestions(payload: {
    excludeQuestions: string[];
    excludeChartKeys: string[];
    metricsSummary: Record<string, unknown>;
    refreshCount: number;
  }): Promise<MasterbotStatisticQuestionsResponse> {
    const response = await fetch(`${BASE_URL}/ai/random-questions`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || 'Minmini AI failed to generate random questions');
    }
    return data;
  },

  async askMinminiQuestionFollowup(payload: {
    question: string;
    category: string;
    chartType: string;
    chartKey: string;
    dataSlice: unknown;
    followUp: string;
    history?: { role: 'user' | 'assistant'; text: string }[];
  }): Promise<{ success: boolean; answer: string }> {
    const response = await fetch(`${BASE_URL}/ai/question-followup`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || 'Minmini AI could not answer that follow-up');
    }
    return data;
  },

  async fetchPinnedStatisticQuestions(): Promise<{ success: boolean; questions: MasterbotStatisticQuestion[] }> {
    const response = await fetch(`${BASE_URL}/analytics/statistic-pinned`, {
      method: 'GET',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || 'Failed to load Statistic questions');
    }
    return data;
  },

  async pinStatisticQuestion(
    question: MasterbotStatisticQuestion
  ): Promise<{ success: boolean; questions: MasterbotStatisticQuestion[] }> {
    const response = await fetch(`${BASE_URL}/analytics/statistic-pinned`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ question }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || 'Failed to move question to Statistic');
    }
    return data;
  },

  async unpinStatisticQuestion(
    chartKey: string
  ): Promise<{ success: boolean; questions: MasterbotStatisticQuestion[] }> {
    const response = await fetch(`${BASE_URL}/analytics/statistic-pinned/${encodeURIComponent(chartKey)}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || 'Failed to remove question from Statistic');
    }
    return data;
  },

  async fetchDashboardSummary(
    payload: {
      fromDate?: string;
      toDate?: string;
      assignedUsers?: string[];
      refresh?: boolean;
    },
    signal?: AbortSignal
  ): Promise<{
    success: boolean;
    insights: Array<{ title: string; detail: string; tag: string }>;
    scopeLabel?: string;
  }> {
    const response = await fetch(`${BASE_URL}/ai/dashboard-summary`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(payload),
      signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.message || `Failed to load dashboard insights (HTTP ${response.status})`);
    }
    return data;
  },
};
